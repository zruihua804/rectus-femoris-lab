/**
 * modules/adductor/addRig.js
 * Independent anterior/medial-thigh & groin 3D anatomical rig plugin for LowerLimbViewer:
 *   - Adductor Longus (constant-length proximal tendon + contractile fan belly)
 *   - PLAC Complex (Pyramidalis - Anterior Pubic Ligament - AL continuity + Distal Rectus Abdominis)
 *   - Deep Adductors: Pectineus, Adductor Brevis, Adductor Magnus (Adductor + Hamstring portions)
 *   - Biarticular Gracilis (pubic ramus -> pes anserinus)
 *   - Differential Groin Structures: Inguinal Ligament/Canal, Iliopsoas, Hip Joint Capsule (FAI zone)
 *   - 7 injury overlays + real PLAC avulsion split gap & hematoma (`placAvulsion` G3/G4 & `placAvulsionCare`)
 *   - 4-step Doha bedside exam markers & synchronized axial cross-section ring
 */
import * as THREE from 'three';
import {
  clamp,
  computeCurveFramesArc,
  createGridBufferGeometry,
  frameAtArc,
  lerp,
  tagAnatomy,
  updateTubeFromCurve,
} from '../../core/math.js';

export const ADD_CAMERA_PRESETS = {
  anteriorOblique: { pos: [4.6, -1.3, 6.2], target: [0.42, -1.65, 0.20] },
  anterior: { pos: [0.45, -1.6, 7.6], target: [0.42, -1.65, 0.20] },
  medial: { pos: [7.2, -1.7, 0.8], target: [0.35, -1.7, 0.15] },
  pubicClose: { pos: [2.4, -0.35, 3.3], target: [0.78, -0.30, 0.36] },
  superiorPelvic: { pos: [2.8, 3.6, 5.2], target: [0.55, 0.25, 0.25] },
  rehabSqueeze: { pos: [12.8, 4.6, 8.6], target: [0.65, 0.2, 0.8] },
  rehabSide: { pos: [-0.8, 5.2, 16.8], target: [-1.1, -0.35, -1.2] },
  rehabStanding: { pos: [6.8, -2.5, 11.4], target: [0.6, -3.5, 0.3] },
};

export const ADD_VISUAL_PRESETS = {
  fullAnatomy: {
    labelZh: '全层实体解剖',
    alOpacity: 0.92,
    deepOpacity: 0.88,
    layers: { bones: true, adductorLongus: true, plac: true, deepAdductors: true, gracilis: true, groinDiff: true },
  },
  xrayDeepAdductors: {
    labelZh: '透视深层内收与 PLAC',
    alOpacity: 0.32,
    deepOpacity: 0.42,
    layers: { bones: true, adductorLongus: true, plac: true, deepAdductors: true, gracilis: true, groinDiff: true },
  },
  placFocus: {
    labelZh: '聚焦耻骨前 PLAC 复合体',
    alOpacity: 0.55,
    deepOpacity: 0.18,
    layers: { bones: true, adductorLongus: true, plac: true, deepAdductors: false, gracilis: false, groinDiff: true },
  },
  dohaMap: {
    labelZh: 'Doha 鉴别定位图谱',
    alOpacity: 0.45,
    deepOpacity: 0.25,
    layers: { bones: true, adductorLongus: true, plac: true, deepAdductors: true, gracilis: true, groinDiff: true },
  },
};

function mkCurve(pts) {
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
}

function ptAtArc(curve, s, totalLen) {
  return curve.getPointAt(clamp(s / Math.max(0.001, totalLen), 0, 1));
}

