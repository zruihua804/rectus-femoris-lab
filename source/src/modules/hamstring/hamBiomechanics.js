/**
 * modules/hamstring/hamBiomechanics.js
 * Independent 4-muscle posterior-thigh kinematics & biomechanics solver:
 *   - BFlh (Biceps Femoris long head, biarticular: largest hip extension lever arm)
 *   - BFsh (Biceps Femoris short head, MONOARTICULAR: hip moment arm = 0.0 cm!)
 *   - ST   (Semitendinosus, biarticular: largest knee flexion lever arm)
 *   - SM   (Semimembranosus, biarticular: high proximal free-tendon stretch sensitivity)
 *
 * Sign convention (opposite to Rectus Femoris):
 *   + Hip Flexion & + Anterior Pelvic Tilt  ==> LENGTHEN BFlh / ST / SM (+), ZERO effect on BFsh
 *   + Knee Flexion                          ==> SHORTEN all 4 heads (-)
 *
 * NOTE: Semi-quantitative educational trends grounded in Visser 1990, Arnold 2010,
 * Chumanov 2011, Schache 2012, and Kellis 2018 — NOT patient-specific FEA stress.
 */
import { DEG2RAD, clamp, lerp, sampleCycleKeyframes } from '../../core/math.js';

export { DEG2RAD };

export const HAM_JOINT_LIMITS = {
  hipFlexDeg: { min: -25, max: 120 },
  kneeFlexDeg: { min: 0, max: 140 },
  pelvicTiltDeg: { min: -15, max: 20 },
};

export const HAM_NEUTRAL_POSE = {
  hipFlexDeg: 0,
  kneeFlexDeg: 5,
  pelvicTiltDeg: 0,
  hipVelDegPerSec: 0,
  kneeVelDegPerSec: 0,
  activationContext: 'passive',
};

export const HAM_REF_LENGTHS_MM = {
  bflh: 442,
  bfsh: 288,
  st: 465,
  sm: 425,
};

export const HAM_QUICK_PRESETS = [
  {
    id: 'neutral',
    labelZh: '解剖中立位',
    descZh: '直立参考：髋 0° / 膝 5° / 骨盆 0°',
    pose: { hipFlexDeg: 0, kneeFlexDeg: 5, pelvicTiltDeg: 0, hipVelDegPerSec: 0, kneeVelDegPerSec: 0, activationContext: 'passive' },
  },
  {
    id: 'lateSwingSprint',
    labelZh: '冲刺摆动末期 (高危)',
    descZh: '屈髋 72° + 近直膝 16° + 骨盆前倾 +10°（BFlh 偏心峰）',
    pose: { hipFlexDeg: 72, kneeFlexDeg: 16, pelvicTiltDeg: 10, hipVelDegPerSec: -260, kneeVelDegPerSec: 320, activationContext: 'sprint' },
  },
  {
    id: 'highKickStretch',
    labelZh: '高踢腿 / 牵伸极限',
    descZh: '极度屈髋 108° + 直膝 3° + 前倾 +8°（Askling II 型 SM 高危）',
    pose: { hipFlexDeg: 108, kneeFlexDeg: 3, pelvicTiltDeg: 8, hipVelDegPerSec: 80, kneeVelDegPerSec: -40, activationContext: 'stretch' },
  },
  {
    id: 'deepKneeFlexShort',
    labelZh: '主动不足缩短位',
    descZh: '后伸髋 -15° + 深屈膝 125° + 骨盆后倾 -8°',
    pose: { hipFlexDeg: -15, kneeFlexDeg: 125, pelvicTiltDeg: -8, hipVelDegPerSec: 0, kneeVelDegPerSec: 0, activationContext: 'passive' },
  },
];

// Moment arms (cm) derived from Arnold 2010, Visser 1990, Kellis 2018
export function computeHamHipMomentArmCm(muscleId, effHipDeg) {
  if (muscleId === 'bfsh') return 0.0; // Strictly monoarticular!
  const h = clamp(effHipDeg, -30, 130);
  if (muscleId === 'bflh') {
    const val = 5.15 + 1.55 * Math.sin((h + 15) * DEG2RAD * 0.92);
    return Number(clamp(val, 4.4, 6.8).toFixed(2));
  }
  if (muscleId === 'st') {
    const val = 4.95 + 1.45 * Math.sin((h + 12) * DEG2RAD * 0.92);
    return Number(clamp(val, 4.2, 6.5).toFixed(2));
  }
  // sm
  const val = 4.55 + 1.38 * Math.sin((h + 10) * DEG2RAD * 0.92);
  return Number(clamp(val, 3.8, 6.0).toFixed(2));
}

