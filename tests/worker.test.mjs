// Worker API tests: payments (D1), subscriptions, rewarded ads, analytics, campaign, referral.
// Run: npm test
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.js';
import { makeEnv, call, webhook, paymentUpdate, signInitData, stubTelegram, createKV, WEBHOOK_SECRET } from './helpers.mjs';

const ALICE = { id: 1001, first_name: 'Alice' };
const BOB = { id: 2002, first_name: 'Bob' };
const DAY = 86400000;

let tg;
beforeEach(() => {
  tg = stubTelegram({ createInvoiceLink: (b) => ({ ok: true, result: 'https://t.me/$invoice-' + b.payload }) });
});
afterEach(() => tg.restore());

const sync = (env, user = ALICE) => call(worker, env, '/api/stars/sync', { body: { initData: signInitData(user) } });
const invoice = (env, product, user = ALICE) => call(worker, env, '/api/stars/invoice', { body: { initData: signInitData(user), product } });

test('catalog sells the 250-star subscription and hides the legacy pass', async () => {
  const { body } = await call(worker, makeEnv(), '/api/stars/catalog', { method: 'GET' });
  const ids = body.products.map((p) => p.id);
  const sub = body.products.find((p) => p.id === 'premium_sub');
  assert.equal(sub.stars, 250);
  assert.equal(sub.subscription, true);
  assert.ok(!ids.includes('premium_30d'));
  assert.equal(body.products.find((p) => p.id === 'supporter').adFreeDays, 7);
});

test('requests without valid initData are rejected', async () => {
  const env = makeEnv();
  const bad = await call(worker, env, '/api/stars/sync', { body: { initData: 'user=%7B%22id%22%3A1%7D&hash=00' } });
  assert.equal(bad.status, 401);
});

test('subscription invoice uses a 30-day period; a second one is refused while active', async () => {
  const env = makeEnv();
  const first = await invoice(env, 'premium_sub');
  assert.equal(first.status, 200);
  const inv = tg.calls.find((c) => c.method === 'createInvoiceLink').body;
  assert.equal(inv.subscription_period, 2592000);
  assert.equal(inv.prices[0].amount, 250);
  assert.equal(inv.currency, 'XTR');

  const until = Math.floor((Date.now() + 30 * DAY) / 1000);
  await webhook(worker, env, paymentUpdate(ALICE.id, inv.payload, { total_amount: 250, is_recurring: true, is_first_recurring: true, subscription_expiration_date: until }));
  const again = await invoice(env, 'premium_sub');
  assert.equal(again.status, 409);
  assert.equal(again.body.error, 'already_subscribed');

  const s = await sync(env);
  assert.equal(s.body.premiumUntil, until * 1000);
  assert.deepEqual(s.body.subscription, { product: 'premium_sub', until: until * 1000, canceled: false });
});

test('legacy premium_30d cannot be bought any more', async () => {
  const res = await invoice(makeEnv(), 'premium_30d');
  assert.equal(res.status, 400);
});

test('renewal extends Premium and is silent; repeated webhook delivery is ignored', async () => {
  const env = makeEnv();
  const payload = 'premium_sub|1001|abc|0';
  const t1 = Math.floor((Date.now() + 30 * DAY) / 1000);
  const first = paymentUpdate(ALICE.id, payload, { total_amount: 250, is_recurring: true, is_first_recurring: true, subscription_expiration_date: t1 });
  await webhook(worker, env, first);
  await webhook(worker, env, first); // Telegram retried the same update
  const t2 = t1 + 30 * 86400;
  await webhook(worker, env, paymentUpdate(ALICE.id, payload, { total_amount: 250, is_recurring: true, subscription_expiration_date: t2 }));

  const rows = env.DB.sqlite.prepare('SELECT * FROM payments').all();
  assert.equal(rows.length, 2);
  const thanks = tg.calls.filter((c) => c.method === 'sendMessage');
  assert.equal(thanks.length, 1, 'only the first payment is thanked');
  const s = await sync(env);
  assert.equal(s.body.premiumUntil, t2 * 1000);
  const sub = env.DB.sqlite.prepare('SELECT charge FROM subscriptions').get();
  assert.equal(sub.charge, first.message.successful_payment.telegram_payment_charge_id, 'subscription keeps the first charge id');
});

