// ============================================================================
// FILE: engine.js — TURBT CUTTING PHYSICS, OBTURATOR REFLEX & PATHOLOGY REVIEW
// ============================================================================
const scopeCanvas = document.getElementById('scopeCanvas');
const mapCanvas = document.getElementById('mapCanvas');
const histCanvas = document.getElementById('histCanvas');
const scCtx = scopeCanvas.getContext('2d');
const mpCtx = mapCanvas.getContext('2d');
const hsCtx = histCanvas.getContext('2d');

scopeCanvas.style.touchAction = 'none';
mapCanvas.style.touchAction = 'none';

let alertTimeout = null;
function showScopeAlert(msg, bgCol = '#b91c1c', durationMs = 2600) {
  const el = document.getElementById('scopeAlert');
  if (!el) return;
  el.textContent = msg;
  el.style.background = bgCol;
  el.style.color = '#fff';
  el.style.border = '1px solid rgba(255,255,255,0.35)';
  el.style.display = 'block';
  clearTimeout(alertTimeout);
  alertTimeout = setTimeout(() => { el.style.display = 'none'; }, durationMs);
}

function getCurrentCase() {
  return TURBT_CASES[state.caseIdx];
}

// Over-distending the bladder stretches the bladder wall paper-thin (up to 45% thinner at 420 mL!)
function getEffectiveWallThicknessMm() {
  const c = getCurrentCase();
  const volFactor = state.bladderVolMl <= 160
    ? 1.0
    : Math.max(0.55, 1.0 - ((state.bladderVolMl - 160) / 260) * 0.45);
  return Math.round(c.wallThicknessMm * volFactor * 10) / 10;
}

// Check if Dome / Anterior Wall tumor is physically reachable by the resectoscope loop
function getReachStatus() {
  const c = getCurrentCase();
  if (!c.needs70Lens && !c.needsSuprapubic) return { ok: true, msg: '' };
  if (state.lensDeg !== 70) {
    return { ok: false, msg: '⚠️ OUT OF VIEW: Switch to [70° Lens] to visualize the 12 o\'clock Dome / Anterior Wall!' };
  }
  if (!state.suprapubicOn && state.bladderVolMl > 180) {
    return { ok: false, msg: '⚠️ OUT OF LOOP REACH: Bladder is too full! Drain to ~130 mL and turn ON [✋ Suprapubic Pressure]!' };
  }
  if (!state.suprapubicOn) {
    return { ok: false, msg: '⚠️ BARELY OUT OF REACH: Click [✋ Suprapubic Pressure: ON] so your assistant pushes the dome down to the loop!' };
  }
  return { ok: true, msg: '' };
}

function gridIdxToWorld(i) {
  // Maps grid index 0..(gridSize-1) to normalized endoscopic coordinates [-0.82, +0.82]
  return -0.82 + (i / (state.gridSize - 1)) * 1.64;
}

function getTumorClearancePct() {
  let rem = 0;
  for (let r = 0; r < state.gridSize; r++) {
    for (let k = 0; k < state.gridSize; k++) rem += state.tumorGrid[r][k];
  }
  return Math.max(0, Math.min(100, Math.round((1 - rem / Math.max(0.01, state.initialTumorVol)) * 100)));
}

function getCisClearancePct() {
  if (!state.initialCisCells) return 100;
  let rem = 0;
  for (let r = 0; r < state.gridSize; r++) {
    for (let k = 0; k < state.gridSize; k++) if (state.cisGrid[r][k] > 0) rem++;
  }
  return Math.max(0, Math.min(100, Math.round((1 - rem / state.initialCisCells) * 100)));
}

function getActiveBleederCount() {
  return state.bleeders.filter(b => b.active).length;
}

