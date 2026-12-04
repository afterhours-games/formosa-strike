import { FONT, GAME_WIDTH } from '../config';
import type { Pool } from '../core/pool';

/** 撿道具時浮出的提示文字 */
export interface Popup {
  text: string;
  color: string;
  x: number;
  y: number;
  life: number;
  dead: boolean;
}

const LIFE = 1;
const RISE = 30;

export const createPopup = (): Popup => ({ text: '', color: '#fff', x: 0, y: 0, life: 0, dead: true });

export function spawnPopup(pool: Pool<Popup>, text: string, color: string, x: number, y: number): void {
  const p = pool.spawn();
  p.text = text;
  p.color = color;
  // 不要超出畫面左右
  p.x = Math.min(Math.max(x, 50), GAME_WIDTH - 50);
  p.y = y;
  p.life = LIFE;
}

export function updatePopups(pool: Pool<Popup>, dt: number): void {
  for (const p of pool.items) {
    p.y -= RISE * dt;
    p.life -= dt;
    if (p.life <= 0) p.dead = true;
  }
}

export function renderPopups(ctx: CanvasRenderingContext2D, pool: Pool<Popup>): void {
  ctx.textAlign = 'center';
  ctx.font = `bold 11px ${FONT}`;
  for (const p of pool.items) {
    ctx.globalAlpha = Math.min(1, p.life * 3);
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    ctx.fillStyle = '#15172a';
    ctx.fillText(p.text, x + 1, y + 1);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, x, y);
  }
  ctx.globalAlpha = 1;
}
