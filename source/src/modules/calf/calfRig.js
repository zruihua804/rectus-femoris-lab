/**
 * modules/calf/calfRig.js
 * Independent posterior-leg 3D anatomical rig plugin for LowerLimbViewer (`showAnkleSkeleton: true`):
 *   - Gastrocnemius MG (medial femoral condyle origin) & LG (lateral condyle origin) + broad GA/FGA sheet
 *   - Cyan Gastrocnemius-Soleus intermuscular shear interface (GS Interface)
 *   - Monoarticular Soleus (tibia/fibula origin ONLY -> strictly invariant to knee flexion!)
 *     with 3 internal aponeuroses: Golden Central Tendon (CT), Medial Aponeurosis (MA), Lateral Aponeurosis (LA)
 *   - 3 helically twisted Achilles subtendons (MG ~28°, LG ~136°, SOL ~129° per Pękala 2017)
 *   - Plantaris tendon + posterolateral Sural Nerve + 3 deep posterior synergists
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
  obliquePosterior: { pos: [-3.9, -5.8, -5.8], target: [-0.02, -6.15, -0.22] },
  posterior: { pos: [-0.02, -6.1, -7.2], target: [-0.02, -6.15, -0.22] },
  medial: { pos: [6.8, -6.15, -0.5], target: [0.02, -6.2, -0.18] },
  lateral: { pos: [-6.8, -6.15, -0.5], target: [-0.06, -6.2, -0.18] },
  soleusClose: { pos: [-2.8, -5.5, -3.8], target: [-0.04, -5.9, -0.22] },
  achillesClose: { pos: [-2.4, -7.35, -3.0], target: [-0.02, -7.55, -0.35] },
  rehabStep: { pos: [-9.8, -4.6, -4.2], target: [0.15, -5.6, 0.25] },
  rehabSeated: { pos: [-11.5, -3.2, -2.5], target: [0.35, -4.6, 2.2] },
  rehabWall: { pos: [-11.8, -4.2, -3.8], target: [0.25, -5.2, 0.4] },
};

export const CALF_VISUAL_PRESETS = {
  fullAnatomy: {
    labelZh: '全层实体解剖',
    boneOpacity: 1.0,
    mgOpacity: 0.90,
    soleusOpacity: 0.90,
    layers: { bones: true, gastroc: true, soleus: true, achilles: true, plantaris: true, suralNerve: true, gsInterface: true, synergists: false },
  },
  xrayAponeurosis: {
    labelZh: '透视三腱膜与扭转跟腱',
    boneOpacity: 0.80,
    mgOpacity: 0.28,
    soleusOpacity: 0.34,
    layers: { bones: true, gastroc: true, soleus: true, achilles: true, plantaris: true, suralNerve: true, gsInterface: true, synergists: false },
  },
  soleusFocus: {
    labelZh: '隐藏腓肠肌 · 专看比目鱼肌',
    boneOpacity: 0.86,
    mgOpacity: 0.0,
    soleusOpacity: 0.36,
    layers: { bones: true, gastroc: false, soleus: true, achilles: true, plantaris: true, suralNerve: true, gsInterface: true, synergists: false },
  },
  tendonSkeleton: {
    labelZh: '纯腱膜与神经骨架',
    boneOpacity: 0.55,
    mgOpacity: 0.06,
    soleusOpacity: 0.06,
    layers: { bones: true, gastroc: true, soleus: true, achilles: true, plantaris: true, suralNerve: true, gsInterface: true, synergists: false },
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

export function buildCalfSystem(mats) {
  const root = new THREE.Group();

  // 1. Gastrocnemius Group (MG + LG + broad GA/FGA aponeurosis sheet + GS shear interface)
  const gastrocGroup = new THREE.Group();
  const mgBelly = new THREE.Mesh(createGridBufferGeometry(24, 14, true), mats.calfMgMuscle.clone());
  tagAnatomy(mgBelly, 'mgBelly');
  const lgBelly = new THREE.Mesh(createGridBufferGeometry(22, 14, true), mats.calfLgMuscle.clone());
  tagAnatomy(lgBelly, 'lgBelly');
  const gastrocAponeurosis = new THREE.Mesh(createGridBufferGeometry(20, 10, true), mats.tendonSilver.clone());
  tagAnatomy(gastrocAponeurosis, 'gastrocAponeurosis');
  gastrocGroup.add(mgBelly, lgBelly, gastrocAponeurosis);
  root.add(gastrocGroup);

  const gsInterfaceGroup = new THREE.Group();
  const gastrocSoleusInterface = new THREE.Mesh(createGridBufferGeometry(18, 10, true), mats.gsInterfacePlane.clone());
  tagAnatomy(gastrocSoleusInterface, 'gastrocSoleusInterface');
  gsInterfaceGroup.add(gastrocSoleusInterface);
  root.add(gsInterfaceGroup);

  // 2. Soleus Group (Belly + Golden Central Tendon CT + Silver MA & LA aponeuroses)
  const soleusGroup = new THREE.Group();
  const soleusBelly = new THREE.Mesh(createGridBufferGeometry(24, 16, true), mats.calfSoleusMuscle.clone());
  tagAnatomy(soleusBelly, 'soleusBelly');
  const soleusCentralTendon = new THREE.Mesh(createGridBufferGeometry(22, 10, true), mats.centralTendon.clone());
  tagAnatomy(soleusCentralTendon, 'soleusCentralTendon');
  const soleusMedialApo = new THREE.Mesh(createGridBufferGeometry(18, 8, true), mats.tendonSilver.clone());
  tagAnatomy(soleusMedialApo, 'soleusMedialApo');
  const soleusLateralApo = new THREE.Mesh(createGridBufferGeometry(18, 8, true), mats.tendonSilver.clone());
  tagAnatomy(soleusLateralApo, 'soleusLateralApo');
  soleusGroup.add(soleusBelly, soleusCentralTendon, soleusMedialApo, soleusLateralApo);
  root.add(soleusGroup);

  // 3. Helically Twisted Achilles Subtendons (MG ~28°, LG ~136°, SOL ~129°)
  const achillesGroup = new THREE.Group();
  const achillesMgSubtendon = new THREE.Mesh(createGridBufferGeometry(20, 10, true), mats.achillesMgMat.clone());
  tagAnatomy(achillesMgSubtendon, 'achillesMgSubtendon');
  const achillesLgSubtendon = new THREE.Mesh(createGridBufferGeometry(20, 10, true), mats.achillesLgMat.clone());
  tagAnatomy(achillesLgSubtendon, 'achillesLgSubtendon');
  const achillesSolSubtendon = new THREE.Mesh(createGridBufferGeometry(20, 10, true), mats.achillesSolMat.clone());
  tagAnatomy(achillesSolSubtendon, 'achillesSolSubtendon');
  achillesGroup.add(achillesMgSubtendon, achillesLgSubtendon, achillesSolSubtendon);
  root.add(achillesGroup);

  // 4. Plantaris Tendon & Sural Nerve
  const plantarisGroup = new THREE.Group();
  const plantarisTendon = new THREE.Mesh(createGridBufferGeometry(24, 8, true), mats.axialRingEdge.clone());
  tagAnatomy(plantarisTendon, 'plantarisTendon');
  plantarisGroup.add(plantarisTendon);
  root.add(plantarisGroup);

  const suralGroup = new THREE.Group();
  const suralNerve = new THREE.Mesh(createGridBufferGeometry(22, 8, true), mats.sciaticNerve.clone());
  tagAnatomy(suralNerve, 'suralNerve');
  suralGroup.add(suralNerve);
  root.add(suralGroup);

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
  const suralShield = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.90, 12), mats.aclCleavage.clone());
  const shearUpArrow = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 10), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
  const shearDownArrow = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 10), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
  clinicalGroup.add(repairGapHalo, suralShield, shearUpArrow, shearDownArrow);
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
      gastrocAponeurosis,
      gsInterfaceGroup,
      gastrocSoleusInterface,
      soleusGroup,
      soleusBelly,
      soleusCentralTendon,
      soleusMedialApo,
      soleusLateralApo,
      achillesGroup,
      achillesMgSubtendon,
      achillesLgSubtendon,
      achillesSolSubtendon,
      plantarisGroup,
      plantarisTendon,
      suralGroup,
      suralNerve,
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
      suralShield,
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
    suralProxWorld,
    suralDistWorld,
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

  // Constant-length free Achilles subtendons (excursion absorbed by contractile bellies!)
  const L_ACH_MG = 1.24;
  const L_ACH_LG = 1.32;
  const L_ACH_SOL = 0.96;

  // --- 1. MG Path (Medial Condyle -> Posteromedial Calf -> Superficial Lateral Calcaneus ~28° twist) ---
  const mgMid = soleusMidPostWorld.clone().addScaledVector(medAxis, 0.21).addScaledVector(postAxis, 0.26);
  const mgDist = soleusDistPostWorld.clone().addScaledVector(medAxis, 0.14).addScaledVector(postAxis, 0.18);
  const mgCurve = mkCurve([medFemCondylePostWorld, mgMid, mgDist, calcanealTubPostWorld.clone().addScaledVector(postAxis, 0.05)]);
  const L_mgTot = mgCurve.getLength();
  const s_mgEnd = Math.max(0.45, L_mgTot - L_ACH_MG);
  const mgBulge = clamp(Math.pow(2.55 / Math.max(0.8, s_mgEnd), 0.56), 0.78, 1.48);

  updateEllipticalBelly(
    layers.mgBelly,
    mgCurve,
    0.0,
    s_mgEnd * 0.94,
    L_mgTot,
    24,
    14,
    medAxis,
    (t) => (0.06 + 0.195 * Math.sin(Math.pow(t, 0.72) * Math.PI)) * mgBulge,
    (t) => (0.055 + 0.145 * Math.sin(Math.pow(t, 0.72) * Math.PI)) * mgBulge
  );

  // --- 2. LG Path (Lateral Condyle -> Posterolateral Calf -> Deep Anterior-Lateral Twist ~136°) ---
  const lgMid = soleusMidPostWorld.clone().addScaledVector(medAxis, -0.22).addScaledVector(postAxis, 0.24);
  const lgDist = soleusDistPostWorld.clone().addScaledVector(medAxis, -0.14).addScaledVector(postAxis, 0.15);
  const lgCurve = mkCurve([latFemCondylePostWorld, lgMid, lgDist, calcanealTubLatWorld.clone().addScaledVector(antAxis, 0.03)]);
  const L_lgTot = lgCurve.getLength();
  const s_lgEnd = Math.max(0.45, L_lgTot - L_ACH_LG);
  const lgBulge = clamp(Math.pow(2.40 / Math.max(0.8, s_lgEnd), 0.56), 0.78, 1.46);

  updateEllipticalBelly(
    layers.lgBelly,
    lgCurve,
    0.0,
    s_lgEnd * 0.92,
    L_lgTot,
    22,
    14,
    medAxis,
    (t) => (0.055 + 0.165 * Math.sin(Math.pow(t, 0.75) * Math.PI)) * lgBulge,
    (t) => (0.05 + 0.125 * Math.sin(Math.pow(t, 0.75) * Math.PI)) * lgBulge
  );

  // Broad GA / FGA sheet lining deep face of MG/LG
  const gaStart = medFemCondylePostWorld.clone().lerp(latFemCondylePostWorld, 0.40).lerp(mgMid, 0.45).addScaledVector(antAxis, 0.08);
  const gaEnd = ptAtArc(mgCurve, s_mgEnd + 0.14, L_mgTot).addScaledVector(medAxis, -0.06).addScaledVector(antAxis, 0.06);
  const gaCurve = mkCurve([gaStart, mgMid.clone().lerp(lgMid, 0.42).addScaledVector(antAxis, 0.09), gaEnd]);
  updateTubeFromCurve(layers.gastrocAponeurosis, gaCurve, 20, 10, (t) => ({ rx: lerp(0.24, 0.14, t), rz: 0.022 }), medAxis);

  // --- 3. Monoarticular Soleus (Tibia/Fibula origin ONLY -> invariant to knee flexion!) ---
  const solTop = soleusFibHeadWorld.clone().lerp(soleusTibLineWorld, 0.50).addScaledVector(postAxis, 0.04);
  const solCurve = mkCurve([solTop, soleusMidPostWorld.clone().addScaledVector(postAxis, 0.06), soleusDistPostWorld.clone().addScaledVector(postAxis, 0.05), calcanealTubMedWorld]);
  const L_solTot = solCurve.getLength();
  const s_solEnd = Math.max(0.45, L_solTot - L_ACH_SOL);
  const solBulge = clamp(Math.pow(2.35 / Math.max(0.8, s_solEnd), 0.56), 0.78, 1.48);

  updateEllipticalBelly(
    layers.soleusBelly,
    solCurve,
    0.0,
    s_solEnd,
    L_solTot,
    24,
    16,
    medAxis,
    (t) => (0.09 + 0.255 * Math.sin(Math.pow(t, 0.68) * Math.PI * 0.92 + 0.08)) * solBulge,
    (t) => (0.065 + 0.145 * Math.sin(Math.pow(t, 0.68) * Math.PI * 0.92 + 0.08)) * solBulge
  );

  // Golden Central Tendon (CT) running down posterior midline of Soleus
  const ctTop = ptAtArc(solCurve, 0.28, L_solTot).addScaledVector(postAxis, 0.08);
  const ctBot = ptAtArc(solCurve, s_solEnd + 0.08, L_solTot).addScaledVector(postAxis, 0.04);
  updateTubeFromCurve(layers.soleusCentralTendon, mkCurve([ctTop, ctTop.clone().lerp(ctBot, 0.5).addScaledVector(postAxis, 0.02), ctBot]), 22, 10, (t) => ({ rx: lerp(0.058, 0.044, t), rz: lerp(0.09, 0.042, t) }), medAxis);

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

  // Cyan GS Intermuscular Shear Plane between Gastroc GA and Soleus CT
  const gsShift = clinicalActive && clinicalProcedure === 'tennisLegUs' ? Math.sin(animTimeSec * 4) * 0.05 : 0;
  const gsTop = soleusMidPostWorld.clone().addScaledVector(postAxis, 0.16);
  const gsBot = soleusDistPostWorld.clone().addScaledVector(postAxis, 0.14 + gsShift * 0.4);
  updateTubeFromCurve(layers.gastrocSoleusInterface, mkCurve([gsTop, gsTop.clone().lerp(gsBot, 0.5).addScaledVector(postAxis, 0.015), gsBot]), 18, 10, (t) => ({ rx: lerp(0.28, 0.17, t), rz: 0.016 }), medAxis);

  // --- 4. Three Helically Twisted Achilles Subtendons (constant lengths!) ---
  const buildHelicalSubtendon = (mesh, pStart, pEnd, twistRad, startRad, endRad, phase0) => {
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const base = pStart.clone().lerp(pEnd, t);
      const ang = phase0 + t * twistRad;
      const swirlR = Math.sin(t * Math.PI) * 0.052;
      base.addScaledVector(medAxis, Math.cos(ang) * swirlR);
      base.addScaledVector(postAxis, Math.sin(ang) * swirlR);
      pts.push(base);
    }
    updateTubeFromCurve(mesh, mkCurve(pts), 20, 10, (t) => ({ rx: lerp(startRad, endRad, t), rz: lerp(startRad * 0.85, endRad * 0.9, t) }), medAxis);
  };

  buildHelicalSubtendon(layers.achillesMgSubtendon, ptAtArc(mgCurve, s_mgEnd, L_mgTot), calcanealTubPostWorld.clone().addScaledVector(medAxis, -0.04).addScaledVector(postAxis, 0.04), 28 * (Math.PI / 180), 0.058, 0.048, 0.2);
  buildHelicalSubtendon(layers.achillesLgSubtendon, ptAtArc(lgCurve, s_lgEnd, L_lgTot), calcanealTubLatWorld.clone().addScaledVector(antAxis, 0.02), -136 * (Math.PI / 180), 0.052, 0.042, 2.3);
  buildHelicalSubtendon(layers.achillesSolSubtendon, ptAtArc(solCurve, s_solEnd, L_solTot), calcanealTubMedWorld.clone().addScaledVector(antAxis, 0.02), -129 * (Math.PI / 180), 0.068, 0.056, -1.6);

  // --- 5. Plantaris Tendon & Sural Nerve ---
  const plCurve = mkCurve([
    latFemCondylePostWorld.clone().addScaledVector(postAxis, 0.04),
    soleusMidPostWorld.clone().addScaledVector(medAxis, 0.14).addScaledVector(postAxis, 0.18),
    soleusDistPostWorld.clone().addScaledVector(medAxis, 0.16).addScaledVector(postAxis, 0.08),
    calcanealTubMedWorld.clone().addScaledVector(medAxis, 0.07),
  ]);
  updateTubeFromCurve(layers.plantarisTendon, plCurve, 24, 8, () => ({ rx: 0.017, rz: 0.017 }), medAxis);

  const snCurve = mkCurve([
    suralProxWorld,
    soleusMidPostWorld.clone().addScaledVector(medAxis, -0.08).addScaledVector(postAxis, 0.44),
    suralDistWorld.clone().addScaledVector(postAxis, 0.12),
    calcanealTubLatWorld.clone().addScaledVector(medAxis, -0.18).addScaledVector(postAxis, 0.04),
  ]);
  updateTubeFromCurve(layers.suralNerve, snCurve, 22, 8, () => ({ rx: 0.022, rz: 0.022 }), medAxis);

  // --- 6. Deep Posterior Synergists ---
  updateTubeFromCurve(layers.tibPostMesh, mkCurve([soleusTibLineWorld.clone().addScaledVector(antAxis, 0.08), soleusDistPostWorld.clone().addScaledVector(medAxis, 0.14).addScaledVector(antAxis, 0.12), calcanealTubMedWorld.clone().addScaledVector(antAxis, 0.34)]), 16, 10, (t) => ({ rx: Math.sin(t * Math.PI) * 0.09 + 0.03, rz: 0.06 }), medAxis);
  updateTubeFromCurve(layers.fhlMesh, mkCurve([soleusFibHeadWorld.clone().addScaledVector(antAxis, 0.08), soleusDistPostWorld.clone().addScaledVector(medAxis, -0.08).addScaledVector(antAxis, 0.12), calcanealTubMedWorld.clone().addScaledVector(antAxis, 0.25)]), 16, 10, (t) => ({ rx: Math.sin(t * Math.PI) * 0.085 + 0.03, rz: 0.055 }), medAxis);
  updateTubeFromCurve(layers.peronealsMesh, mkCurve([soleusFibHeadWorld.clone().addScaledVector(medAxis, -0.12), soleusDistPostWorld.clone().addScaledVector(medAxis, -0.26).addScaledVector(antAxis, 0.04), calcanealTubLatWorld.clone().addScaledVector(medAxis, -0.12).addScaledVector(antAxis, 0.18)]), 16, 10, (t) => ({ rx: Math.sin(t * Math.PI) * 0.08 + 0.03, rz: 0.05 }), medAxis);

  // --- 7. 7 Injury Overlays (4 grades) ---
  layers.injuryGroup.visible = Boolean(activeInjuryId) && !clinicalActive;
  if (layers.injuryGroup.visible) {
    const gScale = 0.72 + injuryGrade * 0.22;
    let pInj = ptAtArc(mgCurve, s_mgEnd * 0.90, L_mgTot);
    if (activeInjuryId === 'mgFreeAponeurosis') pInj = ptAtArc(mgCurve, s_mgEnd + 0.18, L_mgTot);
    else if (activeInjuryId === 'soleusCentralTendon') pInj = ctTop.clone().lerp(ctBot, 0.45);
    else if (activeInjuryId === 'soleusMedialLatApo') pInj = ptAtArc(laCurve, 0.45 * laCurve.getLength(), laCurve.getLength());
    else if (activeInjuryId === 'soleusMyofascial') pInj = ptAtArc(solCurve, s_solEnd * 0.55, L_solTot).addScaledVector(postAxis, 0.16);
    else if (activeInjuryId === 'plantarisRupture') pInj = plCurve.getPointAt(0.55);
    else if (activeInjuryId === 'achillesMtjRupture') pInj = ptAtArc(solCurve, s_solEnd + 0.52, L_solTot);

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

  // --- 8. Clinical / Surgical Animations ---
  layers.clinicalGroup.visible = clinicalActive;
  if (clinicalActive) {
    const achMid = ptAtArc(solCurve, s_solEnd + 0.48, L_solTot);
    const isAchilles = clinicalProcedure === 'achillesRepair';
    layers.repairGapHalo.visible = isAchilles;
    layers.suralShield.visible = isAchilles;
    layers.repairSutures.forEach((sm, idx) => {
      sm.visible = isAchilles && clinicalProgress > 0.22;
      sm.position.copy(achMid).addScaledVector(medAxis, (idx - 1.5) * 0.055);
      sm.scale.set(1, clamp((clinicalProgress - 0.15) * 1.4, 0.25, 1.0), 1);
    });
    layers.repairGapHalo.position.copy(achMid);
    layers.repairGapHalo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), postAxis);
    layers.suralShield.position.copy(snCurve.getPointAt(0.76));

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
      suralNerve: true,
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
      reg('gastrocAponeurosis', [L.gastrocAponeurosis], [L.gastrocAponeurosis.material]);
      reg('gastrocSoleusInterface', [L.gastrocSoleusInterface], [L.gastrocSoleusInterface.material]);
      reg('soleusBelly', [L.soleusBelly], [L.soleusBelly.material]);
      reg('soleusCentralTendon', [L.soleusCentralTendon], [L.soleusCentralTendon.material]);
      reg('soleusMedialApo', [L.soleusMedialApo], [L.soleusMedialApo.material]);
      reg('soleusLateralApo', [L.soleusLateralApo], [L.soleusLateralApo.material]);
      reg('achillesMgSubtendon', [L.achillesMgSubtendon], [L.achillesMgSubtendon.material]);
      reg('achillesLgSubtendon', [L.achillesLgSubtendon], [L.achillesLgSubtendon.material]);
      reg('achillesSolSubtendon', [L.achillesSolSubtendon], [L.achillesSolSubtendon.material]);
      reg('plantarisTendon', [L.plantarisTendon], [L.plantarisTendon.material]);
      reg('suralNerve', [L.suralNerve], [L.suralNerve.material]);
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
      if (key === 'suralNerve') {
        L.suralGroup.visible = vis;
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
