import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BARREL_SPAWNS,
  BOSS_ARENA_X,
  CHECKPOINT_X,
  CRATE_SPAWNS,
  ENEMY_CONFIGS,
  ENEMY_SPAWNS,
  GROUND_Y,
  LEVEL_MAX_X,
  LEVEL_MIN_X,
  LEVEL_PLATFORMS,
  WEAPON_ORDER,
  WEAPONS,
} from './constants';
import { AssetManager } from './assets';
import { AudioEngine } from './audio';
import { FxManager } from './effects/fx';
import { InputController } from './input';
import { createEnemyRig, EnemyRig } from './models/enemies';
import { RavenModel } from './models/raven';
import { PhysicsWorld } from './physics';
import { getTextures } from './textures';
import { EnemyType, GamePhase, QualityPreset, RavenAnimState, WeaponId } from './types';
import { buildJungleWorld, JungleWorldHandles } from './world/jungle';

interface Projectile {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  damage: number;
  fromEnemy: boolean;
  pierce: boolean;
  explosiveRadius: number;
  color: number;
  life: number;
}

interface GrenadeObj {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  fromEnemy: boolean;
  life: number;
}

interface EnemyEntity {
  id: number;
  type: EnemyType;
  rig: EnemyRig;
  pos: THREE.Vector3;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackDistance: number;
  fireInterval: number;
  scoreValue: number;
  spawnX: number;
  baseY: number;
  facing: number;
  state: 'patrol' | 'aim' | 'shoot' | 'reload' | 'cover' | 'hurt';
  timer: number;
  shotsLeft: number;
  hurtTimer: number;
  phase2: boolean;
  dead: boolean;
  deathTimer: number;
}

interface PropEntity {
  kind: 'barrel' | 'crate';
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  hp: number;
  dead: boolean;
}

export interface HudCallbacks {
  onHudUpdate: (data: {
    hp: number;
    maxHp: number;
    lives: number;
    score: number;
    grenades: number;
    weaponName: string;
    weaponIndex: number;
    ammo: number;
    magSize: number;
    reloading: boolean;
    objective: string;
    bossActive: boolean;
    bossHp: number;
    bossMaxHp: number;
    phase: GamePhase;
  }) => void;
}

export class ShadowStrikeGame {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.OrthographicCamera;
  private assets = new AssetManager();
  private audio = new AudioEngine();
  private input = new InputController();
  private physics = new PhysicsWorld();
  private fx: FxManager;
  private worldHandles: JungleWorldHandles | null = null;
  private raven = new RavenModel();
  private callbacks: HudCallbacks;

  private phase: GamePhase = 'menu';
  private quality: QualityPreset = 'high';
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;

