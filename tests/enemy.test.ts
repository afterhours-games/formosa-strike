import { describe, expect, it } from 'vitest';
import { GROUND_SCROLL_SPEED } from '../src/config';
import { ENEMIES } from '../src/data/enemies';
import { createEnemy, resetEnemy } from '../src/entities/enemy';
import { updateEnemy, type AIContext } from '../src/systems/enemyAI';

const DT = 1 / 60;

function context(playerX = 180, playerY = 560): AIContext & { shots: number[] } {
  const shots: number[] = [];
  return {
    playerX,
    playerY,
    playerAlive: true,
    bulletSpeedMul: 1,
    fireRateMul: 1,
    fire: (_x, _y, angle) => shots.push(angle),
    shots,
  };
}

describe('敵人 AI', () => {
  it('drone 直線往下', () => {
    const e = createEnemy();
    resetEnemy(e, { delay: 0, enemy: 'drone', x: 100 });
    const y0 = e.y;
    updateEnemy(e, DT, context());
    expect(e.y - y0).toBeCloseTo(100 * DT);
    expect(e.x).toBe(100);
  });

  it('瞄準玩家射擊', () => {
    const e = createEnemy();
    resetEnemy(e, { delay: 0, enemy: 'drone', x: 180 });
    e.y = 100;
    e.fireTimer = 0;
    const c = context(180, 560);
    updateEnemy(e, DT, c);
    expect(c.shots).toHaveLength(1);
    expect(c.shots[0]).toBeCloseTo(Math.PI / 2, 2); // 正下方
  });

  it('太靠近玩家時不開火（公平性）', () => {
    const e = createEnemy();
    resetEnemy(e, { delay: 0, enemy: 'drone', x: 180 });
    e.y = 520;
    e.fireTimer = 0;
    const c = context(180, 560);
    updateEnemy(e, DT, c);
    expect(c.shots).toHaveLength(0);
  });

  it(`武裝直升機一次射 ${ENEMIES.gunship.fire!.count} 發扇形`, () => {
    const e = createEnemy();
    resetEnemy(e, { delay: 0, enemy: 'gunship', x: 180 });
    e.y = 140;
    e.state = 1;
    e.fireTimer = 0;
    const c = context();
    updateEnemy(e, DT, c);
    expect(c.shots).toHaveLength(ENEMIES.gunship.fire!.count);
  });

  it('開火頻率倍率越高，下一次開火越快（關卡後段）', () => {
    const next = (fireRateMul: number) => {
      const e = createEnemy();
      resetEnemy(e, { delay: 0, enemy: 'drone', x: 180 });
      e.y = 100;
      e.fireTimer = 0;
      updateEnemy(e, DT, { ...context(), fireRateMul });
      return e.fireTimer;
    };
    const interval = ENEMIES.drone.fire!.interval;
    expect(next(1)).toBeGreaterThanOrEqual(interval * 0.85 - 1e-9);
    expect(next(2)).toBeLessThanOrEqual((interval * 1.15) / 2 + 1e-9);
  });

  it('飛出畫面下方就消失', () => {
    const e = createEnemy();
    resetEnemy(e, { delay: 0, enemy: 'drone', x: 180 });
    e.dead = false;
    e.y = 700;
    updateEnemy(e, DT, context());
    expect(e.dead).toBe(true);
  });

  it('砲台固定在地上，跟著背景一起捲動', () => {
    const e = createEnemy();
    resetEnemy(e, { delay: 0, enemy: 'turret', x: 82 });
    const y0 = e.y;
    updateEnemy(e, DT, context());
    expect(e.y - y0).toBeCloseTo(GROUND_SCROLL_SPEED * DT);
    expect(e.x).toBe(82);
  });

  it('戰車比背景捲動得快一點（自己往前開）', () => {
    const e = createEnemy();
    resetEnemy(e, { delay: 0, enemy: 'tank', x: 155 });
    const y0 = e.y;
    updateEnemy(e, DT, context());
    expect(e.y - y0).toBeCloseTo((GROUND_SCROLL_SPEED + ENEMIES.tank.speed) * DT);
  });

  it('砲管轉向玩家，子彈從砲口射出', () => {
    const e = createEnemy();
    resetEnemy(e, { delay: 0, enemy: 'turret', x: 80 });
    e.y = 200;
    e.fireTimer = 0;
    const fired: { x: number; y: number }[] = [];
    const c = { ...context(280, 400), fire: (x: number, y: number) => fired.push({ x, y }) };
    updateEnemy(e, DT, c);
    expect(e.aim).toBeCloseTo(Math.atan2(400 - e.y, 280 - 80), 2);
    expect(fired).toHaveLength(1);
    const barrel = ENEMIES.turret.barrel!;
    expect(Math.hypot(fired[0]!.x - e.x, fired[0]!.y - e.y)).toBeCloseTo(barrel, 0);
  });

  it('機車群邊騎邊開火', () => {
    const e = createEnemy();
    resetEnemy(e, { delay: 0, enemy: 'scooter', x: 155 });
    e.y = 60;
    const c = context();
    for (let i = 0; i < 90; i++) updateEnemy(e, DT, c);
    expect(c.shots.length).toBeGreaterThan(0);
  });
});

describe('地面敵人資料', () => {
  it('地面敵人都用 ground 移動方式，空中敵人都不是', () => {
    for (const def of Object.values(ENEMIES)) {
      expect(def.behavior === 'ground').toBe(def.ground === true);
    }
  });
});

