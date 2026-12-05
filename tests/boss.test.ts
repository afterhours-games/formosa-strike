import { describe, expect, it } from 'vitest';
import type { Game } from '../src/core/Game';
import { BOSSES, type BossDef } from '../src/data/bosses';
import type { StageDef } from '../src/data/stages/types';
import { createEnemy, setupEnemy, type Enemy } from '../src/entities/enemy';
import { GameScene } from '../src/scenes/GameScene';
import { BossSystem } from '../src/systems/boss';
import type { AIContext } from '../src/systems/enemyAI';
import { SPRITES } from '../src/render/spriteData';

const DT = 1 / 60;
const CART = BOSSES.foodCart;

function setup(def: BossDef = CART) {
  const pieces: Enemy[] = [];
  const events: string[] = [];
  const shots: number[] = [];
  const system = new BossSystem({
    spawnPiece: (d, x) => {
      const e = createEnemy();
      setupEnemy(e, d, { x });
      e.dead = false;
      pieces.push(e);
      return e;
    },
    explode: () => events.push('explode'),
    phaseChanged: () => events.push('phase'),
    escaped: () => events.push('escaped'),
  });
  const c: AIContext = {
    playerX: 180,
    playerY: 560,
    playerAlive: true,
    bulletSpeedMul: 1,
    fireRateMul: 1,
    fire: (_x, _y, angle) => shots.push(angle),
  };
  const boss = system.spawn(def);
  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) system.update(DT, c);
  };
  return { system, boss, pieces, events, shots, run };
}

/** 讓 Boss 進場完畢 */
const enter = (run: (s: number) => void) => run(6);

describe('Boss 系統', () => {
  it('核心加上每個部位都是敵人物件，部位黏在核心旁邊', () => {
    const { boss, pieces, run } = setup();
    expect(pieces).toHaveLength(1 + CART.parts.length);
    enter(run);
    for (const p of boss.parts) {
      expect(p.enemy.x - boss.core.x).toBeCloseTo(p.def.offsetX);
      expect(p.enemy.y - boss.core.y).toBeCloseTo(p.def.offsetY);
    }
  });

  it('進場時無敵，到定點後開始戰鬥並開火', () => {
    const { system, boss, shots, run } = setup();
    expect(boss.state).toBe('enter');
    expect(system.canDamage(boss.core)).toBe(false);
    expect(shots).toHaveLength(0);
    enter(run);
    expect(boss.state).toBe('fight');
    expect(system.canDamage(boss.core)).toBe(true);
    run(3);
    expect(shots.length).toBeGreaterThan(0);
  });

  it('血量剩一半進入第二階段，開始放環狀彈', () => {
    const { boss, events, shots, run } = setup();
    enter(run);
    boss.core.hp = CART.hp * 0.4;
    run(DT);
    expect(boss.phase).toBe(1);
    expect(events).toContain('phase');
    shots.length = 0;
    run(3);
    const ring = CART.phases[1]!.attacks.find((a) => a.pattern === 'ring')!;
    expect(shots.length).toBeGreaterThanOrEqual(ring.count);
  });

  it('部位被打掉後，那個部位的攻擊就停了', () => {
    const { system, boss, shots, run } = setup({
      ...CART,
      phases: [{ hpBelow: 1, sway: 0, swaySpeed: 0, attacks: [{ from: 0, pattern: 'aimed', interval: 0.5, count: 1, spread: 0, speed: 100 }] }],
    });
    enter(run);
    boss.parts[0]!.enemy.dead = true;
    system.pieceDestroyed(boss.parts[0]!.enemy);
    expect(boss.parts[0]!.broken).toBe(true);
    shots.length = 0;
    run(3);
    expect(shots).toHaveLength(0);
  });

  it('時間到就撤退：飛出畫面後結束，結果是 escaped', () => {
    const { system, boss, events, run } = setup();
    enter(run);
    run(CART.timeLimit + 0.1);
    expect(boss.state).toBe('leave');
    expect(system.canDamage(boss.core)).toBe(false);
    // 模擬敵人 AI：飛出畫面上方就標成 dead
    for (let i = 0; i < 600 && system.boss; i++) {
      run(DT);
      if (boss.core.y + boss.core.h / 2 < -10) boss.core.dead = true;
    }
    expect(system.boss).toBeNull();
    expect(system.lastResult).toBe('escaped');
    expect(events).toContain('escaped');
    expect(boss.parts.every((p) => p.enemy.dead)).toBe(true);
  });

  it('核心被擊破：剩下的部位一起爆炸，結果是 defeated', () => {
    const { system, boss, events, run } = setup();
    enter(run);
    boss.core.dead = true;
    system.pieceDestroyed(boss.core);
    expect(system.lastResult).toBe('defeated');
    expect(events.filter((e) => e === 'explode')).toHaveLength(CART.parts.length);
    expect(boss.parts.every((p) => p.enemy.dead)).toBe(true);
  });

  it('coreShielded：部位全部打掉前核心不會受傷', () => {
    const { system, boss, run } = setup({ ...CART, coreShielded: true });
    enter(run);
    expect(system.canDamage(boss.core)).toBe(false);
    for (const p of boss.parts) system.pieceDestroyed(p.enemy);
    expect(system.canDamage(boss.core)).toBe(true);
  });
});

