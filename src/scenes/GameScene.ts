import { FONT, GAME_HEIGHT, GAME_WIDTH } from '../config';
import type { Game } from '../core/Game';
import { Pool } from '../core/pool';
import { lerp, rand } from '../core/random';
import { BOSSES } from '../data/bosses';
import { DIFFICULTY, STAGE_RAMP } from '../data/difficulty';
import { ITEM } from '../data/items';
import { STAGE_1 } from '../data/stages/stage1';
import type { StageDef } from '../data/stages/types';
import type { SpawnOrder } from '../data/waves';
import {
  BOMB,
  HITS_GROUND,
  MAX_MAIN_LEVEL,
  MAX_SUB_LEVEL,
  MISSILE,
  WEAPON_COLORS,
} from '../data/weapons';
import { PLAYER } from '../data/player';
import {
  createEnemyBullet,
  createPlayerShot,
  type EnemyBullet,
  type PlayerShot,
} from '../entities/bullet';
import { createEnemy, resetEnemy, setupEnemy, type Enemy } from '../entities/enemy';
import { createItem, type Item } from '../entities/item';
import { createPlayer, movePlayer, PLAYER_HITBOX, type Player } from '../entities/player';
import { createWreck, spawnWreck, updateWrecks, type Wreck } from '../entities/wreck';
import { t } from '../i18n';
import { StreetBackground } from '../render/background';
import {
  BOMB_BUTTON,
  PAUSE_BUTTON,
  renderBombButton,
  renderBossBar,
  renderHud,
  renderPauseButton,
} from '../render/hud';
import { spriteSize } from '../render/spriteData';
import { drawShadow, drawSprite, drawWreck, getEnemyBulletSprite, getItemSprite } from '../render/sprites';
import { hitButton, keyHint, qualityLabel, renderMenuButton, toggleLabel } from '../render/menu';
import { CONTINUE } from '../data/scoring';
import { recordScore } from '../services/leaderboard';
import { applyContinue, clearBonus } from '../systems/scoring';
import { BombSystem, type BombHooks } from '../systems/bomb';
import { BossSystem } from '../systems/boss';
import { boxesOverlap, circleBoxOverlap } from '../systems/collision';
import { updateEnemy, type AIContext } from '../systems/enemyAI';
import {
  applyItem,
  itemAboutToChange,
  itemVariant,
  rollDrop,
  spawnItem,
  updateItems,
} from '../systems/items';
import {
  createParticle,
  renderParticles,
  spawnExplosion,
  spawnSparks,
  updateParticles,
  type Particle,
} from '../systems/particles';
import { createPopup, renderPopups, spawnPopup, updatePopups, type Popup } from '../systems/popups';
import { StageRunner } from '../systems/stage';
import { WeaponSystem, type WeaponHooks } from '../systems/weapons';
import { sfx } from '../core/audio';
import { music } from '../core/music';
import { quality } from '../core/quality';
import { ResultScene } from './ResultScene';
import type { Scene } from './Scene';
import { TitleScene } from './TitleScene';

/** 玩家死亡後多久才出現接關畫面、過關後多久才能點擊進入結算（避免誤觸） */
const RESTART_DELAY = 1.2;
/** 過關後沒有點擊時，自動進入結算的秒數 */
const CLEAR_AUTO_SECONDS = 4;
/** 開場顯示關卡名稱的秒數 */
const INTRO_SECONDS = 3;
/** 撞到敵機時，敵機受到的傷害 */
const RAM_DAMAGE = 10;
const START_KEYS = ['Enter', 'Space', 'KeyZ'];
const BOMB_KEYS = ['KeyX', 'Space', 'MouseRight', BOMB_BUTTON.id];
const PAUSE_KEYS = ['Escape', 'KeyP', PAUSE_BUTTON.id];
const MUTE_KEYS = ['KeyM'];
/** 暫停後多久才接受選單操作（避免按暫停的同一下就繼續） */
const RESUME_DELAY = 0.25;
/** 暫停選單的按鈕（中心點、寬高，遊戲座標） */
const PAUSE_MENU = {
  resume: { x: GAME_WIDTH / 2, y: 296, w: 220, h: 38 },
  restart: { x: GAME_WIDTH / 2, y: 344, w: 220, h: 38 },
  sound: { x: GAME_WIDTH / 2, y: 392, w: 220, h: 38 },
  music: { x: GAME_WIDTH / 2, y: 440, w: 220, h: 38 },
  quality: { x: GAME_WIDTH / 2, y: 488, w: 220, h: 38 },
  title: { x: GAME_WIDTH / 2, y: 536, w: 220, h: 38 },
} as const;
/** 接關畫面的按鈕 */
const CONTINUE_MENU = {
  yes: { x: GAME_WIDTH / 2, y: 380, w: 220, h: 42 },
  no: { x: GAME_WIDTH / 2, y: 436, w: 220, h: 42 },
} as const;
const GIVE_UP_KEYS = ['Escape', 'KeyQ'];
/** 拾取道具用整台機體的大小（比受傷判定寬鬆） */
const PICKUP = spriteSize('player');

