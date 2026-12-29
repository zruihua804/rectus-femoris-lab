/**
 * modules/hamstring/hamRig.js
 * Independent 4-muscle posterior-thigh 3D anatomical rig plugin for LowerLimbViewer:
 *   - BFlh (conjoint tendon, central intramuscular tendon, contractile belly, fascicles, distal tendon)
 *   - BFsh (monoarticular femoral linea aspera origin -> distal T-junction -> fibular head)
 *   - ST   (proximal/distal bellies, oblique tendinous inscription raphe, long cord-like distal tendon -> pes anserinus)
 *   - SM   (distinct superolateral ischial origin, broad flat proximal free tendon, bulky distal belly, 3-arm distal complex)
 *   - Sciatic Nerve -> Tibial + Common Fibular bifurcation
 *   - Posterior-chain synergists (Glute Max, Adductor Magnus, Gastrocnemius)
 *   - 7 Hamstring injury overlays (4 grades) + 2 surgical rigs (Avulsion Anchor Repair & ACL ST Harvest)
 *
 * Every muscle enforces constant-length free tendons (±2-4% elastic compliance) with
 * volume-conserving contractile bellies along independent physical arc-length splines!
 */
import * as THREE from 'three';
import {
  clamp,
  computeCurveFramesArc,
  createGridBufferGeometry,
  createMultiStrandBufferGeometry,
  frameAtArc,
  lerp,
  tagAnatomy,
  updateSingleStrandInMerged,
  updateTubeFromCurve,
} from '../../core/math.js';
import { buildTendonStripperTool } from '../../core/skeleton.js';
import { buildPathologyRig, updatePathologyRig } from '../../core/pathologyViz.js';

export const HAM_CAMERA_PRESETS = {
  obliquePosterior: { pos: [-3.9, -1.6, -6.5], target: [0.05, -2.2, -0.2] },
  posterior: { pos: [0.05, -2.1, -7.8], target: [0.05, -2.2, -0.2] },
  lateral: { pos: [-7.4, -2.1, -0.6], target: [-0.2, -2.2, -0.15] },
  medial: { pos: [7.4, -2.2, -0.4], target: [0.15, -2.4, -0.15] },
  ischialClose: { pos: [-1.8, -0.25, -3.4], target: [0.28, -0.55, -0.28] },
  tJunctionClose: { pos: [-3.3, -3.25, -2.4], target: [-0.28, -3.45, -0.22] },
  rehabNordic: { pos: [-11.8, -0.7, -4.6], target: [0.35, -1.7, 0.7] },
  rehabStand: { pos: [-14.4, -1.2, -5.2], target: [0.35, -2.6, 0.5] },
  rehabSupine: { pos: [-14.2, 2.6, 1.8], target: [0.35, 1.2, 0.6] },
  rehabSlider: { pos: [-16.6, 2.8, 3.8], target: [0.35, 0.6, 1.4] },
  rehabHipThrust: { pos: [-14.2, 2.2, 3.0], target: [0.35, 0.4, 1.2] },
  rehabBridge: { pos: [-16.8, 2.8, 4.0], target: [0.35, 0.7, 1.6] },
  rehabHipExt45: { pos: [-14.6, 0.6, -4.0], target: [0.35, -1.2, -1.2] },
  rehabPlank: { pos: [-15.2, 2.6, 0.2], target: [0.35, 0.1, 0.6] },
};

export const HAM_VISUAL_PRESETS = {
  fullAnatomy: {
    labelZh: '全层实体解剖',
    boneOpacity: 1.0,
    muscleOpacity: 0.90,
    layers: {
      bones: true,
      bflh: true,
      bfsh: true,
      st: true,
      sm: true,
      sciaticNerve: true,
      synergists: false,
    },
  },
  xrayTendonNerve: {
    labelZh: '透视肌腱与坐骨神经',
    boneOpacity: 0.78,
    muscleOpacity: 0.34,
    layers: {
      bones: true,
      bflh: true,
      bfsh: true,
      st: true,
      sm: true,
      sciaticNerve: true,
      synergists: false,
    },
  },
  tendonSkeleton: {
    labelZh: '纯腱膜与神经骨架',
    boneOpacity: 0.52,
    muscleOpacity: 0.0,
    layers: {
      bones: true,
      bflh: true,
      bfsh: true,
      st: true,
      sm: true,
      sciaticNerve: true,
      synergists: false,
    },
  },
  bicepsTJunction: {
    labelZh: '股二头肌双头 / T形交界',
    boneOpacity: 0.72,
    muscleOpacity: 0.56,
    layers: {
      bones: true,
      bflh: true,
      bfsh: true,
      st: false,
      sm: false,
      sciaticNerve: true,
      synergists: false,
    },
  },
};

