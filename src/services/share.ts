import { t } from '../i18n';

/** 分享用的文字（企畫書 9：結算分享內容） */
export function shareText(score: number, stage: number, difficultyLabel: string): string {
  return t('shareText')
    .replace('{stage}', String(stage))
    .replace('{score}', score.toLocaleString('en-US'))
    .replace('{difficulty}', difficultyLabel);
}

/** 遊戲網址（不含 ?debug 之類的參數） */
export function gameUrl(): string {
  return location.origin + location.pathname;
}

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

/**
 * 支援的瀏覽器用系統分享（Web Share API），不支援時複製到剪貼簿。
 * 必須在玩家點擊之後馬上呼叫（瀏覽器規定）。
 */
export async function shareScore(text: string, url: string): Promise<ShareResult> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ text, url });
      return 'shared';
    } catch (e) {
      // 玩家自己關掉分享視窗
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    return 'copied';
  } catch {
    return 'failed';
  }
}