/**
 * 遊戲中場景。
 * 每個 tick 的順序：輸入 → 玩家 → 武器 → 關卡出怪 → 敵人 → 發射物 → 炸彈 → 道具 → 碰撞 → 特效 → 回收。
 */
export class GameScene implements Scene {
  /** 難度選擇之後再做，目前固定普通 */
  private readonly difficulty = 'normal' as const;
  private readonly diff = DIFFICULTY[this.difficulty];
  private readonly player: Player;
  private readonly shots = new Pool<PlayerShot>(createPlayerShot);
  private readonly enemyBullets = new Pool<EnemyBullet>(createEnemyBullet);
  private readonly enemies = new Pool<Enemy>(createEnemy);
  private readonly items = new Pool<Item>(createItem);
  private readonly particles = new Pool<Particle>(createParticle);
  private readonly wrecks = new Pool<Wreck>(createWreck);
  private readonly popups = new Pool<Popup>(createPopup);
  private readonly weapons: WeaponSystem;
  private readonly bomb = new BombSystem();
  private readonly stage: StageRunner;
  private readonly bosses: BossSystem;
  private readonly bg = new StreetBackground();
  private readonly ai: AIContext;
  private readonly weaponHooks: WeaponHooks;
  private readonly bombHooks: BombHooks;
  private score = 0;
  private time = 0;
  private shake = 0;
  private deadTime = 0;
  private clearTime = 0;
  private paused = false;
  /** 暫停畫面經過的時間（提示文字閃爍用） */
  private pauseTime = 0;
  /** 剩餘接關次數、已用接關次數 */
  private continuesLeft: number;
  private continuesUsed = 0;
  /** 接關畫面的倒數（秒） */
  private continueTimer = 0;
  /** 已經離開這個場景（避免同一個 tick 切兩次場景） */
  private finished = false;

  constructor(
    private readonly game: Game,
    stage: StageDef = STAGE_1,
  ) {
    this.player = createPlayer(this.diff.maxHp);
    this.continuesLeft = this.diff.continues;
    this.weapons = new WeaponSystem(this.shots);
    this.bosses = new BossSystem({
      spawnPiece: (def, x) => {
        const e = this.enemies.spawn();
        setupEnemy(e, def, { x });
        return e;
      },
      explode: (x, y, power) => spawnExplosion(this.particles, x, y, power),
      phaseChanged: (b) => {
        sfx.play('phase');
        this.shake = Math.max(this.shake, 0.3);
        b.core.flash = 0.2;
      },
      escaped: () => spawnPopup(this.popups, t('bossEscaped'), '#f4f1de', GAME_WIDTH / 2, 200),
    });
    this.stage = new StageRunner(stage, {
      spawn: (order) => this.spawnEnemy(order),
      spawnBoss: (id) => {
        this.bosses.spawn(BOSSES[id]);
        sfx.play('warning');
      },
      bigEnemyAlive: () => this.enemies.items.some((e) => !e.dead && e.def.big === true),
      enemyCount: () => this.enemies.items.filter((e) => !e.dead).length,
    });
    this.ai = {
      playerX: this.player.x,
      playerY: this.player.y,
      playerAlive: true,
      bulletSpeedMul: this.diff.bulletSpeed,
      fireRateMul: 1,
      fire: (x, y, angle, speed) => this.fireEnemyBullet(x, y, angle, speed),
    };
    this.weaponHooks = {
      damage: (e, amount, flash) => this.damageEnemy(e, amount, flash),
      spark: (x, y) => spawnSparks(this.particles, x, y),
    };
    this.bombHooks = {
      damage: (e, amount, flash) => this.damageEnemy(e, amount, flash),
      bulletCleared: (b) => spawnSparks(this.particles, b.x, b.y),
    };
    game.input.buttons = [BOMB_BUTTON, PAUSE_BUTTON];
    music.setDucked(false);
    this.updateMusic();
  }

  // ───────────── 更新 ─────────────

