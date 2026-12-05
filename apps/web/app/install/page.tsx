'use client';
import Link from 'next/link';
import StickyHeader from '../sticky-header';
import UserMenu from '../user-menu';
import { InstallAction } from '../install-app';
import { useLanguage } from '../language';

export default function InstallPage() {
  const { t } = useLanguage();
  return <><StickyHeader><header className="header wrap"><Link className="brand" href="/">houseworthit.</Link><nav aria-label={t('Main navigation')}><Link href="/homebuyers">{t('Homebuyers')}</Link><UserMenu/></nav></header></StickyHeader>
    <main className="install-page wrap"><div className="install-intro"><img src="/app-icons/icon-192.png" width="84" height="84" alt=""/><span className="eyebrow">{t('YOUR HOME PLAN, WITH YOU')}</span><h1>{t('HouseWorthIt on your phone.')}</h1><p>{t('Add HouseWorthIt to your home screen for quick access to your calculators, property deductions, profile and documents.')}</p><InstallAction/><small>{t('This web app uses an internet connection. Your existing HouseWorthIt account works here; you may need to sign in again after installation.')}</small></div>
    <div className="install-guides"><section><h2>iPhone & iPad</h2><ol><li>{t('Open houseworthit.com in Safari.')}</li><li>{t('Open Share from the toolbar or More menu.')}</li><li>{t('Choose Add to Home Screen.')}</li><li>{t('If shown, enable Open as Web App, then tap Add.')}</li></ol><a href="https://support.apple.com/guide/iphone/iphea86e5236/ios" target="_blank" rel="noreferrer">{t('Apple installation guide')} ↗</a></section>
    <section><h2>Android</h2><ol><li>{t('Open houseworthit.com in Chrome.')}</li><li>{t('Tap Install HouseWorthIt above when available, or open the three-dot browser menu.')}</li><li>{t('Choose Add to home screen or Install app, then confirm Install.')}</li><li>{t('Open HouseWorthIt using its new home-screen icon.')}</li></ol><a href="https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DAndroid" target="_blank" rel="noreferrer">{t('Android installation guide')} ↗</a></section></div>
    <p className="install-footnote">{t('If installation is missing, open the site directly in Safari or Chrome instead of inside another app, and use a regular browser window.')}</p><Link className="button" href="/">{t('Back to the calculator')} ↗</Link>
    </main></>;
}
