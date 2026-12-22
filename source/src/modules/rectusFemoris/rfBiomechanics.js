/**
 * biomechanics.js
 * Pure ES Module biarticular kinematics & biomechanics solver for the Rectus Femoris 3D Lab.
 * Grounded in moment arm and length-tension relationships from Visser et al. (1990),
 * Arnold et al. (2010), van Ingen Schenau (1989), and Prilutsky & Zatsiorsky (1994).
 *
 * NOTE: Outputs are semi-quantitative biomechanical trend indicators for clinical education,
 * NOT patient-specific finite-element stress or clinical diagnostic thresholds.
 */

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;

export const JOINT_LIMITS = {
  hipFlexDeg: { min: -25, max: 120 },
  kneeFlexDeg: { min: 0, max: 140 },
  pelvicTiltDeg: { min: -15, max: 20 },
};

export const NEUTRAL_POSE = {
  hipFlexDeg: 0,
  kneeFlexDeg: 5,
  pelvicTiltDeg: 0,
  hipVelDegPerSec: 0,
  kneeVelDegPerSec: 0,
  activationContext: 'passive', // 'passive' | 'squat' | 'jump' | 'kick' | 'sprint'
};

export const QUICK_BIOMECH_PRESETS = [
  {
    id: 'neutral',
    labelZh: '解剖中立位',
    descZh: '直立参考：髋 0° / 膝 5° / 骨盆 0°',
    pose: { hipFlexDeg: 0, kneeFlexDeg: 5, pelvicTiltDeg: 0, hipVelDegPerSec: 0, kneeVelDegPerSec: 0, activationContext: 'passive' },
  },
  {
    id: 'elyStretch',
    labelZh: 'Ely 极限牵伸位',
    descZh: '髋后伸 -20° + 极度屈膝 135° + 骨盆后倾 -8°',
    pose: { hipFlexDeg: -20, kneeFlexDeg: 135, pelvicTiltDeg: -8, hipVelDegPerSec: -140, kneeVelDegPerSec: 220, activationContext: 'kick' },
  },
  {
    id: 'activeInsufficiency',
    labelZh: '主动不足高危位',
    descZh: '高屈髋 +105° + 伸膝 0° + 骨盆前倾 +10°',
    pose: { hipFlexDeg: 105, kneeFlexDeg: 0, pelvicTiltDeg: 10, hipVelDegPerSec: 40, kneeVelDegPerSec: -40, activationContext: 'passive' },
  },
  {
    id: 'squatLombard',
    labelZh: '深蹲伦巴第协同位',
    descZh: '屈髋 62° + 屈膝 68° 起身蹬伸（准等长能量传导）',
    pose: { hipFlexDeg: 62, kneeFlexDeg: 68, pelvicTiltDeg: 2, hipVelDegPerSec: -115, kneeVelDegPerSec: -135, activationContext: 'squat' },
  },
];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Hip flexion moment arm of rectus femoris in cm.
 * Peaks around 25-40 deg hip flexion (~4.6 cm) and tapers at extreme extension/flexion
 * (Visser 1990; Arnold 2010).
 */
export function computeHipMomentArmCm(effectiveHipFlexDeg) {
  const rad = effectiveHipFlexDeg * DEG2RAD;
  const peakShift = Math.cos((effectiveHipFlexDeg - 30) * DEG2RAD * 0.92);
  const val = 2.95 + 1.65 * Math.max(0.05, peakShift) - 0.15 * Math.sin(rad);
  return Number(clamp(val, 2.3, 4.9).toFixed(2));
}

/**
 * Knee extension moment arm of rectus femoris / patellar mechanism in cm.
 * Peaks around 25-35 deg knee flexion (~4.8 cm) and tapers in deep flexion (~3.1 cm at 130 deg)
 * (Visser 1990; Arnold 2010).
 */
export function computeKneeMomentArmCm(kneeFlexDeg) {
  const k = clamp(kneeFlexDeg, 0, 140);
  const bell = Math.exp(-Math.pow((k - 28) / 62, 2));
  const deepDrop = k > 85 ? (k - 85) * 0.011 : 0;
  const val = 3.25 + 1.55 * bell - deepDrop;
  return Number(clamp(val, 2.6, 5.0).toFixed(2));
}

/**
 * Analytical integration of effective moment arms across joint excursion relative to neutral (0, 0).
 * Hip flexion shortens RF (-), knee flexion lengthens RF (+).
 */
function integrateMtuDeltaMm(effectiveHipFlexDeg, kneeFlexDeg) {
  const steps = 16;
  let hipDeltaMm = 0;
  const dH = effectiveHipFlexDeg / steps;
  for (let i = 0; i < steps; i++) {
    const midH = (i + 0.5) * dH;
    // Convert moment arm cm -> mm (*10), positive hip flexion shortens RF
    hipDeltaMm -= computeHipMomentArmCm(midH) * 10 * (dH * DEG2RAD);
  }

  let kneeDeltaMm = 0;
  const dK = kneeFlexDeg / steps;
  for (let i = 0; i < steps; i++) {
    const midK = (i + 0.5) * dK;
    // Positive knee flexion lengthens RF
    kneeDeltaMm += computeKneeMomentArmCm(midK) * 10 * (dK * DEG2RAD);
  }

  return hipDeltaMm + kneeDeltaMm;
}

