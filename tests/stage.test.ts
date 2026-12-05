import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../src/data/enemies';
import { STAGE_1 } from '../src/data/stages/stage1';
import type { StageDef } from '../src/data/stages/types';
import { single, type SpawnOrder } from '../src/data/waves';
import { StageRunner } from '../src/systems/stage';

/** 假的場景：記錄出了哪些敵人，可以手動設定場上狀態 */
function setup(stage: StageDef) {
  const spawned: { time: number; order: SpawnOrder }[] = [];
  const field = { big: false, count: 0 };
  const bosses: string[] = [];
  const runner = new StageRunner(stage, {
    spawn: (order) => {
      spawned.push({ time: runner.time, order });
      // 跟真的場景一樣：大型敵人一出場就在場上
      if (ENEMIES[order.enemy].big) field.big = true;
    },
    spawnBoss: (id) => {
      bosses.push(id);
      field.big = true;
    },
    bigEnemyAlive: () => field.big,
    enemyCount: () => field.count,
  });
  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) runner.update(1 / 60);
  };
  return { runner, spawned, field, bosses, run };
}

const tiny: StageDef = {
  number: 9,
  name: 'stage1Name', sections: [{ at: 0, name: 'sectionOpening' }],
  end: 10,
  timeline: [
    { at: 1, wave: single('drone', 100) },
    { at: 3, wave: single('gunship', 180), hold: true },
    { at: 5, wave: single('drone', 200) },
  ],
  random: [{ from: 6, to: 8, every: [0.5, 0.5], waves: [single('swooper', 50)] }],
};

describe('關卡時間軸', () => {
  it('依時間出固定的敵人', () => {
    const { spawned, run } = setup(tiny);
    run(0.9);
    expect(spawned).toHaveLength(0);
    run(0.2);
    expect(spawned.map((s) => s.order.enemy)).toEqual(['drone']);
  });

  it('Boss（hold）在場時時間軸暫停，Boss 離開後才繼續', () => {
    const { runner, spawned, field, run } = setup(tiny);
    run(3.1);
    expect(spawned.at(-1)!.order.enemy).toBe('gunship');
    run(10);
    expect(runner.holding).toBe(true);
    expect(runner.time).toBeLessThan(3.2);
    expect(spawned).toHaveLength(2);
    field.big = false;
    run(2.1);
    expect(runner.holding).toBe(false);
    expect(spawned.at(-1)!.order.enemy).toBe('drone');
  });

  it('隨機池只在指定時段出怪', () => {
    const { spawned, field, run } = setup(tiny);
    run(3.5);
    field.big = false;
    run(12);
    const randoms = spawned.filter((s) => s.order.enemy === 'swooper');
    expect(randoms.length).toBeGreaterThanOrEqual(3);
    for (const r of randoms) {
      expect(r.time).toBeGreaterThanOrEqual(6);
      expect(r.time).toBeLessThan(8);
    }
  });

  it('時間到而且場上沒有敵人才過關', () => {
    const { runner, field, run } = setup(tiny);
    field.count = 1;
    run(3.5);
    field.big = false; // Boss 被擊落
    run(12);
    expect(runner.cleared).toBe(false);
    field.count = 0;
    run(0.1);
    expect(runner.cleared).toBe(true);
  });

  it('開發用跳關：略過中間的事件，直接到下一個 Boss', () => {
    const { runner, spawned, run } = setup(tiny);
    runner.skipToNextBoss();
    run(0.1);
    expect(spawned.map((s) => s.order.enemy)).toEqual(['gunship']);
  });

  it('Boss 事件：出 Boss 並暫停時間軸，Boss 不在了才繼續', () => {
    const withBoss: StageDef = { ...tiny, timeline: [{ at: 1, boss: 'foodCart' }, { at: 2, wave: single('drone', 100) }], random: [] };
    const { runner, spawned, field, bosses, run } = setup(withBoss);
    run(1.1);
    expect(bosses).toEqual(['foodCart']);
    run(5);
    expect(runner.holding).toBe(true);
    expect(spawned).toHaveLength(0);
    field.big = false;
    run(1.1);
    expect(spawned.map((s) => s.order.enemy)).toEqual(['drone']);
  });

  it('進度資訊：目前段落、還沒遇到的 Boss 和倒數秒數', () => {
    const def: StageDef = {
      ...tiny,
      sections: [
        { at: 0, name: 'sectionOpening' },
        { at: 2, name: 'sectionFront' },
      ],
      random: [],
    };
    const { runner, field, run } = setup(def);
    expect(runner.section.name).toBe('sectionOpening');
    expect(runner.bossStops).toEqual([{ at: 3, final: true }]);
    expect(runner.upcomingBosses()[0]!.seconds).toBeCloseTo(3);
    run(2.5);
    expect(runner.section.name).toBe('sectionFront');
    expect(runner.upcomingBosses()[0]!.seconds).toBeCloseTo(0.5, 1);
    run(1);
    // Boss 出場後就不算「還沒遇到」
    expect(runner.upcomingBosses()).toHaveLength(0);
    field.big = false;
  });
});

describe('第 1 關資料', () => {
  it('事件依時間排列，最後一個在 end 之前', () => {
    const times = STAGE_1.timeline.map((ev) => ev.at);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times.at(-1)!).toBeLessThanOrEqual(STAGE_1.end);
  });

  it('有中 Boss（改造餐車）和大 Boss 兩個暫停點', () => {
    const stops = STAGE_1.timeline.filter((ev) => ev.hold || ev.boss);
    expect(stops).toHaveLength(2);
    expect(stops[0]!.boss).toBe('foodCart');
    // 還沒做好的大 Boss 用大型敵人暫代
    for (const ev of stops) {
      if (!ev.boss) expect(ev.wave!().some((o) => ENEMIES[o.enemy].big)).toBe(true);
    }
  });

  it('節奏：中 Boss 2:30，大 Boss 約 5 分鐘（關卡時間 275 秒 + 中 Boss 戰約 25 秒）', () => {
    const stops = STAGE_1.timeline.filter((ev) => ev.hold || ev.boss).map((ev) => ev.at);
    expect(stops).toEqual([150, 275]);
    // 大 Boss 之後幾秒就過關（實際遊玩含 Boss 戰約 5–6 分鐘，企畫書：5–7 分鐘）
    expect(STAGE_1.end - 275).toBeLessThanOrEqual(10);
  });

  it('隨機池的時段在關卡時間內', () => {
    for (const w of STAGE_1.random) {
      expect(w.from).toBeLessThan(w.to);
      expect(w.to).toBeLessThanOrEqual(STAGE_1.end);
      expect(w.waves.length).toBeGreaterThan(0);
    }
  });
});
