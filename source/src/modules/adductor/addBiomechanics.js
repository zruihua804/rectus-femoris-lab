/**
 * modules/adductor/addBiomechanics.js
 * Independent multi-planar hip adductor solver highlighting:
 *   - Strict monoarticular Adductor Longus zero-knee-lever invariance (kneeMomentArmCm = 0.0)
 *   - Biarticular Gracilis sensitivity to kneeFlexDeg
 *   - Neumann 2010 sagittal torque inversion (flexor <50° -> neutral 50-65° -> extensor >65°!)
 *   - PLAC anterior pubic tension index & adductor/abductor balance
 *   - 5 everyday recreational sports movements + 6 adductor rehab exercise cycles
 */
import { clamp, lerp, sampleCycleKeyframes } from '../../core/math.js';

export const ADD_NEUTRAL_POSE = {
  hipFlexDeg: 0,
  kneeFlexDeg: 5,
  pelvicTiltDeg: 0,
  hipAbdDeg: 0,
  hipExtRotDeg: 0,
  loadContext: 'active',
};

export const ADD_QUICK_PRESETS = [
  { id: 'neutral', labelZh: '中立站姿', pose: { hipFlexDeg: 0, kneeFlexDeg: 5, pelvicTiltDeg: 0, hipAbdDeg: 0, hipExtRotDeg: 0, loadContext: 'active' } },
  { id: 'squeeze45', labelZh: '45° 夹球测试', pose: { hipFlexDeg: 45, kneeFlexDeg: 90, pelvicTiltDeg: 0, hipAbdDeg: -4, hipExtRotDeg: 0, loadContext: 'squeeze' } },
  { id: 'acuteStretch', labelZh: '高危跨步外展', pose: { hipFlexDeg: -8, kneeFlexDeg: 10, pelvicTiltDeg: -4, hipAbdDeg: 42, hipExtRotDeg: 25, loadContext: 'explosive' } },
  { id: 'deepWideSquat', labelZh: '宽距深蹲反转', pose: { hipFlexDeg: 92, kneeFlexDeg: 100, pelvicTiltDeg: 8, hipAbdDeg: 28, hipExtRotDeg: 20, loadContext: 'squat' } },
  { id: 'gracilisCheck', labelZh: '直膝股薄肌牵拉', pose: { hipFlexDeg: 5, kneeFlexDeg: 0, pelvicTiltDeg: 0, hipAbdDeg: 35, hipExtRotDeg: 10, loadContext: 'stretch' } },
];

