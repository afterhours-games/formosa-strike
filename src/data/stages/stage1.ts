import { SMALL_WAVES, column, line, scooters, single, swoop, tank, together, turret, vee, weave } from '../waves';
import type { StageDef } from './types';

const gunship = (x: number) => single('gunship', x);
const carrier = (x: number) => single('carrier', x);

/**
 * 第 1 關：夜市老街（企畫書 5.1、5.3）
 *
 * 開場 0–30 秒 → 前段 30–180 秒 → 中 Boss → 後段 → 大 Boss → 過關
 * 地面敵人位置：人行道 x≈82／278，屋頂 x≈40／320，車道 x≈115、155、205、245
 * 時間是「關卡時間」：Boss 戰時會暫停，所以實際遊玩約 5.5–6 分鐘。
 *
 * ⚠ 大 Boss「巨型機械神轎」還沒做，暫時用兩台武裝砲艇代替（標示「Boss 暫代」那一行）。
 */
export const STAGE_1: StageDef = {
  number: 1,
  name: 'stage1Name',
  end: 330,
  sections: [
    { at: 0, name: 'sectionOpening' },
    { at: 30, name: 'sectionFront' },
    { at: 182, name: 'sectionBack' },
    { at: 326, name: 'sectionFinal' },
  ],
  timeline: [
    // ── 開場：敵人少，熟悉操作 ──
    { at: 2, wave: line() },
    { at: 6, wave: column(120) },
    { at: 9, wave: column(240) },
    { at: 12, wave: carrier(180) },
    { at: 16, wave: vee(180) },
    { at: 19, wave: turret(82) },
    { at: 21, wave: weave(140) },
    { at: 26, wave: line() },
    { at: 28, wave: scooters(205) },

    // ── 前段 ──
    { at: 30, wave: swoop(1) },
    { at: 33, wave: vee(110) },
    { at: 36, wave: vee(250) },
    { at: 40, wave: gunship(180) },
    { at: 44, wave: together(turret(82), turret(278)) },
    { at: 50, wave: carrier(90) },
    { at: 54, wave: tank(155) },
    { at: 58, wave: swoop(-1) },
    { at: 62, wave: together(column(80), column(280)) },
    { at: 66, wave: scooters(115) },
    { at: 72, wave: line() },
    { at: 75, wave: weave(180) },
    { at: 78, wave: tank(245) },
    { at: 80, wave: together(swoop(1), swoop(-1)) },
    { at: 86, wave: gunship(100) },
    { at: 90, wave: vee(260) },
    { at: 94, wave: together(turret(40), turret(320)) },
    { at: 100, wave: carrier(270) },
    { at: 106, wave: together(tank(115), tank(245)) },
    { at: 110, wave: together(weave(110), weave(250)) },
    { at: 118, wave: swoop(1) },
    { at: 122, wave: scooters(245) },
    { at: 128, wave: gunship(260) },
    { at: 132, wave: line() },
    { at: 136, wave: carrier(180) },
    { at: 140, wave: together(vee(100), vee(260)) },
    { at: 144, wave: together(turret(82), turret(278)) },
    { at: 150, wave: swoop(-1) },
    { at: 158, wave: together(column(60), column(180), column(300)) },
    { at: 162, wave: tank(180) },
    { at: 166, wave: together(swoop(1), swoop(-1)) },
    { at: 176, wave: carrier(180) },

    // ── 中 Boss ──
    { at: 182, boss: 'foodCart' }, // 改造餐車

    // ── 後段：難度上升 ──
    { at: 186, wave: line() },
    { at: 188, wave: together(turret(82), turret(278)) },
    { at: 190, wave: together(swoop(1), swoop(-1)) },
    { at: 195, wave: vee(180) },
    { at: 200, wave: gunship(120) },
    { at: 203, wave: scooters(155) },
    { at: 206, wave: together(weave(100), weave(260)) },
    { at: 212, wave: carrier(100) },
    { at: 215, wave: together(tank(115), tank(245)) },
    { at: 218, wave: together(vee(90), vee(270)) },
    { at: 224, wave: gunship(240) },
    { at: 230, wave: together(column(60), column(300)) },
    { at: 233, wave: together(turret(40), turret(320)) },
    { at: 236, wave: together(swoop(1), swoop(-1)) },
    { at: 242, wave: line() },
    { at: 246, wave: carrier(260) },
    { at: 248, wave: scooters(205) },
    { at: 250, wave: gunship(180) },
    { at: 255, wave: tank(155) },
    { at: 258, wave: together(column(90), column(270)) },
    { at: 264, wave: together(swoop(1), swoop(-1)) },
    { at: 268, wave: together(turret(82), turret(278), tank(205)) },
    { at: 272, wave: gunship(100) },
    { at: 280, wave: line() },
    { at: 284, wave: scooters(115) },
    { at: 286, wave: together(vee(100), vee(260)) },
    { at: 292, wave: carrier(180) },
    { at: 298, wave: gunship(260) },
    { at: 302, wave: together(tank(115), tank(245)) },
    { at: 306, wave: together(weave(120), weave(240)) },
    { at: 312, wave: together(swoop(1), swoop(-1)) },
    { at: 316, wave: together(turret(40), turret(320)) },
    { at: 320, wave: carrier(180) },

    // ── 大 Boss ──
    { at: 326, wave: together(gunship(110), gunship(250)), hold: true }, // Boss 暫代：巨型機械神轎
  ],
  // 隨機池：越後面間隔越短
  random: [
    { from: 44, to: 70, every: [2.6, 3.6], waves: SMALL_WAVES },
    { from: 95, to: 125, every: [2.4, 3.4], waves: SMALL_WAVES },
    { from: 145, to: 172, every: [2.2, 3.0], waves: SMALL_WAVES },
    { from: 192, to: 230, every: [2.0, 2.8], waves: SMALL_WAVES },
    { from: 232, to: 270, every: [1.8, 2.6], waves: SMALL_WAVES },
    { from: 275, to: 315, every: [1.6, 2.4], waves: SMALL_WAVES },
  ],
};
