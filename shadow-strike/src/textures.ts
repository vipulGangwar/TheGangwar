import * as THREE from 'three';

/**
 * Procedural PBR texture factory for Operation Shadow Strike.
 * Generates crisp, seamless CanvasTextures (albedo, bump, soft particle sprites)
 * with zero extra network fetches so the game loads fast on Android & Desktop.
 */

export interface TextureLibrary {
  camoOlive: THREE.CanvasTexture;
  camoDark: THREE.CanvasTexture;
  camoHeavy: THREE.CanvasTexture;
  vestNylon: THREE.CanvasTexture;
  metalBrushed: THREE.CanvasTexture;
  metalDark: THREE.CanvasTexture;
  hazardStripe: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  steelDeck: THREE.CanvasTexture;
  grassTop: THREE.CanvasTexture;
  soilStrata: THREE.CanvasTexture;
  waterCaustic: THREE.CanvasTexture;
  fuelDrum: THREE.CanvasTexture;
  ammoCrate: THREE.CanvasTexture;
  smokeSprite: THREE.CanvasTexture;
  fireSprite: THREE.CanvasTexture;
  muzzleSprite: THREE.CanvasTexture;
  rockTex: THREE.CanvasTexture;
  shadowBlob: THREE.CanvasTexture;
  mistSprite: THREE.CanvasTexture;
  godRay: THREE.CanvasTexture;
}

let cached: TextureLibrary | null = null;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function toTex(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

function seededNoise(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCamo(base: string, colors: string[], seed: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededNoise(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  // Organic camo blotches
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    const x = rand() * 256;
    const y = rand() * 256;
    const rx = 12 + rand() * 26;
    const ry = 8 + rand() * 18;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine fabric weave & micro grain
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  return toTex(c, 1.5, 1.5);
}

function makeNylon(base: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      ctx.fillStyle = (x + y) % 8 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, y, 3, 2);
    }
  }
  // MOLLE webbing lines
  for (let y = 16; y < 128; y += 28) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, y, 128, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, y + 6, 128, 1);
  }
  return toTex(c, 1, 1);
}

function makeBrushedMetal(base: string, streak: string, seed: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededNoise(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  // Brushed lines
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = rand() > 0.5 ? streak : 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, rand() * 256, 256, 1 + rand() * 1.5);
  }
  // Armor panel seams
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 248, 248);
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.stroke();

  // Rivets along seams
  for (let p = 16; p < 256; p += 32) {
    for (const [rx, ry] of [
      [p, 12],
      [p, 120],
      [p, 136],
      [p, 244],
    ]) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.arc(rx - 0.8, ry - 0.8, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Subtle edge scuffs
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = 'rgba(230,235,240,0.16)';
    ctx.fillRect(rand() * 256, rand() * 256, 3 + rand() * 12, 1);
  }
  return toTex(c, 1, 1);
}

function makeHazard(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededNoise(99);
  ctx.fillStyle = '#e5a922';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#1b1d1f';
  for (let i = -256; i < 512; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 24, 0);
    ctx.lineTo(i + 24 - 256, 256);
    ctx.lineTo(i - 256, 256);
    ctx.closePath();
    ctx.fill();
  }
  // Weathering grime
  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,230,170,0.12)';
    ctx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 5, 2 + rand() * 5);
  }
  return toTex(c, 1, 1);
}