// ============================================================================
// INITIALIZE CLINICAL SCENARIO & PROCEDURAL 2D TISSUE GRID
// ============================================================================
function initCase(idx) {
  state.caseIdx = idx;
  const c = getCurrentCase();
  state.viewZone = c.zone;

  // Set realistic starting traps depending on case!
  state.lensDeg = 30;
  state.suprapubicOn = false;
  state.blueLightOn = false;
  // In Case 2 (Lateral Wall), start with Monopolar & 240 mL so the trainee has to recognize and fix the Obturator Trap!
  state.energyMode = (idx === 1) ? 'monopolar' : 'bipolar';
  state.obtBlockOn = false;
  state.powerW = (idx === 1) ? 120 : 100;
  state.bladderVolMl = (idx === 1 || idx === 2) ? 260 : 160;
  state.biteDepthMm = 1.2;
  state.footMode = 'cut';
  state.activePedal = null;
  state.sparkTimer = 0;

  state.activeJar = 1;
  state.jar1Chips = 0;
  state.jar2Chips = 0;
  state.muscleSampledInJar1 = false;
  state.muscleSampledInJar2 = false;

  state.loopX = 0.0;
  state.loopY = 0.30;
  state.bleeders = [];
  state.bloodCloud = 0.0;
  state.chipsFloating = [];

  state.obturatorKicks = 0;
  state.screenShake = 0;
  state.extraperitonealPerf = false;
  state.intraperitonealPerf = false;
  state.orificeCoagulated = false;
  state.orificeCutCleanly = false;
  state.totalCuts = 0;
  state.totalCoags = 0;
  state.blindRevealed = false;

  // Build 18x18 Tissue Grid (Tumor height + Wall cut depth + Optional Flat CIS)
  const N = state.gridSize;
  state.tumorGrid = [];
  state.wallCutGrid = [];
  state.cisGrid = [];
  let sumVol = 0, cisCount = 0;

  for (let r = 0; r < N; r++) {
    const wy = gridIdxToWorld(r);
    const tRow = [], wRow = [], cisRow = [];
    for (let col = 0; col < N; col++) {
      const wx = gridIdxToWorld(col);
      const dist = Math.hypot(wx - c.tumorCenter.x, wy - c.tumorCenter.y);
      let th = 0;
      if (dist < c.tumorRadius) {
        const norm = 1 - (dist / c.tumorRadius) ** 2;
        const jitter = 0.88 + 0.24 * Math.sin(r * 2.1 + col * 1.7);
        th = Math.max(0.4, c.tumorHeightMm * Math.sqrt(norm) * jitter);
        sumVol += th;
      }
      tRow.push(th);
      wRow.push(0.0);

      let isCis = 0;
      if (c.hasCIS && c.cisCenter) {
        const dCis = Math.hypot(wx - c.cisCenter.x, wy - c.cisCenter.y);
        if (dCis < c.cisRadius) { isCis = 1.0; cisCount++; }
      }
      cisRow.push(isCis);
    }
    state.tumorGrid.push(tRow);
    state.wallCutGrid.push(wRow);
    state.cisGrid.push(cisRow);
  }
  state.initialTumorVol = sumVol || 1;
  state.initialCisCells = cisCount;

  const rev = document.getElementById('turbtReviewModal');
  if (rev) rev.style.display = 'none';

  syncAllUI();
  updateGuideAndTelemetry();
}

function resetCase() { initCase(state.caseIdx); }

