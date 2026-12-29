/**
 * modules/rectusFemoris/rfRig.js
 * Rectus Femoris 3D anatomical rig (dual heads, central tendon, muscle-within-a-muscle,
 * constant-length free tendons with volume-conserving contractile belly, 4-grade lesions,
 * and ACL 3-layer RFT tendon stripper rig) registered as a LowerLimbViewer plugin.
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

export const RF_CAMERA_PRESETS = {
  obliqueFront: { pos: [-3.9, -1.65, 6.4], target: [-0.08, -2.05, 0.15] },
  anterior: { pos: [-0.05, -2.0, 7.6], target: [-0.08, -2.1, 0.15] },
  lateral: { pos: [-7.4, -2.0, 0.35], target: [-0.1, -2.1, 0.18] },
  medial: { pos: [7.4, -2.0, 0.35], target: [-0.1, -2.1, 0.18] },
  posterior: { pos: [0.0, -2.0, -7.6], target: [-0.08, -2.1, 0.0] },
  proximalClose: { pos: [-2.1, 0.35, 3.0], target: [-0.05, -0.25, 0.22] },
  distalHarvest: { pos: [-2.15, -3.15, 2.35], target: [-0.14, -3.55, 0.36] },
  rehabFull: { pos: [-11.2, -0.35, 4.4], target: [0.35, -1.15, -1.65] },
  rehabBench: { pos: [-10.8, 0.5, 6.2], target: [0.35, -0.9, 1.35] },
  rehabStand: { pos: [-12.6, -1.5, 5.6], target: [0.45, -2.6, 0.55] },
  rehabRfClose: { pos: [-4.9, -1.85, 1.35], target: [-0.08, -2.55, -0.95] },
};

export const RF_VISUAL_PRESETS = {
  fullAnatomy: {
    labelZh: '全层实体解剖',
    boneOpacity: 1.0,
    outerMuscleOpacity: 0.88,
    outerFibers: true,
    innerFibers: true,
    layers: {
      bones: true, directHead: true, reflectedHead: true, proximalAnteriorAponeurosis: true,
      centralTendon: true, outerUnipennate: true, innerBipennate: true, posteriorUAponeurosis: true,
      distalRFTendon: true, deepQuadLayers: false, synergists: false,
    },
  },
  xrayCentralTendon: {
    labelZh: '透视中央腱与肌中肌',
    boneOpacity: 0.82,
    outerMuscleOpacity: 0.24,
    outerFibers: false,
    innerFibers: true,
    layers: {
      bones: true, directHead: true, reflectedHead: true, proximalAnteriorAponeurosis: true,
      centralTendon: true, outerUnipennate: true, innerBipennate: true, posteriorUAponeurosis: true,
      distalRFTendon: true, deepQuadLayers: false, synergists: false,
    },
  },
  tendonSkeleton: {
    labelZh: '纯腱膜与肌内腱骨架',
    boneOpacity: 0.55,
    outerMuscleOpacity: 0.0,
    outerFibers: false,
    innerFibers: false,
    layers: {
      bones: true, directHead: true, reflectedHead: true, proximalAnteriorAponeurosis: true,
      centralTendon: true, outerUnipennate: false, innerBipennate: false, posteriorUAponeurosis: true,
      distalRFTendon: true, deepQuadLayers: false, synergists: false,
    },
  },
  muscleWithinMuscle: {
    labelZh: '外层单羽状 vs 内层双羽状',
    boneOpacity: 0.35,
    outerMuscleOpacity: 0.18,
    outerFibers: true,
    innerFibers: true,
    layers: {
      bones: true, directHead: true, reflectedHead: true, proximalAnteriorAponeurosis: true,
      centralTendon: true, outerUnipennate: true, innerBipennate: true, posteriorUAponeurosis: true,
      distalRFTendon: true, deepQuadLayers: false, synergists: false,
    },
  },
  aclSurgical: {
    labelZh: '远端三层股四头肌腱与髌上囊',
    boneOpacity: 0.92,
    outerMuscleOpacity: 0.32,
    outerFibers: false,
    innerFibers: false,
    layers: {
      bones: true, directHead: true, reflectedHead: true, proximalAnteriorAponeurosis: true,
      centralTendon: true, outerUnipennate: true, innerBipennate: false, posteriorUAponeurosis: true,
      distalRFTendon: true, deepQuadLayers: true, synergists: false,
    },
  },
};

/**
 * Builds the complete multi-layered Rectus Femoris anatomical rig,
 * Deep Quad layers (Intermediate VL/VM wings + Deep VI + Suprapatellar Pouch),
 * Synergists, 4-Grade Injury highlights, Movement Danger Glow, ACL 3D Stripper rig,
 * Energy Flow Chevrons, and Axial Ring.
 */