export function computeHamKneeMomentArmCm(muscleId, kneeDeg) {
  const k = clamp(kneeDeg, 0, 140);
  const bell = Math.exp(-Math.pow((k - 58) / 52, 2));
  if (muscleId === 'st') {
    return Number(clamp(2.9 + 1.75 * bell, 2.5, 4.65).toFixed(2)); // Largest knee flexion lever!
  }
  if (muscleId === 'sm') {
    return Number(clamp(2.4 + 1.55 * bell, 2.1, 4.0).toFixed(2));
  }
  if (muscleId === 'bflh') {
    return Number(clamp(2.1 + 1.45 * bell, 1.85, 3.65).toFixed(2));
  }
  // bfsh
  return Number(clamp(1.95 + 1.35 * bell, 1.7, 3.35).toFixed(2));
}

function integrateHamMtuDeltaMm(muscleId, effHipDeg, kneeDeg) {
  const steps = 16;
  let hipMm = 0;
  if (muscleId !== 'bfsh') {
    const dH = effHipDeg / steps;
    for (let i = 0; i < steps; i++) {
      const midH = (i + 0.5) * dH;
      // Positive hip flexion LENGTHENS biarticular hamstrings
      hipMm += computeHamHipMomentArmCm(muscleId, midH) * 10 * (dH * DEG2RAD);
    }
  }
  let kneeMm = 0;
  const dK = (kneeDeg - 5) / steps; // Neutral reference at knee 5 deg
  for (let i = 0; i < steps; i++) {
    const midK = 5 + (i + 0.5) * dK;
    // Positive knee flexion SHORTENS all 4 hamstrings
    kneeMm -= computeHamKneeMomentArmCm(muscleId, midK) * 10 * (dK * DEG2RAD);
  }
  return hipMm + kneeMm;
}

function classifyHamFiberRegime(deltaPct) {
  if (deltaPct >= 14.0) {
    return {
      key: 'high-stretch',
      labelZh: '极度牵张高危区 (High Eccentric / Stretch)',
      tone: 'red',
      descZh: '肌腹与肌内中央腱/近端游离腱承受高被动＋离心叠加应变，冲刺减速或高踢腿末端极易失稳撕裂。',
      forcePotentialPct: Math.round(clamp(76 - (deltaPct - 14) * 2.2, 42, 76)),
    };
  }
  if (deltaPct >= 6.5) {
    return {
      key: 'long-loading',
      labelZh: '长肌长度训练区 (Long-Length Eccentric)',
      tone: 'amber',
      descZh: '利于促进肌束长度适应（RDL / Askling L-Protocol 目标区），但急性期需按耐受与阶段控量。',
      forcePotentialPct: Math.round(clamp(96 - (deltaPct - 6.5) * 2.1, 76, 98)),
    };
  }
  if (deltaPct >= -5.5) {
    return {
      key: 'optimal-plateau',
      labelZh: '最适力量平台区 (Optimal Plateau)',
      tone: 'emerald',
      descZh: '肌小节重叠理想，等长/向心与早期受控抗阻输出高效且肌腱切应力较低。',
      forcePotentialPct: Math.round(clamp(90 + (1 - Math.abs(deltaPct) / 6) * 10, 88, 100)),
    };
  }
  return {
    key: 'active-insuff',
    labelZh: '主动不足缩短区 (Active Insufficiency)',
    tone: 'cyan',
    descZh: '深屈膝叠加伸髋使双关节肌腹极度缩短，肌小节过度重叠，主动屈膝力矩明显下降。',
    forcePotentialPct: Math.round(clamp(72 + (deltaPct + 5.5) * 2.4, 24, 72)),
  };
}

