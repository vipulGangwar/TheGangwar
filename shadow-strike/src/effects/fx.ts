import * as THREE from 'three';
import { getTextures } from '../textures';

interface Particle {
  obj: THREE.Object3D;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  grow: number;
  mat: THREE.Material & { opacity?: number };
}

interface FlashLight {
  light: THREE.PointLight;
  life: number;
  maxLife: number;
  peak: number;
}

interface Shockwave {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxRadius: number;
}

/**
 * Upgraded cinematic FX manager using soft radial sprite fireballs/smoke/muzzle flares,
 * spinning brass shell casings, glowing impact sparks, flying debris chunks,
 * dynamic explosion lights, and ground shockwave rings.
 */
export class FxManager {
  private scene: THREE.Scene;
  private particles: Particle[] = [];
  private lights: FlashLight[] = [];
  private shockwaves: Shockwave[] = [];
  private boxGeo = new THREE.BoxGeometry(1, 1, 1);
  private ringGeo = new THREE.RingGeometry(0.42, 0.72, 24);
  private maxParticles = 180;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public spawnFlash(pos: THREE.Vector3, color: number, intensity = 5.5, duration = 0.08): void {
    const tex = getTextures();
    // Soft luminous muzzle flare sprite
    const flareMat = new THREE.SpriteMaterial({
      map: tex.muzzleSprite,
      color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flare = new THREE.Sprite(flareMat);
    flare.position.copy(pos);
    const s = 0.9 + intensity * 0.14;
    flare.scale.set(s, s, 1);
    this.scene.add(flare);
    this.particles.push({
      obj: flare,
      vel: new THREE.Vector3(),
      rotVel: new THREE.Vector3(),
      life: Math.max(0.055, duration),
      maxLife: Math.max(0.055, duration),
      gravity: 0,
      grow: 2.8,
      mat: flareMat,
    });

    if (this.lights.length >= 6) return;
    const light = new THREE.PointLight(color, intensity, 13, 1.5);
    light.position.copy(pos);
    this.scene.add(light);
    this.lights.push({ light, life: duration, maxLife: duration, peak: intensity });
  }

  public spawnSparks(pos: THREE.Vector3, color = 0xffd15c, count = 7): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.boxGeo, mat);
      mesh.scale.set(0.24, 0.06, 0.06);
      mesh.position.copy(pos);
      this.scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const spd = 4.5 + Math.random() * 8.5;
      const vx = Math.cos(a) * spd;
      const vy = Math.sin(a) * spd + 2.8;
      mesh.rotation.z = Math.atan2(vy, vx);
      this.particles.push({
        obj: mesh,
        vel: new THREE.Vector3(vx, vy, (Math.random() - 0.5) * 2),
        rotVel: new THREE.Vector3(0, 0, (Math.random() - 0.5) * 10),
        life: 0.22 + Math.random() * 0.2,
        maxLife: 0.42,
        gravity: 18,
        grow: -0.35,
        mat,
      });
    }
  }

  public spawnCasing(pos: THREE.Vector3, facing: number): void {
    if (this.particles.length >= this.maxParticles) return;
    const mat = new THREE.MeshStandardMaterial({
      color: 0xe8bc40,
      metalness: 0.92,
      roughness: 0.22,
      transparent: true,
      opacity: 1,
    });
    const mesh = new THREE.Mesh(this.boxGeo, mat);
    mesh.scale.set(0.14, 0.055, 0.055);
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.particles.push({
      obj: mesh,
      vel: new THREE.Vector3(
        -facing * (2.6 + Math.random() * 2.2),
        4.6 + Math.random() * 1.8,
        (Math.random() - 0.5) * 1.5
      ),
      rotVel: new THREE.Vector3(8, 12, 16),
      life: 0.8,
      maxLife: 0.8,
      gravity: 18,
      grow: 0,
      mat,
    });
  }

  public spawnShockwave(pos: THREE.Vector3, color = 0xff9b38, maxRadius = 6.5): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, pos.y + 0.12, pos.z);
    mesh.scale.setScalar(0.5);
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, life: 0.55, maxLife: 0.55, maxRadius });
  }

  public spawnExplosion(pos: THREE.Vector3, scale = 1.0): void {
    const tex = getTextures();
    this.spawnFlash(pos, 0xff8a2b, 10 * scale, 0.3);
    this.spawnShockwave(pos, 0xffae42, 4.2 * scale);

    // Soft additive radial fireball sprites (no hard polygon spheres!)
    for (let i = 0; i < 10; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const mat = new THREE.SpriteMaterial({
        map: tex.fireSprite,
        color: i % 2 === 0 ? 0xffe484 : 0xff7029,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      const s = (1.6 + Math.random() * 1.4) * scale;
      sprite.scale.set(s, s, 1);
      sprite.position.copy(pos).add(
        new THREE.Vector3((Math.random() - 0.5) * 1.1 * scale, (Math.random() - 0.5) * 0.9 * scale, 0.2)
      );
      this.scene.add(sprite);
      const a = Math.random() * Math.PI * 2;
      const spd = (1.8 + Math.random() * 4.5) * scale;
      this.particles.push({
        obj: sprite,
        vel: new THREE.Vector3(Math.cos(a) * spd, Math.sin(a) * spd + 1.4, (Math.random() - 0.5) * 1.2),
        rotVel: new THREE.Vector3(),
        life: 0.36 + Math.random() * 0.22,
        maxLife: 0.58,
        gravity: -2.0,
        grow: 3.4 * scale,
        mat,
      });
    }

    // Billowing soft smoke plume sprites
    for (let i = 0; i < 8; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const mat = new THREE.SpriteMaterial({
        map: tex.smokeSprite,
        color: 0xffffff,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      const s = (2.1 + Math.random() * 1.5) * scale;
      sprite.scale.set(s, s, 1);
      sprite.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.2, -0.1));
      this.scene.add(sprite);
      this.particles.push({
        obj: sprite,
        vel: new THREE.Vector3((Math.random() - 0.5) * 2.6, 2.2 + Math.random() * 2.4, (Math.random() - 0.5) * 1.0),
        rotVel: new THREE.Vector3(),
        life: 0.9 + Math.random() * 0.45,
        maxLife: 1.35,
        gravity: -1.1,
        grow: 2.2 * scale,
        mat,
      });
    }

    // Tumbling metallic debris chunks
    for (let i = 0; i < 6; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const mat = new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0x3b3530 : 0x5c4a38,
        roughness: 0.6,
        metalness: 0.5,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.boxGeo, mat);
      mesh.scale.set(0.26 * scale, 0.16 * scale, 0.14 * scale);
      mesh.position.copy(pos);
      this.scene.add(mesh);
      const a = Math.random() * Math.PI;
      const spd = (5.0 + Math.random() * 7.0) * scale;
      this.particles.push({
        obj: mesh,
        vel: new THREE.Vector3(Math.cos(a) * spd * (Math.random() > 0.5 ? 1 : -1), Math.sin(a) * spd + 3.0, (Math.random() - 0.5) * 2),
        rotVel: new THREE.Vector3(Math.random() * 14, Math.random() * 14, Math.random() * 14),
        life: 0.75 + Math.random() * 0.35,
        maxLife: 1.1,
        gravity: 20,
        grow: 0,
        mat,
      });
    }

    this.spawnSparks(pos, 0xffd15c, 12);
  }

  public update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.obj);
        p.mat.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.obj.position.addScaledVector(p.vel, dt);
      if (p.rotVel.lengthSq() > 0) {
        p.obj.rotation.x += p.rotVel.x * dt;
        p.obj.rotation.y += p.rotVel.y * dt;
        p.obj.rotation.z += p.rotVel.z * dt;
      }
      if (p.grow !== 0) {
        if (p.obj instanceof THREE.Sprite) {
          const ns = Math.max(0.05, p.obj.scale.x + p.grow * dt);
          p.obj.scale.set(ns, ns, 1);
        } else {
          p.obj.scale.setScalar(Math.max(0.04, p.obj.scale.x + p.grow * dt));
        }
      }
      if (p.mat.transparent && p.mat.opacity !== undefined) {
        p.mat.opacity = Math.max(0, p.life / p.maxLife);
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.scene.remove(sw.mesh);
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const t = 1 - sw.life / sw.maxLife;
      sw.mesh.scale.setScalar(0.6 + t * sw.maxRadius);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
    }

    for (let i = this.lights.length - 1; i >= 0; i--) {
      const fl = this.lights[i];
      fl.life -= dt;
      if (fl.life <= 0) {
        this.scene.remove(fl.light);
        this.lights.splice(i, 1);
        continue;
      }
      fl.light.intensity = fl.peak * (fl.life / fl.maxLife);
    }
  }
}
