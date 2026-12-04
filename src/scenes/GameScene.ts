import { FONT, GAME_HEIGHT, GAME_WIDTH } from '../config';
import type { Game } from '../core/Game';
import { Pool } from '../core/pool';
import { lerp, rand } from '../core/random';
import { DIFFICULTY } from '../data/difficulty';
import { PLAYER } from '../data/player';
import type { SpawnOrder } from '../data/waves';
import {
  createEnemyBullet,
  createPlayerBullet,
  type EnemyBullet,
  type PlayerBullet,
} from '../entities/bullet';
import { createEnemy, resetEnemy, type Enemy } from '../entities/enemy';
import { createPlayer, movePlayer, PLAYER_HITBOX, type Player } from '../entities/player';
import { t } from '../i18n';
import { StreetBackground } from '../render/background';
import { renderHud } from '../render/hud';
import { drawSprite, getEnemyBulletSprite } from '../render/sprites';
import { boxesOverlap, circleBoxOverlap } from '../systems/collision';
import { updateEnemy, type AIContext } from '../systems/enemyAI';
import {
  createParticle,
  renderParticles,
  spawnExplosion,
  spawnSparks,
  updateParticles,
  type Particle,
} from '../systems/particles';
import { TestSpawner } from '../systems/spawner';
import type { Scene } from './Scene';

/** 玩家死亡後多久才能點擊重來（避免誤觸） */
const RESTART_DELAY = 1.2;
/** 撞到敵機時，敵機受到的傷害 */
const RAM_DAMAGE = 10;
const START_KEYS = ['Enter', 'Space', 'KeyZ'];

/**
 * 遊戲中場景（M1：核心手感測試版）。
 * 負責整個戰場的更新順序：玩家 → 出怪 → 敵人 → 子彈 → 碰撞 → 特效 → 回收。
 */
export class GameScene implements Scene {
  private readonly diff = DIFFICULTY.normal;
  private readonly player: Player;
  private readonly playerBullets = new Pool<PlayerBullet>(createPlayerBullet);
  private readonly enemyBullets = new Pool<EnemyBullet>(createEnemyBullet);
  private readonly enemies = new Pool<Enemy>(createEnemy);
  private readonly particles = new Pool<Particle>(createParticle);
  private readonly spawner: TestSpawner;
  private readonly bg = new StreetBackground();
  private readonly ai: AIContext;
  private score = 0;
  private time = 0;
  private shake = 0;
  private deadTime = 0;

  constructor(private readonly game: Game) {
    this.player = createPlayer(this.diff.maxHp);
    this.spawner = new TestSpawner(
      (order) => this.spawnEnemy(order),
      () => this.enemies.items.some((e) => e.def.big === true),
    );
    this.ai = {
      playerX: this.player.x,
      playerY: this.player.y,
      playerAlive: true,
      bulletSpeedMul: this.diff.bulletSpeed,
      fire: (x, y, angle, speed) => this.fireEnemyBullet(x, y, angle, speed),
    };
  }

  // ───────────── 更新 ─────────────

  update(dt: number): void {
    this.time += dt;
    this.bg.update(dt);
    this.updatePlayer(dt);
    this.spawner.update(dt);

    const p = this.player;
    this.ai.playerX = p.x;
    this.ai.playerY = p.y;
    this.ai.playerAlive = p.alive;
    for (const e of this.enemies.items) updateEnemy(e, dt, this.ai);

    for (const b of this.playerBullets.items) {
      b.py = b.y;
      b.y -= PLAYER.bulletSpeed * dt;
      if (b.y < -20) b.dead = true;
    }
    for (const b of this.enemyBullets.items) {
      b.px = b.x;
      b.py = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -16 || b.x > GAME_WIDTH + 16 || b.y < -16 || b.y > GAME_HEIGHT + 16) b.dead = true;
    }

    this.handleCollisions();
    updateParticles(this.particles, dt);

