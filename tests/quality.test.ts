import { describe, expect, it } from 'vitest';
import { AUTO, PROFILES, QualityManager } from '../src/core/quality';

/** 以固定 FPS 跑，直到完成 n 次量測（每次 AUTO.window 秒） */
function runAt(q: QualityManager, fps: number, n: number): void {
  const target = q.samples + n;
  while (q.samples < target) q.frame(1 / fps);
}

describe('自動畫質', () => {
  it('一直很順就維持高畫質', () => {
    const q = new QualityManager();
    runAt(q, 60, 30);
    expect(q.level).toBe('high');
    expect(q.fps).toBeCloseTo(60, 0);
  });

  it('剛開始的第一次量測不算（載入時的卡頓）', () => {
    const q = new QualityManager();
    runAt(q, 20, 1);
    runAt(q, 60, 3);
    expect(q.level).toBe('high');
  });

  it('連續掉幀會一級一級往下降', () => {
    const q = new QualityManager();
    runAt(q, 60, 1); // 暖機
    runAt(q, 40, AUTO.downAfter);
    expect(q.level).toBe('medium');
    runAt(q, 40, AUTO.downAfter);
    expect(q.level).toBe('low');
    runAt(q, 40, 10);
    expect(q.level).toBe('low');
  });

  it('只掉一下不會降級', () => {
    const q = new QualityManager();
    runAt(q, 60, 1);
    for (let i = 0; i < 5; i++) {
      runAt(q, 40, 1);
      runAt(q, 60, 1);
    }
    expect(q.level).toBe('high');
  });

  it('降級後一直很順會升回去，但同一級失敗太多次就不再升', () => {
    const q = new QualityManager();
    runAt(q, 60, 1);
    for (let fail = 0; fail < AUTO.maxFails; fail++) {
      runAt(q, 40, AUTO.downAfter);
      expect(q.level).toBe('medium');
      runAt(q, 60, AUTO.upAfter);
      expect(q.level).toBe(fail + 1 < AUTO.maxFails ? 'high' : 'medium');
    }
    runAt(q, 60, AUTO.upAfter * 3);
    expect(q.level).toBe('medium');
  });

  it('切到背景等很長的一幀不列入計算', () => {
    const q = new QualityManager();
    runAt(q, 60, 1);
    for (let i = 0; i < 20; i++) {
      q.frame(5);
      runAt(q, 60, 1);
    }
    expect(q.level).toBe('high');
  });
});

describe('手動畫質', () => {
  it('依序切換 自動 → 高 → 中 → 低 → 自動', () => {
    const q = new QualityManager();
    expect([q.cycle(), q.cycle(), q.cycle(), q.cycle()]).toEqual(['high', 'medium', 'low', 'auto']);
  });

  it('手動選擇時不會自動降級', () => {
    const q = new QualityManager('high');
    runAt(q, 30, 10);
    expect(q.level).toBe('high');
    expect(q.profile).toBe(PROFILES.high);
  });

  it('存檔裡是奇怪的值時當成自動', () => {
    expect(new QualityManager('ultra' as never).setting).toBe('auto');
  });

  it('畫質越低，粒子越少', () => {
    expect(PROFILES.medium.maxParticles).toBeLessThan(PROFILES.high.maxParticles);
    expect(PROFILES.low.maxParticles).toBeLessThan(PROFILES.medium.maxParticles);
    expect(PROFILES.low.particleScale).toBeLessThan(PROFILES.medium.particleScale);
  });
});