describe('Boss 資料', () => {
  for (const [id, def] of Object.entries(BOSSES)) {
    it(`${id}：階段依血量門檻由大到小，第一階段是 1；攻擊來源都存在`, () => {
      expect(def.phases[0]!.hpBelow).toBe(1);
      const th = def.phases.map((p) => p.hpBelow);
      expect(th).toEqual([...th].sort((a, b) => b - a));
      for (const ph of def.phases) {
        for (const a of ph.attacks) if (a.from !== 'core') expect(def.parts[a.from]).toBeDefined();
      }
      expect(SPRITES[def.sprite]).toBeDefined();
    });
  }

  it('大 Boss 機械神轎：三階段、三個可破壞部位（兩個燈籠砲 + 香爐）', () => {
    const def = BOSSES.palanquin;
    expect(def.phases).toHaveLength(3);
    expect(def.parts.map((p) => p.sprite)).toEqual(['lanternGun', 'lanternGun', 'censer']);
    // 擺動到最邊邊時，部位也不會跑出畫面
    const maxSway = Math.max(...def.phases.map((p) => p.sway));
    for (const p of def.parts) {
      const half = (SPRITES[p.sprite].rows[0]!.length * SPRITES[p.sprite].scale) / 2;
      expect(180 + maxSway + Math.abs(p.offsetX) + half).toBeLessThanOrEqual(360);
    }
  });
});

describe('GameScene 裡的 Boss', () => {
  const bossStage: StageDef = { number: 1, name: 'stage1Name', sections: [{ at: 0, name: 'sectionOpening' }], end: 1, timeline: [{ at: 0.1, boss: 'foodCart' }], random: [] };

  function fakeGame() {
    return {
      debug: false,
      input: {
        tap: null, mouseTarget: null, buttons: [], touchDevice: false, lastDevice: 'keyboard',
        takeDrag: () => ({ dx: 0, dy: 0 }), axis: () => ({ x: 0, y: 0 }), isDown: () => false, wasPressed: () => false,
      },
      setScene() {},
    };
  }

  type S = {
    score: number;
    player: { hp: number; maxHp: number; invuln: number; weapon: string; level: number };
    bosses: BossSystem;
    stage: { cleared: boolean; holding: boolean };
    damageEnemy(e: Enemy, amount: number, flash: boolean): void;
  };

  it('進場中打不動；擊破核心得分、時間軸繼續、最後過關', () => {
    const scene = new GameScene(fakeGame() as unknown as Game, bossStage);
    const s = scene as unknown as S;
    scene.update(DT);
    for (let i = 0; i < 12; i++) scene.update(DT);
    const boss = s.bosses.boss!;
    expect(boss.state).toBe('enter');
    s.damageEnemy(boss.core, 9999, false);
    expect(boss.core.dead).toBe(false);

    for (let i = 0; i < 60 * 6 && boss.state === 'enter'; i++) scene.update(DT);
    const before = s.score;
    s.damageEnemy(boss.parts[0]!.enemy, 9999, false);
    expect(s.score - before).toBe(CART.parts[0]!.score);
    s.damageEnemy(boss.core, 9999, false);
    expect(s.score - before).toBe(CART.parts[0]!.score + CART.score);
    expect(s.bosses.boss).toBeNull();

    for (let i = 0; i < 60 * 5 && !s.stage.cleared; i++) {
      s.player.hp = s.player.maxHp;
      scene.update(DT);
    }
    expect(s.stage.cleared).toBe(true);
  });

  it('打倒 Boss 後血量上限 +1，新的那一格是滿的', () => {
    const scene = new GameScene(fakeGame() as unknown as Game, bossStage);
    const s = scene as unknown as S;
    for (let i = 0; i < 60 * 8 && s.bosses.boss?.state !== 'fight'; i++) {
      s.player.hp = s.player.maxHp;
      scene.update(DT);
    }
    s.player.hp = 1;
    const max = s.player.maxHp;
    s.damageEnemy(s.bosses.boss!.core, 9999, false);
    expect(s.player.maxHp).toBe(max + 1);
    expect(s.player.hp).toBe(2);
  });

  it('不打 Boss 的話，時間到 Boss 撤退，沒有擊破分', () => {
    const scene = new GameScene(fakeGame() as unknown as Game, bossStage);
    const s = scene as unknown as S;
    // 玩家無敵，Boss 每個 tick 補滿血：模擬打不死 Boss 的情況
    let escaped = false;
    for (let i = 0; i < 60 * 90 && !s.stage.cleared; i++) {
      s.player.hp = s.player.maxHp;
      s.player.invuln = 10;
      const b = s.bosses.boss;
      if (b) b.core.hp = CART.hp; // 打不死
      scene.update(DT);
      if (s.bosses.lastResult === 'escaped') escaped = true;
    }
    expect(escaped).toBe(true);
    expect(s.stage.cleared).toBe(true);
  });
});
