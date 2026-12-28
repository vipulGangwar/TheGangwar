import {
  GAME_W,
  GAME_H,
  GROUND_Y,
  GRAVITY,
  MAX_FALL,
  PLAYER_SPEED,
  PLAYER_JUMP,
  PLAYER_DASH_SPEED,
  PLAYER_DASH_TIME,
  PLAYER_DASH_COOLDOWN,
  PLAYER_W,
  PLAYER_H,
  PLAYER_CROUCH_H,
  START_LIVES,
  WEAPONS,
  WEAPON_LIST,
  COMIC_WORDS,
  BOSS_ARENA_X,
  LEVEL_W,
} from './constants.js';
import { buildLevel, getSectorName } from './level.js';
import { emptyInput } from './input.js';

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function aabbOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function circleRectOverlap(cx, cy, r, rect) {
  const nearestX = clamp(cx, rect.x, rect.x + rect.w);
  const nearestY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy <= r * r;
}

export class GameEngine {
  constructor(callbacks = {}) {
    this.onSfx = callbacks.onSfx || (() => {});
    this.onEnd = callbacks.onEnd || (() => {});
    this.mode = 'solo'; // 'solo' | 'local' | 'online_host' | 'online_guest'
    this.reset('solo');
  }

  reset(mode = this.mode) {
    this.mode = mode;
    this.level = buildLevel();
    this.time = 0;
    this.cameraX = 0;
    this.shake = 0;
    this.hitstop = 0;
    this.phase = 'playing'; // 'playing' | 'victory' | 'gameover'
    this.endTimer = 0;
    this.nextId = 1;
    this.sectorName = getSectorName(0);
    this.eventsQueue = [];

    const twoPlayers = mode !== 'solo';
    this.players = [this._createPlayer(1, 170, GROUND_Y - PLAYER_H)];
    if (twoPlayers) {
      this.players.push(this._createPlayer(2, 108, GROUND_Y - PLAYER_H));
    }

    this.bullets = [];
    this.enemies = [];
    this.pods = [];
    this.pickups = [];
    this.particles = [];
    this.waves = [];
    this.captions = [];
    this.podSpawnTimer = 5.5;
    this.boss = null;
    this.bossTriggered = false;
    this.bossAlertTimer = 0;
  }

  _createPlayer(id, x, y) {
    return {
      id,
      x,
      y,
      w: PLAYER_W,
      h: PLAYER_H,
      vx: 0,
      vy: 0,
      facing: 1,
      aimX: 1,
      aimY: 0,
      grounded: true,
      jumpsLeft: 2,
      crouching: false,
      dropThrough: 0,
      lives: START_LIVES,
      score: 0,
      // Operation Galuga 2-weapon inventory + weapon level
      weapons: [
        { id: id === 1 ? 'SPREAD' : 'LASER', level: 1 },
        { id: 'RIFLE', level: 1 },
      ],
      activeSlot: 0,
      weapon: id === 1 ? 'SPREAD' : 'LASER',
      weaponLevel: 1,
      fireCd: 0,
      overloadCd: 0,
      dashTimer: 0,
      dashCd: 0,
      dashDir: 1,
      invuln: 1.5,
      dead: false,
      respawnTimer: 0,
      muzzleTimer: 0,
      runCycle: 0,
      prevJump: false,
      prevDash: false,
      prevSwap: false,
      prevOverload: false,
    };
  }

  _syncActiveWeaponFields(p) {
    const slot = p.weapons[p.activeSlot] || { id: 'RIFLE', level: 1 };
    p.weapon = slot.id;
    p.weaponLevel = slot.level || 1;
  }

  _emitEvent(type, extra = {}) {
    this.eventsQueue.push({ type, ...extra });
  }

  _spawnCaption(text, x, y, color = '#ffca28', size = 28) {
    this.captions.push({
      id: this.nextId++,
      text,
      x,
      y,
      vy: -65,
      life: 0.72,
      maxLife: 0.72,
      color,
      size,
      angle: (Math.random() - 0.5) * 0.24,
    });
  }

  _spawnWave(x, y, color = '#ffca28', maxR = 190) {
    this.waves.push({
      x,
      y,
      r: 12,
      maxR,
      color,
      life: 0.42,
      maxLife: 0.42,
    });
  }

