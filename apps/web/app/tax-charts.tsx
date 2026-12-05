'use client';

import { useId, useState } from 'react';
import { useLanguage } from './language';
import './tax-charts.css';

type Allocation = { purchasePrice: number; landAmount: number; buildingBasis: number };

export function BuildingAllocationChart({ allocation }: { allocation: Allocation | null }) {
  const { t, locale } = useLanguage();
  const id = useId();
  const [selected, setSelected] = useState<'building' | 'land'>('building');
  const money = (amount: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount);
  const percentage = (share: number) => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(share);
  const buildingShare = allocation ? allocation.buildingBasis / allocation.purchasePrice : 0;
  const landShare = allocation ? allocation.landAmount / allocation.purchasePrice : 0;
  const items = [
    { key: 'building' as const, label: 'Building', amount: allocation?.buildingBasis ?? 0, share: buildingShare },
    { key: 'land' as const, label: 'Land', amount: allocation?.landAmount ?? 0, share: landShare },
  ];
  return <figure className="tax-chart tax-allocation-chart" aria-labelledby={`${id}-title`} data-state={allocation ? 'ready' : 'empty'}>
    <figcaption id={`${id}-title`}>{t('Land & building split')}</figcaption>
    <div className="tax-allocation-layout">
      <div className="tax-donut">
        <svg viewBox="0 0 120 120" role="img" aria-label={allocation ? items.map(item => `${t(item.label)}: ${money(item.amount)}, ${percentage(item.share)}`).join('; ') : t('Enter the land allocation to draw this chart.')}>
          <circle className="tax-donut-track" cx="60" cy="60" r="48" fill="none" strokeWidth="14"/>
          {allocation && items.map((item, index) => <circle key={item.key} className={`tax-chart-color-${item.key}`} cx="60" cy="60" r="48" fill="none" strokeWidth="14" pathLength="100" strokeDasharray={`${item.share * 100} ${100 - item.share * 100}`} strokeDashoffset={index === 0 ? 0 : -buildingShare * 100} transform="rotate(-90 60 60)" opacity={selected === item.key ? 1 : .45}/>) }
        </svg>
        <div className="tax-donut-center" aria-hidden="true"><strong>{allocation ? percentage(selected === 'building' ? buildingShare : landShare) : '—'}</strong><span>{t(selected === 'building' ? 'Building' : 'Land')}</span><small>{t('of purchase price')}</small></div>
      </div>
      <div className="tax-chart-legend">{items.map(item => <button key={item.key} type="button" className="tax-chart-item" disabled={!allocation} aria-pressed={!!allocation && selected === item.key} onClick={() => setSelected(item.key)}>
        <span className={`tax-chart-dot tax-chart-color-${item.key}`} aria-hidden="true"/>
        <span className="tax-chart-item-label">{t(item.label)}<small>{t(item.key === 'building' ? 'Used for depreciation' : 'Excluded from depreciation')}</small></span>
        <span className="tax-chart-item-value">{allocation ? money(item.amount) : '—'}<small>{allocation ? percentage(item.share) : '—'}</small></span>
      </button>)}</div>
    </div>
    {allocation && <p className="tax-chart-help">{t('Select a category to highlight it.')}</p>}
  </figure>;
}

export function DeductionBreakdownChart({ interest, expenses, depreciation }: { interest: number; expenses: number; depreciation: number }) {
  const { t, locale } = useLanguage();
  const id = useId();
  const [selected, setSelected] = useState('depreciation');
  const money = (amount: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount);
  const percentage = (share: number) => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(share);
  const total = interest + expenses + depreciation;
  const items = [
    { key: 'interest', label: 'Rental mortgage interest', amount: interest },
    { key: 'expenses', label: 'Eligible operating expenses', amount: expenses },
    { key: 'depreciation', label: 'Building depreciation', amount: depreciation },
  ].map(item => ({ ...item, share: total > 0 ? item.amount / total : 0 }));
  const highlighted = items.find(item => item.key === selected)!;
  return <figure className="tax-chart tax-deduction-chart" aria-labelledby={`${id}-title`}>
    <figcaption id={`${id}-title`}>{t('Annual deduction breakdown')}</figcaption>
    <div className="tax-chart-bar" role="img" aria-label={items.map(item => `${t(item.label)}: ${money(item.amount)}, ${total > 0 ? percentage(item.share) : '—'}`).join('; ')}>
      {items.map(item => <span key={item.key} className={`tax-chart-color-${item.key}`} style={{ width: `${item.share * 100}%`, opacity: selected === item.key ? 1 : .45 }}/>) }
    </div>
    <div className="tax-chart-legend">{items.map(item => <button type="button" key={item.key} className="tax-chart-item" aria-pressed={selected === item.key} onClick={() => setSelected(item.key)}>
      <span className={`tax-chart-dot tax-chart-color-${item.key}`} aria-hidden="true"/>
      <span className="tax-chart-item-label">{t(item.label)}</span>
      <span className="tax-chart-item-value">{money(item.amount)}<small>{total > 0 ? percentage(item.share) : '—'}</small></span>
    </button>)}</div>
    <p className="tax-chart-help" aria-live="polite">{total > 0 ? <>{t(highlighted.label)}: <strong>{percentage(highlighted.share)}</strong> {t('of modeled deductions')}</> : t('No deductions are modeled.')}</p>
  </figure>;
}
