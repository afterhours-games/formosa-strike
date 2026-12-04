import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import type { Pool } from '../core/pool';
import type { EnemyDef } from '../data/enemies';
import { ITEM, SUB_CYCLE, WEAPON_CYCLE, type ItemKind } from '../data/items';
import { BOMB, MAX_MAIN_LEVEL, MAX_SUB_LEVEL, type MainWeaponId, type SubWeaponId } from '../data/weapons';
import type { Item } from '../entities/item';
import type { Player } from '../entities/player';
import type { TextKey } from '../i18n';

const GRAVITY = 120;

/** 依敵人的掉落表決定掉什麼（不掉時回傳 null） */
export function rollDrop(def: EnemyDef, random: () => number = Math.random): ItemKind | null {
  if (!def.drops || def.drops.length === 0) return null;
  if (random() >= (def.dropChance ?? 0)) return null;
  const total = def.drops.reduce((sum, d) => sum + d.weight, 0);
  let r = random() * total;
  for (const d of def.drops) {
    r -= d.weight;
    if (r < 0) return d.item;
  }
  return def.drops[def.drops.length - 1]!.item;
}

export function spawnItem(pool: Pool<Item>, kind: ItemKind, x: number, y: number): Item {
  const it = pool.spawn();
  it.kind = kind;
  it.x = it.px = Math.min(Math.max(x, ITEM.size / 2), GAME_WIDTH - ITEM.size / 2);
  it.y = it.py = y;
  it.vx = (Math.random() < 0.5 ? -1 : 1) * ITEM.driftSpeed;
  it.vy = -ITEM.popSpeed;
  it.age = 0;
  it.phase = Math.floor(Math.random() * 3);
  return it;
}

/** 道具往上彈一下，之後慢慢往下飄，碰到左右邊緣反彈 */
export function updateItems(pool: Pool<Item>, dt: number): void {
  const half = ITEM.size / 2;
  for (const it of pool.items) {
    it.px = it.x;
    it.py = it.y;
    it.age += dt;
    it.vy = Math.min(ITEM.fallSpeed, it.vy + GRAVITY * dt);
    it.x += it.vx * dt;
    it.y += it.vy * dt;
    if (it.x < half) {
      it.x = half;
      it.vx = Math.abs(it.vx);
    } else if (it.x > GAME_WIDTH - half) {
      it.x = GAME_WIDTH - half;
      it.vx = -Math.abs(it.vx);
    }
    if (it.y - half > GAME_HEIGHT) it.dead = true;
  }
}

/** 武器／副武器道具目前的顏色（其他道具回傳 null） */
export function itemVariant(it: Item): MainWeaponId | SubWeaponId | null {
  const step = Math.floor(it.age / ITEM.cycleSeconds) + it.phase;
  if (it.kind === 'weapon') return WEAPON_CYCLE[step % WEAPON_CYCLE.length]!;
  if (it.kind === 'sub') return SUB_CYCLE[step % SUB_CYCLE.length]!;
  return null;
}

/** 道具快要變色時閃爍提示 */
export function itemAboutToChange(it: Item): boolean {
  if (it.kind !== 'weapon' && it.kind !== 'sub') return false;
  return ITEM.cycleSeconds - (it.age % ITEM.cycleSeconds) < ITEM.warnSeconds;
}

export interface PickupResult {
  /** 提示文字的 key */
  label: TextKey;
  /** 撿到後的等級（武器類才有） */
  level?: number;
  /** 已經滿級時的加分 */
  bonus: number;
  color: string;
}

const NAME: Record<MainWeaponId | SubWeaponId, TextKey> = {
  spread: 'weaponSpread',
  laser: 'weaponLaser',
  homing: 'weaponHoming',
  missile: 'subMissile',
  option: 'subOption',
};

/**
 * 撿到道具（企畫書 4.4、4.5）：
 * - 武器：同色升級；不同色換武器，等級重新從 Lv1 開始
 * - 副武器：同種升級；不同種換副武器，等級重新從 Lv1 開始；第一次撿到為 Lv1
 * - 炸彈、補血：+1；已經滿了就改成加分
 */
export function applyItem(
  p: Player,
  kind: ItemKind,
  variant: MainWeaponId | SubWeaponId | null,
  colors: Record<MainWeaponId | SubWeaponId, string>,
): PickupResult {
  const bonus = ITEM.maxBonus;
  switch (kind) {
    case 'weapon': {
      const w = variant as MainWeaponId;
      if (p.weapon !== w) {
        p.weapon = w;
        p.level = 1;
        return { label: NAME[w], level: p.level, bonus: 0, color: colors[w] };
      }
      if (p.level < MAX_MAIN_LEVEL) {
        p.level++;
        return { label: NAME[w], level: p.level, bonus: 0, color: colors[w] };
      }
      return { label: 'maxPower', bonus, color: colors[w] };
    }
    case 'sub': {
      const s = variant as SubWeaponId;
      if (p.sub !== s) {
        // 第一次撿到或換成不同副武器，都從 Lv1 開始
        p.sub = s;
        p.subLevel = 1;
      } else if (p.subLevel < MAX_SUB_LEVEL) {
        p.subLevel++;
      } else {
        return { label: 'maxPower', bonus, color: colors[s] };
      }
      return { label: NAME[s], level: p.subLevel, bonus: 0, color: colors[s] };
    }
    case 'bomb':
      if (p.bombs < BOMB.max) {
        p.bombs++;
        return { label: 'itemBomb', bonus: 0, color: '#ff5a3c' };
      }
      return { label: 'itemBomb', bonus, color: '#ff5a3c' };
    case 'heal':
      if (p.hp < p.maxHp) {
        p.hp++;
        return { label: 'itemHeal', bonus: 0, color: '#7dff6a' };
      }
      return { label: 'itemHeal', bonus, color: '#7dff6a' };
  }
}
