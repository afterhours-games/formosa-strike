import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import type { Pool } from '../core/pool';
import { clamp } from '../core/random';
import { PLAYER } from '../data/player';
import {
  HOMING,
  HOMING_LEVELS,
  LASER_LEVELS,
  MISSILE,
  MISSILE_LEVELS,
  OPTION,
  OPTION_LEVELS,
  SPREAD,
  SPREAD_LEVELS,
} from '../data/weapons';
import type { PlayerShot, ShotKind } from '../entities/bullet';
import type { Enemy } from '../entities/enemy';
import type { Player } from '../entities/player';

/** 武器系統需要場景提供的功能 */
export interface WeaponHooks {
  /** 對敵人造成傷害；flash 表示要不要閃白 */
  damage(e: Enemy, amount: number, flash: boolean): void;
  spark(x: number, y: number): void;
}

export interface OptionUnit {
  x: number;
  y: number;
  px: number;
  py: number;
}

export interface Beam {
  active: boolean;
  x: number;
  /** 光束下緣（機首位置），上緣固定是畫面頂端 */
  bottom: number;
  width: number;
}

const DEG = Math.PI / 180;
const HOMING_LIFE = 3;

/** 敵人目前在畫面內、可以被攻擊 */
export function isTargetable(e: Enemy): boolean {
  return !e.dead && e.y + e.h / 2 > 0 && e.y - e.h / 2 < GAME_HEIGHT;
}

/** 找離 (x, y) 最近、可攻擊的敵人。airOnly：只找空中敵人（導引彈用） */
export function nearestEnemy(enemies: readonly Enemy[], x: number, y: number, airOnly = false): Enemy | null {
  let best: Enemy | null = null;
  let bestDist = Infinity;
  for (const e of enemies) {
    if (!isTargetable(e) || (airOnly && e.def.ground)) continue;
    const d = (e.x - x) ** 2 + (e.y - y) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = e;
    }
  }
  return best;
}

/** 把角度差換算到 -π ~ π */
function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * 主武器、副武器的發射與飛行。
 * 每個 tick：update() 依玩家目前的武器發射／照射，updateShots() 移動所有發射物。
 * 碰撞判定由場景負責。
 */
export class WeaponSystem {
  readonly beam: Beam = { active: false, x: 0, bottom: 0, width: 0 };
  readonly options: OptionUnit[] = [];
  private mainCooldown = 0;
  private subCooldown = 0;
  private optionCooldown = 0;
  private beamTicks = 0;
  /** 這個 tick 有沒有發射主武器（散射、導引彈）／飛彈：給音效用 */
  firedMain = false;
  firedMissile = false;

  constructor(private readonly shots: Pool<PlayerShot>) {}

  update(p: Player, enemies: readonly Enemy[], dt: number, hooks: WeaponHooks): void {
    this.beam.active = false;
    this.firedMain = false;
    this.firedMissile = false;
    this.syncOptions(p, dt);
    if (!p.alive) return;

    const muzzleY = p.y - PLAYER.muzzleOffsetY;
    const lv = p.level - 1;

    switch (p.weapon) {
      case 'spread': {
        const cfg = SPREAD_LEVELS[lv]!;
        this.mainCooldown -= dt;
        while (this.mainCooldown <= 0) {
          for (const deg of cfg.angles) {
            this.launch('pellet', p.x, muzzleY, deg, SPREAD.speed, SPREAD.damage, SPREAD.hitW, SPREAD.hitH);
          }
          this.firedMain = true;
          this.mainCooldown += cfg.interval;
        }
        break;
      }
      case 'laser':
        this.mainCooldown = 0;
        this.updateLaser(p.x, muzzleY, LASER_LEVELS[lv]!, enemies, dt, hooks);
        break;
      case 'homing': {
        const cfg = HOMING_LEVELS[lv]!;
        this.mainCooldown -= dt;
        while (this.mainCooldown <= 0) {
          for (const deg of cfg.launchAngles) {
            const s = this.launch('homing', p.x, muzzleY, deg, HOMING.speed, HOMING.damage, HOMING.hitW, HOMING.hitH);
            s.life = HOMING_LIFE;
          }
          this.firedMain = true;
          this.mainCooldown += cfg.interval;
        }
        break;
      }
    }

    if (p.sub === 'missile') {
      const cfg = MISSILE_LEVELS[p.subLevel - 1]!;
      this.subCooldown -= dt;
      while (this.subCooldown <= 0) {
        for (const off of cfg.offsets) {
          this.launch('missile', p.x + off, p.y, 0, MISSILE.startSpeed, MISSILE.damage, MISSILE.hitW, MISSILE.hitH);
        }
        this.firedMissile = true;
        this.subCooldown += cfg.interval;
      }
    } else if (p.sub === 'option') {
      const cfg = OPTION_LEVELS[p.subLevel - 1]!;
      this.optionCooldown -= dt;
      while (this.optionCooldown <= 0) {
        for (const o of this.options) {
          for (const deg of cfg.angles) {
            this.launch('option', o.x, o.y - 6, deg, OPTION.speed, OPTION.damage, OPTION.hitW, OPTION.hitH);
          }
        }
        this.optionCooldown += OPTION.interval;
      }
    }
  }

