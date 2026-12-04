// Silkbound client error reporter: sends uncaught errors (with recent UI actions) to /api/client-error
// so crashes that only happen on real phones can be diagnosed. Loaded before all other scripts.
(function (global) {
  'use strict';

  const MAX_REPORTS = 8;
  const crumbs = [];
  const seen = new Set();
  let sent = 0;

  function crumb(text) {
    crumbs.push(`${Math.round(performance.now() / 100) / 10}s ${text}`);
    if (crumbs.length > 20) crumbs.shift();
  }

  // Breadcrumbs: which buttons were pressed and when the page was hidden/shown
  document.addEventListener('click', (e) => {
    const el = e.target && e.target.closest ? e.target.closest('button, [id]') : null;
    if (el) crumb('click ' + (el.id || el.className || el.tagName));
  }, true);
  document.addEventListener('visibilitychange', () => crumb('visibility ' + document.visibilityState));

  function gameState() {
    try {
      const g = global.silkboundGame;
      if (!g) return 'no-game';
      const shown = [...document.querySelectorAll('.overlay:not(.hidden)')].map((o) => o.id).join(',');
      return `mode=${g.mode} running=${g.running} paused=${g.pausedForModal} wave=${g.wave} overlays=[${shown}] canvas=${g.canvas.width}x${g.canvas.height}`;
    } catch (_) {
      return 'state-error';
    }
  }

  function report(kind, message, stack) {
    try {
      const key = kind + ':' + message;
      if (seen.has(key) || sent >= MAX_REPORTS) return;
      seen.add(key);
      sent += 1;
      const tg = global.Telegram && global.Telegram.WebApp;
      const body = {
        kind,
        message: String(message || '').slice(0, 500),
        stack: String(stack || '').slice(0, 2000),
        state: gameState(),
        crumbs: crumbs.slice(-15),
        platform: tg ? `${tg.platform} v${tg.version}` : 'browser',
        ua: navigator.userAgent.slice(0, 300),
        page: location.pathname + location.search
      };
      if (location.protocol.startsWith('http')) {
        fetch('/api/client-error', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          keepalive: true
        }).catch(() => {});
      }
    } catch (_) {}
  }

  global.addEventListener('error', (e) => {
    report('error', e.message || (e.target && e.target.src ? 'resource ' + e.target.src : 'unknown'), e.error && e.error.stack);
  }, true);
  global.addEventListener('unhandledrejection', (e) => {
    const r = e.reason;
    report('rejection', (r && r.message) || String(r), r && r.stack);
  });

  global.SilkErrors = { report, crumb };
})(window);
