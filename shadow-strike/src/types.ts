export type WeaponId = 'rifle' | 'shotgun' | 'sniper' | 'rocket' | 'laser';

export type EnemyType = 'soldier' | 'heavy' | 'robot' | 'helicopter' | 'boss';

export type GamePhase = 'menu' | 'playing' | 'paused' | 'victory' | 'gameover';

export type QualityPreset = 'low' | 'medium' | 'high' | 'ultra';

export type RavenAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'fall'
  | 'land'
  | 'shoot'
  | 'reload'
  | 'grenade'
  | 'hurt'
  | 'death';

export interface WeaponConfig {
  id: WeaponId;
  name: string;
  short: string;
  key: string;
  damage: number;
  fireRate: number; // shots per second
  projectileSpeed: number;
  pellets: number;
  spread: number;
  magSize: number;
  reloadTime: number;
  recoil: number;
  tracerColor: number;
  explosiveRadius: number;
  pierce: boolean;
  ejectCasing: boolean;
}

export interface EnemyConfig {
  type: EnemyType;
  hp: number;
  speed: number;
  damage: number;
  attackDistance: number;
  fireInterval: number;
  scoreValue: number;
}

export interface InputState {
  moveX: number; // -1..1
  aimX: number;
  aimY: number;
  jump: boolean;
  crouch: boolean;
  sprint: boolean;
  shoot: boolean;
  reload: boolean;
  grenade: boolean;
  pause: boolean;
  weaponSelect: number; // -1 or 0..4
  usingMouseAim: boolean;
}