const REFERENCE_MTU_LENGTH_MM = 445;

/**
 * Full biarticular biomechanical state solver.
 */
export function solveBiomechanics(inputPose = {}) {
  const pose = {
    ...NEUTRAL_POSE,
    ...inputPose,
  };

  const hipFlexDeg = clamp(pose.hipFlexDeg, JOINT_LIMITS.hipFlexDeg.min, JOINT_LIMITS.hipFlexDeg.max);
  const kneeFlexDeg = clamp(pose.kneeFlexDeg, JOINT_LIMITS.kneeFlexDeg.min, JOINT_LIMITS.kneeFlexDeg.max);
  const pelvicTiltDeg = clamp(pose.pelvicTiltDeg, JOINT_LIMITS.pelvicTiltDeg.min, JOINT_LIMITS.pelvicTiltDeg.max);

  // Anterior pelvic tilt (+pelvicTiltDeg) drops AIIS inferiorly/anteriorly, increasing effective hip flexion
  const effectiveHipFlexDeg = hipFlexDeg + pelvicTiltDeg;

  const hipFlexMomentArmCm = computeHipMomentArmCm(effectiveHipFlexDeg);
  const kneeExtMomentArmCm = computeKneeMomentArmCm(kneeFlexDeg);

  // Subtract neutral reference (hip 0, knee 5) so neutral resting delta = 0.0%
  const rawDeltaMm = integrateMtuDeltaMm(effectiveHipFlexDeg, kneeFlexDeg);
  const neutralOffsetMm = integrateMtuDeltaMm(0, 5);
  const mtuDeltaMm = rawDeltaMm - neutralOffsetMm;
  const mtuDeltaPct = clamp((mtuDeltaMm / REFERENCE_MTU_LENGTH_MM) * 100, -28, 35);

  // Normalized fiber regime & force-length capacity (bell curve around +1.5% + passive elastic tension)
  const activeLengthFactor = Math.exp(-Math.pow((mtuDeltaPct - 1.5) / 14.5, 2));
  const activeForceCapacityPct = Math.round(clamp(activeLengthFactor * 100, 12, 100));

  const passiveTensionIdx = mtuDeltaPct > 8.5
    ? Math.round(clamp(Math.pow((mtuDeltaPct - 8.5) / 16.5, 1.45) * 100, 0, 100))
    : 0;

  let fiberRegime;
  if (mtuDeltaPct <= -10) {
    fiberRegime = {
      code: 'active-insufficiency',
      labelZh: '主动不足区 (Active Insufficiency)',
      labelEn: 'Shortened / Active Insufficiency',
      tone: 'amber',
      detailZh: '肌腹显著缩短，肌节横桥重叠受限，主动输出力矩骤降，屈髋/伸膝迫切依赖单关节协同肌代偿。',
    };
  } else if (mtuDeltaPct >= 14) {
    fiberRegime = {
      code: 'high-passive-stretch',
      labelZh: '高负荷牵张区 (High Eccentric / Passive Stretch)',
      labelEn: 'High Eccentric / Passive Stretch',
      tone: 'red',
      detailZh: '双关节端同时拉长逼近极限！被动胶原张力飙升，若伴随突发发力反转（如射门/冲刺），中央腱及近端肌腱交界极易过载。',
    };
  } else if (mtuDeltaPct >= 6.5) {
    fiberRegime = {
      code: 'lengthened-optimal',
      labelZh: '长力臂蓄能区 (Optimal-Lengthened)',
      labelEn: 'Elastic Loading Zone',
      tone: 'cyan',
      detailZh: '处于适度拉长且弹性刚度上升区间，适合储存回弹势能（如深蹲底端或跑动转换）。',
    };
  } else {
    fiberRegime = {
      code: 'optimal-plateau',
      labelZh: '最适力量平台区 (Optimal Plateau)',
      labelEn: 'Optimal Force-Length Plateau',
      tone: 'emerald',
      detailZh: '肌节处于高效重叠平台，极适合维持准等长刚性传导近远端机械能量（Tendon Action）。',
    };
  }

  // Angular velocity analysis for biarticular energy transfer
  const hipVel = Number(pose.hipVelDegPerSec || 0); // + flexing, - extending
  const kneeVel = Number(pose.kneeVelDegPerSec || 0); // + flexing, - extending
  const ctx = pose.activationContext || 'passive';

  // Rate of RF lengthening (+ means stretching eccentrically)
  const stretchRate = (-hipVel * hipFlexMomentArmCm + kneeVel * kneeExtMomentArmCm) * DEG2RAD;

  // Classify biarticular energy transfer & Lombard's paradox
  let energyTransfer;
  const bothExtending = hipVel < -35 && kneeVel < -35;
  const bothFlexing = hipVel > 35 && kneeVel > 35;
  const lombardParadoxActive =
    ((ctx === 'squat' || ctx === 'jump') && bothExtending && hipFlexDeg > 15 && kneeFlexDeg > 15) ||
    (ctx === 'squat' && hipFlexDeg > 35 && kneeFlexDeg > 35 && Math.abs(mtuDeltaPct) < 6);

  if (stretchRate > 5.0 || (mtuDeltaPct >= 14 && (ctx === 'kick' || ctx === 'sprint'))) {
    energyTransfer = {
      direction: 'eccentric-stretch',
      intensity: Math.round(clamp(45 + Math.max(0, stretchRate) * 2.2 + passiveTensionIdx * 0.4, 25, 100)),
      lombardParadoxActive: false,
      labelZh: '双关节高速离心蓄能 / 剪应力峰值',
      labelEn: 'High-Velocity Eccentric Stretch Load',
      explanationZh: '近端伸髋与远端屈膝叠加快速牵长股直肌，高刚度中央腱承受显著离心蓄能与层间滑移剪切。',
    };
  } else if (bothExtending && (ctx === 'jump' || ctx === 'squat' || Math.abs(stretchRate) < 8)) {
    energyTransfer = {
      direction: 'hip-to-knee',
      intensity: Math.round(clamp(48 + (Math.abs(hipVel) + Math.abs(kneeVel)) * 0.14, 30, 100)),
      lombardParadoxActive,
      labelZh: '近端 → 远端能量传递 (Hip → Knee)',
      labelEn: 'Proximal-to-Distal Power Transfer',
      explanationZh:
        '臀大肌与腘绳肌驱动伸髋产生机械功，准等长收缩的股直肌如动态传动带将近端功率向远端输送助力伸膝（van Ingen Schenau 1989; Prilutsky 1994）。',
    };
  } else if (bothFlexing && (ctx === 'jump' || ctx === 'squat' || ctx === 'gait')) {
    energyTransfer = {
      direction: 'knee-to-hip',
      intensity: Math.round(clamp(42 + (Math.abs(hipVel) + Math.abs(kneeVel)) * 0.14, 25, 100)),
      lombardParadoxActive: false,
      labelZh: '远端 → 近端缓冲吸收 (Knee → Hip)',
      labelEn: 'Distal-to-Proximal Energy Absorption',
      explanationZh:
        '着地或下蹲缓冲时地面反作用力诱发快速屈膝，股直肌向上将冲击机械能传导交由髋周大肌群安全吸能缓冲（Prilutsky 1994）。',
    };
  } else if (stretchRate < -6.0 || mtuDeltaPct <= -10) {
    energyTransfer = {
      direction: 'concentric-shortening',
      intensity: Math.round(clamp(40 + Math.abs(mtuDeltaPct) * 2.2, 25, 95)),
      lombardParadoxActive: false,
      labelZh: '双关节向心缩短 / 主动不足趋向',
      labelEn: 'Concentric Shortening / Active Insufficiency',
      explanationZh: '屈髋伴随伸膝使股直肌两端逼近，向心机械输出快速衰退，屈髋与末端伸膝力矩更多移交单关节协同肌完成。',
    };
  } else {
    energyTransfer = {
      direction: 'quasi-static',
      intensity: Math.round(clamp(18 + Math.abs(mtuDeltaPct) * 1.4, 15, 65)),
      lombardParadoxActive,
      labelZh: '准静态平衡 / 微幅张力耦合',
      labelEn: 'Quasi-Static Equilibrium',
      explanationZh:
        lombardParadoxActive
          ? '闭链屈髋屈膝姿态下股直肌保持接近等长重叠平台，随时准备配合腘绳肌共同实现伸展力矩（伦巴第悖论）。'
          : '静态或低角速度工况，可观察髋膝角度各自独立变化对股直肌张力长度和力臂的瞬时影响。',
    };
  }

  // Synergist & Antagonist demand modeling (0-100 semi-quantitative trend)
  const hipFlexShorteningDemand = clamp((effectiveHipFlexDeg - 45) / 65, 0, 1);
  const deepKneeDemand = clamp(kneeFlexDeg / 110, 0, 1);
  const stretchLoadIdx = clamp((mtuDeltaPct + 4) / 24, 0, 1);

  const iliopsoasDemand = Math.round(
    clamp(
      22 + hipFlexShorteningDemand * 62 + (ctx === 'kick' && hipVel > 50 ? 25 : 0) + (ctx === 'sprint' && hipVel > 80 ? 20 : 0),
      15,
      100
    )
  );

  const vastiDemand = Math.round(
    clamp(
      24 + deepKneeDemand * 48 + (mtuDeltaPct < -6 ? 26 : 0) + (bothExtending ? 22 : 0) + (bothFlexing ? 18 : 0),
      18,
      100
    )
  );

  const hamstringsDemand = Math.round(
    clamp(
      20 + (lombardParadoxActive ? 58 : 0) + (ctx === 'sprint' && hipFlexDeg > 55 ? 45 : 0) + (ctx === 'kick' && hipFlexDeg > 60 ? 38 : 0) + (bothExtending ? 22 : 0),
      15,
      100
    )
  );

  const gluteMaxDemand = Math.round(
    clamp(
      18 + (bothExtending ? 62 : 0) + (ctx === 'squat' ? 35 : 0) + (ctx === 'jump' ? 40 : 0) + (bothFlexing && ctx === 'jump' ? 28 : 0),
      15,
      100
    )
  );

  // Torque trend indices (0-100) reflecting angle-dependent moment arm * force-length potential
  const hipTorquePotential = Math.round(
    clamp((hipFlexMomentArmCm / 4.8) * activeForceCapacityPct * (effectiveHipFlexDeg > 85 ? 0.72 : 1.0), 10, 100)
  );
  const kneeTorquePotential = Math.round(
    clamp((kneeExtMomentArmCm / 4.9) * activeForceCapacityPct * (kneeFlexDeg > 110 ? 0.85 : 1.0), 10, 100)
  );

  const eccStressRiskIdx = Math.round(
    clamp(passiveTensionIdx * 0.65 + (energyTransfer.direction === 'eccentric-stretch' ? 35 : 0) + stretchLoadIdx * 18, 5, 100)
  );

  return {
    pose: {
      hipFlexDeg: Math.round(hipFlexDeg * 10) / 10,
      kneeFlexDeg: Math.round(kneeFlexDeg * 10) / 10,
      pelvicTiltDeg: Math.round(pelvicTiltDeg * 10) / 10,
      effectiveHipFlexDeg: Math.round(effectiveHipFlexDeg * 10) / 10,
    },
    momentArms: {
      hipFlexMomentArmCm,
      kneeExtMomentArmCm,
    },
    lengthTrend: {
      mtuDeltaMm: Math.round(mtuDeltaMm * 10) / 10,
      mtuDeltaPct: Math.round(mtuDeltaPct * 10) / 10,
      activeForceCapacityPct,
      passiveTensionIdx,
      eccStressRiskIdx,
      fiberRegime,
    },
    torqueTrend: {
      hipTorquePotential,
      kneeTorquePotential,
    },
    energyTransfer,
    synergists: {
      iliopsoas: {
        id: 'iliopsoas',
        nameZh: '髂腰肌 (Iliopsoas)',
        demand: iliopsoasDemand,
        roleZh:
          mtuDeltaPct <= -8
            ? '主力接管屈髋：股直肌主动不足，高位屈髋主要依靠髂腰肌'
            : hipVel > 50
            ? '主动协同驱动大腿前摆屈髋'
            : '基础髋前稳定配合',
      },
      vasti: {
        id: 'vasti',
        nameZh: '单关节股三肌 (VL/VM/VI)',
        demand: vastiDemand,
        roleZh:
          lombardParadoxActive
            ? '主力伸膝动力源：输出大量伸膝功，股直肌负责转运髋部功率'
            : mtuDeltaPct <= -8
            ? '代偿末端伸膝：高屈髋位弥补股直肌收缩行程受限'
            : '单关节伸膝协同支撑',
      },
      hamstrings: {
        id: 'hamstrings',
        nameZh: '腘绳肌 (Hamstrings)',
        demand: hamstringsDemand,
        roleZh:
          lombardParadoxActive
            ? '伦巴第悖论共收缩！与股直肌同时发力利用伸髋优势力臂完成闭链起身'
            : hipFlexDeg > 55 && kneeFlexDeg < 35
            ? '高张力离心制动摆腿甩出'
            : '拮抗/协同张力调制',
      },
      gluteMax: {
        id: 'gluteMax',
        nameZh: '臀大肌 (Gluteus Maximus)',
        demand: gluteMaxDemand,
        roleZh:
          energyTransfer.direction === 'hip-to-knee'
            ? '近端功率泵！产生强力伸髋功经股直肌输送向膝关节'
            : energyTransfer.direction === 'knee-to-hip'
            ? '着地接力吸收能量：接管膝向上传递的缓冲负荷'
            : '协同控制骨盆与伸髋力矩',
      },
    },
  };
}

