import { FONT } from '../config';
import { quality, type QualitySetting } from '../core/quality';
import { t, type TextKey } from '../i18n';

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

const QUALITY_LABEL: Record<QualitySetting, TextKey> = {
  auto: 'qualityAuto',
  high: 'qualityHigh',
  medium: 'qualityMedium',
  low: 'qualityLow',
};

/** 「音效：開」「音樂：關」這類開關按鈕的文字 */
export const toggleLabel = (name: TextKey, muted: boolean): string => `${t(name)}：${muted ? t('off') : t('on')}`;

/** 畫質按鈕的文字；自動模式會附上目前實際的等級，例如「畫質：自動（中）」 */
export function qualityLabel(): string {
  const name = `${t('quality')}：${t(QUALITY_LABEL[quality.setting])}`;
  return quality.setting === 'auto' ? `${name}（${t(QUALITY_LABEL[quality.level])}）` : name;
}

/** 觸控或滑鼠操作時不顯示快捷鍵 */
export function keyHint(touch: boolean, key: string): string {
  return touch ? '' : `  (${key})`;
}
