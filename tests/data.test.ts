import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../src/data/enemies';
import { STAGE_1 } from '../src/data/stages/stage1';
import { SMALL_WAVES } from '../src/data/waves';
import en from '../src/i18n/en.json';
import zhTW from '../src/i18n/zh-TW.json';
import { PALETTE, SPRITES } from '../src/render/spriteData';

describe('像素圖資料', () => {
  for (const [id, def] of Object.entries(SPRITES)) {
    it(`${id}：每一列一樣寬，而且只用調色盤裡的顏色`, () => {
      const width = def.rows[0]!.length;
      for (const row of def.rows) {
        expect(row.length).toBe(width);
        for (const ch of row) if (ch !== '.') expect(PALETTE[ch], `未知顏色 ${ch}`).toBeDefined();
      }
    });
  }
});

describe('出怪資料', () => {
  it('每一波都只出現已定義的敵人，且從畫面範圍內出場', () => {
    const factories = [...SMALL_WAVES, ...STAGE_1.timeline.flatMap((ev) => (ev.wave ? [ev.wave] : []))];
    for (const factory of factories) {
      for (const order of factory()) {
        expect(ENEMIES[order.enemy]).toBeDefined();
        expect(order.x).toBeGreaterThanOrEqual(0);
        expect(order.x).toBeLessThanOrEqual(360);
      }
    }
  });
});

describe('語系檔', () => {
  it('繁中與英文的 key 一致', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(zhTW).sort());
  });
});
