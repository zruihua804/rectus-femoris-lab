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
import { buildPathologyRig, updatePathologyRig } from '../../core/pathologyViz.js';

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

function updateUnifiedAchillesMesh(mesh, curve, s0, s1, totalLen, segU, segV, axisRef, uStart = 0, uEnd = 1) {
  const frames = computeCurveFramesArc(curve, s0, s1, totalLen, segU, axisRef);
  const pos = mesh.geometry.attributes.position;
  for (let i = 0; i <= segU; i++) {
    const f = frames[i];
    const u = lerp(uStart, uEnd, i / segU); // 0 = proximal broad aponeurotic fan, 1 = flared calcaneal enthesis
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
  // Split rupture stumps (identical cross-section profile) shown in G3/G4 rupture & surgical Krackow repair!
  const achillesProxStump = new THREE.Mesh(createGridBufferGeometry(22, 20, true), mats.achillesUnified.clone());
  tagAnatomy(achillesProxStump, 'achillesTendon');
  achillesProxStump.visible = false;
  const achillesDistStump = new THREE.Mesh(createGridBufferGeometry(16, 20, true), mats.achillesUnified.clone());
  tagAnatomy(achillesDistStump, 'achillesTendon');
  achillesDistStump.visible = false;
  achillesGroup.add(achillesTendon, achillesProxStump, achillesDistStump);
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

  // 6. Dual-Mode 3D Pathology & MRI-STIR Visualization Rig (ZERO floating red rings!)
  const pathViz = buildPathologyRig(mats);
  root.add(pathViz.group);

  // 7. Clinical / Surgical Sequences (True 4-Strand Krackow Locking-Loop Repair + Epitendinous + Paratenon & Tennis Leg US)
  const clinicalGroup = new THREE.Group();
  clinicalGroup.visible = false;
  const sutureBlueMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35, roughness: 0.32, metalness: 0.1 });
  const sutureGreenMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x047857, emissiveIntensity: 0.35, roughness: 0.32, metalness: 0.1 });
  const epiMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x475569, emissiveIntensity: 0.18, roughness: 0.36 });
  const paratenonMat = new THREE.MeshPhysicalMaterial({ color: 0xcbd5e1, emissive: 0x1e293b, emissiveIntensity: 0.12, roughness: 0.42, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide });
  const hematomaMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0x450a0a, emissiveIntensity: 0.32, roughness: 0.38, transparent: true, opacity: 0.72, depthWrite: false });
  const tuftMat = new THREE.MeshStandardMaterial({ color: 0xf5d0c5, emissive: 0x4c0519, emissiveIntensity: 0.12, roughness: 0.55 });

  const krackowProxMed = new THREE.Mesh(createGridBufferGeometry(36, 6, true), sutureBlueMat);
  const krackowProxLat = new THREE.Mesh(createGridBufferGeometry(36, 6, true), sutureGreenMat);
  const krackowDistMed = new THREE.Mesh(createGridBufferGeometry(32, 6, true), sutureBlueMat);
  const krackowDistLat = new THREE.Mesh(createGridBufferGeometry(32, 6, true), sutureGreenMat);
  const sutureBridgeMed = new THREE.Mesh(createGridBufferGeometry(12, 6, true), sutureBlueMat);
  const sutureBridgeLat = new THREE.Mesh(createGridBufferGeometry(12, 6, true), sutureGreenMat);
  const epitendinousCollar = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.011, 8, 28), epiMat);
  const sutureKnotMed = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), sutureBlueMat);
  const sutureKnotLat = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), sutureGreenMat);
  const paratenonFlapMed = new THREE.Mesh(createGridBufferGeometry(14, 8, true), paratenonMat);
  const paratenonFlapLat = new THREE.Mesh(createGridBufferGeometry(14, 8, true), paratenonMat);
  const ruptureHematoma = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), hematomaMat);
  const mopEndTufts = [];
  for (let i = 0; i < 8; i++) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.13, 6), tuftMat);
    mopEndTufts.push(tuft);
    clinicalGroup.add(tuft);
  }
  const shearUpArrow = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 10), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
  const shearDownArrow = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 10), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
  clinicalGroup.add(
    krackowProxMed, krackowProxLat, krackowDistMed, krackowDistLat,
    sutureBridgeMed, sutureBridgeLat, epitendinousCollar, sutureKnotMed, sutureKnotLat,
    paratenonFlapMed, paratenonFlapLat, ruptureHematoma, shearUpArrow, shearDownArrow
  );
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
      achillesProxStump,
      achillesDistStump,
      plantarisGroup,
      plantarisTendon,
      synergists: synergistGroup,
      tibPostMesh,
      fhlMesh,
      peronealsMesh,
      pathViz,
      clinicalGroup,
      krackowProxMed,
      krackowProxLat,
      krackowDistMed,
      krackowDistLat,
      sutureBridgeMed,
      sutureBridgeLat,
      epitendinousCollar,
      sutureKnotMed,
      sutureKnotLat,
      paratenonFlapMed,
      paratenonFlapLat,
      ruptureHematoma,
      mopEndTufts,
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
    injuryVizMode = 'anatomy',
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

  // --- 6. 7 Injury Overlays & TRUE 3D Rupture Split ---
  const achWaistPt = ptAtArc(tricepsCurve, Math.max(0.25, L_triceps - 0.55), L_triceps);
  const isRepairMode = clinicalActive && clinicalProcedure === 'achillesRepair';
  const isRuptureInjury = !clinicalActive && activeInjuryId === 'achillesMtjRupture' && injuryGrade >= 3;
  const showSplitAchilles = isRepairMode || isRuptureInjury;

  // Dynamic gap distance: open in Step 1/2 & G3/G4 rupture, smoothly closing to 0 in Step 3!
  let ruptureGap = 0;
  if (isRuptureInjury) {
    ruptureGap = injuryGrade === 4 ? 0.34 : 0.20;
  } else if (isRepairMode) {
    if (clinicalProgress < 0.55) ruptureGap = 0.34;
    else if (clinicalProgress < 0.82) ruptureGap = lerp(0.34, 0.0, smooth01((clinicalProgress - 0.55) / 0.27));
    else ruptureGap = 0.0;
  }

  // Hide intact unified Achilles and display contoured split proximal & distal stumps!
  const sTearRatio = 0.66;
  const sTearMid = lerp(sAchStart, L_triceps, sTearRatio);
  const sProxEnd = Math.max(sAchStart + 0.35, sTearMid - ruptureGap * 0.65);
  const sDistStart = Math.min(L_triceps - 0.25, sTearMid + ruptureGap * 0.35);
  layers.achillesTendon.visible = !showSplitAchilles;
  layers.achillesProxStump.visible = showSplitAchilles;
  layers.achillesDistStump.visible = showSplitAchilles;

  if (showSplitAchilles) {
    updateUnifiedAchillesMesh(layers.achillesProxStump, tricepsCurve, sAchStart, sProxEnd, L_triceps, 22, 20, medAxis, 0, sTearRatio);
    updateUnifiedAchillesMesh(layers.achillesDistStump, tricepsCurve, sDistStart, L_triceps, L_triceps, 16, 20, medAxis, sTearRatio, 1.0);
  }

  const pProxFace = ptAtArc(tricepsCurve, sProxEnd, L_triceps);
  const pDistFace = ptAtArc(tricepsCurve, sDistStart, L_triceps);
  const pGapMid = pProxFace.clone().lerp(pDistFace, 0.5);

  // --- 6b. Dual-Mode 3D Pathology & MRI-STIR Visualization (ZERO red torus rings!) ---
  const showPathViz = Boolean(activeInjuryId) && !clinicalActive;
  if (showPathViz && !isRuptureInjury) {
    let pathSpec = null;
    if (activeInjuryId === 'tennisLeg' || activeInjuryId === 'mgMyoaponeurotic') {
      const tlStart = ptAtArc(mgCurve, s_mgEnd * 0.72, L_mgTot).addScaledVector(postAxis, 0.02);
      const tlEnd = ptAtArc(mgCurve, s_mgEnd * 0.98, L_mgTot).addScaledVector(postAxis, 0.04);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: injuryGrade === 1 ? 'edema' : 'fluidCrescent',
        grade: injuryGrade,
        curve: mkCurve([tlStart, tlStart.clone().lerp(tlEnd, 0.5).addScaledVector(postAxis, 0.02), tlEnd]),
        axisMed: medAxis,
        axisAnt: postAxis,
        radius: { rx: 0.16, rz: 0.085 },
        animTimeSec,
        callout: {
          title: 'Tennis Leg · 腓肠肌内侧交界',
          sub: `G${injuryGrade} · 腓-比交界弯月形积液/血肿`,
          pathologyTagZh: '解剖病理 · 交界血肿',
          mriTagZh: 'MRI STIR · GS 交界液池',
        },
      };
    } else if (activeInjuryId === 'mgFreeAponeurosis') {
      const faMid = ptAtArc(tricepsCurve, Math.max(0.3, L_triceps - 1.32), L_triceps);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: injuryGrade >= 3 ? 'intratendinous' : 'fluidCrescent',
        grade: injuryGrade,
        curve: mkCurve([faMid.clone().add(new THREE.Vector3(0, 0.24, 0)), faMid, faMid.clone().add(new THREE.Vector3(0, -0.24, 0))]),
        axisMed: medAxis,
        axisAnt: postAxis,
        radius: { rx: 0.15, rz: 0.07 },
        animTimeSec,
        callout: {
          title: '腓肠肌游离腱膜损伤',
          sub: `G${injuryGrade} · Pedret 2020 腱膜裂隙`,
          pathologyTagZh: '解剖病理 · 腱膜裂隙',
          mriTagZh: 'MRI STIR · 腱膜高信号',
        },
      };
    } else if (activeInjuryId === 'soleusCentralTendon') {
      pathSpec = {
        vizMode: injuryVizMode,
        kind: 'intratendinous',
        grade: injuryGrade,
        curve: mkCurve([ctTop.clone().lerp(ctBot, 0.20), ctTop.clone().lerp(ctBot, 0.45), ctTop.clone().lerp(ctBot, 0.72)]),
        axisMed: medAxis,
        axisAnt: postAxis,
        radius: { rx: 0.11, rz: 0.10 },
        animTimeSec,
        callout: {
          title: '比目鱼肌中央腱 (CT) 损伤',
          sub: `G${injuryGrade} · 腱内波浪松弛征 · 恢复期偏长`,
          pathologyTagZh: '解剖病理 · 中央腱裂隙',
          mriTagZh: 'MRI STIR · 中央腱高信号',
        },
      };
    } else if (activeInjuryId === 'soleusMedialLatApo') {
      pathSpec = {
        vizMode: injuryVizMode,
        kind: injuryGrade === 1 ? 'edema' : 'mtjTear',
        grade: injuryGrade,
        curve: mkCurve([ptAtArc(laCurve, 0.22 * laCurve.getLength(), laCurve.getLength()), ptAtArc(laCurve, 0.46 * laCurve.getLength(), laCurve.getLength()), ptAtArc(laCurve, 0.70 * laCurve.getLength(), laCurve.getLength())]),
        axisMed: medAxis,
        axisAnt: postAxis,
        radius: { rx: 0.10, rz: 0.085 },
        animTimeSec,
        callout: {
          title: '比目鱼肌内外腱膜损伤',
          sub: `G${injuryGrade} · 外周腱膜羽毛状拉伤`,
          pathologyTagZh: '解剖病理 · 腱膜拉伤',
          mriTagZh: 'MRI STIR · 外周高信号',
        },
      };
    } else if (activeInjuryId === 'soleusMyofascial') {
      const sPt = ptAtArc(solCurve, s_solEnd * 0.55, L_solTot).addScaledVector(postAxis, 0.15);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: 'myofascial',
        grade: injuryGrade,
        curve: mkCurve([sPt.clone().add(new THREE.Vector3(0, 0.28, 0)), sPt, sPt.clone().add(new THREE.Vector3(0, -0.28, 0))]),
        axisMed: medAxis,
        axisAnt: postAxis,
        radius: { rx: 0.15, rz: 0.06 },
        animTimeSec,
        callout: {
          title: '比目鱼肌肌筋膜损伤',
          sub: `G${injuryGrade} · 浅层薄带渗液`,
          pathologyTagZh: '解剖病理 · 肌筋膜渗液',
          mriTagZh: 'MRI STIR · 浅层渗液信号',
        },
      };
    } else if (activeInjuryId === 'plantarisRupture') {
      pathSpec = {
        vizMode: injuryVizMode,
        kind: 'avulsion',
        grade: injuryGrade,
        curve: mkCurve([plCurve.getPointAt(0.42), plCurve.getPointAt(0.55), plCurve.getPointAt(0.68)]),
        gapCenter: plCurve.getPointAt(0.55),
        proxFace: plCurve.getPointAt(0.46),
        distFace: plCurve.getPointAt(0.64),
        gapLen: 0.22,
        axisMed: medAxis,
        axisAnt: postAxis,
        radius: { rx: 0.065, rz: 0.065 },
        animTimeSec,
        callout: {
          title: '跖肌腱 (Plantaris) 断裂',
          sub: `G${injuryGrade} · 跟腱内侧细腱断离渗液`,
          pathologyTagZh: '解剖病理 · 肌腱断裂',
          mriTagZh: 'MRI STIR · 内侧液带',
        },
      };
    } else if (activeInjuryId === 'achillesMtjRupture') {
      // G1–G2: realistic midportion Achilles fusiform tendinopathy (NEVER a fake tear ring!)
      const achTendCurve = mkCurve([
        ptAtArc(tricepsCurve, Math.max(0.2, L_triceps - 0.90), L_triceps),
        achWaistPt,
        ptAtArc(tricepsCurve, Math.max(0.3, L_triceps - 0.24), L_triceps),
      ]);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: 'tendinopathy',
        grade: injuryGrade,
        curve: achTendCurve,
        axisMed: medAxis,
        axisAnt: postAxis,
        radius: { rx: 0.125, rz: 0.11 },
        animTimeSec,
        callout: {
          title: '跟腱中段肌腱病 / 退变',
          sub: `G${injuryGrade} · 乏血供腰部梭形增粗 (2–6 cm)`,
          pathologyTagZh: '解剖病理 · 梭形增粗',
          mriTagZh: 'MRI STIR · 腱内弥散高信号',
        },
      };
    }
    rig.lastInjuryCallout = updatePathologyRig(layers.pathViz, pathSpec);
  } else if (isRuptureInjury) {
    // Keep true 3D split stumps + mop-end tufts + gap hematoma, and display MRI slice/callout cleanly!
    const isMri = injuryVizMode === 'mri';
    layers.ruptureHematoma.material.color.setHex(isMri ? 0x38bdf8 : 0x7f1d1d);
    layers.ruptureHematoma.material.emissive.setHex(isMri ? 0x0ea5e9 : 0x450a0a);
    layers.ruptureHematoma.material.emissiveIntensity = isMri ? 0.85 : 0.25;
    layers.pathViz.group.visible = isMri;
    layers.pathViz.parts.mriSliceGroup.visible = isMri;
    ['edemaCloudMesh', 'tearCleftMesh', 'wavyTendonMesh', 'fluidCrescentMesh', 'thickenedTendonMesh', 'bmeBlobMesh', 'wallBulgeMesh'].forEach((k) => {
      layers.pathViz.parts[k].visible = false;
    });
    layers.pathViz.parts.frayedTufts.forEach((t) => { t.visible = false; });
    if (isMri) {
      layers.pathViz.parts.mriSliceGroup.position.copy(pGapMid);
      layers.pathViz.parts.mriSliceGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0));
      layers.pathViz.parts.mriSliceGroup.scale.setScalar(1.05);
    }
    rig.lastInjuryCallout = {
      visible: true,
      worldPos: pGapMid.clone(),
      modeTag: isMri ? 'MRI STIR · 断端积液裂隙' : '解剖病理 · 真实完全断离',
      title: injuryGrade === 4 ? '跟腱完全断裂 (G4)' : '跟腱大部分/近全断裂 (G3)',
      sub: `双断端毛糙回缩 · 间隙 ~${Math.round(ruptureGap * 100)} mm`,
      accent: isMri ? '#38bdf8' : '#f43f5e',
      isMri,
    };
  } else {
    rig.lastInjuryCallout = updatePathologyRig(layers.pathViz, null);
  }

  // --- 7. Clinical / Surgical Animations (True 4-Strand Krackow Locking-Loop Repair + Paratenon) ---
  layers.clinicalGroup.visible = clinicalActive || isRuptureInjury;
  const fTear = frameAtArc(tricepsCurve, sTearMid, L_triceps, medAxis);
  const upDir = fTear.tangent.clone().negate(); // points proximally upward along Achilles
  const downDir = fTear.tangent.clone();        // points distally toward calcaneus

  // Mop-end frayed collagen tufts & rupture hematoma (shown during open gap!)
  const showOpenGapDetails = showSplitAchilles && ruptureGap > 0.04;
  layers.ruptureHematoma.visible = showOpenGapDetails && (isRuptureInjury || clinicalProgress < 0.30);
  if (layers.ruptureHematoma.visible) {
    layers.ruptureHematoma.position.copy(pGapMid);
    layers.ruptureHematoma.scale.set(1.05, Math.max(0.35, ruptureGap * 3.0), 0.72);
  }
  layers.mopEndTufts.forEach((tuft, i) => {
    tuft.visible = showOpenGapDetails;
    if (!showOpenGapDetails) return;
    const isProx = i < 4;
    const idx = i % 4;
    const offM = (idx - 1.5) * 0.044;
    const offP = ((idx % 2 === 0 ? 1 : -1) * 0.028);
    const base = (isProx ? pProxFace : pDistFace).clone().addScaledVector(medAxis, offM).addScaledVector(postAxis, offP);
    const dir = isProx ? downDir : upDir;
    const lenScale = clamp(ruptureGap / 0.30, 0.25, 1.0);
    tuft.position.copy(base).addScaledVector(dir, 0.05 * lenScale);
    tuft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    tuft.scale.set(1, lenScale, 1);
  });

  // Helper: weave real Krackow locking loops along stump side border + exit toward tear face
  const buildKrackowPoints = (facePt, axisAlong, sideSign, spanLen, drawFrac, segCount) => {
    const rawPts = [];
    const loops = 4;
    rawPts.push(facePt.clone().addScaledVector(medAxis, sideSign * 0.042).addScaledVector(postAxis, 0.068));
    for (let k = 0; k < loops; k++) {
      const f0 = (k + 0.15) / loops;
      const f1 = (k + 0.58) / loops;
      const f2 = (k + 0.85) / loops;
      // Outer locking loop biting tendon border then crossing posteriorly
      rawPts.push(facePt.clone().addScaledVector(axisAlong, spanLen * f0).addScaledVector(medAxis, sideSign * 0.098).addScaledVector(postAxis, 0.070));
      rawPts.push(facePt.clone().addScaledVector(axisAlong, spanLen * f1).addScaledVector(medAxis, sideSign * 0.098).addScaledVector(postAxis, -0.025));
      rawPts.push(facePt.clone().addScaledVector(axisAlong, spanLen * f2).addScaledVector(medAxis, sideSign * 0.055).addScaledVector(postAxis, 0.072));
    }
    rawPts.push(facePt.clone().addScaledVector(axisAlong, spanLen).addScaledVector(medAxis, sideSign * 0.045).addScaledVector(postAxis, 0.070));
    const fullC = mkCurve(rawPts);
    const keepCount = Math.max(2, Math.round(rawPts.length * clamp(drawFrac, 0.08, 1)));
    const subPts = [];
    for (let i = 0; i <= keepCount; i++) {
      subPts.push(fullC.getPointAt((i / keepCount) * clamp(drawFrac, 0.08, 1)));
    }
    return { curve: mkCurve(subPts), segCount };
  };

  const showSutures = isRepairMode && clinicalProgress > 0.22;
  const sutureDraw = clamp((clinicalProgress - 0.22) / 0.32, 0.05, 1.0);
  [layers.krackowProxMed, layers.krackowProxLat, layers.krackowDistMed, layers.krackowDistLat].forEach((m) => { m.visible = showSutures; });
  layers.sutureBridgeMed.visible = showSutures && clinicalProgress > 0.45;
  layers.sutureBridgeLat.visible = showSutures && clinicalProgress > 0.45;
  layers.sutureKnotMed.visible = isRepairMode && clinicalProgress > 0.72;
  layers.sutureKnotLat.visible = isRepairMode && clinicalProgress > 0.72;
  layers.epitendinousCollar.visible = isRepairMode && clinicalProgress > 0.66;

  if (showSutures) {
    const kPM = buildKrackowPoints(pProxFace, upDir, 1, 0.42, sutureDraw, 36);
    const kPL = buildKrackowPoints(pProxFace, upDir, -1, 0.42, sutureDraw, 36);
    const kDM = buildKrackowPoints(pDistFace, downDir, 1, 0.30, sutureDraw, 32);
    const kDL = buildKrackowPoints(pDistFace, downDir, -1, 0.30, sutureDraw, 32);
    updateTubeFromCurve(layers.krackowProxMed, kPM.curve, 36, 6, () => ({ rx: 0.011, rz: 0.011 }), medAxis);
    updateTubeFromCurve(layers.krackowProxLat, kPL.curve, 36, 6, () => ({ rx: 0.011, rz: 0.011 }), medAxis);
    updateTubeFromCurve(layers.krackowDistMed, kDM.curve, 32, 6, () => ({ rx: 0.011, rz: 0.011 }), medAxis);
    updateTubeFromCurve(layers.krackowDistLat, kDL.curve, 32, 6, () => ({ rx: 0.011, rz: 0.011 }), medAxis);

    if (layers.sutureBridgeMed.visible) {
      const bmStart = pProxFace.clone().addScaledVector(medAxis, 0.042).addScaledVector(postAxis, 0.072);
      const bmEnd = pDistFace.clone().addScaledVector(medAxis, 0.042).addScaledVector(postAxis, 0.072);
      updateTubeFromCurve(layers.sutureBridgeMed, mkCurve([bmStart, bmStart.clone().lerp(bmEnd, 0.5).addScaledVector(postAxis, 0.012), bmEnd]), 12, 6, () => ({ rx: 0.012, rz: 0.012 }), medAxis);
      const blStart = pProxFace.clone().addScaledVector(medAxis, -0.042).addScaledVector(postAxis, 0.072);
      const blEnd = pDistFace.clone().addScaledVector(medAxis, -0.042).addScaledVector(postAxis, 0.072);
      updateTubeFromCurve(layers.sutureBridgeLat, mkCurve([blStart, blStart.clone().lerp(blEnd, 0.5).addScaledVector(postAxis, 0.012), blEnd]), 12, 6, () => ({ rx: 0.012, rz: 0.012 }), medAxis);
      layers.sutureKnotMed.position.copy(bmStart.clone().lerp(bmEnd, 0.5).addScaledVector(postAxis, 0.022));
      layers.sutureKnotLat.position.copy(blStart.clone().lerp(blEnd, 0.5).addScaledVector(postAxis, 0.022));
    }

    if (layers.epitendinousCollar.visible) {
      layers.epitendinousCollar.position.copy(pGapMid);
      layers.epitendinousCollar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), downDir);
      layers.epitendinousCollar.scale.set(1.08, 0.84, 1.0);
    }
  }

  // Paratenon flaps: parted wide during Steps 1-3, closed smoothly over repaired Achilles in Step 4!
  const showParatenon = isRepairMode;
  layers.paratenonFlapMed.visible = showParatenon;
  layers.paratenonFlapLat.visible = showParatenon;
  if (showParatenon) {
    const closeFrac = smooth01((clinicalProgress - 0.78) / 0.20);
    const openOff = lerp(0.18, 0.032, closeFrac);
    const postCurve = lerp(0.02, 0.085, closeFrac);
    const pBot = pDistFace.clone().addScaledVector(downDir, 0.28);
    const pTop = pProxFace.clone().addScaledVector(upDir, 0.34);
    const mkFlap = (side) => mkCurve([
      pTop.clone().addScaledVector(medAxis, side * openOff).addScaledVector(postAxis, postCurve),
      pGapMid.clone().addScaledVector(medAxis, side * (openOff * 1.1)).addScaledVector(postAxis, postCurve + 0.01),
      pBot.clone().addScaledVector(medAxis, side * openOff).addScaledVector(postAxis, postCurve),
    ]);
    updateTubeFromCurve(layers.paratenonFlapMed, mkFlap(1), 14, 8, () => ({ rx: lerp(0.025, 0.072, closeFrac), rz: 0.012 }), medAxis);
    updateTubeFromCurve(layers.paratenonFlapLat, mkFlap(-1), 14, 8, () => ({ rx: lerp(0.025, 0.072, closeFrac), rz: 0.012 }), medAxis);
  }

  const isTennisUs = clinicalActive && clinicalProcedure === 'tennisLegUs';
  layers.shearUpArrow.visible = isTennisUs && clinicalProgress > 0.35;
  layers.shearDownArrow.visible = isTennisUs && clinicalProgress > 0.35;
  if (layers.shearUpArrow.visible) {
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
    // Polish: hide intramuscular CT/MA/LA in solid gross-anatomy mode so no tan tip peeks out of distal soleus notch
    const showIntramuscular = o <= 0.85;
    [L.soleusCentralTendon, L.soleusMedialApo, L.soleusLateralApo].forEach((m) => {
      if (m) m.visible = showIntramuscular;
    });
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
