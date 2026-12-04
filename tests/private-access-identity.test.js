import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { AccessConfigurationError, AccessKeyUnavailableError, verifyAccessIdentity } from '../private-arcade/access-identity.js';

const issuer = 'https://private-arcade-fixture.cloudflareaccess.com';
const audience = 'a'.repeat(64);
const now = Date.UTC(2026, 11, 3, 19, 30);
const seconds = now / 1000;
const env = { ACCESS_TEAM_DOMAIN: issuer, ACCESS_AUD: audience, ACCESS_ADMIN_EMAILS: 'Admin@example.test, Owner@example.test' };
const claims = { iss: issuer, aud: [audience], iat: seconds - 10, nbf: seconds - 10, exp: seconds + 3600,
  sub: '638b64c2-169e-4cf9-a05e-683220059eea', email: 'Admin@example.test', type: 'app' };
const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
let primary, successor, another;

async function generate(kid) {
  const { privateKey, publicKey } = await crypto.subtle.generateKey({ ...algorithm, modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
  const exported = await crypto.subtle.exportKey('jwk', publicKey);
  return { privateKey, jwk: { kid, kty: exported.kty, alg: exported.alg, use: 'sig', n: exported.n, e: exported.e } };
}

before(async () => {
  [primary, successor, another] = await Promise.all([generate('first'), generate('next'), generate('other')]);
});

const encoded = value => Buffer.from(JSON.stringify(value)).toString('base64url');

async function token(patch = {}, key = primary, header = {}) {
  const signed = `${encoded({ alg: 'RS256', kid: key.jwk.kid, typ: 'JWT', ...header })}.${encoded({ ...claims, ...patch })}`;
  const signature = await crypto.subtle.sign(algorithm, key.privateKey, new TextEncoder().encode(signed));
  return `${signed}.${Buffer.from(signature).toString('base64url')}`;
}

function request(assertion, extra = {}) {
  const headers = new Headers(extra);
  if (assertion) headers.set('cf-access-jwt-assertion', assertion);
  return new Request('https://arcade.example.test/private/scores', { headers });
}

const keys = (...jwk) => Response.json({ keys: jwk });
const validKeyFetch = async () => keys(primary.jwk);
const unreachableFetch = () => assert.fail('invalid credentials should not request signing keys');

test('checks a signed application assertion and grants administration only to configured exact email addresses', async () => {
  let calls = 0;
  const fetcher = async (endpoint, options) => {
    calls++;
    assert.equal(endpoint, `${issuer}/cdn-cgi/access/certs`);
    assert.equal(options.redirect, 'manual');
    assert.equal(options.cache, 'no-store');
    assert.ok(options.signal instanceof AbortSignal);
    assert.deepEqual(options.headers, { accept: 'application/json' });
    return keys(primary.jwk);
  };
  const configuration = { ...env, ACCESS_TEAM_DOMAIN: 'Private-Arcade-Fixture.cloudflareaccess.com/' };
  assert.deepEqual(await verifyAccessIdentity(request(await token({}, primary, { typ: undefined })), configuration, { fetcher, now }),
    { id: claims.sub, email: 'admin@example.test', admin: true });
  for (const email of ['admin+room@example.test', 'admin@example.test.other.test', 'member@example.test']) {
    const assertion = await token({ email }, primary);
    const headers = { 'cf-access-authenticated-user-email': 'admin@example.test', 'x-admin': 'true' };
    assert.deepEqual(await verifyAccessIdentity(request(assertion, headers), env, { fetcher, now }), { id: claims.sub, email, admin: false });
  }
  assert.deepEqual(await verifyAccessIdentity(request(await token()), { ...env, ACCESS_ADMIN_EMAILS: '' }, { fetcher, now }),
    { id: claims.sub, email: 'admin@example.test', admin: false });
  assert.equal(calls, 1);
});

test('rejects identity headers, unverified assertions, foreign scopes and invalid time claims before fetching keys', async () => {
  const assertion = await token();
  const options = { fetcher: unreachableFetch, now };
  assert.equal(await verifyAccessIdentity(request(null, { cookie: `CF_Authorization=${assertion}`, authorization: `Bearer ${assertion}`,
    'cf-access-authenticated-user-email': 'admin@example.test' }), env, options), null);
  const wrongClaims = [
    { aud: ['b'.repeat(64)] }, { aud: [audience, 1] }, { iss: `${issuer}/` }, { type: 'org' }, { type: undefined },
    { exp: seconds }, { exp: `${seconds + 100}` }, { iat: seconds + 1 }, { nbf: seconds + 1 }, { nbf: null },
    { iat: undefined }, { email: ' admin@example.test' }, { email: undefined }, { email_verified: false }, { sub: '' }, { sub: null }
  ];
  for (const patch of wrongClaims) assert.equal(await verifyAccessIdentity(request(await token(patch)), env, options), null);
  const wrongHeaders = [{ alg: 'none' }, { alg: 'HS256' }, { kid: undefined }, { typ: 'something else' },
    { jku: 'https://fixtures.example.test/certs' }, { crit: ['custom'] }];
  for (const header of wrongHeaders) assert.equal(await verifyAccessIdentity(request(await token({}, primary, header)), env, options), null);
  assert.equal(await verifyAccessIdentity(request(assertion + ',' + assertion), env, options), null);
  assert.equal(await verifyAccessIdentity(request('x'.repeat(16_385)), env, options), null);
});

test('rejects unreadable signatures, assertions signed by unrelated keys and changes to signed claims', async () => {
  const valid = await token({ email: 'member@example.test' });
  const [header, , signature] = valid.split('.');
  const validKey = { fetcher: validKeyFetch, now };
  assert.equal(await verifyAccessIdentity(request(`${header}.${encoded(claims)}.${signature}`), env, validKey), null);
  assert.equal(await verifyAccessIdentity(request(await token({}, another, { kid: primary.jwk.kid })), env, validKey), null);
  assert.equal(await verifyAccessIdentity(request(`${valid}=`), env, validKey), null);
});

test('restricts the issuer configuration to an HTTPS Cloudflare team and a single application audience', async () => {
  const req = request(await token());
  const options = { fetcher: unreachableFetch, now };
  for (const invalid of ['http://private-arcade-fixture.cloudflareaccess.com', `${issuer}:443`, `${issuer}/elsewhere`,
    `${issuer}?a=1`, `${issuer}#x`, 'https://cloudflareaccess.com', `${issuer}.example.test`,
    'https://private-arcade-fixture.cloudflareaccess.com@example.test', 'https://127.0.0.1']) {
    await assert.rejects(verifyAccessIdentity(req, { ...env, ACCESS_TEAM_DOMAIN: invalid }, options), AccessConfigurationError);
  }
  await assert.rejects(verifyAccessIdentity(req, { ...env, ACCESS_AUD: `*${audience}` }, options), AccessConfigurationError);
  await assert.rejects(verifyAccessIdentity(req, { ...env, ACCESS_ADMIN_EMAILS: '@example.test' }, options), AccessConfigurationError);
});

test('refreshes for a rotated key and caps repeated refreshes for missing keys', async () => {
  let calls = 0;
  const fetcher = async () => ++calls === 1 ? keys(primary.jwk) : keys(primary.jwk, successor.jwk);
  const first = request(await token());
  const next = request(await token({}, successor));
  const missing = request(await token({}, another));
  assert.ok(await verifyAccessIdentity(first, env, { fetcher, now }));
  assert.ok(await verifyAccessIdentity(next, env, { fetcher, now: now + 1 }));
  assert.equal(calls, 2);
  assert.equal(await verifyAccessIdentity(missing, env, { fetcher, now: now + 2 }), null);
  assert.equal(calls, 2);
  assert.equal(await verifyAccessIdentity(missing, env, { fetcher, now: now + 30_002 }), null);
  assert.equal(calls, 3);
  assert.ok(await verifyAccessIdentity(first, env, { fetcher, now: now + 30_003 }));
});

test('key outages fail closed when cached keys expire and do not cause rapid retries', async () => {
  let calls = 0;
  const fetcher = async () => {
    if (++calls === 1) return keys(primary.jwk);
    throw new Error('fixture transport unavailable');
  };
  const req = request(await token());
  assert.ok(await verifyAccessIdentity(req, env, { fetcher, now }));
  assert.ok(await verifyAccessIdentity(req, env, { fetcher, now: now + 299_999 }));
  await assert.rejects(verifyAccessIdentity(req, env, { fetcher, now: now + 300_000 }), AccessKeyUnavailableError);
  await assert.rejects(verifyAccessIdentity(req, env, { fetcher, now: now + 305_000 }), AccessKeyUnavailableError);
  assert.equal(calls, 2);
});

test('rejects HTTP redirects, oversized key documents and ambiguous or unsuitable key records', async () => {
  const req = request(await token());
  const badSources = [
    () => Response.redirect('https://fixtures.example.test/certs'),
    () => new Response('{"keys":[]}', { headers: { 'content-length': '1000000' } }),
    () => new Response(' '.repeat(65_537)),
    () => keys(primary.jwk, { ...successor.jwk, kid: primary.jwk.kid }),
    () => keys({ ...primary.jwk, use: 'enc' }),
    () => keys({ ...primary.jwk, alg: 'PS256' }),
    () => keys({ ...primary.jwk, key_ops: ['sign'] }),
    () => keys({ ...primary.jwk, key_ops: ['verify', 'sign'] }),
    () => keys({ ...primary.jwk, kty: 'EC' }),
    () => keys({ ...primary.jwk, n: 'g'.repeat(342) })
  ];
  for (const fetcher of badSources) await assert.rejects(verifyAccessIdentity(req, env, { fetcher, now }), AccessKeyUnavailableError);
});

test('cancels the JWKS transport when its deadline expires', async context => {
  const req = request(await token());
  let onFetch;
  const started = new Promise(resolve => { onFetch = resolve; });
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const verification = verifyAccessIdentity(req, env, { now, fetcher(_url, { signal }) {
    onFetch(signal);
    return new Promise(() => {});
  } });
  const signal = await started;
  const unavailable = assert.rejects(verification, AccessKeyUnavailableError);
  context.mock.timers.tick(4_000);
  await unavailable;
  assert.equal(signal.aborted, true);
});