export function solveHamstringBiomechanics(inputPose = {}) {
  const pose = {
    hipFlexDeg: Number(clamp(inputPose.hipFlexDeg ?? 0, -25, 120).toFixed(1)),
    kneeFlexDeg: Number(clamp(inputPose.kneeFlexDeg ?? 5, 0, 140).toFixed(1)),
    pelvicTiltDeg: Number(clamp(inputPose.pelvicTiltDeg ?? 0, -15, 20).toFixed(1)),
    hipVelDegPerSec: Number((inputPose.hipVelDegPerSec ?? 0).toFixed(0)),
    kneeVelDegPerSec: Number((inputPose.kneeVelDegPerSec ?? 0).toFixed(0)),
    activationContext: inputPose.activationContext || 'passive',
  };

  // Effective hip flexion adds anterior pelvic tilt (raises ischial tuberosity -> stretches hamstrings!)
  const effectiveHipDeg = pose.hipFlexDeg + pose.pelvicTiltDeg * 0.92;

  const muscles = {};
  for (const id of ['bflh', 'bfsh', 'st', 'sm']) {
    const deltaMm = integrateHamMtuDeltaMm(id, effectiveHipDeg, pose.kneeFlexDeg);
    const refMm = HAM_REF_LENGTHS_MM[id];
    const deltaPct = (deltaMm / refMm) * 100;
    const hipMa = computeHamHipMomentArmCm(id, effectiveHipDeg);
    const kneeMa = computeHamKneeMomentArmCm(id, pose.kneeFlexDeg);
    const regime = classifyHamFiberRegime(deltaPct);
    muscles[id] = {
      id,
      refMm,
      mtuDeltaMm: Number(deltaMm.toFixed(1)),
      mtuDeltaPct: Number(deltaPct.toFixed(1)),
      hipMomentArmCm: hipMa,
      kneeMomentArmCm: kneeMa,
      forcePotentialPct: regime.forcePotentialPct,
      fiberRegime: regime,
    };
  }

  // Differential strain/shear index at BFlh-BFsh Distal T-Junction (high when hip flex stretches BFlh while BFsh stays neutral/short)
  const diffPct = Math.abs(muscles.bflh.mtuDeltaPct - muscles.bfsh.mtuDeltaPct);
  const tJunctionShearIdx = Math.round(clamp(diffPct * 4.5, 0, 100));

  // Energy transfer direction (hip-to-knee vs knee-to-hip vs eccentric-stretch vs quasi-static)
  let direction = 'quasi-static';
  let labelZh = '准静态平衡 / 低速张力维持';
  let intensity = 22;
  let lombardParadoxActive = false;

  if (pose.hipVelDegPerSec < -60 && pose.kneeVelDegPerSec < -60) {
    direction = 'knee-to-hip';
    labelZh = '伦巴第悖论协同（伸膝＋伸髋：股直肌与腘绳肌双向传导）';
    intensity = clamp(Math.round(Math.abs(pose.hipVelDegPerSec) * 0.25 + 38), 35, 95);
    lombardParadoxActive = true;
  } else if (pose.activationContext === 'sprint' || (muscles.bflh.mtuDeltaPct >= 10 && pose.kneeVelDegPerSec < -80)) {
    direction = 'eccentric-stretch';
    labelZh = '高速摆动末期偏心制动（高危 BFlh 中央腱剪切）';
    intensity = clamp(Math.round(muscles.bflh.mtuDeltaPct * 4.2 + 25), 45, 98);
  } else if (pose.activationContext === 'stretch' || muscles.sm.mtuDeltaPct >= 15) {
    direction = 'eccentric-stretch';
    labelZh = '长肌长度牵伸负荷（SM 近端游离腱 / BFlh 高张力）';
    intensity = clamp(Math.round(muscles.sm.mtuDeltaPct * 3.8 + 18), 40, 96);
  } else if (pose.hipVelDegPerSec > 45 && pose.kneeVelDegPerSec > 35) {
    direction = 'hip-to-knee';
    labelZh = '近端向远端加速能量传递（屈髋驱动屈膝折叠）';
    intensity = 62;
  } else if (pose.hipVelDegPerSec < -45 && pose.kneeVelDegPerSec > 35) {
    direction = 'hip-to-knee';
    labelZh = '推进期伸髋协同屈膝（髋伸力矩主导）';
    intensity = 72;
  }

  // Posterior-chain synergists
  const gluteDemand = Math.round(clamp(28 + Math.max(0, effectiveHipDeg) * 0.65 + (pose.activationContext === 'sprint' ? 22 : 0), 18, 96));
  const adductorDemand = Math.round(clamp(24 + Math.max(0, effectiveHipDeg) * 0.45 + (pose.pelvicTiltDeg > 4 ? 14 : 0), 16, 88));
  const gastrocDemand = Math.round(clamp(20 + (100 - pose.kneeFlexDeg) * 0.35 + (pose.activationContext === 'sprint' ? 24 : 0), 14, 86));

  return {
    pose,
    effectiveHipDeg: Number(effectiveHipDeg.toFixed(1)),
    muscles,
    // Primary headline metric tracks BFlh (most frequently injured hamstring head ~80%)
    lengthTrend: {
      mtuDeltaPct: muscles.bflh.mtuDeltaPct,
      mtuDeltaMm: muscles.bflh.mtuDeltaMm,
      fiberRegime: muscles.bflh.fiberRegime,
      forcePotentialPct: muscles.bflh.forcePotentialPct,
    },
    tJunctionShearIdx,
    energyTransfer: {
      direction,
      labelZh,
      intensity,
      lombardParadoxActive,
    },
    synergists: {
      gluteMax: {
        demand: gluteDemand,
        labelZh: '臀大肌 (Gluteus Maximus)',
        roleZh: effectiveHipDeg > 50 ? '高屈髋位主力伸髋协同，分担 BFlh 近端负载' : '骨盆后倾与伸髋稳定协同',
      },
      adductorMagnus: {
        demand: adductorDemand,
        labelZh: '大收肌坐骨部 (Adductor Magnus)',
        roleZh: '内侧第四腘绳肌，深屈髋起动阶段协同伸髋',
      },
      gastrocnemius: {
        demand: gastrocDemand,
        labelZh: '腓肠肌 (Gastrocnemius)',
        roleZh: '跨膝后侧协同屈膝，与半膜/股二头远端形成张力偶联',
      },
    },
  };
}

