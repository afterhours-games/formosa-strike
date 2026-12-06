import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { sfx } from './core/audio';
import { Game } from './core/Game';
import { music } from './core/music';
import { watchOrientation } from './core/orientation';
import { t } from './i18n';
import { TitleScene } from './scenes/TitleScene';

const canvas = document.querySelector<HTMLCanvasElement>('#game');
const rotateHint = document.querySelector<HTMLElement>('#rotate-hint');
if (!canvas || !rotateHint) throw new Error('找不到遊戲畫面元素');

const ctx = canvas.getContext('2d', { alpha: false });
if (!ctx) throw new Error('瀏覽器不支援 Canvas 2D');

const game = new Game(canvas, ctx);
ctx.imageSmoothingEnabled = false;
game.setScene(new TitleScene(game));

declare global {
  interface Window {
    /** 除錯模式下可在主控台操作遊戲，例如 __game.debugStep(60) */
    __game?: Game;
  }
}
if (game.debug) window.__game = game;

// 右鍵之後要當炸彈鍵，先擋掉瀏覽器選單
window.addEventListener('contextmenu', (e) => e.preventDefault());

watchOrientation(rotateHint, (blocked) => game.setHold('landscape', blocked));
sfx.init();
music.init();
game.start();

// PWA：有新版本時顯示提示，讓玩家自己決定何時重新整理（不在遊戲中途強制更新）
const updateSW = registerSW({
  onNeedRefresh() {
    const banner = document.createElement('div');
    banner.id = 'update-banner';
    const label = document.createElement('span');
    label.textContent = t('updateAvailable');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = t('update');
    button.addEventListener('click', () => void updateSW(true));
    banner.append(label, button);
    document.body.append(banner);
  },
});
