/**
 * modules/calf/calfBiomechanics.js
 * Independent knee-ankle coupled Triceps Surae solver highlighting:
 *   - Biarticular MG / LG (shortened strongly by knee flexion, lengthened by dorsiflexion)
 *   - Strictly monoarticular Soleus (kneeMomentArmCm = 0.0, 100% invariant to kneeFlexDeg!)
 *   - Dynamic load sharing (Dorn 2012; Hébert-Losier 2012: bent knee shifts share to Soleus!)
 *   - Gastroc-Soleus intermuscular shear index (Pedret 2020 Tennis Leg risk)
 *   - 5 calf-specific movements + 6 zero-clipping 3D rehab exercise cycles
 */
import { clamp, lerp, sampleCycleKeyframes } from '../../core/math.js';

const DEG2RAD = Math.PI / 180;

export const CALF_NEUTRAL_POSE = {
  hipFlexDeg: 0,
  kneeFlexDeg: 5,
  pelvicTiltDeg: 0,
  ankleDeg: 0, // + dorsiflexion (toes up, calf stretch), - plantarflexion (heel raise)
};

export const CALF_QUICK_PRESETS = [
  {
    id: 'neutral',
    labelZh: '直膝中立位',
    pose: { hipFlexDeg: 0, kneeFlexDeg: 5, pelvicTiltDeg: 0, ankleDeg: 0 },
  },
  {
    id: 'tennisStretch',
    labelZh: '直膝强背屈 (高危)',
    pose: { hipFlexDeg: 0, kneeFlexDeg: 0, pelvicTiltDeg: 0, ankleDeg: 28 },
  },
  {
    id: 'bentSoleusIso',
    labelZh: '屈膝 85° (孤立比目鱼)',
    pose: { hipFlexDeg: 80, kneeFlexDeg: 85, pelvicTiltDeg: 0, ankleDeg: 18 },
  },
  {
    id: 'peakRaiseStraight',
    labelZh: '直膝顶峰提踵',
    pose: { hipFlexDeg: 0, kneeFlexDeg: 2, pelvicTiltDeg: 0, ankleDeg: -36 },
  },
  {
    id: 'seatedRaisePeak',
    labelZh: '坐姿屈膝提踵',
    pose: { hipFlexDeg: 85, kneeFlexDeg: 88, pelvicTiltDeg: 0, ankleDeg: -30 },
  },
];

// Normalized anatomical lengths & lever arms (cm) — teaching-trend estimates
const REF_KNEE = 5;
const REF_ANKLE = 0;

function computeAnkleLeverCm(ankleDeg) {
  return clamp(4.6 + 0.015 * (-ankleDeg) - 0.0004 * ankleDeg * ankleDeg, 3.8, 5.4);
}

function computeGastrocKneeLeverCm(kneeDeg) {
  return clamp(1.95 + 0.012 * kneeDeg - 0.00018 * kneeDeg * kneeDeg, 1.4, 2.35);
}

