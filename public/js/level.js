import { GROUND_Y, LEVEL_W, BOSS_ARENA_X } from './constants.js';

export function buildLevel() {
  // Platforms: one-way ledges you can jump up through and drop down with Down+Jump
  const platforms = [
    // Sector 1: Canopy Run
    { x: 260, y: 470, w: 220, h: 22, style: 'wood' },
    { x: 560, y: 390, w: 210, h: 22, style: 'wood' },
    { x: 840, y: 485, w: 230, h: 22, style: 'wood' },
    { x: 1120, y: 420, w: 200, h: 22, style: 'wood' },
    { x: 1360, y: 330, w: 190, h: 22, style: 'wood' },
    // Sector 2: Canyon Bridge
    { x: 1700, y: 470, w: 240, h: 22, style: 'steel' },
    { x: 2010, y: 380, w: 260, h: 22, style: 'steel' },
    { x: 2340, y: 475, w: 230, h: 22, style: 'steel' },
    { x: 2650, y: 390, w: 200, h: 22, style: 'steel' },
    // Sector 3: Outpost Gate
    { x: 3000, y: 465, w: 250, h: 22, style: 'steel' },
    { x: 3310, y: 365, w: 240, h: 22, style: 'steel' },
    { x: 3600, y: 470, w: 210, h: 22, style: 'steel' },
    { x: 3840, y: 395, w: 220, h: 22, style: 'steel' },
    // Boss Arena platforms
    { x: 4210, y: 470, w: 170, h: 22, style: 'steel' },
    { x: 4480, y: 390, w: 190, h: 22, style: 'steel' },
    { x: 4780, y: 470, w: 160, h: 22, style: 'steel' },
  ];

  // Weapon supply crates (shoot to crack open a glowing pickup!)
  const crates = [
    { id: 1, x: 410, y: 470 - 44, w: 44, h: 44, hp: 2, maxHp: 2, drop: 'SPREAD', dead: false },
    { id: 2, x: 960, y: 485 - 44, w: 44, h: 44, hp: 2, maxHp: 2, drop: 'RAPID', dead: false },
    { id: 3, x: 1440, y: 330 - 44, w: 44, h: 44, hp: 2, maxHp: 2, drop: 'LASER', dead: false },
    { id: 4, x: 1850, y: GROUND_Y - 44, w: 44, h: 44, hp: 2, maxHp: 2, drop: 'FLAME', dead: false },
    { id: 5, x: 2130, y: 380 - 44, w: 44, h: 44, hp: 2, maxHp: 2, drop: 'SPREAD', dead: false },
    { id: 6, x: 2740, y: 390 - 44, w: 44, h: 44, hp: 2, maxHp: 2, drop: 'LASER', dead: false },
    { id: 7, x: 3420, y: 365 - 44, w: 44, h: 44, hp: 2, maxHp: 2, drop: 'RAPID', dead: false },
    { id: 8, x: 3920, y: 395 - 44, w: 44, h: 44, hp: 2, maxHp: 2, drop: 'FLAME', dead: false },
    { id: 9, x: 4290, y: GROUND_Y - 44, w: 44, h: 44, hp: 2, maxHp: 2, drop: 'SPREAD', dead: false },
  ];

  // Hand-placed initial enemy spawns triggered when camera approaches
  const spawnPoints = [
    // Sector 1: Jungle Canopy
    { x: 640, y: GROUND_Y, type: 'trooper' },
    { x: 760, y: 390, type: 'rifleman' },
    { x: 960, y: GROUND_Y, type: 'turret' },
    { x: 1180, y: 420, type: 'rifleman' },
    { x: 1260, y: GROUND_Y, type: 'trooper' },
    { x: 1410, y: 210, type: 'drone' },
    { x: 1520, y: GROUND_Y, type: 'trooper' },
    // Sector 2: Canyon Bridge
    { x: 1780, y: 470, type: 'turret' },
    { x: 1930, y: GROUND_Y, type: 'trooper' },
    { x: 2060, y: 250, type: 'drone' },
    { x: 2140, y: 380, type: 'rifleman' },
    { x: 2290, y: GROUND_Y, type: 'trooper' },
    { x: 2430, y: 475, type: 'turret' },
    { x: 2590, y: GROUND_Y, type: 'trooper' },
    { x: 2710, y: 240, type: 'drone' },
    { x: 2810, y: 390, type: 'rifleman' },
    // Sector 3: Outpost Gate
    { x: 3060, y: 465, type: 'turret' },
    { x: 3170, y: GROUND_Y, type: 'trooper' },
    { x: 3250, y: GROUND_Y, type: 'trooper' },
    { x: 3390, y: 365, type: 'rifleman' },
    { x: 3500, y: 230, type: 'drone' },
    { x: 3670, y: 470, type: 'turret' },
    { x: 3760, y: GROUND_Y, type: 'trooper' },
    { x: 3890, y: 395, type: 'rifleman' },
    { x: 3990, y: GROUND_Y, type: 'turret' },
    { x: 4040, y: 240, type: 'drone' },
  ];

  // Comic scenery props for parallax depth and visual storytelling
  const trees = [];
  for (let x = 80; x < BOSS_ARENA_X - 180; x += 240) {
    trees.push({
      x: x + ((x * 17) % 70),
      scale: 0.85 + ((x * 13) % 35) / 100,
      variant: x % 2 === 0 ? 0 : 1,
    });
  }

  return {
    width: LEVEL_W,
    groundY: GROUND_Y,
    bossArenaX: BOSS_ARENA_X,
    platforms,
    crates,
    spawnPoints: spawnPoints.map((sp, i) => ({ ...sp, id: i + 1, spawned: false })),
    trees,
  };
}

export function getSectorName(cameraX) {
  if (cameraX >= BOSS_ARENA_X - 240) return 'BOSS: IRON JUGGERNAUT';
  if (cameraX >= 2860) return 'SECTOR 3: OUTPOST GATE';
  if (cameraX >= 1580) return 'SECTOR 2: CANYON BRIDGE';
  return 'SECTOR 1: CANOPY RUN';
}
