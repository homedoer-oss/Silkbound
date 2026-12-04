// Procedural Web Audio synthesizer + Telegram HapticFeedback bridge
(function (global) {
  const SETTINGS_KEY = 'silkbound_settings_v1';

  class SoundFX {
    constructor() {
      const saved = this.loadSettings();
      this.sfxEnabled = saved.sfxEnabled;
      this.ambientEnabled = saved.ambientEnabled;
      this.hapticEnabled = saved.hapticEnabled;
      this.enabled = this.sfxEnabled;
      this.ctx = null;
      this.ambientBiome = null;
      this.ambientTimer = null;
      this.ambientOscs = [];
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
    }

    loadSettings() {
      const defaults = { sfxEnabled: true, ambientEnabled: true, hapticEnabled: true };
      try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        return {
          sfxEnabled: parsed.sfxEnabled !== undefined ? Boolean(parsed.sfxEnabled) : true,
          ambientEnabled: parsed.ambientEnabled !== undefined ? Boolean(parsed.ambientEnabled) : true,
          hapticEnabled: parsed.hapticEnabled !== undefined ? Boolean(parsed.hapticEnabled) : true
        };
      } catch (_) {
        return defaults;
      }
    }

    saveSettings() {
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify({
          sfxEnabled: this.sfxEnabled,
          ambientEnabled: this.ambientEnabled,
          hapticEnabled: this.hapticEnabled
        }));
      } catch (_) {}
    }

    ensureContext(forAmbient = false) {
      if (forAmbient ? !this.ambientEnabled : !this.sfxEnabled) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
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

    playWeave(lengthPx) {
      this.haptic('light');
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      // Longer thread = slightly lower pitch harp pluck
      const freq = Math.max(240, Math.min(720, 680 - lengthPx * 1.1));
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.08);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    }

    playCatch(heavy) {
      this.haptic(heavy ? 'heavy' : 'medium');
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const base = heavy ? 110 : 195;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.65, now + 0.16);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(heavy ? 0.2 : 0.13, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    }

    playCocoon(combo) {
      this.haptic('success');
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const pitchBoost = Math.min(combo, 8) * 45;
      const freqs = [440 + pitchBoost, 554 + pitchBoost, 659 + pitchBoost];

      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const t = now + idx * 0.045;
        osc.frequency.setValueAtTime(f, t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.1, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    }

    playSnap() {
      this.haptic('light');
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(85, now + 0.09);

      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    }

    playSting() {
      this.haptic('error');
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(170, now);
      osc.frequency.linearRampToValueAtTime(115, now + 0.18);

      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    }

    playWaveClear() {
      this.haptic('success');
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.075;
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.34);
      });
    }

    playBossRoar() {
      this.haptic('heavy');
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.linearRampToValueAtTime(92, now + 0.42);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.48);
    }

    stopAmbient() {
      if (this.ambientTimer) {
        clearInterval(this.ambientTimer);
        this.ambientTimer = null;
      }
      for (const node of this.ambientOscs) {
        try { node.stop(); } catch (_) {}
        try { node.disconnect(); } catch (_) {}
      }
      this.ambientOscs = [];
    }

    setSfxEnabled(flag) {
      this.sfxEnabled = Boolean(flag);
      this.enabled = this.sfxEnabled;
      this.saveSettings();
    }

    setAmbientEnabled(flag) {
      this.ambientEnabled = Boolean(flag);
      this.saveSettings();
      if (!this.ambientEnabled) {
        this.stopAmbient();
      } else if (this.ambientBiome) {
        const b = this.ambientBiome;
        this.ambientBiome = null;
        this.setBiomeAmbient(b);
      }
    }

    setHapticEnabled(flag) {
      this.hapticEnabled = Boolean(flag);
      this.saveSettings();
    }

    setEnabled(flag) {
      const next = Boolean(flag);
      this.setSfxEnabled(next);
      this.setAmbientEnabled(next);
    }

    setBiomeAmbient(biomeId) {
      // Chapter 2 biomes reuse existing soundscapes: rain drops in the storm, a low drone in the ice cave
      biomeId = { storm: 'greenhouse', frost: 'attic' }[biomeId] || biomeId;
      const contentBiome = window.SilkContent && window.SilkContent.BIOMES && window.SilkContent.BIOMES[biomeId];
      if (contentBiome && contentBiome.ambient) biomeId = contentBiome.ambient;
      if (this.ambientBiome === biomeId && (this.ambientTimer || this.ambientOscs.length > 0)) {
        return;
      }
      this.ambientBiome = biomeId;
      this.stopAmbient();
      if (!this.ambientEnabled) return;

      const ctx = this.ensureContext(true);
      if (!ctx) return;

      if (biomeId === 'neon' || biomeId === 'attic') {
        // Subtle warm or synth pad drone
        const freqs = biomeId === 'neon' ? [130.8, 196.0] : [110.0];
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = biomeId === 'neon' ? 320 : 210;

        const masterGain = ctx.createGain();
        masterGain.gain.value = biomeId === 'neon' ? 0.018 : 0.016;
        filter.connect(masterGain);
        masterGain.connect(ctx.destination);

        freqs.forEach((f) => {
          const osc = ctx.createOscillator();
          osc.type = biomeId === 'neon' ? 'triangle' : 'sine';
          osc.frequency.value = f;
          osc.connect(filter);
          osc.start();
          this.ambientOscs.push(osc);
        });
      }

      if (biomeId === 'garden') {
        // Soft periodic night cricket chirps
        this.ambientTimer = setInterval(() => {
          if (!this.ambientEnabled || !this.ctx || this.ctx.state !== 'running') return;
          if (Math.random() > 0.65) return;
          const now = this.ctx.currentTime;
          [0, 0.09].forEach((offset) => {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(3850 + Math.random() * 250, now + offset);
            g.gain.setValueAtTime(0.0005, now + offset);
            g.gain.linearRampToValueAtTime(0.012, now + offset + 0.015);
            g.gain.exponentialRampToValueAtTime(0.0005, now + offset + 0.065);
            osc.connect(g);
            g.connect(this.ctx.destination);
            osc.start(now + offset);
            osc.stop(now + offset + 0.07);
          });
        }, 2600);
      } else if (biomeId === 'greenhouse') {
        // Soft water-droplet plops
        this.ambientTimer = setInterval(() => {
          if (!this.ambientEnabled || !this.ctx || this.ctx.state !== 'running') return;
          if (Math.random() > 0.6) return;
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          const base = 460 + Math.random() * 240;
          osc.frequency.setValueAtTime(base, now);
          osc.frequency.exponentialRampToValueAtTime(base * 1.85, now + 0.075);
          g.gain.setValueAtTime(0.0005, now);
          g.gain.linearRampToValueAtTime(0.022, now + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0005, now + 0.095);
          osc.connect(g);
          g.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.1);
        }, 2300);
      }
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
