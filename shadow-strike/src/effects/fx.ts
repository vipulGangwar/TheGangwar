import * as THREE from 'three';

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  grow: number;
}

interface FlashLight {
  light: THREE.PointLight;
  life: number;
  maxLife: number;
  peak: number;
}

/**
 * Lightweight pooled FX manager for muzzle flashes, shell casings, impact sparks,
 * smoke plumes, fireballs & dynamic explosion lighting.
 */
export class FxManager {
  private scene: THREE.Scene;
  private particles: Particle[] = [];
  private lights: FlashLight[] = [];
  private boxGeo = new THREE.BoxGeometry(1, 1, 1);
  private sphereGeo = new THREE.SphereGeometry(0.5, 7, 7);
  private maxParticles = 140;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public spawnFlash(pos: THREE.Vector3, color: number, intensity = 5.0, duration = 0.08): void {
    if (this.lights.length >= 6) return;
    const light = new THREE.PointLight(color, intensity, 12, 1.5);
    light.position.copy(pos);
    this.scene.add(light);
    this.lights.push({ light, life: duration, maxLife: duration, peak: intensity });
  }

  public spawnSparks(pos: THREE.Vector3, color = 0xffd15c, count = 6): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.boxGeo, mat);
      mesh.scale.set(0.14, 0.14, 0.14);
      mesh.position.copy(pos);
      this.scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 7;
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(a) * spd, Math.sin(a) * spd + 2.5, (Math.random() - 0.5) * 2),
        life: 0.25 + Math.random() * 0.18,
        maxLife: 0.43,
        gravity: 16,
        grow: -0.2,
      });
    }
  }

  public spawnCasing(pos: THREE.Vector3, facing: number): void {
    if (this.particles.length >= this.maxParticles) return;
    const mat = new THREE.MeshStandardMaterial({ color: 0xe6b83e, metalness: 0.9, roughness: 0.25 });
    const mesh = new THREE.Mesh(this.boxGeo, mat);
    mesh.scale.set(0.12, 0.05, 0.05);
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      vel: new THREE.Vector3(-facing * (2.5 + Math.random() * 2), 4.2 + Math.random() * 1.8, (Math.random() - 0.5) * 1.5),
      life: 0.75,
      maxLife: 0.75,
      gravity: 18,
      grow: 0,
    });
  }

  public spawnExplosion(pos: THREE.Vector3, scale = 1.0): void {
    this.spawnFlash(pos, 0xff7b26, 9 * scale, 0.3);

    // Fireballs
    for (let i = 0; i < 12; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const color = i % 2 === 0 ? 0xffe066 : 0xff5e1f;
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
      const mesh = new THREE.Mesh(this.sphereGeo, mat);
      mesh.scale.setScalar((0.6 + Math.random() * 0.8) * scale);
      mesh.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, 0));
      this.scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const spd = (2.5 + Math.random() * 5.5) * scale;
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(a) * spd, Math.sin(a) * spd + 1.5, (Math.random() - 0.5) * 1.8),
        life: 0.38 + Math.random() * 0.22,
        maxLife: 0.6,
        gravity: -2.5,
        grow: 1.6,
      });
    }

    // Dark smoke puffs
    for (let i = 0; i < 8; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const mat = new THREE.MeshBasicMaterial({ color: 0x2a2724, transparent: true, opacity: 0.62 });
      const mesh = new THREE.Mesh(this.sphereGeo, mat);
      mesh.scale.setScalar((0.9 + Math.random() * 0.8) * scale);
      mesh.position.copy(pos);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 3, 2.2 + Math.random() * 2.5, (Math.random() - 0.5) * 1.5),
        life: 0.85 + Math.random() * 0.35,
        maxLife: 1.2,
        gravity: -1.4,
        grow: 1.2,
      });
    }

    this.spawnSparks(pos, 0xffd15c, 10);
  }

  public update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.grow !== 0) {
        p.mesh.scale.addScalar(p.grow * dt);
      }
      const mat = p.mesh.material as THREE.Material & { opacity?: number; transparent?: boolean };
      if (mat.transparent && mat.opacity !== undefined) {
        mat.opacity = Math.max(0, p.life / p.maxLife);
      }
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
