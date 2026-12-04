import { games } from '../assets/catalog.js';
import { gameAvailability } from '../assets/library.js';
import { AccessConfigurationError, AccessKeyUnavailableError, verifyAccessIdentity } from './access-identity.js';
import { createAccessStore } from './store.js';

const minute = 60_000;
const hour = 60 * minute;
const portal = '/access/';
const accountStatuses = ['pending', 'approved', 'denied', 'suspended', 'revoked'];
const invitationStatuses = ['active', 'expired', 'consumed', 'revoked'];
const settableStatuses = accountStatuses.slice(1);
const gameTitles = new Map(games.filter(game => ['local', 'embed'].includes(gameAvailability(game)))
  .map(game => [game.id, game.title]));
const publicAssets = new Set(['/access/static/lobby.css', '/access/static/lobby.js']);
const ownerAssets = new Set(['/access/static/admin.css', '/access/static/admin.js']);
const entryPaths = new Set(['/', '/index.html']);
const legacyPages = new Set(['/catch-the-star.html', '/pro.html', '/index.html.index.html']);
const portalPolicy = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; " +
  "frame-ancestors 'none'; form-action 'self'; base-uri 'none'; object-src 'none'";

class RequestError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function protect(response, options = {}) {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'private, no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'no-referrer');
  if (options.internal) headers.set('Content-Security-Policy', portalPolicy);
  if (options.internal) headers.set('X-Frame-Options', 'DENY');
  if (!options.internal && headers.get('Content-Type')?.startsWith('text/html')) {
    headers.append('Content-Security-Policy', "frame-ancestors 'self'");
  }
  const { status, statusText } = response;
  return new Response(response.body, { status, statusText, headers });
}

function json(data, status = 200) {
  return protect(Response.json(data, { status }));
}

function redirect(location) {
  return protect(new Response(null, { status: 303, headers: { Location: location } }));
}

function applicationOrigin(env) {
  const configured = env.ACCESS_APP_ORIGIN;
  let url;
  try { url = new URL(configured); } catch { throw new AccessConfigurationError('Missing app origin'); }
  if (url.protocol !== 'https:' || url.origin !== configured) throw new AccessConfigurationError('Invalid app origin');
  return url.origin;
}

function safeNext(value, origin) {
  if (!value?.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u0020\u007f]/.test(value) || value.length > 1200) return '/';
  const url = new URL(value, origin);
  if (url.origin !== origin || !(entryPaths.has(url.pathname) || legacyPages.has(url.pathname) ||
    url.pathname.startsWith('/assets/') || url.pathname === '/access/admin')) return '/';
  return url.pathname + url.search + url.hash;
}

function lobby(next, origin) {
  return portal + '?next=' + encodeURIComponent(safeNext(next, origin));
}

async function readBody(request, origin) {
  if (request.headers.get('Origin') !== origin ||
    !['same-origin', null].includes(request.headers.get('Sec-Fetch-Site'))) {
    throw new RequestError(403, 'This action must come from the arcade.');
  }
  if (request.headers.get('Content-Type')?.split(';', 1)[0].toLowerCase().trim() !== 'application/json') {
    throw new RequestError(415, 'Send a JSON request.');
  }
  const limit = 2048;
  if (Number(request.headers.get('Content-Length')) > limit) throw new RequestError(413, 'Request is too large.');
  if (!request.body) throw new RequestError(400, 'Send a JSON object.');
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let encoded = '';
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) {
        void reader.cancel().catch(() => {});
        throw new RequestError(413, 'Request is too large.');
      }
      encoded += decoder.decode(value, { stream: true });
    }
    const input = JSON.parse(encoded + decoder.decode());
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new RequestError(400, 'Send a JSON object.');
    return input;
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError(400, 'Send a valid JSON object.');
  } finally {
    reader.releaseLock();
  }
}

async function serveAsset(request, assets, path, options = {}) {
  const assetUrl = new URL(path, request.url);
  const headers = new Headers();
  if (request.headers.has('Range') && !options.role) headers.set('Range', request.headers.get('Range'));
  let response = await assets.fetch(new Request(assetUrl, { method: request.method, headers }));
  if (options.role && request.method === 'GET' && response.ok) {
    const html = await response.text();
    if (!html.includes('</head>')) throw new Error('Arcade document is missing its head');
    const responseHeaders = new Headers(response.headers);
    for (const header of ['Content-Length', 'Content-Encoding', 'ETag', 'Last-Modified']) responseHeaders.delete(header);
    response = new Response(html.replace('</head>', `  <meta name="private-arcade" content="${options.role}">\n</head>`),
      { status: response.status, headers: responseHeaders });
  }
  return protect(response, options);
}

function accountView(identity, account, site) {
  return {
    status: identity?.admin ? 'approved' : identity ? account?.status || 'unrequested' : 'signed-out',
    admin: Boolean(identity?.admin), closed: site.closed, reopenAt: site.closed ? site.closedUntil : null
  };
}

