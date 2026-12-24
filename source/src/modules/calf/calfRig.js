/**
 * modules/calf/calfRig.js
 * Independent posterior-leg 3D anatomical rig plugin for LowerLimbViewer (`showAnkleSkeleton: true`):
 *   - Gastrocnemius MG (medial femoral condyle origin) & LG (lateral condyle origin) + broad GA/FGA sheet
 *   - Cyan Gastrocnemius-Soleus intermuscular shear interface (GS Interface)
 *   - Monoarticular Soleus (tibia/fibula origin ONLY -> strictly invariant to knee flexion!)
 *     with 3 internal aponeuroses: Golden Central Tendon (CT), Medial Aponeurosis (MA), Lateral Aponeurosis (LA)
 *   - 1 continuous unified Triceps Surae Aponeurosis -> Achilles Tendon (Doral 2010; Szaro 2009)
 *   - Plantaris tendon + 3 deep posterior synergists (Sural nerve removed per anatomy refinement)
 *   - 7 injury 3D overlays (4 severity grades) + 2 clinical/surgical sequences (Achilles Repair & Tennis Leg Dynamic US)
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

export const CALF_CAMERA_PRESETS = {
  obliquePosterior: { pos: [-4.3, -5.8, -6.2], target: [-0.02, -6.15, -0.22] },
  posterior: { pos: [-0.02, -6.1, -7.2], target: [-0.02, -6.15, -0.22] },
  medial: { pos: [6.8, -6.15, -0.5], target: [0.02, -6.2, -0.18] },
  lateral: { pos: [-6.8, -6.15, -0.5], target: [-0.06, -6.2, -0.18] },
  soleusClose: { pos: [-2.8, -5.5, -3.8], target: [-0.04, -5.9, -0.22] },
  achillesClose: { pos: [-2.4, -7.35, -3.0], target: [-0.02, -7.55, -0.35] },
  rehabStep: { pos: [-12.2, -3.2, -3.8], target: [0.2, -4.3, 0.4] },
  rehabSeated: { pos: [-12.6, -1.6, 2.0], target: [0.4, -2.2, 2.4] },
  rehabWall: { pos: [-13.0, -3.0, -3.6], target: [0.3, -4.1, 0.4] },
};

export const CALF_VISUAL_PRESETS = {
  fullAnatomy: {
    labelZh: '全层实体解剖',
    boneOpacity: 1.0,
    mgOpacity: 0.94,
    soleusOpacity: 0.94,
    layers: { bones: true, gastroc: true, soleus: true, achilles: true, plantaris: false, gsInterface: false, synergists: false },
  },
  xrayAponeurosis: {
    labelZh: '透视三腱膜与跟腱',
    boneOpacity: 0.80,
    mgOpacity: 0.30,
    soleusOpacity: 0.36,
    layers: { bones: true, gastroc: true, soleus: true, achilles: true, plantaris: true, gsInterface: true, synergists: false },
  },
  soleusFocus: {
    labelZh: '隐藏腓肠肌 · 专看比目鱼肌',
    boneOpacity: 0.86,
    mgOpacity: 0.0,
    soleusOpacity: 0.38,
    layers: { bones: true, gastroc: false, soleus: true, achilles: true, plantaris: true, gsInterface: true, synergists: false },
  },
  tendonSkeleton: {
    labelZh: '纯腱膜与跟腱骨架',
    boneOpacity: 0.55,
    mgOpacity: 0.06,
    soleusOpacity: 0.06,
    layers: { bones: true, gastroc: true, soleus: true, achilles: true, plantaris: true, gsInterface: true, synergists: false },
  },
};

function ptAtArc(curve, s, totalLen) {
  return curve.getPointAt(clamp(s / Math.max(0.001, totalLen), 0, 1));
}

function mkCurve(pts) {
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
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

function smooth01(t) {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function updateUnifiedAchillesMesh(mesh, curve, s0, s1, totalLen, segU, segV, axisRef) {
  const frames = computeCurveFramesArc(curve, s0, s1, totalLen, segU, axisRef);
  const pos = mesh.geometry.attributes.position;
  for (let i = 0; i <= segU; i++) {
    const f = frames[i];
    const u = i / segU; // 0 = proximal broad aponeurotic fan, 1 = flared calcaneal enthesis
    let rx;
    let rz;
    let cupAnt = 0;
    let antFlat = 0;

    if (u < 0.35) {
      const t = smooth01(u / 0.35);
      rx = lerp(0.275, 0.188, t);
      rz = lerp(0.024, 0.045, t);
      cupAnt = 0.048 * (1 - t); // concave anteriorly to cradle posterior soleus
    } else if (u < 0.56) {
      const t = smooth01((u - 0.35) / 0.21);
      rx = lerp(0.188, 0.118, t);
      rz = lerp(0.045, 0.066, t);
    } else if (u < 0.80) {
      const t = (u - 0.56) / 0.24;
      const waistDip = Math.sin(t * Math.PI);
      rx = lerp(0.118, 0.094, t) - 0.014 * waistDip;
      rz = lerp(0.066, 0.070, t);
      antFlat = 0.013 * waistDip;
    } else {
      const t = smooth01((u - 0.80) / 0.20);
      rx = lerp(0.094, 0.148, t);
      rz = lerp(0.070, 0.052, t);
    }

    if (u < 0.06) {
      const fade = smooth01(u / 0.06);
      rx *= lerp(0.80, 1.0, fade);
      rz *= lerp(0.48, 1.0, fade);
    }

    // Subtle progressive internal collagen twist feel along Z/X without separating into cords
    const twistShift = Math.sin(u * Math.PI * 0.5) * 0.008;

    for (let j = 0; j < segV; j++) {
      const ang = (j / segV) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      // Cup medial/lateral edges gently forward around soleus proximally; slight anterior kidney concavity at waist
      const antMod = cupAnt * (ca * ca - 0.35) - (sa > 0 ? antFlat * sa * sa : 0);
      const medOff = ca * rx + sa * twistShift;
      const antOff = sa * rz + antMod;
      pos.setXYZ(
        i * segV + j,
        f.pt.x + f.medial.x * medOff + f.anterior.x * antOff,
        f.pt.y + f.medial.y * medOff + f.anterior.y * antOff,
        f.pt.z + f.medial.z * medOff + f.anterior.z * antOff
      );
    }
  }
  pos.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

export function buildCalfSystem(mats) {
  const root = new THREE.Group();

  // 1. Gastrocnemius Group (MG lower & fuller medial head + LG higher lateral head)
  const gastrocGroup = new THREE.Group();
  const mgBelly = new THREE.Mesh(createGridBufferGeometry(26, 16, true), mats.calfMgMuscle.clone());
  tagAnatomy(mgBelly, 'mgBelly');
  const lgBelly = new THREE.Mesh(createGridBufferGeometry(24, 16, true), mats.calfLgMuscle.clone());
  tagAnatomy(lgBelly, 'lgBelly');
  gastrocGroup.add(mgBelly, lgBelly);
  root.add(gastrocGroup);

  const gsInterfaceGroup = new THREE.Group();
  const gastrocSoleusInterface = new THREE.Mesh(createGridBufferGeometry(18, 10, true), mats.gsInterfacePlane.clone());
  tagAnatomy(gastrocSoleusInterface, 'gastrocSoleusInterface');
  gsInterfaceGroup.add(gastrocSoleusInterface);
  root.add(gsInterfaceGroup);

  // 2. Soleus Group (Wide horseshoe belly + Golden Central Tendon CT + Silver MA & LA aponeuroses)
  const soleusGroup = new THREE.Group();
  const soleusBelly = new THREE.Mesh(createGridBufferGeometry(26, 18, true), mats.calfSoleusMuscle.clone());
  tagAnatomy(soleusBelly, 'soleusBelly');
  const soleusCentralTendon = new THREE.Mesh(createGridBufferGeometry(22, 10, true), mats.centralTendon.clone());
  tagAnatomy(soleusCentralTendon, 'soleusCentralTendon');
  const soleusMedialApo = new THREE.Mesh(createGridBufferGeometry(18, 8, true), mats.tendonSilver.clone());
  tagAnatomy(soleusMedialApo, 'soleusMedialApo');
  const soleusLateralApo = new THREE.Mesh(createGridBufferGeometry(18, 8, true), mats.tendonSilver.clone());
  tagAnatomy(soleusLateralApo, 'soleusLateralApo');
  soleusGroup.add(soleusBelly, soleusCentralTendon, soleusMedialApo, soleusLateralApo);
  root.add(soleusGroup);

  // 3. SINGLE Continuous Unified Triceps Surae Aponeurosis -> Achilles Tendon (Doral 2010; Szaro 2009)
  const achillesGroup = new THREE.Group();
  const achillesTendon = new THREE.Mesh(createGridBufferGeometry(40, 20, true), mats.achillesUnified.clone());
  tagAnatomy(achillesTendon, 'achillesTendon');
  achillesGroup.add(achillesTendon);
  root.add(achillesGroup);

  // 4. Plantaris Tendon (subtle ivory cord along medial Achilles border)
  const plantarisGroup = new THREE.Group();
  const plantarisTendon = new THREE.Mesh(createGridBufferGeometry(24, 8, true), mats.tendonSilver.clone());
  tagAnatomy(plantarisTendon, 'plantarisTendon');
  plantarisGroup.add(plantarisTendon);
  root.add(plantarisGroup);

  // 5. Deep Posterior Synergists
  const synergistGroup = new THREE.Group();
  const tibPostMesh = new THREE.Mesh(createGridBufferGeometry(16, 10, true), mats.synergistIliopsoas.clone());
  tagAnatomy(tibPostMesh, 'tibialisPosterior');
  const fhlMesh = new THREE.Mesh(createGridBufferGeometry(16, 10, true), mats.synergistVasti.clone());
  tagAnatomy(fhlMesh, 'flexorHallucisLongus');
  const peronealsMesh = new THREE.Mesh(createGridBufferGeometry(16, 10, true), mats.synergistHamstrings.clone());
  tagAnatomy(peronealsMesh, 'peroneals');
  synergistGroup.add(tibPostMesh, fhlMesh, peronealsMesh);
  root.add(synergistGroup);

  // 6. 4-Grade Injury Overlays
  const injuryGroup = new THREE.Group();
  injuryGroup.visible = false;
  const injRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.036, 12, 26), mats.injuryTear.clone());
  const injFluid = new THREE.Mesh(new THREE.SphereGeometry(0.20, 16, 12), mats.injuryDegloving.clone());
  const injCore = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.72, 10), mats.injuryTear.clone());
  injuryGroup.add(injRing, injFluid, injCore);
  root.add(injuryGroup);

  // 7. Clinical / Surgical Sequences (Achilles Repair & Tennis Leg Dynamic US)
  const clinicalGroup = new THREE.Group();
  clinicalGroup.visible = false;
  const repairSutures = [];
  for (let i = 0; i < 4; i++) {
    const sMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.56, 8), mats.aclStrip.clone());
    repairSutures.push(sMesh);
    clinicalGroup.add(sMesh);
  }
  const repairGapHalo = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 10, 24), mats.injuryTear.clone());
  const shearUpArrow = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 10), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
  const shearDownArrow = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 10), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
  clinicalGroup.add(repairGapHalo, shearUpArrow, shearDownArrow);
  root.add(clinicalGroup);

  // 8. Energy Flow Chevrons & Axial Cross-Section Ring
  const energyGroup = new THREE.Group();
  const energyChevrons = [];
  const chevGeo = new THREE.ConeGeometry(0.075, 0.18, 10);
  for (let i = 0; i < 5; i++) {
    const cone = new THREE.Mesh(chevGeo, new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.85 }));
    energyChevrons.push(cone);
    energyGroup.add(cone);
  }
  root.add(energyGroup);

  const axialRingGroup = new THREE.Group();
  const axialDisc = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.48, 32), mats.axialRing);
  axialDisc.rotation.x = Math.PI / 2;
  const axialRim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.014, 8, 32), mats.axialRingEdge);
  axialRim.rotation.x = Math.PI / 2;
  axialRingGroup.add(axialDisc, axialRim);
  root.add(axialRingGroup);

  return {
    root,
    layers: {
      gastrocGroup,
      mgBelly,
      lgBelly,
      gsInterfaceGroup,
      gastrocSoleusInterface,
      soleusGroup,
      soleusBelly,
      soleusCentralTendon,
      soleusMedialApo,
      soleusLateralApo,
      achillesGroup,
      achillesTendon,
      plantarisGroup,
      plantarisTendon,
      synergists: synergistGroup,
      tibPostMesh,
      fhlMesh,
      peronealsMesh,
      injuryGroup,
      injRing,
      injFluid,
      injCore,
      clinicalGroup,
      repairSutures,
      repairGapHalo,
      shearUpArrow,
      shearDownArrow,
      energyGroup,
      energyChevrons,
      axialRingGroup,
    },
  };
}

export function updateCalfSystem(rig, anchors, state = {}) {
  const { layers } = rig;
  const {
    medFemCondylePostWorld,
    latFemCondylePostWorld,
    soleusFibHeadWorld,
    soleusTibLineWorld,
    soleusMidPostWorld,
    soleusDistPostWorld,
    calcanealTubPostWorld,
    calcanealTubMedWorld,
    calcanealTubLatWorld,
    shinMedialAxisWorld,
    shinAnteriorAxisWorld,
  } = anchors;

  const medAxis = shinMedialAxisWorld.clone().normalize();
  const antAxis = shinAnteriorAxisWorld.clone().normalize();
  const postAxis = antAxis.clone().negate();

  const {
    activeInjuryId = null,
    injuryGrade = 2,
    clinicalActive = false,
    clinicalProcedure = 'achillesRepair',
    clinicalProgress = 0.25,
    axialLevel = 0.44,
    energyDirection = 'quasi-static',
    energyIntensity = 25,
    animTimeSec = 0,
  } = state;

  const pCalcInsert = calcanealTubPostWorld.clone().addScaledVector(postAxis, 0.015);

  // --- 0. Unified Triceps Surae Aponeurosis -> Achilles Tendon Centerline ---
  const condyleMid = medFemCondylePostWorld.clone().lerp(latFemCondylePostWorld, 0.50);
  const pApoTop = condyleMid.clone().lerp(soleusMidPostWorld, 0.58).addScaledVector(postAxis, 0.14);
  const pGastrocMtj = soleusMidPostWorld.clone().lerp(soleusDistPostWorld, 0.52).addScaledVector(postAxis, 0.16);
  const pSolMtj = soleusDistPostWorld.clone().addScaledVector(postAxis, 0.13);
  const pAchWaist = pSolMtj.clone().lerp(pCalcInsert, 0.58).addScaledVector(postAxis, 0.045);

  const tricepsCurve = mkCurve([pApoTop, pGastrocMtj, pSolMtj, pAchWaist, pCalcInsert]);
  const L_triceps = tricepsCurve.getLength();
  // Anchor unified tendon upward from calcaneal insertion by constant physiological arc length
  const L_CONFLUENCE = clamp(L_triceps - 0.22, 1.40, 2.15);
  const sAchStart = Math.max(0.18, L_triceps - L_CONFLUENCE);
  updateUnifiedAchillesMesh(layers.achillesTendon, tricepsCurve, sAchStart, L_triceps, L_triceps, 40, 20, medAxis);

  // --- 1. MG Path (Medial Condyle -> Fuller & LOWER medial head tapering flush onto unified aponeurosis) ---
  const mgMid = soleusMidPostWorld.clone().addScaledVector(medAxis, 0.18).addScaledVector(postAxis, 0.25);
  const mgMergePt = ptAtArc(tricepsCurve, Math.max(0.3, L_triceps - 1.48), L_triceps).addScaledVector(medAxis, 0.05).addScaledVector(postAxis, 0.025);
  const mgCurve = mkCurve([medFemCondylePostWorld, mgMid, mgMergePt, pCalcInsert]);
  const L_mgTot = mgCurve.getLength();
  const s_mgEnd = Math.max(0.55, L_mgTot - 1.48);
  const mgBulge = clamp(Math.pow(2.35 / Math.max(0.8, s_mgEnd), 0.54), 0.80, 1.44);

  updateEllipticalBelly(
    layers.mgBelly,
    mgCurve,
    0.0,
    s_mgEnd,
    L_mgTot,
    26,
    16,
    medAxis,
    (t) => (0.055 + 0.195 * Math.sin(Math.pow(t, 0.68) * Math.PI * 0.94 + 0.05)) * (t > 0.80 ? lerp(1.0, 0.34, smooth01((t - 0.80) / 0.20)) : 1.0) * mgBulge,
    (t) => (0.05 + 0.145 * Math.sin(Math.pow(t, 0.68) * Math.PI * 0.94 + 0.05)) * (t > 0.80 ? lerp(1.0, 0.26, smooth01((t - 0.80) / 0.20)) : 1.0) * mgBulge
  );

  // --- 2. LG Path (Lateral Condyle -> Slightly HIGHER lateral head tapering onto unified aponeurosis) ---
  const lgMid = soleusMidPostWorld.clone().addScaledVector(medAxis, -0.19).addScaledVector(postAxis, 0.23);
  const lgMergePt = ptAtArc(tricepsCurve, Math.max(0.25, L_triceps - 1.72), L_triceps).addScaledVector(medAxis, -0.05).addScaledVector(postAxis, 0.025);
  const lgCurve = mkCurve([latFemCondylePostWorld, lgMid, lgMergePt, pCalcInsert]);
  const L_lgTot = lgCurve.getLength();
  const s_lgEnd = Math.max(0.50, L_lgTot - 1.72);
  const lgBulge = clamp(Math.pow(2.15 / Math.max(0.8, s_lgEnd), 0.54), 0.80, 1.42);

  updateEllipticalBelly(
    layers.lgBelly,
    lgCurve,
    0.0,
    s_lgEnd,
    L_lgTot,
    24,
    16,
    medAxis,
    (t) => (0.05 + 0.168 * Math.sin(Math.pow(t, 0.72) * Math.PI * 0.94 + 0.05)) * (t > 0.80 ? lerp(1.0, 0.34, smooth01((t - 0.80) / 0.20)) : 1.0) * lgBulge,
    (t) => (0.046 + 0.126 * Math.sin(Math.pow(t, 0.72) * Math.PI * 0.94 + 0.05)) * (t > 0.80 ? lerp(1.0, 0.26, smooth01((t - 0.80) / 0.20)) : 1.0) * lgBulge
  );

  // --- 3. Monoarticular Soleus (Wide horseshoe belly flanking MG/LG, descending LOW into anterior wall of Achilles) ---
  const solTop = soleusFibHeadWorld.clone().lerp(soleusTibLineWorld, 0.50).addScaledVector(postAxis, 0.04);
  const solDistMerge = ptAtArc(tricepsCurve, Math.max(0.45, L_triceps - 0.88), L_triceps).addScaledVector(antAxis, 0.045);
  const solCurve = mkCurve([solTop, soleusMidPostWorld.clone().addScaledVector(postAxis, 0.055), solDistMerge, pCalcInsert]);
  const L_solTot = solCurve.getLength();
  const s_solEnd = Math.max(0.55, L_solTot - 0.88);
  const solBulge = clamp(Math.pow(2.40 / Math.max(0.8, s_solEnd), 0.54), 0.80, 1.44);

  updateEllipticalBelly(
    layers.soleusBelly,
    solCurve,
    0.0,
    s_solEnd,
    L_solTot,
    26,
    18,
    medAxis,
    (t) => (0.095 + 0.285 * Math.sin(Math.pow(t, 0.65) * Math.PI * 0.93 + 0.06)) * (t > 0.78 ? lerp(1.0, 0.36, smooth01((t - 0.78) / 0.22)) : 1.0) * solBulge,
    (t) => (0.062 + 0.132 * Math.sin(Math.pow(t, 0.65) * Math.PI * 0.93 + 0.06)) * (t > 0.78 ? lerp(1.0, 0.28, smooth01((t - 0.78) / 0.22)) : 1.0) * solBulge
  );

  // Golden Central Tendon (CT) merging seamlessly into anterior wall of unified Achilles tendon
  const ctTop = ptAtArc(solCurve, 0.30, L_solTot).addScaledVector(postAxis, 0.08);
  const ctBot = ptAtArc(tricepsCurve, Math.max(0.45, L_triceps - 0.92), L_triceps).addScaledVector(antAxis, 0.032);
  updateTubeFromCurve(layers.soleusCentralTendon, mkCurve([ctTop, ctTop.clone().lerp(ctBot, 0.5).addScaledVector(postAxis, 0.02), ctBot]), 22, 10, (t) => ({ rx: lerp(0.056, 0.042, t), rz: lerp(0.086, 0.040, t) }), medAxis);

  // Silver Medial Aponeurosis (MA) & Lateral Aponeurosis (LA)
  const maCurve = mkCurve([
    soleusTibLineWorld.clone().addScaledVector(postAxis, 0.04),
    soleusMidPostWorld.clone().addScaledVector(medAxis, 0.24).addScaledVector(antAxis, 0.02),
    ptAtArc(solCurve, s_solEnd * 0.85, L_solTot).addScaledVector(medAxis, 0.10),
  ]);
  updateTubeFromCurve(layers.soleusMedialApo, maCurve, 18, 8, (t) => ({ rx: 0.024, rz: lerp(0.11, 0.045, t) }), medAxis);

  const laCurve = mkCurve([
    soleusFibHeadWorld.clone().addScaledVector(postAxis, 0.04),
    soleusMidPostWorld.clone().addScaledVector(medAxis, -0.24).addScaledVector(antAxis, 0.02),
    ptAtArc(solCurve, s_solEnd * 0.85, L_solTot).addScaledVector(medAxis, -0.10),
  ]);
  updateTubeFromCurve(layers.soleusLateralApo, laCurve, 18, 8, (t) => ({ rx: 0.024, rz: lerp(0.10, 0.045, t) }), medAxis);

  // Cyan GS Intermuscular Shear Plane between deep face of MG/LG and Soleus
  const gsShift = clinicalActive && clinicalProcedure === 'tennisLegUs' ? Math.sin(animTimeSec * 4) * 0.05 : 0;
  const gsTop = soleusMidPostWorld.clone().addScaledVector(postAxis, 0.155);
  const gsBot = soleusDistPostWorld.clone().addScaledVector(postAxis, 0.135 + gsShift * 0.4);
  updateTubeFromCurve(layers.gastrocSoleusInterface, mkCurve([gsTop, gsTop.clone().lerp(gsBot, 0.5).addScaledVector(postAxis, 0.015), gsBot]), 18, 10, (t) => ({ rx: lerp(0.28, 0.17, t), rz: 0.016 }), medAxis);

  // --- 4. Plantaris Tendon (subtle cord hugging medial border of unified Achilles tendon) ---
  const plCurve = mkCurve([
    latFemCondylePostWorld.clone().addScaledVector(postAxis, 0.04),
    soleusMidPostWorld.clone().addScaledVector(medAxis, 0.15).addScaledVector(postAxis, 0.17),
    ptAtArc(tricepsCurve, Math.max(0.4, L_triceps - 0.90), L_triceps).addScaledVector(medAxis, 0.155).addScaledVector(antAxis, 0.02),
    calcanealTubMedWorld.clone().addScaledVector(medAxis, 0.055),
  ]);
  updateTubeFromCurve(layers.plantarisTendon, plCurve, 24, 8, () => ({ rx: 0.013, rz: 0.013 }), medAxis);

  // --- 5. Deep Posterior Synergists ---
  updateTubeFromCurve(layers.tibPostMesh, mkCurve([soleusTibLineWorld.clone().addScaledVector(antAxis, 0.08), soleusDistPostWorld.clone().addScaledVector(medAxis, 0.14).addScaledVector(antAxis, 0.12), calcanealTubMedWorld.clone().addScaledVector(antAxis, 0.34)]), 16, 10, (t) => ({ rx: Math.sin(t * Math.PI) * 0.09 + 0.03, rz: 0.06 }), medAxis);
  updateTubeFromCurve(layers.fhlMesh, mkCurve([soleusFibHeadWorld.clone().addScaledVector(antAxis, 0.08), soleusDistPostWorld.clone().addScaledVector(medAxis, -0.08).addScaledVector(antAxis, 0.12), calcanealTubMedWorld.clone().addScaledVector(antAxis, 0.25)]), 16, 10, (t) => ({ rx: Math.sin(t * Math.PI) * 0.085 + 0.03, rz: 0.055 }), medAxis);
  updateTubeFromCurve(layers.peronealsMesh, mkCurve([soleusFibHeadWorld.clone().addScaledVector(medAxis, -0.12), soleusDistPostWorld.clone().addScaledVector(medAxis, -0.26).addScaledVector(antAxis, 0.04), calcanealTubLatWorld.clone().addScaledVector(medAxis, -0.12).addScaledVector(antAxis, 0.18)]), 16, 10, (t) => ({ rx: Math.sin(t * Math.PI) * 0.08 + 0.03, rz: 0.05 }), medAxis);

  // --- 6. 7 Injury Overlays (4 grades) ---
  const achWaistPt = ptAtArc(tricepsCurve, Math.max(0.25, L_triceps - 0.55), L_triceps);
  layers.injuryGroup.visible = Boolean(activeInjuryId) && !clinicalActive;
  if (layers.injuryGroup.visible) {
    const gScale = 0.72 + injuryGrade * 0.22;
    let pInj = ptAtArc(mgCurve, s_mgEnd * 0.90, L_mgTot);
    if (activeInjuryId === 'mgFreeAponeurosis') pInj = ptAtArc(tricepsCurve, Math.max(0.3, L_triceps - 1.32), L_triceps);
    else if (activeInjuryId === 'soleusCentralTendon') pInj = ctTop.clone().lerp(ctBot, 0.45);
    else if (activeInjuryId === 'soleusMedialLatApo') pInj = ptAtArc(laCurve, 0.45 * laCurve.getLength(), laCurve.getLength());
    else if (activeInjuryId === 'soleusMyofascial') pInj = ptAtArc(solCurve, s_solEnd * 0.55, L_solTot).addScaledVector(postAxis, 0.16);
    else if (activeInjuryId === 'plantarisRupture') pInj = plCurve.getPointAt(0.55);
    else if (activeInjuryId === 'achillesMtjRupture') pInj = achWaistPt;

    layers.injRing.position.copy(pInj);
    layers.injRing.scale.setScalar(gScale);
    layers.injRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), postAxis);
    layers.injFluid.position.copy(pInj).addScaledVector(postAxis, 0.05);
    layers.injFluid.scale.set(0.85 * gScale, (activeInjuryId === 'mgMyoaponeurotic' || activeInjuryId === 'mgFreeAponeurosis') ? 1.45 * gScale : 0.75 * gScale, 0.5 * gScale);
    layers.injFluid.visible = injuryGrade >= 2;
    layers.injCore.position.copy(pInj);
    layers.injCore.scale.set(0.8 * gScale, activeInjuryId === 'soleusCentralTendon' ? 1.35 * gScale : 0.45, 0.8 * gScale);
    layers.injCore.visible = activeInjuryId === 'soleusCentralTendon' || injuryGrade >= 3;
  }

  // --- 7. Clinical / Surgical Animations ---
  layers.clinicalGroup.visible = clinicalActive;
  if (clinicalActive) {
    const isAchilles = clinicalProcedure === 'achillesRepair';
    layers.repairGapHalo.visible = isAchilles;
    layers.repairSutures.forEach((sm, idx) => {
      sm.visible = isAchilles && clinicalProgress > 0.22;
      sm.position.copy(achWaistPt).addScaledVector(medAxis, (idx - 1.5) * 0.048);
      sm.scale.set(1, clamp((clinicalProgress - 0.15) * 1.4, 0.25, 1.0), 1);
    });
    layers.repairGapHalo.position.copy(achWaistPt);
    layers.repairGapHalo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), postAxis);

    layers.shearUpArrow.visible = !isAchilles && clinicalProgress > 0.35;
    layers.shearDownArrow.visible = !isAchilles && clinicalProgress > 0.35;
    const osc = Math.sin(animTimeSec * 4.5) * 0.14;
    const usMid = soleusDistPostWorld.clone().addScaledVector(postAxis, 0.24);
    layers.shearUpArrow.position.copy(usMid).addScaledVector(medAxis, 0.12).add(new THREE.Vector3(0, osc, 0));
    layers.shearDownArrow.position.copy(usMid).addScaledVector(medAxis, -0.12).add(new THREE.Vector3(0, -osc, 0));
    layers.shearDownArrow.rotation.z = Math.PI;
  }

  // --- 9. Energy Flow Chevrons & 3D Axial Ring ---
  if (layers.energyGroup.visible) {
    const flowPhase = (animTimeSec * 0.55) % 1;
    layers.energyChevrons.forEach((c, i) => {
      const f = frameAtArc(solCurve, ((i / 5 + flowPhase) % 1) * L_solTot, L_solTot, medAxis);
      c.position.copy(f.pt).addScaledVector(postAxis, 0.36);
      const dir = f.tangent.clone();
      if (energyDirection === 'ankle-to-knee') dir.negate();
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      c.scale.setScalar(0.65 + (energyIntensity / 100) * 0.45);
    });
  }

  const sAx = clamp(lerp(0.25, L_solTot - 0.25, axialLevel), 0.25, L_solTot - 0.25);
  const fAx = frameAtArc(solCurve, sAx, L_solTot, medAxis);
  layers.axialRingGroup.position.copy(fAx.pt).addScaledVector(postAxis, 0.10);
  layers.axialRingGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fAx.tangent.clone().negate());
}

export function setCalfMuscleOpacity(viewer, mgOp, solOp) {
  const L = viewer.activeRig?.layers;
  if (!L) return;
  if (mgOp !== undefined) {
    const o = clamp(Number(mgOp), 0, 1);
    viewer.setModuleState({ mgOpacity: o });
    [L.mgBelly, L.lgBelly].forEach((m) => {
      m.material.opacity = o;
      m.material.transparent = o < 0.99;
      m.material.depthWrite = o > 0.80;
      m.visible = o > 0.02;
    });
  }
  if (solOp !== undefined) {
    const o = clamp(Number(solOp), 0, 1);
    viewer.setModuleState({ soleusOpacity: o });
    L.soleusBelly.material.opacity = o;
    L.soleusBelly.material.transparent = o < 0.99;
    L.soleusBelly.material.depthWrite = o > 0.80;
    L.soleusBelly.visible = o > 0.02;
  }
}

export function createCalfRigPlugin() {
  return {
    id: 'calf',
    showAnkleSkeleton: true,
    cameraPresets: CALF_CAMERA_PRESETS,
    visualPresets: CALF_VISUAL_PRESETS,
    defaultCameraPreset: 'obliquePosterior',
    defaultVisualPreset: 'xrayAponeurosis',
    defaultLayers: {
      gastroc: true,
      soleus: true,
      achilles: true,
      plantaris: true,
      gsInterface: true,
      synergists: false,
      energyFlow: true,
      axialRing: true,
    },
    defaultModuleState: {
      mgOpacity: 0.28,
      soleusOpacity: 0.34,
      activeInjuryId: null,
      injuryGrade: 2,
      clinicalActive: false,
      clinicalProcedure: 'achillesRepair',
      clinicalProgress: 0.25,
      axialLevel: 0.44,
      energyDirection: 'quasi-static',
      energyIntensity: 25,
    },
    build: buildCalfSystem,
    update: updateCalfSystem,
    registerStructures(rig, reg) {
      const L = rig.layers;
      reg('mgBelly', [L.mgBelly], [L.mgBelly.material]);
      reg('lgBelly', [L.lgBelly], [L.lgBelly.material]);
      reg('gastrocSoleusInterface', [L.gastrocSoleusInterface], [L.gastrocSoleusInterface.material]);
      reg('soleusBelly', [L.soleusBelly], [L.soleusBelly.material]);
      reg('soleusCentralTendon', [L.soleusCentralTendon], [L.soleusCentralTendon.material]);
      reg('soleusMedialApo', [L.soleusMedialApo], [L.soleusMedialApo.material]);
      reg('soleusLateralApo', [L.soleusLateralApo], [L.soleusLateralApo.material]);
      reg('achillesTendon', [L.achillesTendon], [L.achillesTendon.material]);
      reg('plantarisTendon', [L.plantarisTendon], [L.plantarisTendon.material]);
      reg('tibialisPosterior', [L.tibPostMesh], [L.tibPostMesh.material]);
      reg('flexorHallucisLongus', [L.fhlMesh], [L.fhlMesh.material]);
      reg('peroneals', [L.peronealsMesh], [L.peronealsMesh.material]);
    },
    applyVisualPresetExtras(viewer, preset) {
      setCalfMuscleOpacity(viewer, preset.mgOpacity, preset.soleusOpacity);
    },
    setLayerVisibility(viewer, key, vis) {
      const L = viewer.activeRig?.layers;
      if (!L) return false;
      if (key === 'gastroc') {
        L.gastrocGroup.visible = vis;
        return true;
      }
      if (key === 'soleus') {
        L.soleusGroup.visible = vis;
        return true;
      }
      if (key === 'achilles') {
        L.achillesGroup.visible = vis;
        return true;
      }
      if (key === 'plantaris') {
        L.plantarisGroup.visible = vis;
        return true;
      }
      if (key === 'gsInterface') {
        L.gsInterfaceGroup.visible = vis;
        return true;
      }
      if (key === 'synergists') {
        L.synergists.visible = vis;
        ['tibialisPosterior', 'flexorHallucisLongus', 'peroneals'].forEach((id) => viewer.setStructureVisible(id, vis, false));
        return true;
      }
      if (key === 'energyFlow') {
        L.energyGroup.visible = vis;
        return true;
      }
      if (key === 'axialRing') {
        L.axialRingGroup.visible = vis;
        return true;
      }
      return false;
    },
    needsContinuousSync(viewer) {
      const ms = viewer.state.moduleState;
      return Boolean(viewer.state.layers.energyFlow || ms.activeInjuryId || ms.clinicalActive);
    },
  };
}
