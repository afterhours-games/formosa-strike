import type { SpriteId } from '../render/spriteData';
import type { DropEntry } from './items';

/** 移動方式 */
export type Behavior =
  | 'straight' // 直線往下
  | 'sine' // 左右擺動往下
  | 'swoop' // 往下俯衝後轉彎
  | 'hover'; // 飛到定點停留，之後往上離開

export interface FirePattern {
  /** 兩次射擊的間隔（秒，實際會有 ±15% 隨機） */
  interval: number;
  /** 出場後第一次射擊的延遲範圍（秒） */
  firstDelay: readonly [number, number];
  /** 一次射幾顆（扇形） */
  count: number;
  /** 扇形每顆之間的角度（弧度） */
  spread: number;
  /** 子彈速度（px/秒，會再乘上難度倍率） */
  bulletSpeed: number;
}

export interface EnemyDef {
  sprite: SpriteId;
  hp: number;
  score: number;
  behavior: Behavior;
  /** 移動速度（px/秒） */
  speed: number;
  fire?: FirePattern;
  /** hover 用：停在哪個高度、停多久 */
  hover?: { y: number; stay: number };
  /** 大型敵人：同時只出現一台，爆炸較大 */
  big?: boolean;
  /** 地面敵人：對地飛彈傷害加倍（地面敵人在 M3 加入） */
  ground?: boolean;
  /** 被擊落時掉落道具的機率（0–1）與種類權重 */
  dropChance?: number;
  drops?: readonly DropEntry[];
}

export type EnemyId = 'drone' | 'swooper' | 'gunship' | 'carrier';

/** 敵人數值。調整平衡改這裡就好。 */
export const ENEMIES: Record<EnemyId, EnemyDef> = {
  drone: {
    sprite: 'drone',
    hp: 3,
    score: 100,
    behavior: 'straight',
    speed: 100,
    fire: { interval: 2.4, firstDelay: [0.5, 1.8], count: 1, spread: 0, bulletSpeed: 170 },
  },
  swooper: {
    sprite: 'swooper',
    hp: 2,
    score: 150,
    behavior: 'swoop',
    speed: 190,
  },
  gunship: {
    sprite: 'gunship',
    hp: 60,
    score: 1500,
    behavior: 'hover',
    speed: 80,
    hover: { y: 140, stay: 7 },
    fire: { interval: 1.4, firstDelay: [0.8, 1.2], count: 3, spread: 0.28, bulletSpeed: 150 },
    big: true,
    dropChance: 1,
    drops: [
      { item: 'bomb', weight: 4 },
      { item: 'heal', weight: 3 },
      { item: 'weapon', weight: 3 },
    ],
  },
  // 補給機：黃黑條紋，不攻擊，打下來一定掉武器或副武器道具
  carrier: {
    sprite: 'carrier',
    hp: 12,
    score: 300,
    behavior: 'straight',
    speed: 55,
    dropChance: 1,
    drops: [
      { item: 'weapon', weight: 6 },
      { item: 'sub', weight: 4 },
    ],
  },
};
