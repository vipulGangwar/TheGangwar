import RAPIER from '@dimforge/rapier3d-compat';
import { LEVEL_PLATFORMS, GROUND_Y } from './constants';

export class PhysicsWorld {
  public world!: RAPIER.World;
  public ready = false;
  private platformColliders = new Map<number, RAPIER.Collider>();

  public async init(): Promise<void> {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: -28.0, z: 0 });

    // Main ground plane collider
    const groundBody = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(46, GROUND_Y - 0.5, 0));
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(62, 0.5, 4), groundBody);

    // Side boundaries
    const leftWall = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(-6, 8, 0));
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(1, 14, 4), leftWall);
    const rightWall = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(98, 8, 0));
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(1, 14, 4), rightWall);

    // Elevated platform colliders
    LEVEL_PLATFORMS.forEach((p, idx) => {
      const rb = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(p.x, p.y - 0.2, 0));
      const col = this.world.createCollider(RAPIER.ColliderDesc.cuboid(p.w * 0.5, 0.2, 2.2), rb);
      this.platformColliders.set(idx, col);
    });

    this.ready = true;
  }

  public removePlatformCollider(idx: number): void {
    const col = this.platformColliders.get(idx);
    if (col && this.world) {
      this.world.removeCollider(col, true);
      this.platformColliders.delete(idx);
    }
  }

  public step(dt: number): void {
    if (!this.ready) return;
    this.world.timestep = Math.min(dt, 0.05);
    this.world.step();
  }
}
