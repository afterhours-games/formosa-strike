/**
 * 武器數值（企畫書 4.4）。調整平衡改這裡就好。
 * 每個陣列的第 0 項是 Lv1，依此類推。
 */
export type MainWeaponId = 'spread' | 'laser' | 'homing';
export type SubWeaponId = 'missile' | 'option';

export const MAX_MAIN_LEVEL = 5;
export const MAX_SUB_LEVEL = 3;

/** 道具顏色（同時用在道具、HUD、提示文字） */
export const WEAPON_COLORS: Record<MainWeaponId | SubWeaponId, string> = {
  spread: '#ff9a3c',
  laser: '#3ce0ff',
  homing: '#b78cff',
  missile: '#7dff6a',
  option: '#ffd23c',
};

/**
 * 能打到地面敵人的發射物：只有副武器（對地飛彈、僚機）。
 * 主武器（散射砲、穿雲光束、導引彈）只打空中敵人，子彈會從地面敵人上方飛過去。
 * 炸彈不受這個限制，對地面、空中都有效。
 */
export const HITS_GROUND: Record<'pellet' | 'homing' | 'missile' | 'option', boolean> = {
  pellet: false,
  homing: false,
  missile: true,
  option: true,
};

// ── 主武器 ──

/** 散射砲：扇形散射，越升級越寬。angles 是角度（0 = 正上方） */
export const SPREAD_LEVELS = [
  { interval: 0.1, angles: [-8, 0, 8] },
  { interval: 0.1, angles: [-14, -7, 0, 7, 14] },
  { interval: 0.085, angles: [-18, -9, 0, 9, 18] },
  { interval: 0.085, angles: [-27, -18, -9, 0, 9, 18, 27] },
  { interval: 0.08, angles: [-36, -27, -18, -9, 0, 9, 18, 27, 36] },
] as const;
export const SPREAD = { speed: 620, damage: 1, hitW: 6, hitH: 10 } as const;

/** 穿雲光束：直線貫穿，打中光束範圍內所有敵人。dps = 每秒傷害 */
export const LASER_LEVELS = [
  { width: 6, dps: 40 },
  { width: 9, dps: 55 },
  { width: 12, dps: 70 },
  { width: 16, dps: 85 },
  { width: 20, dps: 100 },
] as const;

/** 導引彈：自動追蹤最近的敵人。launchAngles 是發射時的角度，之後轉向目標 */
export const HOMING_LEVELS = [
  { interval: 0.3, launchAngles: [-30, 30] },
  { interval: 0.3, launchAngles: [-40, 0, 40] },
  { interval: 0.3, launchAngles: [-50, -20, 20, 50] },
  { interval: 0.3, launchAngles: [-60, -30, 0, 30, 60] },
  { interval: 0.3, launchAngles: [-70, -45, -15, 15, 45, 70] },
] as const;
export const HOMING = { speed: 380, turnRate: 7, damage: 1.8, hitW: 8, hitH: 8 } as const;

// ── 副武器 ──

/** 對地飛彈：往前發射並加速，對地面敵人傷害 ×2 */
export const MISSILE_LEVELS = [
  { interval: 0.7, offsets: [-10, 10] },
  { interval: 0.5, offsets: [-10, 10] },
  { interval: 0.5, offsets: [-14, -6, 6, 14] },
] as const;
export const MISSILE = {
  startSpeed: 120,
  accel: 900,
  maxSpeed: 560,
  damage: 4,
  groundMultiplier: 2,
  hitW: 6,
  hitH: 12,
} as const;

/** 僚機：跟在戰機旁邊一起射擊。angles 是每台僚機每次射出的子彈角度 */
export const OPTION_LEVELS = [
  { slots: [-26], angles: [0] },
  { slots: [-26, 26], angles: [0] },
  { slots: [-26, 26], angles: [-6, 6] },
] as const;
export const OPTION = {
  interval: 0.12,
  speed: 640,
  damage: 1,
  followRate: 12,
  offsetY: 8,
  hitW: 4,
  hitH: 10,
} as const;

// ── 炸彈 ──

export const BOMB = {
  start: 3,
  max: 5,
  /** 持續時間（秒）：期間敵彈持續被清除 */
  duration: 1.2,
  /** 施放瞬間對全畫面敵人的傷害 */
  impactDamage: 30,
  /** 持續期間每秒傷害 */
  dps: 50,
  /** 施放後的無敵時間（秒） */
  invulnSeconds: 2,
} as const;