test('concurrent payments are all recorded (no lost writes)', async () => {
  const env = makeEnv();
  await Promise.all(Array.from({ length: 8 }, () => webhook(worker, env, paymentUpdate(ALICE.id, 'chitin_s|1001|n|0', { total_amount: 50 }))));
  const n = env.DB.sqlite.prepare("SELECT COUNT(*) AS n FROM payments WHERE user_id = '1001'").get().n;
  assert.equal(n, 8);
});

test('chitin is delivered exactly once even with parallel syncs', async () => {
  const env = makeEnv();
  await webhook(worker, env, paymentUpdate(ALICE.id, 'chitin_m|1001|n|0', { total_amount: 150 }));
  await webhook(worker, env, paymentUpdate(ALICE.id, 'skin_gold|1001|n|350', { total_amount: 15 }));
  const results = await Promise.all([sync(env), sync(env), sync(env)]);
  const totalChitin = results.reduce((s, r) => s + r.body.newChitin, 0);
  const totalSpent = results.reduce((s, r) => s + r.body.spentChitin, 0);
  assert.equal(totalChitin, 1800);
  assert.equal(totalSpent, 350);
  assert.ok(results.every((r) => r.body.owned.includes('skin_gold')));
  const again = await sync(env);
  assert.equal(again.body.newChitin, 0);
  assert.deepEqual(again.body.owned, ['skin_gold']);
});

test('a permanent item cannot be bought twice', async () => {
  const env = makeEnv();
  await webhook(worker, env, paymentUpdate(ALICE.id, 'spider_widow|1001|n|0', { total_amount: 40 }));
  const res = await invoice(env, 'spider_widow');
  assert.equal(res.status, 409);
});

test('Supporter Pack gives 7 ad-free days', async () => {
  const env = makeEnv();
  const before = Date.now();
  await webhook(worker, env, paymentUpdate(ALICE.id, 'supporter|1001|n|0', { total_amount: 100 }));
  const s = await sync(env);
  assert.ok(s.body.premiumUntil >= before + 7 * DAY && s.body.premiumUntil <= Date.now() + 7 * DAY);
  assert.equal(s.body.newChitin, 1000);
});

