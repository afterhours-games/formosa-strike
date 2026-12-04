import type { ItemKind } from '../data/items';

export interface Item {
  kind: ItemKind;
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  /** 出現後經過的時間（秒），決定目前的顏色 */
  age: number;
  /** 變色循環的起點（第幾個顏色） */
  phase: number;
  dead: boolean;
}

export const createItem = (): Item => ({
  kind: 'weapon',
  x: 0,
  y: 0,
  px: 0,
  py: 0,
  vx: 0,
  vy: 0,
  age: 0,
  phase: 0,
  dead: true,
});
