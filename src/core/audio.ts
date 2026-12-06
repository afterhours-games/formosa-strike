import { load, save } from './storage';

/**
 * 遊戲音效（企畫書 6.3）：全部用 Web Audio 即時合成 8-bit 風格的聲音，不需要音檔。
 *
 * - 瀏覽器規定要等玩家第一次點擊／按鍵後才能出聲，所以 init() 會在那時建立 AudioContext
 * - 沒有 Web Audio 的環境（例如單元測試的 Node）play() 什麼都不做
 * - 靜音設定存在 localStorage，下次開遊戲還是同樣設定
 * - 雷射是持續的聲音（setLaser 開／關），其他都是一次性的 play()
 */
export type SfxId =
  | 'shotSpread'
  | 'shotHoming'
  | 'missile'
  | 'hit'
  | 'explode'
  | 'explodeBig'
  | 'bossDown'
  | 'pickup'
  | 'powerup'
  | 'hpUp'
  | 'hurt'
  | 'death'
  | 'bomb'
  | 'warning'
  | 'phase'
  | 'pause'
  | 'select'
  | 'clear';

/** 同一種聲音最短的間隔（秒）：避免一個 tick 裡連續觸發疊成爆音 */
const MIN_GAP: Partial<Record<SfxId, number>> = {
  shotSpread: 0.07,
  shotHoming: 0.2,
  missile: 0.3,
  hit: 0.06,
  explode: 0.05,
  explodeBig: 0.1,
  pickup: 0.05,
};

const MASTER_VOLUME = 0.55;
const MUTE_KEY = 'sfxMuted';

type Wave = OscillatorType;

class SoundEffects {
  muted = load(MUTE_KEY, false);
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private readonly last = new Map<SfxId, number>();
  /** 壓縮器：音效和音樂共用的最後一關 */
  private bus: DynamicsCompressorNode | null = null;
  /** 正在響的雷射聲 */
  private laser: { oscs: OscillatorNode[]; gain: GainNode; level: number } | null = null;
  private readonly unlockListeners: ((ctx: AudioContext) => void)[] = [];

  /** 在網頁上掛好「第一次操作就解鎖音效」的監聽 */
  init(): void {
    if (typeof window === 'undefined') return;
    const unlock = (): void => this.unlock();
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown']) {
      window.addEventListener(type, unlock, { passive: true });
    }
    // 切到背景時整個聲音停住（遊戲本身也會暫停），回來再繼續
    document.addEventListener('visibilitychange', () => {
      const c = this.ctx;
      if (!c || c.state === 'closed') return;
      if (document.hidden) void c.suspend();
      else void c.resume();
    });
  }

  /** 音效系統解鎖（建立 AudioContext）後通知；已經解鎖就立刻通知 */
  onUnlock(fn: (ctx: AudioContext) => void): void {
    if (this.ctx) fn(this.ctx);
    else this.unlockListeners.push(fn);
  }

  /** 給音樂用：輸出節點、共用的白噪音 */
  get output(): AudioNode | null {
    return this.bus;
  }

  get noiseBuffer(): AudioBuffer | null {
    return this.noiseBuf;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    save(MUTE_KEY, this.muted);
    if (this.muted) this.setLaser(false);
    return this.muted;
  }

  /**
   * 雷射聲：照射中每個 tick 呼叫 setLaser(true, 等級)，停止照射、暫停時呼叫 setLaser(false)。
   * 濾過的低音嗡嗡聲 + 柔和的正弦波高音（慢速起伏），等級越高音越高、越響。
   */
  setLaser(on: boolean, level = 1): void {
    const c = this.ctx;
    if (!c || this.muted || c.state === 'closed') on = false;
    const now = c?.currentTime ?? 0;
    if (!on) {
      if (this.laser) {
        const l = this.laser;
        l.gain.gain.cancelScheduledValues(now);
        l.gain.gain.setTargetAtTime(0, now, 0.02);
        for (const o of l.oscs) o.stop(now + 0.15);
        this.laser = null;
      }
      return;
    }
    if (!this.laser) {
      const gain = c!.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.connect(this.master!);
      // 低音：鋸齒波濾掉高頻，只留溫和的嗡嗡聲（手機喇叭也聽得到）
      const low = c!.createOscillator();
      low.type = 'sawtooth';
      const lowFilter = c!.createBiquadFilter();
      lowFilter.type = 'lowpass';
      lowFilter.frequency.value = 650;
      lowFilter.Q.value = 0.5;
      low.connect(lowFilter).connect(gain);
      // 高音：柔和的正弦波，加上慢速的音量起伏，像能量流動的「嗡～」
      const high = c!.createOscillator();
      high.type = 'sine';
      const shimmer = c!.createGain();
      shimmer.gain.value = 0.35;
      high.connect(shimmer).connect(gain);
      const lfo = c!.createOscillator();
      lfo.frequency.value = 9;
      const lfoDepth = c!.createGain();
      lfoDepth.gain.value = 0.12;
      lfo.connect(lfoDepth).connect(shimmer.gain);
      for (const o of [low, high, lfo]) o.start(now);
      this.laser = { oscs: [low, high, lfo], gain, level: 0 };
    }
    const l = this.laser;
    if (l.level !== level) {
      l.level = level;
      const [low, high] = l.oscs;
      low!.frequency.setTargetAtTime(85 + level * 10, now, 0.03);
      high!.frequency.setTargetAtTime(420 + level * 45, now, 0.03);
      // 稍微慢一點淡入，開始照射時不會「啪」一聲
      l.gain.gain.setTargetAtTime(0.06 + level * 0.006, now, 0.04);
    }
  }

  play(id: SfxId): void {
    const c = this.ctx;
    // 剛解鎖時 resume() 還沒完成也照樣排進去，恢復後就會響
    if (!c || this.muted || c.state === 'closed') return;
    const now = c.currentTime;
    const gap = MIN_GAP[id];
    if (gap !== undefined && now - (this.last.get(id) ?? -1) < gap) return;
    this.last.set(id, now);
    RECIPES[id](this, now);
  }

  private unlock(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!this.ctx) {
      const c = new AudioContext();
      // 壓縮器：很多聲音同時響時不會破音
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.ratio.value = 6;
      comp.connect(c.destination);
      const master = c.createGain();
      master.gain.value = MASTER_VOLUME;
      master.connect(comp);
      // 一秒的白噪音，爆炸、炸彈共用
      const buf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.ctx = c;
      this.master = master;
      this.bus = comp;
      this.noiseBuf = buf;
      for (const fn of this.unlockListeners.splice(0)) fn(c);
    }
    if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
  }

  /** 單一音：頻率從 f0 滑到 f1，音量從 vol 衰減到 0 */
  tone(wave: Wave, f0: number, f1: number, dur: number, vol: number, at: number): void {
    const c = this.ctx!;
    const osc = c.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(f0, at);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, at + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(this.master!);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }

  /** 濾波噪音：截止頻率從 f0 掃到 f1（爆炸、飛彈） */
  noise(dur: number, vol: number, f0: number, f1: number, at: number, filter: BiquadFilterType = 'lowpass'): void {
    const c = this.ctx!;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(f0, at);
    f.frequency.exponentialRampToValueAtTime(f1, at + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(at, Math.random() * 0.5);
    src.stop(at + dur + 0.02);
  }

  /** 一串音符（音效裡的小旋律） */
  notes(wave: Wave, freqs: readonly number[], step: number, vol: number, at: number, lastHold = step): void {
    freqs.forEach((f, i) => {
      const last = i === freqs.length - 1;
      this.tone(wave, f, f, last ? lastHold : step * 0.95, vol, at + i * step);
    });
  }
}