// 5 Hamstring-Specific Functional Movement Cycles
export const HAM_MOVEMENT_CYCLES = {
  sprinting: {
    id: 'sprinting',
    ctx: 'sprint',
    keyframes: [
      { t: 0.0, hip: 28, knee: 24, tilt: 7 },    // Early stance foot strike
      { t: 0.16, hip: -14, knee: 20, tilt: 10 }, // Mid-late stance push-off
      { t: 0.34, hip: 6, knee: 96, tilt: 9 },    // Early swing heel-to-glute
      { t: 0.54, hip: 64, knee: 112, tilt: 8 },  // Mid swing peak hip flex
      { t: 0.72, hip: 76, knee: 24, tilt: 11 },  // Late swing eccentric peak!
      { t: 0.86, hip: 62, knee: 12, tilt: 10 },  // Terminal swing deceleration!
      { t: 1.0, hip: 28, knee: 24, tilt: 7 },
    ],
  },
  highKick: {
    id: 'highKick',
    ctx: 'stretch',
    keyframes: [
      { t: 0.0, hip: 5, knee: 12, tilt: 0 },
      { t: 0.22, hip: -12, knee: 48, tilt: -4 },
      { t: 0.48, hip: 98, knee: 14, tilt: 8 },
      { t: 0.64, hip: 112, knee: 3, tilt: 10 },  // Peak Type II stretch!
      { t: 0.82, hip: 56, knee: 24, tilt: 4 },
      { t: 1.0, hip: 5, knee: 12, tilt: 0 },
    ],
  },
  acceleration: {
    id: 'acceleration',
    ctx: 'sprint',
    keyframes: [
      { t: 0.0, hip: 62, knee: 54, tilt: 14 },   // Forward lean initial contact
      { t: 0.22, hip: 22, knee: 34, tilt: 15 },  // Early stance shear!
      { t: 0.42, hip: -16, knee: 16, tilt: 12 }, // Triple extension toe-off
      { t: 0.66, hip: 48, knee: 102, tilt: 11 }, // Rapid swing recovery
      { t: 0.85, hip: 74, knee: 58, tilt: 13 },  // High knee drive prep
      { t: 1.0, hip: 62, knee: 54, tilt: 14 },
    ],
  },
  rdlHinge: {
    id: 'rdlHinge',
    ctx: 'passive',
    keyframes: [
      { t: 0.0, hip: 4, knee: 12, tilt: 0 },
      { t: 0.35, hip: 52, knee: 16, tilt: 4 },
      { t: 0.56, hip: 86, knee: 16, tilt: 8 },   // Bottom eccentric hinge peak
      { t: 0.84, hip: 22, knee: 14, tilt: 2 },
      { t: 1.0, hip: 4, knee: 12, tilt: 0 },
    ],
  },
  runningGait: {
    id: 'runningGait',
    ctx: 'passive',
    keyframes: [
      { t: 0.0, hip: 26, knee: 18, tilt: 4 },
      { t: 0.20, hip: -12, knee: 22, tilt: 6 },
      { t: 0.40, hip: 8, knee: 78, tilt: 5 },
      { t: 0.64, hip: 44, knee: 82, tilt: 4 },
      { t: 0.84, hip: 46, knee: 20, tilt: 5 },
      { t: 1.0, hip: 26, knee: 18, tilt: 4 },
    ],
  },
};

