import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { GameLoop } from './core/loop';
import { watchOrientation } from './core/orientation';
import { Viewport } from './core/viewport';
import { BootScene } from './scenes/BootScene';
import type { Scene } from './scenes/Scene';

const canvas = document.querySelector<HTMLCanvasElement>('#game');
const rotateHint = document.querySelector<HTMLElement>('#rotate-hint');
if (!canvas || !rotateHint) throw new Error('找不到遊戲畫面元素');

const ctx = canvas.getContext('2d', { alpha: false });
if (!ctx) throw new Error('瀏覽器不支援 Canvas 2D');
ctx.imageSmoothingEnabled = false;

const viewport = new Viewport(canvas);
const scene: Scene = new BootScene();

const loop = new GameLoop({
  update: (dt) => scene.update(dt),
  render: (alpha) => scene.render(ctx, alpha),
});

canvas.addEventListener('pointerdown', (e) => {
  const p = viewport.toGame(e.clientX, e.clientY);
  scene.onPointerDown?.(p.x, p.y);
});
// 右鍵之後要當炸彈鍵，先擋掉瀏覽器選單
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

watchOrientation(rotateHint, (blocked) => loop.setHold('landscape', blocked));
loop.start();

// PWA：有新版本時顯示提示，讓玩家自己決定何時重新整理（不在遊戲中途強制更新）
const updateSW = registerSW({
  onNeedRefresh() {
    const banner = document.createElement('div');
    banner.id = 'update-banner';
    banner.innerHTML = '<span>有新版本</span><button type="button">更新</button>';
    banner.querySelector('button')?.addEventListener('click', () => void updateSW(true));
    document.body.append(banner);
  },
});