    this.enemies.sweep();
    this.playerBullets.sweep();
    this.enemyBullets.sweep();
    this.particles.sweep();

    if (this.shake > 0) this.shake -= dt;

    if (!p.alive) {
      this.deadTime += dt;
      const input = this.game.input;
      if (this.deadTime > RESTART_DELAY && (input.tap || input.wasPressed(...START_KEYS))) {
        this.game.setScene(new GameScene(this.game));
      }
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const input = this.game.input;
    // 不管活著與否都要取出拖曳量，避免重來時戰機瞬移
    const drag = input.takeDrag();
    if (!p.alive) return;

    p.px = p.x;
    p.py = p.y;
    const axis = input.axis();
    movePlayer(
      p,
      {
        dragDx: drag.dx,
        dragDy: drag.dy,
        axisX: axis.x,
        axisY: axis.y,
        slow: input.isDown('ShiftLeft', 'ShiftRight'),
        target: input.mouseTarget,
      },
      dt,
    );

    if (p.invuln > 0) p.invuln -= dt;

    // 自動連射
    p.fireCooldown -= dt;
    while (p.fireCooldown <= 0) {
      this.firePlayerBullet(p.x - PLAYER.gunOffsetX, p.y - 14);
      this.firePlayerBullet(p.x + PLAYER.gunOffsetX, p.y - 14);
      p.fireCooldown += PLAYER.fireInterval;
    }
  }

  private firePlayerBullet(x: number, y: number): void {
    const b = this.playerBullets.spawn();
    b.x = x;
    b.y = y;
    b.py = y;
    b.damage = PLAYER.bulletDamage;
  }

  private fireEnemyBullet(x: number, y: number, angle: number, speed: number): void {
    const b = this.enemyBullets.spawn();
    b.x = b.px = x;
    b.y = b.py = y;
    b.vx = Math.cos(angle) * speed;
    b.vy = Math.sin(angle) * speed;
    b.r = 3;
  }

  private spawnEnemy(order: SpawnOrder): void {
    resetEnemy(this.enemies.spawn(), order);
  }

  private handleCollisions(): void {
    // 玩家子彈 → 敵人
    for (const b of this.playerBullets.items) {
      if (b.dead) continue;
      for (const e of this.enemies.items) {
        if (e.dead || e.y + e.h / 2 < 0) continue; // 還沒進畫面的打不到
        if (boxesOverlap(b.x, b.y, PLAYER.bulletHitW, PLAYER.bulletHitH, e.x, e.y, e.w, e.h)) {
          b.dead = true;
          spawnSparks(this.particles, b.x, b.y - 6);
          this.damageEnemy(e, b.damage);
          break;
        }
      }
    }

    const p = this.player;
    if (!p.alive || p.invuln > 0) return;

    // 敵彈 → 玩家
    for (const b of this.enemyBullets.items) {
      if (!b.dead && circleBoxOverlap(b.x, b.y, b.r, p.x, p.y, PLAYER_HITBOX.w, PLAYER_HITBOX.h)) {
        b.dead = true;
        this.damagePlayer(1);
        return;
      }
    }

    // 敵機撞到玩家（敵機判定也縮小一點，擦身而過不算）
    for (const e of this.enemies.items) {
      if (e.dead) continue;
      if (boxesOverlap(p.x, p.y, PLAYER_HITBOX.w, PLAYER_HITBOX.h, e.x, e.y, e.w * 0.8, e.h * 0.8)) {
        this.damageEnemy(e, RAM_DAMAGE);
        this.damagePlayer(PLAYER.bodyHitDamage);
        return;
      }
    }
  }

  private damageEnemy(e: Enemy, amount: number): void {
    if (e.dead) return;
    e.hp -= amount;
    e.flash = 0.05;
    if (e.hp <= 0) {
      e.dead = true;
      this.score += e.def.score;
      spawnExplosion(this.particles, e.x, e.y, e.def.big ? 3 : 1);
      if (e.def.big) this.shake = 0.3;
    }
  }