const pageSize = 50;
function pageOffset(value) {
  const offset = Number(value);
  return Number.isSafeInteger(offset) && offset >= 0 ? Math.min(offset, 1_000_000) : 0;
}

function accountInfo(account) {
  return { id: account.subject, email: account.email, status: account.status,
    requestedAt: account.createdAt, updatedAt: account.updatedAt };
}

async function adminSummary(store, url, now) {
  const accountsOffset = pageOffset(url.searchParams.get('accountsOffset'));
  const invitationsOffset = pageOffset(url.searchParams.get('invitationsOffset'));
  const accountStatus = url.searchParams.get('accountStatus');
  const invitationStatus = url.searchParams.get('invitationStatus');
  const [stats, accounts, invitations, accountCounts, invitationCounts, state] = await Promise.all([
    store.getStats(now),
    store.listAccounts({ limit: pageSize + 1, offset: accountsOffset, status: accountStatuses.includes(accountStatus) ? accountStatus : undefined }),
    store.listInvites(now, { limit: pageSize + 1, offset: invitationsOffset,
      status: invitationStatuses.includes(invitationStatus) ? invitationStatus : undefined }),
    store.getAccountCounts(), store.getInviteCounts(now), store.getSettings(now)
  ]);
  const withTitles = values => values.filter(item => gameTitles.has(item.id))
    .map(item => ({ ...item, title: gameTitles.get(item.id) }));
  return {
    stats: { online: stats.online, today: stats.visitsToday, week: stats.visitsLast7Days,
      days: stats.visitsByDay, games: withTitles(stats.gamesLast7Days), gamesToday: withTitles(stats.gamesToday), periodDays: 7 },
    accounts: accounts.slice(0, pageSize).map(accountInfo), accountCounts,
    invitations: invitations.slice(0, pageSize).map(({ consumedAt, ...invitation }) => ({ ...invitation, usedAt: consumedAt })), invitationCounts,
    site: { closed: state.closed, reopenAt: state.closed ? state.closedUntil : null },
    pagination: {
      accountsNext: accounts.length > pageSize ? accountsOffset + pageSize : null,
      invitationsNext: invitations.length > pageSize ? invitationsOffset + pageSize : null,
      accountsOffset, invitationsOffset
    }
  };
}

async function adminAction(path, data, store, now) {
  switch (path) {
    case '/access/api/admin/account': {
      if (typeof data.id !== 'string' || !/^[a-zA-Z0-9_.:-]{1,255}$/.test(data.id) || !settableStatuses.includes(data.status)) {
        throw new RequestError(400, 'Choose a valid account and status.');
      }
      const account = await store.setAccountStatus(data.id, data.status, now);
      if (!account) throw new RequestError(404, 'Account not found.');
      return json(accountInfo(account));
    }
    case '/access/api/admin/invitations': {
      const hours = data.hours;
      if (!Number.isFinite(hours) || hours < .25 || hours > 168) {
        throw new RequestError(400, 'An invitation must expire between 15 minutes and seven days.');
      }
      return json(await store.createInvite({ expiresAt: now + Math.round(hours * hour) }, now), 201);
    }
    case '/access/api/admin/invitations/revoke':
      if (typeof data.id !== 'string' || !/^[\w-]{1,96}$/.test(data.id)) throw new RequestError(400, 'Choose a valid invitation.');
      if (!await store.revokeInvite(data.id, now)) throw new RequestError(409, 'Only active invitations can be revoked.');
      return json({ ok: true });
    case '/access/api/admin/site': {
      const minutes = data.minutes ?? 60;
      if (typeof data.closed !== 'boolean' || data.closed && (!Number.isInteger(minutes) || minutes < 5 || minutes > 10_080)) {
        throw new RequestError(400, 'Choose a closure between five minutes and seven days.');
      }
      const { closed, closedUntil } = await store.setSettings({ closedUntil: data.closed ? now + minutes * minute : null }, now);
      return json({ closed, reopenAt: closed ? closedUntil : null });
    }
    default: throw new RequestError(404, 'Page not found.');
  }
}

