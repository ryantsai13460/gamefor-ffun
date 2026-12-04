import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { extname, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { verifyAccessIdentity } from '../../private-arcade/access-identity.js';
import { createPrivateArcade } from '../../private-arcade/worker.js';
import { openAccessD1 } from '../support/access-d1.js';

const app = 'https://arcade.example.test';
const team = 'https://test-gamefor-ffun.cloudflareaccess.com';
const aud = '8'.repeat(64);
const sha = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const root = fileURLToPath(new URL('../../', import.meta.url));
const mime = { '.js': 'application/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.wasm': 'application/wasm', '.json': 'application/json' };
const assets = {
  async fetch(request) {
    const url = new URL(request.url);
    const pathname = decodeURIComponent(url.pathname);
    const from = pathname.startsWith('/access/static/') ? 'private-arcade/public/' + pathname.split('/').at(-1) : pathname.slice(1);
    const filename = resolve(root, from);
    if (!filename.startsWith(root)) return new Response(null, { status: 404 });
    try {
      const file = await readFile(filename);
      return new Response(request.method === 'HEAD' ? null : file, {
        headers: { 'Content-Type': mime[extname(filename)] || 'application/octet-stream' }
      });
    } catch (error) {
      if (error.code === 'ENOENT') return new Response(null, { status: 404 });
      throw error;
    }
  }
};

const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');

async function startFixture() {
  const storage = openAccessD1();
  const keys = await crypto.subtle.generateKey({ ...sha, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
  const key = { ...await crypto.subtle.exportKey('jwk', keys.publicKey), kid: 'browser-fixture' };
  const env = { ACCESS_APP_ORIGIN: app, ACCESS_TEAM_DOMAIN: team, ACCESS_AUD: aud,
    ACCESS_ADMIN_EMAILS: 'owner@example.test', ACCESS_DB: storage.db, ASSETS: assets,
    ACCESS_REQUEST_LIMIT: { async limit() { return { success: true }; } } };
  const getKeys = async () => Response.json({ keys: [key] });
  const worker = createPrivateArcade({ identify: (request, env) => verifyAccessIdentity(request, env, { fetcher: getKeys }) });
  const tokens = new Map();
  for (const id of ['owner', 'applicant', 'invited', 'other']) {
    const iat = Math.floor(Date.now() / 1000) - 3;
    const payload = b64({ iss: team, aud: [aud], type: 'app', email: id + '@example.test', sub: id, iat, exp: iat + 600 });
    const unsigned = b64({ alg: 'RS256', kid: key.kid }) + '.' + payload;
    const signature = await crypto.subtle.sign(sha, keys.privateKey, Buffer.from(unsigned));
    tokens.set(id, unsigned + '.' + Buffer.from(signature).toString('base64url'));
  }
  let local;
  const server = createServer(async (incoming, outgoing) => {
    try {
      const headers = new Headers(incoming.headers);
      if (headers.get('Origin') === local) headers.set('Origin', app);
      const token = tokens.get(headers.get('x-access-fixture-user'));
      headers.delete('x-access-fixture-user');
      if (token) headers.set('Cf-Access-Jwt-Assertion', token);
      const parts = [];
      for await (const chunk of incoming) parts.push(chunk);
      const body = parts.length ? Buffer.concat(parts) : undefined;
      const result = await worker.fetch(new Request(app + incoming.url, { method: incoming.method, headers, body }), env);
      outgoing.writeHead(result.status, Object.fromEntries(result.headers));
      if (result.body) Readable.fromWeb(result.body).pipe(outgoing);
      else outgoing.end();
    } catch {
      outgoing.writeHead(500).end();
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  local = 'http://127.0.0.1:' + server.address().port;
  return { local, async close() { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); storage.close(); } };
}

test('the owner approves, invites and revokes, while only approved arcade play enters aggregate statistics', async ({ browser }, testInfo) => {
  test.setTimeout(90_000);
  const fixture = await startFixture();
  const clients = [];
  const errors = [];
  async function client(id, width = 1280) {
    const context = await browser.newContext({ viewport: { width, height: 840 }, reducedMotion: 'reduce',
      extraHTTPHeaders: { 'x-access-fixture-user': id } });
    clients.push(context);
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.route('https://**/*', route => route.abort());
    return page;
  }
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  try {
    const owner = await client('owner');
    const applicant = await client('applicant', 375);
    const invitee = await client('invited');
    await owner.goto(fixture.local + '/access/admin');
    await expect(owner.getByRole('heading', { name: 'Manage access' })).toBeVisible();
    await expect(owner.locator('#online-count')).toHaveText('0');
    await expect(owner.locator('#week-count')).toHaveText('0');
    await expect(owner.getByRole('group', { name: 'Visits by day' }).getByRole('button')).toHaveCount(7);
    await applicant.goto(fixture.local + '/#play/snake?start=1');
    await expect(applicant.getByRole('heading', { name: 'Request access' })).toBeVisible();
    const initialGame = await applicant.request.get(fixture.local + '/assets/petverse/index.html', { maxRedirects: 0 });
    expect(initialGame.status()).toBe(403);
    expect((await applicant.request.get(fixture.local + '/access/api/admin')).status()).toBe(403);
    expect(await applicant.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
    await button(applicant, 'Request access').click();
    await expect(applicant.getByRole('heading', { name: 'Request received' })).toBeVisible();
    await button(owner, 'Refresh').click();
    const row = owner.locator('#account-list li', { hasText: 'applicant@example.test' });
    await button(row, 'Approve').click();
    await expect(owner.locator('#account-count')).toHaveText('1');
    await button(applicant, 'Check status').click();
    await expect(applicant).toHaveURL(/\/#play\/snake\?start=1$/);
    const snake = applicant.getByRole('region', { name: 'Snake player' });
    await button(snake, 'Start').click();
    await expect(snake.getByText('Score: 0', { exact: true })).toBeVisible();
    await button(owner, 'Refresh').click();
    await expect(owner.locator('#online-count')).toHaveText('1');
    await expect(owner.locator('#today-count')).toHaveText('1');
    await expect(owner.locator('#popular-games')).toContainText('Snake');
    expect((await applicant.request.get(fixture.local + '/assets/petverse/index.html')).status()).toBe(200);

    await button(owner, 'Create invitation').click();
    const ownerCode = owner.getByLabel('Invitation code', { exact: true });
    await expect(ownerCode).toHaveValue(/^PA-[A-F0-9]{32}$/);
    const code = await ownerCode.inputValue();
    await invitee.goto(fixture.local + '/access/');
    await invitee.getByText('Have an invitation code?').click();
    await invitee.getByLabel('Invitation code', { exact: true }).fill(code);
    await button(invitee, 'Use invitation code').click();
    await expect(invitee).toHaveURL(fixture.local + '/');
    await button(owner, 'Refresh').click();
    await expect(owner.locator('#account-count')).toHaveText('2');
    await expect(owner.locator('#invitation-list')).toContainText('Used');
    await button(owner, 'Hide code').click();
    await expect(owner.getByLabel('Invitation code', { exact: true })).toHaveValue('');

    await button(owner, 'Close arcade').click();
    await button(owner.getByRole('dialog'), 'Close arcade').click();
    await expect(owner.locator('#site-count')).toHaveText('Closed');
    await applicant.reload();
    await expect(applicant.getByRole('heading', { name: 'The arcade is paused' })).toBeVisible();
    await button(owner, 'Reopen arcade').click();
    await expect(owner.locator('#site-count')).toHaveText('Open');
    await button(row, 'Revoke').click();
    await button(owner.getByRole('dialog'), 'Revoke').click();
    await expect(row).toContainText('revoked');
    await button(applicant, 'Check status').click();
    await expect(applicant.getByRole('heading', { name: 'Access removed' })).toBeVisible();
    expect((await applicant.request.get(fixture.local + '/assets/petverse/game.js')).status()).toBe(403);
    await button(owner, 'Refresh').click();
    await expect(owner.locator('#dashboard-status')).toHaveText('Dashboard updated.');
    await owner.screenshot({ path: testInfo.outputPath('admin-dashboard.png'), fullPage: true });
    await applicant.screenshot({ path: testInfo.outputPath('mobile-access-lobby.png') });
    expect(errors).toEqual([]);
  } finally {
    await Promise.all(clients.map(client => client.close()));
    await fixture.close();
  }
});