export function buildHamstringSystem(mats) {
  const root = new THREE.Group();

  // 1. Biceps Femoris Long Head (BFlh)
  const bflhGroup = new THREE.Group();
  const bflhConjointTendon = new THREE.Mesh(createGridBufferGeometry(14, 10, true), mats.tendonBright.clone());
  tagAnatomy(bflhConjointTendon, 'bflhConjointTendon');
  const bflhCentralAponeurosis = new THREE.Mesh(createGridBufferGeometry(22, 10, true), mats.centralTendon.clone());
  bflhCentralAponeurosis.renderOrder = 3;
  tagAnatomy(bflhCentralAponeurosis, 'bflhCentralAponeurosis');
  const bflhBelly = new THREE.Mesh(createGridBufferGeometry(28, 16, true), mats.hamBflhMuscle.clone());
  bflhBelly.renderOrder = 2;
  tagAnatomy(bflhBelly, 'bflhBelly');
  const bflhFiberBundle = createMultiStrandBufferGeometry(16, 5, 5);
  const bflhFascicles = new THREE.Mesh(bflhFiberBundle.geo, mats.outerFiber.clone());
  tagAnatomy(bflhFascicles, 'bflhBelly');
  const bflhDistalTendon = new THREE.Mesh(createGridBufferGeometry(14, 10, true), mats.tendonBright.clone());
  tagAnatomy(bflhDistalTendon, 'bflhDistalTendon');
  bflhGroup.add(bflhConjointTendon, bflhCentralAponeurosis, bflhBelly, bflhFascicles, bflhDistalTendon);
  root.add(bflhGroup);

  // 2. Biceps Femoris Short Head (BFsh, MONOARTICULAR) + Distal T-Junction
  const bfshGroup = new THREE.Group();
  const bfshBelly = new THREE.Mesh(createGridBufferGeometry(20, 14, true), mats.hamBfshMuscle.clone());
  bfshBelly.renderOrder = 2;
  tagAnatomy(bfshBelly, 'bfshBelly');
  const distalTJunction = new THREE.Mesh(createGridBufferGeometry(14, 10, true), mats.tJunctionHighlight.clone());
  distalTJunction.renderOrder = 4;
  tagAnatomy(distalTJunction, 'distalTJunction');
  bfshGroup.add(bfshBelly, distalTJunction);
  root.add(bfshGroup);

  // 3. Semitendinosus (ST: proximal/distal belly + oblique raphe + long cord-like distal tendon)
  const stGroup = new THREE.Group();
  const stProxTendon = new THREE.Mesh(createGridBufferGeometry(10, 8, true), mats.tendonBright.clone());
  tagAnatomy(stProxTendon, 'bflhConjointTendon');
  const stProximalBelly = new THREE.Mesh(createGridBufferGeometry(18, 14, true), mats.hamStMuscle.clone());
  tagAnatomy(stProximalBelly, 'stProximalBelly');
  const stDistalBelly = new THREE.Mesh(createGridBufferGeometry(16, 14, true), mats.hamStMuscle.clone());
  tagAnatomy(stDistalBelly, 'stProximalBelly');
  const stRaphe = new THREE.Mesh(createGridBufferGeometry(8, 12, true), mats.tendonBright.clone());
  stRaphe.renderOrder = 4;
  tagAnatomy(stRaphe, 'stRaphe');
  const stDistalCordTendon = new THREE.Mesh(createGridBufferGeometry(26, 10, true), mats.tendonBright.clone());
  tagAnatomy(stDistalCordTendon, 'stDistalCordTendon');
  stGroup.add(stProxTendon, stProximalBelly, stDistalBelly, stRaphe, stDistalCordTendon);
  root.add(stGroup);

  // 4. Semimembranosus (SM: broad flat proximal free tendon + bulky distal belly + 3-arm distal complex)
  const smGroup = new THREE.Group();
  const smProximalFreeTendon = new THREE.Mesh(createGridBufferGeometry(22, 12, true), mats.tendonSilver.clone());
  smProximalFreeTendon.renderOrder = 3;
  tagAnatomy(smProximalFreeTendon, 'smProximalFreeTendon');
  const smBelly = new THREE.Mesh(createGridBufferGeometry(24, 16, true), mats.hamSmMuscle.clone());
  tagAnatomy(smBelly, 'smBelly');
  const smDistalDirect = new THREE.Mesh(createGridBufferGeometry(12, 10, true), mats.tendonBright.clone());
  const smDistalAnterior = new THREE.Mesh(createGridBufferGeometry(10, 8, true), mats.tendonSilver.clone());
  const smDistalObliquePop = new THREE.Mesh(createGridBufferGeometry(10, 8, true), mats.tendonSilver.clone());
  tagAnatomy(smDistalDirect, 'smDistalComplex');
  tagAnatomy(smDistalAnterior, 'smDistalComplex');
  tagAnatomy(smDistalObliquePop, 'smDistalComplex');
  smGroup.add(smProximalFreeTendon, smBelly, smDistalDirect, smDistalAnterior, smDistalObliquePop);
  root.add(smGroup);

  // 5. Sciatic Nerve + Tibial & Common Fibular (Peroneal) bifurcation
  const sciaticGroup = new THREE.Group();
  const sciaticTrunk = new THREE.Mesh(createGridBufferGeometry(20, 10, true), mats.sciaticNerve.clone());
  const tibialNerve = new THREE.Mesh(createGridBufferGeometry(16, 8, true), mats.sciaticNerve.clone());
  const fibularNerve = new THREE.Mesh(createGridBufferGeometry(16, 8, true), mats.sciaticNerve.clone());
  tagAnatomy(sciaticTrunk, 'sciaticNerve');
  tagAnatomy(tibialNerve, 'sciaticNerve');
  tagAnatomy(fibularNerve, 'sciaticNerve');
  sciaticGroup.add(sciaticTrunk, tibialNerve, fibularNerve);
  root.add(sciaticGroup);

  // 6. Posterior-Chain Synergists
  const synergistGroup = new THREE.Group();
  const gluteMaxMesh = new THREE.Mesh(createGridBufferGeometry(16, 12, true), mats.synergistIliopsoas.clone());
  tagAnatomy(gluteMaxMesh, 'gluteMax');
  const addMagnusMesh = new THREE.Mesh(createGridBufferGeometry(18, 12, true), mats.synergistVasti.clone());
  tagAnatomy(addMagnusMesh, 'adductorMagnus');
  const gastrocMesh = new THREE.Mesh(createGridBufferGeometry(18, 12, true), mats.synergistHamstrings.clone());
  tagAnatomy(gastrocMesh, 'gastrocnemius');
  synergistGroup.add(gluteMaxMesh, addMagnusMesh, gastrocMesh);
  root.add(synergistGroup);

  // 7. Dual-Mode 3D Pathology & MRI-STIR Visualization Rig (ZERO floating red rings!)
  const pathViz = buildPathologyRig(mats);
  root.add(pathViz.group);

  // Movement danger glow
  const dangerGlowMesh = new THREE.Mesh(createGridBufferGeometry(16, 14, true), mats.dangerGlow.clone());
  dangerGlowMesh.visible = false;
  dangerGlowMesh.renderOrder = 6;
  root.add(dangerGlowMesh);

  // 8. Surgical Group (Procedure A: Proximal Avulsion Repair; Procedure B: ACL ST Harvest)
  const surgicalGroup = new THREE.Group();
  surgicalGroup.visible = false;

  const avulsionGroup = new THREE.Group();
  const sutureAnchors = [];
  const sutureStrands = [];
  for (let i = 0; i < 3; i++) {
    const anch = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.16, 10), mats.sutureAnchor.clone());
    sutureAnchors.push(anch);
    avulsionGroup.add(anch);

    const strand = new THREE.Mesh(createGridBufferGeometry(8, 6, true), mats.aclStrip.clone());
    sutureStrands.push(strand);
    avulsionGroup.add(strand);
  }
  const avulsionStump = new THREE.Mesh(createGridBufferGeometry(10, 10, true), mats.injuryTear.clone());
  const nerveClearanceSleeve = new THREE.Mesh(createGridBufferGeometry(12, 10, true), mats.aclCleavage.clone());
  avulsionGroup.add(avulsionStump, nerveClearanceSleeve);
  surgicalGroup.add(avulsionGroup);

  const stHarvestGroup = new THREE.Group();
  const stHarvestStrip = new THREE.Mesh(createGridBufferGeometry(22, 10, true), mats.aclStrip.clone());
  const stAccessoryBand = new THREE.Mesh(createGridBufferGeometry(8, 6, true), mats.aclCleavage.clone());
  const stStripperTool = buildTendonStripperTool(mats);
  stHarvestGroup.add(stHarvestStrip, stAccessoryBand, stStripperTool);
  surgicalGroup.add(stHarvestGroup);

  root.add(surgicalGroup);

  // 9. Energy Transfer Chevrons
  const energyGroup = new THREE.Group();
  const energyChevrons = [];
  const chevronGeo = new THREE.ConeGeometry(0.09, 0.21, 10);
  for (let i = 0; i < 6; i++) {
    const cone = new THREE.Mesh(chevronGeo, new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.85 }));
    energyChevrons.push(cone);
    energyGroup.add(cone);
  }
  root.add(energyGroup);

  // 10. Axial Cross-Section Ring Indicator
  const axialRingGroup = new THREE.Group();
  const axialDisc = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.56, 36), mats.axialRing);
  axialDisc.rotation.x = Math.PI / 2;
  const axialRim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.015, 8, 36), mats.axialRingEdge);
  axialRim.rotation.x = Math.PI / 2;
  axialRingGroup.add(axialDisc, axialRim);
  root.add(axialRingGroup);

  return {
    root,
    layers: {
      bflh: bflhGroup,
      bflhConjointTendon,
      bflhCentralAponeurosis,
      bflhBelly,
      bflhFascicles,
      bflhFiberBundle,
      bflhDistalTendon,
      bfsh: bfshGroup,
      bfshBelly,
      distalTJunction,
      st: stGroup,
      stProxTendon,
      stProximalBelly,
      stDistalBelly,
      stRaphe,
      stDistalCordTendon,
      sm: smGroup,
      smProximalFreeTendon,
      smBelly,
      smDistalDirect,
      smDistalAnterior,
      smDistalObliquePop,
      sciaticNerve: sciaticGroup,
      sciaticTrunk,
      tibialNerve,
      fibularNerve,
      synergists: synergistGroup,
      gluteMaxMesh,
      addMagnusMesh,
      gastrocMesh,
      pathViz,
      dangerGlowMesh,
      surgicalGroup,
      avulsionGroup,
      sutureAnchors,
      sutureStrands,
      avulsionStump,
      nerveClearanceSleeve,
      stHarvestGroup,
      stHarvestStrip,
      stAccessoryBand,
      stStripperTool,
      energyGroup,
      energyChevrons,
      axialRingGroup,
    },
  };
}

