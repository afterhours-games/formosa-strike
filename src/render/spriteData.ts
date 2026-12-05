/**
 * 像素圖（暫代素材）。每個字元是一格像素，'.' 是透明。
 * scale 是放大倍率：2 代表每格畫成 2×2 個邏輯像素。
 * 之後換成正式圖片素材時，只要改 sprites.ts 的載入方式，遊戲邏輯不用動。
 */
export type SpriteId =
  | 'player'
  | 'option'
  | 'drone'
  | 'swooper'
  | 'gunship'
  | 'carrier'
  | 'turret'
  | 'tank'
  | 'scooter'
  | 'foodCart'
  | 'cartGun'
  | 'palanquin'
  | 'lanternGun'
  | 'censer';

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
  // 地面敵人用霧面的軍綠、土色，跟空中敵人的金屬灰區分
  M: '#5d6b3a', // 軍綠
  N: '#3c4526', // 深軍綠
  L: '#9a8458', // 土黃
  // 神轎用的廟宇色：古銅、朱漆
  H: '#a8742a', // 古銅
  Q: '#8a1f2a', // 深朱紅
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

  // ── 地面敵人（跟著背景捲動，不會撞到玩家；砲管另外畫，會轉向玩家） ──

  // 路邊砲台：固定在人行道或屋頂上
  turret: {
    scale: 2,
    rows: [
      '..NNNNNNN..',
      '.NMMMMMMMN.',
      'NMMLLLLLMMN',
      'NMLNNNNNLMN',
      'NMLNKKKNLMN',
      'NMLNKRKNLMN',
      'NMLNKKKNLMN',
      'NMLNNNNNLMN',
      'NMMLLLLLMMN',
      '.NMMMMMMMN.',
      '..NNNNNNN..',
    ],
  },
  // 地面戰車：沿著馬路慢慢開
  tank: {
    scale: 2,
    rows: [
      'KK.........KK',
      'KGNNNNNNNNNGK',
      'KGNMMMMMMMNGK',
      'KKNMLLLLLMNKK',
      'KGNMLNNNLMNGK',
      'KGNMLNRNLMNGK',
      'KKNMLNNNLMNKK',
      'KGNMLLLLLMNGK',
      'KGNMMMMMMMNGK',
      'KKNMMMMMMMNKK',
      'KGNNNNNNNNNGK',
      'KGNMMMMMMMNGK',
      'KKNNNNNNNNNKK',
      'KK.........KK',
    ],
  },
  // 改裝機車：成群在馬路上狂飆，邊騎邊開槍
  scooter: {
    scale: 2,
    rows: [
      '...K...',
      '..KGK..',
      '.LLLLL.',
      'LMMRMML',
      '.LMMML.',
      '..MNM..',
      '..MNM..',
      '.LMMML.',
      '..KGK..',
      '...K...',
    ],
  },

  // ── Boss ──

  // 中 Boss「改造餐車」：紅白條紋遮雨棚的攤車，底下裝了噴射引擎
  foodCart: {
    scale: 3,
    rows: [
      '....KKKKKKKKKKKK....',
      '...KRWRWRWRWRWRWK...',
      '..KRWRWRWRWRWRWRWK..',
      '.KRWRWRWRWRWRWRWRWK.',
      'KKKKKKKKKKKKKKKKKKKK',
      'KGGGGGGGGGGGGGGGGGGK',
      'KGYYYYKGGRRGGKYYYYGK',
      'KGYOOYKGRRRRGKYOOYGK',
      'KGYYYYKGGRRGGKYYYYGK',
      'KGGGGGGGGGGGGGGGGGGK',
      'KKKGGKKKKKKKKKKGGKKK',
      '..KOOK........KOOK..',
      '...OO..........OO...',
    ],
  },
  // 改造餐車兩側的砲台（可破壞部位）
  cartGun: {
    scale: 2,
    rows: [
      '..KKKKK..',
      '.KGGGGGK.',
      'KGKRRRKGK',
      'KGRRWRRGK',
      'KGKRRRKGK',
      '.KGGGGGK.',
      '..KGGGK..',
      '...KGK...',
      '...KGK...',
      '....K....',
    ],
  },
  // 大 Boss「巨型機械神轎」：燕尾翹脊的金頂、朱漆轎身，中間神龕是發光的核心，底下三具噴射引擎
  palanquin: {
    scale: 3,
    rows: [
      '.Y..........YY..........Y.',
      '.YY........YOOY........YY.',
      '..YYYYYYYYYYYYYYYYYYYYYY..',
      '...QQQQQQQQQQQQQQQQQQQQ...',
      '..QRQRQRQRQRQQRQRQRQRQRQ..',
      '.YYYYYYYYYYYYYYYYYYYYYYYY.',
      'YH..KKKKKKKKKKKKKKKKKK..HY',
      '....KQYYYYYYYYYYYYYYQK....',
      '....KQYQQQQKKKKQQQQYQK....',
      '....KQYQQQKRRRRKQQQYQK....',
      '....KQYQQQKRWWRKQQQYQK....',
      '....KQYQQQKRRRRKQQQYQK....',
      'HHHHHHHHHHHHHHHHHHHHHHHHHH',
      '....KQYQQQQKKKKQQQQYQK....',
      '....KQYYYYYYYYYYYYYYQK....',
      '....KKKKKKKKKKKKKKKKKK....',
      '..HHHHHHHHHHHHHHHHHHHHHH..',
      '.....KOOK..KOOK..KOOK.....',
      '......OO....OO....OO......',
    ],
  },
  // 神轎轎槓兩端掛的燈籠砲（可破壞部位）
  lanternGun: {
    scale: 2,
    rows: [
      '....H....',
      '...KKK...',
      '..YYYYY..',
      '.QRRRRRQ.',
      'QRRYRYRRQ',
      'QRRRRRRRQ',
      'QRRYRYRRQ',
      'QRRRRRRRQ',
      '.QRRRRRQ.',
      '..YYYYY..',
      '...KGK...',
      '....K....',
    ],
  },
  // 神轎前方的香爐（可破壞部位）：爐火發射環狀彈
  censer: {
    scale: 2,
    rows: [
      '...W...W...',
      '.....G.....',
      '..HHHHHHH..',
      '.HYYYYYYYH.',
      'HYHHHHHHHYH',
      'HYHOOOOOHYH',
      'HYHHHHHHHYH',
      '.HYYYYYYYH.',
      '..HH...HH..',
      '..K.....K..',
    ],
  },
};

/** 圖案在遊戲中的尺寸（邏輯像素）。 */
export function spriteSize(id: SpriteId): { w: number; h: number } {
  const def = SPRITES[id];
  return { w: (def.rows[0]?.length ?? 0) * def.scale, h: def.rows.length * def.scale };
}
