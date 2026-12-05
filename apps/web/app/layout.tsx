import type { Metadata, Viewport } from 'next';
import './globals.css';
import './appearance.css';
import './market.css';
import './navigation.css';
import './financial-picture.css';
import { AppearanceController } from './appearance';
import { LanguageProvider } from './language';
import './user-menu.css';
import PageBackground from './page-background';
import './page-background.css';
import { InstallAppProvider, InstalledNavigation } from './install-app';
import './install-app.css';
export const metadata: Metadata = {
  title: 'HouseWorthIt — Home budgets & rental property returns',
  description: 'Plan a Florida home budget, understand ownership and closing costs, and explore rental cash flow, risk and federal property deductions.',
  applicationName: 'HouseWorthIt',
  appleWebApp: { capable: true, title: 'HouseWorthIt', statusBarStyle: 'default' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#203d36' };
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: `(function(){var p='system';try{var v=localStorage.getItem('houseworthit-appearance');if(v==='light'||v==='dark')p=v;}catch(e){}var r=document.documentElement;r.dataset.appearance=p;r.dataset.theme=p==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):p;})();` }}/></head><body><LanguageProvider><InstallAppProvider><AppearanceController/><PageBackground/><div className="site-content">{children}<InstalledNavigation/></div></InstallAppProvider></LanguageProvider></body></html>;
}
