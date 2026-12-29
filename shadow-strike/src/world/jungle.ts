import * as THREE from 'three';
import { LEVEL_PLATFORMS, GROUND_Y } from '../constants';
import { AssetManager } from '../assets';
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

  // Atmospheric exponential fog + sky backdrop color
  scene.background = new THREE.Color(0x1f3632);
  scene.fog = new THREE.FogExp2(0x28433c, 0.011);

  // Dynamic sunlight + strong front fill & hemisphere bounce so 3D characters pop crisply
  const hemi = new THREE.HemisphereLight(0xe4f7ee, 0x6b563c, 1.65);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffebc2, 2.6);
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

  // Camera-side fill light so Raven & enemies stay vivid and crisp
  const frontFill = new THREE.DirectionalLight(0xfff3d9, 1.55);
  frontFill.position.set(0, 12, 34);
  scene.add(frontFill);

  // Cool rim fill from behind for silhouette separation
  const rim = new THREE.DirectionalLight(0x88d4cc, 0.85);
  rim.position.set(-20, 12, -16);
  scene.add(rim);

  // Full-width seamless parallax backdrop (smoothly cross-fades jungle -> volcanic outpost with ZERO vertical seam!)
  const jungleTex = await assets.loadTexture('./assets/jungle-bg.jpg');
  const outpostTex = await assets.loadTexture('./assets/outpost-bg.jpg');

  const bgMat = new THREE.MeshBasicMaterial({
    map: jungleTex || undefined,
    color: jungleTex ? 0xffffff : 0x2f4d43,
    fog: false,
    depthWrite: false,
  });
  const bgPlane1 = new THREE.Mesh(new THREE.PlaneGeometry(110, 42), bgMat);
  bgPlane1.position.set(42, 8.5, -26);
  scene.add(bgPlane1);

  const outpostMat = new THREE.MeshBasicMaterial({
    map: outpostTex || undefined,
    color: outpostTex ? 0xffffff : 0x4b2a22,
    fog: false,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const bgPlane2 = new THREE.Mesh(new THREE.PlaneGeometry(110, 42), outpostMat);
  bgPlane2.position.set(42, 8.5, -25.5);
  scene.add(bgPlane2);

  // Main ground terrain slab (rich soil + mossy grass bank)
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x423022, roughness: 0.9, metalness: 0.04 });
  const soil = new THREE.Mesh(new THREE.BoxGeometry(130, 4, 8), soilMat);
  soil.position.set(46, GROUND_Y - 2.0, 0);
  soil.receiveShadow = true;
  scene.add(soil);

  const grassMat = new THREE.MeshStandardMaterial({ color: 0x497d32, roughness: 0.82, metalness: 0.05 });
  const grass = new THREE.Mesh(new THREE.BoxGeometry(130, 0.3, 7.6), grassMat);
  grass.position.set(46, GROUND_Y - 0.15, 0);
  grass.receiveShadow = true;
  scene.add(grass);

  // Animated flowing river strip in foreground Z
  const riverMat = new THREE.MeshStandardMaterial({
    color: 0x2e8c96,
    roughness: 0.15,
    metalness: 0.6,
    transparent: true,
    opacity: 0.84,
  });
  const river = new THREE.Mesh(new THREE.PlaneGeometry(130, 5.8), riverMat);
  river.rotation.x = -Math.PI / 2;
  river.position.set(46, -0.75, 5.6);
  scene.add(river);

  // Subtle translucent waterfall shimmer strips aligned with background
  const wfMat = new THREE.MeshBasicMaterial({
    color: 0xe6fbfc,
    transparent: true,
    opacity: 0.18,
  });
  const waterfalls: THREE.Mesh[] = [];
  for (const wx of [18, 42, 62]) {
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 16), wfMat);
    wf.position.set(wx, 7, -14);
    scene.add(wf);
    waterfalls.push(wf);
  }

  // Instanced boulders & rocks along midground
  const dummy = new THREE.Object3D();
  const rockGeo = new THREE.DodecahedronGeometry(0.75, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6b6358, roughness: 0.88 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 26);
  for (let i = 0; i < 26; i++) {
    dummy.position.set(i * 4.0 - 2, 0.18, -3.2 - (i % 2) * 0.9);
    dummy.rotation.set(i * 0.5, i * 1.1, 0);
    dummy.scale.set(0.85 + (i % 3) * 0.25, 0.55 + (i % 2) * 0.25, 0.85);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  scene.add(rocks);

  // Military bunkers in midground
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x737872, roughness: 0.86, metalness: 0.08 });
  const darkSlit = new THREE.MeshBasicMaterial({ color: 0x101311 });
  for (const bx of [26, 56, 84]) {
    const bunker = new THREE.Group();
    bunker.position.set(bx, 0, -4.6);
    const walls = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.1, 3.2), concreteMat);
    walls.position.y = 1.55;
    walls.castShadow = true;
    walls.receiveShadow = true;
    bunker.add(walls);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 0.2), darkSlit);
    slit.position.set(0, 1.82, 1.58);
    bunker.add(slit);
    scene.add(bunker);
  }

  // Destroyed military vehicle wreckage
  const wreck = new THREE.Group();
  wreck.position.set(16, 0, -3.2);
  wreck.rotation.y = 0.28;
  wreck.rotation.z = -0.06;
  const wreckMat = new THREE.MeshStandardMaterial({ color: 0x4d5441, roughness: 0.8, metalness: 0.35 });
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.0, 1.8), wreckMat);
  chassis.position.y = 0.72;
  chassis.castShadow = true;
  wreck.add(chassis);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.95, 1.65), wreckMat);
  cab.position.set(-0.35, 1.6, 0);
  wreck.add(cab);
  scene.add(wreck);

  // Platforms & destructible wooden bridge
  const platformMeshes = new Map<number, THREE.Group>();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a5d32, roughness: 0.84 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x5c6c75, roughness: 0.46, metalness: 0.65 });
  const bunkerMat = new THREE.MeshStandardMaterial({ color: 0x737d79, roughness: 0.82, metalness: 0.12 });

  LEVEL_PLATFORMS.forEach((p, idx) => {
    const grp = new THREE.Group();
    grp.position.set(p.x, p.y - 0.2, 0);
    const m = p.style === 'wood' ? woodMat : p.style === 'steel' ? steelMat : bunkerMat;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.42, 3.2), m);
    deck.castShadow = true;
    deck.receiveShadow = true;
    grp.add(deck);
    if (p.style === 'wood') {
      const rope = new THREE.Mesh(
        new THREE.BoxGeometry(p.w, 0.1, 0.1),
        new THREE.MeshBasicMaterial({ color: 0xe3be74 })
      );
      rope.position.set(0, 0.56, 1.5);
      grp.add(rope);
    }
    scene.add(grp);
    platformMeshes.set(idx, grp);
  });

  // Floating ambient jungle pollen / ember motes
  const pCount = 150;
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
    size: 0.13,
    transparent: true,
    opacity: 0.58,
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

      // Seamless cross-fade following camera (ZERO vertical seam anywhere!)
      const blend = THREE.MathUtils.clamp((cameraX - 48) / 22, 0, 1);
      bgPlane1.position.x = cameraX;
      bgPlane2.position.x = cameraX;
      outpostMat.opacity = blend;
      bgMat.opacity = 1;

      riverMat.color.setHSL(0.51, 0.55, 0.3 + Math.sin(time.v * 2.4) * 0.03);
      waterfalls.forEach((wf, i) => {
        const mat = wf.material as THREE.MeshBasicMaterial;
        mat.opacity = (0.18 + Math.sin(time.v * 5 + i) * 0.06) * (1 - blend);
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
    },
  };
}
