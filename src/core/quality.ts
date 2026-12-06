import { load, save } from './storage';

/**
 * 畫質調整（企畫書 6.4、8.3）。
 *
 * - 「自動」：一直量 FPS，連續掉幀就降一級；之後一直很順再試著升回去
 * - 也可以在暫停選單手動選 高／中／低，設定會記住
 * - 降低畫質會：減少爆炸粒子、拿掉影子、簡化背景細節
 */
export type QualityLevel = 'high' | 'medium' | 'low';
export type QualitySetting = 'auto' | QualityLevel;

export interface QualityProfile {
  /** 同時存在的粒子上限 */
  maxParticles: number;
  /** 爆炸粒子數量的倍率 */
  particleScale: number;
  /** 空中物體在地面的影子 */
  shadows: boolean;
  /** 背景的頂樓設備、招牌字、殘骸冒煙 */
  detail: boolean;
}

export const PROFILES: Record<QualityLevel, QualityProfile> = {
  high: { maxParticles: 500, particleScale: 1, shadows: true, detail: true },
  medium: { maxParticles: 250, particleScale: 0.6, shadows: true, detail: true },
  low: { maxParticles: 120, particleScale: 0.35, shadows: false, detail: false },
};

const LEVELS: readonly QualityLevel[] = ['high', 'medium', 'low'];
const SETTINGS: readonly QualitySetting[] = ['auto', 'high', 'medium', 'low'];

export const AUTO = {
  /** 每次量幾秒的平均 FPS */
  window: 2,
  /** 平均低於這個值算「掉幀」 */
  lowFps: 50,
  /** 平均高於這個值算「很順」 */
  goodFps: 57,
  /** 連續幾次掉幀就降一級 */
  downAfter: 2,
  /** 連續幾次很順就試著升一級 */
  upAfter: 6,
  /** 在同一級掉幀降級幾次後，就不再自動升回那一級（避免一直升升降降） */
  maxFails: 2,
  /** 單一幀超過這個秒數視為卡頓或切回前景，不列入計算 */
  maxFrame: 0.25,
} as const;

const SETTING_KEY = 'quality';

export class QualityManager {
  setting: QualitySetting;
  /** 自動模式目前選的等級 */
  autoLevel: QualityLevel = 'high';
  /** 最近一次量到的平均 FPS（除錯顯示用） */
  fps = 0;
  /** 已經完成幾次量測 */
  samples = 0;
  private elapsed = 0;
  private frames = 0;
  private lowStreak = 0;
  private goodStreak = 0;
  /** 第一次量測丟掉（剛載入時通常比較卡） */
  private warmedUp = false;
  private readonly fails: Record<QualityLevel, number> = { high: 0, medium: 0, low: 0 };

  constructor(setting: QualitySetting = 'auto') {
    this.setting = SETTINGS.includes(setting) ? setting : 'auto';
  }

  get level(): QualityLevel {
    return this.setting === 'auto' ? this.autoLevel : this.setting;
  }

  get profile(): QualityProfile {
    return PROFILES[this.level];
  }

  /** 每畫一幀呼叫一次，傳入跟上一幀相隔的秒數 */
  frame(dt: number): void {
    if (!(dt > 0) || dt > AUTO.maxFrame) return;
    this.elapsed += dt;
    this.frames++;
    if (this.elapsed < AUTO.window) return;
    this.fps = this.frames / this.elapsed;
    this.samples++;
    this.elapsed = 0;
    this.frames = 0;
    if (!this.warmedUp) {
      this.warmedUp = true;
      return;
    }
    if (this.setting === 'auto') this.judge(this.fps);
  }

  private judge(fps: number): void {
    const i = LEVELS.indexOf(this.autoLevel);
    if (fps < AUTO.lowFps) {
      this.goodStreak = 0;
      if (++this.lowStreak >= AUTO.downAfter && i < LEVELS.length - 1) {
        this.fails[this.autoLevel]++;
        this.autoLevel = LEVELS[i + 1]!;
        this.lowStreak = 0;
      }
    } else {
      this.lowStreak = 0;
      if (fps < AUTO.goodFps) {
        this.goodStreak = 0;
        return;
      }
      if (++this.goodStreak >= AUTO.upAfter && i > 0) {
        this.goodStreak = 0;
        const up = LEVELS[i - 1]!;
        if (this.fails[up] < AUTO.maxFails) this.autoLevel = up;
      }
    }
  }

  /** 暫停選單的按鈕：自動 → 高 → 中 → 低 → 自動 */
  cycle(): QualitySetting {
    this.setting = SETTINGS[(SETTINGS.indexOf(this.setting) + 1) % SETTINGS.length]!;
    save(SETTING_KEY, this.setting);
    this.lowStreak = this.goodStreak = 0;
    return this.setting;
  }
}

export const quality = new QualityManager(load<QualitySetting>(SETTING_KEY, 'auto'));
