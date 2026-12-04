import { GAME_HEIGHT, GROUND_SCROLL_SPEED } from '../config';
import type { Pool } from '../core/pool';
import type { SpriteId } from '../render/spriteData';

/** 地面敵人被擊毀後留在地上的殘骸：只是裝飾，跟著背景捲走 */
export interface Wreck {
  sprite: SpriteId;
  x: number;
  y: number;
  py: number;
  h: number;
  /** 冒煙用 */
  age: number;
  dead: boolean;
}

export const createWreck = (): Wreck => ({ sprite: 'turret', x: 0, y: 0, py: 0, h: 0, age: 0, dead: true });

export function spawnWreck(pool: Pool<Wreck>, sprite: SpriteId, x: number, y: number, h: number): void {
  const w = pool.spawn();
  w.sprite = sprite;
  w.x = x;
  w.y = w.py = y;
  w.h = h;
  w.age = 0;
}

export function updateWrecks(pool: Pool<Wreck>, dt: number): void {
  for (const w of pool.items) {
    w.py = w.y;
    w.y += GROUND_SCROLL_SPEED * dt;
    w.age += dt;
    if (w.y - w.h / 2 > GAME_HEIGHT) w.dead = true;
  }
}
