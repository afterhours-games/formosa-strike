/**
 * localStorage 的薄包裝：自動加上前綴、處理 JSON，並在無痕模式等無法存取時安全失敗。
 */
const PREFIX = 'g-air:';

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function save<T>(key: string, value: T): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // 存不了就算了（例如儲存空間已滿或被瀏覽器封鎖），不影響遊戲進行
  }
}
