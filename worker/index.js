// Silkbound — Cloudflare Worker (port of server/server.js)
// Handles /api/* (leaderboard in KV + Telegram bot webhook) and proxies every
// other request to the static game on Cloudflare Pages (env.ASSETS_ORIGIN).
//
// Bindings (Worker → Settings):
//   KV namespace  LEADERBOARD
//   Variables     WEBAPP_URL, ASSETS_ORIGIN, CHANNEL_ID (optional)
//   Cron Triggers 0 9 * * *  and  0 18 * * SUN  (channel posts, see CRON_POSTS)
//   Secrets       BOT_TOKEN, WEBHOOK_SECRET

// ---- Telegram Stars shop (prices are authoritative here; the game shows them from /api/stars/catalog) ----
// kind: skin | spider (permanent, restorable) · chitin (consumable) · supporter (permanent + one-time chitin)
//       premium (time-limited: no ads for `days` days; buying again extends it)
//       `adFreeDays` on any product = days without ads it adds on purchase (Supporter Pack: a week)
const STAR_PRODUCTS = {
  // Skins are sold only for chitin + Stars together: `chitin` is taken from the player's balance in the game
  skin_mint: { stars: 5, chitin: 100, kind: 'skin', item: 'mint', title: 'Mint Web skin' },
  skin_crimson: { stars: 10, chitin: 200, kind: 'skin', item: 'crimson', title: 'Crimson Web skin' },
  skin_gold: { stars: 15, chitin: 350, kind: 'skin', item: 'gold', title: 'Golden Web skin' },
  skin_galaxy: { stars: 25, chitin: 550, kind: 'skin', item: 'galaxy', title: 'Galaxy Web skin' },
  spider_jumper: { stars: 25, kind: 'spider', item: 'jumper', title: 'Jumping Spider' },
  spider_widow: { stars: 40, kind: 'spider', item: 'widow', title: 'Black Widow' },
  spider_golden: { stars: 50, kind: 'spider', item: 'golden', title: 'Golden Orb-Weaver' },
  spider_volt: { stars: 50, kind: 'spider', item: 'volt', title: 'Volt Spider' },
  spider_tarantula: { stars: 75, kind: 'spider', item: 'tarantula', title: 'Tarantula' },
  spider_huntsman: { stars: 100, kind: 'spider', item: 'huntsman', title: 'Bone Huntsman' },
  // Boss spiders: offered in the game after clearing map N (price grows with the map)
  spider_b1: { stars: 50, kind: 'spider', item: 'b1', map: 1, title: 'Hornet Fang (boss spider)' },
  spider_b2: { stars: 75, kind: 'spider', item: 'b2', map: 2, title: 'Storm Weaver (boss spider)' },
  spider_b3: { stars: 100, kind: 'spider', item: 'b3', map: 3, title: 'Bog Lurker (boss spider)' },
  spider_b4: { stars: 150, kind: 'spider', item: 'b4', map: 4, title: 'Sand Sovereign (boss spider)' },
  spider_b5: { stars: 200, kind: 'spider', item: 'b5', map: 5, title: 'Spore Widow (boss spider)' },
  spider_b6: { stars: 300, kind: 'spider', item: 'b6', map: 6, title: 'Cinder Tarantula (boss spider)' },
  spider_b7: { stars: 400, kind: 'spider', item: 'b7', map: 7, title: 'Jade Phantom (boss spider)' },
  spider_b8: { stars: 550, kind: 'spider', item: 'b8', map: 8, title: 'Clockwork Arachnid (boss spider)' },
  spider_b9: { stars: 750, kind: 'spider', item: 'b9', map: 9, title: 'Moon Reaper (boss spider)' },
  spider_b10: { stars: 1000, kind: 'spider', item: 'b10', map: 10, title: 'Swarm Devourer (boss spider)' },
  chitin_s: { stars: 50, kind: 'chitin', amount: 500, title: '500 Chitin' },
  chitin_m: { stars: 150, kind: 'chitin', amount: 1800, title: '1800 Chitin' },
  chitin_l: { stars: 350, kind: 'chitin', amount: 4550, title: '4550 Chitin' },
  supporter: { stars: 100, kind: 'supporter', item: 'aurora', amount: 1000, adFreeDays: 7, title: 'Supporter Pack' },
  premium_30d: { stars: 500, kind: 'premium', days: 30, title: 'Premium: 30 days, no ads' }
};
const isPermanent = (prod) => prod.kind !== 'chitin' && prod.kind !== 'premium';
const DAY_MS = 86400000;
const adFreeDays = (prod) => (prod.kind === 'premium' ? prod.days : prod.adFreeDays) || 0;
/** End of the ad-free time (ms since epoch) from the Stars ledger: every Premium / Supporter purchase adds its days, back to back. */
function premiumUntil(ledger) {
  let until = 0;
  const buys = ledger.items
    .filter((i) => !i.refunded && STAR_PRODUCTS[i.p] && adFreeDays(STAR_PRODUCTS[i.p]) > 0)
    .sort((a, b) => (a.at || 0) - (b.at || 0));
  for (const it of buys) until = Math.max(until, it.at || 0) + adFreeDays(STAR_PRODUCTS[it.p]) * DAY_MS;
  return until;
}
const CAMPAIGN_TOTAL_MAPS = 10;
const CAMPAIGN_MIN_GAP_MS = 4 * 60 * 1000;
/** Price of a product: Stars charged by Telegram + chitin taken in the game (skins only). */
function starPrice(prod) {
  return { stars: prod.stars, chitin: prod.chitin || 0 };
}