export function solveCalfBiomechanics(input = {}) {
  const hipFlexDeg = clamp(Number(input.hipFlexDeg ?? 0), -25, 110);
  const kneeFlexDeg = clamp(Number(input.kneeFlexDeg ?? 5), 0, 125);
  const pelvicTiltDeg = clamp(Number(input.pelvicTiltDeg ?? 0), -20, 20);
  const ankleDeg = clamp(Number(input.ankleDeg ?? 0), -45, 35);
  const loadContext = input.loadContext || 'passive';

  const dKnee = kneeFlexDeg - REF_KNEE;
  const dAnkle = ankleDeg - REF_ANKLE;

  // Biarticular MG & LG: lengthen with dorsiflexion (+ankleDeg), SHORTEN with knee flexion (+kneeFlexDeg)
  const mgRawPct = dAnkle * 0.44 - dKnee * 0.19;
  const lgRawPct = dAnkle * 0.42 - dKnee * 0.175;
  const plantRawPct = dAnkle * 0.43 - dKnee * 0.185;

  // Strictly MONOARTICULAR Soleus: ZERO knee moment arm, ZERO dependence on kneeFlexDeg!
  const solRawPct = dAnkle * 0.49;

  const ankleArm = computeAnkleLeverCm(ankleDeg);
  const mgKneeArm = computeGastrocKneeLeverCm(kneeFlexDeg);

  // Dynamic Gastrocnemius vs Soleus load sharing (Dorn 2012 & Hébert-Losier 2012)
  const kneeBentFactor = clamp((kneeFlexDeg - 10) / 70, 0, 1);
  let baseSolShare = lerp(0.56, 0.86, kneeBentFactor);
  if (loadContext === 'enduranceRun') baseSolShare = Math.min(0.90, baseSolShare + 0.10);
  else if (loadContext === 'explosivePush') baseSolShare = Math.max(0.44, baseSolShare - 0.10);
  const soleusPct = Math.round(baseSolShare * 100);
  const gastrocPct = 100 - soleusPct;

  // Gastroc-Soleus intermuscular shear index (peaks when straight knee + high dorsiflexion / fast pushoff!)
  const gsStrainDiff = Math.abs(mgRawPct - solRawPct);
  const stretchBoost = clamp((mgRawPct + 4) * 3.8, 0, 58);
  const straightBoost = (1 - kneeBentFactor) * 28;
  const ctxBoost = loadContext === 'explosivePush' ? 18 : loadContext === 'enduranceRun' ? 8 : 0;
  const gsInterfaceShearIdx = Math.round(clamp(stretchBoost + gsStrainDiff * 2.1 + straightBoost * 0.45 + ctxBoost, 0, 100));

  // Semi-quantitative Achilles tendon force trend (x Body Weight; Dorn 2012 peak ~6.5-8x BW running)
  let achillesForceBw = 1.0 + clamp((ankleDeg + 15) * 0.04, 0, 1.4);
  if (loadContext === 'enduranceRun') achillesForceBw = clamp(5.2 + clamp(ankleDeg * 0.08, 0, 2.2), 3.0, 8.2);
  else if (loadContext === 'explosivePush') achillesForceBw = clamp(5.8 + clamp((ankleDeg + 5) * 0.09, 0, 2.4), 3.5, 8.8);
  else if (loadContext === 'plyo') achillesForceBw = clamp(4.8 + clamp((ankleDeg + 10) * 0.10, 0, 2.8), 2.5, 8.4);

  const energyDirection =
    ankleDeg > 10 && kneeFlexDeg < 22
      ? 'eccentric-stretch'
      : ankleDeg < -12
      ? 'ankle-to-knee'
      : 'quasi-static';

  return {
    pose: { hipFlexDeg, kneeFlexDeg, pelvicTiltDeg, ankleDeg },
    muscles: {
      mg: {
        id: 'mg',
        labelZh: '腓肠肌内侧头 (MG)',
        mtuDeltaPct: Number(mgRawPct.toFixed(1)),
        kneeMomentArmCm: Number(mgKneeArm.toFixed(2)),
        ankleMomentArmCm: Number(ankleArm.toFixed(2)),
        fiberTypeZh: 'II 型快肌主导',
      },
      lg: {
        id: 'lg',
        labelZh: '腓肠肌外侧头 (LG)',
        mtuDeltaPct: Number(lgRawPct.toFixed(1)),
        kneeMomentArmCm: Number((mgKneeArm * 0.92).toFixed(2)),
        ankleMomentArmCm: Number((ankleArm * 0.98).toFixed(2)),
        fiberTypeZh: 'II 型快肌主导',
      },
      soleus: {
        id: 'soleus',
        labelZh: '比目鱼肌 (Soleus · 单关节)',
        mtuDeltaPct: Number(solRawPct.toFixed(1)),
        kneeMomentArmCm: 0.0, // Strictly zero!
        ankleMomentArmCm: Number((ankleArm * 0.96).toFixed(2)),
        fiberTypeZh: 'I 型慢肌 · 6.5–8×BW',
      },
      plantaris: {
        id: 'plantaris',
        labelZh: '跖肌腱 (Plantaris)',
        mtuDeltaPct: Number(plantRawPct.toFixed(1)),
        kneeMomentArmCm: Number((mgKneeArm * 0.94).toFixed(2)),
        ankleMomentArmCm: Number((ankleArm * 0.95).toFixed(2)),
      },
    },
    loadShare: { gastrocPct, soleusPct },
    gsInterfaceShearIdx,
    achillesForceBw: Number(achillesForceBw.toFixed(1)),
    energyTransfer: {
      direction: energyDirection,
      intensity: Math.round(clamp(gsInterfaceShearIdx * 0.7 + achillesForceBw * 6, 15, 100)),
    },
    synergists: {
      tibialisPosterior: {
        demand: Math.round(clamp(28 + Math.max(0, ankleDeg) * 1.4 + kneeBentFactor * 16, 15, 95)),
        labelZh: '胫骨后肌 (Tibialis Posterior)',
      },
      flexorHallucisLongus: {
        demand: Math.round(clamp(24 + Math.max(0, -ankleDeg) * 1.3 + (loadContext === 'explosivePush' ? 20 : 0), 15, 95)),
        labelZh: '踇长屈肌 (FHL)',
      },
      peroneals: {
        demand: Math.round(clamp(22 + Math.abs(ankleDeg) * 0.9 + (loadContext === 'cutting' ? 25 : 0), 15, 90)),
        labelZh: '腓骨长/短肌 (Peroneals)',
      },
    },
  };
}

