/**
 * modules/adductor/addBiomechanics.js
 * Independent multi-planar hip adductor solver highlighting:
 *   - Strict monoarticular Adductor Longus zero-knee-lever invariance (kneeMomentArmCm = 0.0)
 *   - Biarticular Gracilis sensitivity to kneeFlexDeg
 *   - Neumann 2010 sagittal torque inversion (flexor <50° -> neutral 50-65° -> extensor >65°!)
 *   - PLAC anterior pubic tension index & adductor/abductor balance
 *   - 5 everyday recreational sports movements + 6 zero-clipping Aspetar 2026 adductor rehab cycles
 */
import { clamp, sampleCycleKeyframes } from '../../core/math.js';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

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
  { id: 'squeeze45', labelZh: '45° 夹球测试', pose: { hipFlexDeg: 45, kneeFlexDeg: 90, pelvicTiltDeg: 0, hipAbdDeg: -6, hipExtRotDeg: 0, loadContext: 'squeeze' } },
  { id: 'acuteStretch', labelZh: '高危跨步外展', pose: { hipFlexDeg: -8, kneeFlexDeg: 10, pelvicTiltDeg: -4, hipAbdDeg: 42, hipExtRotDeg: 25, loadContext: 'explosive' } },
  { id: 'deepWideSquat', labelZh: '宽距深蹲反转', pose: { hipFlexDeg: 92, kneeFlexDeg: 100, pelvicTiltDeg: 8, hipAbdDeg: 28, hipExtRotDeg: 20, loadContext: 'squat' } },
  { id: 'gracilisCheck', labelZh: '直膝股薄肌牵拉', pose: { hipFlexDeg: 5, kneeFlexDeg: 0, pelvicTiltDeg: 0, hipAbdDeg: 35, hipExtRotDeg: 10, loadContext: 'stretch' } },
];