export function updateHamstringSystem(rig, worldAnchors, state = {}) {
  const { layers } = rig;
  const {
    ischialConjointWorld,
    ischialSTMedialWorld,
    ischialSMWorld,
    sciaticNotchWorld,
    gluteMaxOrigWorld,
    adductorOrigWorld,
    femurProxPostWorld,
    femurMidPostWorld,
    femurDistPostWorld,
    greaterTrochPostWorld,
    bfshTopWorld,
    bfshMidWorld,
    bfshLowWorld,
    poplitealCenterWorld,
    medCondylePostWorld,
    latCondylePostWorld,
    pesAnserinusSTWorld,
    smDirectWorld,
    smAnteriorWorld,
    smObliquePopWorld,
    fibulaHeadWorld,
    fibulaHeadApexWorld,
    gastrocDistWorld,
    thighMedialAxisWorld,
    thighAnteriorAxisWorld,
  } = worldAnchors;

  const {
    bflhDeltaPct = 0,
    bfshDeltaPct = 0,
    stDeltaPct = 0,
    smDeltaPct = 0,
    activeInjuryId = null,
    injuryGrade = 2,
    injuryVizMode = 'anatomy',
    surgicalActive = false,
    surgicalProcedure = 'avulsionRepair',
    surgicalProgress = 0.14,
    axialLevel = 0.42,
    energyDirection = 'quasi-static',
    energyIntensity = 25,
    movementDangerIntensity = 0,
    movementVulnerableZone = null,
    animTimeSec = 0,
    synergistDemands = {},
    fibersVisible = true,
  } = state;

  const antAxis = (thighAnteriorAxisWorld || new THREE.Vector3(0, 0, 1)).clone().normalize();
  const postAxis = antAxis.clone().negate();
  const medAxis = (thighMedialAxisWorld || new THREE.Vector3(1, 0, 0)).clone().normalize();
  const grade = clamp(Math.round(Number(injuryGrade || 2)), 1, 4);

  const mkCurve = (pts) => {
    const c = new THREE.CatmullRomCurve3(pts);
    c.arcLengthDivisions = 100;
    return c;
  };
  const ptAtArc = (curve, s, totalLen) => curve.getPointAt(clamp(s / Math.max(1e-4, totalLen), 0, 1));

  // If avulsion repair is active, retract proximal conjoint stump distally before repair pulls it up
  const avulRepairing = surgicalActive && surgicalProcedure === 'avulsionRepair';
  const avulRetractAmt =
    avulRepairing
      ? lerp(0.55, 0.0, clamp((surgicalProgress - 0.35) / 0.55, 0, 1))
      : activeInjuryId === 'proximalAvulsion' && grade >= 3
      ? 0.48
      : 0.0;

  // Real posterior thigh relaxation: in deep knee flexion the distal hamstring tendon path
  // pulls closer to the popliteal chord instead of detouring rigidly around a fixed condylar hairpin!
  const kneeFlexDeg = state.pose?.kneeFlexDeg ?? 5;
  const kneeBowBlend = clamp((kneeFlexDeg - 15) / 85, 0, 1);

  // =========================================================================
  // 1. BICEPS FEMORIS LONG HEAD (BFlh) — Posterolateral
  // =========================================================================
  const bflhStart = ischialConjointWorld
    .clone()
    .addScaledVector(
      femurMidPostWorld.clone().sub(ischialConjointWorld).normalize(),
      avulRetractAmt
    );
  const bflhMid = femurMidPostWorld.clone().addScaledVector(postAxis, 0.18).addScaledVector(medAxis, -0.18);
  const bflhProxGuide = femurProxPostWorld.clone().addScaledVector(postAxis, 0.14).addScaledVector(medAxis, -0.05)
    .lerp(bflhStart.clone().lerp(bflhMid, 0.45), 0.35);
  const bflhDistRigid = latCondylePostWorld.clone().addScaledVector(postAxis, 0.18).addScaledVector(medAxis, -0.08);
  const bflhDistChord = bflhMid.clone().lerp(fibulaHeadApexWorld, 0.72);
  const bflhDistGuide = bflhDistRigid.lerp(bflhDistChord, kneeBowBlend * 0.78);

  const bflhCurve = mkCurve([
    bflhStart,
    bflhProxGuide,
    bflhMid,
    bflhDistGuide,
    fibulaHeadApexWorld.clone(),
  ]);
  const L_bflhTot = bflhCurve.getLength();
  const bflhStrain = clamp(bflhDeltaPct * 0.0014, -0.025, 0.04);
  const L_bflhProx = clamp(0.72 * (1 + bflhStrain), 0.60, Math.min(0.80, L_bflhTot * 0.26));
  const L_bflhDist = clamp(0.70 * (1 + bflhStrain), 0.58, Math.min(0.78, L_bflhTot * 0.26));
  const s_bflh0 = L_bflhProx * 0.72;
  const s_bflh1 = Math.max(s_bflh0 + 0.85, L_bflhTot - L_bflhDist * 0.80);
  const L_bflhBelly = s_bflh1 - s_bflh0;
  // Volume-conserving bulge coupled to TRUE joint-driven muscle belly excursion!
  const bflhRefBelly = 3.20;
  const bflhBulge = Math.pow(1 / clamp(L_bflhBelly / bflhRefBelly, 0.58, 1.48), 0.68);

  const bflhIntra = activeInjuryId === 'bflhIntratendinous';
  const bflhBellyRad = (frac) => {
    const env = Math.sin(Math.pow(clamp(frac, 0, 1), 0.82) * Math.PI);
    const rx = lerp(0.068, Math.max(0.068, 0.185 * env * bflhBulge), Math.sin(frac * Math.PI));
    const rz = lerp(0.048, Math.max(0.048, 0.155 * env * bflhBulge), Math.sin(frac * Math.PI));
    return { rx, rz };
  };

  updateTubeFromCurve(
    layers.bflhConjointTendon,
    mkCurve([bflhStart, ptAtArc(bflhCurve, L_bflhProx * 0.5, L_bflhTot), ptAtArc(bflhCurve, L_bflhProx, L_bflhTot)]),
    14,
    10,
    (u) => ({ rx: 0.066 - 0.008 * u, rz: 0.046 }),
    medAxis
  );

  // Intramuscular central tendon (~constant length sliding with proximal conjoint tendon)
  const L_bflhCT = Math.min(1.65 * (1 + bflhStrain), L_bflhBelly * 0.72);
  const ctFrames = computeCurveFramesArc(bflhCurve, s_bflh0, s_bflh0 + L_bflhCT, L_bflhTot, 22, medAxis);
  {
    const pos = layers.bflhCentralAponeurosis.geometry.attributes.position;
    for (let i = 0; i <= 22; i++) {
      const f = ctFrames[i];
      const s = i / 22;
      const crimp = bflhIntra && s > 0.35 && s < 0.75 ? Math.sin(s * 34) * (grade >= 3 ? 0.042 : 0.025) : 0;
      const rM = 0.026 * (1 - 0.52 * s);
      const rA = 0.062 * (1 - 0.55 * s);
      for (let j = 0; j < 10; j++) {
        const ang = (j / 10) * Math.PI * 2;
        const cm = Math.cos(ang) * rM + crimp;
        const ca = Math.sin(ang) * rA;
        pos.setXYZ(
          i * 10 + j,
          f.pt.x + f.medial.x * cm + f.anterior.x * ca,
          f.pt.y + f.medial.y * cm + f.anterior.y * ca,
          f.pt.z + f.medial.z * cm + f.anterior.z * ca
        );
      }
    }
    pos.needsUpdate = true;
    layers.bflhCentralAponeurosis.geometry.computeVertexNormals();
  }

  // BFlh Belly (28 x 16)
  const bflhFrames = computeCurveFramesArc(bflhCurve, s_bflh0, s_bflh1, L_bflhTot, 28, medAxis);
  {
    const pos = layers.bflhBelly.geometry.attributes.position;
    for (let i = 0; i <= 28; i++) {
      const f = bflhFrames[i];
      const { rx, rz } = bflhBellyRad(i / 28);
      for (let j = 0; j < 16; j++) {
        const ang = (j / 16) * Math.PI * 2;
        const cm = Math.cos(ang) * rx;
        const ca = Math.sin(ang) * rz;
        pos.setXYZ(
          i * 16 + j,
          f.pt.x + f.medial.x * cm + f.anterior.x * ca,
          f.pt.y + f.medial.y * cm + f.anterior.y * ca,
          f.pt.z + f.medial.z * cm + f.anterior.z * ca
        );
      }
    }
    pos.needsUpdate = true;
    layers.bflhBelly.geometry.computeVertexNormals();
  }

  layers.bflhFascicles.visible = fibersVisible;
  if (fibersVisible) {
    for (let k = 0; k < 16; k++) {
      const row = Math.floor(k / 2);
      const side = k % 2 === 0 ? 1 : -1;
      const frac = row / 7;
      const s0 = s_bflh0 + L_bflhBelly * lerp(0.08, 0.56, frac);
      const s2 = Math.min(s_bflh1 - 0.08, s0 + L_bflhBelly * 0.24);
      const f0 = frameAtArc(bflhCurve, s0, L_bflhTot, medAxis);
      const f1 = frameAtArc(bflhCurve, 0.5 * (s0 + s2), L_bflhTot, medAxis);
      const f2 = frameAtArc(bflhCurve, s2, L_bflhTot, medAxis);
      const r2 = bflhBellyRad((s2 - s_bflh0) / L_bflhBelly);
      const p0 = f0.pt.clone().addScaledVector(f0.medial, side * 0.02);
      const p2 = f2.pt.clone().addScaledVector(f2.medial, side * r2.rx * 0.85).addScaledVector(f2.anterior, -r2.rz * 0.55);
      const p1 = f1.pt.clone().addScaledVector(f1.medial, side * r2.rx * 0.55).addScaledVector(f1.anterior, -r2.rz * 0.35);
      updateSingleStrandInMerged(layers.bflhFiberBundle, k, p0, p1, p2, 0.009);
    }
    layers.bflhFiberBundle.geo.attributes.position.needsUpdate = true;
    layers.bflhFiberBundle.geo.computeVertexNormals();
  }

  const bflhDistStart = L_bflhTot - L_bflhDist;
  const tJuncPt = ptAtArc(bflhCurve, bflhDistStart + L_bflhDist * 0.14, L_bflhTot);
  updateTubeFromCurve(
    layers.bflhDistalTendon,
    mkCurve([ptAtArc(bflhCurve, bflhDistStart, L_bflhTot), ptAtArc(bflhCurve, lerp(bflhDistStart, L_bflhTot, 0.5), L_bflhTot), fibulaHeadApexWorld.clone()]),
    14,
    10,
    (u) => ({ rx: 0.056 - 0.008 * u, rz: 0.036 }),
    medAxis
  );

  // =========================================================================
  // 2. BICEPS FEMORIS SHORT HEAD (BFsh, MONOARTICULAR!) + Distal T-Junction
  // =========================================================================
  const bfshCurve = mkCurve([
    bfshTopWorld.clone(),
    bfshMidWorld.clone().addScaledVector(postAxis, 0.06).addScaledVector(medAxis, -0.05),
    bfshLowWorld.clone().addScaledVector(postAxis, 0.12).addScaledVector(medAxis, -0.08),
    tJuncPt.clone().addScaledVector(antAxis, 0.04).addScaledVector(medAxis, -0.04),
    fibulaHeadApexWorld.clone(),
  ]);
  const L_bfshTot = bfshCurve.getLength();
  const bfshBulge = Math.pow(1 / clamp(L_bfshTot / 2.95, 0.65, 1.40), 0.55);
  const bfshFrames = computeCurveFramesArc(bfshCurve, 0.0, L_bfshTot - 0.25, L_bfshTot, 20, medAxis);
  {
    const pos = layers.bfshBelly.geometry.attributes.position;
    for (let i = 0; i <= 20; i++) {
      const f = bfshFrames[i];
      const s = i / 20;
      const env = Math.sin(Math.pow(s, 0.85) * Math.PI);
      const rx = Math.max(0.038, 0.125 * env * bfshBulge);
      const rz = Math.max(0.032, 0.095 * env * bfshBulge);
      for (let j = 0; j < 14; j++) {
        const ang = (j / 14) * Math.PI * 2;
        const cm = Math.cos(ang) * rx;
        const ca = Math.sin(ang) * rz;
        pos.setXYZ(
          i * 14 + j,
          f.pt.x + f.medial.x * cm + f.anterior.x * ca,
          f.pt.y + f.medial.y * cm + f.anterior.y * ca,
          f.pt.z + f.medial.z * cm + f.anterior.z * ca
        );
      }
    }
    pos.needsUpdate = true;
    layers.bfshBelly.geometry.computeVertexNormals();
  }

  // Distal T-Junction bridging aponeurosis (violet-magenta highlight zone)
  updateTubeFromCurve(
    layers.distalTJunction,
    mkCurve([
      ptAtArc(bflhCurve, bflhDistStart - 0.25, L_bflhTot),
      tJuncPt.clone().addScaledVector(antAxis, 0.025).addScaledVector(medAxis, -0.025),
      bfshLowWorld.clone().lerp(fibulaHeadApexWorld, 0.58),
    ]),
    14,
    10,
    (u) => ({ rx: 0.048 + 0.022 * Math.sin(u * Math.PI), rz: 0.068 }),
    medAxis
  );

  // =========================================================================
  // 3. SEMITENDINOSUS (ST) — Posteromedial, oblique raphe, LONG cord tendon
  // =========================================================================
  const stStart = ischialSTMedialWorld
    .clone()
    .addScaledVector(
      femurMidPostWorld.clone().sub(ischialSTMedialWorld).normalize(),
      avulRetractAmt
    );
  const stMid = femurMidPostWorld.clone().addScaledVector(postAxis, 0.28).addScaledVector(medAxis, 0.19);
  const stDistRigid = medCondylePostWorld.clone().addScaledVector(postAxis, 0.18).addScaledVector(medAxis, 0.18);
  const stDistGuide = stDistRigid.lerp(stMid.clone().lerp(pesAnserinusSTWorld, 0.65), kneeBowBlend * 0.72);
  const stCurve = mkCurve([
    stStart,
    femurProxPostWorld.clone().addScaledVector(postAxis, 0.26).addScaledVector(medAxis, 0.16),
    stMid,
    stDistGuide,
    smAnteriorWorld.clone().addScaledVector(medAxis, 0.06).addScaledVector(antAxis, -0.04).lerp(stMid.clone().lerp(pesAnserinusSTWorld, 0.85), kneeBowBlend * 0.60),
    pesAnserinusSTWorld.clone(),
  ]);
  const L_stTot = stCurve.getLength();
  const stStrain = clamp(stDeltaPct * 0.0014, -0.025, 0.04);
  const L_stProx = clamp(0.42 * (1 + stStrain), 0.36, 0.48);
  const L_stDist = clamp(1.62 * (1 + stStrain), 1.40, Math.min(1.78, L_stTot * 0.42)); // Long cord tendon!
  const s_st0 = L_stProx * 0.72;
  const s_st1 = Math.max(s_st0 + 0.9, L_stTot - L_stDist * 0.92);
  const L_stBelly = s_st1 - s_st0;
  const s_stRaphe = s_st0 + L_stBelly * 0.50;
  const stBulge = Math.pow(1 / clamp(L_stBelly / 2.95, 0.58, 1.50), 0.58);

  updateTubeFromCurve(
    layers.stProxTendon,
    mkCurve([stStart, ptAtArc(stCurve, L_stProx, L_stTot)]),
    10,
    8,
    () => ({ rx: 0.042, rz: 0.036 }),
    medAxis
  );

  // ST Proximal Belly
  const stPFrames = computeCurveFramesArc(stCurve, s_st0, s_stRaphe - 0.04, L_stTot, 18, medAxis);
  {
    const pos = layers.stProximalBelly.geometry.attributes.position;
    for (let i = 0; i <= 18; i++) {
      const f = stPFrames[i];
      const s = i / 18;
      const env = Math.sin(Math.pow(s, 0.75) * Math.PI * 0.85 + 0.15);
      const rx = Math.max(0.055, 0.145 * env * stBulge);
      const rz = Math.max(0.050, 0.130 * env * stBulge);
      for (let j = 0; j < 14; j++) {
        const ang = (j / 14) * Math.PI * 2;
        pos.setXYZ(
          i * 14 + j,
          f.pt.x + f.medial.x * Math.cos(ang) * rx + f.anterior.x * Math.sin(ang) * rz,
          f.pt.y + f.medial.y * Math.cos(ang) * rx + f.anterior.y * Math.sin(ang) * rz,
          f.pt.z + f.medial.z * Math.cos(ang) * rx + f.anterior.z * Math.sin(ang) * rz
        );
      }
    }
    pos.needsUpdate = true;
    layers.stProximalBelly.geometry.computeVertexNormals();
  }

  // ST Oblique Tendinous Inscription (sleek chevron band hugging ST belly)
  const rFrames = computeCurveFramesArc(stCurve, s_stRaphe - 0.032, s_stRaphe + 0.032, L_stTot, 8, medAxis);
  {
    const pos = layers.stRaphe.geometry.attributes.position;
    for (let i = 0; i <= 8; i++) {
      const f = rFrames[i];
      const s = i / 8 - 0.5;
      const rx = 0.140 * stBulge;
      const rz = 0.124 * stBulge;
      for (let j = 0; j < 12; j++) {
        const ang = (j / 12) * Math.PI * 2;
        const slant = Math.sin(ang) * 0.08 + s * 0.015;
        pos.setXYZ(
          i * 12 + j,
          f.pt.x + f.medial.x * Math.cos(ang) * rx + f.anterior.x * Math.sin(ang) * rz + f.tangent.x * slant,
          f.pt.y + f.medial.y * Math.cos(ang) * rx + f.anterior.y * Math.sin(ang) * rz + f.tangent.y * slant,
          f.pt.z + f.medial.z * Math.cos(ang) * rx + f.anterior.z * Math.sin(ang) * rz + f.tangent.z * slant
        );
      }
    }
    pos.needsUpdate = true;
    layers.stRaphe.geometry.computeVertexNormals();
  }

  // ST Distal Belly
  const stDFrames = computeCurveFramesArc(stCurve, s_stRaphe + 0.04, s_st1, L_stTot, 16, medAxis);
  {
    const pos = layers.stDistalBelly.geometry.attributes.position;
    for (let i = 0; i <= 16; i++) {
      const f = stDFrames[i];
      const s = i / 16;
      const env = Math.cos(s * Math.PI * 0.5);
      const rx = Math.max(0.036, 0.138 * Math.pow(env, 0.72) * stBulge);
      const rz = Math.max(0.036, 0.122 * Math.pow(env, 0.72) * stBulge);
      for (let j = 0; j < 14; j++) {
        const ang = (j / 14) * Math.PI * 2;
        pos.setXYZ(
          i * 14 + j,
          f.pt.x + f.medial.x * Math.cos(ang) * rx + f.anterior.x * Math.sin(ang) * rz,
          f.pt.y + f.medial.y * Math.cos(ang) * rx + f.anterior.y * Math.sin(ang) * rz,
          f.pt.z + f.medial.z * Math.cos(ang) * rx + f.anterior.z * Math.sin(ang) * rz
        );
      }
    }
    pos.needsUpdate = true;
    layers.stDistalBelly.geometry.computeVertexNormals();
  }

  // ST Long Cord-Like Distal Tendon (constant length!)
  const stDistFrames = computeCurveFramesArc(stCurve, L_stTot - L_stDist, L_stTot, L_stTot, 26, medAxis);
  {
    const pos = layers.stDistalCordTendon.geometry.attributes.position;
    for (let i = 0; i <= 26; i++) {
      const f = stDistFrames[i];
      const r = 0.034;
      for (let j = 0; j < 10; j++) {
        const ang = (j / 10) * Math.PI * 2;
        pos.setXYZ(
          i * 10 + j,
          f.pt.x + f.medial.x * Math.cos(ang) * r + f.anterior.x * Math.sin(ang) * r,
          f.pt.y + f.medial.y * Math.cos(ang) * r + f.anterior.y * Math.sin(ang) * r,
          f.pt.z + f.medial.z * Math.cos(ang) * r + f.anterior.z * Math.sin(ang) * r
        );
      }
    }
    pos.needsUpdate = true;
    layers.stDistalCordTendon.geometry.computeVertexNormals();
  }

  // =========================================================================
  // 4. SEMIMEMBRANOSUS (SM) — Distinct superolateral facet, BROAD prox tendon, bulky distal belly, 3-arm distal complex
  // =========================================================================
  const smStart = ischialSMWorld.clone();
  const smMid = femurMidPostWorld.clone().addScaledVector(postAxis, 0.09).addScaledVector(medAxis, 0.16);
  const smDistRigid = medCondylePostWorld.clone().addScaledVector(postAxis, 0.06).addScaledVector(medAxis, 0.10);
  const smCurve = mkCurve([
    smStart,
    femurProxPostWorld.clone().addScaledVector(postAxis, 0.08).addScaledVector(medAxis, 0.14),
    smMid,
    smDistRigid.lerp(smMid.clone().lerp(smDirectWorld, 0.72), kneeBowBlend * 0.70),
    smDirectWorld.clone(),
  ]);
  const L_smTot = smCurve.getLength();
  const smStrain = clamp(smDeltaPct * 0.0014, -0.025, 0.04);
  const L_smProx = clamp(1.48 * (1 + smStrain), 1.30, Math.min(1.65, L_smTot * 0.40)); // Broad membranous proximal free tendon!
  const L_smDist = clamp(0.42 * (1 + smStrain), 0.36, 0.48);
  const s_sm0 = L_smProx * 0.85;
  const s_sm1 = Math.max(s_sm0 + 0.9, L_smTot - L_smDist * 0.80);
  const L_smBelly = s_sm1 - s_sm0;
  const smBulge = Math.pow(1 / clamp(L_smBelly / 2.25, 0.60, 1.50), 0.56);

  // Broad flat ribbon-like SM proximal free tendon
  const smPFrames = computeCurveFramesArc(smCurve, 0, L_smProx, L_smTot, 22, medAxis);
  {
    const pos = layers.smProximalFreeTendon.geometry.attributes.position;
    for (let i = 0; i <= 22; i++) {
      const f = smPFrames[i];
      const s = i / 22;
      const rx = 0.095 + 0.028 * Math.sin(s * Math.PI); // Broad!
      const rz = 0.022;                                // Flat ribbon!
      for (let j = 0; j < 12; j++) {
        const ang = (j / 12) * Math.PI * 2;
        pos.setXYZ(
          i * 12 + j,
          f.pt.x + f.medial.x * Math.cos(ang) * rx + f.anterior.x * Math.sin(ang) * rz,
          f.pt.y + f.medial.y * Math.cos(ang) * rx + f.anterior.y * Math.sin(ang) * rz,
          f.pt.z + f.medial.z * Math.cos(ang) * rx + f.anterior.z * Math.sin(ang) * rz
        );
      }
    }
    pos.needsUpdate = true;
    layers.smProximalFreeTendon.geometry.computeVertexNormals();
  }

  // Bulky distal SM muscle belly
  const smBFrames = computeCurveFramesArc(smCurve, s_sm0, s_sm1, L_smTot, 24, medAxis);
  {
    const pos = layers.smBelly.geometry.attributes.position;
    for (let i = 0; i <= 24; i++) {
      const f = smBFrames[i];
      const s = i / 24;
      const env = Math.sin(Math.pow(s, 0.78) * Math.PI);
      const rx = Math.max(0.068, 0.195 * env * smBulge);
      const rz = Math.max(0.048, 0.155 * env * smBulge);
      for (let j = 0; j < 16; j++) {
        const ang = (j / 16) * Math.PI * 2;
        pos.setXYZ(
          i * 16 + j,
          f.pt.x + f.medial.x * Math.cos(ang) * rx + f.anterior.x * Math.sin(ang) * rz,
          f.pt.y + f.medial.y * Math.cos(ang) * rx + f.anterior.y * Math.sin(ang) * rz,
          f.pt.z + f.medial.z * Math.cos(ang) * rx + f.anterior.z * Math.sin(ang) * rz
        );
      }
    }
    pos.needsUpdate = true;
    layers.smBelly.geometry.computeVertexNormals();
  }

  // SM Distal 3-Arm Expansion Complex (Direct, Anterior wrapping tibial plateau, Oblique Popliteal Ligament)
  const smDistRoot = ptAtArc(smCurve, L_smTot - L_smDist, L_smTot);
  updateTubeFromCurve(layers.smDistalDirect, mkCurve([smDistRoot, smDirectWorld.clone()]), 12, 10, () => ({ rx: 0.056, rz: 0.036 }), medAxis);
  updateTubeFromCurve(
    layers.smDistalAnterior,
    mkCurve([smDistRoot, smDirectWorld.clone().addScaledVector(medAxis, 0.08).addScaledVector(antAxis, 0.08), smAnteriorWorld.clone()]),
    10,
    8,
    () => ({ rx: 0.040, rz: 0.020 }),
    medAxis
  );
  updateTubeFromCurve(
    layers.smDistalObliquePop,
    mkCurve([smDistRoot, smDistRoot.clone().lerp(smObliquePopWorld, 0.55).addScaledVector(postAxis, 0.04), smObliquePopWorld.clone()]),
    10,
    8,
    () => ({ rx: 0.038, rz: 0.018 }),
    medAxis
  );

  // =========================================================================
  // 5. SCIATIC NERVE -> TIBIAL + COMMON FIBULAR BIFURCATION
  // =========================================================================
  const nerveSplit = poplitealCenterWorld.clone().addScaledVector(antAxis, 0.06).addScaledVector(medAxis, -0.04);
  const sciaticCurve = mkCurve([
    sciaticNotchWorld.clone(),
    femurProxPostWorld.clone().addScaledVector(postAxis, 0.08).addScaledVector(medAxis, -0.06),
    femurMidPostWorld.clone().addScaledVector(postAxis, 0.08).addScaledVector(medAxis, -0.06),
    nerveSplit,
  ]);
  updateTubeFromCurve(layers.sciaticTrunk, sciaticCurve, 20, 10, () => ({ rx: 0.052, rz: 0.030 }), medAxis);
  updateTubeFromCurve(
    layers.tibialNerve,
    mkCurve([nerveSplit, poplitealCenterWorld.clone().addScaledVector(postAxis, 0.06), gastrocDistWorld.clone().addScaledVector(antAxis, 0.04)]),
    16,
    8,
    (u) => ({ rx: 0.034 - 0.008 * u, rz: 0.026 - 0.006 * u }),
    medAxis
  );
  updateTubeFromCurve(
    layers.fibularNerve,
    mkCurve([
      nerveSplit,
      fibulaHeadWorld.clone().addScaledVector(postAxis, 0.14).addScaledVector(medAxis, -0.08),
      fibulaHeadWorld.clone().addScaledVector(antAxis, 0.04).addScaledVector(medAxis, -0.14),
    ]),
    16,
    8,
    (u) => ({ rx: 0.026 - 0.004 * u, rz: 0.022 }),
    medAxis
  );

  // =========================================================================
  // 6. POSTERIOR-CHAIN SYNERGISTS
  // =========================================================================
  updateTubeFromCurve(
    layers.gluteMaxMesh,
    mkCurve([
      gluteMaxOrigWorld.clone(),
      gluteMaxOrigWorld.clone().lerp(greaterTrochPostWorld, 0.52).addScaledVector(postAxis, 0.24),
      greaterTrochPostWorld.clone().addScaledVector(medAxis, -0.05),
    ]),
    16,
    12,
    (u) => ({ rx: 0.24 + 0.18 * Math.sin(u * Math.PI), rz: 0.18 + 0.12 * Math.sin(u * Math.PI) }),
    medAxis
  );
  layers.gluteMaxMesh.material.opacity = 0.18 + ((synergistDemands.gluteMax || 30) / 100) * 0.42;

  updateTubeFromCurve(
    layers.addMagnusMesh,
    mkCurve([
      adductorOrigWorld.clone(),
      femurMidPostWorld.clone().addScaledVector(medAxis, 0.24).addScaledVector(antAxis, 0.08),
      medCondylePostWorld.clone().addScaledVector(medAxis, 0.12).addScaledVector(antAxis, 0.10),
    ]),
    18,
    12,
    (u) => ({ rx: 0.12 + 0.14 * Math.sin(u * Math.PI), rz: 0.12 + 0.10 * Math.sin(u * Math.PI) }),
    medAxis
  );
  layers.addMagnusMesh.material.opacity = 0.16 + ((synergistDemands.adductorMagnus || 25) / 100) * 0.36;

  updateTubeFromCurve(
    layers.gastrocMesh,
    mkCurve([
      poplitealCenterWorld.clone().addScaledVector(postAxis, 0.12),
      poplitealCenterWorld.clone().lerp(gastrocDistWorld, 0.42).addScaledVector(postAxis, 0.24),
      gastrocDistWorld.clone(),
    ]),
    18,
    12,
    (u) => ({ rx: 0.16 * (1 - 0.55 * u) + 0.08 * Math.sin(u * Math.PI), rz: 0.12 * Math.sin(u * Math.PI) + 0.05 }),
    medAxis
  );
  layers.gastrocMesh.material.opacity = 0.18 + ((synergistDemands.gastrocnemius || 25) / 100) * 0.38;

  // =========================================================================
  // 7. Dual-Mode 3D Pathology & MRI-STIR Visualization (ZERO red torus rings!)
  // =========================================================================
  if (activeInjuryId) {
    const gs = grade === 1 ? 0.65 : grade === 2 ? 0.88 : grade === 3 ? 1.15 : 1.32;
    let pathSpec = null;

    if (activeInjuryId === 'bflhProxMtj') {
      const sA = Math.max(0.25, s_bflh0 + 0.05);
      const sB = Math.min(s_bflh1, s_bflh0 + 0.72 * gs);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: grade === 1 ? 'edema' : 'mtjTear',
        grade,
        curve: mkCurve([ptAtArc(bflhCurve, sA, L_bflhTot), ptAtArc(bflhCurve, 0.5 * (sA + sB), L_bflhTot), ptAtArc(bflhCurve, sB, L_bflhTot)]),
        axisMed: medAxis,
        axisAnt: postAxis,
        radius: { rx: 0.11, rz: 0.10 },
        animTimeSec,
        callout: {
          title: 'BFlh 近端 MTJ 损伤',
          sub: `G${grade} · 典型冲刺末摆偏心拉伤`,
          pathologyTagZh: '解剖病理 · MTJ 撕裂',
          mriTagZh: 'MRI STIR · 羽毛状高信号',
        },
      };
    } else if (activeInjuryId === 'bflhIntratendinous') {
      const sA = s_bflh0 + 0.25;
      const sB = Math.min(s_bflh0 + L_bflhCT, s_bflh0 + 0.35 + 0.55 * gs);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: 'intratendinous',
        grade,
        curve: mkCurve([ptAtArc(bflhCurve, sA, L_bflhTot), ptAtArc(bflhCurve, 0.5 * (sA + sB), L_bflhTot), ptAtArc(bflhCurve, sB, L_bflhTot)]),
        axisMed: medAxis,
        axisAnt: postAxis,
        radius: { rx: 0.095, rz: 0.095 },
        animTimeSec,
        callout: {
          title: 'BFlh 肌内中央腱损伤',
          sub: `G${grade} · 腱性波浪松弛征 · 高复发风险`,
          pathologyTagZh: '解剖病理 · 腱内裂隙',
          mriTagZh: 'MRI STIR · 中央腱高信号',
        },
      };
    } else if (activeInjuryId === 'distalTJunction') {
      const tjCurve = mkCurve([
        tJuncPt.clone().addScaledVector(postAxis, 0.04).add(new THREE.Vector3(0, 0.28, 0)),
        tJuncPt.clone(),
        tJuncPt.clone().addScaledVector(medAxis, -0.05).add(new THREE.Vector3(0, -0.28, 0)),
      ]);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: grade >= 2 ? 'fluidCrescent' : 'edema',
        grade,
        curve: tjCurve,
        axisMed: medAxis,
        axisAnt: postAxis,
        radius: { rx: 0.13, rz: 0.10 },
        animTimeSec,
        callout: {
          title: '远端 T 形交界损伤',
          sub: `G${grade} · BFlh–BFsh 剪切界面积液`,
          pathologyTagZh: '解剖病理 · T 形界面撕裂',
          mriTagZh: 'MRI STIR · 交界液性高信号',
        },
      };
    } else if (activeInjuryId === 'smProxFreeTendon') {
      pathSpec = {
        vizMode: injuryVizMode,
        kind: 'intratendinous',
        grade,
        curve: mkCurve([ptAtArc(smCurve, 0.14, L_smTot), ptAtArc(smCurve, 0.55 * L_smProx, L_smTot), ptAtArc(smCurve, L_smProx * 0.92, L_smTot)]),
        axisMed: medAxis,
        axisAnt: postAxis,
        radius: { rx: 0.115, rz: 0.055 },
        animTimeSec,
        callout: {
          title: 'SM 近端宽扁游离腱损伤',
          sub: `G${grade} · 拉伸型 (Askling II) · 恢复偏慢`,
          pathologyTagZh: '解剖病理 · 游离腱撕裂',
          mriTagZh: 'MRI STIR · 近端腱高信号',
        },
      };
    } else if (activeInjuryId === 'proximalAvulsion') {
      const gapC = ischialConjointWorld.clone().lerp(bflhStart, 0.5);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: 'avulsion',
        grade,
        gapCenter: gapC,
        proxFace: ischialConjointWorld.clone(),
        distFace: bflhStart.clone(),
        gapLen: Math.max(0.24, ischialConjointWorld.distanceTo(bflhStart)),
        axisMed: medAxis,
        axisAnt: postAxis,
        radius: { rx: 0.14, rz: 0.12 },
        animTimeSec,
        callout: {
          title: '近端坐骨结节撕脱',
          sub: `G${grade} · 联合腱回缩 + 坐骨神经毗邻血肿`,
          pathologyTagZh: '解剖病理 · 完全撕脱',
          mriTagZh: 'MRI STIR · 撕脱回缩液池',
        },
      };
    } else if (activeInjuryId === 'stRapheMyofascial') {
      pathSpec = {
        vizMode: injuryVizMode,
        kind: 'myofascial',
        grade,
        curve: mkCurve([ptAtArc(stCurve, s_stRaphe - 0.36 * gs, L_stTot), ptAtArc(stCurve, s_stRaphe, L_stTot), ptAtArc(stCurve, s_stRaphe + 0.36 * gs, L_stTot)]),
        axisMed: medAxis,
        axisAnt: postAxis,
        radius: { rx: 0.125, rz: 0.068 },
        animTimeSec,
        callout: {
          title: '半腱肌腱划/肌筋膜损伤',
          sub: `G${grade} · 薄层渗液 · 预后相对较佳`,
          pathologyTagZh: '解剖病理 · 肌筋膜渗液',
          mriTagZh: 'MRI STIR · 浅层带状高信号',
        },
      };
    } else if (activeInjuryId === 'proximalTendinopathy') {
      const tendC = mkCurve([
        ischialConjointWorld.clone().lerp(ischialSMWorld, 0.35),
        ischialConjointWorld.clone().lerp(ischialSMWorld, 0.5).add(new THREE.Vector3(0, -0.22, 0)),
        ischialConjointWorld.clone().lerp(ischialSMWorld, 0.65).add(new THREE.Vector3(0, -0.44, 0)),
      ]);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: 'tendinopathy',
        grade,
        curve: tendC,
        axisMed: medAxis,
        axisAnt: postAxis,
        radius: { rx: 0.125, rz: 0.095 },
        animTimeSec,
        callout: {
          title: '近端坐骨止点肌腱病',
          sub: `慢性梭形增粗 · 避免与急性撕裂混淆`,
          pathologyTagZh: '解剖病理 · 梭形增粗',
          mriTagZh: 'MRI STIR · 止点弥散信号',
        },
      };
    }

    rig.lastInjuryCallout = updatePathologyRig(layers.pathViz, pathSpec);
  } else {
    rig.lastInjuryCallout = updatePathologyRig(layers.pathViz, null);
  }

  // Movement danger glow
  if (movementDangerIntensity > 0.05 && movementVulnerableZone) {
    layers.dangerGlowMesh.visible = true;
    layers.dangerGlowMesh.material.opacity = clamp(0.18 + movementDangerIntensity * 0.50, 0.14, 0.68);
    let targetCurve = bflhCurve;
    let targetLen = L_bflhTot;
    let sA = s_bflh0 + 0.1;
    let sB = s_bflh0 + L_bflhBelly * 0.65;
    if (movementVulnerableZone === 'smProxFreeTendon') {
      targetCurve = smCurve;
      targetLen = L_smTot;
      sA = 0.08;
      sB = L_smProx;
    } else if (movementVulnerableZone === 'distalTJunction') {
      sA = bflhDistStart - 0.35;
      sB = L_bflhTot - 0.12;
    }
    updateTubeFromCurve(
      layers.dangerGlowMesh,
      mkCurve([ptAtArc(targetCurve, sA, targetLen), ptAtArc(targetCurve, 0.5 * (sA + sB), targetLen), ptAtArc(targetCurve, sB, targetLen)]),
      16,
      14,
      (u) => ({ rx: 0.21 * (0.85 + 0.18 * Math.sin(u * Math.PI)) * (1.0 + 0.06 * Math.sin(animTimeSec * 6)), rz: 0.18 }),
      medAxis
    );
  } else {
    layers.dangerGlowMesh.visible = false;
  }

  // =========================================================================
  // 8. SURGICAL GROUP (Avulsion Anchor Repair & ACL ST Harvest)
  // =========================================================================
  if (surgicalActive) {
    layers.surgicalGroup.visible = true;
    const p = clamp(surgicalProgress, 0, 1);

    if (surgicalProcedure === 'avulsionRepair') {
      layers.avulsionGroup.visible = true;
      layers.stHarvestGroup.visible = false;

      const anchorPts = [
        ischialSMWorld.clone(),
        ischialConjointWorld.clone(),
        ischialSTMedialWorld.clone(),
      ];
      const showAnchors = p >= 0.25;
      for (let i = 0; i < 3; i++) {
        layers.sutureAnchors[i].visible = showAnchors;
        layers.sutureAnchors[i].position.copy(anchorPts[i]);
        layers.sutureAnchors[i].rotation.x = Math.PI * 0.42;
        layers.sutureStrands[i].visible = p >= 0.42;
        if (p >= 0.42) {
          const endPt = bflhStart.clone().addScaledVector(medAxis, (i - 1) * 0.06);
          updateTubeFromCurve(layers.sutureStrands[i], mkCurve([anchorPts[i], anchorPts[i].clone().lerp(endPt, 0.5), endPt]), 8, 6, () => ({ rx: 0.012, rz: 0.012 }), medAxis);
        }
      }
      layers.avulsionStump.visible = p < 0.90;
      updateTubeFromCurve(
        layers.avulsionStump,
        mkCurve([bflhStart, ptAtArc(bflhCurve, 0.22, L_bflhTot)]),
        10,
        10,
        () => ({ rx: 0.095, rz: 0.065 }),
        medAxis
      );
      // Sciatic nerve neurolysis clearance sleeve
      updateTubeFromCurve(
        layers.nerveClearanceSleeve,
        mkCurve([sciaticNotchWorld.clone(), ptAtArc(sciaticCurve, 1.05, sciaticCurve.getLength())]),
        12,
        10,
        () => ({ rx: 0.088, rz: 0.056 }),
        medAxis
      );
    } else {
      // Procedure B: ACL Semitendinosus (ST) Harvest with Accessory Bands & Stripper Ring
      layers.avulsionGroup.visible = false;
      layers.stHarvestGroup.visible = true;

      let stripperS = L_stTot - 0.12;
      if (p > 0.30 && p <= 0.80) {
        stripperS = lerp(L_stTot - 0.12, s_st1 - 0.15, (p - 0.30) / 0.50);
      } else if (p > 0.80) {
        stripperS = lerp(s_st1 - 0.15, L_stTot - 0.08, (p - 0.80) / 0.20);
      }
      const withdraw = p > 0.80 ? lerp(0, 0.52, (p - 0.80) / 0.20) : 0;
      const tanDist = stCurve.getTangentAt(0.98).normalize();

      const stripPts = [];
      for (let i = 0; i <= 10; i++) {
        const sVal = lerp(s_st1 - 0.15, L_stTot - 0.08, i / 10);
        const pt = ptAtArc(stCurve, sVal, L_stTot);
        if (sVal >= stripperS) {
          pt.addScaledVector(medAxis, 0.12 * ((sVal - stripperS) / Math.max(0.15, L_stTot - stripperS)));
        }
        if (withdraw > 0) pt.addScaledVector(tanDist, withdraw);
        stripPts.push(pt);
      }
      updateTubeFromCurve(layers.stHarvestStrip, mkCurve(stripPts), 22, 10, () => ({ rx: 0.040, rz: 0.036 }), medAxis);

      // Golden accessory band linking distal ST cord toward medial gastroc
      const bandBase = ptAtArc(stCurve, L_stTot - 0.48, L_stTot);
      layers.stAccessoryBand.visible = p < 0.48;
      updateTubeFromCurve(
        layers.stAccessoryBand,
        mkCurve([bandBase, bandBase.clone().lerp(gastrocDistWorld, 0.25).addScaledVector(postAxis, 0.10)]),
        8,
        6,
        () => ({ rx: 0.022, rz: 0.014 }),
        medAxis
      );

      const fStr = frameAtArc(stCurve, stripperS, L_stTot, medAxis);
      layers.stStripperTool.position.copy(fStr.pt).addScaledVector(medAxis, 0.05);
      const zAxis = fStr.tangent.clone().negate().normalize();
      const xAxis = new THREE.Vector3().crossVectors(postAxis, zAxis).normalize();
      const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
      layers.stStripperTool.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
      layers.stStripperTool.visible = p >= 0.22;
    }
  } else {
    layers.surgicalGroup.visible = false;
  }

  // =========================================================================
  // 9. ENERGY CHEVRONS & 10. AXIAL RING
  // =========================================================================
  const showEnergy = energyDirection !== 'quasi-static' || energyIntensity > 35;
  if (showEnergy) {
    const colorHex =
      energyDirection === 'hip-to-knee'
        ? 0x10b981
        : energyDirection === 'knee-to-hip'
        ? 0xf59e0b
        : energyDirection === 'eccentric-stretch'
        ? 0xef4444
        : 0x38bdf8;
    const speed = energyDirection === 'knee-to-hip' ? -0.55 : energyDirection === 'hip-to-knee' ? 0.55 : 0.35;
    for (let i = 0; i < layers.energyChevrons.length; i++) {
      const cone = layers.energyChevrons[i];
      cone.material.color.setHex(colorHex);
      cone.material.opacity = 0.4 + (energyIntensity / 100) * 0.55;
      const u = (((i / layers.energyChevrons.length + animTimeSec * speed) % 1) + 1) % 1;
      const sMap = lerp(s_bflh0 + 0.2, s_bflh1 - 0.2, u);
      const f = frameAtArc(bflhCurve, sMap, L_bflhTot, medAxis);
      cone.position.copy(f.pt).addScaledVector(postAxis, 0.24);
      const dirVec = f.tangent.clone();
      if (energyDirection === 'knee-to-hip') dirVec.negate();
      else if (energyDirection === 'eccentric-stretch' && i % 2 === 1) dirVec.negate();
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirVec);
      cone.scale.setScalar(0.65 + (energyIntensity / 100) * 0.45);
    }
  }

  const sAx = clamp(lerp(0.25, L_bflhTot - 0.25, axialLevel), 0.25, L_bflhTot - 0.25);
  const fAx = frameAtArc(bflhCurve, sAx, L_bflhTot, medAxis);
  const centerAx = femurProxPostWorld.clone().lerp(poplitealCenterWorld, clamp(axialLevel, 0, 1)).addScaledVector(postAxis, 0.14);
  layers.axialRingGroup.position.copy(centerAx);
  layers.axialRingGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fAx.tangent.clone().negate());
}

