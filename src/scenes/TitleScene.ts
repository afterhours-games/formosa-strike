import { COLORS, FONT, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { sfx } from '../core/audio';
import type { Game } from '../core/Game';
import { t } from '../i18n';
import { StreetBackground } from '../render/background';
import { drawSprite } from '../render/sprites';
import { GameScene } from './GameScene';
import type { Scene } from './Scene';

/** 暫時的標題畫面（正式標題、難度選擇、設定在 M4 製作） */
export class TitleScene implements Scene {
  private time = 0;
  private readonly bg = new StreetBackground();
  private readonly isTouch: boolean;

  constructor(private readonly game: Game) {
    this.isTouch = game.input.touchDevice;
  }

  update(dt: number): void {
    this.time += dt;
    this.bg.update(dt);
    const input = this.game.input;
    if (input.tap || input.wasPressed('Enter', 'Space', 'KeyZ')) {
      sfx.play('select');
      this.game.setScene(new GameScene(this.game));
    }
  }

  render(ctx: CanvasRenderingContext2D, alpha: number): void {
    this.bg.render(ctx, alpha);
    ctx.fillStyle = 'rgba(11, 13, 26, 0.55)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.neon;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(t('title'), GAME_WIDTH / 2, 220);
    ctx.fillStyle = COLORS.cyan;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(t('subtitle'), GAME_WIDTH / 2, 248);

    drawSprite(ctx, 'player', GAME_WIDTH / 2, 380 + Math.round(Math.sin(this.time * 3) * 4));

    ctx.fillStyle = COLORS.text;
    if (Math.floor(this.time * 2) % 2 === 0) {
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillText(this.isTouch ? t('tapToStart') : t('pressToStart'), GAME_WIDTH / 2, 500);
    }
    ctx.globalAlpha = 0.7;
    ctx.font = `11px ${FONT}`;
    // 提示文字可以用 \n 分成多行
    const hint = this.isTouch ? t('hintTouch') : t('hintDesktop');
    hint.split('\n').forEach((line, i) => ctx.fillText(line, GAME_WIDTH / 2, 540 + i * 16));
    ctx.globalAlpha = 1;
  }
}
