import { TRACKS, type TrackDef, type TrackId } from '../data/music';
import { sfx } from './audio';
import { load, save } from './storage';

/**
 * 背景音樂播放器：把 data/music.ts 的曲譜轉成音符，用 Web Audio 即時合成。
 *
 * - 跟音效共用同一個 AudioContext，所以一樣要等玩家第一次操作才會出聲
 * - 排程方式：每 25ms 檢查一次，把接下來 0.15 秒內的音符先排進 Web Audio，節奏不受畫面卡頓影響
 * - 換曲時舊的曲子淡出、新的從頭開始
 * - 音樂開關跟音效開關分開，設定存在 localStorage
 */

export type Voice = 'lead' | 'bass' | 'arp' | 'kick' | 'snare' | 'hat';

export interface NoteEvent {
  voice: Voice;
  /** MIDI 音高（鼓為 0） */
  midi: number;
  /** 長度（格數） */
  steps: number;
}

export interface ParsedTrack {
  /** 一格（16 分音符）幾秒 */
  stepSeconds: number;
  /** 每一格要發的音 */
  steps: NoteEvent[][];
}

export const STEPS_PER_BAR = 16;
const NOTE_INDEX: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** 音名 → MIDI 音高，例如 C4 = 60、A4 = 69 */
export function noteToMidi(name: string): number {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!m) throw new Error(`看不懂的音名：${name}`);
  const accidental = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return (Number(m[3]) + 1) * 12 + NOTE_INDEX[m[1]!]! + accidental;
}

