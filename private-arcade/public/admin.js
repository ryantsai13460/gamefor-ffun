const byId = id => document.getElementById(id);
const dashboard = byId('access-dashboard');
const feedback = byId('dashboard-status');
const errorPanel = byId('dashboard-error');
const refresh = byId('refresh-dashboard');
const dialog = byId('confirm-change');
const inviteCode = byId('invite-code');
const numberFormat = new Intl.NumberFormat();
const localDateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const utcDayFormat = new Intl.DateTimeFormat(undefined, { timeZone: 'UTC', weekday: 'short' });
const utcDateFormat = new Intl.DateTimeFormat(undefined, { timeZone: 'UTC', dateStyle: 'full' });
const listSignatures = new WeakMap();
const pages = {
  accounts: { offset: 0, next: null, trail: [], filter: byId('account-status-filter') },
  invitations: { offset: 0, next: null, trail: [], filter: byId('invitation-status-filter') }
};

let data;
let request;
let writing = false;
let confirmation = null;
let selectedDay = '';
let failed = false;

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text != null) element.textContent = text;
  return element;
}

function announce(message, error = false) {
  feedback.toggleAttribute('data-error', error);
  feedback.textContent = message;
}

const count = value => Number.isSafeInteger(value) && value >= 0 ? numberFormat.format(value) : '—';
const labelCount = (value, single, plural = `${single}s`) => `${count(value)} ${value === 1 ? single : plural}`;
const formatTime = value => Number.isFinite(value) && value > 0 ? localDateFormat.format(value) : '';

function showCount(id, value) {
  const target = byId(id);
  const formatted = count(value);
  if (target.textContent !== formatted) target.textContent = formatted;
}

async function fetchData(path, options = {}) {
  const response = await fetch(`/access/api/admin${path}`, {
    cache: 'no-store',
    credentials: 'same-origin',
    ...options
  });
  if (!response.ok) {
    const error = new Error('The request failed. Try again.');
    error.status = response.status;
    throw error;
  }
  return response.json();
}

function clearInvitation() {
  inviteCode.value = '';
  byId('invite-result').hidden = true;
}

function loadError(error, silent) {
  const signedOut = error.status === 401 || error.status === 403;
  if (signedOut || !data) {
    if (signedOut) {
      data = undefined;
      dashboard.querySelectorAll('.access-list').forEach(list => {
        list.replaceChildren();
        listSignatures.delete(list);
      });
      clearInvitation();
    }
    dashboard.hidden = true;
    errorPanel.hidden = false;
    byId('dashboard-sign-in').hidden = !signedOut;
    byId('dashboard-error-message').textContent = signedOut
      ? 'Sign in with an administrator account to view the dashboard.'
      : 'The dashboard could not load. Use Refresh to try again.';
    announce('');
  } else {
    byId('online-detail').textContent = 'Last available count';
    if (!silent) announce('Dashboard refresh failed. The previous activity and access information is still shown.', true);
  }
  failed = signedOut || !data;
}

async function loadDashboard({ silent = false, success = '' } = {}) {
  if (silent && (request || writing || dialog.open || failed)) return;
  request?.abort();
  const controller = new AbortController();
  request = controller;
  if (!silent) {
    refresh.setAttribute('aria-busy', 'true');
    if (!success) announce(data ? 'Refreshing dashboard…' : 'Loading dashboard…');
  }
  try {
    const query = new URLSearchParams();
    for (const [name, page] of Object.entries(pages)) {
      if (page.offset) query.set(`${name}Offset`, page.offset);
      if (page.filter.value) query.set(name === 'accounts' ? 'accountStatus' : 'invitationStatus', page.filter.value);
    }
    const result = await fetchData(query.size ? `?${query}` : '', { signal: controller.signal });
    if (request !== controller) return;
    data = result;
    render();
    failed = false;
    errorPanel.hidden = true;
    dashboard.hidden = false;
    if (!silent) announce(success || 'Dashboard updated.');
  } catch (error) {
    if (request === controller && error.name !== 'AbortError') loadError(error, silent);
  } finally {
    if (request === controller) {
      request = undefined;
      refresh.removeAttribute('aria-busy');
    }
  }
}

