import type { Viewport } from './viewport';

/** 移動鍵對應的方向 */
const MOVE_KEYS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
};

/** 這些鍵要擋掉瀏覽器預設行為（例如方向鍵捲動頁面） */
const PREVENT_DEFAULT = new Set([...Object.keys(MOVE_KEYS), 'Space']);

export type InputDevice = 'touch' | 'mouse' | 'keyboard';

/** 觸控按鈕（例如炸彈）：圓形範圍，遊戲座標 */
export interface TouchButton {
  id: string;
  x: number;
  y: number;
  r: number;
}

/**
 * 收集鍵盤、滑鼠、觸控輸入，整理成遊戲每個 tick 讀取的狀態。
 *
 * - 觸控：在畫面「任意位置」拖曳，戰機跟著手指的位移相對移動（手指不會擋住戰機）。
 * - 滑鼠：戰機朝游標移動（有最高速度）。
 * - 鍵盤：方向鍵／WASD，Shift 慢速。
 *
 * 單次事件（按下、點擊）會保留到下一個邏輯 tick 結束，避免在高刷新率螢幕上漏掉。
 */
export class Input {
  private readonly down = new Set<string>();
  private readonly pressed = new Set<string>();
  private dragId: number | null = null;
  private lastX = 0;
  private lastY = 0;
  private dragDx = 0;
  private dragDy = 0;

  /** 滑鼠游標位置（遊戲座標）；滑鼠沒在用時為 null */
  mouseTarget: { x: number; y: number } | null = null;
  /** 這個 tick 的點擊位置（遊戲座標） */
  tap: { x: number; y: number } | null = null;
  /** 最近使用的輸入方式 */
  lastDevice: InputDevice = 'keyboard';
  /** 主要操作方式是觸控（手機、平板） */
  readonly touchDevice = window.matchMedia('(pointer: coarse)').matches;
  /**
   * 觸控按鈕。手指按在按鈕上時觸發 wasPressed(按鈕 id)，而且這根手指不會拿來移動戰機。
   * 只對觸控有效，滑鼠點擊不會觸發。
   */
  buttons: TouchButton[] = [];

  constructor(private readonly viewport: Viewport) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    document.documentElement.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') this.mouseTarget = null;
    });
    // 切換視窗時放開所有按鍵，避免「卡鍵」
    window.addEventListener('blur', () => {
      this.down.clear();
      this.dragId = null;
    });
  }

  /** 鍵盤方向（-1、0、1） */
  axis(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    for (const code of this.down) {
      const m = MOVE_KEYS[code];
      if (m) {
        x += m[0];
        y += m[1];
      }
    }
    return { x: Math.sign(x), y: Math.sign(y) };
  }

  isDown(...codes: string[]): boolean {
    return codes.some((c) => this.down.has(c));
  }

  /** 這個 tick 是否剛按下（不含按住重複） */
  wasPressed(...codes: string[]): boolean {
    return codes.some((c) => this.pressed.has(c));
  }

  /** 取出累積的觸控拖曳位移（遊戲座標），取出後歸零 */
  takeDrag(): { dx: number; dy: number } {
    const d = { dx: this.dragDx, dy: this.dragDy };
    this.dragDx = 0;
    this.dragDy = 0;
    return d;
  }

  /** 每個邏輯 tick 結束時呼叫，清除單次事件 */
  endTick(): void {
    this.pressed.clear();
    this.tap = null;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (PREVENT_DEFAULT.has(e.code)) e.preventDefault();
    if (!e.repeat) this.pressed.add(e.code);
    this.down.add(e.code);
    if (MOVE_KEYS[e.code]) {
      // 改用鍵盤時，停止跟隨滑鼠，直到滑鼠再次移動
      this.mouseTarget = null;
      this.lastDevice = 'keyboard';
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.tap = this.viewport.toGame(e.clientX, e.clientY);
    if (e.pointerType === 'mouse') {
      this.lastDevice = 'mouse';
      this.mouseTarget = this.tap;
      if (e.button === 2) this.pressed.add('MouseRight');
      return;
    }
    this.lastDevice = 'touch';
    const p = this.tap;
    const button = this.buttons.find((b) => (p.x - b.x) ** 2 + (p.y - b.y) ** 2 <= b.r * b.r);
    if (button) {
      this.pressed.add(button.id);
      return;
    }
    // 只有第一根手指負責移動，其他手指留給按鈕
    if (this.dragId === null) {
      this.dragId = e.pointerId;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') {
      this.lastDevice = 'mouse';
      this.mouseTarget = this.viewport.toGame(e.clientX, e.clientY);
      return;
    }
    if (e.pointerId !== this.dragId) return;
    const scale = this.viewport.fit.scale;
    this.dragDx += (e.clientX - this.lastX) / scale;
    this.dragDy += (e.clientY - this.lastY) / scale;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.dragId) this.dragId = null;
  };
}
