const states = {
  'signed-out': ['Signed out', 'Sign in to continue', 'Cloudflare handles sign-in for this arcade.'],
  unrequested: ['Sign-in verified', 'Request access', 'Send an access request to the owner, or redeem an invitation code if you already have one.'],
  pending: ['Pending', 'Request received', 'Your request is waiting for the owner to review. You can check its status here.'],
  approved: ['Approved', 'You’re in', 'Opening the arcade.'],
  denied: ['Request declined', 'Access was declined', 'Contact the owner if you have questions about your request.'],
  suspended: ['Suspended', 'Access temporarily suspended', 'Contact the owner to ask about your access.'],
  revoked: ['Revoked', 'Access removed', 'Contact the owner to ask about restoring your access.'],
  paused: ['Arcade paused', 'The arcade is paused', 'The owner has temporarily paused arcade access.'],
  unknown: ['Unavailable', 'Couldn’t check access', 'Try checking again in a moment.']
};

const root = document.querySelector('.lobby-card');
const node = key => document.querySelector('#lobby-' + key);
const state = node('state');
const title = node('title');
const description = node('description');
const reopen = node('reopen');
const feedback = node('feedback');
const signIn = node('sign-in');
const enter = node('enter');
const signOut = node('sign-out');
const dashboard = node('admin');
const request = node('request');
const refresh = node('refresh');
const invite = node('invite');
const inviteForm = node('invite-form');
const code = node('code');
const redeem = node('redeem');
const returnKey = 'gamefor-ffun-return-path';
const parameters = new URLSearchParams(location.search);
const privacyOnly = parameters.get('privacy') === '1';
const next = returnLocation(parameters.get('next'));
let account;
let working = false;

function returnLocation(input) {
  let target = new URL('/', location.origin);
  if (input && input.length <= 2048 && /^\/(?![\/\\])/.test(input) && !/[\\\r\n\t]/.test(input)) {
    try {
      const parsed = new URL(input, location.origin);
      const decoded = decodeURIComponent(parsed.pathname);
      const validPath = !decoded.startsWith('//') && !decoded.includes('\\') &&
        (decoded === '/access/admin' || !/^\/access(?:\/|$)/i.test(decoded));
      if (parsed.origin === location.origin && validPath) target = parsed;
    } catch { /* Invalid destinations open the arcade home. */ }
  }
  if (!target.hash) target.hash = location.hash;
  if (!target.hash && input) {
    try {
      const returnTo = JSON.parse(sessionStorage.getItem(returnKey) || 'null');
      if (returnTo?.path === target.pathname + target.search && typeof returnTo.hash === 'string' &&
          returnTo.hash.startsWith('#')) target.hash = returnTo.hash;
    } catch { /* The lobby works when browser storage is unavailable. */ }
  }
  return target;
}

function rememberFragment() {
  if (!next.hash) return;
  try { sessionStorage.setItem(returnKey, JSON.stringify({ path: next.pathname + next.search, hash: next.hash })); }
  catch { /* Redirects can still carry the browser’s fragment. */ }
}

function clearReturn() {
  try { sessionStorage.removeItem(returnKey); } catch { /* Browser storage is optional. */ }
}

const sitePath = next.pathname + next.search;
if (privacyOnly) document.querySelector('.lobby-privacy').open = true;
signIn.href = '/access/sign-in?' + new URLSearchParams({ next: sitePath }) + next.hash;
enter.href = sitePath + next.hash;
signIn.addEventListener('click', rememberFragment);
signOut.addEventListener('click', clearReturn);

function updateControls(status, visibleState) {
  const signedIn = status && status !== 'signed-out';
  const open = visibleState !== 'paused' && visibleState !== 'unknown';
  const mayRedeem = open && (status === 'unrequested' || status === 'pending');
  signIn.hidden = Boolean(signedIn);
  signOut.hidden = !signedIn;
  enter.hidden = visibleState !== 'approved';
  request.hidden = !open || status !== 'unrequested';
  refresh.hidden = !['pending', 'paused', 'denied', 'revoked', 'suspended', 'unknown'].includes(visibleState);
  dashboard.hidden = !account?.admin;
  invite.hidden = !mayRedeem;
  if (!mayRedeem) invite.open = false;
}

