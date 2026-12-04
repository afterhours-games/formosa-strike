import { GAME_HEIGHT, GAME_WIDTH } from '../config';

export interface ViewportFit {
  /** 遊戲畫面在螢幕上的 CSS 寬高與位置（px）。 */
  width: number;
  height: number;
  left: number;
  top: number;
  /** 邏輯座標 → CSS 像素的縮放倍率。 */
  scale: number;
}

/**
 * 把 9:16 的遊戲畫面等比塞進可用空間，多出來的部分留黑邊。
 * 純函式，方便測試。
 */
export function fitViewport(availableWidth: number, availableHeight: number): ViewportFit {
  const scale = Math.min(availableWidth / GAME_WIDTH, availableHeight / GAME_HEIGHT);
  const width = Math.floor(GAME_WIDTH * scale);
  const height = Math.floor(GAME_HEIGHT * scale);
  return {
    width,
    height,
    left: Math.floor((availableWidth - width) / 2),
    top: Math.floor((availableHeight - height) / 2),
    scale,
  };
}

/**
 * 管理 canvas 的尺寸。
 * canvas 內部解析度固定為 360×640，用 CSS 放大並保持像素清晰（像素風）。
 */
export class Viewport {
  fit: ViewportFit = fitViewport(GAME_WIDTH, GAME_HEIGHT);

  constructor(private readonly canvas: HTMLCanvasElement) {
    canvas.width = GAME_WIDTH;
    canvas.height = GAME_HEIGHT;
    const onResize = (): void => this.resize();
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    this.resize();
  }

  resize(): void {
    const vw = window.visualViewport?.width ?? window.innerWidth;
    const vh = window.visualViewport?.height ?? window.innerHeight;
    this.fit = fitViewport(vw, vh);
    const s = this.canvas.style;
    s.width = `${this.fit.width}px`;
    s.height = `${this.fit.height}px`;
    s.left = `${this.fit.left}px`;
    s.top = `${this.fit.top}px`;
  }

  /** 把螢幕座標（例如觸控位置）轉成遊戲邏輯座標。 */
  toGame(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * GAME_WIDTH,
      y: ((clientY - rect.top) / rect.height) * GAME_HEIGHT,
    };
  }
}
