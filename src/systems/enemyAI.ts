import { GAME_HEIGHT, GAME_WIDTH, GROUND_SCROLL_SPEED } from '../config';
import { clamp, rand } from '../core/random';
import type { FirePattern } from '../data/enemies';
import type { Enemy } from '../entities/enemy';

/** 敵人 AI 需要知道的外部資訊 */
export interface AIContext {
  playerX: number;
  playerY: number;
  playerAlive: boolean;
  /** 敵彈速度倍率（難度 × 關卡進度） */
  bulletSpeedMul: number;
  /** 開火頻率倍率：2 代表射擊間隔減半（關卡進度） */
  fireRateMul: number;
  fire(x: number, y: number, angle: number, speed: number): void;
}

const SWOOP_TURN_AT = 0.55; // 俯衝多久後開始轉彎（秒）
const SWOOP_ACCEL = 320;
const SWOOP_MAX_VX = 260;
const HOVER_SWAY = 28; // hover 停留時左右飄移幅度
const HOVER_LEAVE_SPEED = 70;
/** 公平性：敵人離玩家太近（或已在玩家下方）時不開火 */
const MIN_FIRE_GAP_Y = 70;

export function updateEnemy(e: Enemy, dt: number, c: AIContext): void {
  e.px = e.x;
  e.py = e.y;
  e.age += dt;
  if (e.flash > 0) e.flash -= dt;

  const speed = e.def.speed;
  switch (e.behavior) {
    case 'straight':
      e.y += speed * dt;
      break;
    case 'sine':
      e.y += speed * dt;
      e.x = e.baseX + Math.sin(e.age * e.freq) * e.amp;
      break;
    case 'swoop':
      if (e.age < SWOOP_TURN_AT) {
        e.vy = speed;
      } else {
        e.vx = clamp(e.vx + e.dir * SWOOP_ACCEL * dt, -SWOOP_MAX_VX, SWOOP_MAX_VX);
        e.vy = Math.max(speed * 0.4, e.vy - 140 * dt);
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      break;
    case 'hover':
      updateHover(e, dt);
      break;
    case 'ground':
      e.y += (GROUND_SCROLL_SPEED + speed) * dt;
      break;
    case 'boss':
      // 位置和攻擊由 Boss 系統控制
      break;
  }

  // 有砲管的敵人：砲管一直對著玩家
  if (e.def.barrel && c.playerAlive) e.aim = Math.atan2(c.playerY - e.y, c.playerX - e.x);

  if (e.def.fire && c.playerAlive) tryFire(e, e.def.fire, dt, c);

  if (isOffscreen(e)) e.dead = true;
}

function updateHover(e: Enemy, dt: number): void {
  const hover = e.def.hover ?? { y: 140, stay: 6 };
  if (e.state === 0) {
    // 進場：越接近定點越慢
    e.y += Math.max(30, (hover.y - e.y) * 2.2) * dt;
    if (e.y >= hover.y - 1) {
      e.state = 1;
      e.stateTime = 0;
      e.baseX = e.x;
    }
  } else if (e.state === 1) {
    e.stateTime += dt;
    e.x = e.baseX + Math.sin(e.stateTime * 0.9) * HOVER_SWAY;
    if (e.stateTime >= hover.stay) e.state = 2;
  } else {
    e.y -= HOVER_LEAVE_SPEED * dt;
  }
}

function tryFire(e: Enemy, f: FirePattern, dt: number, c: AIContext): void {
  e.fireTimer -= dt;
  if (e.fireTimer > 0) return;

  const canFire =
    e.state !== 2 && e.y > 16 && e.y < c.playerY - MIN_FIRE_GAP_Y && e.x > 0 && e.x < GAME_WIDTH;
  if (!canFire) {
    e.fireTimer = 0.25; // 稍後再試
    return;
  }

  const base = Math.atan2(c.playerY - e.y, c.playerX - e.x);
  // 有砲管的從砲口發射，其他從機身下緣
  const barrel = e.def.barrel;
  const muzzleX = barrel ? e.x + Math.cos(base) * barrel : e.x;
  const muzzleY = barrel ? e.y + Math.sin(base) * barrel : e.y + e.h * 0.25;
  for (let i = 0; i < f.count; i++) {
    const angle = base + (i - (f.count - 1) / 2) * f.spread;
    c.fire(muzzleX, muzzleY, angle, f.bulletSpeed * c.bulletSpeedMul);
  }
  e.fireTimer = (f.interval * rand(0.85, 1.15)) / c.fireRateMul;
}

function isOffscreen(e: Enemy): boolean {
  return (
    e.y - e.h / 2 > GAME_HEIGHT + 10 ||
    e.x + e.w / 2 < -40 ||
    e.x - e.w / 2 > GAME_WIDTH + 40 ||
    (e.state === 2 && e.y + e.h / 2 < -10)
  );
}
