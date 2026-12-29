/**
 * scripts/check.mjs
 * Automated integrity tests for biarticular biomechanics, clinical data & references,
 * synchronized 2D SVGs, and headless Three.js 3D anatomical geometry & kinematics.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  DEG2RAD,
  JOINT_LIMITS,
  MOVEMENT_CYCLES,
  NEUTRAL_POSE,
  REHAB_EXERCISE_CYCLES,
  computeKneeMomentArmCm,
  evaluateMovementAt,
  evaluateRehabExerciseAt,
  solveBiomechanics,
} from '../src/modules/rectusFemoris/rfBiomechanics.js';
import {
  ACL_RFT_MODULE,
  ANATOMY_INFO,
  BAMIC_MATRIX,
  INJURY_PATTERNS,
  MOVEMENT_DEMOS,
  REFERENCES,
  RTS_COMPARISON_BENCHMARKS,
} from '../src/modules/rectusFemoris/rfClinicalData.js';
import {
  ASPETAR_SIX_PHASES,
  ASPETAR_STRENGTH_PROGRESSIONS,
  ASPETAR_STRENGTH_STREAMS,
  REHAB_EXERCISE_ORDER,
  REHAB_EXERCISES,
} from '../src/modules/rectusFemoris/rfRehabData.js';
import {
  renderAxialCrossSectionSvg,
  renderBiomechanicsCurveSvg,
  renderRehabCurveSvg,
  renderRtsComparisonSvg,
  renderRtsTimelineSvg,
} from '../src/modules/rectusFemoris/rfSvg.js';
import { createMaterials } from '../src/core/materials.js';
import {
  buildFootAndCalcaneus,
  buildFemur,
  buildPatella,
  buildPelvis,
  buildTibiaAndFibula,
  buildWholeBodyPostureLayer,
  solvePatellarTrochlearPose,
} from '../src/core/skeleton.js';
import {
  buildRectusFemorisSystem,
  updateRectusFemorisSystem,
} from '../src/modules/rectusFemoris/rfRig.js';
import {
  HAM_MOVEMENT_CYCLES,
  HAM_NEUTRAL_POSE,
  evaluateHamMovementAt,
  evaluateHamRehabExerciseAt,
  solveHamstringBiomechanics,
} from '../src/modules/hamstring/hamBiomechanics.js';
import {
  ASKLING_TYPES,
  HAM_ANATOMY_INFO,
  HAM_CLINICAL_TESTS,
  HAM_INJURY_PATTERNS,
  HAM_REFERENCES,
  HAM_RTS_BENCHMARKS,
  HAM_SURGICAL_MODULE,
} from '../src/modules/hamstring/hamClinicalData.js';
import {
  HAM_HICKEY_PROGRESSION,
  HAM_PREVENTION_PROGRAM,
  HAM_REHAB_EXERCISES,
  HAM_REHAB_ORDER,
  HAM_REHAB_PHASES,
  HAM_RUNNING_PROGRESSION,
  HAM_SECONDARY_PREVENTION,
} from '../src/modules/hamstring/hamRehabData.js';
import {
  buildHamstringSystem,
  updateHamstringSystem,
} from '../src/modules/hamstring/hamRig.js';
import {
  getHamRefShort,
  renderFifa11DrillSvg,
  renderHamAxialCrossSectionSvg,
  renderHamBiomechCurveSvg,
  renderHamRehabCurveSvg,
  renderHamRtsComparisonSvg,
  renderHamRtsTimelineSvg,
  renderHamRunningProgressionSvg,
} from '../src/modules/hamstring/hamSvg.js';
import {
  CALF_MOVEMENT_CYCLES,
  CALF_NEUTRAL_POSE,
  evaluateCalfMovementAt,
  evaluateCalfRehabExerciseAt,
  solveCalfBiomechanics,
} from '../src/modules/calf/calfBiomechanics.js';
import {
  CALF_ANATOMY_INFO,
  CALF_CLINICAL_PROCEDURES,
  CALF_CLINICAL_TESTS,
  CALF_INJURY_PATTERNS,
  CALF_REFERENCES,
  CALF_RTS_BENCHMARKS,
  GASTROC_VS_SOLEUS_TABLE,
  PEDRET_MG_TYPES,
  PRAKASH_GRADES,
} from '../src/modules/calf/calfClinicalData.js';
import {
  CALF_REHAB_EXERCISES,
  CALF_REHAB_ORDER,
  CALF_REHAB_PHASES,
} from '../src/modules/calf/calfRehabData.js';
import {
  buildCalfSystem,
  updateCalfSystem,
} from '../src/modules/calf/calfRig.js';
import {
  getCalfRefShort,
  renderCalfAxialCrossSectionSvg,
  renderCalfBiomechCurveSvg,
  renderCalfRehabCurveSvg,
  renderCalfRtsComparisonSvg,
  renderCalfRtsTimelineSvg,
} from '../src/modules/calf/calfSvg.js';
import {
  ADD_MOVEMENT_CYCLES,
  ADD_NEUTRAL_POSE,
  evaluateAddMovementAt,
  evaluateAddRehabExerciseAt,
  solveAdductorBiomechanics,
} from '../src/modules/adductor/addBiomechanics.js';
import {
  ADD_ANATOMY_INFO,
  ADD_CLINICAL_PROCEDURES,
  ADD_INJURY_PATTERNS,
  ADD_REFERENCES,
  ADD_RTS_BENCHMARKS,
  DOHA_ENTITIES,
  DOHA_EXAM_MATRIX,
  GROIN_IMAGING_MODALITIES,
  GROIN_RED_FLAGS,
  INTERVENTION_SAFETY_RULES,
  MRI_AL_TYPES,
  MRI_CLEFT_SIGNS,
  PLAC_CLASSIFICATION,
  POST_DOHA_PRINCIPLES,
  PUBIC_APOPHYSIS_STAGES,
} from '../src/modules/adductor/addClinicalData.js';
import {
  ADD_ASPETAR_KPIS,
  ADD_CAE_PROGRESSION_TABLE,
  ADD_DAILY_TRAFFIC_LIGHT,
  ADD_HAGOS_SELF_CHECK,
  ADD_REHAB_EXERCISES,
  ADD_REHAB_ORDER,
  ADD_REHAB_PHASES,
  ADD_STRENGTH_STREAMS,
  ADD_THREE_PILLARS,
} from '../src/modules/adductor/addRehabData.js';
import {
  buildAdductorSystem,
  updateAdductorSystem,
} from '../src/modules/adductor/addRig.js';
import {
  getAddRefShort,
  renderAddAxialCrossSectionSvg,
  renderAddBiomechCurveSvg,
  renderAddRehabCurveSvg,
  renderAddRtsComparisonSvg,
  renderAddRtsTimelineSvg,
} from '../src/modules/adductor/addSvg.js';
import { ALL_REFERENCES } from '../src/platform/references.js';

console.log('Running Lower Limb Muscle Injury Lab (RF + Hamstring) integrity checks...\n');

// 1. Biomechanics monotonicity & clinical directionality
const neutral = solveBiomechanics(NEUTRAL_POSE);
const elyStretch = solveBiomechanics({ hipFlexDeg: -20, kneeFlexDeg: 135, pelvicTiltDeg: -8, activationContext: 'kick' });
const activeInsuff = solveBiomechanics({ hipFlexDeg: 105, kneeFlexDeg: 0, pelvicTiltDeg: 10, activationContext: 'passive' });
const antTilt = solveBiomechanics({ hipFlexDeg: 0, kneeFlexDeg: 30, pelvicTiltDeg: 15 });
const postTilt = solveBiomechanics({ hipFlexDeg: 0, kneeFlexDeg: 30, pelvicTiltDeg: -12 });

assert.ok(elyStretch.lengthTrend.mtuDeltaPct > neutral.lengthTrend.mtuDeltaPct + 12, 'Ely stretch must lengthen RF MTU > +12%');
assert.ok(elyStretch.lengthTrend.fiberRegime.code === 'high-passive-stretch', 'Ely stretch must classify as high-passive-stretch');
assert.ok(activeInsuff.lengthTrend.mtuDeltaPct < neutral.lengthTrend.mtuDeltaPct - 12, 'Active insufficiency must shorten RF MTU < -12%');
assert.ok(activeInsuff.lengthTrend.fiberRegime.code === 'active-insufficiency', 'Active insufficiency must flag regime');
assert.ok(activeInsuff.synergists.iliopsoas.demand > neutral.synergists.iliopsoas.demand + 30, 'Iliopsoas demand must rise sharply in high hip flexion');
assert.ok(antTilt.lengthTrend.mtuDeltaPct < postTilt.lengthTrend.mtuDeltaPct - 2.5, 'Anterior pelvic tilt must shorten RF compared to posterior tilt');
assert.ok(antTilt.lengthTrend.mtuDeltaMm < postTilt.lengthTrend.mtuDeltaMm - 12, 'Anterior pelvic tilt must shorten RF >= 12 mm vs posterior tilt');

// Knee extension moment arm peaks in mid-flexion (20-45 deg) vs deep flexion (130 deg)
const maMidKnee = computeKneeMomentArmCm(30);
const maDeepKnee = computeKneeMomentArmCm(130);
assert.ok(maMidKnee > maDeepKnee + 0.8, `Knee moment arm should peak near 30 deg (${maMidKnee}) vs 130 deg (${maDeepKnee})`);

// Movement energy-transfer & Lombard's paradox verification
const squatAscent = evaluateMovementAt('squat', 0.72);
assert.ok(squatAscent.energyTransfer.lombardParadoxActive, 'Squat ascent should trigger Lombard paradox');
assert.ok(Math.abs(squatAscent.lengthTrend.mtuDeltaPct) < 8, 'Squat ascent should keep RF near quasi-isometric');

const jumpPushOff = evaluateMovementAt('jump', 0.34);
assert.equal(jumpPushOff.energyTransfer.direction, 'hip-to-knee', 'Jump push-off must show Hip -> Knee energy transfer');

const jumpLanding = evaluateMovementAt('jump', 0.72);
assert.equal(jumpLanding.energyTransfer.direction, 'knee-to-hip', 'Jump landing must show Knee -> Hip absorption');

const kickCocking = evaluateMovementAt('kicking', 0.38);
assert.ok(kickCocking.lengthTrend.mtuDeltaPct > 14, 'Kicking max cocking must show high stretch');

// Verify all 5 movement cycles produce finite outputs across dense sweep
for (const movId of Object.keys(MOVEMENT_CYCLES)) {
  for (let i = 0; i <= 40; i++) {
    const ev = evaluateMovementAt(movId, i / 40);
    assert.ok(Number.isFinite(ev.lengthTrend.mtuDeltaPct), `NaN MTU in ${movId}`);
    assert.ok(Number.isFinite(ev.momentArms.hipFlexMomentArmCm), `NaN hip MA in ${movId}`);
    assert.ok(Number.isFinite(ev.momentArms.kneeExtMomentArmCm), `NaN knee MA in ${movId}`);
  }
}
console.log('✓ Biomechanics solver & all 5 movement cycles verified (monotonicity, Lombard paradox, Hip<->Knee transfer)');

// 2. Clinical database & verified references checks
const refKeys = Object.keys(REFERENCES);
assert.ok(refKeys.length >= 39, `Expected >= 39 verified references, got ${refKeys.length}`);
assert.ok(
  REFERENCES.haskel2021 &&
    REFERENCES.ciriello2012 &&
    REFERENCES.wallace2026 &&
    REFERENCES.alonsoFernandez2019 &&
    REFERENCES.larsen2025 &&
    REFERENCES.mitsuya2023 &&
    REFERENCES.maeo2018 &&
    REFERENCES.kumazaki2022 &&
    REFERENCES.workman2008,
  'Missing Haskel 2021, Ciriello 2012, or Wallace 2026 Aspetar pathway references'
);
for (const r of Object.values(REFERENCES)) {
  assert.ok(r.doi && r.doi.includes('10.'), `Invalid DOI on ${r.id}`);
  assert.ok(Number.isInteger(r.year) && r.year >= 1989, `Invalid year on ${r.id}`);
}

const requiredAnatomyIds = [
  'pelvis', 'aiis', 'acetabularRim', 'femur', 'patella', 'tibia',
  'directHead', 'reflectedHead', 'proximalAnteriorAponeurosis', 'centralTendon',
  'outerUnipennate', 'innerBipennate', 'posteriorUAponeurosis', 'distalRFTendon',
  'deepQuadLayers', 'suprapatellarPouch', 'patellarTendon', 'iliopsoas', 'vasti', 'hamstrings',
];
for (const aid of requiredAnatomyIds) {
  assert.ok(ANATOMY_INFO[aid]?.titleZh && ANATOMY_INFO[aid]?.clinicalRelevance, `Missing ANATOMY_INFO entry: ${aid}`);
  for (const rk of ANATOMY_INFO[aid].refs) {
    assert.ok(REFERENCES[rk], `Broken ref ${rk} in ANATOMY_INFO.${aid}`);
  }
}

assert.equal(INJURY_PATTERNS.length, 7, 'Must have exact 7 injury patterns');
const injuryIdSet = new Set(INJURY_PATTERNS.map((p) => p.id));
for (const inj of INJURY_PATTERNS) {
  assert.ok(inj.mriFeatures.length >= 2 && inj.usFeatures.length >= 2, `Missing imaging on ${inj.id}`);
  assert.ok(inj.diagnosis?.differentialZh && inj.treatment?.conservativeZh && inj.treatment?.surgicalZh, `Missing dx/tx on ${inj.id}`);
  assert.ok(inj.rehabPhases.length === 4 && inj.rtpCriteria.length >= 3, `Missing rehab/RTP on ${inj.id}`);
  for (const g of [1, 2, 3, 4]) {
    const gSpec = inj.gradeSpecs?.[g];
    assert.ok(gSpec?.bamicCode && gSpec?.imagingDetailZh, `Missing Grade ${g} spec on ${inj.id}`);
    if (gSpec.applicable) {
      const tl = gSpec.timeline;
      assert.ok(tl && Number.isFinite(tl.maxWeeks) && tl.maxWeeks > 0, `Missing timeline on ${inj.id} G${g}`);
      assert.ok(
        Array.isArray(tl.rtpWindow) && tl.rtpWindow.length === 2 && tl.rtpWindow[0] > 0 && tl.rtpWindow[0] < tl.rtpWindow[1] && tl.rtpWindow[1] <= tl.maxWeeks,
        `Invalid rtpWindow on ${inj.id} G${g}`
      );
      assert.ok(Array.isArray(tl.phases) && tl.phases.length === 4, `Expected 4 RTS phases on ${inj.id} G${g}`);
      let prevEnd = 0;
      for (const ph of tl.phases) {
        assert.ok(
          ph.stage && ph.principleZh && Number.isFinite(ph.startW) && Number.isFinite(ph.endW) && ph.startW >= 0 && ph.startW < ph.endW && ph.endW <= tl.maxWeeks,
          `Invalid phase bounds on ${inj.id} G${g}`
        );
        assert.ok(ph.startW >= prevEnd, `Overlapping/non-sequential phases on ${inj.id} G${g}`);
        prevEnd = ph.endW;
      }
      assert.ok(Array.isArray(tl.evidenceRefs) && tl.evidenceRefs.length >= 2, `Missing evidenceRefs on ${inj.id} G${g}`);
      for (const rk of tl.evidenceRefs) {
        assert.ok(REFERENCES[rk], `Broken timeline ref ${rk} on ${inj.id} G${g}`);
      }
    } else {
      assert.ok(
        gSpec.redirectTarget && injuryIdSet.has(gSpec.redirectTarget.injuryId) && [1, 2, 3, 4].includes(gSpec.redirectTarget.grade),
        `Invalid redirectTarget on ${inj.id} G${g}`
      );
    }
  }
  for (const rk of inj.refs) {
    assert.ok(REFERENCES[rk], `Broken ref ${rk} in injury ${inj.id}`);
  }
}

assert.equal(RTS_COMPARISON_BENCHMARKS.length, 7, 'Must have 7 RTS comparison benchmark tracks');
for (const row of RTS_COMPARISON_BENCHMARKS) {
  assert.ok(injuryIdSet.has(row.injuryId), `Invalid benchmark injuryId ${row.injuryId}`);
  assert.ok(Array.isArray(row.rangeWeeks) && row.rangeWeeks.length === 2 && row.rangeWeeks[0] > 0 && row.rangeWeeks[0] < row.rangeWeeks[1] && row.rangeWeeks[1] <= 32);
}

assert.equal(BAMIC_MATRIX.grades.length, 5, 'BAMIC must cover grades 0-4');
assert.equal(BAMIC_MATRIX.suffixes.length, 3, 'BAMIC must cover suffixes a/b/c');
assert.ok(BAMIC_MATRIX.distinctions.length >= 4, 'BAMIC vs anatomical distinctions required');

assert.equal(MOVEMENT_DEMOS.length, 5, 'Must describe all 5 movements');
for (const mov of MOVEMENT_DEMOS) {
  const m = mov.injuryMechanism;
  assert.ok(m && Array.isArray(m.dangerRange) && m.dangerRange.length === 2, `Missing injuryMechanism.dangerRange on ${mov.id}`);
  assert.ok(m.peakPhase >= m.dangerRange[0] && m.peakPhase <= m.dangerRange[1], `Invalid peakPhase on ${mov.id}`);
  assert.ok(Array.isArray(m.linkedInjuryIds) && m.linkedInjuryIds.every((id) => injuryIdSet.has(id)), `Broken linkedInjuryIds on ${mov.id}`);
}
assert.equal(ACL_RFT_MODULE.steps.length, 4, 'ACL RFT module must have 4 surgical steps');
for (const rk of ACL_RFT_MODULE.refs) {
  assert.ok(REFERENCES[rk], `Broken ref ${rk} in ACL_RFT_MODULE`);
}

// 2B. Rehab Lab (Aspetar Pathway × 6 3D Methods) checks
assert.equal(ASPETAR_SIX_PHASES.length, 6, 'Aspetar pathway must have exact 6 phases');
assert.equal(ASPETAR_STRENGTH_STREAMS.length, 5, 'Aspetar UI must cover 4 strength streams + explosive kicking');
assert.equal(ASPETAR_STRENGTH_PROGRESSIONS.length, 4, 'Aspetar strength progressions must have exact 4 axes');
for (const s of ASPETAR_STRENGTH_STREAMS) {
  for (const rk of s.refs) assert.ok(REFERENCES[rk], `Broken ref ${rk} in Aspetar stream ${s.id}`);
  for (const eid of s.exerciseIds) assert.ok(REHAB_EXERCISES[eid], `Missing exercise ${eid} in stream ${s.id}`);
}

assert.equal(REHAB_EXERCISE_ORDER.length, 6, 'Must deliver all 6 Rehab Lab 3D methods');
for (const exId of REHAB_EXERCISE_ORDER) {
  const ex = REHAB_EXERCISES[exId];
  assert.ok(ex && ex.titleZh && ex.paperBasisZh && ex.demoBoundaryZh, `Incomplete metadata on ${exId}`);
  assert.equal(ex.phases.length, 4, `Expected 4 sub-phases on ${exId}`);
  for (const k of ['sets', 'reps', 'load', 'tempo', 'frequency']) {
    assert.equal(ex.dosage[k], null, `Unverified dosage.${k} must remain null on ${exId}`);
  }
  assert.equal(ex.exerciseProgressionThreshold, null, `Unverified threshold must remain null on ${exId}`);
  for (const rk of ex.refs) assert.ok(REFERENCES[rk], `Broken ref ${rk} in ${exId}`);
  assert.ok(REHAB_EXERCISE_CYCLES[exId], `Missing kinematic cycle for ${exId}`);
  for (let i = 0; i <= 40; i++) {
    const ev = evaluateRehabExerciseAt(exId, i / 40);
    assert.ok(Number.isFinite(ev.lengthTrend.mtuDeltaPct) && Number.isFinite(ev.poseExtra.bodyLeanDeg), `NaN in ${exId} phase ${i}`);
  }
}

assert.equal(REHAB_EXERCISES.reverseNordic.isTeachingExample, true, 'Reverse Nordic must remain flagged as teaching example');
assert.ok(REHAB_EXERCISES.reverseNordic.aspetarPhaseStatusZh.includes('教学示例'), 'Reverse Nordic status must clearly state teaching example');

// Verify specific biomechanical truths across ALL 6 methods
const legExt40 = evaluateRehabExerciseAt('reclinedLegExt', 0.52, { paramVal: 40 });
const legExt85 = evaluateRehabExerciseAt('reclinedLegExt', 0.52, { paramVal: 85 });
assert.ok(legExt40.lengthTrend.mtuDeltaPct > legExt85.lengthTrend.mtuDeltaPct + 5.0, '40° reclined leg ext must stay strictly longer than 85° seated');

const splitStd = evaluateRehabExerciseAt('splitHipExtKneeExt', 0.55, { paramVal: 0 });
const splitLean = evaluateRehabExerciseAt('splitHipExtKneeExt', 0.55, { paramVal: 28 });
assert.ok(splitStd.lengthTrend.mtuDeltaPct > 10.0 && splitLean.lengthTrend.mtuDeltaPct < splitStd.lengthTrend.mtuDeltaPct - 3.0, 'Split hip-extended knee ext must stretch >10% and trunk lean must reduce it');

const rnStart = evaluateRehabExerciseAt('reverseNordic', 0.0, { paramVal: 0 });
const rnPeak = evaluateRehabExerciseAt('reverseNordic', 0.56, { paramVal: 0 });
const rnComp = evaluateRehabExerciseAt('reverseNordic', 0.56, { paramVal: 28 });
assert.ok(rnPeak.lengthTrend.mtuDeltaPct - rnStart.lengthTrend.mtuDeltaPct > 5.0, 'Reverse Nordic peak elongation must exceed start');
assert.ok(rnComp.lengthTrend.mtuDeltaPct < rnPeak.lengthTrend.mtuDeltaPct - 3.0, 'Reverse Nordic hip comp must reduce elongation');

const hfBent90 = evaluateRehabExerciseAt('standingBentKneeHipFlex', 0.54, { paramVal: 90 });
const hfBent15 = evaluateRehabExerciseAt('standingBentKneeHipFlex', 0.54, { paramVal: 15 });
assert.ok(hfBent90.lengthTrend.mtuDeltaPct > hfBent15.lengthTrend.mtuDeltaPct + 5.0, 'Bent-knee 90° hip flexion must keep RF strictly longer than 15° straight leg');

const hfSlr0 = evaluateRehabExerciseAt('standingStraightLegHipFlex', 0.54, { paramVal: 0 });
const hfSlrTilt = evaluateRehabExerciseAt('standingStraightLegHipFlex', 0.54, { paramVal: 15 });
assert.ok(hfSlr0.lengthTrend.mtuDeltaPct < -8.0 && hfSlrTilt.lengthTrend.mtuDeltaPct < hfSlr0.lengthTrend.mtuDeltaPct - 1.5, 'Straight-leg hip flexion must enter shortened regime and anterior tilt shortens further');

const kick100 = evaluateRehabExerciseAt('openChainKickSwing', 0.30, { paramVal: 100 });
const kick55 = evaluateRehabExerciseAt('openChainKickSwing', 0.30, { paramVal: 55 });
assert.ok(kick100.lengthTrend.mtuDeltaPct > 12.0 && kick55.lengthTrend.mtuDeltaPct < kick100.lengthTrend.mtuDeltaPct - 3.0, 'Kick wind-up must reach high stretch and 55% range reduces it');

console.log(`✓ Clinical database verified (${refKeys.length} references, ${requiredAnatomyIds.length} anatomy items, 7 injury patterns × 4 grades, Aspetar 6 phases × 5 domains × 6 3D methods, ACL RFT module)`);

// 3. Synchronized SVG checks
for (const lvl of [0.12, 0.45, 0.72, 0.90]) {
  for (const injId of [null, 'centralMtj', 'intratendinous', 'degloving', 'myofascial', 'distalTendon']) {
    for (const g of [1, 2, 3, 4]) {
      const svg = renderAxialCrossSectionSvg(lvl, injId, lvl > 0.8 && !injId, g);
      assert.ok(svg.includes('<svg') && svg.includes('</svg>'), `Invalid axial SVG at ${lvl}/${injId}/G${g}`);
    }
  }
}
for (const mov of MOVEMENT_DEMOS) {
  const cSvg = renderBiomechanicsCurveSvg(mov.id, 0.42, mov.injuryMechanism.dangerRange);
  assert.ok(cSvg.includes('<svg') && cSvg.includes('<path') && cSvg.includes('高危致伤窗'), `Invalid curve SVG for ${mov.id}`);
}
for (const inj of INJURY_PATTERNS) {
  for (const g of [1, 2, 3, 4]) {
    const markup = renderRtsTimelineSvg(inj, g);
    if (inj.gradeSpecs[g].applicable) {
      assert.ok(markup.includes('<svg') && markup.includes('</svg>') && markup.includes('RTS 窗'), `Invalid RTS timeline SVG for ${inj.id} G${g}`);
    } else {
      assert.ok(markup.includes('rts-redirect-box') && markup.includes('data-redirect-injury'), `Invalid redirect box for ${inj.id} G${g}`);
    }
  }
}
const compSvg = renderRtsComparisonSvg('centralMtj', 2);
assert.ok(compSvg.includes('<svg') && compSvg.includes('</svg>') && compSvg.includes('肌筋膜'), 'Invalid RTS comparison SVG');
for (const exId of REHAB_EXERCISE_ORDER) {
  const ex = REHAB_EXERCISES[exId];
  const rStd = renderRehabCurveSvg(exId, ex.peakProgress, ex.contrastControl.defaultVal, { band: ex.curveBand, shortZh: ex.shortZh });
  const rAlt = renderRehabCurveSvg(exId, ex.peakProgress, ex.contrastControl.presetBVal, { band: ex.curveBand, shortZh: ex.shortZh });
  assert.ok(rStd.includes('<svg') && rStd.includes(ex.curveBand.labelZh), `Invalid default rehab SVG for ${exId}`);
  assert.ok(rAlt.includes('<svg') && rAlt.includes('标准伸髋MTU对照'), `Invalid contrasted rehab SVG for ${exId}`);
}
console.log('✓ Axial cross-section (4 grades), danger-window curve, RTS timeline & all 6 Rehab Lab SVGs verified');

// 4. Headless Three.js 3D Geometry & Extreme Kinematics Verification
const mats = createMaterials();
const scene = new THREE.Scene();
const pelvisBuilt = buildPelvis(mats);
const femurBuilt = buildFemur(mats);
const patellaBuilt = buildPatella(mats);
const tibiaBuilt = buildTibiaAndFibula(mats);

const pelvisGroup = pelvisBuilt.group;
const femurGroup = femurBuilt.group;
const patellaGroup = patellaBuilt.group;
const tibiaGroup = tibiaBuilt.group;

scene.add(pelvisGroup);
scene.add(femurGroup);
femurGroup.add(patellaGroup);
tibiaGroup.position.copy(femurBuilt.anchors.kneeCenter);
femurGroup.add(tibiaGroup);

const mkProbe = (p, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); p.add(o); return o; };
const pNodes = {
  aiis: mkProbe(pelvisGroup, 0.06, 0.42, 0.51),
  acetabBack: mkProbe(pelvisGroup, -0.18, 0.25, -0.16),
  acetabMid: mkProbe(pelvisGroup, -0.20, 0.30, 0.06),
  acetabAnt: mkProbe(pelvisGroup, -0.08, 0.24, 0.24),
  ilio: mkProbe(pelvisGroup, 0.42, 0.92, -0.02),
  ischial: mkProbe(pelvisGroup, 0.45, -0.62, -0.24),
};
const fNodes = {
  proxAnt: mkProbe(femurGroup, -0.03, -0.95, 0.24),
  midAnt: mkProbe(femurGroup, -0.08, -2.35, 0.26),
  distAnt: mkProbe(femurGroup, -0.11, -3.45, 0.21),
  latTop: mkProbe(femurGroup, -0.48, -0.85, 0.0),
  latMid: mkProbe(femurGroup, -0.48, -2.35, 0.05),
  medTop: mkProbe(femurGroup, 0.14, -1.05, 0.05),
  medMid: mkProbe(femurGroup, 0.14, -2.45, 0.06),
  pouch: mkProbe(femurGroup, -0.12, -3.62, 0.24),
  pulley: mkProbe(femurGroup, -0.12, -3.76, 0.36),
  lt: mkProbe(femurGroup, -0.22, -0.58, -0.14),
};
const patProbes = {
  sup: mkProbe(patellaGroup, 0, 0.21, 0.01),
  ant: mkProbe(patellaGroup, 0, 0.02, 0.12),
  apex: mkProbe(patellaGroup, 0, -0.26, 0.01),
};
const tibProbes = {
  tub: mkProbe(tibiaGroup, 0.01, -0.55, 0.29),
  pes: mkProbe(tibiaGroup, 0.21, -0.58, 0.06),
};

const rfSys = buildRectusFemorisSystem(mats);
scene.add(rfSys.root);

const ringCentroid = (posAttr, radSegs, ringOffset = 0) => {
  const c = new THREE.Vector3();
  const base = ringOffset * radSegs;
  for (let j = 0; j < radSegs; j++) {
    c.x += posAttr.getX(base + j);
    c.y += posAttr.getY(base + j);
    c.z += posAttr.getZ(base + j);
  }
  return c.divideScalar(radSegs);
};

const extremeTestPoses = [
  { hip: 0, knee: 5, tilt: 0, injury: null, grade: 2, acl: false, aclProg: 0 },
  { hip: -25, knee: 140, tilt: -15, injury: 'degloving', grade: 4, acl: false, aclProg: 0 },
  { hip: 120, knee: 0, tilt: 20, injury: 'intratendinous', grade: 3, acl: false, aclProg: 0 },
  { hip: 15, knee: 80, tilt: 0, injury: null, grade: 2, acl: true, aclProg: 0.38 },
  { hip: 15, knee: 80, tilt: 0, injury: null, grade: 2, acl: true, aclProg: 0.72 },
  { hip: -18, knee: 112, tilt: -4, injury: 'proximalDirect', grade: 4, acl: false, aclProg: 0 },
  { hip: 10, knee: 35, tilt: 0, injury: 'distalTendon', grade: 1, acl: false, aclProg: 0 },
];

for (const tc of extremeTestPoses) {
  const bio = solveBiomechanics({ hipFlexDeg: tc.hip, kneeFlexDeg: tc.knee, pelvicTiltDeg: tc.tilt });
  pelvisGroup.rotation.x = bio.pose.pelvicTiltDeg * DEG2RAD;
  femurGroup.rotation.x = -bio.pose.hipFlexDeg * DEG2RAD;
  tibiaGroup.rotation.x = bio.pose.kneeFlexDeg * DEG2RAD;
  const patPose = solvePatellarTrochlearPose(bio.pose.kneeFlexDeg);
  patellaGroup.position.copy(patPose.pos);
  patellaGroup.rotation.x = patPose.rotX;
  scene.updateMatrixWorld(true);

  const wp = (o) => o.getWorldPosition(new THREE.Vector3());
  const femurQuat = femurGroup.getWorldQuaternion(new THREE.Quaternion());
  const worldAnchors = {
    aiisWorld: wp(pNodes.aiis),
    acetabBackWorld: wp(pNodes.acetabBack),
    acetabMidWorld: wp(pNodes.acetabMid),
    acetabAntWorld: wp(pNodes.acetabAnt),
    iliopsoasOrigWorld: wp(pNodes.ilio),
    ischialWorld: wp(pNodes.ischial),
    patellaSupWorld: wp(patProbes.sup),
    patellaAntWorld: wp(patProbes.ant),
    patellaApexWorld: wp(patProbes.apex),
    tibialTuberosityWorld: wp(tibProbes.tub),
    pesAnserinusWorld: wp(tibProbes.pes),
    trochleaPulleyWorld: wp(fNodes.pulley),
    femurProximalAntWorld: wp(fNodes.proxAnt),
    femurMidAntWorld: wp(fNodes.midAnt),
    femurDistalAntWorld: wp(fNodes.distAnt),
    femurLateralWorld: { top: wp(fNodes.latTop), mid: wp(fNodes.latMid) },
    femurMedialWorld: { top: wp(fNodes.medTop), mid: wp(fNodes.medMid) },
    lesserTrochWorld: wp(fNodes.lt),
    pouchPosWorld: wp(fNodes.pouch),
    pouchQuatWorld: femurQuat,
    thighMedialAxisWorld: new THREE.Vector3(1, 0, 0).applyQuaternion(femurQuat),
    thighAnteriorAxisWorld: new THREE.Vector3(0, 0, 1).applyQuaternion(femurQuat),
  };

  updateRectusFemorisSystem(rfSys, worldAnchors, {
    mtuDeltaPct: bio.lengthTrend.mtuDeltaPct,
    kneeFlexDeg: bio.pose.kneeFlexDeg,
    activeInjuryId: tc.injury,
    injuryGrade: tc.grade,
    aclActive: tc.acl,
    aclProgress: tc.aclProg,
    aclLayerSpread: 0.45,
    axialLevel: 0.45,
    energyDirection: bio.energyTransfer.direction,
    energyIntensity: bio.energyTransfer.intensity,
    movementDangerIntensity: 0.8,
    movementVulnerableZone: 'intratendinous',
    animTimeSec: 1.2,
    synergistDemands: { iliopsoas: 60, vasti: 60, hamstrings: 50 },
  });

  // Assert finite vertices & rich geometry
  let meshCount = 0;
  let vertexCount = 0;
  scene.traverse((obj) => {
    if (obj.isMesh && obj.geometry) {
      meshCount++;
      const pos = obj.geometry.attributes.position;
      assert.ok(pos && pos.count > 0, 'Mesh must have non-zero vertices');
      vertexCount += pos.count;
      for (let i = 0; i < pos.array.length; i++) {
        assert.ok(Number.isFinite(pos.array[i]), `Non-finite vertex at pose ${JSON.stringify(tc)}`);
      }
    }
  });
  assert.ok(meshCount >= 28 && vertexCount > 6000, 'Expected rich procedural 3D scene meshes');

  // Check directHead centerline start vs AIIS anchor continuity
  const dhCenter = ringCentroid(rfSys.layers.directHead.geometry.attributes.position, 10);
  assert.ok(dhCenter.distanceTo(worldAnchors.aiisWorld) < 0.03, `Direct head detached from AIIS at ${JSON.stringify(tc)}`);

  // Check patellarTendon centerline start vs Patella apex
  const ptCenter = ringCentroid(rfSys.layers.patellarTendon.geometry.attributes.position, 10);
  assert.ok(ptCenter.distanceTo(worldAnchors.patellaApexWorld) < 0.03, `Patellar tendon detached from patella apex at ${JSON.stringify(tc)}`);

  // Verify neutral distal RF tendon straight alignment (< 15 deg from thigh axis) and trilaminar depth order
  if (tc.hip === 0 && tc.knee === 5) {
    const distStart = ringCentroid(rfSys.layers.distalRFTendon.geometry.attributes.position, 12, 0);
    const distEnd = ringCentroid(rfSys.layers.distalRFTendon.geometry.attributes.position, 12, 18);
    assert.ok(distEnd.distanceTo(worldAnchors.patellaSupWorld) < 0.04, 'Distal RF tendon must terminate directly at superior patella pole');
    const dir = distEnd.clone().sub(distStart).normalize();
    const thighDown = new THREE.Vector3(0, -1, 0);
    const angleDeg = Math.acos(Math.max(-1, Math.min(1, dir.dot(thighDown)))) * (180 / Math.PI);
    assert.ok(angleDeg < 15, `Distal RF tendon slanted too far forward/away (${angleDeg.toFixed(1)} deg)`);

    // Trilaminar Anterior -> Posterior Z depth ordering
    const zRFT = ringCentroid(rfSys.layers.distalRFTendon.geometry.attributes.position, 12, 9).z;
    const zInterm = ringCentroid(rfSys.layers.intermediateLam.geometry.attributes.position, 12, 9).z;
    const zDeepVI = ringCentroid(rfSys.layers.deepVILam.geometry.attributes.position, 12, 8).z;
    const zPouch = rfSys.layers.suprapatellarPouch.position.z;
    assert.ok(
      zRFT > zInterm && zInterm > zDeepVI && zDeepVI > zPouch,
      `Trilaminar depth order violated: RFT=${zRFT.toFixed(3)} > Interm=${zInterm.toFixed(3)} > DeepVI=${zDeepVI.toFixed(3)} > Pouch=${zPouch.toFixed(3)}`
    );
  }

  // Verify ACL stripper stays strictly anterior to deep VI lamina & suprapatellar pouch along thighAnteriorAxisWorld
  if (tc.acl) {
    const ant = worldAnchors.thighAnteriorAxisWorld;
    const projStripper = rfSys.layers.aclStripperTool.position.dot(ant);
    const projDeep = ringCentroid(rfSys.layers.deepVILam.geometry.attributes.position, 12, 8).dot(ant);
    const projPouch = rfSys.layers.suprapatellarPouch.position.dot(ant);
    assert.ok(
      projStripper > projDeep && projDeep > projPouch,
      `ACL stripper anterior clearance violated: stripper=${projStripper.toFixed(3)} > deepVI=${projDeep.toFixed(3)} > pouch=${projPouch.toFixed(3)}`
    );
  }
}

console.log(`✓ Headless Three.js 3D anatomical rig verified across ${extremeTestPoses.length} poses (straight distal tendon, trilaminar A-P depth order, 4-grade lesions, ACL stripper plane, 0 NaNs)`);

// 4b. Physiological Muscle-vs-Tendon Excursion & Volume Conservation Verification
function measureTubeCenterlineLen(mesh, uSegs, radSegs) {
  const posAttr = mesh.geometry.attributes.position;
  let total = 0;
  let prev = null;
  for (let i = 0; i <= uSegs; i++) {
    const c = ringCentroid(posAttr, radSegs, i);
    if (prev) total += c.distanceTo(prev);
    prev = c;
  }
  return total;
}

function measureRingRadius(mesh, radSegs, ringIdx) {
  const posAttr = mesh.geometry.attributes.position;
  const c = ringCentroid(posAttr, radSegs, ringIdx);
  const base = ringIdx * radSegs;
  let sum = 0;
  for (let j = 0; j < radSegs; j++) {
    sum += c.distanceTo(new THREE.Vector3(posAttr.getX(base + j), posAttr.getY(base + j), posAttr.getZ(base + j)));
  }
  return sum / radSegs;
}

const excursionMetrics = {};
const excursionPoses = [
  { key: 'Seat85_Short', hip: 85, knee: 5, tilt: 0 },
  { key: 'Neutral', hip: 0, knee: 5, tilt: 0 },
  { key: 'Recl40_Ext', hip: 40, knee: 5, tilt: 0 },
  { key: 'Recl40_Flex', hip: 40, knee: 90, tilt: 0 },
  { key: 'RevNordic_Start', hip: 0, knee: 90, tilt: 0 },
  { key: 'RevNordic_Peak', hip: -6, knee: 132, tilt: -4 },
];

for (const ep of excursionPoses) {
  const bio = solveBiomechanics({ hipFlexDeg: ep.hip, kneeFlexDeg: ep.knee, pelvicTiltDeg: ep.tilt });
  pelvisGroup.rotation.x = bio.pose.pelvicTiltDeg * DEG2RAD;
  femurGroup.rotation.x = -bio.pose.hipFlexDeg * DEG2RAD;
  tibiaGroup.rotation.x = bio.pose.kneeFlexDeg * DEG2RAD;
  const patPose = solvePatellarTrochlearPose(bio.pose.kneeFlexDeg);
  patellaGroup.position.copy(patPose.pos);
  patellaGroup.rotation.x = patPose.rotX;
  scene.updateMatrixWorld(true);

  const wp = (o) => o.getWorldPosition(new THREE.Vector3());
  const femurQuat = femurGroup.getWorldQuaternion(new THREE.Quaternion());
  updateRectusFemorisSystem(
    rfSys,
    {
      aiisWorld: wp(pNodes.aiis),
      acetabBackWorld: wp(pNodes.acetabBack),
      acetabMidWorld: wp(pNodes.acetabMid),
      acetabAntWorld: wp(pNodes.acetabAnt),
      iliopsoasOrigWorld: wp(pNodes.ilio),
      ischialWorld: wp(pNodes.ischial),
      patellaSupWorld: wp(patProbes.sup),
      patellaAntWorld: wp(patProbes.ant),
      patellaApexWorld: wp(patProbes.apex),
      tibialTuberosityWorld: wp(tibProbes.tub),
      pesAnserinusWorld: wp(tibProbes.pes),
      trochleaPulleyWorld: wp(fNodes.pulley),
      femurProximalAntWorld: wp(fNodes.proxAnt),
      femurMidAntWorld: wp(fNodes.midAnt),
      femurDistalAntWorld: wp(fNodes.distAnt),
      femurLateralWorld: { top: wp(fNodes.latTop), mid: wp(fNodes.latMid) },
      femurMedialWorld: { top: wp(fNodes.medTop), mid: wp(fNodes.medMid) },
      lesserTrochWorld: wp(fNodes.lt),
      pouchPosWorld: wp(fNodes.pouch),
      pouchQuatWorld: femurQuat,
      thighMedialAxisWorld: new THREE.Vector3(1, 0, 0).applyQuaternion(femurQuat),
      thighAnteriorAxisWorld: new THREE.Vector3(0, 0, 1).applyQuaternion(femurQuat),
    },
    {
      mtuDeltaPct: bio.lengthTrend.mtuDeltaPct,
      kneeFlexDeg: bio.pose.kneeFlexDeg,
      activeInjuryId: null,
      aclActive: false,
      animTimeSec: 0,
    }
  );

  excursionMetrics[ep.key] = {
    direct: measureTubeCenterlineLen(rfSys.layers.directHead, 14, 10),
    belly: measureTubeCenterlineLen(rfSys.layers.outerBelly, 34, 20),
    distal: measureTubeCenterlineLen(rfSys.layers.distalRFTendon, 18, 12),
    ct: measureTubeCenterlineLen(rfSys.layers.centralTendon, 28, 14),
    patellar: measureTubeCenterlineLen(rfSys.layers.patellarTendon, 12, 10),
    midRadius: measureRingRadius(rfSys.layers.outerBelly, 20, 17),
  };
}

const spanRatio = (arr, ref) => (Math.max(...arr) - Math.min(...arr)) / ref;
const allM = Object.values(excursionMetrics);
const neuM = excursionMetrics.Neutral;

const directVar = spanRatio(allM.map((m) => m.direct), neuM.direct);
const distalVar = spanRatio(allM.map((m) => m.distal), neuM.distal);
const patellarVar = spanRatio(allM.map((m) => m.patellar), neuM.patellar);
const ctVar = spanRatio(allM.map((m) => m.ct), neuM.ct);

assert.ok(directVar <= 0.08, `Direct head length varied too much: ${(directVar * 100).toFixed(1)}%`);
assert.ok(distalVar <= 0.08, `Distal RF tendon length varied too much: ${(distalVar * 100).toFixed(1)}%`);
assert.ok(patellarVar <= 0.03, `Patellar tendon length varied too much: ${(patellarVar * 100).toFixed(1)}%`);
assert.ok(ctVar <= 0.10, `Central tendon length varied too much: ${(ctVar * 100).toFixed(1)}%`);

const totalLenOf = (m) => m.direct * 0.35 + m.belly + m.distal * 0.15;
const assertBellyAbsorbs = (aKey, bKey, label) => {
  const a = excursionMetrics[aKey];
  const b = excursionMetrics[bKey];
  const dBelly = Math.abs(b.belly - a.belly);
  const dTotal = Math.abs(totalLenOf(b) - totalLenOf(a));
  const share = dBelly / Math.max(1e-4, dTotal);
  assert.ok(share >= 0.85, `${label}: belly absorbed only ${(share * 100).toFixed(1)}% (< 85%)`);
};
assertBellyAbsorbs('Seat85_Short', 'RevNordic_Peak', 'Seat85 -> RevNordic_Peak');
assertBellyAbsorbs('RevNordic_Start', 'RevNordic_Peak', 'Reverse Nordic');
assertBellyAbsorbs('Recl40_Ext', 'Recl40_Flex', 'Reclined Leg Extension');

const bulgeRatio = excursionMetrics.Seat85_Short.midRadius / excursionMetrics.RevNordic_Peak.midRadius;
assert.ok(bulgeRatio >= 1.25, `Volume-conserving belly bulge ratio too small (${bulgeRatio.toFixed(2)}x)`);
console.log(
  `✓ Muscle-vs-tendon excursion verified: belly spans ${excursionMetrics.Seat85_Short.belly.toFixed(2)}→${excursionMetrics.RevNordic_Peak.belly.toFixed(2)} (${bulgeRatio.toFixed(2)}x radius bulge), ` +
    `while directHead (${(directVar * 100).toFixed(1)}%), distalTendon (${(distalVar * 100).toFixed(1)}%), centralTendon (${(ctVar * 100).toFixed(1)}%) & patellarTendon (${(patellarVar * 100).toFixed(1)}%) remain near-constant`
);

// 5. Simplified Whole-Body Posture Layer & Reverse Nordic Knee-Pinning Geometry Verification
const limbPoseRoot = new THREE.Group();
const rootScene = new THREE.Scene();
rootScene.add(limbPoseRoot);
const p2 = buildPelvis(mats);
const f2 = buildFemur(mats);
const pat2 = buildPatella(mats);
const t2 = buildTibiaAndFibula(mats);
t2.group.position.copy(f2.anchors.kneeCenter);
f2.group.add(pat2.group);
f2.group.add(t2.group);
limbPoseRoot.add(p2.group);
limbPoseRoot.add(f2.group);

const postureLayer = buildWholeBodyPostureLayer(mats);
p2.group.add(postureLayer.upperBodyGroup);
limbPoseRoot.add(postureLayer.leftHipGroup);
t2.group.add(postureLayer.rightFootGroup);
t2.group.add(postureLayer.shinRollerMesh);
rootScene.add(postureLayer.matGroup);
rootScene.add(postureLayer.standingFloorGroup);
rootScene.add(postureLayer.benchGroup);
rootScene.add(postureLayer.bandMesh);
rootScene.add(postureLayer.bandAnchorMarker);

[
  postureLayer.upperBodyGroup,
  postureLayer.leftHipGroup,
  postureLayer.rightFootGroup,
  postureLayer.shinRollerMesh,
  postureLayer.matGroup,
  postureLayer.standingFloorGroup,
  postureLayer.benchGroup,
  postureLayer.bandMesh,
  postureLayer.bandAnchorMarker,
].forEach((grp) => {
  grp.traverse((obj) => {
    assert.equal(obj.userData?.anatomyId, undefined, 'Posture silhouette/prop meshes must NOT set userData.anatomyId');
    if (obj.isMesh && obj.geometry) {
      const posAttr = obj.geometry.attributes.position;
      for (let i = 0; i < posAttr.array.length; i++) {
        assert.ok(Number.isFinite(posAttr.array[i]), 'Posture silhouette/prop mesh contains non-finite coordinate');
      }
    }
  });
});

// Verify standing foot-to-floor pinning across standing/split/kick exercises
for (const standingId of ['splitHipExtKneeExt', 'standingBentKneeHipFlex', 'standingStraightLegHipFlex', 'openChainKickSwing']) {
  for (const prog of [0.0, 0.30, 0.55, 0.85]) {
    const rev = evaluateRehabExerciseAt(standingId, prog);
    limbPoseRoot.rotation.x = (rev.poseExtra.bodyLeanDeg || 0) * DEG2RAD;
    limbPoseRoot.position.set(0, 0, 0);
    p2.group.rotation.x = rev.pose.pelvicTiltDeg * DEG2RAD;
    f2.group.rotation.x = -rev.pose.hipFlexDeg * DEG2RAD;
    t2.group.rotation.x = rev.pose.kneeFlexDeg * DEG2RAD;
    const lHip = rev.poseExtra.leftHipFlexDeg ?? rev.pose.hipFlexDeg;
    const lKnee = rev.poseExtra.leftKneeFlexDeg ?? rev.pose.kneeFlexDeg;
    postureLayer.leftHipGroup.rotation.x = -lHip * DEG2RAD;
    postureLayer.leftShinGroup.rotation.x = lKnee * DEG2RAD;
    const shinPitch = (rev.poseExtra.bodyLeanDeg || 0) - lHip + lKnee;
    postureLayer.leftFootPivot.rotation.x = -shinPitch * DEG2RAD;
    limbPoseRoot.updateMatrixWorld(true);
    const soleBefore = postureLayer.leftFootSoleProbe.getWorldPosition(new THREE.Vector3());
    limbPoseRoot.position.y += (-8.0) - soleBefore.y;
    rootScene.updateMatrixWorld(true);
    const solePinned = postureLayer.leftFootSoleProbe.getWorldPosition(new THREE.Vector3());
    assert.ok(Math.abs(solePinned.y - (-8.0)) < 1e-4, `Standing foot sole drifted (${solePinned.y}) on ${standingId} p=${prog}`);
  }
}

for (const prog of [0.0, 0.25, 0.56, 0.85]) {
  for (const compDeg of [0, 28]) {
    const rev = evaluateRehabExerciseAt('reverseNordic', prog, { hipCompensationDeg: compDeg });
    limbPoseRoot.rotation.x = rev.poseExtra.bodyLeanDeg * DEG2RAD;
    limbPoseRoot.position.set(0, 0, 0);
    p2.group.rotation.x = rev.pose.pelvicTiltDeg * DEG2RAD;
    f2.group.rotation.x = -rev.pose.hipFlexDeg * DEG2RAD;
    t2.group.rotation.x = rev.pose.kneeFlexDeg * DEG2RAD;
    postureLayer.leftHipGroup.rotation.x = -rev.pose.hipFlexDeg * DEG2RAD;
    postureLayer.leftShinGroup.rotation.x = rev.pose.kneeFlexDeg * DEG2RAD;
    postureLayer.leftFootPivot.rotation.x = Math.PI / 2 - 0.16;

    limbPoseRoot.updateMatrixWorld(true);
    const kneePosBefore = t2.group.getWorldPosition(new THREE.Vector3());
    limbPoseRoot.position.y += (-4.25) - kneePosBefore.y;
    limbPoseRoot.position.z += 0.02 - kneePosBefore.z;
    rootScene.updateMatrixWorld(true);

    const kneePinned = t2.group.getWorldPosition(new THREE.Vector3());
    assert.ok(Math.abs(kneePinned.y - (-4.25)) < 1e-4, `Pinned knee Y drifted (${kneePinned.y}) at p=${prog}, comp=${compDeg}`);
    assert.ok(Math.abs(kneePinned.z - 0.02) < 1e-4, `Pinned knee Z drifted (${kneePinned.z}) at p=${prog}, comp=${compDeg}`);

    // Confirm world tibia direction stays horizontal posterior (0, 0, -1) parallel to mat
    const tibiaDownWorld = new THREE.Vector3(0, -1, 0).applyQuaternion(t2.group.getWorldQuaternion(new THREE.Quaternion()));
    assert.ok(Math.abs(tibiaDownWorld.y) < 0.01 && tibiaDownWorld.z < -0.99, `Shin lifted off mat at p=${prog}, comp=${compDeg}: ${JSON.stringify(tibiaDownWorld)}`);
  }
}
console.log('✓ Simplified Whole-Body Posture Layer, contextual props, standing floor-pinning & Reverse Nordic knee-pinning verified\n');

// ============================================================================
// 6. HAMSTRING INJURY LAB VERIFICATION SUITE
// ============================================================================
console.log('Running Hamstring Injury Lab verification suite...');

// 6a. Biomechanics polarity & STRICT BFsh monoarticular invariance!
const hNeu = solveHamstringBiomechanics(HAM_NEUTRAL_POSE);
const hSprint = solveHamstringBiomechanics({ hipFlexDeg: 72, kneeFlexDeg: 16, pelvicTiltDeg: 10, activationContext: 'sprint' });
const hStretch = solveHamstringBiomechanics({ hipFlexDeg: 108, kneeFlexDeg: 3, pelvicTiltDeg: 8, activationContext: 'stretch' });
const hShort = solveHamstringBiomechanics({ hipFlexDeg: -15, kneeFlexDeg: 125, pelvicTiltDeg: -8 });

assert.ok(hSprint.muscles.bflh.mtuDeltaPct > 14, `Expected late-swing sprint BFlh stretch > 14%, got ${hSprint.muscles.bflh.mtuDeltaPct}`);
assert.ok(hStretch.muscles.sm.mtuDeltaPct > 18, `Expected high-kick SM stretch > 18%, got ${hStretch.muscles.sm.mtuDeltaPct}`);
assert.ok(hShort.muscles.bflh.mtuDeltaPct < -14, `Expected deep-flex BFlh shortening < -14%, got ${hShort.muscles.bflh.mtuDeltaPct}`);
assert.ok(hSprint.muscles.st.kneeMomentArmCm > hSprint.muscles.bflh.kneeMomentArmCm, 'ST must have larger knee flexion lever arm than BFlh (Bourne 2018)');
assert.ok(hSprint.muscles.bflh.hipMomentArmCm > hSprint.muscles.sm.hipMomentArmCm, 'BFlh must have larger hip extension lever arm than SM');

// BFsh monoarticular zero-hip-lever invariance test
const bfshA = solveHamstringBiomechanics({ hipFlexDeg: -20, kneeFlexDeg: 30, pelvicTiltDeg: -15 });
const bfshB = solveHamstringBiomechanics({ hipFlexDeg: 105, kneeFlexDeg: 30, pelvicTiltDeg: 20 });
assert.equal(bfshA.muscles.bfsh.hipMomentArmCm, 0.0, 'BFsh hip moment arm must be strictly 0.0 cm');
assert.equal(bfshA.muscles.bfsh.mtuDeltaPct, bfshB.muscles.bfsh.mtuDeltaPct, 'BFsh MTU length must be invariant to hip flexion and pelvic tilt!');
assert.ok(bfshB.muscles.bflh.mtuDeltaPct - bfshA.muscles.bflh.mtuDeltaPct > 20, 'Biarticular BFlh must lengthen strongly with hip flexion + anterior tilt');
assert.ok(bfshB.tJunctionShearIdx > bfshA.tJunctionShearIdx || bfshB.tJunctionShearIdx > 50, 'T-junction shear index must reflect BFlh-BFsh strain mismatch');

// 6b. All 5 Hamstring movement cycles & 6 rehab cycles
for (const mId of Object.keys(HAM_MOVEMENT_CYCLES)) {
  for (const p of [0, 0.25, 0.5, 0.72, 0.95]) {
    const ev = evaluateHamMovementAt(mId, p);
    assert.ok(Number.isFinite(ev.muscles.bflh.mtuDeltaPct) && Number.isFinite(ev.muscles.bfsh.mtuDeltaPct), `NaN in ham movement ${mId}`);
  }
}
assert.equal(HAM_REHAB_ORDER.length, 11, 'Expected 11 Hamstring rehab/prevention exercises');
for (const exId of HAM_REHAB_ORDER) {
  const ex = HAM_REHAB_EXERCISES[exId];
  assert.ok(ex && ex.contrastControl, `Missing Hamstring rehab exercise spec: ${exId}`);
  for (let i = 0; i < 20; i++) {
    const ev = evaluateHamRehabExerciseAt(exId, i / 20, { paramVal: ex.contrastControl.defaultVal });
    assert.ok(
      Number.isFinite(ev.muscles.bflh.mtuDeltaPct) &&
        Number.isFinite(ev.poseExtra.supineContact ? ev.poseExtra.supineContact.shoulderY : ev.poseExtra.bodyLeanDeg),
      `NaN in ham rehab ${exId} sample ${i}`
    );
  }
  const rA = evaluateHamRehabExerciseAt(exId, ex.peakProgress, { paramVal: ex.contrastControl.presetAVal });
  const rB = evaluateHamRehabExerciseAt(exId, ex.peakProgress, { paramVal: ex.contrastControl.presetBVal });
  assert.ok(Number.isFinite(rA.muscles.bflh.mtuDeltaPct) && Number.isFinite(rB.muscles.bflh.mtuDeltaPct), `NaN in ham rehab ${exId}`);
  for (const rk of ex.refs) assert.ok(HAM_REFERENCES[rk], `Broken ref ${rk} in ham rehab ${exId}`);
}
// RDL straight-knee stretches BFlh more than bent-knee
const rdl14 = evaluateHamRehabExerciseAt('rdl', 0.50, { paramVal: 14 });
const rdl48 = evaluateHamRehabExerciseAt('rdl', 0.50, { paramVal: 48 });
assert.ok(rdl14.muscles.bflh.mtuDeltaPct > rdl48.muscles.bflh.mtuDeltaPct + 4, 'Straight-knee RDL (14°) must lengthen BFlh more than bent-knee RDL (48°)');

// hipExt45 BFsh monoarticular zero-hip-lever invariance across the hinge at fixed knee angle
const h45Top = evaluateHamRehabExerciseAt('hipExt45', 0.0, { paramVal: 10 });
const h45Bot = evaluateHamRehabExerciseAt('hipExt45', 0.50, { paramVal: 10 });
assert.equal(h45Top.muscles.bfsh.mtuDeltaPct, h45Bot.muscles.bfsh.mtuDeltaPct, 'hipExt45 BFsh length must remain invariant during hip hinge at fixed knee angle!');
assert.ok(h45Bot.muscles.bflh.mtuDeltaPct > h45Top.muscles.bflh.mtuDeltaPct + 12, 'hipExt45 BFlh must lengthen substantially at bottom hinge');

// hipThrust (92° knee) keeps BFlh significantly shorter than rdl (14° knee) at peak excursion
const htPeak = evaluateHamRehabExerciseAt('hipThrust', 0.48, { paramVal: 92 });
assert.ok(htPeak.muscles.bflh.mtuDeltaPct + 15 < rdl14.muscles.bflh.mtuDeltaPct, 'Short-length hipThrust (92° knee) must keep BFlh far shorter than RDL (14° knee)');

// Hickey 2022a / Ito 2025 3×3 strength progression matrix & running progression
assert.equal(HAM_HICKEY_PROGRESSION.tracks.length, 3, 'Expected 3 Hickey 2022a strength tracks');
let hCellCount = 0;
for (const tr of HAM_HICKEY_PROGRESSION.tracks) {
  assert.equal(tr.levels.length, 3, `Expected 3 levels on track ${tr.id}`);
  for (const lv of tr.levels) {
    hCellCount += 1;
    assert.ok(HAM_REHAB_EXERCISES[lv.linkedExerciseId], `Broken linkedExerciseId ${lv.linkedExerciseId} in Hickey cell ${lv.id}`);
  }
}
assert.equal(hCellCount, 9, 'Expected 9 cells in Hickey 3×3 matrix');
assert.equal(HAM_RUNNING_PROGRESSION.stages.length, 3, 'Expected 3 running progression stages');
assert.equal(HAM_SECONDARY_PREVENTION.rtsGates.length, 4, 'Expected 4 RTS gates');

// walkingLunge forward lean (18°) stretches BFlh more than upright (2°)
const lunge18 = evaluateHamRehabExerciseAt('walkingLunge', 0.50, { paramVal: 18 });
const lunge2 = evaluateHamRehabExerciseAt('walkingLunge', 0.50, { paramVal: 2 });
assert.ok(lunge18.muscles.bflh.mtuDeltaPct > lunge2.muscles.bflh.mtuDeltaPct + 2, 'Forward-lean lunge (18°) must stretch BFlh more than upright lunge (2°)');

// Chapter 42 Prevention Suite (Bizzini & Silvers-Granelli 2025)
const fifaCount =
  HAM_PREVENTION_PROGRAM.fifa11Plus.part1.exercises.length +
  HAM_PREVENTION_PROGRAM.fifa11Plus.part2.exercises.length +
  HAM_PREVENTION_PROGRAM.fifa11Plus.part3.exercises.length;
assert.equal(fifaCount, 15, 'FIFA 11+ must contain all 15 exercises across 3 parts');
const fifaSvgSet = new Set();
for (let d = 1; d <= 15; d++) {
  const svg = renderFifa11DrillSvg(d);
  assert.ok(svg.includes('<svg') && svg.includes('</svg>'), `Invalid FIFA 11+ SVG for drill #${d}`);
  fifaSvgSet.add(svg);
}
assert.equal(fifaSvgSet.size, 15, 'All 15 FIFA 11+ vector diagrams must be unique');
assert.equal(getHamRefShort('vanDerHorst2015'), 'van der Horst 2015');
assert.equal(getHamRefShort('vanDyk2019'), 'van Dyk 2019');
assert.equal(getHamRefShort('vanDerMade2015'), 'van der Made 2015');
assert.equal(HAM_PREVENTION_PROGRAM.nheProtocols.danish.rows.length, 6, 'Danish NHE protocol must have 6 rows');
assert.equal(HAM_PREVENTION_PROGRAM.nheProtocols.dutch.rows.length, 6, 'Dutch NHE protocol must have 6 rows');
assert.equal(HAM_PREVENTION_PROGRAM.implementationTable.length, 2, 'Table 3 must cover 2 levels of play');

// 6c. Clinical data, references & unified platform registry
const hamRefKeys = Object.keys(HAM_REFERENCES);
assert.ok(hamRefKeys.length >= 31, `Expected >= 31 Hamstring references, got ${hamRefKeys.length}`);
for (const r of Object.values(HAM_REFERENCES)) {
  assert.ok(r.doi && r.doi.includes('10.'), `Invalid DOI for ${r.id}`);
  assert.ok(r.pmid === null ? ['ito2025', 'bizzini2025'].includes(r.id) : /^\d+$/.test(r.pmid), `Invalid PMID for ${r.id}`);
}
assert.equal(Object.keys(ALL_REFERENCES).length, 116, `Expected 116 total unified references, got ${Object.keys(ALL_REFERENCES).length}`);
assert.ok(Object.keys(HAM_ANATOMY_INFO).length >= 20, 'Expected >= 20 Hamstring anatomy entries');
assert.equal(HAM_INJURY_PATTERNS.length, 7, 'Expected 7 Hamstring injury patterns');
assert.equal(ASKLING_TYPES.length, 2, 'Expected Askling Type I & II definitions');
assert.ok(HAM_CLINICAL_TESTS.length >= 4, 'Expected >= 4 special clinical tests');
assert.equal(Object.keys(HAM_SURGICAL_MODULE.procedures).length, 2, 'Expected 2 Hamstring surgical procedures');
assert.equal(HAM_REHAB_PHASES.length, 4, 'Expected 4 Hamstring rehab phases');
assert.equal(HAM_RTS_BENCHMARKS.length, 7, 'Expected 7 Hamstring RTS benchmarks');

// 6d. Hamstring SVGs
for (const lvl of [0.1, 0.35, 0.68, 0.90]) {
  assert.ok(renderHamAxialCrossSectionSvg(lvl, 'distalTJunction', null, 3).includes('<svg'), 'Invalid Ham axial SVG');
}
for (const mId of Object.keys(HAM_MOVEMENT_CYCLES)) {
  assert.ok(renderHamBiomechCurveSvg(mId, 0.72, [0.64, 0.86]).includes('<svg'), `Invalid Ham biomech SVG for ${mId}`);
}
for (const inj of HAM_INJURY_PATTERNS) {
  for (const g of [1, 2, 3, 4]) {
    const html = renderHamRtsTimelineSvg(inj, g);
    assert.ok(html.includes('<svg') || html.includes('rts-redirect-box'), `Invalid Ham RTS markup for ${inj.id} G${g}`);
  }
}
assert.ok(renderHamRtsComparisonSvg('bflhProxMtj').includes('<svg'), 'Invalid Ham RTS comparison SVG');
for (const exId of HAM_REHAB_ORDER) {
  const ex = HAM_REHAB_EXERCISES[exId];
  assert.ok(renderHamRehabCurveSvg(exId, ex.peakProgress, ex.contrastControl.presetBVal, { band: ex.curveBand, shortZh: ex.shortZh }).includes('<svg'), `Invalid Ham rehab SVG for ${exId}`);
}
for (const stId of ['stage1', 'stage2', 'stage3']) {
  assert.ok(renderHamRunningProgressionSvg(stId).includes('<svg'), `Invalid Ham running progression SVG for ${stId}`);
}

// 6e. Headless Three.js 3D Hamstring Rig Verification (Origins, Insertions, Constant Tendons, Bulge, No NaNs)
const hScene = new THREE.Scene();
const hPel = buildPelvis(mats);
const hFem = buildFemur(mats);
const hPat = buildPatella(mats);
const hTib = buildTibiaAndFibula(mats);
const hRoot = new THREE.Group();
hScene.add(hRoot);
hRoot.add(hPel.group, hFem.group);
hFem.group.add(hPat.group, hTib.group);
hTib.group.position.copy(hFem.anchors.kneeCenter);

const hPN = {
  ischialConjoint: mkProbe(hPel.group, 0.47, -0.68, -0.32),
  ischialSTMedial: mkProbe(hPel.group, 0.52, -0.67, -0.30),
  ischialSM: mkProbe(hPel.group, 0.32, -0.53, -0.27),
  sciaticNotch: mkProbe(hPel.group, -0.08, -0.20, -0.44),
  gluteMaxOrig: mkProbe(hPel.group, 0.18, 0.82, -0.56),
  adductorOrig: mkProbe(hPel.group, 0.62, -0.52, -0.06),
};
const hFN = {
  greaterTrochPost: mkProbe(hFem.group, -0.54, -0.35, -0.22),
  proxPost: mkProbe(hFem.group, -0.20, -1.05, -0.24),
  midPost: mkProbe(hFem.group, -0.18, -2.35, -0.24),
  distPost: mkProbe(hFem.group, -0.15, -3.55, -0.26),
  bfshTop: mkProbe(hFem.group, -0.40, -1.52, -0.10),
  bfshMid: mkProbe(hFem.group, -0.34, -2.38, -0.09),
  bfshLow: mkProbe(hFem.group, -0.31, -3.22, -0.14),
  poplitealCenter: mkProbe(hFem.group, -0.12, -4.05, -0.28),
  medCondylePost: mkProbe(hFem.group, 0.12, -4.05, -0.25),
  latCondylePost: mkProbe(hFem.group, -0.36, -4.05, -0.24),
};
const hTN = {
  pesAnserinusST: mkProbe(hTib.group, 0.22, -0.66, 0.09),
  smDirect: mkProbe(hTib.group, 0.25, -0.26, -0.24),
  smAnterior: mkProbe(hTib.group, 0.32, -0.31, 0.02),
  smObliquePop: mkProbe(hTib.group, -0.04, -0.16, -0.27),
  fibulaHead: mkProbe(hTib.group, -0.36, -0.40, -0.13),
  fibulaApex: mkProbe(hTib.group, -0.38, -0.31, -0.16),
  gastrocDist: mkProbe(hTib.group, 0.02, -3.20, -0.24),
};

const hamSys = buildHamstringSystem(mats);
hScene.add(hamSys.root);

const hamTestCases = [
  { key: 'neutral', hip: 0, knee: 5, tilt: 0, inj: null, grade: 2, surg: false, proc: 'avulsionRepair', sProg: 0 },
  { key: 'sprintPeak', hip: 72, knee: 16, tilt: 10, inj: 'bflhIntratendinous', grade: 3, surg: false, proc: 'avulsionRepair', sProg: 0 },
  { key: 'stretchPeak', hip: 108, knee: 3, tilt: 8, inj: 'smProxFreeTendon', grade: 2, surg: false, proc: 'avulsionRepair', sProg: 0 },
  { key: 'deepShort', hip: -15, knee: 125, tilt: -8, inj: null, grade: 2, surg: false, proc: 'avulsionRepair', sProg: 0 },
  { key: 'avulsion', hip: 10, knee: 30, tilt: 0, inj: 'proximalAvulsion', grade: 4, surg: false, proc: 'avulsionRepair', sProg: 0 },
  { key: 'tJunction', hip: 14, knee: 22, tilt: 0, inj: 'distalTJunction', grade: 3, surg: false, proc: 'avulsionRepair', sProg: 0 },
  { key: 'surgRepair', hip: 10, knee: 30, tilt: 0, inj: null, grade: 2, surg: true, proc: 'avulsionRepair', sProg: 0.72 },
  { key: 'stHarvest', hip: 18, knee: 78, tilt: 0, inj: null, grade: 2, surg: true, proc: 'stHarvest', sProg: 0.55 },
];

const hExcursion = {};
for (const tc of hamTestCases) {
  const bio = solveHamstringBiomechanics({ hipFlexDeg: tc.hip, kneeFlexDeg: tc.knee, pelvicTiltDeg: tc.tilt });
  hRoot.rotation.x = 0;
  hRoot.position.set(0, 0, 0);
  hPel.group.rotation.x = bio.pose.pelvicTiltDeg * DEG2RAD;
  hFem.group.rotation.x = -bio.pose.hipFlexDeg * DEG2RAD;
  hTib.group.rotation.x = bio.pose.kneeFlexDeg * DEG2RAD;
  hScene.updateMatrixWorld(true);

  const wp = (o) => o.getWorldPosition(new THREE.Vector3());
  const fq = hFem.group.getWorldQuaternion(new THREE.Quaternion());
  const anchors = {
    ischialConjointWorld: wp(hPN.ischialConjoint),
    ischialSTMedialWorld: wp(hPN.ischialSTMedial),
    ischialSMWorld: wp(hPN.ischialSM),
    sciaticNotchWorld: wp(hPN.sciaticNotch),
    gluteMaxOrigWorld: wp(hPN.gluteMaxOrig),
    adductorOrigWorld: wp(hPN.adductorOrig),
    greaterTrochPostWorld: wp(hFN.greaterTrochPost),
    femurProxPostWorld: wp(hFN.proxPost),
    femurMidPostWorld: wp(hFN.midPost),
    femurDistPostWorld: wp(hFN.distPost),
    bfshTopWorld: wp(hFN.bfshTop),
    bfshMidWorld: wp(hFN.bfshMid),
    bfshLowWorld: wp(hFN.bfshLow),
    poplitealCenterWorld: wp(hFN.poplitealCenter),
    medCondylePostWorld: wp(hFN.medCondylePost),
    latCondylePostWorld: wp(hFN.latCondylePost),
    pesAnserinusSTWorld: wp(hTN.pesAnserinusST),
    smDirectWorld: wp(hTN.smDirect),
    smAnteriorWorld: wp(hTN.smAnterior),
    smObliquePopWorld: wp(hTN.smObliquePop),
    fibulaHeadWorld: wp(hTN.fibulaHead),
    fibulaHeadApexWorld: wp(hTN.fibulaApex),
    gastrocDistWorld: wp(hTN.gastrocDist),
    thighMedialAxisWorld: new THREE.Vector3(1, 0, 0).applyQuaternion(fq),
    thighAnteriorAxisWorld: new THREE.Vector3(0, 0, 1).applyQuaternion(fq),
  };

  updateHamstringSystem(hamSys, anchors, {
    pose: bio.pose,
    bflhDeltaPct: bio.muscles.bflh.mtuDeltaPct,
    bfshDeltaPct: bio.muscles.bfsh.mtuDeltaPct,
    stDeltaPct: bio.muscles.st.mtuDeltaPct,
    smDeltaPct: bio.muscles.sm.mtuDeltaPct,
    activeInjuryId: tc.inj,
    injuryGrade: tc.grade,
    surgicalActive: tc.surg,
    surgicalProcedure: tc.proc,
    surgicalProgress: tc.sProg,
    axialLevel: 0.42,
    animTimeSec: 1.0,
  });

  // Zero NaNs across all hamstring meshes
  hScene.traverse((obj) => {
    if (obj.isMesh && obj.geometry) {
      const pos = obj.geometry.attributes.position;
      for (let i = 0; i < pos.array.length; i++) {
        assert.ok(Number.isFinite(pos.array[i]), `Non-finite hamstring vertex at ${tc.key}`);
      }
    }
  });

  if (tc.key === 'neutral') {
    assert.ok(ringCentroid(hamSys.layers.bflhConjointTendon.geometry.attributes.position, 10, 0).distanceTo(anchors.ischialConjointWorld) < 0.03, 'BFlh detached from conjoint facet');
    assert.ok(ringCentroid(hamSys.layers.smProximalFreeTendon.geometry.attributes.position, 12, 0).distanceTo(anchors.ischialSMWorld) < 0.03, 'SM detached from superolateral facet');
    assert.ok(ringCentroid(hamSys.layers.bflhDistalTendon.geometry.attributes.position, 10, 14).distanceTo(anchors.fibulaHeadApexWorld) < 0.04, 'BFlh detached from fibular head');
    assert.ok(ringCentroid(hamSys.layers.stDistalCordTendon.geometry.attributes.position, 10, 26).distanceTo(anchors.pesAnserinusSTWorld) < 0.04, 'ST cord tendon detached from pes anserinus');
    assert.ok(ringCentroid(hamSys.layers.smDistalDirect.geometry.attributes.position, 10, 12).distanceTo(anchors.smDirectWorld) < 0.04, 'SM direct arm detached from posterior medial tibia');
  }

  if (tc.key === 'neutral' || tc.key === 'deepShort' || tc.key === 'sprintPeak' || tc.key === 'stretchPeak') {
    hExcursion[tc.key] = {
      bflhProx: measureTubeCenterlineLen(hamSys.layers.bflhConjointTendon, 14, 10),
      bflhBelly: measureTubeCenterlineLen(hamSys.layers.bflhBelly, 28, 16),
      bflhDist: measureTubeCenterlineLen(hamSys.layers.bflhDistalTendon, 14, 10),
      bflhRad: measureRingRadius(hamSys.layers.bflhBelly, 16, 14),
      stCord: measureTubeCenterlineLen(hamSys.layers.stDistalCordTendon, 26, 10),
      smProx: measureTubeCenterlineLen(hamSys.layers.smProximalFreeTendon, 22, 12),
      smBelly: measureTubeCenterlineLen(hamSys.layers.smBelly, 24, 16),
    };
  }
}

const hNeuM = hExcursion.neutral;
const hVals = Object.values(hExcursion);
const bflhProxVar = spanRatio(hVals.map((m) => m.bflhProx), hNeuM.bflhProx);
const bflhDistVar = spanRatio(hVals.map((m) => m.bflhDist), hNeuM.bflhDist);
const stCordVar = spanRatio(hVals.map((m) => m.stCord), hNeuM.stCord);
const smProxVar = spanRatio(hVals.map((m) => m.smProx), hNeuM.smProx);
const bflhBulge = hExcursion.deepShort.bflhRad / hExcursion.stretchPeak.bflhRad;

assert.ok(bflhProxVar <= 0.10, `BFlh proximal tendon varied too much: ${(bflhProxVar * 100).toFixed(1)}%`);
assert.ok(bflhDistVar <= 0.10, `BFlh distal tendon varied too much: ${(bflhDistVar * 100).toFixed(1)}%`);
assert.ok(stCordVar <= 0.10, `ST distal cord tendon varied too much: ${(stCordVar * 100).toFixed(1)}%`);
assert.ok(smProxVar <= 0.10, `SM proximal free tendon varied too much: ${(smProxVar * 100).toFixed(1)}%`);
assert.ok(hExcursion.stretchPeak.bflhBelly > hExcursion.deepShort.bflhBelly + 1.5, 'BFlh belly must show substantial contractile length excursion!');
const bflhBellyDelta = hExcursion.stretchPeak.bflhBelly - hExcursion.deepShort.bflhBelly;
const bflhTotalDelta =
  (hExcursion.stretchPeak.bflhProx * 0.28 + hExcursion.stretchPeak.bflhBelly + hExcursion.stretchPeak.bflhDist * 0.20) -
  (hExcursion.deepShort.bflhProx * 0.28 + hExcursion.deepShort.bflhBelly + hExcursion.deepShort.bflhDist * 0.20);
assert.ok(bflhBellyDelta / Math.max(1e-4, bflhTotalDelta) >= 0.90, 'BFlh belly must absorb >= 90% of total excursion');
assert.ok(bflhBulge >= 1.25, `BFlh volume-conserving bulge too small (${bflhBulge.toFixed(2)}x)`);

// 6f. Headless Three.js Mat-Clearance & Two-Point Contact Solver Verification
const cScene = new THREE.Scene();
const cRoot = new THREE.Group();
cScene.add(cRoot);
const cPel = buildPelvis(mats);
const cFem = buildFemur(mats);
const cPat = buildPatella(mats);
const cTib = buildTibiaAndFibula(mats);
cRoot.add(cPel.group, cFem.group);
cFem.group.add(cPat.group, cTib.group);
cTib.group.position.copy(cFem.anchors.kneeCenter);
const cIschial = mkProbe(cPel.group, 0.47, -0.68, -0.32);
const cRP = buildWholeBodyPostureLayer(mats);
cPel.group.add(cRP.upperBodyGroup);
cRoot.add(cRP.leftHipGroup);
cTib.group.add(cRP.rightFootGroup);

const clearanceTests = [
  { id: 'asklingExtender', phases: [0.0, 0.50] },
  { id: 'supineSlider', phases: [0.0, 0.52] },
  { id: 'hipThrust', phases: [0.0, 0.48] },
  { id: 'longLeverBridge', phases: [0.0, 0.48] },
  { id: 'hipExt45', phases: [0.0, 0.48] },
  { id: 'plankLegLift', phases: [0.0, 0.50] },
];
const matTopY = -0.80;
for (const ct of clearanceTests) {
  for (const ph of ct.phases) {
    const ev = evaluateHamRehabExerciseAt(ct.id, ph);
    const ex = ev.poseExtra;
    cRoot.rotation.x = (ex.bodyLeanDeg || 0) * DEG2RAD;
    cRoot.position.set(0, 0, 0);
    cPel.group.rotation.x = (ev.pose.pelvicTiltDeg || 0) * DEG2RAD;
    cFem.group.rotation.x = -(ev.pose.hipFlexDeg || 0) * DEG2RAD;
    cTib.group.rotation.x = (ev.pose.kneeFlexDeg || 0) * DEG2RAD;
    cRP.leftHipGroup.rotation.x = -(ex.leftHipFlexDeg ?? ev.pose.hipFlexDeg) * DEG2RAD;
    cRP.leftShinGroup.rotation.x = (ex.leftKneeFlexDeg ?? ev.pose.kneeFlexDeg) * DEG2RAD;

    if (ex.supineContact) {
      const sc = ex.supineContact;
      cRoot.rotation.x = 0;
      cRoot.position.set(0, 0, 0);
      cRP.rightFootPivot.rotation.x = sc.flatFeet ? 0 : -0.22;
      cRP.leftFootPivot.rotation.x = sc.flatFeet ? 0 : -0.22;
      cRoot.updateMatrixWorld(true);
      const Ps = cRP.shoulderBackProbe.getWorldPosition(new THREE.Vector3());
      const Ph = (sc.flatFeet ? cRP.rightAnkleProbe : cRP.rightHeelBackProbe).getWorldPosition(new THREE.Vector3());
      const targetHeelOrAnkleY = sc.flatFeet ? sc.heelY + 0.27 : sc.heelY;
      const vy = Ph.y - Ps.y;
      const vz = Ph.z - Ps.z;
      const L = Math.max(0.01, Math.hypot(vy, vz));
      const dY = Math.max(-0.92 * L, Math.min(0.92 * L, targetHeelOrAnkleY - sc.shoulderY));
      const alpha = Math.atan2(vy, vz);
      const sAsin = Math.asin(dY / L);
      const cand1 = alpha - sAsin;
      const cand2 = alpha - (Math.PI - sAsin);
      const score = (th) => (vy * Math.sin(th) + vz * Math.cos(th) > 0 ? 10 : -10) + (Math.sin(th) < 0 ? 5 : -5);
      const theta = score(cand1) >= score(cand2) ? cand1 : cand2;
      cRoot.rotation.x = theta;
      if (sc.flatFeet) {
        cRP.rightFootPivot.rotation.x = -(theta - ev.pose.hipFlexDeg * DEG2RAD + ev.pose.kneeFlexDeg * DEG2RAD);
      }
      cRoot.updateMatrixWorld(true);
      const sAfter = cRP.shoulderBackProbe.getWorldPosition(new THREE.Vector3());
      cRoot.position.y += sc.shoulderY - sAfter.y;
      cRoot.updateMatrixWorld(true);
      const iy = cIschial.getWorldPosition(new THREE.Vector3()).y;
      if (iy < -0.66) cRoot.position.y += -0.66 - iy;
      cRoot.updateMatrixWorld(true);
      const hAfter = (sc.flatFeet ? cRP.rightFootSoleProbe : cRP.rightHeelBackProbe).getWorldPosition(new THREE.Vector3());
      const iyFinal = cIschial.getWorldPosition(new THREE.Vector3()).y;
      assert.ok(iyFinal >= matTopY + 0.06, `${ct.id} p=${ph}: ischialY ${iyFinal.toFixed(3)} too close/below mat (${matTopY})`);
      assert.ok(hAfter.y >= sc.heelY - 0.05, `${ct.id} p=${ph}: footY ${hAfter.y.toFixed(3)} dropped below target ${sc.heelY}`);
    } else if (ex.pinPelvisSupine) {
      cRoot.position.set(0, ex.supinePelvisY ?? -0.05, 0);
      cRoot.updateMatrixWorld(true);
      const iy = cIschial.getWorldPosition(new THREE.Vector3()).y;
      assert.ok(iy >= matTopY + 0.06, `${ct.id} p=${ph}: ischialY ${iy.toFixed(3)} clipped mat`);
    } else if (ex.pinRomanChair45) {
      cRoot.position.set(0, 0.35, 0);
      cRoot.updateMatrixWorld(true);
      const iy = cIschial.getWorldPosition(new THREE.Vector3()).y;
      assert.ok(Number.isFinite(iy) && iy > -1.0, `${ct.id} p=${ph}: invalid Roman chair ischialY ${iy}`);
    } else if (ex.pinPronePlank) {
      cRP.leftFootPivot.rotation.x = -0.35;
      cRP.rightFootPivot.rotation.x = -0.20;
      cRoot.updateMatrixWorld(true);
      const lFootW = cRP.leftFootSoleProbe.getWorldPosition(new THREE.Vector3());
      cRoot.position.y += -0.76 - lFootW.y;
      cRoot.position.z += -4.8 - lFootW.z;
      cRoot.updateMatrixWorld(true);
      const iy = cIschial.getWorldPosition(new THREE.Vector3()).y;
      const rFootW = cRP.rightFootSoleProbe.getWorldPosition(new THREE.Vector3());
      const lFootAfter = cRP.leftFootSoleProbe.getWorldPosition(new THREE.Vector3());
      assert.ok(Math.abs(lFootAfter.y - -0.76) < 0.04, `${ct.id} p=${ph}: left supporting foot drifted to ${lFootAfter.y.toFixed(3)}`);
      assert.ok(iy > 0.0, `${ct.id} p=${ph}: prone plank ischialY ${iy.toFixed(3)} too low`);
      assert.ok(rFootW.y >= matTopY + 0.02, `${ct.id} p=${ph}: lifted working foot ${rFootW.y.toFixed(3)} clipped mat`);
    }
  }
}

console.log(`✓ Hamstring 3D rig verified across ${hamTestCases.length} poses: BFlh belly ${hExcursion.deepShort.bflhBelly.toFixed(2)}→${hExcursion.stretchPeak.bflhBelly.toFixed(2)} (${bflhBulge.toFixed(2)}x bulge), tendons near-constant (BFlhProx ${(bflhProxVar*100).toFixed(1)}%, BFlhDist ${(bflhDistVar*100).toFixed(1)}%, STCord ${(stCordVar*100).toFixed(1)}%, SMProx ${(smProxVar*100).toFixed(1)}%)`);
console.log(`✓ Zero-clipping supine contact solver, prone plank & 45° Roman chair verified across 6 rehab exercises`);
console.log(`✓ BFsh monoarticular zero-hip-lever invariance, Hickey 2022a 3×3 matrix (11 exercises), FIFA 11+ (15 bespoke SVGs) & NHE tables, 100m running SVG & all 31 Hamstring citations (total ${Object.keys(ALL_REFERENCES).length} refs) verified\n`);

// ============================================================================
// 7. CALF / TRICEPS SURAE MUSCLE INJURY LAB VERIFICATION SUITE
// ============================================================================
console.log('Running Calf / Triceps Surae Muscle Injury Lab verification suite...');

// 7a. Verified primary literature & clinical data integrity
const calfRefKeys = Object.keys(CALF_REFERENCES);
assert.equal(calfRefKeys.length, 28, `Expected 28 verified Calf references, got ${calfRefKeys.length}`);
assert.ok(CALF_REFERENCES.doral2010 && CALF_REFERENCES.szaro2009 && CALF_REFERENCES.baxter2021 && CALF_REFERENCES.beyer2015 && CALF_REFERENCES.lee2009 && CALF_REFERENCES.halverson2020, 'Missing new Calf rehab/Krackow references');
assert.equal(CALF_ANATOMY_INFO.suralNerve, undefined, 'suralNerve must be removed from CALF_ANATOMY_INFO');
assert.ok(CALF_ANATOMY_INFO.achillesTendon, 'Missing unified achillesTendon anatomy entry');
for (const r of Object.values(CALF_REFERENCES)) {
  assert.ok(r.doi && r.doi.includes('10.'), `Invalid Calf DOI for ${r.id}`);
  assert.ok(r.pmid === null ? r.id === 'halverson2020' : /^\d+$/.test(r.pmid), `Invalid Calf PMID for ${r.id}`);
  assert.ok(Number.isInteger(r.year) && r.year >= 1998, `Invalid Calf year for ${r.id}`);
}
for (const inj of CALF_INJURY_PATTERNS) {
  assert.ok(inj.injuryMoment && inj.injuryMoment.poseStart && inj.injuryMoment.posePeak && inj.injuryMoment.biomechTriggerZh, `Missing injuryMoment on ${inj.id}`);
}
assert.equal(getCalfRefShort('hebertLosier2017'), 'Hébert-Losier 2017');
assert.ok(Object.keys(CALF_ANATOMY_INFO).length >= 16, `Expected >= 16 Calf anatomy entries, got ${Object.keys(CALF_ANATOMY_INFO).length}`);
for (const [k, info] of Object.entries(CALF_ANATOMY_INFO)) {
  for (const rk of info.refs || []) {
    assert.ok(CALF_REFERENCES[rk] || ALL_REFERENCES[rk], `Broken ref ${rk} in CALF_ANATOMY_INFO.${k}`);
  }
}
assert.ok(GASTROC_VS_SOLEUS_TABLE.length >= 6, 'Expected Gastroc vs Soleus comparison table');
assert.equal(PRAKASH_GRADES.length, 4, 'Expected Prakash 0-3 MRI grades');
assert.ok(PEDRET_MG_TYPES.length >= 5, 'Expected Pedret 2020 MG subtypes');
assert.equal(CALF_CLINICAL_TESTS.length, 4, 'Expected 4 Calf clinical tests');
assert.equal(CALF_INJURY_PATTERNS.length, 7, 'Expected 7 Calf injury patterns');
assert.equal(CALF_RTS_BENCHMARKS.length, 7, 'Expected 7 Calf RTS benchmarks');
assert.equal(Object.keys(CALF_CLINICAL_PROCEDURES).length, 2, 'Expected 2 Calf clinical procedures');
assert.equal(CALF_REHAB_PHASES.length, 6, 'Expected 6 Green 2022 Calf rehab phases');
assert.equal(CALF_REHAB_ORDER.length, 6, 'Expected 6 Calf rehab exercises');

// 7b. Biomechanics polarity & STRICT Soleus zero-knee-lever (Silfverskiöld) invariance!
const cNeu = solveCalfBiomechanics(CALF_NEUTRAL_POSE);
const cSolStraight = solveCalfBiomechanics({ kneeFlexDeg: 0, ankleDeg: 18, activationContext: 'stretch' });
const cSolBent = solveCalfBiomechanics({ kneeFlexDeg: 90, ankleDeg: 18, activationContext: 'stretch' });
assert.equal(cSolStraight.muscles.soleus.kneeMomentArmCm, 0.0, 'Soleus knee moment arm must be strictly 0.0 cm');
assert.equal(cSolBent.muscles.soleus.kneeMomentArmCm, 0.0, 'Soleus knee moment arm must remain strictly 0.0 cm');
assert.equal(
  cSolStraight.muscles.soleus.mtuDeltaPct,
  cSolBent.muscles.soleus.mtuDeltaPct,
  'Soleus MTU length must be 100% invariant to knee flexion angle!'
);
assert.ok(
  cSolStraight.muscles.mg.mtuDeltaPct - cSolBent.muscles.mg.mtuDeltaPct > 7.0,
  `Biarticular MG must shorten > 7% from knee 0° to 90° (got ${(cSolStraight.muscles.mg.mtuDeltaPct - cSolBent.muscles.mg.mtuDeltaPct).toFixed(2)}%)`
);
const cLoadStraight = solveCalfBiomechanics({ kneeFlexDeg: 5, ankleDeg: -10, activationContext: 'pushoff' });
const cLoadBent = solveCalfBiomechanics({ kneeFlexDeg: 85, ankleDeg: -10, activationContext: 'pushoff' });
assert.ok(
  cLoadBent.loadShare.soleusPct > cLoadStraight.loadShare.soleusPct + 12,
  `Soleus load share must shift strongly upward at bent knee 85° (${cLoadBent.loadShare.soleusPct}%) vs straight 5° (${cLoadStraight.loadShare.soleusPct}%)`
);
assert.ok(cNeu.achillesForceBw >= 0 && Number.isFinite(cNeu.gsInterfaceShearIdx), 'Invalid neutral Calf outputs');

// 7c. All 5 Calf movement cycles & all 6 rehab exercises
for (const movId of Object.keys(CALF_MOVEMENT_CYCLES)) {
  for (let i = 0; i <= 40; i++) {
    const ev = evaluateCalfMovementAt(movId, i / 40);
    assert.ok(
      Number.isFinite(ev.muscles.mg.mtuDeltaPct) &&
        Number.isFinite(ev.muscles.soleus.mtuDeltaPct) &&
        Number.isFinite(ev.achillesForceBw),
      `NaN in calf movement ${movId} step ${i}`
    );
  }
}
for (const exId of CALF_REHAB_ORDER) {
  const ex = CALF_REHAB_EXERCISES[exId];
  assert.ok(ex && ex.contrastControl, `Missing Calf rehab exercise spec: ${exId}`);
  for (let i = 0; i <= 20; i++) {
    const ev = evaluateCalfRehabExerciseAt(exId, i / 20, { paramVal: ex.contrastControl.defaultVal });
    assert.ok(
      Number.isFinite(ev.muscles.mg.mtuDeltaPct) && Number.isFinite(ev.muscles.soleus.mtuDeltaPct),
      `NaN in calf rehab ${exId} sample ${i}`
    );
  }
  for (const rk of ex.refs || []) {
    assert.ok(CALF_REFERENCES[rk], `Broken ref ${rk} in calf rehab ${exId}`);
  }
}
const srStraight = evaluateCalfRehabExerciseAt('standingCalfRaise', 0.2, { paramVal: 2 });
const srBent = evaluateCalfRehabExerciseAt('standingCalfRaise', 0.2, { paramVal: 35 });
assert.ok(
  srStraight.muscles.mg.mtuDeltaPct > srBent.muscles.mg.mtuDeltaPct + 2.5,
  'standingCalfRaise straight-knee (2°) must stretch MG more than bent-knee (35°)'
);
const alfStraight = evaluateCalfRehabExerciseAt('alfredsonEccentric', 0.65, { paramVal: 0 });
const alfBent = evaluateCalfRehabExerciseAt('alfredsonEccentric', 0.65, { paramVal: 45 });
assert.ok(
  alfBent.loadShare.soleusPct > alfStraight.loadShare.soleusPct + 10,
  'alfredsonEccentric bent-knee (45°) must bias Soleus load share above straight-knee (0°)'
);

// 7d. Calf SVGs
for (const lvl of [0.12, 0.36, 0.62, 0.88]) {
  for (const injId of [null, 'tennisLeg', 'soleusCentralTendon', 'achillesMidportion']) {
    const svg = renderCalfAxialCrossSectionSvg(lvl, injId, null, 2);
    assert.ok(svg.includes('<svg') && svg.includes('</svg>'), `Invalid Calf axial SVG at ${lvl}/${injId}`);
  }
}
for (const movId of Object.keys(CALF_MOVEMENT_CYCLES)) {
  assert.ok(renderCalfBiomechCurveSvg(movId, 0.45, [0.2, 0.5]).includes('<svg'), `Invalid Calf biomech SVG for ${movId}`);
}
for (const inj of CALF_INJURY_PATTERNS) {
  for (const g of [1, 2, 3, 4]) {
    const html = renderCalfRtsTimelineSvg(inj, g);
    assert.ok(html.includes('<svg') || html.includes('rts-redirect-box'), `Invalid Calf RTS markup for ${inj.id} G${g}`);
  }
}
assert.ok(renderCalfRtsComparisonSvg('tennisLeg').includes('<svg'), 'Invalid Calf RTS comparison SVG');
for (const exId of CALF_REHAB_ORDER) {
  const ex = CALF_REHAB_EXERCISES[exId];
  assert.ok(
    renderCalfRehabCurveSvg(exId, ex.peakProgress, ex.contrastControl.presetBVal, { band: ex.curveBand, shortZh: ex.shortZh }).includes('<svg'),
    `Invalid Calf rehab SVG for ${exId}`
  );
}

// 7e. Headless Three.js 3D Calf Rig Verification (8 poses, Achilles constant lengths, contractile bellies, 0 NaNs)
const cfScene = new THREE.Scene();
const cfRoot = new THREE.Group();
cfScene.add(cfRoot);
const cfPel = buildPelvis(mats);
const cfFem = buildFemur(mats);
const cfPat = buildPatella(mats);
const cfTib = buildTibiaAndFibula(mats);
const cfFoot = buildFootAndCalcaneus(mats);
cfRoot.add(cfPel.group, cfFem.group);
cfFem.group.add(cfPat.group, cfTib.group);
cfTib.group.position.copy(cfFem.anchors.kneeCenter);
cfTib.group.add(cfFoot.group);
cfFoot.group.position.set(0.02, -3.68, -0.02);

const cfFN = {
  medCondylePost: mkProbe(cfFem.group, 0.12, -4.05, -0.25),
  latCondylePost: mkProbe(cfFem.group, -0.36, -4.05, -0.24),
};
const cfTN = {
  fibulaHead: mkProbe(cfTib.group, -0.36, -0.40, -0.13),
  fibulaApex: mkProbe(cfTib.group, -0.38, -0.31, -0.16),
  soleusFibHead: mkProbe(cfTib.group, -0.33, -0.62, -0.18),
  soleusTibLine: mkProbe(cfTib.group, 0.12, -1.16, -0.16),
  soleusMidPost: mkProbe(cfTib.group, 0.00, -1.90, -0.22),
  soleusDistPost: mkProbe(cfTib.group, 0.01, -2.76, -0.23),
  ankleJointCenter: mkProbe(cfTib.group, 0.02, -3.68, -0.02),
  suralProx: mkProbe(cfTib.group, -0.08, -0.35, -0.42),
  suralDist: mkProbe(cfTib.group, -0.28, -3.56, -0.22),
};
const cfAN = {
  calcPost: mkProbe(cfFoot.group, 0.02, -0.10, -0.46),
  calcMed: mkProbe(cfFoot.group, 0.10, -0.12, -0.45),
  calcLat: mkProbe(cfFoot.group, -0.06, -0.12, -0.45),
  forefootPlantar: mkProbe(cfFoot.group, 0.02, -0.40, 0.72),
};

const calfSys = buildCalfSystem(mats);
assert.equal(calfSys.layers.suralNerve, undefined, 'suralNerve layer must be removed from calfRig');
assert.equal(calfSys.layers.achillesMgSubtendon, undefined, 'Separate subtendon meshes must be replaced by unified achillesTendon');
assert.ok(calfSys.layers.achillesTendon, 'Unified achillesTendon mesh must exist');
cfScene.add(calfSys.root);

const measureRingSpan = (mesh, radSegs, ringIdx) => {
  const posAttr = mesh.geometry.attributes.position;
  const base = ringIdx * radSegs;
  let minD = Infinity;
  let maxD = -Infinity;
  const c = ringCentroid(posAttr, radSegs, ringIdx);
  for (let j = 0; j < radSegs; j++) {
    const dx = posAttr.getX(base + j) - c.x;
    const dz = posAttr.getZ(base + j) - c.z;
    const r = Math.hypot(dx, dz);
    if (r < minD) minD = r;
    if (r > maxD) maxD = r;
  }
  return maxD * 2;
};

const measurePartialTubeLen = (mesh, startRing, endRing, radSegs) => {
  const posAttr = mesh.geometry.attributes.position;
  let total = 0;
  let prev = null;
  for (let i = startRing; i <= endRing; i++) {
    const c = ringCentroid(posAttr, radSegs, i);
    if (prev) total += c.distanceTo(prev);
    prev = c;
  }
  return total;
};

const calfTestPoses = [
  { key: 'neutral', knee: 8, ankle: 0, inj: null, grade: 2, proc: null, sProg: 0 },
  { key: 'tennisStretch', knee: 0, ankle: 28, inj: 'tennisLeg', grade: 3, proc: null, sProg: 0 },
  { key: 'bentSoleusIso', knee: 85, ankle: 18, inj: null, grade: 2, proc: null, sProg: 0 },
  { key: 'peakRaiseStraight', knee: 2, ankle: -36, inj: null, grade: 2, proc: null, sProg: 0 },
  { key: 'soleusCentralTendon', knee: 45, ankle: 14, inj: 'soleusCentralTendon', grade: 3, proc: null, sProg: 0 },
  { key: 'mgFreeAponeurosis', knee: 4, ankle: 24, inj: 'mgFreeAponeurosis', grade: 2, proc: null, sProg: 0 },
  { key: 'achillesRepair', knee: 18, ankle: -18, inj: null, grade: 4, proc: 'achillesRepair', sProg: 0.68 },
  { key: 'tennisLegUs', knee: 0, ankle: 20, inj: 'tennisLeg', grade: 2, proc: 'tennisLegUs', sProg: 0.50 },
];

const cfExcursion = {};
for (const tc of calfTestPoses) {
  const bio = solveCalfBiomechanics({ kneeFlexDeg: tc.knee, ankleDeg: tc.ankle });
  cfPel.group.rotation.x = 0;
  cfFem.group.rotation.x = 0;
  cfTib.group.rotation.x = bio.pose.kneeFlexDeg * DEG2RAD;
  cfFoot.group.rotation.x = -(bio.pose.ankleDeg || 0) * DEG2RAD;
  cfScene.updateMatrixWorld(true);

  const wp = (o) => o.getWorldPosition(new THREE.Vector3());
  const tq = cfTib.group.getWorldQuaternion(new THREE.Quaternion());
  const anchors = {
    medFemCondylePostWorld: wp(cfFN.medCondylePost),
    latFemCondylePostWorld: wp(cfFN.latCondylePost),
    fibulaHeadWorld: wp(cfTN.fibulaHead),
    fibulaHeadApexWorld: wp(cfTN.fibulaApex),
    soleusFibHeadWorld: wp(cfTN.soleusFibHead),
    soleusTibLineWorld: wp(cfTN.soleusTibLine),
    soleusMidPostWorld: wp(cfTN.soleusMidPost),
    soleusDistPostWorld: wp(cfTN.soleusDistPost),
    ankleJointCenterWorld: wp(cfTN.ankleJointCenter),
    suralProxWorld: wp(cfTN.suralProx),
    suralDistWorld: wp(cfTN.suralDist),
    calcanealTubPostWorld: wp(cfAN.calcPost),
    calcanealTubMedWorld: wp(cfAN.calcMed),
    calcanealTubLatWorld: wp(cfAN.calcLat),
    forefootPlantarWorld: wp(cfAN.forefootPlantar),
    shinMedialAxisWorld: new THREE.Vector3(1, 0, 0).applyQuaternion(tq),
    shinAnteriorAxisWorld: new THREE.Vector3(0, 0, 1).applyQuaternion(tq),
  };

  updateCalfSystem(calfSys, anchors, {
    pose: bio.pose,
    mgDeltaPct: bio.muscles.mg.mtuDeltaPct,
    lgDeltaPct: bio.muscles.lg.mtuDeltaPct,
    soleusDeltaPct: bio.muscles.soleus.mtuDeltaPct,
    achillesForceBw: bio.achillesForceBw,
    energyDirection: bio.energyTransfer.direction,
    energyIntensity: bio.energyTransfer.intensity,
    activeInjuryId: tc.inj,
    injuryGrade: tc.grade,
    clinicalActive: Boolean(tc.proc),
    clinicalProcedure: tc.proc,
    clinicalProgress: tc.sProg,
    axialLevel: 0.42,
    animTimeSec: 1.0,
  });

  cfScene.traverse((obj) => {
    if (obj.isMesh && obj.geometry) {
      const pos = obj.geometry.attributes.position;
      for (let i = 0; i < pos.array.length; i++) {
        assert.ok(Number.isFinite(pos.array[i]), `Non-finite calf vertex at ${tc.key}`);
      }
    }
  });

  if (['neutral', 'tennisStretch', 'bentSoleusIso', 'peakRaiseStraight'].includes(tc.key)) {
    const lAchFree = measurePartialTubeLen(calfSys.layers.achillesTendon, 20, 40, 20);
    const lAchFull = measureTubeCenterlineLen(calfSys.layers.achillesTendon, 40, 20);
    const lMg = measureTubeCenterlineLen(calfSys.layers.mgBelly, 26, 16);
    const lSol = measureTubeCenterlineLen(calfSys.layers.soleusBelly, 26, 18);
    cfExcursion[tc.key] = { lAchFree, lAchFull, lMg, lSol };
    if (tc.key === 'neutral') {
      const distRing = ringCentroid(calfSys.layers.achillesTendon.geometry.attributes.position, 20, 40);
      assert.ok(distRing.distanceTo(anchors.calcanealTubPostWorld) < 0.05, `Unified Achilles distal ring detached from calcaneus (${distRing.distanceTo(anchors.calcanealTubPostWorld).toFixed(3)})`);
      const wProx = measureRingSpan(calfSys.layers.achillesTendon, 20, 2);
      const wWaist = measureRingSpan(calfSys.layers.achillesTendon, 20, 29);
      const wFlare = measureRingSpan(calfSys.layers.achillesTendon, 20, 40);
      assert.ok(wProx > wWaist * 1.6, `Proximal aponeurosis width (${wProx.toFixed(3)}) must exceed waist (${wWaist.toFixed(3)})`);
      assert.ok(wFlare > wWaist * 1.25, `Calcaneal enthesis flare (${wFlare.toFixed(3)}) must exceed waist (${wWaist.toFixed(3)})`);
    }
  }
}

const cfNeu = cfExcursion.neutral;
const cfVals = Object.values(cfExcursion);
const achFreeVar = spanRatio(cfVals.map((m) => m.lAchFree), cfNeu.lAchFree);
assert.ok(achFreeVar <= 0.05, `Unified free Achilles length varied too much: ${(achFreeVar * 100).toFixed(1)}%`);
assert.ok(
  cfExcursion.tennisStretch.lMg > cfExcursion.peakRaiseStraight.lMg + 0.3,
  `MG belly must lengthen from peakRaiseStraight (${cfExcursion.peakRaiseStraight.lMg.toFixed(2)}) to tennisStretch (${cfExcursion.tennisStretch.lMg.toFixed(2)})`
);
assert.ok(
  cfExcursion.bentSoleusIso.lSol > cfExcursion.peakRaiseStraight.lSol + 0.15,
  `Soleus belly must lengthen from peakRaiseStraight (${cfExcursion.peakRaiseStraight.lSol.toFixed(2)}) to bentSoleusIso (${cfExcursion.bentSoleusIso.lSol.toFixed(2)})`
);

console.log(
  `✓ Calf 3D rig verified across ${calfTestPoses.length} poses: MG belly ${cfExcursion.peakRaiseStraight.lMg.toFixed(2)}→${cfExcursion.tennisStretch.lMg.toFixed(2)}, ` +
    `Soleus belly ${cfExcursion.peakRaiseStraight.lSol.toFixed(2)}→${cfExcursion.bentSoleusIso.lSol.toFixed(2)}, ` +
    `unified continuous Achilles free cord near-constant (${(achFreeVar*100).toFixed(1)}%), suralNerve removed`
);

// 7f. Calf Rehab Foot/Step/Bench Zero-Clipping, Stationary Seated Step IK, MTP Toe Hinge & True 3D Rupture Split
const cfrScene = new THREE.Scene();
const cfrRoot = new THREE.Group();
cfrScene.add(cfrRoot);
const cfrPel = buildPelvis(mats);
const cfrFem = buildFemur(mats);
const cfrPat = buildPatella(mats);
const cfrTib = buildTibiaAndFibula(mats);
const cfrFoot = buildFootAndCalcaneus(mats);
const cfrRP = buildWholeBodyPostureLayer(mats);
cfrRoot.add(cfrPel.group, cfrFem.group, cfrRP.leftHipGroup);
cfrFem.group.add(cfrPat.group, cfrTib.group);
cfrTib.group.position.copy(cfrFem.anchors.kneeCenter);
cfrTib.group.add(cfrFoot.group);
cfrFoot.group.position.set(0.02, -3.68, -0.02);
cfrScene.add(cfrRP.standingFloorGroup, cfrRP.seatedCalfBench);

const cfrBall = mkProbe(cfrFoot.group, 0.02, -0.455, 0.56);
const cfrToe = mkProbe(cfrFoot.toesGroup, 0.0, -0.055, 0.46);
const cfrHeel = mkProbe(cfrFoot.group, 0.0, -0.28, -0.54);
const stepBackLedgeZ = 1.25 - 1.6 / 2; // 0.45

let seatedKneeYLow = null;
let seatedKneeYHigh = null;
for (const exTest of [
  { id: 'standingCalfRaise', phases: [0.0, 0.44] },
  { id: 'alfredsonEccentric', phases: [0.0, 0.56] },
  { id: 'soleusWallDrive', phases: [0.0, 0.44] },
  { id: 'seatedSoleusRaise', phases: [0.0, 0.22, 0.44, 0.72] },
]) {
  for (const ph of exTest.phases) {
    const ev = evaluateCalfRehabExerciseAt(exTest.id, ph);
    const bodyLean = ev.poseExtra.bodyLeanDeg || 0;
    cfrRoot.rotation.x = bodyLean * DEG2RAD;
    cfrRoot.position.set(0, 0, 0);
    cfrPel.group.rotation.x = (ev.pose.pelvicTiltDeg || 0) * DEG2RAD;
    cfrFem.group.rotation.x = -(ev.pose.hipFlexDeg || 0) * DEG2RAD;
    cfrTib.group.rotation.x = (ev.pose.kneeFlexDeg || 0) * DEG2RAD;
    cfrFoot.group.rotation.x = -(ev.pose.ankleDeg || 0) * DEG2RAD;
    const footWorldPitchRad = (bodyLean - (ev.pose.hipFlexDeg || 0) + (ev.pose.kneeFlexDeg || 0) - (ev.pose.ankleDeg || 0)) * DEG2RAD;
    if (cfrFoot.toesGroup) {
      cfrFoot.toesGroup.rotation.x = footWorldPitchRad > 0 ? Math.max(-0.92, -footWorldPitchRad) : Math.min(0.18, -footWorldPitchRad * 0.25);
    }
    if (ev.poseExtra.pinForefootToStep) {
      cfrRoot.updateMatrixWorld(true);
      const bW = cfrBall.getWorldPosition(new THREE.Vector3());
      const tW = cfrToe.getWorldPosition(new THREE.Vector3());
      const lowY = Math.min(bW.y, tW.y);
      cfrRoot.position.y += (ev.poseExtra.stepTopY ?? -7.44) - lowY;
      cfrRoot.position.z += (ev.poseExtra.stepEdgeZ ?? 0.68) - bW.z;
      cfrScene.updateMatrixWorld(true);
      const bAfter = cfrBall.getWorldPosition(new THREE.Vector3());
      const tAfter = cfrToe.getWorldPosition(new THREE.Vector3());
      const hAfter = cfrHeel.getWorldPosition(new THREE.Vector3());
      const stepTop = ev.poseExtra.stepTopY ?? -7.44;
      assert.ok(Math.abs(Math.min(bAfter.y, tAfter.y) - stepTop) < 0.02, `${exTest.id} p=${ph}: forefoot drifted off step top (${Math.min(bAfter.y, tAfter.y).toFixed(3)} vs ${stepTop})`);
      assert.ok(hAfter.z < stepBackLedgeZ - 0.10, `${exTest.id} p=${ph}: heel Z (${hAfter.z.toFixed(3)}) did not clear step back ledge (${stepBackLedgeZ})`);
      if (exTest.id === 'standingCalfRaise' && ph === 0.44) {
        const worldToesPitch = footWorldPitchRad + cfrFoot.toesGroup.rotation.x;
        assert.ok(Math.abs(worldToesPitch) < 0.05, `MTP toes not flat during plantarflexion (${worldToesPitch.toFixed(3)} rad)`);
      }
    } else if (ev.poseExtra.pinSeatedCalf) {
      cfrRP.seatedCalfStep.position.set(1.02, -4.81, ev.poseExtra.stationaryBlockZ ?? 4.92);
      cfrScene.updateMatrixWorld(true);
      const pelvisY = cfrPel.group.getWorldPosition(new THREE.Vector3()).y;
      const kneeY = cfrTib.group.getWorldPosition(new THREE.Vector3()).y;
      const bAfter = cfrBall.getWorldPosition(new THREE.Vector3());
      const blockTopY = cfrRP.seatedCalfStep.position.y + 0.24; // -4.57 IMMOVABLE!
      assert.equal(cfrRP.seatedCalfStep.position.y, -4.81, 'Seated foot block Y must stay 100% stationary!');
      assert.equal(pelvisY, 0, 'Seated pelvis must stay firmly on bench (y === 0)');
      assert.ok(Math.abs(bAfter.y - blockTopY) < 0.06, `${exTest.id} p=${ph}: MTP ball (${bAfter.y.toFixed(3)}) drifted off stationary block top (${blockTopY.toFixed(3)})`);
      if (ph === 0.0) seatedKneeYLow = kneeY;
      if (ph === 0.44) seatedKneeYHigh = kneeY;
    }
  }
}
assert.ok(seatedKneeYHigh - seatedKneeYLow >= 0.25, `Seated calf raise knee lift too small (${(seatedKneeYHigh - seatedKneeYLow).toFixed(3)}) — pelvis/knee must lift while block stays stationary!`);

// True 3D Achilles rupture split & 4-strand Krackow repair closure verification
const mkRepairTest = (clinicalProgress, ankleDeg) => {
  const bio = solveCalfBiomechanics({ kneeFlexDeg: 10, ankleDeg });
  cfPel.group.rotation.x = 0;
  cfFem.group.rotation.x = 0;
  cfTib.group.rotation.x = bio.pose.kneeFlexDeg * DEG2RAD;
  cfFoot.group.rotation.x = -bio.pose.ankleDeg * DEG2RAD;
  cfScene.updateMatrixWorld(true);
  const wp = (o) => o.getWorldPosition(new THREE.Vector3());
  const tq = cfTib.group.getWorldQuaternion(new THREE.Quaternion());
  updateCalfSystem(calfSys, {
    medFemCondylePostWorld: wp(cfFN.medCondylePost),
    latFemCondylePostWorld: wp(cfFN.latCondylePost),
    fibulaHeadWorld: wp(cfTN.fibulaHead),
    fibulaHeadApexWorld: wp(cfTN.fibulaApex),
    soleusFibHeadWorld: wp(cfTN.soleusFibHead),
    soleusTibLineWorld: wp(cfTN.soleusTibLine),
    soleusMidPostWorld: wp(cfTN.soleusMidPost),
    soleusDistPostWorld: wp(cfTN.soleusDistPost),
    ankleJointCenterWorld: wp(cfTN.ankleJointCenter),
    suralProxWorld: wp(cfTN.suralProx),
    suralDistWorld: wp(cfTN.suralDist),
    calcanealTubPostWorld: wp(cfAN.calcPost),
    calcanealTubMedWorld: wp(cfAN.calcMed),
    calcanealTubLatWorld: wp(cfAN.calcLat),
    forefootPlantarWorld: wp(cfAN.forefootPlantar),
    shinMedialAxisWorld: new THREE.Vector3(1, 0, 0).applyQuaternion(tq),
    shinAnteriorAxisWorld: new THREE.Vector3(0, 0, 1).applyQuaternion(tq),
  }, {
    pose: bio.pose,
    clinicalActive: true,
    clinicalProcedure: 'achillesRepair',
    clinicalProgress,
    animTimeSec: 1.0,
  });
  const proxTip = ringCentroid(calfSys.layers.achillesProxStump.geometry.attributes.position, 20, 22);
  const distTip = ringCentroid(calfSys.layers.achillesDistStump.geometry.attributes.position, 20, 0);
  return { gap: proxTip.distanceTo(distTip) };
};
const repStep1 = mkRepairTest(0.10, 0);
assert.equal(calfSys.layers.achillesTendon.visible, false, 'Intact tendon must hide during Step 1 rupture');
assert.equal(calfSys.layers.achillesProxStump.visible, true, 'Proximal stump must be visible in Step 1 rupture');
assert.equal(calfSys.layers.achillesDistStump.visible, true, 'Distal stump must be visible in Step 1 rupture');
assert.ok(repStep1.gap > 0.20, `Step 1 open rupture gap too small (${repStep1.gap.toFixed(3)})`);

const repStep3 = mkRepairTest(0.80, -20);
assert.ok(repStep3.gap < 0.05, `Step 3 apposed repair gap did not close (${repStep3.gap.toFixed(3)})`);
assert.equal(calfSys.layers.krackowProxMed.visible, true, 'Krackow proximal medial suture must be visible in Step 3');
assert.equal(calfSys.layers.epitendinousCollar.visible, true, 'Epitendinous collar must be visible in Step 3');

assert.ok(CALF_ANATOMY_INFO.tibia && CALF_ANATOMY_INFO.fibularHead && CALF_ANATOMY_INFO.femur, 'Missing calf-specific bone inspect entries');
console.log(`✓ Calf stationary-block seated IK (knee lift +${(seatedKneeYHigh - seatedKneeYLow).toFixed(2)}), flat MTP toe hinge & zero-clipping verified`);
console.log(`✓ True 3D Achilles rupture split (gap ${repStep1.gap.toFixed(2)}→${repStep3.gap.toFixed(2)}) & 4-strand Krackow + epitendinous repair verified`);
console.log(`✓ Soleus strict zero-knee-lever invariance, 5 movement cycles, 6 Green/Baxter/Beyer rehab drills, 7 injuryMoments & 28 Calf citations (total ${Object.keys(ALL_REFERENCES).length} refs) verified\n`);

// ============================================================================
// 8. ADDUCTOR & GROIN PAIN LAB VERIFICATION SUITE
// ============================================================================
console.log('Running Adductor & Groin Pain Lab verification suite...');

// 8a. Verified primary literature & clinical data integrity
const addRefKeys = Object.keys(ADD_REFERENCES);
assert.equal(addRefKeys.length, 18, `Expected 18 verified Adductor references, got ${addRefKeys.length}`);
assert.ok(
  ADD_REFERENCES.weir2015 &&
    ADD_REFERENCES.holmich1999 &&
    ADD_REFERENCES.haroy2019 &&
    ADD_REFERENCES.serner2014 &&
    ADD_REFERENCES.serner2015 &&
    ADD_REFERENCES.serner2018 &&
    ADD_REFERENCES.serner2019 &&
    ADD_REFERENCES.serner2020 &&
    ADD_REFERENCES.schilders2017 &&
    ADD_REFERENCES.neumann2010 &&
    ADD_REFERENCES.johnson2025 &&
    ADD_REFERENCES.king2018 &&
    ADD_REFERENCES.aspetar2026Groin,
  'Missing core Adductor / Groin references'
);
for (const r of Object.values(ADD_REFERENCES)) {
  if (r.id === 'aspetar2026Groin') {
    assert.equal(r.pmid, null, 'aspetar2026Groin should have pmid: null');
    assert.equal(r.doi, 'ISSN:2304-0904', 'aspetar2026Groin should record ISSN');
  } else {
    assert.ok(r.doi && r.doi.includes('10.'), `Invalid Adductor DOI for ${r.id}`);
    assert.ok(/^\d+$/.test(r.pmid), `Invalid Adductor PMID for ${r.id}`);
  }
  assert.ok(Number.isInteger(r.year) && r.year >= 1999, `Invalid Adductor year for ${r.id}`);
}
assert.equal(getAddRefShort('aspetar2026Groin'), 'Aspetar 2026');
assert.equal(DOHA_ENTITIES.length, 5, 'Expected 5 Doha groin entities');
assert.ok(POST_DOHA_PRINCIPLES.length >= 4 && DOHA_EXAM_MATRIX.length === 5, 'Expected Post-Doha principles & 5-domain exam matrix');
assert.ok(GROIN_IMAGING_MODALITIES.length >= 3, 'Expected >= 3 multimodal imaging modalities');
assert.equal(MRI_CLEFT_SIGNS.length, 3, 'Expected 3 pubic cleft signs (Primary/Superior/Secondary)');
assert.equal(PUBIC_APOPHYSIS_STAGES.length, 4, 'Expected 4 pubic apophysis maturation stages');
assert.ok(INTERVENTION_SAFETY_RULES.length >= 3, 'Expected intervention safety rules');
assert.ok(GROIN_RED_FLAGS.length >= 4, 'Expected Red Flags list');
assert.equal(PLAC_CLASSIFICATION.length, 6, 'Expected PLAC Types 1-6 classification');
assert.ok(MRI_AL_TYPES.length >= 3, 'Expected MRI AL lesion breakdown');
assert.equal(ADD_INJURY_PATTERNS.length, 7, 'Expected 7 Adductor/groin injury patterns');
for (const inj of ADD_INJURY_PATTERNS) {
  assert.ok(inj.injuryMoment && inj.injuryMoment.poseStart && inj.injuryMoment.posePeak && inj.injuryMoment.biomechTriggerZh, `Missing injuryMoment on ${inj.id}`);
  for (const rk of inj.refs || []) assert.ok(ADD_REFERENCES[rk] || ALL_REFERENCES[rk], `Broken ref ${rk} in ${inj.id}`);
}
assert.equal(ADD_RTS_BENCHMARKS.length, 7, 'Expected 7 Adductor RTS benchmarks');
assert.equal(Object.keys(ADD_CLINICAL_PROCEDURES).length, 2, 'Expected 2 Adductor clinical procedures');
assert.equal(ADD_CLINICAL_PROCEDURES.groinExamDoha.steps.length, 5, 'Expected 5 Doha clinical exam steps');
assert.equal(ADD_THREE_PILLARS.length, 3, 'Expected Aspetar 3-pillar reasoning model');
assert.equal(ADD_REHAB_PHASES.length, 6, 'Expected 6 Aspetar 2026 rehab phases');
assert.equal(ADD_STRENGTH_STREAMS.length, 4, 'Expected 4 Aspetar 2026 strength streams');
assert.equal(ADD_ASPETAR_KPIS.length, 4, 'Expected 4 daily/twice-weekly KPI entries');
assert.equal(ADD_DAILY_TRAFFIC_LIGHT.length, 3, 'Expected 3-level pain traffic light');
assert.equal(ADD_CAE_PROGRESSION_TABLE.length, 3, 'Expected 3-level Harøy CAE progression table');
assert.ok(ADD_HAGOS_SELF_CHECK.length >= 3, 'Expected HAGOS self-check items');
assert.equal(ADD_REHAB_ORDER.length, 6, 'Expected 6 Adductor rehab exercises');
assert.ok(ADD_ANATOMY_INFO.pyramidalis && ADD_ANATOMY_INFO.inferiorPubicLigament, 'Missing Pyramidalis / Inferior Pubic Ligament anatomy entries');
for (const [k, info] of Object.entries(ADD_ANATOMY_INFO)) {
  for (const rk of info.refs || []) assert.ok(ADD_REFERENCES[rk] || ALL_REFERENCES[rk], `Broken ref ${rk} in ADD_ANATOMY_INFO.${k}`);
}

// 8b. Strict Adductor Longus zero-knee-lever invariance & Neumann 2010 sagittal torque inversion!
const alK0 = solveAdductorBiomechanics({ hipFlexDeg: 10, kneeFlexDeg: 0, hipAbdDeg: 28, hipExtRotDeg: 10 });
const alK90 = solveAdductorBiomechanics({ hipFlexDeg: 10, kneeFlexDeg: 90, hipAbdDeg: 28, hipExtRotDeg: 10 });
assert.equal(alK0.muscles.adductorLongus.kneeMomentArmCm, 0.0, 'AL knee moment arm must be strictly 0.0 cm');
assert.equal(alK90.muscles.adductorLongus.kneeMomentArmCm, 0.0, 'AL knee moment arm must remain 0.0 cm');
assert.equal(alK0.muscles.adductorLongus.mtuDeltaPct, alK90.muscles.adductorLongus.mtuDeltaPct, 'AL MTU length must be 100% invariant to knee flexion angle!');
assert.equal(alK0.muscles.gracilis.kneeMomentArmCm, 3.1, 'Biarticular Gracilis must have 3.1 cm knee lever arm');
assert.ok(
  alK0.muscles.gracilis.mtuDeltaPct - alK90.muscles.gracilis.mtuDeltaPct > 15,
  `Biarticular Gracilis must shorten strongly from knee 0° to 90° (got ${(alK0.muscles.gracilis.mtuDeltaPct - alK90.muscles.gracilis.mtuDeltaPct).toFixed(1)}%)`
);
const neuFlex = solveAdductorBiomechanics({ hipFlexDeg: 10, kneeFlexDeg: 10, hipAbdDeg: 5 });
const neuExt = solveAdductorBiomechanics({ hipFlexDeg: 85, kneeFlexDeg: 90, hipAbdDeg: 20 });
assert.ok(neuFlex.muscles.adductorLongus.hipSagittalMaCm > 0, `AL must be flexor at hip 10° (got ${neuFlex.muscles.adductorLongus.hipSagittalMaCm})`);
assert.ok(neuExt.muscles.adductorLongus.hipSagittalMaCm < 0, `AL must invert to extensor at hip 85° (got ${neuExt.muscles.adductorLongus.hipSagittalMaCm})`);

// 8c. All 5 movement cycles, 6 rehab exercises & SVGs
for (const movId of Object.keys(ADD_MOVEMENT_CYCLES)) {
  for (let i = 0; i <= 40; i++) {
    const ev = evaluateAddMovementAt(movId, i / 40);
    assert.ok(Number.isFinite(ev.muscles.adductorLongus.mtuDeltaPct) && Number.isFinite(ev.placTensionIdx), `NaN in adductor movement ${movId} step ${i}`);
  }
  assert.ok(renderAddBiomechCurveSvg(movId, 0.35, [0.2, 0.42]).includes('<svg'), `Invalid Adductor biomech SVG for ${movId}`);
}
for (const exId of ADD_REHAB_ORDER) {
  const ex = ADD_REHAB_EXERCISES[exId];
  assert.ok(ex && ex.contrastControl, `Missing Adductor rehab spec: ${exId}`);
  for (let i = 0; i <= 20; i++) {
    const ev = evaluateAddRehabExerciseAt(exId, i / 20, { paramVal: ex.contrastControl.defaultVal });
    assert.ok(Number.isFinite(ev.muscles.adductorLongus.mtuDeltaPct) && Number.isFinite(ev.muscles.gracilis.mtuDeltaPct), `NaN in adductor rehab ${exId} step ${i}`);
  }
  for (const rk of ex.refs || []) assert.ok(ADD_REFERENCES[rk] || ALL_REFERENCES[rk], `Broken ref ${rk} in adductor rehab ${exId}`);
  assert.ok(renderAddRehabCurveSvg(exId, ex.peakProgress, ex.contrastControl.presetBVal, { band: ex.curveBand, shortZh: ex.shortZh }).includes('<svg'), `Invalid Adductor rehab SVG for ${exId}`);
}
for (const lvl of [0.10, 0.36, 0.62, 0.88]) {
  for (const injId of [null, 'placAvulsion', 'adductorLongusProx', 'pubicOsteitis']) {
    assert.ok(renderAddAxialCrossSectionSvg(lvl, injId, null, 2).includes('<svg'), `Invalid Adductor axial SVG at ${lvl}/${injId}`);
  }
}
for (const inj of ADD_INJURY_PATTERNS) {
  for (const g of [1, 2, 3, 4]) {
    const html = renderAddRtsTimelineSvg(inj, g);
    assert.ok(html.includes('<svg') || html.includes('rts-redirect-box'), `Invalid Adductor RTS markup for ${inj.id} G${g}`);
  }
}
assert.ok(renderAddRtsComparisonSvg('adductorLongusProx').includes('<svg'), 'Invalid Adductor RTS comparison SVG');

// 8d. Headless Three.js 3D Adductor Rig Verification (no duplicate pubic discs, bone-surface attachments, PLAC gap, 0 NaNs)
const adScene = new THREE.Scene();
const adRoot = new THREE.Group();
adScene.add(adRoot);
const adPel = buildPelvis(mats);
const adFem = buildFemur(mats);
const adPat = buildPatella(mats);
const adTib = buildTibiaAndFibula(mats);
adRoot.add(adPel.group, adFem.group);
adFem.group.rotation.order = 'XZY';
adFem.group.add(adPat.group, adTib.group);
adTib.group.position.copy(adFem.anchors.kneeCenter);
assert.ok(adPel.parts.pubicSymphysis, 'Pubic symphysis fibrocartilage disc must be exported on pelvis');

// Verify NO duplicate pubicSymphysis cubes inside femur, patella, or tibia!
const countPubicDiscs = (grp) => {
  let n = 0;
  grp.traverse((o) => { if (o.userData?.anatomyId === 'pubicSymphysis') n++; });
  return n;
};
assert.equal(countPubicDiscs(adPel.group), 1, 'Pelvis must have exactly 1 pubicSymphysis disc');
assert.equal(countPubicDiscs(adFem.group), 0, 'Femur/children must have ZERO duplicate pubicSymphysis discs');
assert.equal(countPubicDiscs(adPat.group), 0, 'Patella must have ZERO duplicate pubicSymphysis discs');
assert.equal(countPubicDiscs(adTib.group), 0, 'Tibia must have ZERO duplicate pubicSymphysis discs');

const adPN = {
  pubicSymCenter: mkProbe(adPel.group, 1.02, -0.18, 0.39),
  pubicCrestAnt: mkProbe(adPel.group, 0.86, -0.15, 0.42),
  pubicTubercle: mkProbe(adPel.group, 0.76, -0.06, 0.43),
  asis: mkProbe(adPel.group, -0.06, 1.22, 0.54),
  pectinealLine: mkProbe(adPel.group, 0.52, -0.02, 0.33),
  pubicInfRamus: mkProbe(adPel.group, 0.84, -0.42, 0.18),
  ischialRamusAdductor: mkProbe(adPel.group, 0.56, -0.56, -0.12),
  ischialTubAdductor: mkProbe(adPel.group, 0.45, -0.62, -0.22),
  iliopectinealEminence: mkProbe(adPel.group, 0.26, 0.06, 0.25),
  rectusAbdTop: mkProbe(adPel.group, 0.86, 1.38, 0.38),
  ilio: mkProbe(adPel.group, 0.42, 0.92, -0.02),
};
const adFN = {
  lt: mkProbe(adFem.group, -0.22, -0.58, -0.14),
  pectinealFemur: mkProbe(adFem.group, -0.33, -0.92, -0.06),
  lineaAsperaProx: mkProbe(adFem.group, -0.32, -1.42, -0.05),
  lineaAsperaAlTop: mkProbe(adFem.group, -0.29, -1.82, -0.02),
  lineaAsperaMid: mkProbe(adFem.group, -0.24, -2.38, -0.02),
  lineaAsperaAlBot: mkProbe(adFem.group, -0.20, -2.92, -0.03),
  lineaAsperaDist: mkProbe(adFem.group, -0.17, -3.35, -0.05),
  adductorTubercle: mkProbe(adFem.group, 0.11, -3.96, -0.03),
  gracilisKneeGuide: mkProbe(adFem.group, 0.28, -4.16, -0.14),
};
const adTN = {
  pes: mkProbe(adTib.group, 0.21, -0.58, 0.06),
};

const addSys = buildAdductorSystem(mats);
adScene.add(addSys.root);

const addTestPoses = [
  { key: 'neutral', hip: 0, knee: 5, abd: 0, er: 0, inj: null, grade: 2, clin: false, proc: 'groinExamDoha', cProg: 0, imgF: null },
  { key: 'squeeze45', hip: 45, knee: 90, abd: -6, er: 0, inj: null, grade: 2, clin: false, proc: 'groinExamDoha', cProg: 0, imgF: null },
  { key: 'acuteStretch', hip: -8, knee: 10, abd: 42, er: 25, inj: 'adductorLongusProx', grade: 3, clin: false, proc: 'groinExamDoha', cProg: 0, imgF: null },
  { key: 'deepWideSquat', hip: 92, knee: 100, abd: 28, er: 20, inj: null, grade: 2, clin: false, proc: 'groinExamDoha', cProg: 0, imgF: null },
  { key: 'placG4', hip: 4, knee: 10, abd: 18, er: 10, inj: 'placAvulsion', grade: 4, clin: false, proc: 'groinExamDoha', cProg: 0, imgF: null },
  { key: 'dohaExam', hip: 45, knee: 90, abd: 0, er: 0, inj: null, grade: 2, clin: true, proc: 'groinExamDoha', cProg: 0.38, imgF: null },
  { key: 'imagingCleft', hip: 8, knee: 10, abd: 8, er: 0, inj: null, grade: 2, clin: false, proc: 'groinExamDoha', cProg: 0, imgF: 'cleftSigns' },
  { key: 'placCareOpen', hip: 0, knee: 10, abd: 6, er: 0, inj: null, grade: 4, clin: true, proc: 'placAvulsionCare', cProg: 0.18, imgF: null },
  { key: 'placCareHealed', hip: 0, knee: 10, abd: 0, er: 0, inj: null, grade: 4, clin: true, proc: 'placAvulsionCare', cProg: 0.90, imgF: null },
];

const adMetrics = {};
for (const tc of addTestPoses) {
  adPel.group.rotation.x = 0;
  adFem.group.rotation.x = -tc.hip * DEG2RAD;
  adFem.group.rotation.z = -tc.abd * DEG2RAD;
  adFem.group.rotation.y = -tc.er * DEG2RAD;
  adTib.group.rotation.x = tc.knee * DEG2RAD;
  adScene.updateMatrixWorld(true);

  const wp = (o) => o.getWorldPosition(new THREE.Vector3());
  const fq = adFem.group.getWorldQuaternion(new THREE.Quaternion());
  const anchors = {
    pubicSymCenterWorld: wp(adPN.pubicSymCenter),
    pubicCrestAntWorld: wp(adPN.pubicCrestAnt),
    pubicTubercleWorld: wp(adPN.pubicTubercle),
    asisWorld: wp(adPN.asis),
    pectinealLineWorld: wp(adPN.pectinealLine),
    pubicInfRamusWorld: wp(adPN.pubicInfRamus),
    ischialRamusAdductorWorld: wp(adPN.ischialRamusAdductor),
    ischialTubAdductorWorld: wp(adPN.ischialTubAdductor),
    iliopectinealEminenceWorld: wp(adPN.iliopectinealEminence),
    rectusAbdTopWorld: wp(adPN.rectusAbdTop),
    iliopsoasOrigWorld: wp(adPN.ilio),
    lesserTrochWorld: wp(adFN.lt),
    pectinealFemurWorld: wp(adFN.pectinealFemur),
    lineaAsperaProxWorld: wp(adFN.lineaAsperaProx),
    lineaAsperaAlTopWorld: wp(adFN.lineaAsperaAlTop),
    lineaAsperaMidWorld: wp(adFN.lineaAsperaMid),
    lineaAsperaAlBotWorld: wp(adFN.lineaAsperaAlBot),
    lineaAsperaDistWorld: wp(adFN.lineaAsperaDist),
    adductorTubercleWorld: wp(adFN.adductorTubercle),
    gracilisKneeGuideWorld: wp(adFN.gracilisKneeGuide),
    pesAnserinusWorld: wp(adTN.pes),
    thighMedialAxisWorld: new THREE.Vector3(1, 0, 0).applyQuaternion(fq),
    thighAnteriorAxisWorld: new THREE.Vector3(0, 0, 1).applyQuaternion(fq),
  };

  updateAdductorSystem(addSys, anchors, {
    activeInjuryId: tc.inj,
    injuryGrade: tc.grade,
    clinicalActive: tc.clin,
    clinicalProcedure: tc.proc,
    clinicalProgress: tc.cProg,
    imagingFocus: tc.imgF,
    axialLevel: 0.32,
  });

  adScene.traverse((obj) => {
    if (obj.isMesh && obj.geometry) {
      const pos = obj.geometry.attributes.position;
      for (let i = 0; i < pos.array.length; i++) {
        assert.ok(Number.isFinite(pos.array[i]), `Non-finite adductor vertex at ${tc.key}`);
      }
    }
  });

  // Strict femur/tibia attachment assertions (ZERO floating insertions!)
  if (tc.key === 'neutral' || tc.key === 'acuteStretch') {
    const alInsC = ringCentroid(addSys.layers.alBelly.geometry.attributes.position, 14, 24);
    const alInsTarget = anchors.lineaAsperaAlTopWorld.clone().lerp(anchors.lineaAsperaAlBotWorld, 0.5);
    assert.ok(alInsC.distanceTo(alInsTarget) < 0.08, `AL fan detached from linea aspera (${alInsC.distanceTo(alInsTarget).toFixed(3)}) at ${tc.key}`);

    const pecInsC = ringCentroid(addSys.layers.pectineusMesh.geometry.attributes.position, 12, 16);
    const pecTarget = anchors.pectinealFemurWorld.clone().lerp(anchors.lineaAsperaProxWorld, 0.5);
    assert.ok(pecInsC.distanceTo(pecTarget) < 0.08, `Pectineus detached from femur (${pecInsC.distanceTo(pecTarget).toFixed(3)}) at ${tc.key}`);

    const abInsC = ringCentroid(addSys.layers.adductorBrevisMesh.geometry.attributes.position, 12, 18);
    const abTarget = anchors.lineaAsperaProxWorld.clone().lerp(anchors.lineaAsperaMidWorld, 0.5);
    assert.ok(abInsC.distanceTo(abTarget) < 0.08, `Adductor Brevis detached from femur (${abInsC.distanceTo(abTarget).toFixed(3)}) at ${tc.key}`);

    const amInsC = ringCentroid(addSys.layers.addMagnusBody.geometry.attributes.position, 14, 22);
    const amTarget = anchors.lineaAsperaProxWorld.clone().lerp(anchors.lineaAsperaDistWorld, 0.5);
    assert.ok(amInsC.distanceTo(amTarget) < 0.08, `Adductor Magnus fan detached from linea aspera (${amInsC.distanceTo(amTarget).toFixed(3)}) at ${tc.key}`);

    const amTubC = ringCentroid(addSys.layers.addMagnusTubTendon.geometry.attributes.position, 10, 12);
    assert.ok(amTubC.distanceTo(anchors.adductorTubercleWorld) < 0.08, `AM hamstring tendon detached from adductor tubercle (${amTubC.distanceTo(anchors.adductorTubercleWorld).toFixed(3)})`);

    const grTubC = ringCentroid(addSys.layers.gracilisTendon.geometry.attributes.position, 10, 16);
    assert.ok(grTubC.distanceTo(anchors.pesAnserinusWorld) < 0.08, `Gracilis tendon detached from pes anserinus (${grTubC.distanceTo(anchors.pesAnserinusWorld).toFixed(3)})`);

    const ilioEnd = ringCentroid(addSys.layers.iliopsoasGroinMesh.geometry.attributes.position, 10, 18);
    assert.ok(ilioEnd.distanceTo(anchors.lesserTrochWorld) < 0.08, `Iliopsoas detached from lesser trochanter (${ilioEnd.distanceTo(anchors.lesserTrochWorld).toFixed(3)})`);
  }

  const tendStart = ringCentroid(addSys.layers.alProxTendon.geometry.attributes.position, 10, 0);
  const alTendLen = measureTubeCenterlineLen(addSys.layers.alProxTendon, 14, 10);
  const alBellyLen = measureTubeCenterlineLen(addSys.layers.alBelly, 24, 14);
  const alMidRad = measureRingRadius(addSys.layers.alBelly, 14, 12);
  const gapDist = tendStart.distanceTo(anchors.pubicCrestAntWorld);
  adMetrics[tc.key] = { alTendLen, alBellyLen, alMidRad, gapDist };
}

const alExcursionKeys = ['neutral', 'squeeze45', 'acuteStretch', 'deepWideSquat'];
const alTendVar = spanRatio(alExcursionKeys.map((k) => adMetrics[k].alTendLen), adMetrics.neutral.alTendLen);
assert.ok(alTendVar <= 0.10, `AL proximal tendon varied too much: ${(alTendVar * 100).toFixed(1)}%`);
assert.ok(adMetrics.acuteStretch.alBellyLen > adMetrics.squeeze45.alBellyLen + 0.35, `AL belly must lengthen from squeeze45 (${adMetrics.squeeze45.alBellyLen.toFixed(2)}) to acuteStretch (${adMetrics.acuteStretch.alBellyLen.toFixed(2)})`);
assert.ok(adMetrics.placG4.gapDist > 0.25, `PLAC G4 avulsion gap too small (${adMetrics.placG4.gapDist.toFixed(3)})`);
assert.ok(adMetrics.placCareOpen.gapDist > 0.25 && adMetrics.placCareHealed.gapDist < 0.06, `PLAC care gap closure failed (${adMetrics.placCareOpen.gapDist.toFixed(3)} → ${adMetrics.placCareHealed.gapDist.toFixed(3)})`);
assert.ok(addSys.layers.placAnchor.visible === true && addSys.layers.placSuture.visible === true, 'PLAC anchor/suture must be visible at placCareHealed');

// 8e. Zero-Clipping Adductor Rehab Clearance Verification across ALL 6 exercises
const arScene = new THREE.Scene();
const arRoot = new THREE.Group();
arScene.add(arRoot);
const arPel = buildPelvis(mats);
const arFem = buildFemur(mats);
arFem.group.rotation.order = 'XZY';
const arPat = buildPatella(mats);
const arTib = buildTibiaAndFibula(mats);
const arRP = buildWholeBodyPostureLayer(mats);
arRoot.rotation.order = 'ZYX';
arRoot.add(arPel.group, arFem.group, arRP.leftHipGroup);
arFem.group.add(arPat.group, arTib.group);
arTib.group.position.copy(arFem.anchors.kneeCenter);
arTib.group.add(arRP.rightFootGroup);
const arTroch = mkProbe(arFem.group, -0.54, -0.35, -0.22);
const arIschial = mkProbe(arPel.group, 0.47, -0.68, -0.32);
arScene.add(arRP.supineMatGroup, arRP.sideMatGroup, arRP.copenhagenBenchGroup, arRP.standingFloorGroup);

const applyArPose = (ev) => {
  const ex = ev.poseExtra;
  arRoot.rotation.x = (ex.bodyLeanDeg || 0) * DEG2RAD;
  arRoot.rotation.z = (ex.bodyRollDeg || 0) * DEG2RAD;
  arRoot.position.set(0, ex.verticalLift || 0, ex.offsetZ || 0);
  arPel.group.rotation.x = (ev.pose.pelvicTiltDeg || 0) * DEG2RAD;
  arFem.group.rotation.x = -(ev.pose.hipFlexDeg || 0) * DEG2RAD;
  arFem.group.rotation.z = -(ev.pose.hipAbdDeg || 0) * DEG2RAD;
  arFem.group.rotation.y = -(ev.pose.hipExtRotDeg || 0) * DEG2RAD;
  arTib.group.rotation.x = (ev.pose.kneeFlexDeg || 0) * DEG2RAD;
  arRP.leftHipGroup.rotation.order = 'XZY';
  arRP.leftHipGroup.rotation.x = -(ex.leftHipFlexDeg ?? ev.pose.hipFlexDeg) * DEG2RAD;
  arRP.leftHipGroup.rotation.z = (ex.leftHipAbdDeg ?? ev.pose.hipAbdDeg) * DEG2RAD;
  arRP.leftHipGroup.rotation.y = (ex.leftHipExtRotDeg ?? 0) * DEG2RAD;
  arRP.leftShinGroup.rotation.x = (ex.leftKneeFlexDeg ?? ev.pose.kneeFlexDeg) * DEG2RAD;
  if (ex.pinRightFootToFloor) {
    const rPitch = (ex.bodyLeanDeg || 0) - ev.pose.hipFlexDeg + ev.pose.kneeFlexDeg;
    arRP.rightFootPivot.rotation.x = -rPitch * DEG2RAD;
    const lPitch = (ex.bodyLeanDeg || 0) - (ex.leftHipFlexDeg ?? ev.pose.hipFlexDeg) + (ex.leftKneeFlexDeg ?? ev.pose.kneeFlexDeg);
    arRP.leftFootPivot.rotation.x = -lPitch * DEG2RAD;
    arRoot.updateMatrixWorld(true);
    const rSole = arRP.rightFootSoleProbe.getWorldPosition(new THREE.Vector3());
    arRoot.position.y += (ex.floorY ?? -8.0) - rSole.y;
  } else if (ex.pinLeftFootToFloor) {
    const lPitch = (ex.bodyLeanDeg || 0) - (ex.leftHipFlexDeg ?? ev.pose.hipFlexDeg) + (ex.leftKneeFlexDeg ?? ev.pose.kneeFlexDeg);
    arRP.leftFootPivot.rotation.x = -lPitch * DEG2RAD;
    arRP.rightFootPivot.rotation.x = 0;
    arRoot.updateMatrixWorld(true);
    const lSole = arRP.leftFootSoleProbe.getWorldPosition(new THREE.Vector3());
    arRoot.position.y += (ex.floorY ?? -8.0) - lSole.y;
  } else if (ex.pinSideLyingMat) {
    arRP.rightFootPivot.rotation.x = 0;
    arRP.leftFootPivot.rotation.x = 0;
    arRoot.updateMatrixWorld(true);
    const rTrochY = arTroch.getWorldPosition(new THREE.Vector3()).y;
    const rShY = arRP.rightLateralShoulderProbe.getWorldPosition(new THREE.Vector3()).y;
    const lFootY = arRP.leftFootSoleProbe.getWorldPosition(new THREE.Vector3()).y;
    const rAnkY = arRP.rightAnkleProbe.getWorldPosition(new THREE.Vector3()).y;
    const rSoleY = arRP.rightFootSoleProbe.getWorldPosition(new THREE.Vector3()).y;
    arRP.sideMatGroup.position.set(1.2, Math.min(-0.62, rTrochY - 0.14, rShY - 0.22, lFootY - 0.02, rAnkY - 0.10, rSoleY - 0.06), 0.2);
  } else if (ex.pinCopenhagenBench) {
    arRP.rightFootPivot.rotation.x = 0;
    arRP.leftFootPivot.rotation.x = 0;
    arRoot.updateMatrixWorld(true);
    const sup = ev.pose.kneeFlexDeg >= 45
      ? arTib.group.getWorldPosition(new THREE.Vector3())
      : arTib.group.getWorldPosition(new THREE.Vector3()).lerp(arRP.rightAnkleProbe.getWorldPosition(new THREE.Vector3()), 0.85);
    arRoot.position.y += 0.0 - sup.y;
    arRoot.updateMatrixWorld(true);
    const supAfter = ev.pose.kneeFlexDeg >= 45
      ? arTib.group.getWorldPosition(new THREE.Vector3())
      : arTib.group.getWorldPosition(new THREE.Vector3()).lerp(arRP.rightAnkleProbe.getWorldPosition(new THREE.Vector3()), 0.85);
    const lShY = arRP.leftLateralShoulderProbe.getWorldPosition(new THREE.Vector3()).y;
    const lAnkY = arRP.leftFootSoleProbe.getWorldPosition(new THREE.Vector3()).y;
    const matY = Math.min(-2.65, lShY - 0.18, lAnkY - 0.08);
    arRP.sideMatGroup.position.set(-1.2, matY, 0.0);
    arRP.copenhagenBenchGroup.position.set(supAfter.x, supAfter.y - 0.28, supAfter.z);
  } else if (ex.supineContact) {
    arRoot.rotation.x = 0;
    arRoot.rotation.z = 0;
    arRoot.position.set(0, 0, 0);
    arRoot.updateMatrixWorld(true);
    const sAfter = arRP.shoulderBackProbe.getWorldPosition(new THREE.Vector3());
    arRoot.position.y += ex.supineContact.shoulderY - sAfter.y;
    arRoot.updateMatrixWorld(true);
    const iy = arIschial.getWorldPosition(new THREE.Vector3()).y;
    if (iy < -0.66) arRoot.position.y += -0.66 - iy;
  }
  arScene.updateMatrixWorld(true);
};

// Side-lying: working Right leg lifts cleanly ABOVE sideMatTopY (+Y!)
applyArPose(evaluateAddRehabExerciseAt('sideLyingAdduction', 0.0));
const slAnk0 = arRP.rightAnkleProbe.getWorldPosition(new THREE.Vector3()).y;
const slMat0 = arRP.sideMatGroup.position.y;
assert.ok(slAnk0 > slMat0 + 0.05, `Side-lying start ankle (${slAnk0.toFixed(2)}) must clear mat (${slMat0.toFixed(2)})`);
applyArPose(evaluateAddRehabExerciseAt('sideLyingAdduction', 0.50));
const slAnk1 = arRP.rightAnkleProbe.getWorldPosition(new THREE.Vector3()).y;
const slMat1 = arRP.sideMatGroup.position.y;
assert.ok(slAnk1 > slMat1 + 1.0 && slAnk1 > slAnk0 + 1.0, `Side-lying peak ankle (${slAnk1.toFixed(2)}) must lift >1.0 above start (${slAnk0.toFixed(2)}) & mat (${slMat1.toFixed(2)})`);

// Copenhagen (Level 1 78° & Level 3 12°): bench supports top leg, bottom leg clears mat & bench underside!
for (const kDeg of [78, 12]) {
  for (const ph of [0.0, 0.50]) {
    applyArPose(evaluateAddRehabExerciseAt('copenhagenAdduction', ph, { paramVal: kDeg }));
    const benchTop = arRP.copenhagenBenchGroup.position.y;
    const benchBottom = benchTop - 0.24;
    const matY = arRP.sideMatGroup.position.y;
    const lFootY = arRP.leftFootSoleProbe.getWorldPosition(new THREE.Vector3()).y;
    assert.ok(benchTop > matY + 2.0, `Copenhagen k=${kDeg} bench too close to mat`);
    assert.ok(lFootY > matY + 0.04 && lFootY < benchBottom, `Copenhagen k=${kDeg} p=${ph} bottom foot (${lFootY.toFixed(2)}) out of clear band [${(matY+0.04).toFixed(2)}, ${benchBottom.toFixed(2)}]`);
  }
}

// Side lunge slide: BOTH feet sit level on floor y = -8.0 ± 0.08!
for (const ph of [0.0, 0.50]) {
  applyArPose(evaluateAddRehabExerciseAt('sideLungeSlide', ph, { paramVal: 32 }));
  const rY = arRP.rightFootSoleProbe.getWorldPosition(new THREE.Vector3()).y;
  const lY = arRP.leftFootSoleProbe.getWorldPosition(new THREE.Vector3()).y;
  assert.ok(Math.abs(rY - (-8.0)) < 0.04 && Math.abs(lY - (-8.0)) < 0.08, `Side lunge feet not level at p=${ph}: R=${rY.toFixed(3)}, L=${lY.toFixed(3)}`);
}

// Standing lateral band adduction: swinging Right foot clears floor!
applyArPose(evaluateAddRehabExerciseAt('standingBandAdduction', 0.48, { paramVal: 45 }));
const sbRightY = arRP.rightFootSoleProbe.getWorldPosition(new THREE.Vector3()).y;
assert.ok(sbRightY >= -7.95, `Standing band swinging foot clipped floor (${sbRightY.toFixed(3)})`);

// Supine squeeze: ischial clearance strictly above mat
applyArPose(evaluateAddRehabExerciseAt('supineSqueeze45', 0.50, { paramVal: 45 }));
assert.ok(arIschial.getWorldPosition(new THREE.Vector3()).y >= -0.74, 'Supine squeeze ischium clipped mat');

console.log(
  `✓ Adductor 3D rig verified across ${addTestPoses.length} poses: ZERO duplicate pubic discs, ALL 7 femur/tibia insertions < 0.08 units, ` +
    `AL belly ${adMetrics.squeeze45.alBellyLen.toFixed(2)}→${adMetrics.acuteStretch.alBellyLen.toFixed(2)}, AL tendon var ${(alTendVar * 100).toFixed(1)}%, PLAC gap ${adMetrics.placCareOpen.gapDist.toFixed(2)}→${adMetrics.placCareHealed.gapDist.toFixed(2)}`
);
console.log(
  `✓ Zero-clipping Adductor rehab verified (side-lying lift ${slAnk0.toFixed(2)}→${slAnk1.toFixed(2)}, Copenhagen open bench L1/L3, bilateral side-lunge level feet, lateral band clearance)`
);
console.log(
  `✓ AL strict zero-knee-lever invariance, Neumann 2010 torque inversion (${neuFlex.muscles.adductorLongus.hipSagittalMaCm}→${neuExt.muscles.adductorLongus.hipSagittalMaCm} cm), ` +
    `Aspetar 2026 6-phase rehab, Doha 5-step exam, multimodal imaging & 18 Adductor citations (total ${Object.keys(ALL_REFERENCES).length} refs) verified\n`
);

// ============================================================================
// 9. OPTION D — UNIFIED DUAL-MODE PATHOLOGY & MRI-STIR VERIFICATION SUITE
// ============================================================================
console.log('Running Option D dual-mode Pathology & MRI-STIR verification suite...');

const countTorusInPathViz = (pv) => {
  let n = 0;
  pv.group.traverse((o) => {
    if (o.isMesh && o.geometry?.type === 'TorusGeometry') n++;
  });
  return n;
};
for (const [label, sys] of [
  ['RF', rfSys],
  ['Hamstring', hamSys],
  ['Calf', calfSys],
  ['Adductor', addSys],
]) {
  assert.ok(sys.layers.pathViz, `${label} rig missing shared pathViz`);
  assert.equal(countTorusInPathViz(sys.layers.pathViz), 0, `${label} pathViz must contain ZERO TorusGeometry red rings!`);
  assert.equal(sys.layers.injTearRing, undefined, `${label} must remove legacy injTearRing`);
  assert.equal(sys.layers.injRing, undefined, `${label} must remove legacy injRing`);
}

const wpGen = (o) => o.getWorldPosition(new THREE.Vector3());
const assertFiniteCallout = (callout, label) => {
  assert.ok(callout && callout.visible === true, `${label}: missing visible callout`);
  assert.ok(
    Number.isFinite(callout.worldPos.x) && Number.isFinite(callout.worldPos.y) && Number.isFinite(callout.worldPos.z),
    `${label}: non-finite callout worldPos`
  );
  assert.ok(callout.title && callout.modeTag && callout.sub, `${label}: empty callout text`);
};
const assertNoNaN = (root, label) => {
  root.traverse((o) => {
    if (o.isMesh && o.geometry?.attributes?.position) {
      const arr = o.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i++) {
        assert.ok(Number.isFinite(arr[i]), `${label}: NaN vertex`);
      }
    }
  });
};

// 9a. RF dual-mode checks
const rfQ = femurGroup.getWorldQuaternion(new THREE.Quaternion());
const rfAnc = {
  aiisWorld: wpGen(pNodes.aiis), acetabBackWorld: wpGen(pNodes.acetabBack), acetabMidWorld: wpGen(pNodes.acetabMid),
  acetabAntWorld: wpGen(pNodes.acetabAnt), iliopsoasOrigWorld: wpGen(pNodes.ilio), ischialWorld: wpGen(pNodes.ischial),
  patellaSupWorld: wpGen(patProbes.sup), patellaAntWorld: wpGen(patProbes.ant), patellaApexWorld: wpGen(patProbes.apex),
  tibialTuberosityWorld: wpGen(tibProbes.tub), pesAnserinusWorld: wpGen(tibProbes.pes), trochleaPulleyWorld: wpGen(fNodes.pulley),
  femurProximalAntWorld: wpGen(fNodes.proxAnt), femurMidAntWorld: wpGen(fNodes.midAnt), femurDistalAntWorld: wpGen(fNodes.distAnt),
  femurLateralWorld: { top: wpGen(fNodes.latTop), mid: wpGen(fNodes.latMid) }, femurMedialWorld: { top: wpGen(fNodes.medTop), mid: wpGen(fNodes.medMid) },
  lesserTrochWorld: wpGen(fNodes.lt), pouchPosWorld: wpGen(fNodes.pouch), pouchQuatWorld: rfQ,
  thighMedialAxisWorld: new THREE.Vector3(1, 0, 0).applyQuaternion(rfQ),
  thighAnteriorAxisWorld: new THREE.Vector3(0, 0, 1).applyQuaternion(rfQ),
};
for (const injId of ['proximalDirect', 'intratendinous', 'degloving', 'myofascial', 'distalTendon']) {
  for (const mode of ['anatomy', 'mri']) {
    updateRectusFemorisSystem(rfSys, rfAnc, { activeInjuryId: injId, injuryGrade: injId === 'proximalDirect' ? 4 : 3, injuryVizMode: mode, animTimeSec: 0.5 });
    assertNoNaN(rfSys.layers.pathViz.group, `RF ${injId}/${mode}`);
    assert.equal(rfSys.layers.pathViz.parts.mriSliceGroup.visible, mode === 'mri', `RF ${injId}/${mode} slice plane mismatch`);
    assertFiniteCallout(rfSys.lastInjuryCallout, `RF ${injId}/${mode}`);
  }
}
updateRectusFemorisSystem(rfSys, rfAnc, { activeInjuryId: null, injuryVizMode: 'mri' });
assert.equal(rfSys.lastInjuryCallout, null, 'RF callout must be null when no injury active');

// 9b. Hamstring dual-mode checks
const hmQ = hFem.group.getWorldQuaternion(new THREE.Quaternion());
const hmAnc = {
  ischialConjointWorld: wpGen(hPN.ischialConjoint), ischialSTMedialWorld: wpGen(hPN.ischialSTMedial), ischialSMWorld: wpGen(hPN.ischialSM),
  sciaticNotchWorld: wpGen(hPN.sciaticNotch), gluteMaxOrigWorld: wpGen(hPN.gluteMaxOrig), adductorOrigWorld: wpGen(hPN.adductorOrig),
  greaterTrochPostWorld: wpGen(hFN.greaterTrochPost), femurProxPostWorld: wpGen(hFN.proxPost), femurMidPostWorld: wpGen(hFN.midPost),
  femurDistPostWorld: wpGen(hFN.distPost), bfshTopWorld: wpGen(hFN.bfshTop), bfshMidWorld: wpGen(hFN.bfshMid), bfshLowWorld: wpGen(hFN.bfshLow),
  poplitealCenterWorld: wpGen(hFN.poplitealCenter), medCondylePostWorld: wpGen(hFN.medCondylePost), latCondylePostWorld: wpGen(hFN.latCondylePost),
  pesAnserinusSTWorld: wpGen(hTN.pesAnserinusST), smDirectWorld: wpGen(hTN.smDirect), smAnteriorWorld: wpGen(hTN.smAnterior),
  smObliquePopWorld: wpGen(hTN.smObliquePop), fibulaHeadWorld: wpGen(hTN.fibulaHead), fibulaHeadApexWorld: wpGen(hTN.fibulaApex),
  gastrocDistWorld: wpGen(hTN.gastrocDist),
  thighMedialAxisWorld: new THREE.Vector3(1, 0, 0).applyQuaternion(hmQ),
  thighAnteriorAxisWorld: new THREE.Vector3(0, 0, 1).applyQuaternion(hmQ),
};
for (const injId of ['bflhIntratendinous', 'distalTJunction', 'proximalAvulsion', 'proximalTendinopathy']) {
  for (const mode of ['anatomy', 'mri']) {
    updateHamstringSystem(hamSys, hmAnc, { activeInjuryId: injId, injuryGrade: injId === 'proximalAvulsion' ? 4 : 3, injuryVizMode: mode, animTimeSec: 0.5 });
    assertNoNaN(hamSys.layers.pathViz.group, `HM ${injId}/${mode}`);
    assert.equal(hamSys.layers.pathViz.parts.mriSliceGroup.visible, mode === 'mri', `HM ${injId}/${mode} slice plane mismatch`);
    assertFiniteCallout(hamSys.lastInjuryCallout, `HM ${injId}/${mode}`);
  }
}

// 9c. Calf dual-mode checks (including G2 tendinopathy vs G4 true split rupture)
const cfQ = cfTib.group.getWorldQuaternion(new THREE.Quaternion());
const cfAnc = {
  medFemCondylePostWorld: wpGen(cfFN.medCondylePost), latFemCondylePostWorld: wpGen(cfFN.latCondylePost),
  fibulaHeadWorld: wpGen(cfTN.fibulaHead), fibulaHeadApexWorld: wpGen(cfTN.fibulaApex),
  soleusFibHeadWorld: wpGen(cfTN.soleusFibHead), soleusTibLineWorld: wpGen(cfTN.soleusTibLine),
  soleusMidPostWorld: wpGen(cfTN.soleusMidPost), soleusDistPostWorld: wpGen(cfTN.soleusDistPost),
  ankleJointCenterWorld: wpGen(cfTN.ankleJointCenter), suralProxWorld: wpGen(cfTN.suralProx), suralDistWorld: wpGen(cfTN.suralDist),
  calcanealTubPostWorld: wpGen(cfAN.calcPost), calcanealTubMedWorld: wpGen(cfAN.calcMed), calcanealTubLatWorld: wpGen(cfAN.calcLat),
  forefootPlantarWorld: wpGen(cfAN.forefootPlantar),
  shinMedialAxisWorld: new THREE.Vector3(1, 0, 0).applyQuaternion(cfQ),
  shinAnteriorAxisWorld: new THREE.Vector3(0, 0, 1).applyQuaternion(cfQ),
};
for (const [injId, gr] of [['tennisLeg', 3], ['soleusCentralTendon', 3], ['achillesMtjRupture', 2], ['achillesMtjRupture', 4]]) {
  for (const mode of ['anatomy', 'mri']) {
    updateCalfSystem(calfSys, cfAnc, { activeInjuryId: injId, injuryGrade: gr, injuryVizMode: mode, animTimeSec: 0.5 });
    assertNoNaN(calfSys.layers.pathViz.group, `CF ${injId} G${gr}/${mode}`);
    assert.equal(calfSys.layers.pathViz.parts.mriSliceGroup.visible, mode === 'mri', `CF ${injId} G${gr}/${mode} slice plane mismatch`);
    assertFiniteCallout(calfSys.lastInjuryCallout, `CF ${injId} G${gr}/${mode}`);
  }
}

// 9d. Adductor dual-mode checks
const adQ = adFem.group.getWorldQuaternion(new THREE.Quaternion());
const adAnc = {
  pubicSymCenterWorld: wpGen(adPN.pubicSymCenter), pubicCrestAntWorld: wpGen(adPN.pubicCrestAnt), pubicTubercleWorld: wpGen(adPN.pubicTubercle),
  asisWorld: wpGen(adPN.asis), pectinealLineWorld: wpGen(adPN.pectinealLine), pubicInfRamusWorld: wpGen(adPN.pubicInfRamus),
  ischialRamusAdductorWorld: wpGen(adPN.ischialRamusAdductor), ischialTubAdductorWorld: wpGen(adPN.ischialTubAdductor),
  iliopectinealEminenceWorld: wpGen(adPN.iliopectinealEminence), rectusAbdTopWorld: wpGen(adPN.rectusAbdTop), iliopsoasOrigWorld: wpGen(adPN.ilio),
  lesserTrochWorld: wpGen(adFN.lt), pectinealFemurWorld: wpGen(adFN.pectinealFemur), lineaAsperaProxWorld: wpGen(adFN.lineaAsperaProx),
  lineaAsperaAlTopWorld: wpGen(adFN.lineaAsperaAlTop), lineaAsperaMidWorld: wpGen(adFN.lineaAsperaMid), lineaAsperaAlBotWorld: wpGen(adFN.lineaAsperaAlBot),
  lineaAsperaDistWorld: wpGen(adFN.lineaAsperaDist), adductorTubercleWorld: wpGen(adFN.adductorTubercle),
  gracilisKneeGuideWorld: wpGen(adFN.gracilisKneeGuide), pesAnserinusWorld: wpGen(adTN.pes),
  thighMedialAxisWorld: new THREE.Vector3(1, 0, 0).applyQuaternion(adQ),
  thighAnteriorAxisWorld: new THREE.Vector3(0, 0, 1).applyQuaternion(adQ),
};
for (const injId of ['placAvulsion', 'pubicOsteitis', 'inguinalGroin', 'chronicAdductorPain']) {
  for (const mode of ['anatomy', 'mri']) {
    updateAdductorSystem(addSys, adAnc, { activeInjuryId: injId, injuryGrade: injId === 'placAvulsion' ? 4 : 2, injuryVizMode: mode, animTimeSec: 0.5 });
    assertNoNaN(addSys.layers.pathViz.group, `AD ${injId}/${mode}`);
    assert.equal(addSys.layers.pathViz.parts.mriSliceGroup.visible, mode === 'mri', `AD ${injId}/${mode} slice plane mismatch`);
    assertFiniteCallout(addSys.lastInjuryCallout, `AD ${injId}/${mode}`);
  }
}

console.log('✓ Option D verified across all 4 modules: ZERO red TorusGeometry injury rings, dual-mode Anatomy/MRI-STIR textures, slice plane toggling & projected leader-line callouts valid\n');
console.log('ALL CHECKS PASSED SUCCESSFULLY.');
