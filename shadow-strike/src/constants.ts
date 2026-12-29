import { EnemyConfig, EnemyType, WeaponConfig, WeaponId } from './types';

export const LEVEL_MIN_X = -4;
export const LEVEL_MAX_X = 96;
export const BOSS_ARENA_X = 76;
export const GROUND_Y = 0;

export const WEAPON_ORDER: WeaponId[] = ['rifle', 'shotgun', 'sniper', 'rocket', 'laser'];

export const WEAPONS: Record<WeaponId, WeaponConfig> = {
  rifle: {
    id: 'rifle',
    name: 'M4 ASSAULT RIFLE',
    short: 'AR',
    key: '1',
    damage: 18,
    fireRate: 9.5,
    projectileSpeed: 38,
    pellets: 1,
    spread: 0.025,
    magSize: 30,
    reloadTime: 1.15,
    recoil: 0.07,
    tracerColor: 0xffd15c,
    explosiveRadius: 0,
    pierce: false,
    ejectCasing: true,
  },
  shotgun: {
    id: 'shotgun',
    name: 'M1014 SHOTGUN',
    short: 'SG',
    key: '2',
    damage: 14,
    fireRate: 2.3,
    projectileSpeed: 30,
    pellets: 6,
    spread: 0.14,
    magSize: 8,
    reloadTime: 1.4,
    recoil: 0.16,
    tracerColor: 0xff9240,
    explosiveRadius: 0,
    pierce: false,
    ejectCasing: true,
  },
  sniper: {
    id: 'sniper',
    name: 'M24 SNIPER RIFLE',
    short: 'SR',
    key: '3',
    damage: 78,
    fireRate: 1.25,
    projectileSpeed: 58,
    pellets: 1,
    spread: 0.004,
    magSize: 5,
    reloadTime: 1.65,
    recoil: 0.22,
    tracerColor: 0xfff5b8,
    explosiveRadius: 0,
    pierce: true,
    ejectCasing: true,
  },
  rocket: {
    id: 'rocket',
    name: 'RPG-7 LAUNCHER',
    short: 'RL',
    key: '4',
    damage: 115,
    fireRate: 0.9,
    projectileSpeed: 22,
    pellets: 1,
    spread: 0.01,
    magSize: 3,
    reloadTime: 2.0,
    recoil: 0.26,
    tracerColor: 0xff5429,
    explosiveRadius: 4.4,
    pierce: false,
    ejectCasing: false,
  },
  laser: {
    id: 'laser',
    name: 'RAIL-LASER MK.IV',
    short: 'LZ',
    key: '5',
    damage: 34,
    fireRate: 5.5,
    projectileSpeed: 52,
    pellets: 1,
    spread: 0.0,
    magSize: 20,
    reloadTime: 1.25,
    recoil: 0.04,
    tracerColor: 0x2de2ff,
    explosiveRadius: 0,
    pierce: true,
    ejectCasing: false,
  },
};

export const ENEMY_CONFIGS: Record<EnemyType, EnemyConfig> = {
  soldier: {
    type: 'soldier',
    hp: 60,
    speed: 3.1,
    damage: 12,
    attackDistance: 16,
    fireInterval: 1.5,
    scoreValue: 200,
  },
  heavy: {
    type: 'heavy',
    hp: 155,
    speed: 1.8,
    damage: 18,
    attackDistance: 15,
    fireInterval: 1.85,
    scoreValue: 420,
  },
  robot: {
    type: 'robot',
    hp: 210,
    speed: 2.2,
    damage: 22,
    attackDistance: 18,
    fireInterval: 1.75,
    scoreValue: 600,
  },
  helicopter: {
    type: 'helicopter',
    hp: 240,
    speed: 4.0,
    damage: 16,
    attackDistance: 22,
    fireInterval: 1.55,
    scoreValue: 850,
  },
  boss: {
    type: 'boss',
    hp: 1200,
    speed: 1.6,
    damage: 24,
    attackDistance: 26,
    fireInterval: 1.25,
    scoreValue: 5000,
  },
};

export interface PlatformDef {
  x: number;
  y: number;
  w: number;
  style: 'wood' | 'steel' | 'bunker';
  destructible?: boolean;
}

export const LEVEL_PLATFORMS: PlatformDef[] = [
  { x: 10, y: 2.4, w: 6.5, style: 'wood' },
  { x: 22, y: 3.1, w: 6.2, style: 'wood', destructible: true },
  { x: 34, y: 2.5, w: 7.0, style: 'bunker' },
  { x: 47, y: 3.2, w: 6.0, style: 'steel' },
  { x: 59, y: 2.6, w: 7.2, style: 'bunker' },
  { x: 78, y: 2.5, w: 4.6, style: 'steel' },
  { x: 86, y: 3.3, w: 4.8, style: 'steel' },
];

export const CHECKPOINT_X = 44;

export const ENEMY_SPAWNS: Array<{ type: EnemyType; x: number; y: number }> = [
  { type: 'soldier', x: 15, y: 0 },
  { type: 'soldier', x: 22, y: 3.2 },
  { type: 'heavy', x: 29, y: 0 },
  { type: 'robot', x: 38, y: 0 },
  { type: 'soldier', x: 47, y: 3.3 },
  { type: 'helicopter', x: 54, y: 6.2 },
  { type: 'heavy', x: 61, y: 2.7 },
  { type: 'robot', x: 67, y: 0 },
  { type: 'boss', x: 90, y: 0 },
];

export const BARREL_SPAWNS: Array<{ x: number; y: number }> = [
  { x: 17.5, y: 0 },
  { x: 27.2, y: 0 },
  { x: 36.5, y: 0 },
  { x: 58.5, y: 0 },
  { x: 65.5, y: 0 },
  { x: 82.5, y: 0 },
];

export const CRATE_SPAWNS: Array<{ x: number; y: number }> = [
  { x: 11.2, y: 2.5 },
  { x: 34.5, y: 2.6 },
  { x: 52.0, y: 0 },
  { x: 74.0, y: 0 },
];