function render() {
  const { stats = {}, site = {}, accountCounts = {}, invitationCounts = {} } = data;
  showCount('online-count', stats.online);
  showCount('today-count', stats.today);
  showCount('week-count', stats.week);
  showCount('account-count', accountCounts.approved);
  showCount('invitation-count', invitationCounts.active);
  byId('account-count-detail').textContent = labelCount(accountCounts.pending, 'pending request');
  byId('invitation-count-detail').textContent = `${count(invitationCounts.expired)} expired`;
  byId('online-detail').textContent = Number.isSafeInteger(stats.online) ? 'Updates every 30 seconds' : 'Availability unknown';
  byId('site-count').textContent = site.closed ? 'Closed' : 'Open';
  byId('site-count').parentElement.toggleAttribute('data-closed', Boolean(site.closed));
  const reopens = formatTime(site.reopenAt);
  byId('site-count-detail').textContent = reopens && site.closed ? `Until ${reopens}` : 'Manage site access';
  byId('site-description').textContent = site.closed
    ? reopens ? `Player access is paused until ${reopens}.` : 'Player access is paused.'
    : 'Approved accounts can enter the arcade. Pause access temporarily when needed.';
  byId('site-duration').hidden = Boolean(site.closed);
  byId('site-toggle').textContent = site.closed ? 'Reopen arcade' : 'Close arcade';
  byId('site-toggle').classList.toggle('access-button-primary', Boolean(site.closed));
  byId('site-toggle').classList.toggle('access-button-warning', !site.closed);
  renderActivity(stats.days);
  renderGames();
  renderAccounts();
  renderInvitations();
}

function renderActivity(days) {
  const chart = byId('activity-chart');
  const detail = byId('activity-detail');
  const recorded = (Array.isArray(days) ? days : []).slice(-7)
    .filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day.date) && Number.isFinite(Date.parse(day.date)));
  const signature = JSON.stringify(recorded);
  if (chart.dataset.records === signature) return;
  chart.dataset.records = signature;
  const focus = chart.contains(document.activeElement) ? document.activeElement.dataset.date : '';
  chart.replaceChildren();
  chart.hidden = recorded.length === 0;
  if (!recorded.length) {
    detail.textContent = 'No daily visit data available.';
    return;
  }
  const largest = Math.max(1, ...recorded.map(day => Number(day.visits) || 0));
  if (!recorded.some(day => day.date === selectedDay)) selectedDay = recorded.at(-1).date;
  for (const day of recorded) {
    const date = new Date(`${day.date}T00:00:00Z`);
    const description = `${utcDateFormat.format(date)} · ${labelCount(day.visits, 'visit')}`;
    const bar = node('button', 'access-chart-day');
    bar.type = 'button';
    bar.dataset.date = day.date;
    bar.setAttribute('aria-label', description);
    bar.setAttribute('aria-pressed', String(day.date === selectedDay));
    const column = node('span', 'access-chart-column');
    column.style.height = `${Math.max(0, Number(day.visits) || 0) / largest * 100}%`;
    const weekday = node('span', 'access-chart-label', utcDayFormat.format(date));
    weekday.setAttribute('aria-hidden', 'true');
    bar.append(column, weekday);
    bar.addEventListener('click', () => {
      chart.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
      bar.setAttribute('aria-pressed', 'true');
      selectedDay = day.date;
      detail.textContent = description;
    });
    if (day.date === selectedDay) detail.textContent = description;
    chart.append(bar);
    if (focus === day.date) bar.focus({ preventScroll: true });
  }
}

function renderGames() {
  const games = byId('games-period').value === 'today' ? data.stats?.gamesToday : data.stats?.games;
  const records = Array.isArray(games) ? games.filter(game => game.plays > 0).slice(0, 10) : [];
  const list = byId('popular-games');
  const signature = JSON.stringify(records);
  if (listSignatures.get(list) === signature) return;
  listSignatures.set(list, signature);
  list.replaceChildren(...records.map((game, index) => {
    const item = node('li', 'access-list-item');
    const rank = node('span', 'access-rank', index + 1);
    rank.setAttribute('aria-hidden', 'true');
    item.append(rank, node('strong', 'access-game-title', game.title || game.id), node('p', '', labelCount(game.plays, 'play')));
    return item;
  }));
  byId('games-empty').hidden = records.length !== 0;
}

const accountActions = {
  pending: [['approved', 'Approve'], ['denied', 'Deny']],
  approved: [['suspended', 'Suspend'], ['revoked', 'Revoke']],
  suspended: [['approved', 'Restore access'], ['revoked', 'Revoke']],
  denied: [['approved', 'Approve']],
  revoked: [['approved', 'Restore access']]
};

