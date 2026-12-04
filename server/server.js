// Zero-dependency Node.js server for Silkbound Telegram Mini App
// Serves static frontend + Telegram initData-verified Leaderboard API + Bot Webhook
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

// Load .env if present (minimal zero-dependency parser)
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

const PORT = parseInt(process.env.PORT || '3000', 10);
const BOT_TOKEN = process.env.BOT_TOKEN || '';
const WEBAPP_URL = process.env.WEBAPP_URL || '';
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || '';

const STATIC_DIR = path.join(__dirname, '..', 'prototype');
const DATA_DIR = path.join(__dirname, 'data');
const LEADERBOARD_FILE = path.join(DATA_DIR, 'leaderboard.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg'
};

// Ensure data directory and leaderboard file exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function getDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getIsoWeekKey(date = new Date()) {
  const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((tmp - yearStart) / 86400000 + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function loadLeaderboardStore() {
  const empty = { allTime: [], weekly: {}, daily: {} };
  try {
    if (!fs.existsSync(LEADERBOARD_FILE)) return empty;
    const parsed = JSON.parse(fs.readFileSync(LEADERBOARD_FILE, 'utf8'));
    // Migrate legacy flat array format if present
    if (Array.isArray(parsed)) {
      return { allTime: parsed, weekly: {}, daily: {} };
    }
    return {
      allTime: Array.isArray(parsed.allTime) ? parsed.allTime : [],
      weekly: parsed.weekly && typeof parsed.weekly === 'object' ? parsed.weekly : {},
      daily: parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : {}
    };
  } catch (_) {
    return empty;
  }
}

function saveLeaderboardStore(store) {
  fs.writeFileSync(LEADERBOARD_FILE, JSON.stringify(store, null, 2), 'utf8');
}

function upsertScore(list, entry) {
  const existing = list.find((e) => e.userId === entry.userId);
  if (existing) {
    if (entry.score >= existing.score) {
      Object.assign(existing, entry);
    }
  } else {
    list.push({ ...entry });
  }
  list.sort((a, b) => b.score - a.score);
  if (list.length > 200) list.length = 200;
  return list.findIndex((e) => e.userId === entry.userId) + 1;
}

// Cryptographic verification of Telegram WebApp initData (HMAC-SHA256)
function verifyTelegramInitData(initDataRaw) {
  if (!initDataRaw || typeof initDataRaw !== 'string') return null;
  const params = new URLSearchParams(initDataRaw);
  const hash = params.get('hash');
  if (!hash) return null;

  params.delete('hash');
  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
  const computedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  const hashBuf = Buffer.from(hash, 'hex');
  const compBuf = Buffer.from(computedHash, 'hex');
  if (hashBuf.length !== compBuf.length || !crypto.timingSafeEqual(hashBuf, compBuf)) {
    return null;
  }

  try {
    const userJson = params.get('user');
    return userJson ? JSON.parse(userJson) : null;
  } catch (_) {
    return null;
  }
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 32768) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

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

async function sendTelegramMessage(chatId, text, replyMarkup) {
  if (!BOT_TOKEN) return;
  const url = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;
  const payload = { chat_id: chatId, text, parse_mode: 'HTML' };
  if (replyMarkup) payload.reply_markup = replyMarkup;
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch (err) {
    console.error('Telegram sendMessage error:', err.message);
  }
}

async function handleApi(req, res, urlObj) {
  const { pathname } = urlObj;

  if (req.method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      app: 'Silkbound',
      telegramConfigured: Boolean(BOT_TOKEN),
      timestamp: new Date().toISOString()
    });
  }

  if (req.method === 'GET' && pathname === '/api/leaderboard') {
    const scope = urlObj.searchParams.get('scope') || 'weekly';
    const weekKey = urlObj.searchParams.get('weekKey') || getIsoWeekKey();
    const dateKey = urlObj.searchParams.get('dateKey') || getDateKey();
    const store = loadLeaderboardStore();

    let list = [];
    if (scope === 'daily') {
      list = Array.isArray(store.daily[dateKey]) ? store.daily[dateKey] : [];
    } else if (scope === 'allTime') {
      list = store.allTime;
    } else {
      list = Array.isArray(store.weekly[weekKey]) ? store.weekly[weekKey] : [];
    }

    return sendJson(res, 200, {
      ok: true,
      scope,
      weekKey,
      dateKey,
      leaderboard: [...list].sort((a, b) => b.score - a.score).slice(0, 20)
    });
  }

  if (req.method === 'POST' && pathname === '/api/score') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (_) {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
    }

    const score = Math.floor(Number(body.score) || 0);
    const wave = Math.max(1, Math.min(200, Math.floor(Number(body.wave) || 1)));
    const caught = Math.max(0, Math.min(10000, Math.floor(Number(body.caught) || 0)));
    const species = typeof body.species === 'string' ? body.species.slice(0, 20) : 'orb';
    const mode = body.mode === 'daily' ? 'daily' : 'classic';
    const dateKey = getDateKey();
    const weekKey = getIsoWeekKey();

    if (score < 0 || score > 500000) {
      return sendJson(res, 400, { ok: false, error: 'Score out of valid bounds' });
    }

    let userId;
    let displayName;

    if (BOT_TOKEN) {
      const tgUser = verifyTelegramInitData(body.initData);
      if (!tgUser || !tgUser.id) {
        return sendJson(res, 401, { ok: false, error: 'Invalid Telegram initData signature' });
      }
      userId = String(tgUser.id);
      displayName = (tgUser.first_name || tgUser.username || 'Player').slice(0, 28);
    } else {
      userId = typeof body.guestId === 'string' && body.guestId ? body.guestId.slice(0, 40) : 'guest-local';
      displayName = typeof body.playerName === 'string' && body.playerName.trim()
        ? body.playerName.trim().slice(0, 28)
        : 'Local Spider';
    }

    const store = loadLeaderboardStore();
    const entry = {
      userId,
      name: displayName,
      score,
      wave,
      caught,
      species,
      mode,
      updatedAt: new Date().toISOString()
    };

    let rank = 0;
    if (mode === 'daily') {
      if (!Array.isArray(store.daily[dateKey])) store.daily[dateKey] = [];
      rank = upsertScore(store.daily[dateKey], entry);
    } else {
      if (!Array.isArray(store.weekly[weekKey])) store.weekly[weekKey] = [];
      rank = upsertScore(store.weekly[weekKey], entry);
      upsertScore(store.allTime, entry);
    }

    saveLeaderboardStore(store);

    const activeList = mode === 'daily' ? store.daily[dateKey] : store.weekly[weekKey];
    return sendJson(res, 200, {
      ok: true,
      mode,
      weekKey,
      dateKey,
      rank,
      leaderboard: activeList.slice(0, 20)
    });
  }

  if (req.method === 'POST' && pathname === '/api/webhook') {
    if (WEBHOOK_SECRET) {
      const incomingSecret = req.headers['x-telegram-bot-api-secret-token'];
      if (incomingSecret !== WEBHOOK_SECRET) {
        return sendJson(res, 403, { ok: false, error: 'Forbidden' });
      }
    }

    let update;
    try {
      update = await readJsonBody(req);
    } catch (_) {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON' });
    }

    const msg = update.message;
    if (msg && msg.chat && msg.text) {
      const chatId = msg.chat.id;
      const text = msg.text.trim();
      const strings = getBotStrings(msg.from && msg.from.language_code);

      if (text.startsWith('/start') || text.startsWith('/play')) {
        const replyMarkup = WEBAPP_URL
          ? {
              inline_keyboard: [[{ text: strings.playBtn, web_app: { url: WEBAPP_URL } }]]
            }
          : undefined;

        await sendTelegramMessage(chatId, strings.welcome, replyMarkup);
      } else if (text.startsWith('/top')) {
        const weekKey = getIsoWeekKey();
        const store = loadLeaderboardStore();
        const top = (store.weekly[weekKey] || [])
          .sort((a, b) => b.score - a.score)
          .slice(0, 10);
        if (top.length === 0) {
          await sendTelegramMessage(chatId, strings.topEmpty(weekKey));
        } else {
          const lines = top.map((e, i) => strings.topLine(i, e));
          await sendTelegramMessage(chatId, `${strings.topTitle(weekKey)}\n\n${lines.join('\n')}`);
        }
      }
    }

    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 404, { ok: false, error: 'Not found' });
}