  private damagePlayer(amount: number): void {
    const p = this.player;
    p.hp = Math.max(0, p.hp - amount);
    p.invuln = PLAYER.invulnSeconds;
    this.shake = 0.25;
    if (p.hp === 0) {
      p.alive = false;
      this.shake = 0.5;
      spawnExplosion(this.particles, p.x, p.y, 3);
    }
  }

  // ───────────── 繪圖 ─────────────

  render(ctx: CanvasRenderingContext2D, alpha: number): void {
    ctx.save();
    if (this.shake > 0) {
      const m = Math.min(1, this.shake / 0.25) * 3;
      ctx.translate(Math.round(rand(-m, m)), Math.round(rand(-m, m)));
    }

    this.bg.render(ctx, alpha);

    for (const e of this.enemies.items) {
      drawSprite(ctx, e.def.sprite, lerp(e.px, e.x, alpha), lerp(e.py, e.y, alpha), e.flash > 0);
    }

    this.renderPlayerBullets(ctx, alpha);
    this.renderPlayer(ctx, alpha);
    renderParticles(ctx, this.particles);

    // 敵彈永遠畫在最上層，確保看得清楚
    const img = getEnemyBulletSprite();
    const half = img.width / 2;
    for (const b of this.enemyBullets.items) {
      ctx.drawImage(
        img,
        Math.round(lerp(b.px, b.x, alpha) - half),
        Math.round(lerp(b.py, b.y, alpha) - half),
      );
    }

    ctx.restore();

    const p = this.player;
    renderHud(ctx, p.hp, p.maxHp, this.score, this.time);
    if (!p.alive) this.renderGameOver(ctx);
  }

  private renderPlayerBullets(ctx: CanvasRenderingContext2D, alpha: number): void {
    ctx.fillStyle = '#ffb000';
    for (const b of this.playerBullets.items) {
      ctx.fillRect(Math.round(b.x) - 1, Math.round(lerp(b.py, b.y, alpha)) - 6, 3, 12);
    }
    ctx.fillStyle = '#fff6d5';
    for (const b of this.playerBullets.items) {
      ctx.fillRect(Math.round(b.x), Math.round(lerp(b.py, b.y, alpha)) - 5, 1, 10);
    }
  }

  private renderPlayer(ctx: CanvasRenderingContext2D, alpha: number): void {
    const p = this.player;
    if (!p.alive) return;
    // 無敵時閃爍
    if (p.invuln > 0 && Math.floor(p.invuln * 15) % 2 === 0) return;

    const x = Math.round(lerp(p.px, p.x, alpha));
    const y = Math.round(lerp(p.py, p.y, alpha));
    // 引擎火焰
    const flame = 4 + (Math.floor(this.time * 30) % 2) * 3;
    ctx.fillStyle = '#ffb000';
    ctx.fillRect(x - 2, y + 12, 4, flame);
    ctx.fillStyle = '#fff6d5';
    ctx.fillRect(x - 1, y + 12, 2, flame - 2);

    drawSprite(ctx, 'player', x, y);
  }

  private renderGameOver(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(11, 13, 26, 0.6)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff3c8e';
    ctx.font = `bold 32px ${FONT}`;
    ctx.fillText(t('gameOver'), GAME_WIDTH / 2, 270);
    ctx.fillStyle = '#f4f1de';
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(`${t('score')}  ${this.score}`, GAME_WIDTH / 2, 310);
    if (this.deadTime > RESTART_DELAY && Math.floor(this.time * 2.5) % 2 === 0) {
      ctx.font = `14px ${FONT}`;
      ctx.fillText(t('tapToRetry'), GAME_WIDTH / 2, 380);
    }
  }

  debugText(): string {
    return `E${this.enemies.count} PB${this.playerBullets.count} EB${this.enemyBullets.count} P${this.particles.count}`;
  }
}