// ============================================================================
// CORE RESECTOSCOPE LOOP CUTTING & COAGULATION PHYSICS
// ============================================================================
function applyLoopAction(mode) {
  const c = getCurrentCase();
  const reach = getReachStatus();
  if (!reach.ok) {
    showScopeAlert(reach.msg, '#b45309', 2600);
    return;
  }

  state.activePedal = mode;
  state.sparkTimer = 0.22;

  const effWall = getEffectiveWallThicknessMm();
  const loopR = 0.17; // Resectoscope 26Fr loop cutting radius on normalized view

  // --------------------------------------------------------------------------
  // MODE A: BLUE PEDAL — COAGULATION / HEMOSTASIS
  // --------------------------------------------------------------------------
  if (mode === 'coag') {
    state.totalCoags++;

    // TRAP CHECK (Case 4): Coagulating over the Ureteric Orifice -> Thermal Stricture!
    if (c.overOrifice && c.orificePos) {
      if (Math.hypot(state.loopX - c.orificePos.x, state.loopY - c.orificePos.y) < 0.16) {
        state.orificeCoagulated = true;
        showScopeAlert('🚨 THERMAL INJURY TO LEFT URETERIC ORIFICE! Use PURE CUT only over an orifice!', '#b91c1c', 3200);
      }
    }

    // Seal nearby active bleeders
    let sealed = 0;
    state.bleeders.forEach(b => {
      if (b.active && Math.hypot(b.x - state.loopX, b.y - state.loopY) < 0.22) {
        b.active = false;
        sealed++;
      }
    });

    // Lightly fulgurate flat CIS or thin residual base
    for (let r = 0; r < state.gridSize; r++) {
      const wy = gridIdxToWorld(r);
      for (let col = 0; col < state.gridSize; col++) {
        const wx = gridIdxToWorld(col);
        if (Math.hypot(wx - state.loopX, wy - state.loopY) < loopR) {
          if (state.cisGrid[r][col] > 0) state.cisGrid[r][col] = 0;
          if (state.tumorGrid[r][col] > 0 && state.tumorGrid[r][col] < 0.7) state.tumorGrid[r][col] = 0;
        }
      }
    }

    if (sealed > 0) showScopeAlert(`✓ Coagulated ${sealed} active bleeder(s)!`, '#15803d', 1200);
    updateGuideAndTelemetry();
    return;
  }

  // --------------------------------------------------------------------------
  // MODE B: YELLOW PEDAL — PURE CUT RESECTION
  // --------------------------------------------------------------------------
  state.totalCuts++;

  // 1. OBTURATOR NERVE REFLEX CHECK (Lateral Wall Tumors — Case 2!)
  let extraKickDepth = 0;
  if (c.obturatorRisk > 0 && !state.obtBlockOn) {
    let prob = 0.0;
    if (state.energyMode === 'monopolar') prob += 0.45 * c.obturatorRisk;
    else prob += 0.08 * c.obturatorRisk; // Bipolar reduces but doesn't 100% eliminate kick if bladder overdistended + high power!
    if (state.bladderVolMl > 200) prob += 0.30 * c.obturatorRisk;
    if (state.powerW > 95) prob += 0.20 * c.obturatorRisk;

    if (Math.random() < prob) {
      state.obturatorKicks++;
      state.screenShake = 1.0;
      extraKickDepth = 3.2; // Uncontrolled lateral kick slams loop deep into wall!
      showScopeAlert('⚡ VIOLENT OBTURATOR NERVE KICK! Use Bipolar + Half-Full Bladder (140mL) + Obturator Block!', '#b91c1c', 3600);
    }
  }

  // Check clean cut over Ureteric Orifice (Case 4)
  if (c.overOrifice && c.orificePos && Math.hypot(state.loopX - c.orificePos.x, state.loopY - c.orificePos.y) < 0.16) {
    state.orificeCutCleanly = true;
  }

  const cutAmount = state.biteDepthMm + extraKickDepth;
  let cutTumor = false, hitMuscle = false, perforatedNow = false;

  for (let r = 0; r < state.gridSize; r++) {
    const wy = gridIdxToWorld(r);
    for (let col = 0; col < state.gridSize; col++) {
      const wx = gridIdxToWorld(col);
      const dist = Math.hypot(wx - state.loopX, wy - state.loopY);
      if (dist > loopR) continue;

      const falloff = Math.max(0.35, 1 - (dist / loopR) * 0.55);
      let remBite = cutAmount * falloff;

      // Clear flat CIS patch if touching it
      if (state.cisGrid[r][col] > 0) {
        state.cisGrid[r][col] = 0;
        cutTumor = true;
      }

      // Layer 1: Shave Exophytic Tumor first
      if (state.tumorGrid[r][col] > 0) {
        cutTumor = true;
        const shaved = Math.min(state.tumorGrid[r][col], remBite);
        state.tumorGrid[r][col] -= shaved;
        remBite -= shaved;
      }

      // Layer 2..4: Cut into Bladder Wall (Mucosa -> Lamina Propria -> Detrusor -> Perforation!)
      if (remBite > 0.05) {
        state.wallCutGrid[r][col] += remBite;
        const depth = state.wallCutGrid[r][col];

        // Detrusor Muscle sits between ~1.2 mm and effWall (EXCEPT in Case 5 Diverticulum which has NO detrusor!)
        if (c.hasDetrusor && depth >= 1.2 && depth < effWall) {
          hitMuscle = true;
        }
        // Full-thickness Perforation!
        if (depth >= effWall) {
          perforatedNow = true;
        }
      }
    }
  }

  // Record Specimen Jar Chips & Muscle Sampling
  if (cutTumor || hitMuscle) {
    if (state.activeJar === 1) {
      state.jar1Chips++;
      if (hitMuscle) state.muscleSampledInJar1 = true;
    } else {
      state.jar2Chips++;
      if (hitMuscle) state.muscleSampledInJar2 = true;
    }
    state.chipsFloating.push({
      x: state.loopX + (Math.random() - 0.5) * 0.12,
      y: state.loopY + (Math.random() - 0.5) * 0.12,
      vx: (Math.random() - 0.5) * 0.18,
      vy: -0.08 - Math.random() * 0.12,
      size: 5 + Math.random() * 5,
      isMuscle: hitMuscle
    });
    if (state.chipsFloating.length > 26) state.chipsFloating.shift();
  }

  // Spawn active arterial/venous bleeders proportionally to tumor vascularity
  if ((cutTumor || hitMuscle) && Math.random() < 0.24 * c.vascularity && getActiveBleederCount() < 5) {
    state.bleeders.push({
      x: state.loopX + (Math.random() - 0.5) * 0.09,
      y: state.loopY + (Math.random() - 0.5) * 0.09,
      rate: (0.04 + Math.random() * 0.04) * c.vascularity,
      active: true
    });
  }

  if (perforatedNow) {
    if (c.isIntraperitoneal) {
      state.intraperitonealPerf = true;
      showScopeAlert('🚨 INTRAPERITONEAL DOME PERFORATION! Peritoneal cavity breached — Surgical emergency!', '#991b1b', 4500);
    } else {
      state.extraperitonealPerf = true;
      showScopeAlert('⚠️ EXTRAPERITONEAL PERFORATION! Yellow perivesical fat / cobwebs visible — Stop cutting deeply!', '#b91c1c', 4000);
    }
  } else if (hitMuscle && state.activeJar === 2) {
    showScopeAlert('✓ Detrusor Muscle Fibers Sampled into Jar 2 (Deep Base)!', '#15803d', 1500);
  }

  updateGuideAndTelemetry();
}