/**
 * Periodic keyframe cycles for all 5 movement demonstrations.
 * phase in [0, 1]. Keyframes wrap smoothly around 0 <-> 1.
 */
export const MOVEMENT_CYCLES = {
  gait: {
    durationSec: 2.8,
    context: 'gait',
    keyframes: [
      { p: 0.0, hip: 26, knee: 5, tilt: 2 },
      { p: 0.14, hip: 18, knee: 18, tilt: 3 },
      { p: 0.35, hip: -4, knee: 7, tilt: 1 },
      { p: 0.50, hip: -15, knee: 10, tilt: -2 },
      { p: 0.65, hip: 4, knee: 58, tilt: 0 },
      { p: 0.78, hip: 26, knee: 55, tilt: 2 },
      { p: 0.90, hip: 30, knee: 16, tilt: 3 },
      { p: 1.0, hip: 26, knee: 5, tilt: 2 },
    ],
  },
  running: {
    durationSec: 2.6,
    context: 'sprint',
    keyframes: [
      { p: 0.0, hip: 28, knee: 24, tilt: 5 },
      { p: 0.16, hip: 8, knee: 42, tilt: 6 },
      { p: 0.30, hip: -21, knee: 25, tilt: 3 },
      { p: 0.44, hip: -18, knee: 118, tilt: 1 },
      { p: 0.60, hip: 38, knee: 112, tilt: 4 },
      { p: 0.76, hip: 68, knee: 46, tilt: 7 },
      { p: 0.88, hip: 54, knee: 18, tilt: 6 },
      { p: 1.0, hip: 28, knee: 24, tilt: 5 },
    ],
  },
  kicking: {
    durationSec: 3.2,
    context: 'kick',
    keyframes: [
      { p: 0.0, hip: 18, knee: 35, tilt: 2 },
      { p: 0.18, hip: -8, knee: 82, tilt: 0 },
      { p: 0.38, hip: -19, knee: 114, tilt: -4 },
      { p: 0.52, hip: 22, knee: 96, tilt: 3 },
      { p: 0.66, hip: 52, knee: 24, tilt: 6 },
      { p: 0.80, hip: 78, knee: 10, tilt: 8 },
      { p: 0.92, hip: 42, knee: 26, tilt: 4 },
      { p: 1.0, hip: 18, knee: 35, tilt: 2 },
    ],
  },
  squat: {
    durationSec: 3.6,
    context: 'squat',
    keyframes: [
      { p: 0.0, hip: 4, knee: 5, tilt: 0 },
      { p: 0.22, hip: 56, knee: 62, tilt: 5 },
      { p: 0.46, hip: 96, knee: 108, tilt: 8 },
      { p: 0.56, hip: 96, knee: 108, tilt: 8 },
      { p: 0.78, hip: 58, knee: 64, tilt: 4 },
      { p: 0.92, hip: 14, knee: 14, tilt: 1 },
      { p: 1.0, hip: 4, knee: 5, tilt: 0 },
    ],
  },
  jump: {
    durationSec: 3.4,
    context: 'jump',
    keyframes: [
      { p: 0.0, hip: 6, knee: 8, tilt: 0 },
      { p: 0.20, hip: 68, knee: 78, tilt: 7 },
      { p: 0.36, hip: 32, knee: 45, tilt: 2 },
      { p: 0.48, hip: -4, knee: 6, tilt: -2 },
      { p: 0.62, hip: 8, knee: 22, tilt: 1 },
      { p: 0.78, hip: 54, knee: 72, tilt: 6 },
      { p: 0.90, hip: 28, knee: 36, tilt: 3 },
      { p: 1.0, hip: 6, knee: 8, tilt: 0 },
    ],
  },
};

