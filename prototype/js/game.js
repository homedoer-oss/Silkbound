// Main Game Loop, Spider AI, Insects & Renderer for Silkbound
(function (global) {
  const { dist } = global.WebMath;
  const t = (key, vars) => (global.I18n ? global.I18n.t(key, vars) : key);
  const formatSpaceNum = (n) => String(Math.floor(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

  const INSECT_SPECS = {
    fly: {
      get name() { return t('insect_fly'); },
      radius: 7,
      speed: 78,
      weight: 1.0,
      escapeTime: 5.5,
      score: 15,
      silk: 18,
      color: '#a8c0d8',
      wingColor: 'rgba(215, 235, 255, 0.55)'
    },
    firefly: {
      get name() { return t('insect_firefly'); },
      radius: 8,
      speed: 52,
      weight: 0.9,
      escapeTime: 6.5,
      score: 30,
      silk: 24,
      color: '#d4ff6a',
      wingColor: 'rgba(220, 255, 140, 0.5)'
    },
    beetle: {
      get name() { return t('insect_beetle'); },
      radius: 12,
      speed: 108,
      weight: 3.4,
      escapeTime: 4.2,
      score: 50,
      silk: 34,
      color: '#b57edc',
      wingColor: 'rgba(192, 132, 252, 0.4)'
    },
    wasp: {
      get name() { return t('insect_wasp'); },
      radius: 9.5,
      speed: 96,
      weight: 1.6,
      escapeTime: 4.0,
      score: 45,
      silk: 28,
      color: '#ffd166',
      wingColor: 'rgba(255, 240, 180, 0.5)'
    },
    hornet_boss: {
      get name() { return t('insect_hornet_boss'); },
      radius: 17,
      speed: 92,
      weight: 4.2,
      escapeTime: 4.8,
      score: 300,
      silk: 45,
      color: '#ff9f1c',
      wingColor: 'rgba(255, 185, 110, 0.55)',
      isBoss: true
    }
  };

  const SPIDER_SPECIES = {
    orb: {
      id: 'orb',
      get name() { return t('sp_orb_name'); },
      get shortName() { return t('sp_orb_short'); },
      dotClass: 'sp-orb',
      get perk() { return t('sp_orb_perk'); },
      get description() { return t('sp_orb_desc'); },
      silkRegenMult: 1.18,
      speedMult: 1.0,
      strengthMult: 1.0,
      scoreMult: 1.0,
      stickyMult: 1.0,
      baseHearts: 3,
      bossDamage: 1,
      canLeapDist: 0,
      chainZapRadius: 0,
      venomImmuneWasp: false,
      beetleResist: false,
      bodyScale: 1.0,
      bodyFill: '#1b2438',
      headFill: '#25314d',
      stroke: '#9ec5ff',
      legColor: '#c6d8f2',
      eyeColor: '#a8f0ff',
      isUnlocked: () => true,
      progressText: () => t('sp_orb_req')
    },
    jumper: {
      id: 'jumper',
      get name() { return t('sp_jumper_name'); },
      get shortName() { return t('sp_jumper_short'); },
      dotClass: 'sp-jumper',
      get perk() { return t('sp_jumper_perk'); },
      get description() { return t('sp_jumper_desc'); },
      silkRegenMult: 1.0,
      speedMult: 1.2,
      strengthMult: 1.0,
      scoreMult: 1.0,
      stickyMult: 1.0,
      baseHearts: 3,
      bossDamage: 1,
      canLeapDist: 115,
      chainZapRadius: 0,
      venomImmuneWasp: false,
      beetleResist: false,
      bodyScale: 0.94,
      bodyFill: '#14382d',
      headFill: '#1d4d3e',
      stroke: '#7ef5c4',
      legColor: '#9cf5d0',
      eyeColor: '#b5ffe0',
      isUnlocked: (p) => p.totalCaught >= 50,
      progressText: (p) => t('sp_jumper_req', { cur: Math.min(50, p.totalCaught) })
    },
    widow: {
      id: 'widow',
      get name() { return t('sp_widow_name'); },
      get shortName() { return t('sp_widow_short'); },
      dotClass: 'sp-widow',
      get perk() { return t('sp_widow_perk'); },
      get description() { return t('sp_widow_desc'); },
      silkRegenMult: 1.0,
      speedMult: 1.0,
      strengthMult: 1.0,
      scoreMult: 1.0,
      stickyMult: 1.22,
      baseHearts: 3,
      bossDamage: 1,
      canLeapDist: 0,
      chainZapRadius: 0,
      venomImmuneWasp: true,
      beetleResist: false,
      bodyScale: 1.0,
      bodyFill: '#120a14',
      headFill: '#1d1020',
      stroke: '#ff4d6d',
      legColor: '#d998a8',
      eyeColor: '#ff4d6d',
      isUnlocked: (p) => p.maxCombo >= 8,
      progressText: (p) => t('sp_widow_req', { cur: Math.min(8, p.maxCombo) })
    },
    golden: {
      id: 'golden',
      get name() { return t('sp_golden_name'); },
      get shortName() { return t('sp_golden_short'); },
      dotClass: 'sp-golden',
      get perk() { return t('sp_golden_perk'); },
      get description() { return t('sp_golden_desc'); },
      silkRegenMult: 1.0,
      speedMult: 1.0,
      strengthMult: 1.35,
      scoreMult: 1.25,
      stickyMult: 1.0,
      baseHearts: 3,
      bossDamage: 1,
      canLeapDist: 0,
      chainZapRadius: 0,
      venomImmuneWasp: false,
      beetleResist: false,
      bodyScale: 1.02,
      bodyFill: '#3b270b',
      headFill: '#4f3510',
      stroke: '#f6c453',
      legColor: '#ffe099',
      eyeColor: '#fff2b2',
      isUnlocked: (p) => p.bestScore >= 3000,
      progressText: (p) => t('sp_golden_req', { cur: Math.min(3000, p.bestScore) })
    },
    volt: {
      id: 'volt',
      get name() { return t('sp_volt_name'); },
      get shortName() { return t('sp_volt_short'); },
      dotClass: 'sp-volt',
      get perk() { return t('sp_volt_perk'); },
      get description() { return t('sp_volt_desc'); },
      silkRegenMult: 1.05,
      speedMult: 1.1,
      strengthMult: 1.0,
      scoreMult: 1.0,
      stickyMult: 1.0,
      baseHearts: 3,
      bossDamage: 1,
      canLeapDist: 0,
      chainZapRadius: 155,
      venomImmuneWasp: false,
      beetleResist: false,
      bodyScale: 0.98,
      bodyFill: '#102447',
      headFill: '#163566',
      stroke: '#6ee7ff',
      legColor: '#9ff0ff',
      eyeColor: '#ffffff',
      isUnlocked: (p) => p.totalFireflies >= 25,
      progressText: (p) => t('sp_volt_req', { cur: Math.min(25, p.totalFireflies) })
    },
    tarantula: {
      id: 'tarantula',
      get name() { return t('sp_tarantula_name'); },
      get shortName() { return t('sp_tarantula_short'); },
      dotClass: 'sp-tarantula',
      get perk() { return t('sp_tarantula_perk'); },
      get description() { return t('sp_tarantula_desc'); },
      silkRegenMult: 1.0,
      speedMult: 0.94,
      strengthMult: 1.2,
      scoreMult: 1.1,
      stickyMult: 1.0,
      baseHearts: 4,
      bossDamage: 2,
      canLeapDist: 0,
      chainZapRadius: 0,
      venomImmuneWasp: false,
      beetleResist: true,
      bodyScale: 1.18,
      bodyFill: '#3b1910',
      headFill: '#542417',
      stroke: '#ff8a4c',
      legColor: '#e08e67',
      eyeColor: '#ffd166',
      isUnlocked: (p) => p.bossesDefeated >= 3,
      progressText: (p) => t('sp_tarantula_req', { cur: Math.min(3, p.bossesDefeated) })
    }
  };

  const CONTENT = window.SilkContent || { MAPS: [], BOSSES: {}, BOSS_SPIDERS: [], BIOMES: {}, TOTAL_MAPS: 2 };

  // 7th achievement spider
  SPIDER_SPECIES.huntsman = {
    id: 'huntsman',
    get name() { return t('sp_huntsman_name'); },
    get shortName() { return t('sp_huntsman_short'); },
    dotClass: 'sp-huntsman',
    get perk() { return t('sp_huntsman_perk'); },
    get description() { return t('sp_huntsman_desc'); },
    silkRegenMult: 1.0,
    speedMult: 1.25,
    strengthMult: 1.15,
    scoreMult: 1.15,
    stickyMult: 1.0,
    baseHearts: 3,
    bossDamage: 1,
    canLeapDist: 125,
    chainZapRadius: 0,
    venomImmuneWasp: false,
    beetleResist: false,
    bodyScale: 1.08,
    bodyFill: '#2a2622',
    headFill: '#3a342e',
    stroke: '#e8dcc8',
    legColor: '#d6cbb6',
    eyeColor: '#ff5a4a',
    isUnlocked: (p) => campaignStarsTotal(p) >= 30,
    progressText: (p) => t('sp_huntsman_req', { cur: Math.min(30, campaignStarsTotal(p)) })
  };

  function spiderDotStyle(id) {
    const f = SPIDER_SPRITE_FILES[id];
    return f ? ` style="background-image:url('${f}')"` : '';
  }

  // Portrait files for spiders added after the original six (CSS covers the originals)
  const SPIDER_SPRITE_FILES = { huntsman: 'assets/sprites/spider-bone-huntsman.webp' };
  for (let i = 1; i <= 10; i++) SPIDER_SPRITE_FILES['b' + i] = `assets/sprites/spider-b${i}.webp`;

  function campaignStarsTotal(p) {
    const done = p.campaignDone || [];
    const st = p.campaignStars || {};
    return done.reduce((sum, id) => sum + Math.max(1, Math.min(3, Number(st[id]) || 1)), 0);
  }

  function isMapCleared(p, mapN) {
    return (p.campaignDone || []).includes(mapN * 8);
  }

  // Boss spiders: sold for Stars once their map is cleared; stronger than the achievement spiders
  CONTENT.BOSS_SPIDERS.forEach((b) => {
    SPIDER_SPECIES[b.id] = Object.assign({
      id: b.id,
      get name() { return t(`sp_${b.id}_name`); },
      get shortName() { return t(`sp_${b.id}_short`); },
      dotClass: `sp-${b.id}`,
      get perk() { return t(`sp_${b.id}_perk`); },
      get description() { return t(`sp_${b.id}_desc`); },
      silkRegenMult: 1.0,
      speedMult: 1.0,
      strengthMult: 1.0,
      scoreMult: 1.0,
      stickyMult: 1.0,
      baseHearts: 3,
      bossDamage: 1,
      canLeapDist: 0,
      chainZapRadius: 0,
      venomImmuneWasp: false,
      beetleResist: false,
      bodyScale: 1.12,
      bodyFill: '#1a1016',
      headFill: '#2a1822',
      stroke: b.color,
      legColor: b.color,
      eyeColor: '#ffffff',
      bossSpider: true,
      map: b.map,
      starsPrice: b.stars,
      isUnlocked: () => false,
      progressText: (p) => (isMapCleared(p, b.map) ? t('boss_sp_buy') : t('boss_sp_locked', { n: b.map }))
    }, b.stats);
  });

  const SPECIES_ORDER = ['orb', 'jumper', 'widow', 'golden', 'volt', 'tarantula', 'huntsman'];
  const MAIN_SPECIES = ['orb', 'jumper', 'widow', 'golden'];
  const EXTRA_SPECIES = ['volt', 'tarantula', 'huntsman'];
  const BOSS_SPECIES = CONTENT.BOSS_SPIDERS.map((b) => b.id);
  // Storage keys keep the old 'webweaver' prefix so existing players keep their progress
  const PROFILE_KEY = 'webweaver_profile_v1';

  const WEB_SKINS = [
    {
      id: 'silver',
      get name() { return t('skin_silver_name'); },
      get desc() { return t('skin_silver_desc'); },
      costChitin: 0,
      stars: 0,
      swatch: 'linear-gradient(135deg, #d7ecff, #7ea8d8)',
      rgb: [208, 232, 255],
      glow: null
    },
    {
      id: 'mint',
      get name() { return t('skin_mint_name'); },
      get desc() { return t('skin_mint_desc'); },
      costChitin: 100,
      stars: 5,
      swatch: 'linear-gradient(135deg, #7ef5c4, #1fb896)',
      rgb: [126, 245, 196],
      glow: 'rgba(126, 245, 196, 0.35)'
    },
    {
      id: 'crimson',
      get name() { return t('skin_crimson_name'); },
      get desc() { return t('skin_crimson_desc'); },
      costChitin: 200,
      stars: 10,
      swatch: 'linear-gradient(135deg, #ff6b8b, #b0183d)',
      rgb: [255, 118, 146],
      glow: 'rgba(255, 80, 120, 0.35)'
    },
    {
      id: 'gold',
      get name() { return t('skin_gold_name'); },
      get desc() { return t('skin_gold_desc'); },
      costChitin: 350,
      stars: 15,
      swatch: 'linear-gradient(135deg, #ffe58f, #d48c1c)',
      rgb: [255, 224, 130],
      glow: 'rgba(246, 196, 83, 0.38)'
    },
    {
      id: 'galaxy',
      get name() { return t('skin_galaxy_name'); },
      get desc() { return t('skin_galaxy_desc'); },
      costChitin: 550,
      stars: 25,
      swatch: 'linear-gradient(135deg, #c084fc, #38bdf8)',
      rgb: [196, 148, 255],
      glow: 'rgba(168, 85, 247, 0.45)',
      rainbow: true
    },
    {
      id: 'aurora',
      get name() { return t('skin_aurora_name'); },
      get desc() { return t('skin_aurora_desc'); },
      costChitin: null, // Supporter Pack only
      supporterOnly: true,
      swatch: 'linear-gradient(135deg, #5eead4, #a78bfa, #f0abfc)',
      rgb: [150, 240, 220],
      glow: 'rgba(94, 234, 212, 0.4)',
      aurora: true
    }
  ];

  const BIOMES = {
    attic: {
      id: 'attic',
      get name() { return t('biome_attic'); },
      bgTop: '#120e18',
      bgBot: '#241b26',
      glow1: 'rgba(255, 198, 120, 0.25)',
      glow2: 'rgba(215, 145, 85, 0.08)',
      moteRgb: '245, 220, 180',
      branchColor: 'rgba(38, 26, 30, 0.92)'
    },
    garden: {
      id: 'garden',
      get name() { return t('biome_garden'); },
      bgTop: '#090e1c',
      bgBot: '#141d33',
      glow1: 'rgba(255, 212, 130, 0.22)',
      glow2: 'rgba(255, 178, 92, 0.07)',
      moteRgb: '210, 228, 255',
      branchColor: 'rgba(22, 34, 62, 0.9)'
    },
    greenhouse: {
      id: 'greenhouse',
      get name() { return t('biome_greenhouse'); },
      bgTop: '#061614',
      bgBot: '#10312a',
      glow1: 'rgba(120, 255, 210, 0.2)',
      glow2: 'rgba(80, 210, 175, 0.07)',
      moteRgb: '175, 255, 225',
      branchColor: 'rgba(14, 46, 38, 0.92)'
    },
    neon: {
      id: 'neon',
      get name() { return t('biome_neon'); },
      bgTop: '#0e0722',
      bgBot: '#1f1040',
      glow1: 'rgba(255, 77, 166, 0.24)',
      glow2: 'rgba(90, 220, 255, 0.09)',
      moteRgb: '185, 235, 255',
      branchColor: 'rgba(38, 18, 68, 0.92)'
    },
    storm: {
      id: 'storm',
      get name() { return t('biome_storm'); },
      bgTop: '#070b14',
      bgBot: '#121c2a',
      glow1: 'rgba(170, 200, 255, 0.18)',
      glow2: 'rgba(120, 150, 220, 0.07)',
      moteRgb: '190, 210, 240',
      branchColor: 'rgba(16, 24, 34, 0.94)',
      weather: 'rain'
    },
    frost: {
      id: 'frost',
      get name() { return t('biome_frost'); },
      bgTop: '#06101c',
      bgBot: '#12304a',
      glow1: 'rgba(150, 230, 255, 0.22)',
      glow2: 'rgba(110, 190, 255, 0.08)',
      moteRgb: '225, 245, 255',
      branchColor: 'rgba(18, 40, 62, 0.92)',
      weather: 'snow'
    }
  };
  Object.keys((window.SilkContent || {}).BIOMES || {}).forEach((id) => {
    const b = window.SilkContent.BIOMES[id];
    BIOMES[id] = Object.assign({ id, get name() { return t('biome_' + id); } }, b);
  });

  const CAMPAIGN_LEVELS = [
    {
      id: 1,
      biome: 'attic',
      get title() { return t('lvl_1_title'); },
      get goal() { return t('lvl_1_goal'); },
      targetCaught: 5,
      maxThreads: 5,
      pool: ['fly', 'firefly'],
      reward: 35
    },
    {
      id: 2,
      biome: 'attic',
      get title() { return t('lvl_2_title'); },
      get goal() { return t('lvl_2_goal'); },
      targetType: 'firefly',
      targetCount: 3,
      timeLimit: 45,
      pool: ['fly', 'firefly', 'firefly'],
      reward: 45
    },
    {
      id: 3,
      biome: 'garden',
      get title() { return t('lvl_3_title'); },
      get goal() { return t('lvl_3_goal'); },
      targetType: 'beetle',
      targetCount: 3,
      noDamage: true,
      pool: ['fly', 'beetle', 'beetle'],
      reward: 55
    },
    {
      id: 4,
      biome: 'garden',
      get title() { return t('lvl_4_title'); },
      get goal() { return t('lvl_4_goal'); },
      targetType: 'wasp',
      targetCount: 4,
      timeLimit: 55,
      pool: ['fly', 'wasp', 'wasp'],
      reward: 65
    },
    {
      id: 5,
      biome: 'greenhouse',
      get title() { return t('lvl_5_title'); },
      get goal() { return t('lvl_5_goal'); },
      targetCaught: 8,
      noRegen: true,
      pool: ['fly', 'firefly', 'beetle'],
      reward: 75
    },
    {
      id: 6,
      biome: 'greenhouse',
      get title() { return t('lvl_6_title'); },
      get goal() { return t('lvl_6_goal'); },
      targetCaught: 8,
      timeLimit: 60,
      windAlways: true,
      pool: ['fly', 'firefly', 'beetle'],
      reward: 85
    },
    {
      id: 7,
      biome: 'neon',
      get title() { return t('lvl_7_title'); },
      get goal() { return t('lvl_7_goal'); },
      targetCaught: 10,
      targetCombo: 5,
      pool: ['fly', 'firefly', 'beetle', 'wasp'],
      reward: 95
    },
    {
      id: 8,
      biome: 'neon',
      get title() { return t('lvl_8_title'); },
      get goal() { return t('lvl_8_goal'); },
      bossLevel: true,
      bossMap: 1,
      pool: ['fly', 'firefly'],
      reward: 150
    },
    {
      id: 9,
      biome: 'storm',
      get title() { return t('lvl_9_title'); },
      get goal() { return t('lvl_9_goal'); },
      targetCaught: 10,
      windAlways: true,
      paceBonus: 2,
      pool: ['fly', 'firefly', 'beetle'],
      reward: 110
    },
    {
      id: 10,
      biome: 'storm',
      get title() { return t('lvl_10_title'); },
      get goal() { return t('lvl_10_goal'); },
      targetType: 'firefly',
      targetCount: 5,
      timeLimit: 45,
      windAlways: true,
      paceBonus: 2,
      pool: ['fly', 'firefly', 'firefly', 'wasp'],
      reward: 120
    },
    {
      id: 11,
      biome: 'storm',
      get title() { return t('lvl_11_title'); },
      get goal() { return t('lvl_11_goal'); },
      targetCaught: 10,
      maxThreads: 7,
      paceBonus: 3,
      pool: ['fly', 'beetle', 'wasp'],
      reward: 130
    },
    {
      id: 12,
      biome: 'storm',
      get title() { return t('lvl_12_title'); },
      get goal() { return t('lvl_12_goal'); },
      targetType: 'wasp',
      targetCount: 5,
      noDamage: true,
      windAlways: true,
      paceBonus: 3,
      pool: ['fly', 'wasp', 'wasp'],
      reward: 140
    },
    {
      id: 13,
      biome: 'frost',
      get title() { return t('lvl_13_title'); },
      get goal() { return t('lvl_13_goal'); },
      targetCaught: 10,
      noRegen: true,
      timeLimit: 75,
      paceBonus: 3,
      pool: ['fly', 'firefly', 'beetle'],
      reward: 150
    },
    {
      id: 14,
      biome: 'frost',
      get title() { return t('lvl_14_title'); },
      get goal() { return t('lvl_14_goal'); },
      targetType: 'beetle',
      targetCount: 5,
      timeLimit: 60,
      paceBonus: 4,
      pool: ['fly', 'beetle', 'beetle', 'wasp'],
      reward: 160
    },
    {
      id: 15,
      biome: 'frost',
      get title() { return t('lvl_15_title'); },
      get goal() { return t('lvl_15_goal'); },
      targetCaught: 14,
      targetCombo: 8,
      paceBonus: 4,
      pool: ['fly', 'firefly', 'beetle', 'wasp'],
      reward: 170
    },
    {
      id: 16,
      biome: 'frost',
      get title() { return t('lvl_16_title'); },
      get goal() { return t('lvl_16_goal'); },
      bossLevel: true,
      bossMap: 2,
      bossHp: 8,
      bossSpeedMult: 1.25,
      windAlways: true,
      paceBonus: 3,
      pool: ['fly', 'firefly', 'beetle'],
      reward: 300
    }
  ];

  // Maps 3-10 are generated from content.js (archetype + numbers); goals are composed from the rules
  const ARCH_POOLS = {
    firefly: ['fly', 'firefly', 'firefly', 'beetle'],
    beetle: ['fly', 'beetle', 'beetle', 'wasp'],
    wasp: ['fly', 'wasp', 'wasp', 'firefly']
  };
  (CONTENT.MAPS || []).forEach((m) => {
    const pace = Math.min(8, 2 + Math.floor((m.n - 2) * 0.75));
    m.levels.forEach((L, i) => {
      const lvl = {
        id: (m.n - 1) * 8 + i + 1,
        biome: m.biome,
        arch: L.arch,
        paceBonus: pace,
        pool: ['fly', 'firefly', 'beetle', 'wasp'],
        reward: 60 + 20 * m.n + 8 * i,
        get title() { return t('arch_' + this.arch); },
        get goal() { return composeGoal(this); }
      };
      if (['firefly', 'beetle', 'wasp'].includes(L.arch)) {
        Object.assign(lvl, { targetType: L.arch, targetCount: L.n, pool: ARCH_POOLS[L.arch] });
        if (L.s) lvl.timeLimit = L.s;
      } else if (L.arch === 'flawless') {
        Object.assign(lvl, { targetType: L.type, targetCount: L.n, noDamage: true, pool: ARCH_POOLS[L.type] });
      } else {
        lvl.targetCaught = L.n;
        if (L.s) lvl.timeLimit = L.s;
        if (L.t) lvl.maxThreads = L.t;
        if (L.c) lvl.targetCombo = L.c;
        if (L.arch === 'dry') lvl.noRegen = true;
        if (L.arch === 'gale') lvl.windAlways = true;
      }
      CAMPAIGN_LEVELS.push(lvl);
    });
    CAMPAIGN_LEVELS.push({
      id: m.n * 8,
      biome: m.biome,
      bossLevel: true,
      bossMap: m.n,
      bossHp: m.boss.hp,
      bossSpeedMult: m.boss.speed,
      paceBonus: pace,
      pool: ['fly', 'firefly', 'beetle'],
      reward: 150 + 50 * m.n,
      get title() { return t(`boss_${m.n}_name`); },
      get goal() { return t('goal_boss', { boss: t(`boss_${m.n}_name`) }); }
    });
  });

  function composeGoal(lvl) {
    let g;
    if (lvl.targetType) g = t('goal_' + lvl.targetType, { n: lvl.targetCount });
    else if (lvl.targetCombo) g = t('goal_combo', { c: lvl.targetCombo, n: lvl.targetCaught });
    else g = t('goal_catch', { n: lvl.targetCaught });
    if (lvl.windAlways) g += t('goal_wind');
    if (lvl.maxThreads) g += t('goal_threads', { n: lvl.maxThreads });
    if (lvl.noRegen) g += t('goal_noregen');
    if (lvl.noDamage) g += t('goal_flawless');
    if (lvl.timeLimit) g += t('goal_time', { s: lvl.timeLimit });
    return g;
  }

  // Campaign chapters (maps): each is its own orb web of 8 levels with a boss in the center,
  // plus a final "coming soon" map
  const CAMPAIGN_CHAPTER_SIZE = 8;
  const CAMPAIGN_CHAPTERS = Array.from({ length: (CONTENT.TOTAL_MAPS || 2) + 1 }, (_, i) => i + 1).map((n) => ({
    id: n,
    comingSoon: n > (CONTENT.TOTAL_MAPS || 2),
    get title() { return t(n > (CONTENT.TOTAL_MAPS || 2) ? 'chapter_soon_title' : `chapter_${n}_title`); },
    get subtitle() { return t(n > (CONTENT.TOTAL_MAPS || 2) ? 'chapter_soon_subtitle' : `chapter_${n}_subtitle`); },
    levels: CAMPAIGN_LEVELS.filter((l) => Math.ceil(l.id / CAMPAIGN_CHAPTER_SIZE) === n)
  }));
  const STAR_BONUS_CHITIN = 15;

  function chapterOfLevel(lvlId) {
    return Math.min(CAMPAIGN_CHAPTERS.length - 1, Math.max(1, Math.ceil(lvlId / CAMPAIGN_CHAPTER_SIZE)));
  }

  function campaignNodePos(lvlId) {
    return CAMPAIGN_WEB_NODES[((lvlId - 1) % CAMPAIGN_CHAPTER_SIZE) + 1];
  }

  function starsText(n) {
    return '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));
  }

  // Spiral orb-web layout (viewBox 340x300) converging on the center Boss node
  const CAMPAIGN_WEB_CENTER = { x: 170, y: 144 };
  const CAMPAIGN_WEB_NODES = {
    1: { x: 64,  y: 252 },
    2: { x: 268, y: 248 },
    3: { x: 292, y: 148 },
    4: { x: 244, y: 54 },
    5: { x: 96,  y: 54 },
    6: { x: 48,  y: 148 },
    7: { x: 112, y: 196 },
    8: { x: 170, y: 144 }
  };

  const DAILY_MODIFIERS = [
    { id: 'windy', get label() { return t('mod_windy'); }, scoreMult: 1.2, windBoost: true, speedMult: 1.0, silkMult: 1.05 },
    { id: 'fireflies', get label() { return t('mod_fireflies'); }, scoreMult: 1.1, windBoost: false, speedMult: 1.0, silkMult: 1.1 },
    { id: 'beetles', icon: 'beetle', get label() { return t('mod_beetles'); }, scoreMult: 1.3, windBoost: false, speedMult: 1.05, silkMult: 1.15 },
    { id: 'turbo', get label() { return t('mod_turbo'); }, scoreMult: 1.15, windBoost: false, speedMult: 1.22, silkMult: 1.25 }
  ];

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

  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createSeededRng(seedStr) {
    let a = hashString(seedStr) || 1;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getDailyChallengeInfo(dateKey = getDateKey()) {
    const h = hashString('daily-' + dateKey);
    const modifier = DAILY_MODIFIERS[h % DAILY_MODIFIERS.length];
    const layoutIdx = (h >>> 3) % 3;
    return { dateKey, modifier, layoutIdx };
  }

  function buildDailyAnchors(w, h, layoutIdx, rng, safeTop = 0, safeBottom = 0) {
    const topY = Math.min(h * 0.34, 98 + Math.max(0, safeTop));
    const botY = Math.max(topY + 220, h - 96 - Math.max(0, safeBottom));
    const midY = (topY + botY) * 0.5;
    const padX = 24;
    const j = () => (rng() - 0.5) * 18;

    if (layoutIdx === 0) {
      // Diamond / Lantern Garden
      return [
        { x: w * 0.5 + j(), y: topY - 4 },
        { x: w * 0.82 + j() * 0.5, y: topY + 40 },
        { x: w - padX, y: midY + j() },
        { x: w * 0.8 + j() * 0.5, y: botY - 36 },
        { x: w * 0.5 + j(), y: botY },
        { x: w * 0.2 + j() * 0.5, y: botY - 36 },
        { x: padX, y: midY + j() },
        { x: w * 0.18 + j() * 0.5, y: topY + 40 }
      ];
    }
    if (layoutIdx === 1) {
      // Narrow Canyon
      return [
        { x: w * 0.25, y: topY },
        { x: w * 0.75, y: topY },
        { x: w - padX - 18, y: topY + (botY - topY) * 0.3 },
        { x: w - padX, y: topY + (botY - topY) * 0.65 },
        { x: w * 0.72, y: botY },
        { x: w * 0.28, y: botY },
        { x: padX, y: topY + (botY - topY) * 0.65 },
        { x: padX + 18, y: topY + (botY - topY) * 0.3 }
      ];
    }
    // Asymmetric Branches
    return [
      { x: w * 0.18, y: topY + 12 },
      { x: w * 0.52 + j(), y: topY - 4 },
      { x: w * 0.84, y: topY + 26 },
      { x: w - padX, y: midY - 30 + j() },
      { x: w - padX - 8, y: botY - 52 },
      { x: w * 0.68, y: botY },
      { x: w * 0.24, y: botY - 12 },
      { x: padX, y: midY + 40 + j() },
      { x: padX + 8, y: topY + (botY - topY) * 0.26 }
    ];
  }

  const UPGRADE_POOL = [
    {
      id: 'silk',
      icon: '🕸️',
      get title() { return t('upg_silk_title'); },
      get desc() { return t('upg_silk_desc'); }
    },
    {
      id: 'speed',
      icon: '⚡',
      get title() { return t('upg_speed_title'); },
      get desc() { return t('upg_speed_desc'); }
    },
    {
      id: 'sticky',
      icon: '💧',
      get title() { return t('upg_sticky_title'); },
      get desc() { return t('upg_sticky_desc'); }
    },
    {
      id: 'strength',
      icon: '🛡️',
      get title() { return t('upg_strength_title'); },
      get desc() { return t('upg_strength_desc'); }
    },
    {
      id: 'heal',
      icon: '❤️',
      get title() { return t('upg_heal_title'); },
      get desc() { return t('upg_heal_desc'); }
    }
  ];

  // ---- Painted art (generated in Gemini, optimized by tools/optimize-art.py) ----
  // Sprites face UP (-y) in the source art; in-game heading is +x, so they are
  // drawn with an extra +90° rotation. Every draw falls back to the procedural
  // vector art until the image has loaded (or if it fails to load).
  const ART_FILES = {
    bg_attic: 'assets/bg/old-attic.webp',
    bg_garden: 'assets/bg/night-garden.webp',
    bg_greenhouse: 'assets/bg/tropical-greenhouse.webp',
    bg_neon: 'assets/bg/neon-city.webp',
    bg_storm: 'assets/bg/storm-forest.webp',
    bg_frost: 'assets/bg/ice-cave.webp',
    in_boss_2: 'assets/sprites/boss-2-storm-queen.webp',
    in_boss_3: 'assets/sprites/boss-3-bog-matriarch.webp',
    in_boss_4: 'assets/sprites/boss-4-locust-king.webp',
    in_boss_5: 'assets/sprites/boss-5-spore-moth.webp',
    in_boss_6: 'assets/sprites/boss-6-cinder-scarab.webp',
    in_boss_7: 'assets/sprites/boss-7-jade-dragonfly.webp',
    in_boss_8: 'assets/sprites/boss-8-iron-wasp.webp',
    in_boss_9: 'assets/sprites/boss-9-phantom-moth.webp',
    in_boss_10: 'assets/sprites/boss-10-swarm-empress.webp',
    sp_huntsman: 'assets/sprites/spider-bone-huntsman.webp',
    sp_b1: 'assets/sprites/spider-b1.webp',
    sp_b2: 'assets/sprites/spider-b2.webp',
    sp_b3: 'assets/sprites/spider-b3.webp',
    sp_b4: 'assets/sprites/spider-b4.webp',
    sp_b5: 'assets/sprites/spider-b5.webp',
    sp_b6: 'assets/sprites/spider-b6.webp',
    sp_b7: 'assets/sprites/spider-b7.webp',
    sp_b8: 'assets/sprites/spider-b8.webp',
    sp_b9: 'assets/sprites/spider-b9.webp',
    sp_b10: 'assets/sprites/spider-b10.webp',
    sp_orb: 'assets/sprites/spider-garden-orb-weaver.webp',
    sp_jumper: 'assets/sprites/spider-jumping.webp',
    sp_widow: 'assets/sprites/spider-black-widow.webp',
    sp_golden: 'assets/sprites/spider-golden-orb-weaver.webp',
    sp_volt: 'assets/sprites/spider-volt.webp',
    sp_tarantula: 'assets/sprites/spider-royal-tarantula.webp',
    in_fly: 'assets/sprites/insect-fly.webp',
    in_firefly: 'assets/sprites/insect-firefly.webp',
    in_beetle: 'assets/sprites/insect-beetle.webp',
    in_wasp: 'assets/sprites/insect-wasp.webp',
    in_hornet_boss: 'assets/sprites/boss-giant-hornet.webp',
    cocoon: 'assets/ui/item-silk-cocoon.webp'
  };
  Object.entries(((window.SilkContent || {}).BIOMES) || {}).forEach(([id, b]) => {
    if (b.file) ART_FILES['bg_' + id] = `assets/bg/${b.file}.webp`;
  });
  const ART = {};
  for (const [key, src] of Object.entries(ART_FILES)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    ART[key] = img;
  }
  function artReady(key) {
    const img = ART[key];
    return !!img && img.complete && img.naturalWidth > 0;
  }
  // Sprite diameter relative to the insect's collision radius (art includes wings/legs)
  const INSECT_SPRITE_SCALE = { fly: 5.4, firefly: 5.0, beetle: 4.2, wasp: 4.8, hornet_boss: 4.6 };
  const SPIDER_SPRITE_SIZE = 56;

  // Telegram bot username for personal referral links (update to your @BotFather username)
  const BOT_USERNAME = 'SilkboundBot';

  // Partner / affiliate links shown in Settings (replace URLs with your real partner links)
  const PARTNER_LINKS = [
    {
      id: 'channel',
      icon: '📣',
      get title() { return t('partner_channel_title'); },
      get desc() { return t('partner_channel_desc'); },
      url: 'https://t.me/silkbound_game',
      isTelegram: true
    }
  ];

  // Chitin currency icon (replaces the 🪲 emoji in UI text)
  // ---- Economy ----
  const NEST_MAX_LEVEL = 5;
  const NEST_COSTS = [100, 200, 350, 550, 800];
  const OFFLINE_MIN_PER_COCOON = 20; // 1 cocoon per 20 min away (x nest/species bonus), 8h storage
  const OFFLINE_CHITIN_PER_COCOON = 10;
  const RUN_SCORE_PER_CHITIN = 50; // endless/daily runs pay score/50 chitin at the end
  const DAILY_CHITIN_REWARD = 40;
  // Buy a locked spider early instead of earning its achievement
  const SPIDER_CHITIN_PRICES = { jumper: 300, widow: 450, golden: 600, volt: 600, tarantula: 900, huntsman: 1200 };
  const CHITIN_PACKS = ['chitin_s', 'chitin_m', 'chitin_l'];

  // AdsGram interstitial between rounds (https://partner.adsgram.ai → block of type "Interstitial").
  // Empty block id = ads are off. Shown after every AD_EVERY_ROUNDS finished rounds (win or loss),
  // only once the player has reached map AD_FROM_MAP, never to Premium players.
  const ADSGRAM_BLOCK_ID = 'int-64521';
  // Rewarded block (type "Reward", numeric id): optional ad for x2 chitin after a round and for the offline catch.
  // Voluntary, so it is offered to everyone in Telegram, Premium included. Empty = button hidden.
  const ADSGRAM_REWARD_BLOCK_ID = '64522';
  const ADSGRAM_SDK_URL = 'https://sad.adsgram.ai/js/sad.min.js';
  const AD_EVERY_ROUNDS = 6;
  const AD_FROM_MAP = 3;

  // Referral bonuses (must match REF_* in worker/index.js)
  const REF_FRIEND_BONUS = 100;
  const REF_NEWCOMER_BONUS = 50;

  const CHITIN_ICON = '<img class="chitin-icon" src="assets/ui/item-chitin-crystal.webp" alt="" />';
  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }
  // Inline sprite icons for modifier labels (rendered before the label text)
  const LABEL_ICONS = {
    beetle: '<img class="chitin-icon beetle-icon" src="assets/sprites/insect-beetle.webp" alt="" />'
  };
  /** Daily modifier label as HTML, with its sprite icon when it has one. */
  function modifierLabelHtml(mod) {
    const icon = mod.icon && LABEL_ICONS[mod.icon] ? LABEL_ICONS[mod.icon] + ' ' : '';
    return icon + escapeHtml(mod.label);
  }
  /** Sets element text, rendering each 🪲 as the chitin crystal icon. */
  function setChitinText(el, text) {
    el.innerHTML = escapeHtml(text).replace(/🪲/g, CHITIN_ICON);
  }

  const BEST_SCORE_KEY = 'webweaver_best_score_v1';

  class SilkboundGame {
    constructor() {
      this.canvas = document.getElementById('gameCanvas');
      this.ctx = this.canvas.getContext('2d');
      this.frameEl = document.getElementById('gameFrame');

      this.scoreEl = document.getElementById('scoreVal');
      this.comboEl = document.getElementById('comboBadge');
      this.waveEl = document.getElementById('waveText');
      this.heartsEl = document.getElementById('heartsVal');
      this.silkBarEl = document.getElementById('silkBarFill');
      this.silkTextEl = document.getElementById('silkText');
      this.hintEl = document.getElementById('hintPill');
      this.overlayEl = document.getElementById('startOverlay');
      this.upgradeOverlayEl = document.getElementById('upgradeOverlay');
      this.upgradeChoicesEl = document.getElementById('upgradeChoices');
      this.upgradeWaveBadgeEl = document.getElementById('upgradeWaveBadge');
      this.gameOverOverlayEl = document.getElementById('gameOverOverlay');
      this.bestScorePillEl = document.getElementById('bestScorePill');
      this.bestScoreStartEl = document.getElementById('bestScoreStart');
      this.endlessBestMetaEl = document.getElementById('endlessBestMeta');
      this.bossHudEl = document.getElementById('bossHud');
      this.bossHpTextEl = document.getElementById('bossHpText');
      this.bossBarFillEl = document.getElementById('bossBarFill');
      this.spiderPickerEl = document.getElementById('spiderPicker');
      this.speciesDetailEl = document.getElementById('speciesDetail');
      this.activeSpiderBannerEl = document.getElementById('activeSpiderBanner');
      this.activeSpiderDotEl = document.getElementById('activeSpiderDot');
      this.activeSpiderNameEl = document.getElementById('activeSpiderName');
      this.activeSpiderPerkEl = document.getElementById('activeSpiderPerk');
      this.activeSpiderCountEl = document.getElementById('activeSpiderCount');
      this.campaignCardEl = document.getElementById('campaignCard');
      this.btnCampaignMapsEl = document.getElementById('btnCampaignMaps');
      this.campaignProgressTextEl = document.getElementById('campaignProgressText');
      this.campaignBossBadgeEl = document.getElementById('campaignBossBadge');
      this.campaignSegmentsEl = document.getElementById('campaignSegments');
      this.campaignPlayLabelEl = document.getElementById('campaignPlayLabel');
      this.achieveToastEl = document.getElementById('achieveToast');
      this.achieveNameEl = document.getElementById('achieveName');
      this.leaderboardOverlayEl = document.getElementById('leaderboardOverlay');
      this.leaderboardListEl = document.getElementById('leaderboardList');
      this.leaderboardStatusEl = document.getElementById('leaderboardStatus');
      this.lbPeriodBadgeEl = document.getElementById('lbPeriodBadge');
      this.startSubtitleEl = document.getElementById('startSubtitle');
      this.dailyMetaEl = document.getElementById('dailyMeta');
      this.chitinValEl = document.getElementById('chitinVal');
      this.offlineBannerEl = document.getElementById('offlineBanner');
      this.offlineTitleEl = document.getElementById('offlineTitle');
      this.offlineSubEl = document.getElementById('offlineSub');
      this.nestUpgradeBtn = document.getElementById('btnNestUpgrade');
      this.nestUpgradeTextEl = document.getElementById('nestUpgradeText');
      this.nestBadgeDotEl = document.getElementById('nestBadgeDot');
      this.shopBadgeDotEl = document.getElementById('shopBadgeDot');
      this.campaignOverlayEl = document.getElementById('campaignOverlay');
      this.campaignWebSvgEl = document.getElementById('campaignWebSvg');
      this.campaignWebNodesEl = document.getElementById('campaignWebNodes');
      this.campaignSpiderTokenEl = document.getElementById('campaignSpiderToken');
      this.campaignDetailEl = document.getElementById('campaignDetail');
      this.campaignProgressPillEl = document.getElementById('campaignProgressPill');
      this.campaignWebMapEl = document.getElementById('campaignWebMap');
      this.btnPlaySelectedLevel = document.getElementById('btnPlaySelectedLevel');
      this.selectedCampaignLevelId = 1;
      this.campaignSpiderPos = null;
      this.victoryOverlayEl = document.getElementById('victoryOverlay');
      this.shopOverlayEl = document.getElementById('shopOverlay');
      this.spidersOverlayEl = document.getElementById('spidersOverlay');
      this.shopListEl = document.getElementById('shopList');
      this.langOverlayEl = document.getElementById('langOverlay');
      this.langListEl = document.getElementById('langList');
      this.langBtnFlagEl = document.getElementById('langBtnFlag');
      this.langBtnCodeEl = document.getElementById('langBtnCode');
      this.settingsOverlayEl = document.getElementById('settingsOverlay');
      this.pauseOverlayEl = document.getElementById('pauseOverlay');
      this.returnToPause = false;
      this.closingConfirmationOn = false;
      this.toggleSfxEl = document.getElementById('toggleSfx');
      this.toggleMusicEl = document.getElementById('toggleMusic');
      this.volMusicEl = document.getElementById('volMusic');
      this.volSfxEl = document.getElementById('volSfx');
      this.toggleAmbientEl = document.getElementById('toggleAmbient');
      this.toggleHapticEl = document.getElementById('toggleHaptic');
      this.settingsLangValEl = document.getElementById('settingsLangVal');
      this.referralLinkPreviewEl = document.getElementById('referralLinkPreview');
      this.partnerLinksListEl = document.getElementById('partnerLinksList');
      this.langReturnToSettings = false;
      this.settingsOpenedFromStart = false;

      this.sfx = new global.SoundFX();
      this.physics = new global.WebPhysics();
      this.physics.onSegmentBroken = (seg) => this.handleSegmentBroken(seg);

      this.width = 400;
      this.height = 750;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.safeTop = 0;
      this.safeBottom = 0;

      this.running = false;
      this.pausedForModal = false;
      this.mode = 'classic'; // 'classic' | 'daily' | 'campaign'
      this.biomeId = 'garden';
      this.campaignLevel = null;
      this.campaignThreadsUsed = 0;
      this.campaignTypeCount = 0;
      this.campaignPeakCombo = 0;
      this.campaignHeartsLost = 0;
      this.campaignTimeLeft = 0;
      this.pendingOfflineChitin = 0;
      this.pendingOfflineCocoons = 0;

      this.dailyTimeLeft = 60;
      this.dailyRng = Math.random;
      this.dailyInfo = getDailyChallengeInfo();
      this.lbScope = 'weekly';

      this.profile = this.loadProfile();
      this.speciesId = 'orb';
      try {
        const savedSp = localStorage.getItem('silkbound_species_v1');
        if (savedSp && SPIDER_SPECIES[savedSp] && this.isSpeciesUnlocked(savedSp)) this.speciesId = savedSp;
      } catch (_) {}
      this.activeBoss = null;
      this.tool = 'sticky'; // 'sticky' | 'elastic' | 'cut'
      this.score = 0;
      this.bestScore = this.profile.bestScore;
      this.achieveTimer = 0;
      this.caught = 0;
      this.wave = 1;
      this.waveCaught = 0;
      this.waveTarget = 6;
      this.hearts = 3;
      this.maxHearts = 3;
      this.escapesCounter = 0;

      this.silk = 100;
      this.maxSilk = 100;
      this.silkRegen = 2.6;
      this.stickyMult = 1.0;
      this.combo = 0;
      this.comboTimer = 0;

      this.time = 0;
      this.spawnTimer = 1.2;
      this.hintTimer = 0;
      this.windTimer = 14;
      this.windActiveTimer = 0;
      this.windDir = 1;
      this.windStreaks = [];

      this.insects = [];
      this.cocoons = [];
      this.lures = [];
      this.particles = [];
      this.floatingTexts = [];
      this.ambientMotes = [];
      this.blockedFlash = null;
      this.lightningBolts = [];

      // Dragging state
      this.pointer = {
        active: false,
        id: null,
        startX: 0,
        startY: 0,
        x: 0,
        y: 0,
        prevX: 0,
        prevY: 0,
        startSnap: null,
        endSnap: null,
        moved: false,
        cutTrail: []
      };

      // Spider state
      this.spider = {
        x: 200,
        y: 300,
        angle: Math.PI / 2,
        node: null,
        path: [],
        targetInsect: null,
        speed: 310,
        walkPhase: 0,
        stunTimer: 0,
        leaping: false
      };

      this.bindUI();
      this.syncSafeAreaInsets();
      this.bindSafeAreaEvents();
      this.resize();
      window.addEventListener('resize', () => {
        this.syncSafeAreaInsets();
        this.resize();
      });

      this.initAmbientMotes();
      this.resetGame();
      this.lastFrame = performance.now();
      requestAnimationFrame((t) => this.loop(t));
    }

    loadProfile() {
      const defaults = {
        bestScore: 0,
        totalCaught: 0,
        totalFireflies: 0,
        maxCombo: 0,
        bossesDefeated: 0,
        unlocked: ['orb'],
        weeklyBest: {},
        dailyBest: {},
        chitin: 0,
        nestLevel: 0,
        lastActiveAt: Date.now(),
        campaignDone: [],
        campaignStars: {},
        ownedSkins: ['silver'],
        equippedSkin: 'silver',
        supporter: false,
        premiumUntil: 0, // ms; Premium = no ads (set from /api/stars/sync)
        adRounds: 0 // finished rounds since the last ad
      };
      try {
        const legacyBest = parseInt(localStorage.getItem(BEST_SCORE_KEY) || '0', 10) || 0;
        const raw = localStorage.getItem(PROFILE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          const merged = {
            ...defaults,
            ...parsed,
            bestScore: Math.max(legacyBest, parsed.bestScore || 0),
            unlocked: Array.isArray(parsed.unlocked) && parsed.unlocked.length > 0 ? parsed.unlocked : ['orb'],
            weeklyBest: parsed.weeklyBest && typeof parsed.weeklyBest === 'object' ? parsed.weeklyBest : {},
            dailyBest: parsed.dailyBest && typeof parsed.dailyBest === 'object' ? parsed.dailyBest : {},
            campaignDone: Array.isArray(parsed.campaignDone) ? parsed.campaignDone : [],
            campaignStars: parsed.campaignStars && typeof parsed.campaignStars === 'object' ? parsed.campaignStars : {},
            ownedSkins: Array.isArray(parsed.ownedSkins) && parsed.ownedSkins.length > 0 ? parsed.ownedSkins : ['silver'],
            equippedSkin: typeof parsed.equippedSkin === 'string' ? parsed.equippedSkin : 'silver',
            chitin: Number(parsed.chitin) || 0,
            nestLevel: Number(parsed.nestLevel) || 0,
            lastActiveAt: Number(parsed.lastActiveAt) || Date.now(),
            supporter: parsed.supporter === true,
            premiumUntil: Number(parsed.premiumUntil) || 0,
            adRounds: Number(parsed.adRounds) || 0
          };
          return merged;
        }
        defaults.bestScore = legacyBest;
      } catch (_) {}
      return defaults;
    }

    saveProfile() {
      this.profile.lastActiveAt = Date.now();
      const json = JSON.stringify(this.profile);
      try {
        localStorage.setItem(PROFILE_KEY, json);
        localStorage.setItem(BEST_SCORE_KEY, String(this.profile.bestScore));
      } catch (_) {}
      // Sync to Telegram CloudStorage when running inside Telegram Mini App
      if (this.sfx.tg && this.sfx.tg.CloudStorage && typeof this.sfx.tg.CloudStorage.setItem === 'function') {
        try {
          this.sfx.tg.CloudStorage.setItem(PROFILE_KEY, json);
        } catch (_) {}
      }
    }

    getBiome() {
      return BIOMES[this.biomeId] || BIOMES.garden;
    }

    getWebSkin() {
      const id = this.profile.equippedSkin || 'silver';
      return WEB_SKINS.find((s) => s.id === id) || WEB_SKINS[0];
    }

    updateLangButton() {
      if (!global.I18n) return;
      const info = global.I18n.getLangInfo();
      if (this.langBtnFlagEl) this.langBtnFlagEl.textContent = '🌐';
      if (this.langBtnCodeEl) this.langBtnCodeEl.textContent = info.short;
      if (this.settingsLangValEl) this.settingsLangValEl.textContent = `${info.name} ›`;
    }

    updateStartSubtitle() {
      if (!this.startSubtitleEl) return;
      const tg = this.sfx.tg;
      if (tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.first_name) {
        this.startSubtitleEl.textContent = t('start_greeting', { name: tg.initDataUnsafe.user.first_name });
      } else {
        this.startSubtitleEl.textContent = t('start_subtitle');
      }
    }

    onLanguageChanged() {
      this.updateLangButton();
      this.updateStartSubtitle();
      this.renderSpiderPicker();
      this.updateDailyButtonMeta();
      this.updateMetaUI();
      this.computeOfflineCatch();
      this.updateHUD();
      if (this.settingsOverlayEl && !this.settingsOverlayEl.classList.contains('hidden')) {
        this.renderPartnerLinks();
      }
      if (this.langOverlayEl && !this.langOverlayEl.classList.contains('hidden')) {
        this.renderLangOptions();
      }
    }

    getReferralLink() {
      const tg = this.sfx.tg;
      const uid =
        tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.id
          ? String(tg.initDataUnsafe.user.id)
          : this.getGuestId();
      return `https://t.me/${BOT_USERNAME}?startapp=ref_${encodeURIComponent(uid)}`;
    }

    openExternalLink(url, isTelegram = false) {
      const tg = this.sfx.tg;
      try {
        if (tg && isTelegram && typeof tg.openTelegramLink === 'function') {
          tg.openTelegramLink(url);
          return;
        }
        if (tg && typeof tg.openLink === 'function') {
          tg.openLink(url);
          return;
        }
      } catch (_) {}
      window.open(url, '_blank', 'noopener,noreferrer');
    }

    renderPartnerLinks() {
      if (!this.partnerLinksListEl) return;
      this.partnerLinksListEl.innerHTML = '';
      PARTNER_LINKS.forEach((item) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'partner-card';
        btn.innerHTML = `
          <div class="partner-left">
            <span class="partner-icon">${item.icon}</span>
            <div class="partner-meta">
              <span class="partner-title">${escapeHtml(item.title)}</span>
              <span class="partner-desc">${escapeHtml(item.desc)}</span>
            </div>
          </div>
          <span class="partner-arrow">↗</span>
        `;
        btn.addEventListener('click', () => {
          this.sfx.haptic('light');
          this.openExternalLink(item.url, item.isTelegram);
        });
        this.partnerLinksListEl.appendChild(btn);
      });
    }

    // Volume sliders in Settings mirror the audio settings (disabled while that sound is off)
    syncVolumeSliders() {
      const sync = (el, vol, on) => {
        if (!el) return;
        const pct = Math.round(vol * 100);
        if (Number(el.value) !== pct) el.value = String(pct);
        el.style.setProperty('--fill', pct + '%');
        el.disabled = !on;
      };
      sync(this.volMusicEl, this.sfx.musicVolume, this.sfx.musicEnabled);
      sync(this.volSfxEl, this.sfx.sfxVolume, this.sfx.sfxEnabled);
    }

    // ---- In-game menu & back navigation ----
    isShown(el) {
      return Boolean(el) && !el.classList.contains('hidden');
    }

    openPauseMenu() {
      if (!this.running || !this.pauseOverlayEl) return;
      this.pausedForModal = true;
      this.pauseOverlayEl.classList.remove('hidden');
    }

    resumeFromPause() {
      if (!this.pauseOverlayEl) return;
      this.pauseOverlayEl.classList.add('hidden');
      this.returnToPause = false;
      this.pausedForModal = false;
    }

    reopenPauseIfNeeded() {
      if (!this.returnToPause) return;
      this.returnToPause = false;
      if (this.running) this.openPauseMenu();
    }

    restartRun() {
      if (this.pauseOverlayEl) this.pauseOverlayEl.classList.add('hidden');
      this.gameOverOverlayEl.classList.add('hidden');
      this.returnToPause = false;
      if (this.mode === 'campaign' && this.campaignLevel) {
        this.startCampaignLevel(this.campaignLevel);
        return;
      }
      this.resetGame(this.mode);
      this.running = true;
      this.pausedForModal = false;
      this.sfx.setBiomeAmbient(this.biomeId);
      if (this.mode === 'daily') {
        this.showHintHtml(t('hint_retry_daily', { mod: modifierLabelHtml(this.dailyInfo.modifier) }));
      } else {
        this.showHint(t('hint_retry_classic', { target: this.waveTarget }));
      }
    }

    // Leave the current run and return to the start screen (spider picker)
    goHome() {
      this.sfx.haptic('medium');
      this.sfx.enterMenu();
      [
        this.pauseOverlayEl,
        this.upgradeOverlayEl,
        this.gameOverOverlayEl,
        this.campaignOverlayEl,
        this.victoryOverlayEl,
        this.shopOverlayEl,
        this.spidersOverlayEl,
        this.leaderboardOverlayEl,
        this.langOverlayEl,
        this.settingsOverlayEl
      ].forEach((el) => el && el.classList.add('hidden'));
      this.returnToPause = false;
      this.running = false;
      this.pausedForModal = false;
      this.renderSpiderPicker();
      this.updateMetaUI();
      this.resetGame('classic');
      this.overlayEl.classList.remove('hidden');
    }

    // One step back from whatever is on screen. Returns false when already at the root (start screen).
    handleBack() {
      const click = (id) => {
        const el = document.getElementById(id);
        if (el) el.click();
        return true;
      };
      if (this.isShown(this.langOverlayEl)) return click('btnCloseLang');
      if (this.isShown(this.settingsOverlayEl)) return click('btnCloseSettings');
      if (this.isShown(this.leaderboardOverlayEl)) return click('btnCloseLeaderboard');
      if (this.isShown(this.shopOverlayEl)) return click('btnCloseShop');
      if (this.isShown(this.spidersOverlayEl)) return click('btnCloseSpiders');
      if (this.isShown(this.campaignOverlayEl)) return click('btnCloseCampaign');
      if (this.isShown(this.pauseOverlayEl)) {
        this.resumeFromPause();
        return true;
      }
      if (this.isShown(this.victoryOverlayEl)) return click('btnVictoryMenu');
      if (this.isShown(this.gameOverOverlayEl)) {
        this.goHome();
        return true;
      }
      if (this.isShown(this.upgradeOverlayEl)) return true; // an upgrade must be chosen first
      if (this.running && !this.isShown(this.overlayEl)) {
        this.openPauseMenu();
        return true;
      }
      return false;
    }

    // Show Telegram's native Back button whenever we are not on the start screen
    updateBackButton() {
      const atRoot =
        this.isShown(this.overlayEl) &&
        ![
          this.settingsOverlayEl,
          this.langOverlayEl,
          this.shopOverlayEl,
          this.spidersOverlayEl,
          this.campaignOverlayEl,
          this.leaderboardOverlayEl
        ].some((el) => this.isShown(el));
      const tg = this.sfx.tg;
      if (tg && tg.BackButton && typeof tg.isVersionAtLeast === 'function' && tg.isVersionAtLeast('6.1')) {
        try {
          if (atRoot) tg.BackButton.hide();
          else tg.BackButton.show();
        } catch (_) {}
      }
      // Ask before closing the Mini App mid-run (swipe down / close button)
      if (tg && typeof tg.isVersionAtLeast === 'function' && tg.isVersionAtLeast('6.2')) {
        const inRun = this.running && !this.isShown(this.overlayEl) && !this.isShown(this.gameOverOverlayEl);
        if (inRun !== this.closingConfirmationOn) {
          this.closingConfirmationOn = inRun;
          try {
            if (inRun) tg.enableClosingConfirmation();
            else tg.disableClosingConfirmation();
          } catch (_) {}
        }
      }
    }

    bindBackNavigation() {
      const tg = this.sfx.tg;
      if (tg && tg.BackButton && typeof tg.BackButton.onClick === 'function') {
        try {
          tg.BackButton.onClick(() => {
            this.sfx.haptic('light');
            this.handleBack();
          });
        } catch (_) {}
      }
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') this.handleBack();
      });
      // Overlays are toggled from many places; watch their class changes to keep the Back button in sync
      const sync = () => this.updateBackButton();
      const observer = new MutationObserver(sync);
      this.frameEl.querySelectorAll('.overlay').forEach((el) => {
        observer.observe(el, { attributes: true, attributeFilter: ['class'] });
      });
      sync();
    }

    openSettingsModal(fromStart = false) {
      if (!this.settingsOverlayEl) return;
      this.settingsOpenedFromStart = fromStart;
      this.pausedForModal = true;
      if (fromStart) {
        this.overlayEl.classList.add('hidden');
      }
      if (this.toggleSfxEl) this.toggleSfxEl.checked = this.sfx.sfxEnabled;
      if (this.toggleMusicEl) this.toggleMusicEl.checked = this.sfx.musicEnabled;
      if (this.toggleAmbientEl) this.toggleAmbientEl.checked = this.sfx.ambientEnabled;
      if (this.toggleHapticEl) this.toggleHapticEl.checked = this.sfx.hapticEnabled;
      this.syncVolumeSliders();
      const creditsEl = document.getElementById('musicCreditsTracks');
      const assets = global.SilkAudioAssets;
      if (creditsEl && assets && assets.credits && !creditsEl._filled) {
        creditsEl._filled = true;
        creditsEl.textContent = assets.credits.map((title) => `“${title}”`).join(', ');
      }
      if (this.referralLinkPreviewEl) {
        this.referralLinkPreviewEl.textContent = this.getReferralLink();
      }
      this.updateLangButton();
      this.renderPartnerLinks();
      this.settingsOverlayEl.classList.remove('hidden');
    }

    closeSettingsModal() {
      if (!this.settingsOverlayEl) return;
      this.settingsOverlayEl.classList.add('hidden');
      if (this.settingsOpenedFromStart) {
        this.overlayEl.classList.remove('hidden');
      } else if (
        this.gameOverOverlayEl.classList.contains('hidden') &&
        this.upgradeOverlayEl.classList.contains('hidden') &&
        this.leaderboardOverlayEl.classList.contains('hidden')
      ) {
        this.pausedForModal = false;
      }
    }

    copyReferralLink() {
      const link = this.getReferralLink();
      this.sfx.haptic('success');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(() => {
          this.showHint(t('settings_referral_copied'));
        }).catch(() => {});
      }
    }

    /** Invite a friend: Telegram chat picker with the invite card and a personal "Play" link. */
    async inviteFriend() {
      this.sfx.haptic('light');
      const shared = await this.shareViaTelegram('invite', {
        caption: t('invite_share_text', { bonus: REF_NEWCOMER_BONUS }),
        buttonText: t('share_play_button')
      });
      if (!shared) this.shareReferralLink();
    }

    /** Collects referral bonuses from the server (newcomer bonus once, plus a bonus per invited friend). */
    async syncReferralBonus() {
      const tg = this.sfx.tg;
      if (!tg || !tg.initData || !this.isHttpOrigin()) return;
      try {
        const res = await fetch('/api/referral', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ initData: tg.initData })
        });
        if (!res.ok) return;
        const data = await res.json();
        const earned = (Number(data.newcomerBonus) || 0) + (Number(data.friendsBonus) || 0);
        if (!data.ok || earned <= 0) return;
        this.profile.chitin = (this.profile.chitin || 0) + earned;
        this.saveProfile();
        this.updateMetaUI();
        this.sfx.playReward();
        const hint = data.friendsBonus > 0
          ? t('invite_friends_bonus_hint', { names: (data.newFriends || []).slice(0, 3).join(', '), bonus: data.friendsBonus })
          : t('invite_welcome_bonus_hint', { bonus: data.newcomerBonus });
        this.showHint(hint, 5, true);
      } catch (_) {}
    }

    shareReferralLink() {
      const link = this.getReferralLink();
      const text = t('invite_share_text', { bonus: REF_NEWCOMER_BONUS });
      const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`;
      this.sfx.haptic('light');
      this.openExternalLink(shareUrl, true);
    }

    renderLangOptions() {
      if (!this.langListEl || !global.I18n) return;
      const cur = global.I18n.getLang();
      this.langListEl.innerHTML = '';
      global.I18n.SUPPORTED_LANGS.forEach((lang) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lang-option' + (lang.code === cur ? ' active' : '');
        btn.innerHTML = `
          <span class="lang-option-left">
            <span class="lang-flag lang-code-badge">${escapeHtml(lang.short)}</span>
            <span class="lang-name">${escapeHtml(lang.name)}</span>
          </span>
          ${lang.code === cur ? '<span class="lang-check">✓</span>' : ''}
        `;
        btn.addEventListener('click', () => {
          this.sfx.haptic('light');
          global.I18n.setLang(lang.code, true);
          this.langOverlayEl.classList.add('hidden');
          if (this.langReturnToSettings) {
            this.langReturnToSettings = false;
            this.openSettingsModal(this.settingsOpenedFromStart);
          } else {
            this.overlayEl.classList.remove('hidden');
          }
        });
        this.langListEl.appendChild(btn);
      });
    }

    openLangModal(returnToSettings = false) {
      if (!this.langOverlayEl) return;
      this.langReturnToSettings = returnToSettings;
      if (returnToSettings && this.settingsOverlayEl) {
        this.settingsOverlayEl.classList.add('hidden');
      } else {
        this.overlayEl.classList.add('hidden');
      }
      this.renderLangOptions();
      this.langOverlayEl.classList.remove('hidden');
    }

    openShopModal() {
      this.overlayEl.classList.add('hidden');
      this.shopOverlayEl.classList.remove('hidden');
      this.shopListEl.innerHTML = '';

      this.renderShopList();
      this.loadStarCatalog().then(() => {
        if (!this.shopOverlayEl.classList.contains('hidden')) this.renderShopList();
      });
    }

    renderShopList() {
      const list = this.shopListEl;
      list.innerHTML = '';
      const stars = this.starsAvailable();
      const section = (title) => {
        const h = document.createElement('div');
        h.className = 'shop-section-title';
        h.textContent = title;
        list.appendChild(h);
      };
      const row = ({ swatchHtml, name, desc, cls = '', actions }) => {
        const el = document.createElement('div');
        el.className = 'skin-card ' + cls;
        el.innerHTML = `
          <div class="skin-left">
            ${swatchHtml}
            <div class="skin-meta">
              <span class="skin-name">${escapeHtml(name)}</span>
              <span class="skin-desc">${escapeHtml(desc)}</span>
            </div>
          </div>
          <div class="shop-actions"></div>`;
        const box = el.querySelector('.shop-actions');
        actions.forEach(({ html, cls: bcls, onClick, disabled }) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'skin-price ' + (bcls || '');
          b.innerHTML = html;
          if (disabled) b.disabled = true;
          b.addEventListener('click', (e) => {
            e.stopPropagation();
            onClick();
          });
          box.appendChild(b);
        });
        list.appendChild(el);
        return el;
      };
      const starsBtn = (productId, onDone) => {
        const prod = this.starCatalog && this.starCatalog[productId];
        if (!stars || !prod) return null;
        return { html: `${prod.stars} ⭐`, cls: 'stars-price', onClick: () => this.buyWithStars(productId, onDone) };
      };

      // Premium: no ads for 30 days (buying again extends it)
      if (stars && this.starCatalog && this.starCatalog.premium_30d) {
        section(t('shop_section_premium'));
        const prod = this.starCatalog.premium_30d;
        const active = this.isPremium();
        row({
          swatchHtml: '<span class="skin-swatch supporter-swatch">💎</span>',
          name: t('premium_name', { days: prod.days || 30 }),
          desc: active
            ? t('premium_active', { date: new Date(this.profile.premiumUntil).toLocaleDateString(global.I18n.getLang()) })
            : t('premium_desc', { days: prod.days || 30 }),
          cls: 'supporter-card' + (active ? ' equipped' : ''),
          actions: [starsBtn('premium_30d')]
        });
      }

      // Supporter Pack
      if (stars && this.starCatalog && this.starCatalog.supporter) {
        section(t('shop_section_supporter'));
        const owned = !!this.profile.supporter;
        row({
          swatchHtml: '<span class="skin-swatch supporter-swatch">🎁</span>',
          name: t('supporter_name'),
          desc: t('supporter_desc', { chitin: this.starCatalog.supporter.amount })
            + (this.starCatalog.supporter.adFreeDays ? ' · ' + t('supporter_adfree', { days: this.starCatalog.supporter.adFreeDays }) : ''),
          cls: 'supporter-card' + (owned ? ' equipped' : ''),
          actions: [owned ? { html: t('shop_owned'), cls: 'owned', disabled: true, onClick: () => {} } : starsBtn('supporter')]
        });
      }

      // Web skins
      section(t('shop_section_skins'));
      WEB_SKINS.forEach((skin) => {
        const owned = (this.profile.ownedSkins || ['silver']).includes(skin.id);
        const equipped = (this.profile.equippedSkin || 'silver') === skin.id;
        if (skin.supporterOnly && !owned) return;
        let actions;
        if (equipped) actions = [{ html: t('skin_equipped'), cls: 'owned', disabled: true, onClick: () => {} }];
        else if (owned) actions = [{ html: t('skin_equip'), onClick: () => this.buyOrEquipSkin(skin) }];
        else {
          // Skins are sold only for chitin + Stars together
          const prod = this.starCatalog && this.starCatalog[`skin_${skin.id}`];
          const chitinPart = prod ? prod.chitin : skin.costChitin;
          const label = `${chitinPart} ${CHITIN_ICON} + ${prod ? prod.stars : skin.stars} ⭐`;
          actions = [{
            html: label,
            cls: 'stars-price',
            disabled: !stars || !prod,
            onClick: () => this.buySkinWithChitinAndStars(skin)
          }];
        }
        const el = row({
          swatchHtml: `<span class="skin-swatch" style="background:${skin.swatch}"></span>`,
          name: skin.name,
          desc: skin.desc,
          cls: equipped ? 'equipped' : '',
          actions
        });
        if (owned && !equipped) el.addEventListener('click', () => this.buyOrEquipSkin(skin));
      });

      // Spiders
      const lockedSpiders = SPECIES_ORDER.filter((id) => !this.isSpeciesUnlocked(id));
      if (lockedSpiders.length) {
        section(t('shop_section_spiders'));
        lockedSpiders.forEach((id) => {
          const spec = SPIDER_SPECIES[id];
          const actions = [{ html: `${SPIDER_CHITIN_PRICES[id]} ${CHITIN_ICON}`, onClick: () => this.buySpiderWithChitin(id) }];
          const sb = starsBtn(`spider_${id}`);
          if (sb) actions.push(sb);
          row({
            swatchHtml: `<span class="sp-dot ${spec.dotClass} shop-sp-dot"></span>`,
            name: spec.name,
            desc: spec.perk,
            actions
          });
        });
      }

      // Chitin packs
      if (stars && this.starCatalog) {
        const packs = CHITIN_PACKS.filter((id) => this.starCatalog[id]);
        if (packs.length) {
          section(t('shop_section_chitin'));
          packs.forEach((id) => {
            const prod = this.starCatalog[id];
            row({
              swatchHtml: `<span class="skin-swatch chitin-swatch">${CHITIN_ICON}</span>`,
              name: t('chitin_pack_name', { amount: prod.amount }),
              desc: t(`chitin_pack_desc_${id.slice(-1)}`),
              actions: [starsBtn(id)]
            });
          });
        }
      } else if (!stars) {
        const note = document.createElement('p');
        note.className = 'shop-note';
        note.textContent = t('shop_stars_tg_only');
        list.appendChild(note);
      }
    }

    /** Skins cost chitin + Stars: check the chitin part here, Telegram charges the Stars part. */
    buySkinWithChitinAndStars(skin) {
      const prod = this.starCatalog && this.starCatalog[`skin_${skin.id}`];
      if (!prod || !this.starsAvailable()) {
        this.showHint(t('shop_stars_tg_only'));
        return;
      }
      const have = this.profile.chitin || 0;
      if (have < prod.chitin) {
        this.sfx.haptic('warning');
        this.showHint(t('skin_need_chitin_hint', { cost: prod.chitin, have }), undefined, true);
        return;
      }
      this.buyWithStars(`skin_${skin.id}`, { chitin: prod.chitin });
    }

    isSpeciesUnlocked(id) {
      return (this.profile.unlocked || []).includes(id) || SPIDER_SPECIES[id].isUnlocked(this.profile);
    }

    unlockSpecies(id) {
      if (!(this.profile.unlocked || []).includes(id)) this.profile.unlocked.push(id);
    }

    buySpiderWithChitin(id) {
      const cost = SPIDER_CHITIN_PRICES[id];
      if (!cost || this.isSpeciesUnlocked(id)) return;
      if ((this.profile.chitin || 0) < cost) {
        this.sfx.haptic('warning');
        this.showHint(t('skin_need_chitin_hint', { cost, have: this.profile.chitin || 0 }), undefined, true);
        return;
      }
      this.profile.chitin -= cost;
      this.unlockSpecies(id);
      this.speciesId = id;
      this.saveProfile();
      this.afterPurchase();
      this.showAchievementToast(SPIDER_SPECIES[id].name);
    }

    afterPurchase() {
      if (this.spidersOverlayEl && this.isShown(this.spidersOverlayEl)) {
        setTimeout(() => this.renderSpidersScreen(this.speciesId), 0);
      }
      this.updateMetaUI();
      this.renderSpiderPicker();
      if (!this.running) this.resetGame();
      if (this.shopOverlayEl && !this.shopOverlayEl.classList.contains('hidden')) this.renderShopList();
    }

    // ---- Telegram Stars ----
    starsAvailable() {
      const tg = this.sfx.tg;
      return !!(tg && tg.initData && typeof tg.openInvoice === 'function' && this.isHttpOrigin()
        && (typeof tg.isVersionAtLeast !== 'function' || tg.isVersionAtLeast('6.1')));
    }

    async loadStarCatalog() {
      if (!this.starsAvailable()) return;
      if (this.starCatalog) return;
      try {
        const res = await fetch('/api/stars/catalog');
        const data = await res.json();
        if (data.ok) {
          this.starCatalog = {};
          data.products.forEach((p) => { this.starCatalog[p.id] = p; });
        }
      } catch (_) {}
    }

    starProductTitle(productId) {
      const prod = this.starCatalog && this.starCatalog[productId];
      if (!prod) return 'Silkbound';
      if (prod.kind === 'skin') return (WEB_SKINS.find((s) => s.id === prod.item) || {}).name || 'Web skin';
      if (prod.kind === 'spider') return SPIDER_SPECIES[prod.item] ? SPIDER_SPECIES[prod.item].name : 'Spider';
      if (prod.kind === 'chitin') return t('chitin_pack_name', { amount: prod.amount });
      if (prod.kind === 'premium') return t('premium_name', { days: prod.days || 30 });
      return t('supporter_name');
    }

    async buyWithStars(productId, extra = {}) {
      const tg = this.sfx.tg;
      if (!this.starsAvailable() || this.invoiceInFlight) return;
      this.invoiceInFlight = true;
      this.sfx.haptic('light');
      try {
        const title = global.SilkIcons ? global.SilkIcons.stripEmoji(this.starProductTitle(productId)) : this.starProductTitle(productId);
        const res = await fetch('/api/stars/invoice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ initData: tg.initData, product: productId, chitin: extra.chitin || 0, title, description: t('stars_invoice_desc', { item: title }) })
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 409) {
          await this.syncStarPurchases();
          return;
        }
        if (res.status === 403 && data.error === 'map_not_cleared') {
          this.syncCampaignProgress();
          this.showHint(t('boss_sp_not_confirmed', { n: data.map }), 5, true);
          return;
        }
        if (!data.ok || !data.link) {
          this.showHint(t('stars_failed_hint'));
          return;
        }
        tg.openInvoice(data.link, (status) => {
          if (status === 'paid') {
            this.showHint(t('stars_paid_hint'), 3);
            // The bot receives the payment via webhook; poll a few times until it is recorded
            let tries = 0;
            const poll = async () => {
              tries += 1;
              const got = await this.syncStarPurchases();
              if (!got && tries < 6) setTimeout(poll, 1500);
            };
            setTimeout(poll, 800);
          } else if (status === 'failed') {
            this.showHint(t('stars_failed_hint'));
          }
        });
      } catch (_) {
        this.showHint(t('stars_failed_hint'));
      } finally {
        this.invoiceInFlight = false;
      }
    }

    // ---- Premium & AdsGram ----
    isPremium() {
      return (this.profile.premiumUntil || 0) > Date.now();
    }

    /** Ads only inside Telegram, with a block id, for non-Premium players who have reached map AD_FROM_MAP. */
    adsEligible() {
      const tg = this.sfx.tg;
      return !!(ADSGRAM_BLOCK_ID && tg && tg.initData && this.isHttpOrigin()
        && !this.isPremium() && isMapCleared(this.profile, AD_FROM_MAP - 1));
    }

    /** Called when a round ends (campaign win or game over). Every AD_EVERY_ROUNDS-th round shows an interstitial. */
    countRoundForAd() {
      if (!this.adsEligible()) return;
      this.profile.adRounds = (this.profile.adRounds || 0) + 1;
      if (this.profile.adRounds < AD_EVERY_ROUNDS) return;
      this.profile.adRounds = 0;
      // let the result screen appear first; the ad covers it and the player returns to it
      clearTimeout(this.interstitialTimer);
      this.interstitialTimer = setTimeout(() => this.showInterstitialAd(), 900);
    }

    rewardedAvailable() {
      const tg = this.sfx.tg;
      return !!(ADSGRAM_REWARD_BLOCK_ID && tg && tg.initData && this.isHttpOrigin());
    }

    /** Plays a rewarded ad. Resolves true only if it was watched to the end. */
    async showRewardedAd() {
      if (this.adShowing || !this.rewardedAvailable()) return false;
      // the player chose to watch an ad now: skip the interstitial of this break
      clearTimeout(this.interstitialTimer);
      this.adShowing = true;
      let muted = false;
      try {
        const Adsgram = await this.loadAdsgram();
        if (!this.adRewardController) this.adRewardController = Adsgram.init({ blockId: ADSGRAM_REWARD_BLOCK_ID });
        this.sfx.setHidden(true);
        muted = true;
        const result = await this.adRewardController.show();
        return !!(result && result.done);
      } catch (err) {
        // skipped before the end, no fill or network error
        if (err && err.state === 'load') this.showHint(t('ad_unavailable_hint'));
        return false;
      } finally {
        if (muted) this.sfx.setHidden(document.hidden);
        this.adShowing = false;
      }
    }

    /** Shows the "watch an ad: +N chitin" button on a result screen (N = the reward just earned). */
    offerAdDouble(btnId, amount, onGranted) {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      const show = amount > 0 && this.rewardedAvailable();
      btn.classList.toggle('hidden', !show);
      btn.disabled = false;
      btn.onclick = null;
      if (!show) return;
      setChitinText(btn, t('ad_double_btn', { chitin: formatSpaceNum(amount) }));
      btn.onclick = async () => {
        btn.disabled = true;
        const watched = await this.showRewardedAd();
        if (!watched) {
          btn.disabled = false;
          return;
        }
        btn.classList.add('hidden');
        this.profile.chitin = (this.profile.chitin || 0) + amount;
        this.profile.adRounds = 0;
        this.saveProfile();
        this.updateMetaUI();
        this.sfx.playReward();
        this.sfx.haptic('success');
        if (onGranted) onGranted();
      };
    }

    loadAdsgram() {
      if (global.Adsgram) return Promise.resolve(global.Adsgram);
      if (!this.adsgramLoading) {
        this.adsgramLoading = new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = ADSGRAM_SDK_URL;
          s.async = true;
          s.onload = () => (global.Adsgram ? resolve(global.Adsgram) : reject(new Error('Adsgram missing')));
          s.onerror = () => {
            this.adsgramLoading = null; // retry on the next ad break
            reject(new Error('Adsgram SDK load failed'));
          };
          document.head.appendChild(s);
        });
      }
      return this.adsgramLoading;
    }

    async showInterstitialAd() {
      if (this.adShowing || !this.adsEligible()) return;
      this.adShowing = true;
      let muted = false;
      try {
        const Adsgram = await this.loadAdsgram();
        if (!this.adController) this.adController = Adsgram.init({ blockId: ADSGRAM_BLOCK_ID });
        this.sfx.setHidden(true); // pause music & sfx while the ad plays
        muted = true;
        await this.adController.show();
      } catch (_) {
        // no fill, closed early or network error: just continue the game
      } finally {
        if (muted) this.sfx.setHidden(document.hidden);
        this.adShowing = false;
      }
    }

    /** Highest map whose boss was beaten, from local progress. */
    localClearedMap() {
      let m = 0;
      while (m < CONTENT.TOTAL_MAPS && isMapCleared(this.profile, m + 1)) m += 1;
      return m;
    }

    /**
     * Reports beaten maps to the server (needed to buy boss spiders). The server accepts them one by one, in order,
     * and not faster than a real playthrough, so after a 'too_fast' answer we simply try again later.
     */
    async syncCampaignProgress() {
      const tg = this.sfx.tg;
      if (!tg || !tg.initData || !location.protocol.startsWith('http') || this.campaignSyncBusy) return;
      this.campaignSyncBusy = true;
      try {
        const target = this.localClearedMap();
        const send = async (map) => {
          const res = await fetch('/api/campaign/clear', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initData: tg.initData, map })
          });
          const data = await res.json().catch(() => ({}));
          if (data.ok) this.serverClearedMap = data.map || 0;
          return data;
        };
        // map 0 = just read the server record, then report the next maps one by one
        let data = await send(0);
        while (data.ok && data.map < target) {
          data = await send(data.map + 1);
          if (!data.accepted) {
            if (data.reason === 'too_fast') {
              clearTimeout(this.campaignSyncRetry);
              this.campaignSyncRetry = setTimeout(() => this.syncCampaignProgress(), 4.5 * 60 * 1000);
            }
            break;
          }
        }
      } catch (_) {
        // offline: try again on the next boss victory or launch
      } finally {
        this.campaignSyncBusy = false;
      }
    }

    /** Applies Stars purchases from the server. Returns true if something new was granted. */
    async syncStarPurchases() {
      const tg = this.sfx.tg;
      if (!tg || !tg.initData || !this.isHttpOrigin()) return false;
      try {
        const res = await fetch('/api/stars/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ initData: tg.initData })
        });
        if (!res.ok) return false;
        const data = await res.json();
        if (!data.ok) return false;
        let changed = false;
        const grantedNames = [];
        const owned = new Set(this.profile.ownedSkins || ['silver']);
        for (const pid of data.owned || []) {
          const [kind, item] = pid.split('_');
          if (kind === 'skin' && !owned.has(item)) {
            owned.add(item);
            changed = true;
          } else if (kind === 'spider' && !(this.profile.unlocked || []).includes(item) && SPIDER_SPECIES[item]) {
            this.unlockSpecies(item);
            changed = true;
          } else if (pid === 'supporter' && (!this.profile.supporter || !owned.has('aurora'))) {
            this.profile.supporter = true;
            owned.add('aurora');
            changed = true;
          }
        }
        this.profile.ownedSkins = [...owned];
        // A skin bought just now (or the Supporter Pack's Aurora skin) is equipped right away
        const boughtSkin = [...(data.newItems || [])].reverse()
          .map((pid) => (pid === 'supporter' ? 'aurora' : pid.startsWith('skin_') ? pid.slice(5) : null))
          .find((id) => id && owned.has(id));
        if (boughtSkin && this.profile.equippedSkin !== boughtSkin) {
          this.profile.equippedSkin = boughtSkin;
          changed = true;
        }
        (data.newItems || []).forEach((pid) => {
          if (this.starCatalog && this.starCatalog[pid]) grantedNames.push(this.starProductTitle(pid));
        });
        // Premium end date: the server ledger is the source of truth
        if (data.premiumUntil !== undefined) {
          const until = Number(data.premiumUntil) || 0;
          if (until !== (this.profile.premiumUntil || 0)) {
            this.profile.premiumUntil = until;
            changed = true;
          }
        }
        const newChitin = Number(data.newChitin) || 0;
        if (newChitin > 0) {
          this.profile.chitin = (this.profile.chitin || 0) + newChitin;
          changed = true;
        }
        // Chitin the player put towards a "chitin + Stars" skin purchase
        const spentChitin = Number(data.spentChitin) || 0;
        if (spentChitin > 0) {
          this.profile.chitin = Math.max(0, (this.profile.chitin || 0) - spentChitin);
          changed = true;
        }
        if (!changed && !(data.newItems || []).length) return false;
        this.saveProfile();
        this.afterPurchase();
        if ((data.newItems || []).length) {
          this.sfx.playReward();
          this.showHint(t('stars_granted_hint', { items: grantedNames.join(', ') || '⭐' }), 4);
        }
        return true;
      } catch (_) {
        return false;
      }
    }

    buyOrEquipSkin(skin) {
      const owned = (this.profile.ownedSkins || ['silver']).includes(skin.id);
      if (owned) {
        this.profile.equippedSkin = skin.id;
        this.saveProfile();
        this.sfx.haptic('light');
        this.openShopModal();
        return;
      }
      this.buySkinWithChitinAndStars(skin);
    }

    async exportWebShareCard() {
      const cardW = 720;
      const cardH = 1080;
      const off = document.createElement('canvas');
      off.width = cardW;
      off.height = cardH;
      const octx = off.getContext('2d');

      // Draw the live game canvas onto the card, cover-cropped so it is not stretched
      const srcW = this.canvas.width;
      const srcH = this.canvas.height;
      const coverScale = Math.max(cardW / srcW, cardH / srcH);
      const cropW = cardW / coverScale;
      const cropH = cardH / coverScale;
      octx.fillStyle = '#060a16';
      octx.fillRect(0, 0, cardW, cardH);
      octx.drawImage(this.canvas, (srcW - cropW) / 2, (srcH - cropH) / 2, cropW, cropH, 0, 0, cardW, cardH);

      // Top branded banner
      const topGrad = octx.createLinearGradient(0, 0, 0, 140);
      topGrad.addColorStop(0, 'rgba(6, 10, 22, 0.92)');
      topGrad.addColorStop(1, 'rgba(6, 10, 22, 0)');
      octx.fillStyle = topGrad;
      octx.fillRect(0, 0, cardW, 140);

      octx.fillStyle = '#eef4ff';
      octx.font = '800 34px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      octx.textAlign = 'left';
      octx.fillText('Silkbound', 34, 58);

      octx.fillStyle = '#9ec5ff';
      octx.font = '700 20px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      octx.textAlign = 'right';
      octx.fillText(this.getBiome().name.toUpperCase(), cardW - 34, 54);

      // Bottom trophy footer
      const botGrad = octx.createLinearGradient(0, cardH - 210, 0, cardH);
      botGrad.addColorStop(0, 'rgba(6, 10, 22, 0)');
      botGrad.addColorStop(0.4, 'rgba(6, 10, 22, 0.88)');
      botGrad.addColorStop(1, 'rgba(6, 10, 22, 0.96)');
      octx.fillStyle = botGrad;
      octx.fillRect(0, cardH - 210, cardW, 210);

      octx.textAlign = 'left';
      octx.fillStyle = '#ffe29a';
      octx.font = '800 48px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      octx.fillText(t('card_points', { score: this.score }), 34, cardH - 86);

      octx.fillStyle = '#d7e2fa';
      octx.font = '600 22px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      const modeTag =
        this.mode === 'daily'
          ? t('card_mode_daily', { date: this.dailyInfo.dateKey })
          : this.mode === 'campaign' && this.campaignLevel
            ? t('card_mode_campaign', { id: this.campaignLevel.id })
            : t('card_mode_classic', { wave: this.wave, caught: this.caught });
      octx.fillText(`${this.getSpecies().name} · ${modeTag}`, 34, cardH - 44);

      // Subtle frame border
      octx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      octx.lineWidth = 4;
      octx.strokeRect(10, 10, cardW - 20, cardH - 20);

      // Inside Telegram: upload the card and open the native "share to chat" sheet.
      // (navigator.share and <a download> do not work in Telegram's WebView.)
      if (await this.shareViaTelegram('card', { image: off.toDataURL('image/jpeg', 0.88) })) return;

      const blob = await new Promise((resolve) => off.toBlob(resolve, 'image/png'));
      if (!blob) return;

      const file = new File([blob], 'silkbound-card.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            title: t('card_share_title'),
            text: t('card_share_text', { score: this.score }),
            files: [file]
          });
          return;
        } catch (_) {}
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `silkbound-${this.score}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      this.showHint(t('card_saved_hint'));
    }

    getNestLevel() {
      return Math.min(NEST_MAX_LEVEL, this.profile.nestLevel || 0);
    }

    getNestCost() {
      const lvl = this.profile.nestLevel || 0;
      return lvl >= NEST_MAX_LEVEL ? Infinity : NEST_COSTS[lvl];
    }

    updateMetaUI() {
      const chitin = this.profile.chitin || 0;
      const supporterPill = document.getElementById('supporterPill');
      if (supporterPill) supporterPill.classList.toggle('hidden', !this.profile.supporter);
      const inviteLabel = document.getElementById('btnInviteLabel');
      if (inviteLabel) inviteLabel.textContent = `+${REF_FRIEND_BONUS}`;
      if (this.chitinValEl) {
        this.chitinValEl.textContent = formatSpaceNum(chitin);
      }
      if (this.endlessBestMetaEl) {
        this.endlessBestMetaEl.textContent = t('home_endless_best', { score: formatSpaceNum(this.bestScore || 0) });
      }
      if (this.nestUpgradeBtn && this.nestUpgradeTextEl) {
        const lvl = this.getNestLevel();
        const cost = this.getNestCost();
        if (lvl >= NEST_MAX_LEVEL) {
          this.nestUpgradeTextEl.textContent = t('home_nest_max');
          this.nestUpgradeBtn.classList.add('is-max');
          if (this.nestBadgeDotEl) this.nestBadgeDotEl.classList.add('hidden');
        } else {
          const canAffordNest = chitin >= cost;
          this.nestUpgradeTextEl.textContent = t('home_nest_lvl', { lvl });
          this.nestUpgradeBtn.classList.remove('is-max');
          if (this.nestBadgeDotEl) this.nestBadgeDotEl.classList.toggle('hidden', !canAffordNest);
        }
      }
      if (this.shopBadgeDotEl) {
        const ownedSkins = this.profile.ownedSkins || ['silver'];
        const hasFreeSkin = WEB_SKINS.some(
          (s) => !s.supporterOnly && !ownedSkins.includes(s.id) && s.costChitin === 0 && s.stars === 0
        );
        const canBuySpider = SPECIES_ORDER.some(
          (id) => !this.isSpeciesUnlocked(id) && SPIDER_CHITIN_PRICES[id] && chitin >= SPIDER_CHITIN_PRICES[id]
        );
        this.shopBadgeDotEl.classList.toggle('hidden', !(hasFreeSkin || canBuySpider));
      }
      this.renderHomeCampaignCard();
    }

    renderHomeCampaignCard() {
      if (!this.campaignCardEl) return;
      const frontierId = this.getCampaignFrontierId();
      const mapNum = chapterOfLevel(frontierId);
      const roundNum = ((frontierId - 1) % CAMPAIGN_CHAPTER_SIZE) + 1;
      const chapter = CAMPAIGN_CHAPTERS[mapNum - 1];
      const done = this.profile.campaignDone || [];
      const isBossRound = roundNum === CAMPAIGN_CHAPTER_SIZE;

      if (this.campaignProgressTextEl) {
        this.campaignProgressTextEl.textContent = t('home_campaign_progress', { map: mapNum, round: roundNum });
      }
      if (this.campaignBossBadgeEl) {
        this.campaignBossBadgeEl.classList.toggle('hidden', !isBossRound);
      }
      this.campaignCardEl.classList.toggle('is-boss', isBossRound);
      if (this.campaignPlayLabelEl) {
        this.campaignPlayLabelEl.textContent = `▶ ${t('home_campaign_play_round', { round: roundNum })}`;
      }
      if (this.campaignSegmentsEl && chapter) {
        const segs = [];
        for (let i = 1; i <= CAMPAIGN_CHAPTER_SIZE; i++) {
          const lvl = chapter.levels[i - 1];
          const isDone = lvl ? done.includes(lvl.id) : false;
          const isCurrent = lvl ? (lvl.id === frontierId && !isDone) : false;
          const isBoss = i === CAMPAIGN_CHAPTER_SIZE;
          const cls = ['campaign-seg'];
          if (isDone) cls.push('done');
          if (isCurrent) cls.push('current');
          if (isBoss) cls.push('boss');
          segs.push(`<span class="${cls.join(' ')}">${isBoss ? '<span class="seg-boss-icon">👑</span>' : ''}</span>`);
        }
        this.campaignSegmentsEl.innerHTML = segs.join('');
      }
    }

    computeOfflineCatch() {
      const now = Date.now();
      const last = this.profile.lastActiveAt || now;
      const elapsedMin = Math.min(480, Math.floor((now - last) / 60000));
      if (elapsedMin < 1) {
        this.pendingOfflineCocoons = 0;
        this.pendingOfflineChitin = 0;
        if (this.offlineBannerEl) {
          this.offlineBannerEl.classList.remove('is-claiming');
          this.offlineBannerEl.classList.add('hidden');
        }
        return;
      }

      const nestBonus = 1 + this.getNestLevel() * 0.25;
      const speciesBonus = 1 + ((this.profile.unlocked || []).length - 1) * 0.05;
      // elapsedMin is already capped at 8 hours of storage
      const cocoons = Math.floor((elapsedMin / OFFLINE_MIN_PER_COCOON) * nestBonus * speciesBonus);
      const chitin = cocoons * OFFLINE_CHITIN_PER_COCOON;
      if (cocoons < 1 || chitin <= 0) {
        this.pendingOfflineCocoons = 0;
        this.pendingOfflineChitin = 0;
        if (this.offlineBannerEl) {
          this.offlineBannerEl.classList.remove('is-claiming');
          this.offlineBannerEl.classList.add('hidden');
        }
        return;
      }

      this.pendingOfflineCocoons = cocoons;
      this.pendingOfflineChitin = chitin;

      if (this.offlineBannerEl && this.offlineTitleEl) {
        this.offlineTitleEl.textContent = t('home_offline_short', { chitin: formatSpaceNum(chitin) });
        const adBtn = document.getElementById('btnClaimOfflineAd');
        if (adBtn) {
          adBtn.classList.toggle('hidden', !this.rewardedAvailable());
          adBtn.disabled = false;
        }
        this.offlineBannerEl.classList.remove('is-claiming');
        this.offlineBannerEl.classList.remove('hidden');
      }
    }

    async claimOfflineCatchWithAd() {
      if (this.pendingOfflineChitin <= 0) return;
      const btn = document.getElementById('btnClaimOfflineAd');
      if (btn) btn.disabled = true;
      const watched = await this.showRewardedAd();
      if (btn) btn.disabled = false;
      if (watched) this.claimOfflineCatch(2);
    }

    claimOfflineCatch(mult = 1) {
      if (this.pendingOfflineChitin <= 0) return;
      this.sfx.haptic('success');
      const earned = this.pendingOfflineChitin * mult;
      this.profile.chitin = (this.profile.chitin || 0) + earned;
      this.pendingOfflineChitin = 0;
      this.pendingOfflineCocoons = 0;
      this.saveProfile();
      if (this.offlineBannerEl) {
        this.offlineBannerEl.classList.add('is-claiming');
        setTimeout(() => {
          if (this.offlineBannerEl && this.pendingOfflineChitin <= 0) {
            this.offlineBannerEl.classList.add('hidden');
            this.offlineBannerEl.classList.remove('is-claiming');
          }
        }, 260);
      }
      this.updateMetaUI();
      this.sfx.playReward();
      this.showHint(t('offline_claimed_hint', { earned }), undefined, true);
    }

    upgradeNest() {
      const lvl = this.getNestLevel();
      const cost = this.getNestCost();
      if (!Number.isFinite(cost)) {
        this.sfx.haptic('light');
        return;
      }
      if ((this.profile.chitin || 0) < cost) {
        this.sfx.haptic('light');
        this.showHint(t('home_nest_need_hint', { cost, next: lvl + 1 }), undefined, true);
        return;
      }
      this.sfx.haptic('success');
      this.profile.chitin -= cost;
      this.profile.nestLevel = lvl + 1;
      this.saveProfile();
      this.updateMetaUI();
      this.sfx.playReward();
      this.showHint(t('nest_upgraded_hint', { lvl: this.profile.nestLevel }));
    }

    isCampaignLevelUnlocked(lvlId) {
      if (lvlId <= 1) return true;
      const done = this.profile.campaignDone || [];
      return done.includes(lvlId) || done.includes(lvlId - 1);
    }

    getCampaignFrontierId() {
      const done = this.profile.campaignDone || [];
      const next = CAMPAIGN_LEVELS.find((l) => !done.includes(l.id));
      return next ? next.id : CAMPAIGN_LEVELS[CAMPAIGN_LEVELS.length - 1].id;
    }

    getLevelStars(lvlId) {
      const st = (this.profile.campaignStars || {})[lvlId];
      if (st) return Math.max(1, Math.min(3, Number(st) || 1));
      return (this.profile.campaignDone || []).includes(lvlId) ? 1 : 0;
    }

    openCampaignModal(chapterId) {
      this.overlayEl.classList.add('hidden');
      this.victoryOverlayEl.classList.add('hidden');
      this.campaignOverlayEl.classList.remove('hidden');
      const ch = chapterId || chapterOfLevel(this.getCampaignFrontierId());
      this.renderCampaignChapter(ch, false);
    }

    renderCampaignChapter(chapterId, animate = true) {
      const chapter = CAMPAIGN_CHAPTERS[Math.min(CAMPAIGN_CHAPTERS.length, Math.max(1, chapterId)) - 1];
      this.campaignChapterId = chapter.id;
      const levels = chapter.levels;
      const done = this.profile.campaignDone || [];
      const frontierId = this.getCampaignFrontierId();

      if (this.campaignProgressPillEl) {
        const got = levels.reduce((sum, l) => sum + this.getLevelStars(l.id), 0);
        this.campaignProgressPillEl.textContent = `${got} / ${levels.length * 3} ⭐`;
      }
      const badge = document.getElementById('campaignBadge');
      if (badge) badge.textContent = t('campaign_chapter_badge', { n: chapter.id, total: CAMPAIGN_CHAPTERS.length });
      const titleEl = document.getElementById('campaignTitle');
      if (titleEl) titleEl.textContent = chapter.title;
      const subEl = document.getElementById('campaignSubtitle');
      if (subEl) subEl.textContent = chapter.subtitle;

      const prevBtn = document.getElementById('btnChapterPrev');
      const nextBtn = document.getElementById('btnChapterNext');
      if (prevBtn) prevBtn.disabled = chapter.id <= 1;
      if (nextBtn) nextBtn.disabled = chapter.id >= CAMPAIGN_CHAPTERS.length;
      const dots = document.getElementById('campaignChapterDots');
      if (dots) {
        dots.innerHTML = CAMPAIGN_CHAPTERS.map((c) => {
          const open = !c.comingSoon && this.isCampaignLevelUnlocked(c.levels[0].id);
          return `<button type="button" class="chapter-dot${c.id === chapter.id ? ' active' : ''}${open ? '' : ' locked'}" data-chapter="${c.id}" aria-label="${escapeHtml(t('campaign_chapter_badge', { n: c.id, total: CAMPAIGN_CHAPTERS.length }))}"></button>`;
        }).join('');
      }
      if (animate && this.campaignWebMapEl) {
        this.campaignWebMapEl.classList.remove('chapter-swap');
        void this.campaignWebMapEl.offsetWidth;
        this.campaignWebMapEl.classList.add('chapter-swap');
      }
      if (this.campaignWebMapEl) this.campaignWebMapEl.classList.toggle('coming-soon', chapter.comingSoon);
      if (chapter.comingSoon) {
        if (this.campaignProgressPillEl) this.campaignProgressPillEl.textContent = '…';
        if (this.campaignWebNodesEl) {
          this.campaignWebNodesEl.innerHTML = `<div class="coming-soon-card"><span class="coming-soon-icon">🕸️</span><strong>${escapeHtml(t('chapter_soon_badge'))}</strong></div>`;
        }
        if (this.campaignSpiderTokenEl) this.campaignSpiderTokenEl.style.opacity = '0';
        if (this.campaignDetailEl) {
          this.campaignDetailEl.innerHTML = `<div class="campaign-detail-goal">${escapeHtml(t('chapter_soon_detail'))}</div>`;
        }
        if (this.btnPlaySelectedLevel) {
          this.btnPlaySelectedLevel.disabled = true;
          this.btnPlaySelectedLevel.textContent = t('chapter_soon_badge');
        }
        this.selectedCampaignLevelId = null;
      }

      // Render SVG spider web background + glowing progression silk path
      const cx = CAMPAIGN_WEB_CENTER.x;
      const cy = CAMPAIGN_WEB_CENTER.y;
      const svgParts = [];

      // 8 radial anchor spokes from center to edges
      const spokeCount = 8;
      for (let i = 0; i < spokeCount; i++) {
        const ang = (i * Math.PI * 2) / spokeCount + Math.PI / 8;
        const ex = cx + Math.cos(ang) * 235;
        const ey = cy + Math.sin(ang) * 215;
        svgParts.push(`<line class="web-spoke" x1="${cx}" y1="${cy}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" />`);
      }

      // Concentric web rings (polygons with slight sagging curves)
      const ringScales = [0.28, 0.56, 0.84, 1.12];
      ringScales.forEach((sc) => {
        const pts = [];
        for (let i = 0; i < spokeCount; i++) {
          const ang = (i * Math.PI * 2) / spokeCount + Math.PI / 8;
          pts.push({
            x: cx + Math.cos(ang) * 150 * sc,
            y: cy + Math.sin(ang) * 130 * sc
          });
        }
        let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
        for (let i = 0; i < pts.length; i++) {
          const p1 = pts[i];
          const p2 = pts[(i + 1) % pts.length];
          const mx = (p1.x + p2.x) * 0.5;
          const my = (p1.y + p2.y) * 0.5;
          // Sag gently toward the center like a real orb web
          const qx = mx + (cx - mx) * 0.14;
          const qy = my + (cy - my) * 0.14;
          d += ` Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
        }
        svgParts.push(`<path class="web-ring" d="${d}" />`);
      });

      // Progression silk strands connecting level i -> i + 1
      for (let i = 0; i < levels.length - 1; i++) {
        const a = levels[i];
        const b = levels[i + 1];
        const p1 = campaignNodePos(a.id);
        const p2 = campaignNodePos(b.id);
        if (!p1 || !p2) continue;

        const mx = (p1.x + p2.x) * 0.5;
        const my = (p1.y + p2.y) * 0.5;
        const qx = mx + (cx - mx) * 0.16;
        const qy = my + (cy - my) * 0.16;

        const aDone = done.includes(a.id);
        const bDone = done.includes(b.id);
        let cls = 'web-path-locked';
        if (aDone && bDone) cls = 'web-path-done';
        else if (aDone && b.id === frontierId) cls = 'web-path-active';

        svgParts.push(`<path class="${cls}" d="M ${p1.x} ${p1.y} Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${p2.x} ${p2.y}" />`);

        // Tiny glowing dew drop at midpoint of each silk strand
        const dx = 0.25 * p1.x + 0.5 * qx + 0.25 * p2.x;
        const dy = 0.25 * p1.y + 0.5 * qy + 0.25 * p2.y;
        svgParts.push(`<circle class="web-dew" cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="${aDone ? 2.4 : 1.5}" />`);
      }

      if (this.campaignWebSvgEl) {
        this.campaignWebSvgEl.innerHTML = svgParts.join('');
      }

      // Render interactive level nodes on the spider web
      if (this.campaignWebNodesEl && !chapter.comingSoon) {
        this.campaignWebNodesEl.innerHTML = '';
        levels.forEach((lvl) => {
          const pos = campaignNodePos(lvl.id);
          if (!pos) return;
          const isDone = done.includes(lvl.id);
          const unlocked = this.isCampaignLevelUnlocked(lvl.id);
          const isCurrent = lvl.id === frontierId;

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.dataset.levelId = String(lvl.id);
          btn.className = [
            'web-node',
            `biome-${lvl.biome}`,
            isDone ? 'done' : '',
            isCurrent ? 'current' : '',
            !unlocked ? 'locked' : '',
            lvl.bossLevel ? 'boss' : ''
          ].filter(Boolean).join(' ');

          btn.style.left = `${(pos.x / 340) * 100}%`;
          btn.style.top = `${(pos.y / 300) * 100}%`;
          btn.title = t('campaign_lvl_title_attr', { id: lvl.id, title: lvl.title });
          btn.innerHTML = `
            <span>${!unlocked ? '🔒' : lvl.bossLevel ? '👑' : lvl.id}</span>
            ${isDone ? `<span data-no-icons class="web-node-stars stars-${this.getLevelStars(lvl.id)}">${starsText(this.getLevelStars(lvl.id))}</span>` : ''}
            <span class="web-node-tag">${lvl.id}. ${escapeHtml(lvl.title.split(' ')[0])}</span>
          `;

          btn.addEventListener('click', () => {
            if (this.suppressNodeClick) return;
            if (this.selectedCampaignLevelId === lvl.id && unlocked) {
              this.startCampaignLevel(lvl);
              return;
            }
            this.selectCampaignNode(lvl.id, true);
          });

          this.campaignWebNodesEl.appendChild(btn);
        });
      }

      // Render player's currently selected spider avatar on the web
      if (this.campaignSpiderTokenEl) {
        const spKey = `sp_${this.speciesId || 'orb'}`;
        const spSrc = ART_FILES[spKey] || ART_FILES.sp_orb;
        this.campaignSpiderTokenEl.innerHTML = `<img src="${spSrc}" alt="" />`;
      }

      if (chapter.comingSoon) return;
      const firstOpen = chapterOfLevel(frontierId) === chapter.id ? frontierId : levels[0].id;
      this.selectCampaignNode(firstOpen, false);
    }

    changeCampaignChapter(delta) {
      const next = (this.campaignChapterId || 1) + delta;
      if (next < 1 || next > CAMPAIGN_CHAPTERS.length || delta === 0) return;
      this.sfx.haptic('light');
      this.renderCampaignChapter(next, true);
    }

    selectCampaignNode(lvlId, animateSpider = true) {
      const lvl = CAMPAIGN_LEVELS.find((l) => l.id === lvlId) || CAMPAIGN_LEVELS[0];
      if (!lvl) return;

      this.selectedCampaignLevelId = lvl.id;
      const done = this.profile.campaignDone || [];
      const isDone = done.includes(lvl.id);
      const unlocked = this.isCampaignLevelUnlocked(lvl.id);
      const biome = BIOMES[lvl.biome] || BIOMES.garden;

      if (animateSpider) {
        this.sfx.haptic('light');
      }

      if (this.campaignWebNodesEl) {
        this.campaignWebNodesEl.querySelectorAll('.web-node').forEach((node) => {
          node.classList.toggle('selected', Number(node.dataset.levelId) === lvl.id);
        });
      }

      // Move spider avatar along the web to unlocked nodes (or stay on frontier if locked)
      let spiderTargetId = unlocked ? lvl.id : this.getCampaignFrontierId();
      if (chapterOfLevel(spiderTargetId) !== chapterOfLevel(lvl.id)) spiderTargetId = null;
      if (this.campaignSpiderTokenEl) this.campaignSpiderTokenEl.style.opacity = spiderTargetId ? '' : '0';
      if (spiderTargetId) this.positionCampaignSpider(spiderTargetId, animateSpider);

      if (this.campaignDetailEl) {
        const statusLabel = isDone
          ? t('campaign_status_done')
          : unlocked
            ? t('campaign_status_open')
            : t('campaign_status_locked');
        const rewardVal = isDone ? Math.round(lvl.reward * 0.4) : lvl.reward;
        this.campaignDetailEl.innerHTML = `
          <div class="campaign-detail-top">
            <span class="lvl-biome">${escapeHtml(t('campaign_lvl_short', { id: lvl.id }))} · ${escapeHtml(biome.name)} · ${escapeHtml(statusLabel)}</span>
            <span class="campaign-detail-reward">+${rewardVal} ${CHITIN_ICON}</span>
          </div>
          <div class="campaign-detail-title">${lvl.bossLevel ? '👑 ' : ''}${escapeHtml(lvl.title)}</div>
          <div class="campaign-detail-goal">${escapeHtml(lvl.goal)}</div>
          ${unlocked ? `<div class="campaign-detail-stars" data-no-icons><span class="stars-row">${starsText(this.getLevelStars(lvl.id))}</span> ${escapeHtml(t('campaign_stars_rule'))}</div>` : ''}
          ${!unlocked ? `<div class="campaign-detail-locked-note">${escapeHtml(t('campaign_locked_note', { prev: lvl.id - 1 }))}</div>` : ''}
        `;
      }

      if (this.btnPlaySelectedLevel) {
        this.btnPlaySelectedLevel.disabled = !unlocked;
        this.btnPlaySelectedLevel.textContent = !unlocked
          ? t('campaign_btn_locked', { id: lvl.id })
          : isDone
            ? t('campaign_btn_replay', { id: lvl.id })
            : t('campaign_btn_play', { id: lvl.id });
      }
    }

    positionCampaignSpider(lvlId, animate = true) {
      const el = this.campaignSpiderTokenEl;
      const pos = campaignNodePos(lvlId);
      if (!el || !pos) return;

      let angleDeg = 0;
      if (this.campaignSpiderPos && animate) {
        const dx = pos.x - this.campaignSpiderPos.x;
        const dy = pos.y - this.campaignSpiderPos.y;
        if (Math.hypot(dx, dy) > 4) {
          angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
        }
      }

      if (!animate) {
        el.style.transition = 'none';
      } else {
        el.style.transition = '';
      }

      el.style.left = `${(pos.x / 340) * 100}%`;
      el.style.top = `${(pos.y / 300) * 100}%`;
      el.style.transform = `translate(-50%, -50%) rotate(${angleDeg.toFixed(1)}deg)`;

      if (!animate) {
        void el.offsetWidth;
        el.style.transition = '';
      }

      this.campaignSpiderPos = { x: pos.x, y: pos.y };
    }

    startCampaignLevel(lvl) {
      this.sfx.ensureContext();
      this.sfx.haptic('medium');
      this.overlayEl.classList.add('hidden');
      this.campaignOverlayEl.classList.add('hidden');
      this.victoryOverlayEl.classList.add('hidden');
      this.gameOverOverlayEl.classList.add('hidden');
      this.campaignLevel = lvl;
      this.resetGame('campaign');
      this.running = true;
      this.pausedForModal = false;
      this.sfx.setBiomeAmbient(this.biomeId);
      this.showHint(t('campaign_start_hint', { id: lvl.id, goal: lvl.goal }), 5);
    }

    checkCampaignVictory() {
      if (this.mode !== 'campaign' || !this.campaignLevel || this.pausedForModal) return;
      const lvl = this.campaignLevel;
      let won = false;

      if (lvl.bossLevel) {
        won = this.activeBoss === null && this.waveCaught >= 1;
      } else if (lvl.targetType) {
        won = this.campaignTypeCount >= lvl.targetCount;
      } else if (lvl.targetCombo) {
        won = this.caught >= lvl.targetCaught && this.campaignPeakCombo >= lvl.targetCombo;
      } else if (lvl.targetCaught) {
        won = this.caught >= lvl.targetCaught;
      }

      if (won) {
        this.triggerCampaignVictory();
      }
    }

    triggerCampaignVictory() {
      const lvl = this.campaignLevel;
      this.running = false;
      this.pausedForModal = true;
      this.pointer.active = false;
      this.sfx.playWin();

      const firstClear = !(this.profile.campaignDone || []).includes(lvl.id);
      const lost = this.campaignHeartsLost || 0;
      const stars = lost === 0 ? 3 : lost === 1 ? 2 : 1;
      const prevStars = this.getLevelStars(lvl.id);
      const newStars = Math.max(0, stars - Math.max(prevStars, 1));
      const reward = (firstClear ? lvl.reward : Math.round(lvl.reward * 0.4)) + newStars * STAR_BONUS_CHITIN;
      if (firstClear) {
        this.profile.campaignDone.push(lvl.id);
      }
      if (lvl.bossLevel) setTimeout(() => this.syncCampaignProgress(), 0);
      if (!this.profile.campaignStars) this.profile.campaignStars = {};
      if (stars > prevStars) this.profile.campaignStars[lvl.id] = stars;
      const starsEl = document.getElementById('victoryStars');
      if (starsEl) {
        starsEl.className = `victory-stars stars-${stars}`;
        starsEl.textContent = starsText(stars);
        starsEl.title = t('campaign_stars_rule');
      }
      this.profile.chitin = (this.profile.chitin || 0) + reward;
      this.countRoundForAd();
      this.saveProfile();
      this.updateMetaUI();

      document.getElementById('victoryLevelBadge').textContent = t('victory_badge', { id: lvl.id });
      const bossSp = lvl.bossLevel && CONTENT.BOSS_SPIDERS.find((b) => b.map === lvl.bossMap);
      document.getElementById('victoryDesc').textContent = lvl.title + ' — ' + lvl.goal
        + (bossSp && firstClear ? ' · ' + t('boss_sp_unlocked_note', { name: SPIDER_SPECIES[bossSp.id].name }) : '');
      document.getElementById('victoryScore').textContent = String(this.score);
      setChitinText(document.getElementById('victoryReward'), `+${reward} 🪲`);
      this.offerAdDouble('btnAdDoubleVictory', reward, () => {
        setChitinText(document.getElementById('victoryReward'), `+${reward * 2} 🪲`);
      });

      const nextLvl = CAMPAIGN_LEVELS.find((l) => l.id === lvl.id + 1);
      const btnNext = document.getElementById('btnNextLevel');
      if (nextLvl) {
        btnNext.style.display = '';
        btnNext.textContent = t('btn_next_level_named', { id: nextLvl.id, title: nextLvl.title });
      } else {
        btnNext.style.display = 'none';
      }

      this.victoryOverlayEl.classList.remove('hidden');
    }

    syncFromTelegramCloud() {
      const tg = this.sfx.tg;
      if (!tg) return;
      this.updateStartSubtitle();
      if (tg.CloudStorage && typeof tg.CloudStorage.getItem === 'function') {
        try {
          tg.CloudStorage.getItem(PROFILE_KEY, (err, val) => {
            if (err || !val) return;
            try {
              const cloud = JSON.parse(val);
              this.profile.bestScore = Math.max(this.profile.bestScore, cloud.bestScore || 0);
              this.profile.totalCaught = Math.max(this.profile.totalCaught, cloud.totalCaught || 0);
              this.profile.totalFireflies = Math.max(this.profile.totalFireflies, cloud.totalFireflies || 0);
              this.profile.maxCombo = Math.max(this.profile.maxCombo, cloud.maxCombo || 0);
              this.profile.bossesDefeated = Math.max(this.profile.bossesDefeated, cloud.bossesDefeated || 0);
              const unlockedSet = new Set([...(this.profile.unlocked || ['orb']), ...(cloud.unlocked || [])]);
              this.profile.unlocked = [...unlockedSet];
              this.bestScore = this.profile.bestScore;
              if (this.bestScore > 0 && this.bestScoreStartEl && this.bestScorePillEl) {
                this.bestScoreStartEl.textContent = formatSpaceNum(this.bestScore);
                this.bestScorePillEl.classList.remove('hidden');
              }
              this.renderSpiderPicker();
              this.updateMetaUI();
            } catch (_) {}
          });
        } catch (_) {}
      }
    }

    isHttpOrigin() {
      return window.location.protocol === 'http:' || window.location.protocol === 'https:';
    }

    getGuestId() {
      const key = 'webweaver_guest_id_v1';
      try {
        let id = localStorage.getItem(key);
        if (!id) {
          id = 'guest-' + Math.random().toString(36).slice(2, 10);
          localStorage.setItem(key, id);
        }
        return id;
      } catch (_) {
        return 'guest-local';
      }
    }

    async submitScoreToServer() {
      if (!this.isHttpOrigin() || this.score <= 0) return;
      const tg = this.sfx.tg;
      const payload = {
        score: this.score,
        wave: this.wave,
        caught: this.caught,
        species: this.speciesId,
        mode: this.mode,
        initData: tg && tg.initData ? tg.initData : '',
        guestId: this.getGuestId(),
        playerName:
          tg && tg.initDataUnsafe && tg.initDataUnsafe.user
            ? tg.initDataUnsafe.user.first_name
            : t('lb_local_spider')
      };
      try {
        await fetch('/api/score', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      } catch (_) {}
    }

    async openLeaderboardModal(scope = null) {
      if (scope) this.lbScope = scope;
      this.pausedForModal = true;
      this.leaderboardOverlayEl.classList.remove('hidden');
      this.leaderboardListEl.innerHTML = '';

      // Update active tab UI
      document.querySelectorAll('.lb-tab').forEach((tab) => {
        tab.classList.toggle('active', tab.dataset.scope === this.lbScope);
      });

      const weekKey = getIsoWeekKey();
      const dateKey = getDateKey();
      if (this.lbPeriodBadgeEl) {
        if (this.lbScope === 'daily') {
          this.lbPeriodBadgeEl.textContent = t('lb_badge_daily', { key: dateKey });
        } else if (this.lbScope === 'allTime') {
          this.lbPeriodBadgeEl.textContent = t('lb_badge_alltime');
        } else {
          this.lbPeriodBadgeEl.textContent = t('lb_badge_weekly', { key: weekKey });
        }
      }

      if (!this.isHttpOrigin()) {
        const localScore =
          this.lbScope === 'daily'
            ? (this.profile.dailyBest[dateKey] || 0)
            : this.lbScope === 'allTime'
              ? this.bestScore
              : (this.profile.weeklyBest[weekKey] || 0);
        this.leaderboardStatusEl.textContent = t('lb_local_mode');
        this.renderLeaderboardRows(
          localScore > 0
            ? [{ name: t('lb_your_best'), score: localScore, wave: this.wave, species: this.speciesId }]
            : []
        );
        if (localScore === 0) {
          this.leaderboardStatusEl.textContent = t('lb_local_empty');
        }
        return;
      }

      this.leaderboardStatusEl.textContent = t('lb_loading');
      try {
        const res = await fetch(
          `/api/leaderboard?scope=${encodeURIComponent(this.lbScope)}&weekKey=${encodeURIComponent(weekKey)}&dateKey=${encodeURIComponent(dateKey)}`
        );
        const data = await res.json();
        if (data && data.ok && Array.isArray(data.leaderboard)) {
          if (data.leaderboard.length === 0) {
            this.leaderboardStatusEl.textContent = t('lb_empty');
          } else {
            this.leaderboardStatusEl.textContent = t('lb_top_count', { count: data.leaderboard.length });
            this.renderLeaderboardRows(data.leaderboard);
          }
        } else {
          this.leaderboardStatusEl.textContent = t('lb_error_load');
        }
      } catch (_) {
        this.leaderboardStatusEl.textContent = t('lb_error_server');
      }
    }

    renderLeaderboardRows(rows) {
      this.leaderboardListEl.innerHTML = '';
      rows.forEach((row, idx) => {
        const spec = SPIDER_SPECIES[row.species] || SPIDER_SPECIES.orb;
        const el = document.createElement('div');
        el.className = 'lb-row' + (idx === 0 ? ' top-1' : '');
        const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : String(idx + 1);
        el.innerHTML = `
          <span class="lb-rank">${medal}</span>
          <div class="lb-player">
            <span class="lb-name">${escapeHtml(row.name || t('lb_player_fallback'))}</span>
            <span class="lb-meta">${escapeHtml(t('lb_row_meta', { species: spec.shortName, wave: row.wave || 1 }))}</span>
          </div>
          <span class="lb-score">${row.score || 0}</span>
        `;
        this.leaderboardListEl.appendChild(el);
      });
    }

    saveBestScore(val) {
      const weekKey = getIsoWeekKey();
      const dateKey = getDateKey();
      let changed = false;

      if (this.mode === 'daily') {
        if (val > (this.profile.dailyBest[dateKey] || 0)) {
          this.profile.dailyBest[dateKey] = val;
          changed = true;
        }
      } else {
        if (val > (this.profile.weeklyBest[weekKey] || 0)) {
          this.profile.weeklyBest[weekKey] = val;
          changed = true;
        }
      }

      if (val > this.bestScore) {
        this.bestScore = val;
        this.profile.bestScore = val;
        changed = true;
      }

      if (changed) {
        this.saveProfile();
        this.updateDailyButtonMeta();
        this.checkAchievements();
      }
    }

    updateDailyButtonMeta() {
      if (!this.dailyMetaEl) return;
      this.dailyInfo = getDailyChallengeInfo();
      const shortKey = 'mod_short_' + this.dailyInfo.modifier.id;
      this.dailyMetaEl.textContent = t('home_daily_tag', { mod: t(shortKey) });
    }

    checkAchievements() {
      let changed = false;
      for (const id of SPECIES_ORDER) {
        if (this.profile.unlocked.includes(id)) continue;
        const spec = SPIDER_SPECIES[id];
        if (spec && spec.isUnlocked(this.profile)) {
          this.profile.unlocked.push(id);
          changed = true;
          this.showAchievementToast(spec.name);
        }
      }
      if (changed) {
        this.saveProfile();
        this.renderSpiderPicker();
      }
    }

    showAchievementToast(speciesName) {
      this.achieveNameEl.textContent = speciesName;
      this.achieveToastEl.classList.remove('hidden');
      this.achieveTimer = 3.8;
      this.sfx.playWaveClear();
    }

    /** Spider card (start screen and the spiders screen). */
    makeSpiderCard(id, onPick) {
      const spec = SPIDER_SPECIES[id];
      const unlocked = this.isSpeciesUnlocked(id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'spider-card' + (this.speciesId === id ? ' active' : '') + (!unlocked ? ' locked' : '') + (spec.bossSpider ? ' boss-spider' : '') + (spec.bossSpider && !unlocked && isMapCleared(this.profile, spec.map) ? ' buyable' : '');
      btn.dataset.species = id;
      btn.innerHTML = `
          ${!unlocked ? '<span class="sp-lock">🔒</span>' : ''}
          <span class="sp-dot ${spec.dotClass}"${spiderDotStyle(id)}></span>
          <span class="sp-title">${spec.shortName}</span>
          <span class="sp-perk">${spec.perk}</span>
        `;
      btn.addEventListener('click', () => {
        this.sfx.haptic('light');
        if (unlocked) {
          this.speciesId = id;
          this.saveSelectedSpecies();
          if (!this.running) this.resetGame();
        }
        onPick(id, unlocked);
      });
      return btn;
    }

    saveSelectedSpecies() {
      try { localStorage.setItem('silkbound_species_v1', this.speciesId); } catch (_) {}
    }

    renderSpiderPicker() {
      // Achievements earned meanwhile are recorded as unlocked
      SPECIES_ORDER.forEach((id) => {
        if (!this.profile.unlocked.includes(id) && SPIDER_SPECIES[id].isUnlocked(this.profile)) this.profile.unlocked.push(id);
      });

      const spec = this.getSpecies();
      const all = [...SPECIES_ORDER, ...BOSS_SPECIES];
      const owned = all.filter((id) => this.isSpeciesUnlocked(id)).length;

      if (this.activeSpiderDotEl) {
        this.activeSpiderDotEl.className = `sp-dot ${spec.dotClass}`;
        const spriteFile = SPIDER_SPRITE_FILES[spec.id];
        this.activeSpiderDotEl.style.backgroundImage = spriteFile ? `url('${spriteFile}')` : '';
      }
      if (this.activeSpiderNameEl) {
        this.activeSpiderNameEl.textContent = spec.name;
      }
      if (this.activeSpiderPerkEl) {
        this.activeSpiderPerkEl.textContent = spec.perk;
      }
      if (this.activeSpiderCountEl) {
        this.activeSpiderCountEl.textContent = `${owned}/${all.length} ›`;
      }
    }

    openSpidersModal() {
      this.spidersOverlayEl.classList.remove('hidden');
      this.renderSpidersScreen(this.speciesId);
      this.updateBackButton();
    }

    closeSpidersModal() {
      this.spidersOverlayEl.classList.add('hidden');
      this.renderSpiderPicker();
      this.updateBackButton();
    }

    renderSpidersScreen(focusId) {
      const list = document.getElementById('spidersList');
      if (!list) return;
      list.innerHTML = '';
      const section = (title, ids, cls) => {
        const h = document.createElement('div');
        h.className = 'shop-section-title';
        h.textContent = title;
        list.appendChild(h);
        const grid = document.createElement('div');
        grid.className = 'spider-grid ' + (cls || '');
        ids.forEach((id) => grid.appendChild(this.makeSpiderCard(id, (pid) => this.renderSpidersScreen(pid))));
        list.appendChild(grid);
      };
      section(t('spiders_sec_basic'), MAIN_SPECIES);
      section(t('spiders_sec_achieve'), EXTRA_SPECIES);
      section(t('spiders_sec_boss'), BOSS_SPECIES, 'boss-grid');
      const id = focusId && SPIDER_SPECIES[focusId] ? focusId : this.speciesId;
      list.querySelectorAll('.spider-card').forEach((c) => c.classList.toggle('focused', c.dataset.species === id));
      this.updateSpeciesDetail(id, this.isSpeciesUnlocked(id), document.getElementById('spidersDetail'));
    }

    updateSpeciesDetail(id, isUnlocked, targetEl) {
      const el = targetEl || this.speciesDetailEl;
      if (!el) return;
      const spec = SPIDER_SPECIES[id] || SPIDER_SPECIES.orb;
      const reqHtml = !isUnlocked
        ? `<span class="species-req">🔒 ${spec.progressText(this.profile)}</span>`
        : `<span class="species-req" style="color:#9ef0ff">✓ ${spec.isUnlocked(this.profile) ? spec.progressText(this.profile) : t('sp_owned')}</span>`;
      let buyHtml = '';
      if (!isUnlocked && spec.bossSpider) {
        const starProd = this.starCatalog && this.starCatalog[`spider_${spec.id}`];
        const cleared = isMapCleared(this.profile, spec.map);
        buyHtml = `<span class="species-buy">
          <button type="button" class="species-buy-btn stars-price" data-buy="stars"${cleared ? '' : ' disabled'}>${starProd ? starProd.stars : spec.starsPrice} ⭐</button>
        </span>`;
      } else if (!isUnlocked && SPIDER_CHITIN_PRICES[spec.id]) {
        const starProd = this.starsAvailable() && this.starCatalog && this.starCatalog[`spider_${spec.id}`];
        buyHtml = `<span class="species-buy">
          <button type="button" class="species-buy-btn" data-buy="chitin">${SPIDER_CHITIN_PRICES[spec.id]} ${CHITIN_ICON}</button>
          ${starProd ? `<button type="button" class="species-buy-btn stars-price" data-buy="stars">${starProd.stars} ⭐</button>` : ''}
        </span>`;
      }
      el.innerHTML = `<strong>${spec.name}:</strong> ${spec.description}<span class="species-req-row">${reqHtml}${buyHtml}</span>`;
      el.querySelectorAll('[data-buy]').forEach((b) => {
        b.addEventListener('click', () => {
          if (b.dataset.buy === 'chitin') this.buySpiderWithChitin(spec.id);
          else if (!this.starsAvailable()) this.showHint(t('shop_stars_tg_only'));
          else this.buyWithStars(`spider_${spec.id}`);
        });
      });
    }

    getSpecies() {
      return SPIDER_SPECIES[this.speciesId] || SPIDER_SPECIES.orb;
    }

    /** Difficulty level: the wave in Endless; in Daily/Campaign (few waves) it grows with catches. */
    getPaceLevel() {
      if (this.mode === 'endless' || this.mode === 'classic' || !this.mode) return this.wave;
      const bonus = this.mode === 'campaign' && this.campaignLevel ? (this.campaignLevel.paceBonus || 0) : 0;
      return Math.max(this.wave, 1 + Math.floor(this.caught / 3)) + bonus;
    }

    /** Insect speed multiplier: gentle start, +5%/level to level 10, then +2%/level, up to x1.9. */
    getWaveSpeedMult(waveNum = this.getPaceLevel()) {
      const w = Math.max(1, waveNum);
      const early = 0.92 + Math.min(9, w - 1) * 0.05;
      const late = Math.max(0, w - 10) * 0.02;
      return Math.min(1.9, early + late);
    }

    isBossWave(waveNum = this.wave) {
      return waveNum % 5 === 0;
    }

    computeWaveTarget(waveNum) {
      if (this.isBossWave(waveNum)) return 1;
      return 5 + (waveNum - 1) * 2;
    }

    bindUI() {
      // Apply initial localization & subscribe to language changes
      if (global.I18n) {
        global.I18n.applyDOM();
        global.I18n.onChange(() => this.onLanguageChanged());
      }
      this.updateLangButton();
      this.updateStartSubtitle();

      // Language switcher modal
      const btnLang = document.getElementById('btnLang');
      if (btnLang) {
        btnLang.addEventListener('click', () => {
          this.sfx.haptic('light');
          this.openLangModal(false);
        });
      }
      const btnCloseLang = document.getElementById('btnCloseLang');
      if (btnCloseLang) {
        btnCloseLang.addEventListener('click', () => {
          this.langOverlayEl.classList.add('hidden');
          if (this.langReturnToSettings) {
            this.langReturnToSettings = false;
            this.openSettingsModal(this.settingsOpenedFromStart);
          } else {
            this.overlayEl.classList.remove('hidden');
          }
        });
      }

      // Settings modal (Start screen & Bottom HUD)
      const btnSettingsStart = document.getElementById('btnSettingsStart');
      if (btnSettingsStart) {
        btnSettingsStart.addEventListener('click', () => {
          this.sfx.haptic('light');
          this.openSettingsModal(true);
        });
      }
      const btnSettingsHud = document.getElementById('btnPauseSettings');
      if (btnSettingsHud) {
        btnSettingsHud.addEventListener('click', () => {
          this.returnToPause = true;
          this.pauseOverlayEl.classList.add('hidden');
          this.sfx.haptic('light');
          this.openSettingsModal(false);
        });
      }
      const btnCloseSettings = document.getElementById('btnCloseSettings');
      if (btnCloseSettings) {
        btnCloseSettings.addEventListener('click', () => {
          this.sfx.haptic('light');
          this.closeSettingsModal();
          this.reopenPauseIfNeeded();
        });
      }
      const btnSettingsLang = document.getElementById('btnSettingsLang');
      if (btnSettingsLang) {
        btnSettingsLang.addEventListener('click', () => {
          this.sfx.haptic('light');
          this.openLangModal(true);
        });
      }
      if (this.toggleSfxEl) {
        this.toggleSfxEl.addEventListener('change', () => {
          this.sfx.setSfxEnabled(this.toggleSfxEl.checked);
          this.syncVolumeSliders();
          if (this.toggleSfxEl.checked) this.sfx.playWeave(120);
        });
      }
      if (this.toggleMusicEl) {
        this.toggleMusicEl.addEventListener('change', () => {
          this.sfx.setMusicEnabled(this.toggleMusicEl.checked);
          this.sfx.haptic('light');
          this.syncVolumeSliders();
        });
      }
      if (this.volMusicEl) {
        this.volMusicEl.addEventListener('input', () => {
          this.sfx.setMusicVolume(this.volMusicEl.value / 100);
          this.syncVolumeSliders();
        });
      }
      if (this.volSfxEl) {
        this.volSfxEl.addEventListener('input', () => {
          this.sfx.setSfxVolume(this.volSfxEl.value / 100);
          this.syncVolumeSliders();
        });
        // preview the new level once the finger is lifted
        this.volSfxEl.addEventListener('change', () => this.sfx.playCocoon(3));
      }
      if (this.toggleAmbientEl) {
        this.toggleAmbientEl.addEventListener('change', () => {
          this.sfx.setAmbientEnabled(this.toggleAmbientEl.checked);
          this.sfx.haptic('light');
        });
      }
      if (this.toggleHapticEl) {
        this.toggleHapticEl.addEventListener('change', () => {
          this.sfx.setHapticEnabled(this.toggleHapticEl.checked);
          if (this.toggleHapticEl.checked) this.sfx.haptic('medium');
        });
      }
      const btnCopyRef = document.getElementById('btnCopyRef');
      if (btnCopyRef) {
        btnCopyRef.addEventListener('click', () => this.copyReferralLink());
      }
      const btnShareRef = document.getElementById('btnShareRef');
      if (btnShareRef) {
        btnShareRef.addEventListener('click', () => this.inviteFriend());
      }
      const btnInvite = document.getElementById('btnInvite');
      if (btnInvite) {
        btnInvite.addEventListener('click', () => this.inviteFriend());
      }

      // Show saved best score on start screen
      if (this.bestScore > 0 && this.bestScoreStartEl && this.bestScorePillEl) {
        this.bestScoreStartEl.textContent = formatSpaceNum(this.bestScore);
        this.bestScorePillEl.classList.remove('hidden');
      }

      // Render active spider banner, offline catch & sync Telegram CloudStorage
      this.renderSpiderPicker();
      this.updateDailyButtonMeta();
      this.updateMetaUI();
      this.computeOfflineCatch();
      this.syncFromTelegramCloud();
      this.syncReferralBonus();
      this.syncCampaignProgress();
      this.loadStarCatalog().then(() => this.syncStarPurchases());

      // Active spider selector banner -> Spiders & Achievements modal
      if (this.activeSpiderBannerEl) {
        this.activeSpiderBannerEl.addEventListener('click', () => {
          this.sfx.haptic('light');
          this.openSpidersModal();
        });
      }

      // Offline claim & Nest upgrade
      document.getElementById('btnClaimOffline').addEventListener('click', () => this.claimOfflineCatch());
      document.getElementById('btnClaimOfflineAd').addEventListener('click', () => this.claimOfflineCatchWithAd());
      this.nestUpgradeBtn.addEventListener('click', () => this.upgradeNest());

      // Campaign primary CTA card (direct launch of current round) & Maps button
      const launchCurrentCampaignRound = () => {
        const frontierId = this.getCampaignFrontierId();
        const lvl = CAMPAIGN_LEVELS.find((l) => l.id === frontierId) || CAMPAIGN_LEVELS[0];
        if (lvl) this.startCampaignLevel(lvl);
      };
      if (this.campaignCardEl) {
        this.campaignCardEl.addEventListener('click', () => launchCurrentCampaignRound());
        this.campaignCardEl.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            launchCurrentCampaignRound();
          }
        });
      }
      if (this.btnCampaignMapsEl) {
        this.btnCampaignMapsEl.addEventListener('click', (e) => {
          e.stopPropagation();
          this.sfx.haptic('light');
          this.openCampaignModal();
        });
      }
      const legacyBtnCampaign = document.getElementById('btnCampaign');
      if (legacyBtnCampaign) {
        legacyBtnCampaign.addEventListener('click', () => {
          this.sfx.haptic('light');
          this.openCampaignModal();
        });
      }
      document.getElementById('btnCloseCampaign').addEventListener('click', () => {
        this.campaignOverlayEl.classList.add('hidden');
        this.overlayEl.classList.remove('hidden');
      });
      if (this.btnPlaySelectedLevel) {
        this.btnPlaySelectedLevel.addEventListener('click', () => {
          const lvl = CAMPAIGN_LEVELS.find((l) => l.id === this.selectedCampaignLevelId);
          if (lvl && this.isCampaignLevelUnlocked(lvl.id)) {
            this.startCampaignLevel(lvl);
          }
        });
      }
      document.getElementById('btnNextLevel').addEventListener('click', () => {
        const nextLvl = this.campaignLevel
          ? CAMPAIGN_LEVELS.find((l) => l.id === this.campaignLevel.id + 1)
          : null;
        if (nextLvl) this.startCampaignLevel(nextLvl);
      });
      document.getElementById('btnVictoryMenu').addEventListener('click', () => {
        this.openCampaignModal(this.campaignLevel ? chapterOfLevel(this.campaignLevel.id) : undefined);
      });
      const prevCh = document.getElementById('btnChapterPrev');
      const nextCh = document.getElementById('btnChapterNext');
      if (prevCh) prevCh.addEventListener('click', () => this.changeCampaignChapter(-1));
      if (nextCh) nextCh.addEventListener('click', () => this.changeCampaignChapter(1));
      const dotsEl = document.getElementById('campaignChapterDots');
      if (dotsEl) {
        dotsEl.addEventListener('click', (e) => {
          const b = e.target.closest('[data-chapter]');
          if (b) this.changeCampaignChapter(Number(b.dataset.chapter) - (this.campaignChapterId || 1));
        });
      }
      // Horizontal swipe on the map switches chapters
      if (this.campaignWebMapEl) {
        let sx = null;
        let sy = 0;
        this.campaignWebMapEl.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
        this.campaignWebMapEl.addEventListener('pointerup', (e) => {
          if (sx === null) return;
          const dx = e.clientX - sx;
          const dy = e.clientY - sy;
          sx = null;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            this.suppressNodeClick = true;
            setTimeout(() => { this.suppressNodeClick = false; }, 0);
            this.changeCampaignChapter(dx < 0 ? 1 : -1);
          }
        });
        this.campaignWebMapEl.addEventListener('pointercancel', () => { sx = null; });
      }

      window.addEventListener('beforeunload', () => this.saveProfile());

      // Leaderboard buttons & tabs
      const openLb = () => {
        this.sfx.haptic('light');
        this.openLeaderboardModal(this.mode === 'daily' ? 'daily' : 'weekly');
      };
      document.getElementById('btnLeaderboard').addEventListener('click', openLb);
      document.getElementById('btnOpenLeaderboard').addEventListener('click', openLb);
      document.querySelectorAll('.lb-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          this.sfx.haptic('light');
          this.openLeaderboardModal(tab.dataset.scope || 'weekly');
        });
      });
      document.getElementById('btnCloseLeaderboard').addEventListener('click', () => {
        this.leaderboardOverlayEl.classList.add('hidden');
        if (this.gameOverOverlayEl.classList.contains('hidden') && this.upgradeOverlayEl.classList.contains('hidden')) {
          this.pausedForModal = false;
        }
        this.reopenPauseIfNeeded();
      });

      // Tool buttons
      document.querySelectorAll('.tool-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.tool-btn').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.tool = btn.dataset.tool;
          this.sfx.haptic('light');
          if (this.tool === 'elastic') {
            this.showHint(t('hint_tool_elastic'));
          } else if (this.tool === 'cut') {
            this.showHint(t('hint_tool_cut'));
          } else {
            this.showHint(t('hint_tool_sticky'));
          }
        });
      });

      // Shop & Share Card buttons
      document.getElementById('btnShop').addEventListener('click', () => {
        this.sfx.haptic('light');
        this.openShopModal();
      });
      document.getElementById('btnCloseSpiders').addEventListener('click', () => this.closeSpidersModal());
      if (this.spidersOverlayEl) {
        this.spidersOverlayEl.addEventListener('click', (e) => {
          if (e.target === this.spidersOverlayEl) this.closeSpidersModal();
        });
      }
      document.getElementById('btnCloseShop').addEventListener('click', () => {
        this.shopOverlayEl.classList.add('hidden');
        this.overlayEl.classList.remove('hidden');
      });
      document.getElementById('btnSaveCard').addEventListener('click', () => this.exportWebShareCard());

      // Pause / in-game menu
      document.getElementById('btnPause').addEventListener('click', () => {
        this.sfx.haptic('light');
        this.openPauseMenu();
      });
      document.getElementById('btnResume').addEventListener('click', () => {
        this.sfx.haptic('light');
        this.resumeFromPause();
      });
      document.getElementById('btnRestart').addEventListener('click', () => {
        this.sfx.haptic('medium');
        this.restartRun();
      });
      document.getElementById('btnPauseLeaderboard').addEventListener('click', () => {
        this.sfx.haptic('light');
        this.returnToPause = true;
        this.pauseOverlayEl.classList.add('hidden');
        this.openLeaderboardModal(this.mode === 'daily' ? 'daily' : 'weekly');
      });
      document.getElementById('btnMainMenu').addEventListener('click', () => this.goHome());
      document.getElementById('btnGameOverMenu').addEventListener('click', () => this.goHome());

      // Telegram BackButton (also Android system back) + Escape key: one step back
      this.bindBackNavigation();

      // Start Classic button
      document.getElementById('btnStart').addEventListener('click', () => {
        this.sfx.ensureContext();
        this.sfx.haptic('medium');
        this.overlayEl.classList.add('hidden');
        this.resetGame('classic');
        this.running = true;
        this.pausedForModal = false;
        this.sfx.setBiomeAmbient(this.biomeId);
        this.showHint(t('hint_start_classic', { target: this.waveTarget, species: this.getSpecies().name }));
      });

      // Start Daily Challenge button
      document.getElementById('btnDaily').addEventListener('click', () => {
        this.sfx.ensureContext();
        this.sfx.haptic('medium');
        this.overlayEl.classList.add('hidden');
        this.resetGame('daily');
        this.running = true;
        this.pausedForModal = false;
        this.sfx.setBiomeAmbient(this.biomeId);
        this.showHintHtml(t('hint_start_daily', { mod: modifierLabelHtml(this.dailyInfo.modifier) }), 4.5);
      });

      // Play Again button
      document.getElementById('btnPlayAgain').addEventListener('click', () => {
        this.sfx.ensureContext();
        this.sfx.haptic('medium');
        this.gameOverOverlayEl.classList.add('hidden');
        this.pausedForModal = false;
        this.resetGame(this.mode);
        this.running = true;
        this.sfx.setBiomeAmbient(this.biomeId);
        if (this.mode === 'daily') {
          this.showHintHtml(t('hint_retry_daily', { mod: modifierLabelHtml(this.dailyInfo.modifier) }));
        } else {
          this.showHint(t('hint_retry_classic', { target: this.waveTarget }));
        }
      });

      // Share button
      document.getElementById('btnShare').addEventListener('click', () => this.shareResult());

      // Pointer events on canvas + non-passive touch prevention so dragging down never collapses Telegram Mini App
      this.canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
      this.canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
      this.canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e));
      window.addEventListener('pointermove', (e) => this.onPointerMove(e));
      window.addEventListener('pointerup', (e) => this.onPointerUp(e));
      window.addEventListener('pointercancel', (e) => this.onPointerUp(e));
    }

    syncSafeAreaInsets() {
      const tg = this.sfx.tg;
      let top = 0;
      let bottom = 0;

      if (tg) {
        const sysTop = tg.safeAreaInset && Number(tg.safeAreaInset.top) ? Number(tg.safeAreaInset.top) : 0;
        const contentTop = tg.contentSafeAreaInset && Number(tg.contentSafeAreaInset.top) ? Number(tg.contentSafeAreaInset.top) : 0;
        const sysBottom = tg.safeAreaInset && Number(tg.safeAreaInset.bottom) ? Number(tg.safeAreaInset.bottom) : 0;
        const contentBottom = tg.contentSafeAreaInset && Number(tg.contentSafeAreaInset.bottom) ? Number(tg.contentSafeAreaInset.bottom) : 0;

        top = sysTop + contentTop;
        bottom = sysBottom + contentBottom;

        // Fallback for Telegram mobile clients / fullscreen where insets are not reported yet
        const isMobileTg = tg.platform === 'ios' || tg.platform === 'android';
        if (tg.isFullscreen && top < 44) {
          top = isMobileTg ? 86 : 48;
        } else if (isMobileTg && top < 10) {
          top = 12;
        }
        if (isMobileTg && bottom < 18) {
          bottom = 22;
        }
      } else {
        // Non-Telegram mobile browser fallback (phones with gesture bar / notch)
        const isTouchPhone = window.innerWidth < 500 && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
        if (isTouchPhone) {
          top = 8;
          bottom = 18;
        }
      }

      // Also honor CSS env(safe-area-inset-*) if larger than JS values
      const root = document.documentElement;
      const safeTopCss = `max(${Math.round(top)}px, calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top, 0px)) + var(--tg-content-safe-area-inset-top, 0px)))`;
      const safeBottomCss = `max(${Math.round(bottom)}px, calc(var(--tg-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)) + var(--tg-content-safe-area-inset-bottom, 0px)))`;
      // Re-setting identical custom properties restyles every element using them (incl. blurred panels)
      if (root.style.getPropertyValue('--safe-top') !== safeTopCss) root.style.setProperty('--safe-top', safeTopCss);
      if (root.style.getPropertyValue('--safe-bottom') !== safeBottomCss) root.style.setProperty('--safe-bottom', safeBottomCss);

      // Measure actual resolved pixel values for canvas anchors
      const probe = document.createElement('div');
      probe.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;padding-top:var(--safe-top);padding-bottom:var(--safe-bottom);';
      document.body.appendChild(probe);
      const cs = window.getComputedStyle(probe);
      const resolvedTop = parseFloat(cs.paddingTop) || top;
      const resolvedBottom = parseFloat(cs.paddingBottom) || bottom;
      probe.remove();

      const changed = Math.abs(resolvedTop - this.safeTop) > 2 || Math.abs(resolvedBottom - this.safeBottom) > 2;
      this.safeTop = resolvedTop;
      this.safeBottom = resolvedBottom;
      if (changed && !this.running && this.physics && this.physics.nodes.length > 0) {
        this.resetGame(this.mode);
      }
    }

    bindSafeAreaEvents() {
      const tg = this.sfx.tg;
      if (!tg || typeof tg.onEvent !== 'function') return;
      const onAreaUpdate = () => {
        this.syncSafeAreaInsets();
        this.resize();
      };
      try {
        tg.onEvent('safeAreaChanged', onAreaUpdate);
        tg.onEvent('contentSafeAreaChanged', onAreaUpdate);
        tg.onEvent('fullscreenChanged', onAreaUpdate);
        tg.onEvent('viewportChanged', onAreaUpdate);
      } catch (_) {}
    }

    resize() {
      const rect = this.frameEl.getBoundingClientRect();
      const oldW = this.width;
      const oldH = this.height;
      this.width = Math.max(300, Math.round(rect.width));
      this.height = Math.max(480, Math.round(rect.height));

      // Assigning canvas.width/height clears the canvas even with the same value. Telegram fires
      // viewportChanged very often on phones, so only touch the backing store on a real change.
      const pxW = Math.round(this.width * this.dpr);
      const pxH = Math.round(this.height * this.dpr);
      if (this.canvas.width !== pxW || this.canvas.height !== pxH) {
        this.canvas.width = pxW;
        this.canvas.height = pxH;
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      }

      // Re-init if significant layout change before playing
      if (Math.abs(oldW - this.width) > 20 || Math.abs(oldH - this.height) > 20) {
        if (!this.running) {
          this.resetGame();
        }
      }
    }

    initAmbientMotes() {
      this.ambientMotes = [];
      for (let i = 0; i < 24; i++) {
        this.ambientMotes.push({
          x: Math.random() * 440,
          y: Math.random() * 820,
          r: 0.8 + Math.random() * 1.8,
          vx: (Math.random() - 0.5) * 8,
          vy: -4 - Math.random() * 8,
          alpha: 0.12 + Math.random() * 0.28,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    resetGame(mode = 'classic') {
      const sp = this.getSpecies();
      this.mode = mode === 'daily' ? 'daily' : mode === 'campaign' ? 'campaign' : 'classic';
      this.dailyInfo = getDailyChallengeInfo();
      this.dailyTimeLeft = 60;
      this.dailyRng = this.mode === 'daily'
        ? createSeededRng('webweaver-daily-' + this.dailyInfo.dateKey)
        : Math.random;

      const dailyMod = this.mode === 'daily' ? this.dailyInfo.modifier : null;
      const lvl = this.mode === 'campaign' ? this.campaignLevel : null;
      this.biomeId = lvl ? lvl.biome : this.mode === 'daily' ? 'neon' : 'garden';
      this.campaignThreadsUsed = 0;
      this.campaignTypeCount = 0;
      this.campaignPeakCombo = 0;
      this.campaignHeartsLost = 0;
      this.campaignTimeLeft = lvl && lvl.timeLimit ? lvl.timeLimit : 0;

      this.score = 0;
      this.caught = 0;
      this.wave = 1;
      this.waveCaught = 0;
      this.waveTarget = this.computeWaveTarget(1);
      this.maxHearts = sp.baseHearts || 3;
      this.hearts = this.maxHearts;
      this.escapesCounter = 0;
      this.activeBoss = null;
      this.sfx.setBossMusic(false);

      this.maxSilk = 100 + this.getNestLevel() * 10;
      this.silk = this.maxSilk;
      this.silkRegen = 2.6 * sp.silkRegenMult * (dailyMod ? dailyMod.silkMult : 1.0);
      this.stickyMult = sp.stickyMult;
      this.combo = 0;
      this.comboTimer = 0;
      this.spawnTimer = 0.85;
      this.windTimer = (dailyMod && dailyMod.windBoost) || (lvl && lvl.windAlways) ? 4 : 14;
      this.windActiveTimer = 0;
      this.windStreaks = [];

      this.insects = [];
      this.cocoons = [];
      this.lures = [];
      this.particles = [];
      this.floatingTexts = [];
      this.lightningBolts = [];

      this.physics.strengthMult = sp.strengthMult;
      this.physics.windGust = 0;
      const customAnchors = this.mode === 'daily'
        ? buildDailyAnchors(this.width, this.height, this.dailyInfo.layoutIdx, this.dailyRng, this.safeTop, this.safeBottom)
        : null;
      this.physics.reset(this.width, this.height, customAnchors, this.safeTop, this.safeBottom);
      const perch = this.physics.buildStarterWeb();
      this.spider.node = perch || this.physics.nodes[1];
      this.physics.protectedNode = this.spider.node;
      this.spider.x = this.spider.node ? this.spider.node.x : this.width * 0.5;
      this.spider.y = this.spider.node ? this.spider.node.y : this.height * 0.45;
      this.spider.speed = Math.round(310 * (sp.speedMult || 1.0));
      this.spider.path = [];
      this.spider.targetInsect = null;
      this.spider.stunTimer = 0;
      this.spider.leaping = false;
      this.blockedFlash = null;

      if (lvl && lvl.bossLevel) {
        this.spawnBoss();
      }

      this.updateBossHUD();
      this.updateHUD();
    }

    /** Like showHint, but takes trusted, pre-escaped HTML (used for inline sprite icons). */
    showHintHtml(html, duration = 3.5) {
      this.hintEl.innerHTML = html;
      this.hintEl.classList.remove('fade');
      this.hintTimer = duration;
    }

    showHint(text, duration = 3.5, chitinIcons = false) {
      if (chitinIcons) setChitinText(this.hintEl, text);
      else this.hintEl.textContent = text;
      this.hintEl.classList.remove('fade');
      this.hintTimer = duration;
    }

    updateBossHUD() {
      if (this.activeBoss && this.insects.includes(this.activeBoss)) {
        const hp = Math.max(0, this.activeBoss.hp);
        const maxHp = this.activeBoss.maxHp || 3;
        this.bossHpTextEl.textContent = `${hp} / ${maxHp}`;
        this.bossBarFillEl.style.width = `${Math.round((hp / maxHp) * 100)}%`;
        this.bossHudEl.classList.remove('hidden');
        this.hintEl.classList.add('with-boss');
      } else {
        this.bossHudEl.classList.add('hidden');
        this.hintEl.classList.remove('with-boss');
      }
    }

    // Write to the DOM only when the value changed: rewriting identical text every frame forces
    // re-layout/repaint of the blurred HUD panels and makes them flicker on mobile WebViews.
    setTextIfChanged(el, value) {
      // Compare with the last value we wrote (not textContent): icons.js turns emoji into SVG,
      // so textContent no longer matches and the HUD would be rewritten every frame (flicker).
      if (el && el._lastText !== value) {
        el._lastText = value;
        el.textContent = value;
      }
    }

    updateHUD() {
      this.setTextIfChanged(this.scoreEl, String(this.score));
      if (this.mode === 'daily') {
        const secs = Math.max(0, Math.ceil(this.dailyTimeLeft));
        const mm = Math.floor(secs / 60);
        const ss = String(secs % 60).padStart(2, '0');
        this.setTextIfChanged(this.waveEl, t('hud_daily_timer', { mm, ss }));
      } else if (this.mode === 'campaign' && this.campaignLevel) {
        const lvl = this.campaignLevel;
        let status = t('hud_campaign_prefix', { id: lvl.id });
        if (lvl.bossLevel) {
          status += t('hud_campaign_boss');
        } else if (lvl.targetType) {
          status += ` · ${this.campaignTypeCount}/${lvl.targetCount}`;
        } else if (lvl.targetCaught) {
          status += ` · ${this.caught}/${lvl.targetCaught}`;
        }
        if (lvl.maxThreads) {
          status += ` · 🧵${this.campaignThreadsUsed}/${lvl.maxThreads}`;
        } else if (lvl.timeLimit) {
          const s = Math.max(0, Math.ceil(this.campaignTimeLeft));
          status += ` · ${t('hud_sec_short', { s })}`;
        } else if (lvl.targetCombo) {
          status += ` · x${this.campaignPeakCombo}/${lvl.targetCombo}`;
        }
        this.setTextIfChanged(this.waveEl, status);
      } else {
        this.setTextIfChanged(this.waveEl, this.isBossWave()
          ? t('hud_boss_wave', { wave: this.wave })
          : t('hud_wave_progress', { wave: this.wave, caught: this.waveCaught, target: this.waveTarget }));
      }
      this.setTextIfChanged(this.heartsEl,
        '♥'.repeat(Math.max(0, this.hearts)) + '♡'.repeat(Math.max(0, this.maxHearts - this.hearts)));

      const pct = Math.max(0, Math.min(100, Math.round((this.silk / this.maxSilk) * 100)));
      this.setTextIfChanged(this.silkTextEl, pct + '%');
      if (this.lastSilkPct !== pct) {
        this.lastSilkPct = pct;
        this.silkBarEl.style.width = pct + '%';
      }

      if (this.combo >= 2) {
        this.setTextIfChanged(this.comboEl, 'x' + this.combo);
        if (this.comboEl.classList.contains('hidden')) this.comboEl.classList.remove('hidden');
      } else if (!this.comboEl.classList.contains('hidden')) {
        this.comboEl.classList.add('hidden');
      }
    }

    damageHeart(reasonText) {
      this.hearts = Math.max(0, this.hearts - 1);
      this.campaignHeartsLost = (this.campaignHeartsLost || 0) + 1;
      this.updateHUD();
      if (this.hearts > 0) this.sfx.playHurt();
      if (this.mode === 'campaign' && this.campaignLevel && this.campaignLevel.noDamage) {
        this.triggerGameOver(t('reason_no_damage'));
        return;
      }
      if (this.hearts <= 0) {
        this.triggerGameOver(reasonText);
      }
    }

    openUpgradeModal() {
      this.pausedForModal = true;
      this.pointer.active = false;
      this.sfx.playWaveClear();
      this.submitScoreToServer();
      this.upgradeWaveBadgeEl.textContent = t('upgrade_badge', { wave: this.wave });

      // Pick 3 random upgrades (prioritize heal if damaged)
      const pool = [...UPGRADE_POOL].filter((u) => !(u.id === 'heal' && this.hearts >= this.maxHearts));
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const choices = pool.slice(0, 3);

      this.upgradeChoicesEl.innerHTML = '';
      choices.forEach((upg) => {
        const btn = document.createElement('button');
        btn.className = 'upgrade-card';
        btn.innerHTML = `
          <span class="upgrade-icon">${upg.icon}</span>
          <span class="upgrade-info">
            <span class="upgrade-title">${upg.title}</span>
            <span class="upgrade-desc">${upg.desc}</span>
          </span>
        `;
        btn.addEventListener('click', () => this.applyUpgrade(upg.id));
        this.upgradeChoicesEl.appendChild(btn);
      });

      this.upgradeOverlayEl.classList.remove('hidden');
    }

    applyUpgrade(id) {
      this.sfx.haptic('medium');
      if (id === 'silk') {
        this.maxSilk += 25;
        this.silkRegen += 0.9;
        this.silk = this.maxSilk;
      } else if (id === 'speed') {
        this.spider.speed = Math.round(this.spider.speed * 1.22);
      } else if (id === 'sticky') {
        this.stickyMult *= 1.3;
      } else if (id === 'strength') {
        this.physics.strengthMult *= 1.25;
        for (const s of this.physics.segments) {
          s.maxStretch *= 1.25;
        }
      } else if (id === 'heal') {
        this.hearts = Math.min(this.maxHearts, this.hearts + 1);
        this.silk = this.maxSilk;
      }

      this.wave += 1;
      this.waveCaught = 0;
      this.waveTarget = this.computeWaveTarget(this.wave);
      this.escapesCounter = 0;
      this.profile.chitin = (this.profile.chitin || 0) + 5;
      this.saveProfile();
      this.updateMetaUI();

      // Rotate biome every 2 waves in Classic mode
      const biomeOrder = ['garden', 'greenhouse', 'neon', 'attic'];
      this.biomeId = biomeOrder[Math.floor((this.wave - 1) / 2) % biomeOrder.length];
      this.sfx.setBiomeAmbient(this.biomeId);

      this.upgradeOverlayEl.classList.add('hidden');
      this.pausedForModal = false;
      this.updateHUD();

      if (this.isBossWave()) {
        this.spawnBoss();
      } else if (this.wave === 2) {
        this.showHint(t('hint_wave_2'));
      } else if (this.wave === 3) {
        this.showHint(t('hint_wave_3'));
      } else {
        this.showHint(t('hint_wave_n', { wave: this.wave, target: this.waveTarget }));
      }
    }

    spawnBoss() {
      const campBossMap = this.mode === 'campaign' && this.campaignLevel ? this.campaignLevel.bossMap : null;
      const bossData = (campBossMap && CONTENT.BOSSES[campBossMap]) || null;
      const spec = bossData
        ? Object.assign({}, INSECT_SPECS.hornet_boss, { color: bossData.color })
        : INSECT_SPECS.hornet_boss;
      const bossIndex = Math.max(1, Math.floor(this.wave / 5));
      const campLvl = this.mode === 'campaign' ? this.campaignLevel : null;
      const maxHp = campLvl && campLvl.bossHp ? campLvl.bossHp : Math.min(12, 3 + (bossIndex - 1) * 2);
      const bossSpeed = spec.speed * (campLvl && campLvl.bossSpeedMult
        ? campLvl.bossSpeedMult
        : Math.min(1.5, 1 + (bossIndex - 1) * 0.08));
      const startX = -24;
      const startY = this.height * 0.34;
      const boss = {
        type: 'hornet_boss',
        spec,
        x: startX,
        y: startY,
        vx: bossSpeed,
        vy: 14,
        state: 'flying',
        trappedSeg: null,
        trappedT: 0.5,
        escapeLeft: spec.escapeTime,
        maxEscape: spec.escapeTime,
        hp: maxHp,
        maxHp,
        immuneTimer: 0.3,
        wingPhase: 0,
        wobblePhase: 0,
        baseSpeed: bossSpeed,
        bossMap: campBossMap || 1,
        trick: bossData ? bossData.trick : null,
        trickTimer: 3,
        trickActive: 0,
        shieldUp: bossData && bossData.trick === 'shield',
        artKey: campBossMap && campBossMap > 1 && ART_FILES['in_boss_' + campBossMap] ? 'in_boss_' + campBossMap : null
      };
      this.insects.push(boss);
      this.activeBoss = boss;
      this.sfx.playBossIntro(boss.bossMap === 10);
      this.updateBossHUD();
      const bossName = boss.bossMap > 1 ? t(`boss_${boss.bossMap}_name`) : t('insect_hornet_boss');
      const nameEl = document.querySelector('#bossHud .boss-name');
      if (nameEl) nameEl.textContent = '👑 ' + bossName.toUpperCase();
      this.showHint(campBossMap && campBossMap > 1
        ? t('hint_boss_spawn_named', { name: bossName, trick: t(`boss_${campBossMap}_trick`) })
        : t('hint_boss_spawn'), 5);
    }

    /** Boss special moves (map bosses): dash, summon, fade, blink, shield regen, decoys, queen (dash + wasps). */
    updateBossTrick(ins, dt) {
      if (ins.trickActive > 0) {
        ins.trickActive -= dt;
        if (ins.trick === 'fade') ins.immuneTimer = Math.max(ins.immuneTimer, 0.1);
      }
      ins.trickTimer -= dt;
      if (ins.trickTimer > 0) return;
      const minY = 120 + this.safeTop;
      const maxY = Math.max(minY + 140, this.height - 140 - this.safeBottom);
      switch (ins.trick) {
        case 'dash':
          ins.trickActive = 0.8;
          ins.trickTimer = 4.2;
          this.spawnParticles(ins.x, ins.y, '#bfe8ff', 10);
          break;
        case 'summon':
        case 'queen': {
          const kind = ins.trick === 'queen' ? 'wasp' : 'fly';
          const flying = this.insects.filter((x) => x.state === 'flying' && !x.spec.isBoss).length;
          for (let k = 0; k < 2 && flying + k < 6; k++) this.spawnMinion(kind, ins.x, ins.y, null);
          if (ins.trick === 'queen') ins.trickActive = 0.8;
          ins.trickTimer = ins.trick === 'queen' ? 5 : 6;
          break;
        }
        case 'fade':
          ins.trickActive = 2.2;
          ins.trickTimer = 5.5;
          break;
        case 'blink':
          this.spawnParticles(ins.x, ins.y, '#3fe0a0', 14);
          ins.x = this.width * (0.2 + Math.random() * 0.6);
          ins.y = minY + Math.random() * (maxY - minY);
          ins.vx = (Math.random() < 0.5 ? -1 : 1) * Math.abs(ins.vx || ins.baseSpeed);
          ins.immuneTimer = 0.5;
          this.spawnParticles(ins.x, ins.y, '#3fe0a0', 14);
          ins.trickTimer = 5;
          break;
        case 'shield':
          if (!ins.shieldUp) {
            ins.shieldUp = true;
            this.addFloatingText(ins.x, ins.y - 18, t('float_shield_up'), '#ffe6a8');
          }
          ins.trickTimer = 6;
          break;
        case 'decoy': {
          const decoys = this.insects.filter((x) => x.decoy).length;
          for (let k = 0; k < 2 && decoys + k < 4; k++) this.spawnMinion('fly', ins.x, ins.y, ins);
          ins.trickTimer = 7;
          break;
        }
        default:
          ins.trickTimer = 999;
      }
    }

    /** Extra insect launched by a boss; with `ghostOf` it is a harmless decoy that looks like the boss. */
    spawnMinion(type, x, y, ghostOf) {
      const base = INSECT_SPECS[type];
      const spec = ghostOf ? Object.assign({}, base, { radius: 12, score: 25, silk: 12, color: ghostOf.spec.color }) : base;
      const ang = Math.random() * Math.PI * 2;
      this.insects.push({
        type,
        spec,
        x,
        y,
        vx: Math.cos(ang) * base.speed,
        vy: Math.sin(ang) * base.speed * 0.6,
        state: 'flying',
        trappedSeg: null,
        trappedT: 0.5,
        escapeLeft: base.escapeTime,
        maxEscape: base.escapeTime,
        immuneTimer: 0.6,
        wingPhase: Math.random() * 6,
        wobblePhase: Math.random() * 6,
        decoy: Boolean(ghostOf),
        artKey: ghostOf ? ghostOf.artKey || 'in_hornet_boss' : null,
        spriteScale: ghostOf ? 3.6 : null,
        alpha: ghostOf ? 0.55 : 1
      });
    }

    triggerGameOver(reason) {
      // a finished daily run already played its success jingle
      if (!(this.mode === 'daily' && this.dailyTimeLeft <= 0)) this.sfx.playLose();
      this.running = false;
      this.pausedForModal = true;
      this.pointer.active = false;
      this.saveBestScore(this.score);
      this.submitScoreToServer();

      const runReward = this.mode === 'campaign' ? 0 : Math.floor(this.score / RUN_SCORE_PER_CHITIN);
      const rewardEl = document.getElementById('runReward');
      if (runReward > 0) {
        this.profile.chitin = (this.profile.chitin || 0) + runReward;
        this.saveProfile();
        this.updateMetaUI();
      }
      if (rewardEl) {
        rewardEl.classList.toggle('hidden', runReward <= 0);
        if (runReward > 0) setChitinText(rewardEl, t('run_reward', { chitin: runReward }));
      }
      this.offerAdDouble('btnAdDoubleRun', runReward, () => {
        if (rewardEl) setChitinText(rewardEl, t('run_reward', { chitin: runReward * 2 }));
      });

      setChitinText(document.getElementById('gameOverReason'), reason || t('gameover_reason_default'));
      document.getElementById('finalScore').textContent = String(this.score);
      document.getElementById('finalBest').textContent = String(this.bestScore);
      document.getElementById('finalWave').textContent = String(this.wave);
      document.getElementById('finalCaught').textContent = String(this.caught);

      if (this.bestScore > 0 && this.bestScoreStartEl && this.bestScorePillEl) {
        this.bestScoreStartEl.textContent = formatSpaceNum(this.bestScore);
        this.bestScorePillEl.classList.remove('hidden');
      }
      this.updateMetaUI();

      this.gameOverOverlayEl.classList.remove('hidden');
      this.countRoundForAd();
      this.saveProfile();
    }

    // Upload a share payload to the backend, which prepares an inline message (Bot API
    // savePreparedInlineMessage); then Telegram shows its native chat picker. Returns true if handled.
    async shareViaTelegram(kind, extra = {}) {
      const tg = this.sfx.tg;
      if (!tg || !tg.initData || typeof tg.isVersionAtLeast !== 'function' || !tg.isVersionAtLeast('8.0')) {
        return false;
      }
      if (this.shareInFlight) return true;
      this.shareInFlight = true;
      this.showHint(t('share_preparing'), 2);
      try {
        const res = await fetch('/api/share', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            initData: tg.initData,
            kind,
            title: t('card_share_title'),
            caption: t('share_text', { score: this.score, wave: this.wave, caught: this.caught }),
            buttonText: t('share_play_button'),
            ...extra
          })
        });
        const data = await res.json().catch(() => ({}));
        if (data.ok && data.preparedMessageId && typeof tg.shareMessage === 'function') {
          tg.shareMessage(data.preparedMessageId, (sent) => {
            if (sent) this.showHint(t('share_sent_hint'));
          });
          return true;
        }
        // Could not prepare a message: at least let the player save the card image
        if (data.imageUrl && typeof tg.downloadFile === 'function') {
          tg.downloadFile({ url: data.imageUrl, file_name: `silkbound-${this.score}.jpg` });
          return true;
        }
        this.showHint(t('share_failed_hint'));
        return kind === 'card';
      } catch (_) {
        this.showHint(t('share_failed_hint'));
        return kind === 'card';
      } finally {
        this.shareInFlight = false;
      }
    }

    async shareResult() {
      const msg = t('share_text', { score: this.score, wave: this.wave, caught: this.caught });
      if (await this.shareViaTelegram('text')) return;
      if (this.sfx.tg && typeof this.sfx.tg.openTelegramLink === 'function') {
        const playLink = `https://t.me/${BOT_USERNAME}/play`;
        this.openExternalLink(
          `https://t.me/share/url?url=${encodeURIComponent(playLink)}&text=${encodeURIComponent(msg)}`,
          true
        );
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(msg).then(() => {
          this.showHint(t('share_copied_hint'));
        }).catch(() => {});
      }
    }

    getCanvasCoords(e) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }

    onPointerDown(e) {
      if (!this.running || this.pausedForModal) return;
      this.sfx.ensureContext();
      const pt = this.getCanvasCoords(e);

      // First check if user tapped directly on a trapped insect (unless in cut mode)
      if (this.tool !== 'cut') {
        const tappedInsect = this.findTrappedInsectNear(pt.x, pt.y, 38);
        if (tappedInsect) {
          this.commandSpiderToInsect(tappedInsect);
          return;
        }
      }

      this.pointer.active = true;
      this.pointer.id = e.pointerId;
      this.pointer.startX = pt.x;
      this.pointer.startY = pt.y;
      this.pointer.x = pt.x;
      this.pointer.y = pt.y;
      this.pointer.prevX = pt.x;
      this.pointer.prevY = pt.y;
      this.pointer.moved = false;
      this.pointer.cutTrail = [{ x: pt.x, y: pt.y, life: 0.25 }];

      if (this.tool !== 'cut') {
        this.pointer.startSnap = this.physics.findSnapPoint(pt.x, pt.y, 34);
        this.pointer.endSnap = null;
      }
    }

    onPointerMove(e) {
      if (!this.pointer.active || e.pointerId !== this.pointer.id) return;
      const pt = this.getCanvasCoords(e);
      this.pointer.prevX = this.pointer.x;
      this.pointer.prevY = this.pointer.y;
      this.pointer.x = pt.x;
      this.pointer.y = pt.y;

      if (dist(this.pointer.startX, this.pointer.startY, pt.x, pt.y) > 8) {
        this.pointer.moved = true;
      }

      if (this.tool === 'cut') {
        this.pointer.cutTrail.push({ x: pt.x, y: pt.y, life: 0.22 });
        const cutList = this.physics.cutAlongLine(
          this.pointer.prevX, this.pointer.prevY,
          pt.x, pt.y
        );
        if (cutList.length > 0) {
          this.sfx.playSnap();
          for (const c of cutList) {
            this.spawnParticles(c.x, c.y, '#ff8a95', 6);
            this.releaseInsectsOnSegment(c.seg, true);
          }
        }
      } else if (this.pointer.startSnap) {
        this.pointer.endSnap = this.physics.findSnapPoint(pt.x, pt.y, 34);
      }
    }

    onPointerUp(e) {
      if (!this.pointer.active || e.pointerId !== this.pointer.id) return;
      const pt = this.getCanvasCoords(e);

      if (this.tool !== 'cut') {
        if (!this.pointer.moved) {
          // Treat as tap: check insect again with wider radius
          const tapped = this.findTrappedInsectNear(pt.x, pt.y, 46);
          if (tapped) {
            this.commandSpiderToInsect(tapped);
          }
        } else if (this.pointer.startSnap && this.pointer.endSnap) {
          const len = dist(
            this.pointer.startSnap.x, this.pointer.startSnap.y,
            this.pointer.endSnap.x, this.pointer.endSnap.y
          );
          const cost = this.computeSilkCost(len, this.tool);
          if (len >= 20) {
            if (
              this.mode === 'campaign' &&
              this.campaignLevel &&
              this.campaignLevel.maxThreads &&
              this.campaignThreadsUsed >= this.campaignLevel.maxThreads
            ) {
              this.sfx.haptic('warning');
              this.showHint(t('hint_thread_limit', { max: this.campaignLevel.maxThreads }));
            } else if (this.silk >= cost) {
              const res = this.physics.addThread(this.pointer.startSnap, this.pointer.endSnap, this.tool);
              if (res.segments.length > 0) {
                this.silk = Math.max(0, this.silk - cost);
                this.campaignThreadsUsed += 1;
                this.sfx.playWeave(len);
                this.spawnParticles(this.pointer.endSnap.x, this.pointer.endSnap.y,
                  this.tool === 'elastic' ? '#f6c453' : '#d7ecff', 6);
                this.updateHUD();
              }
            } else {
              this.sfx.haptic('warning');
              this.showHint(t('hint_no_silk'));
            }
          }
        }
      }

      this.pointer.active = false;
      this.pointer.startSnap = null;
      this.pointer.endSnap = null;
    }

    computeSilkCost(lengthPx, toolType) {
      const mult = toolType === 'elastic' ? 0.145 : 0.095;
      return Math.max(4, Math.round(lengthPx * mult));
    }

    findTrappedInsectNear(x, y, radius) {
      let best = null;
      let bestD = radius;
      for (const ins of this.insects) {
        if (ins.state !== 'trapped') continue;
        const d = dist(x, y, ins.x, ins.y);
        if (d < bestD) {
          bestD = d;
          best = ins;
        }
      }
      return best;
    }

    findPathToInsect(startNode, insect) {
      if (!startNode || !insect || !insect.trappedSeg) return null;
      if (!this.physics.segments.includes(insect.trappedSeg)) return null;

      const pathA = this.physics.findShortestPath(startNode, insect.trappedSeg.a);
      const pathB = this.physics.findShortestPath(startNode, insect.trappedSeg.b);

      if (pathA && pathB) {
        return pathA.length <= pathB.length ? pathA : pathB;
      }
      return pathA || pathB || null;
    }

    commandSpiderToInsect(insect) {
      if (this.spider.stunTimer > 0) return;
      const sp = this.getSpecies();

      const startNode = this.spider.node && this.physics.nodes.includes(this.spider.node)
        ? this.spider.node
        : null;
      const path = this.findPathToInsect(startNode, insect);

      if (!path) {
        // Jumping Spider special ability: leap across a torn gap up to canLeapDist!
        const gapDist = dist(this.spider.x, this.spider.y, insect.x, insect.y);
        if (sp.canLeapDist > 0 && gapDist <= sp.canLeapDist && insect.trappedSeg) {
          this.spider.targetInsect = insect;
          this.spider.path = [];
          this.spider.leaping = true;
          this.sfx.playLeap();
          this.spawnParticles(this.spider.x, this.spider.y, '#7ef5c4', 8);
          this.addFloatingText(this.spider.x, this.spider.y - 14, t('float_leap'), '#7ef5c4');
          return;
        }

        // Strictly block movement when web path is disconnected
        this.sfx.haptic('warning');
        this.blockedFlash = {
          x1: this.spider.x,
          y1: this.spider.y,
          x2: insect.x,
          y2: insect.y,
          life: 0.7
        };
        this.addFloatingText(insect.x, insect.y - 16, t('float_path_broken'), '#ff8a95');
        this.showHint(
          sp.canLeapDist > 0
            ? t('hint_leap_too_far')
            : t('hint_path_broken')
        );
        return;
      }

      this.spider.targetInsect = insect;
      this.spider.path = path.slice(1);
      this.spider.leaping = false;
      this.sfx.haptic('light');
    }

    handleSegmentBroken(seg) {
      const mx = (seg.a.x + seg.b.x) * 0.5;
      const my = (seg.a.y + seg.b.y) * 0.5;
      this.spawnParticles(mx, my, seg.type === 'elastic' ? '#f6c453' : '#cfe8ff', 7);
      this.sfx.playSnap();
      this.releaseInsectsOnSegment(seg, false);
    }

    releaseInsectsOnSegment(seg, droppedByCut) {
      for (const ins of this.insects) {
        if (ins.state === 'trapped' && ins.trappedSeg === seg) {
          ins.trappedSeg = null;
          if (droppedByCut && ins.type === 'wasp') {
            // Safely dropped wasp!
            ins.state = 'dropped';
            ins.vx = (Math.random() - 0.5) * 40;
            ins.vy = 140;
            this.score += 10;
            this.addFloatingText(ins.x, ins.y - 10, t('float_cut_wasp'), '#ffd166');
            if (this.mode === 'campaign' && this.campaignLevel && this.campaignLevel.targetType === 'wasp') {
              this.campaignTypeCount += 1;
              this.checkCampaignVictory();
            }
            this.updateHUD();
          } else {
            ins.state = 'flying';
            ins.immuneTimer = 0.65;
            ins.vx = (Math.random() - 0.5) * 120;
            ins.vy = (Math.random() - 0.5) * 120;
          }
          if (this.spider.targetInsect === ins) {
            this.spider.targetInsect = null;
            this.spider.path = [];
          }
        }
      }
    }

    spawnInsect() {
      const rng = this.mode === 'daily' ? this.dailyRng : Math.random;
      const r = rng();
      let type = 'fly';

      if (this.mode === 'campaign' && this.campaignLevel && Array.isArray(this.campaignLevel.pool)) {
        const pool = this.campaignLevel.pool;
        type = pool[Math.floor(rng() * pool.length)] || 'fly';
      } else if (this.mode === 'daily') {
        const modId = this.dailyInfo.modifier.id;
        if (modId === 'fireflies') {
          if (r < 0.34) type = 'fly';
          else if (r < 0.72) type = 'firefly';
          else if (r < 0.88) type = 'beetle';
          else type = 'wasp';
        } else if (modId === 'beetles') {
          if (r < 0.32) type = 'fly';
          else if (r < 0.46) type = 'firefly';
          else if (r < 0.84) type = 'beetle';
          else type = 'wasp';
        } else {
          if (r < 0.42) type = 'fly';
          else if (r < 0.62) type = 'firefly';
          else if (r < 0.84) type = 'beetle';
          else type = 'wasp';
        }
      } else if (this.wave === 1) {
        type = r < 0.72 ? 'fly' : 'firefly';
      } else if (this.wave === 2) {
        if (r < 0.5) type = 'fly';
        else if (r < 0.74) type = 'firefly';
        else type = 'beetle';
      } else {
        if (r < 0.38) type = 'fly';
        else if (r < 0.58) type = 'firefly';
        else if (r < 0.8) type = 'beetle';
        else type = 'wasp';
      }

      const spec = INSECT_SPECS[type];
      const modSpeed = this.mode === 'daily' ? this.dailyInfo.modifier.speedMult : 1.0;
      const waveSpeedBoost = this.getWaveSpeedMult() * modSpeed;
      const fromLeft = rng() < 0.5;
      const minY = 120 + this.safeTop;
      const maxY = Math.max(minY + 140, this.height - 130 - this.safeBottom);
      const startX = fromLeft ? -16 : this.width + 16;
      const startY = minY + rng() * (maxY - minY);

      // Aim generally across the play area
      const targetX = fromLeft ? this.width + 20 : -20;
      const targetY = minY + rng() * (maxY - minY);
      const angle = Math.atan2(targetY - startY, targetX - startX);

      this.insects.push({
        type,
        spec,
        x: startX,
        y: startY,
        vx: Math.cos(angle) * spec.speed * waveSpeedBoost,
        vy: Math.sin(angle) * spec.speed * waveSpeedBoost,
        state: 'flying', // 'flying' | 'trapped' | 'dropped'
        trappedSeg: null,
        trappedT: 0.5,
        escapeLeft: spec.escapeTime,
        maxEscape: spec.escapeTime,
        immuneTimer: 0,
        wingPhase: Math.random() * Math.PI * 2,
        wobblePhase: Math.random() * Math.PI * 2
      });
    }

    updateInsects(dt) {
      this.spawnTimer -= dt;
      const maxInsects = this.isBossWave() ? 3 : Math.min(10, 3 + Math.floor((this.getPaceLevel() - 1) / 2));
      if (this.spawnTimer <= 0 && this.insects.length < maxInsects) {
        this.spawnInsect();
        const baseInterval = this.isBossWave()
          ? 3.2
          : Math.max(0.8, 2.5 - (this.getPaceLevel() - 1) * 0.12);
        this.spawnTimer = baseInterval * (0.75 + Math.random() * 0.5);
      }

      for (let i = this.insects.length - 1; i >= 0; i--) {
        const ins = this.insects[i];
        ins.wingPhase += dt * (ins.type === 'beetle' ? 28 : 48);
        ins.wobblePhase += dt * 4.5;
        if (ins.immuneTimer > 0) ins.immuneTimer -= dt;

        if (ins.state === 'dropped') {
          ins.vy += 320 * dt;
          ins.x += ins.vx * dt;
          ins.y += ins.vy * dt;
          if (ins.y > this.height + 40) {
            this.insects.splice(i, 1);
          }
          continue;
        }

        if (ins.state === 'flying') {
          // Firefly lure attraction
          for (const lure of this.lures) {
            const dx = lure.x - ins.x;
            const dy = lure.y - ins.y;
            const d = Math.hypot(dx, dy);
            if (d > 15 && d < 210) {
              const pull = (1 - d / 210) * 130 * dt;
              ins.vx += (dx / d) * pull;
              ins.vy += (dy / d) * pull;
            }
          }

          // Organic flight wobble
          const wobble = ins.type === 'fly' ? 45 : ins.type === 'firefly' ? 24 : 14;
          ins.vy += Math.sin(ins.wobblePhase) * wobble * dt;

          // Normalize speed softly
          const curSpeed = Math.hypot(ins.vx, ins.vy) || 1;
          const desired = (ins.baseSpeed || ins.spec.speed) * (ins.trickActive > 0 && (ins.trick === 'dash' || ins.trick === 'queen') ? 2.1 : 1);
          const nextSpeed = curSpeed + (desired - curSpeed) * Math.min(1, dt * 2.5);
          ins.vx = (ins.vx / curSpeed) * nextSpeed;
          ins.vy = (ins.vy / curSpeed) * nextSpeed;

          ins.x += ins.vx * dt;
          ins.y += ins.vy * dt;

          // Check collision with web segments
          if (ins.immuneTimer <= 0) {
            const hit = this.physics.findHitSegment(ins.x, ins.y, ins.spec.radius + 3);
            if (hit) {
              this.handleInsectHitWeb(ins, hit.segment, hit.proj);
            }
          }

          // Boss banks back into the arena instead of despawning off-screen
          if (ins.spec.isBoss) {
            if (ins.trick) this.updateBossTrick(ins, dt);
            const bossMinY = 110 + this.safeTop;
            const bossMaxY = Math.max(bossMinY + 140, this.height - 130 - this.safeBottom);
            if (ins.x < -30 && ins.vx < 0) {
              ins.vx = Math.abs(ins.vx);
              ins.y = bossMinY + 20 + Math.random() * Math.max(40, bossMaxY - bossMinY - 40);
            } else if (ins.x > this.width + 30 && ins.vx > 0) {
              ins.vx = -Math.abs(ins.vx);
              ins.y = bossMinY + 20 + Math.random() * Math.max(40, bossMaxY - bossMinY - 40);
            }
            if (ins.y < bossMinY) ins.vy = Math.abs(ins.vy) + 25;
            if (ins.y > bossMaxY) ins.vy = -Math.abs(ins.vy) - 25;
          } else if (ins.x < -60 || ins.x > this.width + 60 || ins.y < -60 || ins.y > this.height + 60) {
            this.insects.splice(i, 1);
          }
        } else if (ins.state === 'trapped') {
          const seg = ins.trappedSeg;
          if (!seg || !this.physics.segments.includes(seg)) {
            ins.state = 'flying';
            ins.trappedSeg = null;
            continue;
          }

          // Stick to segment with struggle vibration
          const sx = seg.a.x + (seg.b.x - seg.a.x) * ins.trappedT;
          const sy = seg.a.y + (seg.b.y - seg.a.y) * ins.trappedT;
          ins.x = sx + Math.sin(this.time * 38 + ins.wobblePhase) * 2.2;
          ins.y = sy + Math.cos(this.time * 34 + ins.wobblePhase) * 2.2;

          // Tug slightly on the Verlet nodes so the web visibly shakes!
          const tugX = Math.sin(this.time * 30 + ins.wobblePhase) * 0.25 * ins.spec.weight;
          const tugY = 0.08 * ins.spec.weight;
          if (!seg.a.pinned) {
            seg.a.x += tugX * (1 - ins.trappedT);
            seg.a.y += tugY * (1 - ins.trappedT);
          }
          if (!seg.b.pinned) {
            seg.b.x += tugX * ins.trappedT;
            seg.b.y += tugY * ins.trappedT;
          }

          // Wasp & Boss chew through thread!
          if (ins.spec.isBoss && ins.trick === 'drain') {
            this.silk = Math.max(0, this.silk - dt * 9);
          }
          if (ins.type === 'wasp' || ins.spec.isBoss) {
            seg.chewDamage += dt * (ins.spec.isBoss ? (ins.trick === 'burn' ? 0.8 : 0.36) : 0.32);
            if (seg.chewDamage >= 1) {
              this.physics.removeSegment(seg);
              this.physics.pruneOrphanNodes();
              continue;
            }
          }

          ins.escapeLeft -= dt;
          if (ins.escapeLeft <= 0) {
            // Escaped!
            ins.state = 'flying';
            ins.trappedSeg = null;
            ins.immuneTimer = 0.9;
            ins.vx = (Math.random() < 0.5 ? -1 : 1) * ins.spec.speed * 1.2;
            ins.vy = -40;
            this.combo = 0;
            this.escapesCounter += 1;
            if (this.escapesCounter >= 3) {
              this.escapesCounter = 0;
              this.addFloatingText(ins.x, ins.y - 14, t('float_escaped_heart'), '#ff6b7a');
              this.damageHeart(t('reason_escapes'));
            } else {
              this.addFloatingText(ins.x, ins.y - 12, t('float_escaped'), '#ffb3ba');
            }
            this.updateHUD();
            if (this.spider.targetInsect === ins) {
              this.spider.targetInsect = null;
              this.spider.path = [];
            }
          }
        }
      }
    }

    handleInsectHitWeb(ins, seg, proj) {
      // Apply impact impulse to segment nodes
      const impX = ins.vx * 0.032 * ins.spec.weight;
      const impY = ins.vy * 0.032 * ins.spec.weight;
      if (!seg.a.pinned) {
        seg.a.x += impX * (1 - proj.t);
        seg.a.y += impY * (1 - proj.t);
      }
      if (!seg.b.pinned) {
        seg.b.x += impX * proj.t;
        seg.b.y += impY * proj.t;
      }

      // Beetle & Boss break thin single sticky threads!
      if ((ins.type === 'beetle' || ins.spec.isBoss) && seg.type === 'sticky') {
        const nearby = this.physics.countNearbySegments(ins.x, ins.y, 28);
        const needed = ins.spec.isBoss ? 2 : (this.getSpecies().beetleResist ? 2 : 3);
        if (nearby < needed) {
          this.physics.removeSegment(seg);
          this.physics.pruneOrphanNodes();
          ins.vx *= 0.85;
          ins.vy *= 0.85;
          ins.immuneTimer = 0.14;
          this.showHint(
            ins.spec.isBoss
              ? t('hint_boss_broke_thread')
              : t('hint_beetle_broke_thread')
          );
          return;
        }
      }

      // Caught!
      ins.state = 'trapped';
      ins.trappedSeg = seg;
      ins.trappedT = proj.t;
      const holdTime = ins.spec.escapeTime * this.stickyMult * (seg.type === 'elastic' ? 1.15 : 1.0);
      ins.escapeLeft = holdTime;
      ins.maxEscape = holdTime;
      this.sfx.playCatch(ins.type === 'beetle');
      this.spawnParticles(ins.x, ins.y, ins.spec.color, 6);

      if (this.caught === 0) {
        this.showHint(t('hint_first_catch'));
      } else if (ins.type === 'wasp') {
        this.showHint(t('hint_wasp_caught'));
      }
    }

    updateSpider(dt) {
      if (this.spider.stunTimer > 0) {
        this.spider.stunTimer -= dt;
      }

      // If spider has a target insect, validate that insect is still trapped
      const targetIns = this.spider.targetInsect;
      if (targetIns && (targetIns.state !== 'trapped' || !this.insects.includes(targetIns))) {
        this.spider.targetInsect = null;
        this.spider.path = [];
        this.spider.leaping = false;
      }

      let destX = null;
      let destY = null;

      if (this.spider.leaping && this.spider.targetInsect) {
        destX = this.spider.targetInsect.x;
        destY = this.spider.targetInsect.y;
      } else if (this.spider.path.length > 0) {
        const nextNode = this.spider.path[0];
        const edgeIntact = this.physics.hasSegment(this.spider.node, nextNode);

        if (!edgeIntact) {
          // The thread ahead was torn or cut mid-run — try to find a detour on intact web
          const detour = this.spider.targetInsect
            ? this.findPathToInsect(this.spider.node, this.spider.targetInsect)
            : null;
          if (detour && detour.length > 1) {
            this.spider.path = detour.slice(1);
          } else {
            // No connected web path — stop at current node until repaired
            this.spider.path = [];
            this.spider.targetInsect = null;
            this.sfx.haptic('warning');
            this.addFloatingText(this.spider.x, this.spider.y - 16, t('float_path_broken'), '#ff8a95');
            this.showHint(t('hint_path_broken_midrun'));
          }
        } else {
          destX = nextNode.x;
          destY = nextNode.y;
          if (dist(this.spider.x, this.spider.y, destX, destY) < 10) {
            this.spider.node = nextNode;
            this.physics.protectedNode = nextNode;
            this.spider.path.shift();
          }
        }
      } else if (this.spider.targetInsect) {
        const seg = this.spider.targetInsect.trappedSeg;
        const onTrappedSeg =
          seg &&
          this.physics.segments.includes(seg) &&
          (this.spider.node === seg.a || this.spider.node === seg.b);

        if (onTrappedSeg) {
          destX = this.spider.targetInsect.x;
          destY = this.spider.targetInsect.y;
        } else {
          // Cannot step onto air if segment broke or spider isn't on its endpoint
          this.spider.targetInsect = null;
          this.spider.path = [];
        }
      } else if (this.spider.node && this.physics.nodes.includes(this.spider.node)) {
        // Gently follow perched node as web sways
        this.spider.x += (this.spider.node.x - this.spider.x) * Math.min(1, dt * 14);
        this.spider.y += (this.spider.node.y - this.spider.y) * Math.min(1, dt * 14);
      }

      if (destX !== null && destY !== null && this.spider.stunTimer <= 0) {
        const dx = destX - this.spider.x;
        const dy = destY - this.spider.y;
        const d = Math.hypot(dx, dy);
        if (d > 2) {
          const moveSpeed = this.spider.leaping ? this.spider.speed * 1.65 : this.spider.speed;
          const step = Math.min(d, moveSpeed * dt);
          this.spider.x += (dx / d) * step;
          this.spider.y += (dy / d) * step;
          this.spider.angle = Math.atan2(dy, dx);
          this.spider.walkPhase += dt * 22;
        }

        // Check if reached target insect
        if (this.spider.targetInsect && dist(this.spider.x, this.spider.y, this.spider.targetInsect.x, this.spider.targetInsect.y) < 18) {
          this.spider.leaping = false;
          this.wrapInsect(this.spider.targetInsect);
        }
      }
    }

    wrapInsect(ins) {
      const sp = this.getSpecies();

      // Wasp defense check: Black Widow is immune (venom neutralizes wasps even on 1 thread!)
      if (ins.type === 'wasp' && !sp.venomImmuneWasp) {
        const nearby = this.physics.countNearbySegments(ins.x, ins.y, 26);
        if (nearby < 2) {
          this.sfx.playSting();
          this.spider.stunTimer = 0.7;
          this.spider.targetInsect = null;
          this.spider.path = [];
          this.addFloatingText(this.spider.x, this.spider.y - 16, t('float_stung'), '#ff6b7a');
          this.showHint(t('hint_wasp_danger'));
          this.damageHeart(t('reason_wasp'));
          return;
        }
      }

      const seg = ins.trappedSeg;
      this.spider.targetInsect = null;
      this.spider.path = [];
      if (seg && this.physics.segments.includes(seg)) {
        const dA = dist(ins.x, ins.y, seg.a.x, seg.a.y);
        const dB = dist(ins.x, ins.y, seg.b.x, seg.b.y);
        this.spider.node = dA <= dB ? seg.a : seg.b;
        this.physics.protectedNode = this.spider.node;
      }

      // Boss multi-hit wrapping
      if (ins.spec.isBoss && ins.shieldUp) {
        ins.shieldUp = false;
        ins.trickTimer = 6;
        this.sfx.playSnap();
        this.spawnParticles(ins.x, ins.y, '#e6d3a3', 16);
        this.addFloatingText(ins.x, ins.y - 18, t('float_shield_broken'), '#ffe6a8');
        ins.state = 'flying';
        ins.trappedSeg = null;
        ins.immuneTimer = 1.0;
        ins.vx = (Math.random() < 0.5 ? -1 : 1) * (ins.baseSpeed || ins.spec.speed) * 1.15;
        ins.vy = (Math.random() - 0.5) * 80;
        return;
      }
      if (ins.spec.isBoss) {
        ins.hp = Math.max(0, ins.hp - (sp.bossDamage || 1));
        if (ins.hp > 0) {
          const hitPts = Math.round(100 * sp.scoreMult);
          this.score += hitPts;
          this.silk = Math.min(this.maxSilk, this.silk + 35);
          this.saveBestScore(this.score);
          this.sfx.playBossRoar();
          this.spawnParticles(ins.x, ins.y, '#ff9f1c', 18);
          this.addFloatingText(ins.x, ins.y - 18, t('float_boss_hit', { pts: hitPts, hp: ins.hp, maxHp: ins.maxHp }), '#ffd166');

          // Boss breaks free in rage for next pass
          ins.state = 'flying';
          ins.trappedSeg = null;
          ins.immuneTimer = 1.1;
          ins.vx = (Math.random() < 0.5 ? -1 : 1) * ins.spec.speed * 1.15;
          ins.vy = (Math.random() - 0.5) * 80;
          this.updateBossHUD();
          this.updateHUD();
          return;
        }

        // Boss defeated!
        this.activeBoss = null;
        this.sfx.playBossDefeat();
        this.updateBossHUD();
        this.profile.bossesDefeated += 1;
        if (this.hearts < this.maxHearts) {
          this.hearts += 1;
        }
        this.silk = this.maxSilk;
        this.spawnParticles(ins.x, ins.y, '#ffd166', 30);
        this.addFloatingText(ins.x, ins.y - 24, t('float_boss_defeated'), '#ffe29a');
      }

      const idx = this.insects.indexOf(ins);
      if (idx !== -1) this.insects.splice(idx, 1);

      // Update combo & score
      this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
      this.comboTimer = 4.5;
      const mult = Math.min(5, this.combo);
      const dailyMult = this.mode === 'daily' ? this.dailyInfo.modifier.scoreMult : 1.0;
      const pts = Math.round(ins.spec.score * mult * sp.scoreMult * dailyMult);
      this.score += pts;
      this.caught += 1;
      if (!this.isBossWave() || ins.spec.isBoss) {
        this.waveCaught += 1;
      }
      if (this.mode === 'campaign' && this.campaignLevel) {
        if (this.campaignLevel.targetType === ins.type) {
          this.campaignTypeCount += 1;
        }
        if (this.combo > this.campaignPeakCombo) {
          this.campaignPeakCombo = this.combo;
        }
      }
      this.silk = Math.min(this.maxSilk, this.silk + ins.spec.silk);

      // Update persistent profile stats & check achievements
      this.profile.totalCaught += 1;
      if (ins.type === 'firefly') this.profile.totalFireflies += 1;
      if (this.combo > this.profile.maxCombo) this.profile.maxCombo = this.combo;
      this.saveBestScore(this.score);
      this.saveProfile();
      this.checkAchievements();

      // Volt Spider special ability: chain-zap 1 nearby trapped insect!
      if (sp.chainZapRadius > 0 && !ins.spec.isBoss) {
        const zapTarget = this.insects.find(
          (other) =>
            other !== ins &&
            other.state === 'trapped' &&
            !other.spec.isBoss &&
            dist(ins.x, ins.y, other.x, other.y) <= sp.chainZapRadius
        );
        if (zapTarget) {
          this.lightningBolts.push({
            x1: ins.x,
            y1: ins.y,
            x2: zapTarget.x,
            y2: zapTarget.y,
            life: 0.32
          });
          const zIdx = this.insects.indexOf(zapTarget);
          if (zIdx !== -1) this.insects.splice(zIdx, 1);
          const zPts = Math.round(zapTarget.spec.score * mult * sp.scoreMult);
          this.score += zPts;
          this.caught += 1;
          if (!this.isBossWave()) this.waveCaught += 1;
          this.silk = Math.min(this.maxSilk, this.silk + zapTarget.spec.silk);
          this.profile.totalCaught += 1;
          if (zapTarget.type === 'firefly') this.profile.totalFireflies += 1;
          this.spawnParticles(zapTarget.x, zapTarget.y, '#6ee7ff', 12);
          this.addFloatingText(zapTarget.x, zapTarget.y - 14, `⚡ +${zPts}`, '#6ee7ff');
          this.saveBestScore(this.score);
          this.saveProfile();
          this.checkAchievements();
        }
      }

      this.sfx.playCocoon(this.combo);
      this.spawnParticles(ins.x, ins.y, '#e8f5ff', 14);
      this.addFloatingText(
        ins.x,
        ins.y - 12,
        `+${pts}` + (mult > 1 ? ` x${mult}` : ''),
        ins.type === 'firefly' ? '#d4ff6a' : '#ffffff'
      );

      // Leave a decorative silk cocoon on the web briefly
      this.cocoons.push({
        x: ins.x,
        y: ins.y,
        r: ins.spec.radius * 0.95,
        life: 3.5,
        maxLife: 3.5,
        glow: ins.type === 'firefly'
      });

      // Firefly creates an insect-attracting lure beacon!
      if (ins.type === 'firefly') {
        this.lures.push({ x: ins.x, y: ins.y, life: 6.5, maxLife: 6.5 });
        this.showHint(t('hint_firefly_lure'));
      }

      this.updateHUD();

      if (this.mode === 'campaign') {
        this.checkCampaignVictory();
      } else if (this.mode === 'classic' && this.waveCaught >= this.waveTarget && !this.pausedForModal) {
        this.openUpgradeModal();
      }
    }

    spawnParticles(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 25 + Math.random() * 85;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 1.5 + Math.random() * 2.2,
          color,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7
        });
      }
    }

    addFloatingText(x, y, text, color) {
      this.floatingTexts.push({
        x,
        y,
        text: global.SilkIcons ? global.SilkIcons.stripEmoji(text) : text,
        color,
        life: 1.0,
        maxLife: 1.0
      });
    }

    updateEffects(dt) {
      // Daily challenge 60s countdown
      if (this.running && !this.pausedForModal && this.mode === 'daily') {
        const prevSec = Math.ceil(this.dailyTimeLeft);
        this.dailyTimeLeft -= dt;
        if (Math.ceil(this.dailyTimeLeft) !== prevSec) {
          this.updateHUD();
        }
        if (this.dailyTimeLeft <= 0) {
          this.dailyTimeLeft = 0;
          this.updateHUD();
          this.profile.chitin = (this.profile.chitin || 0) + DAILY_CHITIN_REWARD;
          this.saveProfile();
          this.updateMetaUI();
          this.sfx.playWaveClear();
          this.triggerGameOver(t('reason_daily_time'));
          return;
        }
      }

      // Campaign time limit countdown
      if (
        this.running &&
        !this.pausedForModal &&
        this.mode === 'campaign' &&
        this.campaignLevel &&
        this.campaignLevel.timeLimit
      ) {
        const prevSec = Math.ceil(this.campaignTimeLeft);
        this.campaignTimeLeft -= dt;
        if (Math.ceil(this.campaignTimeLeft) !== prevSec) {
          this.updateHUD();
        }
        if (this.campaignTimeLeft <= 0) {
          this.campaignTimeLeft = 0;
          this.updateHUD();
          this.triggerGameOver(t('reason_campaign_time'));
          return;
        }
      }

      // Passive silk regeneration (disabled on noRegen campaign level)
      const noRegen = this.mode === 'campaign' && this.campaignLevel && this.campaignLevel.noRegen;
      if (this.running && !this.pausedForModal && !noRegen && this.silk < this.maxSilk) {
        this.silk = Math.min(this.maxSilk, this.silk + dt * this.silkRegen);
        this.updateHUD();
      }

      // Wind gusts starting from Wave 3+, Windy Daily Challenge, or Wind Campaign level
      const windEnabled =
        this.wave >= 3 ||
        (this.mode === 'daily' && this.dailyInfo.modifier.windBoost) ||
        (this.mode === 'campaign' && this.campaignLevel && this.campaignLevel.windAlways);
      if (this.running && !this.pausedForModal && windEnabled) {
        if (this.windActiveTimer > 0) {
          this.windActiveTimer -= dt;
          const gustStrength = 0.095 * Math.sin((this.windActiveTimer / 3.5) * Math.PI);
          this.physics.windGust = gustStrength * this.windDir;
          if (Math.random() < 0.45) {
            this.windStreaks.push({
              x: this.windDir > 0 ? -40 : this.width + 40,
              y: 100 + Math.random() * (this.height - 200),
              len: 35 + Math.random() * 55,
              vx: this.windDir * (260 + Math.random() * 140),
              life: 0.9
            });
          }
          if (this.windActiveTimer <= 0) {
            this.physics.windGust = 0;
          }
        } else {
          this.windTimer -= dt;
          if (this.windTimer <= 0) {
            this.windDir = Math.random() < 0.5 ? 1 : -1;
            this.windActiveTimer = 3.5;
            this.windTimer = Math.max(9, 16 - this.wave * 0.8);
            this.showHint(t('hint_wind_gust'));
          }
        }
      } else {
        this.physics.windGust = 0;
      }

      for (let i = this.windStreaks.length - 1; i >= 0; i--) {
        const ws = this.windStreaks[i];
        ws.x += ws.vx * dt;
        ws.life -= dt;
        if (ws.life <= 0) this.windStreaks.splice(i, 1);
      }

      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) {
          this.combo = 0;
          this.updateHUD();
        }
      }

      if (this.hintTimer > 0) {
        this.hintTimer -= dt;
        if (this.hintTimer <= 0) {
          this.hintEl.classList.add('fade');
        }
      }

      if (this.blockedFlash) {
        this.blockedFlash.life -= dt;
        if (this.blockedFlash.life <= 0) {
          this.blockedFlash = null;
        }
      }

      if (this.achieveTimer > 0) {
        this.achieveTimer -= dt;
        if (this.achieveTimer <= 0) {
          this.achieveToastEl.classList.add('hidden');
        }
      }

      for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
        this.lightningBolts[i].life -= dt;
        if (this.lightningBolts[i].life <= 0) {
          this.lightningBolts.splice(i, 1);
        }
      }

      // Cut trail fade
      for (let i = this.pointer.cutTrail.length - 1; i >= 0; i--) {
        this.pointer.cutTrail[i].life -= dt;
        if (this.pointer.cutTrail[i].life <= 0) {
          this.pointer.cutTrail.splice(i, 1);
        }
      }

      // Lures
      for (let i = this.lures.length - 1; i >= 0; i--) {
        this.lures[i].life -= dt;
        if (this.lures[i].life <= 0) this.lures.splice(i, 1);
      }

      // Cocoons
      for (let i = this.cocoons.length - 1; i >= 0; i--) {
        this.cocoons[i].life -= dt;
        if (this.cocoons[i].life <= 0) this.cocoons.splice(i, 1);
      }

      // Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      // Floating texts
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y -= 28 * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }

      // Ambient motes
      for (const m of this.ambientMotes) {
        m.x += (m.vx + Math.sin(this.time + m.phase) * 4) * dt;
        m.y += m.vy * dt;
        if (m.y < -10) {
          m.y = this.height + 10;
          m.x = Math.random() * this.width;
        }
        if (m.x < -10) m.x = this.width + 10;
        if (m.x > this.width + 10) m.x = -10;
      }
    }

    render() {
      const ctx = this.ctx;
      const biome = this.getBiome();

      // 0. Biome background gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, this.height);
      bgGrad.addColorStop(0, biome.bgTop);
      bgGrad.addColorStop(1, biome.bgBot);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, this.width, this.height);

      // 0b. Painted biome backdrop (cover-fit), dimmed so web & insects stay readable
      const bgKey = 'bg_' + biome.id;
      if (artReady(bgKey)) {
        const img = ART[bgKey];
        const s = Math.max(this.width / img.naturalWidth, this.height / img.naturalHeight);
        const dw = img.naturalWidth * s;
        const dh = img.naturalHeight * s;
        ctx.drawImage(img, (this.width - dw) / 2, (this.height - dh) / 2, dw, dh);
        const shade = ctx.createLinearGradient(0, 0, 0, this.height);
        shade.addColorStop(0, 'rgba(4, 6, 14, 0.55)');
        shade.addColorStop(0.5, 'rgba(4, 6, 14, 0.42)');
        shade.addColorStop(1, 'rgba(4, 6, 14, 0.6)');
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, this.width, this.height);
      }

      // 1. Biome light / lantern glow in upper-right corner
      const lanternX = this.width * 0.86;
      const lanternY = 92;
      const pulse = 1 + Math.sin(this.time * 1.8) * 0.05;
      const grad = ctx.createRadialGradient(lanternX, lanternY, 8, lanternX, lanternY, 270 * pulse);
      grad.addColorStop(0, biome.glow1);
      grad.addColorStop(0.42, biome.glow2);
      grad.addColorStop(1, 'rgba(15, 25, 48, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);

      // 2. Ambient dust motes
      for (const m of this.ambientMotes) {
        ctx.fillStyle = `rgba(${biome.moteRgb}, ${m.alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2b. Biome weather: rain + lightning (storm) or slow snowfall (frost); stateless, driven by time
      if (biome.weather === 'rain') {
        ctx.strokeStyle = 'rgba(180, 205, 240, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i < 46; i++) {
          const fx = (i * 0.6180339) % 1;
          const x = (fx * (this.width + 80) + this.time * 70) % (this.width + 80) - 40;
          const y = (((i * 0.37) % 1) * this.height + this.time * (620 + (i % 5) * 60)) % (this.height + 40) - 20;
          ctx.moveTo(x, y);
          ctx.lineTo(x - 5, y + 16);
        }
        ctx.stroke();
        const ph = this.time % 9.3;
        if (ph < 0.22) {
          ctx.fillStyle = `rgba(210, 225, 255, ${(ph < 0.07 || (ph > 0.13 && ph < 0.2)) ? 0.16 : 0.05})`;
          ctx.fillRect(0, 0, this.width, this.height);
        }
      } else if (biome.weather === 'snow') {
        ctx.fillStyle = 'rgba(235, 248, 255, 0.55)';
        for (let i = 0; i < 40; i++) {
          const seed = (i * 0.6180339) % 1;
          const y = (((i * 0.433) % 1) * this.height + this.time * (22 + (i % 4) * 9)) % (this.height + 20) - 10;
          const x = seed * this.width + Math.sin(this.time * 0.8 + i) * 14;
          ctx.beginPath();
          ctx.arc(x, y, 1 + (i % 3) * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (biome.weather === 'fog') {
        for (let i = 0; i < 6; i++) {
          const x = ((i * 0.37 + this.time * (0.012 + i * 0.003)) % 1.4 - 0.2) * this.width;
          const y = this.height * (0.25 + (i % 3) * 0.25);
          const r = 120 + (i % 3) * 50;
          const g = ctx.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, `rgba(${biome.moteRgb}, 0.07)`);
          g.addColorStop(1, `rgba(${biome.moteRgb}, 0)`);
          ctx.fillStyle = g;
          ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
      } else if (biome.weather) {
        // dust drifts sideways, spores/bubbles float up, embers rise and flicker
        const up = biome.weather !== 'dust';
        const n = biome.weather === 'dust' ? 34 : 26;
        for (let i = 0; i < n; i++) {
          const seed = (i * 0.6180339) % 1;
          const sp = 14 + (i % 5) * 7;
          let x;
          let y;
          if (up) {
            y = this.height + 10 - ((((i * 0.433) % 1) * this.height + this.time * sp) % (this.height + 20));
            x = seed * this.width + Math.sin(this.time * 0.9 + i) * 10;
          } else {
            x = ((seed * this.width) + this.time * (30 + sp)) % (this.width + 20) - 10;
            y = ((i * 0.433) % 1) * this.height + Math.sin(this.time + i) * 6;
          }
          const flick = biome.weather === 'embers' ? 0.35 + 0.35 * Math.abs(Math.sin(this.time * 3 + i)) : 0.4;
          ctx.fillStyle = biome.weather === 'embers' ? `rgba(255, ${120 + (i % 4) * 25}, 60, ${flick})` : `rgba(${biome.moteRgb}, ${flick})`;
          ctx.beginPath();
          if (biome.weather === 'bubbles') {
            ctx.strokeStyle = `rgba(${biome.moteRgb}, 0.35)`;
            ctx.lineWidth = 1;
            ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
            ctx.stroke();
          } else {
            ctx.arc(x, y, biome.weather === 'dust' ? 0.9 : 1.3 + (i % 3) * 0.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 3. Firefly lure beacons
      for (const l of this.lures) {
        const a = Math.min(1, l.life / 1.5);
        const r = 45 + Math.sin(this.time * 4) * 8;
        const lg = ctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, r * 2.2);
        lg.addColorStop(0, `rgba(212, 255, 106, ${0.28 * a})`);
        lg.addColorStop(1, 'rgba(212, 255, 106, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(l.x, l.y, r * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Web segments (with equipped cosmetic web skin!)
      const isGoldenSpecies = this.speciesId === 'golden';
      const skin = this.getWebSkin();
      for (const s of this.physics.segments) {
        const isElastic = s.type === 'elastic';
        const stress = Math.min(1, s.strain * 1.6);
        ctx.beginPath();
        ctx.moveTo(s.a.x, s.a.y);
        ctx.lineTo(s.b.x, s.b.y);

        if (isElastic) {
          ctx.strokeStyle = `rgba(246, 196, 83, ${0.65 + stress * 0.3})`;
          ctx.lineWidth = 2.4;
        } else if (skin.aurora) {
          const hue = 165 + 120 * (0.5 + 0.5 * Math.sin(this.time * 0.9 + (s.a.x - s.a.y) * 0.012));
          ctx.strokeStyle = `hsla(${hue}, 85%, 76%, ${0.62 + stress * 0.34})`;
          ctx.lineWidth = 1.9;
        } else if (skin.rainbow) {
          const hue = (this.time * 45 + (s.a.x + s.a.y) * 0.25) % 360;
          ctx.strokeStyle = `hsla(${hue}, 88%, 74%, ${0.62 + stress * 0.34})`;
          ctx.lineWidth = 1.85;
        } else if (skin.id !== 'silver') {
          const [sr, sg, sb] = skin.rgb;
          ctx.strokeStyle = `rgba(${sr}, ${sg}, ${sb}, ${0.58 + stress * 0.38})`;
          ctx.lineWidth = 1.75;
        } else if (isGoldenSpecies) {
          ctx.strokeStyle = `rgba(255, 224, 140, ${0.58 + stress * 0.38})`;
          ctx.lineWidth = 1.75;
        } else {
          const r = Math.round(208 + stress * 47);
          const g = Math.round(230 - stress * 90);
          const b = Math.round(255 - stress * 110);
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${0.52 + stress * 0.4})`;
          ctx.lineWidth = 1.5;
        }
        ctx.stroke();

        // Dew drop glint
        if (s.dew !== null) {
          const dx = s.a.x + (s.b.x - s.a.x) * s.dew;
          const dy = s.a.y + (s.b.y - s.a.y) * s.dew;
          ctx.fillStyle = 'rgba(235, 248, 255, 0.72)';
          ctx.beginPath();
          ctx.arc(dx, dy, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. Anchor pins & branch silhouettes
      for (const n of this.physics.nodes) {
        if (!n.isAnchor) continue;
        // Draw subtle twig/branch silhouette from nearest edge to anchor
        const dLeft = n.x;
        const dRight = this.width - n.x;
        const dTop = n.y;
        const dBot = this.height - n.y;
        const minEdge = Math.min(dLeft, dRight, dTop, dBot);
        let bx = n.x;
        let by = n.y;
        if (minEdge === dLeft) bx = 0;
        else if (minEdge === dRight) bx = this.width;
        else if (minEdge === dTop) by = 0;
        else by = this.height;

        ctx.strokeStyle = biome.branchColor;
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(n.x, n.y);
        ctx.stroke();

        // Outer soft ring
        ctx.fillStyle = 'rgba(180, 215, 255, 0.16)';
        ctx.beginPath();
        ctx.arc(n.x, n.y, 10, 0, Math.PI * 2);
        ctx.fill();

        // Core pin
        ctx.fillStyle = '#dcecff';
        ctx.beginPath();
        ctx.arc(n.x, n.y, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5a. Active spider route glow along web segments
      if (this.spider.path.length > 0 && this.spider.node) {
        ctx.save();
        ctx.strokeStyle = 'rgba(140, 225, 255, 0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(this.spider.x, this.spider.y);
        for (const pNode of this.spider.path) {
          ctx.lineTo(pNode.x, pNode.y);
        }
        if (this.spider.targetInsect) {
          ctx.lineTo(this.spider.targetInsect.x, this.spider.targetInsect.y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 5a2. Wind gust streaks
      if (this.windStreaks.length > 0) {
        ctx.save();
        ctx.lineWidth = 1.4;
        for (const ws of this.windStreaks) {
          const a = Math.max(0, ws.life * 0.35);
          ctx.strokeStyle = `rgba(195, 225, 255, ${a})`;
          ctx.beginPath();
          ctx.moveTo(ws.x, ws.y);
          ctx.lineTo(ws.x - this.windDir * ws.len, ws.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 5b. Blocked path feedback line (when web is disconnected)
      if (this.blockedFlash) {
        const bf = this.blockedFlash;
        const alpha = Math.max(0, bf.life / 0.7);
        ctx.save();
        ctx.setLineDash([5, 6]);
        ctx.strokeStyle = `rgba(255, 107, 122, ${0.75 * alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bf.x1, bf.y1);
        ctx.lineTo(bf.x2, bf.y2);
        ctx.stroke();
        ctx.restore();
      }

      // 6. Preview line while weaving
      if (this.pointer.active && this.tool !== 'cut' && this.pointer.startSnap) {
        const sx = this.pointer.startSnap.x;
        const sy = this.pointer.startSnap.y;
        const ex = this.pointer.endSnap ? this.pointer.endSnap.x : this.pointer.x;
        const ey = this.pointer.endSnap ? this.pointer.endSnap.y : this.pointer.y;
        const len = dist(sx, sy, ex, ey);
        const cost = this.computeSilkCost(len, this.tool);
        const canAfford = this.silk >= cost;

        ctx.save();
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.lineWidth = this.tool === 'elastic' ? 2.5 : 1.8;
        ctx.strokeStyle = !canAfford
          ? 'rgba(255, 95, 110, 0.85)'
          : this.tool === 'elastic'
            ? 'rgba(246, 196, 83, 0.9)'
            : 'rgba(220, 240, 255, 0.88)';
        ctx.stroke();
        ctx.restore();

        // Snap target ring
        if (this.pointer.endSnap) {
          ctx.strokeStyle = canAfford ? '#9ef0ff' : '#ff6b7a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(ex, ey, 11, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // 7. Cut trail
      if (this.pointer.cutTrail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 1; i < this.pointer.cutTrail.length; i++) {
          const p0 = this.pointer.cutTrail[i - 1];
          const p1 = this.pointer.cutTrail[i];
          ctx.strokeStyle = `rgba(255, 107, 122, ${Math.max(0, p1.life * 4)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 8. Cocoons
      for (const c of this.cocoons) {
        const alpha = Math.min(1, c.life / 1.2);
        ctx.save();
        ctx.translate(c.x, c.y);
        if (artReady('cocoon')) {
          if (c.glow) {
            const g = ctx.createRadialGradient(0, 0, 1, 0, 0, c.r * 2.2);
            g.addColorStop(0, `rgba(212, 255, 106, ${0.5 * alpha})`);
            g.addColorStop(1, 'rgba(212, 255, 106, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(0, 0, c.r * 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
          const size = c.r * 2.7;
          ctx.rotate(0.3);
          ctx.globalAlpha = alpha;
          ctx.drawImage(ART.cocoon, -size / 2, -size / 2, size, size);
          ctx.restore();
          continue;
        }
        ctx.fillStyle = c.glow
          ? `rgba(220, 255, 150, ${0.82 * alpha})`
          : `rgba(232, 242, 255, ${0.78 * alpha})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, c.r * 0.72, c.r * 1.15, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 9. Insects
      for (const ins of this.insects) {
        this.drawInsect(ctx, ins);
      }

      // 10. Spider
      this.drawSpider(ctx);

      // 10b. Volt Spider lightning bolts
      for (const b of this.lightningBolts) {
        const alpha = Math.max(0, b.life / 0.32);
        ctx.save();
        ctx.strokeStyle = `rgba(110, 231, 255, ${alpha})`;
        ctx.lineWidth = 2.6;
        ctx.shadowColor = '#6ee7ff';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        const mx = (b.x1 + b.x2) * 0.5 + (Math.random() - 0.5) * 18;
        const my = (b.y1 + b.y2) * 0.5 + (Math.random() - 0.5) * 18;
        ctx.lineTo(mx, my);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
        ctx.restore();
      }

      // 11. Particles
      for (const p of this.particles) {
        const a = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 12. Floating texts
      ctx.save();
      ctx.font = '800 14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      for (const ft of this.floatingTexts) {
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.restore();
    }

    drawInsect(ctx, ins) {
      ctx.save();
      ctx.translate(ins.x, ins.y);

      // Escape countdown ring when trapped
      if (ins.state === 'trapped') {
        const frac = Math.max(0, ins.escapeLeft / (ins.maxEscape || ins.spec.escapeTime));
        ctx.strokeStyle =
          ins.type === 'wasp' || ins.spec.isBoss
            ? 'rgba(255, 107, 122, 0.9)'
            : 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = ins.spec.isBoss ? 3 : 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, ins.spec.radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
        ctx.stroke();
      }

      const angle = ins.state === 'flying' ? Math.atan2(ins.vy, ins.vx) : Math.sin(this.time * 12) * 0.4;
      ctx.rotate(angle);

      // Boss crimson-gold aura
      if (ins.spec.isBoss) {
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
        g.addColorStop(0, 'rgba(255, 120, 60, 0.55)');
        g.addColorStop(1, 'rgba(255, 60, 90, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 34, 0, Math.PI * 2);
        ctx.fill();
      }

      // Firefly glow
      if (ins.type === 'firefly') {
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
        g.addColorStop(0, 'rgba(212, 255, 106, 0.75)');
        g.addColorStop(1, 'rgba(212, 255, 106, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.fill();
      }

      // Painted sprite (head faces +x after the extra 90° turn); wing flutter = slight squash
      const insectKey = ins.artKey && artReady(ins.artKey) ? ins.artKey : 'in_' + ins.type;
      if (ins.alpha && ins.alpha < 1) ctx.globalAlpha *= ins.alpha;
      if (ins.trick === 'fade' && ins.trickActive > 0) ctx.globalAlpha *= 0.18;
      if (artReady(insectKey)) {
        const size = ins.spec.radius * (ins.spriteScale || INSECT_SPRITE_SCALE[ins.type] || 4.4);
        const flutter = ins.state === 'flying' ? 1 + Math.sin(ins.wingPhase) * 0.07 : 1;
        ctx.rotate(Math.PI / 2);
        ctx.scale(flutter, 1);
        ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
        ctx.shadowBlur = 7;
        ctx.drawImage(ART[insectKey], -size / 2, -size / 2, size, size);
        ctx.restore();
        return;
      }

      // Fluttering wings
      const wingSpread = 0.55 + Math.sin(ins.wingPhase) * 0.45;
      ctx.fillStyle = ins.spec.wingColor;
      ctx.beginPath();
      ctx.ellipse(-1, -ins.spec.radius * wingSpread, ins.spec.radius * 0.85, ins.spec.radius * 0.42, -0.4, 0, Math.PI * 2);
      ctx.ellipse(-1, ins.spec.radius * wingSpread, ins.spec.radius * 0.85, ins.spec.radius * 0.42, 0.4, 0, Math.PI * 2);
      ctx.fill();

      // Body
      ctx.fillStyle = ins.spec.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, ins.spec.radius * 0.95, ins.spec.radius * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      // Wasp & Boss stripes
      if (ins.type === 'wasp' || ins.spec.isBoss) {
        ctx.strokeStyle = '#181410';
        ctx.lineWidth = ins.spec.isBoss ? 3 : 2;
        const h = ins.spec.isBoss ? 9 : 5;
        ctx.beginPath();
        ctx.moveTo(-ins.spec.radius * 0.35, -h);
        ctx.lineTo(-ins.spec.radius * 0.35, h);
        ctx.moveTo(ins.spec.radius * 0.2, -h);
        ctx.lineTo(ins.spec.radius * 0.2, h);
        ctx.stroke();
      }

      // Boss stinger & glowing eyes
      if (ins.spec.isBoss) {
        ctx.fillStyle = '#ff4d6d';
        ctx.beginPath();
        ctx.moveTo(-ins.spec.radius * 0.95, -3);
        ctx.lineTo(-ins.spec.radius * 1.38, 0);
        ctx.lineTo(-ins.spec.radius * 0.95, 3);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ff3b5c';
        ctx.beginPath();
        ctx.arc(ins.spec.radius * 0.65, -3.5, 2.2, 0, Math.PI * 2);
        ctx.arc(ins.spec.radius * 0.65, 3.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawSpider(ctx) {
      const sp = this.spider;
      const spec = this.getSpecies();
      const sc = spec.bodyScale || 1.0;
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(sp.angle);
      ctx.scale(sc, sc);

      // Volt spider electric aura
      if (spec.id === 'volt') {
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 22);
        g.addColorStop(0, 'rgba(110, 231, 255, 0.35)');
        g.addColorStop(1, 'rgba(110, 231, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
      }

      // Painted sprite: subtle gait wobble; blinks while stunned
      const spiderKey = 'sp_' + spec.id;
      if (artReady(spiderKey)) {
        const wobble = Math.sin(sp.walkPhase * 2) * 0.05;
        const size = SPIDER_SPRITE_SIZE;
        ctx.rotate(Math.PI / 2 + wobble);
        if (sp.stunTimer > 0) {
          ctx.globalAlpha = 0.45 + 0.4 * Math.abs(Math.sin(this.time * 18));
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 0.55);
          g.addColorStop(0, 'rgba(255, 123, 137, 0.55)');
          g.addColorStop(1, 'rgba(255, 123, 137, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
        ctx.shadowBlur = 7;
        ctx.drawImage(ART[spiderKey], -size / 2, -size / 2, size, size);
        ctx.restore();
        return;
      }

      // Procedural vector fallback (scaled slightly larger to match updated sprite size)
      ctx.scale(1.22, 1.22);

      // 8 articulated legs
      ctx.strokeStyle = sp.stunTimer > 0 ? '#ff7b89' : spec.legColor;
      ctx.lineWidth = spec.id === 'tarantula' ? 2.4 : 1.8;
      ctx.lineCap = 'round';
      const legAngles = [-1.1, -0.65, -0.25, 0.25];
      for (let side of [-1, 1]) {
        legAngles.forEach((baseA, idx) => {
          const swing = Math.sin(sp.walkPhase + idx * 1.4 + (side > 0 ? 0 : Math.PI)) * 0.18;
          const a1 = side * (Math.PI * 0.5 + baseA * 0.75 + swing);
          const kneeX = Math.cos(a1) * 11;
          const kneeY = Math.sin(a1) * 11;
          const footX = Math.cos(a1 + side * 0.22) * 19;
          const footY = Math.sin(a1 + side * 0.22) * 19;

          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(kneeX, kneeY);
          ctx.lineTo(footX, footY);
          ctx.stroke();
        });
      }

      // Abdomen
      ctx.fillStyle = spec.bodyFill;
      ctx.strokeStyle = spec.stroke;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(-7, 0, 8.5, 6.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Species-specific dorsal marking
      if (spec.id === 'widow') {
        ctx.fillStyle = '#ff3b5c';
        ctx.beginPath();
        ctx.moveTo(-10.5, -2.6);
        ctx.lineTo(-7, 0);
        ctx.lineTo(-10.5, 2.6);
        ctx.moveTo(-3.5, -2.6);
        ctx.lineTo(-7, 0);
        ctx.lineTo(-3.5, 2.6);
        ctx.fill();
      } else if (spec.id === 'volt') {
        ctx.strokeStyle = '#6ee7ff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-11, -2);
        ctx.lineTo(-7.5, 1.5);
        ctx.lineTo(-6.5, -1.5);
        ctx.lineTo(-3, 2);
        ctx.stroke();
      } else if (spec.id === 'tarantula') {
        ctx.strokeStyle = '#ff8a4c';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-10, -4);
        ctx.lineTo(-10, 4);
        ctx.moveTo(-6, -4.5);
        ctx.lineTo(-6, 4.5);
        ctx.stroke();
      } else {
        ctx.strokeStyle = spec.id === 'golden' ? 'rgba(255, 224, 130, 0.85)' : 'rgba(215, 236, 255, 0.55)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(-4, 0);
        ctx.moveTo(-7, -3);
        ctx.lineTo(-7, 3);
        ctx.stroke();
      }

      // Cephalothorax (head)
      ctx.fillStyle = spec.headFill;
      ctx.beginPath();
      ctx.arc(4, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();

      // Glowing eyes (Jumper has larger expressive front eyes!)
      const eyeR = spec.id === 'jumper' ? 1.85 : 1.35;
      ctx.fillStyle = spec.eyeColor;
      ctx.beginPath();
      ctx.arc(7.5, -2.1, eyeR, 0, Math.PI * 2);
      ctx.arc(7.5, 2.1, eyeR, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    loop(now) {
      // Schedule the next frame first: an exception in one frame must never stop the game for good
      requestAnimationFrame((t) => this.loop(t));
      const dt = Math.max(0, Math.min(0.033, (now - this.lastFrame) / 1000 || 0));
      this.lastFrame = now;
      this.time += dt;

      try {
        this.physics.step(this.time);
        if (this.running && !this.pausedForModal) {
          this.updateInsects(dt);
          this.updateSpider(dt);
        }
        this.updateEffects(dt);
      } catch (err) {
        this.reportFrameError('update', err);
      }
      try {
        this.render();
      } catch (err) {
        this.reportFrameError('render', err);
        try {
          this.ctx.restore();
          this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
          this.ctx.globalAlpha = 1;
        } catch (_) {}
      }
    }

    reportFrameError(where, err) {
      this.frameErrors = (this.frameErrors || 0) + 1;
      if (global.SilkErrors) global.SilkErrors.report('frame-' + where, err && err.message, err && err.stack);
      if (this.frameErrors === 1) console.error('Silkbound frame error', err);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    global.silkboundGame = new SilkboundGame();
  });
})(window);