export function buildRectusFemorisSystem(mats) {
  const root = new THREE.Group();

  // 1. Direct Head
  const directHead = new THREE.Mesh(createGridBufferGeometry(14, 10, true), mats.tendonBright.clone());
  tagAnatomy(directHead, 'directHead');
  root.add(directHead);

  // 2. Reflected Head
  const reflectedHead = new THREE.Mesh(createGridBufferGeometry(18, 10, true), mats.tendonBright.clone());
  tagAnatomy(reflectedHead, 'reflectedHead');
  root.add(reflectedHead);

  // 3. Proximal Anterior Aponeurosis (with organic collagen feathering)
  const proximalAnteriorAponeurosis = new THREE.Mesh(createGridBufferGeometry(22, 14, false), mats.aponeurosisSheet.clone());
  proximalAnteriorAponeurosis.renderOrder = 5;
  tagAnatomy(proximalAnteriorAponeurosis, 'proximalAnteriorAponeurosis');
  root.add(proximalAnteriorAponeurosis);

  // 4. Intramuscular Central Tendon
  const centralTendon = new THREE.Mesh(createGridBufferGeometry(28, 14, true), mats.centralTendon.clone());
  centralTendon.renderOrder = 2;
  tagAnatomy(centralTendon, 'centralTendon');
  root.add(centralTendon);

  // 5. Inner Bipennate Core + 28 Bipennate/Radial Fascicles
  const innerGroup = new THREE.Group();
  const innerBelly = new THREE.Mesh(createGridBufferGeometry(28, 16, true), mats.innerMuscle.clone());
  innerBelly.renderOrder = 1;
  const innerFiberBundle = createMultiStrandBufferGeometry(28, 5, 5);
  const innerFascicles = new THREE.Mesh(innerFiberBundle.geo, mats.innerFiber.clone());
  innerFascicles.renderOrder = 2;
  innerGroup.add(innerBelly, innerFascicles);
  tagAnatomy(innerGroup, 'innerBipennate');
  root.add(innerGroup);

  // 6. Outer Unipennate Sleeve + 24 Unipennate Oblique Fascicles
  const outerGroup = new THREE.Group();
  const outerBelly = new THREE.Mesh(createGridBufferGeometry(34, 20, true), mats.outerMuscle.clone());
  outerBelly.renderOrder = 4;
  const outerFiberBundle = createMultiStrandBufferGeometry(24, 5, 5);
  const outerFascicles = new THREE.Mesh(outerFiberBundle.geo, mats.outerFiber.clone());
  outerFascicles.renderOrder = 4;
  outerGroup.add(outerBelly, outerFascicles);
  tagAnatomy(outerGroup, 'outerUnipennate');
  root.add(outerGroup);

  // 7. Distal Posterior U-Shaped Aponeurosis (feathers seamlessly from belly into distal tendon)
  const posteriorUAponeurosis = new THREE.Mesh(createGridBufferGeometry(26, 16, false), mats.posteriorUAponeurosis.clone());
  posteriorUAponeurosis.renderOrder = 3;
  tagAnatomy(posteriorUAponeurosis, 'posteriorUAponeurosis');
  root.add(posteriorUAponeurosis);

  // 8. Distal RF Tendon (inserts cleanly into superior patella pole) & Patellar Tendon
  const distalRFTendon = new THREE.Mesh(createGridBufferGeometry(18, 12, true), mats.tendonBright.clone());
  distalRFTendon.renderOrder = 3;
  tagAnatomy(distalRFTendon, 'distalRFTendon');
  root.add(distalRFTendon);

  const patellarTendon = new THREE.Mesh(createGridBufferGeometry(12, 10, true), mats.tendonBright.clone());
  tagAnatomy(patellarTendon, 'patellarTendon');
  root.add(patellarTendon);

  // 9. Deep Quadriceps Layers (Intermediate VL/VM lamina + oblique wings + Deep VI lamina/belly + Suprapatellar Pouch)
  const deepQuadGroup = new THREE.Group();
  const deepVIMuscle = new THREE.Mesh(createGridBufferGeometry(24, 14, true), mats.deepQuad.clone());
  const intermediateLam = new THREE.Mesh(createGridBufferGeometry(18, 12, true), mats.deepQuadTendon.clone());
  const vlObliqueWing = new THREE.Mesh(createGridBufferGeometry(14, 10, true), mats.deepVastiWing.clone());
  const vmObliqueWing = new THREE.Mesh(createGridBufferGeometry(14, 10, true), mats.deepVastiWing.clone());
  const deepVILam = new THREE.Mesh(createGridBufferGeometry(16, 12, true), mats.deepQuadTendon.clone());
  tagAnatomy(deepVIMuscle, 'deepQuadLayers');
  tagAnatomy(intermediateLam, 'deepQuadLayers');
  tagAnatomy(vlObliqueWing, 'deepQuadLayers');
  tagAnatomy(vmObliqueWing, 'deepQuadLayers');
  tagAnatomy(deepVILam, 'deepQuadLayers');

  const pouchMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), mats.suprapatellarPouch.clone());
  pouchMesh.scale.set(1.18, 1.85, 0.36);
  tagAnatomy(pouchMesh, 'suprapatellarPouch');
  deepQuadGroup.add(deepVIMuscle, intermediateLam, vlObliqueWing, vmObliqueWing, deepVILam, pouchMesh);
  root.add(deepQuadGroup);

  // 10. Synergists & Antagonists
  const synergistGroup = new THREE.Group();
  const iliopsoasMesh = new THREE.Mesh(createGridBufferGeometry(16, 10, true), mats.synergistIliopsoas.clone());
  tagAnatomy(iliopsoasMesh, 'iliopsoas');
  const vlMesh = new THREE.Mesh(createGridBufferGeometry(20, 12, true), mats.synergistVasti.clone());
  const vmMesh = new THREE.Mesh(createGridBufferGeometry(20, 12, true), mats.synergistVasti.clone());
  tagAnatomy(vlMesh, 'vasti');
  tagAnatomy(vmMesh, 'vasti');
  const hamstringsMesh = new THREE.Mesh(createGridBufferGeometry(22, 12, true), mats.synergistHamstrings.clone());
  tagAnatomy(hamstringsMesh, 'hamstrings');
  synergistGroup.add(iliopsoasMesh, vlMesh, vmMesh, hamstringsMesh);
  root.add(synergistGroup);

  // 11. Dual-Mode 3D Pathology & MRI-STIR Visualization Rig (ZERO floating red rings!)
  const pathViz = buildPathologyRig(mats);
  root.add(pathViz.group);

  // 11b. Movement Danger Hotspot Glow
  const dangerGlowMesh = new THREE.Mesh(createGridBufferGeometry(16, 14, true), mats.dangerGlow.clone());
  dangerGlowMesh.visible = false;
  dangerGlowMesh.renderOrder = 6;
  root.add(dangerGlowMesh);

  // 12. ACL Reconstruction RFT Stripper & Layered Dissection Rig (NO folded graft)
  const aclGroup = new THREE.Group();
  aclGroup.visible = false;
  const aclHarvestStrip = new THREE.Mesh(createGridBufferGeometry(24, 10, true), mats.aclStrip.clone());
  const aclMedialMargin = new THREE.Mesh(createGridBufferGeometry(16, 8, true), mats.aclMargin.clone());
  const aclLateralMargin = new THREE.Mesh(createGridBufferGeometry(16, 8, true), mats.aclMargin.clone());
  const aclCleavagePlane = new THREE.Mesh(createGridBufferGeometry(18, 10, false), mats.aclCleavage.clone());
  const aclTractionSuture = new THREE.Mesh(createGridBufferGeometry(8, 6, true), mats.aclStrip.clone());
  const aclStripperTool = buildTendonStripperTool(mats);
  aclGroup.add(
    aclHarvestStrip,
    aclMedialMargin,
    aclLateralMargin,
    aclCleavagePlane,
    aclTractionSuture,
    aclStripperTool
  );
  root.add(aclGroup);

  // 13. Biarticular Energy Transfer Chevrons
  const energyGroup = new THREE.Group();
  const energyChevrons = [];
  const chevronGeo = new THREE.ConeGeometry(0.095, 0.22, 10);
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.85 });
    const cone = new THREE.Mesh(chevronGeo, mat);
    energyChevrons.push(cone);
    energyGroup.add(cone);
  }
  root.add(energyGroup);

  // 14. Axial Cross-Section Ring Indicator
  const axialRingGroup = new THREE.Group();
  const axialDisc = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.48, 36), mats.axialRing);
  axialDisc.rotation.x = Math.PI / 2;
  const axialRim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.014, 8, 36), mats.axialRingEdge);
  axialRim.rotation.x = Math.PI / 2;
  axialRingGroup.add(axialDisc, axialRim);
  root.add(axialRingGroup);

  return {
    root,
    layers: {
      directHead,
      reflectedHead,
      proximalAnteriorAponeurosis,
      centralTendon,
      innerBipennate: innerGroup,
      innerBelly,
      innerFascicles,
      innerFiberBundle,
      outerUnipennate: outerGroup,
      outerBelly,
      outerFascicles,
      outerFiberBundle,
      posteriorUAponeurosis,
      distalRFTendon,
      patellarTendon,
      deepQuadLayers: deepQuadGroup,
      deepVIMuscle,
      intermediateLam,
      vlObliqueWing,
      vmObliqueWing,
      deepVILam,
      suprapatellarPouch: pouchMesh,
      synergists: synergistGroup,
      iliopsoasMesh,
      vlMesh,
      vmMesh,
      hamstringsMesh,
      pathViz,
      dangerGlowMesh,
      aclGroup,
      aclHarvestStrip,
      aclMedialMargin,
      aclLateralMargin,
      aclCleavagePlane,
      aclTractionSuture,
      aclStripperTool,
      energyGroup,
      energyChevrons,
      axialRingGroup,
    },
  };
}

/**
 * Updates all dynamic meshes smoothly in-place from world-space skeletal anchors and state.
 */