/**
 * Periodic keyframe cycles for all 6 rehabilitation exercises (educational biomechanics trajectories).
 */
export const REHAB_EXERCISE_CYCLES = {
  reclinedLegExt: {
    durationSec: 4.8,
    defaultParam: 40,
    context: 'squat',
    keyframes: [
      { p: 0.0, hip: 40, knee: 90, tilt: 0, lHip: 40, lKnee: 90 },
      { p: 0.14, hip: 40, knee: 88, tilt: 0, lHip: 40, lKnee: 90 },
      { p: 0.45, hip: 40, knee: 8, tilt: 0, lHip: 40, lKnee: 90 },
      { p: 0.58, hip: 40, knee: 5, tilt: 0, lHip: 40, lKnee: 90 },
      { p: 0.88, hip: 40, knee: 88, tilt: 0, lHip: 40, lKnee: 90 },
      { p: 1.0, hip: 40, knee: 90, tilt: 0, lHip: 40, lKnee: 90 },
    ],
  },
  splitHipExtKneeExt: {
    durationSec: 5.0,
    defaultParam: 0,
    context: 'squat',
    keyframes: [
      { p: 0.0, hip: -10, knee: 28, tilt: -2, lHip: 36, lKnee: 38 },
      { p: 0.14, hip: -11, knee: 36, tilt: -2, lHip: 44, lKnee: 46 },
      { p: 0.50, hip: -14, knee: 106, tilt: -4, lHip: 82, lKnee: 84 },
      { p: 0.62, hip: -14, knee: 106, tilt: -4, lHip: 82, lKnee: 84 },
      { p: 0.90, hip: -10, knee: 30, tilt: -2, lHip: 38, lKnee: 40 },
      { p: 1.0, hip: -10, knee: 28, tilt: -2, lHip: 36, lKnee: 38 },
    ],
  },
  reverseNordic: {
    durationSec: 5.2,
    defaultParam: 0,
    context: 'squat',
    keyframes: [
      { p: 0.0, hip: 0, knee: 90, tilt: -3 },
      { p: 0.12, hip: -1, knee: 92, tilt: -4 },
      { p: 0.32, hip: -4, knee: 114, tilt: -5 },
      { p: 0.52, hip: -6, knee: 132, tilt: -6 },
      { p: 0.64, hip: -6, knee: 132, tilt: -6 },
      { p: 0.82, hip: -3, knee: 112, tilt: -5 },
      { p: 0.94, hip: 0, knee: 91, tilt: -3 },
      { p: 1.0, hip: 0, knee: 90, tilt: -3 },
    ],
  },
  standingBentKneeHipFlex: {
    durationSec: 4.4,
    defaultParam: 90,
    context: 'passive',
    keyframes: [
      { p: 0.0, hip: -8, knee: 72, tilt: 0, lHip: 0, lKnee: 4 },
      { p: 0.14, hip: 0, knee: 76, tilt: 0, lHip: 0, lKnee: 4 },
      { p: 0.48, hip: 82, knee: 90, tilt: 2, lHip: 0, lKnee: 4 },
      { p: 0.60, hip: 82, knee: 90, tilt: 2, lHip: 0, lKnee: 4 },
      { p: 0.88, hip: 2, knee: 76, tilt: 0, lHip: 0, lKnee: 4 },
      { p: 1.0, hip: -8, knee: 72, tilt: 0, lHip: 0, lKnee: 4 },
    ],
  },
  standingStraightLegHipFlex: {
    durationSec: 4.4,
    defaultParam: 0,
    context: 'passive',
    keyframes: [
      { p: 0.0, hip: -10, knee: 5, tilt: 0, lHip: 0, lKnee: 4 },
      { p: 0.14, hip: 0, knee: 5, tilt: 0, lHip: 0, lKnee: 4 },
      { p: 0.48, hip: 62, knee: 5, tilt: 2, lHip: 0, lKnee: 4 },
      { p: 0.60, hip: 62, knee: 5, tilt: 2, lHip: 0, lKnee: 4 },
      { p: 0.88, hip: 2, knee: 5, tilt: 0, lHip: 0, lKnee: 4 },
      { p: 1.0, hip: -10, knee: 5, tilt: 0, lHip: 0, lKnee: 4 },
    ],
  },
  openChainKickSwing: {
    durationSec: 3.8,
    defaultParam: 100,
    context: 'kick',
    keyframes: [
      { p: 0.0, hip: 10, knee: 28, tilt: 0, lHip: 5, lKnee: 12 },
      { p: 0.16, hip: -8, knee: 78, tilt: -2, lHip: 5, lKnee: 12 },
      { p: 0.30, hip: -16, knee: 108, tilt: -4, lHip: 5, lKnee: 12 },
      { p: 0.46, hip: 28, knee: 76, tilt: 2, lHip: 5, lKnee: 12 },
      { p: 0.60, hip: 58, knee: 16, tilt: 4, lHip: 5, lKnee: 12 },
      { p: 0.76, hip: 40, knee: 26, tilt: 2, lHip: 5, lKnee: 12 },
      { p: 1.0, hip: 10, knee: 28, tilt: 0, lHip: 5, lKnee: 12 },
    ],
  },
};

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    (2 * p1) +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

