import { FONT, GAME_WIDTH } from '../config';

const SEG_W = 13;
const SEG_H = 8;
const SEG_GAP = 3;

/** 畫面上方的血條和分數 */
export function renderHud(
  ctx: CanvasRenderingContext2D,
  hp: number,
  maxHp: number,
  score: number,
  time: number,
): void {
  // 血條
  ctx.font = `bold 10px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4f1de';
  ctx.fillText('HP', 8, 17);

  const low = hp <= 2;
  const blinkOff = low && Math.floor(time * 4) % 2 === 0;
  for (let i = 0; i < maxHp; i++) {
    const x = 26 + i * (SEG_W + SEG_GAP);
    ctx.fillStyle = '#15172a';
    ctx.fillRect(x - 1, 8, SEG_W + 2, SEG_H + 2);
    if (i < hp) {
      ctx.fillStyle = low ? (blinkOff ? '#8a2020' : '#ff4040') : '#7dff6a';
    } else {
      ctx.fillStyle = '#3b3f52';
    }
    ctx.fillRect(x, 9, SEG_W, SEG_H);
  }

  // 分數
  ctx.textAlign = 'right';
  ctx.font = 'bold 14px monospace';
  ctx.fillStyle = '#15172a';
  const text = score.toString().padStart(8, '0');
  ctx.fillText(text, GAME_WIDTH - 7, 20);
  ctx.fillStyle = '#f4f1de';
  ctx.fillText(text, GAME_WIDTH - 8, 19);
}
