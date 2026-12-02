// ============================================================================
// FILE: cases.js — 8-CASE CLINICAL TURBT CURRICULUM & ANATOMICAL SAFETY ENGINE
// ============================================================================
const TURBT_CASES = [
  {
    id: 0,
    name: "Case 1: Classic Posterior Wall Papillary Tumor (2.5 cm Ta/T1)",
    zone: "posterior",
    zoneLabel: "Posterior Wall (6 o'clock)",
    clinicalBrief: "64M with painless gross hematuria. 2.5 cm exophytic papillary tumor on the posterior wall, well away from both ureteric orifices.",
    pathologyType: "papillary",
    wallThicknessMm: 5.5,      // Normal detrusor thickness at 150 mL
    tumorHeightMm: 4.8,        // Exophytic papillary fronds above mucosa
    hasDetrusor: true,         // Must obtain detrusor muscle in Jar 2!
    obturatorRisk: 0.0,        // Zero obturator risk on posterior wall
    isIntraperitoneal: false,  // Extraperitoneal fat if perforated
    needs70Lens: false,
    needsSuprapubic: false,
    overOrifice: false,
    hasCIS: false,
    vascularity: 1.0,
    tumorCenter: { x: 0.0, y: 0.05 }, // Normalized endoscope field coords (-1..1)
    tumorRadius: 0.44,
    trap: "Resecting everything into one jar without taking a separate deep base biopsy containing detrusor muscle (leads to understaging and mandatory repeat TURBT!).",
    trick: "Fractional Resection: Shave the exophytic papillary fronds cleanly down to the pale lamina propria into Jar 1, then click [Jar 2: Deep Base] and take 1–2 controlled bites showing criss-crossing white-pink detrusor muscle fibers!",
    pearl: "In standard posterior wall papillary tumors, keep bladder volume half-full (~150 mL) and resect in smooth, rhythmic strokes toward the scope sheath. Always confirm detrusor muscle in the deep base specimen."
  },
  {
    id: 1,
    name: "Case 2: Right Lateral Wall Tumor (Obturator Nerve Reflex Trap!)",
    zone: "right_lat",
    zoneLabel: "Right Lateral Wall (9 o'clock)",
    clinicalBrief: "58M under spinal anesthesia (NO muscle relaxant!). 2.4 cm papillary tumor directly over the right lateral wall adjacent to the obturator nerve.",
    pathologyType: "papillary",
    wallThicknessMm: 5.0,
    tumorHeightMm: 4.5,
    hasDetrusor: true,
    obturatorRisk: 0.95,       // EXTREME obturator kick risk if Monopolar + overfull + high power + no block!
    isIntraperitoneal: false,
    needs70Lens: false,
    needsSuprapubic: false,
    overOrifice: false,
    hasCIS: false,
    vascularity: 1.1,
    tumorCenter: { x: -0.18, y: 0.0 },
    tumorRadius: 0.42,
    trap: "Using Monopolar current, high power (>100W), or an over-distended bladder (>220 mL) without an Obturator Block triggers a violent adductor jerk ('Obturator Kick') that slams your hot loop right through the lateral wall!",
    trick: "The 4-Step Obturator Defense: (1) Switch to Bipolar (Saline), (2) Keep bladder half-full (~120–150 mL) so the wall stays away from the nerve, (3) Drop power to 60–80W, and (4) Click [Obt. Block: ON] (or request GA paralysis)!",
    pearl: "Spinal anesthesia blocks pain sensation but does NOT block the motor obturator reflex! Always deflate the bladder to ~130 mL and use bipolar or an obturator nerve block on lateral wall tumors."
  },
  {
    id: 2,
    name: "Case 3: Bladder Dome Tumor at 12 O'Clock (Intraperitoneal Perf Trap!)",
    zone: "dome",
    zoneLabel: "Bladder Dome (12 o'clock Air Bubble)",
    clinicalBrief: "68F with a 2.0 cm papillary tumor directly at the 12 o'clock bladder dome right next to the air bubble. Covered directly by peritoneum!",
    pathologyType: "papillary",
    wallThicknessMm: 3.6,      // Thin dome wall!
    tumorHeightMm: 4.0,
    hasDetrusor: true,
    obturatorRisk: 0.0,
    isIntraperitoneal: true,   // Perforation here breaches the PERITONEAL CAVITY (bowel / surgical emergency!)
    needs70Lens: true,
    needsSuprapubic: true,     // Out of reach unless bladder is half-full AND Suprapubic Pressure is ON!
    overOrifice: false,
    hasCIS: false,
    vascularity: 0.9,
    tumorCenter: { x: 0.0, y: -0.34 },
    tumorRadius: 0.36,
    trap: "Trying to reach a dome tumor in a full bladder with a 30° lens without suprapubic pressure—AND taking a deep 2.5mm bite through the thin 3.6mm dome causes a catastrophic INTRAPERITONEAL PERFORATION!",
    trick: "Dome Reach & Thin-Wall Rule: Keep bladder nearly empty/half-full (100–140 mL), switch to [70° Lens], click [✋ Suprapubic Pressure: ON] to push the dome down to your loop, and use shallow 0.8–1.0 mm bites!",
    pearl: "Unlike lateral wall extraperitoneal perforations (which heal with a Foley catheter), a dome perforation is INTRAPERITONEAL and typically requires urgent laparoscopic/open surgical closure."
  },
  {
    id: 3,
    name: "Case 4: Tumor Overlying Left Ureteric Orifice (Stricture Trap!)",
    zone: "trigone_left",
    zoneLabel: "Trigone / Left Ureteric Orifice (5 o'clock)",
    clinicalBrief: "61M with a 2.2 cm papillary tumor completely covering the Left Ureteric Orifice at 5 o'clock on the interureteric ridge.",
    pathologyType: "papillary",
    wallThicknessMm: 6.2,      // Thick muscular trigone
    tumorHeightMm: 4.2,
    hasDetrusor: true,
    obturatorRisk: 0.0,
    isIntraperitoneal: false,
    needs70Lens: false,
    needsSuprapubic: false,
    overOrifice: true,         // COAGULATING over the orifice triggers thermal stricture penalty!
    orificePos: { x: 0.12, y: 0.14 },
    hasCIS: false,
    vascularity: 1.0,
    tumorCenter: { x: 0.12, y: 0.12 },
    tumorRadius: 0.40,
    trap: "Firing BLUE PEDAL (Coagulation) directly on top of the ureteric orifice to stop oozing! Thermal coagulation scars the intramural ureter shut, causing silent hydronephrosis and kidney loss!",
    trick: "The Pure-Cut Orifice Rule: Resect cleanly straight across the ureteric orifice using PURE CUT (Yellow Pedal) ONLY—NEVER apply coagulation directly onto the orifice! Watch for clear urine efflux afterward.",
    pearl: "Cleanly cutting across a ureteric orifice with pure cut current leaves a wide patulous orifice (causing harmless reflux), whereas coagulating it causes irreversible ureteral stricture!"
  },
  {
    id: 4,
    name: "Case 5: Tumor Inside a Bladder Diverticulum (Zero-Muscle Wall Trap!)",
    zone: "diverticulum",
    zoneLabel: "Right Posterolateral Diverticulum",
    clinicalBrief: "72M with BPH and a 1.8 cm papillary tumor growing inside a thin-walled bladder diverticulum. WARNING: Diverticula lack detrusor muscle!",
    pathologyType: "diverticular",
    wallThicknessMm: 2.0,      // Paper-thin mucosa + serosa ONLY (NO DETRUSOR MUSCLE!)
    tumorHeightMm: 3.4,
    hasDetrusor: false,        // NO MUSCLE! Taking a deep base biopsy = instant perforation!
    obturatorRisk: 0.35,
    isIntraperitoneal: false,
    needs70Lens: false,
    needsSuprapubic: false,
    overOrifice: false,
    hasCIS: false,
    vascularity: 0.85,
    tumorCenter: { x: 0.0, y: 0.02 },
    tumorRadius: 0.38,
    trap: "Habitually taking a 'deep detrusor muscle base biopsy' into Jar 2! A bladder diverticulum is a mucosal herniation with ZERO detrusor muscle—cutting past 2.0 mm goes straight into perivesical fat!",
    trick: "Superficial-Only Shave: Set Loop Bite Depth to 0.4–0.6 mm, keep bladder gently filled (~130 mL), shave ONLY the exophytic fronds cleanly down to mucosa, and lightly fulgurate the base—DO NOT dig for muscle!",
    pearl: "This is a classic urology board exam question: bladder diverticula lack a muscularis propria layer (skipping straight from T1 to T3!). Never attempt deep muscle resection inside a diverticulum."
  },
  {
    id: 5,
    name: "Case 6: Broad-Based Hypervascular Sessile Tumor (cT2 Staging & Bleed)",
    zone: "posterior_sessile",
    zoneLabel: "Posterior-Left Wall (Broad Solid Base)",
    clinicalBrief: "70M smoker with a 3.0 cm broad-based, nodular, hypervascular sessile mass suspicious for muscle-invasive bladder cancer (cT2).",
    pathologyType: "sessile",
    wallThicknessMm: 5.8,
    tumorHeightMm: 3.8,
    hasDetrusor: true,
    obturatorRisk: 0.25,
    isIntraperitoneal: false,
    needs70Lens: false,
    needsSuprapubic: false,
    overOrifice: false,
    hasCIS: false,
    vascularity: 2.1,          // Bleeds heavily when cut -> tests systematic hemostasis & Ellik flushing!
    tumorCenter: { x: 0.06, y: 0.04 },
    tumorRadius: 0.50,
    trap: "Cutting non-stop without coagulating active arterial spurters -> blood fills the bladder ('Red-Out'), blinding your camera so you accidentally perforate the wall!",
    trick: "Cut-Coagulate-Flush Rhythm: Resect 2–3 systematic strokes, immediately switch to [Blue Pedal: Coag] to seal arterial bleeders, click [💧 Ellik Flush] whenever vision tints red, and capture deep detrusor muscle in Jar 2 for cT2 staging!",
    pearl: "For solid sessile tumors, accurate T2 muscle-invasive staging (confirming detrusor muscle in Jar 2) is essential to guide neoadjuvant chemotherapy and radical cystectomy."
  },
  {
    id: 6,
    name: "Case 7: Anterior Bladder Neck Tumor (70° Lens & Pressure Challenge)",
    zone: "anterior",
    zoneLabel: "Anterior Wall / Bladder Neck (12 o'clock)",
    clinicalBrief: "66M with a 2.0 cm papillary tumor tucked anteriorly right behind the 12 o'clock bladder neck—hidden on a straight 30° view!",
    pathologyType: "papillary",
    wallThicknessMm: 4.5,
    tumorHeightMm: 3.8,
    hasDetrusor: true,
    obturatorRisk: 0.0,
    isIntraperitoneal: false,  // Anterior wall is extraperitoneal (Space of Retzius)
    needs70Lens: true,
    needsSuprapubic: true,
    overOrifice: false,
    hasCIS: false,
    vascularity: 1.0,
    tumorCenter: { x: 0.0, y: -0.30 },
    tumorRadius: 0.36,
    trap: "Missing an anterior bladder neck tumor completely because you didn't switch to a 70° lens or push the anterior wall down into view!",
    trick: "Anterior Access Combo: Switch to [70° Lens], empty the bladder down to 100–130 mL, turn ON [✋ Suprapubic Pressure] to drop the anterior wall straight onto your loop, and resect cleanly!",
    pearl: "Anterior wall perforations enter the extraperitoneal Space of Retzius and are usually managed conservatively with Foley catheter drainage—but tumors here are the #1 most commonly missed lesions during standard 30° cystoscopy."
  },
  {
    id: 7,
    name: "Case 8: Multifocal Papillary Tumor + Flat CIS Patch (Blue-Light Trap!)",
    zone: "multifocal_cis",
    zoneLabel: "Posterior Wall + Adjacent Flat CIS Patch",
    clinicalBrief: "63F with high-grade cytology, a visible 1.8 cm papillary tumor, AND a hidden flat velvety Carcinoma in Situ (CIS) patch barely visible under white light!",
    pathologyType: "papillary",
    wallThicknessMm: 5.2,
    tumorHeightMm: 4.0,
    hasDetrusor: true,
    obturatorRisk: 0.0,
    isIntraperitoneal: false,
    needs70Lens: false,
    needsSuprapubic: false,
    overOrifice: false,
    hasCIS: true,              // Hidden flat CIS lesion at cisCenter that glows bright neon-pink under Blue Light!
    cisCenter: { x: 0.42, y: -0.22 },
    cisRadius: 0.24,
    vascularity: 1.0,
    tumorCenter: { x: -0.24, y: 0.08 },
    tumorRadius: 0.36,
    trap: "Resecting only the obvious papillary tumor under White Light and missing the adjacent high-grade flat Carcinoma in Situ (CIS) patch -> rapid high-grade recurrence!",
    trick: "Toggle [🔵 Blue Light / NBI: ON]! Watch the hidden flat CIS patch glow bright fluorescent magenta-red at the 2 o'clock periphery—resect/biopsy BOTH the main tumor AND the glowing CIS patch!",
    pearl: "Blue-Light Cystoscopy (HAL/Cysview) increases detection of flat Carcinoma in Situ (CIS) by ~25–40% over standard white-light cystoscopy alone."
  }
];