function sampleRawAngles(cycle, phase01) {
  const frames = cycle.keyframes;
  const p = ((phase01 % 1) + 1) % 1;
  const n = frames.length - 1;

  let idx = 0;
  for (let i = 0; i < n; i++) {
    if (p >= frames[i].p && p <= frames[i + 1].p) {
      idx = i;
      break;
    }
  }
  const f0 = frames[(idx - 1 + n) % n];
  const f1 = frames[idx];
  const f2 = frames[idx + 1];
  const f3 = frames[(idx + 2) % n];

  const span = Math.max(1e-5, f2.p - f1.p);
  const localT = clamp((p - f1.p) / span, 0, 1);

  return {
    hipFlexDeg: clamp(catmullRom(f0.hip, f1.hip, f2.hip, f3.hip, localT), JOINT_LIMITS.hipFlexDeg.min, JOINT_LIMITS.hipFlexDeg.max),
    kneeFlexDeg: clamp(catmullRom(f0.knee, f1.knee, f2.knee, f3.knee, localT), JOINT_LIMITS.kneeFlexDeg.min, JOINT_LIMITS.kneeFlexDeg.max),
    pelvicTiltDeg: clamp(catmullRom(f0.tilt, f1.tilt, f2.tilt, f3.tilt, localT), JOINT_LIMITS.pelvicTiltDeg.min, JOINT_LIMITS.pelvicTiltDeg.max),
  };
}

