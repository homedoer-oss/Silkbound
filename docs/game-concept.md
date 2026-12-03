# Telegram Game Concept: **Silkbound** (former working titles: *WebWeaver*, *Silk & Fang*, *Pavutynnyk*)

## 1. High Concept
**Silkbound** is a tactile arcade puzzle game with light strategy and idle-progression elements for **Telegram Mini Apps (TMA)**.

The player controls a spider in a vertical (9:16) layout with one finger: **draws a physics-driven web** between anchor points, **catches insects** flying through the location, **reacts in a split second** to prey, and protects the web from predators and bad weather.

**The hook:** the tactile feel of weaving a living, springy web on a touchscreen (Verlet physics + vibration via Telegram `HapticFeedback` when an insect gets tangled in the threads).

---

## 2. Target Audience & Format
- **Platform:** Telegram Mini App (mobile devices, portrait orientation, one-handed play).
- **Session length:** 1–3 minutes (perfect for short breaks).
- **Retention:** short active session + passive prey collection ("Offline Web") + daily challenges.

---

## 3. Core Loop

```mermaid
flowchart LR
    A[Weave the web] --> B[Insect wave]
    B --> C[Insect gets tangled]
    C --> D[Tap: spider wraps the prey]
    D --> E[Earn silk and resources]
    E --> F[Repair / Upgrade / New locations]
    F --> A
```

### 3.1. Weaving
- The screen has **anchor points** (branches, frame corners, a lantern, leaves).
- The player swipes from point to point (or from an existing thread to another thread) and the spider stretches a thread.
- **Physics:** threads have elasticity and tension. Intersections are automatically joined with knots, forming a single connected web.
- **Resource — Silk:** each thread costs silk proportional to its length. Silk regenerates slowly on its own, or instantly when the spider eats caught insects.
- **Thread types (unlocked gradually):**
  1. **Anchor** — very strong, not sticky; forms the web's skeleton.
  2. **Sticky** — the basic catching thread; holds insects.
  3. **Elastic (Bungee)** — absorbs the momentum of heavy, fast beetles so they don't tear the web.
  4. **Static / Venom (Special)** — slows down or paralyzes aggressive insects.

### 3.2. Hunting
- Insects fly along different trajectories (straight, zigzag, toward the lantern light).
- When an insect touches a sticky thread, the web sags, a light vibration fires (`HapticFeedback`), and an **escape timer** starts.
- The player **taps the insect**: the spider runs along the shortest path through the threads and either wraps the prey into a cocoon (resource bonus) or eats it (silk refill).
- **Combo chain:** wrapping 3+ insects in a row without losses activates a score multiplier (`x2`, `x3`, `x5`).
- **Tactical cutting:** a double swipe (or the "scissors" button) cuts a thread to drop a dangerous enemy that is trying to reach the spider.

---

## 4. Bestiary (Insects & Threats)

| Creature | Behavior | Special trait / Reward |
| :--- | :--- | :--- |
| **Mosquito / Fly** | Erratic flight, light weight | Basic source of silk and points |
| **Firefly** | Slow, glows in the dark | Lights up the location and **attracts other insects** to where it was caught |
| **Moth** | Large wingspan, medium resistance | Lots of resources; needs a dense web |
| **Beetle** | Heavy, flies straight through | Breaks regular threads; stopped by an elastic web |
| **Wasp / Hornet** | Aggressive, chews through threads | Dangerous on a direct attack; must be tangled in 3+ threads or dropped |
| **Raindrops / Wind** | Weather events | Stress weak spots and test the quality of the frame |

---

## 5. Game Modes
1. **Campaign (Locations & Levels):** short levels with specific goals ("Catch 12 insects in 45 sec", "Use no more than 6 threads", "Survive a gust of wind").
2. **Endless Night (Endless):** arcade high-score mode for global and friends leaderboards.
3. **Daily Web:** once a day every player gets the same field and insect waves; 1 free attempt for the best score.
4. **Offline Catch (idle mechanic):** the last web you built keeps passively collecting cocoons (up to 6–8 hours) while you're away.

---

## 6. Meta-Progression & Collecting
- **Spider evolution (upgrades for Chitin/Nectar):**
  - Silk capacity and regeneration speed.
  - Thread stickiness (insects take longer to break free).
  - Spider movement speed across the web.
  - Frame strength against wind and heavy beetles.
- **Spider species (each with a unique passive):**
  - *Garden Orb-Weaver* — balanced starter spider.
  - *Jumping Spider* — can leap over short gaps between threads.
  - *Golden Orb-Weaver* — stronger threads + increased resource income.
  - *Night Hunter* — bonus to luring fireflies.
- **Biomes (Locations):**
  1. Attic by an old window (intro).
  2. Night garden under a streetlamp.
  3. Tropical greenhouse.
  4. Neon megacity after the rain.

---

## 7. Viral & Social Telegram Mechanics
- **Web pattern sharing:** after a good round, a stylish card is generated with your web's geometry, your score and a "Try to beat it" button, shared straight into a chat.
- **Leagues & rankings:** friends leaderboards and global weekly leagues.
- **Referral "Colony":** inviting friends gives a bonus to offline catch and an exclusive thread skin.
- **Gentle bot notifications:** reminders when the web is full of cocoons or a new Daily Web has started.

---

## 8. Visual Style & Sound
- **Atmosphere:** cozy "twilight minimalism" — dark background silhouettes (ideal for OLED screens), warm rim light, silvery translucent threads with dew drops, and bright insect accents (especially fireflies).
- **Sound design:** soft string-tightening sounds while weaving, a light buzz of wings, a satisfying crunch/wrap when making a cocoon.
- **Haptics:** distinct vibration patterns for thread tension, catching prey, and the web tearing.

---

## 9. Monetization (player-friendly)
- **Telegram Stars:**
  - Cosmetic spider skins and web effects (dew, gold, bioluminescence).
  - Season pass (Web Pass) with cosmetics and boosters.
  - Extra Daily Web attempts.
- **Rewarded Ads (optional, player's choice):**
  - Double the offline catch.
  - Emergency silk refill once per run.

---

## 10. Technical Architecture & MVP Plan

### Recommended stack
- **Frontend (TMA):** TypeScript + **PixiJS** (or plain HTML5 Canvas 2D) + a custom lightweight **Verlet physics** engine (ideal for springy threads and tearing at 60 FPS even on budget phones).
- **Telegram integration:** `@telegram-apps/sdk` (`WebApp`, `HapticFeedback`, `CloudStorage`, `Invoice` for Stars).
- **Backend:** Node.js (Fastify) or Cloudflare Workers + PostgreSQL/D1 + Redis (leaderboards, score validation, bot on `grammY`).

### MVP plan (4 weeks)
1. **Week 1 (Physics prototype):** drawing threads with a finger, intersection knots, elasticity, tearing, spider movement along the web graph.
2. **Week 2 (Game loop):** 3 basic insects (fly, firefly, beetle), silk resource, cocoon wrapping, combos, 1 location.
3. **Week 3 (Meta & Telegram SDK):** 5–10 levels + Endless, basic upgrades, `HapticFeedback` integration, progress saving, leaderboard.
4. **Week 4 (Polish & launch):** sound, particles (dew, pollen), balancing, a bot with notifications and result sharing.
