import { COLORS, GAME_HEIGHT, GAME_WIDTH } from '../config';
import type { Scene } from './Scene';

interface Star {
  x: number;
  y: number;
  speed: number;
  size: number;
}

/**
 * M0 的暫時場景：捲動星空 + 標題 + FPS，用來確認畫面縮放和遊戲迴圈正常。
 * M1 之後會換成真正的標題與遊戲場景。
 */
export class BootScene implements Scene {
  private stars: Star[] = [];
  private time = 0;
  private fps = 0;
  private frames = 0;
  private fpsTimer = performance.now();
  private tap: { x: number; y: number; life: number } | null = null;

  constructor() {
    for (let i = 0; i < 80; i++) {
      this.stars.push({
        x: Math.random() * GAME_WIDTH,
        y: Math.random() * GAME_HEIGHT,
        speed: 20 + Math.random() * 100,
        size: Math.random() < 0.2 ? 2 : 1,
      });
    }
  }

  update(dt: number): void {
    this.time += dt;
    for (const s of this.stars) {
      s.y += s.speed * dt;
      if (s.y > GAME_HEIGHT) {
        s.y -= GAME_HEIGHT;
        s.x = Math.random() * GAME_WIDTH;
      }
    }
    if (this.tap) {
      this.tap.life -= dt;
      if (this.tap.life <= 0) this.tap = null;
    }
  }

  onPointerDown(x: number, y: number): void {
    this.tap = { x, y, life: 0.5 };
  }

  render(ctx: CanvasRenderingContext2D): void {
    this.countFps();

    ctx.fillStyle = COLORS.background;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    ctx.fillStyle = COLORS.text;
    for (const s of this.stars) {
      ctx.globalAlpha = s.speed / 120;
      ctx.fillRect(Math.floor(s.x), Math.floor(s.y), s.size, s.size);
    }
    ctx.globalAlpha = 1;

    // 標題
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.neon;
    ctx.font = 'bold 32px sans-serif';
    ctx.fillText('福爾摩沙空戰', GAME_WIDTH / 2, 240);
    ctx.fillStyle = COLORS.cyan;
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('FORMOSA STRIKE', GAME_WIDTH / 2, 268);

    // 簡單的戰機剪影（暫代素材）
    const bob = Math.sin(this.time * 3) * 4;
    drawPlaceholderFighter(ctx, GAME_WIDTH / 2, 420 + bob);

    ctx.fillStyle = COLORS.text;
    ctx.font = '12px sans-serif';
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(this.time * 4);
    ctx.fillText('M0 建置完成 — 點擊畫面測試觸控', GAME_WIDTH / 2, 560);
    ctx.globalAlpha = 1;

    // 觸控位置回饋
    if (this.tap) {
      ctx.strokeStyle = COLORS.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.tap.x, this.tap.y, 24 * (1 - this.tap.life * 2) + 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.textAlign = 'left';
    ctx.font = '10px monospace';
    ctx.fillStyle = COLORS.text;
    ctx.fillText(`FPS ${this.fps}`, 6, 14);
  }

  private countFps(): void {
    this.frames++;
    const now = performance.now();
    if (now - this.fpsTimer >= 1000) {
      this.fps = this.frames;
      this.frames = 0;
      this.fpsTimer = now;
    }
  }
}

function drawPlaceholderFighter(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = COLORS.cyan;
  ctx.beginPath();
  ctx.moveTo(x, y - 18);
  ctx.lineTo(x + 16, y + 14);
  ctx.lineTo(x, y + 8);
  ctx.lineTo(x - 16, y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.accent;
  ctx.fillRect(x - 2, y + 10, 4, 6);
}
