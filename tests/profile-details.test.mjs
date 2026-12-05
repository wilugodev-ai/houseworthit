import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';

test('personal details persist separately, belong to the session, and protect email changes', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'hwi-personal-profile-'));
  process.env.DATA_DIRECTORY = directory;
  process.env.GOOGLE_CLIENT_ID = 'profile-client.apps.googleusercontent.com';
  // Start with an old database to exercise the additive column migration.
  const legacy = new DatabaseSync(join(directory, 'houseworthit.sqlite'));
  legacy.exec("CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, profile TEXT NOT NULL DEFAULT '{}')");
  legacy.prepare('INSERT INTO users VALUES (?,?,?,?,?,?)').run('legacy', 'legacy@example.com', 'Legacy', 'unused', 'unused', '{}');
  legacy.close();
  const { AccountsController } = await import('../apps/api/dist/accounts.js');
  const { store } = await import('../apps/api/dist/storage.js');
  const api = new AccountsController();
  let cookie;
  const response = { setHeader(name, value) { if (name === 'Set-Cookie') cookie = value.split(';')[0]; } };
  const request = { headers: { 'x-houseworthit': '1' }, ip: 'profile-test' };
  const withSession = value => ({ ...request, headers: { ...request.headers, cookie: value } });
  const password = 'profile-test-password';
  const address = { line1: '10 Example Street', line2: 'Unit 2', city: 'Miami', region: 'FL', postalCode: '33101', country: 'United States' };
  const emptyAddress = Object.fromEntries(Object.keys(address).map(key => [key, '']));
  const old = await store.userByEmail('legacy@example.com');
  assert.equal(old.phone, '');
  assert.equal(old.address, '{}');
  await store.createSession('legacy-session', old.id, Date.now() + 60000);

  const first = await api.register({ name: 'First Person', email: 'first@example.com', password, consent: true, phone: '+1 (305) 555-0100', address }, request, response);
  const firstCookie = cookie;
  const firstRequest = withSession(firstCookie);
  assert.equal(first.phone, '+1 (305) 555-0100');
  assert.deepEqual(first.address, address);
  const second = await api.register({ name: 'Second Person', email: 'second@example.com', password, consent: true }, request, response);
  const secondRequest = withSession(cookie);
  assert.equal(second.phone, '');
  assert.deepEqual(second.address, emptyAddress);
  await assert.rejects(() => api.register({ name: 'Bad Contact', email: 'bad@example.com', password, consent: true, phone: 'abc' }, request, response), /valid phone/);
  const details = { name: 'Updated Person', email: first.email, phone: '+44 20 7946 0018', address: { ...address, line1: '20 Example Road', postalCode: 'SW1A 1AA', country: 'United Kingdom' } };
  await assert.rejects(() => api.saveDetails(details, request), /sign in/);
  await assert.rejects(() => api.saveDetails(details, { headers: { cookie: firstCookie } }), /protection header/);
  await assert.rejects(() => api.saveDetails({ ...details, name: '' }, firstRequest), /valid name/);
  await assert.rejects(() => api.saveDetails({ ...details, email: 'bad\u0000@example.com' }, firstRequest), /valid email/);
  await assert.rejects(() => api.saveDetails({ ...details, phone: '123' }, firstRequest), /valid phone/);
  await assert.rejects(() => api.saveDetails({ ...details, address: { ...address, line1: 'x'.repeat(161) } }, firstRequest), /valid address/);
  const saved = await api.saveDetails({ ...details, id: second.id, google_sub: 'attacker' }, firstRequest);
  assert.equal(saved.id, first.id);
  assert.equal(saved.name, details.name);
  assert.equal(saved.hash, undefined);
  assert.equal(saved.google_sub, undefined);
  assert.equal((await api.profile(secondRequest)).name, second.name);
  assert.deepEqual((await api.profile(firstRequest)).address, details.address);
  const persisted = await store.userByEmail(first.email);
  assert.equal(persisted.phone, details.phone);
  assert.equal(JSON.parse(persisted.address).country, 'United Kingdom');
  const financial = { annualIncome: 100000, monthlyDebts: 300, savings: 50000, targetPrice: 350000, employment: 'Employed', creditRange: '740+', timeline: 'Exploring', zip: '33101' };
  await api.save(financial, firstRequest);
  assert.equal((await api.profile(firstRequest)).phone, details.phone);
  await api.saveDetails({ ...details, phone: '' }, firstRequest);
  assert.equal((await api.profile(firstRequest)).profile.annualIncome, financial.annualIncome);

  const newDetails = { ...details, email: 'UPDATED@example.com' };
  await assert.rejects(() => api.saveDetails(newDetails, firstRequest), /Confirm your identity/);
  await assert.rejects(() => api.saveDetails({ ...newDetails, currentPassword: 'wrong' }, firstRequest), /password is incorrect/);
  assert.equal((await api.profile(firstRequest)).email, first.email);
  const changed = await api.saveDetails({ ...newDetails, currentPassword: password }, firstRequest);
  assert.equal(changed.email, 'updated@example.com');
  await assert.rejects(() => api.login({ email: first.email, password }, request, response), /incorrect/);
  assert.equal((await api.login({ email: changed.email, password }, request, response)).id, first.id);
  await assert.rejects(() => api.saveDetails({ ...newDetails, email: second.email, currentPassword: password }, firstRequest), /email is unavailable/);
  assert.equal((await api.profile(firstRequest)).email, changed.email);

  // A simultaneous email update must not let a stale snapshot overwrite it.
  const beforeRace = await store.userByEmail(changed.email);
  assert.equal(await store.updateDetails(beforeRace, { name: details.name, email: 'race-winner@example.com', phone: '', address: JSON.stringify(address) }), true);
  assert.equal(await store.updateDetails(beforeRace, { name: 'Stale', email: 'stale@example.com', phone: '', address: '{}' }), false);
  assert.equal(await store.linkGoogle(first.id, 'late-link', changed.email), false);
  assert.equal((await api.profile(firstRequest)).email, 'race-winner@example.com');

  const require = createRequire(new URL('../apps/api/package.json', import.meta.url));
  const { OAuth2Client } = require('google-auth-library');
  const original = OAuth2Client.prototype.verifyIdToken;
  let payload = { sub: 'profile-google', email: 'google@example.com', name: 'Google Person', email_verified: true, iat: Math.floor(Date.now() / 1000) };
  OAuth2Client.prototype.verifyIdToken = async function (options) { assert.equal(options.audience, process.env.GOOGLE_CLIENT_ID); return { getPayload: () => payload }; };
  try {
    const google = await api.google({ credential: 'test' }, request, response);
    assert.equal(google.newAccount, true);
    const googleRequest = withSession(cookie);
    const googleDetails = { name: google.name, email: 'google-contact@example.com', phone: '', address: emptyAddress };
    await assert.rejects(() => api.saveDetails(googleDetails, googleRequest), /Confirm your identity/);
    payload = { ...payload, sub: 'someone-else' };
    await assert.rejects(() => api.saveDetails({ ...googleDetails, googleCredential: 'test' }, googleRequest), /Google account connected/);
    payload = { ...payload, sub: 'profile-google', iat: Math.floor(Date.now() / 1000) - 600 };
    await assert.rejects(() => api.saveDetails({ ...googleDetails, googleCredential: 'test' }, googleRequest), /could not be verified/);
    payload = { ...payload, iat: Math.floor(Date.now() / 1000) };
    const updatedGoogle = await api.saveDetails({ ...googleDetails, googleCredential: 'test' }, googleRequest);
    assert.equal(updatedGoogle.email, googleDetails.email);
    const loginAgain = await api.google({ credential: 'test' }, request, response);
    assert.equal(loginAgain.id, google.id);
    assert.equal(loginAgain.email, googleDetails.email);
    assert.equal(loginAgain.newAccount, false);
    // A competing link invalidates the expected identity of an edit.
    const beforeLink = await store.userByEmail(second.email);
    assert.equal(await store.linkGoogle(second.id, 'new-linked-google', second.email), true);
    assert.equal(await store.updateDetails(beforeLink, { name: second.name, email: 'stale-link@example.com', phone: '', address: '{}' }), false);
  } finally { OAuth2Client.prototype.verifyIdToken = original; }
});
