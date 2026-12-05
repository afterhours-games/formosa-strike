/** 玩家戰機的手感數值。調整操作手感改這裡就好。 */
export const PLAYER = {
  /** 鍵盤移動速度（px/秒） */
  speed: 230,
  /** 按住 Shift 的慢速移動（px/秒） */
  slowSpeed: 110,
  /** 滑鼠跟隨的最高速度（px/秒） */
  mouseMaxSpeed: 520,
  /** 觸控拖曳倍率：1 = 手指移動多少，戰機就移動多少 */
  touchSensitivity: 1.0,

  /** 判定框佔機體圖案的比例（企畫書 4.2：約 80%） */
  hitboxScale: 0.8,
  /** 被擊中後的無敵時間（秒） */
  invulnSeconds: 1.0,
  /** 開場的無敵時間（秒） */
  startInvulnSeconds: 1.0,
  /** 血量上限最多到幾格（打倒 Boss 會加上限） */
  maxHpCap: 8,
  /** 撞到敵機扣的血量 */
  bodyHitDamage: 2,

  /** 子彈從機首哪裡射出（相對機體中心往上） */
  muzzleOffsetY: 14,

  /** 出生位置 */
  startX: 180,
  startY: 560,
  /** 移動範圍的上緣（留空間給 HUD） */
  minY: 56,
} as const;
