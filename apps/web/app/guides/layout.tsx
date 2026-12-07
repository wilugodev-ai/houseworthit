'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ClientHeader } from '../client-guide';
import { useLanguage } from '../language';
import styles from './guides.module.css';

export default function GuidesLayout({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  const pathname = usePathname();
  return <>
    <a className="skip" href="#guide-content">{t('Skip to main content')}</a>
    <ClientHeader active="guides"/>
    <main id="guide-content" className={styles.reading}>
      {pathname !== '/guides' && <Link className={styles.back} href="/guides">← {t('All guides')}</Link>}
      {children}
    </main>
  </>;
}
