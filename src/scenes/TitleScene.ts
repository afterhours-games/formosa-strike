import { COLORS, FONT, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { sfx } from '../core/audio';
import type { Game } from '../core/Game';
import { t } from '../i18n';
import { StreetBackground } from '../render/background';
import { music } from '../core/music';
import { hitButton, renderMenuButton, toggleLabel } from '../render/menu';
import { drawSprite } from '../render/sprites';
import { localScores } from '../services/leaderboard';
import { GameScene } from './GameScene';
import type { Scene } from './Scene';

/** 右上角的音效、音樂開關 */
const SOUND_BUTTON = { x: GAME_WIDTH - 52, y: 26, w: 88, h: 28 } as const;
const MUSIC_BUTTON = { x: GAME_WIDTH - 146, y: 26, w: 88, h: 28 } as const;
const START_KEYS = ['Enter', 'Space', 'KeyZ'];

/** 標題畫面：點擊開始、本機最高分、音效開關（難度選擇之後再加） */
export class TitleScene implements Scene {
  private time = 0;
  private readonly bg = new StreetBackground();
  private readonly isTouch: boolean;
  /** 目前固定普通難度的最高分 */
  readonly best = localScores.best('normal');

  constructor(private readonly game: Game) {
    this.isTouch = game.input.touchDevice;
    game.input.buttons = [];
    music.setDucked(false);
    music.play('title');
  }

  update(dt: number): void {
    this.time += dt;
    this.bg.update(dt);
    const input = this.game.input;
    if (input.wasPressed('KeyM') || hitButton(input.tap, SOUND_BUTTON)) {
      sfx.toggleMute();
      sfx.play('select');
      return;
    }
    if (hitButton(input.tap, MUSIC_BUTTON)) {
      music.toggleMute();
      sfx.play('select');
      return;
    }
    if (input.tap || input.wasPressed(...START_KEYS)) {
      sfx.play('select');
      this.game.setScene(new GameScene(this.game));
    }
  }

  render(ctx: CanvasRenderingContext2D, alpha: number): void {
    this.bg.render(ctx, alpha);
    ctx.fillStyle = 'rgba(11, 13, 26, 0.55)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    renderMenuButton(ctx, SOUND_BUTTON, toggleLabel('sound', sfx.muted), sfx.muted ? '#8a8fa8' : '#7dff6a', 12);
    renderMenuButton(ctx, MUSIC_BUTTON, toggleLabel('music', music.muted), music.muted ? '#8a8fa8' : '#7dff6a', 12);

    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.neon;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(t('title'), GAME_WIDTH / 2, 200);
    ctx.fillStyle = COLORS.cyan;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(t('subtitle'), GAME_WIDTH / 2, 228);

    // 最高分
    ctx.fillStyle = '#8a8fa8';
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText(`${t('best')}（${t('diffNormal')}）`, GAME_WIDTH / 2, 272);
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 18px monospace';
    ctx.fillText(this.best.toString().padStart(8, '0'), GAME_WIDTH / 2, 294);

    drawSprite(ctx, 'player', GAME_WIDTH / 2, 390 + Math.round(Math.sin(this.time * 3) * 4));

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
