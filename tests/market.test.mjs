import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseObservation, isStale, createMarketLoader, publishedSnapshot } from '../apps/web/app/lib/market.ts';

const now = new Date('2026-10-26T12:00:00Z');
test('market parser reads the labeled observation and preserves its publication date', () => {
  assert.deepEqual(parseObservation('<p>2026-10-22: <span class="series-meta-observation-value">7.32</span></p>', now), { date: '2026-10-22', value: 7.32 });
});

test('market parser rejects unavailable, unrelated, invalid, and future data', () => {
  for (const html of [
    '<html>Service unavailable 503</html>',
    '<p>2026-10-22: <span class="other">7.32</span></p>',
    '2026-10-22: <span class="series-meta-observation-value">.</span>',
    '2026-02-30: <span class="series-meta-observation-value">4.96</span>',
    '2099-10-22: <span class="series-meta-observation-value">4.96</span>',
    '2026-10-22: <span class="series-meta-observation-value">100</span>',
  ]) assert.throws(() => parseObservation(html, now));
});

test('staleness respects daily and weekly publication schedules', () => {
  const observation = { date: '2026-10-19', value: 5 };
  assert.equal(isStale(observation, 'DGS10', now), true);
  assert.equal(isStale(observation, 'MORTGAGE30US', now), false);
  assert.equal(isStale({ ...observation, date: '2026-10-22' }, 'DGS10', now), false);
});

const publishedAt = new Date('2026-11-14T18:00:00Z');
const htmlObservation = (date, value) => `<p>${date}: <span class="series-meta-observation-value">${value}</span></p>`;

test('an upstream outage returns dated official publications, never blank or fake current values', async () => {
  const loader = createMarketLoader(async () => { throw new Error('Timeout'); });
  const series = await loader(publishedAt);
  assert.deepEqual(series.map(item => item.observation), [{ date: '2026-11-12', value: 7.11 }, { date: '2026-11-12', value: 5.1 }]);
  assert.ok(series.every(item => item.cached && !item.stale));
  const old = await loader(new Date('2026-11-30T18:00:00Z'));
  assert.ok(old.every(item => item.cached && item.stale));
  assert.deepEqual(old.map(item => item.observation), series.map(item => item.observation));
});

test('refreshes preserve the newest successful observation after failures and older responses', async () => {
  let mode = 'fresh';
  const loader = createMarketLoader(async url => {
    if (mode === 'failure') throw new Error('Unavailable');
    const mortgage = url.includes('MORTGAGE30US');
    return new Response(htmlObservation(mode === 'older' ? '2026-11-05' : '2026-11-13', mortgage ? 7.08 : 5.08));
  });
  const fresh = await loader(publishedAt);
  assert.ok(fresh.every(item => !item.cached && item.observation.date === '2026-11-13'));
  mode = 'failure';
  const failure = await loader(new Date(publishedAt.getTime() + 3600001));
  assert.ok(failure.every(item => item.cached));
  assert.deepEqual(failure.map(item => item.observation), fresh.map(item => item.observation));
  mode = 'older';
  const older = await loader(new Date(publishedAt.getTime() + 3660002));
  assert.deepEqual(older.map(item => item.observation), fresh.map(item => item.observation));
});

test('concurrent requests share a refresh and partial failures retain the other publication', async () => {
  let calls = 0;
  const loader = createMarketLoader(async url => {
    calls++;
    if (url.includes('DGS10')) return new Response('Unavailable', { status: 503 });
    return new Response(htmlObservation('2026-11-13', 7.08));
  });
  const [first, second] = await Promise.all([loader(publishedAt), loader(publishedAt)]);
  assert.equal(calls, 2);
  assert.deepEqual(first, second);
  assert.equal(first[0].cached, false);
  assert.equal(first[1].cached, true);
  assert.deepEqual(first[1].observation, publishedSnapshot(publishedAt)[1].observation);
  await loader(new Date(publishedAt.getTime() + 1000));
  assert.equal(calls, 2, 'failed sources use a short retry backoff');
});