const state = {
  caseIdx: 0,
  examMode: false,
  blindMode: false,
  blindRevealed: false,

  lensDeg: 30,            // 30 or 70
  suprapubicOn: false,
  blueLightOn: false,

  energyMode: 'bipolar',  // 'monopolar' or 'bipolar'
  obtBlockOn: false,
  powerW: 100,
  bladderVolMl: 160,      // 50..420 mL (Ideal ~140-170 mL)
  biteDepthMm: 1.2,       // 0.4..3.2 mm per cut stroke

  footMode: 'cut',        // 'cut' (yellow) or 'coag' (blue)
  activePedal: null,      // null, 'cut', or 'coag'
  sparkTimer: 0,

  activeJar: 1,           // 1 = Main Tumor Jar, 2 = Separate Deep Base Jar
  jar1Chips: 0,
  jar2Chips: 0,
  muscleSampledInJar1: false,
  muscleSampledInJar2: false,

  // Live Endoscope & Loop Position (-1..1 normalized on circular view)
  loopX: 0.0,
  loopY: 0.15,
  viewZone: 'posterior',

  // Tissue Grid (represents tumor height & wall cut depth across the resection bed!)
  gridSize: 18,
  tumorGrid: [],          // remaining tumor height in mm (0 = cleared to mucosa)
  wallCutGrid: [],        // cut depth INTO bladder wall in mm (0 = mucosa, >0.8 = lamina, >1.8 = detrusor, >wallThick = PERFORATION!)
  cisGrid: [],            // remaining CIS patch cells (Case 8)
  initialTumorVol: 1,
  initialCisCells: 0,

  bleeders: [],           // Active arterial/venous bleeders { x, y, rate, active }
  bloodCloud: 0.0,        // 0..1 irrigation fluid redness ("Red-Out" meter)
  chipsFloating: [],      // Resected chips drifting in irrigation fluid

  // Complications Tracked
  obturatorKicks: 0,
  screenShake: 0,
  extraperitonealPerf: false,
  intraperitonealPerf: false,
  orificeCoagulated: false,
  orificeCutCleanly: false,
  totalCuts: 0,
  totalCoags: 0
};
// === END OF FILE cases.js ===