export function setHamMuscleOpacity(viewer, val) {
  const op = Math.max(0.0, Math.min(1.0, Number(val)));
  viewer.setModuleState({ muscleOpacity: op });
  const L = viewer.activeRig?.layers;
  if (!L) return;
  [L.bflhBelly, L.bfshBelly, L.stProximalBelly, L.stDistalBelly, L.smBelly].forEach((m) => {
    m.material.opacity = op;
    m.material.transparent = op < 0.99;
    m.material.depthWrite = op > 0.80;
    m.visible = op > 0.02;
  });
  L.bflhFascicles.visible = op > 0.08 && (viewer.state.moduleState.fibersVisible ?? true);
}

export function createHamRigPlugin() {
  return {
    id: 'hamstring',
    cameraPresets: HAM_CAMERA_PRESETS,
    visualPresets: HAM_VISUAL_PRESETS,
    defaultCameraPreset: 'obliquePosterior',
    defaultVisualPreset: 'xrayTendonNerve',
    defaultLayers: {
      bflh: true,
      bfsh: true,
      st: true,
      sm: true,
      sciaticNerve: true,
      synergists: false,
      energyFlow: true,
      axialRing: true,
    },
    defaultModuleState: {
      bflhDeltaPct: 0,
      bfshDeltaPct: 0,
      stDeltaPct: 0,
      smDeltaPct: 0,
      muscleOpacity: 0.34,
      fibersVisible: true,
      activeInjuryId: null,
      injuryGrade: 2,
      surgicalActive: false,
      surgicalProcedure: 'avulsionRepair',
      surgicalProgress: 0.14,
      axialLevel: 0.42,
      energyDirection: 'quasi-static',
      energyIntensity: 25,
      movementDangerIntensity: 0,
      movementVulnerableZone: null,
      synergistDemands: { gluteMax: 30, adductorMagnus: 25, gastrocnemius: 25 },
    },
    build: buildHamstringSystem,
    update: updateHamstringSystem,
    registerStructures(rig, reg) {
      const L = rig.layers;
      reg('bflhConjointTendon', [L.bflhConjointTendon, L.stProxTendon], [L.bflhConjointTendon.material, L.stProxTendon.material]);
      reg('bflhCentralAponeurosis', [L.bflhCentralAponeurosis], [L.bflhCentralAponeurosis.material]);
      reg('bflhBelly', [L.bflhBelly, L.bflhFascicles], [L.bflhBelly.material, L.bflhFascicles.material]);
      reg('bflhDistalTendon', [L.bflhDistalTendon], [L.bflhDistalTendon.material]);
      reg('bfshBelly', [L.bfshBelly], [L.bfshBelly.material]);
      reg('distalTJunction', [L.distalTJunction], [L.distalTJunction.material]);
      reg('stProximalBelly', [L.stProximalBelly, L.stDistalBelly], [L.stProximalBelly.material, L.stDistalBelly.material]);
      reg('stRaphe', [L.stRaphe], [L.stRaphe.material]);
      reg('stDistalCordTendon', [L.stDistalCordTendon], [L.stDistalCordTendon.material]);
      reg('smProximalFreeTendon', [L.smProximalFreeTendon], [L.smProximalFreeTendon.material]);
      reg('smBelly', [L.smBelly], [L.smBelly.material]);
      reg('smDistalComplex', [L.smDistalDirect, L.smDistalAnterior, L.smDistalObliquePop], [L.smDistalDirect.material, L.smDistalAnterior.material, L.smDistalObliquePop.material]);
      reg('sciaticNerve', [L.sciaticNerve], [L.sciaticTrunk.material, L.tibialNerve.material, L.fibularNerve.material]);
      reg('gluteMax', [L.gluteMaxMesh], [L.gluteMaxMesh.material]);
      reg('adductorMagnus', [L.addMagnusMesh], [L.addMagnusMesh.material]);
      reg('gastrocnemius', [L.gastrocMesh], [L.gastrocMesh.material]);
    },
    applyVisualPresetExtras(viewer, preset) {
      if (preset.muscleOpacity !== undefined) setHamMuscleOpacity(viewer, preset.muscleOpacity);
    },
    setLayerVisibility(viewer, key, vis) {
      const L = viewer.activeRig?.layers;
      if (!L) return false;
      if (key === 'synergists') {
        L.synergists.visible = vis;
        ['gluteMax', 'adductorMagnus', 'gastrocnemius'].forEach((id) => viewer.setStructureVisible(id, vis, false));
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
      return Boolean(
        viewer.state.layers.energyFlow ||
        ms.activeInjuryId ||
        ms.surgicalActive ||
        ms.movementDangerIntensity > 0
      );
    },
  };
}