  /** 移動所有發射物（導引彈轉向、飛彈加速），飛出畫面的回收 */
  updateShots(enemies: readonly Enemy[], dt: number): void {
    for (const s of this.shots.items) {
      s.px = s.x;
      s.py = s.y;
      if (s.kind === 'homing') {
        s.life -= dt;
        if (s.life <= 0) s.dead = true;
        this.steer(s, enemies, dt);
      } else if (s.kind === 'missile') {
        s.vy = Math.max(-MISSILE.maxSpeed, s.vy - MISSILE.accel * dt);
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.y < -24 || s.y > GAME_HEIGHT + 24 || s.x < -24 || s.x > GAME_WIDTH + 24) s.dead = true;
    }
  }

  /** 玩家死亡或重來時清掉僚機 */
  reset(): void {
    this.options.length = 0;
    this.beam.active = false;
  }

  private launch(
    kind: ShotKind,
    x: number,
    y: number,
    deg: number,
    speed: number,
    damage: number,
    w: number,
    h: number,
  ): PlayerShot {
    const s = this.shots.spawn();
    s.kind = kind;
    s.x = s.px = x;
    s.y = s.py = y;
    s.vx = Math.sin(deg * DEG) * speed;
    s.vy = -Math.cos(deg * DEG) * speed;
    s.damage = damage;
    s.w = w;
    s.h = h;
    s.target = null;
    s.life = Infinity;
    return s;
  }

  private updateLaser(
    x: number,
    bottom: number,
    cfg: { width: number; dps: number },
    enemies: readonly Enemy[],
    dt: number,
    hooks: WeaponHooks,
  ): void {
    const beam = this.beam;
    beam.active = true;
    beam.x = x;
    beam.bottom = bottom;
    beam.width = cfg.width;
    this.beamTicks++;
    const flash = this.beamTicks % 6 === 0;
    const spark = this.beamTicks % 4 === 0;

    for (const e of enemies) {
      if (!isTargetable(e) || e.def.ground) continue; // 主武器打不到地面敵人
      if (e.y - e.h / 2 > bottom) continue; // 在機首後面的打不到
      if (Math.abs(e.x - x) * 2 >= e.w + cfg.width) continue;
      hooks.damage(e, cfg.dps * dt, flash);
      if (spark) hooks.spark(x, Math.min(bottom, e.y + e.h / 2));
    }
  }

  private steer(s: PlayerShot, enemies: readonly Enemy[], dt: number): void {
    if (!s.target || !isTargetable(s.target)) s.target = nearestEnemy(enemies, s.x, s.y, true);
    const t = s.target;
    if (!t) return;
    const current = Math.atan2(s.vy, s.vx);
    const wanted = Math.atan2(t.y - s.y, t.x - s.x);
    const maxTurn = HOMING.turnRate * dt;
    const angle = current + clamp(wrapAngle(wanted - current), -maxTurn, maxTurn);
    s.vx = Math.cos(angle) * HOMING.speed;
    s.vy = Math.sin(angle) * HOMING.speed;
  }

  /** 依副武器等級增減僚機，並讓僚機平滑跟隨玩家 */
  private syncOptions(p: Player, dt: number): void {
    const slots = p.alive && p.sub === 'option' ? OPTION_LEVELS[p.subLevel - 1]!.slots : [];
    while (this.options.length > slots.length) this.options.pop();
    while (this.options.length < slots.length) {
      this.options.push({ x: p.x, y: p.y, px: p.x, py: p.y });
    }
    const k = Math.min(1, OPTION.followRate * dt);
    this.options.forEach((o, i) => {
      o.px = o.x;
      o.py = o.y;
      o.x += (p.x + slots[i]! - o.x) * k;
      o.y += (p.y + OPTION.offsetY - o.y) * k;
    });
  }
}