function resectCurrentSwipe() {
  applyLoopAction(state.footMode);
}

function flushBladder() {
  state.bloodCloud = 0.0;
  state.chipsFloating = [];
  if (state.bladderVolMl > 180) {
    state.bladderVolMl = 150;
  }
  showScopeAlert('💧 Ellik Evacuator Flush Complete — Irrigation Clear & Chips Evacuated!', '#0284c7', 1400);
  syncAllUI();
  updateGuideAndTelemetry();
}

// ============================================================================
// UI CONTROLS & EVENT BINDINGS
// ============================================================================
(function populateCasesDropdown() {
  const sel = document.getElementById('caseSelect');
  if (sel) {
    sel.innerHTML = TURBT_CASES.map((c, idx) => `<option value="${idx}">${c.name}</option>`).join('');
    sel.addEventListener('change', e => initCase(parseInt(e.target.value, 10)));
  }
})();

function setLens(deg) {
  state.lensDeg = deg;
  document.getElementById('btnLens30').classList.toggle('active', deg === 30);
  document.getElementById('btnLens70').classList.toggle('active', deg === 70);
  syncAllUI(); updateGuideAndTelemetry();
}

function toggleSuprapubic() {
  state.suprapubicOn = !state.suprapubicOn;
  const b = document.getElementById('btnSuprapubic');
  b.textContent = `✋ Suprapubic Pressure: ${state.suprapubicOn ? 'ON' : 'OFF'}`;
  b.classList.toggle('active', state.suprapubicOn);
  syncAllUI(); updateGuideAndTelemetry();
}

function toggleBlueLight() {
  state.blueLightOn = !state.blueLightOn;
  const b = document.getElementById('btnBlueLight');
  b.textContent = `🔵 Blue Light / NBI: ${state.blueLightOn ? 'ON' : 'OFF'}`;
  b.classList.toggle('blue-light-on', state.blueLightOn);
}

function toggleExamMode() {
  state.examMode = !state.examMode;
  const b = document.getElementById('examModeBtn');
  b.textContent = `🎓 Exam Mode: ${state.examMode ? 'ON' : 'OFF'}`;
  b.classList.toggle('exam-on', state.examMode);
  state.blindMode = state.examMode;
  state.blindRevealed = false;
  syncCheatOverlay();
  updateGuideAndTelemetry();
}

function toggleCheatView() {
  state.blindMode = !state.blindMode;
  state.blindRevealed = false;
  syncCheatOverlay();
}

function syncCheatOverlay() {
  const ov = document.getElementById('cheatBlindOverlay');
  const b = document.getElementById('blindBtn');
  const hide = state.blindMode && !state.blindRevealed;
  if (ov) ov.style.display = hide ? 'flex' : 'none';
  if (b) {
    b.textContent = hide ? '👁️ Show Cheat View' : '🙈 Hide Cheat View';
    b.style.background = hide ? '#15803d' : '#b45309';
  }
}

function setEnergy(mode) {
  state.energyMode = mode;
  document.getElementById('btnEnergyMono').classList.toggle('active', mode === 'monopolar');
  document.getElementById('btnEnergyBi').classList.toggle('active', mode === 'bipolar');
  syncAllUI(); updateGuideAndTelemetry();
}

function toggleObturatorBlock() {
  state.obtBlockOn = !state.obtBlockOn;
  const b = document.getElementById('btnObtBlock');
  b.textContent = `Obt. Block: ${state.obtBlockOn ? 'ON' : 'OFF'}`;
  b.classList.toggle('active', state.obtBlockOn);
  updateGuideAndTelemetry();
}

function setFootMode(mode) {
  state.footMode = mode;
  document.getElementById('btnModeCut').className = mode === 'cut' ? 'cut-active' : '';
  document.getElementById('btnModeCoag').className = mode === 'coag' ? 'coag-active' : '';
}

