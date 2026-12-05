import { pick, rand } from '../core/random';
import type { BossId } from '../data/bosses';
import type { StageDef, StageSection } from '../data/stages/types';
import type { SpawnOrder, WaveFactory } from '../data/waves';

/** 時間軸上的 Boss 暫停點：最後一個是大 Boss，其他是中 Boss */
export interface BossStop {
  at: number;
  final: boolean;
}

export interface StageHooks {
  spawn: (order: SpawnOrder) => void;
  spawnBoss: (id: BossId) => void;
  /** 場上還有沒有大型敵人（Boss 暫停用） */
  bigEnemyAlive: () => boolean;
  /** 場上敵人數量（過關判定用） */
  enemyCount: () => number;
}

/**
 * 依關卡資料出怪（企畫書 5.2）：
 * - 固定時間軸：到時間就出那一波
 * - 隨機池：在指定的時段內，每隔一段時間抽一組小編隊
 * - Boss（boss 或 hold）：出場後暫停關卡時間，等大型敵人（含 Boss）都不在了才繼續
 * - 時間軸跑完、場上敵人清空 → cleared
 */
export class StageRunner {
  /** 關卡時間（秒）：Boss 戰時暫停 */
  time = 0;
  /** 是否在 Boss 戰（時間軸暫停中） */
  holding = false;
  cleared = false;
  /** 實際經過時間：編隊裡每台敵機的出場延遲用這個算，Boss 戰時也照常出 */
  private real = 0;
  private next = 0;
  private readonly queue: { at: number; order: SpawnOrder }[] = [];
  private readonly randomAt: number[];
  /** 這一關的 Boss 暫停點（依時間排列） */
  readonly bossStops: readonly BossStop[];

  constructor(
    readonly stage: StageDef,
    private readonly hooks: StageHooks,
  ) {
    this.randomAt = stage.random.map((w) => w.from + rand(w.every[0], w.every[1]));
    const stops = stage.timeline.filter((ev) => ev.boss || ev.hold);
    this.bossStops = stops.map((ev, i) => ({ at: ev.at, final: i === stops.length - 1 }));
  }

  /** 關卡進度 0–1 */
  get progress(): number {
    return Math.min(1, this.time / this.stage.end);
  }

  /** 目前所在的段落 */
  get section(): StageSection {
    const sections = this.stage.sections;
    let current = sections[0]!;
    for (const s of sections) if (this.time >= s.at) current = s;
    return current;
  }

  /** 還沒遇到的 Boss，以及距離現在還有幾秒（Boss 戰時關卡時間暫停，所以就是實際秒數） */
  upcomingBosses(): { stop: BossStop; seconds: number }[] {
    const passed = this.stage.timeline.slice(0, this.next).filter((ev) => ev.boss || ev.hold).length;
    return this.bossStops.slice(passed).map((stop) => ({ stop, seconds: Math.max(0, stop.at - this.time) }));
  }

  update(dt: number): void {
    this.real += dt;

    if (this.holding && this.queue.length === 0 && !this.hooks.bigEnemyAlive()) this.holding = false;
    if (!this.holding) {
      this.time += dt;
      this.runTimeline();
      if (!this.holding) this.runRandom();
    }
    this.flushQueue();

    if (
      !this.cleared &&
      !this.holding &&
      this.next >= this.stage.timeline.length &&
      this.time >= this.stage.end &&
      this.queue.length === 0 &&
      this.hooks.enemyCount() === 0
    ) {
      this.cleared = true;
    }
  }

  /**
   * 開發用：直接跳到下一個 Boss（沒有 Boss 就跳到關卡結尾）。
   * 中間的事件都略過不出。
   */
  skipToNextBoss(): void {
    const timeline = this.stage.timeline;
    let i = this.next;
    while (i < timeline.length && !timeline[i]!.hold && !timeline[i]!.boss) i++;
    const target = i < timeline.length ? timeline[i]!.at : this.stage.end;
    this.next = i;
    this.time = Math.max(this.time, target - 0.01);
    this.stage.random.forEach((w, k) => {
      this.randomAt[k] = Math.max(this.randomAt[k]!, w.from, this.time);
    });
  }

  private runTimeline(): void {
    const timeline = this.stage.timeline;
    while (this.next < timeline.length && timeline[this.next]!.at <= this.time) {
      const ev = timeline[this.next]!;
      this.next++;
      if (ev.wave) this.enqueue(ev.wave);
      if (ev.boss) this.hooks.spawnBoss(ev.boss);
      if (ev.hold || ev.boss) {
        this.holding = true;
        return;
      }
    }
  }

  private runRandom(): void {
    this.stage.random.forEach((w, i) => {
      if (this.time < this.randomAt[i]! || this.time >= w.to) return;
      this.enqueue(pick(w.waves));
      this.randomAt[i] = this.time + rand(w.every[0], w.every[1]);
    });
  }

  private enqueue(wave: WaveFactory): void {
    for (const order of wave()) this.queue.push({ at: this.real + order.delay, order });
  }

  private flushQueue(): void {
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i]!;
      if (q.at <= this.real) {
        this.hooks.spawn(q.order);
        this.queue.splice(i, 1);
      }
    }
  }
}
