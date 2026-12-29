import * as THREE from 'three';
import { RavenAnimState, WeaponId } from '../types';

export class RavenModel {
  public readonly root = new THREE.Group();
  public readonly bodyPivot = new THREE.Group();
  public readonly gunPivot = new THREE.Group();
  public readonly muzzleAnchor = new THREE.Object3D();

  private leftLeg = new THREE.Group();
  private rightLeg = new THREE.Group();
  private leftArm = new THREE.Group();
  private rightArm = new THREE.Group();
  private scarfTail1 = new THREE.Mesh();
  private scarfTail2 = new THREE.Mesh();
  private gunGroup = new THREE.Group();
  private gunMeshes: Record<WeaponId, THREE.Group> = {} as Record<WeaponId, THREE.Group>;
  private animTime = 0;
  private recoil = 0;
  private hurtFlash = 0;
  private bodyMaterials: THREE.MeshStandardMaterial[] = [];

  constructor() {
    this.root.add(this.bodyPivot);
    this.buildRig();
  }

  private mat(color: number, roughness = 0.72, metalness = 0.12): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    this.bodyMaterials.push(m);
    return m;
  }

  private buildRig(): void {
    const olive = this.mat(0x4a5b3c, 0.82, 0.05);
    const oliveDark = this.mat(0x323f28, 0.86, 0.05);
    const vestMat = this.mat(0x3c4334, 0.7, 0.22);
    const gearMat = this.mat(0x232620, 0.65, 0.35);
    const skin = this.mat(0xc99672, 0.74, 0.04);
    const scarfMat = this.mat(0xc42828, 0.8, 0.04);
    const gunMetal = this.mat(0x272c30, 0.4, 0.78);
    const gunAccent = this.mat(0x5a636a, 0.35, 0.82);

    const makeBox = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };

    // Legs (articulated hip -> thigh -> knee pad -> shin -> boot)
    for (const [leg, zOff] of [[this.leftLeg, -0.14], [this.rightLeg, 0.14]] as const) {
      leg.position.set(0, 0.92, zOff);
      leg.add(makeBox(0.22, 0.44, 0.2, olive, 0, -0.22, 0));
      leg.add(makeBox(0.24, 0.14, 0.22, gearMat, 0.03, -0.44, 0)); // knee pad
      leg.add(makeBox(0.2, 0.34, 0.18, oliveDark, 0, -0.62, 0));
      leg.add(makeBox(0.32, 0.18, 0.2, gearMat, 0.06, -0.83, 0)); // combat boot
      this.bodyPivot.add(leg);
    }

    // Torso & detailed tactical vest
    this.bodyPivot.add(makeBox(0.34, 0.62, 0.46, olive, 0, 1.24, 0));
    this.bodyPivot.add(makeBox(0.39, 0.46, 0.5, vestMat, 0.02, 1.27, 0));
    // Front ammo pouches
    this.bodyPivot.add(makeBox(0.1, 0.14, 0.11, oliveDark, 0.21, 1.14, -0.13));
    this.bodyPivot.add(makeBox(0.1, 0.14, 0.11, oliveDark, 0.21, 1.14, 0));
    this.bodyPivot.add(makeBox(0.1, 0.14, 0.11, oliveDark, 0.21, 1.14, 0.13));
    // Utility belt
    this.bodyPivot.add(makeBox(0.38, 0.09, 0.48, gearMat, 0, 0.95, 0));
    // Tactical backpack
    this.bodyPivot.add(makeBox(0.24, 0.44, 0.34, oliveDark, -0.26, 1.28, 0));
    this.bodyPivot.add(makeBox(0.1, 0.16, 0.26, gearMat, -0.37, 1.2, 0));

    // Head + Helmet + Red Scarf
    const headGroup = new THREE.Group();
    headGroup.position.set(0.02, 1.66, 0);
    headGroup.add(makeBox(0.26, 0.27, 0.25, skin, 0, 0.02, 0));
    // Tactical helmet
    const helmet = makeBox(0.31, 0.17, 0.3, oliveDark, -0.01, 0.12, 0);
    headGroup.add(helmet);
    // Eye slit / brow shadow
    headGroup.add(makeBox(0.04, 0.04, 0.16, gearMat, 0.13, 0.04, 0));
    // Red scarf collar
    headGroup.add(makeBox(0.32, 0.11, 0.34, scarfMat, 0, -0.12, 0));
    this.bodyPivot.add(headGroup);

    // Flowing red scarf tail (2 segments for organic cloth motion)
    this.scarfTail1 = makeBox(0.28, 0.09, 0.11, scarfMat, -0.28, 1.54, 0.08);
    this.scarfTail2 = makeBox(0.24, 0.07, 0.09, scarfMat, -0.5, 1.52, 0.11);
    this.bodyPivot.add(this.scarfTail1, this.scarfTail2);

    // Aim pivot (holds arms + weapon)
    this.gunPivot.position.set(0.06, 1.38, 0.0);
    this.bodyPivot.add(this.gunPivot);

    // Arms + tactical gloves
    this.rightArm.add(makeBox(0.34, 0.15, 0.15, olive, 0.16, -0.04, 0.24));
    this.rightArm.add(makeBox(0.14, 0.14, 0.14, gearMat, 0.34, -0.04, 0.22));
    this.leftArm.add(makeBox(0.42, 0.15, 0.15, olive, 0.26, -0.06, -0.14));
    this.leftArm.add(makeBox(0.14, 0.14, 0.14, gearMat, 0.48, -0.06, -0.06));
    this.gunPivot.add(this.rightArm, this.leftArm);

    // Weapon models (distinct silhouettes per WeaponId)
    this.gunGroup.position.set(0.22, -0.02, 0.06);
    this.gunPivot.add(this.gunGroup);

    const buildAR = (): THREE.Group => {
      const g = new THREE.Group();
      g.add(makeBox(0.68, 0.12, 0.08, gunMetal, 0.32, 0, 0));
      g.add(makeBox(0.22, 0.11, 0.07, gearMat, -0.04, -0.02, 0)); // stock
      g.add(makeBox(0.32, 0.04, 0.04, gunAccent, 0.72, 0.01, 0)); // barrel
      g.add(makeBox(0.08, 0.18, 0.06, gearMat, 0.34, -0.14, 0)); // mag
      g.add(makeBox(0.14, 0.07, 0.06, gearMat, 0.28, 0.08, 0)); // optic
      return g;
    };

    const buildSG = (): THREE.Group => {
      const g = new THREE.Group();
      g.add(makeBox(0.76, 0.14, 0.1, gunMetal, 0.32, 0, 0));
      g.add(makeBox(0.26, 0.09, 0.09, this.mat(0x6e4726, 0.75, 0.1), 0.36, -0.06, 0)); // pump
      g.add(makeBox(0.2, 0.05, 0.05, gunAccent, 0.76, 0.02, 0));
      return g;
    };

    const buildSR = (): THREE.Group => {
      const g = new THREE.Group();
      g.add(makeBox(0.92, 0.1, 0.07, gunMetal, 0.38, 0, 0));
      g.add(makeBox(0.45, 0.04, 0.04, gunAccent, 0.98, 0.01, 0)); // long barrel
      g.add(makeBox(0.28, 0.08, 0.07, gearMat, 0.3, 0.09, 0)); // long scope
      return g;
    };

    const buildRL = (): THREE.Group => {
      const g = new THREE.Group();
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.05, 10), oliveDark);
      tube.rotation.z = Math.PI / 2;
      tube.position.set(0.32, 0.08, 0);
      tube.castShadow = true;
      g.add(tube);
      const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 10), this.mat(0xc93b24, 0.5, 0.3));
      warhead.rotation.z = -Math.PI / 2;
      warhead.position.set(0.94, 0.08, 0);
      g.add(warhead);
      return g;
    };

    const buildLZ = (): THREE.Group => {
      const g = new THREE.Group();
      g.add(makeBox(0.78, 0.15, 0.12, gunAccent, 0.34, 0, 0));
      const glow = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.05, 0.14),
        new THREE.MeshBasicMaterial({ color: 0x2de2ff })
      );
      glow.position.set(0.42, 0.02, 0);
      g.add(glow);
      return g;
    };

    this.gunMeshes = {
      rifle: buildAR(),
      shotgun: buildSG(),
      sniper: buildSR(),
      rocket: buildRL(),
      laser: buildLZ(),
    };

    (Object.keys(this.gunMeshes) as WeaponId[]).forEach((id) => {
      this.gunMeshes[id].visible = id === 'rifle';
      this.gunGroup.add(this.gunMeshes[id]);
    });

    this.muzzleAnchor.position.set(0.96, 0.02, 0);
    this.gunGroup.add(this.muzzleAnchor);
  }

  public setWeapon(id: WeaponId): void {
    (Object.keys(this.gunMeshes) as WeaponId[]).forEach((k) => {
      this.gunMeshes[k].visible = k === id;
    });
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
    this.animTime += dt;
    this.recoil = Math.max(0, this.recoil - dt * 1.6);

    if (this.hurtFlash > 0) {
      this.hurtFlash = Math.max(0, this.hurtFlash - dt);
      const em = this.hurtFlash > 0 ? 0xff3b2f : 0x000000;
      this.bodyMaterials.forEach((m) => m.emissive.setHex(em));
    } else {
      this.bodyMaterials.forEach((m) => m.emissive.setHex(0x000000));
    }

    // Flip horizontally to face aim/move direction
    this.root.scale.x = facing >= 0 ? 1 : -1;

    // Aim weapon pivot relative to flipped root
    const localAim = facing >= 0 ? aimAngleWorld : Math.PI - aimAngleWorld;
    this.gunPivot.rotation.z = THREE.MathUtils.clamp(localAim, -1.2, 1.2) + this.recoil * 0.45;
    this.gunGroup.position.x = 0.22 - this.recoil * 0.55;

    // Leg & torso animation blending
    let leftRot = 0;
    let rightRot = 0;
    let bodyY = crouching ? -0.34 : 0;
    let bodyLean = 0;

    if (state === 'run' || state === 'walk' || state === 'sprint') {
      const freq = state === 'sprint' ? 16 : state === 'run' ? 12 : 8;
      const amp = state === 'sprint' ? 0.95 : state === 'run' ? 0.72 : 0.45;
      leftRot = Math.sin(this.animTime * freq) * amp;
      rightRot = -leftRot;
      bodyY += Math.abs(Math.cos(this.animTime * freq)) * 0.08;
      bodyLean = state === 'sprint' ? -0.22 : -0.1;
    } else if (state === 'jump' || state === 'fall') {
      leftRot = 0.45;
      rightRot = -0.35;
      bodyLean = state === 'jump' ? -0.08 : 0.1;
    } else if (state === 'land') {
      bodyY -= 0.14;
      bodyLean = -0.12;
    } else if (state === 'reload') {
      bodyLean = -0.14;
      this.gunPivot.rotation.z = -0.55;
    } else if (state === 'death') {
      bodyLean = Math.PI * 0.48;
      bodyY = -0.5;
    } else {
      bodyY += Math.sin(this.animTime * 2.8) * 0.025;
    }

    const lerpK = Math.min(1, dt * 14);
    this.leftLeg.rotation.z = THREE.MathUtils.lerp(this.leftLeg.rotation.z, leftRot, lerpK);
    this.rightLeg.rotation.z = THREE.MathUtils.lerp(this.rightLeg.rotation.z, rightRot, lerpK);
    this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, bodyY, lerpK);
    this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, bodyLean, lerpK);

    // Flowing red scarf wave
    const scarfSpeed = state === 'sprint' ? 16 : state === 'run' ? 11 : 5;
    this.scarfTail1.rotation.z = Math.sin(this.animTime * scarfSpeed) * 0.22 + 0.1;
    this.scarfTail2.rotation.z = Math.cos(this.animTime * scarfSpeed) * 0.32 + 0.12;
  }
}
