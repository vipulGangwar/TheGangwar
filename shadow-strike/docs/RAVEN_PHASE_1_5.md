# Raven Phase 1.5 – cinematic character integration

## Implemented in this source revision

- Kept the hybrid GLB-first / procedural-fallback character architecture.
- Improved procedural fallback secondary motion: breathing, stride bounce, shoulder counter-swing, head stabilisation, hit flinch and recoil response.
- Preserved existing player state machine, weapon pivot, muzzle anchor, damage feedback and scarf motion.
- GLB loading remains optional and fails safely to the procedural model.

## Required external production asset

The supplied source archive does not contain a Raven GLB model. A true production rigged model cannot be responsibly fabricated from the source code alone. Add a licensed, rigged humanoid model at:

`public/assets/models/raven.glb`

Recommended export:
- glTF 2.0 binary (.glb)
- Y-up, humanoid proportions, facing local -Z
- full body mesh with PBR materials and embedded textures
- animation clips named Idle, Walk, Run, Sprint, Jump, Fall, Land, Shoot, Reload, Grenade, Hurt, Death
- animation tracks should target the model's actual armature/bones
- keep the weapon separate; the existing game weapon remains attached by its current weapon system

## Verification

Run `npm ci` and `npm run build` in a network-enabled environment. Then launch the game and verify the console reports either `Cinematic Raven GLB loaded successfully` or the expected procedural fallback message. Test movement, jump, fire, reload, grenade, hurt and death states before deployment.
