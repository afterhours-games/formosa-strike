import { GAME_WIDTH } from '../config';
import {
  bossCoreEnemyDef,
  bossPartEnemyDef,
  type BossAttack,
  type BossDef,
  type BossPartDef,
} from '../data/bosses';
import type { EnemyDef } from '../data/enemies';
import type { Enemy } from '../entities/enemy';
import type { AIContext } from './enemyAI';

/** 進場速度（px/秒） */
const ENTER_SPEED = 60;
/** 撤退速度（px/秒） */
const LEAVE_SPEED = 90;
/** 公平性：發射點太靠近玩家時不瞄準射擊（跟一般敵人一樣） */
const MIN_FIRE_GAP_Y = 70;

export type BossState = 'enter' | 'fight' | 'leave';

export interface BossPart {
  def: BossPartDef;
  enemy: Enemy;
  /** 被打掉了（畫成殘骸） */
  broken: boolean;
}

/** 正在場上的 Boss */
export interface BossRuntime {
  def: BossDef;
  core: Enemy;
  parts: BossPart[];
  state: BossState;
  /** 戰鬥剩餘時間（秒） */
  timeLeft: number;
  /** 目前階段（BossDef.phases 的索引） */
  phase: number;
  /** 進場後經過的時間（擺動用） */
  swayAngle: number;
  sway: number;
}

export interface BossHooks {
  /** 在敵人物件池裡生出一個 Boss 零件 */
  spawnPiece(def: EnemyDef, x: number): Enemy;
  /** 部位被拆下來、Boss 撤退時用來移除零件（不給分） */
  explode(x: number, y: number, power: number): void;
  /** 換階段的時候（畫面效果） */
  phaseChanged(boss: BossRuntime): void;
  /** Boss 時間到撤退 */
  escaped(boss: BossRuntime): void;
}

export type BossEndReason = 'defeated' | 'escaped';

/**
 * Boss 系統：控制 Boss 的移動、階段、攻擊和時間限制。
 * Boss 的核心和部位本身是一般的敵人物件，所以玩家武器、炸彈、碰撞都照常運作；
 * 能不能受傷由 canDamage() 決定，被擊毀時場景要呼叫 pieceDestroyed()。
 */
export class BossSystem {
  boss: BossRuntime | null = null;
  /** 上一隻 Boss 的結果（測試、結算用） */
  lastResult: BossEndReason | null = null;
  private timers: number[] = [];
  private ringTurn = 0;

  constructor(private readonly hooks: BossHooks) {}

  spawn(def: BossDef): BossRuntime {
    const x = GAME_WIDTH / 2;
    const core = this.hooks.spawnPiece(bossCoreEnemyDef(def), x);
    const parts = def.parts.map((p) => ({ def: p, enemy: this.hooks.spawnPiece(bossPartEnemyDef(p), x + p.offsetX), broken: false }));
    const boss: BossRuntime = {
      def,
      core,
      parts,
      state: 'enter',
      timeLeft: def.timeLimit,
      phase: 0,
      swayAngle: 0,
      sway: 0,
    };
    core.boss = boss;
    for (const p of parts) p.enemy.boss = boss;
    this.boss = boss;
    this.lastResult = null;
    this.placeParts(boss);
    this.startPhase(0);
    return boss;
  }

  /** 核心血量比例 0–1 */
  hpRatio(): number {
    const b = this.boss;
    return b ? Math.max(0, b.core.hp) / b.def.hp : 0;
  }

  /** 這個零件現在能不能受傷：進場、撤退時無敵；coreShielded 時要先打掉所有部位 */
  canDamage(e: Enemy): boolean {
    const b = e.boss;
    if (!b || b.state !== 'fight') return false;
    if (e === b.core && b.def.coreShielded) return b.parts.every((p) => p.broken);
    return true;
  }

  /** 零件被擊毀（場景已經處理分數、爆炸、掉落） */
  pieceDestroyed(e: Enemy): void {
    const b = e.boss;
    if (!b || b !== this.boss) return;
    if (e === b.core) {
      // 核心被打爆：剩下的部位一起爆炸（不另外給分）
      for (const p of b.parts) {
        if (p.broken) continue;
        p.enemy.dead = true;
        this.hooks.explode(p.enemy.x, p.enemy.y, 2);
      }
      this.finish('defeated');
      return;
    }
    const part = b.parts.find((p) => p.enemy === e);
    if (part) part.broken = true;
  }

