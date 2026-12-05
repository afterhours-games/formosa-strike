import type { TextKey } from '../i18n';
import type { SpriteId } from '../render/spriteData';
import type { EnemyDef } from './enemies';
import type { DropEntry } from './items';

/**
 * Boss 資料（企畫書 5.5）：
 * - 2–3 個階段，核心血量降到門檻就換下一階段（換攻擊方式、移動方式）
 * - 可部位破壞：部位有自己的血量，打掉有額外分數
 * - 有時間限制，時間到 Boss 撤退（拿不到擊破分）
 *
 * Boss 不算地面敵人：主武器、副武器、炸彈都打得到。
 */

/**
 * 一種攻擊：
 * - aimed：瞄準玩家的扇形，count 發、每發間隔 spread 弧度
 * - ring：360° 環狀彈，count 發；每一輪整圈轉 spread 弧度，讓空隙位置變化
 */
export interface BossAttack {
  /** 從哪裡發射：'core' 或部位的索引（部位被打掉後這個攻擊就停了） */
  from: 'core' | number;
  pattern: 'aimed' | 'ring';
  /** 間隔（秒） */
  interval: number;
  count: number;
  spread: number;
  /** 子彈速度（px/秒，會再乘上難度倍率） */
  speed: number;
}

export interface BossPhase {
  /** 核心血量比例降到這個值以下就進入這個階段（第一階段是 1） */
  hpBelow: number;
  attacks: readonly BossAttack[];
  /** 左右擺動的幅度（px）與速度（弧度/秒） */
  sway: number;
  swaySpeed: number;
}

export interface BossPartDef {
  sprite: SpriteId;
  /** 相對核心中心的位置 */
  offsetX: number;
  offsetY: number;
  hp: number;
  /** 打掉部位的額外分數 */
  score: number;
}

export interface BossDef {
  name: TextKey;
  sprite: SpriteId;
  hp: number;
  /** 擊破分數 */
  score: number;
  /** 戰鬥時間限制（秒），到了就撤退 */
  timeLimit: number;
  /** 進場後停留的高度 */
  y: number;
  parts: readonly BossPartDef[];
  /** 依 hpBelow 由大到小排列 */
  phases: readonly BossPhase[];
  /** true：部位全部打掉之前核心不會受傷（先打兩側砲台，再打核心） */
  coreShielded?: boolean;
  drops: readonly DropEntry[];
}

export type BossId = 'foodCart';

/** 中 Boss：改造餐車。攤車裝上噴射引擎和兩門砲，浮在夜市上空 */
const FOOD_CART: BossDef = {
  name: 'bossFoodCart',
  sprite: 'foodCart',
  hp: 500,
  score: 8000,
  timeLimit: 50,
  y: 150,
  parts: [
    { sprite: 'cartGun', offsetX: -40, offsetY: 6, hp: 80, score: 1500 },
    { sprite: 'cartGun', offsetX: 40, offsetY: 6, hp: 80, score: 1500 },
  ],
  phases: [
    {
      // 第一階段：兩側砲台瞄準三連發，核心慢速扇形
      hpBelow: 1,
      sway: 70,
      swaySpeed: 0.7,
      attacks: [
        { from: 0, pattern: 'aimed', interval: 1.8, count: 3, spread: 0.2, speed: 170 },
        { from: 1, pattern: 'aimed', interval: 1.8, count: 3, spread: 0.2, speed: 170 },
        { from: 'core', pattern: 'aimed', interval: 2.6, count: 5, spread: 0.26, speed: 140 },
      ],
    },
    {
      // 第二階段（血量剩一半）：核心放旋轉環狀彈，移動變快
      hpBelow: 0.5,
      sway: 100,
      swaySpeed: 1.1,
      attacks: [
        { from: 0, pattern: 'aimed', interval: 2.0, count: 3, spread: 0.2, speed: 180 },
        { from: 1, pattern: 'aimed', interval: 2.0, count: 3, spread: 0.2, speed: 180 },
        { from: 'core', pattern: 'ring', interval: 2.2, count: 12, spread: 0.13, speed: 130 },
        { from: 'core', pattern: 'aimed', interval: 1.6, count: 1, spread: 0, speed: 210 },
      ],
    },
  ],
  drops: [
    { item: 'weapon', weight: 2 },
    { item: 'sub', weight: 2 },
    { item: 'bomb', weight: 1 },
  ],
};

export const BOSSES: Record<BossId, BossDef> = {
  foodCart: FOOD_CART,
};

/** 把 Boss 的核心／部位包成敵人資料，就能沿用敵人的碰撞、武器、炸彈判定 */
export function bossCoreEnemyDef(def: BossDef): EnemyDef {
  return {
    sprite: def.sprite,
    hp: def.hp,
    score: def.score,
    behavior: 'boss',
    speed: 0,
    big: true,
    dropChance: 1,
    drops: def.drops,
  };
}

export function bossPartEnemyDef(part: BossPartDef): EnemyDef {
  return { sprite: part.sprite, hp: part.hp, score: part.score, behavior: 'boss', speed: 0 };
}