/**
 * Evaluates a movement cycle at normalized phase01 in [0, 1], computing smoothed angles
 * and finite-difference angular velocities for accurate energy-transfer analysis.
 */
export function evaluateMovementAt(movementId, phase01) {
  const cycle = MOVEMENT_CYCLES[movementId] || MOVEMENT_CYCLES.gait;
  const p = ((phase01 % 1) + 1) % 1;
  const dtPhase = 0.012;
  const dtSec = dtPhase * cycle.durationSec * 0.45; // scaled to realistic athletic cycle tempo

  const cur = sampleRawAngles(cycle, p);
  const prev = sampleRawAngles(cycle, p - dtPhase);
  const next = sampleRawAngles(cycle, p + dtPhase);

  const hipVelDegPerSec = (next.hipFlexDeg - prev.hipFlexDeg) / (2 * dtSec);
  const kneeVelDegPerSec = (next.kneeFlexDeg - prev.kneeFlexDeg) / (2 * dtSec);

  const bio = solveBiomechanics({
    ...cur,
    hipVelDegPerSec,
    kneeVelDegPerSec,
    activationContext: cycle.context,
  });

  return {
    phase: p,
    movementId,
    hipVelDegPerSec: Math.round(hipVelDegPerSec),
    kneeVelDegPerSec: Math.round(kneeVelDegPerSec),
    ...bio,
  };
}

export function sampleMovementCurve(movementId, samples = 60) {
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const phase = i / samples;
    const ev = evaluateMovementAt(movementId, phase);
    pts.push({
      phase,
      hipFlexDeg: ev.pose.hipFlexDeg,
      kneeFlexDeg: ev.pose.kneeFlexDeg,
      mtuDeltaPct: ev.lengthTrend.mtuDeltaPct,
      eccStressRiskIdx: ev.lengthTrend.eccStressRiskIdx,
    });
  }
  return pts;
}

function sampleRawSideAngles(cycle, phase01) {
  const frames = cycle.keyframes;
  const p = ((phase01 % 1) + 1) % 1;
  const n = frames.length - 1;
  let idx = 0;
  for (let i = 0; i < n; i++) {
    if (p >= frames[i].p && p <= frames[i + 1].p) {
      idx = i;
      break;
    }
  }
  const f1 = frames[idx];
  const f2 = frames[idx + 1];
  const span = Math.max(1e-5, f2.p - f1.p);
  const localT = clamp((p - f1.p) / span, 0, 1);
  return {
    leftHipFlexDeg: lerp(f1.lHip ?? f1.hip, f2.lHip ?? f2.hip, localT),
    leftKneeFlexDeg: lerp(f1.lKnee ?? f1.knee, f2.lKnee ?? f2.knee, localT),
  };
}