  /** 在敵人 AI 更新之後呼叫：移動 Boss、換階段、發射 */
  update(dt: number, c: AIContext): void {
    const b = this.boss;
    if (!b) return;

    if (b.state === 'enter') {
      b.core.y = Math.min(b.def.y, b.core.y + ENTER_SPEED * dt);
      if (b.core.y >= b.def.y) b.state = 'fight';
    } else if (b.state === 'fight') {
      b.timeLeft -= dt;
      if (b.timeLeft <= 0) {
        b.timeLeft = 0;
        this.startLeaving(b);
      } else {
        this.updatePhase(b);
        this.move(b, dt);
        this.fire(b, dt, c);
      }
    } else {
      b.core.y -= LEAVE_SPEED * dt;
      // 核心飛出畫面上方（敵人 AI 會把它標成 dead）就結束
      if (b.core.dead) {
        for (const p of b.parts) p.enemy.dead = true;
        this.finish('escaped');
        return;
      }
    }
    this.placeParts(b);
  }

  private finish(reason: BossEndReason): void {
    const b = this.boss;
    this.boss = null;
    this.lastResult = reason;
    if (b && reason === 'escaped') this.hooks.escaped(b);
  }

  private startLeaving(b: BossRuntime): void {
    b.state = 'leave';
    // state 2 = 離開中：飛出畫面上方時敵人 AI 會把它移除
    b.core.state = 2;
    for (const p of b.parts) p.enemy.state = 2;
  }

  private updatePhase(b: BossRuntime): void {
    const ratio = this.hpRatio();
    let next = b.phase;
    while (next + 1 < b.def.phases.length && ratio <= b.def.phases[next + 1]!.hpBelow) next++;
    if (next !== b.phase) {
      b.phase = next;
      this.startPhase(next);
      this.hooks.phaseChanged(b);
    }
  }

  private startPhase(index: number): void {
    const phase = this.boss!.def.phases[index]!;
    // 換階段後先停半個間隔，讓玩家看得出攻擊方式變了
    this.timers = phase.attacks.map((a) => a.interval * 0.5);
  }

  /** 左右擺動；換階段時幅度慢慢變化，不會瞬移 */
  private move(b: BossRuntime, dt: number): void {
    const phase = b.def.phases[b.phase]!;
    b.sway += (phase.sway - b.sway) * Math.min(1, dt * 1.5);
    b.swayAngle += phase.swaySpeed * dt;
    b.core.x = GAME_WIDTH / 2 + Math.sin(b.swayAngle) * b.sway;
    b.core.y = b.def.y + Math.sin(b.swayAngle * 1.7) * 10;
  }

  private placeParts(b: BossRuntime): void {
    for (const p of b.parts) {
      p.enemy.x = b.core.x + p.def.offsetX;
      p.enemy.y = b.core.y + p.def.offsetY;
    }
  }

  private fire(b: BossRuntime, dt: number, c: AIContext): void {
    if (!c.playerAlive) return;
    const attacks = b.def.phases[b.phase]!.attacks;
    attacks.forEach((a, i) => {
      this.timers[i]! -= dt * c.fireRateMul;
      if (this.timers[i]! > 0) return;
      this.timers[i]! += a.interval;
      const src = a.from === 'core' ? b.core : b.parts[a.from]?.enemy;
      if (!src || src.dead) return; // 部位被打掉了，這個攻擊就沒了
      this.shoot(a, src, c);
    });
  }

  private shoot(a: BossAttack, src: Enemy, c: AIContext): void {
    const speed = a.speed * c.bulletSpeedMul;
    const y = src.y + src.h * 0.3;
    if (a.pattern === 'aimed') {
      if (src.y > c.playerY - MIN_FIRE_GAP_Y) return;
      const base = Math.atan2(c.playerY - y, c.playerX - src.x);
      for (let i = 0; i < a.count; i++) c.fire(src.x, y, base + (i - (a.count - 1) / 2) * a.spread, speed);
    } else {
      for (let i = 0; i < a.count; i++) c.fire(src.x, y, this.ringTurn + (i * Math.PI * 2) / a.count, speed);
      this.ringTurn += a.spread;
    }
  }
}
