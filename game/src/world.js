// The arena itself: wave spawning, collisions, scoring, combos and
// power-ups. World owns the lists; main.js owns the state machine and
// calls update() once per frame while playing.
import { PLAYER, POWERUP, SPORE, VIEW, waveClearBonus, waveComposition, waveSpeedScale } from './config.js';
import {
  burst, circlesHit, makeEnemy, makeFloater, makeParticle, makePowerup, makeSpore,
  moveBullet, moveEnemy, moveFloater, moveParticle, movePlayer, movePowerup, moveSpore,
  playerBullets,
} from './entities.js';
import { edgePoint, rand } from './random.js';

export class World {
  constructor(rng, sound) {
    this.rng = rng;
    this.sound = sound;
    this.reset();
  }

  reset() {
    const rng = this.rng;
    this.player = null;
    this.bullets = [];
    this.enemies = [];
    this.enemyBullets = [];
    this.spores = [];
    this.powerups = [];
    this.particles = [];
    this.floaters = [];
    this.score = 0;
    this.wave = 0;
    this.waveState = 'idle'; // idle | spawning | fighting | clear
    this.waveTimer = 0;
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.bestCombo = 0;
    this.kills = 0;
    this.shake = 0;
    this.flash = 0;
    this.slowmo = 0;
    this.stars = [];
    for (let i = 0; i < 90; i++) {
      this.stars.push({
        x: rand(rng, 0, VIEW.w), y: rand(rng, 0, VIEW.h),
        z: rand(rng, 0.3, 1), size: rand(rng, 0.6, 2.2),
      });
    }
    this.nebulae = [
      { x: 180, y: 140, r: 260 },
      { x: 780, y: 480, r: 300 },
      { x: 700, y: 110, r: 200 },
    ];
  }

  start(player) {
    this.player = player;
    this.score = 0;
    this.wave = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.kills = 0;
    this.beginWave();
  }

  beginWave() {
    this.wave += 1;
    this.waveState = 'spawning';
    this.spawnQueue = waveComposition(this.wave);
    this.spawnTimer = 0.4;
    this.waveTimer = 0;
    this.sound.waveStart();
  }

  spawnOne() {
    const type = this.spawnQueue.shift();
    if (!type) return;
    const p = edgePoint(this.rng, VIEW.w, VIEW.h, 36);
    this.enemies.push(makeEnemy(type, p.x, p.y, waveSpeedScale(this.wave), this.rng));
  }

