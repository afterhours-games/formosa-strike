import { PLAYER } from '../data/player';
import { CLEAR_BONUS, CONTINUE } from '../data/scoring';
import { BOMB } from '../data/weapons';
import type { Player } from '../entities/player';

export interface ClearBonus {
  hp: number;
  bombs: number;
  total: number;
}

/** 過關獎勵：剩餘血量、炸彈 */
export function clearBonus(p: Pick<Player, 'hp' | 'bombs'>): ClearBonus {
  const hp = p.hp * CLEAR_BONUS.perHp;
  const bombs = p.bombs * CLEAR_BONUS.perBomb;
  return { hp, bombs, total: hp + bombs };
}

/**
 * 接關（企畫書 4.3）：血量全滿、主武器降一級、炸彈補回開場數量，回到出生位置並短暫無敵。
 * 分數歸零由呼叫端處理。
 */
export function applyContinue(p: Player): void {
  p.alive = true;
  p.hp = p.maxHp;
  p.level = Math.max(1, p.level - 1);
  p.bombs = Math.max(p.bombs, BOMB.start);
  p.x = p.px = PLAYER.startX;
  p.y = p.py = PLAYER.startY;
  p.invuln = CONTINUE.invulnSeconds;
}
