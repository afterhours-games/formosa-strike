import { describe, expect, it } from 'vitest';
import { Pool } from '../src/core/pool';

interface Thing {
  id: number;
  dead: boolean;
}

describe('Pool', () => {
  it('sweep 會收回 dead 的物件，留下活著的', () => {
    let next = 0;
    const pool = new Pool<Thing>(() => ({ id: next++, dead: true }));
    const a = pool.spawn();
    const b = pool.spawn();
    const c = pool.spawn();
    a.dead = true;
    c.dead = true;
    pool.sweep();
    expect(pool.items).toEqual([b]);
  });

  it('收回的物件會被重複使用', () => {
    let created = 0;
    const pool = new Pool<Thing>(() => ({ id: created++, dead: true }));
    const a = pool.spawn();
    a.dead = true;
    pool.sweep();
    const again = pool.spawn();
    expect(again).toBe(a);
    expect(again.dead).toBe(false);
    expect(created).toBe(1);
  });

  it('全部都 dead 時清空', () => {
    const pool = new Pool<Thing>(() => ({ id: 0, dead: true }));
    for (let i = 0; i < 5; i++) pool.spawn().dead = true;
    pool.sweep();
    expect(pool.count).toBe(0);
  });
});
