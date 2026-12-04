import { describe, expect, it } from 'vitest';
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

  it('武裝直升機一次射 3 發扇形', () => {
    const e = createEnemy();
    resetEnemy(e, { delay: 0, enemy: 'gunship', x: 180 });
    e.y = 140;
    e.state = 1;
    e.fireTimer = 0;
    const c = context();
    updateEnemy(e, DT, c);
    expect(c.shots).toHaveLength(3);
  });

  it('飛出畫面下方就消失', () => {
    const e = createEnemy();
    resetEnemy(e, { delay: 0, enemy: 'drone', x: 180 });
    e.dead = false;
    e.y = 700;
    updateEnemy(e, DT, context());
    expect(e.dead).toBe(true);
  });
});