export function evaluateHamMovementAt(movementId, phase01) {
  const cyc = HAM_MOVEMENT_CYCLES[movementId] || HAM_MOVEMENT_CYCLES.sprinting;
  const dt = 0.015;
  const cur = sampleCycleKeyframes(cyc.keyframes, phase01, ['hip', 'knee', 'tilt']);
  const nxt = sampleCycleKeyframes(cyc.keyframes, phase01 + dt, ['hip', 'knee', 'tilt']);
  const hipVel = (nxt.hip - cur.hip) / dt;
  const kneeVel = (nxt.knee - cur.knee) / dt;
  const bio = solveHamstringBiomechanics({
    hipFlexDeg: cur.hip,
    kneeFlexDeg: cur.knee,
    pelvicTiltDeg: cur.tilt,
    hipVelDegPerSec: hipVel,
    kneeVelDegPerSec: kneeVel,
    activationContext: cyc.ctx,
  });
  return { ...bio, phase: ((phase01 % 1) + 1) % 1 };
}

export function sampleHamMovementCurve(movementId, samples = 48) {
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const p = i / samples;
    const ev = evaluateHamMovementAt(movementId, p);
    pts.push({
      p,
      hip: ev.pose.hipFlexDeg,
      knee: ev.pose.kneeFlexDeg,
      bflh: ev.muscles.bflh.mtuDeltaPct,
      bfsh: ev.muscles.bfsh.mtuDeltaPct,
      st: ev.muscles.st.mtuDeltaPct,
      sm: ev.muscles.sm.mtuDeltaPct,
    });
  }
  return pts;
}

