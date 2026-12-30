# Phase 2 – Enemy Transformation (Hybrid GLB + Procedural)

## What changed

- Enemy rigs can now use rigged GLB assets for `soldier`, `heavy`, and `robot`.
- The GLB scene is skeleton-cloned, scaled to a gameplay-friendly height, grounded, and configured to cast/receive shadows.
- Animation clips are detected by common names and mapped to gameplay states:
  - patrol: `run`, `walk`, or `move`
  - aim: `aim` or `idle` or `stand`
  - shoot: `shoot`, `fire`, or `attack`
  - reload: `reload`
  - cover: `crouch` or `cover`
  - hurt: `hit`, `hurt`, or `damage`
  - death: `death` or `die`
- Missing clips fall back to the available idle action; missing GLB files use the existing procedural enemy rigs.
- Enemy GLBs are preloaded during game initialisation and reused from AssetManager's cache.
- Existing enemy health, projectile damage, score, spawn configuration, boss, helicopter and combat systems are preserved.
- Tactical cover behaviour now includes a small bounded lateral reposition before reload.

## Add your models

Place files in `public/assets/models/`:

- `soldier.glb` – rigged humanoid soldier with animation clips.
- `heavy.glb` – rigged heavy soldier with animation clips.
- `robot.glb` – rigged combat robot with animation clips.

The models should face the game's positive X direction (the direction Raven initially faces), use Y-up coordinates, and have their feet at the model origin when possible. The loader automatically scales and grounds the model, but unusual forward axes may require rotating the model in Blender before export.

Export as binary glTF (.glb), embed textures, and include animation clips in the export. Keep model complexity and texture sizes appropriate for mobile browsers.

## Important limitations

No third-party character models are bundled. Until the corresponding GLB files are supplied, the game intentionally uses its existing procedural fallback. The animation mapper uses clip-name matching; assets with differently named clips may need aliases added in `src/models/enemies.ts`.

## Verification

The source archive was updated. A clean TypeScript/Vite production build could not be completed in this environment because `npm ci` timed out. Run `npm ci` followed by `npm run build` locally before deploying.
