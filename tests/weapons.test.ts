import { describe, expect, it } from 'vitest';
import { Pool } from '../src/core/pool';
import { HITS_GROUND, HOMING_LEVELS, MAX_MAIN_LEVEL, OPTION_LEVELS, SPREAD_LEVELS } from '../src/data/weapons';
import { createPlayerShot, type PlayerShot } from '../src/entities/bullet';
import { createEnemy, resetEnemy, type Enemy } from '../src/entities/enemy';
import { createPlayer, type Player } from '../src/entities/player';
import { nearestEnemy, WeaponSystem, type WeaponHooks } from '../src/systems/weapons';

const DT = 1 / 60;

function setup(configure: (p: Player) => void) {
  const shots = new Pool<PlayerShot>(createPlayerShot);
  const weapons = new WeaponSystem(shots);
  const p = createPlayer(5);
  p.x = 180;
  p.y = 500;
  configure(p);
  const damage: { e: Enemy; amount: number }[] = [];
  const hooks: WeaponHooks = { damage: (e, amount) => damage.push({ e, amount }), spark: () => {} };
  return { shots, weapons, p, damage, hooks };
}

function enemyAt(x: number, y: number): Enemy {
  const e = createEnemy();
  resetEnemy(e, { delay: 0, enemy: 'gunship', x });
  e.dead = false;
  e.y = y;
  return e;
}

describe('散射砲', () => {
  for (let lv = 1; lv <= MAX_MAIN_LEVEL; lv++) {
    it(`Lv${lv} 一次射出 ${SPREAD_LEVELS[lv - 1]!.angles.length} 發`, () => {
      const { shots, weapons, p, hooks } = setup((p) => {
        p.weapon = 'spread';
        p.level = lv;
      });
      weapons.update(p, [], DT, hooks);
      expect(shots.count).toBe(SPREAD_LEVELS[lv - 1]!.angles.length);
    });
  }

  it('等級越高越寬', () => {
    const widest = (lv: number) => Math.max(...SPREAD_LEVELS[lv - 1]!.angles);
    expect(widest(5)).toBeGreaterThan(widest(1));
  });
});

describe('穿雲光束', () => {
  it('打中光束範圍內所有敵人（貫穿），打不到旁邊和後面的', () => {
    const { weapons, p, damage, hooks } = setup((p) => {
      p.weapon = 'laser';
      p.level = 1;
    });
    const front1 = enemyAt(180, 300);
    const front2 = enemyAt(185, 150);
    const side = enemyAt(300, 300);
    const behind = enemyAt(180, 600);
    weapons.update(p, [front1, front2, side, behind], DT, hooks);
    const hit = damage.map((d) => d.e);
    expect(hit).toContain(front1);
    expect(hit).toContain(front2);
    expect(hit).not.toContain(side);
    expect(hit).not.toContain(behind);
    expect(weapons.beam.active).toBe(true);
  });

  it('等級越高傷害越高', () => {
    const dmg = (lv: number) => {
      const { weapons, p, damage, hooks } = setup((p) => {
        p.weapon = 'laser';
        p.level = lv;
      });
      weapons.update(p, [enemyAt(180, 300)], DT, hooks);
      return damage[0]!.amount;
    };
    expect(dmg(5)).toBeGreaterThan(dmg(1));
  });
});

describe('導引彈', () => {
  it(`Lv1 一次發射 ${HOMING_LEVELS[0]!.launchAngles.length} 發，並轉向最近的敵人`, () => {
    const { shots, weapons, p, hooks } = setup((p) => {
      p.weapon = 'homing';
      p.level = 1;
    });
    const target = enemyAt(320, 300);
    weapons.update(p, [target], DT, hooks);
    expect(shots.count).toBe(HOMING_LEVELS[0]!.launchAngles.length);

    const s = shots.items[0]!;
    const angleTo = () => {
      const want = Math.atan2(target.y - s.y, target.x - s.x);
      const cur = Math.atan2(s.vy, s.vx);
      return Math.abs(Math.atan2(Math.sin(want - cur), Math.cos(want - cur)));
    };
    const before = angleTo();
    for (let i = 0; i < 10; i++) weapons.updateShots([target], DT);
    expect(angleTo()).toBeLessThan(before);
  });
});

describe('副武器', () => {
  it('對地飛彈會往前加速', () => {
    const { shots, weapons, p, hooks } = setup((p) => {
      p.sub = 'missile';
      p.subLevel = 1;
      p.weapon = 'laser'; // 光束不產生發射物，方便只看飛彈
    });
    weapons.update(p, [], DT, hooks);
    expect(shots.count).toBe(2);
    const m = shots.items[0]!;
    const v0 = m.vy;
    weapons.updateShots([], DT);
    expect(m.vy).toBeLessThan(v0);
  });

  for (let lv = 1; lv <= 3; lv++) {
    it(`僚機 Lv${lv} 有 ${OPTION_LEVELS[lv - 1]!.slots.length} 台`, () => {
      const { weapons, p, hooks } = setup((p) => {
        p.sub = 'option';
        p.subLevel = lv;
      });
      weapons.update(p, [], DT, hooks);
      expect(weapons.options).toHaveLength(OPTION_LEVELS[lv - 1]!.slots.length);
    });
  }

  it('玩家死亡時僚機消失', () => {
    const { weapons, p, hooks } = setup((p) => {
      p.sub = 'option';
      p.subLevel = 2;
    });
    weapons.update(p, [], DT, hooks);
    p.alive = false;
    weapons.update(p, [], DT, hooks);
    expect(weapons.options).toHaveLength(0);
  });
});

describe('地面敵人只有副武器打得到', () => {
  function groundAt(x: number, y: number): Enemy {
    const e = createEnemy();
    resetEnemy(e, { delay: 0, enemy: 'tank', x });
    e.dead = false;
    e.y = y;
    return e;
  }

  it('主武器的發射物打不到地面，副武器打得到', () => {
    expect(HITS_GROUND.pellet).toBe(false);
    expect(HITS_GROUND.homing).toBe(false);
    expect(HITS_GROUND.missile).toBe(true);
    expect(HITS_GROUND.option).toBe(true);
  });

  it('穿雲光束照不到地面敵人', () => {
    const { weapons, p, damage, hooks } = setup((p) => (p.weapon = 'laser'));
    const tank = groundAt(180, 200);
    const air = enemyAt(180, 100);
    weapons.update(p, [tank, air], DT, hooks);
    expect(damage.map((d) => d.e)).toEqual([air]);
  });

  it('導引彈不會追地面敵人', () => {
    const tank = groundAt(180, 300);
    const air = enemyAt(60, 100);
    expect(nearestEnemy([tank, air], 180, 400, true)).toBe(air);
    expect(nearestEnemy([tank], 180, 400, true)).toBeNull();
  });
});