function displayReopen(value) {
  reopen.hidden = true;
  if (!value) return;
  const date = new Date(typeof value === 'number' && value < 10_000_000_000 ? value * 1000 : value);
  if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) return;
  const display = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
  const time = document.createElement('time');
  time.dateTime = date.toISOString();
  time.textContent = display;
  reopen.replaceChildren('Scheduled to reopen ', time, '.');
  reopen.hidden = false;
}

function render(nextAccount) {
  account = nextAccount;
  const status = account?.status;
  const visibleState = !Object.hasOwn(states, status) ? 'unknown' : account.closed && !account.admin ? 'paused' : status;
  const [badge, heading, message] = states[visibleState];
  root.dataset.state = visibleState;
  state.textContent = badge;
  title.textContent = heading;
  description.textContent = message;
  displayReopen(visibleState === 'paused' ? account.reopenAt : undefined);
  updateControls(status, visibleState);
  if (visibleState === 'approved') {
    if (next.pathname === '/access/admin' && !account.admin) enter.href = '/';
    clearReturn();
    if (privacyOnly) {
      title.textContent = 'Private arcade access';
      description.textContent = 'You’re signed in and approved.';
    } else {
      location.replace(enter.href);
    }
  }
}

function setFeedback(message = '', error = false) {
  feedback.hidden = !message;
  feedback.dataset.error = String(error);
  feedback.textContent = message;
}

function setWorking(active) {
  working = active;
  if (active) root.setAttribute('aria-busy', 'true');
  else root.removeAttribute('aria-busy');
  for (const control of [request, refresh, code, redeem]) control.disabled = active;
}

async function access(path, data) {
  const headers = { Accept: 'application/json' };
  const settings = {
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    headers,
    signal: AbortSignal.timeout(12_000)
  };
  if (data) {
    headers['Content-Type'] = 'application/json';
    settings.method = 'POST';
    settings.body = JSON.stringify(data);
  }
  return fetch('/access/api/' + path, settings);
}

async function loadAccount() {
  const response = await access('account');
  if (response.status === 401) { render({ status: 'signed-out' }); return; }
  if (!response.ok) throw new Error('Account unavailable');
  const current = await response.json();
  render(current);
}

async function run(operation, recover) {
  if (working) return;
  setWorking(true);
  setFeedback();
  try { await operation(); }
  catch { recover(); }
  finally { setWorking(false); }
}

function checkStatus() {
  return run(loadAccount, () => {
    if (!account) render(null);
    else setFeedback('Couldn’t refresh your access status. Please try again.', true);
  });
}

function mutationError(status, action) {
  if (status === 429) return 'Too many attempts. Wait a moment and try again.';
  if (action === 'redeem' && [400, 404, 409, 410].includes(status)) return 'That invitation code is invalid, expired, or already used.';
  return action === 'redeem' ? 'Couldn’t use the invitation code. Check your access and try again.' :
    'Couldn’t send your access request. Check your access and try again.';
}

function submitAccess(action, data) {
  return run(async () => {
    const response = await access(action, data);
    if (!response.ok) {
      if ([401, 403, 409, 423].includes(response.status)) await loadAccount();
      if (account?.status !== 'approved') setFeedback(mutationError(response.status, action), true);
      return;
    }
    if (action === 'redeem') {
      code.value = '';
      invite.removeAttribute('open');
    }
    await loadAccount();
  }, () => setFeedback(mutationError(0, action), true));
}

refresh.addEventListener('click', checkStatus);
request.addEventListener('click', () => void submitAccess('request', {}));
inviteForm.addEventListener('submit', event => {
  event.preventDefault();
  const value = code.value.trim();
  if (!value) {
    code.focus();
    setFeedback('Enter the invitation code from the owner.', true);
    return;
  }
  void submitAccess('redeem', { code: value });
});
void checkStatus();