export function updateRectusFemorisSystem(rig, worldAnchors, state) {
  const { layers } = rig;
  const {
    aiisWorld,
    acetabBackWorld,
    acetabMidWorld,
    acetabAntWorld,
    patellaSupWorld,
    patellaApexWorld,
    tibialTuberosityWorld,
    trochleaPulleyWorld,
    femurProximalAntWorld,
    femurMidAntWorld,
    femurDistalAntWorld,
    femurLateralWorld,
    femurMedialWorld,
    pouchPosWorld,
    pouchQuatWorld,
    iliopsoasOrigWorld,
    lesserTrochWorld,
    ischialWorld,
    pesAnserinusWorld,
    thighMedialAxisWorld,
    thighAnteriorAxisWorld,
  } = worldAnchors;

  const {
    mtuDeltaPct = 0,
    kneeFlexDeg = 5,
    activeInjuryId = null,
    injuryGrade = 2,
    injuryVizMode = 'anatomy',
    aclActive = false,
    aclProgress = 0.12,
    aclLayerSpread = 0.45,
    axialLevel = 0.45,
    energyDirection = 'quasi-static',
    energyIntensity = 25,
    movementDangerIntensity = 0,
    movementVulnerableZone = null,
    animTimeSec = 0,
    synergistDemands = {},
    outerFibersVisible = true,
    innerFibersVisible = true,
  } = state;

  // True anterior direction orthogonal to femoral shaft
  const antAxis = (thighAnteriorAxisWorld || new THREE.Vector3(0, 0, 1)).clone().normalize();
  const medAxis = (thighMedialAxisWorld || new THREE.Vector3(1, 0, 0)).clone().normalize();

  const deglovingMode = activeInjuryId === 'degloving';
  const intraMode = activeInjuryId === 'intratendinous';
  const grade = clamp(Math.round(Number(injuryGrade || 2)), 1, 4);

  // Align RF anatomical path smoothly from AIIS over anterior femoral contour & trochlear pulley into superior patella pole
  const femurDown = femurDistalAntWorld.clone().sub(femurProximalAntWorld).normalize();
  const pMidProx = femurProximalAntWorld.clone().addScaledVector(antAxis, 0.25);
  const pMid = femurMidAntWorld.clone().addScaledVector(antAxis, 0.26);
  const pDistBelly = femurDistalAntWorld.clone().addScaledVector(antAxis, 0.24);

  // Anti-S-loop guard at extreme hip flexion (> 95 deg) when AIIS approaches pMidProx
  const dirToMid = pMid.clone().sub(aiisWorld);
  const projProx = dirToMid.lengthSq() > 1e-5 ? pMidProx.clone().sub(aiisWorld).dot(dirToMid.clone().normalize()) : 1;
  const useProx = projProx > 0.35;
  const pProxJunc = aiisWorld.clone().lerp(useProx ? pMidProx : pMid, useProx ? 0.38 : 0.22);

  // Straight alignment in extension; smooth trochlear wrap only in deeper knee flexion (> 35 deg)
  const pulleyBlend = clamp((kneeFlexDeg - 35) / 50, 0, 1);
  const crestBlend = clamp((kneeFlexDeg - 65) / 55, 0, 1);
  const pSupraGuide = pDistBelly
    .clone()
    .lerp(patellaSupWorld, 0.36)
    .lerp(trochleaPulleyWorld.clone().addScaledVector(antAxis, 0.14), pulleyBlend);
  const trochleaCrest = trochleaPulleyWorld.clone().addScaledVector(femurDown, 0.42).addScaledVector(antAxis, 0.14);
  const pTrochleaWrap = pDistBelly.clone().lerp(patellaSupWorld, 0.72).lerp(trochleaCrest, crestBlend);

  const rfCurve = new THREE.CatmullRomCurve3(
    useProx
      ? [aiisWorld.clone(), pProxJunc, pMidProx, pMid, pDistBelly, pSupraGuide, pTrochleaWrap, patellaSupWorld.clone()]
      : [aiisWorld.clone(), pProxJunc, pMid, pDistBelly, pSupraGuide, pTrochleaWrap, patellaSupWorld.clone()]
  );
  rfCurve.arcLengthDivisions = 120;
  const totalLen = rfCurve.getLength();
  const ptAt = (s) => rfCurve.getPointAt(clamp(s / Math.max(1e-4, totalLen), 0, 1));

  // Physiological constant-length free tendons & sliding aponeuroses vs contractile muscle belly
  const tendonStrain = clamp(mtuDeltaPct * 0.0014, -0.025, 0.04); // ~2-4% realistic elastic tendon compliance
  const L_direct = clamp(0.44 * (1 + tendonStrain), 0.36, Math.min(0.50, totalLen * 0.18));
  const L_distal = clamp(0.66 * (1 + tendonStrain), 0.56, Math.min(0.74, totalLen * 0.24));
  const s_distalStart = totalLen - L_distal;

  const s_bellyStart = L_direct * 0.65;
  const s_bellyEnd = totalLen - L_distal * 0.85;
  const L_belly = Math.max(0.8, s_bellyEnd - s_bellyStart);

  // Volume conservation: shortening visibly bulges the belly; lengthening thins it
  const bellyRatio = clamp(L_belly / 3.38, 0.58, 1.48);
  const volBulge = Math.pow(1 / bellyRatio, 0.62);

  // Stiff aponeurotic sheets & central tendon slide with their proximal/distal anchors
  const s_paaStart = s_bellyStart;
  const L_paa = Math.min(1.62 * (1 + tendonStrain), L_belly * 0.72);
  const s_paaEnd = s_paaStart + L_paa;

  const s_ctStart = L_direct * 0.72;
  const L_ct = Math.min((deglovingMode ? 1.85 : 2.20) * (1 + tendonStrain), L_belly * 0.88);
  const s_ctEnd = s_ctStart + L_ct;

  const s_puEnd = s_distalStart + 0.08;
  const L_pu = Math.min(1.98 * (1 + tendonStrain), L_belly * 0.84);
  const s_puStart = Math.max(s_bellyStart + 0.12, s_puEnd - L_pu);

  const s_innerStart = s_bellyStart + 0.05 * L_belly;
  const s_innerEnd = s_bellyEnd - 0.12 * L_belly;
  const retractShift = deglovingMode ? (grade >= 3 ? 0.24 : 0.13) : 0;

  // 1. Direct Head (AIIS -> constant-length s = L_direct)
  const directCurve = new THREE.CatmullRomCurve3([
    aiisWorld.clone(),
    ptAt(L_direct * 0.5),
    ptAt(L_direct),
  ]);
  updateTubeFromCurve(
    layers.directHead,
    directCurve,
    14,
    10,
    (u) => ({
      rx: 0.072 - 0.008 * u,
      rz: 0.042 + 0.006 * Math.sin(u * Math.PI),
    }),
    medAxis
  );

  // 2. Reflected Head (Supra-acetabular groove wrapping forward into conjoined proximal central tendon)
  const pReflJoin = ptAt(L_direct * 0.42);
  const pReflMid = acetabAntWorld.clone().lerp(pReflJoin, 0.52).addScaledVector(antAxis, -0.025);
  const reflCurve = new THREE.CatmullRomCurve3([
    acetabBackWorld.clone(),
    acetabMidWorld.clone(),
    acetabAntWorld.clone(),
    pReflMid,
    pReflJoin,
  ]);
  updateTubeFromCurve(
    layers.reflectedHead,
    reflCurve,
    18,
    10,
    (u) => ({
      rx: 0.058 * (1 - 0.15 * u),
      rz: 0.036,
    }),
    medAxis
  );

  // Outer belly profile helper along physical arc length s (smoothly meets directHead & distalRFTendon)
  function outerRadiiAtArc(s) {
    const frac = clamp((s - s_bellyStart) / L_belly, 0, 1);
    const env = Math.sin(Math.pow(frac, 0.78) * Math.PI);
    const bulge = volBulge * (deglovingMode ? 1.12 : 1.0);
    const rxBase = Math.max(0.068, 0.258 * env * bulge);
    const rzBase = Math.max(0.025, 0.216 * env * bulge);

    if (frac < 0.12) {
      const k = frac / 0.12;
      const smoothK = k * k * (3 - 2 * k);
      return {
        rx: lerp(0.070, rxBase, smoothK),
        rz: lerp(0.044, rzBase, smoothK),
      };
    }
    if (frac > 0.76) {
      const distBlend = (frac - 0.76) / 0.24;
      const smoothD = distBlend * distBlend;
      return {
        rx: lerp(rxBase, 0.118, smoothD),
        rz: lerp(rzBase, 0.025, smoothD),
      };
    }
    return { rx: rxBase, rz: rzBase };
  }

  // Inner belly profile helper (retracted proximally during degloving)
  function innerRadiiAtArc(s) {
    const L_inner = Math.max(0.4, s_innerEnd - s_innerStart);
    const rawFrac = (s + retractShift - s_innerStart) / L_inner;
    if (rawFrac <= 0 || rawFrac >= 1) return { rx: 0.008, rz: 0.008 };
    const env = Math.sin(Math.pow(rawFrac, 0.82) * Math.PI);
    const scale = deglovingMode ? 0.80 : 1.0;
    return {
      rx: Math.max(0.012, 0.145 * env * volBulge * scale),
      rz: Math.max(0.010, 0.125 * env * volBulge * scale),
    };
  }

  // Update Outer Unipennate Muscle Sleeve (34 x 20) strictly across contractile belly [s_bellyStart..s_bellyEnd]
  const uSegs = 34;
  const fullFrames = computeCurveFramesArc(rfCurve, s_bellyStart, s_bellyEnd, totalLen, uSegs, medAxis);
  {
    const pos = layers.outerBelly.geometry.attributes.position;
    for (let i = 0; i <= uSegs; i++) {
      const f = fullFrames[i];
      const { rx, rz } = outerRadiiAtArc(f.s);
      for (let j = 0; j < 20; j++) {
        const ang = (j / 20) * Math.PI * 2;
        const cm = Math.cos(ang) * rx;
        const sinA = Math.sin(ang);
        const ca = sinA * rz * (sinA < 0 ? 0.84 : 1.02);
        pos.setXYZ(
          i * 20 + j,
          f.pt.x + f.medial.x * cm + f.anterior.x * ca,
          f.pt.y + f.medial.y * cm + f.anterior.y * ca,
          f.pt.z + f.medial.z * cm + f.anterior.z * ca
        );
      }
    }
    pos.needsUpdate = true;
    layers.outerBelly.geometry.computeVertexNormals();
  }

  // Update Inner Bipennate Core (28 x 16)
  const innerSegs = 28;
  const innerFrames = computeCurveFramesArc(rfCurve, s_innerStart, s_innerEnd, totalLen, innerSegs, medAxis);
  {
    const pos = layers.innerBelly.geometry.attributes.position;
    for (let i = 0; i <= innerSegs; i++) {
      const f = innerFrames[i];
      const { rx, rz } = innerRadiiAtArc(f.s);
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
    layers.innerBelly.geometry.computeVertexNormals();
  }

  // Update Central Intramuscular Tendon (28 x 14, near-constant length sliding from proximal head)
  const ctSegs = 28;
  const ctFrames = computeCurveFramesArc(rfCurve, s_ctStart, s_ctEnd, totalLen, ctSegs, medAxis);
  {
    const pos = layers.centralTendon.geometry.attributes.position;
    for (let i = 0; i <= ctSegs; i++) {
      const f = ctFrames[i];
      const s = i / ctSegs;
      const taper = s < 0.12 ? 0.55 + s * 3.7 : Math.max(0.18, 1.0 - Math.pow((s - 0.12) / 0.88, 1.35));
      const commaCurve = Math.max(0, 1 - s * 2.6);
      const crimpAmp = grade >= 4 ? 0.048 : grade === 3 ? 0.036 : 0.022;
      const crimp = intraMode && s > 0.40 && s < 0.74 ? Math.sin(s * 38) * crimpAmp : 0;

      const halfThickMed = 0.016 * (0.7 + 0.5 * taper);
      const halfHeightAnt = 0.105 * taper;

      for (let j = 0; j < 14; j++) {
        const ang = (j / 14) * Math.PI * 2;
        const localAnt = Math.sin(ang) * halfHeightAnt;
        const localMed = Math.cos(ang) * halfThickMed + commaCurve * 0.045 * (localAnt * localAnt * 40 - 0.12) + crimp;
        pos.setXYZ(
          i * 14 + j,
          f.pt.x + f.medial.x * localMed + f.anterior.x * localAnt,
          f.pt.y + f.medial.y * localMed + f.anterior.y * localAnt,
          f.pt.z + f.medial.z * localMed + f.anterior.z * localAnt
        );
      }
    }
    pos.needsUpdate = true;
    layers.centralTendon.geometry.computeVertexNormals();
  }

  // Update Proximal Anterior Aponeurosis (22 x 14, near-constant length sheet hugging proximal belly)
  const paaSegs = 22;
  const paaFrames = computeCurveFramesArc(rfCurve, s_paaStart, s_paaEnd, totalLen, paaSegs, medAxis);
  {
    const pos = layers.proximalAnteriorAponeurosis.geometry.attributes.position;
    for (let i = 0; i <= paaSegs; i++) {
      const f = paaFrames[i];
      const s = i / paaSegs;
      const { rx, rz } = outerRadiiAtArc(f.s);
      const arcSpan = Math.PI * (0.48 + 0.34 * Math.sin(s * Math.PI));
      for (let j = 0; j <= 14; j++) {
        const frac = j / 14 - 0.5;
        const ang = Math.PI / 2 + frac * arcSpan;
        const cm = Math.cos(ang) * (rx + 0.004);
        const ca = Math.sin(ang) * (rz * 1.02 + 0.005);
        pos.setXYZ(
          i * 15 + j,
          f.pt.x + f.medial.x * cm + f.anterior.x * ca,
          f.pt.y + f.medial.y * cm + f.anterior.y * ca,
          f.pt.z + f.medial.z * cm + f.anterior.z * ca
        );
      }
    }
    pos.needsUpdate = true;
    layers.proximalAnteriorAponeurosis.geometry.computeVertexNormals();
  }

  // Update Distal Posterior U-Shaped Aponeurosis (26 x 16, near-constant length sheet anchored distally)
  const puSegs = 26;
  const puFrames = computeCurveFramesArc(rfCurve, s_puStart, s_puEnd, totalLen, puSegs, medAxis);
  {
    const pos = layers.posteriorUAponeurosis.geometry.attributes.position;
    for (let i = 0; i <= puSegs; i++) {
      const f = puFrames[i];
      const s = i / puSegs;
      const { rx, rz } = outerRadiiAtArc(f.s);
      const wrapArc = Math.PI * (0.70 + 0.42 * Math.sin(s * Math.PI * 0.85));
      const rM = lerp(rx + 0.003, 0.118, Math.pow(s, 2.2));
      const rA = lerp(rz * 0.84, 0.025, Math.pow(s, 2.0));
      for (let j = 0; j <= 16; j++) {
        const frac = j / 16 - 0.5;
        const ang = -Math.PI / 2 + frac * wrapArc;
        const cm = Math.cos(ang) * rM;
        const ca = Math.sin(ang) * rA;
        pos.setXYZ(
          i * 17 + j,
          f.pt.x + f.medial.x * cm + f.anterior.x * ca,
          f.pt.y + f.medial.y * cm + f.anterior.y * ca,
          f.pt.z + f.medial.z * cm + f.anterior.z * ca
        );
      }
    }
    pos.needsUpdate = true;
    layers.posteriorUAponeurosis.geometry.computeVertexNormals();
  }

  // Update Outer Unipennate Fascicles (24 curved strands bridging anterior -> posterior U aponeurosis)
  layers.outerFascicles.visible = outerFibersVisible;
  if (outerFibersVisible) {
    for (let k = 0; k < 24; k++) {
      const row = Math.floor(k / 2);
      const side = k % 2 === 0 ? 1 : -1;
      const frac = row / 11;
      const sOrig = clamp(lerp(s_paaStart + 0.14, s_paaEnd - 0.08, frac), s_bellyStart + 0.08, s_bellyEnd - 0.28);
      const sIns = clamp(Math.max(sOrig + 0.18, lerp(s_puStart + 0.12, s_puEnd - 0.16, frac)), sOrig + 0.18, s_bellyEnd - 0.04);

      const f0 = frameAtArc(rfCurve, sOrig, totalLen, medAxis);
      const f1 = frameAtArc(rfCurve, 0.5 * (sOrig + sIns), totalLen, medAxis);
      const f2 = frameAtArc(rfCurve, sIns, totalLen, medAxis);
      const r0 = outerRadiiAtArc(sOrig);
      const r1 = outerRadiiAtArc(f1.s);
      const r2 = outerRadiiAtArc(sIns);

      const spreadM = side * (0.28 + (row % 3) * 0.20);
      const p0 = f0.pt.clone()
        .addScaledVector(f0.medial, spreadM * r0.rx)
        .addScaledVector(f0.anterior, r0.rz * 0.94);
      const p2 = f2.pt.clone()
        .addScaledVector(f2.medial, side * 0.72 * r2.rx)
        .addScaledVector(f2.anterior, -r2.rz * 0.62);
      const midM = lerp(spreadM * r0.rx, side * 0.72 * r2.rx, 0.5) + side * 0.14 * r1.rx;
      const midA = lerp(r0.rz * 0.94, -r2.rz * 0.62, 0.5) + 0.04;
      const p1 = f1.pt.clone()
        .addScaledVector(f1.medial, midM)
        .addScaledVector(f1.anterior, midA);

      updateSingleStrandInMerged(layers.outerFiberBundle, k, p0, p1, p2, 0.011);
    }
    layers.outerFiberBundle.geo.attributes.position.needsUpdate = true;
    layers.outerFiberBundle.geo.computeVertexNormals();
  }

  // Update Inner Bipennate / Radial Fascicles (28 strands bridging central tendon -> deep/posterior U aponeurosis)
  layers.innerFascicles.visible = innerFibersVisible;
  if (innerFibersVisible) {
    for (let k = 0; k < 28; k++) {
      const row = Math.floor(k / 2);
      const side = k % 2 === 0 ? 1 : -1;
      const frac = row / 13;
      const rawOrig = lerp(s_ctStart + 0.14, s_ctEnd - 0.10, frac) - retractShift;
      const sOrig = clamp(rawOrig, s_ctStart + 0.08, s_bellyEnd - 0.24);
      const sIns = clamp(
        Math.max(sOrig + 0.16, lerp(s_bellyStart + 0.34 * L_belly, s_puEnd - 0.16, frac)),
        sOrig + 0.16,
        s_bellyEnd - 0.08
      );

      const f0 = frameAtArc(rfCurve, sOrig, totalLen, medAxis);
      const f1 = frameAtArc(rfCurve, 0.48 * sOrig + 0.52 * sIns, totalLen, medAxis);
      const f2 = frameAtArc(rfCurve, sIns, totalLen, medAxis);
      const r2 = innerRadiiAtArc(sIns - retractShift);

      const antOffset = ((row % 3) - 1) * 0.032;
      const p0 = f0.pt.clone()
        .addScaledVector(f0.medial, side * 0.015)
        .addScaledVector(f0.anterior, antOffset);
      const p2 = f2.pt.clone()
        .addScaledVector(f2.medial, side * Math.max(0.055, r2.rx * 0.96))
        .addScaledVector(f2.anterior, -Math.max(0.035, r2.rz * 0.68));
      const midM = lerp(side * 0.015, side * Math.max(0.055, r2.rx * 0.96), 0.48) + side * 0.045;
      const midA = lerp(antOffset, -Math.max(0.035, r2.rz * 0.68), 0.48) + antOffset * 0.4;
      const p1 = f1.pt.clone()
        .addScaledVector(f1.medial, midM)
        .addScaledVector(f1.anterior, midA);

      updateSingleStrandInMerged(layers.innerFiberBundle, k, p0, p1, p2, 0.010);
    }
    layers.innerFiberBundle.geo.attributes.position.needsUpdate = true;
    layers.innerFiberBundle.geo.computeVertexNormals();
  }

  // 8. Distal RF Tendon: constant physical length L_distal straight into superior pole of patella
  const aclSpreadAmt = aclActive ? clamp(aclLayerSpread, 0, 1) * 0.12 : 0;
  const distalOffset = antAxis.clone().multiplyScalar(aclSpreadAmt);

  const pQTStart = ptAt(s_distalStart);
  const pQTMid1 = ptAt(s_distalStart + L_distal * 0.33);
  const pQTMid2 = ptAt(s_distalStart + L_distal * 0.67);
  const pQTEnd = patellaSupWorld.clone();

  const distalCurve = new THREE.CatmullRomCurve3([
    pQTStart.clone(),
    pQTMid1.clone().add(distalOffset.clone().multiplyScalar(0.5)),
    pQTMid2.clone().add(distalOffset),
    pQTEnd.clone().add(distalOffset),
  ]);
  updateTubeFromCurve(
    layers.distalRFTendon,
    distalCurve,
    18,
    12,
    (u) => ({
      rx: 0.118 + 0.012 * Math.pow(u, 2),
      rz: 0.025 + 0.004 * Math.sin(u * Math.PI),
    }),
    medAxis
  );
  // In ACL mode, fade full distalRFTendon & show split margins + central strip so harvest gap is obvious
  if (aclActive) {
    layers.distalRFTendon.material.opacity = 0.20;
    layers.distalRFTendon.material.transparent = true;
  }

  // Patellar Tendon (Patella Apex -> Tibial Tuberosity, constant length via trochlear solver)
  const patTendonCurve = new THREE.CatmullRomCurve3([
    patellaApexWorld.clone(),
    patellaApexWorld.clone().lerp(tibialTuberosityWorld, 0.5),
    tibialTuberosityWorld.clone(),
  ]);
  updateTubeFromCurve(
    layers.patellarTendon,
    patTendonCurve,
    12,
    10,
    (u) => ({
      rx: 0.105 - 0.015 * u,
      rz: 0.032,
    }),
    medAxis
  );

  // 9. Deep Quadriceps Layers (Posterior to Superficial RFT along -antAxis!) & Suprapatellar Pouch
  const viBellyCurve = new THREE.CatmullRomCurve3([
    femurProximalAntWorld.clone().addScaledVector(antAxis, 0.06),
    femurMidAntWorld.clone().addScaledVector(antAxis, 0.07),
    femurDistalAntWorld.clone().addScaledVector(antAxis, 0.06),
  ]);
  updateTubeFromCurve(
    layers.deepVIMuscle,
    viBellyCurve,
    24,
    14,
    (u) => {
      const env = Math.sin(u * Math.PI);
      return { rx: 0.12 + 0.16 * env, rz: 0.06 + 0.075 * env };
    },
    medAxis
  );

  const midLamDepth = -(0.052 + aclSpreadAmt * 0.45);
  const deepLamDepth = -(0.106 + aclSpreadAmt * 1.15);
  const midLamOffset = antAxis.clone().multiplyScalar(midLamDepth);
  const deepLamOffset = antAxis.clone().multiplyScalar(deepLamDepth);

  updateTubeFromCurve(
    layers.intermediateLam,
    new THREE.CatmullRomCurve3([
      pQTStart.clone().add(midLamOffset),
      pQTMid1.clone().add(midLamOffset),
      pQTMid2.clone().add(midLamOffset),
      pQTEnd.clone().add(midLamOffset.clone().multiplyScalar(0.82)),
    ]),
    18,
    12,
    () => ({ rx: 0.148, rz: 0.022 }),
    medAxis
  );

  // Oblique VL (lateral) & VM (medial) tendinous wings converging into Intermediate Lamina
  const pWingTarget = pQTMid2.clone().add(midLamOffset);
  const pWingTargetEnd = pQTEnd.clone().add(midLamOffset.clone().multiplyScalar(0.82));
  updateTubeFromCurve(
    layers.vlObliqueWing,
    new THREE.CatmullRomCurve3([
      femurLateralWorld.mid.clone().lerp(pQTStart, 0.35).addScaledVector(medAxis, -0.18),
      pWingTarget.clone().addScaledVector(medAxis, -0.14),
      pWingTargetEnd.clone().addScaledVector(medAxis, -0.06),
    ]),
    14,
    10,
    (u) => ({ rx: 0.065 + 0.02 * u, rz: 0.018 }),
    medAxis
  );
  updateTubeFromCurve(
    layers.vmObliqueWing,
    new THREE.CatmullRomCurve3([
      femurMedialWorld.mid.clone().lerp(pQTStart, 0.35).addScaledVector(medAxis, 0.18),
      pWingTarget.clone().addScaledVector(medAxis, 0.14),
      pWingTargetEnd.clone().addScaledVector(medAxis, 0.06),
    ]),
    14,
    10,
    (u) => ({ rx: 0.065 + 0.02 * u, rz: 0.018 }),
    medAxis
  );

  updateTubeFromCurve(
    layers.deepVILam,
    new THREE.CatmullRomCurve3([
      pQTStart.clone().add(deepLamOffset),
      pQTMid1.clone().add(deepLamOffset),
      pQTMid2.clone().add(deepLamOffset),
      pQTEnd.clone().add(deepLamOffset.clone().multiplyScalar(0.80)),
    ]),
    16,
    12,
    () => ({ rx: 0.136, rz: 0.020 }),
    medAxis
  );

  // Suprapatellar Pouch positioned directly posterior to Deep VI Lamina
  const pouchBase = pQTMid2.clone().addScaledVector(antAxis, deepLamDepth - 0.065);
  layers.suprapatellarPouch.position.copy(pouchBase.lerp(pouchPosWorld, 0.35));
  layers.suprapatellarPouch.quaternion.copy(pouchQuatWorld);

  // 10. Update Synergist Silhouettes
  const ilioCurve = new THREE.CatmullRomCurve3([
    iliopsoasOrigWorld.clone(),
    iliopsoasOrigWorld.clone().lerp(lesserTrochWorld, 0.5).addScaledVector(antAxis, 0.22),
    lesserTrochWorld.clone(),
  ]);
  updateTubeFromCurve(
    layers.iliopsoasMesh,
    ilioCurve,
    16,
    10,
    (u) => ({
      rx: 0.14 * (1 - 0.55 * u),
      rz: 0.11 * (1 - 0.5 * u),
    }),
    medAxis
  );
  layers.iliopsoasMesh.material.opacity = 0.22 + ((synergistDemands.iliopsoas || 30) / 100) * 0.45;

  const vlCurve = new THREE.CatmullRomCurve3([
    femurLateralWorld.top.clone(),
    femurLateralWorld.mid.clone(),
    patellaSupWorld.clone().addScaledVector(medAxis, -0.18),
  ]);
  updateTubeFromCurve(
    layers.vlMesh,
    vlCurve,
    20,
    12,
    (u) => ({
      rx: 0.09 + 0.15 * Math.sin(u * Math.PI),
      rz: 0.12 + 0.16 * Math.sin(u * Math.PI),
    }),
    medAxis
  );

  const vmCurve = new THREE.CatmullRomCurve3([
    femurMedialWorld.top.clone(),
    femurMedialWorld.mid.clone(),
    patellaSupWorld.clone().addScaledVector(medAxis, 0.19),
  ]);
  updateTubeFromCurve(
    layers.vmMesh,
    vmCurve,
    20,
    12,
    (u) => ({
      rx: 0.08 + 0.14 * Math.sin(u * Math.PI),
      rz: 0.11 + 0.14 * Math.sin(u * Math.PI),
    }),
    medAxis
  );
  const vastiOp = 0.14 + ((synergistDemands.vasti || 35) / 100) * 0.34;
  layers.vlMesh.material.opacity = vastiOp;
  layers.vmMesh.material.opacity = vastiOp;

  const hamMid = ischialWorld.clone().lerp(pesAnserinusWorld, 0.52).addScaledVector(antAxis, -0.22);
  const hamCurve = new THREE.CatmullRomCurve3([ischialWorld.clone(), hamMid, pesAnserinusWorld.clone()]);
  updateTubeFromCurve(
    layers.hamstringsMesh,
    hamCurve,
    22,
    12,
    (u) => ({
      rx: 0.09 + 0.14 * Math.sin(u * Math.PI),
      rz: 0.08 + 0.12 * Math.sin(u * Math.PI),
    }),
    medAxis
  );
  layers.hamstringsMesh.material.opacity = 0.18 + ((synergistDemands.hamstrings || 30) / 100) * 0.46;

  // 11. Dual-Mode 3D Pathology & MRI-STIR Visualization (ZERO red torus rings!)
  if (activeInjuryId) {
    const halfSpanS = grade === 1 ? 0.24 : grade === 2 ? 0.38 : grade === 3 ? 0.56 : 0.72;
    const sCtFocus = lerp(s_ctStart, s_ctEnd, 0.55);
    let pathSpec = null;

    if (activeInjuryId === 'proximalDirect') {
      const pEnd = ptAt(clamp(L_direct * (0.42 + grade * 0.14), 0.18, L_direct * 1.15));
      const pMid = aiisWorld.clone().lerp(pEnd, 0.5);
      const isAvul = grade === 4;
      pathSpec = {
        vizMode: injuryVizMode,
        kind: isAvul ? 'avulsion' : grade === 1 ? 'edema' : 'mtjTear',
        grade,
        curve: new THREE.CatmullRomCurve3([aiisWorld.clone().lerp(pEnd, 0.12), pMid, pEnd]),
        gapCenter: aiisWorld.clone().lerp(pEnd, 0.36),
        proxFace: aiisWorld.clone().lerp(pEnd, 0.14),
        distFace: aiisWorld.clone().lerp(pEnd, 0.58),
        gapLen: 0.24,
        axisMed: medAxis,
        axisAnt: antAxis,
        radius: { rx: 0.088, rz: 0.072 },
        animTimeSec,
        callout: {
          title: isAvul ? '直头近端撕脱 (AIIS)' : '直头游离腱损伤',
          sub: isAvul ? `G4 · 残端毛糙回缩 · 局灶血肿` : `G${grade} · BAMIC ${grade === 1 ? '1c' : grade === 2 ? '2c' : '3c'} · 近端直头`,
          pathologyTagZh: isAvul ? '解剖病理 · 完全撕脱' : '解剖病理 · 肌腱损伤',
          mriTagZh: 'MRI STIR · 近端高信号',
        },
      };
    } else if (activeInjuryId === 'proximalReflected') {
      pathSpec = {
        vizMode: injuryVizMode,
        kind: grade === 4 ? 'avulsion' : grade === 1 ? 'edema' : 'mtjTear',
        grade,
        curve: new THREE.CatmullRomCurve3([acetabBackWorld.clone(), acetabMidWorld.clone(), acetabAntWorld.clone()]),
        axisMed: medAxis,
        axisAnt: antAxis,
        radius: { rx: 0.078, rz: 0.064 },
        animTimeSec,
        callout: {
          title: '反折头髋臼上缘损伤',
          sub: `G${grade} · 反折头走行区 · 易漏诊`,
          pathologyTagZh: '解剖病理 · 游离腱损伤',
          mriTagZh: 'MRI STIR · 髋臼上缘信号',
        },
      };
    } else if (activeInjuryId === 'centralMtj') {
      const sA = Math.max(s_ctStart + 0.1, sCtFocus - halfSpanS);
      const sB = Math.min(s_ctEnd, sCtFocus + halfSpanS);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: grade === 1 ? 'edema' : 'mtjTear',
        grade,
        curve: new THREE.CatmullRomCurve3([ptAt(sA), ptAt(0.5 * (sA + sB)), ptAt(sB)]),
        axisMed: medAxis,
        axisAnt: antAxis,
        radius: { rx: 0.11, rz: 0.11 },
        animTimeSec,
        callout: {
          title: '中央腱周围 MTJ 损伤',
          sub: `G${grade} · 羽毛状水肿${grade >= 2 ? ' + 局部裂隙' : ''}`,
          pathologyTagZh: '解剖病理 · MTJ 拉伤',
          mriTagZh: 'MRI STIR · 羽毛状高信号',
        },
      };
    } else if (activeInjuryId === 'intratendinous') {
      const sA = Math.max(s_ctStart + 0.1, sCtFocus - halfSpanS * 0.85);
      const sB = Math.min(s_ctEnd, sCtFocus + halfSpanS * 0.85);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: 'intratendinous',
        grade,
        curve: new THREE.CatmullRomCurve3([ptAt(sA), ptAt(0.5 * (sA + sB)), ptAt(sB)]),
        axisMed: medAxis,
        axisAnt: antAxis,
        radius: { rx: 0.095, rz: 0.095 },
        animTimeSec,
        callout: {
          title: '肌内中央腱腱内撕裂',
          sub: `G${grade} · 波浪松弛征 (Loss of tension)`,
          pathologyTagZh: '解剖病理 · 腱内裂隙',
          mriTagZh: 'MRI STIR · 腱内线状高信号',
        },
      };
    } else if (activeInjuryId === 'degloving') {
      const sA = Math.max(s_innerStart + 0.08, sCtFocus - halfSpanS);
      const sB = Math.min(s_innerEnd - 0.08, sCtFocus + halfSpanS);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: 'fluidCrescent',
        grade,
        curve: new THREE.CatmullRomCurve3([ptAt(sA), ptAt(0.5 * (sA + sB)), ptAt(sB)]),
        axisMed: medAxis,
        axisAnt: antAxis,
        radius: { rx: 0.125, rz: 0.11 },
        animTimeSec,
        callout: {
          title: '肌中肌脱套样分离',
          sub: `G${grade} · 内外羽状界面环形积液`,
          pathologyTagZh: '解剖病理 · 脱套裂隙积液',
          mriTagZh: 'MRI STIR · 环形液性高信号',
        },
      };
    } else if (activeInjuryId === 'myofascial') {
      const sMidMf = s_bellyStart + L_belly * 0.65;
      const sMfA = Math.max(s_bellyStart + L_belly * 0.40, sMidMf - halfSpanS * 0.72);
      const sMfB = Math.min(s_bellyEnd - 0.14, sMidMf + halfSpanS * 0.72);
      const offPostLat = medAxis.clone().multiplyScalar(-0.14).addScaledVector(antAxis, -0.06);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: 'myofascial',
        grade,
        curve: new THREE.CatmullRomCurve3([
          ptAt(sMfA).add(offPostLat),
          ptAt(0.5 * (sMfA + sMfB)).add(offPostLat),
          ptAt(sMfB).add(offPostLat),
        ]),
        axisMed: medAxis,
        axisAnt: antAxis,
        radius: { rx: 0.115, rz: 0.055 },
        animTimeSec,
        callout: {
          title: '外周肌筋膜损伤',
          sub: `G${grade} · 肌外膜薄层渗液 · 中央腱完整`,
          pathologyTagZh: '解剖病理 · 肌筋膜渗液',
          mriTagZh: 'MRI STIR · 外周薄带高信号',
        },
      };
    } else if (activeInjuryId === 'distalTendon') {
      const sDistInj = grade >= 3 ? s_distalStart : s_distalStart + L_distal * 0.28;
      const dCurve = new THREE.CatmullRomCurve3([ptAt(sDistInj), ptAt(lerp(sDistInj, totalLen, 0.5)), patellaSupWorld.clone()]);
      pathSpec = {
        vizMode: injuryVizMode,
        kind: grade === 4 ? 'avulsion' : grade === 1 ? 'edema' : 'mtjTear',
        grade,
        curve: dCurve,
        axisMed: medAxis,
        axisAnt: antAxis,
        radius: { rx: 0.11, rz: 0.052 },
        animTimeSec,
        callout: {
          title: grade === 4 ? '远端股直肌腱断裂' : '远端腱性部分损伤',
          sub: `G${grade} · 髌骨上极近侧浅层腱板`,
          pathologyTagZh: grade === 4 ? '解剖病理 · 远端撕脱' : '解剖病理 · 远端撕裂',
          mriTagZh: 'MRI STIR · 髌上浅层高信号',
        },
      };
    }

    rig.lastInjuryCallout = updatePathologyRig(layers.pathViz, pathSpec);
  } else {
    rig.lastInjuryCallout = updatePathologyRig(layers.pathViz, null);
  }

  // 11b. Movement Danger Hotspot Glow
  if (movementDangerIntensity > 0.05 && movementVulnerableZone) {
    layers.dangerGlowMesh.visible = true;
    layers.dangerGlowMesh.material.opacity = clamp(0.18 + movementDangerIntensity * 0.52, 0.15, 0.72);
    let sGlowA = s_bellyStart + L_belly * 0.18;
    let sGlowB = s_bellyStart + L_belly * 0.62;
    if (movementVulnerableZone === 'proximalDirect') {
      sGlowA = 0.06;
      sGlowB = s_bellyStart + 0.45;
    } else if (movementVulnerableZone === 'intratendinous' || movementVulnerableZone === 'centralMtj') {
      sGlowA = lerp(s_ctStart, s_ctEnd, 0.22);
      sGlowB = lerp(s_ctStart, s_ctEnd, 0.85);
    } else if (movementVulnerableZone === 'distalTendon') {
      sGlowA = s_distalStart - 0.06;
      sGlowB = totalLen - 0.04;
    } else if (movementVulnerableZone === 'myofascial') {
      sGlowA = s_bellyStart + L_belly * 0.48;
      sGlowB = s_bellyEnd - 0.06;
    }

    updateTubeFromCurve(
      layers.dangerGlowMesh,
      new THREE.CatmullRomCurve3([ptAt(sGlowA), ptAt(0.5 * (sGlowA + sGlowB)), ptAt(sGlowB)]),
      16,
      14,
      (u) => {
        const sSample = lerp(sGlowA, sGlowB, u);
        const { rx, rz } = outerRadiiAtArc(clamp(sSample, s_bellyStart, s_bellyEnd));
        const pulse = 1.04 + 0.08 * Math.sin(animTimeSec * 6.0);
        return { rx: (rx + 0.03) * pulse, rz: (rz + 0.03) * pulse };
      },
      medAxis
    );
  } else {
    layers.dangerGlowMesh.visible = false;
  }

  // 12. ACL Reconstruction RFT Stripper & Layered Separation Rig
  if (aclActive) {
    layers.aclGroup.visible = true;
    const p = clamp(aclProgress, 0, 1);

    // Medial & lateral intact RFT margins flanking the central 10mm harvest channel
    const medOff = medAxis.clone().multiplyScalar(0.088).add(distalOffset);
    const latOff = medAxis.clone().multiplyScalar(-0.088).add(distalOffset);
    const mCurve = new THREE.CatmullRomCurve3([
      pQTStart.clone().add(medOff.clone().multiplyScalar(0.5)),
      pQTMid1.clone().add(medOff),
      pQTEnd.clone().add(medOff),
    ]);
    const lCurve = new THREE.CatmullRomCurve3([
      pQTStart.clone().add(latOff.clone().multiplyScalar(0.5)),
      pQTMid1.clone().add(latOff),
      pQTEnd.clone().add(latOff),
    ]);
    updateTubeFromCurve(layers.aclMedialMargin, mCurve, 16, 8, () => ({ rx: 0.032, rz: 0.020 }), medAxis);
    updateTubeFromCurve(layers.aclLateralMargin, lCurve, 16, 8, () => ({ rx: 0.032, rz: 0.020 }), medAxis);

    // Stripper head arc position along rfCurve (distal tendinous tunnel -> posterior U aponeurosis harvest ceiling)
    const stripTopS = Math.max(s_bellyStart + 0.40 * L_belly, s_puStart + 0.10);
    const sDistTip = totalLen - 0.06;
    const sPark = totalLen - 0.10;
    const sPeakHarvest = Math.min(s_distalStart - 0.35, stripTopS + 0.08);
    let stripperS = sPark;
    if (p > 0.28 && p <= 0.82) {
      stripperS = lerp(sPark, sPeakHarvest, (p - 0.28) / 0.54);
    } else if (p > 0.82) {
      stripperS = lerp(sPeakHarvest, sDistTip, (p - 0.82) / 0.18);
    }

    // Amount of distal tip lift anteriorly away from VL/VM intermediate lamina
    const liftAmt = p < 0.22 ? 0.015 : p < 0.84 ? lerp(0.02, 0.16, clamp((p - 0.22) / 0.22, 0, 1)) : lerp(0.16, 0.28, (p - 0.84) / 0.16);
    const withdrawShift = p > 0.82 ? lerp(0, 0.48, (p - 0.82) / 0.18) : 0;
    const tanEnd = rfCurve.getTangentAt(0.98).normalize();

    // Harvested central 10mm RFT strip (follows posterior aponeurosis proximally, lifted cleanly distally)
    const stripPts = [];
    const stripSteps = 10;
    for (let s = 0; s <= stripSteps; s++) {
      const sVal = lerp(stripTopS, sDistTip, s / stripSteps);
      const basePt = ptAt(sVal).add(distalOffset.clone().multiplyScalar(clamp((sVal - s_distalStart) / L_distal, 0, 1)));
      if (sVal >= stripperS) {
        const distFrac = (sVal - stripperS) / Math.max(0.12, sDistTip - stripperS);
        basePt.addScaledVector(antAxis, liftAmt * Math.pow(distFrac, 0.85));
      }
      if (withdrawShift > 0) {
        basePt.addScaledVector(tanEnd, withdrawShift);
      }
      stripPts.push(basePt);
    }
    updateTubeFromCurve(
      layers.aclHarvestStrip,
      new THREE.CatmullRomCurve3(stripPts),
      24,
      10,
      () => ({ rx: 0.048, rz: 0.018 }),
      medAxis
    );

    // Emerald traction suture pulling the detached distal RFT tip anteriorly/distally
    const tipPt = stripPts[stripPts.length - 1];
    const suturePullDir = tanEnd.clone().multiplyScalar(0.32).addScaledVector(antAxis, 0.18);
    updateTubeFromCurve(
      layers.aclTractionSuture,
      new THREE.CatmullRomCurve3([tipPt.clone(), tipPt.clone().add(suturePullDir.clone().multiplyScalar(0.5)), tipPt.clone().add(suturePullDir)]),
      8,
      6,
      () => ({ rx: 0.011, rz: 0.011 }),
      medAxis
    );
    layers.aclTractionSuture.visible = p >= 0.22;

    // Golden cleavage plane strictly between Layer 1 (RFT) & Layer 2 (VL/VM)
    const clSegs = 18;
    const sCleaveA = Math.min(s_distalStart - 0.55, stripTopS + 0.25);
    const clFrames = computeCurveFramesArc(rfCurve, sCleaveA, totalLen - 0.08, totalLen, clSegs, medAxis);
    const clPos = layers.aclCleavagePlane.geometry.attributes.position;
    const planeHeight = lerp(0.0, midLamDepth, 0.45) + aclSpreadAmt * 0.55;
    for (let i = 0; i <= clSegs; i++) {
      const f = clFrames[i];
      for (let j = 0; j <= 10; j++) {
        const frac = j / 10 - 0.5;
        const cm = frac * 0.28;
        const ca = planeHeight;
        clPos.setXYZ(
          i * 11 + j,
          f.pt.x + f.medial.x * cm + f.anterior.x * ca,
          f.pt.y + f.medial.y * cm + f.anterior.y * ca,
          f.pt.z + f.medial.z * cm + f.anterior.z * ca
        );
      }
    }
    clPos.needsUpdate = true;
    layers.aclCleavagePlane.geometry.computeVertexNormals();

    // Position 3D Tendon Stripper Ring right inside the cleavage plane at `stripperS`
    const fStr = frameAtArc(rfCurve, stripperS, totalLen, medAxis);
    const toolPt = fStr.pt.clone()
      .add(distalOffset.clone().multiplyScalar(clamp((stripperS - s_distalStart) / L_distal, 0, 1)))
      .addScaledVector(antAxis, Math.max(0.01, liftAmt * 0.15));
    layers.aclStripperTool.position.copy(toolPt);
    const zAxis = fStr.tangent.clone().negate().normalize();
    const xAxis = new THREE.Vector3().crossVectors(antAxis, zAxis).normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
    const rotMat = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
    layers.aclStripperTool.quaternion.setFromRotationMatrix(rotMat);
    layers.aclStripperTool.visible = p >= 0.15;
  } else {
    layers.aclGroup.visible = false;
    layers.distalRFTendon.material.opacity = 1.0;
  }

  // 13. Update Energy Transfer Chevrons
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

      const phaseOffset = i / layers.energyChevrons.length;
      const u = (((phaseOffset + animTimeSec * speed) % 1) + 1) % 1;
      const sMapped = lerp(s_bellyStart + 0.08 * L_belly, s_bellyEnd - 0.08 * L_belly, u);

      const f = frameAtArc(rfCurve, sMapped, totalLen, medAxis);
      const { rz } = outerRadiiAtArc(sMapped);
      cone.position.copy(f.pt).addScaledVector(f.anterior, rz + 0.16);

      const dirVec = f.tangent.clone();
      if (energyDirection === 'knee-to-hip') dirVec.negate();
      else if (energyDirection === 'eccentric-stretch' && i % 2 === 1) dirVec.negate();

      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirVec);
      cone.scale.setScalar(0.65 + (energyIntensity / 100) * 0.5);
    }
  }

  // 14. Update Axial Section Ring
  const sAxial = clamp(lerp(0.25, totalLen - 0.25, axialLevel), 0.25, totalLen - 0.25);
  const fAx = frameAtArc(rfCurve, sAxial, totalLen, medAxis);
  layers.axialRingGroup.position.copy(fAx.pt);
  layers.axialRingGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fAx.tangent.clone().negate());
}


