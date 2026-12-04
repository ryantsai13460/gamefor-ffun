import assert from 'node:assert/strict';
import test from 'node:test';
import { createAccessStore } from '../private-arcade/store.js';
import { openAccessD1 } from './support/access-d1.js';

const start = Date.UTC(2026, 11, 4);
const minute = 60_000;
const day = 24 * 60 * minute;
const identity = (subject, email = subject + '@example.org') => ({ subject, email });

function setup(context) {
  const { db, sqlite, close } = openAccessD1();
  context.after(close);
  return { sqlite, store: createAccessStore(db) };
}

test('verified subject identifies pending accounts and only the status action changes their approval', async context => {
  const { store } = setup(context);
  const first = await store.registerAccount(identity('provider|subject-1', 'Friend@Example.Org'), start);
  assert.deepEqual({ ...first }, { subject: 'provider|subject-1', email: 'friend@example.org', status: 'pending', createdAt: start, updatedAt: start });
  assert.equal(await store.getAccount('friend@example.org'), null);
  const approved = await store.setAccountStatus(first.subject, 'approved', start + 1);
  assert.equal(approved.status, 'approved');
  const distinct = await store.registerAccount(identity('other|subject-2', 'friend@example.org'), start + 2);
  assert.equal(distinct.status, 'pending');
  const updated = await store.registerAccount(identity(first.subject, 'new-address@example.org'), start + 3);
  assert.equal(updated.status, 'approved');
  assert.equal(updated.email, 'new-address@example.org');
  assert.equal(updated.createdAt, first.createdAt);
  assert.equal(updated.updatedAt, start + 3);
  assert.equal((await store.listAccounts({ limit: 1, offset: 1 }))[0].subject, distinct.subject);
  assert.equal((await store.listAccounts({ status: 'pending' }))[0].subject, distinct.subject);
  assert.deepEqual(await store.getAccountCounts(), { pending: 1, approved: 1, suspended: 0, revoked: 0, denied: 0 });
  assert.throws(() => store.setAccountStatus(first.subject, 'administrator'), /status/);
  assert.throws(() => store.registerAccount(identity('unverified', 'bad address'), start), /email/);
});

test('invite secrets persist only as digests and concurrent redemption approves exactly one account', async context => {
  const { store, sqlite } = setup(context);
  const invite = await store.createInvite({ expiresAt: start + day }, start);
  assert.match(invite.code, /^PA-[0-9A-F]{32}$/);
  assert.equal((await store.listInvites(start))[0].status, 'active');
  assert.equal('code' in (await store.listInvites(start))[0], false);
  const raw = sqlite.prepare('SELECT * FROM arcade_invites WHERE id = ?').get(invite.id);
  assert.match(raw.digest, /^[a-f0-9]{64}$/);
  assert.ok(!JSON.stringify(raw).includes(invite.code));
  assert.equal(raw.redemption_nonce, null);
  await store.registerAccount(identity('a'), start);
  await store.registerAccount(identity('b'), start);

  const attempts = await Promise.all(['a', 'b'].map(key =>
    store.redeemInvite({ ...identity(key), code: invite.code.toLowerCase() }, start + 1)));
  assert.deepEqual(attempts.map(entry => entry.status).sort(), ['approved', 'invalid']);
  assert.equal((await store.listAccounts({ status: 'approved' })).length, 1);
  for (const [index, subject] of ['a', 'b'].entries()) {
    const status = attempts[index].status;
    assert.equal((await store.getAccount(subject)).status, status === 'approved' ? 'approved' : 'pending');
  }
  assert.equal(sqlite.prepare('SELECT redemption_nonce FROM arcade_invites').get().redemption_nonce, null);
  assert.equal((await store.listInvites(start + 2))[0].status, 'consumed');
  assert.equal(await store.revokeInvite(invite.id, start + 2), null);
});

test('blocked and approved subjects cannot use or drain invites, and expiry is enforced at the boundary', async context => {
  const { store } = setup(context);
  const active = await store.createInvite({ expiresAt: start + day }, start + 1);
  const revoked = await store.createInvite({ expiresAt: start + day }, start + 2);
  const expiring = await store.createInvite({ expiresAt: start + 10 }, start + 3);
  assert.equal((await store.revokeInvite(revoked.id, start + 4)).status, 'revoked');
  assert.equal((await store.redeemInvite({ ...identity('guest'), code: revoked.code }, start + 5)).status, 'invalid');
  assert.equal((await store.redeemInvite({ ...identity('guest'), code: expiring.code }, start + 10)).status, 'invalid');
  assert.equal(await store.getAccount('guest'), null);
  for (const status of ['suspended', 'revoked', 'denied', 'approved']) {
    const friend = identity(status);
    await store.registerAccount(friend, start + 5);
    await store.setAccountStatus(friend.subject, status, start + 6);
    const redemption = await store.redeemInvite({ ...friend, code: active.code }, start + 10);
    assert.equal(redemption.status, status === 'approved' ? 'already-approved' : 'blocked');
    assert.equal((await store.getAccount(friend.subject)).status, status);
  }
  assert.equal((await store.getInviteCounts(start + 11)).active, 1);
  assert.equal((await store.redeemInvite({ ...identity('guest'), code: active.code }, start + 11)).status, 'approved');
  assert.deepEqual(await store.getInviteCounts(start + 11), { active: 0, consumed: 1, revoked: 1, expired: 1 });
  assert.equal((await store.listInvites(start + 11, { limit: 1, offset: 1 }))[0].id, revoked.id);
  assert.equal((await store.listInvites(start + 11, { status: 'consumed' }))[0].id, active.id);
  assert.equal((await store.listInvites(start + 11, { status: 'expired' }))[0].id, expiring.id);
  assert.deepEqual(await store.listInvites(start + 11, { status: 'active' }), []);
});

