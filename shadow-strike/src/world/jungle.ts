import * as THREE from 'three';
import { LEVEL_PLATFORMS, GROUND_Y } from '../constants';
import { AssetManager } from '../assets';
import { getTextures } from '../textures';
import { QualityPreset } from '../types';

export interface JungleWorldHandles {
  platformMeshes: Map<number, THREE.Group>;
  update: (dt: number, cameraX: number) => void;
  applyQuality: (q: QualityPreset) => void;
}

export async function buildJungleWorld(
  scene: THREE.Scene,
  assets: AssetManager
): Promise<JungleWorldHandles> {
  const time = { v: 0 };
  const tex = getTextures();

  // Atmospheric exponential fog + sky backdrop color
  scene.background = new THREE.Color(0x1b332e);
  scene.fog = new THREE.FogExp2(0x243e37, 0.01);

  // Dynamic sunlight + front fill & hemisphere bounce so sculpted PBR rigs pop cleanly
  const hemi = new THREE.HemisphereLight(0xe4f7ee, 0x6b563c, 1.55);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffebc2, 2.7);
  sun.position.set(35, 38, 26);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 140;
  sun.shadow.camera.left = -28;
  sun.shadow.camera.right = 28;
  sun.shadow.camera.top = 18;
  sun.shadow.camera.bottom = -12;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  scene.add(sun.target);

  // Camera-side fill light so PBR armor/camo/metal textures catch crisp specular highlights
  const frontFill = new THREE.DirectionalLight(0xfff3d9, 1.45);
  frontFill.position.set(0, 14, 34);
  scene.add(frontFill);

  // Cool rim fill from behind for silhouette separation
  const rim = new THREE.DirectionalLight(0x88d4cc, 0.9);
  rim.position.set(-20, 12, -16);
  scene.add(rim);

  // Seamless full-width camera-tracking parallax backdrop (zero edge seams!)
  const jungleTex = await assets.loadTexture('./assets/jungle-bg.jpg');
  const outpostTex = await assets.loadTexture('./assets/outpost-bg.jpg');

  const bgMat = new THREE.MeshBasicMaterial({
    map: jungleTex || undefined,
    color: jungleTex ? 0x8c9a98 : 0x2f4d43,
    fog: false,
    depthWrite: false,
  });
  const bgPlane1 = new THREE.Mesh(new THREE.PlaneGeometry(116, 44), bgMat);
  bgPlane1.position.set(42, 8.5, -26);
  scene.add(bgPlane1);

  const outpostMat = new THREE.MeshBasicMaterial({
    map: outpostTex || undefined,
    color: outpostTex ? 0x8c9a98 : 0x4b2a22,
    fog: false,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const bgPlane2 = new THREE.Mesh(new THREE.PlaneGeometry(116, 44), outpostMat);
  bgPlane2.position.set(42, 8.5, -25.5);
  scene.add(bgPlane2);

  // === TEXTURED GROUND TERRAIN (Soil Strata + Mossy Grass Turf) ===
  const soilMat = new THREE.MeshStandardMaterial({
    map: tex.soilStrata,
    roughness: 0.94,
    metalness: 0.04,
  });
  const soil = new THREE.Mesh(new THREE.BoxGeometry(132, 4, 8), soilMat);
  soil.position.set(46, GROUND_Y - 2.0, 0);
  soil.receiveShadow = true;
  scene.add(soil);

  const grassMat = new THREE.MeshStandardMaterial({
    map: tex.grassTop,
    roughness: 0.86,
    metalness: 0.04,
  });
  const grass = new THREE.Mesh(new THREE.BoxGeometry(132, 0.34, 7.7), grassMat);
  grass.position.set(46, GROUND_Y - 0.17, 0);
  grass.receiveShadow = true;
  scene.add(grass);

  // === ANIMATED FLOWING RIVER (scrolling caustic ripples!) ===
  const riverMat = new THREE.MeshStandardMaterial({
    map: tex.waterCaustic,
    color: 0xa6eef7,
    roughness: 0.16,
    metalness: 0.65,
    transparent: true,
    opacity: 0.88,
  });
  const river = new THREE.Mesh(new THREE.PlaneGeometry(132, 6.2), riverMat);
  river.rotation.x = -Math.PI / 2;
  river.position.set(46, -0.72, 5.7);
  scene.add(river);

  // === INSTANCED ORGANIC BOULDERS (low/wide mossy granite clusters) ===
  const dummy = new THREE.Object3D();
  const rockGeo = new THREE.DodecahedronGeometry(0.75, 1);
  const rockMat = new THREE.MeshStandardMaterial({
    map: tex.rockTex,
    roughness: 0.92,
    metalness: 0.05,
  });
  const seeded = (n: number) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 26);
  for (let i = 0; i < 26; i++) {
    const jitterX = (seeded(i) - 0.5) * 2.4;
    const zBand = -2.6 - seeded(i + 50) * 1.9;
    const sx = 0.95 + seeded(i + 10) * 0.95;
    const sy = 0.34 + seeded(i + 20) * 0.42;
    const sz = 0.75 + seeded(i + 30) * 0.65;
    dummy.position.set(i * 4.1 - 3 + jitterX, sy * 0.28, zBand);
    dummy.rotation.set((seeded(i + 40) - 0.5) * 0.35, seeded(i + 60) * Math.PI * 2, (seeded(i + 70) - 0.5) * 0.25);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.receiveShadow = true;
  scene.add(rocks);

  // === INSTANCED LUSH CLUSTERED FERN / GRASS TUFTS ===
  const bladeGeo = new THREE.ConeGeometry(0.11, 0.48, 4);
  bladeGeo.translate(0, 0.24, 0);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x3b6928, roughness: 0.88, metalness: 0.04 });
  const clusterCount = 46;
  const bladesPerCluster = 3;
  const blades = new THREE.InstancedMesh(bladeGeo, bladeMat, clusterCount * bladesPerCluster);
  let bi = 0;
  for (let c = 0; c < clusterCount; c++) {
    const cx = c * 2.25 - 4 + (seeded(c + 101) - 0.5) * 1.6;
    const cz = seeded(c + 151) > 0.4 ? -2.2 - seeded(c + 201) * 1.2 : 2.65 + seeded(c + 251) * 0.45;
    const baseScale = 0.55 + seeded(c + 301) * 0.65;
    for (let f = 0; f < bladesPerCluster; f++) {
      const fanAngle = (f - 1) * (0.48 + seeded(c * 5 + f) * 0.22);
      dummy.position.set(cx + (f - 1) * 0.12, -0.02, cz + (seeded(c * 7 + f) - 0.5) * 0.12);
      dummy.rotation.set((seeded(c * 9 + f) - 0.5) * 0.35, seeded(c * 3 + f) * Math.PI, fanAngle);
      dummy.scale.set(baseScale * 0.9, baseScale * (0.78 + seeded(c * 11 + f) * 0.4), baseScale * 0.55);
      dummy.updateMatrix();
      blades.setMatrixAt(bi++, dummy.matrix);
    }
  }
  scene.add(blades);

  // === DETAILED CONCRETE MILITARY BUNKERS + SANDBAGS + ANTENNAS ===
  const concreteMat = new THREE.MeshStandardMaterial({
    map: tex.concrete,
    bumpMap: tex.concreteBump,
    bumpScale: 0.08,
    roughness: 0.88,
    metalness: 0.08,
  });
  const bunkerTrimMat = new THREE.MeshStandardMaterial({
    map: tex.metalDark,
    roughness: 0.55,
    metalness: 0.65,
  });
  const sandbagMat = new THREE.MeshStandardMaterial({ color: 0x8f7e58, roughness: 0.95, metalness: 0.02 });
  const darkSlit = new THREE.MeshBasicMaterial({ color: 0x0b0e0c });

  const bunkerBeacons: THREE.Mesh[] = [];
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b2f });
  const slitGlowMat = new THREE.MeshBasicMaterial({ color: 0xff7b28, transparent: true, opacity: 0.3 });

  for (const bx of [26, 56, 84]) {
    const bunker = new THREE.Group();
    bunker.position.set(bx, 0, -4.6);

    // Reinforced main walls
    const walls = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.0, 3.2), concreteMat);
    walls.position.y = 1.5;
    walls.castShadow = true;
    walls.receiveShadow = true;
    bunker.add(walls);

    // Sloped concrete overhanging roof slab
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.46, 3.85), concreteMat);
    roof.position.set(0, 3.12, 0.15);
    roof.castShadow = true;
    bunker.add(roof);

    // Steel armored firing slit bezel & interior dark opening + faint warm interior light
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.64, 0.24), bunkerTrimMat);
    bezel.position.set(0, 1.85, 1.56);
    bunker.add(bezel);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.36, 0.26), darkSlit);
    slit.position.set(0, 1.85, 1.58);
    bunker.add(slit);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.14), slitGlowMat);
    glow.position.set(0, 1.76, 1.72);
    bunker.add(glow);

    // Corner support buttresses
    for (const sx of [-2.8, 2.8]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.0, 0.45), concreteMat);
      col.position.set(sx, 1.5, 1.52);
      bunker.add(col);
    }

    // Stacked sandbag barricade along the base
    for (let row = 0; row < 2; row++) {
      for (let col = -2; col <= 2; col++) {
        const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.42, 4, 8), sandbagMat);
        bag.rotation.z = Math.PI / 2;
        bag.scale.set(0.8, 1, 0.85);
        bag.position.set(col * 0.78 + (row % 2) * 0.32, 0.22 + row * 0.34, 1.82);
        bag.castShadow = true;
        bunker.add(bag);
      }
    }

    // Rooftop comms antenna & blinking red warning light
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 2.2, 6), bunkerTrimMat);
    mast.position.set(2.1, 4.35, -0.4);
    bunker.add(mast);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), beaconMat);
    beacon.position.set(2.1, 5.48, -0.4);
    bunker.add(beacon);
    bunkerBeacons.push(beacon);

    scene.add(bunker);
  }

  // === DESTROYED ARMORED MILITARY VEHICLE WRECKAGE ===
  const wreck = new THREE.Group();
  wreck.position.set(16, 0, -3.2);
  wreck.rotation.y = 0.24;
  wreck.rotation.z = -0.05;
  const wreckMat = new THREE.MeshStandardMaterial({
    map: tex.camoOlive,
    color: 0x626856,
    roughness: 0.84,
    metalness: 0.38,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1d1f1e, roughness: 0.92, metalness: 0.1 });
  const rimMat = new THREE.MeshStandardMaterial({ map: tex.metalDark, roughness: 0.55, metalness: 0.7 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.92, 1.9), wreckMat);
  chassis.position.y = 0.78;
  chassis.castShadow = true;
  wreck.add(chassis);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 1.75), wreckMat);
  hood.position.set(1.25, 1.25, 0);
  hood.rotation.z = -0.14;
  wreck.add(hood);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.95, 1.72), wreckMat);
  cab.position.set(-0.35, 1.58, 0);
  cab.castShadow = true;
  wreck.add(cab);
  // Roof hatch ring
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.18, 12), rimMat);
  hatch.position.set(-0.35, 2.12, 0);
  wreck.add(hatch);
  // 4 chunky armored tires
  for (const wx of [-1.25, 1.2]) {
    for (const wz of [-0.95, 0.95]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.38, 14), tireMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.44, wz);
      wheel.castShadow = true;
      wreck.add(wheel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.41, 10), rimMat);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(wx, 0.44, wz);
      wreck.add(hub);
    }
  }
  scene.add(wreck);

  // === TEXTURED PLATFORMS, SUSPENSION BRIDGES & STEEL CATWALKS ===
  const platformMeshes = new Map<number, THREE.Group>();
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlank, roughness: 0.86, metalness: 0.04 });
  const steelMat = new THREE.MeshStandardMaterial({ map: tex.steelDeck, roughness: 0.44, metalness: 0.72 });
  const bunkerMat = new THREE.MeshStandardMaterial({
    map: tex.concrete,
    bumpMap: tex.concreteBump,
    bumpScale: 0.05,
    roughness: 0.84,
    metalness: 0.1,
  });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x9b7e48, roughness: 0.92 });
  const beamMat = new THREE.MeshStandardMaterial({ map: tex.metalDark, roughness: 0.5, metalness: 0.75 });

  LEVEL_PLATFORMS.forEach((p, idx) => {
    const grp = new THREE.Group();
    grp.position.set(p.x, p.y - 0.2, 0);
    const m = p.style === 'wood' ? woodMat : p.style === 'steel' ? steelMat : bunkerMat;

    const deck = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.44, 3.2), m);
    deck.castShadow = true;
    deck.receiveShadow = true;
    grp.add(deck);

    if (p.style === 'wood') {
      // Wooden bridge side posts & rope handrail
      const postCount = 4;
      for (let i = 0; i < postCount; i++) {
        const px = -p.w * 0.45 + (i / (postCount - 1)) * (p.w * 0.9);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.05, 8), woodMat);
        post.position.set(px, 0.42, 1.48);
        grp.add(post);
      }
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, p.w * 0.96, 8), ropeMat);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(0, 0.82, 1.48);
      grp.add(rail);
    } else if (p.style === 'steel') {
      // Steel catwalk I-beam under-truss
      const truss = new THREE.Mesh(new THREE.BoxGeometry(p.w * 0.96, 0.24, 0.45), beamMat);
      truss.position.set(0, -0.32, 1.25);
      grp.add(truss);
      const backTruss = new THREE.Mesh(new THREE.BoxGeometry(p.w * 0.96, 0.24, 0.45), beamMat);
      backTruss.position.set(0, -0.32, -1.25);
      grp.add(backTruss);
    } else {
      // Concrete ledge steel corner trim
      const trim = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.14, 0.14, 3.3), beamMat);
      trim.position.set(0, 0.18, 0);
      grp.add(trim);
    }

    scene.add(grp);
    platformMeshes.set(idx, grp);
  });

  // === DIAGONAL VOLUMETRIC SUN SHAFTS (God Rays) ===
  const godRays: THREE.Mesh[] = [];
  const rayMat = new THREE.MeshBasicMaterial({
    map: tex.godRay,
    color: 0xffeeb0,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  for (const rx of [6, 20, 38, 52]) {
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 22), rayMat);
    ray.position.set(rx, 8.2, -10.5);
    ray.rotation.z = -0.32;
    scene.add(ray);
    godRays.push(ray);
  }

  // === SOFT DRIFTING WATERFALL / JUNGLE MIST ===
  const mistSprites: Array<{ sprite: THREE.Sprite; baseX: number; speed: number; phase: number }> = [];
  for (let i = 0; i < 10; i++) {
    const mMat = new THREE.SpriteMaterial({
      map: tex.mistSprite,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mMat);
    const baseX = i * 9.5 - 4;
    sp.position.set(baseX, 1.4 + (i % 3) * 0.9, -9.5 - (i % 2) * 2.5);
    const sc = 9 + (i % 3) * 3.5;
    sp.scale.set(sc * 1.9, sc * 0.72, 1);
    scene.add(sp);
    mistSprites.push({ sprite: sp, baseX, speed: 0.55 + (i % 3) * 0.18, phase: i * 1.7 });
  }

  // === RISING SMOKE PLUME FROM DESTROYED VEHICLE WRECK ===
  const wreckSmoke: Array<{ sprite: THREE.Sprite; offset: number }> = [];
  for (let i = 0; i < 5; i++) {
    const smMat = new THREE.SpriteMaterial({
      map: tex.smokeSprite,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(smMat);
    sp.position.set(16.2, 2.0, -3.0);
    scene.add(sp);
    wreckSmoke.push({ sprite: sp, offset: i * 0.2 });
  }

  // === AMBIENT JUNGLE POLLEN / VOLCANIC EMBER MOTES ===
  const pCount = 140;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = Math.random() * 100 - 4;
    pPos[i * 3 + 1] = 0.6 + Math.random() * 9.5;
    pPos[i * 3 + 2] = Math.random() * 7 - 3.5;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xfff0b8,
    size: 0.14,
    transparent: true,
    opacity: 0.6,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  return {
    platformMeshes,
    update(dt: number, cameraX: number): void {
      time.v += dt;
      sun.position.set(cameraX + 16, 36, 22);
      sun.target.position.set(cameraX, 0, 0);
      sun.target.updateMatrixWorld();

      // Seamless cross-fade following camera (zero seams anywhere!)
      const blend = THREE.MathUtils.clamp((cameraX - 48) / 22, 0, 1);
      bgPlane1.position.x = cameraX;
      bgPlane2.position.x = cameraX;
      outpostMat.opacity = blend;

      // Flowing animated river UV scrolling
      tex.waterCaustic.offset.x = (time.v * 0.22) % 1;
      tex.waterCaustic.offset.y = Math.sin(time.v * 0.6) * 0.04;

      // Gentle jungle foliage sway
      blades.position.x = Math.sin(time.v * 1.4) * 0.04;

      // God rays gently shimmer & fade as entering volcanic outpost
      rayMat.opacity = (0.11 + Math.sin(time.v * 0.7) * 0.03) * (1 - blend);

      // Drifting low mist sprites
      for (const m of mistSprites) {
        m.sprite.position.x = m.baseX + Math.sin(time.v * 0.22 * m.speed + m.phase) * 3.2;
        (m.sprite.material as THREE.SpriteMaterial).opacity = (0.34 + Math.sin(time.v * 0.5 + m.phase) * 0.08) * (1 - blend * 0.5);
      }

      // Wreck rising smoke plume loop
      for (const ws of wreckSmoke) {
        const life = (time.v * 0.28 + ws.offset) % 1;
        ws.sprite.position.set(16.1 + Math.sin(life * 5 + ws.offset * 8) * 0.45 + life * 1.2, 2.0 + life * 3.8, -3.0);
        const s = 1.1 + life * 2.8;
        ws.sprite.scale.set(s, s, 1);
        (ws.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(life * Math.PI) * 0.42;
      }

      // Blinking bunker warning beacons
      const blink = Math.floor(time.v * 2.4) % 2 === 0;
      bunkerBeacons.forEach((b) => {
        b.visible = blink;
      });

      moteMat.color.setHex(blend > 0.4 ? 0xff9a44 : 0xfff0b8);
      motes.position.y = Math.sin(time.v * 0.8) * 0.25;
      motes.position.x = Math.sin(time.v * 0.35) * 0.6;
    },
    applyQuality(q: QualityPreset): void {
      sun.castShadow = q !== 'low';
      const size = q === 'ultra' ? 2048 : q === 'high' ? 1024 : 512;
      if (sun.shadow.mapSize.x !== size) {
        sun.shadow.mapSize.set(size, size);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
      motes.visible = q !== 'low';
      blades.visible = q !== 'low';
      godRays.forEach((r) => {
        r.visible = q !== 'low';
      });
    },
  };
}
