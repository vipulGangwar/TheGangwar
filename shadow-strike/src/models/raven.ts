import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getTextures } from '../textures';
import { RavenAnimState, WeaponId } from '../types';

/**
 * Sculpted, textured 3D PBR military commando rig for RAVEN.
 * Built with anatomical proportions (capsules, tapered cylinders, bevelled armor,
 * articulated knee/hip/elbow/shoulder joints, flowing 3-segment red scarf, and
 * detailed 5-weapon arsenal attached firmly to Raven's gloved hands).
 */
export class RavenModel {
  public readonly root = new THREE.Group();
  public readonly bodyPivot = new THREE.Group();
  public readonly gunPivot = new THREE.Group();
  public readonly muzzleAnchor = new THREE.Object3D();

  // Articulated lower body
  private leftHip = new THREE.Group();
  private leftKnee = new THREE.Group();
  private rightHip = new THREE.Group();
  private rightKnee = new THREE.Group();

  // Articulated upper body
  private torsoPivot = new THREE.Group();
  private headGroup = new THREE.Group();
  private leftArm = new THREE.Group();
  private leftForearm = new THREE.Group();
  private rightArm = new THREE.Group();
  private rightForearm = new THREE.Group();

  // Dynamic 3-segment red scarf
  private scarfSegs: THREE.Mesh[] = [];

  private gunGroup = new THREE.Group();
  private gunMeshes: Record<WeaponId, THREE.Group> = {} as Record<WeaponId, THREE.Group>;
  private activeWeapon: WeaponId = 'rifle';
  private animTime = 0;
  private recoil = 0;
  private hurtFlash = 0;
  private deathBlend = 0;
  private bodyMaterials: THREE.MeshStandardMaterial[] = [];

  // Optional externally-rigged GLB character. The procedural rig remains the
  // guaranteed fallback and continues to own the weapon/muzzle attachment.
  public mixer: THREE.AnimationMixer | null = null;
  private externalRoot: THREE.Group | null = null;
  private externalActions = new Map<string, THREE.AnimationAction>();
  private activeExternalAction: THREE.AnimationAction | null = null;
  private externalReady = false;
  private lastExternalState: RavenAnimState | null = null;

  constructor() {
    this.root.add(this.bodyPivot);
    this.buildRig();
  }

  private mat(opts: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial(opts);
    this.bodyMaterials.push(m);
    return m;
  }

  private mesh(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
    const obj = new THREE.Mesh(geo, m);
    obj.position.set(x, y, z);
    obj.castShadow = true;
    obj.receiveShadow = true;
    return obj;
  }

