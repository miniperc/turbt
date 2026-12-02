// ============================================================================
// FILE: renderer.js — TURBT ENDOSCOPIC CYSTOSCOPY, BLADDER MAP & HISTOLOGY VIEW
// ============================================================================
function resizeAll() {
  [scopeCanvas, mapCanvas, histCanvas].forEach(c => {
    const r = c.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.floor(r.width * dpr), h = Math.floor(r.height * dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  });
}

let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - lastT) / 1000);
  lastT = now;

  // Decay sparks & obturator kick camera shake
  if (state.sparkTimer > 0) state.sparkTimer = Math.max(0, state.sparkTimer - dt);
  if (state.screenShake > 0) state.screenShake = Math.max(0, state.screenShake - dt * 2.4);

  // Active bleeders steadily cloud irrigation fluid ("Red-Out"!)
  let totalBleedRate = 0;
  state.bleeders.forEach(b => { if (b.active) totalBleedRate += b.rate; });
  if (totalBleedRate > 0) {
    state.bloodCloud = Math.min(0.82, state.bloodCloud + totalBleedRate * dt * 0.45);
  } else if (state.bloodCloud > 0) {
    state.bloodCloud = Math.max(0, state.bloodCloud - dt * 0.04); // gentle continuous saline washout
  }

  // Drift resected tissue chips upward in saline irrigation
  state.chipsFloating.forEach(ch => {
    ch.x += ch.vx * dt;
    ch.y += ch.vy * dt;
    if (ch.y < -0.95) ch.y = 0.85;
  });

  resizeAll();
  drawEndoscopeView(scCtx, scopeCanvas.width, scopeCanvas.height, now * 0.001);
  drawBladderMap(mpCtx, mapCanvas.width, mapCanvas.height);
  drawHistologicCrossSection(hsCtx, histCanvas.width, histCanvas.height);

  requestAnimationFrame(loop);
}

