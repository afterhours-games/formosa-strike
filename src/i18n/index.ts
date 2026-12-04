import en from './en.json';
import zhTW from './zh-TW.json';

export type TextKey = keyof typeof zhTW;
export type Lang = 'zh-TW' | 'en';

const TABLES: Record<Lang, Record<TextKey, string>> = { 'zh-TW': zhTW, en };

/** 預設依瀏覽器語言：中文用繁中，其他用英文。（v0.2 加上手動切換） */
let current: Lang = navigator.language.toLowerCase().startsWith('zh') ? 'zh-TW' : 'en';

export function setLang(lang: Lang): void {
  current = lang;
}

/** 取得目前語言的文字 */
export function t(key: TextKey): string {
  return TABLES[current][key];
}
