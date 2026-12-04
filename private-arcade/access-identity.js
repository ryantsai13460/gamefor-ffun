const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const teamDomain = /^(?:https:\/\/)?([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.cloudflareaccess\.com)\/?$/i;
const audienceTag = /^[a-f0-9]{64}$/i;
const keyId = /^[a-zA-Z0-9_-]{1,128}$/;
const subject = /^[a-zA-Z0-9_.:-]{1,255}$/;
const jwtLimit = 16_384;
const jwksLimit = 65_536;
const maxKeys = 16;
const keyLifetime = 5 * 60_000;
const refreshCooldown = 30_000;
const fetchTimeout = 4_000;
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const encoder = new TextEncoder();
const caches = new WeakMap();

export class AccessConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AccessConfigurationError';
  }
}

export class AccessKeyUnavailableError extends Error {
  constructor() {
    super('Cloudflare Access signing keys are unavailable');
    this.name = 'AccessKeyUnavailableError';
  }
}

function canonicalEmail(value) {
  if (typeof value !== 'string' || value.length > 254) return null;
  const parts = value.split('@');
  if (parts.length !== 2) return null;
  const [name, domain] = parts;
  if (name.length > 64 || !/^[a-z0-9!#$%&'*+\-/=?^_`{|}~]+(?:\.[a-z0-9!#$%&'*+\-/=?^_`{|}~]+)*$/i.test(name)) return null;
  const labels = domain.split('.');
  if (labels.length < 2 || !labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))) return null;
  return value.toLowerCase();
}

function configuration(env) {
  const match = typeof env?.ACCESS_TEAM_DOMAIN === 'string' && teamDomain.exec(env.ACCESS_TEAM_DOMAIN.trim());
  if (!match) throw new AccessConfigurationError('ACCESS_TEAM_DOMAIN must identify a Cloudflare Access team');
  const issuer = `https://${match[1].toLowerCase()}`;
  const audience = typeof env.ACCESS_AUD === 'string' ? env.ACCESS_AUD.trim() : '';
  if (!audienceTag.test(audience)) throw new AccessConfigurationError('ACCESS_AUD must be a Cloudflare Access application audience');
  const ownerList = env.ACCESS_ADMIN_EMAILS ?? '';
  if (typeof ownerList !== 'string' || ownerList.length > 4096) throw new AccessConfigurationError('ACCESS_ADMIN_EMAILS must list exact email addresses');
  const owners = new Set();
  for (const address of ownerList.split(',').map(value => value.trim()).filter(Boolean)) {
    const email = canonicalEmail(address);
    if (!email) throw new AccessConfigurationError('ACCESS_ADMIN_EMAILS must list exact email addresses');
    owners.add(email);
  }
  return { issuer, audience, owners };
}

function decodeBase64url(segment) {
  if (!/^[a-zA-Z0-9_-]+$/.test(segment)) throw new TypeError('Invalid base64url');
  const binary = atob(segment.replaceAll('-', '+').replaceAll('_', '/'));
  const canonical = btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  if (canonical !== segment) throw new TypeError('Invalid base64url');
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function decodeObject(bytes) {
  const value = JSON.parse(decoder.decode(bytes));
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('Expected a JSON object');
  return value;
}

function parseAssertion(token) {
  if (token.length > jwtLimit) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [encodedHeader, encodedClaims, encodedSignature] = parts;
  try {
    const header = decodeObject(decodeBase64url(encodedHeader));
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !keyId.test(header.kid) ||
      (header.typ !== undefined && header.typ !== 'JWT') ||
      ['crit', 'b64', 'jku', 'jwk', 'x5u', 'x5c'].some(name => Object.hasOwn(header, name))) return null;
    const claims = decodeObject(decodeBase64url(encodedClaims));
    const signature = decodeBase64url(encodedSignature);
    if (signature.byteLength < 256 || signature.byteLength > 512) return null;
    return { key: header.kid, claims, signature, input: encoder.encode(`${encodedHeader}.${encodedClaims}`) };
  } catch {
    return null;
  }
}

function acceptsClaims(claims, api, now) {
  const limit = now / 1000;
  const audiences = typeof claims.aud === 'string' ? [claims.aud] : claims.aud;
  if (claims.iss !== api.issuer || !Array.isArray(audiences) || !audiences.every(value => typeof value === 'string') ||
    !audiences.includes(api.audience) || claims.type !== 'app') return false;
  if (!Number.isSafeInteger(claims.exp) || !Number.isSafeInteger(claims.iat) || claims.exp <= limit || claims.iat < 0 ||
    claims.iat > limit || claims.iat >= claims.exp) return false;
  return claims.nbf === undefined || (Number.isSafeInteger(claims.nbf) && claims.nbf >= 0 &&
    claims.nbf <= limit && claims.nbf < claims.exp);
}

