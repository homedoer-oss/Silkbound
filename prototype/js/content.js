// Silkbound campaign content: maps (chapters) 3-10 + "coming soon", their bosses and the boss spiders
// sold for Telegram Stars once a map is cleared. Texts live in i18n-content.js; game.js builds levels from this.
(function (global) {
  'use strict';

  // Level archetypes (title key arch_<id>, goal text is composed from the rules in game.js):
  //   hunt  - catch N insects              rush  - catch N in S seconds
  //   miser - catch N with <= T threads    dry   - catch N with no silk regen
  //   gale  - catch N in strong wind (+S)  combo - reach combo xC and catch N
  //   firefly / beetle / wasp - catch N of that type (+S)
  //   flawless - catch N of a type without losing a life
  const L = (arch, o) => Object.assign({ arch }, o);

  // Each map: biome, boss id, boss trick, 7 regular levels + boss level (added automatically)
  const MAPS = [
    {
      n: 3, biome: 'swamp', boss: { trick: 'drain', hp: 9, speed: 1.28, color: '#9bd16b' },
      levels: [
        L('hunt', { n: 11 }),
        L('firefly', { n: 6, s: 55 }),
        L('miser', { n: 10, t: 7 }),
        L('dry', { n: 10 }),
        L('wasp', { n: 5, s: 60 }),
        L('rush', { n: 12, s: 70 }),
        L('combo', { n: 13, c: 8 })
      ]
    },
    {
      n: 4, biome: 'canyon', boss: { trick: 'summon', hp: 10, speed: 1.3, color: '#e3a85a' },
      levels: [
        L('gale', { n: 11, s: 70 }),
        L('beetle', { n: 6, s: 65 }),
        L('hunt', { n: 13 }),
        L('flawless', { type: 'firefly', n: 6 }),
        L('miser', { n: 11, t: 7 }),
        L('rush', { n: 13, s: 70 }),
        L('combo', { n: 14, c: 9 })
      ]
    },
    {
      n: 5, biome: 'grotto', boss: { trick: 'fade', hp: 10, speed: 1.32, color: '#b78cff' },
      levels: [
        L('firefly', { n: 7, s: 60 }),
        L('dry', { n: 11 }),
        L('wasp', { n: 6, s: 65 }),
        L('miser', { n: 11, t: 6 }),
        L('hunt', { n: 14 }),
        L('flawless', { type: 'beetle', n: 6 }),
        L('combo', { n: 15, c: 9 })
      ]
    },
    {
      n: 6, biome: 'volcano', boss: { trick: 'burn', hp: 11, speed: 1.35, color: '#ff6a2b' },
      levels: [
        L('rush', { n: 13, s: 70 }),
        L('beetle', { n: 7, s: 70 }),
        L('gale', { n: 12, s: 70 }),
        L('dry', { n: 12 }),
        L('wasp', { n: 6, s: 60 }),
        L('miser', { n: 12, t: 7 }),
        L('combo', { n: 16, c: 10 })
      ]
    },
    {
      n: 7, biome: 'temple', boss: { trick: 'blink', hp: 12, speed: 1.38, color: '#3fe0a0' },
      levels: [
        L('hunt', { n: 15 }),
        L('firefly', { n: 8, s: 65 }),
        L('flawless', { type: 'wasp', n: 6 }),
        L('miser', { n: 12, t: 6 }),
        L('rush', { n: 14, s: 70 }),
        L('dry', { n: 12 }),
        L('combo', { n: 16, c: 10 })
      ]
    },
    {
      n: 8, biome: 'clockwork', boss: { trick: 'shield', hp: 12, speed: 1.42, color: '#c9b37a' },
      levels: [
        L('gale', { n: 13, s: 70 }),
        L('beetle', { n: 8, s: 75 }),
        L('miser', { n: 13, t: 7 }),
        L('wasp', { n: 7, s: 65 }),
        L('hunt', { n: 16 }),
        L('flawless', { type: 'firefly', n: 8 }),
        L('combo', { n: 17, c: 11 })
      ]
    },
    {
      n: 9, biome: 'graveyard', boss: { trick: 'decoy', hp: 13, speed: 1.46, color: '#cfe3ff' },
      levels: [
        L('rush', { n: 15, s: 70 }),
        L('dry', { n: 13 }),
        L('firefly', { n: 9, s: 70 }),
        L('miser', { n: 13, t: 6 }),
        L('gale', { n: 14, s: 75 }),
        L('flawless', { type: 'beetle', n: 7 }),
        L('combo', { n: 18, c: 12 })
      ]
    },
    {
      n: 10, biome: 'void', boss: { trick: 'queen', hp: 15, speed: 1.5, color: '#ff4d9a' },
      levels: [
        L('hunt', { n: 18 }),
        L('wasp', { n: 8, s: 70 }),
        L('dry', { n: 14 }),
        L('miser', { n: 14, t: 7 }),
        L('rush', { n: 16, s: 70 }),
        L('flawless', { type: 'wasp', n: 7 }),
        L('combo', { n: 20, c: 12 })
      ]
    }
  ];

  // Bosses of every map (map 1 = the original Giant Hornet). trick: special move, see game.js updateBossTrick
  const BOSSES = {
    1: { trick: null, hp: 3, speed: 1.0, color: '#ff9f1c' },
    2: { trick: 'dash', hp: 8, speed: 1.25, color: '#8fd3ff' }
  };
  MAPS.forEach((m) => { BOSSES[m.n] = m.boss; });

  // Boss spiders: unlocked for purchase (Telegram Stars) after clearing map n; stronger than achievement spiders
  const BOSS_SPIDERS = [
    { id: 'b1', map: 1, stars: 50, stats: { speedMult: 1.1, bossDamage: 2, venomImmuneWasp: true, strengthMult: 1.1 }, color: '#ff9f1c' },
    { id: 'b2', map: 2, stars: 75, stats: { speedMult: 1.15, chainZapRadius: 190, silkRegenMult: 1.1 }, color: '#8fd3ff' },
    { id: 'b3', map: 3, stars: 100, stats: { baseHearts: 4, silkRegenMult: 1.4 }, color: '#9bd16b' },
    { id: 'b4', map: 4, stars: 150, stats: { canLeapDist: 135, scoreMult: 1.25, speedMult: 1.1 }, color: '#e3a85a' },
    { id: 'b5', map: 5, stars: 200, stats: { stickyMult: 1.4, venomImmuneWasp: true, silkRegenMult: 1.2 }, color: '#b78cff' },
    { id: 'b6', map: 6, stars: 300, stats: { baseHearts: 4, bossDamage: 2, beetleResist: true, strengthMult: 1.35, scoreMult: 1.2 }, color: '#ff6a2b' },
    { id: 'b7', map: 7, stars: 400, stats: { canLeapDist: 140, speedMult: 1.3, chainZapRadius: 150 }, color: '#3fe0a0' },
    { id: 'b8', map: 8, stars: 550, stats: { stickyMult: 1.35, strengthMult: 1.45, scoreMult: 1.35, beetleResist: true }, color: '#c9b37a' },
    { id: 'b9', map: 9, stars: 750, stats: { baseHearts: 5, scoreMult: 1.4, silkRegenMult: 1.3, venomImmuneWasp: true }, color: '#cfe3ff' },
    {
      id: 'b10', map: 10, stars: 1000,
      stats: { baseHearts: 5, bossDamage: 3, chainZapRadius: 180, speedMult: 1.25, stickyMult: 1.3, scoreMult: 1.5, silkRegenMult: 1.25, canLeapDist: 120, beetleResist: true, venomImmuneWasp: true },
      color: '#ff4d9a'
    }
  ];

  // Biome palettes for maps 3-10 (backgrounds: assets/bg/<file>.webp)
  const BIOMES = {
    swamp: { file: 'rotten-marsh', bgTop: '#071210', bgBot: '#14271c', glow1: 'rgba(160, 230, 120, 0.18)', glow2: 'rgba(90, 160, 90, 0.07)', moteRgb: '200, 240, 170', branchColor: 'rgba(16, 30, 20, 0.94)', weather: 'fog', ambient: 'garden' },
    canyon: { file: 'sunscorch-canyon', bgTop: '#1a0e0a', bgBot: '#3a2014', glow1: 'rgba(255, 190, 110, 0.24)', glow2: 'rgba(230, 140, 70, 0.08)', moteRgb: '255, 220, 170', branchColor: 'rgba(48, 26, 16, 0.94)', weather: 'dust', ambient: 'attic' },
    grotto: { file: 'glowshroom-grotto', bgTop: '#0c0718', bgBot: '#1e1236', glow1: 'rgba(190, 140, 255, 0.22)', glow2: 'rgba(110, 230, 220, 0.08)', moteRgb: '210, 190, 255', branchColor: 'rgba(30, 18, 52, 0.94)', weather: 'spores', ambient: 'greenhouse' },
    volcano: { file: 'ember-forge', bgTop: '#140605', bgBot: '#35100a', glow1: 'rgba(255, 110, 50, 0.28)', glow2: 'rgba(255, 70, 30, 0.1)', moteRgb: '255, 170, 110', branchColor: 'rgba(40, 12, 8, 0.95)', weather: 'embers', ambient: 'neon' },
    temple: { file: 'sunken-temple', bgTop: '#04121a', bgBot: '#0b2c30', glow1: 'rgba(90, 240, 190, 0.2)', glow2: 'rgba(60, 180, 200, 0.08)', moteRgb: '170, 255, 230', branchColor: 'rgba(10, 36, 38, 0.94)', weather: 'bubbles', ambient: 'greenhouse' },
    clockwork: { file: 'clockwork-city', bgTop: '#100c08', bgBot: '#2a2116', glow1: 'rgba(255, 210, 140, 0.22)', glow2: 'rgba(200, 170, 110, 0.08)', moteRgb: '255, 230, 180', branchColor: 'rgba(36, 28, 18, 0.94)', weather: 'dust', ambient: 'neon' },
    graveyard: { file: 'moonlit-graveyard', bgTop: '#060914', bgBot: '#141a2e', glow1: 'rgba(210, 225, 255, 0.22)', glow2: 'rgba(150, 170, 230, 0.08)', moteRgb: '220, 230, 255', branchColor: 'rgba(18, 22, 38, 0.94)', weather: 'fog', ambient: 'attic' },
    void: { file: 'swarm-heart', bgTop: '#0c0410', bgBot: '#26081e', glow1: 'rgba(255, 80, 160, 0.26)', glow2: 'rgba(170, 60, 255, 0.1)', moteRgb: '255, 170, 220', branchColor: 'rgba(34, 8, 30, 0.95)', weather: 'embers', ambient: 'neon' }
  };

  global.SilkContent = { MAPS, BOSSES, BOSS_SPIDERS, BIOMES, TOTAL_MAPS: 10 };
})(window);
