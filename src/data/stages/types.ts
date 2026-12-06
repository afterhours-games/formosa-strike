import type { TextKey } from '../../i18n';
import type { BossId } from '../bosses';
import type { TrackId } from '../music';
import type { WaveFactory } from '../waves';

/** 時間軸上的一個固定事件 */
export interface StageEvent {
  /** 關卡時間（秒）。Boss 戰時關卡時間會暫停，所以 Boss 之後的事件會順延 */
  at: number;
  /** 一般編隊 */
  wave?: WaveFactory;
  /** Boss：出場後時間軸自動暫停，直到 Boss 被擊破或撤退 */
  boss?: BossId;
  /**
   * Boss 用：出完這波後暫停時間軸，等場上的大型敵人（big）都被擊落或離開才繼續。
   * 暫停期間隨機池也不出怪。
   */
  hold?: boolean;
}

/** 隨機池：在 from–to 這段關卡時間內，每隔 every 秒從 waves 抽一組小編隊 */
export interface RandomWindow {
  from: number;
  to: number;
  every: readonly [min: number, max: number];
  waves: readonly WaveFactory[];
}

/** 關卡的段落（進度條上顯示「目前在哪一段」） */
export interface StageSection {
  /** 從關卡時間幾秒開始 */
  at: number;
  name: TextKey;
}

export interface StageDef {
  /** 第幾關（畫面上顯示 STAGE n） */
  number: number;
  /** 關卡名稱的語系 key */
  name: TextKey;
  /** 固定時間軸（依 at 由小到大排列） */
  timeline: readonly StageEvent[];
  /** 段落（依 at 由小到大排列，第一段 at 為 0） */
  sections: readonly StageSection[];
  /** 時間軸主軸之間的空檔，用隨機池補上小編隊 */
  random: readonly RandomWindow[];
  /** 關卡時間到這裡、而且場上敵人都清空後就過關 */
  end: number;
  /** 背景音樂（Boss 戰時換成 Boss 曲）；沒寫就用第 1 關的曲子 */
  music?: TrackId;
}
