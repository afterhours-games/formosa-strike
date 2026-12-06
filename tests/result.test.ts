import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Game } from '../src/core/Game';
import { STAGE_1 } from '../src/data/stages/stage1';
import { createPlayer } from '../src/entities/player';
import { localScores, recordScore } from '../src/services/leaderboard';
import { shareScore, shareText } from '../src/services/share';
import { GameScene } from '../src/scenes/GameScene';
import { ResultScene, type ResultData } from '../src/scenes/ResultScene';
import { TitleScene } from '../src/scenes/TitleScene';
import { applyContinue, clearBonus } from '../src/systems/scoring';

/** 測試用的 localStorage */
function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
    key: (i) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
}

function fakeGame() {
  let pressed = new Set<string>();
  const game = {
    debug: false,
    scenes: [] as unknown[],
    input: {
      tap: null as { x: number; y: number } | null,
      mouseTarget: null,
      buttons: [] as unknown[],
      touchDevice: false,
      lastDevice: 'keyboard',
      takeDrag: () => ({ dx: 0, dy: 0 }),
      axis: () => ({ x: 0, y: 0 }),
      isDown: () => false,
      wasPressed: (...codes: string[]) => codes.some((c) => pressed.has(c)),
    },
    setScene(s: unknown) {
      game.scenes.push(s);
    },
    press(...codes: string[]) {
      pressed = new Set(codes);
    },
  };
  return game;
}

const data = (over: Partial<ResultData> = {}): ResultData => ({
  stage: STAGE_1,
  difficulty: 'normal',
  cleared: true,
  killScore: 10000,
  bonus: { hp: 15000, bombs: 6000, total: 21000 },
  continuesUsed: 0,
  ...over,
});

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('計分', () => {
  it('過關獎勵：每格血 5000、每顆炸彈 3000', () => {
    expect(clearBonus({ hp: 3, bombs: 2 })).toEqual({ hp: 15000, bombs: 6000, total: 21000 });
    expect(clearBonus({ hp: 0, bombs: 0 }).total).toBe(0);
  });

  it('接關：血量全滿、主武器降一級（最低 1 級）、炸彈至少補回開場數量', () => {
    const p = createPlayer(3);
    p.alive = false;
    p.hp = 0;
    p.level = 1;
    p.bombs = 0;
    applyContinue(p);
    expect([p.alive, p.hp, p.level, p.bombs]).toEqual([true, 3, 1, 2]);
    p.level = 5;
    p.bombs = 4;
    applyContinue(p);
    expect([p.level, p.bombs]).toEqual([4, 4]);
  });
});

describe('本機最高分', () => {
  it('記錄分數後讀得到最高分；0 分不記', () => {
    expect(localScores.best('normal')).toBe(0);
    recordScore(0, 1, 'normal');
    expect(localScores.best('normal')).toBe(0);
    recordScore(500, 1, 'normal');
    recordScore(300, 1, 'normal');
    expect(localScores.best('normal')).toBe(500);
    expect(localScores.best('hard')).toBe(0);
  });

  it('結算畫面：總分含過關獎勵，刷新紀錄時顯示 NEW RECORD', () => {
    const game = fakeGame();
    const r = new ResultScene(game as unknown as Game, data());
    expect(r.total).toBe(31000);
    expect(r.newRecord).toBe(true);
    expect(localScores.best('normal')).toBe(31000);

    const r2 = new ResultScene(game as unknown as Game, data({ killScore: 100, bonus: null, cleared: false }));
    expect(r2.total).toBe(100);
    expect(r2.newRecord).toBe(false);
    expect(r2.best).toBe(31000);
  });

  it('標題畫面顯示最高分', () => {
    recordScore(4321, 1, 'normal');
    const title = new TitleScene(fakeGame() as unknown as Game);
    expect(title.best).toBe(4321);
  });
});

describe('結算畫面操作', () => {
  function ready(over: Partial<ResultData> = {}) {
    const game = fakeGame();
    const r = new ResultScene(game as unknown as Game, data(over));
    for (let i = 0; i < 70; i++) r.update(1 / 60);
    return { game, r };
  }

  it('剛進入時不接受操作（避免誤觸）', () => {
    const game = fakeGame();
    const r = new ResultScene(game as unknown as Game, data());
    game.press('Enter');
    r.update(1 / 60);
    expect(game.scenes).toHaveLength(0);
  });

  it('Enter 再玩一次、Esc 回標題', () => {
    const a = ready();
    a.game.press('Enter');
    a.r.update(1 / 60);
    expect(a.game.scenes[0]).toBeInstanceOf(GameScene);

    const b = ready();
    b.game.press('Escape');
    b.r.update(1 / 60);
    expect(b.game.scenes[0]).toBeInstanceOf(TitleScene);
  });

  it('點「分享成績」會呼叫分享', () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, share });
    vi.stubGlobal('location', { origin: 'https://example.test', pathname: '/game/' });
    const { game, r } = ready();
    game.input.tap = { x: 180, y: 440 };
    r.update(1 / 60);
    expect(share).toHaveBeenCalledOnce();
    const arg = share.mock.calls[0]![0] as { text: string; url: string };
    expect(arg.text).toContain('31,000');
    expect(arg.url).toBe('https://example.test/game/');
    expect(game.scenes).toHaveLength(0);
  });
});

describe('分享', () => {
  it('分享文字含關卡、千分位分數、難度', () => {
    const text = shareText(1234560, 1, 'Normal');
    expect(text).toContain('1,234,560');
    expect(text).toContain('1');
    expect(text).toContain('Normal');
    expect(text).not.toMatch(/\{\w+\}/);
  });

  it('不支援系統分享時改成複製到剪貼簿', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { language: 'en', clipboard: { writeText } });
    expect(await shareScore('hi', 'https://x.test/')).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('hi https://x.test/');
  });

  it('玩家取消分享視窗時不改用剪貼簿', async () => {
    const writeText = vi.fn();
    const share = vi.fn().mockRejectedValue(new DOMException('cancel', 'AbortError'));
    vi.stubGlobal('navigator', { language: 'en', share, clipboard: { writeText } });
    expect(await shareScore('hi', 'u')).toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
  });
});
