import { describe, expect, it } from 'vitest';
import { fitViewport } from '../src/core/viewport';

describe('fitViewport', () => {
  it('剛好 9:16 的手機：填滿畫面', () => {
    const f = fitViewport(360, 640);
    expect(f).toMatchObject({ width: 360, height: 640, left: 0, top: 0, scale: 1 });
  });

  it('較長的手機（例如 390×844）：寬度填滿，上下留邊', () => {
    const f = fitViewport(390, 844);
    expect(f.width).toBe(390);
    expect(f.height).toBeLessThanOrEqual(844);
    expect(f.top).toBeGreaterThan(0);
    expect(f.left).toBe(0);
  });

  it('電腦橫向螢幕：高度填滿，畫面置中', () => {
    const f = fitViewport(1920, 1080);
    expect(f.height).toBe(1080);
    expect(f.width).toBe(607);
    expect(f.left).toBe(Math.floor((1920 - 607) / 2));
  });
});
