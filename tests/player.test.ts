import { describe, expect, it } from 'vitest';
import { movePlayer, PLAYER_HITBOX, type MoveIntent } from '../src/entities/player';

const DT = 1 / 60;
const BOUNDS = { minX: 15, maxX: 345, minY: 40, maxY: 619 };
const TUNING = { speed: 240, slowSpeed: 120, mouseMaxSpeed: 600, touchSensitivity: 1 };
const idle: MoveIntent = { dragDx: 0, dragDy: 0, axisX: 0, axisY: 0, slow: false, target: null };

function move(from: { x: number; y: number }, intent: Partial<MoveIntent>): { x: number; y: number } {
  const pos = { ...from };
  movePlayer(pos, { ...idle, ...intent }, DT, BOUNDS, TUNING);
  return pos;
}

describe('movePlayer', () => {
  it('觸控拖曳：手指移動多少，戰機就移動多少', () => {
    expect(move({ x: 100, y: 300 }, { dragDx: 12, dragDy: -8 })).toEqual({ x: 112, y: 292 });
  });

  it('鍵盤：斜向移動不會比直向快', () => {
    const straight = move({ x: 100, y: 300 }, { axisX: 1 });
    const diagonal = move({ x: 100, y: 300 }, { axisX: 1, axisY: 1 });
    expect(straight.x - 100).toBeCloseTo(4);
    expect(Math.hypot(diagonal.x - 100, diagonal.y - 300)).toBeCloseTo(4);
  });

  it('鍵盤：Shift 慢速', () => {
    expect(move({ x: 100, y: 300 }, { axisX: 1, slow: true }).x - 100).toBeCloseTo(2);
  });

  it('滑鼠：靠近游標時直接到位，遠時以最高速度前進', () => {
    expect(move({ x: 100, y: 300 }, { target: { x: 105, y: 300 } })).toEqual({ x: 105, y: 300 });
    expect(move({ x: 100, y: 300 }, { target: { x: 300, y: 300 } }).x).toBeCloseTo(110);
  });

  it('同時有鍵盤和滑鼠時以鍵盤為準', () => {
    const pos = move({ x: 100, y: 300 }, { axisX: -1, target: { x: 300, y: 300 } });
    expect(pos.x).toBeLessThan(100);
  });

  it('不會移出畫面', () => {
    expect(move({ x: 20, y: 45 }, { dragDx: -50, dragDy: -50 })).toEqual({ x: 15, y: 40 });
    expect(move({ x: 340, y: 610 }, { dragDx: 50, dragDy: 50 })).toEqual({ x: 345, y: 619 });
  });

  it('判定框是機體的 80%', () => {
    expect(PLAYER_HITBOX).toEqual({ w: 24, h: 24 });
  });
});