export function solveAdductorBiomechanics(input = {}) {
  const pose = {
    hipFlexDeg: clamp(input.hipFlexDeg ?? 0, -25, 115),
    kneeFlexDeg: clamp(input.kneeFlexDeg ?? 5, 0, 125),
    pelvicTiltDeg: clamp(input.pelvicTiltDeg ?? 0, -15, 20),
    hipAbdDeg: clamp(input.hipAbdDeg ?? 0, -15, 52),
    hipExtRotDeg: clamp(input.hipExtRotDeg ?? 0, -30, 35),
    loadContext: input.loadContext || 'active',
  };

  const { hipFlexDeg, kneeFlexDeg, pelvicTiltDeg, hipAbdDeg, hipExtRotDeg, loadContext } = pose;

  // Adductor Longus (STRICTLY monoarticular: 0% effect from kneeFlexDeg!)
  const alAbd = hipAbdDeg * 0.62;
  const alExt = -hipFlexDeg * 0.14;
  const alER = hipExtRotDeg * 0.12;
  const alTilt = -pelvicTiltDeg * 0.08;
  const alDelta = Number(clamp(alAbd + alExt + alER + alTilt, -24, 34).toFixed(1));

  // Adductor Brevis (short lever, monoarticular)
  const abDelta = Number(clamp(hipAbdDeg * 0.46 - hipFlexDeg * 0.08 + hipExtRotDeg * 0.07, -20, 28).toFixed(1));

  // Adductor Magnus (strongly lengthened by hip flexion -> prime extensor in deep squat!)
  const amDelta = Number(clamp(hipAbdDeg * 0.42 + hipFlexDeg * 0.24 - pelvicTiltDeg * 0.10, -18, 36).toFixed(1));

  // Pectineus (anterior-superior, lengthened by hip extension + abduction)
  const pecDelta = Number(clamp(hipAbdDeg * 0.40 - hipFlexDeg * 0.26 + hipExtRotDeg * 0.10, -22, 30).toFixed(1));

  // Gracilis (ONLY biarticular adductor -> strongly influenced by kneeFlexDeg!)
  const gracKnee = -kneeFlexDeg * 0.22; // knee flexion shortens gracilis dramatically!
  const gracDelta = Number(clamp(hipAbdDeg * 0.56 - hipFlexDeg * 0.06 + gracKnee + hipExtRotDeg * 0.06, -30, 30).toFixed(1));

  // Neumann 2010 Sagittal Torque Inversion for Adductor Longus
  // Flexor below ~50°, transition/neutral 50-65°, Extensor above ~65°!
  const alSagittalMaCm = Number(clamp(3.2 - (hipFlexDeg - 10) * 0.068, -3.4, 3.8).toFixed(2));
  const torqueRoleZh =
    hipFlexDeg < 50 ? '协助屈髋 (Flexor)' : hipFlexDeg <= 65 ? '过渡中性 (Inversion Zone)' : '反转协助伸髋 (Extensor)';

  // Frontal-plane adduction moment arm (peaks slightly adducted / neutral, tapers at wide abd)
  const addMomentArmCm = Number(clamp(5.4 - Math.max(0, hipAbdDeg) * 0.042, 2.8, 5.8).toFixed(2));

  // PLAC anterior pubic tension index (0-100)
  const ctxBoost = loadContext === 'explosive' ? 24 : loadContext === 'squeeze' ? 18 : loadContext === 'squat' ? 10 : 0;
  const placTensionIdx = Math.round(clamp(18 + Math.max(0, alDelta) * 1.9 + Math.max(0, hipAbdDeg - 12) * 0.8 + ctxBoost, 5, 100));

  // Energy flow cue
  let energyDirection = 'quasi-static';
  let energyIntensity = 25;
  if (loadContext === 'explosive' || hipAbdDeg > 28) {
    energyDirection = 'eccentric-absorb';
    energyIntensity = Math.round(clamp(55 + hipAbdDeg * 0.8, 45, 96));
  } else if (loadContext === 'squeeze' || hipAbdDeg < 0) {
    energyDirection = 'concentric-adduct';
    energyIntensity = 68;
  } else if (loadContext === 'squat' && hipFlexDeg > 60) {
    energyDirection = 'hip-extend-assist';
    energyIntensity = 72;
  }

  return {
    pose,
    torqueRoleZh,
    placTensionIdx,
    energyTransfer: { direction: energyDirection, intensity: energyIntensity },
    muscles: {
      adductorLongus: {
        mtuDeltaPct: alDelta,
        hipAddMomentArmCm: addMomentArmCm,
        hipSagittalMaCm: alSagittalMaCm,
        kneeMomentArmCm: 0.0, // STRICT monoarticular zero-knee-lever invariance!
        labelZh: '长收肌 (AL)',
      },
      adductorBrevis: {
        mtuDeltaPct: abDelta,
        kneeMomentArmCm: 0.0,
        labelZh: '短收肌 (AB)',
      },
      adductorMagnus: {
        mtuDeltaPct: amDelta,
        hipExtMomentArmCm: Number(clamp(1.2 + hipFlexDeg * 0.055, 0.8, 6.8).toFixed(2)),
        kneeMomentArmCm: 0.0,
        labelZh: '大收肌 (AM)',
      },
      pectineus: {
        mtuDeltaPct: pecDelta,
        kneeMomentArmCm: 0.0,
        labelZh: '耻骨肌 (PEC)',
      },
      gracilis: {
        mtuDeltaPct: gracDelta,
        kneeMomentArmCm: 3.1, // Biarticular knee flexor lever arm!
        labelZh: '股薄肌 (GRA · 双关节)',
      },
    },
  };
}

