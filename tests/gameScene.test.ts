import { describe, expect, it } from 'vitest';
import type { Game } from '../src/core/Game';
import type { StageDef } from '../src/data/stages/types';
import { single, type SpawnOrder } from '../src/data/waves';
import { GameScene } from '../src/scenes/GameScene';

/** 不用畫面的假 Game：只提供 GameScene 會用到的輸入介面 */
function fakeGame(opts: { axisX?: number; pressed?: string[] } = {}) {
  let pressed = new Set(opts.pressed ?? []);
  const game = {
    debug: false,
    scenes: [] as unknown[],
    input: {
      tap: null,
      mouseTarget: null,
      buttons: [] as unknown[],
      touchDevice: false,
      lastDevice: 'keyboard',
      takeDrag: () => ({ dx: 0, dy: 0 }),
      axis: () => ({ x: opts.axisX ?? 0, y: 0 }),
      isDown: () => false,
      wasPressed: (...codes: string[]) => codes.some((c) => pressed.has(c)),
    },
    setScene(s: unknown) {
      game.scenes.push(s);
    },
    /** 模擬「按一下」：只在下一個 tick 有效 */
    press(...codes: string[]) {
      pressed = new Set(codes);
    },
    release() {
      pressed = new Set();
    },
  };
  return game;
}

/** 讀取場景內部狀態（只在測試中使用） */
type Internals = {
  score: number;
  player: { hp: number; alive: boolean; x: number; bombs: number; weapon: string; level: number };
  enemies: { count: number };
  enemyBullets: { count: number };
  items: { count: number };
  stage: { cleared: boolean };
  wrecks: { count: number; items: { y: number }[] };
  spawnEnemy(order: SpawnOrder): void;
  damageEnemy(e: unknown, amount: number, flash: boolean): void;
};

function run(scene: GameScene, ticks: number, until?: () => boolean): void {
  for (let i = 0; i < ticks && !until?.(); i++) scene.update(1 / 60);
}

