# Blender GLTF/GLB Model Pipeline

`AssetManager` (`src/assets.ts`) automatically supports rigged `.glb` models exported from Blender. Place optional models here:

- `raven.glb`
- `soldier.glb`
- `heavy.glb`
- `robot.glb`
- `helicopter.glb`
- `boss.glb`

Recommended Blender export settings for Chrome / Android Chrome:
- Format: **glTF Binary (`.glb`)**
- Apply Modifiers: **Enabled**
- Compression: **Draco** (optional)
- Textures: **1024×1024 max** for smooth Android FPS
- Animation names: `idle`, `walk`, `run`, `sprint`, `jump`, `fall`, `land`, `shoot`, `reload`, `grenade`, `hurt`, `death`

If a `.glb` file is not present, the game automatically uses its built-in articulated 3D PBR rigs.