function selectSpecimenJar(jarNum) {
  state.activeJar = jarNum;
  document.getElementById('jar1Box').classList.toggle('selected-jar', jarNum === 1);
  document.getElementById('jar2Box').classList.toggle('selected-jar', jarNum === 2);
  updateGuideAndTelemetry();
}

document.getElementById('sPower').addEventListener('input', e => { state.powerW = parseInt(e.target.value, 10); syncAllUI(); updateGuideAndTelemetry(); });
document.getElementById('sVol').addEventListener('input', e => { state.bladderVolMl = parseInt(e.target.value, 10); syncAllUI(); updateGuideAndTelemetry(); });
document.getElementById('sBite').addEventListener('input', e => { state.biteDepthMm = parseFloat(e.target.value); syncAllUI(); updateGuideAndTelemetry(); });

// Mouse & Keyboard Controls on Endoscopic Scope Monitor
let isPointerDownOnScope = false;
let lastCutTick = 0;

function updateLoopFromScopeEvent(e) {
  const rect = scopeCanvas.getBoundingClientRect();
  const cx = rect.width / 2, cy = rect.height * 0.47;
  const rad = Math.min(rect.width, rect.height) * 0.43;
  const nx = (e.clientX - rect.left - cx) / rad;
  const ny = (e.clientY - rect.top - cy) / rad;
  const len = Math.hypot(nx, ny);
  if (len > 0.85) { state.loopX = (nx / len) * 0.85; state.loopY = (ny / len) * 0.85; }
  else { state.loopX = nx; state.loopY = ny; }
}

scopeCanvas.addEventListener('contextmenu', e => e.preventDefault());
scopeCanvas.addEventListener('pointerdown', e => {
  if (e.target.tagName === 'BUTTON') return;
  updateLoopFromScopeEvent(e);
  isPointerDownOnScope = true;
  const action = (e.button === 2) ? 'coag' : state.footMode;
  applyLoopAction(action);
  lastCutTick = performance.now();
});
scopeCanvas.addEventListener('pointermove', e => {
  updateLoopFromScopeEvent(e);
  if (!isPointerDownOnScope) return;
  const now = performance.now();
  if (now - lastCutTick > 165) {
    applyLoopAction(state.footMode);
    lastCutTick = now;
  }
});
window.addEventListener('pointerup', () => { isPointerDownOnScope = false; });

scopeCanvas.addEventListener('wheel', e => {
  e.preventDefault();
  state.biteDepthMm = Math.round(Math.max(0.4, Math.min(3.2, state.biteDepthMm + (e.deltaY < 0 ? 0.2 : -0.2))) * 10) / 10;
  syncAllUI();
}, { passive: false });

window.addEventListener('keydown', e => {
  if (e.code === 'KeyC') { setFootMode('cut'); applyLoopAction('cut'); }
  else if (e.code === 'KeyB') { setFootMode('coag'); applyLoopAction('coag'); }
  else if (e.code === 'Space' && document.activeElement.tagName !== 'BUTTON') { e.preventDefault(); applyLoopAction(state.footMode); }
  else if (e.code === 'ArrowUp') { e.preventDefault(); state.biteDepthMm = Math.round(Math.min(3.2, state.biteDepthMm + 0.2) * 10) / 10; syncAllUI(); }
  else if (e.code === 'ArrowDown') { e.preventDefault(); state.biteDepthMm = Math.round(Math.max(0.4, state.biteDepthMm - 0.2) * 10) / 10; syncAllUI(); }
});

