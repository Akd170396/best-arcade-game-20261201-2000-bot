// Everything the player sees: the parallax starfield and nebulae, the
// entities, the HUD (score top-centre, lives top-left, wave top-right),
// and the menu / pause / game-over screens. All HUD is drawn on the
// canvas so a screenshot always shows a complete arcade game.
import { PALETTE, VIEW } from './config.js';
import { clamp, TAU } from './random.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
  }

  draw(world, state, ui) {
    const ctx = this.ctx;
    this.time += 1 / 60;
    ctx.save();
    if (world.shake > 0) {
      const s = world.shake * 10;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    this.drawBackground(world);
    if (world.player) this.drawSpores(world);
    this.drawPowerups(world);
    this.drawEnemies(world);
    this.drawBullets(world);
    if (world.player && world.player.alive) this.drawPlayer(world);
    this.drawParticles(world);
    this.drawFloaters(world);
    ctx.restore();

    // Damage flash over everything, then the HUD.
    if (world.flash > 0) {
      ctx.fillStyle = `rgba(244, 63, 94, ${world.flash * 0.28})`;
      ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    }
    if (state === 'playing' || state === 'paused' || state === 'waveclear') {
      this.drawHud(world, ui);
    }
    if (state === 'menu') this.drawMenu(ui);
    if (state === 'paused') this.drawPaused();
    if (state === 'gameover') this.drawGameOver(world, ui);
    if (state === 'waveclear') this.drawWaveBanner(world);
  }

  drawBackground(world) {
    const ctx = this.ctx;
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
    g.addColorStop(0, PALETTE.bg0);
    g.addColorStop(1, PALETTE.bg1);
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, VIEW.w + 40, VIEW.h + 40);
    // Nebulae: big soft radial glows, drifting slowly.
    const nebCols = [PALETTE.nebulaA, PALETTE.nebulaB, PALETTE.nebulaC];
    world.nebulae.forEach((n, i) => {
      const x = n.x + Math.sin(this.time * 0.05 + i * 2) * 14;
      const y = n.y + Math.cos(this.time * 0.04 + i) * 10;
      const rg = ctx.createRadialGradient(x, y, 0, x, y, n.r);
      rg.addColorStop(0, nebCols[i % nebCols.length]);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(x - n.r, y - n.r, n.r * 2, n.r * 2);
    });
    // Parallax starfield: depth sets drift speed and brightness.
    const px = world.player ? world.player.x : VIEW.w / 2;
    const py = world.player ? world.player.y : VIEW.h / 2;
    for (const s of world.stars) {
      const sx = (((s.x - px * 0.04 * s.z) % VIEW.w) + VIEW.w) % VIEW.w;
      const sy = (((s.y - py * 0.04 * s.z) % VIEW.h) + VIEW.h) % VIEW.h;
      ctx.globalAlpha = 0.35 + s.z * 0.55;
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(sx, sy, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    // Arena frame.
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, VIEW.w - 8, VIEW.h - 8);
  }

  drawPlayer(world) {
    const ctx = this.ctx;
    const p = world.player;
    // Blink while invulnerable so the player reads the grace period.
    if (p.invuln > 0 && Math.floor(this.time * 12) % 2 === 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.shadowColor = PALETTE.player;
    ctx.shadowBlur = 18;
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.playerCore;
    ctx.beginPath();
    ctx.arc(2, 0, 4.5, 0, TAU);
    ctx.fill();
    ctx.restore();
    if (p.shield) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 9, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawBullets(world) {
    const ctx = this.ctx;
    ctx.save();
    ctx.shadowColor = PALETTE.bullet;
    ctx.shadowBlur = 10;
    ctx.fillStyle = PALETTE.bullet;
    for (const b of world.bullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.fillStyle = '#f0abfc';
    ctx.shadowColor = '#e879f9';
    ctx.shadowBlur = 10;
    for (const b of world.enemyBullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  drawEnemies(world) {
    const ctx = this.ctx;
    for (const e of world.enemies) {
      if (e.spawnTimer > 0) {
        // Warp-in: a shrinking ring where the enemy is about to appear.
        const t = 1 - e.spawnTimer / 0.35;
        ctx.save();
        ctx.globalAlpha = 0.4 + t * 0.6;
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius + 22 * (1 - t), 0, TAU);
        ctx.stroke();
        ctx.restore();
        continue;
      }
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.shadowColor = e.color;
      ctx.shadowBlur = 14;
      ctx.fillStyle = e.color;
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 2;
      const flashing = e.type === 'darter' && e.state === 'aim' && Math.floor(this.time * 14) % 2 === 0;
      if (flashing) ctx.globalAlpha = 0.45;
      if (e.type === 'thorn') {
        // Spiked disc: a circle with eight thorns.
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + e.angle * 0.3;
          const a2 = ((i + 0.5) / 8) * TAU + e.angle * 0.3;
          ctx.lineTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius);
          ctx.lineTo(Math.cos(a2) * (e.radius * 0.55), Math.sin(a2) * (e.radius * 0.55));
        }
        ctx.closePath();
        ctx.fill();
      } else if (e.type === 'darter') {
        ctx.rotate(e.angle);
        ctx.beginPath();
        ctx.moveTo(e.radius + 4, 0);
        ctx.lineTo(-e.radius, -e.radius * 0.8);
        ctx.lineTo(-e.radius * 0.4, 0);
        ctx.lineTo(-e.radius, e.radius * 0.8);
        ctx.closePath();
        ctx.fill();
      } else if (e.type === 'spinner') {
        ctx.rotate(e.angle);
        for (let i = 0; i < 3; i++) {
          ctx.rotate(TAU / 3);
          ctx.fillRect(-3, -e.radius, 6, e.radius * 2);
        }
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 0.45, 0, TAU);
        ctx.fillStyle = '#fdf4ff';
        ctx.fill();
      } else if (e.type === 'splitter') {
        ctx.rotate(e.angle);
        ctx.beginPath();
        ctx.arc(0, 0, e.radius, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(7,4,23,0.8)';
        ctx.beginPath();
        ctx.moveTo(-e.radius, 0);
        ctx.lineTo(e.radius, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -e.radius);
        ctx.lineTo(0, e.radius);
        ctx.stroke();
      } else {
        // Mite: small fast triangle.
        ctx.rotate(e.angle);
        ctx.beginPath();
        ctx.moveTo(e.radius, 0);
        ctx.lineTo(-e.radius, -e.radius * 0.7);
        ctx.lineTo(-e.radius, e.radius * 0.7);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      if (e.maxHp > 1 && e.hp < e.maxHp) {
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(e.x - 14, e.y - e.radius - 10, 28, 4);
        ctx.fillStyle = e.color;
        ctx.fillRect(e.x - 14, e.y - e.radius - 10, 28 * (e.hp / e.maxHp), 4);
      }
    }
  }

  drawSpores(world) {
    const ctx = this.ctx;
    for (const s of world.spores) {
      const fade = clamp(s.life / 1.2, 0.25, 1);
      const r = s.radius + Math.sin(s.pulse) * 1.5;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.shadowColor = '#a3e635';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#a3e635';
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#f7fee7';
      ctx.beginPath();
      ctx.arc(s.x, s.y, r * 0.45, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  drawPowerups(world) {
    const ctx = this.ctx;
    for (const u of world.powerups) {
      const fade = clamp(u.life / 2, 0.3, 1);
      const bob = Math.sin(u.pulse) * 2;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(u.x, u.y + bob);
      ctx.shadowBlur = 14;
      const colors = { spread: '#5eead4', shield: '#38bdf8', slow: '#c77dff', life: '#fb7185' };
      const c = colors[u.type] || '#ffffff';
      ctx.shadowColor = c;
      ctx.strokeStyle = c;
      ctx.fillStyle = c;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, u.radius, 0, TAU);
      ctx.stroke();
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const glyph = { spread: '✦', shield: '◯', slow: '◔', life: '♥' }[u.type] || '?';
      ctx.fillText(glyph, 0, 1);
      ctx.restore();
    }
  }

  drawParticles(world) {
    const ctx = this.ctx;
    for (const pt of world.particles) {
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  drawFloaters(world) {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of world.floaters) {
      ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
      ctx.font = `bold ${f.size}px system-ui, sans-serif`;
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  drawHud(world, ui) {
    const ctx = this.ctx;
    const p = world.player;
    ctx.textBaseline = 'middle';
    // Score, top centre.
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.text;
    ctx.shadowColor = '#5eead4';
    ctx.shadowBlur = 8;
    ctx.fillText(String(world.score).padStart(6, '0'), VIEW.w / 2, 30);
    ctx.shadowBlur = 0;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('SCORE', VIEW.w / 2, 52);
    // Combo meter under the score.
    if (world.combo >= 2) {
      const w = 120;
      const frac = clamp(world.comboTimer / 3, 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      rr(ctx, VIEW.w / 2 - w / 2, 62, w, 6, 3);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      rr(ctx, VIEW.w / 2 - w / 2, 62, w * frac, 6, 3);
      ctx.fill();
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(`COMBO x${Math.min(world.combo, 8)}`, VIEW.w / 2, 82);
    }
    // Lives, top left, as hearts.
    ctx.textAlign = 'left';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('LIVES', 20, 22);
    for (let i = 0; i < Math.max(0, p.lives); i++) {
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillStyle = PALETTE.heart;
      ctx.shadowColor = PALETTE.heart;
      ctx.shadowBlur = 8;
      ctx.fillText('♥', 20 + i * 26, 46);
    }
    ctx.shadowBlur = 0;
    if (p.shield) {
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('◯ SHIELD', 20, 70);
    }
    if (p.spreadTimer > 0) {
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillStyle = '#5eead4';
      ctx.fillText(`✦ TRIPLE ${Math.ceil(p.spreadTimer)}s`, 20, 90);
    }
    // Wave, top right.
    ctx.textAlign = 'right';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('WAVE', VIEW.w - 20, 22);
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(String(world.wave), VIEW.w - 20, 48);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(`${world.enemies.length + world.spawnQueue.length} hostiles`, VIEW.w - 20, 72);
    // High score, bottom left; mute hint, bottom right.
    ctx.textAlign = 'left';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(`BEST ${ui.best}`, 20, VIEW.h - 18);
    ctx.textAlign = 'right';
    ctx.fillText('P pause · M mute', VIEW.w - 20, VIEW.h - 18);
  }

  drawMenu(ui) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(7, 4, 23, 0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#a3e635';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('A  N E O N  H A R V E S T  A R C A D E', VIEW.w / 2, 138);
    ctx.shadowColor = '#5eead4';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#ecfeff';
    ctx.font = 'bold 74px system-ui, sans-serif';
    ctx.fillText('NOVA', VIEW.w / 2, 205);
    ctx.fillText('HARVEST', VIEW.w / 2, 278);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Blast the thorn-drones. Harvest the spores they drop', VIEW.w / 2, 340);
    ctx.fillText('before they fade — grab them close to danger for double points.', VIEW.w / 2, 364);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — fly      Mouse — aim      Hold click / Space — fire', VIEW.w / 2, 412);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('Spores fade in 4 seconds. Danger grabs pay double. Chain pickups for combo x8.', VIEW.w / 2, 446);
    const pulse = 0.65 + Math.sin(this.time * 4) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER OR CLICK TO PLAY', VIEW.w / 2, 510);
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`BEST SCORE  ${ui.best}`, VIEW.w / 2, 556);
    ctx.fillText('3 lives · waves get faster · power-ups drop from kills', VIEW.w / 2, 580);
  }

  drawPaused() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(7, 4, 23, 0.6)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW.w / 2, VIEW.h / 2 - 20);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Press P or click to resume', VIEW.w / 2, VIEW.h / 2 + 24);
  }

  drawWaveBanner(world) {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fbbf24';
    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 18;
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText(`WAVE ${world.wave} CLEAR`, VIEW.w / 2, VIEW.h / 2 - 60);
    ctx.shadowBlur = 0;
  }

  drawGameOver(world, ui) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(7, 4, 23, 0.72)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fb7185';
    ctx.shadowColor = '#fb7185';
    ctx.shadowBlur = 22;
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText('GAME OVER', VIEW.w / 2, 168);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(world.lastDeathCause ? `The skiff was ${world.lastDeathCause}.` : 'The skiff is gone.', VIEW.w / 2, 216);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('FINAL SCORE', VIEW.w / 2, 282);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText(String(world.score), VIEW.w / 2, 330);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(`Wave reached: ${world.wave}    ·    Drones destroyed: ${world.kills}    ·    Best combo: x${world.bestCombo}`, VIEW.w / 2, 392);
    if (ui.newBest) {
      ctx.fillStyle = '#a3e635';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText('★ NEW BEST SCORE! ★', VIEW.w / 2, 432);
    } else {
      ctx.fillStyle = PALETTE.dim;
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText(`Best score: ${ui.best}`, VIEW.w / 2, 432);
    }
    const pulse = 0.65 + Math.sin(this.time * 4) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', VIEW.w / 2, 500);
    ctx.globalAlpha = 1;
  }
}
