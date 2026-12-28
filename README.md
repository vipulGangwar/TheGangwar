# THE GANGWAR — Comic Co-op Run & Gun

A bold, comic/hand-drawn Contra-style run-and-gun browser game built with **HTML5 Canvas + Vanilla JS/CSS** and a lightweight **Node.js + WebSocket** room relay server.

## Features
- **Bold comic aesthetic:** Thick ink outlines, cel shading, halftone sky gradients, parallax jungle-to-outpost stages, jagged muzzle flashes, and impact captions (`BLAM!`, `KAPOW!`, `KA-BOOM!!`).
- **3 modes:**
  - **1P Solo**
  - **2P Local Couch Co-op** (shared keyboard)
  - **2P Online Co-op** (create/join a 4-letter squad room or share the `?room=CODE` invite link)
- **Classic Contra action:** 8-way aiming, crouch, one-way platform drop-through (`Down + Jump`), combat dash with invulnerability frames, and weapon crates (`SPREAD`, `LASER`, `RAPID`, `FLAME`).
- **Boss fight:** Multi-phase **Iron Juggernaut** mecha boss with enraged second phase.
- **Procedural Web Audio SFX:** Gunshots, explosions, pickups, boss alert, and victory fanfare (no external audio files).

## Run Locally

```bash
npm install
npm start
```

Then open `http://localhost:3000`.

### Controls
- **Player 1 (Local):** `WASD` Move/Aim · `F` / `Space` Shoot · `G` / `C` Jump · `Left Shift` / `H` Dash
- **Player 2 (Local):** `Arrows` Move/Aim · `K` / `Enter` Shoot · `J` Jump · `L` / `Right Shift` Dash
- **Mobile / Touch:** Auto-shown on touch devices (or toggle with **PAD** button in HUD) — 8-way virtual joystick + **FIRE**, **JUMP**, and **DASH** buttons
- **Utility:** `M` Mute SFX · `Esc` / `P` Pause (Solo & Local)