  _spawnBurst(x, y, color, count = 12, speed = 260, big = false) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (big ? 90 : 40),
        r: (big ? 8 : 4) + Math.random() * (big ? 14 : 7),
        life: (big ? 0.45 : 0.28) + Math.random() * 0.22,
        maxLife: big ? 0.67 : 0.5,
        color: i % 3 === 0 ? '#fff7d6' : i % 3 === 1 ? color : '#1c1816',
      });
    }
  }

  step(dt, input1, input2 = emptyInput()) {
    if (this.mode === 'online_guest') {
      this.time += dt;
      this.shake = Math.max(0, this.shake - dt * 28);
      this._updateParticlesAndCaptions(dt);
      return;
    }

    dt = Math.min(dt, 0.05);
    if (this.phase !== 'playing') {
      this.endTimer += dt;
      this._updateParticlesAndCaptions(dt);
      this.shake = Math.max(0, this.shake - dt * 24);
      return;
    }

    if (this.hitstop > 0) {
      this.hitstop -= dt;
      return;
    }

    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 32);
    if (this.bossAlertTimer > 0) this.bossAlertTimer -= dt;

    const inputs = [input1 || emptyInput(), input2 || emptyInput()];
    for (let i = 0; i < this.players.length; i++) {
      this._updatePlayer(this.players[i], inputs[i], dt);
    }

    this._updateCamera(dt);
    this.sectorName = getSectorName(this.cameraX);
    this._checkSpawns();
    this._updatePods(dt);

    if (!this.bossTriggered && this.cameraX >= BOSS_ARENA_X - 20) {
      this._spawnBoss();
    }

    this._updateEnemies(dt);
    if (this.boss && !this.boss.dead) {
      this._updateBoss(dt);
    }
    this._updateBullets(dt);
    this._updatePickups(dt);
    this._updateParticlesAndCaptions(dt);

    const anyAlive = this.players.some((p) => !p.dead || p.lives > 0);
    if (!anyAlive) {
      this.phase = 'gameover';
      this.endTimer = 0;
      this._emitEvent('gameover');
      this.onEnd('gameover');
    }
  }

  _updatePlayer(p, inp, dt) {
    if (p.dead) {
      if (p.lives > 0) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.dead = false;
          p.invuln = 2.2;
          p.vx = 0;
          p.vy = 0;
          p.jumpsLeft = 2;
          const anchor = this.players.find((other) => other.id !== p.id && !other.dead);
          p.x = anchor ? clamp(anchor.x - 40, this.cameraX + 40, this.cameraX + GAME_W - 80) : this.cameraX + 120;
          p.y = 140;
          p.grounded = false;
          this._syncActiveWeaponFields(p);
          this._spawnCaption('DROP IN!', p.x + 18, p.y - 10, p.id === 1 ? '#ffca28' : '#7cc8ff', 26);
        }
      }
      return;
    }

    if (p.invuln > 0) p.invuln -= dt;
    if (p.fireCd > 0) p.fireCd -= dt;
    if (p.overloadCd > 0) p.overloadCd -= dt;
    if (p.dashCd > 0) p.dashCd -= dt;
    if (p.muzzleTimer > 0) p.muzzleTimer -= dt;
    if (p.dropThrough > 0) p.dropThrough -= dt;

    const moveX = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    const jumpPressed = inp.jump && !p.prevJump;
    const dashPressed = inp.dash && !p.prevDash;
    const swapPressed = inp.swap && !p.prevSwap;
    const overloadPressed = inp.overload && !p.prevOverload;
    p.prevJump = inp.jump;
    p.prevDash = inp.dash;
    p.prevSwap = inp.swap;
    p.prevOverload = inp.overload;

    // Quick swap between 2 weapon slots
    if (swapPressed) {
      p.activeSlot = p.activeSlot === 0 ? 1 : 0;
      this._syncActiveWeaponFields(p);
      this._spawnCaption(`${p.weapon}`, p.x + 18, p.y - 16, WEAPONS[p.weapon]?.color || '#ffca28', 22);
      this.onSfx('pickup');
    }

    // Overload special attack (Operation Galuga signature!)
    if (overloadPressed && p.overloadCd <= 0) {
      this._triggerOverload(p);
    }

    if (moveX !== 0) p.facing = moveX;

    let aimX = moveX;
    let aimY = inp.up ? -1 : inp.down && !p.grounded ? 1 : 0;
    if (aimX === 0 && aimY === 0) aimX = p.facing;
    const len = Math.hypot(aimX, aimY) || 1;
    p.aimX = aimX / len;
    p.aimY = aimY / len;

    // Crouching when grounded and holding Down
    const wantsCrouch = p.grounded && inp.down && p.dashTimer <= 0;
    if (wantsCrouch && !p.crouching) {
      p.y += PLAYER_H - PLAYER_CROUCH_H;
      p.h = PLAYER_CROUCH_H;
      p.crouching = true;
    } else if (!wantsCrouch && p.crouching) {
      p.y -= PLAYER_H - PLAYER_CROUCH_H;
      p.h = PLAYER_H;
      p.crouching = false;
    }

    // Dash / Combat Roll (brief i-frames)
    if (dashPressed && p.dashCd <= 0 && p.dashTimer <= 0) {
      p.dashTimer = PLAYER_DASH_TIME;
      p.dashCd = PLAYER_DASH_COOLDOWN;
      p.dashDir = moveX !== 0 ? moveX : p.facing;
      p.invuln = Math.max(p.invuln, PLAYER_DASH_TIME + 0.08);
      this.onSfx('dash');
      this._emitEvent('sfx', { name: 'dash' });
      this._spawnBurst(p.x + p.w / 2, p.y + p.h - 6, '#e8e0cc', 6, 130);
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashDir * PLAYER_DASH_SPEED;
      p.vy = 0;
    } else {
      const speedMul = p.crouching ? 0.35 : 1;
      p.vx = moveX * PLAYER_SPEED * speedMul;

      if (jumpPressed) {
        if (p.grounded && inp.down && p.y + p.h < GROUND_Y - 10) {
          p.dropThrough = 0.24;
          p.grounded = false;
          p.y += 6;
          p.jumpsLeft = 1;
        } else if (p.jumpsLeft > 0) {
          const isDouble = !p.grounded;
          p.vy = isDouble ? -PLAYER_JUMP * 0.9 : -PLAYER_JUMP;
          p.grounded = false;
          p.jumpsLeft -= 1;
          this.onSfx('jump');
          this._emitEvent('sfx', { name: 'jump' });
          if (isDouble) {
            this._spawnBurst(p.x + p.w / 2, p.y + p.h, '#90e8ff', 8, 150);
          }
        }
      }

      p.vy = Math.min(MAX_FALL, p.vy + GRAVITY * dt);
    }

    p.x += p.vx * dt;
    p.x = clamp(p.x, this.cameraX + 14, this.cameraX + GAME_W - p.w - 14);

    const prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    p.grounded = false;

    if (p.vy >= 0 && p.dropThrough <= 0) {
      for (const plat of this.level.platforms) {
        const horiz = p.x + p.w - 6 > plat.x && p.x + 6 < plat.x + plat.w;
        if (horiz && prevBottom <= plat.y + 10 && p.y + p.h >= plat.y) {
          p.y = plat.y - p.h;
          p.vy = 0;
          p.grounded = true;
          p.jumpsLeft = 2;
          break;
        }
      }
    }

    if (p.y + p.h >= GROUND_Y) {
      p.y = GROUND_Y - p.h;
      p.vy = 0;
      p.grounded = true;
      p.jumpsLeft = 2;
    }

    if (Math.abs(p.vx) > 20 && p.grounded) {
      p.runCycle += dt * 13;
    } else {
      p.runCycle *= 0.85;
    }

    if (inp.shoot && p.fireCd <= 0) {
      this._firePlayerWeapon(p);
    }
  }

  _triggerOverload(p) {
    const slot = p.weapons[p.activeSlot];
    const wId = slot.id;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;

    p.overloadCd = 1.6;
    p.invuln = Math.max(p.invuln, 0.55);
    this.shake = Math.max(this.shake, 14);
    this.hitstop = 0.04;
    this.onSfx('explosion', true);
    this._emitEvent('sfx', { name: 'explosion', big: true });

    // Consume 1 level, or revert non-Rifle weapon back to Rifle
    if (slot.level > 1) {
      slot.level -= 1;
    } else if (slot.id !== 'RIFLE') {
      slot.id = 'RIFLE';
      slot.level = 1;
    }
    this._syncActiveWeaponFields(p);

    if (wId === 'SPREAD') {
      this._spawnCaption('NOVA BURST!', cx, cy - 30, '#ffca28', 34);
      this._spawnWave(cx, cy, '#ff8f20', 220);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        this.bullets.push({
          id: this.nextId++,
          owner: p.id,
          fromEnemy: false,
          x: cx,
          y: cy,
          vx: Math.cos(a) * 920,
          vy: Math.sin(a) * 920,
          r: 11,
          damage: 3.5,
          color: '#ff9d2e',
          pierce: true,
          life: 1.0,
          weapon: 'SPREAD',
        });
      }
    } else if (wId === 'LASER') {
      this._spawnCaption('HYPER BEAM!', cx, cy - 30, '#34d1d6', 34);
      this._spawnWave(cx, cy, '#34d1d6', 250);
      for (let k = -1; k <= 1; k++) {
        this.bullets.push({
          id: this.nextId++,
          owner: p.id,
          fromEnemy: false,
          x: cx + p.facing * 22,
          y: cy + k * 20,
          vx: p.facing * 1550,
          vy: 0,
          r: 16,
          damage: 6,
          color: '#34d1d6',
          pierce: true,
          life: 1.1,
          weapon: 'LASER',
        });
      }
    } else if (wId === 'FLAME') {
      this._spawnCaption('INFERNO!', cx, cy - 30, '#ff4e2a', 36);
      this._spawnWave(cx, cy, '#ff4e2a', 290);
      // Clear nearby enemy bullets!
      this.bullets = this.bullets.filter((b) => !b.fromEnemy || Math.hypot(b.x - cx, b.y - cy) > 290);
      for (const e of this.enemies) {
        if (!e.dead && Math.hypot(e.x - cx, e.y - cy) < 300) {
          e.hp -= 5;
          e.hurtFlash = 0.2;
          if (e.hp <= 0) {
            e.dead = true;
            this._awardScore(p.id, e.score);
            this._spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#ff6f20', 14, 260, false);
          }
        }
      }
    } else {
      this._spawnCaption('EMP PULSE!', cx, cy - 30, '#ffe066', 32);
      this._spawnWave(cx, cy, '#ffe066', 210);
      this.bullets = this.bullets.filter((b) => !b.fromEnemy || Math.hypot(b.x - cx, b.y - cy) > 220);
      for (let i = -2; i <= 2; i++) {
        const a = Math.atan2(p.aimY, p.aimX) + i * 0.14;
        this.bullets.push({
          id: this.nextId++,
          owner: p.id,
          fromEnemy: false,
          x: cx,
          y: cy,
          vx: Math.cos(a) * 1180,
          vy: Math.sin(a) * 1180,
          r: 10,
          damage: 2.5,
          color: '#ffe066',
          pierce: true,
          life: 0.9,
          weapon: 'RAPID',
        });
      }
    }
  }

  _firePlayerWeapon(p) {
    const w = WEAPONS[p.weapon] || WEAPONS.RIFLE;
    const lv2 = p.weaponLevel >= 2;
    p.fireCd = lv2 ? w.fireRate * 0.78 : w.fireRate;
    p.muzzleTimer = 0.08;

    const baseAngle = Math.atan2(p.aimY, p.aimX);
    const originX = p.x + p.w * 0.5 + p.aimX * 26;
    const originY = p.y + (p.crouching ? 16 : 24) + p.aimY * 18;

    const spreadCount = lv2 && w.id === 'SPREAD' ? 7 : lv2 && w.id === 'RAPID' ? 2 : w.spread;
    const half = (spreadCount - 1) / 2;
    for (let i = 0; i < spreadCount; i++) {
      const offset = (i - half) * (w.angleStep || 0.06);
      const a = baseAngle + offset;
      this.bullets.push({
        id: this.nextId++,
        owner: p.id,
        fromEnemy: false,
        x: originX,
        y: originY,
        vx: Math.cos(a) * w.speed * (lv2 ? 1.1 : 1),
        vy: Math.sin(a) * w.speed * (lv2 ? 1.1 : 1),
        r: lv2 ? w.radius + 2 : w.radius,
        damage: lv2 ? w.damage * 1.4 : w.damage,
        color: w.color,
        pierce: w.pierce || lv2 && w.id === 'LASER',
        life: w.life,
        weapon: w.id,
        lv2,
      });
    }

    this.onSfx('shoot', w.id);
    this._emitEvent('sfx', { name: 'shoot', weapon: w.id });
    if (w.id === 'SPREAD' || w.id === 'LASER') {
      this.shake = Math.max(this.shake, lv2 ? 4 : 2.5);
    }
  }

  _updatePods(dt) {
    this.podSpawnTimer -= dt;
    if (this.podSpawnTimer <= 0 && this.pods.length < 2) {
      this.podSpawnTimer = 8.5 + Math.random() * 3.5;
      const drop = pick(WEAPON_LIST);
      this.pods.push({
        id: this.nextId++,
        x: this.cameraX - 40,
        y: 120 + Math.random() * 140,
        baseY: 120 + Math.random() * 140,
        vx: 155,
        w: 52,
        h: 30,
        drop,
        bob: Math.random() * 6,
        dead: false,
      });
    }

    for (const pod of this.pods) {
      pod.bob += dt * 4.5;
      pod.x += pod.vx * dt;
      pod.y = pod.baseY + Math.sin(pod.bob) * 26;
      if (pod.x > this.cameraX + GAME_W + 90) pod.dead = true;
    }
    this.pods = this.pods.filter((p) => !p.dead);
  }

  _updateCamera(dt) {
    const living = this.players.filter((p) => !p.dead);
    if (living.length === 0) return;

    const maxPlayerX = Math.max(...living.map((p) => p.x));
    const targetCam = this.bossTriggered
      ? BOSS_ARENA_X
      : clamp(maxPlayerX - GAME_W * 0.42, this.cameraX, BOSS_ARENA_X);

    if (targetCam > this.cameraX) {
      this.cameraX += (targetCam - this.cameraX) * Math.min(1, dt * 6);
    }
    this.cameraX = clamp(this.cameraX, 0, Math.min(BOSS_ARENA_X, LEVEL_W - GAME_W));
  }

  _checkSpawns() {
    for (const sp of this.level.spawnPoints) {
      if (!sp.spawned && sp.x < this.cameraX + GAME_W + 80) {
        sp.spawned = true;
        this._spawnEnemy(sp.type, sp.x, sp.y);
      }
    }
  }

  _spawnEnemy(type, x, y) {
    const base = {
      id: this.nextId++,
      type,
      x,
      y,
      vx: 0,
      vy: 0,
      facing: -1,
      fireCd: 1.0 + Math.random() * 0.8,
      hurtFlash: 0,
      dead: false,
      anim: Math.random() * 6,
    };

    if (type === 'trooper') {
      this.enemies.push({ ...base, w: 34, h: 56, y: y - 56, hp: 2, maxHp: 2, speed: 120, score: 150 });
    } else if (type === 'rifleman') {
      this.enemies.push({ ...base, w: 36, h: 58, y: y - 58, hp: 3, maxHp: 3, speed: 0, score: 220 });
    } else if (type === 'turret') {
      this.enemies.push({ ...base, w: 48, h: 42, y: y - 42, hp: 6, maxHp: 6, speed: 0, angle: Math.PI, score: 350 });
    } else if (type === 'drone') {
      this.enemies.push({ ...base, w: 46, h: 36, y, baseY: y, hp: 4, maxHp: 4, speed: 95, score: 280 });
    }
  }

  _spawnBoss() {
    this.bossTriggered = true;
    this.bossAlertTimer = 2.4;
    this.boss = {
      x: BOSS_ARENA_X + GAME_W - 250,
      y: GROUND_Y - 220,
      w: 190,
      h: 220,
      hp: 180,
      maxHp: 180,
      phase: 1,
      fireCd: 1.2,
      missileCd: 2.8,
      hurtFlash: 0,
      bob: 0,
      dead: false,
    };
    this.onSfx('bossAlert');
    this._emitEvent('sfx', { name: 'bossAlert' });
    this._spawnCaption('WARNING!', BOSS_ARENA_X + GAME_W / 2, 230, '#ff4e2a', 54);
    this.shake = 10;
  }

  _nearestPlayer(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const p of this.players) {
      if (p.dead) continue;
      const d = Math.hypot(p.x + p.w / 2 - x, p.y + p.h / 2 - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  _updateEnemies(dt) {
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.anim += dt * 7;
      if (e.hurtFlash > 0) e.hurtFlash -= dt;
      e.fireCd -= dt;

      const target = this._nearestPlayer(e.x, e.y);
      if (target) {
        e.facing = target.x + target.w / 2 >= e.x + e.w / 2 ? 1 : -1;
      }

      if (e.type === 'trooper') {
        e.vx = -e.speed;
        e.x += e.vx * dt;
        e.vy = Math.min(MAX_FALL, e.vy + GRAVITY * dt);
        e.y += e.vy * dt;
        if (e.y + e.h >= GROUND_Y) {
          e.y = GROUND_Y - e.h;
          e.vy = 0;
        }
        if (target && e.fireCd <= 0 && e.x > this.cameraX && e.x < this.cameraX + GAME_W - 20) {
          e.fireCd = 2.0 + Math.random() * 0.9;
          this._enemyShoot(e.x + e.w / 2, e.y + 22, e.facing, 0, 390, '#ff5252', 7);
        }
      } else if (e.type === 'rifleman') {
        if (target && e.fireCd <= 0 && e.x > this.cameraX - 20 && e.x < this.cameraX + GAME_W - 20) {
          e.fireCd = 1.65 + Math.random() * 0.65;
          const dx = target.x + target.w / 2 - (e.x + e.w / 2);
          const dy = target.y + target.h / 2 - (e.y + 22);
          const d = Math.hypot(dx, dy) || 1;
          this._enemyShoot(e.x + e.w / 2, e.y + 22, dx / d, dy / d, 430, '#ff7043', 8);
        }
      } else if (e.type === 'turret') {
        if (target) {
          const dx = target.x + target.w / 2 - (e.x + e.w / 2);
          const dy = target.y + target.h / 2 - (e.y + 18);
          e.angle = Math.atan2(dy, dx);
          if (e.fireCd <= 0 && e.x > this.cameraX && e.x < this.cameraX + GAME_W) {
            e.fireCd = 1.35;
            this._enemyShoot(
              e.x + e.w / 2 + Math.cos(e.angle) * 24,
              e.y + 18 + Math.sin(e.angle) * 24,
              Math.cos(e.angle),
              Math.sin(e.angle),
              450,
              '#ffca28',
              9
            );
          }
        }
      } else if (e.type === 'drone') {
        e.x -= e.speed * dt;
        e.y = e.baseY + Math.sin(e.anim * 0.55) * 48;
        if (target && e.fireCd <= 0 && e.x > this.cameraX + 40 && e.x < this.cameraX + GAME_W - 20) {
          e.fireCd = 1.75;
          const dx = target.x + target.w / 2 - (e.x + e.w / 2);
          const dy = target.y + target.h / 2 - (e.y + e.h / 2);
          const d = Math.hypot(dx, dy) || 1;
          this._enemyShoot(e.x + e.w / 2, e.y + e.h / 2, dx / d, dy / d, 400, '#ff4e2a', 8);
        }
      }

      if (e.x < this.cameraX - 240) {
        e.dead = true;
        continue;
      }

      for (const p of this.players) {
        if (!p.dead && p.invuln <= 0 && aabbOverlap(e, p)) {
          this._hurtPlayer(p);
        }
      }
    }

    this.enemies = this.enemies.filter((e) => !e.dead);
  }

  _updateBoss(dt) {
    const b = this.boss;
    b.bob += dt * (b.phase === 2 ? 5.2 : 3.2);
    if (b.hurtFlash > 0) b.hurtFlash -= dt;

    if (b.hp < b.maxHp * 0.5 && b.phase === 1) {
      b.phase = 2;
      this.shake = 14;
      this._spawnWave(b.x + 95, b.y + 110, '#ff4e2a', 260);
      this._spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#ffca28', 24, 340, true);
      this._spawnCaption('ENRAGED!', b.x + 60, b.y - 20, '#ff4e2a', 40);
      this.onSfx('explosion', true);
      this._emitEvent('sfx', { name: 'explosion', big: true });
    }

    const sway = Math.sin(b.bob * 0.45) * (b.phase === 2 ? 55 : 28);
    b.x = BOSS_ARENA_X + GAME_W - 260 + sway;
    b.y = GROUND_Y - 220 + Math.abs(Math.sin(b.bob * 0.9)) * -10;

    const target = this._nearestPlayer(b.x, b.y);
    b.fireCd -= dt;
    b.missileCd -= dt;

    if (b.fireCd <= 0 && target) {
      b.fireCd = b.phase === 2 ? 0.92 : 1.4;
      const sx = b.x + 18;
      const sy = b.y + 84;
      const dx = target.x + target.w / 2 - sx;
      const dy = target.y + target.h / 2 - sy;
      const base = Math.atan2(dy, dx);
      const count = b.phase === 2 ? 5 : 3;
      const half = (count - 1) / 2;
      for (let i = 0; i < count; i++) {
        const a = base + (i - half) * 0.16;
        this._enemyShoot(sx, sy, Math.cos(a), Math.sin(a), b.phase === 2 ? 470 : 410, '#ff5252', 11);
      }
      this.onSfx('shoot', 'SPREAD');
      this._emitEvent('sfx', { name: 'shoot', weapon: 'SPREAD' });
    }

    if (b.missileCd <= 0) {
      b.missileCd = b.phase === 2 ? 2.0 : 3.1;
      this.bullets.push({
        id: this.nextId++,
        owner: 0,
        fromEnemy: true,
        gravity: true,
        x: b.x + 95,
        y: b.y + 24,
        vx: -260 - Math.random() * 240,
        vy: -560 - Math.random() * 140,
        r: 13,
        damage: 1,
        color: '#ffca28',
        pierce: false,
        life: 3.0,
      });
    }

    for (const p of this.players) {
      if (!p.dead && p.invuln <= 0 && aabbOverlap(b, p)) {
        this._hurtPlayer(p);
      }
    }
  }

  _enemyShoot(x, y, dx, dy, speed, color, r = 8) {
    this.bullets.push({
      id: this.nextId++,
      owner: 0,
      fromEnemy: true,
      x,
      y,
      vx: dx * speed,
      vy: dy * speed,
      r,
      damage: 1,
      color,
      pierce: false,
      life: 2.8,
    });
  }

  _updateBullets(dt) {
    for (const b of this.bullets) {
      b.life -= dt;
      if (b.gravity) b.vy += GRAVITY * 0.6 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.y > GROUND_Y && b.gravity) {
        this._spawnBurst(b.x, GROUND_Y - 6, '#ff6f20', 10, 220, false);
        b.life = 0;
        continue;
      }

      if (b.x < this.cameraX - 60 || b.x > this.cameraX + GAME_W + 60 || b.y < -80 || b.y > GAME_H + 80) {
        b.life = 0;
        continue;
      }

      if (b.fromEnemy) {
        for (const p of this.players) {
          if (!p.dead && p.invuln <= 0 && circleRectOverlap(b.x, b.y, b.r * 0.85, p)) {
            this._hurtPlayer(p);
            b.life = 0;
            break;
          }
        }
        continue;
      }

      // Player bullet vs Flying Weapon Pods
      for (const pod of this.pods) {
        if (pod.dead) continue;
        if (circleRectOverlap(b.x, b.y, b.r, pod)) {
          pod.dead = true;
          this.pickups.push({
            id: this.nextId++,
            x: pod.x + pod.w / 2,
            y: pod.y + pod.h / 2,
            vy: -140,
            type: pod.drop,
            life: 16,
            bob: 0,
          });
          this._spawnBurst(pod.x + pod.w / 2, pod.y + pod.h / 2, WEAPONS[pod.drop]?.color || '#ffca28', 14, 240);
          this._spawnCaption('POD!', pod.x + pod.w / 2, pod.y - 6, '#ffca28', 26);
          this.onSfx('explosion', false);
          this._emitEvent('sfx', { name: 'explosion', big: false });
          if (!b.pierce) {
            b.life = 0;
            break;
          }
        }
      }
      if (b.life <= 0) continue;

      // Player bullet vs Crates
      for (const c of this.level.crates) {
        if (c.dead) continue;
        if (circleRectOverlap(b.x, b.y, b.r, c)) {
          c.hp -= b.damage;
          this._spawnBurst(b.x, b.y, '#ffca28', 6, 150);
          if (c.hp <= 0) {
            c.dead = true;
            this.pickups.push({
              id: this.nextId++,
              x: c.x + c.w / 2,
              y: c.y + 10,
              vy: -240,
              type: c.drop,
              life: 14,
              bob: 0,
            });
            this._spawnBurst(c.x + c.w / 2, c.y + c.h / 2, '#c78c44', 14, 240);
            this._spawnCaption('LOOT!', c.x + c.w / 2, c.y - 6, '#ffca28', 24);
            this.onSfx('explosion', false);
            this._emitEvent('sfx', { name: 'explosion', big: false });
          } else {
            this.onSfx('hit');
          }
          if (!b.pierce) {
            b.life = 0;
            break;
          }
        }
      }
      if (b.life <= 0) continue;

      // Player bullet vs Enemies
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (circleRectOverlap(b.x, b.y, b.r, e)) {
          e.hp -= b.damage;
          e.hurtFlash = 0.08;
          this._spawnBurst(b.x, b.y, '#fff7d6', 5, 160);
          if (e.hp <= 0) {
            e.dead = true;
            this._awardScore(b.owner, e.score);
            this._spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#ff6f20', 14, 260, false);
            this._spawnCaption(pick(COMIC_WORDS.kill), e.x + e.w / 2, e.y, '#ffca28', 26);
            this.shake = Math.max(this.shake, 5);
            this.hitstop = 0.02;
            this.onSfx('explosion', false);
            this._emitEvent('sfx', { name: 'explosion', big: false });
          } else {
            this.onSfx('hit');
          }
          if (!b.pierce) {
            b.life = 0;
            break;
          }
        }
      }
      if (b.life <= 0) continue;

      // Player bullet vs Boss
      if (this.boss && !this.boss.dead) {
        if (circleRectOverlap(b.x, b.y, b.r, this.boss)) {
          this.boss.hp -= b.damage;
          this.boss.hurtFlash = 0.06;
          this._spawnBurst(b.x, b.y, '#ffca28', 6, 190);
          if (Math.random() < 0.14) {
            this._spawnCaption(pick(COMIC_WORDS.bossHit), b.x, b.y - 10, '#fff7d6', 22);
          }
          this.onSfx('hit');
          if (this.boss.hp <= 0) {
            this.boss.hp = 0;
            this.boss.dead = true;
            this._awardScore(b.owner, 5000);
            this._spawnWave(this.boss.x + 95, this.boss.y + 110, '#ffca28', 360);
            this._spawnBurst(this.boss.x + 90, this.boss.y + 100, '#ffca28', 38, 420, true);
            this._spawnBurst(this.boss.x + 120, this.boss.y + 60, '#ff4e2a', 28, 360, true);
            this._spawnCaption('KA-BOOM!!', this.boss.x + 80, this.boss.y + 40, '#ffca28', 58);
            this.shake = 22;
            this.phase = 'victory';
            this.endTimer = 0;
            this.onSfx('explosion', true);
            this.onSfx('victory');
            this._emitEvent('sfx', { name: 'victory' });
            this._emitEvent('victory');
            this.onEnd('victory');
          }
          if (!b.pierce) b.life = 0;
        }
      }
    }

    this.bullets = this.bullets.filter((b) => b.life > 0);
  }

  _updatePickups(dt) {
    for (const pk of this.pickups) {
      pk.life -= dt;
      pk.bob += dt * 5;
      pk.vy = Math.min(MAX_FALL, pk.vy + GRAVITY * 0.65 * dt);
      pk.y += pk.vy * dt;
      if (pk.y > GROUND_Y - 22) {
        pk.y = GROUND_Y - 22;
        pk.vy = 0;
      }

      const rect = { x: pk.x - 18, y: pk.y - 18, w: 36, h: 36 };
      for (const p of this.players) {
        if (!p.dead && aabbOverlap(rect, p)) {
          // Operation Galuga upgrade rule: duplicate upgrades to Lv.2, otherwise replaces active slot
          const matchSlot = p.weapons.find((s) => s.id === pk.type);
          if (matchSlot) {
            matchSlot.level = 2;
            this._spawnCaption(`${pk.type} LV.2!`, pk.x, pk.y - 18, '#ffe066', 28);
          } else {
            p.weapons[p.activeSlot] = { id: pk.type, level: 1 };
            this._spawnCaption(`${pk.type}!`, pk.x, pk.y - 18, '#34d1d6', 28);
          }
          this._syncActiveWeaponFields(p);
          this._awardScore(p.id, 300);
          this._spawnBurst(pk.x, pk.y, '#34d1d6', 12, 210);
          this.onSfx('pickup');
          this._emitEvent('sfx', { name: 'pickup' });
          pk.life = 0;
          break;
        }
      }
    }
    this.pickups = this.pickups.filter((pk) => pk.life > 0);
  }

  _updateParticlesAndCaptions(dt) {
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 480 * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);

    for (const wv of this.waves) {
      wv.life -= dt;
      wv.r = wv.maxR * (1 - wv.life / wv.maxLife);
    }
    this.waves = this.waves.filter((wv) => wv.life > 0);

    for (const cap of this.captions) {
      cap.life -= dt;
      cap.y += cap.vy * dt;
      cap.vy *= 0.94;
    }
    this.captions = this.captions.filter((cap) => cap.life > 0);
  }

  _hurtPlayer(p) {
    p.lives = Math.max(0, p.lives - 1);
    p.dead = true;
    p.respawnTimer = 1.5;
    p.invuln = 2.0;
    this.shake = Math.max(this.shake, 11);
    this._spawnBurst(p.x + p.w / 2, p.y + p.h / 2, p.id === 1 ? '#e53935' : '#1f78c8', 16, 260);
    this._spawnCaption(pick(COMIC_WORDS.hurt), p.x + 18, p.y - 10, '#ff4e2a', 30);
    this.onSfx('hurt');
    this._emitEvent('sfx', { name: 'hurt' });
  }

  _awardScore(ownerId, pts) {
    const p = this.players.find((pl) => pl.id === ownerId);
    if (p) p.score += pts;
  }

  getSnapshot() {
    const events = this.eventsQueue;
    this.eventsQueue = [];
    return {
      t: Number(this.time.toFixed(2)),
      cam: Math.round(this.cameraX),
      sec: this.sectorName,
      ph: this.phase,
      shk: Math.round(this.shake * 10) / 10,
      ba: Number(this.bossAlertTimer.toFixed(2)),
      p: this.players.map((p) => ({
        id: p.id,
        x: Math.round(p.x),
        y: Math.round(p.y),
        w: p.w,
        h: p.h,
        f: p.facing,
        ax: Number(p.aimX.toFixed(2)),
        ay: Number(p.aimY.toFixed(2)),
        g: p.grounded ? 1 : 0,
        cr: p.crouching ? 1 : 0,
        lv: p.lives,
        sc: p.score,
        wp: p.weapon,
        wl: p.weaponLevel,
        ws: p.weapons,
        as: p.activeSlot,
        dc: Number(p.dashCd.toFixed(2)),
        dt: Number(p.dashTimer.toFixed(2)),
        iv: Number(p.invuln.toFixed(2)),
        dd: p.dead ? 1 : 0,
        mz: Number(p.muzzleTimer.toFixed(2)),
        rc: Number(p.runCycle.toFixed(2)),
      })),
      e: this.enemies.map((e) => ({
        id: e.id,
        ty: e.type,
        x: Math.round(e.x),
        y: Math.round(e.y),
        w: e.w,
        h: e.h,
        f: e.facing,
        an: Number((e.angle || 0).toFixed(2)),
        hf: e.hurtFlash > 0 ? 1 : 0,
        am: Number(e.anim.toFixed(2)),
      })),
      pd: this.pods.map((pd) => ({
        x: Math.round(pd.x),
        y: Math.round(pd.y),
        w: pd.w,
        h: pd.h,
        dr: pd.drop,
      })),
      b: this.bullets.map((b) => ({
        x: Math.round(b.x),
        y: Math.round(b.y),
        r: b.r,
        c: b.color,
        fe: b.fromEnemy ? 1 : 0,
        wp: b.weapon || '',
      })),
      cr: this.level.crates.filter((c) => !c.dead).map((c) => c.id),
      pk: this.pickups.map((pk) => ({
        x: Math.round(pk.x),
        y: Math.round(pk.y),
        ty: pk.type,
        bb: Number(pk.bob.toFixed(2)),
      })),
      bs: this.boss
        ? {
            x: Math.round(this.boss.x),
            y: Math.round(this.boss.y),
            w: this.boss.w,
            h: this.boss.h,
            hp: Math.round(this.boss.hp),
            mh: this.boss.maxHp,
            ps: this.boss.phase,
            hf: this.boss.hurtFlash > 0 ? 1 : 0,
            bb: Number(this.boss.bob.toFixed(2)),
            dd: this.boss.dead ? 1 : 0,
          }
        : null,
      ev: events,
    };
  }

  applySnapshot(snap) {
    if (!snap) return;
    this.cameraX = snap.cam;
    this.sectorName = snap.sec;
    const prevPhase = this.phase;
    this.phase = snap.ph;
    this.shake = Math.max(this.shake, snap.shk);
    this.bossAlertTimer = snap.ba;

    this.players = snap.p.map((p) => ({
      id: p.id,
      x: p.x,
      y: p.y,
      w: p.w,
      h: p.h,
      facing: p.f,
      aimX: p.ax,
      aimY: p.ay,
      grounded: !!p.g,
      crouching: !!p.cr,
      lives: p.lv,
      score: p.sc,
      weapon: p.wp,
      weaponLevel: p.wl || 1,
      weapons: p.ws || [{ id: p.wp, level: p.wl || 1 }, { id: 'RIFLE', level: 1 }],
      activeSlot: p.as || 0,
      dashCd: p.dc,
      dashTimer: p.dt,
      invuln: p.iv,
      dead: !!p.dd,
      muzzleTimer: p.mz,
      runCycle: p.rc,
    }));

    this.enemies = snap.e.map((e) => ({
      id: e.id,
      type: e.ty,
      x: e.x,
      y: e.y,
      w: e.w,
      h: e.h,
      facing: e.f,
      angle: e.an,
      hurtFlash: e.hf ? 0.08 : 0,
      anim: e.am,
    }));

    this.pods = (snap.pd || []).map((pd) => ({
      x: pd.x,
      y: pd.y,
      w: pd.w,
      h: pd.h,
      drop: pd.dr,
    }));

    this.bullets = snap.b.map((b) => ({
      x: b.x,
      y: b.y,
      r: b.r,
      color: b.c,
      fromEnemy: !!b.fe,
      weapon: b.wp,
    }));

    const aliveCrates = new Set(snap.cr);
    for (const c of this.level.crates) {
      c.dead = !aliveCrates.has(c.id);
    }

    this.pickups = snap.pk.map((pk) => ({
      x: pk.x,
      y: pk.y,
      type: pk.ty,
      bob: pk.bb,
    }));

    this.boss = snap.bs
      ? {
          x: snap.bs.x,
          y: snap.bs.y,
          w: snap.bs.w,
          h: snap.bs.h,
          hp: snap.bs.hp,
          maxHp: snap.bs.mh,
          phase: snap.bs.ps,
          hurtFlash: snap.bs.hf ? 0.06 : 0,
          bob: snap.bs.bb,
          dead: !!snap.bs.dd,
        }
      : null;

    if (Array.isArray(snap.ev)) {
      for (const ev of snap.ev) {
        if (ev.type === 'sfx') this.onSfx(ev.name, ev.weapon || ev.big);
      }
    }

    if (prevPhase === 'playing' && this.phase !== 'playing') {
      this.onEnd(this.phase);
    }
  }
}