function updateEllipticalBelly(mesh, curve, s0, s1, totalLen, segU, segV, axisRef, rxFn, rzFn) {
  const frames = computeCurveFramesArc(curve, s0, s1, totalLen, segU, axisRef);
  const pos = mesh.geometry.attributes.position;
  for (let i = 0; i <= segU; i++) {
    const f = frames[i];
    const t = i / segU;
    const rx = Math.max(0.025, rxFn(t));
    const rz = Math.max(0.025, rzFn(t));
    for (let j = 0; j < segV; j++) {
      const ang = (j / segV) * Math.PI * 2;
      pos.setXYZ(
        i * segV + j,
        f.pt.x + f.medial.x * Math.cos(ang) * rx + f.anterior.x * Math.sin(ang) * rz,
        f.pt.y + f.medial.y * Math.cos(ang) * rx + f.anterior.y * Math.sin(ang) * rz,
        f.pt.z + f.medial.z * Math.cos(ang) * rx + f.anterior.z * Math.sin(ang) * rz
      );
    }
  }
  pos.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

export function buildAdductorSystem(mats) {
  const root = new THREE.Group();

  // 1. Adductor Longus (Constant-length proximal tendon + fan belly)
  const alGroup = new THREE.Group();
  const alProxTendon = new THREE.Mesh(createGridBufferGeometry(14, 10, true), mats.tendonBright.clone());
  tagAnatomy(alProxTendon, 'adductorLongusTendon');
  const alBelly = new THREE.Mesh(createGridBufferGeometry(24, 14, true), mats.addLongusMuscle.clone());
  tagAnatomy(alBelly, 'adductorLongus');
  alGroup.add(alProxTendon, alBelly);
  root.add(alGroup);

  // 2. PLAC Complex & Distal Rectus Abdominis
  const placGroup = new THREE.Group();
  const placPlate = new THREE.Mesh(createGridBufferGeometry(14, 10, true), mats.placAponeurosis.clone());
  tagAnatomy(placPlate, 'placComplex');
  const rectusAbdDistal = new THREE.Mesh(createGridBufferGeometry(16, 10, true), mats.addLongusMuscle.clone());
  tagAnatomy(rectusAbdDistal, 'rectusAbdominisDistal');
  placGroup.add(placPlate, rectusAbdDistal);
  root.add(placGroup);

  // 3. Deep Adductors (Pectineus, Adductor Brevis, Adductor Magnus Adductor & Hamstring portions)
  const deepGroup = new THREE.Group();
  const pectineusMesh = new THREE.Mesh(createGridBufferGeometry(16, 10, true), mats.addDeepMuscle.clone());
  tagAnatomy(pectineusMesh, 'pectineus');
  const adductorBrevisMesh = new THREE.Mesh(createGridBufferGeometry(18, 12, true), mats.addDeepMuscle.clone());
  tagAnatomy(adductorBrevisMesh, 'adductorBrevis');
  const addMagnusBody = new THREE.Mesh(createGridBufferGeometry(22, 14, true), mats.addMagnusMuscle.clone());
  tagAnatomy(addMagnusBody, 'adductorMagnus');
  const addMagnusHam = new THREE.Mesh(createGridBufferGeometry(22, 12, true), mats.addMagnusMuscle.clone());
  tagAnatomy(addMagnusHam, 'adductorMagnus');
  deepGroup.add(pectineusMesh, adductorBrevisMesh, addMagnusBody, addMagnusHam);
  root.add(deepGroup);

  // 4. Biarticular Gracilis
  const gracGroup = new THREE.Group();
  const gracilisMesh = new THREE.Mesh(createGridBufferGeometry(26, 10, true), mats.addGracilisMuscle.clone());
  tagAnatomy(gracilisMesh, 'gracilis');
  gracGroup.add(gracilisMesh);
  root.add(gracGroup);

  // 5. Differential Groin Entities (Inguinal Ligament, Iliopsoas, Hip Capsule FAI zone)
  const groinDiffGroup = new THREE.Group();
  const inguinalLigMesh = new THREE.Mesh(createGridBufferGeometry(18, 8, true), mats.inguinalLigMat.clone());
  tagAnatomy(inguinalLigMesh, 'inguinalCanal');
  const iliopsoasGroinMesh = new THREE.Mesh(createGridBufferGeometry(18, 10, true), mats.synergistIliopsoas.clone());
  tagAnatomy(iliopsoasGroinMesh, 'iliopsoasGroin');
  const hipCapsuleRing = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), mats.suprapatellarPouch.clone());
  tagAnatomy(hipCapsuleRing, 'hipJointCapsule');
  groinDiffGroup.add(inguinalLigMesh, iliopsoasGroinMesh, hipCapsuleRing);
  root.add(groinDiffGroup);

  // 6. Injury Overlays & Real PLAC Avulsion Hematoma/Gap
  const injuryGroup = new THREE.Group();
  injuryGroup.visible = false;
  const injRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.036, 12, 26), mats.injuryTear.clone());
  const injHematoma = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), mats.injuryTear.clone());
  injuryGroup.add(injRing, injHematoma);
  root.add(injuryGroup);

  // 7. Clinical / Surgical Indicators (Doha 4-step highlight / PLAC anchor option)
  const clinicalGroup = new THREE.Group();
  clinicalGroup.visible = false;
  const dohaBeacon = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 12, 28), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 }));
  const placAnchor = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.22, 10), mats.sutureAnchor.clone());
  const placSuture = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 8), mats.aclStrip.clone());
  clinicalGroup.add(dohaBeacon, placAnchor, placSuture);
  root.add(clinicalGroup);

  // 8. Axial Cross-Section Ring
  const axialRingGroup = new THREE.Group();
  const axialDisc = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.56, 32), mats.axialRing);
  axialDisc.rotation.x = Math.PI / 2;
  const axialRim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.014, 8, 32), mats.axialRingEdge);
  axialRim.rotation.x = Math.PI / 2;
  axialRingGroup.add(axialDisc, axialRim);
  root.add(axialRingGroup);

  return {
    root,
    layers: {
      alGroup,
      alProxTendon,
      alBelly,
      placGroup,
      placPlate,
      rectusAbdDistal,
      deepGroup,
      pectineusMesh,
      adductorBrevisMesh,
      addMagnusBody,
      addMagnusHam,
      gracGroup,
      gracilisMesh,
      groinDiffGroup,
      inguinalLigMesh,
      iliopsoasGroinMesh,
      hipCapsuleRing,
      injuryGroup,
      injRing,
      injHematoma,
      clinicalGroup,
      dohaBeacon,
      placAnchor,
      placSuture,
      axialRingGroup,
    },
  };
}

