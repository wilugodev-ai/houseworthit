export type MarketId = 'MORTGAGE30US' | 'DGS10';
export type Observation = { date: string; value: number };
export type MarketSeries = {
  id: MarketId;
  name: string;
  source: string;
  sourceUrl: string;
  frequency: string;
  observation: Observation | null;
  stale: boolean;
  cached?: boolean;
};

export const marketSources = [
  { id: 'MORTGAGE30US', name: '30-year fixed mortgage average', source: 'Freddie Mac PMMS via FRED', sourceUrl: 'https://fred.stlouisfed.org/series/MORTGAGE30US', frequency: 'Weekly' },
  { id: 'DGS10', name: '10-year U.S. Treasury yield', source: 'Federal Reserve H.15 via FRED', sourceUrl: 'https://fred.stlouisfed.org/series/DGS10', frequency: 'Daily on business days' },
] as const;

// Last-known publications verified against the linked official FRED pages on
// November 14, 2026. These are dated observations, never simulated live quotes.
// A cold start can still show useful data if the upstream website times out.
const publishedObservations: Record<MarketId, Observation> = {
  MORTGAGE30US: { date: '2026-11-12', value: 7.11 },
  DGS10: { date: '2026-11-12', value: 5.10 },
};

export function publishedSnapshot(now = new Date()): MarketSeries[] {
  return marketSources.map(source => ({ ...source, observation: { ...publishedObservations[source.id] }, stale: isStale(publishedObservations[source.id], source.id, now), cached: true }));
}

// Static HTML and the first browser render must use the same clock. The client
// recalculates publication age after mounting, before starting its refresh.
export function initialPublishedSnapshot(): MarketSeries[] {
  return publishedSnapshot(new Date('2026-11-14T00:00:00Z'));
}

// Keep successful observations through temporary upstream failures. Coalesce
// concurrent requests and back off after an outage instead of making each
// visitor wait for the same failing source. Cold starts use the dated snapshot.
export function createMarketLoader(fetchSource: typeof fetch = fetch) {
  let cached = publishedSnapshot();
  let nextRefresh = 0;
  let pending: Promise<MarketSeries[]> | undefined;
  const dated = (now: Date) => cached.map(item => ({ ...item, observation: item.observation && { ...item.observation }, stale: !!item.observation && isStale(item.observation, item.id, now) }));
  return async (now = new Date()): Promise<MarketSeries[]> => {
    if (now.getTime() < nextRefresh) return dated(now);
    if (pending) return pending;
    pending = Promise.all(marketSources.map(async (source): Promise<MarketSeries> => {
      const previous = cached.find(item => item.id === source.id)!;
      try {
        const response = await fetchSource(source.sourceUrl, { cache: 'no-store', signal: AbortSignal.timeout(5000), headers: { Accept: 'text/html' } });
        if (!response.ok) throw new Error('Source unavailable');
        const observation = parseObservation(await response.text(), now);
        if (previous.observation && observation.date < previous.observation.date) throw new Error('Source returned an older publication');
        return { ...source, observation, stale: isStale(observation, source.id, now), cached: false };
      } catch {
        return { ...previous, cached: true, stale: !!previous.observation && isStale(previous.observation, source.id, now) };
      }
    })).then(series => {
      cached = series;
      nextRefresh = now.getTime() + (series.some(item => item.cached) ? 60000 : 3600000);
      return dated(now);
    }).finally(() => { pending = undefined; });
    return pending;
  };
}

// Read only the explicitly labeled latest observation, never arbitrary numbers
// in page scripts, historical tables, or an error page.
export function parseObservation(html: string, now = new Date()): Observation {
  const match = html.match(/(\d{4}-\d{2}-\d{2}):\s*<span\s+class=["']series-meta-observation-value["']\s*>\s*(-?\d+(?:\.\d+)?)\s*<\/span>/);
  if (!match) throw new Error('The source did not contain a valid latest observation.');
  const date = match[1];
  const time = Date.parse(`${date}T00:00:00Z`);
  const value = Number(match[2]);
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date || time > now.getTime() + 86400000 || !Number.isFinite(value) || value < 0 || value > 25) {
    throw new Error('The published observation is outside supported bounds.');
  }
  return { date, value };
}

export function isStale(observation: Observation, id: MarketId, now = new Date()) {
  const ageDays = (now.getTime() - Date.parse(`${observation.date}T00:00:00Z`)) / 86400000;
  return ageDays > (id === 'MORTGAGE30US' ? 10 : 5);
}