test('payments from the old KV ledger move to D1 without being delivered again', async () => {
  const at = Date.now() - DAY;
  const env = makeEnv({
    LEADERBOARD: createKV({
      'pay:1001': { items: [
        { p: 'chitin_s', charge: 'old1', stars: 50, chitin: 0, at, delivered: true },
        { p: 'chitin_l', charge: 'old2', stars: 350, chitin: 0, at, delivered: false },
        { p: 'premium_30d', charge: 'old3', stars: 500, chitin: 0, at, delivered: true }
      ] }
    })
  });
  const s = await sync(env);
  assert.equal(s.body.newChitin, 4550, 'only the undelivered pack');
  assert.equal(s.body.premiumUntil, at + 30 * DAY, 'legacy pass still counts');
  assert.equal(await env.LEADERBOARD.get('pay:1001'), null);
  assert.equal(env.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM payments').get().n, 3);
});

test('admin migration moves every KV ledger', async () => {
  const env = makeEnv({
    LEADERBOARD: createKV({
      'pay:1': { items: [{ p: 'chitin_s', charge: 'a', at: 1, delivered: true }] },
      'pay:2': { items: [{ p: 'chitin_s', charge: 'b', at: 1, delivered: false }] }
    })
  });
  const denied = await call(worker, env, '/api/admin/migrate-payments', { body: {} });
  assert.equal(denied.status, 403);
  const res = await call(worker, env, '/api/admin/migrate-payments', { body: {}, headers: { 'x-admin-key': WEBHOOK_SECRET } });
  assert.deepEqual([res.body.users, res.body.rows], [2, 2]);
});

test('without a database a payment is kept in KV and recovered later', async () => {
  const env = makeEnv();
  const DB = env.DB;
  delete env.DB;
  await webhook(worker, env, paymentUpdate(ALICE.id, 'chitin_s|1001|n|0', { total_amount: 50 }));
  assert.ok(await env.LEADERBOARD.get('pay:1001'));
  env.DB = DB;
  const s = await sync(env);
  assert.equal(s.body.newChitin, 500);
});

test('subscription cancel / resume goes through editUserStarSubscription; user updates are applied', async () => {
  const env = makeEnv();
  const until = Math.floor((Date.now() + 30 * DAY) / 1000);
  const upd = paymentUpdate(ALICE.id, 'premium_sub|1001|x|0', { total_amount: 250, is_recurring: true, is_first_recurring: true, subscription_expiration_date: until });
  await webhook(worker, env, upd);
  const cancel = await call(worker, env, '/api/stars/subscription', { body: { initData: signInitData(ALICE), cancel: true } });
  assert.equal(cancel.body.subscription.canceled, true);
  const edit = tg.calls.find((c) => c.method === 'editUserStarSubscription').body;
  assert.deepEqual(edit, { user_id: 1001, telegram_payment_charge_id: upd.message.successful_payment.telegram_payment_charge_id, is_canceled: true });

  await webhook(worker, env, { update_id: 9, subscription: { user: { id: 1001 }, invoice_payload: 'premium_sub|1001|x|0', state: 'active' } });
  assert.equal((await sync(env)).body.subscription.canceled, false);
  const none = await call(worker, env, '/api/stars/subscription', { body: { initData: signInitData(BOB), cancel: true } });
  assert.equal(none.status, 404);
});

test('pre-checkout: legacy products and wrong prices are refused, renewals of the subscription pass', async () => {
  const env = makeEnv();
  const ask = (payload, amount) => webhook(worker, env, { update_id: 1, pre_checkout_query: { id: 'q', from: { id: 1001 }, currency: 'XTR', total_amount: amount, invoice_payload: payload } });
  await ask('premium_30d|1001|n|0', 500);
  await ask('premium_sub|1001|n|0', 100);
  await ask('premium_sub|1001|n|0', 250);
  const answers = tg.calls.filter((c) => c.method === 'answerPreCheckoutQuery').map((c) => c.body.ok);
  assert.deepEqual(answers, [false, false, true]);
});

test('rewarded ads: a claim needs an AdsGram callback, each view pays once', async () => {
  const env = makeEnv({ ADSGRAM_REWARD_SECRET: 's3cret' });
  const claim = (amount = 100, where = 'victory') => call(worker, env, '/api/ads/claim', { body: { initData: signInitData(ALICE), where, amount } });

  const early = await claim();
  assert.equal(early.status, 409);
  assert.equal(early.body.error, 'not_verified');

  const forged = await call(worker, env, '/api/ads/reward?key=wrong&userid=1001', { method: 'GET' });
  assert.equal(forged.status, 403);
  const cb = await call(worker, env, '/api/ads/reward?key=s3cret&userid=1001', { method: 'GET' });
  assert.equal(cb.status, 200);

  const [a, b] = await Promise.all([claim(5000), claim(100)]);
  const ok = [a, b].filter((r) => r.status === 200);
  assert.equal(ok.length, 1, 'one view, one reward');
  assert.equal(ok[0].body.chitin, ok[0] === a ? 2000 : 100, 'capped at AD_REWARD_MAX_CHITIN');
});

test('rewarded ads: daily limit', async () => {
  const env = makeEnv(); // no secret: claims are not tied to callbacks, only limited
  const claim = () => call(worker, env, '/api/ads/claim', { body: { initData: signInitData(ALICE), where: 'offline', amount: 10 } });
  let last;
  for (let i = 0; i < 25; i += 1) last = await claim();
  assert.equal(last.status, 200);
  assert.equal(last.body.left, 0);
  const over = await claim();
  assert.equal(over.status, 429);
  const bad = await call(worker, env, '/api/ads/claim', { body: { initData: signInitData(ALICE), where: 'shop', amount: 10 } });
  assert.equal(bad.status, 400);
});

test('analytics: events build the funnel, ads-vs-churn and Premium numbers', async () => {
  const env = makeEnv();
  const track = (user, events) => call(worker, env, '/api/track', { body: { initData: signInitData(user), events, lang: 'uk', platform: 'android' } });
  await track(ALICE, [{ n: 'session' }, { n: 'level_win', v: 17 }, { n: 'level_lose', k: 18 }, { n: 'ad_int' }, { n: 'premium_click', k: 'gameover' }, { n: 'bogus' }]);
  await track(BOB, [{ n: 'session' }, { n: 'level_win', v: 3 }]);
  // make both players "old" and Bob gone
  const old = Date.now() - 10 * DAY;
  env.DB.sqlite.prepare('UPDATE players SET first_seen = ?').run(old);
  env.DB.sqlite.prepare("UPDATE players SET last_seen = ? WHERE user_id = '2002'").run(old);
  await webhook(worker, env, paymentUpdate(ALICE.id, 'premium_sub|1001|n|0', { total_amount: 250, is_recurring: true, is_first_recurring: true, subscription_expiration_date: Math.floor(Date.now() / 1000) + 86400 }));

  const denied = await call(worker, env, '/api/admin/stats', { method: 'GET' });
  assert.equal(denied.status, 403);
  const { body } = await call(worker, env, '/api/admin/stats?days=7', { method: 'GET', headers: { 'x-admin-key': WEBHOOK_SECRET } });
  assert.equal(body.totals.players, 2);
  assert.equal(body.totals.gone, 1);
  assert.deepEqual(body.funnel.map((r) => [r.level, r.players, r.gone]), [[3, 1, 1], [17, 1, 0]]);
  assert.deepEqual(body.adsChurn, [{ ads: '1-2', players: 1, gone: 0, avg_sessions: 1, avg_rounds: 2 }]);
  assert.deepEqual(body.adsPremium, { saw_ads: 1, clicked_premium: 1, bought_premium: 1 });
  assert.equal(body.revenue[0].product, 'premium_sub');
  const names = body.daily.map((d) => d.name);
  assert.ok(names.includes('premium_click') && !names.includes('bogus'));
});

test('campaign maps are accepted in order only', async () => {
  const env = makeEnv();
  const clear = (map) => call(worker, env, '/api/campaign/clear', { body: { initData: signInitData(ALICE), map } });
  assert.equal((await clear(2)).body.reason, 'out_of_order');
  assert.equal((await clear(1)).body.accepted, true);
  assert.equal((await clear(2)).body.accepted, true);
  assert.equal((await clear(3)).body.reason, 'too_fast');
  const boss = await invoice(env, 'spider_b3');
  assert.equal(boss.status, 403);
});

test('referral pays the newcomer once and the inviter per friend', async () => {
  const env = makeEnv();
  const ref = (user, start) => call(worker, env, '/api/referral', { body: { initData: signInitData(user, start ? { start_param: start } : {}) } });
  assert.equal((await ref(BOB, 'ref_1001')).body.newcomerBonus, 50);
  assert.equal((await ref(BOB, 'ref_1001')).body.newcomerBonus, 0);
  const alice = await ref(ALICE);
  assert.equal(alice.body.friendsBonus, 100);
  assert.equal((await ref(ALICE)).body.friendsBonus, 0);
});

test('health reports the database binding', async () => {
  const { body } = await call(worker, makeEnv(), '/api/health', { method: 'GET' });
  assert.equal(body.dbConfigured, true);
});
