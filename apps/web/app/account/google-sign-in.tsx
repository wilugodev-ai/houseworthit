'use client';
import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../language';
type GoogleApi = { accounts: { id: { initialize(config: { client_id: string; callback: (response: { credential: string }) => void; auto_select: boolean }): void; renderButton(element: HTMLElement, config: { theme: 'outline' | 'filled_black'; size: string; text: string; locale: string; width: string; shape: string }): void } } };
declare global { interface Window { google?: GoogleApi } }
let scriptPromise: Promise<void> | undefined;
function loadGoogle() {
  if (window.google) return Promise.resolve();
  if (!scriptPromise) scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script'); script.src = 'https://accounts.google.com/gsi/client'; script.async = true;
    script.onload = () => resolve(); script.onerror = () => { script.remove(); scriptPromise = undefined; reject(new Error('Google sign-in could not load. Please use email or try again.')); }; document.head.appendChild(script);
  });
  return scriptPromise;
}
export default function GoogleSignIn({ onCredential, link = false }: { onCredential: (credential: string) => Promise<void>; link?: boolean }) {
  const { t, language } = useLanguage();
  const element = useRef<HTMLDivElement>(null);
  const callback = useRef(onCredential); callback.current = onCredential;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    let resizeObserver: ResizeObserver | undefined;
    let themeObserver: MutationObserver | undefined;
    let frame = 0;
    (async () => {
      try {
        const response = await fetch('/api/auth/google/config', { cache: 'no-store' });
        if (!response.ok) throw new Error('Google sign-in is temporarily unavailable.');
        const { clientId } = await response.json();
        if (!clientId) throw new Error('Google sign-in is not configured yet. Please use email and password.');
        await loadGoogle();
        if (!active || !element.current || !window.google) return;
        window.google.accounts.id.initialize({ client_id: clientId, auto_select: false, callback: async ({ credential }) => {
          if (!active) return;
          setBusy(true); setError('');
          try { await callback.current(credential); } catch (error) { if (active) setError((error as Error).message); } finally { if (active) setBusy(false); }
        } });
        const host = element.current;
        let rendered = '';
        const render = () => {
          if (!active || !window.google) return;
          // GIS accepts a numeric pixel width, capped at 400. Measure the host
          // so the official button fits the card and narrower mobile screens.
          const width = Math.min(400, Math.floor(host.clientWidth));
          if (width <= 0) return;
          const theme = document.documentElement.dataset.theme === 'dark' ? 'filled_black' : 'outline';
          const signature = `${theme}:${width}`;
          if (signature === rendered) return;
          rendered = signature;
          host.replaceChildren();
          window.google.accounts.id.renderButton(host, { theme, size: 'large', text: 'continue_with', locale: language, width: String(width), shape: 'rectangular' });
        };
        const scheduleRender = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(render); };
        render();
        resizeObserver = new ResizeObserver(scheduleRender);
        resizeObserver.observe(host);
        themeObserver = new MutationObserver(scheduleRender);
        themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      } catch (error) { if (active) setError((error as Error).message); }
    })();
    return () => { active = false; cancelAnimationFrame(frame); resizeObserver?.disconnect(); themeObserver?.disconnect(); };
  }, [language]);
  return <div className="google-sign-in">{!link && <p>{t('Your profile and uploaded files are stored for your use. You can delete your account and documents.')}</p>}<div className="google-button" ref={element} aria-label={t('Continue with Google')} inert={busy}/>{busy && <p role="status">{t('Signing in…')}</p>}{error && <p role="status">{t(error)}</p>}</div>;
}
