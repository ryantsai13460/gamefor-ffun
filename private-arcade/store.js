export const ACCESS_STATUSES = Object.freeze(['pending', 'approved', 'suspended', 'revoked', 'denied']);

const inviteStatuses = ['active', 'consumed', 'revoked', 'expired'];
const minute = 60_000;
const day = 24 * 60 * minute;
const presenceWindow = 2 * minute;
const visitWindow = 30 * minute;
const gameWindow = 10_000;
const timestampLimit = 8.64e15;
const codePattern = /^PA-[0-9A-F]{32}$/;
const gameIdPattern = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const inviteIdPattern = /^[a-f0-9]{24}$/;
const accountFields = 'subject, email, status, created_at AS createdAt, updated_at AS updatedAt';
const inviteFields = 'id, created_at AS createdAt, expires_at AS expiresAt, consumed_at AS consumedAt, revoked_at AS revokedAt';
const inviteStatusCase = `CASE WHEN consumed_at IS NOT NULL THEN 'consumed' WHEN revoked_at IS NOT NULL THEN 'revoked'
  WHEN expires_at <= ? THEN 'expired' ELSE 'active' END`;
const openCheck = 'NOT EXISTS (SELECT 1 FROM arcade_settings WHERE id = 1 AND closed_until > ?)';
const maxPageSize = 200;

function currentTime(value) {
  if (!Number.isSafeInteger(value) || value < 0 || value > timestampLimit) throw new TypeError('Invalid timestamp');
  return value;
}

function subjectKey(value) {
  if (typeof value !== 'string' || !value.length || value.length > 255 || /[\p{C}\s]/u.test(value)) throw new TypeError('Invalid account subject');
  return value;
}

function verifiedIdentity({ subject, email }) {
  const address = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (address.length > 254 || !/^[^@\s\p{C}]+@[^@\s\p{C}]+$/u.test(address)) throw new TypeError('Invalid verified email');
  return { subject: subjectKey(subject), email: address };
}

function hex(bytes) {
  return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
}

const randomHex = length => hex(crypto.getRandomValues(new Uint8Array(length)));
const inviteDigest = async code => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code))));

function accountStatus(status) {
  if (!ACCESS_STATUSES.includes(status)) throw new TypeError('Invalid account status');
  return status;
}

function pageSize(limit = 100, offset = 0) {
  if (!Number.isSafeInteger(limit) || !Number.isSafeInteger(offset) || limit < 1 || offset < 0) throw new TypeError('Invalid page');
  return [Math.min(maxPageSize, limit), offset];
}

function inviteStatus(invite, now) {
  return { ...invite, status: invite.consumedAt !== null ? 'consumed' :
    invite.revokedAt !== null ? 'revoked' : invite.expiresAt <= now ? 'expired' : 'active' };
}

function statusCounts(items, rows) {
  const counts = new Map(rows.map(record => [record.status, record.count]));
  return Object.fromEntries(items.map(status => [status, counts.get(status) || 0]));
}

