import { WEAPON_COLORS, type MainWeaponId, type SubWeaponId } from '../data/weapons';
import { PALETTE, SPRITES, type SpriteDef, type SpriteId } from './spriteData';

interface BuiltSprite {
  image: HTMLCanvasElement;
  /** 被擊中時閃白用的全白剪影 */
  flash: HTMLCanvasElement;
  /** 空中物體投在地面的影子 */
  shadow: HTMLCanvasElement;
  /** 地面敵人被擊毀後的殘骸（燒焦的深灰色） */
  wreck: HTMLCanvasElement;
  w: number;
  h: number;
}

const cache = new Map<SpriteId, BuiltSprite>();

function paint(def: SpriteDef, colorOf: (ch: string) => string | undefined): HTMLCanvasElement {
  const s = def.scale;
  const canvas = document.createElement('canvas');
  canvas.width = (def.rows[0]?.length ?? 0) * s;
  canvas.height = def.rows.length * s;
  const ctx = canvas.getContext('2d')!;
  def.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = colorOf(row[x]!);
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * s, y * s, s, s);
    }
  });
  return canvas;
}

/** 取得預先畫好的圖（第一次用到時才畫，之後直接貼圖）。 */
export function getSprite(id: SpriteId): BuiltSprite {
  let built = cache.get(id);
  if (!built) {
    const def = SPRITES[id];
    const image = paint(def, (ch) => PALETTE[ch]);
    const flash = paint(def, (ch) => (ch === '.' ? undefined : '#ffffff'));
    const shadow = paint(def, (ch) => (ch === '.' ? undefined : 'rgba(5, 6, 14, 0.4)'));
    const wreck = paint(def, (ch) =>
      ch === '.' ? undefined : ch === 'R' ? '#6a2a1c' : ch === 'K' || ch === 'N' ? '#17181f' : '#30313b',
    );
    built = { image, flash, shadow, wreck, w: image.width, h: image.height };
    cache.set(id, built);
  }
  return built;
}

/** 以中心點畫圖，座標取整數保持像素清晰。 */
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  id: SpriteId,
  x: number,
  y: number,
  flash = false,
): void {
  const s = getSprite(id);
  ctx.drawImage(flash ? s.flash : s.image, Math.round(x - s.w / 2), Math.round(y - s.h / 2));
}

/** 影子：畫在物體右下方，讓空中的東西看起來浮在地面上 */
export function drawShadow(ctx: CanvasRenderingContext2D, id: SpriteId, x: number, y: number): void {
  const s = getSprite(id);
  ctx.drawImage(s.shadow, Math.round(x - s.w / 2 + 8), Math.round(y - s.h / 2 + 14));
}

/** 殘骸 */
export function drawWreck(ctx: CanvasRenderingContext2D, id: SpriteId, x: number, y: number): void {
  const s = getSprite(id);
  ctx.drawImage(s.wreck, Math.round(x - s.w / 2), Math.round(y - s.h / 2));
}

export type ItemIcon = MainWeaponId | SubWeaponId | 'bomb' | 'heal';

const ITEM_LOOK: Record<ItemIcon, { color: string; letter: string }> = {
  spread: { color: WEAPON_COLORS.spread, letter: 'S' },
  laser: { color: WEAPON_COLORS.laser, letter: 'L' },
  homing: { color: WEAPON_COLORS.homing, letter: 'H' },
  missile: { color: WEAPON_COLORS.missile, letter: 'M' },
  option: { color: WEAPON_COLORS.option, letter: 'O' },
  bomb: { color: '#ff5a3c', letter: 'B' },
  heal: { color: '#f4f1de', letter: '' }, // 綠色十字另外畫
};

const itemCache = new Map<string, HTMLCanvasElement>();

/** 道具：圓角方塊 + 字母。flash 為變色前的白色提示 */
export function getItemSprite(icon: ItemIcon, flash = false): HTMLCanvasElement {
  const key = `${icon}:${flash}`;
  let canvas = itemCache.get(key);
  if (!canvas) {
    const look = ITEM_LOOK[icon];
    const size = 16;
    canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#15172a';
    ctx.fillRect(1, 0, size - 2, size);
    ctx.fillRect(0, 1, size, size - 2);
    ctx.fillStyle = flash ? '#ffffff' : look.color;
    ctx.fillRect(2, 1, size - 4, size - 2);
    ctx.fillRect(1, 2, size - 2, size - 4);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(3, 2, size - 6, 2);
    ctx.fillStyle = '#15172a';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(look.letter, size / 2, size / 2 + 1);
    if (icon === 'heal') {
      ctx.fillStyle = '#3fbf4a';
      ctx.fillRect(7, 4, 2, 8);
      ctx.fillRect(4, 7, 8, 2);
    }
    itemCache.set(key, canvas);
  }
  return canvas;
}

let enemyBullet: HTMLCanvasElement | null = null;

/** 敵彈：深色外框 + 粉紅 + 白色核心，在任何背景上都看得清楚。 */
export function getEnemyBulletSprite(): HTMLCanvasElement {
  if (!enemyBullet) {
    const size = 10;
    enemyBullet = document.createElement('canvas');
    enemyBullet.width = size;
    enemyBullet.height = size;
    const ctx = enemyBullet.getContext('2d')!;
    const c = size / 2;
    const circle = (r: number, color: string): void => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.fill();
    };
    circle(5, '#2a0614');
    circle(4, '#ff3c8e');
    circle(2, '#ffffff');
  }
  return enemyBullet;
}
