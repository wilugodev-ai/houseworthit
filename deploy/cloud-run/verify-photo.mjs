import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../../apps/api/package.json', import.meta.url));
const sharp = require('sharp');
const base = process.argv[2];
if (!base || !/^https:\/\/(?:www\.)?houseworthit\.com$/.test(base)) throw new Error('Supply the HouseWorthIt HTTPS origin.');
const accounts = [];
const password = randomBytes(24).toString('base64url');
const source = await sharp({ create: { width: 640, height: 360, channels: 3, background: '#53735c' } }).png().toBuffer();
const replacement = await sharp({ create: { width: 300, height: 300, channels: 3, background: '#d4b791' } }).webp().toBuffer();
async function request(path, method = 'GET', body, cookie, origin = base) {
  return fetch(`${base}/api/${path}`, { method, headers: { Origin: origin, 'x-houseworthit': '1', ...(cookie ? { Cookie: cookie } : {}), ...(body && !(body instanceof FormData) ? { 'content-type': 'application/json' } : {}) }, body: body ? body instanceof FormData ? body : JSON.stringify(body) : undefined, signal: AbortSignal.timeout(60000) });
}
const upload = (bytes, type = 'image/png') => { const data = new FormData(); data.set('file', new Blob([bytes], { type }), 'synthetic-photo'); return data; };

try {
  assert.equal((await fetch(`${base}/account/profile`)).status, 200);
  for (let i = 0; i < 2; i++) {
    const email = `hwi-photo-${Date.now()}-${i}@example.invalid`;
    const response = await request('auth/register', 'POST', { name: 'Synthetic Photo Check', email, password, consent: true });
    assert.equal(response.status, 201);
    accounts.push({ cookie: response.headers.get('set-cookie').split(';')[0] });
  }
  const [first, second] = accounts;
  assert.equal((await request('profile/photo')).status, 401);
  assert.equal((await request('profile/photo', 'POST', upload(source), first.cookie, 'https://untrusted.example')).status, 403);
  assert.equal((await request('profile/photo', 'POST', upload(Buffer.from('not a photo')), first.cookie)).status, 400);
  const saved = await request('profile/photo', 'POST', upload(source), first.cookie);
  assert.equal(saved.status, 200, JSON.stringify(await saved.clone().json()));
  const firstVersion = (await saved.json()).photoVersion;
  assert.ok(firstVersion);
  const profile = await (await request('profile', 'GET', undefined, first.cookie)).json();
  assert.equal(profile.photoVersion, firstVersion);
  const image = await request('profile/photo', 'GET', undefined, first.cookie);
  assert.equal(image.status, 200);
  assert.match(image.headers.get('content-type'), /^image\/jpeg/);
  assert.match(image.headers.get('cache-control'), /no-store/);
  assert.equal(image.headers.get('x-content-type-options'), 'nosniff');
  const metadata = await sharp(Buffer.from(await image.arrayBuffer())).metadata();
  assert.equal(metadata.width, 512); assert.equal(metadata.height, 512); assert.equal(metadata.exif, undefined);
  assert.equal((await request('profile/photo', 'GET', undefined, second.cookie)).status, 404);
  const replaced = await request('profile/photo', 'POST', upload(replacement, 'image/webp'), first.cookie);
  assert.equal(replaced.status, 200);
  assert.notEqual((await replaced.json()).photoVersion, firstVersion);
  await request('profile/photo', 'DELETE', undefined, second.cookie);
  assert.equal((await request('profile/photo', 'GET', undefined, first.cookie)).status, 200);
  const removed = await request('profile/photo', 'DELETE', undefined, first.cookie);
  assert.equal(removed.status, 200); assert.equal((await removed.json()).photoVersion, null);
  assert.equal((await request('profile/photo', 'GET', undefined, first.cookie)).status, 404);
  // Leave one photo on the synthetic account to also exercise deletion cleanup.
  assert.equal((await request('profile/photo', 'POST', upload(source), first.cookie)).status, 200);
  console.log('Hosted photo upload, normalization, version persistence, replacement, removal, account isolation and origin checks passed.');
} finally {
  let removed = 0;
  for (const account of accounts) {
    try {
      assert.equal((await request('profile', 'DELETE', undefined, account.cookie)).status, 200);
      assert.equal((await request('profile/photo', 'GET', undefined, account.cookie)).status, 401);
      removed++;
    } catch { console.error('A synthetic photo test account needs cleanup.'); process.exitCode = 1; }
  }
  console.log(`Removed ${removed} synthetic photo test accounts and their photos.`);
}