// 5 Everyday Active / Recreational Sports Movement Cycles
export const ADD_MOVEMENT_CYCLES = {
  badmintonLunge: {
    id: 'badmintonLunge',
    ctx: 'explosive',
    keyframes: [
      { t: 0.0, hip: 18, knee: 24, abd: 8, er: 6 },
      { t: 0.30, hip: -6, knee: 12, abd: 42, er: 24 }, // Rear-leg braking lunge -> AL max stretch!
      { t: 0.56, hip: 28, knee: 38, abd: 22, er: 14 },
      { t: 0.82, hip: 16, knee: 22, abd: 10, er: 6 },
      { t: 1.0, hip: 18, knee: 24, abd: 8, er: 6 },
    ],
  },
  changeOfDirection: {
    id: 'changeOfDirection',
    ctx: 'explosive',
    keyframes: [
      { t: 0.0, hip: 24, knee: 28, abd: 10, er: 6 },
      { t: 0.32, hip: 12, knee: 22, abd: 38, er: 22 }, // Lateral cut braking
      { t: 0.58, hip: -8, knee: 10, abd: 28, er: 16 },
      { t: 0.82, hip: 22, knee: 34, abd: 8, er: 4 },
      { t: 1.0, hip: 24, knee: 28, abd: 10, er: 6 },
    ],
  },
  insideKick: {
    id: 'insideKick',
    ctx: 'explosive',
    keyframes: [
      { t: 0.0, hip: 10, knee: 22, abd: 6, er: 6 },
      { t: 0.28, hip: -14, knee: 42, abd: 34, er: 28 }, // Wind-up stretch!
      { t: 0.54, hip: 48, knee: 16, abd: 2, er: 18 },   // Swing-through ball contact
      { t: 0.82, hip: 26, knee: 32, abd: 6, er: 8 },
      { t: 1.0, hip: 10, knee: 22, abd: 6, er: 6 },
    ],
  },
  deepWideSquat: {
    id: 'deepWideSquat',
    ctx: 'squat',
    keyframes: [
      { t: 0.0, hip: 4, knee: 6, abd: 12, er: 12 },
      { t: 0.44, hip: 92, knee: 102, abd: 28, er: 20 }, // Torque inversion -> Extensor!
      { t: 0.60, hip: 92, knee: 102, abd: 28, er: 20 },
      { t: 1.0, hip: 4, knee: 6, abd: 12, er: 12 },
    ],
  },
  skatingPushoff: {
    id: 'skatingPushoff',
    ctx: 'explosive',
    keyframes: [
      { t: 0.0, hip: 32, knee: 40, abd: 8, er: 4 },
      { t: 0.34, hip: -8, knee: 14, abd: 40, er: 22 },
      { t: 0.62, hip: 18, knee: 28, abd: 14, er: 8 },
      { t: 1.0, hip: 32, knee: 40, abd: 8, er: 4 },
    ],
  },
};

export function evaluateAddMovementAt(movementId, phase01) {
  const cyc = ADD_MOVEMENT_CYCLES[movementId] || ADD_MOVEMENT_CYCLES.badmintonLunge;
  const cur = sampleCycleKeyframes(cyc.keyframes, phase01, ['hip', 'knee', 'abd', 'er']);
  const bio = solveAdductorBiomechanics({
    hipFlexDeg: cur.hip,
    kneeFlexDeg: cur.knee,
    hipAbdDeg: cur.abd,
    hipExtRotDeg: cur.er,
    loadContext: cyc.ctx,
  });
  return { ...bio, phase: ((phase01 % 1) + 1) % 1 };
}

export function sampleAddMovementCurve(movementId, samples = 48) {
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const p = i / samples;
    const ev = evaluateAddMovementAt(movementId, p);
    pts.push({
      p,
      al: ev.muscles.adductorLongus.mtuDeltaPct,
      am: ev.muscles.adductorMagnus.mtuDeltaPct,
      gracilis: ev.muscles.gracilis.mtuDeltaPct,
      plac: ev.placTensionIdx,
    });
  }
  return pts;
}

