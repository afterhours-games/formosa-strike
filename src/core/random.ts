export const rand = (min: number, max: number): number => min + Math.random() * (max - min);

export function pick<T>(items: readonly T[]): T {
  const item = items[Math.floor(Math.random() * items.length)];
  if (item === undefined) throw new Error('pick() 收到空陣列');
  return item;
}

/**
 * 由整數產生固定的 0–1 偽隨機數。
 * 背景用：同一個編號每次都得到同一個值，所以捲動回來的街景長得一樣。
 */
export function hash01(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

export const clamp = (v: number, min: number, max: number): number =>
  v < min ? min : v > max ? max : v;

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
