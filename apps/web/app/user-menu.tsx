'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AppearanceSelect } from './appearance';
import { BackgroundMotionControl } from './page-background';
import { useLanguage } from './language';
export default function UserMenu() {
  const { language, setLanguage, t } = useLanguage();
  const [user, setUser] = useState<{ name: string; email: string; photoVersion: string | null } | null>(null);
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const container = useRef<HTMLDetailsElement>(null);
  const refreshUser = useRef<() => void>(() => {});
  useEffect(() => {
    let active = true;
    let requestId = 0;
    let controller: AbortController | undefined;
    const refresh = async () => {
      const id = ++requestId;
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch('/api/profile', { cache: 'no-store', signal: controller.signal });
        // A temporary service failure does not mean the user signed out.
        if (!response.ok && response.status !== 401) return;
        const value = response.ok ? await response.json() : null;
        if (active && id === requestId) setUser(value);
      } catch {}
    };
    refreshUser.current = refresh;
    void refresh();
    const close = (event: PointerEvent) => { if (container.current && !container.current.contains(event.target as Node)) container.current.open = false; };
    const onVisibility = () => { if (document.visibilityState === 'visible') void refresh(); };
    window.addEventListener('houseworthit-auth-change', refresh);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('pointerdown', close);
    return () => { active = false; controller?.abort(); refreshUser.current = () => {}; window.removeEventListener('houseworthit-auth-change', refresh); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', onVisibility); document.removeEventListener('pointerdown', close); };
  }, []);
  async function logout() {
    setBusy(true); setError('');
    try { const r = await fetch('/api/auth/logout', { method: 'POST', headers: { 'x-houseworthit': '1' } }); if (!r.ok) throw new Error(); window.location.assign('/account'); }
    catch { setError('Unable to sign out. Please try again.'); setBusy(false); }
  }
  return <details className="user-menu" ref={container} onToggle={e => { if (e.currentTarget.open) refreshUser.current(); }} onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) e.currentTarget.open = false; }} onKeyDown={e => { if (e.key === 'Escape' && container.current) { container.current.open = false; container.current.querySelector('summary')?.focus(); } }}>
    <summary aria-label={t('User menu')}>{user?.photoVersion && failedPhoto !== user.photoVersion ? <img className="user-menu-photo" src={`/api/profile/photo?v=${encodeURIComponent(user.photoVersion)}`} width="28" height="28" alt="" onError={() => setFailedPhoto(user.photoVersion)}/> : <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></svg>}<span>{t('Account')}</span><span aria-hidden="true">⌄</span></summary>
    <div className="user-menu-panel"><strong>{user ? user.name : t('Your home plan')}</strong>{user && <small>{user.email}</small>}<Link href={user ? "/account/profile" : "/account"} onClick={() => { if (container.current) container.current.open = false; }}>{t(user ? 'My profile' : 'Sign in / Create account')}</Link>{user && <Link href="/account" onClick={() => { if (container.current) container.current.open = false; }}>{t('Financial plan & documents')}</Link>}<Link href="/shortlists" onClick={() => { if (container.current) container.current.open = false; }}>{t('Private home shortlists')}</Link><Link href="/install" onClick={() => { if (container.current) container.current.open = false; }}>{t('Install HouseWorthIt')}</Link><AppearanceSelect/><BackgroundMotionControl/><label className="language-select">{t('Language')}<select value={language} onChange={e => setLanguage(e.target.value === 'es' ? 'es' : 'en')}><option value="en" lang="en">English</option><option value="es" lang="es">Español</option></select></label>{user && <button type="button" disabled={busy} onClick={logout}>{t('Sign out')}</button>}{error && <p role="status">{t(error)}</p>}</div>
  </details>;
}
