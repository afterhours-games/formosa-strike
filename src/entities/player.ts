import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { clamp } from '../core/random';
import { PLAYER } from '../data/player';
import { BOMB, type MainWeaponId, type SubWeaponId } from '../data/weapons';
import { spriteSize } from '../render/spriteData';

export interface Player {
  x: number;
  y: number;
  /** 上一個 tick 的位置（畫面內插用） */
  px: number;
  py: number;
  hp: number;
  maxHp: number;
  /** 剩餘無敵時間（秒） */
  invuln: number;
  alive: boolean;
  /** 主武器與等級（1–5） */
  weapon: MainWeaponId;
  level: number;
  /** 副武器與等級（1–3）；還沒撿到時為 null */
  sub: SubWeaponId | null;
  subLevel: number;
  bombs: number;
}

const SIZE = spriteSize('player');

/** 判定框：機體圖案的 80%（企畫書 4.2） */
export const PLAYER_HITBOX = {
  w: Math.round(SIZE.w * PLAYER.hitboxScale),
  h: Math.round(SIZE.h * PLAYER.hitboxScale),
};

export interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** 戰機可移動範圍：整台機體都留在畫面內 */
export const PLAYER_BOUNDS: Bounds = {
  minX: SIZE.w / 2,
  maxX: GAME_WIDTH - SIZE.w / 2,
  minY: PLAYER.minY,
  maxY: GAME_HEIGHT - SIZE.h / 2 - 6,
};

export function createPlayer(maxHp: number): Player {
  return {
    x: PLAYER.startX,
    y: PLAYER.startY,
    px: PLAYER.startX,
    py: PLAYER.startY,
    hp: maxHp,
    maxHp,
    invuln: PLAYER.startInvulnSeconds,
    alive: true,
    weapon: 'spread',
    level: 1,
    sub: null,
    subLevel: 0,
    bombs: BOMB.start,
  };
}

export interface MoveIntent {
  /** 觸控拖曳位移（遊戲座標） */
  dragDx: number;
  dragDy: number;
  /** 鍵盤方向（-1、0、1） */
  axisX: number;
  axisY: number;
  /** 慢速移動（Shift） */
  slow: boolean;
  /** 滑鼠游標位置 */
  target: { x: number; y: number } | null;
}

interface MoveTuning {
  speed: number;
  slowSpeed: number;
  mouseMaxSpeed: number;
  touchSensitivity: number;
}

/**
 * 依照輸入移動戰機。純函式（只改 pos），方便測試。
 * - 觸控拖曳：直接加上位移
 * - 鍵盤：固定速度，斜向不會比較快
 * - 滑鼠：朝游標移動，有最高速度；有按方向鍵時以鍵盤為準
 */
export function movePlayer(
  pos: { x: number; y: number },
  intent: MoveIntent,
  dt: number,
  bounds: Bounds = PLAYER_BOUNDS,
  tuning: MoveTuning = PLAYER,
): void {
  let x = pos.x + intent.dragDx * tuning.touchSensitivity;
  let y = pos.y + intent.dragDy * tuning.touchSensitivity;

  if (intent.axisX !== 0 || intent.axisY !== 0) {
    const len = Math.hypot(intent.axisX, intent.axisY);
    const speed = intent.slow ? tuning.slowSpeed : tuning.speed;
    x += (intent.axisX / len) * speed * dt;
    y += (intent.axisY / len) * speed * dt;
  } else if (intent.target) {
    const dx = intent.target.x - x;
    const dy = intent.target.y - y;
    const dist = Math.hypot(dx, dy);
    const step = tuning.mouseMaxSpeed * (intent.slow ? 0.5 : 1) * dt;
    if (dist <= step) {
      x = intent.target.x;
      y = intent.target.y;
    } else {
      x += (dx / dist) * step;
      y += (dy / dist) * step;
    }
  }

  pos.x = clamp(x, bounds.minX, bounds.maxX);
  pos.y = clamp(y, bounds.minY, bounds.maxY);
}
