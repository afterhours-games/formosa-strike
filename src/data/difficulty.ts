export type Difficulty = 'easy' | 'normal' | 'hard';

export interface DifficultySettings {
  /** 敵彈速度倍率 */
  bulletSpeed: number;
  /** 玩家血量 */
  maxHp: number;
  /** 接關次數（M4 使用） */
  continues: number;
}

/** 難度設定（企畫書 4.7）。M1 先固定使用 normal。 */
export const DIFFICULTY: Record<Difficulty, DifficultySettings> = {
  easy: { bulletSpeed: 0.8, maxHp: 7, continues: 5 },
  normal: { bulletSpeed: 1.0, maxHp: 5, continues: 3 },
  hard: { bulletSpeed: 1.25, maxHp: 3, continues: 1 },
};
