/** 場景（標題、遊戲中、結算……）的共同介面。 */
export interface Scene {
  /** 固定步長的邏輯更新。 */
  update(dt: number): void;
  /** 繪圖；alpha 是兩次邏輯更新之間的內插比例。 */
  render(ctx: CanvasRenderingContext2D, alpha: number): void;
  /** 指標（手指或滑鼠）按下，座標為遊戲邏輯座標。 */
  onPointerDown?(x: number, y: number): void;
}
