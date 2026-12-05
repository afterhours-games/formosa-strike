export type Difficulty = 'easy' | 'normal' | 'hard';

export interface DifficultySettings {
  /** 敵彈速度倍率 */
  bulletSpeed: number;
  /** 開場的血量上限（每打倒一隻 Boss 上限 +1） */
  maxHp: number;
  /** 接關次數（M4 使用） */
  continues: number;
}

/**
 * 同一關內的難度遞增（企畫書 4.7）：依關卡進度（0 = 開場、1 = 關底）線性提高。
 * 例如 bulletSpeed 0.3 代表關底的敵彈比開場快 30%；fireRate 0.3 代表開火頻率高 30%。
 */
export const STAGE_RAMP = {
  bulletSpeed: 0.3,
  fireRate: 0.3,
} as const;

/** 難度設定（企畫書 4.7）。M1 先固定使用 normal。 */
export const DIFFICULTY: Record<Difficulty, DifficultySettings> = {
  easy: { bulletSpeed: 0.8, maxHp: 5, continues: 5 },
  normal: { bulletSpeed: 1.0, maxHp: 3, continues: 3 },
  hard: { bulletSpeed: 1.25, maxHp: 2, continues: 1 },
};
