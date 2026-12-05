import { FONT, GAME_WIDTH } from '../config';
import type { BossPhase } from '../data/bosses';
import { BOMB, WEAPON_COLORS } from '../data/weapons';
import type { Player } from '../entities/player';

const SEG_W = 13;
const SEG_H = 8;
const SEG_GAP = 3;

/** 暫停按鈕（右上角，分數下面）：觸控和滑鼠都能按 */
export const PAUSE_BUTTON = { id: 'PauseButton', x: 340, y: 38, r: 18 } as const;

/** 觸控炸彈按鈕的位置（右下角） */
export const BOMB_BUTTON = { id: 'BombButton', x: 318, y: 590, r: 30 } as const;

function outlinedText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string): void {
  ctx.fillStyle = '#15172a';
  ctx.fillText(text, x + 1, y + 1);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** 畫面上方：血條、炸彈數、目前武器，右上角分數 */
export function renderHud(ctx: CanvasRenderingContext2D, p: Player, score: number, time: number): void {
  // ── 血條 ──
  ctx.font = `bold 10px ${FONT}`;
  ctx.textAlign = 'left';
  outlinedText(ctx, 'HP', 8, 17, '#f4f1de');

  const low = p.hp <= 2;
  const blinkOff = low && Math.floor(time * 4) % 2 === 0;
  for (let i = 0; i < p.maxHp; i++) {
    const x = 26 + i * (SEG_W + SEG_GAP);
    ctx.fillStyle = '#15172a';
    ctx.fillRect(x - 1, 8, SEG_W + 2, SEG_H + 2);
    if (i < p.hp) {
      ctx.fillStyle = low ? (blinkOff ? '#8a2020' : '#ff4040') : '#7dff6a';
    } else {
      ctx.fillStyle = '#3b3f52';
    }
    ctx.fillRect(x, 9, SEG_W, SEG_H);
  }

  // ── 炸彈 ──
  outlinedText(ctx, 'B', 8, 31, '#ff5a3c');
  for (let i = 0; i < BOMB.max; i++) {
    const x = 26 + i * 12;
    ctx.fillStyle = '#15172a';
    ctx.fillRect(x - 1, 22, 10, 10);
    ctx.fillStyle = i < p.bombs ? '#ff5a3c' : '#3b3f52';
    ctx.fillRect(x, 23, 8, 8);
  }

  // ── 武器：主武器顏色 + 等級，副武器顏色 + 等級 ──
  ctx.font = `bold 9px ${FONT}`;
  ctx.fillStyle = '#15172a';
  ctx.fillRect(7, 37, 10, 10);
  ctx.fillStyle = WEAPON_COLORS[p.weapon];
  ctx.fillRect(8, 38, 8, 8);
  outlinedText(ctx, `Lv${p.level}`, 20, 46, '#f4f1de');
  if (p.sub) {
    ctx.fillStyle = '#15172a';
    ctx.fillRect(43, 37, 10, 10);
    ctx.fillStyle = WEAPON_COLORS[p.sub];
    ctx.fillRect(44, 38, 8, 8);
    outlinedText(ctx, `Lv${p.subLevel}`, 56, 46, '#f4f1de');
  }

  // ── 分數 ──
  ctx.textAlign = 'right';
  ctx.font = 'bold 14px monospace';
  outlinedText(ctx, score.toString().padStart(8, '0'), GAME_WIDTH - 8, 19, '#f4f1de');
}

const BOSS_BAR = { x: 8, y: 60, w: GAME_WIDTH - 16, h: 6 } as const;

/** Boss 血條：名稱、剩餘時間、血量（換階段的位置畫刻度） */
export function renderBossBar(
  ctx: CanvasRenderingContext2D,
  name: string,
  hpRatio: number,
  timeLeft: number,
  phases: readonly BossPhase[],
): void {
  const { x, y, w, h } = BOSS_BAR;
  ctx.font = `bold 10px ${FONT}`;
  ctx.textAlign = 'left';
  outlinedText(ctx, name, x, y - 3, '#ff3c8e');
  ctx.textAlign = 'right';
  outlinedText(ctx, Math.ceil(timeLeft).toString(), x + w, y - 3, timeLeft <= 10 ? '#ff4040' : '#f4f1de');

  ctx.fillStyle = '#15172a';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = '#3b3f52';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#ff3c8e';
  ctx.fillRect(x, y, Math.round(w * hpRatio), h);
  ctx.fillStyle = '#15172a';
  for (const ph of phases) {
    if (ph.hpBelow < 1) ctx.fillRect(x + Math.round(w * ph.hpBelow), y, 1, h);
  }
}

export interface StageProgressInfo {
  /** 例如「STAGE 1　前段」 */
  label: string;
  /** 0–1 */
  progress: number;
  /** Boss 在進度條上的位置（0–1）與是否為大 Boss */
  markers: readonly { ratio: number; final: boolean }[];
  /** 右側的倒數文字，例如「中Boss 0:42　大Boss 3:10」 */
  countdown: string;
}

/** 秒數 → m:ss */
export const formatTime = (seconds: number): string => {
  const s = Math.ceil(seconds);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
};

/** 關卡進度條（不在 Boss 戰時顯示，位置跟 Boss 血條相同） */
export function renderStageProgress(ctx: CanvasRenderingContext2D, info: StageProgressInfo): void {
  const { x, y, w } = BOSS_BAR;
  const h = 3;
  ctx.font = `bold 10px ${FONT}`;
  ctx.textAlign = 'left';
  outlinedText(ctx, info.label, x, y - 3, '#ffb000');
  ctx.textAlign = 'right';
  outlinedText(ctx, info.countdown, x + w, y - 3, '#f4f1de');

  ctx.globalAlpha = 0.85;
  ctx.fillStyle = '#15172a';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = '#3b3f52';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#ffb000';
  ctx.fillRect(x, y, Math.round(w * info.progress), h);
  // Boss 的位置：中 Boss 粉紅、大 Boss 紅色，比進度條高一點
  for (const m of info.markers) {
    ctx.fillStyle = m.final ? '#ff4040' : '#ff3c8e';
    const mx = x + Math.round(w * m.ratio);
    ctx.fillRect(mx - 1, y - 2, 3, h + 4);
  }
  ctx.globalAlpha = 1;
}

/** 暫停按鈕：圓形底 + 兩條直線 */
export function renderPauseButton(ctx: CanvasRenderingContext2D): void {
  const { x, y } = PAUSE_BUTTON;
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = '#15172a';
  ctx.beginPath();
  ctx.arc(x, y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f4f1de';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#f4f1de';
  ctx.fillRect(x - 4, y - 5, 3, 10);
  ctx.fillRect(x + 1, y - 5, 3, 10);
  ctx.globalAlpha = 1;
}

/** 觸控用的炸彈按鈕 */
export function renderBombButton(ctx: CanvasRenderingContext2D, bombs: number, active: boolean): void {
  const { x, y } = BOMB_BUTTON;
  const r = 24;
  const usable = bombs > 0 && !active;
  ctx.globalAlpha = usable ? 0.75 : 0.3;
  ctx.fillStyle = '#15172a';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ff5a3c';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ff5a3c';
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('B', x, y + 2);
  ctx.font = `bold 10px ${FONT}`;
  ctx.fillStyle = '#f4f1de';
  ctx.fillText(`×${bombs}`, x, y + 15);
  ctx.globalAlpha = 1;
}