test('an interrupted approval rolls back invite consumption', async context => {
  const { store, sqlite } = setup(context);
  const invite = await store.createInvite({}, start);
  sqlite.exec(`
    CREATE TRIGGER test_abort BEFORE INSERT ON arcade_accounts
    WHEN NEW.subject = 'interrupted' BEGIN SELECT RAISE(ABORT, 'Test approval failure'); END;
  `);
  await assert.rejects(store.redeemInvite({ ...identity('interrupted'), code: invite.code }, start + 1), /Test approval failure/);
  assert.equal((await store.listInvites(start + 2))[0].status, 'active');
  assert.equal((await store.redeemInvite({ ...identity('friend'), code: invite.code }, start + 2)).status, 'approved');
});

test('UTC daily visits respect the 30-minute boundary across midnight, logout and reconnection', async context => {
  const { store } = setup(context);
  await store.registerAccount(identity('visitor'), start);
  assert.equal(await store.recordHeartbeat('visitor', start), false);
  assert.equal(await store.recordGame('visitor', 'game-one', start), false);
  await store.setAccountStatus('visitor', 'approved', start);
  const first = start - 5 * minute;
  assert.equal(await store.recordHeartbeat('visitor', first), true);
  assert.equal((await store.getStats(start)).online, 0);
  assert.equal(await store.recordHeartbeat('visitor', start + 2 * minute), true);
  let stats = await store.getStats(start + 3 * minute);
  assert.equal(stats.online, 1);
  assert.equal(stats.visitsToday, 0);
  assert.equal(stats.visitsLast7Days, 1);
  await store.markOffline('visitor');
  assert.equal((await store.getStats(start + 3 * minute)).online, 0);
  const stillHere = start + 32 * minute - 1;
  assert.equal(await store.recordHeartbeat('visitor', stillHere), true);
  assert.equal((await store.getStats(stillHere)).visitsToday, 0);
  const nextVisit = stillHere + 30 * minute;
  assert.equal(await store.recordHeartbeat('visitor', nextVisit), true);
  stats = await store.getStats(nextVisit);
  assert.equal(stats.visitsToday, 1);
  assert.equal(stats.visitsLast7Days, 2);
  assert.deepEqual(stats.visitsByDay.slice(-2), [{ date: '2026-12-03', visits: 1 }, { date: '2026-12-04', visits: 1 }]);

  await store.setAccountStatus('visitor', 'suspended', nextVisit + minute);
  assert.equal((await store.getStats(nextVisit + minute)).online, 0);
  assert.equal(await store.recordHeartbeat('visitor', nextVisit + 2 * minute), false);
  assert.equal((await store.getStats(start + 7 * day)).visitsLast7Days, 0);
});

test('game rankings contain only daily totals, throttle repeats and stop during temporary closure', async context => {
  const { store, sqlite } = setup(context);
  for (const subject of ['a', 'b']) {
    await store.registerAccount(identity(subject), start);
    await store.setAccountStatus(subject, 'approved', start);
  }
  assert.equal(await store.recordGame('a', 'game-one', start), false);
  assert.equal(await store.recordHeartbeat('a', start), true);
  assert.equal(await store.recordGame('a', 'https://example.org/game', start), false);
  assert.equal(await store.recordGame('a', 'game-one', start), true);
  assert.equal(await store.recordGame('a', 'game-one', start + 5000), false);
  assert.equal(await store.recordGame('a', 'game-two', start + 10_000), true);
  assert.equal(await store.recordHeartbeat('b', start + 10_000), true);
  assert.equal(await store.recordGame('b', 'game-one', start + 10_000), true);
  let stats = await store.getStats(start + 10_000);
  assert.deepEqual(stats.gamesToday.map(row => ({ ...row })), [{ id: 'game-one', plays: 2 }, { id: 'game-two', plays: 1 }]);
  assert.equal(sqlite.prepare('SELECT game_counter_id FROM arcade_presence WHERE subject = ?').get('a').game_counter_id, null);
  const closedUntil = start + 3 * minute;
  assert.deepEqual(await store.setSettings({ closedUntil }, start + 11_000), { closedUntil, closed: true });
  assert.equal(await store.recordGame('a', 'game-two', start + 20_000), false);
  assert.equal(await store.recordHeartbeat('a', start + 20_000), false);
  assert.equal((await store.getStats(start + 20_000)).online, 0);
  assert.deepEqual(await store.getSettings(closedUntil), { closedUntil, closed: false });
  assert.equal(await store.recordGame('a', 'game-two', closedUntil), false);
  assert.equal(await store.recordHeartbeat('a', closedUntil), true);
  assert.equal(await store.recordGame('a', 'game-two', closedUntil), true);
  assert.deepEqual(await store.setSettings({ closedUntil: null }, closedUntil), { closedUntil: null, closed: false });
  await assert.rejects(store.setSettings({ closedUntil: Infinity }, start), /timestamp/);
  stats = await store.getStats(start + day);
  assert.equal(stats.gamesToday.length, 0);
  assert.equal(stats.gamesLast7Days.reduce((sum, item) => sum + item.plays, 0), 4);
});