export function updateAdductorSystem(rig, anchors, state = {}) {
  const { layers } = rig;
  const {
    pubicSymCenterWorld,
    pubicCrestAntWorld,
    pubicTubercleWorld,
    asisWorld,
    pectinealLineWorld,
    pubicInfRamusWorld,
    ischialRamusAdductorWorld,
    rectusAbdTopWorld,
    iliopsoasOrigWorld,
    lesserTrochWorld,
    pectinealFemurWorld,
    lineaAsperaProxWorld,
    lineaAsperaMidWorld,
    lineaAsperaDistWorld,
    adductorTubercleWorld,
    pesAnserinusWorld,
    thighMedialAxisWorld,
    thighAnteriorAxisWorld,
  } = anchors;

  const medAxis = thighMedialAxisWorld.clone().normalize();
  const antAxis = thighAnteriorAxisWorld.clone().normalize();

  const {
    activeInjuryId = null,
    injuryGrade = 2,
    clinicalActive = false,
    clinicalProcedure = 'groinExamDoha',
    clinicalProgress = 0.12,
    axialLevel = 0.32,
  } = state;

  // Real PLAC Avulsion Gap Displacement!
  const isPlacCare = clinicalActive && clinicalProcedure === 'placAvulsionCare';
  const isPlacRupture = !clinicalActive && activeInjuryId === 'placAvulsion' && injuryGrade >= 3;
  let placGap = 0;
  if (isPlacRupture) {
    placGap = injuryGrade === 4 ? 0.36 : 0.22;
  } else if (isPlacCare) {
    if (clinicalProgress < 0.35) placGap = 0.34;
    else if (clinicalProgress < 0.85) placGap = lerp(0.34, 0.04, (clinicalProgress - 0.35) / 0.50);
    else placGap = 0.02;
  }

  // --- 1. Adductor Longus (Constant-length proximal tendon + contractile belly) ---
  const alOrigBase = pubicCrestAntWorld.clone().addScaledVector(antAxis, 0.03);
  const alIns = lineaAsperaMidWorld.clone().addScaledVector(medAxis, 0.06).addScaledVector(antAxis, 0.04);
  const alCurveFull = mkCurve([alOrigBase, alOrigBase.clone().lerp(alIns, 0.45).addScaledVector(antAxis, 0.11).addScaledVector(medAxis, 0.04), alIns]);
  const L_alTot = alCurveFull.getLength();
  const L_AL_TENDON = 0.52;
  const sTendStart = Math.min(L_alTot * 0.22, placGap);
  const sTendEnd = Math.min(L_alTot * 0.55, sTendStart + L_AL_TENDON);

  updateTubeFromCurve(
    layers.alProxTendon,
    mkCurve([ptAtArc(alCurveFull, sTendStart, L_alTot), ptAtArc(alCurveFull, (sTendStart + sTendEnd) * 0.5, L_alTot), ptAtArc(alCurveFull, sTendEnd, L_alTot)]),
    14,
    10,
    (t) => ({ rx: lerp(0.068, 0.056, t), rz: lerp(0.058, 0.044, t) }),
    medAxis
  );

  const bellyLen = Math.max(0.45, L_alTot - sTendEnd);
  const alBulge = clamp(Math.pow(2.15 / Math.max(0.7, bellyLen), 0.52), 0.78, 1.44);
  updateEllipticalBelly(
    layers.alBelly,
    alCurveFull,
    sTendEnd,
    L_alTot,
    L_alTot,
    24,
    14,
    medAxis,
    (t) => (0.068 + 0.165 * Math.sin(Math.pow(t, 0.70) * Math.PI * 0.94 + 0.06)) * alBulge,
    (t) => (0.048 + 0.095 * Math.sin(Math.pow(t, 0.70) * Math.PI * 0.94 + 0.06)) * alBulge
  );

  // --- 2. PLAC Complex & Distal Rectus Abdominis ---
  const placTop = rectusAbdTopWorld.clone().lerp(pubicSymCenterWorld, 0.80).addScaledVector(antAxis, 0.08);
  const placBot = ptAtArc(alCurveFull, Math.min(0.18, sTendStart + 0.12), L_alTot).addScaledVector(antAxis, 0.03);
  updateTubeFromCurve(layers.placPlate, mkCurve([placTop, pubicCrestAntWorld.clone().addScaledVector(antAxis, 0.075), placBot]), 14, 10, (t) => ({ rx: lerp(0.16, 0.11, t), rz: 0.026 }), medAxis);

  const raCurve = mkCurve([rectusAbdTopWorld.clone().addScaledVector(antAxis, 0.05), pubicCrestAntWorld.clone().lerp(rectusAbdTopWorld, 0.48).addScaledVector(antAxis, 0.09), placTop]);
  updateTubeFromCurve(layers.rectusAbdDistal, raCurve, 16, 10, (t) => ({ rx: lerp(0.19, 0.14, t), rz: 0.042 }), medAxis);

  // --- 3. Deep Adductors ---
  const pecCurve = mkCurve([pectinealLineWorld, pectinealLineWorld.clone().lerp(pectinealFemurWorld, 0.5).addScaledVector(antAxis, 0.06), pectinealFemurWorld]);
  const L_pec = pecCurve.getLength();
  updateEllipticalBelly(
    layers.pectineusMesh,
    pecCurve,
    0,
    L_pec,
    L_pec,
    16,
    10,
    medAxis,
    (t) => 0.05 + 0.11 * Math.sin(t * Math.PI),
    (t) => 0.04 + 0.06 * Math.sin(t * Math.PI)
  );

  const abCurve = mkCurve([pubicInfRamusWorld, pubicInfRamusWorld.clone().lerp(lineaAsperaProxWorld, 0.5).addScaledVector(antAxis, 0.02), lineaAsperaProxWorld]);
  const L_ab = abCurve.getLength();
  updateEllipticalBelly(layers.adductorBrevisMesh, abCurve, 0, L_ab, L_ab, 18, 12, medAxis, (t) => 0.06 + 0.14 * Math.sin(t * Math.PI), (t) => 0.04 + 0.07 * Math.sin(t * Math.PI));

  const amAddCurve = mkCurve([pubicInfRamusWorld.clone().addScaledVector(antAxis, -0.06), pubicInfRamusWorld.clone().lerp(lineaAsperaDistWorld, 0.5).addScaledVector(antAxis, -0.08), lineaAsperaDistWorld]);
  const L_amA = amAddCurve.getLength();
  updateEllipticalBelly(layers.addMagnusBody, amAddCurve, 0, L_amA, L_amA, 22, 14, medAxis, (t) => 0.08 + 0.22 * Math.sin(t * Math.PI), (t) => 0.05 + 0.11 * Math.sin(t * Math.PI));

  const amHamCurve = mkCurve([ischialRamusAdductorWorld, ischialRamusAdductorWorld.clone().lerp(adductorTubercleWorld, 0.55).addScaledVector(medAxis, 0.05).addScaledVector(antAxis, -0.10), adductorTubercleWorld]);
  const L_amH = amHamCurve.getLength();
  updateEllipticalBelly(layers.addMagnusHam, amHamCurve, 0, L_amH, L_amH, 22, 12, medAxis, (t) => 0.07 + 0.16 * Math.sin(Math.pow(t, 0.72) * Math.PI), (t) => 0.05 + 0.10 * Math.sin(Math.pow(t, 0.72) * Math.PI));

  // --- 4. Biarticular Gracilis (medial-most slender strap -> pes anserinus) ---
  const grTop = pubicInfRamusWorld.clone().addScaledVector(medAxis, 0.06).addScaledVector(antAxis, 0.04);
  const grMid = lineaAsperaMidWorld.clone().addScaledVector(medAxis, 0.34).addScaledVector(antAxis, 0.05);
  const grCurve = mkCurve([grTop, grMid, pesAnserinusWorld]);
  const L_gr = grCurve.getLength();
  updateEllipticalBelly(layers.gracilisMesh, grCurve, 0, L_gr, L_gr, 26, 10, medAxis, (t) => 0.032 + 0.072 * Math.sin(Math.pow(t, 0.6) * Math.PI * 0.90), (t) => 0.025 + 0.042 * Math.sin(Math.pow(t, 0.6) * Math.PI * 0.90));

  // --- 5. Differential Groin Structures ---
  updateTubeFromCurve(layers.inguinalLigMesh, mkCurve([asisWorld, asisWorld.clone().lerp(pubicTubercleWorld, 0.52).addScaledVector(antAxis, 0.06).add(new THREE.Vector3(0, -0.08, 0)), pubicTubercleWorld]), 18, 8, () => ({ rx: 0.038, rz: 0.026 }), medAxis);
  const ilioCurve = mkCurve([iliopsoasOrigWorld, asisWorld.clone().lerp(pubicTubercleWorld, 0.45).addScaledVector(antAxis, -0.04), lesserTrochWorld]);
  updateTubeFromCurve(layers.iliopsoasGroinMesh, ilioCurve, 18, 10, (t) => ({ rx: lerp(0.11, 0.052, t), rz: lerp(0.08, 0.045, t) }), medAxis);
  layers.hipCapsuleRing.position.set(0, 0, 0);

  // --- 6. Injury Overlays (7 Groin Entities + Real PLAC Avulsion Gap!) ---
  layers.injuryGroup.visible = Boolean(activeInjuryId) && !clinicalActive;
  if (layers.injuryGroup.visible) {
    const gScale = 0.78 + injuryGrade * 0.18;
    let pInj = ptAtArc(alCurveFull, sTendEnd * 0.85, L_alTot);
    if (activeInjuryId === 'placAvulsion') pInj = alOrigBase.clone().add(new THREE.Vector3(0, -placGap * 0.5, 0.06));
    else if (activeInjuryId === 'chronicAdductorPain') pInj = ptAtArc(alCurveFull, L_AL_TENDON * 0.45, L_alTot);
    else if (activeInjuryId === 'pubicOsteitis') pInj = pubicSymCenterWorld.clone().addScaledVector(antAxis, 0.06);
    else if (activeInjuryId === 'inguinalGroin') pInj = asisWorld.clone().lerp(pubicTubercleWorld, 0.72).addScaledVector(antAxis, 0.06);
    else if (activeInjuryId === 'iliopsoasGroin') pInj = ilioCurve.getPointAt(0.50);
    else if (activeInjuryId === 'hipJointFai') pInj = new THREE.Vector3(-0.02, 0.04, 0.18);

    layers.injRing.position.copy(pInj);
    layers.injRing.scale.setScalar(gScale);
    layers.injRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), antAxis);
    layers.injHematoma.visible = isPlacRupture || (activeInjuryId === 'adductorLongusProx' && injuryGrade >= 2);
    layers.injHematoma.position.copy(pInj);
    layers.injHematoma.scale.set(0.85 * gScale, isPlacRupture ? Math.max(0.5, placGap * 2.8) : 0.65 * gScale, 0.55 * gScale);
  }

  // --- 7. Clinical / Surgical Animations ---
  layers.clinicalGroup.visible = clinicalActive;
  if (clinicalActive) {
    if (clinicalProcedure === 'groinExamDoha') {
      layers.dohaBeacon.visible = true;
      layers.placAnchor.visible = false;
      layers.placSuture.visible = false;
      let pB = pubicCrestAntWorld.clone().addScaledVector(antAxis, 0.14);
      if (clinicalProgress < 0.25) pB = ptAtArc(alCurveFull, L_alTot * 0.50, L_alTot).addScaledVector(medAxis, 0.12);
      else if (clinicalProgress < 0.50) pB = pubicSymCenterWorld.clone().addScaledVector(antAxis, 0.12);
      else if (clinicalProgress < 0.75) pB = ilioCurve.getPointAt(0.48).addScaledVector(antAxis, 0.12);
      else pB = new THREE.Vector3(0, 0.05, 0.36);
      layers.dohaBeacon.position.copy(pB);
      layers.dohaBeacon.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), antAxis);
    } else {
      layers.dohaBeacon.visible = false;
      layers.placAnchor.visible = clinicalProgress >= 0.35;
      layers.placSuture.visible = clinicalProgress >= 0.42;
      layers.placAnchor.position.copy(alOrigBase);
      layers.placAnchor.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), antAxis.clone().negate());
      const sPt = ptAtArc(alCurveFull, sTendStart, L_alTot);
      layers.placSuture.position.copy(alOrigBase.clone().lerp(sPt, 0.5));
      layers.placSuture.scale.set(1, clamp(placGap / 0.30, 0.25, 1.0), 1);
    }
  }

  // --- 8. Axial Ring ---
  const sAx = clamp(lerp(0.10, L_alTot - 0.15, axialLevel), 0.10, L_alTot - 0.15);
  const fAx = frameAtArc(alCurveFull, sAx, L_alTot, medAxis);
  layers.axialRingGroup.position.copy(fAx.pt).addScaledVector(medAxis, -0.04);
  layers.axialRingGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fAx.tangent.clone().negate());
}

