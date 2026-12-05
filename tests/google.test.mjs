import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

test('Google verification, explicit linking, session issuance and identity isolation', async () => {
  process.env.DATA_DIRECTORY = await mkdtemp(join(tmpdir(), 'hwi-google-test-'));
  process.env.GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';
  const require = createRequire(new URL('../apps/api/package.json', import.meta.url));
  const { OAuth2Client } = require('google-auth-library');
  const { verifyGoogle, googleIdentity } = await import('../apps/api/dist/google.js');
  await assert.rejects(() => verifyGoogle('not-a-jwt', process.env.GOOGLE_CLIENT_ID));
  assert.throws(() => googleIdentity({ sub: '1', email: 'x@example.com', email_verified: false }));
  const { AccountsController } = await import('../apps/api/dist/accounts.js');
  const { store } = await import('../apps/api/dist/storage.js');
  const api = new AccountsController();
  const request = { headers: { 'x-houseworthit': '1' } };
  let cookie;
  const response = { setHeader(name, value) { if (name === 'Set-Cookie') cookie = value.split(';')[0]; } };
  let payload = { sub: 'google-1', email: 'buyer@example.com', name: 'Buyer', email_verified: true };
  const original = OAuth2Client.prototype.verifyIdToken;
  OAuth2Client.prototype.verifyIdToken = async function (options) {
    assert.equal(options.audience, process.env.GOOGLE_CLIENT_ID);
    return { getPayload: () => payload };
  };
  try {
    await assert.rejects(() => api.google({ credential: 'test' }, { headers: {} }, response));
    // A first-time Google user can sign in without a separate checkbox.
    const user = await api.google({ credential: 'test' }, request, response);
    assert.equal(user.googleLinked, true); assert.equal(user.hash, undefined);
    assert.equal((await api.profile({ headers: { cookie } })).id, user.id);
    payload = { ...payload, email: 'updated@example.com' };
    assert.equal((await api.google({ credential: 'test' }, request, response)).id, user.id);
    const existing = await api.register({ email: 'existing@example.com', name: 'Existing', password: 'long-password-for-test', consent: true }, request, response);
    const ownerCookie = cookie;
    payload = { ...payload, sub: 'google-2', email: existing.email };
    await assert.rejects(() => api.google({ credential: 'test' }, request, response), /password first/);
    const linked = await api.google({ credential: 'test', link: true }, { headers: { ...request.headers, cookie: ownerCookie } }, response);
    assert.equal(linked.id, existing.id); assert.equal(linked.googleLinked, true);
    assert.equal((await api.google({ credential: 'test' }, request, response)).id, existing.id);
    payload = { ...payload, sub: 'different-google-account' };
    await assert.rejects(() => api.google({ credential: 'test', link: true }, { headers: { ...request.headers, cookie: ownerCookie } }, response));

    // Independent visitors must not consume one site-wide Google sign-in budget.
    for (let i = 0; i < 35; i++) {
      payload = { ...payload, sub: `visitor-${i}`, email: `visitor-${i}@example.com` };
      const visitor = await api.google({ credential: 'test' }, { ...request, ip: `visitor-ip-${i}` }, response);
      assert.equal(visitor.email, payload.email);
    }
    // Invalid credentials are throttled by IP without blocking other visitors.
    for (let i = 0; i < 30; i++) await assert.rejects(() => api.google({}, { ...request, ip: 'bad-credential-ip' }, response), /Invalid Google credential/);
    await assert.rejects(() => api.google({}, { ...request, ip: 'bad-credential-ip' }, response), /Too many attempts/);
    payload = { ...payload, sub: 'after-flood', email: 'after-flood@example.com' };
    assert.equal((await api.google({ credential: 'test' }, { ...request, ip: 'unrelated-ip' }, response)).email, payload.email);
    // A verified Google identity still has its own budget across IP addresses.
    payload = { ...payload, sub: 'repeated-subject', email: 'repeated@example.com' };
    for (let i = 0; i < 30; i++) await api.google({ credential: 'test' }, { ...request, ip: `repeated-ip-${i}` }, response);
    await assert.rejects(() => api.google({ credential: 'test' }, { ...request, ip: 'repeated-ip-31' }, response), /Too many attempts/);

    // The conditional database update must detect a competing link after reads.
    const raceOwner = await api.register({ email: 'race@example.com', name: 'Race owner', password: 'long-password-for-test', consent: true }, { ...request, ip: 'race-ip' }, response);
    const raceCookie = cookie;
    const originalLink = store.linkGoogle.bind(store);
    payload = { ...payload, sub: 'losing-subject', email: raceOwner.email };
    store.linkGoogle = async (userId, subject) => {
      assert.equal(await originalLink(userId, 'winning-subject'), true);
      return originalLink(userId, subject);
    };
    try {
      await assert.rejects(() => api.google({ credential: 'test', link: true }, { headers: { ...request.headers, cookie: raceCookie }, ip: 'race-ip' }, response), /Unable to connect/);
      assert.equal((await store.userByGoogle('winning-subject')).id, raceOwner.id);
      assert.equal(await store.userByGoogle('losing-subject'), undefined);
    } finally { store.linkGoogle = originalLink; }
    assert.equal(await store.linkGoogle(raceOwner.id, 'winning-subject'), true, 'repeat links are idempotent');
    assert.equal(await store.linkGoogle('missing-user', 'unused-subject'), false);
  } finally { OAuth2Client.prototype.verifyIdToken = original; }
});
