import assert from 'node:assert/strict';
import test from 'node:test';
import { verifyAccessIdentity } from '../private-arcade/access-identity.js';
import { createPrivateArcade } from '../private-arcade/worker.js';
import { openAccessD1 } from './support/access-d1.js';

const origin = 'https://arcade.example.test';
const issuer = 'https://fixture-arcade.cloudflareaccess.com';
const audience = 'a'.repeat(64);
const now = Date.UTC(2026, 11, 4);
const minute = 60_000;
const api = '/access/api';
const account = '/account';
const owner = '/admin';
const activity = '/activity';
const gameId = 'petverse-online';
const fixtureIdentity = id => ({ id, email: id + '@example.test', admin: id === 'owner' });

function harness(context, identify) {
  const { db, sqlite, close } = openAccessD1();
  context.after(close);
  let time = now;
  let blocked = false;
  const fetched = [];
  const limitKeys = [];
  const env = {
    ACCESS_APP_ORIGIN: origin,
    ACCESS_TEAM_DOMAIN: issuer,
    ACCESS_AUD: audience,
    ACCESS_ADMIN_EMAILS: 'owner@example.test',
    ACCESS_DB: db,
    ACCESS_REQUEST_LIMIT: { async limit({ key }) { limitKeys.push(key); return { success: !blocked }; } },
    ASSETS: {
      async fetch(request) {
        const path = new URL(request.url).pathname;
        fetched.push({ path, method: request.method, range: request.headers.get('Range') });
        const body = request.method === 'HEAD' ? null : `<!doctype html><head></head><body>fixture ${path}</body>`;
        return new Response(body, { headers: { 'Content-Type': 'text/html', 'Cache-Control': 'public' } });
      }
    }
  };
  const worker = createPrivateArcade({
    identify: identify || (request => {
      const actor = request.headers.get('x-test-actor');
      return actor ? fixtureIdentity(actor) : null;
    }),
    clock: () => time
  });
  const request = (path, { actor, method = 'GET', headers, data, body } = {}) => {
    const h = new Headers({
      ...(actor ? { 'x-test-actor': actor } : {}),
      ...(method === 'POST' ? { Origin: origin, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json' } : {}),
      ...headers
    });
    const url = new URL(path, origin);
    return worker.fetch(new Request(url, { method, headers: h, body: body ?? (data === undefined ? undefined : JSON.stringify(data)) }), env);
  };
  const get = (path, actor) => request(api + path, { actor });
  const post = (path, actor, data, extra = {}) => request(api + path, { actor, method: 'POST', data, ...extra });
  const setStatus = async (id, status) => {
    const response = await post(owner + account, 'owner', { id, status });
    assert.equal(response.status, 200);
    return response.json();
  };
  const approve = async id => {
    assert.equal((await post('/request', id, {})).status, 200);
    await setStatus(id, 'approved');
  };
  return { request, get, post, setStatus, approve, sqlite, fetched, limitKeys, block() { blocked = true; },
    advance(ms) { time += ms; } };
}

test('entry pages, direct assets and owner resources check permissions before reading content', async context => {
  const { request, post, approve, fetched } = harness(context);
  const front = await request('/');
  assert.equal(front.status, 303);
  assert.match(front.headers.get('Location'), /^\/access\/\?next=/);
  const targets = [
    '/assets/arcade.js', '/assets/petverse/index.html', '/assets/petverse/game.js',
    '/assets/petverse/vendor/three/three.module.min.js', '/assets/local-art/tidal-rescue.webp',
    '/assets/local-games/tidal-rescue/index.html', '/catch-the-star.html', '/pro.html', '/index.html.index.html'
  ];
  for (const path of targets) {
    const denied = await request(path, { headers: { 'Cf-Access-Authenticated-User-Email': 'owner@example.test', 'x-admin': 'true' } });
    assert.equal(denied.status, 401, path);
    assert.equal(denied.headers.get('Cache-Control'), 'private, no-store');
    assert.equal((await request(path, { method: 'HEAD' })).status, 401, path);
  }
  const direct = await request('/assets/petverse/index.html?view=fullscreen', { headers: { 'Sec-Fetch-Mode': 'navigate' } });
  assert.equal(direct.status, 303);
  assert.equal(new URL(direct.headers.get('Location'), origin).searchParams.get('next'), '/assets/petverse/index.html?view=fullscreen');
  assert.deepEqual(fetched, []);
  const lobby = await request('/access/');
  assert.match(await lobby.text(), /access\/static\/lobby.html/);
  assert.match(lobby.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
  assert.equal(lobby.headers.get('Referrer-Policy'), 'no-referrer');
  assert.equal((await request('/access/static/lobby.js')).status, 200);
  assert.equal((await request('/access/static/admin.js')).status, 403);
  assert.equal((await request('/access/static/admin.html', { actor: 'owner' })).status, 404);
  assert.equal((await request('/assets/%2e%2e/.git/config', { actor: 'owner' })).status, 404);
  assert.equal((await request('/private-arcade/store.js', { actor: 'owner' })).status, 404);
  assert.equal((await request('https://alternate.example.test/', { actor: 'owner' })).status, 421);
  assert.equal((await request('/access/sign-in?next=//alternate.example.test', { actor: 'owner' })).headers.get('Location'), '/');

  assert.equal((await post('/request', 'friend', {})).status, 200);
  assert.equal((await request(targets[0], { actor: 'friend' })).status, 403);
  await approve('friend');
  const member = await request('/', { actor: 'friend' });
  assert.match(await member.text(), /<meta name="private-arcade" content="member">/);
  assert.equal(member.headers.get('Cache-Control'), 'private, no-store');
  for (const path of targets) assert.equal((await request(path, { actor: 'friend' })).status, 200, path);
  const partial = await request(targets[0], { actor: 'friend', headers: { Range: 'bytes=0-31' } });
  assert.equal(partial.status, 200);
  assert.equal(fetched.at(-1).range, 'bytes=0-31');
  assert.equal((await request('/access/admin', { actor: 'friend' })).status, 403);
  const ownerPage = await request('/access/admin', { actor: 'owner' });
  assert.equal(ownerPage.status, 200);
  assert.equal(ownerPage.headers.get('X-Frame-Options'), 'DENY');
  assert.match(await ownerPage.text(), /access\/static\/admin.html/);
});

test('the verified assertion is authoritative even with claimed admin email or spoofed headers', async context => {
  const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const key = await crypto.subtle.generateKey({ ...algorithm, modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
  const jwk = { ...await crypto.subtle.exportKey('jwk', key.publicKey), kid: 'fixture' };
  const fetcher = async () => Response.json({ keys: [jwk] });
  const { request } = harness(context, (accessRequest, env) => verifyAccessIdentity(accessRequest, env, { fetcher, now }));
  async function assertion(email) {
    const encode = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');
    const source = encode({ alg: 'RS256', kid: 'fixture' }) + '.' + encode({
      iss: issuer, aud: [audience], type: 'app', exp: now / 1000 + 900, iat: now / 1000 - 1,
      sub: email.split('@')[0] + '-subject', email, email_verified: true
    });
    return source + '.' + Buffer.from(await crypto.subtle.sign(algorithm, key.privateKey, Buffer.from(source))).toString('base64url');
  }
  const path = api + owner;
  const headers = { 'Cf-Access-Authenticated-User-Email': 'owner@example.test', 'X-Owner': 'true' };
  assert.equal((await request(path, { headers })).status, 401);
  const valid = await assertion('owner@example.test');
  assert.equal((await request(path, { headers: { ...headers, 'Cf-Access-Jwt-Assertion': valid } })).status, 200);
  const friend = await assertion('friend@example.test');
  assert.equal((await request(path, { headers: { ...headers, 'Cf-Access-Jwt-Assertion': friend } })).status, 403);
  const split = valid.split('.');
  split[2] = (split[2][0] === 'A' ? 'B' : 'A') + split[2].slice(1);
  assert.equal((await request(path, { headers: { ...headers, 'Cf-Access-Jwt-Assertion': split.join('.') } })).status, 401);
});

test('approved access reacts to admin decisions and temporary closure on the next request', async context => {
  const { request, get, post, setStatus, approve, advance } = harness(context);
  const initial = await get(account, 'friend');
  assert.equal((await initial.json()).status, 'unrequested');
  assert.equal((await post('/request', 'friend', { email: 'owner@example.test', status: 'approved' })).status, 200);
  assert.equal((await (await get(account, 'friend')).json()).status, 'pending');
  const pending = await (await get(owner + '?accountStatus=pending', 'owner')).json();
  assert.equal(pending.accounts[0].email, 'friend@example.test');
  assert.equal(pending.accountCounts.pending, 1);
  for (const status of ['denied', 'approved', 'suspended', 'approved', 'revoked']) {
    const saved = await setStatus('friend', status);
    assert.equal(saved.status, status);
    assert.equal((await (await get(account, 'friend')).json()).status, status);
    const asset = await request('/assets/petverse/game.js', { actor: 'friend' });
    assert.equal(asset.status, status === 'approved' ? 200 : 403);
  }
  assert.equal((await post('/request', 'friend', {})).status, 403);
  assert.equal((await post(owner + account, 'friend', { id: 'friend', status: 'approved' })).status, 403);
  await approve('second');
  const closure = await post(owner + '/site', 'owner', { closed: true, minutes: 5 });
  assert.deepEqual(await closure.json(), { closed: true, reopenAt: now + 5 * minute });
  assert.equal((await request('/assets/petverse/game.js', { actor: 'second' })).status, 423);
  assert.equal((await request('/assets/petverse/game.js', { actor: 'owner' })).status, 200);
  assert.equal((await post('/request', 'another', {})).status, 423);
  advance(5 * minute);
  assert.equal((await request('/assets/petverse/game.js', { actor: 'second' })).status, 200);
  assert.deepEqual(await (await post(owner + '/site', 'owner', { closed: false })).json(), { closed: false, reopenAt: null });
});

test('mutations reject cross-origin and malformed requests, rate limits and database failures', async context => {
  const { get, post, block, limitKeys, sqlite } = harness(context);
  for (const [extra, status] of [
    [{ headers: { Origin: 'https://outside.example.test' } }, 403],
    [{ headers: { 'Sec-Fetch-Site': 'cross-site' } }, 403],
    [{ headers: { 'Content-Type': 'text/plain' } }, 415],
    [{ body: '{' }, 400],
    [{ body: '[]' }, 400],
    [{ body: JSON.stringify({ value: 'a'.repeat(4096) }) }, 413]
  ]) assert.equal((await post('/request', 'friend', {}, extra)).status, status);
  assert.equal((await get('/request', 'friend')).status, 405);
  assert.equal((await (await get(account, 'friend')).json()).status, 'unrequested');
  assert.equal((await post('/request', undefined, {})).status, 401);
  assert.equal((await post(owner + '/site', 'owner', { closed: true, minutes: 4 })).status, 400);
  block();
  assert.equal((await post('/request', 'friend', {})).status, 429);
  assert.deepEqual(limitKeys, ['friend']);
  assert.equal((await (await get(account, 'friend')).json()).status, 'unrequested');
  sqlite.exec('DROP TABLE arcade_settings');
  const unavailable = await get(account, 'friend');
  assert.equal(unavailable.status, 503);
  assert.deepEqual(await unavailable.json(), { error: 'The private arcade is temporarily unavailable.' });
});

test('single-use invites and aggregated game counters flow through the verified member and owner APIs', async context => {
  const { request, get, post, advance } = harness(context);
  const minted = await post(owner + '/invitations', 'owner', { hours: 1 });
  assert.equal(minted.status, 201);
  const invitation = await minted.json();
  const duplicate = await Promise.all(['friend', 'other'].map(actor => post('/redeem', actor, { code: invitation.code })));
  assert.deepEqual(duplicate.map(response => response.status).sort(), [200, 400]);
  const approved = duplicate[0].status === 200 ? 'friend' : 'other';
  const list = await (await get(owner + '?invitationStatus=consumed', 'owner')).json();
  assert.equal(list.invitations[0].id, invitation.id);
  assert.equal(list.invitationCounts.consumed, 1);
  assert.ok(!JSON.stringify(list).includes(invitation.code));
  assert.equal((await post(owner + '/invitations/revoke', 'owner', { id: invitation.id })).status, 409);
  assert.equal((await get(owner, approved)).status, 403);
  await post(activity, 'owner', { type: 'heartbeat' });
  assert.equal((await post(activity, approved, { type: 'heartbeat' })).status, 200);
  assert.equal((await post(activity, approved, { type: 'play', gameId: 'https://outside.example.test' })).status, 400);
  assert.equal((await post(activity, approved, { type: 'play', gameId })).status, 200);
  await post(activity, approved, { type: 'play', gameId });
  let stats = (await (await get(owner, 'owner')).json()).stats;
  assert.equal(stats.online, 1);
  assert.equal(stats.today, 1);
  assert.equal(stats.week, 1);
  assert.equal(stats.games[0].id, gameId);
  assert.equal(stats.games[0].plays, 1);
  assert.ok(!JSON.stringify(stats).includes('@'));
  const signout = await request('/access/sign-out', { actor: approved });
  assert.equal(signout.headers.get('Location'), '/cdn-cgi/access/logout');
  stats = (await (await get(owner, 'owner')).json()).stats;
  assert.equal(stats.online, 0);
  advance(minute);
  await post(activity, approved, { type: 'heartbeat' });
  assert.equal((await (await get(owner, 'owner')).json()).stats.today, 1);
});
