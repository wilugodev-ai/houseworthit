'use client';

import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { useLanguage } from '../../language';

type Selection = { file: File; url: string };
type Props = {
  name: string;
  email: string;
  photoVersion: string | null;
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
  onChange: (version: string | null) => void;
  action?: ReactNode;
};

export default function ProfilePhoto({ name, email, photoVersion, disabled, onBusyChange, onChange, action }: Props) {
  const { t } = useLanguage();
  const input = useRef<HTMLInputElement>(null);
  const mounted = useRef(false);
  const request = useRef<AbortController | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [previewReady, setPreviewReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [failedSource, setFailedSource] = useState('');
  const source = selection?.url || (photoVersion ? `/api/profile/photo?v=${encodeURIComponent(photoVersion)}` : '');
  const currentSource = useRef(source); currentSource.current = source;
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase();
  const locked = busy || disabled;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; request.current?.abort(); };
  }, []);
  useEffect(() => () => { if (selection) URL.revokeObjectURL(selection.url); }, [selection]);

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || locked) return;
    setError(''); setMessage('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setSelection(null); setPreviewReady(false); setError('Choose a JPG, PNG, or WebP photo.'); return; }
    if (!file.size || file.size > 5 * 1024 * 1024) { setSelection(null); setPreviewReady(false); setError('Choose a photo smaller than 5 MB.'); return; }
    setPreviewReady(false); setFailedSource('');
    setSelection({ file, url: URL.createObjectURL(file) });
  }

  async function update(remove = false) {
    if (locked || request.current || (!remove && (!selection || !previewReady))) return;
    const controller = new AbortController(); request.current = controller;
    setBusy(true); onBusyChange(true); setError(''); setMessage('');
    const form = new FormData();
    if (selection && !remove) form.set('file', selection.file);
    try {
      const response = await fetch('/api/profile/photo', {
        method: remove ? 'DELETE' : 'POST', cache: 'no-store', signal: controller.signal,
        headers: { 'x-houseworthit': '1' }, body: remove ? undefined : form,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(Array.isArray(data?.message) ? data.message.join(' ') : data?.message || 'Unable to update your photo. Please try again.');
      if (!data || (data.photoVersion !== null && typeof data.photoVersion !== 'string')) throw new Error('Unable to update your photo. Please try again.');
      if (!mounted.current) return;
      onChange(typeof data.photoVersion === 'string' ? data.photoVersion : null);
      setSelection(null); setPreviewReady(false); setFailedSource('');
      setMessage(remove ? 'Your profile photo has been removed.' : 'Your profile photo has been saved.');
      window.dispatchEvent(new Event('houseworthit-auth-change'));
    } catch (cause) {
      if (mounted.current && !(cause instanceof Error && cause.name === 'AbortError')) setError(cause instanceof Error ? cause.message : 'Unable to update your photo. Please try again.');
    } finally {
      if (request.current === controller) request.current = null;
      if (mounted.current) { setBusy(false); onBusyChange(false); }
    }
  }

  function cancel() {
    if (locked) return;
    setSelection(null); setPreviewReady(false); setError(''); setMessage(''); setFailedSource('');
  }

  return <div className="personal-profile-photo-section">
    <div className="personal-profile-intro">
      <span className="personal-profile-avatar">
        {source && source !== failedSource ? <img key={source} src={source} alt={t(selection ? 'New profile photo preview' : 'Profile photo')} width={84} height={84}
          onLoad={() => { if (selection?.url === source && currentSource.current === source) setPreviewReady(true); }}
          onError={() => {
            if (currentSource.current !== source) return;
            setFailedSource(source);
            if (selection?.url === source) { setSelection(null); setPreviewReady(false); setError('This photo could not be opened. Choose another image.'); }
          }}/>: <span aria-hidden="true">{initials}</span>}
      </span>
      <div><h2>{name}</h2><p>{email}</p></div>
      {action}
    </div>
    <div className="personal-profile-photo-controls" aria-label={t('Profile photo')} aria-busy={busy}>
      <input className="personal-profile-photo-input" ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label={t('Choose profile photo')} onChange={choose} disabled={locked} tabIndex={-1}/>
      <div className="personal-profile-photo-buttons">
        <button type="button" className="personal-profile-photo-button" disabled={locked} onClick={() => input.current?.click()}>{t(selection ? 'Choose another photo' : photoVersion ? 'Change photo' : 'Upload photo')}</button>
        {selection ? <><button type="button" className="button personal-profile-photo-save" disabled={locked || !previewReady} onClick={() => void update()}>{t(busy ? 'Saving photo…' : 'Save photo')}</button><button type="button" className="personal-profile-photo-button" disabled={locked} onClick={cancel}>{t('Cancel')}</button></> : photoVersion && <button type="button" className="personal-profile-photo-button" disabled={locked} onClick={() => void update(true)}>{t(busy ? 'Removing photo…' : 'Remove photo')}</button>}
      </div>
      <p className="personal-profile-photo-help">{t(selection ? 'Preview your photo above, then save it. Your photo is cropped to a square.' : 'JPG, PNG, or WebP · Up to 5 MB')}</p>
      {error && <p className="message" role="alert">{t(error)}</p>}
      {message && <p role="status">{t(message)}</p>}
    </div>
  </div>;
}
