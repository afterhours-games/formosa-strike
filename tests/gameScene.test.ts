import { describe, expect, it } from 'vitest';
import type { Game } from '../src/core/Game';
import { GameScene } from '../src/scenes/GameScene';

/** 不用畫面的假 Game：只提供 GameScene 會用到的輸入介面 */
function fakeGame(opts: { axisX?: number } = {}) {
  const game = {
    scenes: [] as unknown[],
    input: {
      tap: null,
      mouseTarget: null,
      takeDrag: () => ({ dx: 0, dy: 0 }),
      axis: () => ({ x: opts.axisX ?? 0, y: 0 }),
      isDown: () => false,
      wasPressed: () => false,
    },
    setScene(s: unknown) {
      game.scenes.push(s);
    },
  };
  return game;
}

/** 讀取場景內部狀態（只在測試中使用） */
type Internals = {
  score: number;
  player: { hp: number; alive: boolean; x: number };
  enemies: { count: number };
};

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
    for (let i = 0; i < 60 * 300 && s.player.alive; i++) scene.update(1 / 60);
    expect(s.player.alive).toBe(false);
    expect(s.player.hp).toBe(0);
  });

  it('鍵盤輸入會移動戰機', () => {
    const game = fakeGame({ axisX: 1 });
    const scene = new GameScene(game as unknown as Game);
    const s = scene as unknown as Internals;
    const x0 = s.player.x;
    for (let i = 0; i < 30; i++) scene.update(1 / 60);
    expect(s.player.x).toBeGreaterThan(x0);
  });
});
