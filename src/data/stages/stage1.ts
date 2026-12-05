import { SMALL_WAVES, column, line, scooters, single, swoop, tank, together, turret, vee, weave } from '../waves';
import type { StageDef } from './types';

const gunship = (x: number) => single('gunship', x);
const carrier = (x: number) => single('carrier', x);

/**
 * 第 1 關：夜市老街（企畫書 5.1、5.3）
 *
 * 開場 0–25 秒 → 前段 25–150 秒 → 中 Boss（2:30）→ 後段 → 大 Boss（關卡時間 275 秒）→ 過關
 * 地面敵人位置：人行道 x≈82／278，屋頂 x≈40／320，車道 x≈115、155、205、245
 * 時間是「關卡時間」：Boss 戰時會暫停。中 Boss 戰一般打 20–40 秒（時限 50 秒），
 * 所以大 Boss 實際約在 5 分鐘左右出現（快的 4:45、拖到時限 5:30）。
 *
 * ⚠ 大 Boss「巨型機械神轎」還沒做，暫時用兩台武裝砲艇代替（標示「Boss 暫代」那一行）。
 */
export const STAGE_1: StageDef = {
  number: 1,
  name: 'stage1Name',
  end: 279,
  sections: [
    { at: 0, name: 'sectionOpening' },
    { at: 25, name: 'sectionFront' },
    { at: 150, name: 'sectionBack' },
    { at: 275, name: 'sectionFinal' },
  ],
  timeline: [
    // ── 開場：敵人少，熟悉操作 ──
    { at: 2, wave: line() },
    { at: 5, wave: column(120) },
    { at: 7, wave: column(240) },
    { at: 10, wave: carrier(180) },
    { at: 13, wave: vee(180) },
    { at: 16, wave: turret(82) },
    { at: 17, wave: weave(140) },
    { at: 21, wave: line() },
    { at: 23, wave: scooters(205) },

    // ── 前段 ──
    { at: 25, wave: swoop(1) },
    { at: 27, wave: vee(110) },
    { at: 30, wave: vee(250) },
    { at: 33, wave: gunship(180) },
    { at: 36, wave: together(turret(82), turret(278)) },
    { at: 41, wave: carrier(90) },
    { at: 45, wave: tank(155) },
    { at: 48, wave: swoop(-1) },
    { at: 51, wave: together(column(80), column(280)) },
    { at: 54, wave: scooters(115) },
    { at: 59, wave: line() },
    { at: 62, wave: weave(180) },
    { at: 64, wave: tank(245) },
    { at: 66, wave: together(swoop(1), swoop(-1)) },
    { at: 71, wave: gunship(100) },
    { at: 74, wave: vee(260) },
    { at: 77, wave: together(turret(40), turret(320)) },
    { at: 82, wave: carrier(270) },
    { at: 87, wave: together(tank(115), tank(245)) },
    { at: 91, wave: together(weave(110), weave(250)) },
    { at: 97, wave: swoop(1) },
    { at: 101, wave: scooters(245) },
    { at: 105, wave: gunship(260) },
    { at: 109, wave: line() },
    { at: 112, wave: carrier(180) },
    { at: 115, wave: together(vee(100), vee(260)) },
    { at: 119, wave: together(turret(82), turret(278)) },
    { at: 124, wave: swoop(-1) },
    { at: 130, wave: together(column(60), column(180), column(300)) },
    { at: 134, wave: tank(180) },
    { at: 137, wave: together(swoop(1), swoop(-1)) },
    { at: 145, wave: carrier(180) },

    // ── 中 Boss ──
    { at: 150, boss: 'foodCart' }, // 改造餐車

    // ── 後段：難度上升 ──
    { at: 153, wave: line() },
    { at: 155, wave: together(turret(82), turret(278)) },
    { at: 157, wave: together(swoop(1), swoop(-1)) },
    { at: 161, wave: vee(180) },
    { at: 166, wave: gunship(120) },
    { at: 168, wave: scooters(155) },
    { at: 171, wave: together(weave(100), weave(260)) },
    { at: 176, wave: carrier(100) },
    { at: 179, wave: together(tank(115), tank(245)) },
    { at: 181, wave: together(vee(90), vee(270)) },
    { at: 186, wave: gunship(240) },
    { at: 192, wave: together(column(60), column(300)) },
    { at: 194, wave: together(turret(40), turret(320)) },
    { at: 197, wave: together(swoop(1), swoop(-1)) },
    { at: 202, wave: line() },
    { at: 206, wave: carrier(260) },
    { at: 207, wave: scooters(205) },
    { at: 209, wave: gunship(180) },
    { at: 213, wave: tank(155) },
    { at: 216, wave: together(column(90), column(270)) },
    { at: 221, wave: together(swoop(1), swoop(-1)) },
    { at: 225, wave: together(turret(82), turret(278), tank(205)) },
    { at: 228, wave: gunship(100) },
    { at: 235, wave: line() },
    { at: 239, wave: scooters(115) },
    { at: 240, wave: together(vee(100), vee(260)) },
    { at: 245, wave: carrier(180) },
    { at: 251, wave: gunship(260) },
    { at: 254, wave: together(tank(115), tank(245)) },
    { at: 258, wave: together(weave(120), weave(240)) },
    { at: 263, wave: together(swoop(1), swoop(-1)) },
    { at: 266, wave: together(turret(40), turret(320)) },
    { at: 270, wave: carrier(180) },

    // ── 大 Boss ──
    { at: 275, wave: together(gunship(110), gunship(250)), hold: true }, // Boss 暫代：巨型機械神轎
  ],
  // 隨機池：越後面間隔越短
  random: [
    { from: 36, to: 58, every: [2.6, 3.6], waves: SMALL_WAVES },
    { from: 78, to: 103, every: [2.4, 3.4], waves: SMALL_WAVES },
    { from: 120, to: 142, every: [2.2, 3.0], waves: SMALL_WAVES },
    { from: 159, to: 192, every: [2.0, 2.8], waves: SMALL_WAVES },
    { from: 193, to: 226, every: [1.8, 2.6], waves: SMALL_WAVES },
    { from: 231, to: 265, every: [1.6, 2.4], waves: SMALL_WAVES },
  ],
};
