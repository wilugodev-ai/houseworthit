import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

const base = process.argv[2];
if (!base || !/^https:\/\/(?:www\.)?houseworthit\.com$/.test(base)) throw new Error('Supply the HouseWorthIt HTTPS origin.');
const accounts = [];
const password = randomBytes(24).toString('base64url');
const address = { line1: '10 Example Street', line2: 'Unit 2', city: 'Example City', region: 'FL', postalCode: '33101', country: 'United States' };
async function request(path, method = 'GET', body, cookie, origin = base) {
  return fetch(`${base}/api/${path}`, { method, headers: { Origin: origin, 'x-houseworthit': '1', ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(60000) });
}

try {
  assert.equal((await fetch(`${base}/account/profile`)).status, 200);
  for (let i = 0; i < 2; i++) {
    const email = `hwi-profile-${Date.now()}-${i}@example.invalid`;
    const response = await request('auth/register', 'POST', { name: 'Synthetic Profile Check', email, password, consent: true, phone: '+1 202 555 0100', address });
    assert.equal(response.status, 201);
    const user = await response.json();
    accounts.push({ email, user, cookie: response.headers.get('set-cookie').split(';')[0] });
    assert.equal(user.phone, '+1 202 555 0100');
    assert.deepEqual(user.address, address);
  }
  const [first, second] = accounts;
  const details = { name: 'Updated Synthetic Profile', email: first.email, phone: '+1 202 555 0101', address: { ...address, line2: 'Unit 3' } };
  assert.equal((await request('profile/details', 'PUT', details)).status, 401);
  assert.equal((await request('profile/details', 'PUT', details, first.cookie, 'https://untrusted.example')).status, 403);
  assert.equal((await request('profile/details', 'PUT', details, first.cookie)).status, 200);
  const saved = await (await request('profile', 'GET', undefined, first.cookie)).json();
  assert.equal(saved.name, details.name);
  assert.equal(saved.phone, details.phone);
  assert.deepEqual(saved.address, details.address);
  assert.equal((await (await request('profile', 'GET', undefined, second.cookie)).json()).name, second.user.name);
  const financial = { annualIncome: 100000, monthlyDebts: 300, savings: 80000, targetPrice: 350000, employment: 'Employed', creditRange: 'Not sure', timeline: 'Exploring', zip: '' };
  assert.equal((await request('profile', 'PUT', financial, first.cookie)).status, 200);
  assert.deepEqual((await (await request('profile', 'GET', undefined, first.cookie)).json()).address, details.address);
  const newEmail = `updated-${first.email}`;
  assert.equal((await request('profile/details', 'PUT', { ...details, email: newEmail }, first.cookie)).status, 401);
  assert.equal((await request('profile/details', 'PUT', { ...details, email: second.email, currentPassword: password }, first.cookie)).status, 400);
  assert.equal((await request('profile/details', 'PUT', { ...details, email: newEmail, currentPassword: password }, first.cookie)).status, 200);
  assert.equal((await request('auth/login', 'POST', { email: first.email, password })).status, 401);
  assert.equal((await request('auth/login', 'POST', { email: newEmail, password })).status, 200);
  assert.equal((await (await request('profile', 'GET', undefined, first.cookie)).json()).profile.annualIncome, financial.annualIncome);
  const market = await (await request('market')).json();
  assert.equal(market.series.length, 2);
  assert.ok(market.series.every(item => item.observation && typeof item.observation.value === 'number' && /^\d{4}-\d{2}-\d{2}$/.test(item.observation.date)));
  console.log(JSON.stringify({ result: 'Hosted profile registration, editing, email confirmation, uniqueness, isolation and financial preservation passed.', market: market.series.map(({ id, observation, cached }) => ({ id, observation, cached })) }));
} finally {
  let removed = 0;
  for (const account of accounts) {
    try {
      assert.equal((await request('profile', 'DELETE', undefined, account.cookie)).status, 200);
      assert.equal((await request('profile', 'GET', undefined, account.cookie)).status, 401);
      removed++;
    } catch { console.error('A synthetic profile test account needs cleanup.'); process.exitCode = 1; }
  }
  console.log(`Removed ${removed} synthetic profile test accounts.`);
}
