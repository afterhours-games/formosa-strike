import { FONT, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { sfx } from '../core/audio';
import { music } from '../core/music';
import type { Game } from '../core/Game';
import type { Difficulty } from '../data/difficulty';
import type { StageDef } from '../data/stages/types';
import { t, type TextKey } from '../i18n';
import { StreetBackground } from '../render/background';
import { hitButton, keyHint, renderMenuButton } from '../render/menu';
import { localScores, recordScore } from '../services/leaderboard';
import { gameUrl, shareScore, shareText, type ShareResult } from '../services/share';
import type { ClearBonus } from '../systems/scoring';
import { GameScene } from './GameScene';
import type { Scene } from './Scene';
import { TitleScene } from './TitleScene';

export interface ResultData {
  stage: StageDef;
  difficulty: Difficulty;
  /** true = 過關，false = Game Over（放棄接關或接關次數用完） */
  cleared: boolean;
  /** 打敵人、撿道具得到的分數（接關後重新計算的那一段） */
  killScore: number;
  /** 過關獎勵；Game Over 時為 null */
  bonus: ClearBonus | null;
  continuesUsed: number;
}

export const DIFFICULTY_LABEL: Record<Difficulty, TextKey> = {
  easy: 'diffEasy',
  normal: 'diffNormal',
  hard: 'diffHard',
};

/** 進入結算畫面後多久才接受操作（避免死亡時連點誤觸） */
const INPUT_DELAY = 1;
const MENU = {
  share: { x: GAME_WIDTH / 2, y: 440, w: 200, h: 40 },
  again: { x: GAME_WIDTH / 2, y: 494, w: 200, h: 40 },
  title: { x: GAME_WIDTH / 2, y: 548, w: 200, h: 40 },
} as const;
const AGAIN_KEYS = ['Enter', 'Space', 'KeyZ'];
const TITLE_KEYS = ['Escape', 'KeyQ'];
const SHARE_KEYS = ['KeyS'];
const SHARE_MESSAGE: Partial<Record<ShareResult, TextKey>> = { copied: 'copied', failed: 'shareFailed' };

/** 結算畫面：分數明細、最高分、分享、再玩一次、回標題 */
export class ResultScene implements Scene {
  readonly total: number;
  readonly best: number;
  readonly newRecord: boolean;
  private time = 0;
  private message: TextKey | null = null;
  private messageTime = 0;
  private readonly bg = new StreetBackground();

  constructor(
    private readonly game: Game,
    readonly data: ResultData,
  ) {
    this.total = data.killScore + (data.bonus?.total ?? 0);
    const prevBest = localScores.best(data.difficulty);
    recordScore(this.total, data.stage.number, data.difficulty);
    this.newRecord = this.total > prevBest;
    this.best = Math.max(prevBest, this.total);
    game.input.buttons = [];
    music.setDucked(false);
    music.play('title');
  }

  update(dt: number): void {
    this.time += dt;
    this.bg.update(dt);
    if (this.messageTime > 0) this.messageTime -= dt;
    const input = this.game.input;
    if (input.wasPressed('KeyM')) sfx.toggleMute();
    if (this.time < INPUT_DELAY) return;

    const tap = input.tap;
    if (input.wasPressed(...SHARE_KEYS) || hitButton(tap, MENU.share)) {
      sfx.play('select');
      this.share();
    } else if (input.wasPressed(...AGAIN_KEYS) || hitButton(tap, MENU.again)) {
      sfx.play('select');
      this.game.setScene(new GameScene(this.game, this.data.stage));
    } else if (input.wasPressed(...TITLE_KEYS) || hitButton(tap, MENU.title)) {
      sfx.play('select');
      this.game.setScene(new TitleScene(this.game));
    }
  }

  private share(): void {
    const { stage, difficulty } = this.data;
    const text = shareText(this.total, stage.number, t(DIFFICULTY_LABEL[difficulty]));
    void shareScore(text, gameUrl()).then((r) => {
      const msg = SHARE_MESSAGE[r];
      if (!msg) return;
      this.message = msg;
      this.messageTime = 2.5;
    });
  }

  render(ctx: CanvasRenderingContext2D, alpha: number): void {
    const { cleared, stage, bonus, killScore, continuesUsed } = this.data;
    this.bg.render(ctx, alpha);
    ctx.fillStyle = 'rgba(11, 13, 26, 0.78)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    const cx = GAME_WIDTH / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = cleared ? '#ffb000' : '#ff3c8e';
    ctx.font = `bold 32px ${FONT}`;
    ctx.fillText(cleared ? t('stageClear') : t('gameOver'), cx, 130);
    ctx.fillStyle = '#8a8fa8';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(`${t('stage')} ${stage.number}  ${t(stage.name)}  ·  ${t(DIFFICULTY_LABEL[this.data.difficulty])}`, cx, 158);

    // 明細：一行一行出現
    let y = 210;
    const rows: [string, number][] = [[t('killScore'), killScore]];
    if (bonus) {
      rows.push([t('hpBonus'), bonus.hp], [t('bombBonus'), bonus.bombs]);
    }
    rows.forEach(([label, value], i) => {
      if (this.time < 0.25 * (i + 1)) return;
      this.row(ctx, label, value.toLocaleString('en-US'), y, '#f4f1de', 15);
      y += 26;
    });
    y += 4;
    ctx.fillStyle = '#3b3f52';
    ctx.fillRect(50, y - 16, GAME_WIDTH - 100, 2);
    y += 14;
    if (this.time >= 0.25 * (rows.length + 1)) {
      this.row(ctx, t('total'), this.total.toLocaleString('en-US'), y, '#ffb000', 20);
      y += 34;
      this.row(ctx, t('best'), this.best.toLocaleString('en-US'), y, '#8a8fa8', 14);
      if (this.newRecord && Math.floor(this.time * 3) % 2 === 0) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#7dff6a';
        ctx.font = `bold 16px ${FONT}`;
        ctx.fillText(t('newRecord'), cx, y + 30);
      }
      if (continuesUsed > 0) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#8a8fa8';
        ctx.font = `12px ${FONT}`;
        ctx.fillText(t('continuesUsed').replace('{n}', String(continuesUsed)), cx, y + 52);
      }
    }

    if (this.time >= INPUT_DELAY) {
      const input = this.game.input;
      const touch = input.touchDevice || input.lastDevice === 'touch';
      renderMenuButton(ctx, MENU.share, t('share') + keyHint(touch, 'S'), '#7dff6a');
      renderMenuButton(ctx, MENU.again, t('playAgain') + keyHint(touch, 'Enter'), '#3ce0ff');
      renderMenuButton(ctx, MENU.title, t('toTitle') + keyHint(touch, 'Esc'), '#ff9a3c');
    }

    if (this.message && this.messageTime > 0) {
      ctx.globalAlpha = Math.min(1, this.messageTime / 0.4);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f4f1de';
      ctx.font = `bold 13px ${FONT}`;
      ctx.fillText(t(this.message), cx, 600);
      ctx.globalAlpha = 1;
    }
  }

  private row(ctx: CanvasRenderingContext2D, label: string, value: string, y: number, color: string, size: number): void {
    ctx.font = `bold ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.fillText(label, 60, y);
    ctx.textAlign = 'right';
    ctx.fillText(value, GAME_WIDTH - 60, y);
  }
}
