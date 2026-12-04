import { pick, rand } from '../core/random';
import type { Behavior, EnemyId } from './enemies';

/** 一個出怪指令：延遲多久、出哪種敵人、從哪裡出來。 */
export interface SpawnOrder {
  /** 從這波開始算起的延遲（秒） */
  delay: number;
  enemy: EnemyId;
  /** 出場的 x 座標（從畫面上緣進場） */
  x: number;
  /** 覆蓋敵人預設的移動方式 */
  behavior?: Behavior;
  /** swoop 的轉彎方向：1 往右、-1 往左 */
  dir?: 1 | -1;
  /** sine 的擺動幅度（px）與頻率（弧度/秒） */
  amp?: number;
  freq?: number;
}

export type WaveFactory = () => SpawnOrder[];

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/**
 * M1 測試用的敵群（正式關卡的時間軸在 M3 製作）。
 * 每次呼叫都會產生一點隨機變化。
 */
const line: WaveFactory = () =>
  range(5).map((i): SpawnOrder => ({ delay: i * 0.12, enemy: 'drone', x: 60 + i * 60 }));

const column: WaveFactory = () => {
  const x = rand(60, 300);
  return range(4).map((i): SpawnOrder => ({ delay: i * 0.45, enemy: 'drone', x }));
};

const vee: WaveFactory = () => {
  const c = rand(110, 250);
  return [-2, -1, 0, 1, 2].map(
    (k): SpawnOrder => ({ delay: Math.abs(k) * 0.2, enemy: 'drone', x: c + k * 34 }),
  );
};

const weave: WaveFactory = () => {
  const c = rand(120, 240);
  return range(5).map(
    (i): SpawnOrder => ({ delay: i * 0.3, enemy: 'drone', x: c, behavior: 'sine', amp: 70, freq: 2.2 }),
  );
};

const swoop: WaveFactory = () => {
  const dir = pick([1, -1] as const);
  const x = dir === 1 ? 50 : 310;
  return range(4).map((i): SpawnOrder => ({ delay: i * 0.3, enemy: 'swooper', x, dir }));
};

export const TEST_WAVES: readonly WaveFactory[] = [line, column, vee, weave, swoop];

export const BIG_WAVE: WaveFactory = () => [{ delay: 0, enemy: 'gunship', x: rand(120, 240) }];

/** 補給機：打下來會掉道具 */
export const CARRIER_WAVE: WaveFactory = () => [{ delay: 0, enemy: 'carrier', x: rand(80, 280) }];
