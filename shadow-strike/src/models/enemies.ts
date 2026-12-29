import * as THREE from 'three';
import { EnemyType } from '../types';

export interface EnemyRig {
  root: THREE.Group;
  muzzleOffset: THREE.Vector3;
  materials: THREE.MeshStandardMaterial[];
  animate: (
    dt: number,
    state: 'patrol' | 'aim' | 'shoot' | 'reload' | 'cover' | 'hurt',
    facing: number,
    time: number,
    phase2?: boolean
  ) => void;
}

function makeMat(
  list: THREE.MeshStandardMaterial[],
  color: number,
  rough = 0.62,
  metal = 0.25
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  list.push(m);
  return m;
}

function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createEnemyRig(type: EnemyType): EnemyRig {
  const root = new THREE.Group();
  const mats: THREE.MeshStandardMaterial[] = [];

  if (type === 'soldier' || type === 'heavy') {
    const isHeavy = type === 'heavy';
    const scale = isHeavy ? 1.24 : 1.04;
    const body = new THREE.Group();
    body.scale.setScalar(scale);
    root.add(body);

    // Brighter tactical palette so enemies read crisply against jungle bunkers & cliffs
    const uniform = makeMat(mats, isHeavy ? 0x6a433d : 0x4b565c, 0.72, 0.14);
    const armor = makeMat(mats, isHeavy ? 0x8d5244 : 0x6c7880, 0.52, 0.38);
    const gear = makeMat(mats, 0x2a2f33, 0.55, 0.45);
    const accent = makeMat(mats, isHeavy ? 0xe6a12c : 0xc94236, 0.5, 0.25);
    const gunMat = makeMat(mats, 0x383e42, 0.35, 0.8);
    const visor = new THREE.MeshBasicMaterial({ color: isHeavy ? 0xffa62b : 0xff4238 });

    const leftLeg = new THREE.Group();
    leftLeg.position.set(0, 0.9, -0.14);
    leftLeg.add(box(0.24, 0.44, 0.22, uniform, 0, -0.22, 0));
    leftLeg.add(box(0.26, 0.14, 0.24, armor, 0.03, -0.44, 0));
    leftLeg.add(box(0.22, 0.34, 0.2, uniform, 0, -0.64, 0));
    leftLeg.add(box(0.32, 0.16, 0.22, gear, 0.05, -0.82, 0));

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0, 0.9, 0.14);
    rightLeg.add(box(0.24, 0.44, 0.22, uniform, 0, -0.22, 0));
    rightLeg.add(box(0.26, 0.14, 0.24, armor, 0.03, -0.44, 0));
    rightLeg.add(box(0.22, 0.34, 0.2, uniform, 0, -0.64, 0));
    rightLeg.add(box(0.32, 0.16, 0.22, gear, 0.05, -0.82, 0));
    body.add(leftLeg, rightLeg);

    // Armored torso + pauldrons + backpack
    body.add(box(0.4, 0.62, 0.5, uniform, 0, 1.24, 0));
    body.add(box(0.44, 0.44, 0.54, armor, 0.03, 1.28, 0));
    body.add(box(0.26, 0.18, 0.66, accent, 0, 1.48, 0)); // shoulder stripe for instant readability
    body.add(box(0.22, 0.4, 0.36, gear, -0.28, 1.26, 0)); // tactical pack

    // Helmet + glowing visor
    body.add(box(0.34, 0.32, 0.34, armor, 0, 1.72, 0));
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.26), visor);
    v.position.set(0.17, 1.72, 0);
    body.add(v);

    // Rifle with barrel highlight
    const gun = new THREE.Group();
    gun.position.set(0.32, 1.32, 0.18);
    gun.add(box(isHeavy ? 0.88 : 0.72, isHeavy ? 0.16 : 0.12, 0.1, gunMat, 0.16, 0, 0));
    gun.add(box(0.24, 0.06, 0.06, armor, 0.56, 0.01, 0));
    body.add(gun);

    return {
      root,
      muzzleOffset: new THREE.Vector3(0.95 * scale, 1.32 * scale, 0),
      materials: mats,
      animate: (_dt, state, facing, time) => {
        root.scale.x = facing >= 0 ? 1 : -1;
        const speed = state === 'patrol' ? 9 : 0;
        const swing = speed ? Math.sin(time * speed) * 0.6 : 0;
        leftLeg.rotation.z = swing;
        rightLeg.rotation.z = -swing;
        body.position.y = state === 'cover' ? -0.34 : 0;
        gun.rotation.z = state === 'reload' ? -0.6 : 0;
        body.rotation.z = state === 'hurt' ? 0.2 : 0;
      },
    };
  }

  if (type === 'robot') {
    const steel = makeMat(mats, 0x8fa1ad, 0.38, 0.76);
    const dark = makeMat(mats, 0x39434b, 0.48, 0.68);
    const hazard = makeMat(mats, 0xf2b52c, 0.5, 0.22);
    const eye = new THREE.MeshBasicMaterial({ color: 0xff3b30 });

    const leftLeg = box(0.38, 1.08, 0.34, dark, 0, 0.54, -0.34);
    const rightLeg = box(0.38, 1.08, 0.34, dark, 0, 0.54, 0.34);
    const torso = new THREE.Group();
    torso.position.set(0, 1.54, 0);
    torso.add(box(0.92, 0.96, 1.04, steel));
    torso.add(box(0.96, 0.18, 1.08, hazard, 0, -0.22, 0));
    const eyeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.58), eye);
    eyeMesh.position.set(0.45, 0.18, 0);
    torso.add(eyeMesh);
    torso.add(box(1.02, 0.24, 0.24, dark, 0.72, -0.05, 0.44));
    torso.add(box(0.28, 0.32, 1.24, steel, 0, 0.46, 0)); // armored pauldrons
    root.add(leftLeg, rightLeg, torso);

    return {
      root,
      muzzleOffset: new THREE.Vector3(1.22, 1.48, 0),
      materials: mats,
      animate: (_dt, state, facing, time) => {
        root.scale.x = facing >= 0 ? 1 : -1;
        torso.position.y = 1.54 + Math.abs(Math.sin(time * (state === 'patrol' ? 5.2 : 2.1))) * 0.09;
        leftLeg.rotation.z = state === 'patrol' ? Math.sin(time * 5.2) * 0.35 : 0;
        rightLeg.rotation.z = state === 'patrol' ? -Math.sin(time * 5.2) * 0.35 : 0;
      },
    };
  }

  if (type === 'helicopter') {
    const hull = makeMat(mats, 0x566b51, 0.5, 0.35);
    const dark = makeMat(mats, 0x2a3136, 0.45, 0.72);
    const glass = makeMat(mats, 0x4ca1c4, 0.12, 0.85);
    const accent = makeMat(mats, 0xe8a829, 0.55, 0.2);

    root.add(box(3.0, 0.96, 1.2, hull, 0, 0, 0));
    root.add(box(1.15, 0.54, 0.98, glass, 1.0, 0.12, 0));
    root.add(box(2.2, 0.28, 0.26, hull, -2.2, 0.12, 0));
    root.add(box(0.3, 0.78, 0.2, accent, -3.15, 0.36, 0));
    // Landing skids
    root.add(box(2.3, 0.1, 0.1, dark, 0.1, -0.8, -0.54));
    root.add(box(2.3, 0.1, 0.1, dark, 0.1, -0.8, 0.54));
    // Rocket pods
    root.add(box(0.85, 0.26, 0.32, dark, 0.35, -0.35, 0.72));
    root.add(box(0.85, 0.26, 0.32, dark, 0.35, -0.35, -0.72));
    // Spinning main rotor
    const rotor = new THREE.Group();
    rotor.position.set(0, 0.7, 0);
    rotor.add(box(5.8, 0.06, 0.24, dark));
    rotor.add(box(0.24, 0.06, 5.8, dark));
    root.add(rotor);

    return {
      root,
      muzzleOffset: new THREE.Vector3(1.45, -0.38, 0),
      materials: mats,
      animate: (dt, _state, facing) => {
        root.scale.x = facing >= 0 ? 1 : -1;
        rotor.rotation.y += dt * 26;
      },
    };
  }

  // Giant Mechanical Boss: IRON COLOSSUS
  const hull = makeMat(mats, 0x72848f, 0.42, 0.72);
  const dark = makeMat(mats, 0x2a3138, 0.48, 0.78);
  const hazard = makeMat(mats, 0xf2b52c, 0.5, 0.22);
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xff5a28 });

  // Heavy tracked undercarriage
  root.add(box(3.6, 1.08, 2.3, dark, 0, 0.55, 0));
  for (const wx of [-1.28, -0.42, 0.42, 1.28]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 2.45, 14), hull);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(wx, 0.46, 0);
    root.add(wheel);
  }

  const torso = new THREE.Group();
  torso.position.set(0, 2.6, 0);
  torso.add(box(3.1, 2.68, 2.4, hull));
  torso.add(box(3.26, 0.36, 2.52, hazard, 0, 0.94, 0));
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.62, 1.28), coreMat);
  core.position.set(-1.46, 0.18, 0);
  torso.add(core);
  // Twin exhaust stacks
  torso.add(box(0.4, 1.15, 0.4, dark, 0.95, 1.7, -0.74));
  torso.add(box(0.4, 1.15, 0.4, dark, 0.95, 1.7, 0.74));
  // Heavy shoulder missile pod (visually shakes/explodes on milestone)
  torso.add(box(1.1, 0.85, 1.1, dark, -0.5, 1.75, 0.65));
  // Heavy arm cannons
  torso.add(box(2.0, 0.58, 0.58, dark, -1.96, -0.1, 0.88));
  torso.add(box(2.0, 0.58, 0.58, dark, -1.96, -0.1, -0.88));
  root.add(torso);

  return {
    root,
    muzzleOffset: new THREE.Vector3(-2.7, 2.5, 0),
    materials: mats,
    animate: (_dt, _state, _facing, time, phase2) => {
      torso.position.y = 2.6 + Math.sin(time * (phase2 ? 6.4 : 2.6)) * 0.12;
      coreMat.color.setHex(phase2 ? 0xffd54f : 0xff5a28);
      if (phase2) {
        hull.color.setHex(0x8c3a32);
      }
    },
  };
}
