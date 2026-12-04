import { describe, expect, it } from 'vitest';
import { advanceAccumulator } from '../src/core/loop';

const STEP = 1 / 60;

describe('advanceAccumulator', () => {
  it('60Hz 螢幕：每幀剛好跑 1 次更新', () => {
    const r = advanceAccumulator(0, STEP, STEP, 5);
    expect(r.ticks).toBe(1);
    expect(r.accumulator).toBeCloseTo(0);
  });

  it('120Hz 螢幕：每兩幀跑 1 次更新，速度與 60Hz 相同', () => {
    let acc = 0;
    let total = 0;
    for (let i = 0; i < 120; i++) {
      const r = advanceAccumulator(acc, 1 / 120, STEP, 5);
      acc = r.accumulator;
      total += r.ticks;
    }
    expect(total).toBeGreaterThanOrEqual(59);
    expect(total).toBeLessThanOrEqual(60);
  });

  it('卡頓太久時最多補跑上限次數，並丟棄多餘時間', () => {
    const r = advanceAccumulator(0, 2, STEP, 5);
    expect(r.ticks).toBe(5);
    expect(r.accumulator).toBe(0);
  });

  it('負的時間差視為 0', () => {
    expect(advanceAccumulator(0, -1, STEP, 5).ticks).toBe(0);
  });
});