// 5 Calf-Specific Functional Movement Cycles
export const CALF_MOVEMENT_CYCLES = {
  tennisPushoff: {
    id: 'tennisPushoff',
    ctx: 'explosivePush',
    keyframes: [
      { t: 0.0, hip: 12, knee: 28, ankle: 12 },
      { t: 0.25, hip: -8, knee: 6, ankle: 26 },   // Straight-knee sudden dorsiflexion! Tennis Leg danger!
      { t: 0.50, hip: -16, knee: 2, ankle: -24 }, // Explosive toe-off
      { t: 0.78, hip: 18, knee: 45, ankle: -6 },
      { t: 1.0, hip: 12, knee: 28, ankle: 12 },
    ],
  },
  distanceRunning: {
    id: 'distanceRunning',
    ctx: 'enduranceRun',
    keyframes: [
      { t: 0.0, hip: 22, knee: 16, ankle: 4 },
      { t: 0.22, hip: 8, knee: 36, ankle: 20 },   // Bent-knee mid-stance -> peak Soleus load!
      { t: 0.45, hip: -12, knee: 18, ankle: -18 },
      { t: 0.74, hip: 28, knee: 64, ankle: 2 },
      { t: 1.0, hip: 22, knee: 16, ankle: 4 },
    ],
  },
  sprintAcceleration: {
    id: 'sprintAcceleration',
    ctx: 'explosivePush',
    keyframes: [
      { t: 0.0, hip: 54, knee: 46, ankle: 22 },
      { t: 0.26, hip: 24, knee: 16, ankle: 26 },  // High Achilles/MG shear!
      { t: 0.48, hip: -16, knee: 6, ankle: -32 },
      { t: 0.75, hip: 48, knee: 90, ankle: 0 },
      { t: 1.0, hip: 54, knee: 46, ankle: 22 },
    ],
  },
  cuttingDecel: {
    id: 'cuttingDecel',
    ctx: 'explosivePush',
    keyframes: [
      { t: 0.0, hip: 18, knee: 22, ankle: 0 },
      { t: 0.30, hip: 38, knee: 34, ankle: 24 },  // Eccentric braking peak
      { t: 0.56, hip: 12, knee: 12, ankle: -22 },
      { t: 0.82, hip: 24, knee: 38, ankle: 4 },
      { t: 1.0, hip: 18, knee: 22, ankle: 0 },
    ],
  },
  countermovementJump: {
    id: 'countermovementJump',
    ctx: 'plyo',
    keyframes: [
      { t: 0.0, hip: 0, knee: 6, ankle: 0 },
      { t: 0.32, hip: 64, knee: 78, ankle: 26 },  // Deep bend: Soleus max stretch!
      { t: 0.54, hip: -6, knee: 2, ankle: -38 },  // Takeoff plantarflexion
      { t: 0.78, hip: 24, knee: 28, ankle: 22 },  // Landing absorption
      { t: 1.0, hip: 0, knee: 6, ankle: 0 },
    ],
  },
};

