// Every moving thing in the arena: the skiff, its bullets, the four
// enemy kinds (plus mites), spores, power-ups, particles and floating
// score text. Entities hold state only; world.js moves them and decides
// what collides, render.js draws them.
import { ENEMY, PLAYER, POWERUP, SPORE, VIEW } from './config.js';
import { angleTo, clamp, dist2, rand, TAU } from './random.js';

export function makePlayer(x, y) {
  return {
    kind: 'player',
    x, y,
    vx: 0, vy: 0,
    radius: PLAYER.radius,
    angle: -Math.PI / 2,
    fireTimer: 0,
    trailTimer: 0,
    invuln: 0,
    lives: PLAYER.startLives,
    shield: false,
    spreadTimer: 0,
    slowTimer: 0,
    alive: true,
  };
}

export function makeBullet(x, y, angle, speed) {
  return {
    kind: 'bullet',
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: PLAYER.bulletRadius,
    life: 1.1,
    dead: false,
  };
}

export function makeEnemy(type, x, y, speedScale, rng) {
  const def = ENEMY[type];
  return {
    kind: 'enemy',
    type,
    x, y,
    vx: 0, vy: 0,
    radius: def.radius,
    hp: def.hp,
    maxHp: def.hp,
    speed: def.speed * speedScale * rand(rng, 0.9, 1.15),
    score: def.score,
    sporeDrops: def.sporeDrops,
    color: def.color,
    angle: rand(rng, 0, TAU),
    // Darter state: drift, then telegraph, then lunge.
    state: 'drift',
    stateTimer: rand(rng, 0.6, 1.6),
    shootTimer: rand(rng, 1.2, 2.4),
    spawnTimer: 0.35,
    wobble: rand(rng, 0, TAU),
    dead: false,
  };
}

export function makeSpore(x, y, rng) {
  const a = rand(rng, 0, TAU);
  return {
    kind: 'spore',
    x, y,
    vx: Math.cos(a) * rand(rng, 20, 70),
    vy: Math.sin(a) * rand(rng, 20, 70),
    radius: SPORE.radius,
    life: SPORE.lifetime,
    maxLife: SPORE.lifetime,
    pulse: rand(rng, 0, TAU),
    dead: false,
  };
}

export function makePowerup(x, y, type, rng) {
  return {
    kind: 'powerup',
    type,
    x, y,
    vx: rand(rng, -25, 25),
    vy: rand(rng, -25, 25),
    radius: POWERUP.radius,
    life: POWERUP.lifetime,
    maxLife: POWERUP.lifetime,
    pulse: rand(rng, 0, TAU),
    dead: false,
  };
}

export function makeParticle(x, y, vx, vy, life, size, color) {
  return { x, y, vx, vy, life, maxLife: life, size, color, dead: false };
}

export function burst(particles, x, y, color, count, speed, rng) {
  for (let i = 0; i < count; i++) {
    const a = rand(rng, 0, TAU);
    const s = rand(rng, speed * 0.3, speed);
    particles.push(makeParticle(
      x, y,
      Math.cos(a) * s, Math.sin(a) * s,
      rand(rng, 0.3, 0.8),
      rand(rng, 2, 5),
      color,
    ));
  }
}

export function makeFloater(x, y, text, color, size = 16) {
  return { x, y, text, color, size, life: 1.1, maxLife: 1.1, dead: false };
}

// --- per-frame movement, no collisions here ---------------------------

export function movePlayer(p, input, dt, timeScale) {
  const mv = input.moveVector();
  if (input.touchActive) {
    // Touch drag: steer toward the finger, fire while touching.
    const dx = input.touchX - p.x;
    const dy = input.touchY - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 12) {
      p.vx += (dx / d) * PLAYER.accel * dt;
      p.vy += (dy / d) * PLAYER.accel * dt;
    }
    p.angle = Math.atan2(dy, dx);
  } else {
    p.vx += mv.x * PLAYER.accel * dt;
    p.vy += mv.y * PLAYER.accel * dt;
    p.angle = angleTo(p.x, p.y, input.mouseX, input.mouseY);
  }
  p.vx *= Math.pow(PLAYER.drag, dt * 60);
  p.vy *= Math.pow(PLAYER.drag, dt * 60);
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > PLAYER.maxSpeed) {
    p.vx = (p.vx / sp) * PLAYER.maxSpeed;
    p.vy = (p.vy / sp) * PLAYER.maxSpeed;
  }
  p.x = clamp(p.x + p.vx * dt * timeScale, p.radius, VIEW.w - p.radius);
  p.y = clamp(p.y + p.vy * dt * timeScale, p.radius, VIEW.h - p.radius);
  if (p.invuln > 0) p.invuln -= dt;
  if (p.spreadTimer > 0) p.spreadTimer -= dt;
  if (p.slowTimer > 0) p.slowTimer -= dt;
  p.fireTimer -= dt;
}

