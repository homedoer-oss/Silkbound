// Test doubles for the Cloudflare Worker: D1 on top of node:sqlite, KV in memory, Telegram API stub,
// and signed Telegram initData. No dependencies: Node 22.5+ (node:sqlite).
import { DatabaseSync } from 'node:sqlite';
import { createHmac } from 'node:crypto';

export const BOT_TOKEN = '123456:TEST-token';
export const WEBHOOK_SECRET = 'hook-secret';

/** Minimal D1: prepare().bind().run()/all()/first(), batch() in one transaction. */
export function createD1() {
  const sqlite = new DatabaseSync(':memory:');
  const exec = (sql, params) => {
    const st = sqlite.prepare(sql);
    if (/\bRETURNING\b/i.test(sql) || /^\s*SELECT/i.test(sql)) {
      const results = st.all(...params);
      return { success: true, results, meta: { changes: results.length } };
    }
    const r = st.run(...params);
    return { success: true, results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  };
  const statement = (sql, params = []) => ({
    sql,
    params,
    bind: (...args) => statement(sql, args.map((a) => (typeof a === 'boolean' ? Number(a) : a))),
    run: async () => exec(sql, params),
    all: async () => exec(sql, params),
    first: async () => exec(sql, params).results[0] || null
  });
  return {
    sqlite,
    prepare: (sql) => statement(sql),
    batch: async (stmts) => {
      sqlite.exec('BEGIN');
      try {
        const out = stmts.map((s) => exec(s.sql, s.params));
        sqlite.exec('COMMIT');
        return out;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    }
  };
}

/** Workers KV in memory (get with 'json' / 'arrayBuffer', put, delete, list with prefix). */
export function createKV(initial = {}) {
  const map = new Map(Object.entries(initial).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  return {
    map,
    async get(key, type) {
      if (!map.has(key)) return null;
      const v = map.get(key);
      return type === 'json' ? JSON.parse(v) : v;
    },
    async put(key, value) {
      map.set(key, typeof value === 'string' ? value : JSON.stringify(value));
    },
    async delete(key) {
      map.delete(key);
    },
    async list({ prefix = '' } = {}) {
      return { keys: [...map.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true };
    }
  };
}

/** Replaces global fetch: Telegram Bot API calls are recorded and answered by `handlers[method]`. */
export function stubTelegram(handlers = {}) {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input && input.url ? input.url : input);
    const m = url.match(/api\.telegram\.org\/bot[^/]+\/(\w+)/);
    if (!m) throw new Error('Unexpected fetch in test: ' + url);
    const body = init.body ? JSON.parse(init.body) : {};
    calls.push({ method: m[1], body });
    const h = handlers[m[1]];
    const result = h ? h(body) : { ok: true, result: true };
    return new Response(JSON.stringify(result), { headers: { 'Content-Type': 'application/json' } });
  };
  return { calls, restore: () => { globalThis.fetch = original; } };
}

/** initData signed the way Telegram does it (HMAC-SHA256 with key HMAC("WebAppData", token)). */
export function signInitData(user, extra = {}) {
  const params = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify(user), ...extra });
  const check = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
  params.set('hash', createHmac('sha256', secret).update(check).digest('hex'));
  return params.toString();
}

export function makeEnv(overrides = {}) {
  return { BOT_TOKEN, WEBHOOK_SECRET, LEADERBOARD: createKV(), DB: createD1(), ...overrides };
}

/** Calls the Worker's fetch handler; returns { status, body }. */
export async function call(worker, env, path, { method = 'POST', body, headers = {} } = {}) {
  const req = new Request('https://silkbound.test' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const res = await worker.fetch(req, env, { waitUntil() {} });
  return { status: res.status, body: await res.json() };
}

/** Telegram webhook update with the secret header. */
export function webhook(worker, env, update) {
  return call(worker, env, '/api/webhook', { body: update, headers: { 'x-telegram-bot-api-secret-token': WEBHOOK_SECRET } });
}

export function paymentUpdate(userId, payload, extra = {}) {
  return {
    update_id: Math.floor(Math.random() * 1e9),
    message: {
      message_id: 1,
      from: { id: userId, language_code: 'en' },
      chat: { id: userId },
      successful_payment: { currency: 'XTR', total_amount: 0, invoice_payload: payload, telegram_payment_charge_id: 'ch_' + Math.random().toString(36).slice(2), provider_payment_charge_id: '', ...extra }
    }
  };
}
