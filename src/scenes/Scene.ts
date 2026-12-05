/** 場景（標題、遊戲中、結算……）的共同介面。 */
export interface Scene {
  /** 固定步長的邏輯更新。 */
  update(dt: number): void;
  /** 繪圖；alpha 是兩次邏輯更新之間的內插比例（0–1），用來讓高刷新率螢幕更平滑。 */
  render(ctx: CanvasRenderingContext2D, alpha: number): void;
  /** 切到背景（換分頁、手機回桌面）時呼叫，遊戲中場景會進入暫停畫面 */
  pause?(): void;
  /** 除錯資訊（顯示在畫面左下角） */
  debugText?(): string;
}