export function solveAdductorBiomechanics(input = {}) {
  const pose = {
    hipFlexDeg: clamp(input.hipFlexDeg ?? 0, -25, 115),
    kneeFlexDeg: clamp(input.kneeFlexDeg ?? 5, 0, 125),
    pelvicTiltDeg: clamp(input.pelvicTiltDeg ?? 0, -15, 20),
    hipAbdDeg: clamp(input.hipAbdDeg ?? 0, -25, 52),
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
  const gracKnee = -kneeFlexDeg * 0.22;
  const gracDelta = Number(clamp(hipAbdDeg * 0.56 - hipFlexDeg * 0.06 + gracKnee + hipExtRotDeg * 0.06, -30, 30).toFixed(1));

  // Neumann 2010 Sagittal Torque Inversion for Adductor Longus
  const alSagittalMaCm = Number(clamp(3.2 - (hipFlexDeg - 10) * 0.068, -3.4, 3.8).toFixed(2));
  const torqueRoleZh =
    hipFlexDeg < 50 ? '协助屈髋 (Flexor)' : hipFlexDeg <= 65 ? '过渡中性 (Inversion Zone)' : '反转协助伸髋 (Extensor)';

  const addMomentArmCm = Number(clamp(5.4 - Math.max(0, hipAbdDeg) * 0.042, 2.8, 5.8).toFixed(2));

  const ctxBoost = loadContext === 'explosive' ? 24 : loadContext === 'squeeze' ? 18 : loadContext === 'squat' ? 10 : 0;
  const placTensionIdx = Math.round(clamp(18 + Math.max(0, alDelta) * 1.9 + Math.max(0, hipAbdDeg - 12) * 0.8 + ctxBoost, 5, 100));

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
        kneeMomentArmCm: 0.0,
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
        kneeMomentArmCm: 3.1,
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
      { t: 0.30, hip: -6, knee: 12, abd: 42, er: 24 },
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
      { t: 0.32, hip: 12, knee: 22, abd: 38, er: 22 },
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
      { t: 0.28, hip: -14, knee: 42, abd: 34, er: 28 },
      { t: 0.54, hip: 48, knee: 16, abd: 2, er: 18 },
      { t: 0.82, hip: 26, knee: 32, abd: 6, er: 8 },
      { t: 1.0, hip: 10, knee: 22, abd: 6, er: 6 },
    ],
  },
  deepWideSquat: {
    id: 'deepWideSquat',
    ctx: 'squat',
    keyframes: [
      { t: 0.0, hip: 4, knee: 6, abd: 12, er: 12 },
      { t: 0.44, hip: 92, knee: 102, abd: 28, er: 20 },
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

// 6 Zero-Clipping Aspetar 2026 Adductor Rehab Exercises
export function evaluateAddRehabExerciseAt(exerciseId, progress01, opts = {}) {
  const p = ((progress01 % 1) + 1) % 1;
  const param = opts.paramVal;

  // 1. Supine 0°/45°/90° Adductor Squeeze (Aspetar Daily KPI & Foundation isometric)
  if (exerciseId === 'supineSqueeze45') {
    const hipDeg = param ?? 45;
    const kneeDeg = hipDeg >= 75 ? 90 : hipDeg >= 30 ? 90 : 8;
    const bio = solveAdductorBiomechanics({
      hipFlexDeg: hipDeg,
      kneeFlexDeg: kneeDeg,
      hipAbdDeg: -8,
      hipExtRotDeg: 0,
      loadContext: 'squeeze',
    });
    const baseBio = solveAdductorBiomechanics({ hipFlexDeg: 45, kneeFlexDeg: 90, hipAbdDeg: -8, loadContext: 'squeeze' });
    return {
      ...bio,
      progress: p,
      baselineAlPct: baseBio.muscles.adductorLongus.mtuDeltaPct,
      poseExtra: {
        propMode: 'squeezeMat',
        supineContact: { shoulderY: -0.74, heelY: -0.74, flatFeet: hipDeg >= 30 },
        leftHipFlexDeg: hipDeg,
        leftKneeFlexDeg: kneeDeg,
        leftHipAbdDeg: -8,
      },
    };
  }

  // 2. Side-Lying Straight-Leg Adduction (Hölmich 1999; bodyRollDeg +90 puts working Right leg on BOTTOM lifting UPWARD!)
  if (exerciseId === 'sideLyingAdduction') {
    const flexDeg = param ?? 0;
    const kf = [
      { t: 0.0, abd: 2 },     // Bottom working leg resting just above X-axis mat
      { t: 0.44, abd: -20 },  // Adducted cleanly UPWARD (+Y world) toward top flexed leg
      { t: 0.60, abd: -20 },
      { t: 1.0, abd: 2 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['abd']);
    const bio = solveAdductorBiomechanics({
      hipFlexDeg: flexDeg,
      kneeFlexDeg: 6,
      hipAbdDeg: s.abd,
      loadContext: 'active',
    });
    const baseBio = solveAdductorBiomechanics({ hipFlexDeg: 0, kneeFlexDeg: 6, hipAbdDeg: s.abd, loadContext: 'active' });
    return {
      ...bio,
      progress: p,
      baselineAlPct: baseBio.muscles.adductorLongus.mtuDeltaPct,
      poseExtra: {
        propMode: 'sideLyingMat',
        pinSideLyingMat: true,
        bodyRollDeg: 90,
        bodyLeanDeg: 0,
        verticalLift: 0,
        leftHipFlexDeg: 68,
        leftKneeFlexDeg: 82,
        leftHipAbdDeg: -26,
      },
    };
  }

  // 3. Progressive Copenhagen Adduction (Harøy 2019 Level 1-3; open-underneath bench pinned to TOP Right leg!)
  if (exerciseId === 'copenhagenAdduction') {
    const kneeDeg = param ?? 78; // 78° short-lever Level 1 vs 12° long-lever Level 3
    const kf = [
      { t: 0.0, dip: 13, lAbd: 10 }, // Eccentric bottom dip: pelvis drops, bottom leg closer to X-axis mat
      { t: 0.45, dip: 0, lAbd: -4 }, // Peak horizontal plank: bottom leg meets up beneath bench!
      { t: 0.60, dip: 0, lAbd: -4 },
      { t: 1.0, dip: 13, lAbd: 10 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['dip', 'lAbd']);
    // Right working leg stays horizontal on top of bench: totalZ = (-90 - dip) - (-dip) = -90°!
    const bio = solveAdductorBiomechanics({
      hipFlexDeg: 2,
      kneeFlexDeg: kneeDeg,
      hipAbdDeg: -s.dip,
      loadContext: 'explosive',
    });
    const baseBio = solveAdductorBiomechanics({ hipFlexDeg: 2, kneeFlexDeg: 12, hipAbdDeg: -s.dip, loadContext: 'explosive' });
    return {
      ...bio,
      progress: p,
      baselineAlPct: baseBio.muscles.adductorLongus.mtuDeltaPct,
      poseExtra: {
        propMode: 'copenhagenBench',
        pinCopenhagenBench: true,
        bodyRollDeg: -90 - s.dip,
        bodyLeanDeg: 0,
        verticalLift: 0,
        leftHipFlexDeg: 2,
        leftKneeFlexDeg: 10,
        leftHipAbdDeg: s.lAbd,
      },
    };
  }

  // 4. Sliding Lateral Lunge (Exact bilateral level-foot closed-chain solver: BOTH feet at y = -8.0!)
  if (exerciseId === 'sideLungeSlide') {
    const depthAbd = param ?? 28;
    const kf = [
      { t: 0.0, abd: 8 },
      { t: 0.46, abd: depthAbd },
      { t: 0.62, abd: depthAbd },
      { t: 1.0, abd: 8 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['abd']);
    const abdRad = s.abd * DEG2RAD;
    const L1 = 4.25;
    const L2 = 3.68;
    const H = clamp(7.90 * Math.cos(abdRad), 4.6, 7.88);
    // Law of cosines for bent Left stance leg so both soles sit level on floor y = -8.0
    const lKneeRad = Math.acos(clamp((H * H - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1));
    const lHipRad = Math.asin(clamp((L2 * Math.sin(lKneeRad)) / H, 0, 1));
    const leanDeg = Number(clamp((s.abd - 8) * 0.35, 0, 12).toFixed(1));
    const bio = solveAdductorBiomechanics({
      hipFlexDeg: Math.round(leanDeg),
      kneeFlexDeg: 4,
      hipAbdDeg: s.abd,
      hipExtRotDeg: 10,
      loadContext: 'active',
    });
    const baseBio = solveAdductorBiomechanics({
      hipFlexDeg: Math.round(leanDeg),
      kneeFlexDeg: 4,
      hipAbdDeg: Math.min(28, s.abd),
      hipExtRotDeg: 10,
      loadContext: 'active',
    });
    return {
      ...bio,
      progress: p,
      baselineAlPct: baseBio.muscles.adductorLongus.mtuDeltaPct,
      poseExtra: {
        propMode: 'adductorFloor',
        pinRightFootToFloor: true,
        floorY: -8.0,
        bodyLeanDeg: leanDeg,
        leftHipFlexDeg: Number((lHipRad * RAD2DEG + leanDeg).toFixed(1)),
        leftKneeFlexDeg: Number((lKneeRad * RAD2DEG).toFixed(1)),
        leftHipAbdDeg: 6,
      },
    };
  }

  // 5. Wide-Stance Squat (Aspetar Compound Stream & Neumann 2010 torque inversion)
  if (exerciseId === 'sumoSquatControl') {
    const widthAbd = param ?? 26;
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
    const baseBio = solveAdductorBiomechanics({ hipFlexDeg: s.hip, kneeFlexDeg: s.knee, hipAbdDeg: 26, hipExtRotDeg: 18, loadContext: 'squat' });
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
        leftHipExtRotDeg: 18,
      },
    };
  }

  // 6. Standing Lateral Band Adduction / Oblique Cross-Body Kick (Aspetar Accumulation cable-kicking progression!)
  const planeDeg = param ?? 0; // 0° pure frontal adduction vs 45° oblique cross-body kick!
  const crossRatio = clamp(planeDeg / 45, 0, 1);
  const kf = [
    { t: 0.0, abd: 26, hip: -12 * crossRatio },
    { t: 0.44, abd: -6, hip: 35 * crossRatio },
    { t: 0.60, abd: -6, hip: 35 * crossRatio },
    { t: 1.0, abd: 26, hip: -12 * crossRatio },
  ];
  const s = sampleCycleKeyframes(kf, p, ['abd', 'hip']);
  const bio = solveAdductorBiomechanics({
    hipFlexDeg: s.hip,
    kneeFlexDeg: 14, // keeps swinging foot strictly above floor y = -8.0!
    hipAbdDeg: s.abd,
    hipExtRotDeg: Math.round(10 * crossRatio),
    loadContext: crossRatio > 0.4 ? 'explosive' : 'active',
  });
  const baseBio = solveAdductorBiomechanics({
    hipFlexDeg: 0,
    kneeFlexDeg: 14,
    hipAbdDeg: s.abd,
    loadContext: 'active',
  });
  return {
    ...bio,
    progress: p,
    baselineAlPct: baseBio.muscles.adductorLongus.mtuDeltaPct,
    poseExtra: {
      propMode: 'standingBandLateral',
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
