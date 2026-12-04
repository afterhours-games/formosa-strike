import { PALETTE, SPRITES, type SpriteDef, type SpriteId } from './spriteData';

interface BuiltSprite {
  image: HTMLCanvasElement;
  /** 被擊中時閃白用的全白剪影 */
  flash: HTMLCanvasElement;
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
    built = { image, flash, w: image.width, h: image.height };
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
