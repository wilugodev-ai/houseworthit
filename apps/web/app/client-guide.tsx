'use client';

import Link from 'next/link';
import { useEffect, useId, useState, type ReactNode } from 'react';
import UserMenu from './user-menu';
import StickyHeader from './sticky-header';
import { useLanguage } from './language';
import './client-guide.css';

export function printClientPlan(plan: 'buyer' | 'investor') {
  document.documentElement.dataset.printPlan = plan;
  const expanded = [...document.querySelectorAll<HTMLDetailsElement>('[data-print-expand]')].filter(node => !node.open);
  expanded.forEach(node => { node.open = true; });
  window.addEventListener('afterprint', () => { expanded.forEach(node => { node.open = false; }); delete document.documentElement.dataset.printPlan; }, { once: true });
  requestAnimationFrame(() => window.print());
}

export function downloadClientCsv(csv: string, filename: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = filename;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function ClientHeader({ active }: { active?: 'buyer' | 'investor' | 'guides' }) {
  const { t, language, setLanguage } = useLanguage();
  useEffect(() => {
    function reveal() {
      if (!window.location.hash) return;
      let target: HTMLElement | null = null;
      try { target = document.getElementById(decodeURIComponent(window.location.hash.slice(1))); } catch { return; }
      for (let node = target?.parentElement; node; node = node.parentElement) if (node instanceof HTMLDetailsElement) node.open = true;
      if (target) requestAnimationFrame(() => target?.scrollIntoView({ block: 'start' }));
    }
    reveal(); window.addEventListener('hashchange', reveal);
    return () => window.removeEventListener('hashchange', reveal);
  }, []);
  return <StickyHeader><header className="header wrap client-header"><Link href="/" className="brand">houseworthit<span className="brand-dot">.</span></Link>
    <nav aria-label={t('Main navigation')}><Link href="/homebuyers" aria-current={active === 'buyer' ? 'page' : undefined}>{t('Homebuyers')}</Link><Link href="/investors" aria-current={active === 'investor' ? 'page' : undefined}>{t('Investors')}</Link><Link href="/guides" aria-current={active === 'guides' ? 'location' : undefined}>{t('Guides')}</Link></nav>
    <div className="client-header-controls"><div className="client-language" role="group" aria-label={t('Language')}><button type="button" lang="en" aria-label={t('Switch to English')} aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button><button type="button" lang="es" aria-label={t('Switch to Spanish')} aria-pressed={language === 'es'} onClick={() => setLanguage('es')}>ES</button></div><UserMenu/></div>
  </header></StickyHeader>;
}

export function ClientWelcome({ illustration }: { illustration: ReactNode }) {
  const { t } = useLanguage();
  return <section className="hero wrap client-welcome"><div className="hero-copy"><span className="eyebrow">{t('A CLEARER START FOR YOUR FLORIDA PROPERTY')}</span><h1>{t('Your property questions.')}<br/><em>{t('Clearer answers.')}</em></h1><p>{t('One place to understand your home budget, rental returns and the risks behind the numbers.')}</p>
    <div className="client-actions"><Link className="button" href="/homebuyers">{t('Plan my home purchase')}</Link><Link className="button client-secondary" href="/investors">{t('Analyze a rental')}</Link></div>
    <p className="client-reassurance">{t('No account needed to explore. Available in English and Spanish.')}</p>
  </div><div className="hero-art">{illustration}</div></section>;
}

export function GuideNumber({ label, value, onChange, unit = '$', help, min = 0, max = 1e9, required = false, placeholder }: { label: string; value: number | null; onChange: (n: number | null) => void; unit?: string; help?: string; min?: number; max?: number; required?: boolean; placeholder?: string }) {
  const { t } = useLanguage(); const id = useId();
  const [editing, setEditing] = useState(false); const [draft, setDraft] = useState('');
  const display = value === null ? '' : String(Math.round(value * 100) / 100);
  return <label className="guide-field" htmlFor={id}><span className="guide-field-title">{t(label)}</span><div className="unit-input"><input id={id} type="number" inputMode="decimal" min={min} max={max} step="any" required={required} value={editing ? draft : display} placeholder={placeholder ? t(placeholder) : t('Enter amount')} aria-describedby={help ? `${id}-help` : undefined} onFocus={() => { setDraft(display); setEditing(true); }} onChange={event => { setDraft(event.target.value); if (event.target.value === '') onChange(null); else { const n = Number(event.target.value); if (Number.isFinite(n) && n >= min && n <= max) onChange(n); } }} onBlur={() => { if (draft.trim() === '') onChange(null); else { const n = Number(draft); if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n))); } setEditing(false); }}/><span>{t(unit)}</span></div>{help && <small id={`${id}-help`}>{t(help)}</small>}</label>;
}
