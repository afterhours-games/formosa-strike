import { pick } from '../core/random';
import { BIG_WAVE, CARRIER_WAVE, TEST_WAVES, type SpawnOrder } from '../data/waves';

/**
 * 測試用的出怪器：每隔一段時間隨機出一波敵人，越後面間隔越短。
 * 每第 6 波改出大型敵人（場上已有大型敵人時跳過），第 2、6、10…波出補給機。
 * M3 會換成依關卡時間軸出怪。
 */
export class TestSpawner {
  private time = 0;
  private nextWaveAt = 1.2;
  private waveCount = 0;
  private readonly queue: { at: number; order: SpawnOrder }[] = [];

  constructor(
    private readonly onSpawn: (order: SpawnOrder) => void,
    private readonly bigEnemyAlive: () => boolean,
  ) {}

  update(dt: number): void {
    this.time += dt;

    if (this.time >= this.nextWaveAt) {
      this.waveCount++;
      const big = this.waveCount % 6 === 0 && !this.bigEnemyAlive();
      const carrier = !big && this.waveCount % 4 === 2;
      const wave = (big ? BIG_WAVE : carrier ? CARRIER_WAVE : pick(TEST_WAVES))();
      for (const order of wave) this.queue.push({ at: this.time + order.delay, order });
      this.nextWaveAt = this.time + Math.max(1.2, 2.8 - this.time * 0.012);
    }

    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i]!;
      if (q.at <= this.time) {
        this.onSpawn(q.order);
        this.queue.splice(i, 1);
      }
    }
  }
}
