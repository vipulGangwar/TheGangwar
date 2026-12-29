import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Asset manager supporting Blender-exported GLTF/GLB models with automatic
 * graceful fallback to high-detail articulated procedural 3D PBR rigs.
 *
 * Place custom rigged GLB models in `public/assets/models/`:
 *   - raven.glb
 *   - soldier.glb
 *   - heavy.glb
 *   - robot.glb
 *   - helicopter.glb
 *   - boss.glb
 */
export class AssetManager {
  private gltfLoader = new GLTFLoader();
  private texLoader = new THREE.TextureLoader();
  private gltfCache = new Map<string, GLTF>();
  private texCache = new Map<string, THREE.Texture>();

  public async loadTexture(path: string): Promise<THREE.Texture | null> {
    if (this.texCache.has(path)) return this.texCache.get(path)!;
    return new Promise((resolve) => {
      this.texLoader.load(
        path,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          this.texCache.set(path, tex);
          resolve(tex);
        },
        undefined,
        () => resolve(null)
      );
    });
  }

  public async tryLoadGLB(name: string): Promise<GLTF | null> {
    const key = `./assets/models/${name}.glb`;
    if (this.gltfCache.has(key)) return this.gltfCache.get(key)!;
    try {
      const gltf = await this.gltfLoader.loadAsync(key);
      this.gltfCache.set(key, gltf);
      return gltf;
    } catch {
      return null;
    }
  }
}
