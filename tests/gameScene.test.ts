import { describe, expect, it } from 'vitest';
import { sfx } from '../src/core/audio';
import { music } from '../src/core/music';
import { quality } from '../src/core/quality';
import type { Game } from '../src/core/Game';
import type { StageDef } from '../src/data/stages/types';
import { single, type SpawnOrder } from '../src/data/waves';
import { GameScene } from '../src/scenes/GameScene';
import { ResultScene } from '../src/scenes/ResultScene';
import { TitleScene } from '../src/scenes/TitleScene';
import { clearBonus } from '../src/systems/scoring';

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
  player: { hp: number; maxHp: number; alive: boolean; x: number; bombs: number; weapon: string; level: number };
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
    for (let i = 0; i < 60 * 30 && !sawItem; i++) {
      s.player.hp = s.player.maxHp; // 這裡只測掉落，玩家保持滿血，避免運氣不好先被打下來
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

  it('關卡跑完、敵人清空後過關，點擊後進入結算（含過關獎勵）', () => {
    const short: StageDef = {
      number: 1,
      name: 'stage1Name', sections: [{ at: 0, name: 'sectionOpening' }],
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
    const result = game.scenes[0] as ResultScene;
    expect(result).toBeInstanceOf(ResultScene);
    expect(result.data.cleared).toBe(true);
    expect(result.data.killScore).toBe(s.score);
    expect(result.total).toBe(s.score + clearBonus(s.player).total);
  });

  it('過關後沒有點擊，幾秒後自動進入結算', () => {
    const short: StageDef = { ...empty, end: 0.5 };
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game, short);
    run(scene, 60 * 6, () => game.scenes.length > 0);
    expect(game.scenes[0]).toBeInstanceOf(ResultScene);
  });

  /** 沒有任何敵人的關卡：測試時自己放敵人 */
  const empty: StageDef = { number: 1, name: 'stage1Name', sections: [{ at: 0, name: 'sectionOpening' }], end: 999, timeline: [], random: [] };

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
    expect(s.player.hp).toBe(s.player.maxHp);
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

  it('開場有 2 顆炸彈', () => {
    const scene = new GameScene(fakeGame() as unknown as Game, empty);
    expect((scene as unknown as Internals).player.bombs).toBe(2);
  });

  it('按 Esc 暫停：遊戲完全停住；再按一次繼續', () => {
    const game = fakeGame({ axisX: 1 });
    const scene = new GameScene(game as unknown as Game);
    const s = scene as unknown as Internals & { paused: boolean; time: number };
    run(scene, 30);
    game.press('Escape');
    scene.update(1 / 60);
    game.release();
    expect(s.paused).toBe(true);
    const x = s.player.x;
    const t = s.time;
    run(scene, 120);
    expect(s.player.x).toBe(x);
    expect(s.time).toBe(t);
    game.press('Escape');
    scene.update(1 / 60);
    game.release();
    expect(s.paused).toBe(false);
    run(scene, 10);
    expect(s.player.x).toBeGreaterThan(x);
  });

  it('暫停後馬上再按不會立刻繼續（避免誤觸）', () => {
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game);
    const s = scene as unknown as Internals & { paused: boolean };
    game.press('PauseButton');
    scene.update(1 / 60);
    scene.update(1 / 60);
    game.release();
    expect(s.paused).toBe(true);
  });

  it('切到背景時自動暫停；死掉之後不能暫停', () => {
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game);
    const s = scene as unknown as Internals & { paused: boolean };
    scene.pause();
    expect(s.paused).toBe(true);

    const scene2 = new GameScene(game as unknown as Game);
    const s2 = scene2 as unknown as Internals & { paused: boolean };
    s2.player.alive = false;
    scene2.pause();
    expect(s2.paused).toBe(false);
  });

  it('開場血量上限 3 格', () => {
    const scene = new GameScene(fakeGame() as unknown as Game, empty);
    const s = scene as unknown as Internals;
    expect([s.player.hp, s.player.maxHp]).toEqual([3, 3]);
  });

  it('暫停選單：按 R 或點「重新開始」會重新開始這一關', () => {
    for (const how of ['key', 'tap'] as const) {
      const game = fakeGame();
      const scene = new GameScene(game as unknown as Game);
      scene.pause();
      run(scene, 30);
      if (how === 'key') game.press('KeyR');
      else (game.input as { tap: unknown }).tap = { x: 180, y: 344 };
      scene.update(1 / 60);
      expect(game.scenes).toHaveLength(1);
      expect(game.scenes[0]).toBeInstanceOf(GameScene);
    }
  });

  it('暫停選單：點「繼續」回到遊戲，點其他地方不會', () => {
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game);
    const s = scene as unknown as Internals & { paused: boolean };
    scene.pause();
    run(scene, 30);
    (game.input as { tap: unknown }).tap = { x: 180, y: 610 };
    scene.update(1 / 60);
    expect(s.paused).toBe(true);
    (game.input as { tap: unknown }).tap = { x: 180, y: 296 };
    scene.update(1 / 60);
    expect(s.paused).toBe(false);
    expect(game.scenes).toHaveLength(0);
  });

  it('音效開關：M 鍵或暫停選單的「音效」按鈕切換，不會離開暫停', () => {
    const before = sfx.muted;
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game);
    const s = scene as unknown as Internals & { paused: boolean };
    game.press('KeyM');
    scene.update(1 / 60);
    game.release();
    expect(sfx.muted).toBe(!before);

    scene.pause();
    run(scene, 30);
    (game.input as { tap: unknown }).tap = { x: 180, y: 392 };
    scene.update(1 / 60);
    expect(sfx.muted).toBe(before);
    expect(s.paused).toBe(true);
    expect(game.scenes).toHaveLength(0);
  });

  it('暫停選單：「音樂」「畫質」按鈕切換設定，不會離開暫停', () => {
    const musicBefore = music.muted;
    const qualityBefore = quality.setting;
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game);
    const s = scene as unknown as Internals & { paused: boolean };
    scene.pause();
    run(scene, 30);
    (game.input as { tap: unknown }).tap = { x: 180, y: 440 };
    scene.update(1 / 60);
    expect(music.muted).toBe(!musicBefore);
    (game.input as { tap: unknown }).tap = { x: 180, y: 488 };
    scene.update(1 / 60);
    expect(quality.setting).not.toBe(qualityBefore);
    expect(s.paused).toBe(true);
    expect(game.scenes).toHaveLength(0);
    // 還原
    music.toggleMute();
    while (quality.setting !== qualityBefore) quality.cycle();
  });

  it('背景音樂：平常放關卡曲，Boss 出場換 Boss 曲，打完換回來', () => {
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game);
    const s = scene as unknown as Internals & { bosses: { boss: unknown } };
    expect(music.wanted).toBe('stage1');
    s.bosses.boss = {} as unknown;
    (scene as unknown as { updateMusic(): void }).updateMusic();
    expect(music.wanted).toBe('boss');
    s.bosses.boss = null;
    (scene as unknown as { updateMusic(): void }).updateMusic();
    expect(music.wanted).toBe('stage1');
  });
});

