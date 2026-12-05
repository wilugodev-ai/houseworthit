'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLanguage } from '../../language';
import StickyHeader from '../../sticky-header';
import UserMenu from '../../user-menu';
import GoogleSignIn from '../google-sign-in';
import ProfilePhoto from './profile-photo';
import './profile.css';

type Address = { line1: string; line2: string; city: string; region: string; postalCode: string; country: string };
type Details = { name: string; email: string; phone: string; address: Address };
type User = Details & { id: string; googleLinked: boolean; photoVersion: string | null };
const blankAddress: Address = { line1: '', line2: '', city: '', region: '', postalCode: '', country: '' };
const blankDetails: Details = { name: '', email: '', phone: '', address: blankAddress };

function detailsOf(user: User): Details {
  return { name: user.name, email: user.email, phone: user.phone || '', address: { ...blankAddress, ...user.address } };
}

function clearSetupQuery() {
  const url = new URL(window.location.href);
  url.searchParams.delete('setup');
  window.history.replaceState(window.history.state, '', url);
}

async function responseData(response: Response) {
  const data = await response.json();
  if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(' ') : data.message || 'Something went wrong. Please try again.');
  return data as User;
}

export default function PersonalProfile() {
  const { t } = useLanguage();
  const [user, setUser] = useState<User | null>(null);
  const [draft, setDraft] = useState<Details>(blankDetails);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState(false);
  const [setup, setSetup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [googleCredential, setGoogleCredential] = useState('');
  const [reload, setReload] = useState(0);
  const mounted = useRef(false);
  const saveController = useRef<AbortController | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; saveController.current?.abort(); };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true); setLoadError('');
    (async () => {
      try {
        const response = await fetch('/api/profile', { cache: 'no-store', signal: controller.signal });
        if (response.status === 401) { if (active) setUser(null); return; }
        const value = await responseData(response);
        if (!active) return;
        setUser(value); setDraft(detailsOf(value));
        const completingProfile = new URLSearchParams(window.location.search).get('setup') === '1';
        setSetup(completingProfile); setEditing(completingProfile);
      } catch (cause) {
        if (active) setLoadError(cause instanceof Error && cause.name !== 'AbortError' ? 'Unable to load your profile. Please try again.' : '');
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; controller.abort(); };
  }, [reload]);

  useEffect(() => { if (editing && !loading) nameInput.current?.focus(); }, [editing, loading]);

  const emailChanged = !!user && draft.email.trim().toLowerCase() !== user.email.toLowerCase();
  const locked = busy || photoBusy;

  function beginEdit() {
    if (!user || locked) return;
    setDraft(detailsOf(user)); setCurrentPassword(''); setGoogleCredential('');
    setError(''); setMessage(''); setEditing(true);
  }

  function cancelEdit() {
    if (locked || !user) return;
    setDraft(detailsOf(user)); setCurrentPassword(''); setGoogleCredential('');
    setError(''); setEditing(false); setSetup(false); clearSetupQuery();
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || locked) return;
    if (emailChanged && user.googleLinked && !googleCredential) { setError('Confirm your Google account before saving a new email.'); return; }
    setBusy(true); setError(''); setMessage('');
    const controller = new AbortController(); saveController.current = controller;
    const address = Object.fromEntries(Object.entries(draft.address).map(([key, value]) => [key, value.trim()])) as Address;
    try {
      const response = await fetch('/api/profile/details', {
        method: 'PUT', cache: 'no-store', signal: controller.signal,
        headers: { 'x-houseworthit': '1', 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: draft.name.trim(), email: draft.email.trim().toLowerCase(), phone: draft.phone.trim(), address, ...(emailChanged ? user.googleLinked ? { googleCredential } : { currentPassword } : {}) }),
      });
      const value = await responseData(response);
      if (!mounted.current) return;
      setUser(value); setDraft(detailsOf(value)); setEditing(false); setSetup(false); clearSetupQuery();
      setMessage('Your personal details have been saved.');
      window.dispatchEvent(new Event('houseworthit-auth-change'));
    } catch (cause) {
      if (mounted.current && !(cause instanceof Error && cause.name === 'AbortError')) setError(cause instanceof Error ? cause.message : 'Unable to save your profile. Please try again.');
    } finally {
      if (mounted.current) { setBusy(false); setCurrentPassword(''); setGoogleCredential(''); }
      if (saveController.current === controller) saveController.current = null;
    }
  }

  const addressFields = [
    { key: 'line1', label: 'Street address', autoComplete: 'address-line1', maxLength: 160, wide: true },
    { key: 'line2', label: 'Apartment, suite, or unit', autoComplete: 'address-line2', maxLength: 160, wide: true },
    { key: 'city', label: 'City', autoComplete: 'address-level2', maxLength: 100 },
    { key: 'region', label: 'State / Province / Region', autoComplete: 'address-level1', maxLength: 100 },
    { key: 'postalCode', label: 'ZIP / Postal code', autoComplete: 'postal-code', maxLength: 20 },
    { key: 'country', label: 'Country', autoComplete: 'country-name', maxLength: 80 },
  ] as const;

  return <>
    <StickyHeader><header className="header wrap"><Link href="/" className="brand"><span className="brand-icon" aria-hidden="true">⌂</span>houseworthit<span className="brand-dot">.</span></Link><nav aria-label={t('Account navigation')}><Link href="/account" className="nav-account">{t('My home plan')}</Link><Link href="/investors">{t('Investors')}</Link><UserMenu/></nav></header></StickyHeader>
    <main className="wrap personal-profile-main">
      <div className="personal-profile-heading"><span className="eyebrow">{t('YOUR ACCOUNT')}</span><h1>{t('Your profile')}</h1><p>{t('Keep your personal and contact details up to date.')}</p></div>
      {loading ? <p role="status">{t('Loading your profile…')}</p> : loadError ? <section className="account-card personal-profile-empty"><p role="alert">{t(loadError)}</p><button className="button" onClick={() => setReload(value => value + 1)}>{t('Try again')}</button></section> : !user ? <section className="account-card personal-profile-empty"><h2>{t('Sign in to view your profile')}</h2><p>{t('Your personal details are available only in your account.')}</p><Link className="button" href="/account?next=profile">{t('Sign in / Create account')}</Link></section> : <>
        {message && <p className="message" role="status">{t(message)}</p>}
        <section className="account-card personal-profile-card" aria-label={t('Personal details')}>
          <ProfilePhoto key={user.id} name={user.name} email={user.email} photoVersion={user.photoVersion} disabled={busy} onBusyChange={setPhotoBusy} onChange={photoVersion => setUser(current => current ? { ...current, photoVersion } : current)} action={!editing && <button className="button" disabled={locked} onClick={beginEdit}>{t('Edit profile')}<span aria-hidden="true">↗</span></button>}/>
          {editing ? <form onSubmit={save}>
            {setup && <p className="personal-profile-setup">{t('Complete your profile with your phone number and address. You can update these details at any time.')}</p>}
            <p className="personal-profile-hint">{t('Name and email are required. Phone and address are optional.')}</p>
            {error && <p className="message" role="alert">{t(error)}</p>}
            <fieldset className="personal-profile-fieldset" disabled={locked}>
              <legend>{t('Personal details')}</legend>
              <div className="personal-profile-grid">
                <label>{t('Full name')}<input className="plain-input" ref={nameInput} name="name" autoComplete="name" required maxLength={100} value={draft.name} onChange={event => setDraft(value => ({ ...value, name: event.target.value }))}/></label>
                <label>{t('Email address')}<input className="plain-input" name="email" type="email" autoComplete="email" required maxLength={254} value={draft.email} onChange={event => { setGoogleCredential(''); setCurrentPassword(''); setDraft(value => ({ ...value, email: event.target.value })); }}/></label>
                <label>{t('Phone number')}<input className="plain-input" name="phone" type="tel" autoComplete="tel" maxLength={40} value={draft.phone} onChange={event => setDraft(value => ({ ...value, phone: event.target.value }))}/></label>
              </div>
            </fieldset>
            <fieldset className="personal-profile-fieldset" disabled={locked}><legend>{t('Address')}</legend><div className="personal-profile-grid">{addressFields.map(field => <label key={field.key} className={'wide' in field ? 'personal-profile-wide' : undefined}>{t(field.label)}<input className="plain-input" name={field.key} autoComplete={field.autoComplete} maxLength={field.maxLength} value={draft.address[field.key]} onChange={event => setDraft(value => ({ ...value, address: { ...value.address, [field.key]: event.target.value } }))}/></label>)}</div></fieldset>
            {emailChanged && <section className="personal-profile-confirm" aria-label={t('Confirm email change')} inert={locked}><h3>{t('Confirm email change')}</h3>{user.googleLinked ? <><p>{t('Confirm with your connected Google account before saving the new email. You will keep using that Google account to sign in.')}</p><GoogleSignIn link onCredential={async credential => { if (mounted.current) { setGoogleCredential(credential); setError(''); } }}/>{googleCredential && <p role="status">{t('Google confirmation received. Save to apply your changes.')}</p>}</> : <><p>{t('Enter your current password to change your sign-in email.')}</p><label>{t('Current password')}<input className="plain-input" name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} value={currentPassword} onChange={event => setCurrentPassword(event.target.value)}/></label></>}</section>}
            <div className="personal-profile-actions"><button className="button" type="submit" disabled={locked || (emailChanged && user.googleLinked && !googleCredential)}>{t(busy ? 'Saving…' : 'Save changes')}<span aria-hidden="true">↗</span></button><button className="personal-profile-cancel" type="button" disabled={locked} onClick={cancelEdit}>{t('Cancel')}</button></div>
          </form> : <>
            <div className="personal-profile-section"><h3>{t('Personal details')}</h3><dl className="personal-profile-values"><div><dt>{t('Full name')}</dt><dd>{user.name}</dd></div><div><dt>{t('Email address')}</dt><dd>{user.email}</dd></div><div><dt>{t('Phone number')}</dt><dd>{user.phone || <span className="personal-profile-missing">{t('Not added yet')}</span>}</dd></div></dl></div>
            <div className="personal-profile-section"><h3>{t('Address')}</h3><dl className="personal-profile-values">{addressFields.map(field => <div key={field.key} className={'wide' in field ? 'personal-profile-wide' : undefined}><dt>{t(field.label)}</dt><dd>{user.address?.[field.key] || <span className="personal-profile-missing">{t('Not added yet')}</span>}</dd></div>)}</dl></div>
          </>}
        </section>
        <aside className="personal-profile-plan"><div><h2>{t('Your home plan & documents')}</h2><p>{t('Manage your financial details and supporting documents in your home plan.')}</p></div><Link className="nav-account" href="/account">{t('Open my home plan')} <span aria-hidden="true">↗</span></Link></aside>
      </>}
    </main>
    <footer className="wrap footer"><Link className="brand" href="/">houseworthit.</Link><span>{t('Your numbers. Your pace. Your next chapter.')}</span></footer>
  </>;
}