// 6 Evidence-Based Hamstring Rehab Exercise Cycles
export function evaluateHamRehabExerciseAt(exerciseId, progress01, opts = {}) {
  const p = ((progress01 % 1) + 1) % 1;
  const param = opts.paramVal;

  if (exerciseId === 'rdl') {
    const kneeAngle = param ?? 14;
    const kf = [
      { t: 0.0, hip: 5, tilt: 0, lean: 0 },
      { t: 0.45, hip: 82, tilt: 6, lean: 74 },
      { t: 0.60, hip: 82, tilt: 6, lean: 74 },
      { t: 1.0, hip: 5, tilt: 0, lean: 0 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['hip', 'tilt', 'lean']);
    const bio = solveHamstringBiomechanics({
      hipFlexDeg: s.hip,
      kneeFlexDeg: kneeAngle,
      pelvicTiltDeg: s.tilt,
      activationContext: s.hip > 55 ? 'stretch' : 'passive',
    });
    const baseBio = solveHamstringBiomechanics({ hipFlexDeg: s.hip, kneeFlexDeg: 14, pelvicTiltDeg: s.tilt });
    return {
      ...bio,
      progress: p,
      baselineMtuPct: baseBio.muscles.bflh.mtuDeltaPct,
      poseExtra: {
        propMode: 'floor',
        pinRightFootToFloor: true,
        bodyLeanDeg: s.lean,
        leftHipFlexDeg: s.hip,
        leftKneeFlexDeg: kneeAngle,
      },
    };
  }

  if (exerciseId === 'asklingExtender') {
    const hipHold = param ?? 90;
    const kf = [
      { t: 0.0, knee: 92 },
      { t: 0.44, knee: 14 },
      { t: 0.60, knee: 14 },
      { t: 1.0, knee: 92 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['knee']);
    const bio = solveHamstringBiomechanics({
      hipFlexDeg: hipHold,
      kneeFlexDeg: s.knee,
      pelvicTiltDeg: 0,
      activationContext: s.knee < 30 ? 'stretch' : 'passive',
    });
    const baseBio = solveHamstringBiomechanics({ hipFlexDeg: 90, kneeFlexDeg: s.knee, pelvicTiltDeg: 0 });
    return {
      ...bio,
      progress: p,
      baselineMtuPct: baseBio.muscles.bflh.mtuDeltaPct,
      poseExtra: {
        propMode: 'supineMat',
        pinPelvisSupine: true,
        supinePelvisY: -0.05,
        bodyLeanDeg: -90,
        leftHipFlexDeg: 4,
        leftKneeFlexDeg: 6,
      },
    };
  }

  if (exerciseId === 'asklingDiver') {
    const stanceKnee = param ?? 15;
    const kf = [
      { t: 0.0, hip: 6, lean: 4, lHip: -4, lKnee: 12 },
      { t: 0.44, hip: 78, lean: 74, lHip: -10, lKnee: 8 },
      { t: 0.60, hip: 78, lean: 74, lHip: -10, lKnee: 8 },
      { t: 1.0, hip: 6, lean: 4, lHip: -4, lKnee: 12 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['hip', 'lean', 'lHip', 'lKnee']);
    const bio = solveHamstringBiomechanics({
      hipFlexDeg: s.hip,
      kneeFlexDeg: stanceKnee,
      pelvicTiltDeg: s.hip > 50 ? 4 : 0,
      activationContext: s.hip > 50 ? 'stretch' : 'passive',
    });
    const baseBio = solveHamstringBiomechanics({ hipFlexDeg: s.hip, kneeFlexDeg: 15, pelvicTiltDeg: s.hip > 50 ? 4 : 0 });
    return {
      ...bio,
      progress: p,
      baselineMtuPct: baseBio.muscles.bflh.mtuDeltaPct,
      poseExtra: {
        propMode: 'floor',
        pinRightFootToFloor: true,
        bodyLeanDeg: s.lean,
        leftHipFlexDeg: s.lHip,
        leftKneeFlexDeg: s.lKnee,
      },
    };
  }

  if (exerciseId === 'asklingGlider') {
    const trunkLean = param ?? 22;
    const kf = [
      { t: 0.0, hip: 32, knee: 24, lHip: 6, lKnee: 18 },
      { t: 0.46, hip: 74, knee: 16, lHip: -32, lKnee: 22 },
      { t: 0.62, hip: 74, knee: 16, lHip: -32, lKnee: 22 },
      { t: 1.0, hip: 32, knee: 24, lHip: 6, lKnee: 18 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['hip', 'knee', 'lHip', 'lKnee']);
    const effHip = clamp(s.hip + (trunkLean - 22) * 0.75, 10, 96);
    const bio = solveHamstringBiomechanics({
      hipFlexDeg: effHip,
      kneeFlexDeg: s.knee,
      pelvicTiltDeg: trunkLean > 10 ? 4 : 0,
      activationContext: effHip > 58 ? 'stretch' : 'passive',
    });
    const baseBio = solveHamstringBiomechanics({ hipFlexDeg: s.hip, kneeFlexDeg: s.knee, pelvicTiltDeg: 4 });
    return {
      ...bio,
      progress: p,
      baselineMtuPct: baseBio.muscles.bflh.mtuDeltaPct,
      poseExtra: {
        propMode: 'gliderFloor',
        pinRightFootToFloor: true,
        bodyLeanDeg: trunkLean,
        leftHipFlexDeg: s.lHip - trunkLean * 0.5,
        leftKneeFlexDeg: s.lKnee,
      },
    };
  }

  if (exerciseId === 'longLeverBridge') {
    const kneeDeg = param ?? 30;
    const kf = [
      { t: 0.0, hip: 26 },
      { t: 0.36, hip: 0 },
      { t: 0.62, hip: 0 },
      { t: 1.0, hip: 26 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['hip']);
    const bio = solveHamstringBiomechanics({
      hipFlexDeg: s.hip,
      kneeFlexDeg: kneeDeg,
      pelvicTiltDeg: 0,
      activationContext: 'passive',
    });
    const baseBio = solveHamstringBiomechanics({ hipFlexDeg: s.hip, kneeFlexDeg: 30, pelvicTiltDeg: 0 });
    return {
      ...bio,
      progress: p,
      baselineMtuPct: baseBio.muscles.bflh.mtuDeltaPct,
      poseExtra: {
        propMode: 'bridgeMat',
        supineContact: { shoulderY: -0.76, heelY: 0.54, flatFeet: false },
        leftHipFlexDeg: s.hip,
        leftKneeFlexDeg: kneeDeg,
      },
    };
  }

  if (exerciseId === 'supineSlider') {
    const hipBridgeFlexDeg = param ?? 8;
    const kf = [
      { t: 0.0, knee: 84, hip: hipBridgeFlexDeg + 8 },
      { t: 0.50, knee: 16, hip: hipBridgeFlexDeg },
      { t: 0.62, knee: 16, hip: hipBridgeFlexDeg },
      { t: 1.0, knee: 84, hip: hipBridgeFlexDeg + 8 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['knee', 'hip']);
    const bio = solveHamstringBiomechanics({
      hipFlexDeg: s.hip,
      kneeFlexDeg: s.knee,
      pelvicTiltDeg: 0,
      activationContext: s.knee < 38 ? 'stretch' : 'passive',
    });
    const baseBio = solveHamstringBiomechanics({ hipFlexDeg: 8 + (s.hip - hipBridgeFlexDeg), kneeFlexDeg: s.knee, pelvicTiltDeg: 0 });
    return {
      ...bio,
      progress: p,
      baselineMtuPct: baseBio.muscles.bflh.mtuDeltaPct,
      poseExtra: {
        propMode: 'sliderMat',
        supineContact: { shoulderY: -0.76, heelY: -0.74, flatFeet: false },
        leftHipFlexDeg: s.hip,
        leftKneeFlexDeg: s.knee,
      },
    };
  }

  if (exerciseId === 'hipExt45') {
    const kneeDeg = param ?? 10;
    const kf = [
      { t: 0.0, hip: 6, tilt: 0 },
      { t: 0.45, hip: 76, tilt: 5 },
      { t: 0.60, hip: 76, tilt: 5 },
      { t: 1.0, hip: 6, tilt: 0 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['hip', 'tilt']);
    const bio = solveHamstringBiomechanics({
      hipFlexDeg: s.hip,
      kneeFlexDeg: kneeDeg,
      pelvicTiltDeg: s.tilt,
      activationContext: s.hip > 50 ? 'stretch' : 'passive',
    });
    const baseBio = solveHamstringBiomechanics({ hipFlexDeg: s.hip, kneeFlexDeg: 10, pelvicTiltDeg: s.tilt });
    return {
      ...bio,
      progress: p,
      baselineMtuPct: baseBio.muscles.bflh.mtuDeltaPct,
      poseExtra: {
        propMode: 'romanChair45',
        pinRomanChair45: true,
        bodyLeanDeg: 45 + s.hip,
        leftHipFlexDeg: s.hip,
        leftKneeFlexDeg: kneeDeg,
      },
    };
  }

  if (exerciseId === 'hipThrust') {
    const kneeDeg = param ?? 92;
    const kf = [
      { t: 0.0, hip: 52 },
      { t: 0.42, hip: 0 },
      { t: 0.62, hip: 0 },
      { t: 1.0, hip: 52 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['hip']);
    const bio = solveHamstringBiomechanics({
      hipFlexDeg: s.hip,
      kneeFlexDeg: kneeDeg,
      pelvicTiltDeg: 0,
      activationContext: 'passive',
    });
    const baseBio = solveHamstringBiomechanics({ hipFlexDeg: s.hip, kneeFlexDeg: 92, pelvicTiltDeg: 0 });
    return {
      ...bio,
      progress: p,
      baselineMtuPct: baseBio.muscles.bflh.mtuDeltaPct,
      poseExtra: {
        propMode: 'hipThrustBench',
        supineContact: { shoulderY: 0.55, heelY: -0.76, flatFeet: true },
        leftHipFlexDeg: s.hip,
        leftKneeFlexDeg: kneeDeg,
      },
    };
  }

  if (exerciseId === 'plankLegLift') {
    const pelvicSagDeg = param ?? 0;
    const kf = [
      { t: 0.0, hip: 0, ratio: 0 },
      { t: 0.44, hip: -18, ratio: 1 },
      { t: 0.62, hip: -18, ratio: 1 },
      { t: 1.0, hip: 0, ratio: 0 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['hip', 'ratio']);
    const bio = solveHamstringBiomechanics({
      hipFlexDeg: s.hip,
      kneeFlexDeg: 6,
      pelvicTiltDeg: pelvicSagDeg * s.ratio,
      activationContext: 'passive',
    });
    const baseBio = solveHamstringBiomechanics({ hipFlexDeg: s.hip, kneeFlexDeg: 6, pelvicTiltDeg: 0 });
    return {
      ...bio,
      progress: p,
      baselineMtuPct: baseBio.muscles.bflh.mtuDeltaPct,
      poseExtra: {
        propMode: 'plankMat',
        pinPronePlank: true,
        bodyLeanDeg: 82,
        leftHipFlexDeg: 0,
        leftKneeFlexDeg: 4,
      },
    };
  }

  if (exerciseId === 'walkingLunge') {
    const trunkLeanDeg = param ?? 18;
    const kf = [
      { t: 0.0, hip: 8, knee: 10, lHip: -4, lKnee: 10, d: 0 },
      { t: 0.45, hip: 74, knee: 86, lHip: -24, lKnee: 82, d: 1 },
      { t: 0.60, hip: 74, knee: 86, lHip: -24, lKnee: 82, d: 1 },
      { t: 1.0, hip: 8, knee: 10, lHip: -4, lKnee: 10, d: 0 },
    ];
    const s = sampleCycleKeyframes(kf, p, ['hip', 'knee', 'lHip', 'lKnee', 'd']);
    const leanAmt = trunkLeanDeg * s.d;
    const effHip = clamp(s.hip + (trunkLeanDeg - 10) * 0.65 * s.d, 0, 96);
    const bio = solveHamstringBiomechanics({
      hipFlexDeg: effHip,
      kneeFlexDeg: s.knee,
      pelvicTiltDeg: leanAmt * 0.25,
      activationContext: s.d > 0.6 ? 'stretch' : 'passive',
    });
    const baseBio = solveHamstringBiomechanics({ hipFlexDeg: s.hip, kneeFlexDeg: s.knee, pelvicTiltDeg: 0 });
    return {
      ...bio,
      progress: p,
      baselineMtuPct: baseBio.muscles.bflh.mtuDeltaPct,
      poseExtra: {
        propMode: 'floor',
        pinRightFootToFloor: true,
        bodyLeanDeg: leanAmt,
        leftHipFlexDeg: s.lHip,
        leftKneeFlexDeg: s.lKnee,
      },
    };
  }

  // Default: Nordic Hamstring Exercise (NHE)
  const hipCompDeg = param ?? 0;
  const kf = [
    { t: 0.0, knee: 90, lean: 0 },
    { t: 0.54, knee: 32, lean: 58 },
    { t: 0.66, knee: 32, lean: 58 },
    { t: 1.0, knee: 90, lean: 0 },
  ];
  const s = sampleCycleKeyframes(kf, p, ['knee', 'lean']);
  const compAmt = hipCompDeg * clamp((90 - s.knee) / 58, 0, 1);
  const bio = solveHamstringBiomechanics({
    hipFlexDeg: compAmt,
    kneeFlexDeg: s.knee,
    pelvicTiltDeg: compAmt * 0.25,
    activationContext: s.knee < 55 ? 'sprint' : 'passive',
  });
  const baseBio = solveHamstringBiomechanics({ hipFlexDeg: 0, kneeFlexDeg: s.knee, pelvicTiltDeg: 0 });
  return {
    ...bio,
    progress: p,
    baselineMtuPct: baseBio.muscles.bflh.mtuDeltaPct,
    poseExtra: {
      propMode: 'nordicMat',
      pinKneeToGround: true,
      kneelingFeet: true,
      bodyLeanDeg: s.lean + compAmt * 0.65,
      leftHipFlexDeg: compAmt,
      leftKneeFlexDeg: s.knee,
    },
  };
}

export function sampleHamRehabCurve(exerciseId, contrastVal, samples = 48) {
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const p = i / samples;
    const ev = evaluateHamRehabExerciseAt(exerciseId, p, { paramVal: contrastVal });
    pts.push({
      p,
      hip: ev.pose.hipFlexDeg,
      knee: ev.pose.kneeFlexDeg,
      bflh: ev.muscles.bflh.mtuDeltaPct,
      bfsh: ev.muscles.bfsh.mtuDeltaPct,
      st: ev.muscles.st.mtuDeltaPct,
      baseBflh: ev.baselineMtuPct,
    });
  }
  return pts;
}