const RECIPES: Record<SfxId, (s: SoundEffects, t: number) => void> = {
  // 散射：短促清脆的「啾」
  shotSpread: (s, t) => {
    s.tone('square', 1500, 450, 0.06, 0.09, t);
    s.noise(0.03, 0.05, 6000, 2000, t, 'highpass');
  },
  // 導引彈：往上飄的「咻嗚」
  shotHoming: (s, t) => {
    s.tone('triangle', 260, 1000, 0.16, 0.16, t);
    s.tone('sine', 520, 1600, 0.12, 0.06, t + 0.02);
  },
  missile: (s, t) => s.noise(0.2, 0.12, 2500, 600, t, 'bandpass'),
  hit: (s, t) => s.tone('square', 320, 160, 0.035, 0.04, t),
  explode: (s, t) => {
    s.noise(0.32, 0.3, 3200, 180, t);
    s.tone('triangle', 140, 40, 0.25, 0.18, t);
  },
  explodeBig: (s, t) => {
    s.noise(0.8, 0.45, 2200, 90, t);
    s.tone('triangle', 100, 30, 0.6, 0.35, t);
  },
  bossDown: (s, t) => {
    for (let i = 0; i < 4; i++) {
      s.noise(0.7, 0.45, 2400, 90, t + i * 0.22);
      s.tone('triangle', 110 - i * 10, 28, 0.6, 0.3, t + i * 0.22);
    }
    s.notes('square', [523, 659, 784, 1047, 1319], 0.08, 0.08, t + 0.9, 0.35);
  },
  pickup: (s, t) => s.notes('square', [880, 1320], 0.06, 0.08, t),
  powerup: (s, t) => s.notes('square', [523, 659, 784, 1047], 0.055, 0.08, t, 0.12),
  hpUp: (s, t) => s.notes('triangle', [784, 988, 1175, 1568], 0.07, 0.2, t + 0.3, 0.2),
  hurt: (s, t) => {
    s.tone('sawtooth', 420, 70, 0.25, 0.2, t);
    s.noise(0.15, 0.2, 4000, 500, t);
  },
  death: (s, t) => {
    s.noise(1.2, 0.5, 2500, 60, t);
    s.tone('sawtooth', 700, 40, 1.0, 0.18, t);
    s.tone('triangle', 90, 25, 0.9, 0.35, t);
  },
  bomb: (s, t) => {
    s.noise(1.4, 0.55, 5000, 70, t);
    s.tone('sine', 70, 22, 1.2, 0.6, t);
    s.tone('sawtooth', 200, 40, 0.5, 0.12, t);
  },
  warning: (s, t) => {
    for (let i = 0; i < 6; i++) s.tone('square', i % 2 ? 660 : 880, i % 2 ? 660 : 880, 0.2, 0.09, t + i * 0.22);
  },
  phase: (s, t) => {
    s.tone('sawtooth', 120, 360, 0.35, 0.15, t);
    s.noise(0.3, 0.15, 800, 3000, t, 'bandpass');
  },
  pause: (s, t) => s.notes('square', [988, 740], 0.06, 0.07, t),
  select: (s, t) => s.notes('square', [660, 1320], 0.05, 0.08, t),
  clear: (s, t) => s.notes('square', [523, 659, 784, 659, 784, 1047], 0.11, 0.09, t, 0.5),
};

export const sfx = new SoundEffects();
