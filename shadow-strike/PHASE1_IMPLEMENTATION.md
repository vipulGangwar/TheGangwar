# Operation Shadow Strike — Phase 1 implementation

## What changed

1. `src/assets.ts`
   - GLB lookup now uses the root-relative Vite public asset URL `/assets/models/<name>.glb`.
   - Existing texture/model caching and graceful failure behaviour remain intact.

2. `src/models/raven.ts`
   - Added a hybrid GLB character attachment path using Three.js `SkeletonUtils.clone` so skinned meshes can be cloned safely.
   - Normalises an imported model to approximately 2.12 world units tall and grounds it at y=0.
   - Matches common animation clip names to the game's existing Raven animation states.
   - Cross-fades animation actions through `AnimationMixer`.
   - Keeps the existing procedural Raven as fallback.
   - Keeps the existing procedural weapon meshes and muzzle anchor so weapon selection, firing, recoil, projectiles and ammunition logic remain connected.

3. `src/game.ts`
   - During asynchronous game initialisation, attempts to load `raven.glb`.
   - If the asset is absent or unsuitable, the procedural Raven remains active.
   - Logs which character path was selected.

4. `public/assets/models/README.md`
   - Documents the GLB location, orientation, scale and recommended animation clip names.

## Add the model

Copy a properly rigged, animated humanoid GLB to:

`public/assets/models/raven.glb`

The model should face local -Z and include animation clips. The loader rotates it into the game's side-scrolling direction. The current M4 weapon remains supplied by the existing procedural weapon system.

## Preserved systems

The player controller, Rapier physics, health, lives, weapons, ammo, grenades, projectile logic, enemy systems, mission progression, HUD, keyboard/mouse input and Android touch controls were not intentionally changed.

## Verification status

A production build could not be completed in this environment because `npm ci` repeatedly timed out while installing dependencies. Run `npm ci` and `npm run build` in a network-enabled development environment before deployment. The GLB character path also needs an actual `raven.glb` asset to exercise the animated model; without it, the procedural fallback is expected to run.
