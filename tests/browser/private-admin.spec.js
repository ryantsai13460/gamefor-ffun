import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const files = new Map([
  ['/access/admin', ['admin.html', 'text/html']],
  ['/access/static/admin.css', ['admin.css', 'text/css']],
  ['/access/static/admin.js', ['admin.js', 'text/javascript']]
]);
const date = Date.UTC(2026, 11, 3, 13);

function summary() {
  return {
    stats: {
      online: 2, today: 6, week: 15,
      days: [{ date: '2026-12-02', visits: 9 }, { date: '2026-12-03', visits: 6 }],
      games: [{ id: 'petverse-online', title: 'Petverse Online', plays: 12 }],
      gamesToday: [{ id: 'terrace-workshop', title: 'Terrace Workshop', plays: 4 }]
    },
    accounts: [
      { id: 'pending-fixture', email: 'pending@example.test', status: 'pending', requestedAt: date },
      { id: 'approved-fixture', email: 'player@example.test', status: 'approved', requestedAt: date }
    ],
    accountCounts: { approved: 1, pending: 1 },
    invitations: [
      { id: 'active-fixture', status: 'active', createdAt: date, expiresAt: date + 3600_000 },
      { id: 'expired-fixture', status: 'expired', createdAt: date - 3600_000 * 2, expiresAt: date - 3600_000 }
    ],
    invitationCounts: { active: 1, expired: 1 },
    pagination: { accountsNext: null, invitationsNext: null },
    site: { closed: false, reopenAt: null }
  };
}

async function mount(page, handler) {
  for (const [url, [file, contentType]] of files) {
    const body = await readFile(new URL(`../../private-arcade/public/${file}`, import.meta.url), 'utf8');
    await page.route(`**${url}`, route => route.fulfill({
      contentType,
      body,
      headers: file.endsWith('.html') ? {
        'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'"
      } : undefined
    }));
  }
  await page.route('**/access/api/admin**', handler);
  await page.goto('/access/admin');
}

test('admin shows interactive activity and refreshes without losing focus on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.clock.install();
  const dashboard = summary();
  await mount(page, route => route.fulfill({ json: dashboard }));
  await expect(page.locator('#online-count')).toHaveText('2');
  await expect(page.locator('#today-count')).toHaveText('6');
  await expect(page.locator('#week-count')).toHaveText('15');
  await expect(page.getByText('Petverse Online')).toBeVisible();
  const Wednesday = page.getByRole('button', { name: /December 2, 2026.*9 visits/ });
  await Wednesday.click();
  await expect(Wednesday).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#activity-detail')).toHaveText(/9 visits/);
  await page.getByLabel('Period').selectOption('today');
  await expect(page.getByText('Terrace Workshop')).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'Find an account' });
  await search.fill('PENDING@');
  await expect(page.getByText('pending@example.test')).toBeVisible();
  await expect(page.getByText('player@example.test')).toBeHidden();
  await expect(search).toBeFocused();
  dashboard.stats.online = 3;
  await page.clock.fastForward(30_000);
  await expect(page.locator('#online-count')).toHaveText('3');
  await expect(search).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await expect(page.locator('.access-chart-column').first()).toHaveCSS('height', /[1-9]\d+(?:\.\d+)?px/);
});

test('admin approves requests, issues one-time codes, revokes invitations and toggles the arcade', async ({ page }) => {
  const dashboard = summary();
  const requests = [];
  await mount(page, route => {
    const request = route.request();
    if (request.method() === 'GET') return route.fulfill({ json: dashboard });
    const path = new URL(request.url()).pathname;
    const values = request.postDataJSON();
    requests.push([path, values]);
    if (path.endsWith('/account')) {
      dashboard.accounts[0].status = values.status;
      dashboard.accountCounts = { approved: 2, pending: 0 };
      return route.fulfill({ json: dashboard.accounts[0] });
    }
    if (path.endsWith('/invitations')) return route.fulfill({ status: 201, json: { id: 'new-fixture', code: 'ONE-TIME-TEST', expiresAt: date + 3600_000 } });
    if (path.endsWith('/revoke')) {
      dashboard.invitations[0].status = 'revoked';
      dashboard.invitationCounts.active = 0;
      return route.fulfill({ json: { ok: true } });
    }
    dashboard.site = { closed: values.closed, reopenAt: values.closed ? date + values.minutes * 60_000 : null };
    return route.fulfill({ json: dashboard.site });
  });
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(page.locator('#account-count')).toHaveText('2');
  await page.getByLabel('Code expires in').selectOption('1');
  await page.getByRole('button', { name: 'Create invitation' }).click();
  const code = page.getByLabel('Invitation code');
  await expect(code).toHaveValue('ONE-TIME-TEST');
  await expect(code).toBeFocused();
  expect(page.url()).not.toContain('ONE-TIME-TEST');
  await page.getByRole('button', { name: 'Hide code' }).click();
  await expect(code).toHaveValue('');

  const revoke = page.getByRole('button', { name: 'Revoke invitation' });
  await revoke.click();
  const confirmation = page.getByRole('dialog');
  await confirmation.getByRole('button', { name: 'Cancel' }).click();
  await expect(revoke).toBeFocused();
  await revoke.click();
  await confirmation.getByRole('button', { name: 'Revoke invitation' }).click();
  await expect(page.locator('#invitation-count')).toHaveText('0');

  await page.getByLabel('Close for').selectOption('15');
  await page.getByRole('button', { name: 'Close arcade' }).click();
  await confirmation.getByRole('button', { name: 'Close arcade' }).click();
  await expect(page.locator('#site-count')).toHaveText('Closed');
  await page.getByRole('button', { name: 'Reopen arcade' }).click();
  await expect(page.locator('#site-count')).toHaveText('Open');

  expect(requests).toEqual([
    ['/access/api/admin/account', { id: 'pending-fixture', status: 'approved' }],
    ['/access/api/admin/invitations', { hours: 1 }],
    ['/access/api/admin/invitations/revoke', { id: 'active-fixture' }],
    ['/access/api/admin/site', { closed: true, minutes: 15 }],
    ['/access/api/admin/site', { closed: false }]
  ]);
});

test('admin offers retry, preserves independent page offsets and handles an expired session', async ({ page }) => {
  const dashboard = summary();
  let status = 500;
  let accountOffset;
  let invitationStatus;
  await mount(page, route => {
    const params = new URL(route.request().url()).searchParams;
    accountOffset = params.get('accountsOffset');
    invitationStatus = params.get('invitationStatus');
    return route.fulfill({
      status,
      json: status === 200 ? {
        ...dashboard,
        accounts: accountOffset ? [] : dashboard.accounts,
        pagination: { accountsNext: accountOffset ? null : 50, invitationsNext: null }
      } : {}
    });
  });
  await expect(page.getByRole('alert')).toContainText('could not load');
  status = 200;
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(page.getByText('player@example.test')).toBeVisible();
  await page.getByRole('button', { name: 'Next accounts' }).click();
  await expect(page.getByText('Page 2')).toBeVisible();
  await page.getByLabel('Invitation status').selectOption('expired');
  await expect.poll(() => invitationStatus).toBe('expired');
  expect(accountOffset).toBe('50');
  status = 403;
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Return to sign-in' })).toBeVisible();
  await expect(page.locator('#access-dashboard')).toBeHidden();
});
