import { load, save } from '../core/storage';
import type { Difficulty } from '../data/difficulty';

export interface ScoreEntry {
  name: string;
  score: number;
  stage: number;
  difficulty: Difficulty;
  /** ISO 時間字串 */
  date: string;
}

/**
 * 排行榜介面。MVP 用本機實作；v1.0 再加上線上實作（Supabase / Firebase），
 * 遊戲其他地方只依賴這個介面，換實作時不用改。
 */
export interface Leaderboard {
  submit(entry: ScoreEntry): Promise<void>;
  top(difficulty: Difficulty, limit?: number): Promise<ScoreEntry[]>;
}

const MAX_ENTRIES = 10;

export class LocalLeaderboard implements Leaderboard {
  async submit(entry: ScoreEntry): Promise<void> {
    const key = `scores:${entry.difficulty}`;
    const list = load<ScoreEntry[]>(key, []);
    list.push(entry);
    list.sort((a, b) => b.score - a.score);
    save(key, list.slice(0, MAX_ENTRIES));
  }

  async top(difficulty: Difficulty, limit = MAX_ENTRIES): Promise<ScoreEntry[]> {
    return load<ScoreEntry[]>(`scores:${difficulty}`, []).slice(0, limit);
  }

  /** 本機最高分（同步讀取，給標題、結算畫面用） */
  best(difficulty: Difficulty): number {
    return load<ScoreEntry[]>(`scores:${difficulty}`, [])[0]?.score ?? 0;
  }
}

/** 遊戲裡共用的本機排行榜 */
export const localScores = new LocalLeaderboard();

/** 記錄一筆分數（0 分不記） */
export function recordScore(score: number, stage: number, difficulty: Difficulty): void {
  if (score <= 0) return;
  void localScores.submit({ name: '', score, stage, difficulty, date: new Date().toISOString() });
}