  update(dt: number): void {
    const input = this.game.input;
    if (input.wasPressed(...MUTE_KEYS)) this.toggleSound();
    if (this.paused) {
      this.updatePaused(dt);
      return;
    }
    if (!this.player.alive && this.deadTime > RESTART_DELAY) {
      this.updateContinue(dt);
      return;
    }
    if (this.canPause() && (input.wasPressed(...PAUSE_KEYS) || this.clickedPauseButton())) {
      this.pause();
      return;
    }

    this.time += dt;
    this.bg.update(dt);

    const p = this.player;
    if (input.wasPressed(...BOMB_KEYS)) {
      if (this.bomb.use(p, this.enemies.items, this.enemyBullets.items, this.bombHooks)) {
        this.shake = 0.35;
        sfx.play('bomb');
      }
    }
    if (this.game.debug) this.applyDebugKeys();

    this.updatePlayer(dt);
    this.weapons.update(p, this.enemies.items, dt, this.weaponHooks);
    if (this.weapons.firedMain) sfx.play(p.weapon === 'homing' ? 'shotHoming' : 'shotSpread');
    sfx.setLaser(this.weapons.beam.active, p.level);
    if (this.weapons.firedMissile) sfx.play('missile');
    if (p.alive) {
      const wasCleared = this.stage.cleared;
      this.stage.update(dt);
      if (this.stage.cleared && !wasCleared) sfx.play('clear');
    }

    this.ai.playerX = p.x;
    this.ai.playerY = p.y;
    this.ai.playerAlive = p.alive;
    // 關卡越後面，敵彈越快、開火越頻繁
    const progress = this.stage.progress;
    this.ai.bulletSpeedMul = this.diff.bulletSpeed * (1 + STAGE_RAMP.bulletSpeed * progress);
    this.ai.fireRateMul = 1 + STAGE_RAMP.fireRate * progress;
    for (const e of this.enemies.items) updateEnemy(e, dt, this.ai);
    this.bosses.update(dt, this.ai);
    this.updateMusic();

    this.weapons.updateShots(this.enemies.items, dt);
    for (const b of this.enemyBullets.items) {
      b.px = b.x;
      b.py = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -16 || b.x > GAME_WIDTH + 16 || b.y < -16 || b.y > GAME_HEIGHT + 16) b.dead = true;
    }

    this.bomb.update(dt, this.enemies.items, this.enemyBullets.items, this.bombHooks);
    updateItems(this.items, dt);
    updateWrecks(this.wrecks, dt);
    this.handleCollisions();
    updateParticles(this.particles, dt);
    updatePopups(this.popups, dt);

    this.enemies.sweep();
    this.shots.sweep();
    this.enemyBullets.sweep();
    this.items.sweep();
    this.particles.sweep();
    this.wrecks.sweep();
    this.popups.sweep();

    if (this.shake > 0) this.shake -= dt;

