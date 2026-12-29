/**
 * modules/adductor/addRig.js
 * Anatomically faithful anterior/medial-thigh & groin 3D rig plugin for LowerLimbViewer:
 *   - Fan-shaped sheet muscles tapering directly INTO femur linea aspera cortex (zero floating gaps)
 *   - Adductor Longus (constant-length proximal tendon + volume-conserving contractile fan belly)
 *   - Authentic PLAC Complex (Pyramidalis + Anterior Pubic Ligament + AL continuity, Inferior Pubic Ligament, Distal Rectus Abdominis)
 *   - Pectineus, Adductor Brevis, Adductor Magnus (Adductor fan + Hamstring cord -> Adductor Tubercle)
 *   - Biarticular Gracilis (medial strap + behind medial condyle -> crisp white distal tendon -> pes anserinus)
 *   - Differential Groin Layer (Inguinal Ligament, Iliopsoas over iliopectineal eminence -> lesser trochanter, Hip Capsule FAI zone)
 *   - 7 injury overlays + real PLAC avulsion split gap & hematoma (`placAvulsion` G3/G4 & `placAvulsionCare`)
 *   - Clinical 5-step Doha exam beacons, 4 multimodal imaging focus targets & synchronized axial cross-section ring
 */
import * as THREE from 'three';
import {
  clamp,
  createGridBufferGeometry,
  frameAtArc,
  lerp,
  tagAnatomy,
  updateTubeFromCurve,
} from '../../core/math.js';
import { buildPathologyRig, updatePathologyRig } from '../../core/pathologyViz.js';

export const ADD_CAMERA_PRESETS = {
  anteriorOblique: { pos: [4.6, -1.3, 6.2], target: [0.42, -1.65, 0.20] },
  anterior: { pos: [0.45, -1.6, 7.6], target: [0.42, -1.65, 0.20] },
  medial: { pos: [7.2, -1.7, 0.8], target: [0.35, -1.7, 0.15] },
  posterior: { pos: [-1.4, -1.8, -6.8], target: [0.15, -2.0, 0.05] },
  pubicClose: { pos: [2.4, -0.35, 3.3], target: [0.78, -0.30, 0.36] },
  superiorPelvic: { pos: [2.8, 3.6, 5.2], target: [0.55, 0.25, 0.25] },
  rehabSqueeze: { pos: [12.4, 4.6, 8.6], target: [0.8, 0.2, 1.0] },
  rehabSideLying: { pos: [1.0, 5.2, 18.8], target: [1.0, 0.2, 0.2] },
  rehabCopenhagen: { pos: [-1.0, 4.2, 19.2], target: [-1.0, -1.0, 0.0] },
  rehabStanding: { pos: [5.0, -2.6, 14.4], target: [0.3, -3.5, 0.2] },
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
    alOpacity: 0.36,
    deepOpacity: 0.48,
    layers: { bones: true, adductorLongus: true, plac: true, deepAdductors: true, gracilis: true, groinDiff: true },
  },
  placFocus: {
    labelZh: '聚焦耻骨前 PLAC 复合体',
    alOpacity: 0.58,
    deepOpacity: 0.18,
    layers: { bones: true, adductorLongus: true, plac: true, deepAdductors: false, gracilis: false, groinDiff: true },
  },
  dohaMap: {
    labelZh: 'Doha 鉴别定位图谱',
    alOpacity: 0.46,
    deepOpacity: 0.28,
    layers: { bones: true, adductorLongus: true, plac: true, deepAdductors: true, gracilis: true, groinDiff: true },
  },
};

function mkCurve(pts) {
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
}

function ptAtArc(curve, s, totalLen) {
  return curve.getPointAt(clamp(s / Math.max(0.001, totalLen), 0, 1));
}

/**
 * Updates a closed tubular fan-sheet muscle whose proximal edge runs origTop->origBot
 * and whose distal insertion edge tapers directly INTO insTop->insBot on the femur cortex.
 * Zero floating gap at u=1 because bow vanishes cleanly (2*u*(1-u)) at u=0 and u=1.
 */
