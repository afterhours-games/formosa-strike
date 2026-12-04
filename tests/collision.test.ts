import { describe, expect, it } from 'vitest';
import { boxesOverlap, circleBoxOverlap } from '../src/systems/collision';

describe('boxesOverlap', () => {
  it('重疊', () => expect(boxesOverlap(0, 0, 10, 10, 8, 0, 10, 10)).toBe(true));
  it('剛好貼邊不算重疊', () => expect(boxesOverlap(0, 0, 10, 10, 10, 0, 10, 10)).toBe(false));
  it('分開', () => expect(boxesOverlap(0, 0, 10, 10, 0, 30, 10, 10)).toBe(false));
});

describe('circleBoxOverlap', () => {
  it('圓心在矩形內', () => expect(circleBoxOverlap(0, 0, 3, 0, 0, 20, 20)).toBe(true));
  it('碰到邊', () => expect(circleBoxOverlap(12, 0, 3, 0, 0, 20, 20)).toBe(true));
  it('靠近角落但沒碰到', () => expect(circleBoxOverlap(12.5, 12.5, 3, 0, 0, 20, 20)).toBe(false));
  it('碰到角落', () => expect(circleBoxOverlap(11.5, 11.5, 3, 0, 0, 20, 20)).toBe(true));
});
