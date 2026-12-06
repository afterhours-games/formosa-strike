import { FONT } from '../config';

/** 選單按鈕：中心點、寬高（遊戲座標） */
export interface MenuButton {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 點擊位置有沒有落在按鈕上 */
export const hitButton = (tap: { x: number; y: number } | null, b: MenuButton): boolean =>
  tap !== null && Math.abs(tap.x - b.x) <= b.w / 2 && Math.abs(tap.y - b.y) <= b.h / 2;

/** 方框按鈕：深色底、彩色外框和文字 */
export function renderMenuButton(
  ctx: CanvasRenderingContext2D,
  b: MenuButton,
  label: string,
  color: string,
  size = 16,
): void {
  const x = b.x - b.w / 2;
  const y = b.y - b.h / 2;
  ctx.fillStyle = '#15172a';
  ctx.fillRect(x, y, b.w, b.h);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, b.w - 2, b.h - 2);
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(label, b.x, b.y + Math.round(size * 0.38));
}

/** 觸控或滑鼠操作時不顯示快捷鍵 */
export function keyHint(touch: boolean, key: string): string {
  return touch ? '' : `  (${key})`;
}
