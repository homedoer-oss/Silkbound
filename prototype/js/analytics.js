// Silkbound — analytics: queues game events and sends them in batches to the Worker (POST /api/track).
// Only inside Telegram (events are tied to the signed initData). Events: { n: name, k: key, v: value }.
(function (global) {
  'use strict';

  const FLUSH_EVERY_MS = 20000;
  const MAX_QUEUE = 20;
  let queue = [];
  let timer = null;

  function webApp() {
    const tg = global.Telegram && global.Telegram.WebApp;
    return tg && tg.initData && location.protocol.startsWith('http') ? tg : null;
  }

  function flush(useBeacon) {
    clearTimeout(timer);
    timer = null;
    const tg = webApp();
    if (!tg || !queue.length) return;
    const events = queue.splice(0, 60);
    const body = JSON.stringify({
      initData: tg.initData,
      events,
      lang: (global.I18n && global.I18n.getLang && global.I18n.getLang()) || '',
      platform: tg.platform || ''
    });
    try {
      // keepalive lets the request finish while the Mini App is being hidden or closed
      fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: !!useBeacon })
        .catch(() => {});
    } catch (_) {}
  }

  function track(name, key, value) {
    if (!webApp()) return;
    const e = { n: String(name) };
    if (key !== undefined && key !== null && key !== '') e.k = String(key);
    if (typeof value === 'number' && isFinite(value)) e.v = value;
    queue.push(e);
    if (queue.length > 200) queue = queue.slice(-200);
    if (queue.length >= MAX_QUEUE) flush(false);
    else if (!timer) timer = setTimeout(() => flush(false), FLUSH_EVERY_MS);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush(true);
  });
  global.addEventListener('pagehide', () => flush(true));

  global.SilkAnalytics = { track, flush };
})(window);