async function telegramApi(env, method, payload) {
  return fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }).then((r) => r.json()).catch(() => null);
}

const REF_FRIEND_BONUS = 100; // chitin for the inviter, per friend
const REF_NEWCOMER_BONUS = 50; // chitin for a player who joined via a friend's link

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
    if (!userJson) return null;
    const user = JSON.parse(userJson);
    // Signed launch parameter (e.g. "ref_123" from t.me/SilkboundBot/play?startapp=ref_123)
    Object.defineProperty(user, 'startParam', { value: params.get('start_param') || '', enumerable: false });
    return user;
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
    topLine: (i, e) => `${i + 1}. <b>${e.name}</b> — ${e.score} pts (Wave ${e.wave})`,
    paidThanks: '⭐ <b>Thank you for supporting Silkbound!</b>\n\nYour purchase is already in the game. If it does not show up, reopen the game.',
    paySupport: (c) => `💬 <b>Payment support</b>\n\nIf something went wrong with a Stars purchase, write to ${c} with the date of the purchase and what you bought. We reply within 72 hours and refund Stars for items that were not delivered.`,
    terms: '📄 <b>Terms of purchase</b>\n\nSilkbound sells digital items for Telegram Stars: web skins, spiders, chitin packs, the Supporter Pack and Premium (30 days without ads; buying it again adds 30 more days, it does not renew automatically; the Supporter Pack also includes 7 days without ads). Items are delivered to your game profile immediately after payment and are tied to your Telegram account. Skins, spiders and the Supporter Pack are restored automatically on every launch. Chitin is a game currency with no cash value. Purchases are non-refundable except when an item was not delivered (see /paysupport). Telegram Terms of Service for Stars apply.'
  },
  uk: {
    playBtn: '🕷️ Грати в Silkbound',
    welcome: '<b>🕷️ Silkbound</b>\n\nПлети живу павутину, лови комах, відкривай 6 унікальних видів павуків і бийся з Шершнем-велетнем на 5-й хвилі!\n\nНатисни кнопку нижче, щоб почати полювання:',
    topEmpty: (w) => `🏆 Тижневий рейтинг (${w}) поки порожній. Стань першим!`,
    topTitle: (w) => `🏆 <b>Топ тижня (${w})</b>`,
    topLine: (i, e) => `${i + 1}. <b>${e.name}</b> — ${e.score} очок (Хвиля ${e.wave})`,
    paidThanks: '⭐ <b>Дякуємо за підтримку Silkbound!</b>\n\nПокупка вже у грі. Якщо її не видно, перевідкрий гру.',
    paySupport: (c) => `💬 <b>Підтримка платежів</b>\n\nЯкщо з покупкою за Stars щось пішло не так, напиши ${c}: дату покупки і що саме купив(ла). Відповідаємо протягом 72 годин і повертаємо Stars за товари, які не були видані.`,
    terms: '📄 <b>Умови покупок</b>\n\nSilkbound продає цифрові товари за Telegram Stars: скіни павутини, павуків, набори хітину, Набір підтримки та Преміум (30 днів без реклами; повторна покупка додає ще 30 днів, автоматичного продовження немає; Набір підтримки також дає 7 днів без реклами). Товари зараховуються в ігровий профіль одразу після оплати і прив’язані до твого акаунта Telegram. Скіни, павуки і Набір підтримки відновлюються автоматично при кожному запуску. Хітин — ігрова валюта без грошової вартості. Повернення можливе лише якщо товар не було видано (див. /paysupport). Діють Умови використання Telegram для Stars.'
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

// ---- Channel posts (Cron Triggers → scheduled()) ----
// Cron schedule (UTC), set in Worker → Settings → Triggers → Cron Triggers:
//   0 9 * * *    daily post: today's Daily Challenge + yesterday's daily top 3 (Mondays: + last week's results)
//   0 18 * * SUN Sunday "last call": the weekly leaderboard closes at 00:00 UTC
// Variable CHANNEL_ID (default @silkbound_game). Each post is sent once per day (KV key chpost:<kind>:<date>).
// Must match DAILY_MODIFIERS order and getDailyChallengeInfo() in prototype/js/game.js
const CHANNEL_MODIFIERS = [
  { id: 'windy', en: '🌬️ Windy Day · +20% score', uk: '🌬️ Вітряний день · +20% очок' },
  { id: 'fireflies', en: '✨ Firefly Night · more fireflies', uk: '✨ Ніч світлячків · більше світлячків' },
  { id: 'beetles', en: '🪲 Beetle Swarm · +30% score', uk: '🪲 Навала хрущів · +30% очок' },
  { id: 'turbo', en: '⚡ Turbo Hunt · +25% silk', uk: '⚡ Турбо-полювання · +25% шовку' }
];
const DAILY_CHALLENGE_REWARD = 40; // DAILY_CHITIN_REWARD in game.js
const MEDALS = ['🥇', '🥈', '🥉'];

function fnvHash(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function dailyModifier(dateKey) {
  return CHANNEL_MODIFIERS[fnvHash('daily-' + dateKey) % CHANNEL_MODIFIERS.length];
}

function rankLines(list, count, unit) {
  return list.slice(0, count).map((e, i) => `${MEDALS[i] || `${i + 1}.`} <b>${escapeHtml(e.name)}</b> — ${e.score} ${unit}`);
}

function channelPlayMarkup(env, text) {
  return { inline_keyboard: [[{ text, url: env.PLAY_LINK || 'https://t.me/SilkboundBot/play' }]] };
}

/** Builds a channel post. kind: 'daily' | 'lastcall'. Returns { text, silent } or null when there is nothing to post. */
async function buildChannelPost(env, kind, now = new Date()) {
  const today = getDateKey(now);
  if (kind === 'daily') {
    const mod = dailyModifier(today);
    const yesterday = getDateKey(new Date(now.getTime() - 86400000));
    const yTop = await loadList(env, `daily:${yesterday}`);
    const parts = [
      `⚡ <b>Daily Challenge · ${today}</b>`,
      '',
      `Today: <b>${mod.en}</b>`,
      `60 seconds, the same web for everyone. Finish the run to get +${DAILY_CHALLENGE_REWARD} chitin.`,
      `🇺🇦 Сьогодні: <b>${mod.uk}</b> · 60 секунд, +${DAILY_CHALLENGE_REWARD} хітину`
    ];
    if (yTop.length) parts.push('', `🏆 <b>Yesterday's best</b>`, ...rankLines(yTop, 3, 'pts'));
    let silent = true;
    // Monday: the weekly leaderboard has just closed
    if (now.getUTCDay() === 1) {
      const lastWeek = getIsoWeekKey(new Date(now.getTime() - 86400000));
      const wTop = await loadList(env, `weekly:${lastWeek}`);
      if (wTop.length) {
        parts.push('', `👑 <b>Week ${lastWeek} results</b>`, ...rankLines(wTop, 10, 'pts'), '', 'A new week has started, the leaderboard is empty again. 🇺🇦 Новий тиждень, рейтинг обнулено.');
        silent = false;
      }
    }
    return { text: parts.join('\n'), silent, button: '⚡ Play the Daily Challenge' };
  }
  if (kind === 'lastcall') {
    const week = getIsoWeekKey(now);
    const top = await loadList(env, `weekly:${week}`);
    const parts = [
      `⏳ <b>Weekly leaderboard closes at 00:00 UTC</b>`,
      '',
      top.length ? 'Current top:' : 'No scores yet this week: the first run takes the crown!',
      ...rankLines(top, 3, 'pts'),
      '',
      '🇺🇦 Тижневий рейтинг закривається опівночі за UTC. Ще є час піднятися!'
    ];
    return { text: parts.join('\n'), silent: false, button: '🕷️ Climb the leaderboard' };
  }
  return null;
}

async function postToChannel(env, kind, { force = false, dry = false, now = new Date() } = {}) {
  const post = await buildChannelPost(env, kind, now);
  if (!post) return { ok: false, error: 'Unknown post kind' };
  if (dry) return { ok: true, dry: true, ...post };
  const dedupKey = `chpost:${kind}:${getDateKey(now)}`;
  if (!force && env.LEADERBOARD && (await env.LEADERBOARD.get(dedupKey))) return { ok: true, skipped: 'already posted' };
  const res = await telegramApi(env, 'sendMessage', {
    chat_id: env.CHANNEL_ID || '@silkbound_game',
    text: post.text,
    parse_mode: 'HTML',
    disable_notification: post.silent,
    link_preview_options: { is_disabled: true },
    reply_markup: channelPlayMarkup(env, post.button)
  });
  if (!res || !res.ok) {
    console.error('Channel post failed:', kind, res && res.description);
    return { ok: false, error: (res && res.description) || 'Telegram API error' };
  }
  if (env.LEADERBOARD) await env.LEADERBOARD.put(dedupKey, String(res.result.message_id), { expirationTtl: 3 * 86400 });
  return { ok: true, messageId: res.result.message_id };
}

const CRON_POSTS = { '0 9 * * *': 'daily', '0 18 * * SUN': 'lastcall' };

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

  // Shared score card image (stored in KV for 7 days, referenced by prepared inline messages)
  const cardMatch = pathname.match(/^\/api\/card\/([a-f0-9]{32})\.jpg$/);
  if (request.method === 'GET' && cardMatch) {
    if (!env.LEADERBOARD) return json({ ok: false, error: 'KV not configured' }, 500);
    const data = await env.LEADERBOARD.get(`card:${cardMatch[1]}`, 'arrayBuffer');
    if (!data) return new Response('Not found', { status: 404 });
    return new Response(data, {
      headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=604800, immutable' }
    });
  }

  // Prepare a message the player can share to any chat via Telegram.WebApp.shareMessage()
  // kind "card": score card photo (uploaded as a JPEG data URL); kind "text": text + play button
  if (request.method === 'POST' && pathname === '/api/share') {
    if (!env.BOT_TOKEN) return json({ ok: false, error: 'Telegram is not configured' }, 503);
    let body;
    try {
      body = await readJson(request, 2_500_000);
    } catch (_) {
      return json({ ok: false, error: 'Invalid or too large body' }, 400);
    }
    const tgUser = await verifyTelegramInitData(body.initData, env.BOT_TOKEN);
    if (!tgUser || !tgUser.id) return json({ ok: false, error: 'Invalid Telegram initData signature' }, 401);

    const caption = typeof body.caption === 'string' ? body.caption.slice(0, 900) : '';
    const buttonText = typeof body.buttonText === 'string' && body.buttonText.trim() ? body.buttonText.slice(0, 60) : '🕷️ Play Silkbound';
    const basePlayLink = env.PLAY_LINK || 'https://t.me/SilkboundBot/play';
    const playLink = body.kind === 'invite' ? `${basePlayLink}?startapp=ref_${tgUser.id}` : basePlayLink;
    const replyMarkup = { inline_keyboard: [[{ text: buttonText, url: playLink }]] };
    const id = toHex(crypto.getRandomValues(new Uint8Array(16)));

    let result;
    let imageUrl = null;
    if (body.kind === 'card') {
      const m = typeof body.image === 'string' && body.image.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
      if (!m) return json({ ok: false, error: 'Expected a JPEG data URL' }, 400);
      const bin = Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0));
      if (bin.length > 1_800_000) return json({ ok: false, error: 'Image too large' }, 413);
      if (!env.LEADERBOARD) return json({ ok: false, error: 'KV not configured' }, 500);
      await env.LEADERBOARD.put(`card:${id}`, bin, { expirationTtl: 7 * 86400 });
      imageUrl = `${url.origin}/api/card/${id}.jpg`;
      result = { type: 'photo', id, photo_url: imageUrl, thumbnail_url: imageUrl, caption, reply_markup: replyMarkup };
    } else if (body.kind === 'invite') {
      imageUrl = `${url.origin}/assets/ui/invite-card.jpg`;
      result = { type: 'photo', id, photo_url: imageUrl, thumbnail_url: imageUrl, caption, reply_markup: replyMarkup };
      imageUrl = null;
    } else {
      const title = typeof body.title === 'string' && body.title.trim() ? body.title.slice(0, 100) : 'Silkbound';
      result = {
        type: 'article',
        id,
        title,
        description: caption.slice(0, 200),
        input_message_content: { message_text: caption || title },
        reply_markup: replyMarkup
      };
    }

    const tgRes = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/savePreparedInlineMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: tgUser.id,
        result,
        allow_user_chats: true,
        allow_bot_chats: false,
        allow_group_chats: true,
        allow_channel_chats: true
      })
    }).then((r) => r.json()).catch(() => null);

    if (!tgRes || !tgRes.ok) {
      return json({ ok: false, error: (tgRes && tgRes.description) || 'Telegram API error', imageUrl }, 502);
    }
    return json({ ok: true, preparedMessageId: tgRes.result.id, imageUrl });
  }

  // Referral bonus. Called on every launch inside Telegram:
  // - a new player who opened the game via a friend's link (start_param "ref_<id>") gets REF_NEWCOMER_BONUS once;
  // - the inviter collects REF_FRIEND_BONUS for every friend who joined since the last call.
  if (request.method === 'POST' && pathname === '/api/referral') {
    if (!env.BOT_TOKEN) return json({ ok: false, error: 'Telegram is not configured' }, 503);
    if (!env.LEADERBOARD) return json({ ok: false, error: 'KV not configured' }, 500);
    let body;
    try {
      body = await readJson(request);
    } catch (_) {
      return json({ ok: false, error: 'Invalid body' }, 400);
    }
    const tgUser = await verifyTelegramInitData(body.initData, env.BOT_TOKEN);
    if (!tgUser || !tgUser.id) return json({ ok: false, error: 'Invalid Telegram initData signature' }, 401);
    const uid = String(tgUser.id);
    const kv = env.LEADERBOARD;

    let newcomerBonus = 0;
    const refMatch = /^ref_(\d{1,15})$/.exec(tgUser.startParam || '');
    if (refMatch && refMatch[1] !== uid) {
      const inviterId = refMatch[1];
      // Only players who were never seen before can be referred (one inviter per player, ever)
      const [alreadyReferred, seen] = await Promise.all([kv.get(`ref:by:${uid}`), kv.get(`ref:seen:${uid}`)]);
      if (!alreadyReferred && !seen) {
        await kv.put(`ref:by:${uid}`, inviterId);
        const inviter = (await kv.get(`ref:of:${inviterId}`, 'json')) || { friends: [], collected: 0 };
        if (!inviter.friends.some((f) => f.id === uid) && inviter.friends.length < 500) {
          inviter.friends.push({ id: uid, name: String(tgUser.first_name || '').slice(0, 32), at: Date.now() });
          await kv.put(`ref:of:${inviterId}`, JSON.stringify(inviter));
        }
        newcomerBonus = REF_NEWCOMER_BONUS;
      }
    }
    await kv.put(`ref:seen:${uid}`, '1');

    const mine = (await kv.get(`ref:of:${uid}`, 'json')) || { friends: [], collected: 0 };
    const newFriends = mine.friends.slice(mine.collected || 0);
    if (newFriends.length) {
      mine.collected = mine.friends.length;
      await kv.put(`ref:of:${uid}`, JSON.stringify(mine));
    }
    return json({
      ok: true,
      newcomerBonus,
      friendsBonus: newFriends.length * REF_FRIEND_BONUS,
      newFriends: newFriends.map((f) => f.name || 'Friend'),
      friendsTotal: mine.friends.length,
      perFriend: REF_FRIEND_BONUS,
      perNewcomer: REF_NEWCOMER_BONUS
    });
  }

  // Client crash reports (from prototype/js/errors.js): last 200 kept for 14 days.
  // Read them with header x-admin-key: <WEBHOOK_SECRET>.
  if (pathname === '/api/client-error') {
    if (!env.LEADERBOARD) return json({ ok: false, error: 'KV not configured' }, 500);
    const key = 'clienterrors';
    if (request.method === 'GET') {
      if (!env.WEBHOOK_SECRET || request.headers.get('x-admin-key') !== env.WEBHOOK_SECRET) return json({ ok: false, error: 'Forbidden' }, 403);
      return json({ ok: true, errors: (await env.LEADERBOARD.get(key, 'json')) || [] });
    }
    if (request.method === 'POST') {
      let body;
      try {
        body = await readJson(request, 16384);
      } catch (_) {
        return json({ ok: false, error: 'Invalid body' }, 400);
      }
      const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
      const entry = {
        at: new Date().toISOString(),
        kind: clip(body.kind, 40),
        message: clip(body.message, 500),
        stack: clip(body.stack, 2000),
        state: clip(body.state, 400),
        crumbs: Array.isArray(body.crumbs) ? body.crumbs.slice(-15).map((c) => clip(c, 80)) : [],
        platform: clip(body.platform, 60),
        ua: clip(body.ua, 300),
        page: clip(body.page, 200)
      };
      const list = (await env.LEADERBOARD.get(key, 'json')) || [];
      list.push(entry);
      await env.LEADERBOARD.put(key, JSON.stringify(list.slice(-200)), { expirationTtl: 14 * 86400 });
      return json({ ok: true });
    }
  }

  // Channel posts by hand: preview (dry=1) or send. Header x-admin-key: <WEBHOOK_SECRET>.
  // POST /api/channel/post?kind=daily|lastcall[&dry=1][&force=1]
  if (request.method === 'POST' && pathname === '/api/channel/post') {
    if (!env.WEBHOOK_SECRET || request.headers.get('x-admin-key') !== env.WEBHOOK_SECRET) return json({ ok: false, error: 'Forbidden' }, 403);
    if (!env.BOT_TOKEN) return json({ ok: false, error: 'Telegram is not configured' }, 503);
    const result = await postToChannel(env, url.searchParams.get('kind') || 'daily', {
      dry: url.searchParams.get('dry') === '1',
      force: url.searchParams.get('force') === '1'
    });
    return json(result, result.ok ? 200 : 502);
  }

  if (request.method === 'GET' && pathname === '/api/stars/catalog') {
    const products = Object.entries(STAR_PRODUCTS).map(([id, p]) => ({ id, stars: p.stars, chitin: p.chitin || 0, kind: p.kind, item: p.item || null, amount: p.amount || 0, days: p.days || 0, adFreeDays: p.adFreeDays || 0 }));
    return json({ ok: true, products });
  }

  // Create a Telegram Stars invoice link for one product; the game opens it with WebApp.openInvoice()
  // Campaign progress kept on the server: the highest map whose boss the player has beaten.
  // Maps must be cleared in order, and from map 3 on a new map is accepted only CAMPAIGN_MIN_GAP_MS after the previous one
  // (8 levels cannot be played faster), so boss spiders cannot be bought by skipping the campaign.
  if (request.method === 'POST' && pathname === '/api/campaign/clear') {
    if (!env.BOT_TOKEN) return json({ ok: false, error: 'Telegram is not configured' }, 503);
    if (!env.LEADERBOARD) return json({ ok: false, error: 'KV not configured' }, 500);
    let body;
    try {
      body = await readJson(request);
    } catch (_) {
      return json({ ok: false, error: 'Invalid body' }, 400);
    }
    const tgUser = await verifyTelegramInitData(body.initData, env.BOT_TOKEN);
    if (!tgUser || !tgUser.id) return json({ ok: false, error: 'Invalid Telegram initData signature' }, 401);
    const key = `camp:${tgUser.id}`;
    const camp = (await env.LEADERBOARD.get(key, 'json')) || { map: 0, at: 0 };
    const map = Math.floor(Number(body.map) || 0);
    let accepted = false;
    let reason = null;
    if (map >= 1 && map <= CAMPAIGN_TOTAL_MAPS && map === camp.map + 1) {
      const now = Date.now();
      if (map > 2 && now - (camp.at || 0) < CAMPAIGN_MIN_GAP_MS) {
        reason = 'too_fast';
      } else {
        camp.map = map;
        camp.at = now;
        await env.LEADERBOARD.put(key, JSON.stringify(camp));
        accepted = true;
      }
    } else if (map > camp.map + 1) {
      reason = 'out_of_order';
    }
    return json({ ok: true, map: camp.map, accepted, reason });
  }

  if (request.method === 'POST' && pathname === '/api/stars/invoice') {
    if (!env.BOT_TOKEN) return json({ ok: false, error: 'Telegram is not configured' }, 503);
    if (!env.LEADERBOARD) return json({ ok: false, error: 'KV not configured' }, 500);
    let body;
    try {
      body = await readJson(request);
    } catch (_) {
      return json({ ok: false, error: 'Invalid body' }, 400);
    }
    const tgUser = await verifyTelegramInitData(body.initData, env.BOT_TOKEN);
    if (!tgUser || !tgUser.id) return json({ ok: false, error: 'Invalid Telegram initData signature' }, 401);
    const productId = String(body.product || '');
    const prod = STAR_PRODUCTS[productId];
    if (!prod) return json({ ok: false, error: 'Unknown product' }, 400);
    if (isPermanent(prod)) {
      const ledger = (await env.LEADERBOARD.get(`pay:${tgUser.id}`, 'json')) || { items: [] };
      if (ledger.items.some((i) => i.p === productId && !i.refunded)) return json({ ok: false, error: 'Already owned' }, 409);
    }
    // Boss spiders: the map must be cleared according to the server-side campaign record
    if (prod.map) {
      const camp = (await env.LEADERBOARD.get(`camp:${tgUser.id}`, 'json')) || { map: 0 };
      if ((camp.map || 0) < prod.map) {
        return json({ ok: false, error: 'map_not_cleared', map: prod.map, cleared: camp.map || 0 }, 403);
      }
    }
    const title = (typeof body.title === 'string' && body.title.trim() ? body.title.trim() : prod.title).slice(0, 32);
    const description = (typeof body.description === 'string' && body.description.trim() ? body.description.trim() : prod.title).slice(0, 255);
    const nonce = toHex(crypto.getRandomValues(new Uint8Array(6)));
    const price = starPrice(prod);
    const tgRes = await telegramApi(env, 'createInvoiceLink', {
      title,
      description,
      payload: `${productId}|${tgUser.id}|${nonce}|${price.chitin}`,
      provider_token: '',
      currency: 'XTR',
      prices: [{ label: title, amount: price.stars }]
    });
    if (!tgRes || !tgRes.ok) return json({ ok: false, error: (tgRes && tgRes.description) || 'Telegram API error' }, 502);
    return json({ ok: true, link: tgRes.result, stars: price.stars, chitin: price.chitin });
  }

  // Deliver purchases: permanent items are always returned (restore on any device);
  // consumable chitin is returned once and then marked as delivered.
  if (request.method === 'POST' && pathname === '/api/stars/sync') {
    if (!env.BOT_TOKEN) return json({ ok: false, error: 'Telegram is not configured' }, 503);
    if (!env.LEADERBOARD) return json({ ok: false, error: 'KV not configured' }, 500);
    let body;
    try {
      body = await readJson(request);
    } catch (_) {
      return json({ ok: false, error: 'Invalid body' }, 400);
    }
    const tgUser = await verifyTelegramInitData(body.initData, env.BOT_TOKEN);
    if (!tgUser || !tgUser.id) return json({ ok: false, error: 'Invalid Telegram initData signature' }, 401);
    const key = `pay:${tgUser.id}`;
    const ledger = (await env.LEADERBOARD.get(key, 'json')) || { items: [] };
    let newChitin = 0;
    let spentChitin = 0;
    const newItems = [];
    for (const it of ledger.items) {
      const prod = STAR_PRODUCTS[it.p];
      if (!prod || it.refunded || it.delivered) continue;
      newChitin += prod.amount || 0;
      spentChitin += it.chitin || 0;
      newItems.push(it.p);
      it.delivered = true;
    }
    if (newItems.length) await env.LEADERBOARD.put(key, JSON.stringify(ledger));
    const owned = [...new Set(ledger.items.filter((i) => !i.refunded && STAR_PRODUCTS[i.p] && isPermanent(STAR_PRODUCTS[i.p])).map((i) => i.p))];
    return json({ ok: true, owned, newChitin, spentChitin, newItems, premiumUntil: premiumUntil(ledger) });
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
    // Telegram Stars: confirm the checkout (must answer within 10 s)
    const pcq = update.pre_checkout_query;
    if (pcq) {
      const [productId, uid] = String(pcq.invoice_payload || '').split('|');
      const prod = STAR_PRODUCTS[productId];
      let valid = prod && pcq.currency === 'XTR' && pcq.total_amount === starPrice(prod).stars && String(pcq.from && pcq.from.id) === uid;
      if (valid && prod.map && env.LEADERBOARD) {
        const camp = (await env.LEADERBOARD.get(`camp:${uid}`, 'json')) || { map: 0 };
        valid = (camp.map || 0) >= prod.map;
      }
      await telegramApi(env, 'answerPreCheckoutQuery', valid
        ? { pre_checkout_query_id: pcq.id, ok: true }
        : { pre_checkout_query_id: pcq.id, ok: false, error_message: 'This item is no longer available. No Stars were charged.' });
      return json({ ok: true });
    }

    const msg = update.message;
    const paid = msg && msg.successful_payment;
    if (paid && env.LEADERBOARD) {
      const [productId, uid, , chitinPart] = String(paid.invoice_payload || '').split('|');
      const buyerId = String(msg.from && msg.from.id);
      if (STAR_PRODUCTS[productId] && uid === buyerId) {
        const key = `pay:${buyerId}`;
        const ledger = (await env.LEADERBOARD.get(key, 'json')) || { items: [] };
        if (!ledger.items.some((i) => i.charge === paid.telegram_payment_charge_id)) {
          const chitinUsed = Math.max(0, Math.floor(Number(chitinPart) || 0));
          ledger.items.push({ p: productId, charge: paid.telegram_payment_charge_id, stars: paid.total_amount, chitin: chitinUsed, at: Date.now(), delivered: false });
          await env.LEADERBOARD.put(key, JSON.stringify(ledger));
          const strings = getBotStrings(msg.from && msg.from.language_code);
          await sendTelegramMessage(env, msg.chat.id, strings.paidThanks || BOT_I18N.en.paidThanks);
        }
      }
      return json({ ok: true });
    }

    if (msg && msg.chat && msg.text) {
      const chatId = msg.chat.id;
      const text = msg.text.trim();
      const strings = getBotStrings(msg.from && msg.from.language_code);
      if (text.startsWith('/start') || text.startsWith('/play')) {
        const replyMarkup = env.WEBAPP_URL
          ? { inline_keyboard: [[{ text: strings.playBtn, web_app: { url: env.WEBAPP_URL } }]] }
          : undefined;
        await sendTelegramMessage(env, chatId, strings.welcome, replyMarkup);
      } else if (text.startsWith('/paysupport')) {
        const support = env.SUPPORT_CONTACT || '@vibecode_style';
        await sendTelegramMessage(env, chatId, (strings.paySupport || BOT_I18N.en.paySupport)(escapeHtml(support)));
      } else if (text.startsWith('/terms')) {
        await sendTelegramMessage(env, chatId, strings.terms || BOT_I18N.en.terms);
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
  async scheduled(event, env, ctx) {
    // Fall back to the run time in case the dashboard stores the cron string in another form (e.g. "sun" or "1")
    const at = new Date(event.scheduledTime);
    const kind = CRON_POSTS[event.cron] ||
      (at.getUTCHours() === 9 ? 'daily' : at.getUTCHours() === 18 && at.getUTCDay() === 0 ? 'lastcall' : null);
    if (!kind || !env.BOT_TOKEN) return;
    ctx.waitUntil(postToChannel(env, kind, { now: new Date(event.scheduledTime) }));
  },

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
