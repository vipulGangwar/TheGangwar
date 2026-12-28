import { GAME_W, GAME_H, GROUND_Y, COLORS, WEAPONS } from './constants.js';

// Painterly, high-detail action renderer with atmospheric depth, articulated characters & cinematic lighting
export class ComicRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.noisePattern = this._createNoisePattern();
    this.jungleImg = new Image();
    this.jungleImg.src = 'assets/jungle-bg.jpg';
    this.outpostImg = new Image();
    this.outpostImg.src = 'assets/outpost-bg.jpg';
  }

  _createNoisePattern() {
    const p = document.createElement('canvas');
    p.width = 64;
    p.height = 64;
    const pctx = p.getContext('2d');
    for (let i = 0; i < 220; i++) {
      const x = Math.random() * 64;
      const y = Math.random() * 64;
      const a = 0.02 + Math.random() * 0.04;
      pctx.fillStyle = Math.random() > 0.5 ? `rgba(255,245,220,${a})` : `rgba(18,16,12,${a})`;
      pctx.fillRect(x, y, 2, 2);
    }
    return this.ctx.createPattern(p, 'repeat');
  }

  render(engine) {
    const ctx = this.ctx;
    ctx.save();

    // Camera shake offset
    let sx = 0;
    let sy = 0;
    if (engine.shake > 0.2) {
      sx = (Math.random() - 0.5) * engine.shake * 1.35;
      sy = (Math.random() - 0.5) * engine.shake * 1.35;
    }

    this._drawSky(ctx, engine.cameraX, engine.time);
    this._drawParallaxLayers(ctx, engine.cameraX, engine.level, engine.time);
    this._drawAmbientMotes(ctx, engine.cameraX, engine.time);

    ctx.save();
    ctx.translate(-Math.round(engine.cameraX) + sx, sy);

    this._drawGround(ctx, engine.cameraX);
    this._drawPlatforms(ctx, engine.level.platforms, engine.cameraX);
    this._drawCrates(ctx, engine.level.crates, engine.cameraX, engine.time);
    this._drawPods(ctx, engine.pods || [], engine.time);
    this._drawPickups(ctx, engine.pickups, engine.time);

    // Contact shadows pass so grounded units feel anchored to terrain
    this._drawShadows(ctx, engine);

    this._drawEnemies(ctx, engine.enemies, engine.time);
    if (engine.boss && !engine.boss.dead) {
      this._drawBoss(ctx, engine.boss, engine.time);
    }
    this._drawPlayers(ctx, engine.players, engine.time);
    this._drawBullets(ctx, engine.bullets);
    this._drawWaves(ctx, engine.waves || []);
    this._drawParticles(ctx, engine.particles);
    this._drawCaptions(ctx, engine.captions);

    ctx.restore();

    // Atmospheric vignette + subtle film grain
    if (this.noisePattern) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = this.noisePattern;
      ctx.fillRect(0, 0, GAME_W, GAME_H);
      ctx.globalAlpha = 1;
    }
    const vig = ctx.createRadialGradient(
      GAME_W * 0.5,
      GAME_H * 0.48,
      GAME_W * 0.28,
      GAME_W * 0.5,
      GAME_H * 0.5,
      GAME_W * 0.68
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(10,12,10,0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, GAME_W, GAME_H);

    // Red alert wash on boss entrance
    if (engine.bossAlertTimer > 0 && Math.floor(engine.time * 9) % 2 === 0) {
      ctx.fillStyle = 'rgba(205, 42, 32, 0.16)';
      ctx.fillRect(0, 0, GAME_W, GAME_H);
    }

    ctx.restore();
  }

  _drawSky(ctx, camX, time) {
    const isOutpost = camX > 2860;
    const isCanyon = camX > 1580 && !isOutpost;

    const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    if (isOutpost) {
      grad.addColorStop(0, '#1f232c');
      grad.addColorStop(0.32, '#5c342e');
      grad.addColorStop(0.68, '#b85c38');
      grad.addColorStop(1, '#e8a863');
    } else if (isCanyon) {
      grad.addColorStop(0, '#1b4a5e');
      grad.addColorStop(0.38, '#3a7c87');
      grad.addColorStop(0.76, '#9fc4b2');
      grad.addColorStop(1, '#e8d5a7');
    } else {
      grad.addColorStop(0, '#1a4f63');
      grad.addColorStop(0.35, '#3b828e');
      grad.addColorStop(0.72, '#8cc2b0');
      grad.addColorStop(1, '#eedaa8');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, GAME_W, GAME_H);

    // Generated AAA matte-painted backdrops with parallax scroll & smooth jungle->outpost cross-fade
    const outpostBlend = Math.max(0, Math.min(1, (camX - 2400) / 760));
    const drawBackdrop = (img, alpha, shiftMul) => {
      if (!img || !img.complete || img.naturalWidth === 0 || alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      const drawW = GAME_W * 1.18;
      const drawH = GAME_H * 0.92;
      const offset = -((camX * shiftMul) % (drawW - GAME_W + 1));
      ctx.drawImage(img, offset - 20, 0, drawW, drawH);
      ctx.restore();
    };
    drawBackdrop(this.jungleImg, 1 - outpostBlend, 0.045);
    drawBackdrop(this.outpostImg, outpostBlend, 0.045);

    // Soft darkening scrim at bottom edge so foreground characters pop sharply against detailed art
    const scrim = ctx.createLinearGradient(0, GROUND_Y - 220, 0, GROUND_Y);
    scrim.addColorStop(0, 'rgba(10,16,14,0)');
    scrim.addColorStop(1, 'rgba(10,16,14,0.48)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, GROUND_Y - 220, GAME_W, 220);

    // Subtle volumetric sunbeams angling across the canopy
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const bx = 680 + i * 190 - camX * 0.02 + Math.sin(time * 0.22 + i) * 18;
      const beam = ctx.createLinearGradient(bx, 0, bx - 170, GROUND_Y);
      beam.addColorStop(0, isOutpost ? 'rgba(255,190,115,0.08)' : 'rgba(255,248,215,0.09)');
      beam.addColorStop(1, 'rgba(255,248,215,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + 85, 0);
      ctx.lineTo(bx - 120, GROUND_Y);
      ctx.lineTo(bx - 230, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawPainterlyCloud() {}

  _drawParallaxLayers(ctx, camX, level, time) {
    const isOutpost = camX > 2860;

    // Atmospheric mist band separating matte-painted backdrop from foreground combat plane
    const mist = ctx.createLinearGradient(0, GROUND_Y - 140, 0, GROUND_Y);
    mist.addColorStop(0, 'rgba(18,22,20,0)');
    mist.addColorStop(1, isOutpost ? 'rgba(42,18,12,0.44)' : 'rgba(20,38,24,0.34)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, GROUND_Y - 140, GAME_W, 140);

    // Foreground-mid palm trees framing the action plane
    for (const tr of level.trees) {
      const sx = tr.x - camX * 0.62;
      if (sx < -160 || sx > GAME_W + 160) continue;
      this._drawRealisticPalm(ctx, sx, GROUND_Y, tr.scale, time + tr.x * 0.01);
    }

    // Low creeping undergrowth ferns along the far horizon edge
    const fernShift = camX * 0.55;
    ctx.fillStyle = isOutpost ? '#191b1e' : '#1b2e19';
    for (let x = -40; x < GAME_W + 80; x += 68) {
      const wx = x + fernShift;
      const h = 22 + Math.abs(Math.sin(wx * 0.04)) * 18;
      ctx.beginPath();
      ctx.ellipse(x, GROUND_Y - 3, 46, h, 0, Math.PI, 0);
      ctx.fill();
    }
  }

  _drawRealisticPalm(ctx, x, groundY, scale, phase) {
    ctx.save();
    ctx.translate(x, groundY);
    ctx.scale(scale, scale);

    // Curved textured trunk with shaded side
    const trunkGrad = ctx.createLinearGradient(-16, 0, 26, 0);
    trunkGrad.addColorStop(0, '#3a271a');
    trunkGrad.addColorStop(0.55, '#69472e');
    trunkGrad.addColorStop(1, '#8c6340');
    ctx.fillStyle = trunkGrad;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.quadraticCurveTo(-12, -98, 12, -196);
    ctx.lineTo(28, -192);
    ctx.quadraticCurveTo(10, -98, 16, 0);
    ctx.closePath();
    ctx.fill();

    // Bark ring notches
    ctx.strokeStyle = 'rgba(24, 15, 10, 0.5)';
    ctx.lineWidth = 2;
    for (let y = -16; y > -188; y -= 14) {
      const ox = (y / -196) * 18 - 4;
      ctx.beginPath();
      ctx.moveTo(ox - 10, y);
      ctx.quadraticCurveTo(ox + 2, y + 4, ox + 14, y);
      ctx.stroke();
    }

    // Swaying frond canopy (shadow fronds behind, lit fronds in front)
    const topX = 20;
    const topY = -194;
    const sway = Math.sin(phase * 1.1) * 0.04;
    const fronds = [
      { a: -2.8 + sway, len: 92, c: '#1f3f1d' },
      { a: -2.2 + sway, len: 102, c: '#2e5926' },
      { a: -1.6 + sway, len: 84, c: '#3f7330' },
      { a: -0.9 + sway, len: 98, c: '#2d5725' },
      { a: -0.35 + sway, len: 108, c: '#4c8736' },
      { a: 0.2 + sway, len: 86, c: '#24471f' },
    ];
    for (const f of fronds) {
      ctx.save();
      ctx.translate(topX, topY);
      ctx.rotate(f.a);
      ctx.fillStyle = f.c;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(f.len * 0.45, -24, f.len, 18);
      ctx.quadraticCurveTo(f.len * 0.55, 6, 0, 6);
      ctx.closePath();
      ctx.fill();
      // Frond rib highlight
      ctx.strokeStyle = 'rgba(205, 224, 148, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.quadraticCurveTo(f.len * 0.5, -10, f.len * 0.92, 14);
      ctx.stroke();
      ctx.restore();
    }

    // Coconuts cluster
    ctx.fillStyle = '#472c18';
    ctx.beginPath();
    ctx.arc(topX - 4, topY + 6, 6, 0, Math.PI * 2);
    ctx.arc(topX + 6, topY + 8, 6, 0, Math.PI * 2);
    ctx.arc(topX + 1, topY + 13, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawAmbientMotes(ctx, camX, time) {
    const isOutpost = camX > 2860;
    for (let i = 0; i < 22; i++) {
      const mx = ((i * 97 - camX * 0.4 + time * (isOutpost ? 24 : 12)) % GAME_W + GAME_W) % GAME_W;
      const my = ((i * 53 - time * (isOutpost ? 32 : 8) + Math.sin(time + i) * 14) % (GROUND_Y - 20) + (GROUND_Y - 20)) % (GROUND_Y - 20);
      ctx.fillStyle = isOutpost ? 'rgba(255, 160, 75, 0.55)' : 'rgba(248, 244, 195, 0.35)';
      ctx.beginPath();
      ctx.arc(mx, my, isOutpost ? 2.2 : 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawGround(ctx, camX) {
    const startX = Math.floor(camX / 80) * 80 - 80;
    const endX = camX + GAME_W + 160;
    const isBase = camX > 2860;

    // Deep earth / concrete foundation gradient
    const gGrad = ctx.createLinearGradient(0, GROUND_Y, 0, GAME_H);
    if (isBase) {
      gGrad.addColorStop(0, '#4f5a60');
      gGrad.addColorStop(0.25, '#343c41');
      gGrad.addColorStop(1, '#181c1f');
    } else {
      gGrad.addColorStop(0, '#5a3d27');
      gGrad.addColorStop(0.28, '#3f2a1b');
      gGrad.addColorStop(1, '#1f150d');
    }
    ctx.fillStyle = gGrad;
    ctx.fillRect(startX, GROUND_Y, endX - startX, GAME_H - GROUND_Y + 40);

    // Top turf or military deck plate
    if (isBase) {
      ctx.fillStyle = '#6c7a82';
      ctx.fillRect(startX, GROUND_Y, endX - startX, 16);
      // Hazard chevron edge stripes
      ctx.fillStyle = '#e0a92b';
      for (let x = startX; x < endX; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, GROUND_Y + 16);
        ctx.lineTo(x + 24, GROUND_Y + 16);
        ctx.lineTo(x + 14, GROUND_Y + 26);
        ctx.lineTo(x - 10, GROUND_Y + 26);
        ctx.closePath();
        ctx.fill();
      }
      // Deck seams & rivets
      ctx.strokeStyle = 'rgba(18, 22, 24, 0.7)';
      ctx.lineWidth = 2;
      for (let x = startX; x < endX; x += 96) {
        ctx.beginPath();
        ctx.moveTo(x, GROUND_Y);
        ctx.lineTo(x, GAME_H);
        ctx.stroke();
        ctx.fillStyle = '#262d31';
        ctx.fillRect(x + 10, GROUND_Y + 40, 32, 10);
      }
    } else {
      // Rich grassy bank with blades
      const turf = ctx.createLinearGradient(0, GROUND_Y, 0, GROUND_Y + 22);
      turf.addColorStop(0, '#5b9436');
      turf.addColorStop(0.65, '#3b6822');
      turf.addColorStop(1, '#284516');
      ctx.fillStyle = turf;
      ctx.fillRect(startX, GROUND_Y, endX - startX, 20);

      // Grass tufts
      ctx.fillStyle = '#6ba840';
      for (let x = startX; x < endX; x += 26) {
        const h = 6 + Math.abs(Math.sin(x * 0.13)) * 8;
        ctx.beginPath();
        ctx.moveTo(x, GROUND_Y + 2);
        ctx.lineTo(x + 5, GROUND_Y - h);
        ctx.lineTo(x + 10, GROUND_Y + 2);
        ctx.fill();
      }

      // Embedded soil pebbles & rock strata
      for (let x = startX; x < endX; x += 58) {
        ctx.fillStyle = x % 116 === 0 ? '#5c4636' : '#2e1f14';
        ctx.beginPath();
        ctx.ellipse(x + 18, GROUND_Y + 44 + (x % 3) * 10, 14, 7, 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Ground rim highlight
    ctx.strokeStyle = isBase ? '#98a6ae' : '#85bf52';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(startX, GROUND_Y);
    ctx.lineTo(endX, GROUND_Y);
    ctx.stroke();
  }

  _drawPlatforms(ctx, platforms, camX) {
    for (const pl of platforms) {
      if (pl.x + pl.w < camX - 40 || pl.x > camX + GAME_W + 40) continue;

      // Cast drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(pl.x + 5, pl.y + 7, pl.w, pl.h);

      const isSteel = pl.style === 'steel';
      const grad = ctx.createLinearGradient(0, pl.y, 0, pl.y + pl.h);
      if (isSteel) {
        grad.addColorStop(0, '#8d9fa8');
        grad.addColorStop(0.35, '#596870');
        grad.addColorStop(1, '#2f383d');
      } else {
        grad.addColorStop(0, '#b57b42');
        grad.addColorStop(0.45, '#8a5728');
        grad.addColorStop(1, '#4c2f15');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(pl.x, pl.y, pl.w, pl.h);

      // Steel underside girder / wood support brackets
      ctx.fillStyle = isSteel ? '#252d31' : '#3a2210';
      ctx.fillRect(pl.x + 12, pl.y + pl.h, 10, 12);
      ctx.fillRect(pl.x + pl.w - 22, pl.y + pl.h, 10, 12);

      // Detail seams & bolts
      ctx.strokeStyle = '#181410';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(pl.x, pl.y, pl.w, pl.h);
      ctx.fillStyle = isSteel ? '#232a2e' : '#2e1a0c';
      for (let rx = pl.x + 16; rx < pl.x + pl.w - 12; rx += 34) {
        ctx.beginPath();
        ctx.arc(rx, pl.y + pl.h * 0.52, 2.2, 0, Math.PI * 2);
        ctx.fill();
        if (!isSteel) {
          ctx.strokeStyle = 'rgba(30,18,8,0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(rx + 16, pl.y + 2);
          ctx.lineTo(rx + 16, pl.y + pl.h - 2);
          ctx.stroke();
        }
      }
    }
  }

  _drawCrates(ctx, crates, camX, time) {
    for (const c of crates) {
      if (c.dead || c.x + c.w < camX - 40 || c.x > camX + GAME_W + 40) continue;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(c.x + c.w / 2, c.y + c.h + 1, c.w * 0.52, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Military supply crate gradient
      const cg = ctx.createLinearGradient(c.x, c.y, c.x + c.w, c.y + c.h);
      cg.addColorStop(0, '#a87c42');
      cg.addColorStop(0.5, '#7c582b');
      cg.addColorStop(1, '#4d3519');
      ctx.fillStyle = cg;
      ctx.fillRect(c.x, c.y, c.w, c.h);

      // Steel corner brackets
      ctx.fillStyle = '#363d42';
      ctx.fillRect(c.x, c.y, c.w, 6);
      ctx.fillRect(c.x, c.y + c.h - 6, c.w, 6);
      ctx.strokeStyle = '#181410';
      ctx.lineWidth = 3;
      ctx.strokeRect(c.x, c.y, c.w, c.h);

      // Diagonal timber brace
      ctx.strokeStyle = 'rgba(40,25,10,0.65)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(c.x + 6, c.y + 8);
      ctx.lineTo(c.x + c.w - 6, c.y + c.h - 8);
      ctx.stroke();

      // Pulsing supply emblem
      const w = WEAPONS[c.drop];
      const pulse = 0.85 + Math.sin(time * 5 + c.id) * 0.15;
      ctx.save();
      ctx.fillStyle = w ? w.color : '#ffca28';
      ctx.shadowColor = w ? w.color : '#ffca28';
      ctx.shadowBlur = 10 * pulse;
      ctx.beginPath();
      ctx.arc(c.x + c.w / 2, c.y + c.h / 2, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(c.x + c.w / 2, c.y + c.h / 2, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = COLORS.ink;
      ctx.font = 'bold 14px Bangers, Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(w ? w.short : '?', c.x + c.w / 2, c.y + c.h / 2 + 1);
    }
  }

  _drawPickups(ctx, pickups, time) {
    for (const pk of pickups) {
      const y = pk.y + Math.sin(pk.bob) * 5;
      const w = WEAPONS[pk.type] || WEAPONS.SPREAD;

      ctx.save();
      ctx.shadowColor = w.color;
      ctx.shadowBlur = 14 + Math.sin(time * 8) * 4;
      ctx.fillStyle = '#21262b';
      ctx.strokeStyle = w.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(pk.x - 20, y - 15, 40, 30, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = w.color;
      ctx.font = 'bold 18px Bangers, Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(w.short, pk.x, y + 1);
    }
  }

  _drawShadows(ctx, engine) {
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    for (const p of engine.players) {
      if (p.dead) continue;
      const dist = Math.max(0, GROUND_Y - (p.y + p.h));
      const sy = p.grounded ? p.y + p.h : GROUND_Y;
      const scale = Math.max(0.35, 1 - dist / 420);
      ctx.beginPath();
      ctx.ellipse(p.x + p.w / 2, sy + 1, 20 * scale, 5.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const e of engine.enemies) {
      if (e.dead || e.type === 'drone') continue;
      ctx.beginPath();
      ctx.ellipse(e.x + e.w / 2, e.y + e.h + 1, e.w * 0.52, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (engine.boss && !engine.boss.dead) {
      ctx.beginPath();
      ctx.ellipse(engine.boss.x + engine.boss.w / 2, GROUND_Y + 3, 102, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawPlayers(ctx, players, time) {
    for (const p of players) {
      if (p.dead) continue;
      if (p.invuln > 0 && Math.floor(time * 18) % 2 === 0 && p.dashTimer <= 0) continue;

      const isP1 = p.id === 1;
      const vest = isP1 ? '#b82e2a' : '#1b5fa0';
      const vestHi = isP1 ? '#df4b44' : '#3383d1';
      const pants = '#2c332d';
      const band = isP1 ? '#e8b931' : '#f08c3a';

      ctx.save();
      const cx = p.x + p.w / 2;
      const bottom = p.y + p.h;
      ctx.translate(cx, bottom);

      if (p.dashTimer > 0) {
        ctx.rotate(p.facing * 0.28);
        ctx.scale(1.08, 0.88);
      }

      const stride = p.grounded ? Math.sin(p.runCycle) : 0.7;
      const bob = p.grounded && Math.abs(stride) > 0.1 ? Math.abs(Math.cos(p.runCycle)) * -3 : 0;
      const torsoTop = (p.crouching ? -34 : -48) + bob;

      // Floating squad tag
      ctx.font = 'bold 12px Barlow Condensed, Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#14110f';
      ctx.fillText(`P${p.id}`, 0, torsoTop - 25);
      ctx.fillStyle = vestHi;
      ctx.fillText(`P${p.id}`, -1, torsoTop - 26);

      // Articulated back leg + combat boot
      ctx.save();
      ctx.translate(-3 * p.facing, p.crouching ? -14 : -21);
      ctx.rotate(-stride * 0.55);
      ctx.fillStyle = '#1f2520';
      ctx.fillRect(-4.5, 0, 9, 18);
      ctx.fillStyle = '#141210';
      ctx.fillRect(-5, 14, 12, 7);
      ctx.restore();

      // Articulated front leg + knee pad + combat boot
      ctx.save();
      ctx.translate(3 * p.facing, p.crouching ? -14 : -21);
      ctx.rotate(stride * 0.55);
      ctx.fillStyle = pants;
      ctx.fillRect(-4.5, 0, 9, 18);
      // Knee pad
      ctx.fillStyle = '#404740';
      ctx.fillRect(-5, 7, 10, 5);
      ctx.fillStyle = '#141210';
      ctx.fillRect(-5, 14, 13, 7);
      ctx.restore();

      // Tactical backpack
      ctx.fillStyle = '#3b4238';
      ctx.strokeStyle = '#14110f';
      ctx.lineWidth = 2;
      ctx.fillRect(-p.facing * 14 - 4, torsoTop + 5, 9, 20);
      ctx.strokeRect(-p.facing * 14 - 4, torsoTop + 5, 9, 20);

      // Torso with tactical plate carrier shading
      const tg = ctx.createLinearGradient(-12, torsoTop, 12, torsoTop + 26);
      tg.addColorStop(0, vestHi);
      tg.addColorStop(0.65, vest);
      tg.addColorStop(1, '#1e1917');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.roundRect(-12, torsoTop + 2, 24, p.crouching ? 19 : 27, 4);
      ctx.fill();
      ctx.stroke();

      // Ammo pouches & utility belt
      ctx.fillStyle = '#252923';
      ctx.fillRect(-12, torsoTop + (p.crouching ? 15 : 22), 24, 6);
      ctx.fillStyle = band;
      ctx.fillRect(-9, torsoTop + (p.crouching ? 14 : 21), 5, 7);
      ctx.fillRect(4, torsoTop + (p.crouching ? 14 : 21), 5, 7);

      // Head with jawline/neck shading
      ctx.fillStyle = '#d9a47c';
      ctx.beginPath();
      ctx.arc(0, torsoTop - 9, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Dark tousled hair / commando shadow brow
      ctx.fillStyle = '#221c17';
      ctx.beginPath();
      ctx.arc(0, torsoTop - 12, 10.5, Math.PI, 0);
      ctx.fill();

      // Flowing tactical bandana & multi-segment cloth tail
      ctx.fillStyle = band;
      ctx.fillRect(-10.5, torsoTop - 15, 21, 5);
      const wave1 = Math.sin(time * 15 + p.id) * 4;
      const wave2 = Math.cos(time * 15 + p.id) * 6;
      ctx.beginPath();
      ctx.moveTo(-p.facing * 9, torsoTop - 13);
      ctx.quadraticCurveTo(-p.facing * 20, torsoTop - 17 + wave1, -p.facing * 29, torsoTop - 11 + wave2);
      ctx.lineTo(-p.facing * 26, torsoTop - 5 + wave2);
      ctx.quadraticCurveTo(-p.facing * 18, torsoTop - 10 + wave1, -p.facing * 9, torsoTop - 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Determined eye + subtle face scarf
      ctx.fillStyle = '#14110f';
      ctx.fillRect(p.facing * 3, torsoTop - 9, 4, 2.5);
      ctx.fillStyle = '#333b35';
      ctx.fillRect(-8, torsoTop - 3, 16, 4);

      // Articulated weapon arm & weapon-specific gun silhouette
      const aimAngle = Math.atan2(p.aimY, p.aimX);
      ctx.save();
      ctx.translate(0, torsoTop + 12);
      ctx.rotate(aimAngle);

      // Rear shoulder/sleeve
      ctx.fillStyle = '#c8926a';
      ctx.fillRect(-3, -4, 16, 7);

      // Gun body varies by weapon
      const wId = p.weapon || 'RIFLE';
      if (wId === 'LASER') {
        ctx.fillStyle = '#2e3a42';
        ctx.fillRect(6, -5, 30, 9);
        ctx.strokeRect(6, -5, 30, 9);
        ctx.fillStyle = '#34d1d6';
        ctx.fillRect(14, -2, 18, 3);
      } else if (wId === 'SPREAD') {
        ctx.fillStyle = '#303436';
        ctx.fillRect(5, -6, 26, 11);
        ctx.strokeRect(5, -6, 26, 11);
        ctx.fillStyle = '#8b572a';
        ctx.fillRect(8, -2, 12, 6);
      } else if (wId === 'FLAME') {
        ctx.fillStyle = '#8c3b2b';
        ctx.fillRect(6, -4, 24, 9);
        ctx.fillStyle = '#d98a2b';
        ctx.fillRect(10, 4, 12, 6);
        ctx.strokeRect(6, -4, 24, 9);
      } else {
        // Assault rifle / LMG
        ctx.fillStyle = '#2b2f33';
        ctx.fillRect(5, -4, 28, 7);
        ctx.strokeRect(5, -4, 28, 7);
        ctx.fillStyle = '#181a1c';
        ctx.fillRect(14, 3, 5, 6); // magazine
      }

      // Dynamic volumetric muzzle flash cone
      if (p.muzzleTimer > 0) {
        const fg = ctx.createRadialGradient(34, 0, 2, 42, 0, 22);
        fg.addColorStop(0, 'rgba(255,255,235,0.98)');
        fg.addColorStop(0.45, 'rgba(255,190,60,0.85)');
        fg.addColorStop(1, 'rgba(255,90,20,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(31, -3);
        ctx.lineTo(58, -12);
        ctx.lineTo(52, 0);
        ctx.lineTo(58, 12);
        ctx.lineTo(31, 3);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
    }
  }

  _drawEnemies(ctx, enemies, time) {
    for (const e of enemies) {
      ctx.save();
      const flash = e.hurtFlash > 0;
      ctx.strokeStyle = '#14110f';
      ctx.lineWidth = 2;

      if (e.type === 'trooper' || e.type === 'rifleman') {
        const isElite = e.type === 'rifleman';
        const cx = e.x + e.w / 2;
        const bottom = e.y + e.h;
        ctx.translate(cx, bottom);

        const stride = e.type === 'trooper' ? Math.sin(e.anim) : 0;
        // Articulated legs
        ctx.fillStyle = flash ? '#fff' : '#242921';
        ctx.fillRect(-7 + stride * 4, -18, 7, 18);
        ctx.fillRect(1 - stride * 4, -18, 7, 18);

        // Armored torso
        ctx.fillStyle = flash ? '#fff' : isElite ? '#68302f' : '#3e4c36';
        ctx.beginPath();
        ctx.roundRect(-11, -40, 22, 24, 3);
        ctx.fill();
        ctx.stroke();

        // Tactical backpack
        ctx.fillStyle = flash ? '#fff' : '#292e28';
        ctx.fillRect(-e.facing * 13 - 2, -37, 6, 17);

        // Helmet with visor slit glow
        ctx.fillStyle = flash ? '#fff' : isElite ? '#422020' : '#2c3627';
        ctx.beginPath();
        ctx.arc(0, -47, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Glowing tactical red optic
        ctx.save();
        ctx.shadowColor = '#ff3d3d';
        ctx.shadowBlur = 8;
        ctx.fillStyle = '#ff4b4b';
        ctx.fillRect(e.facing > 0 ? 1 : -9, -49, 8, 4);
        ctx.restore();

        // Rifle barrel
        ctx.fillStyle = '#1f2326';
        ctx.fillRect(e.facing > 0 ? 2 : -26, -32, 24, 6);
        ctx.strokeRect(e.facing > 0 ? 2 : -26, -32, 24, 6);
      } else if (e.type === 'turret') {
        // Sandbag base + armored bunker
        ctx.fillStyle = flash ? '#fff' : '#857358';
        ctx.beginPath();
        ctx.roundRect(e.x - 4, e.y + 24, e.w + 8, 18, 6);
        ctx.fill();
        ctx.stroke();

        const dg = ctx.createLinearGradient(e.x, e.y + 4, e.x, e.y + 28);
        dg.addColorStop(0, flash ? '#fff' : '#7b8a92');
        dg.addColorStop(1, flash ? '#fff' : '#313a40');
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.arc(e.x + e.w / 2, e.y + 24, 20, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Swivel twin barrel
        ctx.save();
        ctx.translate(e.x + e.w / 2, e.y + 18);
        ctx.rotate(e.angle || Math.PI);
        ctx.fillStyle = '#242a2e';
        ctx.fillRect(0, -6, 30, 5);
        ctx.fillRect(0, 1, 30, 5);
        ctx.strokeRect(0, -6, 30, 12);
        // Red optic lens
        ctx.fillStyle = '#ff5252';
        ctx.beginPath();
        ctx.arc(2, 0, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (e.type === 'drone') {
        const cx = e.x + e.w / 2;
        const cy = e.y + e.h / 2;

        // Motion-blur rotor wash above drone
        ctx.fillStyle = 'rgba(220,235,235,0.22)';
        ctx.beginPath();
        ctx.ellipse(cx, cy - 22, 34 + Math.sin(time * 38) * 5, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Fuselage
        const fg = ctx.createLinearGradient(cx - 24, cy - 16, cx + 24, cy + 16);
        fg.addColorStop(0, flash ? '#fff' : '#65757d');
        fg.addColorStop(1, flash ? '#fff' : '#262f35');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 26, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Swept tail fin
        ctx.fillStyle = '#333d42';
        ctx.beginPath();
        ctx.moveTo(cx + 16, cy - 8);
        ctx.lineTo(cx + 32, cy - 16);
        ctx.lineTo(cx + 28, cy + 2);
        ctx.closePath();
        ctx.fill();

        // Glowing sensor eye
        ctx.save();
        ctx.shadowColor = '#ff3d3d';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#ff4b4b';
        ctx.beginPath();
        ctx.arc(cx - 10, cy + 1, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    }
  }

  _drawBoss(ctx, b, time) {
    ctx.save();
    const flash = b.hurtFlash > 0;
    const rage = b.phase === 2;
    ctx.strokeStyle = '#12100e';
    ctx.lineWidth = 3;

    // Armored exhaust smoke plume behind mech
    for (let i = 0; i < 4; i++) {
      const sOff = ((time * 40 + i * 24) % 96);
      ctx.fillStyle = rage
        ? `rgba(180,65,42,${0.32 - sOff / 310})`
        : `rgba(48,50,54,${0.3 - sOff / 330})`;
      ctx.beginPath();
      ctx.arc(b.x + 148 + sOff * 0.4, b.y + 8 - sOff, 14 + sOff * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Heavy tracked undercarriage
    const tg = ctx.createLinearGradient(0, b.y + 166, 0, b.y + 220);
    tg.addColorStop(0, flash ? '#fff' : '#4a5459');
    tg.addColorStop(1, flash ? '#fff' : '#1b2024');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.roundRect(b.x + 16, b.y + 168, 160, 52, 16);
    ctx.fill();
    ctx.stroke();

    // Heavy armored drive wheels
    for (let wx = b.x + 42; wx <= b.x + 150; wx += 36) {
      ctx.fillStyle = '#262c30';
      ctx.beginPath();
      ctx.arc(wx, b.y + 196, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5c666b';
      ctx.beginPath();
      ctx.arc(wx, b.y + 196, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Main sloped steel hull
    const hg = ctx.createLinearGradient(b.x, b.y + 20, b.x + b.w, b.y + 170);
    if (flash) {
      hg.addColorStop(0, '#ffffff');
      hg.addColorStop(1, '#e8e8e8');
    } else if (rage) {
      hg.addColorStop(0, '#a3362e');
      hg.addColorStop(0.55, '#66201c');
      hg.addColorStop(1, '#291211');
    } else {
      hg.addColorStop(0, '#6e7e87');
      hg.addColorStop(0.55, '#424e54');
      hg.addColorStop(1, '#232a2e');
    }
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.roundRect(b.x + 14, b.y + 26, 164, 144, 14);
    ctx.fill();
    ctx.stroke();

    // Hazard-striped shoulder plate
    ctx.fillStyle = '#e0a92b';
    ctx.fillRect(b.x + 24, b.y + 38, 142, 16);
    ctx.fillStyle = '#181410';
    for (let hx = b.x + 28; hx < b.x + 160; hx += 22) {
      ctx.beginPath();
      ctx.moveTo(hx, b.y + 38);
      ctx.lineTo(hx + 10, b.y + 38);
      ctx.lineTo(hx + 2, b.y + 54);
      ctx.lineTo(hx - 8, b.y + 54);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeRect(b.x + 24, b.y + 38, 142, 16);

    // Glowing furnace cockpit slit
    ctx.save();
    ctx.shadowColor = rage ? '#ffca28' : '#ff4e2a';
    ctx.shadowBlur = rage ? 24 : 16;
    ctx.fillStyle = rage ? '#ffe066' : '#ff5233';
    ctx.beginPath();
    ctx.roundRect(b.x + 28, b.y + 72, 68, 28, 6);
    ctx.fill();
    ctx.restore();
    ctx.strokeRect(b.x + 28, b.y + 72, 68, 28);

    // Heavy left plasma cannon
    ctx.fillStyle = '#262d31';
    ctx.fillRect(b.x - 36, b.y + 74, 62, 26);
    ctx.strokeRect(b.x - 36, b.y + 74, 62, 26);
    ctx.fillStyle = rage ? '#ffca28' : '#ff6f20';
    ctx.fillRect(b.x - 34, b.y + 82, 8, 10);

    // Exhaust stacks & top mortar turret
    ctx.fillStyle = '#333b40';
    ctx.fillRect(b.x + 136, b.y - 6, 18, 34);
    ctx.strokeRect(b.x + 136, b.y - 6, 18, 34);
    ctx.fillRect(b.x + 68, b.y - 8, 56, 36);
    ctx.strokeRect(b.x + 68, b.y - 8, 56, 36);

    ctx.restore();
  }

  _drawBullets(ctx, bullets) {
    for (const b of bullets) {
      ctx.save();
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 10;

      if (b.weapon === 'LASER') {
        ctx.fillStyle = '#34d1d6';
        ctx.fillRect(b.x - 20, b.y - 4, 40, 8);
        ctx.fillStyle = '#e8ffff';
        ctx.fillRect(b.x - 16, b.y - 1.5, 32, 3);
      } else if (b.weapon === 'FLAME') {
        const fg = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, b.r * 1.25);
        fg.addColorStop(0, '#fff4b8');
        fg.addColorStop(0.55, '#ff6f20');
        fg.addColorStop(1, 'rgba(180,30,10,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r * 1.25, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Tracer core with crisp outer halo
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fffce0';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawParticles(ctx, particles) {
    for (const pt of particles) {
      const ratio = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = ratio;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r * (0.45 + ratio * 0.65), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawPods(ctx, pods, time) {
    for (const pd of pods) {
      const cx = pd.x + pd.w / 2;
      const cy = pd.y + pd.h / 2;
      const w = WEAPONS[pd.drop] || WEAPONS.SPREAD;

      ctx.save();
      // Thruster exhaust flame
      const flame = 10 + Math.sin(time * 32) * 5;
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.moveTo(pd.x + 2, cy - 6);
      ctx.lineTo(pd.x - flame - 8, cy);
      ctx.lineTo(pd.x + 2, cy + 6);
      ctx.closePath();
      ctx.fill();

      // Armored aerial capsule
      ctx.shadowColor = w.color;
      ctx.shadowBlur = 16;
      const pg = ctx.createLinearGradient(pd.x, pd.y, pd.x, pd.y + pd.h);
      pg.addColorStop(0, '#96a6b0');
      pg.addColorStop(0.5, '#424f57');
      pg.addColorStop(1, '#1d2429');
      ctx.fillStyle = pg;
      ctx.strokeStyle = '#14110f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(pd.x, pd.y, pd.w, pd.h, 12);
      ctx.fill();
      ctx.stroke();

      // Glowing center weapon core
      ctx.fillStyle = w.color;
      ctx.beginPath();
      ctx.arc(cx + 2, cy, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#14110f';
      ctx.font = 'bold 14px Bangers, Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(w.short, cx + 2, cy + 1);
    }
  }

  _drawWaves(ctx, waves) {
    for (const wv of waves) {
      const alpha = Math.max(0, wv.life / wv.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = wv.color;
      ctx.shadowColor = wv.color;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 8 * alpha + 2;
      ctx.beginPath();
      ctx.arc(wv.x, wv.y, wv.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawCaptions(ctx, captions) {
    for (const cap of captions) {
      const alpha = Math.min(1, (cap.life / cap.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cap.x, cap.y);
      ctx.rotate(cap.angle);
      ctx.font = `bold ${cap.size}px Bangers, Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#14110f';
      ctx.strokeText(cap.text, 0, 0);
      ctx.fillStyle = cap.color;
      ctx.fillText(cap.text, 0, 0);
      ctx.restore();
    }
  }
}
