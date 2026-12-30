import * as THREE from 'three';
import { getTextures } from '../textures';
import { EnemyType } from '../types';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface EnemyRig {
  root: THREE.Group;
  muzzleOffset: THREE.Vector3;
  materials: THREE.MeshStandardMaterial[];
  podGroup?: THREE.Group; // Destructible shoulder pod for Iron Colossus
  animate: (
    dt: number,
    state: 'patrol' | 'aim' | 'shoot' | 'reload' | 'cover' | 'hurt' | 'death',
    facing: number,
    time: number,
    phase2?: boolean
  ) => void;
}

function makeMat(
  list: THREE.MeshStandardMaterial[],
  opts: THREE.MeshStandardMaterialParameters
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial(opts);
  list.push(m);
  return m;
}

function mesh(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const obj = new THREE.Mesh(geo, m);
  obj.position.set(x, y, z);
  obj.castShadow = true;
  obj.receiveShadow = true;
  return obj;
}

export function createEnemyRig(type: EnemyType, gltf?: GLTF | null): EnemyRig {
  // Prefer supplied, rigged GLB assets for humanoid enemies. The procedural
  // rigs below remain the guaranteed fallback when an asset is absent.
  if (gltf && (type === 'soldier' || type === 'heavy' || type === 'robot')) {
    const root = new THREE.Group();
    const model = cloneSkeleton(gltf.scene);
    model.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (Array.isArray(obj.material)) obj.material.forEach((m) => { if (m instanceof THREE.MeshStandardMaterial) m.roughness = Math.max(0.35, m.roughness); });
        else if (obj.material instanceof THREE.MeshStandardMaterial) obj.material.roughness = Math.max(0.35, obj.material.roughness);
      }
    });
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const targetHeight = type === 'robot' ? 2.9 : type === 'heavy' ? 2.15 : 1.85;
    const scale = targetHeight / Math.max(0.001, size.y);
    model.scale.setScalar(scale);
    const scaledBounds = new THREE.Box3().setFromObject(model);
    model.position.y -= scaledBounds.min.y;
    root.add(model);
    const mixer = new THREE.AnimationMixer(model);
    const clips = gltf.animations || [];
    const findClip = (...terms: string[]) => clips.find((clip) => terms.some((term) => clip.name.toLowerCase().includes(term)));
    const actions = new Map<string, THREE.AnimationAction>();
    const aliases: Record<string, string[]> = { patrol: ['run', 'walk', 'move'], aim: ['aim', 'idle', 'stand'], shoot: ['shoot', 'fire', 'attack'], reload: ['reload'], cover: ['crouch', 'cover'], hurt: ['hit', 'hurt', 'damage'], death: ['death', 'die'] };
    for (const [state, terms] of Object.entries(aliases)) {
      const clip = findClip(...terms);
      if (clip) actions.set(state, mixer.clipAction(clip));
    }
    let active: THREE.AnimationAction | undefined;
    return {
      root, muzzleOffset: new THREE.Vector3(0.9, targetHeight * 0.72, 0), materials: [],
      animate: (dt, state, facing, _time) => {
        root.scale.x = Math.abs(root.scale.x) * (facing >= 0 ? 1 : -1);
        mixer.update(Math.min(dt, 0.05));
        const key = actions.has(state) ? state : state === 'patrol' ? 'aim' : 'aim';
        const next = actions.get(key) || actions.get('aim') || actions.values().next().value;
        if (next && next !== active) {
          next.reset().fadeIn(0.16).play();
          active?.fadeOut(0.16);
          active = next;
        }
      },
    };
  }
  const tex = getTextures();
  const root = new THREE.Group();
  const mats: THREE.MeshStandardMaterial[] = [];

  if (type === 'soldier' || type === 'heavy') {
    const isHeavy = type === 'heavy';
    const scale = isHeavy ? 1.24 : 1.04;
    const body = new THREE.Group();
    body.scale.setScalar(scale);
    root.add(body);

    const uniform = makeMat(mats, {
      map: isHeavy ? tex.camoHeavy : tex.camoDark,
      roughness: 0.78,
      metalness: 0.1,
    });
    const armor = makeMat(mats, {
      map: isHeavy ? tex.metalBrushed : tex.vestNylon,
      color: isHeavy ? 0xaa6954 : 0x7c8a92,
      roughness: 0.48,
      metalness: isHeavy ? 0.55 : 0.3,
    });
    const gear = makeMat(mats, { color: 0x262a2d, roughness: 0.56, metalness: 0.42 });
    const accent = makeMat(mats, {
      color: isHeavy ? 0xf0a629 : 0xc94236,
      roughness: 0.45,
      metalness: 0.25,
    });
    const gunMat = makeMat(mats, { map: tex.metalDark, roughness: 0.35, metalness: 0.85 });
    const gunSteel = makeMat(mats, { map: tex.metalBrushed, roughness: 0.3, metalness: 0.9 });
    const visor = new THREE.MeshBasicMaterial({ color: isHeavy ? 0xffa62b : 0xff4238 });

    // Articulated legs (hip -> thigh -> knee pad -> shin -> boot)
    const leftHip = new THREE.Group();
    const leftKnee = new THREE.Group();
    const rightHip = new THREE.Group();
    const rightKnee = new THREE.Group();

    const buildLeg = (hip: THREE.Group, knee: THREE.Group, zOff: number) => {
      hip.position.set(0, 0.9, zOff);
      hip.add(mesh(new THREE.CapsuleGeometry(0.1, 0.26, 5, 8), uniform, 0, -0.22, 0));
      knee.position.set(0, -0.42, 0);
      knee.add(mesh(new THREE.SphereGeometry(0.085, 8, 8), armor, 0.06, 0, 0));
      knee.add(mesh(new THREE.CapsuleGeometry(0.085, 0.25, 5, 8), uniform, 0, -0.2, 0));
      const foot = mesh(new THREE.CapsuleGeometry(0.075, 0.16, 5, 8), gear, 0.07, -0.4, 0);
      foot.rotation.z = Math.PI / 2;
      knee.add(foot);
      hip.add(knee);
      body.add(hip);
    };

    buildLeg(leftHip, leftKnee, -0.14);
    buildLeg(rightHip, rightKnee, 0.14);

    // Pelvis + utility belt
    const pelvis = mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.22, 10), uniform, 0, 0.94, 0);
    pelvis.scale.set(0.88, 1, 1.25);
    body.add(pelvis);
    body.add(mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.09, 10), gear, 0, 0.96, 0));

    // Torso pivot
    const torso = new THREE.Group();
    torso.position.set(0, 1.02, 0);
    body.add(torso);

    const chest = mesh(new THREE.CylinderGeometry(0.25, 0.18, 0.54, 12), uniform, 0, 0.27, 0);
    chest.scale.set(0.86, 1, 1.2);
    torso.add(chest);

    // Ballistic vest + pauldrons + faction shoulder stripe
    const vest = mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.42, 10), armor, 0.02, 0.29, 0);
    vest.scale.set(0.9, 1, 1.18);
    torso.add(vest);
    for (const zp of [-0.28, 0.28]) {
      torso.add(mesh(new THREE.SphereGeometry(0.13, 10, 8), armor, 0, 0.48, zp));
      torso.add(mesh(new THREE.BoxGeometry(0.18, 0.06, 0.12), accent, 0.02, 0.52, zp));
    }
    // Front ammo pouches
    for (const zp of [-0.12, 0, 0.12]) {
      torso.add(mesh(new THREE.BoxGeometry(0.08, 0.14, 0.09), gear, 0.24, 0.18, zp));
    }
    // Backpack (Heavy gets twin ammo drums & tall collar)
    torso.add(mesh(new THREE.BoxGeometry(0.24, 0.42, 0.36), gear, -0.27, 0.29, 0));
    if (isHeavy) {
      const collar = mesh(new THREE.CylinderGeometry(0.21, 0.25, 0.18, 10), armor, 0, 0.56, 0);
      torso.add(collar);
      torso.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.36, 10), accent, -0.36, 0.34, -0.14));
      torso.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.36, 10), accent, -0.36, 0.34, 0.14));
    }

    // Sculpted ballistic helmet + glowing visor
    const head = new THREE.Group();
    head.position.set(0.02, 0.68, 0);
    torso.add(head);
    head.add(mesh(new THREE.SphereGeometry(0.145, 12, 10), gear, 0, 0.02, 0));
    const helm = mesh(new THREE.SphereGeometry(0.175, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), armor, -0.01, 0.04, 0);
    helm.scale.set(1.12, 1.0, 1.04);
    head.add(helm);
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.085, 0.22), visor);
    v.position.set(0.145, 0.03, 0);
    head.add(v);

    // Arms + Detailed weapon (AK carbine or heavy rotary LMG)
    const gunPivot = new THREE.Group();
    gunPivot.position.set(0.06, 0.4, 0.0);
    torso.add(gunPivot);

    const rArm = mesh(new THREE.CapsuleGeometry(0.068, 0.3, 5, 8), uniform, 0.18, -0.04, 0.22);
    rArm.rotation.z = Math.PI / 2 - 0.15;
    const lArm = mesh(new THREE.CapsuleGeometry(0.068, 0.36, 5, 8), uniform, 0.26, -0.05, -0.12);
    lArm.rotation.z = Math.PI / 2 - 0.15;
    gunPivot.add(rArm, lArm);

    const gun = new THREE.Group();
    gun.position.set(0.24, -0.02, 0.08);
    if (isHeavy) {
      // Heavy LMG with cooling shroud & drum magazine
      gun.add(mesh(new THREE.BoxGeometry(0.56, 0.14, 0.12), gunMat, 0.2, 0.01, 0));
      const brl = mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.56, 10), gunSteel, 0.68, 0.02, 0);
      brl.rotation.z = Math.PI / 2;
      gun.add(brl);
      const drum = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 10), gear, 0.28, -0.11, 0);
      drum.rotation.x = Math.PI / 2;
      gun.add(drum);
      gun.add(mesh(new THREE.BoxGeometry(0.18, 0.1, 0.07), gear, -0.12, -0.02, 0));
    } else {
      // Tactical AK-style rifle
      gun.add(mesh(new THREE.BoxGeometry(0.42, 0.1, 0.075), gunMat, 0.18, 0.01, 0));
      const brl = mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.42, 8), gunSteel, 0.58, 0.015, 0);
      brl.rotation.z = Math.PI / 2;
      gun.add(brl);
      const mag = mesh(new THREE.BoxGeometry(0.07, 0.18, 0.048), accent, 0.28, -0.11, 0);
      mag.rotation.z = 0.28;
      gun.add(mag);
      gun.add(mesh(new THREE.BoxGeometry(0.2, 0.095, 0.06), gear, -0.1, -0.02, 0));
    }
    gunPivot.add(gun);

    let deathTilt = 0;

    return {
      root,
      muzzleOffset: new THREE.Vector3((isHeavy ? 1.05 : 0.95) * scale, 1.42 * scale, 0),
      materials: mats,
      animate: (dt, state, facing, time) => {
        root.scale.x = facing >= 0 ? 1 : -1;
        if (state === 'death') {
          deathTilt = Math.min(1, deathTilt + dt * 3.8);
          body.rotation.z = -deathTilt * Math.PI * 0.48;
          body.position.y = -0.35 * deathTilt;
          return;
        }
        deathTilt = 0;
        const walking = state === 'patrol';
        const swing = walking ? Math.sin(time * 8.5) * 0.55 : 0;
        leftHip.rotation.z = swing;
        rightHip.rotation.z = -swing;
        leftKnee.rotation.z = walking ? Math.min(0, -Math.cos(time * 8.5) * 0.45 - 0.1) : state === 'cover' ? -1.1 : 0;
        rightKnee.rotation.z = walking ? Math.min(0, Math.cos(time * 8.5) * 0.45 - 0.1) : state === 'cover' ? -0.9 : 0;
        if (state === 'cover') {
          leftHip.rotation.z = 0.7;
          rightHip.rotation.z = -0.45;
          body.position.y = -0.34;
        } else {
          body.position.y = walking ? Math.abs(Math.cos(time * 8.5)) * 0.05 : 0;
        }
        gunPivot.rotation.z = state === 'reload' ? -0.58 : state === 'shoot' ? 0.08 : 0;
        torso.rotation.z = state === 'hurt' ? 0.24 : 0;
      },
    };
  }

  if (type === 'robot') {
    const steel = makeMat(mats, { map: tex.metalBrushed, color: 0xaabac4, roughness: 0.34, metalness: 0.8 });
    const dark = makeMat(mats, { map: tex.metalDark, roughness: 0.44, metalness: 0.75 });
    const hazard = makeMat(mats, { map: tex.hazardStripe, roughness: 0.5, metalness: 0.25 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const plasmaMat = new THREE.MeshBasicMaterial({ color: 0x2de2ff });

    const leftLeg = new THREE.Group();
    const rightLeg = new THREE.Group();
    for (const [leg, zOff] of [[leftLeg, -0.4], [rightLeg, 0.4]] as const) {
      leg.position.set(0, 1.15, zOff);
      // Reverse-joint hydraulic leg
      const thigh = mesh(new THREE.BoxGeometry(0.32, 0.56, 0.28), steel, -0.1, -0.25, 0);
      thigh.rotation.z = -0.25;
      leg.add(thigh);
      // Knee joint cylinder
      const joint = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.34, 12), dark, -0.18, -0.52, 0);
      joint.rotation.x = Math.PI / 2;
      leg.add(joint);
      // Lower piston strut
      const shin = mesh(new THREE.BoxGeometry(0.24, 0.62, 0.22), dark, 0.02, -0.82, 0);
      shin.rotation.z = 0.22;
      leg.add(shin);
      // Wide armored footpad
      leg.add(mesh(new THREE.BoxGeometry(0.68, 0.16, 0.4), steel, 0.08, -1.07, 0));
      root.add(leg);
    }

    const torso = new THREE.Group();
    torso.position.set(0, 1.55, 0);
    // Chamfered armored hull
    torso.add(mesh(new THREE.CylinderGeometry(0.68, 0.56, 0.96, 8), steel, 0, 0.08, 0));
    torso.add(mesh(new THREE.BoxGeometry(0.98, 0.2, 1.1), hazard, 0, -0.2, 0));
    // Armored pauldrons
    for (const zp of [-0.66, 0.66]) {
      torso.add(mesh(new THREE.BoxGeometry(0.68, 0.38, 0.28), steel, 0, 0.36, zp));
    }
    // Glowing sensor eye array
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.54), eyeMat);
    eye.position.set(0.56, 0.22, 0);
    torso.add(eye);
    // Shoulder missile rack
    torso.add(mesh(new THREE.BoxGeometry(0.5, 0.32, 0.34), dark, -0.1, 0.72, -0.45));
    // Heavy plasma/laser cannon arm
    const cannon = new THREE.Group();
    cannon.position.set(0.22, -0.05, 0.56);
    cannon.add(mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.05, 10), dark, 0.48, 0, 0)).rotation.z = Math.PI / 2;
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.42, 10), plasmaMat);
    coil.rotation.z = Math.PI / 2;
    coil.position.set(0.66, 0, 0);
    cannon.add(coil);
    torso.add(cannon);
    root.add(torso);

    let deathTilt = 0;

    return {
      root,
      muzzleOffset: new THREE.Vector3(1.25, 1.5, 0),
      materials: mats,
      animate: (dt, state, facing, time) => {
        root.scale.x = facing >= 0 ? 1 : -1;
        if (state === 'death') {
          deathTilt = Math.min(1, deathTilt + dt * 2.8);
          root.rotation.z = -deathTilt * 0.85;
          torso.position.y = 1.55 - deathTilt * 0.5;
          return;
        }
        deathTilt = 0;
        const speed = state === 'patrol' ? 5.2 : 2.1;
        torso.position.y = 1.55 + Math.abs(Math.sin(time * speed)) * 0.08;
        leftLeg.rotation.z = state === 'patrol' ? Math.sin(time * 5.2) * 0.32 : 0;
        rightLeg.rotation.z = state === 'patrol' ? -Math.sin(time * 5.2) * 0.32 : 0;
      },
    };
  }

  if (type === 'helicopter') {
    const hull = makeMat(mats, { map: tex.camoOlive, color: 0x728a6c, roughness: 0.46, metalness: 0.42 });
    const dark = makeMat(mats, { map: tex.metalDark, roughness: 0.42, metalness: 0.78 });
    const glass = makeMat(mats, { color: 0x4caed1, roughness: 0.12, metalness: 0.92 });
    const accent = makeMat(mats, { map: tex.hazardStripe, roughness: 0.5, metalness: 0.25 });

    // Sculpted aerodynamic fuselage
    const fuselage = mesh(new THREE.CapsuleGeometry(0.56, 2.0, 8, 12), hull, 0, 0, 0);
    fuselage.rotation.z = Math.PI / 2;
    fuselage.scale.set(0.86, 1, 1.05);
    root.add(fuselage);

    // Tinted cockpit canopy dome
    const canopy = mesh(new THREE.SphereGeometry(0.58, 12, 10), glass, 1.0, 0.16, 0);
    canopy.scale.set(1.25, 0.72, 0.86);
    root.add(canopy);

    // Tapered tail boom & stabilizer fin
    const boom = mesh(new THREE.CylinderGeometry(0.14, 0.26, 2.4, 10), hull, -2.15, 0.14, 0);
    boom.rotation.z = Math.PI / 2 - 0.06;
    root.add(boom);
    root.add(mesh(new THREE.BoxGeometry(0.45, 0.88, 0.14), accent, -3.28, 0.44, 0));

    // Stub wings + dual rocket pods
    root.add(mesh(new THREE.BoxGeometry(0.75, 0.12, 2.35), hull, 0.25, -0.1, 0));
    for (const zp of [-0.96, 0.96]) {
      const pod = mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.92, 10), dark, 0.38, -0.28, zp);
      pod.rotation.z = Math.PI / 2;
      root.add(pod);
    }

    // Chin autocannon turret
    const turret = mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.95, 8), dark, 1.4, -0.45, 0);
    turret.rotation.z = Math.PI / 2 + 0.18;
    root.add(turret);

    // Landing skids
    for (const zs of [-0.56, 0.56]) {
      const skid = mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), dark, 0.1, -0.82, zs);
      skid.rotation.z = Math.PI / 2;
      root.add(skid);
      root.add(mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), dark, -0.4, -0.6, zs));
      root.add(mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), dark, 0.6, -0.6, zs));
    }

    // Spinning main rotor & tail rotor
    const rotorHub = new THREE.Group();
    rotorHub.position.set(0, 0.68, 0);
    rotorHub.add(mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.26, 10), dark, 0, -0.06, 0));
    rotorHub.add(mesh(new THREE.BoxGeometry(6.2, 0.045, 0.26), dark));
    rotorHub.add(mesh(new THREE.BoxGeometry(0.26, 0.045, 6.2), dark));
    root.add(rotorHub);

    const tailRotor = new THREE.Group();
    tailRotor.position.set(-3.32, 0.52, 0.18);
    tailRotor.add(mesh(new THREE.BoxGeometry(0.95, 0.06, 0.04), accent));
    tailRotor.add(mesh(new THREE.BoxGeometry(0.06, 0.95, 0.04), accent));
    root.add(tailRotor);

    // Blinking anti-collision beacon
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3b2f })
    );
    beacon.position.set(-3.28, 0.92, 0);
    root.add(beacon);

    return {
      root,
      muzzleOffset: new THREE.Vector3(1.65, -0.48, 0),
      materials: mats,
      animate: (dt, _state, facing, time) => {
        root.scale.x = facing >= 0 ? 1 : -1;
        rotorHub.rotation.y += dt * 28;
        tailRotor.rotation.z += dt * 36;
        beacon.visible = Math.floor(time * 4) % 2 === 0;
      },
    };
  }

  // =========================================================================
  // GIANT MECHANICAL BOSS: IRON COLOSSUS (~5.2m Bipedal Heavy War Machine)
  // =========================================================================
  const hull = makeMat(mats, { map: tex.metalBrushed, color: 0x8ea0ab, roughness: 0.36, metalness: 0.78 });
  const dark = makeMat(mats, { map: tex.metalDark, roughness: 0.42, metalness: 0.84 });
  const hazard = makeMat(mats, { map: tex.hazardStripe, roughness: 0.5, metalness: 0.25 });
  const gunSteel = makeMat(mats, { color: 0x525d66, roughness: 0.28, metalness: 0.92 });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xff5a28 });
  const visorMat = new THREE.MeshBasicMaterial({ color: 0xff3b2f });

  // Articulated Twin Heavy Mechanical Legs
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  for (const [leg, zOff] of [[leftLeg, -1.08], [rightLeg, 1.08]] as const) {
    leg.position.set(0, 2.05, zOff);
    // Armored thigh shroud
    leg.add(mesh(new THREE.BoxGeometry(0.95, 1.15, 0.72), hull, 0.1, -0.42, 0));
    // Hydraulic knee drum joint
    const knee = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.84, 14), dark, -0.08, -1.0, 0);
    knee.rotation.x = Math.PI / 2;
    leg.add(knee);
    // Knee hazard shield
    leg.add(mesh(new THREE.BoxGeometry(0.42, 0.48, 0.78), hazard, -0.46, -0.96, 0));
    // Heavy lower shin & hydraulic pistons
    leg.add(mesh(new THREE.BoxGeometry(0.76, 1.0, 0.64), dark, 0.08, -1.42, 0));
    leg.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.92, 8), gunSteel, 0.44, -1.4, 0));
    // Wide articulated armored footpad with toe claws
    leg.add(mesh(new THREE.BoxGeometry(1.65, 0.34, 0.94), hull, -0.22, -1.9, 0));
    leg.add(mesh(new THREE.BoxGeometry(0.45, 0.24, 0.3), dark, -1.06, -1.95, -0.26));
    leg.add(mesh(new THREE.BoxGeometry(0.45, 0.24, 0.3), dark, -1.06, -1.95, 0.26));
    root.add(leg);
  }

  // Heavy Armored Pelvis & Waist Turret Ring
  root.add(mesh(new THREE.BoxGeometry(2.1, 0.72, 2.2), dark, 0, 2.15, 0));
  root.add(mesh(new THREE.CylinderGeometry(1.12, 1.18, 0.32, 16), hazard, 0, 2.6, 0));

  // Upper War Machine Torso
  const torso = new THREE.Group();
  torso.position.set(0, 3.65, 0);
  root.add(torso);

  // Main chamfered armored chassis
  torso.add(mesh(new THREE.CylinderGeometry(1.75, 1.38, 1.95, 8), hull, 0, 0.1, 0));
  // Front sloping breastplate
  const breast = mesh(new THREE.BoxGeometry(0.75, 1.55, 2.2), hull, -1.2, 0.12, 0);
  breast.rotation.z = 0.14;
  torso.add(breast);
  // Hazard stripe shoulder collar
  torso.add(mesh(new THREE.BoxGeometry(2.75, 0.28, 2.8), hazard, 0, 0.98, 0));

  // Pulsing Glowing Energy Reactor Core behind armored ribs
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.28, 16), coreMat);
  core.rotation.z = Math.PI / 2;
  core.position.set(-1.58, 0.18, 0);
  torso.add(core);
  // Armored core containment ring
  const coreRing = mesh(new THREE.TorusGeometry(0.54, 0.08, 8, 16), dark, -1.58, 0.18, 0);
  coreRing.rotation.y = Math.PI / 2;
  torso.add(coreRing);

  // Head / Command Sensor Turret
  const headTurret = mesh(new THREE.BoxGeometry(1.25, 0.68, 1.18), dark, -0.35, 1.38, 0);
  torso.add(headTurret);
  const bossVisor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.88), visorMat);
  bossVisor.position.set(-0.96, 1.38, 0);
  torso.add(bossVisor);

  // Twin rear exhaust stacks
  for (const ze of [-0.88, 0.88]) {
    torso.add(mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.45, 10), dark, 1.05, 1.35, ze));
    torso.add(mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.22, 10), hazard, 1.05, 2.02, ze));
  }

  // Destructible Shoulder-Mounted Missile Pod (hides when blown off at 70% HP!)
  const podGroup = new THREE.Group();
  podGroup.position.set(-0.4, 1.55, 1.15);
  podGroup.add(mesh(new THREE.BoxGeometry(1.25, 0.86, 0.92), dark, 0, 0, 0));
  podGroup.add(mesh(new THREE.BoxGeometry(1.28, 0.18, 0.94), hazard, 0, 0.36, 0));
  // Visible red missile warhead tips
  const tipMat = new THREE.MeshBasicMaterial({ color: 0xff5a28 });
  for (const my of [-0.14, 0.14]) {
    for (const mz of [-0.2, 0.2]) {
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), tipMat);
      tip.position.set(-0.62, my, mz);
      podGroup.add(tip);
    }
  }
  torso.add(podGroup);

  // Left Shoulder Pauldron Armor
  torso.add(mesh(new THREE.BoxGeometry(1.3, 0.72, 0.78), hull, -0.1, 1.12, -1.35));

  // Right Arm: Articulated Tri-Barrel Rotary Vulcan Gatling Cannon
  const gatlingArm = new THREE.Group();
  gatlingArm.position.set(-0.2, -0.15, 1.62);
  gatlingArm.add(mesh(new THREE.BoxGeometry(1.1, 0.62, 0.62), dark, -0.35, 0, 0));
  const gatlingBarrels = new THREE.Group();
  gatlingBarrels.position.set(-1.35, -0.02, 0);
  for (let b = 0; b < 3; b++) {
    const a = (b / 3) * Math.PI * 2;
    const brl = mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.65, 8), gunSteel, -0.35, Math.cos(a) * 0.16, Math.sin(a) * 0.16);
    brl.rotation.z = Math.PI / 2;
    gatlingBarrels.add(brl);
  }
  gatlingArm.add(gatlingBarrels);
  torso.add(gatlingArm);

  // Left Arm: Heavy Siege Plasma Cannon
  const siegeArm = new THREE.Group();
  siegeArm.position.set(-0.25, -0.1, -1.62);
  siegeArm.add(mesh(new THREE.BoxGeometry(1.35, 0.68, 0.68), dark, -0.45, 0, 0));
  const sBrl = mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.55, 12), gunSteel, -1.65, 0, 0);
  sBrl.rotation.z = Math.PI / 2;
  siegeArm.add(sBrl);
  const sGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.36, 12), coreMat);
  sGlow.rotation.z = Math.PI / 2;
  sGlow.position.set(-1.95, 0, 0);
  siegeArm.add(sGlow);
  torso.add(siegeArm);

  let deathCollapse = 0;

  return {
    root,
    muzzleOffset: new THREE.Vector3(-2.75, 3.5, 0),
    materials: mats,
    podGroup,
    animate: (dt, state, _facing, time, phase2) => {
      if (state === 'death') {
        deathCollapse = Math.min(1, deathCollapse + dt * 1.4);
        torso.position.y = 3.65 - deathCollapse * 1.4;
        torso.rotation.z = deathCollapse * 0.38;
        return;
      }
      const stride = Math.sin(time * (phase2 ? 4.4 : 2.3));
      leftLeg.rotation.z = stride * 0.2;
      rightLeg.rotation.z = -stride * 0.2;
      torso.position.y = 3.65 + Math.abs(Math.cos(time * (phase2 ? 4.4 : 2.3))) * 0.14;
      gatlingBarrels.rotation.x += dt * (phase2 ? 22 : 11);

      const pulse = 0.75 + Math.sin(time * (phase2 ? 12 : 5)) * 0.25;
      coreMat.color.setHex(phase2 ? 0xffd54f : 0xff5a28).multiplyScalar(pulse);
      if (phase2) {
        hull.color.setHex(0x9e3e34);
      }
    },
  };
}
