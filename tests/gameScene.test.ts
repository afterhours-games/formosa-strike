import { describe, expect, it } from 'vitest';
import type { Game } from '../src/core/Game';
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
});