export function evaluateCalfMovementAt(movementId, phase01) {
  const cyc = CALF_MOVEMENT_CYCLES[movementId] || CALF_MOVEMENT_CYCLES.tennisPushoff;
  const cur = sampleCycleKeyframes(cyc.keyframes, phase01, ['hip', 'knee', 'ankle']);
  const bio = solveCalfBiomechanics({
    hipFlexDeg: cur.hip,
    kneeFlexDeg: cur.knee,
    ankleDeg: cur.ankle,
    loadContext: cyc.ctx,
  });
  return { ...bio, phase: ((phase01 % 1) + 1) % 1 };
}

export function sampleCalfMovementCurve(movementId, samples = 48) {
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const p = i / samples;
    const ev = evaluateCalfMovementAt(movementId, p);
    pts.push({
      p,
      knee: ev.pose.kneeFlexDeg,
      ankle: ev.pose.ankleDeg,
      mg: ev.muscles.mg.mtuDeltaPct,
      lg: ev.muscles.lg.mtuDeltaPct,
      soleus: ev.muscles.soleus.mtuDeltaPct,
      solPct: ev.loadShare.soleusPct,
    });
  }
  return pts;
}

// 6 Calf 3D Rehabilitation Exercises (cleanly pinned to step / bench / floor)
export function evaluateCalfRehabExerciseAt(exerciseId, progress01, opts = {}) {
  const p = ((progress01 % 1) + 1) % 1;
  const param = opts.paramVal;

  if (exerciseId === 'seatedSoleusRaise') {
    const targetKneeDeg = clamp(param ?? 88, 40, 96);
    const kf = [
      { t: 0.0, ankle: 14 },
      { t: 0.44, ankle: -30 },
      { t: 0.60, ankle: -30 },
      { t: 1.0, ankle: 14 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['ankle']);

    // Exact 2-link closed-chain inverse kinematics:
    // Pelvis seated at hip (0,0); MTP ball planted flat on IMMOVABLE foot block top (y_ball = -4.57)!
    const L1 = 4.25;
    const L2 = 3.68;
    const yBall = -4.57;
    const yAnkleRef = yBall + 0.455;
    const targetKneeRad = targetKneeDeg * DEG2RAD;
    const d0 = Math.sqrt(L1 * L1 + L2 * L2 - 2 * L1 * L2 * Math.cos(Math.PI - targetKneeRad));
    const zAnkleRef = Math.sqrt(Math.max(0.5, d0 * d0 - yAnkleRef * yAnkleRef));
    const zBall = zAnkleRef + 0.56;

    const solveIkAtAnkle = (ankleDegVal) => {
      const phi = -ankleDegVal * DEG2RAD;
      const yAnk = yBall + 0.455 * Math.cos(phi) + 0.56 * Math.sin(phi);
      const zAnk = zBall + 0.455 * Math.sin(phi) - 0.56 * Math.cos(phi);
      const d = clamp(Math.hypot(yAnk, zAnk), Math.abs(L1 - L2) + 0.16, L1 + L2 - 0.16);
      const cosK = clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1);
      const kDeg = (Math.PI - Math.acos(cosK)) / DEG2RAD;
      const beta = Math.atan2(zAnk, -yAnk);
      const gamma = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
      const hDeg = (beta + gamma) / DEG2RAD;
      return { hipDeg: hDeg, kneeDeg: kDeg };
    };

    const ik = solveIkAtAnkle(s.ankle);
    const bio = solveCalfBiomechanics({ hipFlexDeg: ik.hipDeg, kneeFlexDeg: ik.kneeDeg, ankleDeg: s.ankle, loadContext: 'enduranceRun' });
    const baseBio = solveCalfBiomechanics({ hipFlexDeg: 85, kneeFlexDeg: 88, ankleDeg: s.ankle, loadContext: 'enduranceRun' });
    return {
      ...bio,
      progress: p,
      baselineMgPct: baseBio.muscles.mg.mtuDeltaPct,
      poseExtra: {
        propMode: 'seatedCalfBench',
        pinSeatedCalf: true,
        stationaryBlockZ: zBall + 0.46,
        bodyLeanDeg: 0,
        leftHipFlexDeg: ik.hipDeg,
        leftKneeFlexDeg: ik.kneeDeg,
      },
    };
  }

  if (exerciseId === 'alfredsonEccentric') {
    const kneeDeg = param ?? 4;
    const kf = [
      { t: 0.0, ankle: -28 },
      { t: 0.56, ankle: 22 },
      { t: 0.68, ankle: 22 },
      { t: 1.0, ankle: -28 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['ankle']);
    const hipDeg = Math.round(kneeDeg * 0.72);
    const bio = solveCalfBiomechanics({ hipFlexDeg: hipDeg, kneeFlexDeg: kneeDeg, ankleDeg: s.ankle, loadContext: kneeDeg < 15 ? 'explosivePush' : 'enduranceRun' });
    const baseBio = solveCalfBiomechanics({ hipFlexDeg: Math.round(4 * 0.72), kneeFlexDeg: 4, ankleDeg: s.ankle, loadContext: 'explosivePush' });
    return {
      ...bio,
      progress: p,
      baselineMgPct: baseBio.muscles.mg.mtuDeltaPct,
      poseExtra: {
        propMode: 'calfStepFloor',
        pinForefootToStep: true,
        bodyLeanDeg: Math.round(kneeDeg * 0.12) + 2,
        leftHipFlexDeg: hipDeg,
        leftKneeFlexDeg: kneeDeg,
      },
    };
  }

  if (exerciseId === 'bentKneeIsoHold') {
    const kneeDeg = param ?? 55;
    const hipDeg = Math.round(kneeDeg * 0.80);
    const bio = solveCalfBiomechanics({ hipFlexDeg: hipDeg, kneeFlexDeg: kneeDeg, ankleDeg: 6, loadContext: 'enduranceRun' });
    const baseBio = solveCalfBiomechanics({ hipFlexDeg: Math.round(55 * 0.80), kneeFlexDeg: 55, ankleDeg: 6, loadContext: 'enduranceRun' });
    return {
      ...bio,
      progress: p,
      baselineMgPct: baseBio.muscles.mg.mtuDeltaPct,
      poseExtra: {
        propMode: 'calfStepFloor',
        pinForefootToStep: true,
        bodyLeanDeg: 6,
        leftHipFlexDeg: hipDeg,
        leftKneeFlexDeg: kneeDeg,
      },
    };
  }

  if (exerciseId === 'soleusWallDrive') {
    const kneeDeg = param ?? 42;
    const kf = [
      { t: 0.0, ankle: 12 },
      { t: 0.44, ankle: -22 },
      { t: 0.62, ankle: -22 },
      { t: 1.0, ankle: 12 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['ankle']);
    const hipDeg = Math.round(kneeDeg * 0.85) + 12;
    const bio = solveCalfBiomechanics({ hipFlexDeg: hipDeg, kneeFlexDeg: kneeDeg, ankleDeg: s.ankle, loadContext: 'explosivePush' });
    const baseBio = solveCalfBiomechanics({ hipFlexDeg: Math.round(42 * 0.85) + 12, kneeFlexDeg: 42, ankleDeg: s.ankle, loadContext: 'explosivePush' });
    return {
      ...bio,
      progress: p,
      baselineMgPct: baseBio.muscles.mg.mtuDeltaPct,
      poseExtra: {
        propMode: 'calfStepFloor',
        pinForefootToStep: true,
        bodyLeanDeg: 22,
        leftHipFlexDeg: Math.round(kneeDeg * 0.85) + 16,
        leftKneeFlexDeg: Math.min(72, kneeDeg + 18),
      },
    };
  }

  if (exerciseId === 'pogoPlyoHop') {
    const kneeDeg = param ?? 14;
    const kf = [
      { t: 0.0, ankle: 18, lift: 0 },
      { t: 0.35, ankle: -32, lift: 0.65 },
      { t: 0.55, ankle: -28, lift: 0.85 },
      { t: 0.82, ankle: 18, lift: 0 },
      { t: 1.0, ankle: 18, lift: 0 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['ankle', 'lift']);
    const bio = solveCalfBiomechanics({ hipFlexDeg: 6, kneeFlexDeg: kneeDeg, ankleDeg: s.ankle, loadContext: 'plyo' });
    const baseBio = solveCalfBiomechanics({ hipFlexDeg: 6, kneeFlexDeg: 14, ankleDeg: s.ankle, loadContext: 'plyo' });
    return {
      ...bio,
      progress: p,
      baselineMgPct: baseBio.muscles.mg.mtuDeltaPct,
      poseExtra: {
        propMode: 'calfStepFloor',
        pinForefootToStep: true,
        stepTopY: -7.44 + s.lift,
        bodyLeanDeg: 4,
        leftHipFlexDeg: 6,
        leftKneeFlexDeg: kneeDeg,
      },
    };
  }

  // Default: Standing Calf Raise (Straight 4° vs Bent 35° contrast!)
  const kneeDeg = param ?? 4;
  const kf = [
    { t: 0.0, ankle: 14 },
    { t: 0.44, ankle: -32 },
    { t: 0.60, ankle: -32 },
    { t: 1.0, ankle: 14 },
  ];
  const s = sampleCycleKeyframes(kf, p, ['ankle']);
  const hipDeg = Math.round(kneeDeg * 0.72);
  const bio = solveCalfBiomechanics({ hipFlexDeg: hipDeg, kneeFlexDeg: kneeDeg, ankleDeg: s.ankle, loadContext: kneeDeg < 15 ? 'explosivePush' : 'enduranceRun' });
  const baseBio = solveCalfBiomechanics({ hipFlexDeg: Math.round(4 * 0.72), kneeFlexDeg: 4, ankleDeg: s.ankle, loadContext: 'explosivePush' });
  return {
    ...bio,
    progress: p,
    baselineMgPct: baseBio.muscles.mg.mtuDeltaPct,
    poseExtra: {
      propMode: 'calfStepFloor',
      pinForefootToStep: true,
      bodyLeanDeg: Math.round(kneeDeg * 0.12) + 2,
      leftHipFlexDeg: hipDeg,
      leftKneeFlexDeg: kneeDeg,
    },
  };
}

export function sampleCalfRehabCurve(exerciseId, contrastVal, samples = 48) {
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const p = i / samples;
    const ev = evaluateCalfRehabExerciseAt(exerciseId, p, { paramVal: contrastVal });
    pts.push({
      p,
      mg: ev.muscles.mg.mtuDeltaPct,
      soleus: ev.muscles.soleus.mtuDeltaPct,
      baseMg: ev.baselineMgPct,
      solPct: ev.loadShare.soleusPct,
    });
  }
  return pts;
}
