import { FONT, GAME_HEIGHT, TICK_SECONDS } from '../config';
import type { Scene } from '../scenes/Scene';
import { Input } from './input';
import { GameLoop } from './loop';
import { quality } from './quality';
import { Viewport } from './viewport';

/**
 * 遊戲本體：持有畫面、輸入、主迴圈，並負責切換場景。
 * 場景透過建構子拿到 Game，用 game.input 讀輸入、game.setScene() 換場景。
 */
export class Game {
  readonly viewport: Viewport;
  readonly input: Input;
  /** 開發模式或網址加上 ?debug 時，顯示 FPS 與物件數量 */
  readonly debug: boolean;

  private scene: Scene | null = null;
  private readonly loop: GameLoop;
  private fps = 0;
  private frames = 0;
  private fpsTimer = performance.now();
  private lastFrame = performance.now();

  constructor(
    canvas: HTMLCanvasElement,
    private readonly ctx: CanvasRenderingContext2D,
  ) {
    this.viewport = new Viewport(canvas);
    this.input = new Input(this.viewport);
    this.debug = import.meta.env.DEV || new URLSearchParams(location.search).has('debug');
    this.loop = new GameLoop({
      update: (dt) => {
        this.scene?.update(dt);
        this.input.endTick();
      },
      render: (alpha) => {
        // 量 FPS 給自動畫質用
        const now = performance.now();
        quality.frame((now - this.lastFrame) / 1000);
        this.lastFrame = now;
        this.render(alpha);
      },
    });
    // 切到背景時讓場景進入暫停畫面，回來後由玩家自己決定何時繼續
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.scene?.pause?.();
    });
  }

  setScene(scene: Scene): void {
    this.scene = scene;
  }

  start(): void {
    this.loop.start();
  }

  /** 加上或解除暫停原因（例如手機橫向） */
  setHold(reason: string, on: boolean): void {
    this.loop.setHold(reason, on);
  }

  /** 除錯用：不靠主迴圈，直接跑 n 次邏輯更新再畫一次（自動化測試在背景分頁時使用） */
  debugStep(ticks: number): void {
    for (let i = 0; i < ticks; i++) {
      this.scene?.update(TICK_SECONDS);
      this.input.endTick();
    }
    this.render(1);
  }

  private render(alpha: number): void {
    this.scene?.render(this.ctx, alpha);
    if (this.debug) this.renderDebug();
  }

  private renderDebug(): void {
    this.frames++;
    const now = performance.now();
    if (now - this.fpsTimer >= 1000) {
      this.fps = this.frames;
      this.frames = 0;
      this.fpsTimer = now;
    }
    const q = quality.setting === 'auto' ? `A:${quality.level}` : quality.level;
    const text = `FPS ${this.fps} Q ${q}  ${this.scene?.debugText?.() ?? ''}`;
    const ctx = this.ctx;
    ctx.font = `9px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, GAME_HEIGHT - 14, ctx.measureText(text).width + 8, 14);
    ctx.fillStyle = '#7dff6a';
    ctx.fillText(text, 4, GAME_HEIGHT - 4);
  }
}