async function readKeys(response) {
  if (!response.ok || !response.body || Number(response.headers.get('content-length')) > jwksLimit) throw new AccessKeyUnavailableError();
  const reader = response.body.getReader();
  const bytes = new Uint8Array(jwksLimit);
  let offset = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.byteLength > jwksLimit) throw new AccessKeyUnavailableError();
      bytes.set(value, offset);
      offset += value.byteLength;
    }
  } catch (error) {
    void reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
  const { keys } = decodeObject(bytes.subarray(0, offset));
  if (!Array.isArray(keys) || !keys.length || keys.length > maxKeys) throw new AccessKeyUnavailableError();
  const imported = new Map();
  const ids = new Set();
  for (const jwk of keys) {
    if (typeof jwk?.kid !== 'string' || !keyId.test(jwk.kid)) continue;
    if (ids.has(jwk.kid)) throw new AccessKeyUnavailableError();
    ids.add(jwk.kid);
    if (jwk.kty !== 'RSA' || (jwk.alg !== undefined && jwk.alg !== 'RS256') || (jwk.use !== undefined && jwk.use !== 'sig') ||
      (jwk.key_ops !== undefined && (!Array.isArray(jwk.key_ops) || jwk.key_ops.length !== 1 || jwk.key_ops[0] !== 'verify')) ||
      typeof jwk.n !== 'string' || !/^[a-zA-Z0-9_-]{342,683}$/.test(jwk.n) || jwk.e !== 'AQAB' || Object.hasOwn(jwk, 'd')) continue;
    try {
      const modulus = decodeBase64url(jwk.n);
      if (modulus[0] === 0 || (modulus.at(-1) & 1) === 0) continue;
      const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256' }, algorithm, false, ['verify']);
      if (key.algorithm.modulusLength >= 2048 && key.algorithm.modulusLength <= 4096) imported.set(jwk.kid, key);
    } catch {
      // Unsupported entries do not interfere with the team's remaining valid signing keys.
    }
  }
  if (!imported.size) throw new AccessKeyUnavailableError();
  return imported;
}

async function requestKeys(issuer, fetcher) {
  const endpoint = `${issuer}/cdn-cgi/access/certs`;
  const abort = new AbortController();
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      abort.abort();
      reject(new AccessKeyUnavailableError());
    }, fetchTimeout);
  });
  try {
    const load = async () => {
      const response = await fetcher(endpoint, { redirect: 'manual', cache: 'no-store', signal: abort.signal,
        headers: { accept: 'application/json' } });
      if (response.redirected || (response.url && response.url !== endpoint)) throw new AccessKeyUnavailableError();
      return readKeys(response);
    };
    return await Promise.race([load(), deadline]);
  } catch {
    throw new AccessKeyUnavailableError();
  } finally {
    clearTimeout(timer);
  }
}

async function signingKey(issuer, id, fetcher, now) {
  let cache = caches.get(fetcher);
  if (!cache) {
    cache = new Map();
    caches.set(fetcher, cache);
  }
  if (!cache.has(issuer)) {
    if (cache.size >= 8) cache.delete(cache.keys().next().value);
    cache.set(issuer, { expires: 0, retryAt: 0, unavailable: false });
  }
  const record = cache.get(issuer);
  const fresh = record.expires > now;
  const current = fresh ? record.keys.get(id) : null;
  if (current) return current;
  if (record.retryAt > now) {
    if (!fresh || record.unavailable) throw new AccessKeyUnavailableError();
    return null;
  }
  // Cache completed CryptoKeys only. A Worker's ongoing fetch and response stream belong to one request.
  if (fresh) record.retryAt = now + refreshCooldown;
  try {
    const keys = await requestKeys(issuer, fetcher);
    record.keys = keys;
    record.expires = now + keyLifetime;
    record.unavailable = false;
    if (!keys.has(id)) record.retryAt = now + refreshCooldown;
    return keys.get(id);
  } catch (error) {
    record.retryAt = now + refreshCooldown;
    record.unavailable = true;
    throw error;
  }
}

export async function verifyAccessIdentity(request, env, { fetcher = fetch, now = Date.now() } = {}) {
  const token = request.headers.get('cf-access-jwt-assertion');
  if (!token) return null;
  const assertion = parseAssertion(token);
  if (!assertion) return null;
  const api = configuration(env);
  const { claims } = assertion;
  if (!acceptsClaims(claims, api, now) || typeof claims.sub !== 'string' || !subject.test(claims.sub) ||
    (claims.email_verified !== undefined && claims.email_verified !== true)) return null;
  const email = canonicalEmail(claims.email);
  if (!email) return null;
  const key = await signingKey(api.issuer, assertion.key, fetcher, now);
  if (!key || assertion.signature.byteLength * 8 !== key.algorithm.modulusLength ||
    !await crypto.subtle.verify(algorithm, key, assertion.signature, assertion.input)) return null;
  return { id: claims.sub, email, admin: api.owners.has(email) };
}
