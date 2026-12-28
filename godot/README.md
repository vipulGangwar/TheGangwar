# Iron Vanguard: Operation Raven — Godot 4 (Phases 1–8 Complete)

Modular 2.5D side-scrolling military run-and-gun action game built for **Godot Engine 4.3–4.8** (`gl_compatibility`, PC + Android).

## Completed Upgrade Phases

- **Phase 1 — Player `RAVEN`:** Explicit 13-state machine, coyote time, jump buffering, sprint (`Shift`), recoil kickback, landing squash/stretch, footstep dust, brass shell casing ejection, magazine ammo + reload (`R`), mouse aim on PC / directional & touch aim on Android.
- **Phase 2 — Jungle Depth & Lighting:** Multi-layer parallax, atmospheric fog band, mid canopy silhouettes, additive volumetric sunbeams, floating pollen particles, animated river shimmer, beveled platforms, foreground depth foliage.
- **Phase 3 — Shooting & Combat Effects:** `FxPool` autoload (capped sparks, fireballs & smoke bursts), glowing `Line2D` bullet tracers, explosive grenades with splash damage to enemies & destructibles.
- **Phase 4 — Intelligent Enemy AI:** `EnemySoldier` (Patrol → Burst → Cover → Reload → Hit React), `EnemyHeavySoldier` (armored, 3-round spread + parabolic enemy grenades), `EnemyRobot`, `EnemyHelicopter`, `EnemyTurret`.
- **Phase 5 — Destructible Environment:** `ExplosiveBarrel` (chain-reaction blast), `DestructibleCrate`, `DestructibleBridge`, `FallingRock` hazard, `MovingPlatform`.
- **Phase 6 — Encounters & Transitions:** Stage 1 Helicopter ambush, Stage 2 slow-motion **Iron Colossus** boss intro with destructible armor milestone explosion, `Transition` autoload for cinematic screen fades.
- **Phase 7 — Modern Military HUD:** Health, Lives, Weapon + live Ammo/Reload, Grenades, Stage title, dynamic Mission Objective, Boss Health Bar, Score, and clickable Pause button.
- **Phase 8 — PC & Android Controls:** Full PC (`A/D`, `Space`, `Mouse + LMB`, `R`, `Q`, `1–5`, `Shift`, `Esc`) and auto-enabled Android `TouchControls` overlay (virtual joystick + `FIRE`, `JUMP`, `GREN`, `RLD`, `SWAP`).

---

## Asset Placement Guide

| Asset | Path | Used By |
|---|---|---|
| Player sprite | `res://assets/sprites/player_commando.png` | `scenes/player/player.tscn` |
| Enemy soldier sprite | `res://assets/sprites/enemy_soldier.png` | `enemy_soldier.tscn`, `enemy_heavy_soldier.tscn` |
| Armored turret sprite | `res://assets/sprites/enemy_turret.png` | `scenes/enemies/enemy_turret.tscn` |
| Armored robot sprite | `res://assets/sprites/enemy_robot.png` | `scenes/enemies/enemy_robot.tscn` |
| Attack helicopter sprite | `res://assets/sprites/enemy_helicopter.png` | `scenes/enemies/enemy_helicopter.tscn` |
| Boss mech sprite | `res://assets/sprites/boss_colossus.png` | `scenes/enemies/boss_colossus.tscn` |
| Jungle parallax | `res://assets/backgrounds/jungle_parallax.png` | `scenes/levels/level_01_jungle.tscn` |
| Military base parallax | `res://assets/backgrounds/military_base_parallax.png` | `scenes/levels/level_02_military_base.tscn` |
| Main menu key art | `res://assets/backgrounds/main_menu_key_art.png` | `scenes/ui/main_menu.tscn` |
| Weapon resources | `res://resources/weapons/*.tres` | `player.tscn` & pickups |
| Optional SFX & music | `res://assets/audio/` | `scripts/autoload/audio_manager.gd` |

## Controls

- **PC:** `A/D` Move · `Shift` Sprint · `Space`/`G` Jump · `Mouse` Aim · `LMB`/`F`/`J` Shoot · `R` Reload · `Q` Grenade · `1–5` or `E`/`Tab` Switch Weapon · `Esc`/`P` Pause
- **Android:** Virtual joystick (left) + `FIRE`, `JUMP`, `GREN`, `RLD`, `SWAP` (right) + `PAUSE` button (top-right)
