import * as THREE from 'three';
import { EnemyType } from '../types';

export interface EnemyRig {
  root: THREE.Group;
  muzzleOffset: THREE.Vector3;
  materials: THREE.MeshStandardMaterial[];
  animate: (dt: number, state: 'patrol' | 'aim' | 'shoot' | 'reload' | 'cover' | 'hurt', facing: number, time: number, phase2?: boolean) => void;
}

function makeMat(list: THREE.MeshStandardMaterial[], color: number, rough = 0.65, metal = 0.2): THREE.MeshStandardMaterial {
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
    const scale = isHeavy ? 1.18 : 1.0;
    const body = new THREE.Group();
    body.scale.setScalar(scale);
    root.add(body);

    const armor = makeMat(mats, isHeavy ? 0x453532 : 0x2f3538, 0.68, 0.25);
    const gear = makeMat(mats, 0x1b1e20, 0.6, 0.45);
    const gunMat = makeMat(mats, 0x222629, 0.4, 0.78);
    const visor = new THREE.MeshBasicMaterial({ color: isHeavy ? 0xff7b26 : 0xff3b30 });

    const leftLeg = new THREE.Group();
    leftLeg.position.set(0, 0.9, -0.14);
    leftLeg.add(box(0.22, 0.75, 0.2, armor, 0, -0.38, 0));
    leftLeg.add(box(0.3, 0.16, 0.2, gear, 0.05, -0.82, 0));
    const rightLeg = new THREE.Group();
    rightLeg.position.set(0, 0.9, 0.14);
    rightLeg.add(box(0.22, 0.75, 0.2, armor, 0, -0.38, 0));
    rightLeg.add(box(0.3, 0.16, 0.2, gear, 0.05, -0.82, 0));
    body.add(leftLeg, rightLeg);

    body.add(box(0.38, 0.62, 0.48, armor, 0, 1.24, 0));
    body.add(box(0.42, 0.44, 0.52, gear, 0.02, 1.28, 0));
    // Helmet + glowing visor
    body.add(box(0.32, 0.3, 0.32, gear, 0, 1.7, 0));
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.22), visor);
    v.position.set(0.16, 1.7, 0);
    body.add(v);
    // Rifle
    const gun = box(0.75, 0.13, 0.09, gunMat, 0.42, 1.32, 0.18);
    body.add(gun);

    return {
      root,
      muzzleOffset: new THREE.Vector3(0.85 * scale, 1.32 * scale, 0),
      materials: mats,
      animate: (dt, state, facing, time) => {
        root.scale.x = facing >= 0 ? 1 : -1;
        const speed = state === 'patrol' ? 9 : 0;
        const swing = speed ? Math.sin(time * speed) * 0.6 : 0;
        leftLeg.rotation.z = swing;
        rightLeg.rotation.z = -swing;
        body.position.y = state === 'cover' ? -0.32 : 0;
        gun.rotation.z = state === 'reload' ? -0.6 : 0;
        body.rotation.z = state === 'hurt' ? 0.18 : 0;
      },
    };
  }

  if (type === 'robot') {
    const steel = makeMat(mats, 0x5c6b75, 0.42, 0.72);
    const dark = makeMat(mats, 0x262d33, 0.52, 0.65);
    const hazard = makeMat(mats, 0xe0a92b, 0.55, 0.2);
    const eye = new THREE.MeshBasicMaterial({ color: 0xff3b30 });

    const leftLeg = box(0.34, 1.05, 0.3, dark, 0, 0.52, -0.32);
    const rightLeg = box(0.34, 1.05, 0.3, dark, 0, 0.52, 0.32);
    const torso = new THREE.Group();
    torso.position.set(0, 1.5, 0);
    torso.add(box(0.86, 0.92, 0.98, steel));
    torso.add(box(0.9, 0.16, 1.02, hazard, 0, -0.22, 0));
    const eyeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.52), eye);
    eyeMesh.position.set(0.42, 0.18, 0);
    torso.add(eyeMesh);
    torso.add(box(0.92, 0.22, 0.22, dark, 0.68, -0.05, 0.42));
    root.add(leftLeg, rightLeg, torso);

    return {
      root,
      muzzleOffset: new THREE.Vector3(1.15, 1.45, 0),
      materials: mats,
      animate: (_dt, state, facing, time) => {
        root.scale.x = facing >= 0 ? 1 : -1;
        torso.position.y = 1.5 + Math.abs(Math.sin(time * (state === 'patrol' ? 5 : 2))) * 0.08;
        leftLeg.rotation.z = state === 'patrol' ? Math.sin(time * 5) * 0.35 : 0;
        rightLeg.rotation.z = state === 'patrol' ? -Math.sin(time * 5) * 0.35 : 0;
      },
    };
  }

  if (type === 'helicopter') {
    const hull = makeMat(mats, 0x3b4a38, 0.55, 0.35);
    const dark = makeMat(mats, 0x202528, 0.45, 0.72);
    const glass = makeMat(mats, 0x285f78, 0.15, 0.85);
    root.add(box(2.8, 0.92, 1.15, hull, 0, 0, 0));
    root.add(box(1.1, 0.52, 0.95, glass, 0.95, 0.1, 0));
    root.add(box(2.1, 0.26, 0.24, hull, -2.1, 0.12, 0));
    root.add(box(0.28, 0.72, 0.18, dark, -3.05, 0.35, 0));
    // Landing skids
    root.add(box(2.2, 0.1, 0.1, dark, 0.1, -0.78, -0.52));
    root.add(box(2.2, 0.1, 0.1, dark, 0.1, -0.78, 0.52));
    // Spinning main rotor
    const rotor = new THREE.Group();
    rotor.position.set(0, 0.68, 0);
    rotor.add(box(5.4, 0.06, 0.22, dark));
    rotor.add(box(0.22, 0.06, 5.4, dark));
    root.add(rotor);

    return {
      root,
      muzzleOffset: new THREE.Vector3(1.4, -0.35, 0),
      materials: mats,
      animate: (dt, _state, facing) => {
        root.scale.x = facing >= 0 ? 1 : -1;
        rotor.rotation.y += dt * 24;
      },
    };
  }

  // Giant Mechanical Boss: IRON COLOSSUS
  const hull = makeMat(mats, 0x4b575f, 0.45, 0.72);
  const dark = makeMat(mats, 0x20262b, 0.5, 0.78);
  const hazard = makeMat(mats, 0xe8ad24, 0.55, 0.22);
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xff5a28 });

  // Heavy tracked legs
  root.add(box(3.4, 1.05, 2.2, dark, 0, 0.55, 0));
  for (const wx of [-1.2, -0.4, 0.4, 1.2]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 2.35, 12), hull);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(wx, 0.46, 0);
    root.add(wheel);
  }
  const torso = new THREE.Group();
  torso.position.set(0, 2.55, 0);
  torso.add(box(3.0, 2.6, 2.3, hull));
  torso.add(box(3.15, 0.34, 2.42, hazard, 0, 0.92, 0));
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.58, 1.2), coreMat);
  core.position.set(-1.42, 0.18, 0);
  torso.add(core);
  // Twin exhaust stacks
  torso.add(box(0.38, 1.1, 0.38, dark, 0.9, 1.65, -0.7));
  torso.add(box(0.38, 1.1, 0.38, dark, 0.9, 1.65, 0.7));
  // Heavy arm cannon (left-facing)
  torso.add(box(1.9, 0.55, 0.55, dark, -1.9, -0.1, 0.85));
  torso.add(box(1.9, 0.55, 0.55, dark, -1.9, -0.1, -0.85));
  root.add(torso);

  return {
    root,
    muzzleOffset: new THREE.Vector3(-2.6, 2.45, 0),
    materials: mats,
    animate: (_dt, _state, _facing, time, phase2) => {
      torso.position.y = 2.55 + Math.sin(time * (phase2 ? 6 : 2.5)) * 0.1;
      coreMat.color.setHex(phase2 ? 0xffd147 : 0xff5a28);
      if (phase2) {
        hull.color.setHex(0x6e2e2a);
      }
    },
  };
}
