// NOVA HARVEST — tuning constants. One place holds every number the
// designers tune, so balancing a wave never means hunting through logic.
export const VIEW = { w: 960, h: 640 };

export const PLAYER = {
  radius: 14,
  accel: 2600,
  maxSpeed: 340,
  drag: 0.86,
  fireInterval: 0.16,
  bulletSpeed: 620,
  bulletRadius: 4,
  startLives: 3,
  invulnTime: 2.0,
  trailEvery: 0.03,
};

export const ENEMY = {
  thorn:   { radius: 16, hp: 1, speed: 95,  score: 50,  sporeDrops: 2, color: '#ff5d73' },
  darter:  { radius: 12, hp: 1, speed: 150, score: 80,  sporeDrops: 2, color: '#ffb347' },
  spinner: { radius: 18, hp: 2, speed: 70,  score: 120, sporeDrops: 3, color: '#c77dff' },
  splitter:{ radius: 22, hp: 2, speed: 60,  score: 100, sporeDrops: 2, color: '#5df2a6' },
  mite:    { radius: 8,  hp: 1, speed: 210, score: 30,  sporeDrops: 1, color: '#7ef0d4' },
};

export const SPORE = {
  radius: 7,
  lifetime: 4.0,
  baseValue: 10,
  dangerRadius: 150,
  dangerMultiplier: 2,
  comboWindow: 3.0,
  comboMax: 8,
};

export const POWERUP = {
  radius: 12,
  lifetime: 9.0,
  dropChance: 0.09,
  lifeChance: 0.012,
  spreadTime: 10,
  slowTime: 4,
};

// Wave n fields this many enemies, mixed by unlock wave. Counts grow
// gently so wave 1 teaches and wave 8+ punishes.
export function waveComposition(n) {
  const total = Math.min(6 + n * 2, 34);
  const list = [];
  for (let i = 0; i < total; i++) {
    const roll = Math.random();
    if (n >= 4 && roll < 0.14) list.push('splitter');
    else if (n >= 3 && roll < 0.36) list.push('spinner');
    else if (n >= 2 && roll < 0.62) list.push('darter');
    else list.push('thorn');
  }
  return list;
}

export function waveSpeedScale(n) {
  return 1 + Math.min(0.6, (n - 1) * 0.06);
}

export function waveClearBonus(n) {
  return 100 + n * 50;
}

export const PALETTE = {
  bg0: '#070417',
  bg1: '#12082e',
  nebulaA: 'rgba(124, 58, 237, 0.20)',
  nebulaB: 'rgba(8, 145, 178, 0.16)',
  nebulaC: 'rgba(219, 39, 119, 0.12)',
  player: '#5eead4',
  playerCore: '#ecfeff',
  bullet: '#fde68a',
  spore: '#a3e635',
  sporeCore: '#f7fee7',
  heart: '#fb7185',
  text: '#f1f5f9',
  dim: '#94a3b8',
  gold: '#fbbf24',
};
