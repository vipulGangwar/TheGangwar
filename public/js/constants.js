export const GAME_W = 1280;
export const GAME_H = 720;
export const LEVEL_W = 5400;
export const BOSS_ARENA_X = 4120;
export const GROUND_Y = 610;

export const GRAVITY = 2150;
export const MAX_FALL = 980;
export const PLAYER_SPEED = 325;
export const PLAYER_JUMP = 760;
export const PLAYER_DASH_SPEED = 660;
export const PLAYER_DASH_TIME = 0.2;
export const PLAYER_DASH_COOLDOWN = 0.9;
export const PLAYER_W = 36;
export const PLAYER_H = 62;
export const PLAYER_CROUCH_H = 38;
export const START_LIVES = 4;

export const WEAPONS = {
  RIFLE: {
    id: 'RIFLE',
    label: 'RIFLE',
    short: 'R',
    fireRate: 0.16,
    speed: 980,
    damage: 1,
    spread: 1,
    angleStep: 0,
    radius: 7,
    color: '#ffca28',
    pierce: false,
    life: 1.25,
  },
  SPREAD: {
    id: 'SPREAD',
    label: 'SPREAD',
    short: 'S',
    fireRate: 0.24,
    speed: 880,
    damage: 1,
    spread: 5,
    angleStep: 0.145,
    radius: 8,
    color: '#ff6f20',
    pierce: false,
    life: 0.95,
  },
  LASER: {
    id: 'LASER',
    label: 'LASER',
    short: 'L',
    fireRate: 0.22,
    speed: 1320,
    damage: 2,
    spread: 1,
    angleStep: 0,
    radius: 9,
    color: '#34d1d6',
    pierce: true,
    life: 1.05,
  },
  RAPID: {
    id: 'RAPID',
    label: 'RAPID',
    short: 'M',
    fireRate: 0.085,
    speed: 1080,
    damage: 1,
    spread: 1,
    angleStep: 0,
    radius: 6,
    color: '#ffe066',
    pierce: false,
    life: 1.15,
  },
  FLAME: {
    id: 'FLAME',
    label: 'FLAME',
    short: 'F',
    fireRate: 0.14,
    speed: 620,
    damage: 1.4,
    spread: 2,
    angleStep: 0.09,
    radius: 13,
    color: '#ff4e2a',
    pierce: false,
    life: 0.56,
  },
};

export const WEAPON_LIST = ['SPREAD', 'LASER', 'RAPID', 'FLAME'];

export const COLORS = {
  ink: '#14110f',
  paper: '#f7eed6',
  p1Body: '#e53935',
  p1Shade: '#9e1c1a',
  p1Band: '#ffca28',
  p2Body: '#1f78c8',
  p2Shade: '#10497d',
  p2Band: '#ff8a3d',
  skin: '#f2c197',
  enemyBody: '#48593c',
  enemyShade: '#2c3824',
  enemyVisor: '#ff5252',
  crate: '#c78c44',
  crateShade: '#8a5923',
  turret: '#5d6b73',
  turretShade: '#354046',
};

export const COMIC_WORDS = {
  kill: ['BLAM!', 'KAPOW!', 'CRACK!', 'BOOM!', 'POW!'],
  bossHit: ['CLANG!', 'ZAP!', 'WHAM!'],
  pickup: ['LOCKED!', 'UPGRADE!', 'OH YEAH!'],
  dash: ['WHOOSH!', 'ZIP!'],
  hurt: ['OUCH!', 'ACK!'],
};