function sampleRehabPoseWithOptions(exerciseId, cycle, phase01, paramVal) {
  const raw = sampleRawAngles(cycle, phase01);
  const side = sampleRawSideAngles(cycle, phase01);

  if (exerciseId === 'reclinedLegExt') {
    const hipDeg = clamp(paramVal ?? 40, 35, 90);
    return {
      hipFlexDeg: hipDeg,
      kneeFlexDeg: raw.kneeFlexDeg,
      pelvicTiltDeg: clamp((hipDeg - 40) * 0.14, -15, 20),
      leftHipFlexDeg: hipDeg,
      leftKneeFlexDeg: side.leftKneeFlexDeg,
    };
  }

  if (exerciseId === 'splitHipExtKneeExt') {
    const comp = clamp(paramVal ?? 0, 0, 35);
    const ratio = clamp((raw.kneeFlexDeg - 28) / 78, 0, 1);
    return {
      hipFlexDeg: clamp(raw.hipFlexDeg + comp * ratio, JOINT_LIMITS.hipFlexDeg.min, JOINT_LIMITS.hipFlexDeg.max),
      kneeFlexDeg: raw.kneeFlexDeg,
      pelvicTiltDeg: clamp(raw.pelvicTiltDeg + comp * 0.2 * ratio, JOINT_LIMITS.pelvicTiltDeg.min, JOINT_LIMITS.pelvicTiltDeg.max),
      leftHipFlexDeg: side.leftHipFlexDeg,
      leftKneeFlexDeg: side.leftKneeFlexDeg,
      bodyLeanDeg: comp * 0.85 * ratio,
    };
  }

  if (exerciseId === 'standingBentKneeHipFlex') {
    const targetKnee = clamp(paramVal ?? 90, 10, 105);
    const bendRatio = clamp((raw.hipFlexDeg + 8) / 90, 0, 1);
    const kneeDeg = targetKnee < 70
      ? lerp(raw.kneeFlexDeg * (targetKnee / 90), targetKnee, 0.65 + 0.35 * bendRatio)
      : lerp(72, targetKnee, bendRatio);
    return {
      hipFlexDeg: raw.hipFlexDeg,
      kneeFlexDeg: clamp(kneeDeg, JOINT_LIMITS.kneeFlexDeg.min, JOINT_LIMITS.kneeFlexDeg.max),
      pelvicTiltDeg: raw.pelvicTiltDeg,
      leftHipFlexDeg: side.leftHipFlexDeg,
      leftKneeFlexDeg: side.leftKneeFlexDeg,
    };
  }

  if (exerciseId === 'standingStraightLegHipFlex') {
    const antTilt = clamp(paramVal ?? 0, 0, 18);
    const liftRatio = clamp((raw.hipFlexDeg + 10) / 72, 0, 1);
    return {
      hipFlexDeg: raw.hipFlexDeg,
      kneeFlexDeg: raw.kneeFlexDeg,
      pelvicTiltDeg: clamp(raw.pelvicTiltDeg + antTilt * liftRatio, JOINT_LIMITS.pelvicTiltDeg.min, JOINT_LIMITS.pelvicTiltDeg.max),
      leftHipFlexDeg: side.leftHipFlexDeg,
      leftKneeFlexDeg: side.leftKneeFlexDeg,
    };
  }

  if (exerciseId === 'openChainKickSwing') {
    const scale = clamp((paramVal ?? 100) / 100, 0.5, 1.0);
    const restHip = 10;
    const restKnee = 28;
    return {
      hipFlexDeg: clamp(restHip + (raw.hipFlexDeg - restHip) * scale, JOINT_LIMITS.hipFlexDeg.min, JOINT_LIMITS.hipFlexDeg.max),
      kneeFlexDeg: clamp(restKnee + (raw.kneeFlexDeg - restKnee) * scale, JOINT_LIMITS.kneeFlexDeg.min, JOINT_LIMITS.kneeFlexDeg.max),
      pelvicTiltDeg: raw.pelvicTiltDeg * scale,
      leftHipFlexDeg: side.leftHipFlexDeg,
      leftKneeFlexDeg: side.leftKneeFlexDeg,
    };
  }

  // Default: reverseNordic
  const comp = clamp(Number(paramVal) || 0, 0, 35);
  const leanRatio = clamp((raw.kneeFlexDeg - 90) / 42, 0, 1);
  return {
    hipFlexDeg: clamp(raw.hipFlexDeg + comp * leanRatio, JOINT_LIMITS.hipFlexDeg.min, JOINT_LIMITS.hipFlexDeg.max),
    kneeFlexDeg: raw.kneeFlexDeg,
    pelvicTiltDeg: clamp(raw.pelvicTiltDeg + comp * 0.22 * leanRatio, JOINT_LIMITS.pelvicTiltDeg.min, JOINT_LIMITS.pelvicTiltDeg.max),
    leftHipFlexDeg: clamp(raw.hipFlexDeg + comp * leanRatio, JOINT_LIMITS.hipFlexDeg.min, JOINT_LIMITS.hipFlexDeg.max),
    leftKneeFlexDeg: raw.kneeFlexDeg,
  };
}