// ----------------------------------------------------------------------------
// 1. ENDOSCOPIC CYSTOSCOPY & RESECTOSCOPE MONITOR
// ----------------------------------------------------------------------------
function drawEndoscopeView(ctx, w, h, tSec) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Obturator Nerve Kick violent screen shake!
  const shakeX = state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake * 28 : 0;
  const shakeY = state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake * 28 : 0;

  const cx = w / 2 + shakeX;
  const cy = h * 0.47 + shakeY;
  const rad = Math.min(w, h) * 0.43;
  const c = getCurrentCase();
  const effWall = getEffectiveWallThicknessMm();

  // Outer endoscopic black housing & optical bevel ring
  ctx.beginPath(); ctx.arc(cx, cy, rad + 4, 0, Math.PI * 2);
  ctx.fillStyle = '#020408'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#1e293b'; ctx.stroke();

  // Clip to Circular Cystoscope Field
  ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.clip();

  // A. UROTHELIAL MUCOSA BACKGROUND (White Light vs. Photodynamic Blue Light / NBI!)
  const bg = ctx.createRadialGradient(cx, cy - rad * 0.1, rad * 0.08, cx, cy, rad);
  if (state.blueLightOn) {
    bg.addColorStop(0, '#1e3a8a');
    bg.addColorStop(0.65, '#112255');
    bg.addColorStop(1, '#060c24');
  } else {
    bg.addColorStop(0, '#f4a8a2');
    bg.addColorStop(0.68, '#d47470');
    bg.addColorStop(1, '#6e282a');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle branching submucosal urothelial blood vessels
  ctx.save();
  ctx.strokeStyle = state.blueLightOn ? 'rgba(56, 189, 248, 0.22)' : 'rgba(185, 28, 28, 0.22)';
  ctx.lineWidth = Math.max(1, rad * 0.006);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rad * 0.95, cy + Math.sin(a) * rad * 0.95);
    ctx.quadraticCurveTo(
      cx + Math.cos(a + 0.2) * rad * 0.55,
      cy + Math.sin(a + 0.2) * rad * 0.55,
      cx + Math.cos(a - 0.1) * rad * 0.22,
      cy + Math.sin(a - 0.1) * rad * 0.22
    );
    ctx.stroke();
  }
  ctx.restore();

  // Vertical shift if Dome/Anterior tumor is out of reach (pushed down cleanly when 70° lens + Suprapubic ON!)
  let reachShiftY = 0;
  if (c.needs70Lens || c.needsSuprapubic) {
    if (state.lensDeg !== 70) reachShiftY -= 0.42;
    if (!state.suprapubicOn) reachShiftY -= 0.24;
  }
  const toSc = (wx, wy) => ({ x: cx + wx * rad, y: cy + (wy + reachShiftY) * rad });

  // B. ZONE-SPECIFIC ANATOMICAL LANDMARKS
  // 1. Bladder Diverticulum Dark Ostium Ring (Case 5)
  if (c.pathologyType === 'diverticular') {
    ctx.beginPath(); ctx.arc(cx, cy, rad * 0.78, 0, Math.PI * 2);
    ctx.lineWidth = rad * 0.12; ctx.strokeStyle = 'rgba(65, 20, 25, 0.55)'; ctx.stroke();
  }

  // 2. Bladder Dome 12 O'Clock Air Bubble (Case 3 & Case 7)
  if (c.needs70Lens) {
    const pBub = toSc(0.0, -0.76);
    ctx.beginPath(); ctx.ellipse(pBub.x, pBub.y, rad * 0.28, rad * 0.14, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('12 O\'CLOCK AIR BUBBLE (DOME)', pBub.x, pBub.y + 4);
  }

  // 3. Interureteric Ridge & Left Ureteric Orifice (Case 4)
  if (c.overOrifice && c.orificePos) {
    const pOr = toSc(c.orificePos.x, c.orificePos.y);
    ctx.beginPath();
    ctx.moveTo(cx - rad * 0.7, pOr.y + rad * 0.1);
    ctx.quadraticCurveTo(cx, pOr.y - rad * 0.05, cx + rad * 0.7, pOr.y + rad * 0.1);
    ctx.lineWidth = rad * 0.06; ctx.strokeStyle = 'rgba(153, 27, 27, 0.25)'; ctx.stroke();

    // Slit-like Ureteric Orifice
    ctx.beginPath(); ctx.ellipse(pOr.x, pOr.y, rad * 0.065, rad * 0.028, -0.35, 0, Math.PI * 2);
    ctx.fillStyle = state.orificeCoagulated ? '#e2e8f0' : '#450a0a'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = state.orificeCoagulated ? '#94a3b8' : '#fca5a5'; ctx.stroke();

    // Gentle urine efflux swirl if orifice is NOT thermally coagulated!
    if (!state.orificeCoagulated && Math.sin(tSec * 2.4) > 0.3) {
      ctx.beginPath(); ctx.arc(pOr.x - rad * 0.04, pOr.y - rad * 0.03, rad * 0.05, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.25)'; ctx.fill();
    }
  }

  // C. LIVE 18x18 TISSUE-LAYER RESECTION BED (TUMOR -> LAMINA -> DETRUSOR -> FAT/PERITONEUM)
  const N = state.gridSize;
  const cellPx = (1.64 / (N - 1)) * rad;

  for (let r = 0; r < N; r++) {
    const wy = gridIdxToWorld(r);
    for (let col = 0; col < N; col++) {
      const wx = gridIdxToWorld(col);
      const p = toSc(wx, wy);
      const th = state.tumorGrid[r][col];
      const wd = state.wallCutGrid[r][col];
      const cis = state.cisGrid[r][col];

      // 1. Wall Resection Crater Layers (Beneath Mucosa)
      if (wd >= effWall) {
        // FULL-THICKNESS PERFORATION!
        if (c.isIntraperitoneal) {
          // Dark Peritoneal Cavity Void!
          ctx.beginPath(); ctx.arc(p.x, p.y, cellPx * 0.72, 0, Math.PI * 2);
          ctx.fillStyle = '#05070b'; ctx.fill();
          ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1.5; ctx.stroke();
        } else {
          // Extraperitoneal Yellow Perivesical Fat Lobules & Dark Cobwebs!
          ctx.beginPath(); ctx.arc(p.x, p.y, cellPx * 0.72, 0, Math.PI * 2);
          ctx.fillStyle = '#d97706'; ctx.fill();
          ctx.beginPath(); ctx.arc(p.x - 2, p.y - 2, cellPx * 0.42, 0, Math.PI * 2);
          ctx.fillStyle = '#facc15'; ctx.fill();
          ctx.strokeStyle = '#451a03'; ctx.lineWidth = 1; ctx.stroke();
        }
      } else if (c.hasDetrusor && wd >= 1.2) {
        // EXPOSED DETRUSOR MUSCLE (Criss-crossing white-pink muscularis propria bundles!)
        ctx.beginPath(); ctx.arc(p.x, p.y, cellPx * 0.68, 0, Math.PI * 2);
        ctx.fillStyle = state.blueLightOn ? '#1e293b' : '#b85c62'; ctx.fill();
        ctx.strokeStyle = state.blueLightOn ? 'rgba(148,163,184,0.6)' : 'rgba(255, 228, 230, 0.72)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(p.x - cellPx * 0.45, p.y - cellPx * 0.3); ctx.lineTo(p.x + cellPx * 0.45, p.y + cellPx * 0.3);
        ctx.moveTo(p.x - cellPx * 0.35, p.y + cellPx * 0.38); ctx.lineTo(p.x + cellPx * 0.35, p.y - cellPx * 0.38);
        ctx.stroke();
      } else if (wd > 0.1) {
        // Exposed Smooth Pale Lamina Propria / Cauterized Base
        ctx.beginPath(); ctx.arc(p.x, p.y, cellPx * 0.65, 0, Math.PI * 2);
        ctx.fillStyle = state.blueLightOn ? 'rgba(30, 41, 59, 0.65)' : 'rgba(180, 115, 108, 0.65)'; ctx.fill();
      }

      // 2. Hidden Flat Carcinoma in Situ (CIS) Patch (Case 8 — glows neon-magenta in Blue Light!)
      if (cis > 0) {
        ctx.beginPath(); ctx.arc(p.x, p.y, cellPx * 0.72, 0, Math.PI * 2);
        ctx.fillStyle = state.blueLightOn ? 'rgba(255, 30, 130, 0.78)' : 'rgba(220, 38, 38, 0.13)';
        ctx.fill();
      }

      // 3. Exophytic Papillary Fronds or Broad Sessile Nodules
      if (th > 0.08) {
        const sizeF = Math.min(1.15, 0.42 + (th / c.tumorHeightMm) * 0.78);
        const frR = cellPx * 0.74 * sizeF;
        const swayX = c.pathologyType === 'sessile' ? 0 : Math.sin(tSec * 2.2 + r + col) * 1.8;

        ctx.beginPath();
        ctx.arc(p.x + swayX, p.y, frR, 0, Math.PI * 2);
        if (state.blueLightOn) {
          ctx.fillStyle = 'rgba(255, 42, 133, 0.88)';
        } else if (c.pathologyType === 'sessile') {
          ctx.fillStyle = '#c84b52';
        } else {
          ctx.fillStyle = '#f28b92';
        }
        ctx.fill();

        // Papillary vascular frond core detail
        ctx.beginPath();
        ctx.arc(p.x + swayX - frR * 0.18, p.y - frR * 0.18, frR * 0.36, 0, Math.PI * 2);
        ctx.fillStyle = state.blueLightOn ? 'rgba(255, 190, 220, 0.6)' : 'rgba(255, 220, 225, 0.55)';
        ctx.fill();
      }
    }
  }

  // D. ACTIVE ARTERIAL / VENOUS BLEEDERS (Pulsating Crimson Jets!)
  state.bleeders.forEach((b, idx) => {
    if (!b.active) return;
    const pb = toSc(b.x, b.y);
    const pulse = 0.65 + 0.35 * Math.sin(tSec * 10 + idx);
    ctx.beginPath();
    ctx.arc(pb.x, pb.y, 4.5 + pulse * 4, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(220, 20, 35, ${0.85 * pulse})`;
    ctx.fill();
    // Swirling blood plume
    ctx.beginPath();
    ctx.moveTo(pb.x, pb.y);
    ctx.quadraticCurveTo(pb.x + 12 * pulse, pb.y - 16, pb.x + 22, pb.y - 32 * pulse);
    ctx.lineWidth = 4.5 * pulse; ctx.strokeStyle = 'rgba(185, 28, 28, 0.55)'; ctx.lineCap = 'round'; ctx.stroke();
  });

  // E. FLOATING RESECTED TISSUE CHIPS
  state.chipsFloating.forEach(ch => {
    const pch = { x: cx + ch.x * rad, y: cy + ch.y * rad };
    ctx.beginPath(); ctx.ellipse(pch.x, pch.y, ch.size, ch.size * 0.45, ch.x * 2, 0, Math.PI * 2);
    ctx.fillStyle = ch.isMuscle ? 'rgba(254, 202, 202, 0.8)' : 'rgba(244, 143, 148, 0.78)';
    ctx.fill();
  });

  // F. BLOOD CLOUD ("RED-OUT" IRRIGATION OBSCURATION)
  if (state.bloodCloud > 0.01) {
    ctx.fillStyle = `rgba(153, 15, 25, ${state.bloodCloud.toFixed(2)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // G. 26 Fr RESECTOSCOPE TUNGSTEN WIRE LOOP & LIVE CUT / COAG SPARKS
  const lx = cx + state.loopX * rad;
  const ly = cy + state.loopY * rad;
  const loopW = rad * 0.17;

  // Dual ceramic/insulated arms coming up from the 6 o'clock scope sheath
  ctx.save();
  ctx.strokeStyle = '#334155'; ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(cx - rad * 0.08, cy + rad * 1.05); ctx.lineTo(lx - loopW * 0.72, ly + 8);
  ctx.moveTo(cx + rad * 0.08, cy + rad * 1.05); ctx.lineTo(lx + loopW * 0.72, ly + 8);
  ctx.stroke();

  // Yellow/Blue Ceramic Insulated Tips
  ctx.fillStyle = state.energyMode === 'bipolar' ? '#38bdf8' : '#facc15';
  ctx.beginPath(); ctx.arc(lx - loopW * 0.72, ly + 8, 3.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(lx + loopW * 0.72, ly + 8, 3.8, 0, Math.PI * 2); ctx.fill();

  // Tungsten U-Loop Wire
  const isFiring = state.sparkTimer > 0;
  ctx.beginPath();
  ctx.arc(lx, ly + 8, loopW * 0.75, Math.PI, 0, false);
  ctx.lineWidth = isFiring ? 4.2 : 2.6;
  ctx.strokeStyle = isFiring
    ? (state.activePedal === 'cut' ? '#fef08a' : '#60a5fa')
    : '#e2e8f0';
  if (isFiring) {
    ctx.shadowColor = state.activePedal === 'cut' ? '#facc15' : '#3b82f6';
    ctx.shadowBlur = 16;
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Active Plasma Sparks & Bubbles when firing!
  if (isFiring) {
    for (let s = 0; s < 7; s++) {
      const sx = lx + (Math.random() - 0.5) * loopW * 1.5;
      const sy = ly + (Math.random() - 0.5) * 18;
      ctx.beginPath(); ctx.arc(sx, sy, 2 + Math.random() * 2.8, 0, Math.PI * 2);
      ctx.fillStyle = state.activePedal === 'cut' ? '#fef9c3' : '#93c5fd';
      ctx.fill();
    }
  }
  ctx.restore();

  // Soft Optical Lens Edge Shadow
  const rim = ctx.createRadialGradient(cx, cy, rad * 0.78, cx, cy, rad);
  rim.addColorStop(0, 'rgba(0,0,0,0)');
  rim.addColorStop(1, 'rgba(0,0,0,0.68)');
  ctx.fillStyle = rim; ctx.fillRect(0, 0, w, h);

  ctx.restore();
}

// ----------------------------------------------------------------------------
// 2. BLADDER ANATOMICAL MAP (SHOWS VOLUME DISTENSION, OBTURATOR NERVE & DOME)
// ----------------------------------------------------------------------------
function drawBladderMap(ctx, w, h) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#080e1a'; ctx.fillRect(0, 0, w, h);

  const c = getCurrentCase();
  const cx = w * 0.5, cy = h * 0.52;
  // Bladder visibly inflates/deflates with state.bladderVolMl (50..420 mL)!
  const distendScale = 0.72 + ((state.bladderVolMl - 50) / 370) * 0.44;
  const rx = Math.min(w * 0.34, h * 0.42) * distendScale;
  const ry = Math.min(w * 0.32, h * 0.40) * distendScale;

  // Peritoneal Reflection (Red Dashed Dome Roof!)
  ctx.beginPath();
  ctx.arc(cx, cy + 4, rx + 8, Math.PI * 1.15, Math.PI * 1.85);
  ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#fca5a5'; ctx.font = 'bold 9.5px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('PERITONEUM (12 O\'CLOCK DOME)', cx, Math.max(13, cy - ry - 14));

  // Right & Left Obturator Nerves running just outside the lateral walls!
  const nerveOffset = Math.min(w * 0.40, h * 0.46) + 8;
  ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(cx - nerveOffset, cy - ry * 0.7); ctx.lineTo(cx - nerveOffset + 6, cy + ry * 0.7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + nerveOffset, cy - ry * 0.7); ctx.lineTo(cx + nerveOffset - 6, cy + ry * 0.7); ctx.stroke();
  ctx.fillStyle = '#fde047'; ctx.font = 'bold 9px sans-serif';
  ctx.fillText('R. Obturator N.', cx - nerveOffset - 2, cy - ry * 0.7 - 5);
  ctx.fillText('L. Obturator N.', cx + nerveOffset + 2, cy - ry * 0.7 - 5);

  // Bladder Silhouette (Indents at Dome if Suprapubic Pressure is ON!)
  const domeDip = state.suprapubicOn ? ry * 0.36 : 0;
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry + domeDip);
  ctx.bezierCurveTo(cx + rx * 1.25, cy - ry, cx + rx * 1.2, cy + ry * 0.85, cx + 10, cy + ry);
  ctx.lineTo(cx - 10, cy + ry);
  ctx.bezierCurveTo(cx - rx * 1.2, cy + ry * 0.85, cx - rx * 1.25, cy - ry, cx, cy - ry + domeDip);
  ctx.closePath();
  ctx.fillStyle = 'rgba(225, 95, 105, 0.22)'; ctx.fill();
  ctx.lineWidth = state.bladderVolMl > 260 ? 2 : 4; // Wall visibly thins when over-distended!
  ctx.strokeStyle = '#f87171'; ctx.stroke();

  if (state.suprapubicOn) {
    ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 10px sans-serif';
    ctx.fillText('⬇ ✋ SUPRAPUBIC PRESSURE', cx, cy - ry + domeDip - 6);
  }

  // Trigone & Ureteric Orifices (5 & 7 o'clock)
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath(); ctx.arc(cx - rx * 0.34, cy + ry * 0.55, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + rx * 0.34, cy + ry * 0.55, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#94a3b8'; ctx.font = '8.5px sans-serif';
  ctx.fillText('R.UO', cx - rx * 0.34 - 14, cy + ry * 0.55 + 3);
  ctx.fillText('L.UO', cx + rx * 0.34 + 14, cy + ry * 0.55 + 3);

  // Plot Active Tumor Position on Bladder Map
  const zoneCoords = {
    posterior: { x: cx, y: cy + 8 },
    posterior_sessile: { x: cx + 12, y: cy + 8 },
    right_lat: { x: cx - rx * 0.88, y: cy },
    dome: { x: cx, y: cy - ry + domeDip + 8 },
    anterior: { x: cx, y: cy - ry + domeDip + 14 },
    trigone_left: { x: cx + rx * 0.34, y: cy + ry * 0.52 },
    diverticulum: { x: cx - rx * 1.05, y: cy + 12 },
    multifocal_cis: { x: cx - 8, y: cy + 10 }
  };
  const tp = zoneCoords[c.zone] || { x: cx, y: cy };
  ctx.beginPath(); ctx.arc(tp.x, tp.y, 9, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(239, 68, 68, 0.82)'; ctx.fill();
  ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.stroke();

  if (c.hasCIS) {
    ctx.beginPath(); ctx.arc(tp.x + 24, tp.y - 14, 6, 0, Math.PI * 2);
    ctx.fillStyle = state.blueLightOn ? '#ff2a85' : 'rgba(248,113,113,0.35)'; ctx.fill();
    ctx.fillStyle = '#f9a8d4'; ctx.fillText('CIS', tp.x + 24, tp.y - 22);
  }
  ctx.restore();
}

// ----------------------------------------------------------------------------
// 3. LIVE HISTOLOGIC WALL-DEPTH CROSS-SECTION (TRAINING CHEAT VIEW)
// ----------------------------------------------------------------------------
function drawHistologicCrossSection(ctx, w, h) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#060a10'; ctx.fillRect(0, 0, w, h);

  const c = getCurrentCase();
  const effWall = getEffectiveWallThicknessMm();

  // Sample exact tissue column directly under the user's current loop (loopX, loopY)
  const colIdx = Math.max(0, Math.min(state.gridSize - 1, Math.round(((state.loopX + 0.82) / 1.64) * (state.gridSize - 1))));
  const rowIdx = Math.max(0, Math.min(state.gridSize - 1, Math.round(((state.loopY + 0.82) / 1.64) * (state.gridSize - 1))));
  const curTumorMm = state.tumorGrid[rowIdx] ? state.tumorGrid[rowIdx][colIdx] : 0;
  const curWallCutMm = state.wallCutGrid[rowIdx] ? state.wallCutGrid[rowIdx][colIdx] : 0;

  const pxPerMm = Math.min((h - 46) / 11.5, 18);
  const mucosaY = h * 0.40;
  const padX = 16;
  const barW = w - 32;

  // Draw Histologic Wall Layers Below Mucosa Line (mucosaY)
  // Layer A: Lamina Propria (0..1.2mm)
  const laminaH = Math.min(1.2, effWall) * pxPerMm;
  ctx.fillStyle = 'rgba(244, 168, 162, 0.25)';
  ctx.fillRect(padX, mucosaY, barW, laminaH);

  // Layer B: Detrusor Muscle (1.2mm .. effWall) — ABSENT in Case 5 Diverticulum!
  const wallBottomY = mucosaY + effWall * pxPerMm;
  if (c.hasDetrusor && effWall > 1.2) {
    ctx.fillStyle = 'rgba(185, 65, 75, 0.45)';
    ctx.fillRect(padX, mucosaY + laminaH, barW, wallBottomY - (mucosaY + laminaH));
  }

  // Layer C: Perivesical Fat OR Intraperitoneal Cavity below the wall!
  ctx.fillStyle = c.isIntraperitoneal ? 'rgba(15, 23, 42, 0.95)' : 'rgba(234, 179, 8, 0.22)';
  ctx.fillRect(padX, wallBottomY, barW, h - wallBottomY - 12);

  // Layer Boundary Lines & Labels
  ctx.font = 'bold 9.8px sans-serif'; ctx.textAlign = 'left';
  ctx.strokeStyle = '#f87171'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(padX, mucosaY); ctx.lineTo(padX + barW, mucosaY); ctx.stroke();
  ctx.fillStyle = '#fca5a5'; ctx.fillText('Urothelium / Lamina Propria (0.0 – 1.2 mm)', padX + 6, mucosaY + 11);

  if (c.hasDetrusor) {
    ctx.fillStyle = '#fecaca';
    ctx.fillText(`DETRUSOR MUSCLE (Target for Jar 2 Deep Base — Total Wall: ${effWall} mm)`, padX + 6, mucosaY + laminaH + 14);
  } else {
    ctx.fillStyle = '#fde047';
    ctx.fillText(`⚠️ DIVERTICULUM: ZERO DETRUSOR MUSCLE! (Wall Only ${effWall} mm Thick!)`, padX + 6, mucosaY + laminaH + 10);
  }

  ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2; ctx.setLineDash([5, 3]);
  ctx.beginPath(); ctx.moveTo(padX, wallBottomY); ctx.lineTo(padX + barW, wallBottomY); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = c.isIntraperitoneal ? '#f87171' : '#fde047';
  ctx.fillText(
    c.isIntraperitoneal ? '🚨 PERITONEAL CAVITY (INTRAPERITONEAL PERFORATION ZONE!)' : '⚠️ YELLOW PERIVESICAL FAT (EXTRAPERITONEAL PERFORATION ZONE!)',
    padX + 6, wallBottomY + 14
  );

  // Draw Exophytic Tumor Mound & Cut Crater at Current Loop Column
  const midX = w * 0.5;
  if (curTumorMm > 0.05) {
    const tH = curTumorMm * pxPerMm;
    ctx.beginPath();
    ctx.moveTo(midX - 55, mucosaY);
    ctx.quadraticCurveTo(midX, mucosaY - tH * 1.4, midX + 55, mucosaY);
    ctx.closePath();
    ctx.fillStyle = 'rgba(244, 114, 130, 0.72)'; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.fillText(`Exophytic Tumor (${curTumorMm.toFixed(1)} mm)`, midX, Math.max(14, mucosaY - tH * 0.8 - 4));
  }

  // Current Cut Surface & Next Bite Preview Bracket!
  const curSurfaceY = curTumorMm > 0.05
    ? mucosaY - curTumorMm * pxPerMm
    : mucosaY + curWallCutMm * pxPerMm;

  if (curWallCutMm > 0.05) {
    ctx.fillStyle = '#060a10';
    ctx.fillRect(midX - 36, mucosaY, 72, Math.min(h - mucosaY, curWallCutMm * pxPerMm));
  }

  const nextCutY = curSurfaceY + state.biteDepthMm * pxPerMm;
  ctx.strokeStyle = nextCutY >= wallBottomY ? '#ef4444' : '#facc15';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(midX - 30, curSurfaceY); ctx.lineTo(midX + 30, curSurfaceY); ctx.stroke();

  ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(midX - 24, nextCutY); ctx.lineTo(midX + 24, nextCutY); ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = nextCutY >= wallBottomY ? '#f87171' : '#fde047';
  ctx.font = 'bold 10px monospace'; ctx.textAlign = 'right';
  ctx.fillText(
    nextCutY >= wallBottomY ? `⚠️ NEXT ${state.biteDepthMm.toFixed(1)}MM BITE WILL PERFORATE!` : `Next Bite: ${state.biteDepthMm.toFixed(1)}mm`,
    padX + barW - 4, 15
  );

  ctx.restore();
}

// Boot Simulator
initCase(0);
requestAnimationFrame(loop);
// === END OF FILE renderer.js ===
