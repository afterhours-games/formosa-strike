import { MAX_TICKS_PER_FRAME, TICK_SECONDS } from '../config';

/**
 * 根據這一幀經過的時間，算出要跑幾次固定步長的邏輯更新。
 * 純函式，方便測試。
 *
 * @param accumulator 上一幀剩下、還不夠一個步長的時間（秒）
 * @param frameSeconds 這一幀經過的時間（秒）
 * @returns ticks：要跑幾次更新；accumulator：剩下的時間；alpha：畫面內插比例（0–1）
 */
export function advanceAccumulator(
  accumulator: number,
  frameSeconds: number,
  step = TICK_SECONDS,
  maxTicks = MAX_TICKS_PER_FRAME,
): { ticks: number; accumulator: number; alpha: number } {
  let acc = accumulator + Math.max(0, frameSeconds);
  let ticks = Math.floor(acc / step);
  if (ticks > maxTicks) {
    // 卡太久（例如切到背景又回來）：丟掉多出來的時間，不要一次補跑。
    ticks = maxTicks;
    acc = 0;
  } else {
    acc -= ticks * step;
  }
  return { ticks, accumulator: acc, alpha: acc / step };
}

export interface LoopCallbacks {
  /** 固定步長的邏輯更新，每次 dt 都是 TICK_SECONDS。 */
  update(dt: number): void;
  /** 繪圖，alpha 為兩次邏輯更新之間的內插比例。 */
  render(alpha: number): void;
}

/**
 * 遊戲主迴圈：固定步長更新 + requestAnimationFrame 繪圖。
 * 可以用不同「原因」暫停（切到背景、手機橫向……），全部原因解除後才會繼續。
 */
export class GameLoop {
  private accumulator = 0;
  private lastTime = 0;
  private rafId = 0;
  private running = false;
  private readonly holds = new Set<string>();

  constructor(private readonly callbacks: LoopCallbacks) {
    document.addEventListener('visibilitychange', () => {
      this.setHold('hidden', document.hidden);
    });
  }

  /** 加上或解除一個暫停原因。 */
  setHold(reason: string, on: boolean): void {
    if (on) this.holds.add(reason);
    else this.holds.delete(reason);
    if (this.holds.size > 0) this.stop();
    else this.start();
  }

  start(): void {
    if (this.running || this.holds.size > 0) return;
    this.running = true;
    this.accumulator = 0;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  private frame = (now: number): void => {
    if (!this.running) return;
    const frameSeconds = (now - this.lastTime) / 1000;
    this.lastTime = now;

    const result = advanceAccumulator(this.accumulator, frameSeconds);
    this.accumulator = result.accumulator;
    for (let i = 0; i < result.ticks; i++) this.callbacks.update(TICK_SECONDS);
    this.callbacks.render(result.alpha);

    this.rafId = requestAnimationFrame(this.frame);
  };
}
