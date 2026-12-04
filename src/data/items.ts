import type { MainWeaponId, SubWeaponId } from './weapons';

export type ItemKind = 'weapon' | 'sub' | 'bomb' | 'heal';

/** 道具的移動與外觀（企畫書 4.5） */
export const ITEM = {
  /** 圖案與拾取判定大小 */
  size: 16,
  /** 掉出來時往上彈的速度 */
  popSpeed: 70,
  /** 最後往下飄的速度 */
  fallSpeed: 35,
  /** 左右飄移速度（碰到畫面邊緣反彈） */
  driftSpeed: 40,
  /** 武器／副武器道具變色的間隔（秒） */
  cycleSeconds: 2.2,
  /** 變色前多久開始閃爍提示 */
  warnSeconds: 0.4,
  /** 已經滿級時撿到的加分 */
  maxBonus: 1000,
} as const;

/** 武器道具依序變色：橘 → 青 → 紫 */
export const WEAPON_CYCLE: readonly MainWeaponId[] = ['spread', 'laser', 'homing'];
/** 副武器道具依序變色：飛彈 → 僚機 */
export const SUB_CYCLE: readonly SubWeaponId[] = ['missile', 'option'];

export interface DropEntry {
  item: ItemKind;
  weight: number;
}