function makeConcrete(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);
  const rand = seededNoise(313);

  ctx.fillStyle = '#737970';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  // Mottled concrete blotches
  for (let i = 0; i < 420; i++) {
    const g = Math.floor(85 + rand() * 60);
    const tint = rand() > 0.72 ? -10 : 0; // occasional mossy olive tint
    ctx.fillStyle = `rgba(${g + tint}, ${g + 4}, ${g - 6}, 0.25)`;
    const x = rand() * 256;
    const y = rand() * 256;
    const s = 3 + rand() * 14;
    ctx.fillRect(x, y, s, s * 0.8);

    const bv = Math.floor(90 + rand() * 80);
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    bctx.fillRect(x, y, s * 0.7, s * 0.7);
  }
  // Vertical water/moss streaks
  for (let i = 0; i < 24; i++) {
    const x = rand() * 256;
    const grad = ctx.createLinearGradient(x, 0, x, 256);
    grad.addColorStop(0, 'rgba(34, 48, 28, 0.36)');
    grad.addColorStop(0.5, 'rgba(20, 24, 20, 0.14)');
    grad.addColorStop(1, 'rgba(34, 48, 28, 0.28)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 4 + rand() * 12, 256);
  }
  // Formwork seams
  ctx.strokeStyle = 'rgba(20,22,20,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  // Bullet pockmarks
  for (let i = 0; i < 10; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = 'rgba(25,25,22,0.7)';
    ctx.beginPath();
    ctx.arc(x, y, 2 + rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  return [toTex(c, 2, 1.5), toTex(b, 2, 1.5, false)];
}

function makeWoodPlank(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededNoise(77);
  ctx.fillStyle = '#754e28';
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal planks
  for (let p = 0; p < 4; p++) {
    const y = p * 64;
    const shade = Math.floor((rand() - 0.5) * 20);
    ctx.fillStyle = `rgb(${120 + shade}, ${78 + shade}, ${40 + Math.floor(shade * 0.5)})`;
    ctx.fillRect(0, y + 2, 256, 60);

    // Grain streaks
    for (let g = 0; g < 36; g++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(40,22,8,0.28)' : 'rgba(195,148,88,0.16)';
      ctx.fillRect(0, y + 2 + rand() * 58, 256, 1 + rand() * 2);
    }
    // Plank divider
    ctx.fillStyle = 'rgba(20,12,5,0.85)';
    ctx.fillRect(0, y, 256, 3);
    // Nail heads
    for (const nx of [14, 242]) {
      ctx.fillStyle = '#252627';
      ctx.beginPath();
      ctx.arc(nx, y + 18, 3, 0, Math.PI * 2);
      ctx.arc(nx, y + 46, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Moss edge hints
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = 'rgba(58, 96, 36, 0.28)';
    ctx.beginPath();
    ctx.arc(rand() * 256, rand() > 0.5 ? rand() * 14 : 242 + rand() * 14, 4 + rand() * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTex(c, 2, 1);
}

function makeSteelDeck(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#4e5d66';
  ctx.fillRect(0, 0, 256, 256);
  // Diamond plate tread
  for (let y = 12; y < 256; y += 24) {
    for (let x = 12; x < 256; x += 24) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(((x + y) / 24) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
      ctx.fillStyle = 'rgba(210,225,235,0.22)';
      ctx.fillRect(-6, -2, 12, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(-6, 1, 12, 2);
      ctx.restore();
    }
  }
  // Yellow safety border strip
  ctx.fillStyle = '#d99e26';
  ctx.fillRect(0, 0, 256, 14);
  ctx.fillRect(0, 242, 256, 14);
  ctx.fillStyle = '#1b1d1f';
  for (let x = -16; x < 272; x += 32) {
    ctx.fillRect(x, 0, 14, 14);
    ctx.fillRect(x + 12, 242, 14, 14);
  }
  return toTex(c, 2.5, 1);
}

function makeGrassTop(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededNoise(505);
  ctx.fillStyle = '#2d4f20';
  ctx.fillRect(0, 0, 256, 256);
  // Deep mossy patches
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(66, 108, 42, 0.45)' : 'rgba(28, 48, 20, 0.5)';
    ctx.beginPath();
    ctx.ellipse(rand() * 256, rand() * 256, 10 + rand() * 22, 6 + rand() * 14, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fine grass speckles & loam flecks
  for (let i = 0; i < 900; i++) {
    const shade = rand();
    ctx.fillStyle =
      shade > 0.78 ? '#65963c' : shade > 0.45 ? '#3d6926' : shade > 0.2 ? '#233c18' : '#4a3b22';
    ctx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 3, 2 + rand() * 5);
  }
  return toTex(c, 18, 2.5);
}

function makeSoilStrata(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const rand = seededNoise(808);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#2a2419');
  grad.addColorStop(0.14, '#3d2c1e');
  grad.addColorStop(0.45, '#2f2218');
  grad.addColorStop(0.75, '#261e17');
  grad.addColorStop(1, '#181410');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Thin horizontal sedimentary rock & clay strata bands
  for (let i = 0; i < 26; i++) {
    const y = rand() * 256;
    const h = 2 + rand() * 8;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(92, 72, 52, 0.16)' : 'rgba(18, 12, 8, 0.24)';
    ctx.fillRect(0, y, 512, h);
  }

  // Subtle dark moss/root overhang along top edge
  for (let x = 0; x < 512; x += 6) {
    const drop = 8 + rand() * 16;
    ctx.fillStyle = rand() > 0.35 ? 'rgba(34, 52, 22, 0.55)' : 'rgba(20, 24, 14, 0.5)';
    ctx.fillRect(x, 0, 6 + rand() * 4, drop);
  }

  // Fine organic gravel & grit (NO big repetitive ovals!)
  for (let i = 0; i < 1400; i++) {
    const s = 1 + rand() * 4.5;
    ctx.fillStyle =
      rand() > 0.65
        ? 'rgba(110, 96, 78, 0.28)'
        : rand() > 0.3
        ? 'rgba(26, 18, 12, 0.36)'
        : 'rgba(78, 60, 42, 0.24)';
    ctx.fillRect(rand() * 512, rand() * 256, s * 1.4, s * 0.8);
  }

  // Sparse small embedded stones
  for (let i = 0; i < 28; i++) {
    const sx = rand() * 512;
    const sy = 26 + rand() * 210;
    const rx = 4 + rand() * 9;
    const ry = 2.5 + rand() * 5;
    ctx.fillStyle = 'rgba(72, 66, 58, 0.5)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx, ry, (rand() - 0.5) * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(15, 12, 10, 0.45)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + ry * 0.45, rx * 0.9, ry * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTex(c, 12, 1);
}

function makeWaterCaustic(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededNoise(909);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#2a8b99');
  grad.addColorStop(0.5, '#196270');
  grad.addColorStop(1, '#104452');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Flowing ripple streaks & subtle whitewater foam glints
  for (let i = 0; i < 190; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const w = 16 + rand() * 72;
    const r = rand();
    ctx.fillStyle =
      r > 0.85
        ? 'rgba(218, 250, 255, 0.42)'
        : r > 0.45
        ? 'rgba(104, 218, 232, 0.28)'
        : 'rgba(8, 42, 54, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y, w, 1.5 + rand() * 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTex(c, 14, 1.2);
}

function makeFuelDrum(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededNoise(404);
  ctx.fillStyle = '#b8281e';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle grime & metallic wear
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(40,12,8,0.22)' : 'rgba(255,190,140,0.08)';
    ctx.fillRect(rand() * 256, rand() * 256, 3 + rand() * 14, 2 + rand() * 6);
  }
  // Yellow hazard band
  ctx.fillStyle = '#f0b624';
  ctx.fillRect(0, 96, 256, 56);
  ctx.fillStyle = '#1e1c1a';
  ctx.fillRect(0, 92, 256, 5);
  ctx.fillRect(0, 152, 256, 5);

  // Hazard diamond icon (repeated around barrel)
  for (const cx of [64, 192]) {
    ctx.fillStyle = '#1b1b19';
    ctx.beginPath();
    ctx.moveTo(cx, 102);
    ctx.lineTo(cx + 22, 124);
    ctx.lineTo(cx, 146);
    ctx.lineTo(cx - 22, 124);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f0b624';
    ctx.beginPath();
    ctx.moveTo(cx, 109);
    ctx.lineTo(cx + 15, 124);
    ctx.lineTo(cx, 139);
    ctx.lineTo(cx - 15, 124);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b8281e';
    ctx.beginPath();
    ctx.arc(cx, 126, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rim darkening
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(0, 0, 256, 14);
  ctx.fillRect(0, 242, 256, 14);
  return toTex(c, 1, 1);
}

function makeAmmoCrate(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#6f5c35';
  ctx.fillRect(0, 0, 256, 256);
  // Slats
  for (let y = 0; y < 256; y += 64) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, y, 256, 4);
    ctx.fillStyle = 'rgba(255,230,175,0.1)';
    ctx.fillRect(0, y + 4, 256, 3);
  }
  // Steel frame border
  ctx.strokeStyle = '#313734';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, 234, 234);
  // Diagonal brace
  ctx.strokeStyle = '#4c4128';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(22, 22);
  ctx.lineTo(234, 234);
  ctx.stroke();
  // Stenciled ammo cross badge
  ctx.fillStyle = '#e6c24a';
  ctx.fillRect(108, 76, 40, 104);
  ctx.fillRect(76, 108, 104, 40);
  ctx.fillStyle = '#2d3326';
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AMMO', 128, 214);
  return toTex(c, 1, 1);
}

function makeRockTex(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededNoise(606);
  ctx.fillStyle = '#5c584e';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 350; i++) {
    const v = Math.floor(65 + rand() * 58);
    const moss = rand() > 0.8 ? 14 : 0;
    ctx.fillStyle = `rgba(${v - moss * 0.4}, ${v + moss}, ${v - 8}, 0.42)`;
    ctx.beginPath();
    ctx.ellipse(rand() * 256, rand() * 256, 6 + rand() * 18, 4 + rand() * 12, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTex(c, 1.5, 1.5);
}

function makeRadialSprite(stops: Array<[number, string]>): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  stops.forEach(([pos, col]) => grad.addColorStop(pos, col));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function makeGodRay(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  const gx = ctx.createLinearGradient(0, 0, 128, 0);
  gx.addColorStop(0, 'rgba(255, 242, 196, 0)');
  gx.addColorStop(0.5, 'rgba(255, 242, 196, 0.9)');
  gx.addColorStop(1, 'rgba(255, 242, 196, 0)');
  ctx.fillStyle = gx;
  ctx.fillRect(0, 0, 128, 256);

  ctx.globalCompositeOperation = 'destination-in';
  const gy = ctx.createLinearGradient(0, 0, 0, 256);
  gy.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  gy.addColorStop(0.65, 'rgba(255, 255, 255, 0.35)');
  gy.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gy;
  ctx.fillRect(0, 0, 128, 256);
  ctx.globalCompositeOperation = 'source-over';

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

export function getTextures(): TextureLibrary {
  if (cached) return cached;
  const [concrete, concreteBump] = makeConcrete();
  cached = {
    camoOlive: makeCamo('#4d5f3c', ['#374629', '#617047', '#3f3827', '#2c3821'], 11),
    camoDark: makeCamo('#3c454a', ['#283034', '#505b61', '#2f3530', '#484f4a'], 22),
    camoHeavy: makeCamo('#5c3d34', ['#402923', '#754b3d', '#34302d', '#84593d'], 33),
    vestNylon: makeNylon('#353b2e'),
    metalBrushed: makeBrushedMetal('#6c7982', 'rgba(225,236,245,0.2)', 44),
    metalDark: makeBrushedMetal('#323940', 'rgba(180,195,205,0.16)', 55),
    hazardStripe: makeHazard(),
    concrete,
    concreteBump,
    woodPlank: makeWoodPlank(),
    steelDeck: makeSteelDeck(),
    grassTop: makeGrassTop(),
    soilStrata: makeSoilStrata(),
    waterCaustic: makeWaterCaustic(),
    fuelDrum: makeFuelDrum(),
    ammoCrate: makeAmmoCrate(),
    rockTex: makeRockTex(),
    smokeSprite: makeRadialSprite([
      [0, 'rgba(54, 49, 44, 0.85)'],
      [0.45, 'rgba(38, 35, 32, 0.55)'],
      [1, 'rgba(25, 22, 20, 0)'],
    ]),
    fireSprite: makeRadialSprite([
      [0, 'rgba(255, 252, 210, 1)'],
      [0.25, 'rgba(255, 196, 56, 0.95)'],
      [0.6, 'rgba(255, 86, 24, 0.65)'],
      [1, 'rgba(140, 28, 10, 0)'],
    ]),
    muzzleSprite: makeRadialSprite([
      [0, 'rgba(255, 255, 235, 1)'],
      [0.35, 'rgba(255, 210, 92, 0.9)'],
      [0.75, 'rgba(255, 118, 32, 0.35)'],
      [1, 'rgba(255, 80, 10, 0)'],
    ]),
    shadowBlob: makeRadialSprite([
      [0, 'rgba(0, 0, 0, 0.68)'],
      [0.5, 'rgba(0, 0, 0, 0.32)'],
      [1, 'rgba(0, 0, 0, 0)'],
    ]),
    mistSprite: makeRadialSprite([
      [0, 'rgba(210, 238, 232, 0.36)'],
      [0.5, 'rgba(165, 205, 198, 0.16)'],
      [1, 'rgba(140, 185, 178, 0)'],
    ]),
    godRay: makeGodRay(),
  };
  return cached;
}