// 6 Everyday / Clinic-Friendly Adductor Rehab Exercises
export function evaluateAddRehabExerciseAt(exerciseId, progress01, opts = {}) {
  const p = ((progress01 % 1) + 1) % 1;
  const param = opts.paramVal;

  if (exerciseId === 'supineSqueeze45') {
    const hipDeg = param ?? 45;
    const bio = solveAdductorBiomechanics({
      hipFlexDeg: hipDeg,
      kneeFlexDeg: hipDeg > 30 ? 90 : 8,
      hipAbdDeg: -2,
      hipExtRotDeg: 0,
      loadContext: 'squeeze',
    });
    const baseBio = solveAdductorBiomechanics({ hipFlexDeg: 45, kneeFlexDeg: 90, hipAbdDeg: -2, loadContext: 'squeeze' });
    return {
      ...bio,
      progress: p,
      baselineAlPct: baseBio.muscles.adductorLongus.mtuDeltaPct,
      poseExtra: {
        propMode: 'squeezeMat',
        supineContact: { shoulderY: -0.74, heelY: -0.74, flatFeet: hipDeg > 25 },
        leftHipFlexDeg: hipDeg,
        leftKneeFlexDeg: hipDeg > 30 ? 90 : 8,
        leftHipAbdDeg: -2,
      },
    };
  }

  if (exerciseId === 'sideLyingAdduction') {
    const abdParam = param ?? 0;
    const kf = [
      { t: 0.0, abd: 4 },
      { t: 0.44, abd: -12 },
      { t: 0.60, abd: -12 },
      { t: 1.0, abd: 4 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['abd']);
    const bio = solveAdductorBiomechanics({
      hipFlexDeg: abdParam,
      kneeFlexDeg: 8,
      hipAbdDeg: s.abd,
      loadContext: 'active',
    });
    const baseBio = solveAdductorBiomechanics({ hipFlexDeg: 0, kneeFlexDeg: 8, hipAbdDeg: s.abd, loadContext: 'active' });
    return {
      ...bio,
      progress: p,
      baselineAlPct: baseBio.muscles.adductorLongus.mtuDeltaPct,
      poseExtra: {
        propMode: 'sideLyingMat',
        bodyRollDeg: -90,
        bodyLeanDeg: 0,
        verticalLift: 0.25,
        leftHipFlexDeg: 25,
        leftKneeFlexDeg: 55,
        leftHipAbdDeg: 18,
      },
    };
  }

  if (exerciseId === 'copenhagenAdduction') {
    const kneeDeg = param ?? 12; // 12° long-lever vs 78° short-lever modified!
    const kf = [
      { t: 0.0, abd: 22 },
      { t: 0.45, abd: 0 },
      { t: 0.60, abd: 0 },
      { t: 1.0, abd: 22 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['abd']);
    const bio = solveAdductorBiomechanics({
      hipFlexDeg: 2,
      kneeFlexDeg: kneeDeg,
      hipAbdDeg: s.abd,
      loadContext: 'explosive',
    });
    const baseBio = solveAdductorBiomechanics({ hipFlexDeg: 2, kneeFlexDeg: 12, hipAbdDeg: s.abd, loadContext: 'explosive' });
    return {
      ...bio,
      progress: p,
      baselineAlPct: baseBio.muscles.adductorLongus.mtuDeltaPct,
      poseExtra: {
        propMode: 'copenhagenBench',
        bodyRollDeg: -90,
        bodyLeanDeg: 0,
        verticalLift: 0.20,
        leftHipFlexDeg: 2,
        leftKneeFlexDeg: 24,
        leftHipAbdDeg: 8,
      },
    };
  }

  if (exerciseId === 'sideLungeSlide') {
    const depthAbd = param ?? 32;
    const kf = [
      { t: 0.0, abd: 8, hip: 8, knee: 10 },
      { t: 0.46, abd: depthAbd, hip: 52, knee: 60 },
      { t: 0.62, abd: depthAbd, hip: 52, knee: 60 },
      { t: 1.0, abd: 8, hip: 8, knee: 10 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['abd', 'hip', 'knee']);
    const bio = solveAdductorBiomechanics({
      hipFlexDeg: s.hip * 0.4,
      kneeFlexDeg: 6,
      hipAbdDeg: s.abd,
      hipExtRotDeg: 12,
      loadContext: 'active',
    });
    const baseBio = solveAdductorBiomechanics({ hipFlexDeg: s.hip * 0.4, kneeFlexDeg: 6, hipAbdDeg: Math.min(32, s.abd), hipExtRotDeg: 12, loadContext: 'active' });
    return {
      ...bio,
      progress: p,
      baselineAlPct: baseBio.muscles.adductorLongus.mtuDeltaPct,
      poseExtra: {
        propMode: 'adductorFloor',
        pinRightFootToFloor: true,
        floorY: -8.0,
        bodyLeanDeg: 10,
        leftHipFlexDeg: s.hip,
        leftKneeFlexDeg: s.knee,
        leftHipAbdDeg: 10,
      },
    };
  }

  if (exerciseId === 'sumoSquatControl') {
    const widthAbd = param ?? 28;
    const kf = [
      { t: 0.0, hip: 8, knee: 10 },
      { t: 0.46, hip: 88, knee: 96 },
      { t: 0.60, hip: 88, knee: 96 },
      { t: 1.0, hip: 8, knee: 10 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['hip', 'knee']);
    const bio = solveAdductorBiomechanics({
      hipFlexDeg: s.hip,
      kneeFlexDeg: s.knee,
      hipAbdDeg: widthAbd,
      hipExtRotDeg: 18,
      loadContext: 'squat',
    });
    const baseBio = solveAdductorBiomechanics({ hipFlexDeg: s.hip, kneeFlexDeg: s.knee, hipAbdDeg: 28, hipExtRotDeg: 18, loadContext: 'squat' });
    return {
      ...bio,
      progress: p,
      baselineAlPct: baseBio.muscles.adductorLongus.mtuDeltaPct,
      poseExtra: {
        propMode: 'floor',
        pinRightFootToFloor: true,
        floorY: -8.0,
        bodyLeanDeg: 14,
        leftHipFlexDeg: s.hip,
        leftKneeFlexDeg: s.knee,
        leftHipAbdDeg: widthAbd,
      },
    };
  }

  // Default: standingBandAdduction
  const bandAbd = param ?? 22;
  const kf = [
    { t: 0.0, abd: bandAbd },
    { t: 0.44, abd: -4 },
    { t: 0.60, abd: -4 },
    { t: 1.0, abd: bandAbd },
  ];
  const s = sampleCycleKeyframes(kf, p, ['abd']);
  const bio = solveAdductorBiomechanics({ hipFlexDeg: 4, kneeFlexDeg: 6, hipAbdDeg: s.abd, loadContext: 'active' });
  const baseBio = solveAdductorBiomechanics({ hipFlexDeg: 4, kneeFlexDeg: 6, hipAbdDeg: s.abd, loadContext: 'active' });
  return {
    ...bio,
    progress: p,
    baselineAlPct: baseBio.muscles.adductorLongus.mtuDeltaPct,
    poseExtra: {
      propMode: 'standingBandFloor',
      pinLeftFootToFloor: true,
      floorY: -8.0,
      bodyLeanDeg: 2,
      leftHipFlexDeg: 0,
      leftKneeFlexDeg: 6,
      leftHipAbdDeg: 4,
    },
  };
}

export function sampleAddRehabCurve(exerciseId, contrastVal, samples = 48) {
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const p = i / samples;
    const ev = evaluateAddRehabExerciseAt(exerciseId, p, { paramVal: contrastVal });
    pts.push({
      p,
      al: ev.muscles.adductorLongus.mtuDeltaPct,
      gracilis: ev.muscles.gracilis.mtuDeltaPct,
      baseAl: ev.baselineAlPct,
    });
  }
  return pts;
}
