/** 玩家子彈：筆直往上，用矩形判定 */
export interface PlayerBullet {
  x: number;
  y: number;
  py: number;
  damage: number;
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

export const createPlayerBullet = (): PlayerBullet => ({ x: 0, y: 0, py: 0, damage: 0, dead: true });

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
