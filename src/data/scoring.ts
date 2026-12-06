/** 關卡結算獎勵分（企畫書 4.6）。命中率獎勵之後再加。 */
export const CLEAR_BONUS = {
  /** 每 1 格剩餘血量 */
  perHp: 5000,
  /** 每 1 顆剩餘炸彈 */
  perBomb: 3000,
} as const;

/** 接關（企畫書 4.3） */
export const CONTINUE = {
  /** 接關畫面倒數秒數，數到 0 視為放棄 */
  countdown: 10,
  /** 接關後的無敵時間（秒） */
  invulnSeconds: 2,
} as const;
