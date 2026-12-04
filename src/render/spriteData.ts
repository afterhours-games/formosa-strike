/**
 * 像素圖（暫代素材）。每個字元是一格像素，'.' 是透明。
 * scale 是放大倍率：2 代表每格畫成 2×2 個邏輯像素。
 * 之後換成正式圖片素材時，只要改 sprites.ts 的載入方式，遊戲邏輯不用動。
 */
export type SpriteId = 'player' | 'option' | 'drone' | 'swooper' | 'gunship' | 'carrier';

export interface SpriteDef {
  rows: readonly string[];
  scale: number;
}

export const PALETTE: Readonly<Record<string, string>> = {
  C: '#3ce0ff', // 青（玩家機身）
  D: '#1a8fb0', // 深青
  E: '#2d7fd0', // 藍（玩家機翼）
  B: '#1c3f7c', // 深藍（座艙）
  W: '#f4f1de', // 白
  G: '#8a8fa3', // 金屬灰
  K: '#3b3f52', // 深灰
  R: '#ff4040', // 紅（敵人感測器）
  O: '#ff9a3c', // 橘
  Y: '#ffd23c', // 黃（補給機條紋、僚機）
};

export const SPRITES: Record<SpriteId, SpriteDef> = {
  // 試作一號「藍鵲」
  player: {
    scale: 2,
    rows: [
      '.......C.......',
      '......CWC......',
      '......CBC......',
      '.....CCBCC.....',
      '.....CBBBC.....',
      '.....CCCCC.....',
      '....DCCCCCD....',
      '...EDCCCCCDE...',
      '..EEDCCCCCDEE..',
      '.EEEDCCCCCDEEE.',
      'EEEW.DCCCD.WEEE',
      'EW....CCC....WE',
      '......CCC......',
      '....DD.C.DD....',
      '....D.....D....',
    ],
  },
  // 僚機
  option: {
    scale: 2,
    rows: [
      '..YYY..',
      '.YWWWY.',
      'YWCCCWY',
      'YWCBCWY',
      'YWCCCWY',
      '.YWWWY.',
      '..YYY..',
    ],
  },
  // 小型無人機：直線下降，偶爾瞄準射擊
  drone: {
    scale: 2,
    rows: [
      'G.........G',
      'GG.......GG',
      '.GGKKKKKGG.',
      '..KGGGGGK..',
      '..KGRRRGK..',
      '..KGGRGGK..',
      '.GGKKKKKGG.',
      'GG..K.K..GG',
      'G.........G',
    ],
  },
  // 鐵燕：從側邊俯衝後轉彎離開
  swooper: {
    scale: 2,
    rows: [
      'OO.......OO',
      '.OOO...OOO.',
      '..OOKKKOO..',
      '...KGGGK...',
      '...KGRGK...',
      '....GGG....',
      '....KGK....',
      '.....G.....',
    ],
  },
  // 武裝直升機：停在上方發射扇形彈，一段時間後離開
  gunship: {
    scale: 3,
    rows: [
      '..KKKKKKKKKKK..',
      '.KGGGGGGGGGGGK.',
      'KGGKKGGGGGKKGGK',
      'KGKRRKGGGKRRKGK',
      'KGKRRKGGGKRRKGK',
      'KGGKKGGGGGKKGGK',
      '.KGGGGGRGGGGGK.',
      '..KKGGGRGGGKK..',
      '....KGGRGGK....',
      '.....KGGGK.....',
      '......KOK......',
      '.......O.......',
    ],
  },
  // 補給機：黃黑條紋，打下來會掉道具
  carrier: {
    scale: 2,
    rows: [
      '....KKKKK....',
      '...KYYYYYK...',
      'KKKKYKYKYKKKK',
      'KGGGYYYYYGGGK',
      'KGGGYKYKYGGGK',
      '.KKKYYYYYKKK.',
      '....KYYYK....',
      '....KGRGK....',
      '.....KGK.....',
      '......K......',
    ],
  },
};

/** 圖案在遊戲中的尺寸（邏輯像素）。 */
export function spriteSize(id: SpriteId): { w: number; h: number } {
  const def = SPRITES[id];
  return { w: (def.rows[0]?.length ?? 0) * def.scale, h: def.rows.length * def.scale };
}