export function setRfOuterMuscleOpacity(viewer, val) {
  const op = Math.max(0.0, Math.min(1.0, Number(val)));
  viewer.setModuleState({ outerMuscleOpacity: op });
  const L = viewer.activeRig?.layers;
  if (!L) return;
  L.outerBelly.material.opacity = op;
  L.outerBelly.material.depthWrite = op > 0.82;
  L.outerBelly.visible = op > 0.02;
  if (viewer.structureRegistry.outerUnipennate) {
    viewer.structureRegistry.outerUnipennate.opacity = op;
  }
}

export function createRfRigPlugin() {
  return {
    id: 'rectusFemoris',
    cameraPresets: RF_CAMERA_PRESETS,
    visualPresets: RF_VISUAL_PRESETS,
    defaultCameraPreset: 'obliqueFront',
    defaultVisualPreset: 'xrayCentralTendon',
    defaultLayers: {
      directHead: true, reflectedHead: true, proximalAnteriorAponeurosis: true,
      centralTendon: true, outerUnipennate: true, innerBipennate: true,
      posteriorUAponeurosis: true, distalRFTendon: true, deepQuadLayers: false,
      synergists: false, energyFlow: true, axialRing: true,
    },
    defaultModuleState: {
      mtuDeltaPct: 0,
      kneeFlexDeg: 5,
      outerMuscleOpacity: 0.24,
      outerFibersVisible: false,
      innerFibersVisible: true,
      activeInjuryId: null,
      injuryGrade: 2,
      aclActive: false,
      aclProgress: 0.12,
      aclLayerSpread: 0.45,
      axialLevel: 0.45,
      energyDirection: 'quasi-static',
      energyIntensity: 25,
      movementDangerIntensity: 0,
      movementVulnerableZone: null,
      synergistDemands: { iliopsoas: 30, vasti: 35, hamstrings: 30 },
    },
    build: buildRectusFemorisSystem,
    update: updateRectusFemorisSystem,
    registerStructures(rig, reg) {
      const L = rig.layers;
      reg('directHead', [L.directHead], [L.directHead.material]);
      reg('reflectedHead', [L.reflectedHead], [L.reflectedHead.material]);
      reg('proximalAnteriorAponeurosis', [L.proximalAnteriorAponeurosis], [L.proximalAnteriorAponeurosis.material]);
      reg('centralTendon', [L.centralTendon], [L.centralTendon.material]);
      reg('innerBipennate', [L.innerBipennate], [L.innerBelly.material, L.innerFascicles.material]);
      reg('outerUnipennate', [L.outerUnipennate], [L.outerBelly.material, L.outerFascicles.material]);
      reg('posteriorUAponeurosis', [L.posteriorUAponeurosis], [L.posteriorUAponeurosis.material]);
      reg('distalRFTendon', [L.distalRFTendon], [L.distalRFTendon.material]);
      reg('patellarTendon', [L.patellarTendon], [L.patellarTendon.material]);
      reg(
        'deepQuadLayers',
        [L.deepVIMuscle, L.intermediateLam, L.vlObliqueWing, L.vmObliqueWing, L.deepVILam],
        [L.deepVIMuscle.material, L.intermediateLam.material, L.vlObliqueWing.material, L.vmObliqueWing.material, L.deepVILam.material]
      );
      reg('suprapatellarPouch', [L.suprapatellarPouch], [L.suprapatellarPouch.material]);
      reg('iliopsoas', [L.iliopsoasMesh], [L.iliopsoasMesh.material]);
      reg('vasti', [L.vlMesh, L.vmMesh], [L.vlMesh.material, L.vmMesh.material]);
      reg('hamstrings', [L.hamstringsMesh], [L.hamstringsMesh.material]);
    },
    applyVisualPresetExtras(viewer, preset) {
      if (preset.outerMuscleOpacity !== undefined) setRfOuterMuscleOpacity(viewer, preset.outerMuscleOpacity);
      viewer.setModuleState({
        outerFibersVisible: preset.outerFibers ?? true,
        innerFibersVisible: preset.innerFibers ?? true,
      });
    },
    setLayerVisibility(viewer, key, vis) {
      const L = viewer.activeRig?.layers;
      if (!L) return false;
      if (key === 'synergists') {
        L.synergists.visible = vis;
        ['iliopsoas', 'vasti', 'hamstrings'].forEach((id) => viewer.setStructureVisible(id, vis, false));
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
    onStructureVisibilityChanged(viewer, id, vis) {
      if (vis && (id === 'iliopsoas' || id === 'vasti' || id === 'hamstrings')) {
        viewer.activeRig.layers.synergists.visible = true;
        viewer.state.layers.synergists = true;
      }
    },
    needsContinuousSync(viewer) {
      const ms = viewer.state.moduleState;
      return Boolean(
        viewer.state.layers.energyFlow ||
        ms.activeInjuryId ||
        ms.aclActive ||
        ms.movementDangerIntensity > 0
      );
    },
  };
}