  update(input, dt) {
    const p = this.player;
    if (!p || !p.alive) return 'dead';
    const timeScale = this.slowmo > 0 ? 0.45 : 1;
    if (this.slowmo > 0) this.slowmo -= dt;

    // Waves: spawn queue drains, then fight until the arena is empty.
    if (this.waveState === 'spawning') {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnOne();
        this.spawnTimer = Math.max(0.25, 0.9 - this.wave * 0.05);
        if (this.spawnQueue.length === 0) this.waveState = 'fighting';
      }
    } else if (this.waveState === 'fighting' && this.enemies.length === 0) {
      this.waveState = 'clear';
      this.waveTimer = 2.2;
      const bonus = waveClearBonus(this.wave);
      this.score += bonus;
      this.floaters.push(makeFloater(VIEW.w / 2, VIEW.h / 2 - 40, `WAVE ${this.wave} CLEAR  +${bonus}`, '#fbbf24', 26));
      this.sound.powerup();
    } else if (this.waveState === 'clear') {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) this.beginWave();
    }

    movePlayer(p, input, dt, timeScale);
    if (p.fireTimer <= 0 && input.firing) {
      const shots = playerBullets(p, input);
      if (shots.length > 0) {
        this.bullets.push(...shots);
        this.sound.shoot();
        // Muzzle spark.
        this.particles.push(makeParticle(
          p.x + Math.cos(p.angle) * (p.radius + 8),
          p.y + Math.sin(p.angle) * (p.radius + 8),
          Math.cos(p.angle) * 120, Math.sin(p.angle) * 120,
          0.12, 3, '#fde68a',
        ));
      }
    }
    // Engine trail.
    p.trailTimer -= dt;
    if (p.trailTimer <= 0 && (Math.abs(p.vx) + Math.abs(p.vy)) > 60) {
      p.trailTimer = 0.03;
      this.particles.push(makeParticle(
        p.x - Math.cos(p.angle) * p.radius, p.y - Math.sin(p.angle) * p.radius,
        -p.vx * 0.1, -p.vy * 0.1, 0.35, 3, '#5eead4',
      ));
    }

    for (const e of this.enemies) {
      moveEnemy(e, p, dt, timeScale, this.rng, (x, y, a, speed) => {
        this.enemyBullets.push({
          kind: 'ebullet', x, y,
          vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
          radius: 6, life: 4, dead: false,
        });
      });
    }
    for (const b of this.bullets) moveBullet(b, dt);
    for (const b of this.enemyBullets) moveBullet(b, dt);
    for (const s of this.spores) moveSpore(s, dt);
    for (const u of this.powerups) movePowerup(u, dt);
    for (const pt of this.particles) moveParticle(pt, dt);
    for (const f of this.floaters) moveFloater(f, dt);

    this.collide();
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) this.combo = 0;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.2);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.5);

    this.bullets = this.bullets.filter((b) => !b.dead);
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.enemyBullets = this.enemyBullets.filter((b) => !b.dead);
    this.spores = this.spores.filter((s) => !s.dead);
    this.powerups = this.powerups.filter((u) => !u.dead);
    this.particles = this.particles.filter((pt) => !pt.dead);
    this.floaters = this.floaters.filter((f) => !f.dead);
    return 'alive';
  }

  collide() {
    const p = this.player;
    const rng = this.rng;

    // Player bullets vs enemies.
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const e of this.enemies) {
        if (e.dead || e.spawnTimer > 0) continue;
        if (circlesHit(b, e)) {
          b.dead = true;
          e.hp -= 1;
          burst(this.particles, b.x, b.y, '#fde68a', 4, 120, rng);
          if (e.hp <= 0) this.killEnemy(e);
          break;
        }
      }
    }

    // Enemies vs player.
    if (p.invuln <= 0) {
      for (const e of this.enemies) {
        if (e.dead || e.spawnTimer > 0) continue;
        if (circlesHit(p, e)) {
          this.hurtPlayer(`rammed by a ${e.type}`);
          break;
        }
      }
      if (p.alive && p.invuln <= 0) {
        for (const b of this.enemyBullets) {
          if (b.dead) continue;
          if (circlesHit(p, b)) {
            b.dead = true;
            this.hurtPlayer('hit by a spinner orb');
            break;
          }
        }
      }
    }

    // Spores vs player: the harvest. Danger bonus when an enemy is near.
    for (const s of this.spores) {
      if (s.dead) continue;
      if (circlesHit(p, s)) {
        s.dead = true;
        const nearDanger = this.enemies.some(
          (e) => !e.dead && (e.x - s.x) ** 2 + (e.y - s.y) ** 2 < SPORE.dangerRadius ** 2,
        );
        this.combo += 1;
        this.comboTimer = SPORE.comboWindow;
        if (this.combo > this.bestCombo) this.bestCombo = this.combo;
        const mult = Math.min(this.combo, SPORE.comboMax) * (nearDanger ? SPORE.dangerMultiplier : 1);
        const value = SPORE.baseValue * mult;
        this.score += value;
        const label = nearDanger ? `+${value} DANGER!` : `+${value}`;
        this.floaters.push(makeFloater(s.x, s.y - 10, label, nearDanger ? '#fbbf24' : '#a3e635', nearDanger ? 18 : 14));
        burst(this.particles, s.x, s.y, '#a3e635', 6, 90, rng);
        if (nearDanger) this.sound.dangerPickup(this.combo);
        else this.sound.pickup(this.combo);
      }
    }

    // Power-ups vs player.
    for (const u of this.powerups) {
      if (u.dead) continue;
      if (circlesHit(p, u)) {
        u.dead = true;
        this.applyPowerup(u.type);
      }
    }
  }

  killEnemy(e) {
    e.dead = true;
    this.kills += 1;
    this.score += e.score;
    burst(this.particles, e.x, e.y, e.color, 16, 260, this.rng);
    burst(this.particles, e.x, e.y, '#ffffff', 6, 160, this.rng);
    this.floaters.push(makeFloater(e.x, e.y - 14, `+${e.score}`, '#f1f5f9', 14));
    this.sound.enemyDie();
    this.shake = Math.min(0.5, this.shake + 0.12);
    // Drop spores where it died.
    for (let i = 0; i < e.sporeDrops; i++) {
      this.spores.push(makeSpore(e.x + (this.rng() - 0.5) * 30, e.y + (this.rng() - 0.5) * 30, this.rng));
    }
    // Splitters burst into mites.
    if (e.type === 'splitter') {
      for (let i = 0; i < 2; i++) {
        const m = makeEnemy('mite', e.x + (this.rng() - 0.5) * 24, e.y + (this.rng() - 0.5) * 24, waveSpeedScale(this.wave), this.rng);
        m.spawnTimer = 0.15;
        this.enemies.push(m);
      }
    }
    // Rare power-up drop.
    const roll = this.rng();
    if (roll < POWERUP.lifeChance) {
      this.powerups.push(makePowerup(e.x, e.y, 'life', this.rng));
    } else if (roll < POWERUP.lifeChance + POWERUP.dropChance) {
      const kinds = ['spread', 'shield', 'slow'];
      this.powerups.push(makePowerup(e.x, e.y, kinds[Math.floor(this.rng() * kinds.length)], this.rng));
    }
  }

  applyPowerup(type) {
    const p = this.player;
    if (type === 'spread') {
      p.spreadTimer = POWERUP.spreadTime;
      this.floaters.push(makeFloater(p.x, p.y - 24, 'TRIPLE SHOT!', '#5eead4', 18));
    } else if (type === 'shield') {
      p.shield = true;
      this.floaters.push(makeFloater(p.x, p.y - 24, 'SHIELD UP!', '#38bdf8', 18));
    } else if (type === 'slow') {
      this.slowmo = POWERUP.slowTime;
      this.floaters.push(makeFloater(p.x, p.y - 24, 'SLOW-MO!', '#c77dff', 18));
    } else if (type === 'life') {
      p.lives += 1;
      this.floaters.push(makeFloater(p.x, p.y - 24, '+1 LIFE!', '#fb7185', 18));
    }
    this.sound.powerup();
  }

  hurtPlayer(cause) {
    const p = this.player;
    if (p.shield) {
      p.shield = false;
      p.invuln = 1.2;
      burst(this.particles, p.x, p.y, '#38bdf8', 18, 240, this.rng);
      this.floaters.push(makeFloater(p.x, p.y - 24, 'SHIELD DOWN', '#38bdf8', 16));
      this.sound.playerHit();
      return;
    }
    p.lives -= 1;
    p.invuln = PLAYER.invulnTime;
    this.shake = 0.6;
    this.flash = 0.7;
    this.combo = 0;
    this.lastDeathCause = cause;
    burst(this.particles, p.x, p.y, '#fb7185', 24, 300, this.rng);
    this.sound.playerHit();
    if (p.lives <= 0) {
      p.alive = false;
      burst(this.particles, p.x, p.y, '#5eead4', 40, 380, this.rng);
      burst(this.particles, p.x, p.y, '#fbbf24', 20, 260, this.rng);
      this.sound.gameOver();
    }
  }
}
