/**
 * 背景音樂（企畫書 6.3）：原創的 chiptune 曲子，用 Web Audio 即時合成，不需要音檔。
 *
 * 寫法（一小節 16 格，每格是 16 分音符）：
 * - lead：主旋律，每小節一個字串，16 個記號用空白隔開
 *   - 音名（C4、F#5、Bb3…）＝ 在這格發出新的音
 *   - `-` ＝ 延長前一個音
 *   - `.` ＝ 休止
 * - chords：每小節的和弦（C、Am、F#m…），低音和琶音照和弦自動產生
 * - drums：鼓的節奏，每小節一個字串；k＝大鼓、s＝小鼓、h＝腳踏鈸、. ＝ 不打。小節數比旋律少時重複使用
 */
export type TrackId = 'title' | 'stage1' | 'boss';

export interface TrackDef {
  bpm: number;
  chords: readonly string[];
  lead: readonly string[];
  /** pump：八分音符高低八度交替；drive：十六分音符連打；half：二分音符 */
  bass: 'pump' | 'drive' | 'half';
  /** 琶音每幾格一個音（0 ＝ 不要琶音） */
  arp: 0 | 2 | 4;
  drums: readonly string[];
}

const repeat = <T>(item: T, n: number): T[] => Array.from({ length: n }, () => item);

const STAGE_BEAT = 'k . h . s . h . k k h . s . h h';
const STAGE_FILL = 'k . h . s . h . k . s . s s s s';
const BOSS_BEAT = 'k . h k s . h . k . h k s . h s';
const BOSS_FILL = 'k . h k s . h . s s . s s s s s';

export const TRACKS: Record<TrackId, TrackDef> = {
  // 標題：慢一點、明亮的大調
  title: {
    bpm: 118,
    chords: ['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'],
    lead: [
      'A4 - - - C5 - - - F5 - - - E5 - - -',
      'D5 - - - - - - - B4 - - - G4 - - -',
      'G4 - - - B4 - - - E5 - - - D5 - - -',
      'C5 - - - - - - - - - - - . . . .',
      'A4 - - - C5 - - - F5 - - - A5 - - -',
      'G5 - - - F5 - - - D5 - - - B4 - - -',
      'C5 - - - E5 - - - G5 - - - E5 - - -',
      'C5 - - - - - - - - - - - . . . .',
    ],
    bass: 'half',
    arp: 2,
    drums: ['k . . . h . . . s . . . h . . .'],
  },

  // 第 1 關：夜市老街，輕快的小調
  stage1: {
    bpm: 150,
    chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'E', 'F', 'G', 'Em', 'Am', 'F', 'G', 'Am', 'E'],
    lead: [
      'A4 - C5 - E5 - - - D5 - C5 - B4 - C5 -',
      'A4 - - - F4 - A4 - C5 - - - A4 - - -',
      'G4 - C5 - E5 - G5 - - - E5 - D5 - C5 -',
      'D5 - - - B4 - G4 - B4 - D5 - - - . .',
      'A4 - C5 - E5 - - - A5 - G5 - E5 - D5 -',
      'C5 - - - A4 - C5 - F5 - E5 - D5 - C5 -',
      'D5 - - - B4 - D5 - G5 - - - F5 - D5 -',
      'E5 - - - - - - - G#4 - B4 - E5 - . .',
      'F5 - - - E5 - C5 - A4 - C5 - F5 - G5 -',
      'G5 - - - F5 - D5 - B4 - D5 - G5 - A5 -',
      'B5 - - - G5 - E5 - B4 - E5 - G5 - B5 -',
      'A5 - - - - - E5 - C5 - E5 - A5 - - -',
      'C6 - - - A5 - F5 - C5 - F5 - A5 - C6 -',
      'B5 - - - G5 - D5 - B4 - D5 - G5 - B5 -',
      'A5 - G5 - E5 - C5 - E5 - G5 - A5 - C6 -',
      'B5 - - - - - - - G#5 - - - E5 - . .',
    ],
    bass: 'pump',
    arp: 4,
    drums: [...repeat(STAGE_BEAT, 7), STAGE_FILL],
  },

  // Boss 戰：更快、更緊張
  boss: {
    bpm: 168,
    chords: ['Em', 'Em', 'C', 'D', 'Em', 'Em', 'C', 'B'],
    lead: [
      'E5 - - - B4 - E5 - G5 - - - F#5 - E5 -',
      'D5 - E5 - - - B4 - - - G4 - A4 - B4 -',
      'C5 - - - E5 - G5 - C6 - - - B5 - G5 -',
      'A5 - - - F#5 - D5 - A4 - - - D5 - F#5 -',
      'G5 - F#5 - E5 - B4 - E5 - F#5 - G5 - B5 -',
      'A5 - G5 - F#5 - E5 - D5 - E5 - - - - -',
      'E5 - G5 - C6 - G5 - E5 - G5 - C6 - E6 -',
      'D#6 - - - B5 - F#5 - D#5 - F#5 - B5 - - -',
    ],
    bass: 'drive',
    arp: 2,
    drums: [...repeat(BOSS_BEAT, 3), BOSS_FILL],
  },
};