function syncAllUI() {
  const c = getCurrentCase();
  const effW = getEffectiveWallThicknessMm();
  document.getElementById('sPower').value = state.powerW;
  document.getElementById('vPower').textContent = `${state.powerW} W (${state.powerW <= 80 ? 'Low/Safe' : (state.powerW >= 120 ? 'High' : 'Std')})`;
  document.getElementById('sVol').value = state.bladderVolMl;
  document.getElementById('vVol').textContent = `${state.bladderVolMl} mL (Wall: ${effW}mm)`;
  document.getElementById('sBite').value = state.biteDepthMm;
  document.getElementById('vBite').textContent = `${state.biteDepthMm.toFixed(1)} mm (${state.biteDepthMm <= 0.8 ? 'Shave' : (state.biteDepthMm >= 2.0 ? 'Deep!' : 'Std')})`;

  const volLabel = state.bladderVolMl < 90 ? 'Collapsed' : (state.bladderVolMl > 220 ? 'Over-Full!' : 'Half-Full');
  document.getElementById('volPill').textContent = `Bladder: ${state.bladderVolMl} mL (${volLabel})`;
  document.getElementById('volPill').style.color = state.bladderVolMl > 220 ? '#f87171' : '#e2e8f0';
  document.getElementById('scopeReadout').textContent = `${state.lensDeg}° Lens | ${state.energyMode.toUpperCase()} ${state.powerW}W | Wall ${effW}mm`;
  document.getElementById('zoneLabel').textContent = `Zone: ${c.zoneLabel}`;

  document.getElementById('btnEnergyMono').classList.toggle('active', state.energyMode === 'monopolar');
  document.getElementById('btnEnergyBi').classList.toggle('active', state.energyMode === 'bipolar');
  document.getElementById('btnLens30').classList.toggle('active', state.lensDeg === 30);
  document.getElementById('btnLens70').classList.toggle('active', state.lensDeg === 70);
  document.getElementById('btnSuprapubic').textContent = `✋ Suprapubic Pressure: ${state.suprapubicOn ? 'ON' : 'OFF'}`;
  document.getElementById('btnSuprapubic').classList.toggle('active', state.suprapubicOn);
  document.getElementById('btnObtBlock').textContent = `Obt. Block: ${state.obtBlockOn ? 'ON' : 'OFF'}`;
  document.getElementById('btnObtBlock').classList.toggle('active', state.obtBlockOn);
}

function updateGuideAndTelemetry() {
  const c = getCurrentCase();
  const clearPct = getTumorClearancePct();
  const cisPct = getCisClearancePct();
  const bleedN = getActiveBleederCount();

  document.getElementById('clearPill').textContent = c.hasCIS
    ? `Tumor: ${clearPct}% | CIS: ${cisPct}%`
    : `Tumor Cleared: ${clearPct}%`;
  document.getElementById('bleedPill').textContent = `Bleeders: ${bleedN}`;
  document.getElementById('bleedPill').style.color = bleedN === 0 ? '#4ade80' : '#f87171';

  document.getElementById('jar1Stats').textContent = `Chips: ${state.jar1Chips} | ${state.activeJar === 1 ? 'ACTIVE' : 'Standby'}`;
  document.getElementById('jar2Stats').textContent = c.hasDetrusor
    ? `Muscle: ${state.muscleSampledInJar2 ? '✓ YES' : 'NO'} | ${state.activeJar === 2 ? 'ACTIVE' : 'Standby'}`
    : `⚠️ NO MUSCLE IN DIVERTICULUM!`;

  const topStrip = document.getElementById('topBriefStrip');
  if (topStrip) {
    topStrip.innerHTML = `
      <div><b>Scenario:</b> ${c.clinicalBrief}</div>
      <div style="color:${state.examMode ? '#c084fc' : '#fde047'};">
        ${state.examMode ? '🎓 EXAM MODE: Wall cross-section & tricks hidden. Complete safe resection & staging!' : `<b>Key Risk:</b> ${c.trap}`}
      </div>
    `;
  }

  const pbBox = document.getElementById('casePlaybookBox');
  if (pbBox) {
    pbBox.innerHTML = state.examMode
      ? `<div style="color:#c084fc;font-weight:700;">🎓 Exam Mode Active: Rely on visual endoscopic layers!</div>`
      : `<div style="color:#fde047;background:rgba(234,179,8,0.1);padding:3px 6px;border-radius:3px;border-left:2px solid #eab308;"><b>💡 Trick:</b> ${c.trick}</div>`;
  }

  const steps = [
    { done: (!c.needs70Lens || state.lensDeg === 70) && (!c.needsSuprapubic || state.suprapubicOn) && (c.obturatorRisk < 0.5 || (state.energyMode === 'bipolar' && state.bladderVolMl <= 180)), text: "1. Optimize Setup (Lens, Suprapubic, Bipolar/Obt. Block, Volume ~150mL)." },
    { done: clearPct >= 88 && (!c.hasCIS || cisPct >= 80), text: c.hasCIS ? "2. Toggle [🔵 Blue Light], clear exophytic tumor & flat CIS patch." : "2. Shave exophytic tumor into [Jar 1: Main Tumor]." },
    { done: c.hasDetrusor ? state.muscleSampledInJar2 : (!state.extraperitonealPerf && clearPct >= 85), text: c.hasDetrusor ? "3. Switch to [Jar 2: Deep Base] & sample Detrusor Muscle cleanly." : "3. STOP at Mucosa! Do NOT dig for muscle inside diverticulum!" },
    { done: bleedN === 0 && state.totalCuts > 0, text: "4. Seal all bleeders with [Blue Pedal: Coag] & click [Finish TURBT]." }
  ];

  let curFound = false;
  document.getElementById('coachList').innerHTML = steps.map(s => {
    let cls = 'coach-item', sym = '[ ]';
    if (!state.examMode && s.done) { cls += ' done'; sym = '[✓]'; }
    else if (!curFound) { cls += ' active'; sym = '[→]'; curFound = true; }
    return `<li class="${cls}"><span>${sym}</span><span>${s.text}</span></li>`;
  }).join('');

  const hBox = document.getElementById('liveHintBox');
  if (hBox) {
    const reach = getReachStatus();
    if (!reach.ok) hBox.innerHTML = `<b style="color:#fbbf24;">${reach.msg}</b>`;
    else if (state.bloodCloud > 0.45) hBox.innerHTML = `<b style="color:#f87171;">🩸 Vision Cloudy ("Red-Out"):</b> Click <b>[💧 Ellik Flush]</b> and switch to <b>[Blue Pedal: Coag]</b> to seal active bleeders!`;
    else if (c.hasCIS && !state.blueLightOn) hBox.innerHTML = `<b>💡 Hint:</b> High-grade cytology is positive—click <b>[🔵 Blue Light / NBI]</b> to inspect the mucosa for hidden flat CIS!`;
    else if (clearPct >= 85 && c.hasDetrusor && !state.muscleSampledInJar2) hBox.innerHTML = `<b style="color:#fde047;">🧪 Next Step:</b> Exophytic tumor is cleared! Click <b>[Jar 2: Deep Base]</b> and take 1–2 controlled bites to sample <b>Detrusor Muscle</b> without perforating!`;
    else if (bleedN > 0) hBox.innerHTML = `<b>💡 Hemostasis:</b> ${bleedN} active bleeder(s) detected. Switch to <b>[Blue Pedal: Coag]</b> (or Right-Click) directly on each red jet!`;
    else hBox.innerHTML = `<b>💡 Tip:</b> Left-drag across the tumor with <b>Yellow Pedal (Cut)</b>. Watch the bladder wall layers cleanly!`;
  }
}

