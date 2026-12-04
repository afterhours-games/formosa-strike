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

/** 一波敵人：每次呼叫產生一組出怪指令 */
export type WaveFactory = () => SpawnOrder[];

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

// ───────────── 編隊（固定位置，給關卡時間軸用，玩家可以背版） ─────────────

/** 橫排無人機，以 cx 為中心 */
export const line =
  (n = 5, cx = 180, gap = 60): WaveFactory =>
  () =>
    range(n).map((i): SpawnOrder => ({ delay: i * 0.12, enemy: 'drone', x: cx + (i - (n - 1) / 2) * gap }));

/** 直排無人機，一台接一台從同一個位置下來 */
export const column =
  (x: number, n = 4): WaveFactory =>
  () =>
    range(n).map((i): SpawnOrder => ({ delay: i * 0.45, enemy: 'drone', x }));

/** V 字隊形，中間那台先到 */
export const vee =
  (cx: number): WaveFactory =>
  () =>
    [-2, -1, 0, 1, 2].map((k): SpawnOrder => ({ delay: Math.abs(k) * 0.2, enemy: 'drone', x: cx + k * 34 }));

/** 左右擺動往下的一串無人機 */
export const weave =
  (cx: number, n = 5): WaveFactory =>
  () =>
    range(n).map(
      (i): SpawnOrder => ({ delay: i * 0.3, enemy: 'drone', x: cx, behavior: 'sine', amp: 70, freq: 2.2 }),
    );

/** 俯衝機：dir 1 從左邊下來往右彎，-1 從右邊下來往左彎 */
export const swoop =
  (dir: 1 | -1, n = 4): WaveFactory =>
  () =>
    range(n).map((i): SpawnOrder => ({ delay: i * 0.3, enemy: 'swooper', x: dir === 1 ? 50 : 310, dir }));

/** 單一台敵人（大型敵人、補給機） */
export const single =
  (enemy: EnemyId, x: number): WaveFactory =>
  () => [{ delay: 0, enemy, x }];

// ── 地面敵人 ──
// 參考位置：人行道 x≈82／278，屋頂 x≈40／320，馬路車道 x≈115、155、205、245

/** 路邊砲台 */
export const turret = (x: number): WaveFactory => single('turret', x);

/** 地面戰車 */
export const tank = (x: number): WaveFactory => single('tank', x);

/** 機車群：同一條車道一台接一台 */
export const scooters =
  (x: number, n = 5): WaveFactory =>
  () =>
    range(n).map((i): SpawnOrder => ({ delay: i * 0.35, enemy: 'scooter', x }));

/** 同時出好幾組編隊 */
export const together =
  (...waves: WaveFactory[]): WaveFactory =>
  () =>
    waves.flatMap((w) => w());

// ───────────── 隨機小編隊（給隨機池用，每次位置都不一樣） ─────────────

export const SMALL_WAVES: readonly WaveFactory[] = [
  () => line()(),
  () => column(rand(60, 300))(),
  () => vee(rand(110, 250))(),
  () => weave(rand(120, 240))(),
  () => swoop(pick([1, -1] as const))(),
];