  // Player state
  private playerPos = new THREE.Vector3(2, GROUND_Y, 0);
  private playerVel = new THREE.Vector3();
  private playerFacing = 1;
  private playerGrounded = true;
  private playerCrouching = false;
  private coyoteTimer = 0;
  private hp = 100;
  private heroMarker = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.5, 3),
    new THREE.MeshBasicMaterial({ color: 0x35e0ff, depthTest: false, fog: false })
  );
  private maxHp = 100;
  private lives = 3;
  private score = 0;
  private grenades = 5;
  private respawnPos = new THREE.Vector3(2, GROUND_Y, 0);
  private checkpointReached = false;
  private invulnTimer = 1.2;
  private hurtTimer = 0;
  private landTimer = 0;
  private throwTimer = 0;
  private fireCd = 0;
  private activeWeaponIdx = 0;
  private ammoMap: Record<WeaponId, number> = { rifle: 30, shotgun: 8, sniper: 5, rocket: 3, laser: 20 };
  private reloading = false;
  private reloadTimer = 0;
  private animState: RavenAnimState = 'idle';

  // Camera
  private camX = 6;
  private camZoom = 11.2;
  private shake = 0;
  private bossActive = false;

  // Entities
  private projectiles: Projectile[] = [];
  private grenadeObjs: GrenadeObj[] = [];
  private enemies: EnemyEntity[] = [];
  private enemyModels = new Map<EnemyType, Awaited<ReturnType<AssetManager['tryLoadGLB']>>>();
  private props: PropEntity[] = [];
  private nextId = 1;
  private objective = 'INFILTRATE JUNGLE OUTPOST';

  private raycaster = new THREE.Raycaster();
  private aimPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private aimPoint = new THREE.Vector3(10, 1.4, 0);
  private checkpointBeacon: THREE.Mesh | null = null;
  private ravenShadow: THREE.Mesh | null = null;

  constructor(container: HTMLElement, callbacks: HudCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    container.appendChild(this.renderer.domElement);

    // Procedural IBL reflections so steel, gunmetal, canopy glass, and armor pop realistically
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = Math.max(0.5, container.clientWidth / Math.max(1, container.clientHeight));
    this.camera = new THREE.OrthographicCamera(
      -this.camZoom * aspect,
      this.camZoom * aspect,
      this.camZoom * 0.56,
      -this.camZoom * 0.48,
      0.1,
      200
    );
    this.camera.position.set(6, 4.5, 22);
    this.camera.lookAt(6, 3.0, 0);

    this.fx = new FxManager(this.scene);
    this.scene.add(this.raven.root);
    this.heroMarker.rotation.z = Math.PI;
    this.heroMarker.renderOrder = 10;
    this.scene.add(this.heroMarker);

    // Soft grounded contact shadow blob beneath Raven
    const shMat = new THREE.MeshBasicMaterial({
      map: getTextures().shadowBlob,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.ravenShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9), shMat);
    this.ravenShadow.rotation.x = -Math.PI / 2;
    this.ravenShadow.position.set(2, GROUND_Y + 0.02, 0);
    this.scene.add(this.ravenShadow);

    window.addEventListener('resize', this.onResize);
    this.init();
  }

  private async init(): Promise<void> {
    await this.physics.init();
    this.worldHandles = await buildJungleWorld(this.scene, this.assets);

    // Hybrid character pipeline: prefer a rigged cinematic GLB when supplied,
    // but retain the complete procedural Raven when the model is absent/invalid.
    const ravenAsset = await this.assets.tryLoadGLB('raven');
    if (ravenAsset) {
      const attached = this.raven.attachGLB(ravenAsset);
      if (!attached) console.warn('[Operation Shadow Strike] raven.glb loaded but has no usable animated character clips; using procedural Raven.');
      else console.info('[Operation Shadow Strike] Cinematic Raven GLB loaded successfully.');
    } else {
      console.info('[Operation Shadow Strike] raven.glb not found; using procedural Raven fallback.');
    }

    // Checkpoint beacon pole
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 3.0, 8),
      new THREE.MeshStandardMaterial({ color: 0x33393d, metalness: 0.7, roughness: 0.4 })
    );
    pole.position.set(CHECKPOINT_X, 1.5, -1.6);
    this.scene.add(pole);
    this.checkpointBeacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffc12b })
    );
    this.checkpointBeacon.position.set(CHECKPOINT_X, 3.1, -1.6);
    this.scene.add(this.checkpointBeacon);

    // Optional cinematic enemy assets. Missing or invalid files transparently
    // fall back to the existing procedural rigs.
    const enemyAssetNames: Partial<Record<EnemyType, string>> = { soldier: 'soldier', heavy: 'heavy', robot: 'robot' };
    await Promise.all(Object.entries(enemyAssetNames).map(async ([type, name]) => {
      const gltf = await this.assets.tryLoadGLB(name!);
      if (gltf) this.enemyModels.set(type as EnemyType, gltf);
    }));
    this.resetWorldEntities();
    this.emitHud();

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public startGame(): void {
    this.audio.unlock();
    this.phase = 'playing';
    this.score = 0;
    this.lives = 3;
    this.hp = this.maxHp;
    this.grenades = 5;
    this.checkpointReached = false;
    this.respawnPos.set(2, GROUND_Y, 0);
    this.activeWeaponIdx = 0;
    this.raven.setWeapon('rifle');
    this.ammoMap = { rifle: 30, shotgun: 8, sniper: 5, rocket: 3, laser: 20 };
    this.reloading = false;
    this.bossActive = false;
    this.objective = 'INFILTRATE JUNGLE OUTPOST';
    if (this.checkpointBeacon) {
      (this.checkpointBeacon.material as THREE.MeshBasicMaterial).color.setHex(0xffc12b);
    }

    this.playerPos.copy(this.respawnPos);
    this.playerVel.set(0, 0, 0);
    this.playerFacing = 1;
    this.invulnTimer = 1.2;
    this.camX = 6;
    this.camZoom = 11.2;

    this.resetWorldEntities();
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') this.phase = 'paused';
    else if (this.phase === 'paused') this.phase = 'playing';
    this.emitHud();
  }

  public returnToMenu(): void {
    this.phase = 'menu';
    this.emitHud();
  }

  public selectWeapon(idx: number): void {
    if (idx < 0 || idx >= WEAPON_ORDER.length || idx === this.activeWeaponIdx) return;
    this.activeWeaponIdx = idx;
    this.reloading = false;
    this.reloadTimer = 0;
    this.raven.setWeapon(WEAPON_ORDER[idx]);
    this.audio.reload();
    this.emitHud();
  }

  public cycleWeapon(): void {
    this.selectWeapon((this.activeWeaponIdx + 1) % WEAPON_ORDER.length);
  }

  public setQuality(q: QualityPreset): void {
    this.quality = q;
    const pr =
      q === 'ultra'
        ? Math.min(window.devicePixelRatio || 1, 2)
        : q === 'high'
        ? Math.min(window.devicePixelRatio || 1, 1.75)
        : q === 'medium'
        ? 1.25
        : 1.0;
    this.renderer.setPixelRatio(pr);
    this.renderer.shadowMap.enabled = q !== 'low';
    this.worldHandles?.applyQuality(q);
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    return this.audio.toggleMute();
  }

  public getInputController(): InputController {
    return this.input;
  }

  private resetWorldEntities(): void {
    // Clear existing projectiles, grenades, enemies, props
    this.projectiles.forEach((p) => this.scene.remove(p.mesh));
    this.projectiles = [];
    this.grenadeObjs.forEach((g) => this.scene.remove(g.mesh));
    this.grenadeObjs = [];
    this.enemies.forEach((e) => this.scene.remove(e.rig.root));
    this.enemies = [];
    this.props.forEach((p) => this.scene.remove(p.mesh));
    this.props = [];

    // Spawn enemies
    for (const sp of ENEMY_SPAWNS) {
      const cfg = ENEMY_CONFIGS[sp.type];
      const rig = createEnemyRig(sp.type, this.enemyModels.get(sp.type));
      rig.root.position.set(sp.x, sp.y, 0);
      this.scene.add(rig.root);
      this.enemies.push({
        id: this.nextId++,
        type: sp.type,
        rig,
        pos: new THREE.Vector3(sp.x, sp.y, 0),
        hp: cfg.hp,
        maxHp: cfg.hp,
        speed: cfg.speed,
        damage: cfg.damage,
        attackDistance: cfg.attackDistance,
        fireInterval: cfg.fireInterval,
        scoreValue: cfg.scoreValue,
        spawnX: sp.x,
        baseY: sp.y,
        facing: -1,
        state: 'patrol',
        timer: 0.7 + Math.random() * 0.6,
        shotsLeft: 3,
        hurtTimer: 0,
        phase2: false,
        dead: false,
        deathTimer: 0,
      });
    }

    // Spawn textured explosive fuel drums with rolling steel hoops
    const tex = getTextures();
    const barrelMat = new THREE.MeshStandardMaterial({
      map: tex.fuelDrum,
      roughness: 0.46,
      metalness: 0.45,
    });
    const hoopMat = new THREE.MeshStandardMaterial({
      map: tex.metalDark,
      roughness: 0.38,
      metalness: 0.8,
    });
    for (const sp of BARREL_SPAWNS) {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.32, 16), barrelMat);
      for (const hy of [-0.62, -0.22, 0.22, 0.62]) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.455, 0.032, 6, 16), hoopMat);
        hoop.rotation.x = Math.PI / 2;
        hoop.position.y = hy;
        mesh.add(hoop);
      }
      mesh.position.set(sp.x, sp.y + 0.66, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.props.push({ kind: 'barrel', mesh, pos: new THREE.Vector3(sp.x, sp.y + 0.66, 0), hp: 28, dead: false });
    }

    // Spawn textured destructible military supply crates
    const crateMat = new THREE.MeshStandardMaterial({
      map: tex.ammoCrate,
      roughness: 0.82,
      metalness: 0.14,
    });
    for (const sp of CRATE_SPAWNS) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.12, 1.12), crateMat);
      mesh.position.set(sp.x, sp.y + 0.56, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.props.push({ kind: 'crate', mesh, pos: new THREE.Vector3(sp.x, sp.y + 0.56, 0), hp: 32, dead: false });
    }
  }

  private onResize = (): void => {
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h);
    this.updateCameraFrustum();
  };

  private updateCameraFrustum(): void {
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    const aspect = Math.max(0.6, w / h);
    this.camera.left = -this.camZoom * aspect;
    this.camera.right = this.camZoom * aspect;
    this.camera.top = this.camZoom * 0.56;
    this.camera.bottom = -this.camZoom * 0.48;
    this.camera.updateProjectionMatrix();
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    const inp = this.input.sample();
    if (inp.pause && (this.phase === 'playing' || this.phase === 'paused')) {
      this.togglePause();
    }

    if (this.phase === 'playing') {
      this.stepSimulation(dt, inp);
    } else if (this.phase === 'menu') {
      this.camX = 16 + Math.sin(this.elapsed * 0.12) * 8;
      this.raven.root.position.set(this.camX - 3, GROUND_Y, 0);
      this.raven.update(dt, 'idle', 1, 0, false);
    }

    this.heroMarker.position.set(this.raven.root.position.x, this.raven.root.position.y + 2.7, 0);
    if (this.ravenShadow) {
      const h = Math.max(0, this.raven.root.position.y - GROUND_Y);
      this.ravenShadow.position.set(this.raven.root.position.x, GROUND_Y + 0.03, 0);
      const s = Math.max(0.35, 1 - h * 0.12);
      this.ravenShadow.scale.set(s, s, 1);
      (this.ravenShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.18, 0.72 - h * 0.1);
    }
    this.worldHandles?.update(dt, this.camX);
    this.fx.update(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    this.rafId = requestAnimationFrame(this.loop);
  };

  private stepSimulation(dt: number, inp: ReturnType<InputController['sample']>): void {
    this.physics.step(dt);
    this.fireCd = Math.max(0, this.fireCd - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.landTimer = Math.max(0, this.landTimer - dt);
    this.throwTimer = Math.max(0, this.throwTimer - dt);
    this.shake = Math.max(0, this.shake - dt * 1.4);

    if (inp.weaponSelect >= 0) this.selectWeapon(inp.weaponSelect);

    const wId = WEAPON_ORDER[this.activeWeaponIdx];
    const wCfg = WEAPONS[wId];

    // Reload timer
    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        this.ammoMap[wId] = wCfg.magSize;
        this.emitHud();
      }
    } else if (inp.reload && this.ammoMap[wId] < wCfg.magSize) {
      this.startReload(wId);
    }

    // Horizontal movement
    this.playerCrouching = this.playerGrounded && inp.crouch;
    const speed = this.playerCrouching ? 3.2 : inp.sprint ? 10.6 : 7.6;
    const targetVx = inp.moveX * speed;
    this.playerVel.x = THREE.MathUtils.lerp(this.playerVel.x, targetVx, Math.min(1, dt * 14));

    if (this.playerGrounded) this.coyoteTimer = 0.12;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (inp.jump && this.coyoteTimer > 0) {
      this.playerVel.y = 13.8;
      this.playerGrounded = false;
      this.coyoteTimer = 0;
      this.audio.jump();
    }

    this.playerVel.y -= 30.0 * dt;
    const prevY = this.playerPos.y;
    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x + this.playerVel.x * dt, LEVEL_MIN_X, LEVEL_MAX_X);
    this.playerPos.y += this.playerVel.y * dt;

    // Platform & ground landing collision
    const wasGrounded = this.playerGrounded;
    this.playerGrounded = false;
    if (this.playerVel.y <= 0) {
      for (const p of LEVEL_PLATFORMS) {
        const withinX = Math.abs(this.playerPos.x - p.x) <= p.w * 0.5 + 0.35;
        if (withinX && prevY >= p.y - 0.18 && this.playerPos.y <= p.y) {
          this.playerPos.y = p.y;
          this.playerVel.y = 0;
          this.playerGrounded = true;
          break;
        }
      }
      if (this.playerPos.y <= GROUND_Y) {
        this.playerPos.y = GROUND_Y;
        this.playerVel.y = 0;
        this.playerGrounded = true;
      }
    }
    if (this.playerGrounded && !wasGrounded) this.landTimer = 0.14;

    // Dynamic Stage 1 mission progression
    if (!this.bossActive) {
      const px = this.playerPos.x;
      let nextObj = 'INFILTRATE JUNGLE ENTRANCE';
      if (px >= 64) nextObj = 'ADVANCE TO BOSS ARENA';
      else if (px >= 50) nextObj = 'ELIMINATE ATTACK HELICOPTER';
      else if (px >= 34) nextObj = 'NEUTRALIZE COMBAT ROBOT';
      else if (px >= 24) nextObj = 'BREACH FIRST BUNKER & HEAVY';
      else if (px >= 12) nextObj = 'CLEAR ENEMY PATROL';
      if (nextObj !== this.objective) {
        this.objective = nextObj;
        this.emitHud();
      }
    }

    // Checkpoint trigger
    if (!this.checkpointReached && this.playerPos.x >= CHECKPOINT_X) {
      this.checkpointReached = true;
      this.respawnPos.set(CHECKPOINT_X, GROUND_Y, 0);
      this.hp = this.maxHp;
      this.grenades = Math.min(9, this.grenades + 2);
      if (this.checkpointBeacon) {
        (this.checkpointBeacon.material as THREE.MeshBasicMaterial).color.setHex(0x2be67a);
      }
      this.audio.checkpoint();
      this.objective = 'DESTROY IRON COLOSSUS MECH';
      this.emitHud();
    }

    // Compute aim vector
    let aimDir = new THREE.Vector2(this.playerFacing, 0);
    if (inp.usingMouseAim) {
      const m = this.input.getMouseScreen();
      const ndc = new THREE.Vector2(
        (m.x / Math.max(1, window.innerWidth)) * 2 - 1,
        -(m.y / Math.max(1, window.innerHeight)) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      if (this.raycaster.ray.intersectPlane(this.aimPlane, this.aimPoint)) {
        const pivotY = this.playerPos.y + (this.playerCrouching ? 1.0 : 1.38);
        aimDir.set(this.aimPoint.x - this.playerPos.x, this.aimPoint.y - pivotY);
        if (aimDir.lengthSq() > 0.04) aimDir.normalize();
        else aimDir.set(this.playerFacing, 0);
      }
    } else if (Math.hypot(inp.aimX, inp.aimY) > 0.2) {
      aimDir.set(inp.aimX, inp.aimY).normalize();
    } else if (inp.moveX !== 0) {
      aimDir.set(Math.sign(inp.moveX), 0);
    }

    // Touch aim assist: snap to the nearest enemy within 25 degrees
    if (!inp.usingMouseAim) {
      let best = 20;
      const base = aimDir.clone();
      const pivotY = this.playerPos.y + (this.playerCrouching ? 1.0 : 1.38);
      for (const e of this.enemies) {
        if (e.dead) continue;
        const to = new THREE.Vector2(e.pos.x - this.playerPos.x, e.pos.y + 1.0 - pivotY);
        const dist = to.length();
        if (dist < best && to.normalize().dot(base) > 0.9) {
          best = dist;
          aimDir.copy(to);
        }
      }
    }

    this.playerFacing = aimDir.x >= 0 ? 1 : -1;
    const aimAngle = Math.atan2(aimDir.y, aimDir.x);

    // Shooting
    if (inp.shoot && this.fireCd <= 0 && !this.reloading) {
      this.firePlayerWeapon(wId, aimDir);
    }

    // Grenade throw
    if (inp.grenade && this.grenades > 0 && this.throwTimer <= 0) {
      this.grenades -= 1;
      this.throwTimer = 0.4;
      this.spawnGrenade(
        new THREE.Vector3(this.playerPos.x + this.playerFacing * 0.6, this.playerPos.y + 1.45, 0),
        new THREE.Vector3(aimDir.x * 13 + this.playerFacing * 3, Math.max(8, aimDir.y * 12 + 8), 0),
        false
      );
      this.audio.jump();
      this.emitHud();
    }

    // Update Raven rig animation
    if (this.hurtTimer > 0) this.animState = 'hurt';
    else if (this.throwTimer > 0.15) this.animState = 'grenade';
    else if (this.reloading) this.animState = 'reload';
    else if (!this.playerGrounded) this.animState = this.playerVel.y > 0 ? 'jump' : 'fall';
    else if (this.landTimer > 0) this.animState = 'land';
    else if (Math.abs(this.playerVel.x) > 1.2) this.animState = inp.sprint ? 'sprint' : 'run';
    else if (inp.shoot) this.animState = 'shoot';
    else this.animState = 'idle';

    this.raven.root.position.copy(this.playerPos);
    this.raven.root.visible = !(this.invulnTimer > 0 && Math.floor(this.elapsed * 18) % 2 === 0);
    this.raven.update(dt, this.animState, this.playerFacing, aimAngle, this.playerCrouching);

    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateGrenades(dt);
  }

  private startReload(wId: WeaponId): void {
    this.reloading = true;
    this.reloadTimer = WEAPONS[wId].reloadTime;
    this.audio.reload();
    this.emitHud();
  }

  private firePlayerWeapon(wId: WeaponId, aimDir: THREE.Vector2): void {
    const cfg = WEAPONS[wId];
    if (this.ammoMap[wId] <= 0) {
      this.startReload(wId);
      return;
    }

    if (wId !== WEAPON_ORDER[0]) this.ammoMap[wId] -= 1;
    this.fireCd = 1 / cfg.fireRate;
    this.raven.triggerRecoil(cfg.recoil);
    this.shake = Math.max(this.shake, cfg.recoil * 1.4);

    const muzzlePos = new THREE.Vector3();
    this.raven.muzzleAnchor.getWorldPosition(muzzlePos);
    muzzlePos.z = 0;

    this.fx.spawnFlash(muzzlePos, cfg.tracerColor, wId === 'rocket' ? 8 : 5, 0.07);
    if (cfg.ejectCasing) {
      this.fx.spawnCasing(
        new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.38, 0.2),
        this.playerFacing
      );
    }

    const baseAngle = Math.atan2(aimDir.y, aimDir.x);
    for (let i = 0; i < cfg.pellets; i++) {
      const spread = (Math.random() - 0.5) * cfg.spread * 2;
      const a = baseAngle + spread;
      const dir = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
      this.spawnProjectile(muzzlePos, dir, cfg.projectileSpeed, cfg.damage, false, cfg.tracerColor, cfg.pierce, cfg.explosiveRadius, wId === 'laser');
    }

    this.audio.shoot(wId);
    this.emitHud();
    if (this.ammoMap[wId] <= 0) this.startReload(wId);
  }

  private spawnProjectile(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    speed: number,
    damage: number,
    fromEnemy: boolean,
    color: number,
    pierce = false,
    explosiveRadius = 0,
    isLaser = false
  ): void {
    const geo = explosiveRadius > 0
      ? new THREE.BoxGeometry(0.65, 0.24, 0.24)
      : isLaser
      ? new THREE.BoxGeometry(1.35, 0.14, 0.14)
      : new THREE.BoxGeometry(0.85, 0.09, 0.09);
    const mat = new THREE.MeshBasicMaterial({ color });
    const mesh = new THREE.Mesh(geo, mat);
    const halo = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      color: fromEnemy ? 0xff1744 : 0xffffff, transparent: true, opacity: 0.45, depthWrite: false,
    }));
    halo.scale.set(1.2, 2.8, 2.8);
    mesh.add(halo);
    mesh.scale.y = fromEnemy ? 2 : 1.4;
    mesh.position.copy(origin);
    mesh.rotation.z = Math.atan2(dir.y, dir.x);
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      vel: dir.clone().multiplyScalar(speed),
      damage,
      fromEnemy,
      pierce,
      explosiveRadius,
      color,
      life: 2.2,
    });
  }

  private spawnGrenade(origin: THREE.Vector3, vel: THREE.Vector3, fromEnemy: boolean): void {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshStandardMaterial({ color: fromEnemy ? 0xcc3322 : 0x3b5c34, metalness: 0.4, roughness: 0.5 })
    );
    mesh.position.copy(origin);
    mesh.castShadow = true;
    this.scene.add(mesh);
    this.grenadeObjs.push({ mesh, vel, fromEnemy, life: 2.2 });
  }

  private updateEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (e.dead) {
        if (e.deathTimer > 0) {
          e.deathTimer -= dt;
          e.rig.animate(dt, 'death', e.facing, this.elapsed, e.phase2);
          if (e.deathTimer <= 0) {
            this.scene.remove(e.rig.root);
          }
        }
        continue;
      }
      e.timer -= dt;
      if (e.hurtTimer > 0) {
        e.hurtTimer = Math.max(0, e.hurtTimer - dt);
        e.rig.materials.forEach((m) => m.emissive.setHex(e.hurtTimer > 0 ? 0xff4433 : 0x000000));
      }

      const dist = e.pos.distanceTo(this.playerPos);
      const dx = this.playerPos.x - e.pos.x;
      if (e.type !== 'boss') {
        e.facing = dx >= 0 ? 1 : -1;
      }

      if (e.type === 'boss') {
        if (!this.bossActive && dist < 24) {
          this.bossActive = true;
          this.objective = 'DEFEAT IRON COLOSSUS';
          this.fx.spawnShockwave(e.pos, 0xff5a28, 12);
          this.audio.explosion(true);
          this.shake = 0.65;
          this.emitHud();
        }
        if (this.bossActive) {
          if (e.hp <= e.maxHp * 0.7 && e.shotsLeft !== 99) {
            e.shotsLeft = 99;
            this.score += 750;
            if (e.rig.podGroup) e.rig.podGroup.visible = false;
            this.fx.spawnExplosion(e.pos.clone().add(new THREE.Vector3(-0.6, 5.0, 0.9)), 1.55);
            this.fx.spawnShockwave(e.pos, 0xffae42, 10);
            this.audio.explosion(true);
            this.shake = 0.75;
          }
          if (e.hp <= e.maxHp * 0.5 && !e.phase2) {
            e.phase2 = true;
            this.fx.spawnExplosion(e.pos.clone().add(new THREE.Vector3(0, 3.0, 0)), 1.9);
            this.fx.spawnShockwave(e.pos, 0xff3b2f, 14);
            this.audio.explosion(true);
            this.shake = 0.9;
          }
          e.pos.x = 89 + Math.sin(this.elapsed * (e.phase2 ? 1.8 : 1.0)) * (e.phase2 ? 2.4 : 1.2);
          if (e.timer <= 0) {
            e.timer = e.phase2 ? 0.85 : 1.35;
            const origin = e.pos.clone().add(e.rig.muzzleOffset);
            const aim = this.playerPos.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(origin).normalize();
            const baseA = Math.atan2(aim.y, aim.x);
            const count = e.phase2 ? 5 : 3;
            const half = (count - 1) * 0.5;
            for (let i = 0; i < count; i++) {
              const a = baseA + (i - half) * 0.14;
              this.spawnProjectile(origin, new THREE.Vector3(Math.cos(a), Math.sin(a), 0), e.phase2 ? 17 : 14, e.damage, true, 0xff5a28);
            }
            this.fx.spawnFlash(origin, 0xff5a28, 6, 0.08);
            this.audio.shoot('shotgun');
          }
        }
      } else if (e.type === 'helicopter') {
        e.pos.x = e.spawnX + Math.sin(this.elapsed * 0.9) * 5.2;
        e.pos.y = e.baseY + Math.sin(this.elapsed * 2.1) * 0.65;
        if (dist < e.attackDistance && e.timer <= 0) {
          e.timer = e.fireInterval;
          const origin = e.pos.clone().add(new THREE.Vector3(e.facing * 1.3, -0.4, 0));
          const aim = this.playerPos.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(origin).normalize();
          this.spawnProjectile(origin, aim, 15, e.damage, true, 0xffc833);
          this.audio.shoot('rifle');
        }
      } else if (dist < e.attackDistance) {
        if (e.state === 'patrol') {
          e.state = 'aim';
          e.timer = 0.35;
          e.shotsLeft = 3;
        } else if (e.state === 'cover' && e.timer <= 0) {
          // Brief lateral reposition before reloading, creating readable
          // squad movement rather than stationary turret behaviour.
          const reposition = Math.sign(this.playerPos.x - e.pos.x) * -0.45;
          e.pos.x = THREE.MathUtils.clamp(e.pos.x + reposition, e.spawnX - 3.5, e.spawnX + 3.5);
          e.state = 'reload';
          e.timer = 1.1;
        } else if (e.state === 'reload' && e.timer <= 0) {
          e.state = 'aim';
          e.timer = 0.35;
          e.shotsLeft = 3;
        } else if (e.state === 'aim' && e.timer <= 0) {
          e.state = 'shoot';
          const origin = e.pos.clone().add(new THREE.Vector3(e.facing * 0.9, 1.35, 0));
          const aim = this.playerPos.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(origin).normalize();
          this.spawnProjectile(origin, aim, 16, e.damage, true, e.type === 'robot' ? 0x2de2ff : 0xff5a3c);
          this.fx.spawnFlash(origin, 0xff8040, 3.5, 0.06);
          this.audio.shoot(e.type === 'robot' ? 'laser' : 'rifle');
          e.shotsLeft -= 1;
          e.timer = 0.34;
          if (e.type === 'heavy' && e.shotsLeft === 1) {
            this.spawnGrenade(origin, new THREE.Vector3(e.facing * 9.5, 9.5, 0), true);
          }
          if (e.shotsLeft <= 0) {
            e.state = 'cover';
            e.timer = 0.65;
          } else {
            e.state = 'aim';
          }
        }
      } else {
        e.state = 'patrol';
        e.pos.x += e.facing * e.speed * 0.5 * dt;
        if (Math.abs(e.pos.x - e.spawnX) > 3.5) e.pos.x = e.spawnX + Math.sign(e.pos.x - e.spawnX) * 3.5;
      }

      e.rig.root.position.copy(e.pos);
      e.rig.animate(dt, e.hurtTimer > 0 ? 'hurt' : e.state, e.facing, this.elapsed, e.phase2);
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);

      let remove = p.life <= 0 || p.mesh.position.y < GROUND_Y - 0.1 || p.mesh.position.x < LEVEL_MIN_X - 6 || p.mesh.position.x > LEVEL_MAX_X + 8;

      if (!remove && p.fromEnemy) {
        const hitPlayer =
          this.invulnTimer <= 0 &&
          Math.abs(p.mesh.position.x - this.playerPos.x) < 0.65 &&
          p.mesh.position.y > this.playerPos.y &&
          p.mesh.position.y < this.playerPos.y + (this.playerCrouching ? 1.2 : 1.9);
        if (hitPlayer) {
          this.damagePlayer(p.damage);
          this.fx.spawnSparks(p.mesh.position, p.color, 6);
          remove = true;
        }
      } else if (!remove) {
        // Check props (barrels & crates)
        for (const prop of this.props) {
          if (prop.dead) continue;
          if (p.mesh.position.distanceTo(prop.pos) < 0.95) {
            this.damageProp(prop, p.damage);
            this.fx.spawnSparks(p.mesh.position, p.color, 5);
            if (p.explosiveRadius > 0) this.triggerExplosion(p.mesh.position, p.explosiveRadius, p.damage);
            if (!p.pierce) {
              remove = true;
              break;
            }
          }
        }
        // Check enemies
        if (!remove) {
          for (const e of this.enemies) {
            if (e.dead) continue;
            const hitR = e.type === 'boss' ? 2.4 : e.type === 'helicopter' ? 1.7 : e.type === 'robot' ? 1.2 : 0.95;
            const center = e.pos.clone().add(new THREE.Vector3(0, e.type === 'boss' ? 2.2 : e.type === 'helicopter' ? 0 : 1.0, 0));
            if (p.mesh.position.distanceTo(center) < hitR) {
              this.damageEnemy(e, p.damage);
              this.fx.spawnSparks(p.mesh.position, p.color, 6);
              if (p.explosiveRadius > 0) this.triggerExplosion(p.mesh.position, p.explosiveRadius, p.damage);
              if (!p.pierce) {
                remove = true;
                break;
              }
            }
          }
        }
      }

      if (remove) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateGrenades(dt: number): void {
    for (let i = this.grenadeObjs.length - 1; i >= 0; i--) {
      const g = this.grenadeObjs[i];
      g.life -= dt;
      g.vel.y -= 24 * dt;
      g.mesh.position.addScaledVector(g.vel, dt);
      g.mesh.rotation.z += dt * 10;

      if (g.mesh.position.y <= GROUND_Y + 0.15 || g.life <= 0) {
        this.triggerExplosion(g.mesh.position.clone(), 4.2, g.fromEnemy ? 20 : 120, g.fromEnemy);
        this.scene.remove(g.mesh);
        (g.mesh.material as THREE.Material).dispose();
        this.grenadeObjs.splice(i, 1);
      }
    }
  }

  private triggerExplosion(pos: THREE.Vector3, radius: number, damage: number, fromEnemy = false): void {
    this.fx.spawnExplosion(pos, radius > 4.0 ? 1.3 : 0.95);
    this.audio.explosion(radius > 4.0);
    this.shake = Math.max(this.shake, 0.72);

    if (fromEnemy) {
      if (this.invulnTimer <= 0 && pos.distanceTo(this.playerPos) <= radius * 0.75) {
        this.damagePlayer(damage);
      }
      return;
    }

    for (const e of this.enemies) {
      if (!e.dead && e.pos.distanceTo(pos) <= radius) {
        this.damageEnemy(e, damage);
      }
    }
    for (const prop of this.props) {
      if (!prop.dead && prop.pos.distanceTo(pos) <= radius) {
        this.damageProp(prop, damage);
      }
    }
  }

  private damageProp(prop: PropEntity, amount: number): void {
    if (prop.dead) return;
    prop.hp -= amount;
    if (prop.hp <= 0) {
      prop.dead = true;
      this.scene.remove(prop.mesh);
      if (prop.kind === 'barrel') {
        this.score += 120;
        this.triggerExplosion(prop.pos, 4.8, 120, false);
      } else {
        this.score += 150;
        this.grenades = Math.min(9, this.grenades + 1);
        const wId = WEAPON_ORDER[this.activeWeaponIdx];
        this.ammoMap[wId] = WEAPONS[wId].magSize;
        this.reloading = false;
        this.fx.spawnExplosion(prop.pos, 0.65);
        this.audio.checkpoint();
      }
      this.emitHud();
    }
  }

  private damageEnemy(e: EnemyEntity, amount: number): void {
    if (e.dead) return;
    e.hp -= amount;
    e.hurtTimer = 0.1;
    this.audio.hit();
    if (e.hp <= 0) {
      e.dead = true;
      e.deathTimer = e.type === 'boss' ? 1.1 : e.type === 'helicopter' ? 0.1 : 0.55;
      this.score += e.scoreValue;
      this.fx.spawnExplosion(e.pos.clone().add(new THREE.Vector3(0, e.type === 'boss' ? 2.6 : 1.0, 0)), e.type === 'boss' ? 2.4 : 1.0);
      this.audio.explosion(e.type === 'boss' || e.type === 'helicopter');
      this.shake = Math.max(this.shake, e.type === 'boss' ? 1.15 : 0.42);
      if (e.type === 'boss') {
        this.bossActive = false;
        this.phase = 'victory';
        this.audio.victory();
      }
    }
    this.emitHud();
  }

  private damagePlayer(amount: number): void {
    if (this.invulnTimer > 0 || this.phase !== 'playing') return;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 1.15;
    this.hurtTimer = 0.25;
    this.raven.triggerHurt();
    this.audio.hurt();
    this.shake = Math.max(this.shake, 0.55);

    if (this.hp <= 0) {
      this.lives -= 1;
      if (this.lives <= 0) {
        this.phase = 'gameover';
      } else {
        this.hp = this.maxHp;
        this.playerPos.copy(this.respawnPos);
        this.playerVel.set(0, 0, 0);
        this.invulnTimer = 2.0;
      }
    }
    this.emitHud();
  }

  private updateCamera(dt: number): void {
    const targetX = this.bossActive
      ? BOSS_ARENA_X + 9
      : THREE.MathUtils.clamp(this.playerPos.x + this.playerFacing * 2.5, 4, LEVEL_MAX_X - 8);
    this.camX = THREE.MathUtils.lerp(this.camX, targetX, Math.min(1, dt * 4.5));

    const targetZoom = this.bossActive ? 13.8 : 11.2;
    if (Math.abs(this.camZoom - targetZoom) > 0.02) {
      this.camZoom = THREE.MathUtils.lerp(this.camZoom, targetZoom, Math.min(1, dt * 3.0));
      this.updateCameraFrustum();
    }

    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;
    this.camera.position.set(this.camX + sx, 4.4 + sy, 22);
    this.camera.lookAt(this.camX + sx, 2.9 + sy, 0);
  }

  private emitHud(): void {
    const wId = WEAPON_ORDER[this.activeWeaponIdx];
    const wCfg = WEAPONS[wId];
    const boss = this.enemies.find((e) => e.type === 'boss');
    this.callbacks.onHudUpdate({
      hp: this.hp,
      maxHp: this.maxHp,
      lives: this.lives,
      score: this.score,
      grenades: this.grenades,
      weaponName: wCfg.name,
      weaponIndex: this.activeWeaponIdx,
      ammo: this.ammoMap[wId],
      magSize: wCfg.magSize,
      reloading: this.reloading,
      objective: this.objective,
      bossActive: this.bossActive && !!boss && !boss.dead,
      bossHp: boss ? Math.max(0, boss.hp) : 0,
      bossMaxHp: boss ? boss.maxHp : 1,
      phase: this.phase,
    });
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    this.input.destroy();
    this.renderer.dispose();
  }
}