    if (!p.alive) {
      // 死亡：等爆炸演完再出現接關畫面
      this.deadTime += dt;
    } else if (this.stage.cleared) {
      // 過關：點擊或等幾秒後進入結算
      this.clearTime += dt;
      const tapped = this.clearTime > RESTART_DELAY && (input.tap !== null || input.wasPressed(...START_KEYS));
      if (tapped || this.clearTime > CLEAR_AUTO_SECONDS) {
        if (tapped) sfx.play('select');
        this.finish(true);
      }
    }
  }

  /**
   * 接關畫面（企畫書 4.3）：遊戲停住，倒數結束或選「放棄」就進入結算。
   * 接關次數用完時直接結算。
   */
  private updateContinue(dt: number): void {
    if (this.continuesLeft <= 0) {
      this.finish(false);
      return;
    }
    const input = this.game.input;
    input.takeDrag();
    music.setDucked(true);
    this.time += dt;
    this.bg.update(dt);
    updateParticles(this.particles, dt);
    this.particles.sweep();
    this.continueTimer -= dt;
    if (input.wasPressed(...START_KEYS) || hitButton(input.tap, CONTINUE_MENU.yes)) {
      this.continueGame();
    } else if (
      this.continueTimer <= 0 ||
      input.wasPressed(...GIVE_UP_KEYS) ||
      hitButton(input.tap, CONTINUE_MENU.no)
    ) {
      sfx.play('select');
      this.finish(false);
    }
  }

  /** 背景音樂：Boss 在場時放 Boss 曲，過關後停掉（讓過關音效單獨響） */
  private updateMusic(): void {
    if (this.stage.cleared) music.stop();
    else music.play(this.bosses.boss ? 'boss' : (this.stage.stage.music ?? 'stage1'));
  }

  /** 接關：這一段的分數先記進最高分，然後歸零重新計算 */
  private continueGame(): void {
    recordScore(this.score, this.stage.stage.number, this.difficulty);
    this.score = 0;
    this.continuesLeft--;
    this.continuesUsed++;
    this.deadTime = 0;
    applyContinue(this.player);
    music.setDucked(false);
    // 畫面上的敵彈清掉，避免一接關就被打中
    for (const b of this.enemyBullets.items) b.dead = true;
    this.enemyBullets.sweep();
    this.game.input.mouseTarget = null;
    sfx.play('powerup');
  }

  /** 離開遊戲，進入結算畫面 */
  private finish(cleared: boolean): void {
    if (this.finished) return;
    this.finished = true;
    sfx.setLaser(false);
    this.game.setScene(
      new ResultScene(this.game, {
        stage: this.stage.stage,
        difficulty: this.difficulty,
        cleared,
        killScore: this.score,
        bonus: cleared ? clearBonus(this.player) : null,
        continuesUsed: this.continuesUsed,
      }),
    );
  }

  /** 進入暫停畫面（暫停按鈕、Esc／P、切到背景） */
  pause(): void {
    if (!this.canPause()) return;
    this.paused = true;
    this.pauseTime = 0;
    sfx.setLaser(false);
    music.setDucked(true);
    sfx.play('pause');
    // 丟掉暫停前的拖曳量和滑鼠目標，繼續時戰機不會突然移動
    this.game.input.takeDrag();
    this.game.input.mouseTarget = null;
  }

  /** 死亡或過關後就沒有暫停 */
  private canPause(): boolean {
    return this.player.alive && !this.stage.cleared;
  }

  /** 觸控按鈕由 Input 處理；滑鼠點擊要自己判斷有沒有點在暫停按鈕上 */
  private clickedPauseButton(): boolean {
    const input = this.game.input;
    const tap = input.tap;
    if (!tap || input.lastDevice !== 'mouse') return false;
    return (tap.x - PAUSE_BUTTON.x) ** 2 + (tap.y - PAUSE_BUTTON.y) ** 2 <= PAUSE_BUTTON.r ** 2;
  }

  /**
   * 暫停選單：遊戲完全停住。
   * 「繼續」：點按鈕，或按 Esc／P／Enter；「重新開始」：點按鈕，或按 R；「回標題」：點按鈕，或按 Q。
   */
  private updatePaused(dt: number): void {
    const input = this.game.input;
    this.pauseTime += dt;
    input.takeDrag();
    if (this.pauseTime < RESUME_DELAY) return;
    if (input.wasPressed('KeyR') || hitButton(input.tap, PAUSE_MENU.restart)) {
      sfx.play('select');
      this.game.setScene(new GameScene(this.game, this.stage.stage));
    } else if (input.wasPressed('KeyQ') || hitButton(input.tap, PAUSE_MENU.title)) {
      sfx.play('select');
      this.game.setScene(new TitleScene(this.game));
    } else if (hitButton(input.tap, PAUSE_MENU.sound)) {
      this.toggleSound();
    } else if (hitButton(input.tap, PAUSE_MENU.music)) {
      music.toggleMute();
      sfx.play('select');
    } else if (hitButton(input.tap, PAUSE_MENU.quality)) {
      quality.cycle();
      sfx.play('select');
    } else if (input.wasPressed(...PAUSE_KEYS, 'Enter') || hitButton(input.tap, PAUSE_MENU.resume)) {
      this.paused = false;
      input.mouseTarget = null;
      music.setDucked(false);
      sfx.play('pause');
    }
  }

  /** 音效開關（M 鍵、暫停選單） */
  private toggleSound(): void {
    const muted = sfx.toggleMute();
    sfx.play('select');
    if (!this.paused) {
      spawnPopup(this.popups, muted ? t('soundOff') : t('soundOn'), '#f4f1de', GAME_WIDTH / 2, 120);
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const input = this.game.input;
    // 不管活著與否都要取出拖曳量，避免重來時戰機瞬移
    const drag = input.takeDrag();
    if (!p.alive) return;

    p.px = p.x;
    p.py = p.y;
    const axis = input.axis();
    movePlayer(
      p,
      {
        dragDx: drag.dx,
        dragDy: drag.dy,
        axisX: axis.x,
        axisY: axis.y,
        slow: input.isDown('ShiftLeft', 'ShiftRight'),
        target: input.mouseTarget,
      },
      dt,
    );
    if (p.invuln > 0) p.invuln -= dt;
  }

  /** 開發模式的測試快捷鍵：1–3 換主武器、4–5 換副武器、+/- 調等級、B 加炸彈、H 補滿血、N 跳到下一個 Boss */
  private applyDebugKeys(): void {
    const input = this.game.input;
    const p = this.player;
    if (input.wasPressed('Digit1')) p.weapon = 'spread';
    if (input.wasPressed('Digit2')) p.weapon = 'laser';
    if (input.wasPressed('Digit3')) p.weapon = 'homing';
    if (input.wasPressed('Digit4', 'Digit5')) {
      p.sub = input.wasPressed('Digit4') ? 'missile' : 'option';
      p.subLevel = Math.max(1, p.subLevel);
    }
    if (input.wasPressed('Equal', 'NumpadAdd')) {
      p.level = Math.min(MAX_MAIN_LEVEL, p.level + 1);
      if (p.sub) p.subLevel = Math.min(MAX_SUB_LEVEL, p.subLevel + 1);
    }
    if (input.wasPressed('Minus', 'NumpadSubtract')) {
      p.level = Math.max(1, p.level - 1);
      if (p.sub) p.subLevel = Math.max(1, p.subLevel - 1);
    }
    if (input.wasPressed('KeyB')) p.bombs = Math.min(BOMB.max, p.bombs + 1);
    if (input.wasPressed('KeyH')) p.hp = p.maxHp;
    if (input.wasPressed('KeyN')) this.stage.skipToNextBoss();
  }

  private fireEnemyBullet(x: number, y: number, angle: number, speed: number): void {
    const b = this.enemyBullets.spawn();
    b.x = b.px = x;
    b.y = b.py = y;
    b.vx = Math.cos(angle) * speed;
    b.vy = Math.sin(angle) * speed;
    b.r = 3;
  }

  private spawnEnemy(order: SpawnOrder): void {
    resetEnemy(this.enemies.spawn(), order);
  }

  private handleCollisions(): void {
    // 玩家發射物 → 敵人
    for (const s of this.shots.items) {
      if (s.dead) continue;
      for (const e of this.enemies.items) {
        if (e.dead || e.y + e.h / 2 < 0) continue; // 還沒進畫面的打不到
        if (e.def.ground && !HITS_GROUND[s.kind]) continue; // 主武器從地面敵人上方飛過
        if (boxesOverlap(s.x, s.y, s.w, s.h, e.x, e.y, e.w, e.h)) {
          s.dead = true;
          spawnSparks(this.particles, s.x, s.y - s.h / 2);
          const mult = s.kind === 'missile' && e.def.ground ? MISSILE.groundMultiplier : 1;
          this.damageEnemy(e, s.damage * mult, true);
          break;
        }
      }
    }

    const p = this.player;
    if (!p.alive) return;

    // 拾取道具
    for (const it of this.items.items) {
      if (it.dead) continue;
      if (boxesOverlap(p.x, p.y, PICKUP.w, PICKUP.h, it.x, it.y, ITEM.size, ITEM.size)) {
        it.dead = true;
        this.pickUp(it);
      }
    }

    if (p.invuln > 0) return;

    // 敵彈 → 玩家
    for (const b of this.enemyBullets.items) {
      if (!b.dead && circleBoxOverlap(b.x, b.y, b.r, p.x, p.y, PLAYER_HITBOX.w, PLAYER_HITBOX.h)) {
        b.dead = true;
        this.damagePlayer(1);
        return;
      }
    }

    // 敵機撞到玩家（敵機判定也縮小一點，擦身而過不算）；地面敵人在玩家下方，撞不到
    for (const e of this.enemies.items) {
      if (e.dead || e.def.ground) continue;
      if (boxesOverlap(p.x, p.y, PLAYER_HITBOX.w, PLAYER_HITBOX.h, e.x, e.y, e.w * 0.8, e.h * 0.8)) {
        this.damageEnemy(e, RAM_DAMAGE, true);
        this.damagePlayer(PLAYER.bodyHitDamage);
        return;
      }
    }
  }

  private pickUp(it: Item): void {
    const r = applyItem(this.player, it.kind, itemVariant(it), WEAPON_COLORS);
    sfx.play(r.level !== undefined ? 'powerup' : 'pickup');
    this.score += r.bonus;
    let text = t(r.label);
    if (r.level !== undefined) text += ` Lv${r.level}`;
    if (r.bonus > 0) text += ` +${r.bonus}`;
    spawnPopup(this.popups, text, r.color, it.x, it.y - 12);
  }

  private damageEnemy(e: Enemy, amount: number, flash: boolean): void {
    if (e.dead) return;
    // Boss 進場、撤退中，或核心還有護盾時打不動（子彈照樣被擋下）
    if (e.boss && !this.bosses.canDamage(e)) return;
    e.hp -= amount;
    if (flash) e.flash = 0.05;
    if (e.hp > 0) {
      if (flash) sfx.play('hit');
      return;
    }

    e.dead = true;
    if (!e.boss) sfx.play(e.def.big ? 'explodeBig' : 'explode');
    this.score += e.def.score;
    spawnExplosion(this.particles, e.x, e.y, e.def.big ? 3 : 1);
    if (e.def.ground) spawnWreck(this.wrecks, e.def.sprite, e.x, e.y, e.h);
    if (e.def.big) this.shake = Math.max(this.shake, 0.3);
    const drop = rollDrop(e.def);
    if (drop) spawnItem(this.items, drop, e.x, e.y);
    if (e.boss) this.bossPieceDestroyed(e);
  }

  private bossPieceDestroyed(e: Enemy): void {
    const b = e.boss!;
    if (e === b.core) {
      // 擊破：連續爆炸 + 大震動
      for (let i = 0; i < 5; i++) {
        spawnExplosion(this.particles, e.x + rand(-e.w / 2, e.w / 2), e.y + rand(-e.h / 2, e.h / 2), 2);
      }
      this.shake = 0.7;
      sfx.play('bossDown');
      spawnPopup(this.popups, `${t('bossDefeated')} +${e.def.score}`, '#ffb000', e.x, e.y - 30);
      // 獎勵：血量上限 +1，新的那一格是滿的
      const p = this.player;
      if (p.alive && p.maxHp < PLAYER.maxHpCap) {
        p.maxHp++;
        p.hp++;
        sfx.play('hpUp');
        spawnPopup(this.popups, t('maxHpUp'), '#7dff6a', p.x, p.y - 24);
      }
    } else {
      sfx.play('explodeBig');
      spawnPopup(this.popups, `+${e.def.score}`, '#ffb000', e.x, e.y - 12);
    }
    this.bosses.pieceDestroyed(e);
  }

  private damagePlayer(amount: number): void {
    const p = this.player;
    p.hp = Math.max(0, p.hp - amount);
    p.invuln = PLAYER.invulnSeconds;
    this.shake = 0.25;
    sfx.play(p.hp === 0 ? 'death' : 'hurt');
    if (p.hp === 0) {
      p.alive = false;
      this.continueTimer = CONTINUE.countdown;
      this.shake = 0.5;
      spawnExplosion(this.particles, p.x, p.y, 3);
    }
  }

  // ───────────── 繪圖 ─────────────

  render(ctx: CanvasRenderingContext2D, alpha: number): void {
    ctx.save();
    if (this.shake > 0) {
      const m = Math.min(1, this.shake / 0.25) * 3;
      ctx.translate(Math.round(rand(-m, m)), Math.round(rand(-m, m)));
    }

    // 由下往上：地面 → 地面敵人 → 空中物體的影子 → 空中敵人
    this.bg.render(ctx, alpha);
    this.renderWrecks(ctx, alpha);
    for (const e of this.enemies.items) {
      if (e.def.ground) this.renderEnemy(ctx, e, alpha);
    }
    this.renderShadows(ctx, alpha);
    this.renderBrokenParts(ctx);
    for (const e of this.enemies.items) {
      if (!e.def.ground) this.renderEnemy(ctx, e, alpha);
    }

    this.renderBeam(ctx);
    this.renderShots(ctx, alpha);
    this.renderItems(ctx, alpha);
    for (const o of this.weapons.options) {
      drawSprite(ctx, 'option', lerp(o.px, o.x, alpha), lerp(o.py, o.y, alpha));
    }
    this.renderPlayer(ctx, alpha);
    renderParticles(ctx, this.particles);

    // 敵彈畫在最上層，確保看得清楚
    const img = getEnemyBulletSprite();
    const half = img.width / 2;
    for (const b of this.enemyBullets.items) {
      ctx.drawImage(
        img,
        Math.round(lerp(b.px, b.x, alpha) - half),
        Math.round(lerp(b.py, b.y, alpha) - half),
      );
    }

    this.bomb.render(ctx);
    renderPopups(ctx, this.popups);
    ctx.restore();

    const p = this.player;
    renderHud(ctx, p, this.score, this.time);
    const boss = this.bosses.boss;
    if (boss) {
      renderBossBar(ctx, t(boss.def.name), this.bosses.hpRatio(), boss.timeLeft, boss.def.phases);
      if (boss.state === 'enter') this.renderWarning(ctx, t(boss.def.name));
    }
    const input = this.game.input;
    if (input.touchDevice || input.lastDevice === 'touch') {
      renderBombButton(ctx, p.bombs, this.bomb.active);
    }
    if (this.canPause()) renderPauseButton(ctx);
    if (this.time < INTRO_SECONDS) this.renderStageIntro(ctx);
    if (this.paused) this.renderPaused(ctx);
    if (!p.alive && this.deadTime > RESTART_DELAY && this.continuesLeft > 0) this.renderContinue(ctx);
    else if (p.alive && this.stage.cleared) this.renderStageClear(ctx);
  }

  private renderEnemy(ctx: CanvasRenderingContext2D, e: Enemy, alpha: number): void {
    const x = lerp(e.px, e.x, alpha);
    const y = lerp(e.py, e.y, alpha);
    if (e.boss && e.flash > 0) {
      // Boss 一直被打，整隻閃白會看不清楚：只疊一層半透明白色
      drawSprite(ctx, e.def.sprite, x, y);
      ctx.globalAlpha = 0.45;
      drawSprite(ctx, e.def.sprite, x, y, true);
      ctx.globalAlpha = 1;
    } else {
      drawSprite(ctx, e.def.sprite, x, y, e.flash > 0);
    }
    const barrel = e.def.barrel;
    if (!barrel) return;
    // 砲管：深色外框 + 金屬灰，從中心指向瞄準方向
    const ex = x + Math.cos(e.aim) * barrel;
    const ey = y + Math.sin(e.aim) * barrel;
    ctx.lineCap = 'square';
    ctx.strokeStyle = '#17181f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.strokeStyle = e.flash > 0 ? '#ffffff' : '#8a8fa3';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  /** Boss 被打掉的部位：還黏在 Boss 身上，畫成殘骸 */
  private renderBrokenParts(ctx: CanvasRenderingContext2D): void {
    const b = this.bosses.boss;
    if (!b) return;
    for (const p of b.parts) {
      if (p.broken) drawWreck(ctx, p.def.sprite, b.core.x + p.def.offsetX, b.core.y + p.def.offsetY);
    }
  }

  /** Boss 進場時的警告 */
  private renderWarning(ctx: CanvasRenderingContext2D, name: string): void {
    if (Math.floor(this.time * 4) % 2 === 0) return;
    ctx.fillStyle = 'rgba(255, 64, 64, 0.25)';
    ctx.fillRect(0, 300, GAME_WIDTH, 64);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff4040';
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText(t('warning'), GAME_WIDTH / 2, 336);
    ctx.fillStyle = '#f4f1de';
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(name, GAME_WIDTH / 2, 356);
  }

  /** 殘骸：前 3 秒會冒煙 */
  private renderWrecks(ctx: CanvasRenderingContext2D, alpha: number): void {
    for (const w of this.wrecks.items) {
      const y = lerp(w.py, w.y, alpha);
      drawWreck(ctx, w.sprite, w.x, y);
      if (quality.profile.detail && w.age < 3 && Math.floor(w.age * 8) % 2 === 0) {
        const rise = (w.age * 14) % 10;
        ctx.fillStyle = 'rgba(120, 122, 135, 0.55)';
        ctx.fillRect(Math.round(w.x - 3), Math.round(y - 4 - rise), 4, 4);
        ctx.fillRect(Math.round(w.x + 2), Math.round(y - 8 - rise), 3, 3);
      }
    }
  }

  /** 空中敵人、僚機、玩家投在地面的影子 */
  private renderShadows(ctx: CanvasRenderingContext2D, alpha: number): void {
    if (!quality.profile.shadows) return;
    for (const e of this.enemies.items) {
      if (!e.def.ground) drawShadow(ctx, e.def.sprite, lerp(e.px, e.x, alpha), lerp(e.py, e.y, alpha));
    }
    for (const o of this.weapons.options) {
      drawShadow(ctx, 'option', lerp(o.px, o.x, alpha), lerp(o.py, o.y, alpha));
    }
    const p = this.player;
    if (p.alive) drawShadow(ctx, 'player', lerp(p.px, p.x, alpha), lerp(p.py, p.y, alpha));
  }

  private renderBeam(ctx: CanvasRenderingContext2D): void {
    const beam = this.weapons.beam;
    if (!beam.active) return;
    const w = beam.width + (Math.floor(this.time * 30) % 2) * 2;
    const x = Math.round(beam.x);
    const h = Math.round(beam.bottom);
    ctx.fillStyle = 'rgba(60, 224, 255, 0.3)';
    ctx.fillRect(x - Math.round(w / 2) - 3, 0, w + 6, h);
    ctx.fillStyle = '#3ce0ff';
    ctx.fillRect(x - Math.round(w / 2), 0, w, h);
    const core = Math.max(2, Math.round(w / 3));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - Math.round(core / 2), 0, core, h);
    // 機首的光點
    ctx.beginPath();
    ctx.arc(x, h, w / 2 + 3, 0, Math.PI * 2);
    ctx.fill();
  }

  private renderShots(ctx: CanvasRenderingContext2D, alpha: number): void {
    const flicker = Math.floor(this.time * 30) % 2;
    for (const s of this.shots.items) {
      const x = Math.round(lerp(s.px, s.x, alpha));
      const y = Math.round(lerp(s.py, s.y, alpha));
      switch (s.kind) {
        case 'pellet':
          ctx.fillStyle = '#ff9a3c';
          ctx.fillRect(x - 2, y - 3, 4, 6);
          ctx.fillStyle = '#fff6d5';
          ctx.fillRect(x - 1, y - 2, 2, 3);
          break;
        case 'homing': {
          // 尾巴
          ctx.fillStyle = 'rgba(183, 140, 255, 0.45)';
          ctx.fillRect(Math.round(x - s.vx * 0.015) - 1, Math.round(y - s.vy * 0.015) - 1, 3, 3);
          ctx.fillStyle = '#b78cff';
          ctx.fillRect(x - 2, y - 2, 5, 5);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x - 1, y - 1, 3, 3);
          break;
        }
        case 'missile':
          ctx.fillStyle = '#ffb000';
          ctx.fillRect(x - 1, y + 4, 3, 2 + flicker * 2);
          ctx.fillStyle = '#7dff6a';
          ctx.fillRect(x - 1, y - 4, 3, 8);
          ctx.fillStyle = '#f4f1de';
          ctx.fillRect(x - 1, y - 6, 3, 2);
          break;
        case 'option':
          ctx.fillStyle = '#ffd23c';
          ctx.fillRect(x - 1, y - 4, 2, 8);
          break;
      }
    }
  }

  private renderItems(ctx: CanvasRenderingContext2D, alpha: number): void {
    for (const it of this.items.items) {
      const icon = itemVariant(it) ?? (it.kind === 'bomb' ? 'bomb' : 'heal');
      const flash = itemAboutToChange(it) && Math.floor(it.age * 16) % 2 === 0;
      const img = getItemSprite(icon, flash);
      ctx.drawImage(
        img,
        Math.round(lerp(it.px, it.x, alpha) - img.width / 2),
        Math.round(lerp(it.py, it.y, alpha) - img.height / 2),
      );
    }
  }

  private renderPlayer(ctx: CanvasRenderingContext2D, alpha: number): void {
    const p = this.player;
    if (!p.alive) return;
    // 無敵時閃爍
    if (p.invuln > 0 && Math.floor(p.invuln * 15) % 2 === 0) return;

    const x = Math.round(lerp(p.px, p.x, alpha));
    const y = Math.round(lerp(p.py, p.y, alpha));
    // 引擎火焰
    const flame = 4 + (Math.floor(this.time * 30) % 2) * 3;
    ctx.fillStyle = '#ffb000';
    ctx.fillRect(x - 2, y + 12, 4, flame);
    ctx.fillStyle = '#fff6d5';
    ctx.fillRect(x - 1, y + 12, 2, flame - 2);

    drawSprite(ctx, 'player', x, y);
  }

  /** 開場：STAGE 1 + 關卡名稱，最後半秒淡出 */
  private renderStageIntro(ctx: CanvasRenderingContext2D): void {
    const def = this.stage.stage;
    ctx.globalAlpha = Math.min(1, (INTRO_SECONDS - this.time) / 0.5);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb000';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(`${t('stage')} ${def.number}`, GAME_WIDTH / 2, 250);
    ctx.fillStyle = '#f4f1de';
    ctx.font = `bold 28px ${FONT}`;
    ctx.fillText(t(def.name), GAME_WIDTH / 2, 288);
    ctx.globalAlpha = 1;
  }

  private renderPaused(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(11, 13, 26, 0.65)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#3ce0ff';
    ctx.font = `bold 32px ${FONT}`;
    ctx.fillText(t('paused'), GAME_WIDTH / 2, 248);
    const input = this.game.input;
    const touch = input.touchDevice || input.lastDevice === 'touch';
    // 電腦版在按鈕上順便標出快捷鍵
    renderMenuButton(ctx, PAUSE_MENU.resume, t('resume') + keyHint(touch, 'Esc'), '#3ce0ff');
    renderMenuButton(ctx, PAUSE_MENU.restart, t('restart') + keyHint(touch, 'R'), '#ff9a3c');
    const sound = toggleLabel('sound', sfx.muted) + keyHint(touch, 'M');
    renderMenuButton(ctx, PAUSE_MENU.sound, sound, sfx.muted ? '#8a8fa8' : '#7dff6a');
    renderMenuButton(ctx, PAUSE_MENU.music, toggleLabel('music', music.muted), music.muted ? '#8a8fa8' : '#7dff6a');
    renderMenuButton(ctx, PAUSE_MENU.quality, qualityLabel(), '#b78cff');
    renderMenuButton(ctx, PAUSE_MENU.title, t('toTitle') + keyHint(touch, 'Q'), '#ff3c8e');
  }

  private renderStageClear(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(11, 13, 26, 0.6)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb000';
    ctx.font = `bold 32px ${FONT}`;
    ctx.fillText(t('stageClear'), GAME_WIDTH / 2, 270);
    ctx.fillStyle = '#f4f1de';
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(`${t('score')}  ${this.score}`, GAME_WIDTH / 2, 310);
    if (this.clearTime > RESTART_DELAY && Math.floor(this.time * 2.5) % 2 === 0) {
      ctx.font = `14px ${FONT}`;
      ctx.fillText(t('tapToContinue'), GAME_WIDTH / 2, 380);
    }
  }

  /** 接關畫面：倒數、剩餘次數、接關／放棄 */
  private renderContinue(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(11, 13, 26, 0.7)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    const cx = GAME_WIDTH / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff3c8e';
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText(t('continuePrompt'), cx, 210);
    ctx.fillStyle = '#ffb000';
    ctx.font = 'bold 56px monospace';
    ctx.fillText(String(Math.max(0, Math.ceil(this.continueTimer))), cx, 282);
    ctx.fillStyle = '#f4f1de';
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(`${t('score')}  ${this.score.toLocaleString('en-US')}`, cx, 318);
    ctx.fillStyle = '#8a8fa8';
    ctx.font = `12px ${FONT}`;
    ctx.fillText(t('continueNote'), cx, 340);

    const input = this.game.input;
    const touch = input.touchDevice || input.lastDevice === 'touch';
    const yes = t('continueYes').replace('{n}', String(this.continuesLeft));
    renderMenuButton(ctx, CONTINUE_MENU.yes, yes + keyHint(touch, 'Enter'), '#7dff6a', 15);
    renderMenuButton(ctx, CONTINUE_MENU.no, t('giveUp') + keyHint(touch, 'Esc'), '#ff9a3c', 15);
  }

  debugText(): string {
    const st = this.stage;
    return `T${Math.floor(st.time)}${st.holding ? ' BOSS' : ''} E${this.enemies.count} S${this.shots.count} EB${this.enemyBullets.count} I${this.items.count} P${this.particles.count} W${this.wrecks.count}`;
  }
}
