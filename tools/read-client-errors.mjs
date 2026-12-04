// Prints the latest client crash reports collected by the Worker (/api/client-error).
// Usage: node tools/read-client-errors.mjs [count]   (reads WEBHOOK_SECRET from .env)
import fs from 'node:fs';

const env = Object.fromEntries(
  fs.readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])
);
const base = (env.WEBAPP_URL || 'https://silkbound.homedoer.workers.dev/').replace(/\/?$/, '/');
const count = Number(process.argv[2]) || 10;

const res = await fetch(new URL('api/client-error', base), { headers: { 'x-admin-key': env.WEBHOOK_SECRET } });
const data = await res.json();
if (!data.ok) {
  console.error('Failed:', data.error);
  process.exit(1);
}
const list = data.errors.slice(-count);
console.log(`${data.errors.length} report(s) stored, showing ${list.length}\n`);
for (const e of list) {
  console.log(`[${e.at}] ${e.kind}: ${e.message}`);
  console.log(`  platform: ${e.platform} | ${e.page}`);
  console.log(`  state: ${e.state}`);
  if (e.crumbs.length) console.log(`  actions: ${e.crumbs.join(' -> ')}`);
  if (e.stack) console.log('  ' + e.stack.split('\n').slice(0, 5).join('\n  '));
  console.log(`  ua: ${e.ua}\n`);
}