function badge(status) {
  const element = node('span', 'access-labels', status === 'consumed' ? 'Used' : status);
  element.dataset.status = status;
  return element;
}

function actionButton(id, label, usePrimary = false) {
  const button = node('button', `access-button ${usePrimary ? 'access-button-primary' : 'access-button-warning'}`, label);
  button.type = 'button';
  button.dataset.action = id;
  return button;
}

function updateList(list, records, createRow) {
  const signature = JSON.stringify(records);
  if (listSignatures.get(list) === signature) return;
  const focus = list.contains(document.activeElement) ? document.activeElement : null;
  const originalRow = focus?.closest('[data-row]');
  const originalAction = focus?.dataset.action;
  listSignatures.set(list, signature);
  list.replaceChildren(...records.map(record => {
    const row = createRow(record);
    row.dataset.row = record.id;
    row.tabIndex = -1;
    return row;
  }));
  if (originalRow) {
    const replacement = Array.from(list.children).find(row => row.dataset.row === originalRow.dataset.row);
    const action = Array.from(replacement?.querySelectorAll('[data-action]') || []).find(button => button.dataset.action === originalAction);
    (action || replacement || refresh).focus({ preventScroll: true });
  }
}

function renderAccounts() {
  const search = byId('account-filter').value.trim().toLowerCase();
  const records = (data.accounts || []).filter(account => !search || account.email?.toLowerCase().includes(search));
  const list = byId('account-list');
  updateList(list, records, account => {
    const item = node('li', 'access-list-item');
    const text = node('div');
    const email = node('strong', '', account.email);
    email.id = `account-label-${account.id}`;
    text.append(email);
    const requested = formatTime(account.requestedAt);
    if (requested) text.append(node('p', '', `Requested ${requested}`));
    item.append(text, badge(account.status));
    const actions = node('div', 'access-action-row');
    for (const [status, label] of accountActions[account.status] || []) {
      const button = actionButton(status, label, status === 'approved');
      button.setAttribute('aria-describedby', email.id);
      button.addEventListener('click', () => {
        const apply = () => perform(button, '/account', { id: account.id, status }, 'Account updated.');
        if (status === 'approved') apply();
        else confirmChange(`${label} account?`, `${label} arcade access for ${account.email}.`, label, apply);
      });
      actions.append(button);
    }
    if (actions.childElementCount) item.append(actions);
    return item;
  });
  const empty = byId('account-empty');
  empty.hidden = records.length !== 0;
  empty.textContent = search ? 'No accounts on this page match that email.'
    : pages.accounts.filter.value ? 'No accounts have this status.' : 'No accounts yet.';
  renderPages('accounts', data.pagination?.accountsNext);
}

function renderInvitations() {
  const records = data.invitations || [];
  updateList(byId('invitation-list'), records, invite => {
    const item = node('li', 'access-list-item');
    const text = node('div');
    const created = formatTime(invite.createdAt);
    const expires = formatTime(invite.expiresAt);
    const used = formatTime(invite.usedAt);
    const revoked = formatTime(invite.revokedAt);
    const title = node('strong', '', created ? `Created ${created}` : 'Invitation');
    title.id = `invite-label-${invite.id}`;
    text.append(title);
    const detail = used ? `Used ${used}` : revoked ? `Revoked ${revoked}` : expires
      ? `${invite.status === 'expired' ? 'Expired' : 'Expires'} ${expires}` : '';
    if (detail) text.append(node('p', '', detail));
    item.append(text, badge(invite.status));
    if (invite.status === 'active') {
      const button = actionButton('revoke', 'Revoke invitation');
      button.setAttribute('aria-describedby', title.id);
      button.addEventListener('click', () => confirmChange(
        'Revoke invitation?', 'This code will no longer grant access.',
        'Revoke invitation', () => perform(button, '/invitations/revoke', { id: invite.id }, 'Invitation revoked.')
      ));
      item.append(button);
    }
    return item;
  });
  const empty = byId('invitation-empty');
  empty.hidden = records.length !== 0;
  empty.textContent = pages.invitations.filter.value ? 'No invitations have this status.' : 'No invitations yet.';
  renderPages('invitations', data.pagination?.invitationsNext);
}

