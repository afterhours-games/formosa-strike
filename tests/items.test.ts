import { describe, expect, it } from 'vitest';
import { Pool } from '../src/core/pool';
import { ENEMIES } from '../src/data/enemies';
import { ITEM } from '../src/data/items';
import { BOMB, WEAPON_COLORS } from '../src/data/weapons';
import { createEnemyBullet, type EnemyBullet } from '../src/entities/bullet';
import { createEnemy, resetEnemy } from '../src/entities/enemy';
import { createItem, type Item } from '../src/entities/item';
import { createPlayer } from '../src/entities/player';
import { BombSystem } from '../src/systems/bomb';
import { applyItem, itemVariant, rollDrop, spawnItem } from '../src/systems/items';

const pick = (kind: Item['kind'], variant: Parameters<typeof applyItem>[2]) => {
  const p = createPlayer(5);
  return { p, apply: () => applyItem(p, kind, variant, WEAPON_COLORS) };
};

describe('撿武器道具', () => {
  it('同色升級', () => {
    const { p, apply } = pick('weapon', 'spread');
    apply();
    expect(p.level).toBe(2);
  });

  it('不同色換武器，等級從 Lv1 重新開始', () => {
    const { p, apply } = pick('weapon', 'laser');
    p.level = 3;
    const r = apply();
    expect(p.weapon).toBe('laser');
    expect(p.level).toBe(1);
    expect(r.level).toBe(1);
  });

  it('換武器後再撿同色才會升級', () => {
    const { p, apply } = pick('weapon', 'laser');
    p.level = 4;
    apply();
    apply();
    expect([p.weapon, p.level]).toEqual(['laser', 2]);
  });

  it('滿級後改成加分', () => {
    const { p, apply } = pick('weapon', 'spread');
    p.level = 5;
    expect(apply().bonus).toBe(ITEM.maxBonus);
    expect(p.level).toBe(5);
  });
});

describe('撿副武器道具', () => {
  it('第一次撿到是 Lv1，再撿同種升級，最高 Lv3', () => {
    const { p, apply } = pick('sub', 'missile');
    apply();
    expect([p.sub, p.subLevel]).toEqual(['missile', 1]);
    apply();
    apply();
    apply();
    expect(p.subLevel).toBe(3);
  });

  it('換副武器，等級從 Lv1 重新開始', () => {
    const p = createPlayer(5);
    p.sub = 'missile';
    p.subLevel = 2;
    applyItem(p, 'sub', 'option', WEAPON_COLORS);
    expect([p.sub, p.subLevel]).toEqual(['option', 1]);
  });
});

describe('炸彈與補血道具', () => {
  it('炸彈 +1，最多 5 顆', () => {
    const p = createPlayer(5);
    for (let i = 0; i < 10; i++) applyItem(p, 'bomb', null, WEAPON_COLORS);
    expect(p.bombs).toBe(BOMB.max);
  });

  it('補血不會超過上限', () => {
    const p = createPlayer(5);
    p.hp = 4;
    applyItem(p, 'heal', null, WEAPON_COLORS);
    expect(p.hp).toBe(5);
    expect(applyItem(p, 'heal', null, WEAPON_COLORS).bonus).toBe(ITEM.maxBonus);
  });
});

describe('道具變色', () => {
  it('武器道具每隔一段時間依序變色', () => {
    const pool = new Pool<Item>(createItem);
    const it = spawnItem(pool, 'weapon', 100, 100);
    it.phase = 0;
    it.age = 0;
    expect(itemVariant(it)).toBe('spread');
    it.age = ITEM.cycleSeconds + 0.01;
    expect(itemVariant(it)).toBe('laser');
    it.age = ITEM.cycleSeconds * 2 + 0.01;
    expect(itemVariant(it)).toBe('homing');
    it.age = ITEM.cycleSeconds * 3 + 0.01;
    expect(itemVariant(it)).toBe('spread');
  });
});

describe('掉落', () => {
  it('補給機一定掉武器或副武器', () => {
    for (let i = 0; i < 50; i++) {
      expect(['weapon', 'sub']).toContain(rollDrop(ENEMIES.carrier));
    }
  });

  it('沒有掉落表的敵人不掉', () => {
    expect(rollDrop(ENEMIES.drone)).toBeNull();
  });
});

describe('炸彈', () => {
  function scene() {
    const p = createPlayer(5);
    const e = createEnemy();
    resetEnemy(e, { delay: 0, enemy: 'drone', x: 180 });
    e.dead = false;
    e.y = 200;
    const bullets: EnemyBullet[] = [1, 2, 3].map(() => ({ ...createEnemyBullet(), dead: false }));
    const damaged: number[] = [];
    const hooks = { damage: (_e: unknown, amount: number) => damaged.push(amount), bulletCleared: () => {} };
    return { p, e, bullets, damaged, hooks, bomb: new BombSystem() };
  }

  it('清除所有敵彈、傷害敵人、消耗一顆、玩家無敵', () => {
    const { p, e, bullets, damaged, hooks, bomb } = scene();
    expect(bomb.use(p, [e], bullets, hooks)).toBe(true);
    expect(bullets.every((b) => b.dead)).toBe(true);
    expect(damaged[0]).toBe(BOMB.impactDamage);
    expect(p.bombs).toBe(BOMB.start - 1);
    expect(p.invuln).toBeGreaterThanOrEqual(BOMB.invulnSeconds);
  });

  it('施放中不能再放，沒有炸彈時不能放', () => {
    const { p, e, bullets, hooks, bomb } = scene();
    bomb.use(p, [e], bullets, hooks);
    expect(bomb.use(p, [e], bullets, hooks)).toBe(false);
    for (let i = 0; i < 120; i++) bomb.update(1 / 60, [e], bullets, hooks);
    p.bombs = 0;
    expect(bomb.use(p, [e], bullets, hooks)).toBe(false);
  });
});
