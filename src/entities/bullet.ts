import type { Enemy } from './enemy';

/** 玩家發射物的種類（光束不是發射物，另外處理） */
export type ShotKind = 'pellet' | 'homing' | 'missile' | 'option';

/** 玩家發射物：散射彈、導引彈、飛彈、僚機子彈。用矩形判定 */
export interface PlayerShot {
  kind: ShotKind;
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  damage: number;
  /** 判定框 */
  w: number;
  h: number;
  /** 導引彈追蹤的目標 */
  target: Enemy | null;
  /** 剩餘存活時間（秒），避免導引彈一直繞圈 */
  life: number;
  dead: boolean;
}

/** 敵彈：等速直線，用圓形判定 */
export interface EnemyBullet {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  /** 判定半徑（比畫面上看到的略小，對玩家比較公平） */
  r: number;
  dead: boolean;
}

export const createPlayerShot = (): PlayerShot => ({
  kind: 'pellet',
  x: 0,
  y: 0,
  px: 0,
  py: 0,
  vx: 0,
  vy: 0,
  damage: 0,
  w: 0,
  h: 0,
  target: null,
  life: 0,
  dead: true,
});

export const createEnemyBullet = (): EnemyBullet => ({
  x: 0,
  y: 0,
  px: 0,
  py: 0,
  vx: 0,
  vy: 0,
  r: 3,
  dead: true,
});
