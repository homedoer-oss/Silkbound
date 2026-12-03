// Silkbound — Cloudflare Worker (port of server/server.js)
// Handles /api/* (leaderboard in KV + Telegram bot webhook) and proxies every
// other request to the static game on Cloudflare Pages (env.ASSETS_ORIGIN).
//
// Bindings (Worker → Settings):
//   KV namespace  LEADERBOARD
//   Variables     WEBAPP_URL, ASSETS_ORIGIN
//   Secrets       BOT_TOKEN, WEBHOOK_SECRET

function getDateKey(date = new Date()) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getIsoWeekKey(date = new Date()) {
  const tmp = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((tmp - yearStart) / 86400000 + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

// ---- Leaderboard storage (one KV key per list, max 200 entries) ----
async function loadList(env, key) {
  if (!env.LEADERBOARD) return [];
  const list = await env.LEADERBOARD.get(key, 'json');
  return Array.isArray(list) ? list : [];
}

async function saveList(env, key, list, ttlDays) {
  if (!env.LEADERBOARD) return;
  const opts = ttlDays ? { expirationTtl: ttlDays * 86400 } : undefined;
  await env.LEADERBOARD.put(key, JSON.stringify(list), opts);
}

function upsertScore(list, entry) {
  const existing = list.find((e) => e.userId === entry.userId);
  if (existing) {
    if (entry.score >= existing.score) Object.assign(existing, entry);
  } else {
    list.push({ ...entry });
  }
  list.sort((a, b) => b.score - a.score);
  if (list.length > 200) list.length = 200;
  return list.findIndex((e) => e.userId === entry.userId) + 1;
}

// ---- Telegram WebApp initData verification (HMAC-SHA256 via WebCrypto) ----
const enc = new TextEncoder();
async function hmac(keyBytes, data) {
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}
function toHex(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function timingSafeEqualHex(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function verifyTelegramInitData(initDataRaw, botToken) {
  if (!initDataRaw || typeof initDataRaw !== 'string') return null;
  const params = new URLSearchParams(initDataRaw);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');
  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');
  const secretKey = await hmac(enc.encode('WebAppData'), botToken);
  const computed = toHex(await hmac(secretKey, dataCheckString));
  if (!timingSafeEqualHex(computed, hash.toLowerCase())) return null;
  try {
    const userJson = params.get('user');
    return userJson ? JSON.parse(userJson) : null;
  } catch (_) {
    return null;
  }
}

// ---- Bot localization (English is the default) ----
const BOT_I18N = {
  en: {
    playBtn: '🕷️ Play Silkbound',
    welcome: '<b>🕷️ Silkbound</b>\n\nWeave a living spider web, catch insects, unlock 6 unique spider species, and battle the Giant Hornet on Wave 5!\n\nTap the button below to start the hunt:',
    topEmpty: (w) => `🏆 Weekly leaderboard (${w}) is empty so far. Be the first!`,
    topTitle: (w) => `🏆 <b>Weekly Top (${w})</b>`,
    topLine: (i, e) => `${i + 1}. <b>${e.name}</b> — ${e.score} pts (Wave ${e.wave})`
  },
  uk: {
    playBtn: '🕷️ Грати в Silkbound',
    welcome: '<b>🕷️ Silkbound</b>\n\nПлети живу павутину, лови комах, відкривай 6 унікальних видів павуків і бийся з Шершнем-велетнем на 5-й хвилі!\n\nНатисни кнопку нижче, щоб почати полювання:',
    topEmpty: (w) => `🏆 Тижневий рейтинг (${w}) поки порожній. Стань першим!`,
    topTitle: (w) => `🏆 <b>Топ тижня (${w})</b>`,
    topLine: (i, e) => `${i + 1}. <b>${e.name}</b> — ${e.score} очок (Хвиля ${e.wave})`
  },
  es: {
    playBtn: '🕷️ Jugar a Silkbound',
    welcome: '<b>🕷️ Silkbound</b>\n\n¡Teje una telaraña viva, atrapa insectos, desbloquea 6 especies de arañas y lucha contra el Avispón Gigante en la Oleada 5!\n\nPulsa el botón para empezar la caza:',
    topEmpty: (w) => `🏆 El ranking semanal (${w}) aún está vacío. ¡Sé el primero!`,
    topTitle: (w) => `🏆 <b>Top Semanal (${w})</b>`,
    topLine: (i, e) => `${i + 1}. <b>${e.name}</b> — ${e.score} pts (Oleada ${e.wave})`
  },
  pt: {
    playBtn: '🕷️ Jogar Silkbound',
    welcome: '<b>🕷️ Silkbound</b>\n\nTeça uma teia viva, capture insetos, desbloqueie 6 espécies de aranhas e enfrente a Vespa Gigante na Onda 5!\n\nToque no botão abaixo para começar:',
    topEmpty: (w) => `🏆 O ranking semanal (${w}) ainda está vazio. Seja o primeiro!`,
    topTitle: (w) => `🏆 <b>Top da Semana (${w})</b>`,
    topLine: (i, e) => `${i + 1}. <b>${e.name}</b> — ${e.score} pts (Onda ${e.wave})`
  },
  de: {
    playBtn: '🕷️ Silkbound spielen',
    welcome: '<b>🕷️ Silkbound</b>\n\nWebe ein lebendiges Spinnennetz, fange Insekten, schalte 6 Spinnenarten frei und kämpfe in Welle 5 gegen die Riesenhornisse!\n\nTippe unten, um die Jagd zu starten:',
    topEmpty: (w) => `🏆 Die Wochen-Bestenliste (${w}) ist noch leer. Sei der Erste!`,
    topTitle: (w) => `🏆 <b>Wochen-Top (${w})</b>`,
    topLine: (i, e) => `${i + 1}. <b>${e.name}</b> — ${e.score} Pkt (Welle ${e.wave})`
  },
  tr: {
    playBtn: '🕷️ Silkbound Oyna',
    welcome: '<b>🕷️ Silkbound</b>\n\nCanlı örümcek ağı ör, böcekleri yakala, 6 benzersiz örümcek türünü aç ve 5. Dalgada Dev Eşek Arısı ile savaş!\n\nAva başlamak için aşağıdaki düğmeye dokun:',
    topEmpty: (w) => `🏆 Haftalık sıralama (${w}) şimdilik boş. İlk sen ol!`,
    topTitle: (w) => `🏆 <b>Haftanın En İyileri (${w})</b>`,
    topLine: (i, e) => `${i + 1}. <b>${e.name}</b> — ${e.score} puan (Dalga ${e.wave})`
  },
  id: {
    playBtn: '🕷️ Main Silkbound',
    welcome: '<b>🕷️ Silkbound</b>\n\nTenun jaring laba-laba hidup, tangkap serangga, buka 6 spesies laba-laba unik, dan lawan Tabuhan Raksasa di Gelombang 5!\n\nKetuk tombol di bawah untuk mulai berburu:',
    topEmpty: (w) => `🏆 Peringkat mingguan (${w}) masih kosong. Jadilah yang pertama!`,
    topTitle: (w) => `🏆 <b>Top Mingguan (${w})</b>`,
    topLine: (i, e) => `${i + 1}. <b>${e.name}</b> — ${e.score} poin (Gel. ${e.wave})`
  },
  fr: {
    playBtn: '🕷️ Jouer à Silkbound',
    welcome: '<b>🕷️ Silkbound</b>\n\nTissez une toile vivante, capturez des insectes, débloquez 6 espèces d’araignées et affrontez le Frelon Géant à la Vague 5 !\n\nAppuyez ci-dessous pour commencer la chasse :',
    topEmpty: (w) => `🏆 Le classement hebdomadaire (${w}) est encore vide. Soyez le premier !`,
    topTitle: (w) => `🏆 <b>Top de la semaine (${w})</b>`,
    topLine: (i, e) => `${i + 1}. <b>${e.name}</b> — ${e.score} pts (Vague ${e.wave})`
  }
};

function getBotStrings(langCode) {
  const base = typeof langCode === 'string' ? langCode.trim().toLowerCase().split(/[-_]/)[0] : 'en';
  return BOT_I18N[base] || BOT_I18N.en;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
}

async function sendTelegramMessage(env, chatId, text, replyMarkup) {
  if (!env.BOT_TOKEN) return;
  const payload = { chat_id: chatId, text, parse_mode: 'HTML' };
  if (replyMarkup) payload.reply_markup = replyMarkup;
  await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

async function readJson(request, maxBytes = 32768) {
  const raw = await request.text();
  if (raw.length > maxBytes) throw new Error('Body too large');
  return raw ? JSON.parse(raw) : {};
}

async function handleApi(request, env, url) {
  const { pathname } = url;

  if (request.method === 'GET' && pathname === '/api/health') {
    return json({
      ok: true,
      app: 'Silkbound',
      runtime: 'cloudflare-worker',
      telegramConfigured: Boolean(env.BOT_TOKEN),
      kvConfigured: Boolean(env.LEADERBOARD),
      timestamp: new Date().toISOString()
    });
  }

  if (request.method === 'GET' && pathname === '/api/leaderboard') {
    const scope = url.searchParams.get('scope') || 'weekly';
    const weekKey = url.searchParams.get('weekKey') || getIsoWeekKey();
    const dateKey = url.searchParams.get('dateKey') || getDateKey();
    const key = scope === 'daily' ? `daily:${dateKey}` : scope === 'allTime' ? 'allTime' : `weekly:${weekKey}`;
    const list = await loadList(env, key);
    return json({ ok: true, scope, weekKey, dateKey, leaderboard: list.slice(0, 20) });
  }

  if (request.method === 'POST' && pathname === '/api/score') {
    let body;
    try {
      body = await readJson(request);
    } catch (_) {
      return json({ ok: false, error: 'Invalid JSON body' }, 400);
    }
    const score = Math.floor(Number(body.score) || 0);
    const wave = Math.max(1, Math.min(200, Math.floor(Number(body.wave) || 1)));
    const caught = Math.max(0, Math.min(10000, Math.floor(Number(body.caught) || 0)));
    const species = typeof body.species === 'string' ? body.species.slice(0, 20) : 'orb';
    const mode = body.mode === 'daily' ? 'daily' : 'classic';
    const dateKey = getDateKey();
    const weekKey = getIsoWeekKey();
    if (score < 0 || score > 500000) return json({ ok: false, error: 'Score out of valid bounds' }, 400);

    let userId;
    let displayName;
    if (env.BOT_TOKEN) {
      const tgUser = await verifyTelegramInitData(body.initData, env.BOT_TOKEN);
      if (!tgUser || !tgUser.id) return json({ ok: false, error: 'Invalid Telegram initData signature' }, 401);
      userId = String(tgUser.id);
      displayName = (tgUser.first_name || tgUser.username || 'Player').slice(0, 28);
    } else {
      userId = typeof body.guestId === 'string' && body.guestId ? body.guestId.slice(0, 40) : 'guest-local';
      displayName =
        typeof body.playerName === 'string' && body.playerName.trim() ? body.playerName.trim().slice(0, 28) : 'Guest Spider';
    }

    const entry = { userId, name: displayName, score, wave, caught, species, mode, updatedAt: new Date().toISOString() };
    let rank = 0;
    let activeList;
    if (mode === 'daily') {
      activeList = await loadList(env, `daily:${dateKey}`);
      rank = upsertScore(activeList, entry);
      await saveList(env, `daily:${dateKey}`, activeList, 14);
    } else {
      activeList = await loadList(env, `weekly:${weekKey}`);
      rank = upsertScore(activeList, entry);
      await saveList(env, `weekly:${weekKey}`, activeList, 60);
      const allTime = await loadList(env, 'allTime');
      upsertScore(allTime, entry);
      await saveList(env, 'allTime', allTime);
    }
    return json({ ok: true, mode, weekKey, dateKey, rank, leaderboard: activeList.slice(0, 20) });
  }

  if (request.method === 'POST' && pathname === '/api/webhook') {
    if (env.WEBHOOK_SECRET && request.headers.get('x-telegram-bot-api-secret-token') !== env.WEBHOOK_SECRET) {
      return json({ ok: false, error: 'Forbidden' }, 403);
    }
    let update;
    try {
      update = await readJson(request, 262144);
    } catch (_) {
      return json({ ok: false, error: 'Invalid JSON' }, 400);
    }
    const msg = update.message;
    if (msg && msg.chat && msg.text) {
      const chatId = msg.chat.id;
      const text = msg.text.trim();
      const strings = getBotStrings(msg.from && msg.from.language_code);
      if (text.startsWith('/start') || text.startsWith('/play')) {
        const replyMarkup = env.WEBAPP_URL
          ? { inline_keyboard: [[{ text: strings.playBtn, web_app: { url: env.WEBAPP_URL } }]] }
          : undefined;
        await sendTelegramMessage(env, chatId, strings.welcome, replyMarkup);
      } else if (text.startsWith('/top')) {
        const weekKey = getIsoWeekKey();
        const top = (await loadList(env, `weekly:${weekKey}`)).slice(0, 10);
        if (top.length === 0) {
          await sendTelegramMessage(env, chatId, strings.topEmpty(weekKey));
        } else {
          const lines = top.map((e, i) => strings.topLine(i, { ...e, name: escapeHtml(e.name) }));
          await sendTelegramMessage(env, chatId, `${strings.topTitle(weekKey)}\n\n${lines.join('\n')}`);
        }
      }
    }
    return json({ ok: true });
  }

  return json({ ok: false, error: 'Not found' }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(request, env, url);
      } catch (err) {
        console.error('API error:', err && err.stack);
        return json({ ok: false, error: 'Internal server error' }, 500);
      }
    }
    // Static game: proxy to Cloudflare Pages
    if (!env.ASSETS_ORIGIN) return new Response('ASSETS_ORIGIN is not configured', { status: 500 });
    const target = new URL(url.pathname + url.search, env.ASSETS_ORIGIN);
    return fetch(new Request(target, request));
  }
};