export const midiToFreq = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** 和弦 → 根音的音級（0–11）與三和弦的音程，例如 Am → { root: 9, intervals: [0, 3, 7] } */
export function parseChord(name: string): { root: number; intervals: [number, number, number] } {
  const m = /^([A-G])(#|b)?(m?)$/.exec(name);
  if (!m) throw new Error(`看不懂的和弦：${name}`);
  const accidental = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  const root = (NOTE_INDEX[m[1]!]! + accidental + 12) % 12;
  return { root, intervals: m[3] ? [0, 3, 7] : [0, 4, 7] };
}

const tokens = (bar: string): string[] => bar.trim().split(/\s+/);

/** 把曲譜轉成每一格要發的音（純函式，方便測試） */
export function parseTrack(def: TrackDef): ParsedTrack {
  const bars = def.lead.length;
  if (def.chords.length !== bars) throw new Error('和弦數量要跟旋律小節數一樣');
  const total = bars * STEPS_PER_BAR;
  const steps: NoteEvent[][] = Array.from({ length: total }, () => []);

  // 主旋律：音名後面接幾個 - 就延長幾格（可以跨小節）
  const lead = def.lead.flatMap((bar, i) => {
    const t = tokens(bar);
    if (t.length !== STEPS_PER_BAR) throw new Error(`旋律第 ${i + 1} 小節是 ${t.length} 格，應該是 16 格`);
    return t;
  });
  lead.forEach((tok, i) => {
    if (tok === '-' || tok === '.') return;
    let len = 1;
    while (lead[i + len] === '-') len++;
    steps[i]!.push({ voice: 'lead', midi: noteToMidi(tok), steps: len });
  });

  def.chords.forEach((name, bar) => {
    const { root, intervals } = parseChord(name);
    const start = bar * STEPS_PER_BAR;
    // 低音：根音放在 E2–D#3 之間
    const bassRoot = 40 + ((root - 4 + 12) % 12);
    const bassEvery = def.bass === 'half' ? 8 : def.bass === 'pump' ? 2 : 1;
    for (let s = 0; s < STEPS_PER_BAR; s += bassEvery) {
      const up = def.bass === 'pump' && (s / 2) % 2 === 1;
      steps[start + s]!.push({ voice: 'bass', midi: bassRoot + (up ? 12 : 0), steps: bassEvery });
    }
    // 琶音：和弦的三個音加高八度根音，放在 A3–G#4 之間往上爬
    if (def.arp > 0) {
      const arpRoot = 57 + ((root - 9 + 12) % 12);
      const tones = [...intervals, 12].map((iv) => arpRoot + iv);
      for (let s = 0, k = 0; s < STEPS_PER_BAR; s += def.arp, k++) {
        steps[start + s]!.push({ voice: 'arp', midi: tones[k % tones.length]!, steps: def.arp });
      }
    }
  });

  // 鼓
  for (let bar = 0; bar < bars; bar++) {
    const t = tokens(def.drums[bar % def.drums.length]!);
    if (t.length !== STEPS_PER_BAR) throw new Error(`鼓第 ${bar + 1} 小節不是 16 格`);
    t.forEach((tok, s) => {
      const voice = tok === 'k' ? 'kick' : tok === 's' ? 'snare' : tok === 'h' ? 'hat' : null;
      if (tok !== '.' && !voice) throw new Error(`看不懂的鼓記號：${tok}`);
      if (voice) steps[bar * STEPS_PER_BAR + s]!.push({ voice, midi: 0, steps: 1 });
    });
  }

  return { stepSeconds: 60 / def.bpm / 4, steps };
}

const PARSED = Object.fromEntries(
  (Object.keys(TRACKS) as TrackId[]).map((id) => [id, parseTrack(TRACKS[id])]),
) as Record<TrackId, ParsedTrack>;

/** 音樂整體音量；暫停時壓低 */
const MUSIC_VOLUME = 0.42;
const DUCKED_VOLUME = 0.14;
const LOOKAHEAD = 0.15;
const TIMER_MS = 25;
const MUTE_KEY = 'musicMuted';

interface Playing {
  id: TrackId;
  track: ParsedTrack;
  bus: GainNode;
  step: number;
  nextTime: number;
}

class MusicPlayer {
  muted = load(MUTE_KEY, false);
  /** 現在應該播哪一首（還沒解鎖聲音時也會記住，解鎖後開始播） */
  wanted: TrackId | null = null;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private playing: Playing | null = null;
  private ducked = false;

  init(): void {
    sfx.onUnlock((c) => {
      this.ctx = c;
      this.master = c.createGain();
      this.master.gain.value = this.volume();
      this.master.connect(sfx.output!);
      setInterval(() => this.schedule(), TIMER_MS);
      this.restart();
    });
  }

  /** 換曲；已經在播同一首就什麼都不做 */
  play(id: TrackId): void {
    if (this.wanted === id) return;
    this.wanted = id;
    this.restart();
  }

  stop(): void {
    if (this.wanted === null) return;
    this.wanted = null;
    this.restart();
  }

  /** 暫停、接關畫面時把音樂壓小 */
  setDucked(on: boolean): void {
    if (this.ducked === on) return;
    this.ducked = on;
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.volume(), this.ctx.currentTime, 0.1);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    save(MUTE_KEY, this.muted);
    this.restart();
    return this.muted;
  }

  private volume(): number {
    return this.ducked ? DUCKED_VOLUME : MUSIC_VOLUME;
  }

  /** 舊的淡出，照 wanted 從頭開始播新的 */
  private restart(): void {
    const c = this.ctx;
    if (!c || !this.master) return;
    const now = c.currentTime;
    const old = this.playing;
    if (old) {
      old.bus.gain.setTargetAtTime(0, now, 0.08);
      setTimeout(() => old.bus.disconnect(), 1000);
      this.playing = null;
    }
    if (!this.wanted || this.muted) return;
    const bus = c.createGain();
    bus.connect(this.master);
    this.playing = { id: this.wanted, track: PARSED[this.wanted], bus, step: 0, nextTime: now + 0.12 };
  }

  private schedule(): void {
    const c = this.ctx;
    const p = this.playing;
    if (!c || !p || c.state !== 'running') return;
    // 計時器被瀏覽器延遲太久時，從現在接著播，不要一次補一堆音
    if (p.nextTime < c.currentTime - 0.1) p.nextTime = c.currentTime + 0.05;
    const until = c.currentTime + LOOKAHEAD;
    while (p.nextTime < until) {
      for (const ev of p.track.steps[p.step]!) this.note(ev, p.nextTime, p.track.stepSeconds, p.bus);
      p.step = (p.step + 1) % p.track.steps.length;
      p.nextTime += p.track.stepSeconds;
    }
  }

  private note(ev: NoteEvent, at: number, step: number, out: AudioNode): void {
    const dur = ev.steps * step;
    switch (ev.voice) {
      case 'lead':
        this.osc('square', ev.midi, at, dur * 0.92, 0.075, out);
        break;
      case 'bass':
        this.osc('triangle', ev.midi, at, dur * 0.85, 0.3, out);
        break;
      case 'arp':
        this.osc('square', ev.midi, at, Math.min(dur, step * 1.5) * 0.7, 0.028, out);
        break;
      case 'kick': {
        const c = this.ctx!;
        const o = c.createOscillator();
        o.frequency.setValueAtTime(150, at);
        o.frequency.exponentialRampToValueAtTime(45, at + 0.12);
        const g = c.createGain();
        g.gain.setValueAtTime(0.5, at);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.14);
        o.connect(g).connect(out);
        o.start(at);
        o.stop(at + 0.16);
        break;
      }
      case 'snare':
        this.noise(at, 0.12, 0.17, 1800, out);
        this.osc('triangle', 55, at, 0.05, 0.08, out);
        break;
      case 'hat':
        this.noise(at, 0.03, 0.05, 7500, out);
        break;
    }
  }

  private osc(type: OscillatorType, midi: number, at: number, dur: number, vol: number, out: AudioNode): void {
    const c = this.ctx!;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.value = midiToFreq(midi);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.006);
    g.gain.exponentialRampToValueAtTime(vol * 0.6, at + Math.min(0.08, dur * 0.5));
    g.gain.setValueAtTime(vol * 0.6, at + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.04);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + dur + 0.06);
  }

  private noise(at: number, dur: number, vol: number, highpass: number, out: AudioNode): void {
    const c = this.ctx!;
    const src = c.createBufferSource();
    src.buffer = sfx.noiseBuffer;
    const f = c.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = highpass;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f).connect(g).connect(out);
    src.start(at, Math.random() * 0.5);
    src.stop(at + dur + 0.02);
  }
}

export const music = new MusicPlayer();
