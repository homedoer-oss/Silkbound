# Running Silkbound as a Telegram Mini App

The project ships with two interchangeable backends:

- **[`server/server.js`](../server/server.js)** — a zero-dependency Node.js 20+ server for local development and classic hosting.
- **[`worker/index.js`](../worker/index.js)** — the same API ported to a Cloudflare Worker (used in production).

Both of them:
- serve the game from `prototype/` (the Worker proxies it from Cloudflare Pages);
- verify Telegram `initData` with **HMAC-SHA256** (protection against forged scores);
- keep a global **leaderboard** (`/api/score`, `/api/leaderboard`);
- prepare **shareable messages** (`POST /api/share`, Worker only): the score card (stored in KV for 7 days, served at `/api/card/<id>.jpg`) or a text result is turned into a prepared inline message (`savePreparedInlineMessage`), and the game opens Telegram's native chat picker with `WebApp.shareMessage` (Bot API 8.0+; falls back to `downloadFile` / `t.me/share`);
- pay **referral bonuses** (`POST /api/referral`, Worker only): a player who opens the game via a friend's link (`startapp=ref_<id>`, read from the signed `start_param`) gets 50 chitin once, and the inviter collects 100 chitin per new friend on their next launch (KV keys `ref:by:*`, `ref:of:*`, `ref:seen:*`); the invite itself is shared with `POST /api/share` (`kind: "invite"`, card `assets/ui/invite-card.jpg`);
- sell items for **Telegram Stars** (Worker only): `GET /api/stars/catalog` (prices live in `STAR_PRODUCTS` in `worker/index.js`), `POST /api/stars/invoice` (`createInvoiceLink`, currency `XTR`, opened with `WebApp.openInvoice`), the webhook answers `pre_checkout_query` and records `successful_payment` in KV (`pay:<userId>`, deduplicated by charge id), and `POST /api/stars/sync` delivers purchases (skins, spiders and the Supporter Pack are restored on every launch; chitin is delivered once). The webhook must receive `pre_checkout_query` updates — `tools/setup-bot-profile.mjs` registers it with `allowed_updates: ['message', 'pre_checkout_query']` and adds the `/paysupport` and `/terms` commands Telegram requires for digital goods. Support contact: Worker variable `SUPPORT_CONTACT` (default `@vibecode_style`);
- sell **Premium** for Stars (`premium_30d`, 500 ⭐): 30 days without ads; every purchase adds 30 days back to back (no auto-renewal). The end date is computed from the `pay:<userId>` ledger and returned as `premiumUntil` by `/api/stars/sync`;
- show **AdsGram interstitials** (client only, `prototype/js/game.js`): after every `AD_EVERY_ROUNDS` (6) finished rounds — a campaign win or a game over — once the player has reached map `AD_FROM_MAP` (3), never to Premium players and only inside Telegram. Ads stay off until `ADSGRAM_BLOCK_ID` is set to an *Interstitial* block id (`int-…`) from https://partner.adsgram.ai; the SDK is loaded lazily on the first ad break;
- the **Supporter Pack** also adds 7 days without ads (`adFreeDays` in `STAR_PRODUCTS`, counted into `premiumUntil`);
- offer **AdsGram rewarded ads** (`ADSGRAM_REWARD_BLOCK_ID`, a *Reward* block): an optional "watch an ad: +N chitin" button doubles the chitin of a campaign win or an endless/daily run, and "📺 ×2" doubles the offline catch. Shown to everyone inside Telegram (Premium included, it is voluntary); watching one skips the interstitial of that break and resets its 6-round counter;
- handle the **Telegram bot webhook** (`/api/webhook`) with the `/start`, `/play` and `/top` commands, replying in the user's language (English by default; also uk, es, pt, de, tr, id, fr).

The game UI is localized too (`prototype/js/i18n.js`, same 8 languages, English as the primary/fallback language).

---

## ✅ Current state (Dec 3, 2026)

- **Bot:** **@SilkboundBot** — https://t.me/SilkboundBot. Avatar, name, description, "About" text and the `/start`, `/play`, `/top` commands are configured via the Bot API for 8 languages (English is the default). The **Play** menu button opens the game; the webhook is registered.
  Re-apply the settings at any time:
  ```powershell
  node tools/setup-bot-profile.mjs https://silkbound.homedoer.workers.dev/
  node tools/set-bot-photo.mjs branding/avatar-512.jpg
  ```
- **Mini App (BotFather):** Main Mini App enabled (the **Open App** button in the bot profile) and a direct link https://t.me/SilkboundBot/play (`/newapp`, short name `play`, cover `branding/miniapp-640x360.jpg`, demo GIF `branding/miniapp-demo.gif` — BotFather requires 320x180 / 640x360 / 960x540 and ≤ 1 MB, and a ~0.5 MB GIF is the safe size), both pointing to `https://silkbound.homedoer.workers.dev/`. Edit via `/myapps` or `/mybots` → Bot Settings → Configure Mini App.
- **Channel:** **Silkbound** — https://t.me/silkbound_game (public; English description + a Ukrainian line). The channel avatar is set manually: `branding/avatar-640.png`.
- **Secrets:** `BOT_TOKEN`, `WEBHOOK_SECRET`, `WEBAPP_URL` are stored in `.env` (listed in `.gitignore` — never commit it).

