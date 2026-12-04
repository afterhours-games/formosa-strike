/** 遊戲的邏輯解析度（9:16 直向）。所有座標都以這個尺寸為準，再等比縮放到螢幕上。 */
export const GAME_WIDTH = 360;
export const GAME_HEIGHT = 640;

/** 邏輯更新頻率：每秒 60 次，與螢幕刷新率無關。 */
export const TICK_RATE = 60;
export const TICK_SECONDS = 1 / TICK_RATE;

/** 一幀最多補跑幾次邏輯更新；超過就丟棄，避免卡頓後「瞬間快轉」。 */
export const MAX_TICKS_PER_FRAME = 5;

/** 地面捲動速度（px/秒）。背景、地面敵人、殘骸都用這個速度往下移動。 */
export const GROUND_SCROLL_SPEED = 40;

/** 畫面文字使用的字型（優先使用各平台的繁中字型） */
export const FONT = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif';

/** 畫面配色（之後換成正式素材時可集中調整）。 */
export const COLORS = {
  background: '#0b0d1a',
  text: '#f4f1de',
  accent: '#ffb000',
  neon: '#ff3c8e',
  cyan: '#3ce0ff',
} as const;
