import { describe, expect, it } from 'vitest';
import { music, midiToFreq, noteToMidi, parseChord, parseTrack, STEPS_PER_BAR } from '../src/core/music';
import { TRACKS, type TrackDef, type TrackId } from '../src/data/music';

describe('音名與和弦', () => {
  it('音名轉 MIDI 音高', () => {
    expect(noteToMidi('C4')).toBe(60);
    expect(noteToMidi('A4')).toBe(69);
    expect(noteToMidi('F#5')).toBe(78);
    expect(noteToMidi('Bb3')).toBe(58);
    expect(() => noteToMidi('H4')).toThrow();
  });

  it('A4 是 440Hz，高八度頻率加倍', () => {
    expect(midiToFreq(69)).toBeCloseTo(440);
    expect(midiToFreq(81)).toBeCloseTo(880);
  });

  it('和弦：大調、小調', () => {
    expect(parseChord('C')).toEqual({ root: 0, intervals: [0, 4, 7] });
    expect(parseChord('Am')).toEqual({ root: 9, intervals: [0, 3, 7] });
    expect(parseChord('F#m').root).toBe(6);
    expect(() => parseChord('Cmaj7')).toThrow();
  });
});

describe('曲譜解析', () => {
  const tiny: TrackDef = {
    bpm: 120,
    chords: ['C'],
    lead: ['C5 - - . E5 - . . G5 . . . . . . -'],
    bass: 'pump',
    arp: 4,
    drums: ['k . h . s . h . k . h . s . h .'],
  };

  it('旋律的音長包含後面的延長記號', () => {
    const p = parseTrack(tiny);
    const leads = p.steps.flatMap((s, i) => s.filter((e) => e.voice === 'lead').map((e) => ({ i, ...e })));
    expect(leads).toEqual([
      { i: 0, voice: 'lead', midi: 72, steps: 3 },
      { i: 4, voice: 'lead', midi: 76, steps: 2 },
      { i: 8, voice: 'lead', midi: 79, steps: 1 },
    ]);
  });

  it('一格的秒數 = 一拍的四分之一', () => {
    expect(parseTrack(tiny).stepSeconds).toBeCloseTo(0.125);
  });

  it('pump 低音：每兩格一個音，高低八度交替', () => {
    const bass = parseTrack(tiny).steps.flatMap((s) => s.filter((e) => e.voice === 'bass').map((e) => e.midi));
    expect(bass).toHaveLength(8);
    expect(bass[1]! - bass[0]!).toBe(12);
    expect(bass[0]! % 12).toBe(0); // C
  });

  it('琶音用和弦內的音', () => {
    const arp = parseTrack(tiny).steps.flatMap((s) => s.filter((e) => e.voice === 'arp').map((e) => e.midi % 12));
    expect(arp).toEqual([0, 4, 7, 0]);
  });

  it('格數不對、記號看不懂時報錯', () => {
    expect(() => parseTrack({ ...tiny, lead: ['C5 - -'] })).toThrow();
    expect(() => parseTrack({ ...tiny, chords: ['C', 'G'] })).toThrow();
    expect(() => parseTrack({ ...tiny, drums: ['x . . . . . . . . . . . . . . .'] })).toThrow();
  });

  it.each(Object.keys(TRACKS) as TrackId[])('曲子 %s 能正確解析', (id) => {
    const def = TRACKS[id];
    const p = parseTrack(def);
    expect(p.steps).toHaveLength(def.lead.length * STEPS_PER_BAR);
    // 每小節第一拍都有低音和大鼓
    for (let bar = 0; bar < def.lead.length; bar++) {
      const voices = p.steps[bar * STEPS_PER_BAR]!.map((e) => e.voice);
      expect(voices).toContain('bass');
      expect(voices).toContain('kick');
    }
    // 旋律音域合理（不會低到聽不見或高到刺耳）
    for (const s of p.steps) {
      for (const e of s) if (e.voice === 'lead') expect(e.midi).toBeGreaterThanOrEqual(60), expect(e.midi).toBeLessThanOrEqual(92);
    }
  });
});

describe('音樂播放器（沒有 Web Audio 的環境）', () => {
  it('記住要播哪一首，不會出錯', () => {
    music.play('boss');
    expect(music.wanted).toBe('boss');
    music.stop();
    expect(music.wanted).toBeNull();
    music.setDucked(true);
    music.setDucked(false);
  });
});