describe('GameScene 模擬', () => {
  it('會出怪、玩家會打掉敵人得分', () => {
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game);
    const s = scene as unknown as Internals;
    let maxEnemies = 0;
    for (let i = 0; i < 60 * 20 && s.player.alive; i++) {
      scene.update(1 / 60);
      maxEnemies = Math.max(maxEnemies, s.enemies.count);
    }
    expect(maxEnemies).toBeGreaterThan(0);
    expect(s.score).toBeGreaterThan(0);
  });

  it('站著不動最後會被擊落，血量歸零', () => {
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game);
    const s = scene as unknown as Internals;
    run(scene, 60 * 300, () => !s.player.alive);
    expect(s.player.alive).toBe(false);
    expect(s.player.hp).toBe(0);
  });

  it('鍵盤輸入會移動戰機', () => {
    const game = fakeGame({ axisX: 1 });
    const scene = new GameScene(game as unknown as Game);
    const s = scene as unknown as Internals;
    const x0 = s.player.x;
    run(scene, 30);
    expect(s.player.x).toBeGreaterThan(x0);
  });

  it('補給機被打下後會掉道具', () => {
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game);
    const s = scene as unknown as Internals;
    let sawItem = false;
    for (let i = 0; i < 60 * 30 && s.player.alive && !sawItem; i++) {
      scene.update(1 / 60);
      sawItem = s.items.count > 0;
    }
    expect(sawItem).toBe(true);
  });

  it('按炸彈會消耗一顆並清掉敵彈', () => {
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game);
    const s = scene as unknown as Internals;
    run(scene, 60 * 60, () => s.enemyBullets.count >= 3 || !s.player.alive);
    expect(s.enemyBullets.count).toBeGreaterThanOrEqual(3);
    const bombs = s.player.bombs;
    game.press('KeyX');
    scene.update(1 / 60);
    game.release();
    expect(s.player.bombs).toBe(bombs - 1);
    expect(s.enemyBullets.count).toBe(0);
  });

  it('關卡跑完、敵人清空後過關，點擊後重新開始', () => {
    const short: StageDef = {
      number: 1,
      name: 'stage1Name',
      end: 3,
      timeline: [{ at: 0.5, wave: single('drone', 180) }],
      random: [],
    };
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game, short);
    const s = scene as unknown as Internals;
    run(scene, 60 * 20, () => s.stage.cleared);
    expect(s.player.alive).toBe(true);
    expect(s.stage.cleared).toBe(true);
    expect(s.score).toBeGreaterThan(0);
    run(scene, 60 * 2);
    game.press('Enter');
    scene.update(1 / 60);
    expect(game.scenes).toHaveLength(1);
  });

  /** 沒有任何敵人的關卡：測試時自己放敵人 */
  const empty: StageDef = { number: 1, name: 'stage1Name', end: 999, timeline: [], random: [] };

  it('地面敵人疊在玩家身上也不會撞傷玩家', () => {
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game, empty);
    const s = scene as unknown as Internals & { enemies: { items: { x: number; y: number; fireTimer: number }[] } };
    s.spawnEnemy({ delay: 0, enemy: 'tank', x: s.player.x });
    const tank = s.enemies.items[0]!;
    for (let i = 0; i < 30; i++) {
      tank.x = s.player.x;
      tank.y = (s.player as unknown as { y: number }).y;
      tank.fireTimer = 99;
      scene.update(1 / 60);
    }
    expect(s.player.hp).toBe(5);
  });

  it('擊毀地面敵人會留下殘骸，殘骸跟著背景捲走', () => {
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game, empty);
    const s = scene as unknown as Internals & { enemies: { items: { y: number }[] } };
    s.spawnEnemy({ delay: 0, enemy: 'turret', x: 82 });
    const turret = s.enemies.items[0]!;
    turret.y = 200;
    s.damageEnemy(turret, 999, false);
    expect(s.wrecks.count).toBe(1);
    const y0 = s.wrecks.items[0]!.y;
    run(scene, 60);
    expect(s.wrecks.items[0]!.y).toBeGreaterThan(y0 + 30);
    run(scene, 60 * 15);
    expect(s.wrecks.count).toBe(0);
  });

  it('擊毀空中敵人不會留下殘骸', () => {
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game, empty);
    const s = scene as unknown as Internals & { enemies: { items: { y: number }[] } };
    s.spawnEnemy({ delay: 0, enemy: 'drone', x: 180 });
    s.enemies.items[0]!.y = 200;
    s.damageEnemy(s.enemies.items[0], 999, false);
    expect(s.wrecks.count).toBe(0);
  });

  it('散射砲子彈從地面敵人上方飛過，對地飛彈打得到', () => {
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game, empty);
    const s = scene as unknown as Internals & {
      enemies: { items: { x: number; y: number; hp: number; fireTimer: number }[] };
      player: { sub: string | null; subLevel: number };
    };
    s.spawnEnemy({ delay: 0, enemy: 'turret', x: 180 });
    const turret = s.enemies.items[0]!;
    const hold = () => {
      turret.y = 300;
      turret.fireTimer = 99;
    };
    for (let i = 0; i < 60; i++) {
      hold();
      scene.update(1 / 60);
    }
    expect(turret.hp).toBe(10);

    s.player.sub = 'missile';
    s.player.subLevel = 1;
    for (let i = 0; i < 60; i++) {
      hold();
      scene.update(1 / 60);
    }
    expect(turret.hp).toBeLessThan(10);
  });

  it('關卡越後面，敵彈越快、開火越頻繁', () => {
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game, empty);
    const s = scene as unknown as { ai: { bulletSpeedMul: number; fireRateMul: number }; stage: { time: number } };
    scene.update(1 / 60);
    const start = { ...s.ai };
    s.stage.time = 999;
    scene.update(1 / 60);
    expect(s.ai.bulletSpeedMul).toBeCloseTo(start.bulletSpeedMul * 1.3);
    expect(s.ai.fireRateMul).toBeCloseTo(1.3);
  });
});