function serveStatic(req, res, urlObj) {
  let reqPath = urlObj.pathname === '/' ? '/index.html' : urlObj.pathname;
  const safePath = path.normalize(reqPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.join(STATIC_DIR, safePath);

  if (!fullPath.startsWith(STATIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(fullPath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    const type = MIME_TYPES[ext] || 'application/octet-stream';
    // Byte ranges: iOS Safari only plays streamed <audio> when the server answers them with 206
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range && (range[1] || range[2])) {
      const size = content.length;
      let start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
      let end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      if (start >= size || start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${size}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        'Content-Type': type,
        'Accept-Ranges': 'bytes',
        'Content-Range': `bytes ${start}-${end}/${size}`,
        'Content-Length': end - start + 1
      });
      res.end(content.subarray(start, end + 1));
      return;
    }
    res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes' });
    res.end(content);
  });
}

const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (urlObj.pathname.startsWith('/api/')) {
    handleApi(req, res, urlObj).catch((err) => {
      console.error('API error:', err);
      sendJson(res, 500, { ok: false, error: 'Internal server error' });
    });
    return;
  }
  serveStatic(req, res, urlObj);
});

server.listen(PORT, () => {
  console.log(`Silkbound server running at http://localhost:${PORT}`);
  console.log(`Telegram Bot mode: ${BOT_TOKEN ? 'ENABLED (HMAC verification active)' : 'LOCAL DEV (no BOT_TOKEN)'}`);
});
