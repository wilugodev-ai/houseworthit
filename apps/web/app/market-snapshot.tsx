'use client';
import { useLanguage } from './language';
import { useCallback, useEffect, useState } from 'react';
import { initialPublishedSnapshot, publishedSnapshot, type MarketSeries } from './lib/market';

function observationDate(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
}

export default function MarketSnapshot() {
  const { t, locale } = useLanguage();
  const [series, setSeries] = useState<MarketSeries[]>(initialPublishedSnapshot);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/market', { cache: 'no-store', signal });
      if (!response.ok) throw new Error('Market data is temporarily unavailable.');
      const data = await response.json();
      if (!Array.isArray(data.series) || data.series.length !== 2) throw new Error('Market data is temporarily unavailable.');
      setSeries(data.series);
    } catch (failure) {
      if (signal?.aborted) return;
      setSeries(previous => previous.map(item => ({ ...item, cached: true })));
      setError('Showing the last available publication while the source is unavailable.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setSeries(publishedSnapshot());
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <section className="market-snapshot" aria-label={t("Mortgage and Treasury benchmarks")} aria-busy={loading}>
      {series.map(item => {
        const value = item.observation ? new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(item.observation.value) : null;
        const publication = item.observation
          ? `${t(`As of ${observationDate(item.observation.date, locale)}`)}${item.stale ? ` · ${t('Older publication')}` : ''}`
          : t('Published observation unavailable');
        const context = t(item.id === 'MORTGAGE30US'
          ? 'Average interest rate, not APR. Mortgage data © Freddie Mac, provided as is via FRED.'
          : '10-year constant-maturity yield, not a bond price.');
        const description = `${t(item.name)}: ${value ? `${value}%` : '—'}. ${publication}. ${t(item.source)}. ${context} ${t('Published benchmark, not a real-time quote or loan offer.')}`;

        return (
          <a className="market-series" key={item.id} href={item.sourceUrl} target="_blank" rel="noreferrer" title={description} aria-label={`${description} ${t('Open source in a new tab.')}`}>
            <span className="market-reading"><span className="market-symbol">{t(item.id === 'MORTGAGE30US' ? 'Mortgage 30Y' : 'US Treasury 10Y')}</span><strong>{value || '—'}{value && <span className="market-percent">%</span>}</strong></span>
            <small className="market-date">{publication}{item.cached && <> · {t('Last available publication')}</>}</small>
          </a>
        );
      })}
      <span className="market-status" role="status">{t(error || (loading ? 'Refreshing published rates…' : series.some(item => item.cached) ? 'Showing the last available publication while the source is unavailable.' : ''))}</span>
    </section>
  );
}
