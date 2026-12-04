const heartbeatInterval = 45_000;

export function connectPrivateArcade(role) {
  if (role !== 'admin' && role !== 'member') return null;
  let redirected = false;
  let pendingHeartbeat;
  let lastHeartbeat = 0;

  function returnToLobby() {
    if (redirected) return;
    redirected = true;
    const next = location.pathname + location.search;
    location.replace('/access/?' + new URLSearchParams({ next }) + location.hash);
  }

  async function report(data) {
    if (redirected) return false;
    try {
      const response = await fetch('/access/api/activity', {
        method: 'POST', credentials: 'same-origin', redirect: 'manual',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
        signal: AbortSignal.timeout(8000)
      });
      if (response.type === 'opaqueredirect' || [401, 403, 423].includes(response.status)) returnToLobby();
      return response.ok;
    } catch {
      // Leaving a tab open during a network interruption won't add false visits.
      return false;
    }
  }

  function heartbeat() {
    if (!pendingHeartbeat) {
      pendingHeartbeat = report({ type: 'heartbeat' }).then(success => {
        if (success) lastHeartbeat = Date.now();
        return success;
      }).finally(() => { pendingHeartbeat = undefined; });
    }
    return pendingHeartbeat;
  }

  function heartbeatWhenVisible() {
    if (!document.hidden) void heartbeat();
  }

  document.addEventListener('visibilitychange', heartbeatWhenVisible);
  window.addEventListener('pageshow', event => {
    if (event.persisted) heartbeatWhenVisible();
  });
  window.setInterval(heartbeatWhenVisible, heartbeatInterval);
  heartbeatWhenVisible();

  return {
    role,
    async play(gameId) {
      if (role === 'member' && (Date.now() - lastHeartbeat < heartbeatInterval || await heartbeat())) {
        await report({ type: 'play', gameId });
      }
    }
  };
}
