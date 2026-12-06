import { GAME_HEIGHT, GAME_WIDTH, GROUND_SCROLL_SPEED } from '../config';
import { quality } from '../core/quality';
import { hash01, lerp } from '../core/random';

/**
 * 暫代的台灣街道背景：中間是馬路，兩旁人行道和騎樓店面，掛著直式招牌。
 * 用簡單色塊即時畫出；第 1 關正式美術在 M3 製作。
 * 街景以「段」為單位，每段的樣子由段編號決定，所以每次都一樣。
 */
const SEG = 80; // 每段高度

const ROAD_L = 92;
const ROAD_R = GAME_WIDTH - 92;
const WALK_W = 20; // 人行道寬

const BUILDING_COLORS = ['#22253a', '#2a2440', '#1e2b38', '#2e2838', '#262a2f'] as const;
const SIGN_COLORS = ['#3ce0ff', '#7dff6a', '#ffd23c', '#ff5a3c', '#b78cff', '#f4f1de'] as const;

export class StreetBackground {
  private scroll = 0;
  private prevScroll = 0;

  update(dt: number): void {
    this.prevScroll = this.scroll;
    this.scroll += GROUND_SCROLL_SPEED * dt;
  }

  render(ctx: CanvasRenderingContext2D, alpha: number): void {
    const scroll = Math.round(lerp(this.prevScroll, this.scroll, alpha));

    // 馬路
    ctx.fillStyle = '#2a2d3a';
    ctx.fillRect(ROAD_L, 0, ROAD_R - ROAD_L, GAME_HEIGHT);
    // 人行道
    ctx.fillStyle = '#44475a';
    ctx.fillRect(ROAD_L - WALK_W, 0, WALK_W, GAME_HEIGHT);
    ctx.fillRect(ROAD_R, 0, WALK_W, GAME_HEIGHT);

    // 段編號 n 的畫面 y 座標 = scroll - n * SEG（n 越大越上面）
    const nMin = Math.floor((scroll - GAME_HEIGHT) / SEG);
    const nMax = Math.ceil(scroll / SEG) + 1;
    for (let n = nMin; n <= nMax; n++) {
      this.renderSegment(ctx, n, scroll - n * SEG);
    }
  }

  private renderSegment(ctx: CanvasRenderingContext2D, n: number, y: number): void {
    // 人行道磚縫
    ctx.fillStyle = '#3a3d4e';
    ctx.fillRect(ROAD_L - WALK_W, y, WALK_W, 1);
    ctx.fillRect(ROAD_R, y, WALK_W, 1);
    ctx.fillRect(ROAD_L - WALK_W, y + SEG / 2, WALK_W, 1);
    ctx.fillRect(ROAD_R, y + SEG / 2, WALK_W, 1);

    // 車道線：中間雙黃線，兩側白色虛線
    ctx.fillStyle = '#c9a227';
    ctx.fillRect(GAME_WIDTH / 2 - 3, y, 2, SEG);
    ctx.fillRect(GAME_WIDTH / 2 + 1, y, 2, SEG);
    ctx.fillStyle = '#8d90a0';
    ctx.fillRect(135, y + 10, 2, 30);
    ctx.fillRect(GAME_WIDTH - 137, y + 10, 2, 30);

    this.renderBuilding(ctx, n * 2, 0, y, false);
    this.renderBuilding(ctx, n * 2 + 1, ROAD_R + WALK_W, y, true);
  }

  private renderBuilding(
    ctx: CanvasRenderingContext2D,
    seed: number,
    x: number,
    y: number,
    rightSide: boolean,
  ): void {
    const w = ROAD_L - WALK_W;
    const r = (k: number): number => hash01(seed * 16 + k);

    // 屋頂（從上往下看），段與段之間留 3px 的防火巷
    ctx.fillStyle = BUILDING_COLORS[Math.floor(r(0) * BUILDING_COLORS.length)]!;
    ctx.fillRect(x, y, w, SEG - 3);
    // 低畫質：只畫屋頂和招牌底色
    const detail = quality.profile.detail;

    // 頂樓的冷氣機、水塔
    ctx.fillStyle = '#4a4e63';
    const unitCount = detail ? 1 + Math.floor(r(1) * 3) : 0;
    for (let i = 0; i < unitCount; i++) {
      const ux = x + 6 + Math.floor(r(2 + i) * (w - 30));
      const uy = y + 6 + Math.floor(r(5 + i) * (SEG - 26));
      const big = r(8 + i) < 0.3;
      ctx.fillRect(ux, uy, big ? 14 : 8, big ? 14 : 6);
    }

    // 直式招牌（掛在靠馬路那側）
    if (r(10) < 0.75) {
      const sw = 10;
      const sh = 30 + Math.floor(r(11) * 30);
      const sx = rightSide ? x + 2 : x + w - sw - 2;
      const sy = y + Math.floor(r(12) * (SEG - sh - 3));
      ctx.fillStyle = SIGN_COLORS[Math.floor(r(13) * SIGN_COLORS.length)]!;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(sx, sy, sw, sh);
      ctx.globalAlpha = 1;
      if (!detail) return;
      // 招牌上的「字」
      ctx.fillStyle = '#15172a';
      for (let cy = sy + 3; cy + 6 <= sy + sh - 2; cy += 9) ctx.fillRect(sx + 2, cy, 6, 6);
    }
  }
}
