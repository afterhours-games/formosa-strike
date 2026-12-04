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
  invulnSeconds: 1.5,
  /** 開場的無敵時間（秒） */
  startInvulnSeconds: 1.0,
  /** 撞到敵機扣的血量 */
  bodyHitDamage: 2,

  /** 自動射擊間隔（秒）：每秒 12 發，每發左右兩顆 */
  fireInterval: 1 / 12,
  bulletSpeed: 720,
  bulletDamage: 1,
  /** 兩顆子彈離機體中心的距離 */
  gunOffsetX: 5,
  /** 子彈的判定框（比畫面上看到的略寬，比較好打中） */
  bulletHitW: 6,
  bulletHitH: 14,

  /** 出生位置 */
  startX: 180,
  startY: 560,
  /** 移動範圍的上緣（留空間給 HUD） */
  minY: 40,
} as const;