---

## 1. Local run (browser testing)

```powershell
npm start
```

Open `http://localhost:3000` — both the game and the local leaderboard server will work.

---

## 2. Creating the bot (`@BotFather`)

1. Open **@BotFather** in Telegram and send `/newbot`.
2. Choose a name (e.g. `Silkbound`) and a username (e.g. `SilkboundBot`).
3. Copy the **BOT_TOKEN** you receive.
4. Create a `.env` file in the project root based on `.env.example`:

```env
BOT_TOKEN=123456:ABC-DEF...
WEBAPP_URL=https://your-domain.com
WEBHOOK_SECRET=some-long-random-string
PORT=3000
```

---

## 3. Production hosting — Cloudflare (current setup)

Telegram opens Mini Apps **only over HTTPS**; Cloudflare provides it out of the box.

| Part | Name | URL | What it does |
| :--- | :--- | :--- | :--- |
| **Pages** | `silkbound-game` | https://silkbound-game.pages.dev | Static game files (`prototype/`) |
| **Worker** | `silkbound` | https://silkbound.homedoer.workers.dev | `/api/*` (leaderboard in KV, bot webhook); proxies everything else to Pages |
| **KV namespace** | `silkbound-leaderboard` | — | Weekly / daily / all-time leaderboards |

**Worker settings** (Workers & Pages → `silkbound` → Settings):
- Binding: KV namespace `LEADERBOARD` → `silkbound-leaderboard`.
- Variables: `WEBAPP_URL` = `https://silkbound.homedoer.workers.dev/`, `ASSETS_ORIGIN` = `https://silkbound-game.pages.dev`.
- **Secrets (type *Secret*, added manually):** `BOT_TOKEN` and `WEBHOOK_SECRET` — values from `.env`.

Health check: `https://silkbound.homedoer.workers.dev/api/health` should return `telegramConfigured: true` and `kvConfigured: true`.

### Updating the game (Pages)
1. Build the archive from `prototype/` (files at the archive root, `index.html` on top):
   ```powershell
   python -c "import zipfile,os; z=zipfile.ZipFile('dist/silkbound-pages.zip','w',zipfile.ZIP_DEFLATED); [z.write(os.path.join(d,f), os.path.relpath(os.path.join(d,f),'prototype').replace(os.sep,'/')) for d,_,fs in os.walk('prototype') for f in fs]; z.close()"
   ```
2. Cloudflare dashboard → Workers & Pages → `silkbound-game` → **Create deployment** → upload `dist/silkbound-pages.zip`.

### Updating the API (Worker)
Cloudflare dashboard → Workers & Pages → `silkbound` → **Edit code** → replace the code with `worker/index.js` → **Deploy**.

### Channel posts (Cron Triggers)
The bot is an admin of @silkbound_game and posts there from `scheduled()` in `worker/index.js`:

| Cron (UTC) | Post | Sound |
| :--- | :--- | :--- |
| `0 9 * * *` | Daily Challenge of the day (modifier, +40 chitin) + yesterday's daily top 3; on Mondays also last week's top 10 | silent (Mondays with sound) |
| `0 18 * * SUN` | "Weekly leaderboard closes at 00:00 UTC" + current top 3 | with sound |

Add both under Workers & Pages → `silkbound` → Settings → **Trigger events → Cron Triggers** (the strings must match `CRON_POSTS` exactly). Optional variable `CHANNEL_ID` (default `@silkbound_game`). Each post goes out once per day (KV `chpost:<kind>:<date>`).
Preview or post by hand (header `x-admin-key: <WEBHOOK_SECRET>`): `POST /api/channel/post?kind=daily|lastcall&dry=1` (`dry=1` only returns the text; `force=1` ignores the once-per-day lock).
The daily modifier list `CHANNEL_MODIFIERS` must stay in sync with `DAILY_MODIFIERS` in `prototype/js/game.js`.

### Alternatives
- **Quick test from your PC (Cloudflare Tunnel):** run `npm start`, then `cloudflared tunnel --url http://localhost:3000` in another terminal, and put the issued `https://xxx.trycloudflare.com` URL into `WEBAPP_URL` in `.env`.
- **Classic hosting (Railway / Render / VPS):** start command `npm start`; set `BOT_TOKEN`, `WEBAPP_URL`, `WEBHOOK_SECRET` in the hosting panel.

---

## 4. Connecting the Mini App and the webhook

`tools/setup-bot-profile.mjs` does all of this automatically (menu button, webhook, localized profile). Manual alternative:

1. In **@BotFather** send `/newapp` (or `/setmenubutton`), pick your bot and enter `WEBAPP_URL`.
2. Register the webhook with a single request (substitute your `BOT_TOKEN`, domain and `WEBHOOK_SECRET`):

```powershell
curl.exe -X POST "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook" `
  -H "Content-Type: application/json" `
  -d "{\"url\":\"https://<your-domain>/api/webhook\",\"secret_token\":\"<WEBHOOK_SECRET>\"}"
```

3. Send `/start` to the bot — a **"🕷️ Play Silkbound"** button appears (localized to the user's language), and spider progress and the leaderboard sync with Telegram automatically.