export function setAddMuscleOpacity(viewer, alOp, deepOp) {
  const L = viewer.activeRig?.layers;
  if (!L) return;
  if (alOp !== undefined) {
    const o = clamp(Number(alOp), 0, 1);
    viewer.setModuleState({ alOpacity: o });
    [L.alBelly, L.rectusAbdDistal].forEach((m) => {
      m.material.opacity = o;
      m.material.transparent = o < 0.99;
      m.material.depthWrite = o > 0.80;
      m.visible = o > 0.02;
    });
  }
  if (deepOp !== undefined) {
    const o = clamp(Number(deepOp), 0, 1);
    viewer.setModuleState({ deepOpacity: o });
    [L.pectineusMesh, L.adductorBrevisMesh, L.addMagnusBody, L.addMagnusHam, L.gracilisMesh].forEach((m) => {
      m.material.opacity = o;
      m.material.transparent = o < 0.99;
      m.material.depthWrite = o > 0.80;
      m.visible = o > 0.02;
    });
  }
}

export function createAdductorRigPlugin() {
  return {
    id: 'adductor',
    showAnkleSkeleton: false,
    cameraPresets: ADD_CAMERA_PRESETS,
    visualPresets: ADD_VISUAL_PRESETS,
    defaultCameraPreset: 'anteriorOblique',
    defaultVisualPreset: 'xrayDeepAdductors',
    defaultLayers: {
      adductorLongus: true,
      plac: true,
      deepAdductors: true,
      gracilis: true,
      groinDiff: true,
      axialRing: true,
    },
    defaultModuleState: {
      alOpacity: 0.32,
      deepOpacity: 0.42,
      activeInjuryId: null,
      injuryGrade: 2,
      clinicalActive: false,
      clinicalProcedure: 'groinExamDoha',
      clinicalProgress: 0.12,
      axialLevel: 0.32,
    },
    build: buildAdductorSystem,
    update: updateAdductorSystem,
    registerStructures(rig, reg) {
      const L = rig.layers;
      reg('adductorLongus', [L.alBelly], [L.alBelly.material]);
      reg('adductorLongusTendon', [L.alProxTendon], [L.alProxTendon.material]);
      reg('placComplex', [L.placPlate], [L.placPlate.material]);
      reg('rectusAbdominisDistal', [L.rectusAbdDistal], [L.rectusAbdDistal.material]);
      reg('pectineus', [L.pectineusMesh], [L.pectineusMesh.material]);
      reg('adductorBrevis', [L.adductorBrevisMesh], [L.adductorBrevisMesh.material]);
      reg('adductorMagnus', [L.addMagnusBody, L.addMagnusHam], [L.addMagnusBody.material, L.addMagnusHam.material]);
      reg('gracilis', [L.gracilisMesh], [L.gracilisMesh.material]);
      reg('inguinalCanal', [L.inguinalLigMesh], [L.inguinalLigMesh.material]);
      reg('iliopsoasGroin', [L.iliopsoasGroinMesh], [L.iliopsoasGroinMesh.material]);
      reg('hipJointCapsule', [L.hipCapsuleRing], [L.hipCapsuleRing.material]);
    },
    applyVisualPresetExtras(viewer, preset) {
      setAddMuscleOpacity(viewer, preset.alOpacity, preset.deepOpacity);
    },
    setLayerVisibility(viewer, key, vis) {
      const L = viewer.activeRig?.layers;
      if (!L) return false;
      if (key === 'adductorLongus') { L.alGroup.visible = vis; return true; }
      if (key === 'plac') { L.placGroup.visible = vis; return true; }
      if (key === 'deepAdductors') { L.deepGroup.visible = vis; return true; }
      if (key === 'gracilis') { L.gracGroup.visible = vis; return true; }
      if (key === 'groinDiff') { L.groinDiffGroup.visible = vis; return true; }
      if (key === 'axialRing') { L.axialRingGroup.visible = vis; return true; }
      return false;
    },
    needsContinuousSync(viewer) {
      const ms = viewer.state.moduleState;
      return Boolean(ms.activeInjuryId || ms.clinicalActive);
    },
  };
}