export function createAccessStore(binding) {
  if (!binding || typeof binding.prepare !== 'function' || typeof binding.batch !== 'function') throw new TypeError('Private Arcade requires its D1 database');
  const db = typeof binding.withSession === 'function' ? binding.withSession('first-primary') : binding;
  const query = (sql, ...values) => db.prepare(sql).bind(...values);

  const getAccount = subject => query('SELECT ' + accountFields + ' FROM arcade_accounts WHERE subject = ?',
    subjectKey(subject)).first();

  return {
    getAccount,

    registerAccount(identity, time = Date.now()) {
      const { subject, email } = verifiedIdentity(identity);
      const now = currentTime(time);
      return query(`
        INSERT INTO arcade_accounts (subject, email, status, created_at, updated_at)
        VALUES (?, ?, 'pending', ?, ?)
        ON CONFLICT (subject) DO UPDATE SET email = excluded.email,
          updated_at = CASE WHEN arcade_accounts.email <> excluded.email THEN max(arcade_accounts.updated_at, excluded.updated_at)
            ELSE arcade_accounts.updated_at END
        RETURNING ${accountFields}
      `, subject, email, now, now).first();
    },

    async listAccounts({ status, limit, offset } = {}) {
      const paging = pageSize(limit, offset);
      const result = status === undefined
        ? await query('SELECT ' + accountFields + ' FROM arcade_accounts ORDER BY updated_at DESC, subject LIMIT ? OFFSET ?', ...paging).all()
        : await query('SELECT ' + accountFields + ' FROM arcade_accounts WHERE status = ? ORDER BY updated_at DESC, subject LIMIT ? OFFSET ?',
          accountStatus(status), ...paging).all();
      return result.results;
    },

    async getAccountCounts() {
      const { results } = await db.prepare('SELECT status, COUNT(*) AS count FROM arcade_accounts GROUP BY status').all();
      return statusCounts(ACCESS_STATUSES, results);
    },

    setAccountStatus(subject, status, time = Date.now()) {
      const now = currentTime(time);
      return query(`
        UPDATE arcade_accounts SET status = ?, updated_at = max(updated_at, ?)
        WHERE subject = ?
        RETURNING ${accountFields}
      `, accountStatus(status), now, subjectKey(subject)).first();
    },

    async getSettings(time = Date.now()) {
      const now = currentTime(time);
      const settings = await query('SELECT closed_until AS closedUntil FROM arcade_settings WHERE id = 1').first();
      return { closedUntil: settings.closedUntil, closed: settings.closedUntil > now };
    },

    async setSettings({ closedUntil }, time = Date.now()) {
      const now = currentTime(time);
      if (closedUntil !== null && currentTime(closedUntil) <= now) throw new RangeError('A temporary closure must end in the future');
      const settings = await query(`
        UPDATE arcade_settings SET closed_until = ?, updated_at = max(updated_at, ?) WHERE id = 1
          RETURNING closed_until AS closedUntil
      `, closedUntil, now).first();
      return { closedUntil: settings.closedUntil, closed: settings.closedUntil > now };
    },

    async createInvite({ expiresAt } = {}, time = Date.now()) {
      const now = currentTime(time);
      expiresAt = currentTime(expiresAt ?? now + day);
      if (expiresAt <= now) throw new RangeError('An invitation must expire in the future');
      const id = randomHex(12);
      const code = 'PA-' + randomHex(16).toUpperCase();
      const digest = await inviteDigest(code);
      const invite = await query(`
        INSERT INTO arcade_invites (id, digest, created_at, expires_at)
        VALUES (?, ?, ?, ?) RETURNING ${inviteFields}
      `, id, digest, now, expiresAt).first();
      return { ...inviteStatus(invite, now), code };
    },

    async listInvites(time = Date.now(), { status = null, limit, offset } = {}) {
      const now = currentTime(time);
      if (status !== null && !inviteStatuses.includes(status)) throw new TypeError('Invalid invitation status');
      const { results } = await query(`
        SELECT * FROM (SELECT ${inviteFields}, ${inviteStatusCase} AS status FROM arcade_invites)
        WHERE (? IS NULL OR status = ?) ORDER BY createdAt DESC, id LIMIT ? OFFSET ?
      `, now, status, status, ...pageSize(limit, offset)).all();
      return results;
    },

    async getInviteCounts(time = Date.now()) {
      const now = currentTime(time);
      const { results } = await query(`
        SELECT ${inviteStatusCase} AS status, COUNT(*) AS count FROM arcade_invites GROUP BY status
      `, now).all();
      return statusCounts(inviteStatuses, results);
    },

    async revokeInvite(id, time = Date.now()) {
      const now = currentTime(time);
      if (typeof id !== 'string' || !inviteIdPattern.test(id)) return null;
      const invite = await query(`
        UPDATE arcade_invites SET revoked_at = ?
        WHERE id = ? AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at > ?
        RETURNING ${inviteFields}
      `, now, id, now).first();
      return invite ? inviteStatus(invite, now) : null;
    },

    async redeemInvite(identity, time = Date.now()) {
      const { subject, email } = verifiedIdentity(identity);
      const now = currentTime(time);
      const code = typeof identity.code === 'string' && identity.code.length <= 80 ? identity.code.trim().toUpperCase() : '';
      if (!codePattern.test(code)) return { status: 'invalid' };
      const digest = await inviteDigest(code);
      const nonce = randomHex(16);
      // The batch runs as one transaction. Only the statement that consumes the
      // invite can see its nonce, and approval and nonce removal commit together.
      const [, approval] = await db.batch([
        query(`
          UPDATE arcade_invites SET consumed_at = ?, redemption_nonce = ?
          WHERE digest = ? AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at > ?
            AND NOT EXISTS (SELECT 1 FROM arcade_accounts WHERE subject = ? AND status <> 'pending')
        `, now, nonce, digest, now, subject),
        query(`
          INSERT INTO arcade_accounts (subject, email, status, created_at, updated_at)
          SELECT ?, ?, 'approved', ?, ? FROM arcade_invites WHERE redemption_nonce = ?
          ON CONFLICT (subject) DO UPDATE SET status = 'approved', email = excluded.email,
            updated_at = max(arcade_accounts.updated_at, excluded.updated_at)
          RETURNING ${accountFields}
        `, subject, email, now, now, nonce),
        query('UPDATE arcade_invites SET redemption_nonce = NULL WHERE redemption_nonce = ?', nonce)
      ]);
      if (approval.results?.[0]) return { status: 'approved', account: approval.results[0] };
      const account = await getAccount(subject);
      if (account?.status === 'approved') return { status: 'already-approved', account };
      if (account && account.status !== 'pending') return { status: 'blocked', account };
      return { status: 'invalid' };
    },

    async recordHeartbeat(value, time = Date.now()) {
      const subject = subjectKey(value);
      const now = currentTime(time);
      const result = await query(`
        INSERT INTO arcade_presence (subject, seen_at, visit_at)
        SELECT subject, ?, ? FROM arcade_accounts
        WHERE subject = ? AND status = 'approved' AND ${openCheck}
        ON CONFLICT (subject) DO UPDATE SET seen_at = max(arcade_presence.seen_at, excluded.seen_at),
          visit_at = CASE WHEN excluded.seen_at - arcade_presence.seen_at >= ? THEN excluded.visit_at ELSE arcade_presence.visit_at END,
          online = CASE WHEN excluded.seen_at >= arcade_presence.seen_at THEN 1 ELSE arcade_presence.online END
      `, now, now, subject, now, visitWindow).run();
      return result.meta.changes > 0;
    },

    async recordGame(value, gameId, time = Date.now()) {
      const subject = subjectKey(value);
      const now = currentTime(time);
      if (typeof gameId !== 'string' || !gameIdPattern.test(gameId)) return false;
      const result = await query(`
        UPDATE arcade_presence SET game_at = ?, game_counter_id = ?
        WHERE subject = ? AND online = 1 AND seen_at >= ? AND seen_at <= ?
          AND (game_at IS NULL OR game_at <= ?)
          AND EXISTS (SELECT 1 FROM arcade_accounts WHERE subject = ? AND status = 'approved')
          AND ${openCheck}
      `, now, gameId, subject, now - presenceWindow, now, now - gameWindow, subject, now).run();
      return result.meta.changes > 0;
    },

    markOffline(subject) {
      return query('UPDATE arcade_presence SET online = 0 WHERE subject = ?', subjectKey(subject)).run();
    },

    async getStats(time = Date.now()) {
      const now = currentTime(time);
      const today = Math.floor(now / day);
      const firstDay = today - 6;
      const [active, visits, gamesToday, gamesWeek] = await db.batch([
        query(`
          SELECT COUNT(*) AS online FROM arcade_presence
          JOIN arcade_accounts USING (subject)
          WHERE arcade_accounts.status = 'approved' AND online = 1 AND seen_at >= ? AND seen_at <= ? AND ${openCheck}
        `, now - presenceWindow, now, now),
        query('SELECT day, visits FROM arcade_daily_visits WHERE day BETWEEN ? AND ?', firstDay, today),
        query('SELECT game_id AS id, plays FROM arcade_daily_games WHERE day = ? ORDER BY plays DESC, id LIMIT 20', today),
        query(`
          SELECT game_id AS id, SUM(plays) AS plays FROM arcade_daily_games WHERE day BETWEEN ? AND ?
          GROUP BY game_id ORDER BY plays DESC, id LIMIT 20
        `, firstDay, today)
      ]);
      const byDay = new Map(visits.results.map(row => [row.day, row.visits]));
      const visitsByDay = Array.from({ length: 7 }, (_, index) => {
        const number = firstDay + index;
        return { date: new Date(number * day).toISOString().split('T')[0], visits: byDay.get(number) || 0 };
      });
      return {
        online: active.results[0].online,
        visitsToday: byDay.get(today) || 0,
        visitsLast7Days: visitsByDay.reduce((sum, entry) => sum + entry.visits, 0),
        visitsByDay,
        gamesToday: gamesToday.results,
        gamesLast7Days: gamesWeek.results
      };
    }
  };
}
