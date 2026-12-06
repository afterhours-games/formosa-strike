import type { Pool } from '../core/pool';
import { quality } from '../core/quality';
import { pick, rand } from '../core/random';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  dead: boolean;
}

const FIRE_COLORS = ['#fff6d5', '#ffd23c', '#ff9a3c', '#ff5a3c'] as const;

export const createParticle = (): Particle => ({
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  life: 0,
  maxLife: 1,
  size: 1,
  color: '#fff',
  dead: true,
});

function emit(
  pool: Pool<Particle>,
  x: number,
  y: number,
  speedMax: number,
  life: [number, number],
  colors: readonly string[],
  size: number,
): void {
  // 同時存在的粒子有上限（依畫質），避免爆炸太多時拖慢手機
  if (pool.count >= quality.profile.maxParticles) return;
  const p = pool.spawn();
  const angle = rand(0, Math.PI * 2);
  const speed = rand(speedMax * 0.2, speedMax);
  p.x = x;
  p.y = y;
  p.vx = Math.cos(angle) * speed;
  p.vy = Math.sin(angle) * speed;
  p.life = p.maxLife = rand(life[0], life[1]);
  p.size = size;
  p.color = pick(colors);
}

/** 爆炸：power 越大，碎片越多、飛越遠 */
export function spawnExplosion(pool: Pool<Particle>, x: number, y: number, power = 1): void {
  const count = Math.max(2, Math.round(12 * power * quality.profile.particleScale));
  for (let i = 0; i < count; i++) {
    emit(pool, x, y, 110 * Math.sqrt(power), [0.3, 0.7], FIRE_COLORS, Math.random() < 0.3 ? 3 : 2);
  }
}

/** 子彈打中時的小火花 */
export function spawnSparks(pool: Pool<Particle>, x: number, y: number): void {
  const count = quality.profile.particleScale < 0.5 ? 1 : 2;
  for (let i = 0; i < count; i++) emit(pool, x, y, 90, [0.08, 0.16], ['#fff6d5'], 1);
}

export function updateParticles(pool: Pool<Particle>, dt: number): void {
  const drag = 1 - 3 * dt;
  for (const p of pool.items) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= drag;
    p.vy *= drag;
    p.life -= dt;
    if (p.life <= 0) p.dead = true;
  }
}

export function renderParticles(ctx: CanvasRenderingContext2D, pool: Pool<Particle>): void {
  for (const p of pool.items) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
  }
  ctx.globalAlpha = 1;
}
