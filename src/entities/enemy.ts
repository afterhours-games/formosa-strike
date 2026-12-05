import { rand } from '../core/random';
import type { BossRuntime } from '../systems/boss';
import { ENEMIES, type Behavior, type EnemyDef } from '../data/enemies';
import type { SpawnOrder } from '../data/waves';
import { spriteSize } from '../render/spriteData';

export interface Enemy {
  def: EnemyDef;
  behavior: Behavior;
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  hp: number;
  /** 出場後經過的時間（秒） */
  age: number;
  fireTimer: number;
  /** 瞄準角度（弧度）：砲管朝向 */
  aim: number;
  /** 被擊中閃白的剩餘時間 */
  flash: number;
  /** 判定框（目前等於圖案大小） */
  w: number;
  h: number;
  // 移動參數
  baseX: number;
  amp: number;
  freq: number;
  dir: 1 | -1;
  /** hover 用：0 進場、1 停留、2 離開 */
  state: 0 | 1 | 2;
  stateTime: number;
  /** Boss 的核心或部位才有：屬於哪一隻 Boss */
  boss: BossRuntime | null;
  dead: boolean;
}

export function createEnemy(): Enemy {
  return {
    def: ENEMIES.drone,
    behavior: 'straight',
    x: 0,
    y: 0,
    px: 0,
    py: 0,
    vx: 0,
    vy: 0,
    hp: 0,
    age: 0,
    fireTimer: 0,
    aim: Math.PI / 2,
    flash: 0,
    w: 0,
    h: 0,
    baseX: 0,
    amp: 0,
    freq: 0,
    dir: 1,
    state: 0,
    stateTime: 0,
    boss: null,
    dead: true,
  };
}

/** 依出怪指令重設敵人（從物件池拿出來的物件要把所有欄位設好）。 */
export function resetEnemy(e: Enemy, order: SpawnOrder): void {
  setupEnemy(e, ENEMIES[order.enemy], order);
}

/** 用指定的敵人資料重設（Boss 的核心、部位用） */
export function setupEnemy(e: Enemy, def: EnemyDef, order: Omit<SpawnOrder, 'enemy' | 'delay'>): void {
  const size = spriteSize(def.sprite);
  e.def = def;
  e.behavior = order.behavior ?? def.behavior;
  e.x = order.x;
  e.y = -size.h / 2;
  e.px = e.x;
  e.py = e.y;
  e.vx = 0;
  e.vy = 0;
  e.hp = def.hp;
  e.age = 0;
  e.fireTimer = def.fire ? rand(def.fire.firstDelay[0], def.fire.firstDelay[1]) : 0;
  e.aim = Math.PI / 2;
  e.flash = 0;
  e.w = size.w;
  e.h = size.h;
  e.baseX = order.x;
  e.amp = order.amp ?? 0;
  e.freq = order.freq ?? 0;
  e.dir = order.dir ?? 1;
  e.state = 0;
  e.stateTime = 0;
  e.boss = null;
}