function renderPages(name, next) {
  const page = pages[name];
  page.next = Number.isSafeInteger(next) && next > page.offset ? next : null;
  const controls = byId(`${name}-pages`);
  const previous = byId(`${name}-previous`);
  const following = byId(`${name}-next`);
  const focused = controls.contains(document.activeElement);
  controls.hidden = !page.trail.length && page.next === null;
  previous.disabled = !page.trail.length;
  following.disabled = page.next === null;
  byId(`${name}-page`).textContent = `Page ${page.trail.length + 1}`;
  if (focused && (controls.hidden || document.activeElement.disabled)) {
    (controls.hidden ? page.filter : page.next === null ? previous : following).focus({ preventScroll: true });
  }
}

function confirmChange(title, description, label, invoke) {
  if (writing || dialog.open) return;
  byId('confirm-heading').textContent = title;
  byId('confirm-description').textContent = description;
  byId('confirm-action').textContent = label;
  confirmation = invoke;
  dialog.returnValue = '';
  dialog.showModal();
}

async function perform(button, path, values, success, receive) {
  if (writing || !data) return;
  writing = true;
  button.setAttribute('aria-busy', 'true');
  announce('Saving changes…');
  try {
    const result = await fetchData(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values)
    });
    receive?.(result);
    await loadDashboard({ success });
  } catch (error) {
    if (error.status === 401 || error.status === 403) loadError(error, false);
    else announce('This change could not be completed. Refresh the dashboard and try again.', true);
  } finally {
    button.removeAttribute('aria-busy');
    writing = false;
  }
}

dialog.addEventListener('close', () => {
  const invoke = confirmation;
  confirmation = null;
  if (dialog.returnValue === 'confirm') invoke?.();
});

byId('account-filter').addEventListener('input', () => { if (data) renderAccounts(); });
byId('games-period').addEventListener('change', () => { if (data) renderGames(); });
refresh.addEventListener('click', () => { if (!writing) void loadDashboard(); });

for (const [name, page] of Object.entries(pages)) {
  page.filter.addEventListener('change', () => {
    page.offset = 0;
    page.trail = [];
    void loadDashboard();
  });
  byId(`${name}-previous`).addEventListener('click', () => {
    if (page.trail.length && !request && !writing) {
      page.offset = page.trail.pop();
      void loadDashboard();
    }
  });
  byId(`${name}-next`).addEventListener('click', () => {
    if (page.next !== null && !request && !writing) {
      page.trail.push(page.offset);
      page.offset = page.next;
      void loadDashboard();
    }
  });
}

byId('site-form').addEventListener('submit', event => {
  event.preventDefault();
  const button = byId('site-toggle');
  if (data?.site?.closed) {
    void perform(button, '/site', { closed: false }, 'The arcade is open.');
    return;
  }
  const duration = byId('site-minutes');
  const label = duration.selectedOptions[0].textContent;
  confirmChange('Temporarily close the arcade?', `Player access will pause for ${label}. You can reopen the arcade early.`,
    'Close arcade', () => perform(button, '/site', { closed: true, minutes: Number(duration.value) }, 'The arcade is temporarily closed.'));
});

byId('invitation-form').addEventListener('submit', event => {
  event.preventDefault();
  const hours = Number(byId('invite-hours').value);
  const button = byId('create-invitation');
  void perform(button, '/invitations', { hours }, 'Invitation created. Copy the code before closing it.', invitation => {
    if (typeof invitation.code !== 'string' || !invitation.code) return;
    inviteCode.value = invitation.code;
    byId('invite-result').hidden = false;
    inviteCode.focus();
    inviteCode.select();
  });
});

byId('copy-invite').addEventListener('click', async () => {
  if (!inviteCode.value) return;
  try {
    await navigator.clipboard.writeText(inviteCode.value);
    announce('Invitation code copied.');
  } catch {
    inviteCode.focus();
    inviteCode.select();
    announce('The code is selected. Use your browser’s copy command.');
  }
});

byId('hide-invite').addEventListener('click', () => {
  clearInvitation();
  byId('create-invitation').focus();
  announce('Invitation code hidden.');
});

window.addEventListener('pagehide', clearInvitation);
window.addEventListener('pageshow', event => { if (event.persisted) void loadDashboard(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) void loadDashboard({ silent: true }); });
window.setInterval(() => { if (!document.hidden) void loadDashboard({ silent: true }); }, 30_000);
void loadDashboard();
