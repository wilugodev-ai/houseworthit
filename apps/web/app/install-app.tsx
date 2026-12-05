'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLanguage } from './language';

type InstallEvent = Event & { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
const InstallContext = createContext({ canInstall: false, installed: false, busy: false, message: '', install: async () => {} });

export function InstallAppProvider({ children }: { children: ReactNode }) {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const display = window.matchMedia('(display-mode: standalone)');
    const updateDisplay = () => setInstalled(display.matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    const beforeInstall = (event: Event) => { event.preventDefault(); setPrompt(event as InstallEvent); setMessage(''); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); setMessage('HouseWorthIt has been added to your device.'); };
    updateDisplay();
    display.addEventListener('change', updateDisplay);
    window.addEventListener('beforeinstallprompt', beforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => { display.removeEventListener('change', updateDisplay); window.removeEventListener('beforeinstallprompt', beforeInstall); window.removeEventListener('appinstalled', onInstalled); };
  }, []);
  async function install() {
    if (!prompt || busy) return;
    setBusy(true); setMessage('');
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      setMessage(choice.outcome === 'accepted' ? 'Follow the browser instructions to finish installation.' : 'You can install later from your browser menu.');
    } catch { setMessage('Use the browser-menu instructions below to install HouseWorthIt.'); }
    finally { setPrompt(null); setBusy(false); }
  }
  return <InstallContext.Provider value={{ canInstall: Boolean(prompt), installed, busy, message, install }}>{children}</InstallContext.Provider>;
}

export function InstallAction() {
  const { t } = useLanguage();
  const { canInstall, installed, busy, message, install } = useContext(InstallContext);
  return <div className="install-action">
    {installed ? <p>{t('HouseWorthIt is installed on this device.')}</p> : canInstall ? <button className="button" type="button" disabled={busy} onClick={install}>{t(busy ? 'Opening installer…' : 'Install HouseWorthIt')} <span aria-hidden="true">↓</span></button> : <p>{t('Follow the steps for your phone below. Installation options depend on your browser.')}</p>}
    <p role="status">{t(message)}</p>
  </div>;
}

export function InstalledNavigation() {
  const path = usePathname();
  const { t } = useLanguage();
  return <nav className="installed-navigation" aria-label={t('App navigation')}>
    {[['/', 'Home', '⌂'], ['/investors', 'Investors', '↗'], ['/account', 'Account', '○']].map(([href, label, icon]) => <Link href={href} key={href} aria-current={(href === '/' ? path === '/' : path.startsWith(href)) ? 'page' : undefined}><span aria-hidden="true">{icon}</span>{t(label)}</Link>)}
  </nav>;
}
