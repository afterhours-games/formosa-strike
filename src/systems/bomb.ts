import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { BOMB } from '../data/weapons';
import type { EnemyBullet } from '../entities/bullet';
import type { Enemy } from '../entities/enemy';
import type { Player } from '../entities/player';
import { isTargetable } from './weapons';

export interface BombHooks {
  damage(e: Enemy, amount: number, flash: boolean): void;
  /** 敵彈被清除時（可以加特效） */
  bulletCleared(b: EnemyBullet): void;
}

/**
 * 炸彈（企畫書 4.4）：清除畫面上所有敵彈，對所有敵人造成大量傷害，施放時無敵。
 * 持續期間新射出的敵彈也會被清除。
 */
export class BombSystem {
  /** 剩餘持續時間（秒） */
  remaining = 0;
  /** 衝擊波（畫面效果用） */
  ringX = 0;
  ringY = 0;
  ringAge = Infinity;

  get active(): boolean {
    return this.remaining > 0;
  }

  /** 嘗試施放；沒有炸彈、已在施放中或玩家已死亡時回傳 false */
  use(
    p: Player,
    enemies: readonly Enemy[],
    bullets: readonly EnemyBullet[],
    hooks: BombHooks,
  ): boolean {
    if (!p.alive || p.bombs <= 0 || this.active) return false;
    p.bombs--;
    p.invuln = Math.max(p.invuln, BOMB.invulnSeconds);
    this.remaining = BOMB.duration;
    this.ringX = p.x;
    this.ringY = p.y;
    this.ringAge = 0;
    this.clearBullets(bullets, hooks);
    for (const e of enemies) if (isTargetable(e)) hooks.damage(e, BOMB.impactDamage, true);
    return true;
  }

  update(dt: number, enemies: readonly Enemy[], bullets: readonly EnemyBullet[], hooks: BombHooks): void {
    this.ringAge += dt;
    if (!this.active) return;
    this.remaining -= dt;
    this.clearBullets(bullets, hooks);
    for (const e of enemies) if (isTargetable(e)) hooks.damage(e, BOMB.dps * dt, false);
  }

  private clearBullets(bullets: readonly EnemyBullet[], hooks: BombHooks): void {
    for (const b of bullets) {
      if (b.dead) continue;
      b.dead = true;
      hooks.bulletCleared(b);
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    // 全畫面閃光
    if (this.ringAge < 0.3) {
      ctx.fillStyle = `rgba(255, 246, 213, ${0.55 * (1 - this.ringAge / 0.3)})`;
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }
    // 擴散的衝擊波
    if (this.ringAge < 0.7) {
      const t = this.ringAge / 0.7;
      ctx.strokeStyle = `rgba(255, 210, 60, ${1 - t})`;
      ctx.lineWidth = 6 * (1 - t) + 2;
      ctx.beginPath();
      ctx.arc(this.ringX, this.ringY, 20 + t * 520, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