  private buildRig(): void {
    const tex = getTextures();

    const camoMat = this.mat({ map: tex.camoOlive, roughness: 0.84, metalness: 0.06 });
    const camoDark = this.mat({
      map: tex.camoOlive,
      color: 0xb0b8a4,
      roughness: 0.88,
      metalness: 0.05,
    });
    const vestMat = this.mat({ map: tex.vestNylon, roughness: 0.72, metalness: 0.18 });
    const pouchMat = this.mat({ map: tex.vestNylon, color: 0xd0d4c2, roughness: 0.78, metalness: 0.12 });
    const gearMat = this.mat({ color: 0x242824, roughness: 0.58, metalness: 0.42 });
    const bootMat = this.mat({ color: 0x2b241e, roughness: 0.68, metalness: 0.18 });
    const skinMat = this.mat({ color: 0xc9926e, roughness: 0.72, metalness: 0.04 });
    const scarfMat = this.mat({ color: 0xcf2626, roughness: 0.76, metalness: 0.04, side: THREE.DoubleSide });
    const helmetMat = this.mat({ map: tex.camoOlive, color: 0x9aa48c, roughness: 0.55, metalness: 0.25 });
    const goggleLens = this.mat({ color: 0x2a454d, roughness: 0.14, metalness: 0.9 });
    const gunMetal = this.mat({ map: tex.metalDark, roughness: 0.36, metalness: 0.82 });
    const gunSteel = this.mat({ map: tex.metalBrushed, roughness: 0.3, metalness: 0.88 });
    const polymer = this.mat({ color: 0x26292b, roughness: 0.62, metalness: 0.15 });
    const woodMat = this.mat({ map: tex.woodPlank, roughness: 0.72, metalness: 0.06 });

    // === PELVIS ===
    const pelvis = this.mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.22, 12), camoDark, 0, 0.95, 0);
    pelvis.scale.set(0.88, 1, 1.28);
    this.bodyPivot.add(pelvis);

    // Utility combat belt + buckle + holstered sidearm
    const belt = this.mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.09, 12), gearMat, 0, 0.97, 0);
    belt.scale.set(0.9, 1, 1.28);
    this.bodyPivot.add(belt);
    this.bodyPivot.add(this.mesh(new THREE.BoxGeometry(0.06, 0.075, 0.09), gunSteel, 0.18, 0.97, 0));
    // Canteen on rear left hip
    this.bodyPivot.add(this.mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.15, 10), vestMat, -0.08, 0.92, -0.26));
    // Drop-leg pistol holster on right thigh
    this.bodyPivot.add(this.mesh(new THREE.BoxGeometry(0.12, 0.18, 0.08), gearMat, 0.02, 0.76, 0.27));

    // === ARTICULATED LEGS (Hip -> Thigh -> Knee -> Shin -> Combat Boot) ===
    const buildLeg = (hip: THREE.Group, knee: THREE.Group, zOff: number) => {
      hip.position.set(0, 0.92, zOff);

      // Muscular thigh
      const thigh = this.mesh(new THREE.CapsuleGeometry(0.098, 0.28, 6, 10), camoMat, 0, -0.22, 0);
      thigh.scale.set(1.08, 1, 0.98);
      hip.add(thigh);
      // Cargo pocket
      hip.add(this.mesh(new THREE.BoxGeometry(0.13, 0.15, 0.06), camoDark, 0, -0.22, zOff > 0 ? 0.09 : -0.09));

      // Knee pivot
      knee.position.set(0, -0.44, 0);
      // Molded tactical knee pad
      const pad = this.mesh(new THREE.SphereGeometry(0.085, 10, 8), gearMat, 0.065, 0, 0);
      pad.scale.set(0.7, 1.0, 0.85);
      knee.add(pad);
      // Lower leg / shin
      const shin = this.mesh(new THREE.CapsuleGeometry(0.082, 0.26, 6, 10), camoDark, 0, -0.2, 0);
      knee.add(shin);
      // Lace-up combat boot (shaft + foot + sole tread)
      knee.add(this.mesh(new THREE.CylinderGeometry(0.084, 0.09, 0.15, 10), bootMat, 0, -0.34, 0));
      const foot = this.mesh(new THREE.CapsuleGeometry(0.072, 0.17, 5, 10), bootMat, 0.075, -0.42, 0);
      foot.rotation.z = Math.PI / 2;
      knee.add(foot);
      const sole = this.mesh(new THREE.BoxGeometry(0.32, 0.045, 0.155), gearMat, 0.07, -0.465, 0);
      knee.add(sole);

      hip.add(knee);
      this.bodyPivot.add(hip);
    };

    buildLeg(this.leftHip, this.leftKnee, -0.135);
    buildLeg(this.rightHip, this.rightKnee, 0.135);

    // === TORSO & PLATE CARRIER ===
    this.torsoPivot.position.set(0, 1.02, 0);
    this.bodyPivot.add(this.torsoPivot);

    // Tapered muscular torso
    const chest = this.mesh(new THREE.CylinderGeometry(0.24, 0.175, 0.54, 12), camoMat, 0, 0.27, 0);
    chest.scale.set(0.84, 1, 1.18);
    this.torsoPivot.add(chest);

    // Broad shoulders
    const shoulders = this.mesh(new THREE.CapsuleGeometry(0.11, 0.44, 6, 10), camoMat, 0, 0.49, 0);
    shoulders.rotation.x = Math.PI / 2;
    this.torsoPivot.add(shoulders);

    // Plate carrier tactical vest (angled front & back armor plates)
    const vestBody = this.mesh(new THREE.CylinderGeometry(0.25, 0.21, 0.42, 10), vestMat, 0.01, 0.29, 0);
    vestBody.scale.set(0.86, 1, 1.16);
    this.torsoPivot.add(vestBody);

    // Front SAPI armor plate
    this.torsoPivot.add(this.mesh(new THREE.BoxGeometry(0.08, 0.34, 0.3), pouchMat, 0.18, 0.31, 0));
    // Shoulder straps
    for (const zs of [-0.14, 0.14]) {
      this.torsoPivot.add(this.mesh(new THREE.BoxGeometry(0.28, 0.05, 0.08), gearMat, 0, 0.53, zs));
    }
    // Triple front M4 magazine pouches
    for (const zp of [-0.13, 0, 0.13]) {
      this.torsoPivot.add(this.mesh(new THREE.BoxGeometry(0.085, 0.16, 0.1), pouchMat, 0.23, 0.18, zp));
      this.torsoPivot.add(this.mesh(new THREE.BoxGeometry(0.09, 0.03, 0.105), gearMat, 0.232, 0.23, zp));
    }
    // Tactical radio & antenna on left chest
    this.torsoPivot.add(this.mesh(new THREE.BoxGeometry(0.06, 0.12, 0.06), gearMat, 0.18, 0.42, -0.2));
    this.torsoPivot.add(this.mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 6), gearMat, 0.16, 0.58, -0.21));

    // Detailed tactical backpack with bedroll
    const pack = this.mesh(new THREE.BoxGeometry(0.21, 0.42, 0.34), vestMat, -0.25, 0.3, 0);
    this.torsoPivot.add(pack);
    this.torsoPivot.add(this.mesh(new THREE.BoxGeometry(0.09, 0.18, 0.26), pouchMat, -0.36, 0.2, 0));
    const bedroll = this.mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.34, 10), camoDark, -0.25, 0.54, 0);
    bedroll.rotation.x = Math.PI / 2;
    this.torsoPivot.add(bedroll);

    // === HEAD, BALLISTIC HELMET, GOGGLES & RED SCARF ===
    this.headGroup.position.set(0.02, 0.65, 0);
    this.torsoPivot.add(this.headGroup);

    // Neck
    this.headGroup.add(this.mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.14, 10), skinMat, -0.01, -0.04, 0));
    // Sculpted head
    const skull = this.mesh(new THREE.SphereGeometry(0.138, 12, 12), skinMat, 0.01, 0.1, 0);
    skull.scale.set(1.06, 1.14, 0.96);
    this.headGroup.add(skull);
    // Jawline / beard shadow
    const jaw = this.mesh(new THREE.BoxGeometry(0.16, 0.09, 0.19), this.mat({ color: 0x3b2c22, roughness: 0.9 }), 0.05, 0.03, 0);
    this.headGroup.add(jaw);
    // Brow + tactical sunglasses / eye band
    this.headGroup.add(this.mesh(new THREE.BoxGeometry(0.06, 0.05, 0.2), gearMat, 0.135, 0.13, 0));

    // Rounded ballistic FAST helmet
    const dome = this.mesh(
      new THREE.SphereGeometry(0.168, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      helmetMat,
      -0.01,
      0.13,
      0
    );
    dome.scale.set(1.12, 1.0, 1.02);
    this.headGroup.add(dome);
    // NVG shroud mount on helmet front
    this.headGroup.add(this.mesh(new THREE.BoxGeometry(0.055, 0.075, 0.08), gearMat, 0.155, 0.22, 0));
    // Mounted tactical goggles resting on helmet
    const goggles = this.mesh(new THREE.BoxGeometry(0.085, 0.07, 0.23), gearMat, 0.13, 0.195, 0);
    this.headGroup.add(goggles);
    this.headGroup.add(this.mesh(new THREE.BoxGeometry(0.02, 0.048, 0.19), goggleLens, 0.175, 0.195, 0));
    // Headset earcups
    for (const ze of [-0.155, 0.155]) {
      const cup = this.mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.045, 10), gearMat, -0.01, 0.1, ze);
      cup.rotation.x = Math.PI / 2;
      this.headGroup.add(cup);
    }

    // Signature Red Commando Scarf collar (wrapped torus)
    const collar = this.mesh(new THREE.TorusGeometry(0.135, 0.052, 8, 14), scarfMat, 0, -0.02, 0);
    collar.rotation.x = Math.PI / 2;
    this.headGroup.add(collar);

    // 3-segment flowing red scarf tail
    for (let i = 0; i < 3; i++) {
      const seg = this.mesh(
        new THREE.BoxGeometry(0.2 - i * 0.03, 0.055 - i * 0.008, 0.11 - i * 0.018),
        scarfMat,
        -0.16 - i * 0.16,
        -0.02 - i * 0.015,
        0.07 + i * 0.015
      );
      this.headGroup.add(seg);
      this.scarfSegs.push(seg);
    }

    // === AIM PIVOT (2-bone arms + Weapon firmly attached) ===
    this.gunPivot.position.set(0.05, 0.42, 0);
    this.torsoPivot.add(this.gunPivot);

    // Right arm (trigger arm)
    this.rightArm.position.set(0.0, 0.04, 0.23);
    const rUpper = this.mesh(new THREE.CapsuleGeometry(0.068, 0.2, 5, 8), camoMat, 0.11, -0.04, 0);
    rUpper.rotation.z = Math.PI / 2 - 0.22;
    this.rightArm.add(rUpper);
    this.rightForearm.position.set(0.22, -0.09, -0.02);
    const rFore = this.mesh(new THREE.CapsuleGeometry(0.058, 0.18, 5, 8), skinMat, 0.09, 0.03, -0.05);
    rFore.rotation.z = Math.PI / 2 + 0.22;
    this.rightForearm.add(rFore);
    this.rightForearm.add(this.mesh(new THREE.SphereGeometry(0.062, 8, 8), gearMat, 0.19, 0.05, -0.1)); // glove
    this.rightArm.add(this.rightForearm);

    // Left arm (support foregrip arm)
    this.leftArm.position.set(0.0, 0.04, -0.22);
    const lUpper = this.mesh(new THREE.CapsuleGeometry(0.068, 0.24, 5, 8), camoMat, 0.15, -0.06, 0.06);
    lUpper.rotation.z = Math.PI / 2 - 0.28;
    this.leftArm.add(lUpper);
    this.leftForearm.position.set(0.28, -0.11, 0.12);
    const lFore = this.mesh(new THREE.CapsuleGeometry(0.058, 0.22, 5, 8), skinMat, 0.12, 0.04, 0.06);
    lFore.rotation.z = Math.PI / 2 + 0.3;
    this.leftForearm.add(lFore);
    this.leftForearm.add(this.mesh(new THREE.SphereGeometry(0.062, 8, 8), gearMat, 0.25, 0.07, 0.12)); // glove
    this.leftArm.add(this.leftForearm);

    this.gunPivot.add(this.rightArm, this.leftArm);

    // === DETAILED 3D WEAPON ARSENAL ===
    this.gunGroup.position.set(0.22, -0.01, 0.09);
    this.gunPivot.add(this.gunGroup);

    const buildM4 = (): THREE.Group => {
      const g = new THREE.Group();
      // Collapsible buttstock + buffer tube
      g.add(this.mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 8), gunSteel, -0.14, 0.01, 0)).rotation.z = Math.PI / 2;
      g.add(this.mesh(new THREE.BoxGeometry(0.14, 0.13, 0.055), polymer, -0.22, -0.02, 0));
      // Receiver + upper rail
      g.add(this.mesh(new THREE.BoxGeometry(0.36, 0.105, 0.068), gunMetal, 0.14, 0.01, 0));
      g.add(this.mesh(new THREE.BoxGeometry(0.56, 0.026, 0.048), gunSteel, 0.28, 0.068, 0));
      // Quad-rail handguard
      const hg = this.mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.3, 8), polymer, 0.44, 0.01, 0);
      hg.rotation.z = Math.PI / 2;
      g.add(hg);
      // Free-float barrel + suppressor/flash hider
      const brl = this.mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.36, 8), gunSteel, 0.72, 0.012, 0);
      brl.rotation.z = Math.PI / 2;
      g.add(brl);
      const fh = this.mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.1, 8), gunMetal, 0.88, 0.012, 0);
      fh.rotation.z = Math.PI / 2;
      g.add(fh);
      // Curved 30-rd STANAG magazine
      const mag = this.mesh(new THREE.BoxGeometry(0.075, 0.2, 0.048), polymer, 0.26, -0.12, 0);
      mag.rotation.z = 0.22;
      g.add(mag);
      // Pistol grip & angled foregrip
      const grip = this.mesh(new THREE.BoxGeometry(0.06, 0.14, 0.045), polymer, 0.05, -0.09, 0);
      grip.rotation.z = -0.32;
      g.add(grip);
      g.add(this.mesh(new THREE.BoxGeometry(0.045, 0.1, 0.04), polymer, 0.48, -0.07, 0));
      // Holographic red-dot sight
      g.add(this.mesh(new THREE.BoxGeometry(0.11, 0.065, 0.052), polymer, 0.16, 0.105, 0));
      const dotLens = new THREE.Mesh(
        new THREE.BoxGeometry(0.015, 0.04, 0.036),
        new THREE.MeshBasicMaterial({ color: 0xff3b30 })
      );
      dotLens.position.set(0.21, 0.108, 0);
      g.add(dotLens);
      return g;
    };

    const buildM1014 = (): THREE.Group => {
      const g = new THREE.Group();
      g.add(this.mesh(new THREE.BoxGeometry(0.26, 0.11, 0.065), woodMat, -0.14, -0.02, 0)).rotation.z = 0.12;
      g.add(this.mesh(new THREE.BoxGeometry(0.42, 0.11, 0.08), gunMetal, 0.18, 0.01, 0));
      const brl = this.mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.56, 10), gunSteel, 0.62, 0.025, 0);
      brl.rotation.z = Math.PI / 2;
      g.add(brl);
      const tube = this.mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.48, 10), gunMetal, 0.58, -0.032, 0);
      tube.rotation.z = Math.PI / 2;
      g.add(tube);
      const pump = this.mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 10), woodMat, 0.46, -0.035, 0);
      pump.rotation.z = Math.PI / 2;
      g.add(pump);
      return g;
    };

    const buildM24 = (): THREE.Group => {
      const g = new THREE.Group();
      g.add(this.mesh(new THREE.BoxGeometry(0.68, 0.095, 0.07), camoDark, 0.12, -0.01, 0));
      const brl = this.mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.78, 10), gunSteel, 0.76, 0.02, 0);
      brl.rotation.z = Math.PI / 2;
      g.add(brl);
      const brake = this.mesh(new THREE.BoxGeometry(0.08, 0.055, 0.055), gunMetal, 1.15, 0.02, 0);
      g.add(brake);
      const scope = this.mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.34, 10), polymer, 0.24, 0.1, 0);
      scope.rotation.z = Math.PI / 2;
      g.add(scope);
      // Folded bipod legs
      const bipod = this.mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), gunMetal, 0.62, -0.07, 0);
      bipod.rotation.z = Math.PI / 2 + 0.15;
      g.add(bipod);
      return g;
    };

    const buildRPG = (): THREE.Group => {
      const g = new THREE.Group();
      const tube = this.mesh(new THREE.CylinderGeometry(0.078, 0.078, 1.05, 12), camoDark, 0.28, 0.08, 0);
      tube.rotation.z = Math.PI / 2;
      g.add(tube);
      const heatShield = this.mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.42, 12), woodMat, 0.22, 0.08, 0);
      heatShield.rotation.z = Math.PI / 2;
      g.add(heatShield);
      const exhaust = this.mesh(new THREE.ConeGeometry(0.11, 0.22, 12, 1, true), gunMetal, -0.28, 0.08, 0);
      exhaust.rotation.z = -Math.PI / 2;
      g.add(exhaust);
      const warhead = this.mesh(
        new THREE.ConeGeometry(0.11, 0.3, 12),
        this.mat({ color: 0xc93b24, roughness: 0.45, metalness: 0.35 }),
        0.92,
        0.08,
        0
      );
      warhead.rotation.z = -Math.PI / 2;
      g.add(warhead);
      g.add(this.mesh(new THREE.BoxGeometry(0.06, 0.15, 0.05), woodMat, 0.22, -0.04, 0));
      return g;
    };

    const buildLaser = (): THREE.Group => {
      const g = new THREE.Group();
      g.add(this.mesh(new THREE.BoxGeometry(0.68, 0.14, 0.11), gunSteel, 0.26, 0.01, 0));
      g.add(this.mesh(new THREE.BoxGeometry(0.24, 0.12, 0.09), polymer, -0.14, -0.01, 0));
      const glowMat = new THREE.MeshBasicMaterial({ color: 0x2de2ff });
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.032, 0.125), glowMat);
      railTop.position.set(0.45, 0.045, 0);
      const railBot = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.032, 0.125), glowMat);
      railBot.position.set(0.45, -0.025, 0);
      g.add(railTop, railBot);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.22, 10), glowMat);
      core.rotation.z = Math.PI / 2;
      core.position.set(0.1, 0.01, 0);
      g.add(core);
      return g;
    };

    this.gunMeshes = {
      rifle: buildM4(),
      shotgun: buildM1014(),
      sniper: buildM24(),
      rocket: buildRPG(),
      laser: buildLaser(),
    };

    (Object.keys(this.gunMeshes) as WeaponId[]).forEach((id) => {
      this.gunMeshes[id].visible = id === 'rifle';
      this.gunGroup.add(this.gunMeshes[id]);
    });

    this.muzzleAnchor.position.set(0.95, 0.015, 0);
    this.gunGroup.add(this.muzzleAnchor);
  }

  /**
   * Attach a rigged cinematic GLB while retaining the procedural weapon rig.
   * The model is normalised to the existing character's ~2.1 world-unit height.
   * Expected animation names are flexible; clips are matched by common aliases.
   * Returns false when the model is not a usable animated humanoid, allowing
   * the caller to keep the existing procedural Raven without breaking gameplay.
   */
  public attachGLB(gltf: GLTF): boolean {
    const source = gltf.scene;
    if (!source) return false;

    const model = cloneSkeleton(source) as THREE.Group;
    model.name = 'RavenExternalGLB';
    model.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        materials.forEach((material) => {
          if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial) {
            material.envMapIntensity = Math.min(material.envMapIntensity || 1, 1.25);
          }
        });
      }
    });

    // Standardise scale and ground contact without changing the game controller's coordinates.
    model.scale.setScalar(1);
    model.updateMatrixWorld(true);
    const initialBounds = new THREE.Box3().setFromObject(model);
    const size = initialBounds.getSize(new THREE.Vector3());
    if (!Number.isFinite(size.y) || size.y < 0.25) return false;
    const targetHeight = 2.12;
    model.scale.setScalar(targetHeight / size.y);
    model.updateMatrixWorld(true);
    const scaledBounds = new THREE.Box3().setFromObject(model);
    const center = scaledBounds.getCenter(new THREE.Vector3());
    model.position.x -= center.x;
    model.position.y -= scaledBounds.min.y;
    model.position.z -= center.z;

    // Most GLB humanoids face local -Z. Rotate that forward axis into the game's +X lane.
    model.rotation.y = -Math.PI / 2;
    model.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.frustumCulled = true;
      }
    });

    const clips = gltf.animations || [];
    if (clips.length === 0) return false;

    const mixer = new THREE.AnimationMixer(model);
    const aliases: Record<string, string[]> = {
      idle: ['idle', 'breath', 'stand'],
      walk: ['walk'],
      run: ['run', 'jog'],
      sprint: ['sprint', 'runfast', 'fast run'],
      jump: ['jump', 'takeoff'],
      fall: ['fall', 'airborne'],
      land: ['land', 'landing'],
      shoot: ['shoot', 'fire', 'rifle'],
      reload: ['reload'],
      grenade: ['grenade', 'throw'],
      hurt: ['hurt', 'hit', 'damage'],
      death: ['death', 'die', 'dead'],
    };
    const normalise = (value: string): string => value.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    const actions = new Map<string, THREE.AnimationAction>();
    for (const clip of clips) {
      const name = normalise(clip.name);
      for (const [state, names] of Object.entries(aliases)) {
        if (!actions.has(state) && names.some((alias) => name.includes(alias))) {
          actions.set(state, mixer.clipAction(clip));
        }
      }
    }
    if (!actions.has('idle') && clips.length > 0) actions.set('idle', mixer.clipAction(clips[0]));
    if (!actions.has('run') && actions.has('walk')) actions.set('run', actions.get('walk')!);
    if (!actions.has('sprint') && actions.has('run')) actions.set('sprint', actions.get('run')!);
    if (!actions.has('fall') && actions.has('jump')) actions.set('fall', actions.get('jump')!);
    if (!actions.has('land')) actions.set('land', actions.get('idle')!);
    if (!actions.has('shoot')) actions.set('shoot', actions.get('idle')!);
    if (!actions.has('reload')) actions.set('reload', actions.get('idle')!);
    if (!actions.has('grenade')) actions.set('grenade', actions.get('shoot')!);
    if (!actions.has('hurt')) actions.set('hurt', actions.get('idle')!);
    if (!actions.has('death')) actions.set('death', actions.get('hurt')!);

    if (this.externalRoot) {
      this.root.remove(this.externalRoot);
      this.externalRoot.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          node.geometry.dispose();
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          mats.forEach((material) => material.dispose());
        }
      });
    }

    this.externalRoot = model;
    this.mixer = mixer;
    this.externalActions = actions;
    this.activeExternalAction = null;
    this.lastExternalState = null;
    this.root.add(model);

    // Keep the existing weapon model, muzzle anchor and firing code. The external
    // character supplies the body; the procedural arms are hidden to avoid doubles.
    this.torsoPivot.remove(this.gunPivot);
    this.root.add(this.gunPivot);
    this.gunPivot.position.set(0.05, 1.43, 0);
    this.rightArm.visible = false;
    this.leftArm.visible = false;
    this.bodyPivot.visible = false;
    this.externalReady = true;
    this.playExternalState('idle', 0.12);
    return true;
  }

  private playExternalState(state: RavenAnimState, fadeSeconds: number): void {
    if (!this.externalReady) return;
    const key = this.externalActions.has(state) ? state : 'idle';
    if (this.lastExternalState === state && this.activeExternalAction) return;
    const next = this.externalActions.get(key);
    if (!next) return;
    next.reset();
    next.enabled = true;
    next.setEffectiveTimeScale(1);
    next.setEffectiveWeight(1);
    next.play();
    if (this.activeExternalAction && this.activeExternalAction !== next) {
      this.activeExternalAction.crossFadeTo(next, fadeSeconds, false);
    }
    this.activeExternalAction = next;
    this.lastExternalState = state;
  }

  public setWeapon(id: WeaponId): void {
    this.activeWeapon = id;
    (Object.keys(this.gunMeshes) as WeaponId[]).forEach((k) => {
      this.gunMeshes[k].visible = k === id;
    });
    const muzzleX: Record<WeaponId, number> = {
      rifle: 0.95,
      shotgun: 0.92,
      sniper: 1.2,
      rocket: 1.08,
      laser: 0.88,
    };
    this.muzzleAnchor.position.set(muzzleX[id], id === 'rocket' ? 0.08 : 0.015, 0);
  }

  public triggerRecoil(amount: number): void {
    this.recoil = Math.max(this.recoil, amount);
  }

  public triggerHurt(): void {
    this.hurtFlash = 0.22;
  }

  public update(
    dt: number,
    state: RavenAnimState,
    facing: number,
    aimAngleWorld: number,
    crouching: boolean
  ): void {
    if (this.externalReady) this.playExternalState(state, state === 'death' ? 0.08 : 0.16);
    if (this.mixer) this.mixer.update(dt);

    this.animTime += dt;
    this.recoil = Math.max(0, this.recoil - dt * 1.9);

    if (this.hurtFlash > 0) {
      this.hurtFlash = Math.max(0, this.hurtFlash - dt);
      const em = this.hurtFlash > 0 ? 0xcc2b20 : 0x000000;
      this.bodyMaterials.forEach((m) => m.emissive.setHex(em));
    } else {
      this.bodyMaterials.forEach((m) => m.emissive.setHex(0x000000));
    }

    // Flip horizontally to face aim/move direction
    this.root.scale.x = facing >= 0 ? 1 : -1;

    // Aim weapon pivot relative to flipped root
    const localAim = facing >= 0 ? aimAngleWorld : Math.PI - aimAngleWorld;
    const targetGunRot =
      state === 'reload'
        ? -0.52
        : state === 'grenade'
        ? 0.65
        : THREE.MathUtils.clamp(localAim, -1.15, 1.15) + this.recoil * 0.42;

    this.gunPivot.rotation.z = THREE.MathUtils.lerp(
      this.gunPivot.rotation.z,
      targetGunRot,
      Math.min(1, dt * 18)
    );
    this.gunGroup.position.x = 0.22 - this.recoil * (this.activeWeapon === 'rocket' ? 0.35 : 0.48);

    // Reload left-hand drop animation
    const reloadDip = state === 'reload' ? Math.sin(this.animTime * 9) * 0.28 - 0.35 : 0;
    this.leftForearm.rotation.z = THREE.MathUtils.lerp(this.leftForearm.rotation.z, reloadDip, Math.min(1, dt * 14));

    // Articulated hip & knee blending
    let lHip = 0;
    let rHip = 0;
    let lKnee = 0;
    let rKnee = 0;
    let bodyY = crouching ? -0.34 : 0;
    let bodyLean = 0;

    if (state === 'run' || state === 'walk' || state === 'sprint') {
      const freq = state === 'sprint' ? 16 : state === 'run' ? 12.2 : 8.5;
      const amp = state === 'sprint' ? 0.88 : state === 'run' ? 0.68 : 0.44;
      const phase = this.animTime * freq;
      lHip = Math.sin(phase) * amp;
      rHip = -lHip;
      lKnee = Math.min(0, -Math.cos(phase) * (amp * 0.9) - 0.14);
      rKnee = Math.min(0, Math.cos(phase) * (amp * 0.9) - 0.14);
      bodyY += Math.abs(Math.cos(phase)) * 0.085;
      bodyLean = state === 'sprint' ? -0.22 : -0.1;
    } else if (state === 'jump') {
      lHip = 0.58;
      lKnee = -0.78;
      rHip = -0.32;
      rKnee = -0.52;
      bodyLean = -0.08;
    } else if (state === 'fall') {
      lHip = 0.25;
      lKnee = -0.45;
      rHip = -0.2;
      rKnee = -0.25;
      bodyLean = 0.1;
    } else if (state === 'land') {
      lHip = 0.35;
      rHip = 0.35;
      lKnee = -0.68;
      rKnee = -0.68;
      bodyY -= 0.18;
      bodyLean = -0.14;
    } else if (state === 'reload') {
      bodyLean = -0.12;
      if (crouching) {
        lHip = 0.72;
        lKnee = -1.2;
        rHip = -0.45;
        rKnee = -0.8;
      }
    } else if (state === 'hurt') {
      bodyLean = 0.22;
    } else if (state === 'death') {
      this.deathBlend = Math.min(1, this.deathBlend + dt * 3.5);
      bodyLean = this.deathBlend * Math.PI * 0.48;
      bodyY = -0.55 * this.deathBlend;
    } else {
      this.deathBlend = 0;
      if (crouching) {
        lHip = 0.78;
        lKnee = -1.25;
        rHip = -0.48;
        rKnee = -0.9;
      } else {
        // Subtle tactical breathing
        bodyY += Math.sin(this.animTime * 2.8) * 0.024;
        bodyLean = this.recoil * 0.28;
      }
    }

    // Cinematic procedural secondary motion. These layers keep the fallback
    // character expressive while a production rigged GLB is being prepared.
    const locomoting = state === 'run' || state === 'walk' || state === 'sprint';
    const breathing = Math.sin(this.animTime * 2.35) * (locomoting ? 0.006 : 0.014);
    const stridePhase = this.animTime * (state === 'sprint' ? 16 : state === 'run' ? 12.2 : 8.5);
    const shoulderCounter = locomoting ? Math.sin(stridePhase + Math.PI) * 0.075 : 0;
    const aimBrace = state === 'shoot' || state === 'idle' ? -0.035 : 0;
    const hitFlinch = state === 'hurt' ? Math.sin(this.animTime * 34) * 0.08 : 0;

    const lerpK = Math.min(1, dt * 14);
    this.leftHip.rotation.z = THREE.MathUtils.lerp(this.leftHip.rotation.z, lHip, lerpK);
    this.rightHip.rotation.z = THREE.MathUtils.lerp(this.rightHip.rotation.z, rHip, lerpK);
    this.leftKnee.rotation.z = THREE.MathUtils.lerp(this.leftKnee.rotation.z, lKnee, lerpK);
    this.rightKnee.rotation.z = THREE.MathUtils.lerp(this.rightKnee.rotation.z, rKnee, lerpK);
    this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, bodyY, lerpK);
    this.torsoPivot.rotation.z = THREE.MathUtils.lerp(this.torsoPivot.rotation.z, bodyLean + hitFlinch, lerpK);
    this.torsoPivot.position.y = 1.02 + breathing + (locomoting ? Math.abs(Math.sin(stridePhase)) * 0.018 : 0);
    // Subtle counter-swing in the shoulders sells weight and stabilises the rifle.
    this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, shoulderCounter + aimBrace, lerpK);
    this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, -shoulderCounter + aimBrace - this.recoil * 0.12, lerpK);
    this.headGroup.rotation.z = THREE.MathUtils.lerp(
      this.headGroup.rotation.z,
      locomoting ? -Math.sin(stridePhase) * 0.035 : Math.sin(this.animTime * 1.7) * 0.012,
      Math.min(1, dt * 8)
    );

    // Flowing 3-segment red scarf wave
    const scarfSpeed = state === 'sprint' ? 16 : state === 'run' ? 11.5 : 5.5;
    const waveAmp = state === 'sprint' ? 0.3 : state === 'run' ? 0.22 : 0.1;
    this.scarfSegs.forEach((seg, idx) => {
      seg.rotation.z = Math.sin(this.animTime * scarfSpeed - idx * 0.9) * (waveAmp + idx * 0.06) + 0.06;
      seg.position.y = -0.02 - idx * 0.012 + Math.sin(this.animTime * scarfSpeed - idx) * 0.02;
    });
  }
}