export function createPrivateArcade({ identify = verifyAccessIdentity, clock = Date.now } = {}) {
  return {
    async fetch(request, env) {
      try {
        const origin = applicationOrigin(env);
        const url = new URL(request.url);
        if (url.origin !== origin) throw new RequestError(421, 'Use the private arcade address.');
        const path = url.pathname;
        const read = ['GET', 'HEAD'].includes(request.method);
        if (path === '/access' && read) return redirect(portal);
        if (publicAssets.has(path) && read) return await serveAsset(request, env.ASSETS, path, { internal: true });
        if (path === portal && read) return await serveAsset(request, env.ASSETS, '/access/static/lobby.html', { internal: true });
        const identity = await identify(request, env);
        const now = clock();
        const store = createAccessStore(env.ACCESS_DB);
        if (path === '/access/sign-in' && read) {
          if (identity) return redirect(safeNext(url.searchParams.get('next'), origin));
          throw new RequestError(401, 'Sign-in is handled by the arcade’s Cloudflare Access application.');
        }
        if (path === '/access/sign-out' && read) {
          if (identity && !identity.admin && request.method === 'GET') await store.markOffline(identity.id);
          return redirect('/cdn-cgi/access/logout');
        }
        if (path.startsWith('/access/api/admin')) {
          if (!identity) throw new RequestError(401, 'Sign in to continue.');
          if (!identity.admin) throw new RequestError(403, 'Administrator access required.');
          if (path === '/access/api/admin' && request.method === 'GET') return json(await adminSummary(store, url, now));
          if (request.method !== 'POST') throw new RequestError(405, 'Use POST for administrator changes.');
          return await adminAction(path, await readBody(request, origin), store, now);
        }
        if (path === '/access/admin' || ownerAssets.has(path)) {
          if (!read) throw new RequestError(405, 'Method not allowed.');
          if (!identity && path === '/access/admin') return redirect(lobby(path, origin));
          if (!identity?.admin) throw new RequestError(403, 'Administrator access required.');
          return await serveAsset(request, env.ASSETS, path === '/access/admin' ? '/access/static/admin.html' : path, { internal: true });
        }
        const account = identity && !identity.admin ? await store.getAccount(identity.id) : null;
        const site = await store.getSettings(now);
        const view = accountView(identity, account, site);
        if (path === '/access/api/account' && request.method === 'GET') return json(view);
        if (path === '/access/api/request' || path === '/access/api/redeem') {
          if (request.method !== 'POST') throw new RequestError(405, 'Use POST to request access.');
          if (!identity) throw new RequestError(401, 'Sign in before requesting access.');
          const data = await readBody(request, origin);
          if (identity.admin || account?.status === 'approved') return json(view);
          if (site.closed) throw new RequestError(423, 'The arcade is temporarily paused.');
          if (account && account.status !== 'pending') throw new RequestError(403, 'Contact the arcade owner for help with your access.');
          const attempt = await env.ACCESS_REQUEST_LIMIT.limit({ key: identity.id });
          if (!attempt.success) throw new RequestError(429, 'Too many attempts. Try again in a minute.');
          const verified = { subject: identity.id, email: identity.email };
          if (path === '/access/api/request') {
            return json(accountView(identity, await store.registerAccount(verified, now), site));
          }
          if (typeof data.code !== 'string' || data.code.length > 128 || !data.code.trim()) {
            throw new RequestError(400, 'Enter the invitation code supplied by the owner.');
          }
          const result = await store.redeemInvite({ ...verified, code: data.code }, now);
          if (result.status === 'blocked') throw new RequestError(403, 'Contact the arcade owner for help with your access.');
          if (result.status === 'invalid') throw new RequestError(400, 'This invitation is invalid, expired, or already used.');
          return json(accountView(identity, result.account, site));
        }
        const allowed = identity?.admin || view.status === 'approved' && !site.closed;
        if (path === '/access/api/activity') {
          if (request.method !== 'POST') throw new RequestError(405, 'Use POST to report activity.');
          if (!identity) throw new RequestError(401, 'Sign in to continue.');
          if (!allowed) throw new RequestError(view.status === 'approved' ? 423 : 403, 'Arcade access is unavailable.');
          const data = await readBody(request, origin);
          if (data.type !== 'heartbeat' && (data.type !== 'play' || !gameTitles.has(data.gameId))) {
            throw new RequestError(400, 'Unknown arcade activity.');
          }
          if (!identity.admin) {
            if (data.type === 'heartbeat') await store.recordHeartbeat(identity.id, now);
            else await store.recordGame(identity.id, data.gameId, now);
          }
          return json({ ok: true });
        }
        if (!read || !(entryPaths.has(path) || legacyPages.has(path) || path.startsWith('/assets/'))) {
          throw new RequestError(404, 'Page not found.');
        }
        if (!allowed) {
          if (entryPaths.has(path) || request.headers.get('Sec-Fetch-Mode') === 'navigate') {
            return redirect(lobby(path + url.search, origin));
          }
          throw new RequestError(!identity ? 401 : site.closed && view.status === 'approved' ? 423 : 403, 'Sign in with approved arcade access.');
        }
        if (entryPaths.has(path)) return await serveAsset(request, env.ASSETS, '/index.html', { role: identity.admin ? 'admin' : 'member' });
        return await serveAsset(request, env.ASSETS, path);
      } catch (error) {
        if (error instanceof RequestError) return json({ error: error.message }, error.status);
        if (error instanceof AccessConfigurationError || error instanceof AccessKeyUnavailableError) {
          return json({ error: 'Arcade sign-in is temporarily unavailable.' }, 503);
        }
        // Provider errors may contain authorization metadata. Keep request details out of logs and replies.
        return json({ error: 'The private arcade is temporarily unavailable.' }, 503);
      }
    }
  };
}

export default createPrivateArcade();
