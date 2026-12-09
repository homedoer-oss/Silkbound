// Prints the analytics report from the Worker (/api/admin/stats).
// Usage: node tools/read-stats.mjs [days]   (reads WEBHOOK_SECRET and WEBAPP_URL from .env; default 14 days)
import fs from 'node:fs';

const env = Object.fromEntries(
  fs.readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])
);
const base = (env.WEBAPP_URL || 'https://silkbound.homedoer.workers.dev/').replace(/\/?$/, '/');
const days = Number(process.argv[2]) || 14;

const res = await fetch(new URL(`api/admin/stats?days=${days}`, base), { headers: { 'x-admin-key': env.WEBHOOK_SECRET } });
const data = await res.json();
if (!data.ok) {
  console.error('Failed:', data.error);
  process.exit(1);
}

const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '-');
const LEVELS_PER_MAP = 8;
const t = data.totals || {};
console.log(`Silkbound analytics, last ${data.days} days (since ${data.since}); "gone" = not seen for ${data.churnDays}+ days\n`);
console.log(`Players: ${t.players || 0} total, ${t.new_players || 0} new, ${t.active_players || 0} active in the last 24 h, ${t.gone || 0} gone\n`);

console.log('Where players stop (highest campaign level won, players older than the churn window):');
const byMap = new Map();
for (const r of data.funnel) {
  const map = r.level === 0 ? 0 : Math.ceil(r.level / LEVELS_PER_MAP);
  const m = byMap.get(map) || { players: 0, gone: 0 };
  m.players += r.players;
  m.gone += r.gone || 0;
  byMap.set(map, m);
}
for (const [map, m] of [...byMap].sort((a, b) => a[0] - b[0])) {
  const label = map === 0 ? 'no level won' : `map ${map}`;
  console.log(`  ${label.padEnd(13)} ${String(m.players).padStart(5)} players, ${String(m.gone).padStart(5)} gone (${pct(m.gone, m.players)})`);
}

console.log('\nInterstitials vs. churn (players who reached map 3):');
if (!data.adsChurn.length) console.log('  no data yet');
for (const r of data.adsChurn) {
  console.log(`  ${(r.ads + ' ads').padEnd(9)} ${String(r.players).padStart(5)} players, gone ${pct(r.gone, r.players).padStart(4)}, avg ${r.avg_sessions} sessions, ${r.avg_rounds} rounds`);
}

const ap = data.adsPremium || {};
console.log(`\nAds -> Premium: ${ap.saw_ads || 0} saw ads, ${ap.clicked_premium || 0} clicked "no ads" (${pct(ap.clicked_premium, ap.saw_ads)}), ${ap.bought_premium || 0} bought Premium (${pct(ap.bought_premium, ap.saw_ads)})`);
console.log(`Active subscriptions: ${data.subscriptions.map((s) => `${s.state} ${s.subscriptions}`).join(', ') || 'none'}`);

console.log('\nStars revenue:');
if (!data.revenue.length) console.log('  none');
for (const r of data.revenue) console.log(`  ${r.product.padEnd(16)} ${String(r.payments).padStart(4)} payments ${String(r.stars).padStart(7)} ⭐`);

console.log('\nDaily events:');
const perDay = new Map();
for (const d of data.daily) {
  const row = perDay.get(d.day) || {};
  row[d.name] = (row[d.name] || 0) + d.count;
  perDay.set(d.day, row);
}
const cols = ['session', 'level_win', 'level_lose', 'run_end', 'ad_int', 'ad_int_fail', 'ad_rew_done', 'premium_click', 'purchase_open'];
console.log('  ' + 'day'.padEnd(10) + cols.map((c) => c.padStart(14)).join(''));
for (const [day, row] of perDay) console.log('  ' + day.padEnd(10) + cols.map((c) => String(row[c] || 0).padStart(14)).join(''));