function updateFanSheetMuscle(mesh, origTop, origBot, insTop, insBot, segU, segV, bowVec, halfThickFn, fallbackNormal) {
  const pos = mesh.geometry.attributes.position;
  const eps = 0.005;
  const sampleEdge = (p0, p1, u) =>
    p0.clone().lerp(p1, u).addScaledVector(bowVec, 2 * u * (1 - u));
  const sampleCenter = (u) => sampleEdge(origTop, insTop, u).lerp(sampleEdge(origBot, insBot, u), 0.5);

  const fb = fallbackNormal ? fallbackNormal.clone().normalize() : new THREE.Vector3(0, 0, 1);

  for (let i = 0; i <= segU; i++) {
    const u = i / segU;
    const tPt = sampleEdge(origTop, insTop, u);
    const bPt = sampleEdge(origBot, insBot, u);
    const center = tPt.clone().lerp(bPt, 0.5);
    const S = tPt.clone().sub(bPt).multiplyScalar(0.5);
    const cPrev = sampleCenter(Math.max(0, u - eps));
    const cNext = sampleCenter(Math.min(1, u + eps));
    const tang = cNext.sub(cPrev);
    if (tang.lengthSq() < 1e-8) tang.set(0, -1, 0);
    else tang.normalize();

    const N = new THREE.Vector3().crossVectors(tang, S);
    if (N.lengthSq() < 1e-6) {
      N.copy(fb).addScaledVector(tang, -fb.dot(tang));
      if (N.lengthSq() < 1e-6) N.set(0, 0, 1);
    }
    N.normalize();
    const ht = Math.max(0.014, halfThickFn(u));

    for (let j = 0; j < segV; j++) {
      const ang = (j / segV) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      pos.setXYZ(
        i * segV + j,
        center.x + S.x * ca + N.x * ht * sa,
        center.y + S.y * ca + N.y * ht * sa,
        center.z + S.z * ca + N.z * ht * sa
      );
    }
  }
  pos.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

export function buildAdductorSystem(mats) {
  const root = new THREE.Group();

  // 1. Adductor Longus (Constant-length proximal tendon + fan belly welded to femur linea aspera)
  const alGroup = new THREE.Group();
  const alProxTendon = new THREE.Mesh(createGridBufferGeometry(14, 10, true), mats.tendonBright.clone());
  tagAnatomy(alProxTendon, 'adductorLongusTendon');
  const alBelly = new THREE.Mesh(createGridBufferGeometry(24, 14, true), mats.addLongusMuscle.clone());
  tagAnatomy(alBelly, 'adductorLongus');
  alGroup.add(alProxTendon, alBelly);
  root.add(alGroup);

  // 2. Authentic PLAC Complex (Anterior Pubic Ligament plate + Pyramidalis + Inferior Pubic Ligament + Distal RA)
  const placGroup = new THREE.Group();
  const placPlate = new THREE.Mesh(createGridBufferGeometry(14, 10, true), mats.placAponeurosis.clone());
  tagAnatomy(placPlate, 'placComplex');
  const pyramidalisMesh = new THREE.Mesh(createGridBufferGeometry(12, 10, true), mats.pyramidalisMuscle.clone());
  tagAnatomy(pyramidalisMesh, 'pyramidalis');
  const inferiorPubicLigMesh = new THREE.Mesh(createGridBufferGeometry(14, 8, true), mats.inferiorPubicLigMat.clone());
  tagAnatomy(inferiorPubicLigMesh, 'inferiorPubicLigament');
  const rectusAbdDistal = new THREE.Mesh(createGridBufferGeometry(16, 10, true), mats.addLongusMuscle.clone());
  tagAnatomy(rectusAbdDistal, 'rectusAbdominisDistal');
  placGroup.add(placPlate, pyramidalisMesh, inferiorPubicLigMesh, rectusAbdDistal);
  root.add(placGroup);

  // 3. Deep Adductors (Pectineus, Adductor Brevis, Adductor Magnus Adductor fan + Hamstring cord/tendon)
  const deepGroup = new THREE.Group();
  const pectineusMesh = new THREE.Mesh(createGridBufferGeometry(16, 12, true), mats.addDeepMuscle.clone());
  tagAnatomy(pectineusMesh, 'pectineus');
  const adductorBrevisMesh = new THREE.Mesh(createGridBufferGeometry(18, 12, true), mats.addDeepMuscle.clone());
  tagAnatomy(adductorBrevisMesh, 'adductorBrevis');
  const addMagnusBody = new THREE.Mesh(createGridBufferGeometry(22, 14, true), mats.addMagnusMuscle.clone());
  tagAnatomy(addMagnusBody, 'adductorMagnus');
  const addMagnusHam = new THREE.Mesh(createGridBufferGeometry(20, 12, true), mats.addMagnusMuscle.clone());
  tagAnatomy(addMagnusHam, 'adductorMagnus');
  const addMagnusTubTendon = new THREE.Mesh(createGridBufferGeometry(12, 10, true), mats.tendonBright.clone());
  tagAnatomy(addMagnusTubTendon, 'adductorMagnus');
  deepGroup.add(pectineusMesh, adductorBrevisMesh, addMagnusBody, addMagnusHam, addMagnusTubTendon);
  root.add(deepGroup);

  // 4. Biarticular Gracilis (slender medial strap + white distal tendon to pes anserinus)
  const gracGroup = new THREE.Group();
  const gracilisMesh = new THREE.Mesh(createGridBufferGeometry(24, 12, true), mats.addGracilisMuscle.clone());
  tagAnatomy(gracilisMesh, 'gracilis');
  const gracilisTendon = new THREE.Mesh(createGridBufferGeometry(16, 10, true), mats.tendonBright.clone());
  tagAnatomy(gracilisTendon, 'gracilis');
  gracGroup.add(gracilisMesh, gracilisTendon);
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

  // 6. Dual-Mode 3D Pathology & MRI-STIR Visualization Rig (ZERO floating red rings!)
  const pathViz = buildPathologyRig(mats);
  root.add(pathViz.group);

  // 7. Clinical / Imaging Beacons (Doha 5-step exam / Multimodal Imaging Focus / PLAC selective anchor)
  const clinicalGroup = new THREE.Group();
  clinicalGroup.visible = false;
  const dohaBeacon = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.032, 12, 28),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 })
  );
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
      pyramidalisMesh,
      inferiorPubicLigMesh,
      rectusAbdDistal,
      deepGroup,
      pectineusMesh,
      adductorBrevisMesh,
      addMagnusBody,
      addMagnusHam,
      addMagnusTubTendon,
      gracGroup,
      gracilisMesh,
      gracilisTendon,
      groinDiffGroup,
      inguinalLigMesh,
      iliopsoasGroinMesh,
      hipCapsuleRing,
      pathViz,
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
    ischialTubAdductorWorld,
    iliopectinealEminenceWorld,
    rectusAbdTopWorld,
    iliopsoasOrigWorld,
    lesserTrochWorld,
    pectinealFemurWorld,
    lineaAsperaProxWorld,
    lineaAsperaAlTopWorld,
    lineaAsperaMidWorld,
    lineaAsperaAlBotWorld,
    lineaAsperaDistWorld,
    adductorTubercleWorld,
    gracilisKneeGuideWorld,
    pesAnserinusWorld,
    thighMedialAxisWorld,
    thighAnteriorAxisWorld,
  } = anchors;

  const medAxis = thighMedialAxisWorld.clone().normalize();
  const antAxis = thighAnteriorAxisWorld.clone().normalize();
  const supAxis = new THREE.Vector3().crossVectors(antAxis, medAxis).normalize();

  // Back-compat fallbacks if caller passes legacy probe subsets
  const alTopIns = lineaAsperaAlTopWorld || lineaAsperaProxWorld.clone().lerp(lineaAsperaMidWorld, 0.45);
  const alBotIns = lineaAsperaAlBotWorld || lineaAsperaMidWorld.clone().lerp(lineaAsperaDistWorld, 0.48);
  const ischTub = ischialTubAdductorWorld || ischialRamusAdductorWorld;
  const ilioEm = iliopectinealEminenceWorld || asisWorld.clone().lerp(pubicTubercleWorld, 0.45).addScaledVector(antAxis, -0.04);
  const gracGuide = gracilisKneeGuideWorld || adductorTubercleWorld.clone().addScaledVector(medAxis, 0.16).addScaledVector(antAxis, -0.10);

  const {
    activeInjuryId = null,
    injuryGrade = 2,
    injuryVizMode = 'anatomy',
    clinicalActive = false,
    clinicalProcedure = 'groinExamDoha',
    clinicalProgress = 0.12,
    imagingFocus = null,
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

  // --- 1. Adductor Longus (Constant-length proximal tendon + fan sheet welded into linea aspera middle 1/3!) ---
  const alOrigBase = pubicCrestAntWorld.clone();
  const alInsMid = alTopIns.clone().lerp(alBotIns, 0.5);
  const alAxisCurve = mkCurve([
    alOrigBase,
    alOrigBase.clone().lerp(alInsMid, 0.45).addScaledVector(antAxis, 0.06),
    alInsMid,
  ]);
  const L_alTot = alAxisCurve.getLength();
  const L_AL_TENDON = 0.46;
  const sTendStart = Math.min(L_alTot * 0.24, placGap);
  const sTendEnd = Math.min(L_alTot * 0.52, sTendStart + L_AL_TENDON);

  const alTendStartPt = ptAtArc(alAxisCurve, sTendStart, L_alTot);
  const alTendEndPt = ptAtArc(alAxisCurve, sTendEnd, L_alTot);

  updateTubeFromCurve(
    layers.alProxTendon,
    mkCurve([
      alTendStartPt,
      ptAtArc(alAxisCurve, (sTendStart + sTendEnd) * 0.5, L_alTot),
      alTendEndPt,
    ]),
    14,
    10,
    (t) => ({ rx: lerp(0.066, 0.056, t), rz: lerp(0.048, 0.036, t) }),
    medAxis
  );

  // Fan sheet originates tightly around alTendEndPt and flares straight INTO femur cortex (alTopIns -> alBotIns)
  const bellyLen = Math.max(0.42, alTendEndPt.distanceTo(alInsMid));
  const alBulge = clamp(Math.pow(1.95 / Math.max(0.65, bellyLen), 0.48), 0.80, 1.42);
  const alOrigSpread = supAxis.clone().multiplyScalar(0.055);
  updateFanSheetMuscle(
    layers.alBelly,
    alTendEndPt.clone().add(alOrigSpread),
    alTendEndPt.clone().sub(alOrigSpread),
    alTopIns,
    alBotIns,
    24,
    14,
    antAxis.clone().multiplyScalar(0.065),
    (u) => lerp(0.052, 0.022, u) + 0.068 * Math.sin(Math.pow(u, 0.68) * Math.PI) * alBulge,
    antAxis
  );

  // --- 2. Authentic PLAC Complex (Pardo 2026 Table 2 & Schilders 2017) ---
  const placTopPt = pubicCrestAntWorld.clone().add(supAxis.clone().multiplyScalar(0.24)).addScaledVector(antAxis, 0.045);
  const placBotPt = alTendStartPt.clone().addScaledVector(antAxis, 0.025);
  updateTubeFromCurve(
    layers.placPlate,
    mkCurve([
      placTopPt,
      pubicCrestAntWorld.clone().addScaledVector(antAxis, 0.055),
      placBotPt,
    ]),
    14,
    10,
    (t) => ({ rx: lerp(0.15, 0.11, t), rz: 0.022 }),
    medAxis
  );

  // Pyramidalis triangular muscle anterior to pubic body tapering upward toward midline
  const pyrTopPt = pubicSymCenterWorld.clone().addScaledVector(supAxis, 0.88).addScaledVector(antAxis, 0.065);
  const pyrBaseMed = pubicSymCenterWorld.clone().addScaledVector(antAxis, 0.065);
  const pyrBaseLat = pubicCrestAntWorld.clone().addScaledVector(antAxis, 0.060);
  updateFanSheetMuscle(
    layers.pyramidalisMesh,
    pyrBaseMed,
    pyrBaseLat,
    pyrTopPt.clone().addScaledVector(medAxis, 0.02),
    pyrTopPt.clone().addScaledVector(medAxis, -0.02),
    12,
    10,
    antAxis.clone().multiplyScalar(0.025),
    (u) => lerp(0.036, 0.016, u),
    antAxis
  );

  // Inferior (arcuate) pubic ligament — principal stabilizer of pubic symphysis (Pardo 2026)
  const ipLeft = pubicSymCenterWorld.clone().addScaledVector(medAxis, 0.24).addScaledVector(supAxis, -0.18).addScaledVector(antAxis, -0.02);
  const ipMid = pubicSymCenterWorld.clone().addScaledVector(supAxis, -0.22).addScaledVector(antAxis, -0.01);
  const ipRight = pubicInfRamusWorld.clone().lerp(pubicSymCenterWorld, 0.45).addScaledVector(supAxis, -0.04);
  updateTubeFromCurve(
    layers.inferiorPubicLigMesh,
    mkCurve([ipLeft, ipMid, ipRight]),
    14,
    8,
    () => ({ rx: 0.050, rz: 0.038 }),
    supAxis
  );

  // Distal Rectus Abdominis (descends onto superior pubic crest — distinct from AL in modern PLAC model)
  const raInsPt = pubicCrestAntWorld.clone().lerp(pubicSymCenterWorld, 0.52).addScaledVector(supAxis, 0.16).addScaledVector(antAxis, 0.025);
  const raCurve = mkCurve([
    rectusAbdTopWorld.clone(),
    rectusAbdTopWorld.clone().lerp(raInsPt, 0.50).addScaledVector(antAxis, 0.055),
    raInsPt,
  ]);
  updateTubeFromCurve(layers.rectusAbdDistal, raCurve, 16, 10, (t) => ({ rx: lerp(0.18, 0.12, t), rz: 0.036 }), medAxis);

  // --- 3. Deep Adductors (ALL fan sheets tapering directly INTO femur bone cortex!) ---
  // Pectineus: flat quadrilateral fan from pectineal line -> pectineal femur line & proximal linea aspera
  const pecOrigTop = pectinealLineWorld.clone().addScaledVector(medAxis, -0.10);
  const pecOrigBot = pectinealLineWorld.clone().addScaledVector(medAxis, 0.12);
  updateFanSheetMuscle(
    layers.pectineusMesh,
    pecOrigTop,
    pecOrigBot,
    pectinealFemurWorld,
    lineaAsperaProxWorld,
    16,
    12,
    antAxis.clone().multiplyScalar(0.035),
    (u) => lerp(0.048, 0.022, u) + 0.034 * Math.sin(u * Math.PI),
    antAxis
  );

  // Adductor Brevis: deep intermediate fan from inferior pubic ramus -> upper 1/3 linea aspera
  const abOrigTop = pubicInfRamusWorld.clone().addScaledVector(supAxis, 0.06);
  const abOrigBot = pubicInfRamusWorld.clone().addScaledVector(supAxis, -0.08);
  updateFanSheetMuscle(
    layers.adductorBrevisMesh,
    abOrigTop,
    abOrigBot,
    lineaAsperaProxWorld,
    lineaAsperaMidWorld,
    18,
    12,
    antAxis.clone().multiplyScalar(0.02),
    (u) => lerp(0.052, 0.022, u) + 0.045 * Math.sin(u * Math.PI),
    antAxis
  );

  // Adductor Magnus (Adductor Portion): broad deep fan from inferior pubic/ischial ramus -> linea aspera prox..dist
  // Leaves distal Adductor Hiatus open cleanly above adductor tubercle!
  updateFanSheetMuscle(
    layers.addMagnusBody,
    pubicInfRamusWorld.clone().addScaledVector(antAxis, -0.04),
    ischialRamusAdductorWorld,
    lineaAsperaProxWorld,
    lineaAsperaDistWorld,
    22,
    14,
    antAxis.clone().multiplyScalar(-0.075),
    (u) => lerp(0.062, 0.024, u) + 0.072 * Math.sin(u * Math.PI),
    antAxis
  );

  // Adductor Magnus (Hamstring Portion): muscular belly + bright distal cord tendon onto adductor tubercle!
  const amHamCurve = mkCurve([
    ischTub,
    ischTub.clone().lerp(adductorTubercleWorld, 0.50).addScaledVector(medAxis, 0.08).addScaledVector(antAxis, -0.08),
    adductorTubercleWorld,
  ]);
  const L_amH = amHamCurve.getLength();
  const sAmTendStart = Math.max(L_amH * 0.62, L_amH - 0.92);
  const amHamMTJ = ptAtArc(amHamCurve, sAmTendStart, L_amH);
  updateTubeFromCurve(
    layers.addMagnusHam,
    mkCurve([ischTub, ischTub.clone().lerp(amHamMTJ, 0.52).addScaledVector(medAxis, 0.06).addScaledVector(antAxis, -0.06), amHamMTJ]),
    20,
    12,
    (t) => ({ rx: lerp(0.075, 0.046, t) + 0.082 * Math.sin(t * Math.PI), rz: lerp(0.060, 0.038, t) + 0.056 * Math.sin(t * Math.PI) }),
    medAxis
  );
  updateTubeFromCurve(
    layers.addMagnusTubTendon,
    mkCurve([amHamMTJ, amHamMTJ.clone().lerp(adductorTubercleWorld, 0.5).addScaledVector(medAxis, 0.02), adductorTubercleWorld]),
    12,
    10,
    (t) => ({ rx: lerp(0.042, 0.032, t), rz: lerp(0.036, 0.028, t) }),
    medAxis
  );

  // --- 4. Biarticular Gracilis (medial strap + bright distal cord wrapping medial condyle -> pes anserinus!) ---
  const grTop = pubicInfRamusWorld.clone().addScaledVector(medAxis, 0.05).addScaledVector(antAxis, 0.02);
  const grMid = lineaAsperaMidWorld.clone().addScaledVector(medAxis, 0.42).addScaledVector(antAxis, -0.02);
  const grCurve = mkCurve([grTop, grMid, gracGuide, pesAnserinusWorld]);
  const L_gr = grCurve.getLength();
  const sGrTend = L_gr * 0.66;
  const grMTJ = ptAtArc(grCurve, sGrTend, L_gr);
  updateTubeFromCurve(
    layers.gracilisMesh,
    mkCurve([grTop, grTop.clone().lerp(grMTJ, 0.52).addScaledVector(medAxis, 0.14), grMTJ]),
    24,
    12,
    (t) => ({ rx: lerp(0.052, 0.032, t) + 0.058 * Math.sin(t * Math.PI), rz: lerp(0.034, 0.024, t) + 0.028 * Math.sin(t * Math.PI) }),
    medAxis
  );
  updateTubeFromCurve(
    layers.gracilisTendon,
    mkCurve([grMTJ, gracGuide, pesAnserinusWorld]),
    16,
    10,
    (t) => ({ rx: lerp(0.030, 0.024, t), rz: lerp(0.022, 0.018, t) }),
    medAxis
  );

  // --- 5. Differential Groin Structures ---
  updateTubeFromCurve(
    layers.inguinalLigMesh,
    mkCurve([
      asisWorld,
      asisWorld.clone().lerp(pubicTubercleWorld, 0.52).addScaledVector(antAxis, 0.055).addScaledVector(supAxis, -0.06),
      pubicTubercleWorld,
    ]),
    18,
    8,
    () => ({ rx: 0.036, rz: 0.026 }),
    medAxis
  );
  const ilioCurve = mkCurve([iliopsoasOrigWorld, ilioEm, lesserTrochWorld]);
  updateTubeFromCurve(
    layers.iliopsoasGroinMesh,
    ilioCurve,
    18,
    10,
    (t) => ({ rx: lerp(0.105, 0.050, t), rz: lerp(0.075, 0.042, t) }),
    medAxis
  );
  layers.hipCapsuleRing.position.set(0, 0, 0);

  // --- 6. Dual-Mode 3D Pathology & MRI-STIR Visualization (ZERO red torus rings!) ---
  if (activeInjuryId && !clinicalActive) {
    let pathSpec = null;
    if (activeInjuryId === 'adductorLongusProx') {
      const alInjEnd = alTendEndPt.clone().lerp(alInsMid, 0.36);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: injuryGrade === 1 ? 'edema' : 'mtjTear',
        grade: injuryGrade,
        curve: mkCurve([alTendStartPt.clone().lerp(alTendEndPt, 0.45), alTendEndPt.clone(), alInjEnd]),
        axisMed: medAxis,
        axisAnt: antAxis,
        radius: { rx: 0.115, rz: 0.088 },
        animTimeSec: state.animTimeSec || 0,
        callout: {
          title: '长收肌近端 MTJ 急性拉伤',
          sub: `G${injuryGrade} · 外展-伸髋偏心过载区`,
          pathologyTagZh: '解剖病理 · 近端拉伤',
          mriTagZh: 'MRI STIR · 羽毛状水肿',
        },
      };
    } else if (activeInjuryId === 'placAvulsion') {
      const gapLen = Math.max(0.18, placGap);
      const gapC = alOrigBase.clone().lerp(alTendStartPt, 0.5).addScaledVector(antAxis, 0.04);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: injuryGrade >= 3 ? 'avulsion' : 'fluidCrescent',
        grade: injuryGrade,
        curve: mkCurve([alOrigBase.clone(), gapC, alTendStartPt.clone().addScaledVector(antAxis, 0.02)]),
        gapCenter: gapC,
        proxFace: alOrigBase.clone(),
        distFace: alTendStartPt.clone(),
        gapLen,
        axisMed: medAxis,
        axisAnt: antAxis,
        radius: { rx: 0.13, rz: 0.095 },
        sliceNormal: supAxis,
        animTimeSec: state.animTimeSec || 0,
        callout: {
          title: 'PLAC 复合体撕脱',
          sub: `G${injuryGrade} · 耻骨前韧带/长收肌间隙回缩`,
          pathologyTagZh: '解剖病理 · 撕脱与血肿',
          mriTagZh: 'MRI 斜轴 STIR · 裂隙液池',
        },
      };
    } else if (activeInjuryId === 'chronicAdductorPain') {
      pathSpec = {
        vizMode: injuryVizMode,
        kind: 'tendinopathy',
        grade: injuryGrade,
        curve: mkCurve([alOrigBase.clone(), alTendStartPt.clone().lerp(alTendEndPt, 0.55), alTendEndPt.clone()]),
        axisMed: medAxis,
        axisAnt: antAxis,
        radius: { rx: 0.105, rz: 0.078 },
        sliceNormal: supAxis,
        animTimeSec: state.animTimeSec || 0,
        callout: {
          title: '慢性长收肌肌腱病',
          sub: `近端腱梭形增粗 · 占 MRI 病变 ~77.3%`,
          pathologyTagZh: '解剖病理 · 梭形增粗',
          mriTagZh: 'MRI STIR · 止点高信号',
        },
      };
    } else if (activeInjuryId === 'pubicOsteitis') {
      const cleftCurve = mkCurve([
        pubicSymCenterWorld.clone().addScaledVector(supAxis, -0.18).addScaledVector(antAxis, 0.03),
        pubicSymCenterWorld.clone().lerp(pubicInfRamusWorld, 0.45).addScaledVector(antAxis, 0.03),
      ]);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: 'boneMarrowEdema',
        grade: injuryGrade,
        center: pubicSymCenterWorld.clone().addScaledVector(antAxis, 0.02),
        curve: injuryGrade >= 2 ? cleftCurve : null,
        axisMed: medAxis,
        axisAnt: antAxis,
        radius: { rx: 0.24, rz: 0.22 },
        sliceNormal: antAxis,
        animTimeSec: state.animTimeSec || 0,
        callout: {
          title: '耻骨相关性痛 / 骨髓水肿',
          sub: `BME 晕 + ${injuryGrade >= 2 ? '继发裂隙征参考' : '轻度应力反应'}`,
          pathologyTagZh: '解剖病理 · 骨内充血',
          mriTagZh: 'MRI STIR · 耻骨 BME 高信号',
        },
      };
    } else if (activeInjuryId === 'inguinalGroin') {
      const ingPt = asisWorld.clone().lerp(pubicTubercleWorld, 0.74).addScaledVector(antAxis, 0.04);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: 'wallBulge',
        grade: injuryGrade,
        center: ingPt,
        curve: mkCurve([asisWorld.clone().lerp(pubicTubercleWorld, 0.62), ingPt, pubicTubercleWorld.clone()]),
        axisMed: medAxis,
        axisAnt: antAxis,
        radius: { rx: 0.19, rz: 0.14 },
        sliceNormal: antAxis,
        animTimeSec: state.animTimeSec || 0,
        callout: {
          title: '腹股沟管后壁薄弱/膨隆',
          sub: `Valsalva 动态超声首选（非静息 MRI）`,
          pathologyTagZh: '解剖病理 · 后壁膨隆',
          mriTagZh: '超声/MRI · 管壁动态评估',
        },
      };
    } else if (activeInjuryId === 'iliopsoasGroin') {
      const bursaCurve = mkCurve([
        ilioEm.clone().addScaledVector(supAxis, 0.16),
        ilioEm.clone().addScaledVector(antAxis, 0.04),
        ilioEm.clone().lerp(lesserTrochWorld, 0.45),
      ]);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: 'fluidCrescent',
        grade: injuryGrade,
        curve: bursaCurve,
        axisMed: medAxis,
        axisAnt: antAxis,
        radius: { rx: 0.115, rz: 0.09 },
        animTimeSec: state.animTimeSec || 0,
        callout: {
          title: '髂腰肌相关性痛 / 滑囊积液',
          sub: `G${injuryGrade} · 髂耻滑囊扩张与肌腱激惹`,
          pathologyTagZh: '解剖病理 · 滑囊渗液',
          mriTagZh: 'MRI STIR · 滑囊液性高信号',
        },
      };
    } else if (activeInjuryId === 'hipJointFai') {
      pathSpec = {
        vizMode: injuryVizMode,
        kind: 'boneMarrowEdema',
        grade: injuryGrade,
        center: new THREE.Vector3(-0.02, 0.06, 0.16),
        axisMed: medAxis,
        axisAnt: antAxis,
        radius: { rx: 0.24, rz: 0.20 },
        sliceNormal: antAxis,
        animTimeSec: state.animTimeSec || 0,
        callout: {
          title: '髋关节前上盂唇 / FAI 区',
          sub: '需结合症状 + FADIR + 影像三要素确诊',
          pathologyTagZh: '解剖病理 · 撞击靶区',
          mriTagZh: 'MRI/MRA · 盂唇软骨评估',
        },
      };
    }
    rig.lastInjuryCallout = updatePathologyRig(layers.pathViz, pathSpec);
  } else {
    rig.lastInjuryCallout = updatePathologyRig(layers.pathViz, null);
  }

  // --- 7. Clinical & Multimodal Imaging Beacons ---
  layers.clinicalGroup.visible = clinicalActive || Boolean(imagingFocus);
  if (layers.clinicalGroup.visible) {
    if (imagingFocus && !isPlacCare) {
      layers.dohaBeacon.visible = true;
      layers.placAnchor.visible = false;
      layers.placSuture.visible = false;
      let pImg = pubicCrestAntWorld.clone().addScaledVector(antAxis, 0.12);
      if (imagingFocus === 'obliquePlac') pImg = pubicCrestAntWorld.clone().lerp(pyrBaseMed, 0.4).addScaledVector(antAxis, 0.12);
      else if (imagingFocus === 'cleftSigns') pImg = pubicSymCenterWorld.clone().addScaledVector(supAxis, -0.18).addScaledVector(antAxis, 0.12);
      else if (imagingFocus === 'dynamicUsInguinal') pImg = asisWorld.clone().lerp(pubicTubercleWorld, 0.72).addScaledVector(antAxis, 0.14);
      else if (imagingFocus === 'hipFaiDunn') pImg = new THREE.Vector3(-0.04, 0.04, 0.34);
      layers.dohaBeacon.position.copy(pImg);
      layers.dohaBeacon.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), antAxis);
    } else if (clinicalProcedure === 'groinExamDoha' && !isPlacCare) {
      layers.dohaBeacon.visible = true;
      layers.placAnchor.visible = false;
      layers.placSuture.visible = false;
      let pB = pubicCrestAntWorld.clone().addScaledVector(antAxis, 0.14);
      if (clinicalProgress < 0.20) pB = pubicSymCenterWorld.clone().addScaledVector(supAxis, 0.32).addScaledVector(antAxis, 0.18);
      else if (clinicalProgress < 0.40) pB = alTendEndPt.clone().lerp(alInsMid, 0.35).addScaledVector(medAxis, 0.12);
      else if (clinicalProgress < 0.60) pB = pubicSymCenterWorld.clone().addScaledVector(antAxis, 0.14);
      else if (clinicalProgress < 0.80) pB = ilioEm.clone().addScaledVector(antAxis, 0.14);
      else pB = new THREE.Vector3(0, 0.05, 0.36);
      layers.dohaBeacon.position.copy(pB);
      layers.dohaBeacon.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), antAxis);
    } else {
      layers.dohaBeacon.visible = false;
      layers.placAnchor.visible = clinicalProgress >= 0.35;
      layers.placSuture.visible = clinicalProgress >= 0.42;
      layers.placAnchor.position.copy(alOrigBase);
      layers.placAnchor.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), antAxis.clone().negate());
      layers.placSuture.position.copy(alOrigBase.clone().lerp(alTendStartPt, 0.5));
      layers.placSuture.scale.set(1, clamp(placGap / 0.30, 0.25, 1.0), 1);
    }
  }

  // --- 8. Axial Ring ---
  const sAx = clamp(lerp(0.10, L_alTot - 0.12, axialLevel), 0.10, L_alTot - 0.12);
  const fAx = frameAtArc(alAxisCurve, sAx, L_alTot, medAxis);
  layers.axialRingGroup.position.copy(fAx.pt).addScaledVector(medAxis, -0.02);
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
      alOpacity: 0.36,
      deepOpacity: 0.48,
      activeInjuryId: null,
      injuryGrade: 2,
      clinicalActive: false,
      clinicalProcedure: 'groinExamDoha',
      clinicalProgress: 0.12,
      imagingFocus: null,
      axialLevel: 0.32,
    },
    build: buildAdductorSystem,
    update: updateAdductorSystem,
    registerStructures(rig, reg) {
      const L = rig.layers;
      reg('adductorLongus', [L.alBelly], [L.alBelly.material]);
      reg('adductorLongusTendon', [L.alProxTendon], [L.alProxTendon.material]);
      reg('placComplex', [L.placPlate], [L.placPlate.material]);
      reg('pyramidalis', [L.pyramidalisMesh], [L.pyramidalisMesh.material]);
      reg('inferiorPubicLigament', [L.inferiorPubicLigMesh], [L.inferiorPubicLigMesh.material]);
      reg('rectusAbdominisDistal', [L.rectusAbdDistal], [L.rectusAbdDistal.material]);
      reg('pectineus', [L.pectineusMesh], [L.pectineusMesh.material]);
      reg('adductorBrevis', [L.adductorBrevisMesh], [L.adductorBrevisMesh.material]);
      reg('adductorMagnus', [L.addMagnusBody, L.addMagnusHam, L.addMagnusTubTendon], [L.addMagnusBody.material, L.addMagnusHam.material, L.addMagnusTubTendon.material]);
      reg('gracilis', [L.gracilisMesh, L.gracilisTendon], [L.gracilisMesh.material, L.gracilisTendon.material]);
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
      return Boolean(ms.activeInjuryId || ms.clinicalActive || ms.imagingFocus);
    },
  };
}