describe('接關與結算流程', () => {
  const empty: StageDef = { number: 1, name: 'stage1Name', sections: [{ at: 0, name: 'sectionOpening' }], end: 999, timeline: [], random: [] };
  type Flow = Internals & {
    continuesLeft: number;
    continuesUsed: number;
    continueTimer: number;
    paused: boolean;
    damagePlayer(n: number): void;
    fireEnemyBullet(x: number, y: number, a: number, s: number): void;
  };

  /** 讓玩家死掉，並等到接關畫面出現 */
  function die(scene: GameScene): Flow {
    const s = scene as unknown as Flow;
    (s.player as unknown as { invuln: number }).invuln = 0;
    s.damagePlayer(99);
    run(scene, 80);
    return s;
  }

  it('死掉後出現接關畫面：遊戲停住並倒數', () => {
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game, empty);
    const s = die(scene);
    expect(s.player.alive).toBe(false);
    expect(s.continueTimer).toBeLessThan(10);
    expect(s.continueTimer).toBeGreaterThan(9);
    expect(game.scenes).toHaveLength(0);
  });

  it('接關：血量全滿、主武器降一級、分數歸零、敵彈清空、次數減一', () => {
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game, empty);
    const s0 = scene as unknown as Flow;
    s0.score = 12345;
    s0.player.level = 3;
    s0.fireEnemyBullet(100, 100, 0, 10);
    const s = die(scene);
    game.press('Enter');
    scene.update(1 / 60);
    game.release();
    expect(s.player.alive).toBe(true);
    expect(s.player.hp).toBe(s.player.maxHp);
    expect(s.player.level).toBe(2);
    expect(s.score).toBe(0);
    expect(s.enemyBullets.count).toBe(0);
    expect([s.continuesLeft, s.continuesUsed]).toEqual([2, 1]);
    // 接關後有無敵時間
    expect((s.player as unknown as { invuln: number }).invuln).toBeGreaterThan(1);
  });

  it('點「接關」按鈕也能接關，點「放棄」進入 Game Over 結算', () => {
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game, empty);
    const s = die(scene);
    (game.input as { tap: unknown }).tap = { x: 180, y: 380 };
    scene.update(1 / 60);
    (game.input as { tap: unknown }).tap = null;
    expect(s.player.alive).toBe(true);

    die(scene);
    (game.input as { tap: unknown }).tap = { x: 180, y: 436 };
    scene.update(1 / 60);
    const result = game.scenes[0] as ResultScene;
    expect(result).toBeInstanceOf(ResultScene);
    expect(result.data.cleared).toBe(false);
    expect(result.data.bonus).toBeNull();
    expect(result.data.continuesUsed).toBe(1);
  });

  it('倒數結束視為放棄', () => {
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game, empty);
    die(scene);
    run(scene, 60 * 11, () => game.scenes.length > 0);
    expect(game.scenes[0]).toBeInstanceOf(ResultScene);
  });

  it('接關次數用完：死掉後直接進入結算', () => {
    const game = fakeGame();
    const scene = new GameScene(game as unknown as Game, empty);
    for (let i = 0; i < 3; i++) {
      die(scene);
      game.press('Enter');
      scene.update(1 / 60);
      game.release();
    }
    expect((scene as unknown as Flow).continuesLeft).toBe(0);
    die(scene);
    expect(game.scenes).toHaveLength(1);
    expect(game.scenes[0]).toBeInstanceOf(ResultScene);
  });

  it('暫停選單：按 Q 或點「回標題」回到標題畫面', () => {
    for (const how of ['key', 'tap'] as const) {
      const game = fakeGame();
      const scene = new GameScene(game as unknown as Game, empty);
      scene.pause();
      run(scene, 30);
      if (how === 'key') game.press('KeyQ');
      else (game.input as { tap: unknown }).tap = { x: 180, y: 536 };
      scene.update(1 / 60);
      expect(game.scenes[0]).toBeInstanceOf(TitleScene);
    }
  });
});
