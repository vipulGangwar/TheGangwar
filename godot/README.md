# Iron Vanguard — Godot 4 Run-and-Gun Game (Stages 1 & 2)

Modular 2D side-scrolling military action shooting game built for **Godot Engine 4.3+** (GDScript).

## Implemented Stages

- **Stage 1 — Jungle (`scenes/levels/level_01_jungle.tscn`):** Parallax jungle canyon, platforms, destructible crates, Patrol Soldiers, Armored Turrets, checkpoint, and transition exit to Stage 2.
- **Stage 2 — Military Base (`scenes/levels/level_02_military_base.tscn`):** Fortified outpost backdrop, full **4-weapon arsenal** + switching, **Grenades**, **Weapon Pickups**, **Armored Robots**, **Flying Helicopters**, Checkpoint, and the multi-phase **Iron Colossus** giant boss fight with a dynamic **Boss Health Bar**.

---

## Asset Placement Guide

| Asset File | Exact Path | Used By |
|---|---|---|
| Player sprite | `res://assets/sprites/player_commando.png` | `scenes/player/player.tscn` |
| Enemy soldier sprite | `res://assets/sprites/enemy_soldier.png` | `scenes/enemies/enemy_soldier.tscn` |
| Armored turret sprite | `res://assets/sprites/enemy_turret.png` | `scenes/enemies/enemy_turret.tscn` |
| Armored robot sprite | `res://assets/sprites/enemy_robot.png` | `scenes/enemies/enemy_robot.tscn` |
| Attack helicopter sprite | `res://assets/sprites/enemy_helicopter.png` | `scenes/enemies/enemy_helicopter.tscn` |
| Boss mech sprite | `res://assets/sprites/boss_colossus.png` | `scenes/enemies/boss_colossus.tscn` |
| Jungle parallax backdrop | `res://assets/backgrounds/jungle_parallax.png` | `scenes/levels/level_01_jungle.tscn` |
| Military base backdrop | `res://assets/backgrounds/military_base_parallax.png` | `scenes/levels/level_02_military_base.tscn` |
| Main menu key art | `res://assets/backgrounds/main_menu_key_art.png` | `scenes/ui/main_menu.tscn` |
| Weapon resources | `res://resources/weapons/*.tres` | `scenes/player/player.tscn` & pickups |
| Optional SFX & music | `res://assets/audio/` | `scripts/autoload/audio_manager.gd` |

Optional audio filenames automatically picked up from `assets/audio/`:
- `sfx_machine_gun.ogg`, `sfx_enemy_shoot.ogg`, `sfx_hit.ogg`, `sfx_explosion.ogg`, `sfx_jump.ogg`, `sfx_hurt.ogg`, `sfx_victory.ogg`
- `music_jungle.ogg`, `music_military_base.ogg`, `music_boss.ogg`

---

## Controls

- **Move / Aim:** `A`/`D` or `Left`/`Right` · `W`/`Up` (Aim Up) · `S`/`Down` (Crouch / Aim Down in air)
- **Jump:** `Space` or `G`
- **Shoot:** `F` or `J`
- **Switch Weapon:** `E` or `Tab` (`Machine Gun`, `Shotgun`, `Laser Gun`, `Rocket Launcher`)
- **Throw Grenade:** `Q`
- **Pause:** `Esc` or `P`

---

## How to Open & Run

1. Pull the latest changes from GitHub.
2. Open **Godot 4.3+** and import `godot/project.godot`.
3. Press **F5** (Play) and choose **Stage 1: Jungle** or **Stage 2: Military Base**.