export function playerBullets(p, input) {
  if (p.fireTimer > 0 || !input.firing) return [];
  p.fireTimer = PLAYER.fireInterval;
  const out = [makeBullet(
    p.x + Math.cos(p.angle) * (p.radius + 6),
    p.y + Math.sin(p.angle) * (p.radius + 6),
    p.angle, PLAYER.bulletSpeed,
  )];
  if (p.spreadTimer > 0) {
    out.push(makeBullet(p.x, p.y, p.angle - 0.22, PLAYER.bulletSpeed));
    out.push(makeBullet(p.x, p.y, p.angle + 0.22, PLAYER.bulletSpeed));
  }
  return out;
}

export function moveEnemy(e, player, dt, timeScale, rng, onShoot) {
  if (e.spawnTimer > 0) {
    e.spawnTimer -= dt;
    return;
  }
  const s = e.speed * timeScale;
  e.wobble += dt * 3;
  if (e.type === 'thorn' || e.type === 'mite') {
    // Chasers: home in on the skiff with a slight sine wobble.
    const a = angleTo(e.x, e.y, player.x, player.y) + Math.sin(e.wobble) * 0.25;
    e.vx = Math.cos(a) * s;
    e.vy = Math.sin(a) * s;
    e.angle = a;
  } else if (e.type === 'darter') {
    e.stateTimer -= dt;
    if (e.state === 'drift') {
      const a = angleTo(e.x, e.y, player.x, player.y);
      e.vx = Math.cos(a) * s * 0.45;
      e.vy = Math.sin(a) * s * 0.45;
      e.angle = a;
      if (e.stateTimer <= 0) { e.state = 'aim'; e.stateTimer = 0.45; }
    } else if (e.state === 'aim') {
      // Telegraph: freeze and flash before the lunge.
      e.vx *= 0.8;
      e.vy *= 0.8;
      e.angle = angleTo(e.x, e.y, player.x, player.y);
      if (e.stateTimer <= 0) {
        e.state = 'lunge';
        e.stateTimer = 0.5;
        e.vx = Math.cos(e.angle) * s * 3.4;
        e.vy = Math.sin(e.angle) * s * 3.4;
      }
    } else {
      if (e.stateTimer <= 0) { e.state = 'drift'; e.stateTimer = rand(rng, 0.8, 1.8); }
    }
  } else if (e.type === 'spinner') {
    // Keep a ring distance and fire slow orbs at the skiff.
    const d = Math.hypot(player.x - e.x, player.y - e.y) || 1;
    const want = 260;
    const toward = d > want ? 1 : -0.7;
    const a = angleTo(e.x, e.y, player.x, player.y);
    e.vx = Math.cos(a) * s * toward;
    e.vy = Math.sin(a) * s * toward;
    e.angle += dt * 1.5;
    e.shootTimer -= dt;
    if (e.shootTimer <= 0 && d < 520) {
      e.shootTimer = rand(rng, 1.8, 2.6);
      onShoot(e.x, e.y, a, 130);
    }
  } else if (e.type === 'splitter') {
    const a = angleTo(e.x, e.y, player.x, player.y);
    e.vx = Math.cos(a) * s;
    e.vy = Math.sin(a) * s;
    e.angle += dt * 2;
  }
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  // Soft bounce off the arena walls so nothing gets stuck outside.
  if (e.x < e.radius) { e.x = e.radius; e.vx = Math.abs(e.vx); }
  if (e.x > VIEW.w - e.radius) { e.x = VIEW.w - e.radius; e.vx = -Math.abs(e.vx); }
  if (e.y < e.radius) { e.y = e.radius; e.vy = Math.abs(e.vy); }
  if (e.y > VIEW.h - e.radius) { e.y = VIEW.h - e.radius; e.vy = -Math.abs(e.vy); }
}

export function moveBullet(b, dt) {
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.life -= dt;
  if (b.life <= 0 || b.x < -20 || b.x > VIEW.w + 20 || b.y < -20 || b.y > VIEW.h + 20) b.dead = true;
}

export function moveSpore(s, dt) {
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.vx *= 0.96;
  s.vy *= 0.96;
  s.life -= dt;
  s.pulse += dt * 6;
  if (s.life <= 0) s.dead = true;
  if (s.x < s.radius) s.x = s.radius;
  if (s.x > VIEW.w - s.radius) s.x = VIEW.w - s.radius;
  if (s.y < s.radius) s.y = s.radius;
  if (s.y > VIEW.h - s.radius) s.y = VIEW.h - s.radius;
}

export function movePowerup(p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.vx *= 0.97;
  p.vy *= 0.97;
  p.life -= dt;
  p.pulse += dt * 5;
  if (p.life <= 0) p.dead = true;
}

export function moveParticle(p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.vx *= 0.94;
  p.vy *= 0.94;
  p.life -= dt;
  if (p.life <= 0) p.dead = true;
}

export function moveFloater(f, dt) {
  f.y -= 34 * dt;
  f.life -= dt;
  if (f.life <= 0) f.dead = true;
}

export function circlesHit(a, b) {
  return dist2(a.x, a.y, b.x, b.y) < (a.radius + b.radius) * (a.radius + b.radius);
}
