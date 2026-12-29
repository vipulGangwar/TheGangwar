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
  scene.fog = new THREE.FogExp2(0x28433c, 0.014);

  // Dynamic sunlight + strong front fill & hemisphere bounce so 3D characters pop crisply
  const hemi = new THREE.HemisphereLight(0xd9f2e6, 0x5c4b34, 1.5);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe7b8, 2.5);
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

  // Camera-side fill light so Raven's uniform, vest, and red scarf stay vivid and detailed
  const frontFill = new THREE.DirectionalLight(0xfff0d4, 1.35);
  frontFill.position.set(0, 12, 32);
  scene.add(frontFill);

  // Cool rim fill from behind for crisp silhouette separation
  const rim = new THREE.DirectionalLight(0x7cc8c0, 0.7);
  rim.position.set(-20, 12, -16);
  scene.add(rim);

  // Layered matte-painted backdrop planes
  const jungleTex = await assets.loadTexture('./assets/jungle-bg.jpg');
  const outpostTex = await assets.loadTexture('./assets/outpost-bg.jpg');

  const bgMat = new THREE.MeshBasicMaterial({
    map: jungleTex || undefined,
    color: jungleTex ? 0xffffff : 0x2f4d43,
    fog: false,
  });
  const bgPlane1 = new THREE.Mesh(new THREE.PlaneGeometry(84, 34), bgMat);
  bgPlane1.position.set(16, 8, -24);
  scene.add(bgPlane1);

  const outpostMat = new THREE.MeshBasicMaterial({
    map: outpostTex || undefined,
    color: outpostTex ? 0xffffff : 0x4b2a22,
    fog: false,
  });
  const bgPlane2 = new THREE.Mesh(new THREE.PlaneGeometry(84, 34), outpostMat);
  bgPlane2.position.set(78, 8, -24);
  scene.add(bgPlane2);

  // Main ground terrain slab (rich soil + mossy grass bank)
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x423022, roughness: 0.9, metalness: 0.04 });
  const soil = new THREE.Mesh(new THREE.BoxGeometry(126, 4, 8), soilMat);
  soil.position.set(46, GROUND_Y - 2.0, 0);
  soil.receiveShadow = true;
  scene.add(soil);

  const grassMat = new THREE.MeshStandardMaterial({ color: 0x467830, roughness: 0.85, metalness: 0.05 });
  const grass = new THREE.Mesh(new THREE.BoxGeometry(126, 0.28, 7.6), grassMat);
  grass.position.set(46, GROUND_Y - 0.14, 0);
  grass.receiveShadow = true;
  scene.add(grass);

  // Animated flowing river strip in foreground Z
  const riverMat = new THREE.MeshStandardMaterial({
    color: 0x2c838c,
    roughness: 0.18,
    metalness: 0.55,
    transparent: true,
    opacity: 0.82,
  });
  const river = new THREE.Mesh(new THREE.PlaneGeometry(126, 5.5), riverMat);
  river.rotation.x = -Math.PI / 2;
  river.position.set(46, -0.75, 5.6);
  scene.add(river);

  // Subtle translucent waterfall shimmer strips aligned with background
  const wfMat = new THREE.MeshBasicMaterial({
    color: 0xe6fbfc,
    transparent: true,
    opacity: 0.2,
  });
  const waterfalls: THREE.Mesh[] = [];
  for (const wx of [18, 42, 62]) {
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 16), wfMat);
    wf.position.set(wx, 7, -14);
    scene.add(wf);
    waterfalls.push(wf);
  }

  // Instanced low tropical fern shrubs (frames the ground without blocking the matte-painted waterfalls)
  const dummy = new THREE.Object3D();
  const rockGeo = new THREE.DodecahedronGeometry(0.75, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x625a50, roughness: 0.9 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 24);
  for (let i = 0; i < 24; i++) {
    dummy.position.set(i * 4.2 - 2, 0.18, -3.2 - (i % 2) * 0.9);
    dummy.rotation.set(i * 0.5, i * 1.1, 0);
    dummy.scale.set(0.85 + (i % 3) * 0.25, 0.55 + (i % 2) * 0.25, 0.85);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  scene.add(rocks);

  // Military bunkers in midground
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x626661, roughness: 0.88, metalness: 0.08 });
  const darkSlit = new THREE.MeshBasicMaterial({ color: 0x101311 });
  for (const bx of [26, 56, 84]) {
    const bunker = new THREE.Group();
    bunker.position.set(bx, 0, -4.6);
    const walls = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.0, 3.2), concreteMat);
    walls.position.y = 1.5;
    walls.castShadow = true;
    walls.receiveShadow = true;
    bunker.add(walls);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 0.2), darkSlit);
    slit.position.set(0, 1.8, 1.58);
    bunker.add(slit);
    scene.add(bunker);
  }

  // Destroyed military vehicle wreckage
  const wreck = new THREE.Group();
  wreck.position.set(16, 0, -3.2);
  wreck.rotation.y = 0.28;
  wreck.rotation.z = -0.06;
  const wreckMat = new THREE.MeshStandardMaterial({ color: 0x3b4032, roughness: 0.82, metalness: 0.35 });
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
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a512a, roughness: 0.86 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x4b5861, roughness: 0.48, metalness: 0.65 });
  const bunkerMat = new THREE.MeshStandardMaterial({ color: 0x626b67, roughness: 0.84, metalness: 0.12 });

  LEVEL_PLATFORMS.forEach((p, idx) => {
    const grp = new THREE.Group();
    grp.position.set(p.x, p.y - 0.2, 0);
    const m = p.style === 'wood' ? woodMat : p.style === 'steel' ? steelMat : bunkerMat;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.4, 3.2), m);
    deck.castShadow = true;
    deck.receiveShadow = true;
    grp.add(deck);
    if (p.style === 'wood') {
      const rope = new THREE.Mesh(
        new THREE.BoxGeometry(p.w, 0.1, 0.1),
        new THREE.MeshBasicMaterial({ color: 0xd9b36c })
      );
      rope.position.set(0, 0.55, 1.5);
      grp.add(rope);
    }
    scene.add(grp);
    platformMeshes.set(idx, grp);
  });

  // Floating ambient jungle pollen / ember motes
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
    size: 0.12,
    transparent: true,
    opacity: 0.55,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  return {
    platformMeshes,
    update(dt: number, cameraX: number): void {
      time.v += dt;
      // Follow directional shadow frustum near player for crisp local shadows
      sun.position.set(cameraX + 16, 36, 20);
      sun.target.position.set(cameraX, 0, 0);
      sun.target.updateMatrixWorld();

      // Parallax drift on backdrop planes
      bgPlane1.position.x = 22 + cameraX * 0.15;
      bgPlane2.position.x = 64 + cameraX * 0.15;

      // Subtle animated water shimmer & waterfall pulse
      riverMat.color.setHSL(0.51, 0.52, 0.28 + Math.sin(time.v * 2.4) * 0.03);
      waterfalls.forEach((wf, i) => {
        const mat = wf.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.34 + Math.sin(time.v * 5 + i) * 0.08;
      });

      // Transition motes to embers near boss outpost
      moteMat.color.setHex(cameraX > 62 ? 0xff9a44 : 0xfff0b8);
      motes.position.y = Math.sin(time.v * 0.8) * 0.25;
      motes.position.x = Math.sin(time.v * 0.35) * 0.6;
    },
    applyQuality(q: QualityPreset): void {
      sun.castShadow = q !== 'low';
      const size = q === 'high' ? 1024 : 512;
      sun.shadow.mapSize.set(size, size);
      motes.visible = q !== 'low';
    },
  };
}
