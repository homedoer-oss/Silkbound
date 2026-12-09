// Silkbound audio: stock sound effects (Web Audio buffers), streamed background music per scene,
// looping biome ambience, and the Telegram HapticFeedback bridge. Asset list: js/audio-assets.js.
(function (global) {
  const SETTINGS_KEY = 'silkbound_settings_v1';
  const ASSETS = global.SilkAudioAssets || { base: 'assets/audio/', music: {}, sfx: {}, amb: {} };

  // Bus levels (0..1) for the three layers
  const VOL = { sfx: 0.85, music: 0.4, amb: 0.3 };
  // Per-biome ambience trim on top of VOL.amb (files are loudness-matched, some textures need less)
  const AMB_TRIM = { garden: 0.7, swamp: 0.8, clockwork: 0.55, void: 0.6, storm: 0.85, volcano: 0.9 };
  // Per-track trim: the start screen plays softer than the levels
  const TRACK_TRIM = { menu: 0.65, menu2: 0.65 };
  const clamp01 = (v) => Math.max(0, Math.min(1, Number(v)));
  // 0.1 s of silence: played inside the first tap so iOS lets the music element start later on its own
  const SILENT_MP3 = 'data:audio/mpeg;base64,SUQzBAAAAAAAIlRTU0UAAAAOAAADTGF2ZjYzLjEuMTAyAAAAAAAAAAAAAAD/83DAAAAAAAAAAAAASW5mbwAAAA8AAAAGAAADKQBaWlpaWlpaWlpaWlpaWlpae3t7e3t7e3t7e3t7e3t7e3ucnJycnJycnJycnJycnJycvb29vb29vb29vb29vb29vb3e3t7e3t7e3t7e3t7e3t7e3v////////////////////8AAAAATGF2YzYzLjEuAAAAAAAAAAAAAAAAJAKjAAAAAAAAAymyj8UTAAAAAAAAAAAAAAAAAP/zQMQAAAADSAAAAABMQU1FMy4xMDBVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxFsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NAxKQAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80DEpAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsSjAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==';
  const MENU_TRACKS = ['menu', 'menu2'];
  const FADE_OUT = 0.9;  // seconds to fade a track out before switching
  const FADE_IN = 1.6;

  class SoundFX {
    constructor() {
      const saved = this.loadSettings();
      this.sfxEnabled = saved.sfxEnabled;
      this.musicEnabled = saved.musicEnabled;
      this.ambientEnabled = saved.ambientEnabled;
      this.hapticEnabled = saved.hapticEnabled;
      this.musicVolume = saved.musicVolume;   // user sliders, 0..1 (music slider also drives ambience)
      this.sfxVolume = saved.sfxVolume;
      this.enabled = this.sfxEnabled;

      this.ctx = null;
      this.buses = null;
      this.buffers = {};         // sfx key -> AudioBuffer
      this.sfxLoading = false;
      this.lastPlayed = {};      // sfx key -> ctx time (de-duplicates bursts, e.g. many threads snapping)
      this.voices = 0;

      // Music: one <audio> element reused for every track (iOS unlocks an element once, on a tap)
      this.musicEl = null;
      this.musicGain = null;     // per-track fade gain (Web Audio) or null when element volume is used
      this.musicKey = null;      // track that is loaded / playing
      this.scene = 'menu';       // track the game wants right now
      this.menuIdx = 0;
      this.bossActive = false;
      this.bossFinal = false;
      this.biome = null;
      this.restTimer = null;
      this.switchTimer = null;
      this.fadeTimer = null;
      this.duckTimer = null;
      this.unlocked = false;
      this.hidden = false;
      this.trackToken = 0;
      this.trackLoading = false;
      this.trackUrl = null;     // blob: URL of the loaded track (revoked on switch)

      // Ambience
      this.ambBiome = null;
      this.ambSrc = null;
      this.ambGain = null;
      this.ambTimer = null;
      this.ambBuffers = {};      // biome -> AudioBuffer (current and previous only)
      this.ambLoadToken = 0;
      this.ambientBiome = null;  // kept for older callers

      this.tg = global.Telegram && global.Telegram.WebApp ? global.Telegram.WebApp : null;
      if (this.tg) {
        try {
          this.tg.ready();
          this.tg.expand();
          if (typeof this.tg.disableVerticalSwipes === 'function') {
            this.tg.disableVerticalSwipes();
          }
        } catch (_) {}
      }
      this.bindGlobalListeners();
    }

    loadSettings() {
      const defaults = { sfxEnabled: true, musicEnabled: true, ambientEnabled: true, hapticEnabled: true, musicVolume: 0.8, sfxVolume: 1 };
      try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        const pick = (k) => (parsed[k] !== undefined ? Boolean(parsed[k]) : true);
        const vol = (k) => (Number.isFinite(Number(parsed[k])) && parsed[k] !== null ? clamp01(parsed[k]) : defaults[k]);
        return {
          sfxEnabled: pick('sfxEnabled'),
          musicEnabled: pick('musicEnabled'),
          ambientEnabled: pick('ambientEnabled'),
          hapticEnabled: pick('hapticEnabled'),
          musicVolume: vol('musicVolume'),
          sfxVolume: vol('sfxVolume')
        };
      } catch (_) {
        return defaults;
      }
    }

    saveSettings() {
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify({
          sfxEnabled: this.sfxEnabled,
          musicEnabled: this.musicEnabled,
          ambientEnabled: this.ambientEnabled,
          hapticEnabled: this.hapticEnabled,
          musicVolume: this.musicVolume,
          sfxVolume: this.sfxVolume
        }));
      } catch (_) {}
    }

    // ---------------------------------------------------------------- context & unlocking

    bindGlobalListeners() {
      const unlock = () => this.unlock();
      ['pointerdown', 'touchend', 'mousedown', 'keydown'].forEach((ev) => {
        document.addEventListener(ev, unlock, { capture: true, passive: true });
      });
      // Soft click for every UI button (the canvas has its own sounds)
      document.addEventListener('click', (e) => this.onUiClick(e), true);
      document.addEventListener('visibilitychange', () => this.setHidden(document.hidden));
      if (this.tg && typeof this.tg.onEvent === 'function') {
        try {
          this.tg.onEvent('deactivated', () => this.setHidden(true));
          this.tg.onEvent('activated', () => this.setHidden(document.hidden));
        } catch (_) {}
      }
    }

    // Creates the AudioContext (needs a user gesture to actually run on mobile). Returns it even when
    // a layer is muted: music and ambience share the context with the effects.
    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        const master = this.ctx.createGain();
        master.connect(this.ctx.destination);
        const mk = (v) => {
          const g = this.ctx.createGain();
          g.gain.value = v;
          g.connect(master);
          return g;
        };
        this.buses = { master, sfx: mk(this.sfxLevel()), music: mk(this.musicLevel()), amb: mk(this.ambLevel()) };
        this.loadSfx();
      }
      if (this.ctx.state === 'suspended' && !this.hidden) {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    // First tap anywhere: start the context and the music that was waiting for it
    unlock() {
      if (this.hidden) return;
      this.ensureContext();
      if (!this.unlocked) {
        this.unlocked = true;
        this.unlockMusicEl();
        this.applyMusic(true);
        if (this.ambientBiome) this.startAmbience(this.ambientBiome);
      } else if (this.musicEnabled && this.musicEl && this.musicEl.paused && this.musicKey && !this.restTimer && !this.switchTimer) {
        // a previous play() was refused (autoplay policy): retry inside this gesture
        this.musicEl.play().catch(() => {});
      }
    }

    setHidden(hidden) {
      if (this.hidden === hidden) return;
      this.hidden = hidden;
      if (hidden) this.hideCount = (this.hideCount || 0) + 1;
      else if (this.ctx) this.loadSfx(); // effects whose download was cut off in the background
      if (hidden) {
        if (this.musicEl && !this.musicEl.paused) {
          this.musicEl.pause();
          this.musicWasPlaying = true;
        }
        if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
      } else {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        if (this.musicWasPlaying && this.musicEl && this.musicEnabled) {
          this.musicEl.play().catch(() => {});
        } else if (this.musicEnabled && this.unlocked && !this.musicKey) {
          this.applyMusic(true); // a track was due while the app was in the background
        }
        this.musicWasPlaying = false;
      }
    }

    haptic(style) {
      if (!this.hapticEnabled) return;
      if (!this.tg || !this.tg.HapticFeedback) return;
      try {
        if (style === 'success' || style === 'warning' || style === 'error') {
          this.tg.HapticFeedback.notificationOccurred(style);
        } else {
          this.tg.HapticFeedback.impactOccurred(style || 'light');
        }
      } catch (_) {}
    }

    // ---------------------------------------------------------------- loading

    fetchBuffer(path) {
      return fetch(ASSETS.base + path)
        .then((r) => {
          if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + path);
          return r.arrayBuffer();
        })
        .then((data) => new Promise((resolve, reject) => {
          // callback form for older Safari, promise form elsewhere
          const p = this.ctx.decodeAudioData(data, resolve, reject);
          if (p && typeof p.then === 'function') p.then(resolve, reject);
        }));
    }

    /** True if the app went to the background since `hideMark` (or is there now): Android WebViews
     * cut network requests of a hidden Mini App, so such failures are expected and retried later. */
    wasHiddenSince(hideMark) {
      return this.hidden || (this.hideCount || 0) !== hideMark;
    }

    // Loads the effects that are not decoded yet; safe to call again (on return from the background).
    loadSfx() {
      if (!this.ctx || this.hidden) return;
      if (!this.sfxInFlight) this.sfxInFlight = new Set();
      const hideMark = this.hideCount || 0;
      Object.keys(ASSETS.sfx).forEach((key) => {
        if (this.buffers[key] || this.sfxInFlight.has(key)) return;
        this.sfxInFlight.add(key);
        this.fetchBuffer(ASSETS.sfx[key])
          .then((buf) => { this.buffers[key] = buf; })
          .catch((err) => {
            if (this.wasHiddenSince(hideMark)) return; // retried when the app is visible again
            if (!this.sfxReported) {
              this.sfxReported = true; // one report per session, not one per effect
              this.report('loadSfx', err);
            }
            clearTimeout(this.sfxRetryTimer);
            this.sfxRetryTimer = setTimeout(() => this.loadSfx(), 8000);
          })
          .finally(() => this.sfxInFlight.delete(key));
      });
    }

    report(where, err) {
      if (global.SilkErrors) global.SilkErrors.report('audio', `${where}: ${err && err.message}`, err && err.stack);
    }

    // ---------------------------------------------------------------- sound effects

    // Plays a decoded effect. opts: vol (0..1), rate (playback speed = pitch), delay (s), gap (min s between repeats)
    play(key, opts = {}) {
      if (!this.sfxEnabled || this.hidden) return;
      const ctx = this.ensureContext();
      const buf = this.buffers[key];
      if (!ctx || !buf || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const gap = opts.gap !== undefined ? opts.gap : 0.04;
      if (this.lastPlayed[key] !== undefined && now - this.lastPlayed[key] < gap) return;
      if (this.voices >= 14) return;
      this.lastPlayed[key] = now;

      const src = ctx.createBufferSource();
      src.buffer = buf;
      const jitter = opts.jitter !== undefined ? opts.jitter : 0.04;
      src.playbackRate.value = (opts.rate || 1) * (1 + (Math.random() * 2 - 1) * jitter);
      const g = ctx.createGain();
      g.gain.value = opts.vol !== undefined ? opts.vol : 0.7;
      src.connect(g);
      g.connect(this.buses.sfx);
      this.voices += 1;
      src.onended = () => {
        this.voices = Math.max(0, this.voices - 1);
        try { g.disconnect(); } catch (_) {}
      };
      src.start(now + (opts.delay || 0));
    }

    playWeave(lengthPx) {
      this.haptic('light');
      // short threads ring higher, long ones lower (like plucking a string)
      const rate = Math.max(0.72, Math.min(1.45, 1.42 - (lengthPx || 0) * 0.0024));
      this.play('weave', { rate, vol: 0.5, gap: 0.03 });
    }

    playCatch(heavy) {
      this.haptic(heavy ? 'heavy' : 'medium');
      this.play('catch', { rate: heavy ? 0.72 : 1.05, vol: heavy ? 0.6 : 0.5 });
      if (heavy) this.play('thud', { vol: 0.75, rate: 0.85 });
    }

    playCocoon(combo) {
      this.haptic('success');
      const c = Math.min(Math.max(combo || 1, 1), 8);
      this.play('cocoon', { rate: 0.94 + c * 0.065, vol: 0.55, jitter: 0.015 });
    }

    playSnap() {
      this.haptic('light');
      this.play('snap', { vol: 0.42, rate: 1.1, jitter: 0.12, gap: 0.06 });
    }

    playSting() {
      this.haptic('error');
      this.play('sting', { vol: 0.6 });
    }

    playHurt() {
      this.play('hurt', { vol: 0.45, jitter: 0, gap: 0.3 });
    }

    playWaveClear() {
      this.haptic('success');
      this.play('success', { vol: 0.6, jitter: 0, gap: 0.5 });
      this.duckMusic(2.2);
    }

    playReward() {
      this.haptic('success');
      this.play('reward', { vol: 0.6, jitter: 0, gap: 0.3 });
    }

    playWin() {
      this.haptic('success');
      this.play('win', { vol: 0.7, jitter: 0, gap: 1 });
      this.duckMusic(2.8);
    }

    playLose() {
      this.haptic('error');
      this.play('lose', { vol: 0.6, jitter: 0, gap: 1 });
      this.duckMusic(2.5);
    }

    playLeap() {
      this.play('leap', { vol: 0.5, rate: 1.1 });
    }

    // Boss hit (and legacy callers): a deep angry wing buzz
    playBossRoar() {
      this.haptic('heavy');
      this.play('boss_buzz', { vol: 0.6, rate: 0.9, jitter: 0.06, gap: 0.25 });
    }

    // A boss enters: drums + buzz, and the boss track takes over the music
    playBossIntro(final) {
      this.haptic('heavy');
      this.play('boss_in', { vol: 0.75, jitter: 0, gap: 1 });
      this.play('boss_buzz', { vol: 0.55, rate: 0.78, delay: 0.35, gap: 0.25 });
      this.setBossMusic(true, final);
    }

    playBossDefeat() {
      this.haptic('success');
      this.play('boss_down', { vol: 0.7, jitter: 0, gap: 1 });
      this.setBossMusic(false);
    }

    onUiClick(e) {
      const t = e.target;
      if (!t || typeof t.closest !== 'function' || t.tagName === 'CANVAS') return;
      if (t.tagName === 'INPUT') return; // a toggle's <label> already clicked
      const el = t.closest('button, .setting-row, .lang-option, .spider-card, .lb-tab, .upgrade-card, [role="button"]');
      if (!el || el.disabled) return;
      this.play('click', { vol: 0.35, rate: 1.0, jitter: 0.05, gap: 0.06 });
    }

    // ---------------------------------------------------------------- music

    trackFor(scene) {
      if (scene === 'menu') return MENU_TRACKS[this.menuIdx % MENU_TRACKS.length];
      return ASSETS.music[scene] ? scene : 'garden';
    }

    wantedTrack() {
      if (this.bossActive) return this.bossFinal && ASSETS.music.boss_final ? 'boss_final' : 'boss';
      return this.trackFor(this.scene);
    }

    // Start screen, campaign map, shop...
    enterMenu() {
      this.stopAmbient();
      this.bossActive = false;
      this.biome = null;
      this.scene = 'menu';
      this.applyMusic();
    }

    setBossMusic(active, final) {
      const next = Boolean(active);
      if (this.bossActive === next && (!next || this.bossFinal === Boolean(final))) return;
      this.bossActive = next;
      this.bossFinal = Boolean(final);
      this.applyMusic();
    }

    // Makes the playing track match wantedTrack(), fading between tracks
    applyMusic(immediate) {
      if (!this.musicEnabled || !this.unlocked) return;
      const key = this.wantedTrack();
      if (!ASSETS.music[key]) return;
      if (this.musicKey === key && this.musicEl && (!this.musicEl.paused || this.restTimer || this.switchTimer || this.trackLoading)) return;
      this.clearTimer('restTimer');
      this.clearTimer('switchTimer');
      const playing = this.musicEl && !this.musicEl.paused && this.musicKey;
      if (playing && !immediate) {
        this.fadeMusicTo(0, FADE_OUT);
        this.switchTimer = setTimeout(() => {
          this.switchTimer = null;
          this.startTrack(this.wantedTrack());
        }, FADE_OUT * 1000 + 60);
      } else {
        this.startTrack(key);
      }
    }

    ensureMusicEl() {
      if (this.musicEl) return this.musicEl;
      const el = new Audio();
      el.preload = 'auto';
      el.setAttribute('playsinline', '');
      el.addEventListener('ended', () => this.onTrackEnded());
      el.addEventListener('error', () => this.report('music', new Error('cannot play ' + (this.musicKey || ''))));
      this.musicEl = el;
      // Route through Web Audio so the volume works on iOS too (element.volume is read-only there)
      if (this.ctx && typeof this.ctx.createMediaElementSource === 'function') {
        try {
          const src = this.ctx.createMediaElementSource(el);
          this.musicGain = this.ctx.createGain();
          this.musicGain.gain.value = 0;
          src.connect(this.musicGain);
          this.musicGain.connect(this.buses.music);
        } catch (err) {
          this.musicGain = null;
          this.report('musicRoute', err);
        }
      }
      return el;
    }

    unlockMusicEl() {
      if (!this.musicEnabled || this.musicKey) return;
      const el = this.ensureMusicEl();
      el.src = SILENT_MP3;
      const p = el.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }

    startTrack(key) {
      if (!this.musicEnabled || !ASSETS.music[key]) return;
      if (this.hidden) {
        this.musicKey = null; // started when the app is visible again
        return;
      }
      this.ensureContext();
      const el = this.ensureMusicEl();
      this.musicKey = key;
      const token = ++this.trackToken;
      const url = ASSETS.base + ASSETS.music[key];
      const hideMark = this.hideCount || 0;
      this.trackLoading = true;
      const begin = (src) => {
        if (token === this.trackToken) this.trackLoading = false;
        if (token !== this.trackToken || !this.musicEnabled) {
          if (src.startsWith('blob:')) URL.revokeObjectURL(src);
          return;
        }
        if (this.trackUrl) URL.revokeObjectURL(this.trackUrl);
        this.trackUrl = src.startsWith('blob:') ? src : null;
        el.src = src;
        try { el.currentTime = 0; } catch (_) {}
        if (this.hidden) {
          this.setMusicLevel(this.trackTrim(key));
          this.musicWasPlaying = true; // starts when the app is visible again
          return;
        }
        this.setMusicLevel(0);
        const p = el.play();
        if (p && typeof p.catch === 'function') p.catch(() => {}); // retried on the next tap (unlock)
        this.fadeMusicTo(this.trackTrim(key), FADE_IN);
      };
      // Load the whole file and play it from memory: Cloudflare Pages ignores Range requests,
      // and iOS Safari refuses to stream <audio> from a server without them.
      if (typeof fetch === 'function' && typeof URL.createObjectURL === 'function') {
        fetch(url)
          .then((r) => {
            if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
            return r.blob();
          })
          .then((blob) => begin(URL.createObjectURL(blob)))
          .catch((err) => {
            if (token === this.trackToken && this.wasHiddenSince(hideMark)) {
              // download cut off in the background: start this track again when the app is visible
              this.trackLoading = false;
              this.musicKey = null;
              this.musicWasPlaying = false; // do not resume the previous track instead
              if (this.musicEl) this.musicEl.pause();
              if (!this.hidden && this.musicEnabled) this.applyMusic(true);
              return;
            }
            if (token === this.trackToken) this.report('musicFetch', err);
            begin(url);
          });
      } else {
        begin(url);
      }
    }

    // A track finished: rest a little on ambience alone, then play again (menu alternates themes)
    onTrackEnded() {
      // the silent unlock clip, or a track that is being replaced
      if (this.trackLoading || !this.musicKey || (this.musicEl && this.musicEl.src.startsWith('data:'))) return;
      this.clearTimer('restTimer');
      const boss = this.bossActive;
      if (!boss && this.scene === 'menu') this.menuIdx += 1;
      const rest = boss ? 0.4 : 9 + Math.random() * 12;
      this.restTimer = setTimeout(() => {
        this.restTimer = null;
        if (this.musicEnabled) this.startTrack(this.wantedTrack());
      }, rest * 1000);
    }

    setMusicLevel(v) {
      this.clearTimer('fadeTimer');
      if (this.musicGain && this.ctx) {
        const g = this.musicGain.gain;
        g.cancelScheduledValues(this.ctx.currentTime);
        g.setValueAtTime(v, this.ctx.currentTime);
      } else if (this.musicEl) {
        this.musicEl.volume = clamp01(v * this.musicLevel() * 2);
      }
    }

    fadeMusicTo(v, secs) {
      if (this.musicGain && this.ctx) {
        const g = this.musicGain.gain;
        const now = this.ctx.currentTime;
        g.cancelScheduledValues(now);
        g.setValueAtTime(g.value, now);
        g.linearRampToValueAtTime(v, now + secs);
        return;
      }
      if (!this.musicEl) return;
      // element volume fallback (desktop browsers without MediaElementSource)
      this.clearTimer('fadeTimer', true);
      const el = this.musicEl;
      const target = clamp01(v * this.musicLevel() * 2);
      const from = el.volume;
      const t0 = performance.now();
      this.fadeTimer = setInterval(() => {
        const k = Math.min(1, (performance.now() - t0) / (secs * 1000));
        el.volume = from + (target - from) * k;
        if (k >= 1) this.clearTimer('fadeTimer', true);
      }, 50);
    }

    // Lowers the music under a jingle, then brings it back
    duckMusic(secs) {
      if (!this.buses || !this.ctx) return;
      const g = this.buses.music.gain;
      const now = this.ctx.currentTime;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      const level = this.musicLevel();
      g.linearRampToValueAtTime(level * 0.25, now + 0.15);
      g.setValueAtTime(level * 0.25, now + secs);
      g.linearRampToValueAtTime(level, now + secs + 1.2);
    }

    stopMusic() {
      this.trackToken += 1; // drop a track that is still downloading
      this.trackLoading = false;
      this.clearTimer('restTimer');
      this.clearTimer('switchTimer');
      if (!this.musicEl) return;
      this.fadeMusicTo(0, 0.5);
      const el = this.musicEl;
      this.switchTimer = setTimeout(() => {
        this.switchTimer = null;
        if (!this.musicEnabled) el.pause();
      }, 560);
      this.musicKey = null;
    }

    clearTimer(name, interval) {
      if (!this[name]) return;
      if (interval) clearInterval(this[name]);
      else clearTimeout(this[name]);
      this[name] = null;
    }

    // ---------------------------------------------------------------- ambience

    // Called when a level starts or the biome rotates: biome ambience + biome music
    setBiomeAmbient(biomeId) {
      this.biome = biomeId;
      this.ambientBiome = biomeId;
      this.scene = biomeId;
      this.applyMusic();
      this.startAmbience(biomeId);
    }

    startAmbience(biomeId) {
      if (this.ambBiome === biomeId && (this.ambSrc || this.ambTimer)) return;
      this.stopAmbient(true);
      this.ambientBiome = biomeId;
      if (!this.ambientEnabled || !this.unlocked) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.ambBiome = biomeId;

      if (biomeId === 'grotto') {
        // glowing cave: no bed, just random water drips echoing around
        this.ambTimer = setInterval(() => {
          if (Math.random() < 0.45) return;
          this.playAmbOneShot('drip', 0.25 + Math.random() * 0.35, 0.7 + Math.random() * 0.6);
        }, 1700);
        return;
      }

      const info = ASSETS.amb[biomeId];
      if (!info) return;
      const token = ++this.ambLoadToken;
      const begin = (buf) => {
        if (token !== this.ambLoadToken || !this.ambientEnabled) return;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.loopStart = info.start;
        src.loopEnd = Math.min(buf.duration, info.start + info.loop);
        const g = ctx.createGain();
        const level = AMB_TRIM[biomeId] !== undefined ? AMB_TRIM[biomeId] : 1;
        const now = ctx.currentTime;
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(level, now + 2.5);
        src.connect(g);
        g.connect(this.buses.amb);
        src.start(now, info.start);
        this.ambSrc = src;
        this.ambGain = g;
      };
      if (this.ambBuffers[biomeId]) {
        begin(this.ambBuffers[biomeId]);
        return;
      }
      this.fetchBuffer(info.file)
        .then((buf) => {
          // keep only this biome's buffer: decoded loops are several MB each
          this.ambBuffers = { [biomeId]: buf };
          begin(buf);
        })
        .catch((err) => this.report('loadAmb', err));
    }

    playAmbOneShot(key, vol, rate) {
      if (!this.ambientEnabled || this.hidden || !this.ctx || this.ctx.state !== 'running') return;
      const buf = this.buffers[key];
      if (!buf) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      const g = this.ctx.createGain();
      g.gain.value = vol;
      src.connect(g);
      g.connect(this.buses.amb);
      src.onended = () => { try { g.disconnect(); } catch (_) {} };
      src.start();
    }

    // Stops the biome ambience (with a short fade). keepBiome: called internally while switching.
    stopAmbient(keepBiome) {
      this.ambLoadToken += 1;
      if (this.ambTimer) {
        clearInterval(this.ambTimer);
        this.ambTimer = null;
      }
      const src = this.ambSrc;
      const g = this.ambGain;
      this.ambSrc = null;
      this.ambGain = null;
      this.ambBiome = null;
      if (!keepBiome) this.ambientBiome = null;
      if (src && g && this.ctx) {
        const now = this.ctx.currentTime;
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(g.gain.value, now);
        g.gain.linearRampToValueAtTime(0, now + 1.2);
        try { src.stop(now + 1.3); } catch (_) {}
        src.onended = () => { try { g.disconnect(); } catch (_) {} };
      }
    }

    // ---------------------------------------------------------------- settings

    setSfxEnabled(flag) {
      this.sfxEnabled = Boolean(flag);
      this.enabled = this.sfxEnabled;
      this.saveSettings();
    }

    setMusicEnabled(flag) {
      this.musicEnabled = Boolean(flag);
      this.saveSettings();
      if (this.musicEnabled) {
        this.unlock();
        this.musicKey = null;
        this.applyMusic(true);
      } else {
        this.stopMusic();
      }
    }

    setAmbientEnabled(flag) {
      this.ambientEnabled = Boolean(flag);
      this.saveSettings();
      if (!this.ambientEnabled) {
        const b = this.ambientBiome;
        this.stopAmbient();
        this.ambientBiome = b;
      } else if (this.ambientBiome) {
        this.unlock();
        this.startAmbience(this.ambientBiome);
      }
    }

    trackTrim(key) {
      return TRACK_TRIM[key] !== undefined ? TRACK_TRIM[key] : 1;
    }

    // Bus levels: base mix x user slider (squared, so the slider feels even to the ear)
    musicLevel() { return VOL.music * this.musicVolume * this.musicVolume; }
    ambLevel() { return VOL.amb * this.musicVolume * this.musicVolume; }
    sfxLevel() { return VOL.sfx * this.sfxVolume * this.sfxVolume; }

    setMusicVolume(v) {
      this.musicVolume = clamp01(v);
      this.saveSettings();
      if (!this.buses || !this.ctx) {
        if (this.musicEl && !this.musicGain) this.musicEl.volume = clamp01(this.trackTrim(this.musicKey) * this.musicLevel() * 2);
        return;
      }
      const now = this.ctx.currentTime;
      [['music', this.musicLevel()], ['amb', this.ambLevel()]].forEach(([bus, level]) => {
        const g = this.buses[bus].gain;
        g.cancelScheduledValues(now);
        g.setTargetAtTime(level, now, 0.05);
      });
      if (this.musicEl && !this.musicGain) this.musicEl.volume = clamp01(this.trackTrim(this.musicKey) * this.musicLevel() * 2);
    }

    setSfxVolume(v) {
      this.sfxVolume = clamp01(v);
      this.saveSettings();
      if (!this.buses || !this.ctx) return;
      const g = this.buses.sfx.gain;
      g.cancelScheduledValues(this.ctx.currentTime);
      g.setTargetAtTime(this.sfxLevel(), this.ctx.currentTime, 0.05);
    }

    setHapticEnabled(flag) {
      this.hapticEnabled = Boolean(flag);
      this.saveSettings();
    }

    setEnabled(flag) {
      const next = Boolean(flag);
      this.setSfxEnabled(next);
      this.setMusicEnabled(next);
      this.setAmbientEnabled(next);
    }
  }

  // Sound and haptics must never break gameplay or a button handler (phone WebViews can throw on
  // suspended/closed AudioContexts or unsupported haptics): wrap every method in try/catch.
  Object.getOwnPropertyNames(SoundFX.prototype).forEach((name) => {
    const fn = SoundFX.prototype[name];
    if (name === 'constructor' || typeof fn !== 'function') return;
    SoundFX.prototype[name] = function (...args) {
      try {
        return fn.apply(this, args);
      } catch (err) {
        if (global.SilkErrors) global.SilkErrors.report('audio', `${name}: ${err && err.message}`, err && err.stack);
        return null;
      }
    };
  });

  global.SoundFX = SoundFX;
})(window);