/**
 * Evaluates any of the 6 rehabilitation exercises at normalized phase01 in [0, 1],
 * computing biarticular RF state plus rigid-body poseExtra & propMode.
 */
export function evaluateRehabExerciseAt(exerciseId, phase01, options = {}) {
  const id = REHAB_EXERCISE_CYCLES[exerciseId] ? exerciseId : 'reverseNordic';
  const cycle = REHAB_EXERCISE_CYCLES[id];
  const p = ((phase01 % 1) + 1) % 1;
  const paramVal =
    options.paramVal !== undefined && options.paramVal !== null
      ? Number(options.paramVal)
      : options.hipCompensationDeg !== undefined
      ? Number(options.hipCompensationDeg)
      : cycle.defaultParam;
  const dtPhase = 0.012;
  const dtSec = dtPhase * cycle.durationSec;

  const cur = sampleRehabPoseWithOptions(id, cycle, p, paramVal);
  const prev = sampleRehabPoseWithOptions(id, cycle, p - dtPhase, paramVal);
  const next = sampleRehabPoseWithOptions(id, cycle, p + dtPhase, paramVal);

  const hipVelDegPerSec = (next.hipFlexDeg - prev.hipFlexDeg) / (2 * dtSec);
  const kneeVelDegPerSec = (next.kneeFlexDeg - prev.kneeFlexDeg) / (2 * dtSec);

  const bio = solveBiomechanics({
    hipFlexDeg: cur.hipFlexDeg,
    kneeFlexDeg: cur.kneeFlexDeg,
    pelvicTiltDeg: cur.pelvicTiltDeg,
    hipVelDegPerSec,
    kneeVelDegPerSec,
    activationContext: cycle.context,
  });

  let poseExtra = {
    bodyLeanDeg: 0,
    leftHipFlexDeg: cur.leftHipFlexDeg,
    leftKneeFlexDeg: cur.leftKneeFlexDeg,
    propMode: 'floor',
    floorY: -8.0,
    pinKneeToGround: false,
    pinLeftFootToFloor: false,
    kneelingFeet: false,
  };

  if (id === 'reclinedLegExt') {
    const bodyLeanDeg = bio.pose.hipFlexDeg - 90; // Keeps thigh horizontal forward (+Z)
    poseExtra = {
      ...poseExtra,
      bodyLeanDeg,
      backrestLeanDeg: bodyLeanDeg,
      propMode: 'bench',
      pinKneeToGround: false,
      pinLeftFootToFloor: false,
    };
  } else if (id === 'splitHipExtKneeExt') {
    poseExtra = {
      ...poseExtra,
      bodyLeanDeg: cur.bodyLeanDeg || 0,
      propMode: 'splitFloor',
      pinLeftFootToFloor: true,
    };
  } else if (id === 'reverseNordic') {
    const bodyLeanDeg = 90 - bio.pose.kneeFlexDeg + bio.pose.hipFlexDeg;
    poseExtra = {
      ...poseExtra,
      bodyLeanDeg,
      propMode: 'mat',
      pinKneeToGround: true,
      groundKneeY: -4.25,
      groundKneeZ: 0.02,
      kneelingFeet: true,
    };
  } else if (id === 'standingBentKneeHipFlex') {
    poseExtra = {
      ...poseExtra,
      propMode: 'standingBandRear',
      pinLeftFootToFloor: true,
    };
  } else if (id === 'standingStraightLegHipFlex') {
    poseExtra = {
      ...poseExtra,
      propMode: 'standingBandFloor',
      pinLeftFootToFloor: true,
    };
  } else if (id === 'openChainKickSwing') {
    poseExtra = {
      ...poseExtra,
      propMode: 'floor',
      pinLeftFootToFloor: true,
    };
  }

  return {
    phase: p,
    exerciseId: id,
    paramVal,
    hipCompensationDeg: paramVal,
    hipVelDegPerSec: Math.round(hipVelDegPerSec),
    kneeVelDegPerSec: Math.round(kneeVelDegPerSec),
    poseExtra,
    ...bio,
  };
}

export function sampleRehabExerciseCurve(exerciseId, options = {}, samples = 60) {
  const id = REHAB_EXERCISE_CYCLES[exerciseId] ? exerciseId : 'reverseNordic';
  const cycle = REHAB_EXERCISE_CYCLES[id];
  const paramVal =
    options.paramVal !== undefined && options.paramVal !== null
      ? Number(options.paramVal)
      : options.hipCompensationDeg !== undefined
      ? Number(options.hipCompensationDeg)
      : cycle.defaultParam;
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const phase = i / samples;
    const ev = evaluateRehabExerciseAt(id, phase, { paramVal });
    const baseEv = Math.abs(paramVal - cycle.defaultParam) > 0.5
      ? evaluateRehabExerciseAt(id, phase, { paramVal: cycle.defaultParam })
      : ev;
    pts.push({
      phase,
      hipFlexDeg: ev.pose.hipFlexDeg,
      kneeFlexDeg: ev.pose.kneeFlexDeg,
      mtuDeltaPct: ev.lengthTrend.mtuDeltaPct,
      baselineMtuDeltaPct: baseEv.lengthTrend.mtuDeltaPct,
      standardMtuDeltaPct: baseEv.lengthTrend.mtuDeltaPct,
    });
  }
  return pts;
}
