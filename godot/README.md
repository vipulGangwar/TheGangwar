# Iron Vanguard — Godot 4 Run-and-Gun Prototype (Stage 1)

Modular 2D side-scrolling military action shooting game built for **Godot Engine 4.3+** (GDScript) following the staged development plan:

- **Stage 1 (Implemented here):** 1 playable commando, 1 weapon (**Machine Gun**), 2 enemy types (**Patrol Soldier** + **Armored Turret**), 1 side-scrolling **Jungle** level with parallax background, one-way platforms, destructible crates, checkpoint, exit gate, HUD, Main Menu, Pause, Game Over, and Victory screens.

---

## Asset Placement Guide

| Asset File | Exact Path | Used By |
|---|---|---|
| Player sprite | `res://assets/sprites/player_commando.png` | `scenes/player/player.tscn` |
| Enemy soldier sprite | `res://assets/sprites/enemy_soldier.png` | `scenes/enemies/enemy_soldier.tscn` |
| Armored turret sprite | `res://assets/sprites/enemy_turret.png` | `scenes/enemies/enemy_turret.tscn` |
| Jungle parallax backdrop | `res://assets/backgrounds/jungle_parallax.png` | `scenes/levels/level_01_jungle.tscn` |
| Main menu key art | `res://assets/backgrounds/main_menu_key_art.png` | `scenes/ui/main_menu.tscn` |
| Optional SFX & music | `res://assets/audio/` | `scripts/autoload/audio_manager.gd` |

Optional audio filenames automatically picked up when added to `assets/audio/`:
- `sfx_machine_gun.ogg`
- `sfx_enemy_shoot.ogg`
- `sfx_hit.ogg`
- `sfx_explosion.ogg`
- `sfx_jump.ogg`
- `sfx_hurt.ogg`
- `sfx_victory.ogg`
- `music_jungle.ogg`

---

## Controls

- **Move / Aim:** `A`/`D` or `Left`/`Right` · `W`/`Up` (Aim Up) · `S`/`Down` (Crouch / Aim Down in air)
- **Jump:** `Space` or `G`
- **Shoot:** `F` or `J`
- **Pause:** `Esc` or `P`

---

## How to Open & Run

1. Open **Godot 4.3+** (or newer).
2. Click **Import** and select `godot/project.godot`.
3. Press **F5** (Play) to launch from `scenes/ui/main_menu.tscn`.

---

## Next Expansion Stages

1. **Multi-frame sprite sheets** (`AnimatedSprite2D` idle/run/jump/crouch/shoot/death)
2. **Additional weapons** via new `WeaponData` `.tres` resources (`Shotgun`, `Laser`, `Rocket Launcher`, `Grenades`)
3. **More enemies** (`Armoured Robot`, `Alien Creature`, `Flying Helicopter`, multi-phase `Boss` + Boss HP bar)
4. **Additional levels** (`level_02_military_base.tscn`, `level_03_underground_lab.tscn`, `level_04_alien_hive.tscn`)
5. **Audio packs** dropped into `assets/audio/` (already wired in `AudioManager`)