// ============================================================================
// AUTOMATIC PATHOLOGY & OSATS SAFETY DEBRIEF
// ============================================================================
function finishTURBT() {
  state.blindRevealed = true;
  syncCheatOverlay();
  const c = getCurrentCase();
  const clearPct = getTumorClearancePct();
  const cisPct = getCisClearancePct();
  const bleedN = getActiveBleederCount();

  let score = 100;
  const feedback = [];

  if (clearPct < 85) { score -= 30; feedback.push(`<b>Incomplete Tumor Resection (${clearPct}% cleared):</b> Residual exophytic tumor left behind causes early recurrence. Aim for &ge;90% complete resection.`); }
  else { feedback.push(`<b>Excellent Tumor Clearance (${clearPct}%):</b> Exophytic tumor completely debulked down to the base.`); }

  if (c.hasCIS && cisPct < 75) {
    score -= 22;
    feedback.push(`<b>Missed Flat Carcinoma in Situ (CIS — Only ${cisPct}% cleared):</b> Always toggle <b>Blue Light / NBI</b> when cytology is high-grade to detect and resect flat CIS!`);
  }

  if (c.hasDetrusor) {
    if (state.muscleSampledInJar2) {
      feedback.push(`<b>Gold-Standard Fractional Staging:</b> Separate <b>Jar 2 (Deep Base)</b> specimen successfully contains <b>Detrusor Muscle</b> for accurate T1 vs. T2 staging!`);
    } else if (state.muscleSampledInJar1) {
      score -= 8;
      feedback.push(`<b>Detrusor Present (Mixed in Jar 1):</b> You sampled detrusor muscle, but mixing it into Jar 1 instead of a separate <b>Jar 2 (Deep Base)</b> makes margin assessment harder for the pathologist.`);
    } else {
      score -= 25;
      feedback.push(`<b>Missing Detrusor Muscle (Inadequate Staging!):</b> Pathology shows NO muscularis propria in the specimen—this forces an unnecessary repeat TURBT within 4 weeks!`);
    }
  } else {
    if (!state.extraperitonealPerf && !state.intraperitonealPerf) {
      feedback.push(`<b>Masterful Diverticular Safety:</b> You recognized that bladder diverticula lack a detrusor muscle layer and avoided digging deep!`);
    }
  }

  if (state.intraperitonealPerf) {
    score -= 55;
    feedback.push(`<b>CRITICAL: INTRAPERITONEAL BLADDER PERFORATION (Dome):</b> Full-thickness breach into the peritoneal cavity! Requires immediate cessation of irrigation and urgent laparoscopic/open surgical closure.`);
  } else if (state.extraperitonealPerf) {
    score -= 35;
    feedback.push(`<b>EXTRAPERITONEAL BLADDER PERFORATION:</b> Yellow perivesical fat / cobwebs exposed. Requires immediate cessation of resection, hemostasis, and prolonged Foley catheter drainage (5–7 days) + avoiding intravesical chemo (Mitomycin C)!`);
  }

  if (state.obturatorKicks > 0) {
    score -= 20;
    feedback.push(`<b>Obturator Nerve Reflex Triggered (${state.obturatorKicks}×):</b> On lateral wall tumors under spinal anesthesia, always switch to <b>Bipolar</b>, keep bladder half-full (~140 mL), lower power, and request an <b>Obturator Block</b>!`);
  }
  if (state.orificeCoagulated) {
    score -= 30;
    feedback.push(`<b>Ureteric Orifice Thermal Injury:</b> Coagulating directly over the ureteric orifice causes severe ureteral stricture and hydronephrosis! Always use <b>PURE CUT ONLY</b> across an orifice.`);
  }
  if (bleedN > 0) {
    score -= 12;
    feedback.push(`<b>Incomplete Hemostasis (${bleedN} active bleeders remaining):</b> Seal all arterial bleeders with Blue Pedal Coag before finishing to prevent clot retention!`);
  }

  const grade = score >= 90 ? 'A' : (score >= 78 ? 'B' : (score >= 62 ? 'C' : (score >= 45 ? 'D' : 'F')));
  document.getElementById('revCaseTitle').textContent = c.name;
  document.getElementById('revVerdictSub').textContent = `Tumor: ${clearPct}% | Detrusor in Jar 2: ${state.muscleSampledInJar2 ? 'YES' : 'NO'} | Perf: ${state.intraperitonealPerf ? 'INTRAPERITONEAL' : (state.extraperitonealPerf ? 'EXTRAPERITONEAL' : 'NONE')} | Bleeders: ${bleedN}`;
  const gBadge = document.getElementById('revGradeBadge');
  gBadge.textContent = grade;
  gBadge.style.color = { A: '#4ade80', B: '#facc15', C: '#fb923c', D: '#f87171', F: '#ef4444' }[grade];

  document.getElementById('revCompareBody').innerHTML = `
    <tr><td><b>Tumor Resection</b></td><td>${clearPct}%${c.hasCIS ? ` (CIS: ${cisPct}%)` : ''}</td><td>&ge;90% Complete</td><td>${clearPct >= 88 ? '<span style="color:#4ade80">Complete Resection</span>' : '<span style="color:#f87171">Residual Tumor</span>'}</td></tr>
    <tr><td><b>Detrusor Staging</b></td><td>Jar 2 Muscle: ${state.muscleSampledInJar2 ? 'YES' : 'NO'}</td><td>${c.hasDetrusor ? 'Separate Jar 2 Muscle' : 'Superficial Only (No Muscle)'}</td><td>${(c.hasDetrusor ? state.muscleSampledInJar2 : !state.extraperitonealPerf) ? '<span style="color:#4ade80">Accurate</span>' : '<span style="color:#fbbf24">Suboptimal</span>'}</td></tr>
    <tr><td><b>Bladder Integrity</b></td><td>${state.intraperitonealPerf ? 'Intraperitoneal Perf!' : (state.extraperitonealPerf ? 'Extraperitoneal Perf!' : 'Intact Wall')}</td><td>Zero Perforation</td><td>${(!state.intraperitonealPerf && !state.extraperitonealPerf) ? '<span style="color:#4ade80">Safe for Single-Dose Chemo</span>' : '<span style="color:#f87171">NO Intravesical Chemo!</span>'}</td></tr>
    <tr><td><b>Safety &amp; Hemostasis</b></td><td>Bleeders: ${bleedN} | Kicks: ${state.obturatorKicks}</td><td>0 Bleeders / 0 Kicks</td><td>${(bleedN === 0 && state.obturatorKicks === 0 && !state.orificeCoagulated) ? '<span style="color:#4ade80">Textbook Safety</span>' : '<span style="color:#f87171">Complication Risk</span>'}</td></tr>
  `;
  document.getElementById('revHowToImprove').innerHTML = feedback.map(f => `<li>${f}</li>`).join('');
  document.getElementById('revCaseNotes').innerHTML = `<li><b>Anatomical Pearl:</b> ${c.pearl}</li><li><b>Key Technique:</b> ${c.trick}</li>`;
  document.getElementById('turbtReviewModal').style.display = 'flex';
}
// === END OF FILE engine.js ===
