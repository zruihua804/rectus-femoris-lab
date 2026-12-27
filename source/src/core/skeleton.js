/**
 * core/skeleton.js
 * Shared Right Lower-Limb 3D Skeleton (Pelvis, Femur, Patella, Tibia & Fibula),
 * constant-length patellar trochlear kinematics, surgical tendon stripper builder,
 * and toggleable Simplified Whole-Body Posture Layer + Exercise Props for all Lab modules.
 */
import * as THREE from 'three';
import { tagAnatomy } from './math.js';

export function buildPelvis(mats) {
  const group = new THREE.Group();
  const pelvisBoneMat = mats.bone.clone();
  const aiisBoneMat = mats.bone.clone();
  const acetabBoneMat = mats.bone.clone();
  const ischialBoneMat = mats.boneFacet.clone();
  const sacLigMat = mats.ligament.clone();
  const ghostMat = mats.boneGhost.clone();

  const acetabulum = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 24, 18, 0, Math.PI * 1.4, 0.25, Math.PI * 0.78),
    acetabBoneMat
  );
  acetabulum.rotation.set(0.2, -Math.PI * 0.65, 0.15);
  tagAnatomy(acetabulum, 'acetabularRim');
  group.add(acetabulum);

  const rimCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.24, 0.24),
    new THREE.Vector3(-0.18, 0.31, 0.08),
    new THREE.Vector3(-0.20, 0.26, -0.14),
    new THREE.Vector3(-0.14, 0.14, -0.28),
  ]);
  const supraRim = new THREE.Mesh(new THREE.TubeGeometry(rimCurve, 22, 0.065, 10, false), acetabBoneMat);
  tagAnatomy(supraRim, 'acetabularRim');
  group.add(supraRim);

  const iliumShape = new THREE.Shape();
  iliumShape.moveTo(0.05, 0.25);
  iliumShape.bezierCurveTo(0.45, 0.45, 0.65, 0.95, 0.46, 1.38);
  iliumShape.bezierCurveTo(0.15, 1.56, -0.45, 1.58, -0.78, 1.24);
  iliumShape.bezierCurveTo(-0.85, 0.88, -0.58, 0.56, -0.48, 0.36);
  iliumShape.bezierCurveTo(-0.34, 0.22, -0.15, 0.22, 0.05, 0.25);

  const iliumGeo = new THREE.ExtrudeGeometry(iliumShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.04,
    bevelSegments: 3,
    curveSegments: 20,
  });
  iliumGeo.rotateY(-Math.PI / 2);
  iliumGeo.translate(0.16, 0.05, 0.0);
  const pos = iliumGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const flare = Math.max(0, y - 0.35) * 0.28 + Math.max(0, z) * 0.08;
    pos.setX(i, pos.getX(i) - flare);
  }
  iliumGeo.computeVertexNormals();
  const iliumMesh = new THREE.Mesh(iliumGeo, pelvisBoneMat);
  iliumMesh.castShadow = true;
  iliumMesh.receiveShadow = true;
  tagAnatomy(iliumMesh, 'pelvis');
  group.add(iliumMesh);

  const crestPts = [
    new THREE.Vector3(-0.08, 1.34, 0.50),
    new THREE.Vector3(-0.24, 1.52, 0.12),
    new THREE.Vector3(-0.18, 1.48, -0.42),
    new THREE.Vector3(0.08, 1.26, -0.76),
  ];
  const crestMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(crestPts), 24, 0.075, 10, false),
    pelvisBoneMat
  );
  tagAnatomy(crestMesh, 'pelvis');
  group.add(crestMesh);

  const asisMesh = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), pelvisBoneMat);
  asisMesh.position.set(-0.06, 1.22, 0.54);
  tagAnatomy(asisMesh, 'pelvis');
  group.add(asisMesh);

  const aiisGroup = new THREE.Group();
  const aiisBody = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 14), aiisBoneMat);
  aiisBody.scale.set(0.95, 1.2, 1.25);
  aiisBody.position.set(0.06, 0.44, 0.47);
  aiisGroup.add(aiisBody);
  const aiisNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.24, 12), aiisBoneMat);
  aiisNeck.position.set(0.06, 0.60, 0.39);
  aiisNeck.rotation.x = 0.55;
  aiisGroup.add(aiisNeck);
  tagAnatomy(aiisGroup, 'aiis');
  group.add(aiisGroup);

  const pubisCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.12, 0.08, 0.18),
    new THREE.Vector3(0.55, -0.02, 0.34),
    new THREE.Vector3(1.02, -0.14, 0.42),
    new THREE.Vector3(0.84, -0.42, 0.18),
    new THREE.Vector3(0.45, -0.62, -0.22),
    new THREE.Vector3(0.14, -0.35, -0.26),
    new THREE.Vector3(0.05, -0.04, -0.14),
  ]);
  const pubisMesh = new THREE.Mesh(new THREE.TubeGeometry(pubisCurve, 34, 0.085, 10, true), pelvisBoneMat);
  pubisMesh.castShadow = true;
  tagAnatomy(pubisMesh, 'pelvis');
  group.add(pubisMesh);

  // Dual-facet Ischial Tuberosity (superolateral SM facet vs inferomedial conjoint BFlh/ST facet)
  const ischialGroup = new THREE.Group();
  const ischialTub = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), ischialBoneMat);
  ischialTub.position.set(0.45, -0.62, -0.24);
  ischialTub.scale.set(1.02, 1.22, 1.18);
  ischialGroup.add(ischialTub);

  const smFacetBump = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), ischialBoneMat);
  smFacetBump.scale.set(0.95, 1.1, 0.85);
  smFacetBump.position.set(0.35, -0.54, -0.25);
  ischialGroup.add(smFacetBump);

  const conjointFacetBump = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), ischialBoneMat);
  conjointFacetBump.scale.set(1.05, 1.1, 0.9);
  conjointFacetBump.position.set(0.47, -0.67, -0.29);
  ischialGroup.add(conjointFacetBump);

  tagAnatomy(ischialGroup, 'ischialTuberosity');
  group.add(ischialGroup);

  // Sacrotuberous Ligament (continuous with proximal BFlh fibers)
  const sacLigCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.92, 0.38, -0.62),
    new THREE.Vector3(0.72, -0.14, -0.50),
    new THREE.Vector3(0.50, -0.58, -0.31),
  ]);
  const sacLigMesh = new THREE.Mesh(new THREE.TubeGeometry(sacLigCurve, 16, 0.042, 8, false), sacLigMat);
  sacLigMesh.scale.set(1.3, 1.0, 0.65);
  tagAnatomy(sacLigMesh, 'sacrotuberousLig');
  group.add(sacLigMesh);

  const ghostGroup = new THREE.Group();
  const sacrum = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.86, 8), ghostMat);
  sacrum.position.set(1.02, 0.78, -0.58);
  sacrum.rotation.set(Math.PI + 0.32, 0, 0);
  ghostGroup.add(sacrum);

  const leftWing = new THREE.Mesh(iliumGeo.clone(), ghostMat);
  leftWing.scale.x = -1;
  leftWing.position.x = 2.04;
  ghostGroup.add(leftWing);

  const leftPubis = new THREE.Mesh(pubisMesh.geometry.clone(), ghostMat);
  leftPubis.scale.x = -1;
  leftPubis.position.x = 2.04;
  ghostGroup.add(leftPubis);

  tagAnatomy(ghostGroup, 'pelvis');
  group.add(ghostGroup);

  // Pubic Symphysis Fibrocartilage Disc (key midline landmark for PLAC & pubic-related groin pain)
  const pubicDiscMat = mats.pubicDiscMat.clone();
  const pubicSymphysis = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.22), pubicDiscMat);
  pubicSymphysis.position.set(1.02, -0.18, 0.39);
  tagAnatomy(pubicSymphysis, 'pubicSymphysis');
  group.add(pubicSymphysis);

  // Pubic tubercle osteological landmark (medial inguinal ligament / AL reference)
  const pubicTubercleBump = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), pelvisBoneMat);
  pubicTubercleBump.position.set(0.76, -0.06, 0.43);
  tagAnatomy(pubicTubercleBump, 'pelvis');
  group.add(pubicTubercleBump);

  const anchors = {
    aiisOrigin: new THREE.Vector3(0.06, 0.42, 0.51),
    acetabBack: new THREE.Vector3(-0.18, 0.25, -0.16),
    acetabMid: new THREE.Vector3(-0.20, 0.30, 0.06),
    acetabAnt: new THREE.Vector3(-0.08, 0.24, 0.24),
    iliopsoasOrigin: new THREE.Vector3(0.42, 0.92, -0.02),
    ischialOrigin: new THREE.Vector3(0.45, -0.62, -0.24),
    ischialConjointFacet: new THREE.Vector3(0.47, -0.68, -0.32),
    ischialSTMedialFacet: new THREE.Vector3(0.52, -0.67, -0.30),
    ischialSMFacet: new THREE.Vector3(0.32, -0.53, -0.27),
    sciaticNotchExit: new THREE.Vector3(-0.08, -0.20, -0.44),
    gluteMaxOrigin: new THREE.Vector3(0.18, 0.82, -0.56),
    adductorOrigin: new THREE.Vector3(0.62, -0.52, -0.06),
  };

  return {
    group,
    anchors,
    parts: {
      pelvis: { meshes: [iliumMesh, crestMesh, asisMesh, pubisMesh, pubicTubercleBump, ghostGroup], materials: [pelvisBoneMat, ghostMat] },
      aiis: { meshes: [aiisGroup], materials: [aiisBoneMat] },
      acetabularRim: { meshes: [acetabulum, supraRim], materials: [acetabBoneMat] },
      ischialTuberosity: { meshes: [ischialGroup], materials: [ischialBoneMat] },
      sacrotuberousLig: { meshes: [sacLigMesh], materials: [sacLigMat] },
      pubicSymphysis: { meshes: [pubicSymphysis], materials: [pubicDiscMat] },
    },
  };
}

export function buildFemur(mats) {
  const group = new THREE.Group();
  const boneMat = mats.bone.clone();
  const cartMat = mats.cartilage.clone();

  const kneeCenter = new THREE.Vector3(-0.12, -4.25, 0.02);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.245, 22, 18), boneMat);
  group.add(head);

  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.22, -0.14, -0.04),
    new THREE.Vector3(-0.46, -0.32, -0.06),
  ]);
  const neck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 14, 0.135, 12, false), boneMat);
  group.add(neck);

  const gt = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), boneMat);
  gt.scale.set(0.95, 1.35, 1.05);
  gt.position.set(-0.52, -0.24, -0.07);
  group.add(gt);

  const lt = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), boneMat);
  lt.position.set(-0.24, -0.58, -0.14);
  group.add(lt);

  const shaftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.48, -0.35, -0.05),
    new THREE.Vector3(-0.40, -1.35, 0.07),
    new THREE.Vector3(-0.29, -2.45, 0.11),
    new THREE.Vector3(-0.20, -3.55, 0.06),
    new THREE.Vector3(-0.12, -4.08, 0.01),
  ]);
  const shaft = new THREE.Mesh(new THREE.TubeGeometry(shaftCurve, 32, 0.165, 16, false), boneMat);
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  // Posterior Linea Aspera & lateral supracondylar line (BFsh origin ridge)
  const lineaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.41, -1.45, -0.07),
    new THREE.Vector3(-0.33, -2.35, -0.05),
    new THREE.Vector3(-0.30, -3.25, -0.09),
  ]);
  const lineaMesh = new THREE.Mesh(new THREE.TubeGeometry(lineaCurve, 14, 0.042, 8, false), boneMat);
  group.add(lineaMesh);

  const medCondyle = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), boneMat);
  medCondyle.scale.set(0.88, 1.08, 1.32);
  medCondyle.position.set(0.10, -4.22, -0.02);
  group.add(medCondyle);

  const latCondyle = new THREE.Mesh(new THREE.SphereGeometry(0.255, 18, 14), boneMat);
  latCondyle.scale.set(0.88, 1.05, 1.35);
  latCondyle.position.set(-0.34, -4.22, -0.01);
  group.add(latCondyle);

  const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 0.45, 16), boneMat);
  flare.scale.set(1.18, 1, 0.92);
  flare.position.set(-0.12, -3.96, 0.01);
  group.add(flare);

  const trochlea = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.36, 16, 1, true, -0.9, 1.8), cartMat);
  trochlea.rotation.z = Math.PI / 2;
  trochlea.position.set(-0.12, -4.16, 0.08);
  group.add(trochlea);

  const adductorTubercleBump = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), boneMat);
  adductorTubercleBump.position.set(0.11, -3.96, -0.02);
  group.add(adductorTubercleBump);

  tagAnatomy(group, 'femur');

  const anchors = {
    kneeCenter,
    lesserTrochanter: new THREE.Vector3(-0.22, -0.58, -0.14),
    greaterTrochanter: new THREE.Vector3(-0.52, -0.24, -0.07),
    trochleaCenter: new THREE.Vector3(-0.12, -4.13, 0.02),
    trochleaPulley: new THREE.Vector3(-0.12, -3.76, 0.32),
  };

  return { group, anchors, material: boneMat, extraMaterials: [cartMat] };
}

export function buildPatella(mats) {
  const group = new THREE.Group();
  const boneMat = mats.bone.clone();

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 16), boneMat);
  mesh.scale.set(1.08, 1.18, 0.58);
  mesh.castShadow = true;
  group.add(mesh);

  const apex = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.16, 12), boneMat);
  apex.rotation.x = Math.PI;
  apex.scale.set(1.0, 1.0, 0.55);
  apex.position.set(0, -0.20, 0);
  group.add(apex);

  tagAnatomy(group, 'patella');

  const anchors = {
    superiorBaseLocal: new THREE.Vector3(0, 0.21, 0.01),
    anteriorSurfaceLocal: new THREE.Vector3(0, 0.02, 0.12),
    inferiorApexLocal: new THREE.Vector3(0, -0.26, 0.01),
  };

  return { group, anchors, material: boneMat };
}

export function solvePatellarTrochlearPose(kneeFlexDeg = 5) {
  const rad = kneeFlexDeg * (Math.PI / 180);
  const tubY = -4.25 + (-0.55 * Math.cos(rad) - 0.29 * Math.sin(rad));
  const tubZ = 0.02 + (-0.55 * Math.sin(rad) + 0.29 * Math.cos(rad));
  const targetLen = 0.578;
  const patR = 0.44;

  const evalApex = (th) => {
    const py = -4.18 - patR * Math.sin(th);
    const pz = 0.02 + patR * Math.cos(th);
    const rot = Math.max(0, (th + 0.45) * 0.92);
    const apexY = py + (-0.26 * Math.cos(rot) - 0.01 * Math.sin(rot));
    const apexZ = pz + (-0.26 * Math.sin(rot) + 0.01 * Math.cos(rot));
    return { py, pz, rot, dist: Math.hypot(apexY - tubY, apexZ - tubZ) };
  };

  let lo = -0.55;
  let hi = 2.0;
  for (let i = 0; i < 22; i++) {
    const mid = 0.5 * (lo + hi);
    if (evalApex(mid).dist > targetLen) lo = mid;
    else hi = mid;
  }
  const best = evalApex(0.5 * (lo + hi));
  return {
    pos: new THREE.Vector3(-0.12, best.py, best.pz),
    rotX: best.rot,
  };
}

export function buildTibiaAndFibula(mats) {
  const group = new THREE.Group();
  const boneMat = mats.bone.clone();
  const fibHeadMat = mats.boneFacet.clone();

  const tibiaSubGroup = new THREE.Group();
  const plateau = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.22, 0.34, 20), boneMat);
  plateau.scale.set(1.14, 1.0, 0.88);
  plateau.position.set(0, -0.22, -0.02);
  tibiaSubGroup.add(plateau);

  const tuberosity = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), boneMat);
  tuberosity.scale.set(0.85, 1.35, 1.05);
  tuberosity.position.set(0.01, -0.56, 0.24);
  tibiaSubGroup.add(tuberosity);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.125, 3.35, 16), boneMat);
  shaft.position.set(0.02, -2.02, -0.02);
  shaft.castShadow = true;
  tibiaSubGroup.add(shaft);

  const fibShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 3.05, 10), boneMat);
  fibShaft.position.set(-0.34, -1.96, -0.14);
  tibiaSubGroup.add(fibShaft);

  tagAnatomy(tibiaSubGroup, 'tibia');
  group.add(tibiaSubGroup);

  const fibHeadGroup = new THREE.Group();
  const fibHead = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), fibHeadMat);
  fibHead.scale.set(1.0, 1.12, 1.08);
  fibHead.position.set(-0.36, -0.40, -0.13);
  fibHeadGroup.add(fibHead);

  const styloid = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.11, 10), fibHeadMat);
  styloid.position.set(-0.38, -0.28, -0.16);
  fibHeadGroup.add(styloid);

  tagAnatomy(fibHeadGroup, 'fibularHead');
  group.add(fibHeadGroup);

  const anchors = {
    tibialTuberosityLocal: new THREE.Vector3(0.01, -0.55, 0.29),
    pesAnserinusLocal: new THREE.Vector3(0.21, -0.58, 0.06),
    pesAnserinusSTLocal: new THREE.Vector3(0.22, -0.66, 0.09),
    smDirectInsertLocal: new THREE.Vector3(0.25, -0.26, -0.24),
    smAnteriorArmLocal: new THREE.Vector3(0.32, -0.31, 0.02),
    smObliquePopLocal: new THREE.Vector3(-0.04, -0.16, -0.27),
    fibulaHeadLocal: new THREE.Vector3(-0.36, -0.40, -0.13),
    fibulaHeadApexLocal: new THREE.Vector3(-0.38, -0.31, -0.16),
  };

  return {
    group,
    anchors,
    material: boneMat,
    parts: {
      tibia: { meshes: [tibiaSubGroup], materials: [boneMat] },
      fibularHead: { meshes: [fibHeadGroup], materials: [fibHeadMat] },
    },
  };
}

export function buildFootAndCalcaneus(mats) {
  const group = new THREE.Group();
  const boneMat = mats.bone.clone();
  const facetMat = mats.boneFacet.clone();

  const calcGroup = new THREE.Group();
  // Medial & lateral malleoli framing talar dome
  const medMal = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), boneMat);
  medMal.position.set(0.16, -0.02, -0.02);
  const latMal = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), boneMat);
  latMal.scale.set(0.9, 1.25, 1.0);
  latMal.position.set(-0.20, -0.08, -0.08);
  const talus = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.26, 14), boneMat);
  talus.rotation.z = Math.PI / 2;
  talus.position.set(-0.02, -0.10, -0.04);
  // Calcaneus body extending posteriorly
  const calcBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.56), boneMat);
  calcBody.position.set(0.0, -0.27, -0.26);
  const calcTub = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), facetMat);
  calcTub.scale.set(0.95, 1.05, 0.85);
  calcTub.position.set(0.0, -0.27, -0.52);
  calcGroup.add(medMal, latMal, talus, calcBody, calcTub);
  tagAnatomy(calcGroup, 'calcaneus');
  group.add(calcGroup);

  const footGroup = new THREE.Group();
  const midfoot = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.14, 0.56), boneMat);
  midfoot.position.set(0.02, -0.34, 0.28);
  midfoot.rotation.x = 0.12;
  const toesGroup = new THREE.Group();
  toesGroup.position.set(0.02, -0.40, 0.56);
  const forefoot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.50), boneMat);
  forefoot.position.set(0, 0.0, 0.24);
  toesGroup.add(forefoot);
  footGroup.add(midfoot, toesGroup);
  tagAnatomy(footGroup, 'footSkeleton');
  group.add(footGroup);

  return {
    group,
    toesGroup,
    material: boneMat,
    facetMaterial: facetMat,
    parts: {
      calcaneus: { meshes: [calcGroup], materials: [boneMat, facetMat] },
      footSkeleton: { meshes: [footGroup], materials: [boneMat] },
    },
  };
}

export function buildTendonStripperTool(mats) {
  const g = new THREE.Group();
  const cutterRing = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.015, 12, 24), mats.aclMetal.clone());
  cutterRing.scale.set(1.28, 0.72, 1.0);
  g.add(cutterRing);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.16, 10), mats.aclMetal.clone());
  neck.position.set(0, 0.095, -0.05);
  neck.rotation.x = 0.45;
  g.add(neck);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.55, 12), mats.aclMetal.clone());
  shaft.rotation.x = Math.PI / 2;
  shaft.position.set(0, 0.15, -0.86);
  g.add(shaft);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.48, 14), mats.aclHandle.clone());
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0, 0.15, -1.85);
  g.add(handle);

  return g;
}

export function buildWholeBodyPostureLayer(mats) {
  const sMat = mats.postureSilhouette;
  const matSurfaceMat = mats.postureMat;
  const matAccentMat = mats.postureMatAccent;

  const upperBodyGroup = new THREE.Group();

  const lumbar = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 1.45, 16), sMat);
  lumbar.scale.set(1.25, 1.0, 0.76);
  lumbar.position.set(1.02, 1.35, -0.10);
  upperBodyGroup.add(lumbar);

  const thorax = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.72, 2.35, 18), sMat);
  thorax.scale.set(1.48, 1.0, 0.72);
  thorax.position.set(1.02, 3.10, -0.06);
  upperBodyGroup.add(thorax);

  const shoulderBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.30, 2.90, 8, 14), sMat);
  shoulderBar.rotation.z = Math.PI / 2;
  shoulderBar.position.set(1.02, 4.30, -0.05);
  upperBodyGroup.add(shoulderBar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.62, 12), sMat);
  neck.position.set(1.02, 4.78, -0.02);
  upperBodyGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.56, 18, 14), sMat);
  head.scale.set(0.86, 1.08, 0.96);
  head.position.set(1.02, 5.58, 0.04);
  upperBodyGroup.add(head);

  const shoulderBackProbe = new THREE.Object3D();
  shoulderBackProbe.position.set(0, 3.15, -0.46);
  upperBodyGroup.add(shoulderBackProbe);

  const rightLateralShoulderProbe = new THREE.Object3D();
  rightLateralShoulderProbe.position.set(-0.42, 4.30, -0.05);
  upperBodyGroup.add(rightLateralShoulderProbe);

  const leftLateralShoulderProbe = new THREE.Object3D();
  leftLateralShoulderProbe.position.set(2.46, 4.30, -0.05);
  upperBodyGroup.add(leftLateralShoulderProbe);

  for (const side of [-1, 1]) {
    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 1.45, 6, 12), sMat);
    upperArm.position.set(1.02 + side * 1.45, 3.60, 0.26);
    upperArm.rotation.set(-0.55, 0, side * 0.26);
    upperBodyGroup.add(upperArm);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 1.35, 6, 12), sMat);
    forearm.position.set(1.02 + side * 0.42, 3.12 + (side > 0 ? 0.14 : 0), 0.74);
    forearm.rotation.set(0.08, 0, Math.PI / 2 - side * 0.22);
    upperBodyGroup.add(forearm);
  }

  const leftHipGroup = new THREE.Group();
  leftHipGroup.position.set(2.04, 0, 0);

  const leftThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.36, 4.05, 16), sMat);
  leftThigh.position.set(0.08, -2.12, 0.01);
  leftThigh.rotation.z = 0.028;
  leftHipGroup.add(leftThigh);

  const leftKnee = new THREE.Mesh(new THREE.SphereGeometry(0.31, 14, 12), sMat);
  leftKnee.position.set(0.12, -4.25, 0.02);
  leftHipGroup.add(leftKnee);

  const leftShinGroup = new THREE.Group();
  leftShinGroup.position.set(0.12, -4.25, 0.02);
  leftHipGroup.add(leftShinGroup);

  const leftShin = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.20, 3.55, 14), sMat);
  leftShin.position.set(0, -1.88, -0.02);
  leftShinGroup.add(leftShin);

  const leftFootPivot = new THREE.Group();
  leftFootPivot.position.set(0, -3.68, -0.02);
  leftShinGroup.add(leftFootPivot);

  const leftAnkle = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), sMat);
  leftFootPivot.add(leftAnkle);

  const leftFoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.72, 6, 12), sMat);
  leftFoot.scale.set(1.0, 1.0, 0.65);
  leftFoot.rotation.x = Math.PI / 2;
  leftFoot.position.set(0, -0.18, 0.36);
  leftFootPivot.add(leftFoot);

  const leftFootSoleProbe = new THREE.Object3D();
  leftFootSoleProbe.position.set(0, -0.27, 0.24);
  leftFootPivot.add(leftFootSoleProbe);

  const rightFootGroup = new THREE.Group();
  rightFootGroup.position.set(0.02, -3.68, -0.02);

  const rightFootPivot = new THREE.Group();
  rightFootGroup.add(rightFootPivot);

  const rightAnkle = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), sMat);
  rightFootPivot.add(rightAnkle);

  const rightFoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.70, 6, 12), sMat);
  rightFoot.scale.set(1.0, 1.0, 0.65);
  rightFoot.rotation.x = Math.PI / 2;
  rightFoot.position.set(0, -0.18, 0.35);
  rightFootPivot.add(rightFoot);

  const rightAnkleProbe = new THREE.Object3D();
  rightFootGroup.add(rightAnkleProbe);

  const rightFootSoleProbe = new THREE.Object3D();
  rightFootSoleProbe.position.set(0, -0.27, 0.22);
  rightFootPivot.add(rightFootSoleProbe);

  const rightHeelBackProbe = new THREE.Object3D();
  rightHeelBackProbe.position.set(0, -0.24, -0.14);
  rightFootPivot.add(rightHeelBackProbe);

  const shinRollerMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.15, 14), matAccentMat);
  shinRollerMesh.rotation.z = Math.PI / 2;
  shinRollerMesh.position.set(-0.04, -3.10, 0.30);

  // Kneeling Mat (Reverse Nordic 'mat' & Nordic Hamstring 'nordicMat')
  const matGroup = new THREE.Group();
  const matBoard = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.08, 7.6), matSurfaceMat);
  matBoard.position.set(1.02, -4.60, -1.25);
  matBoard.receiveShadow = true;
  matGroup.add(matBoard);

  const kneePadZone = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 1.25), matAccentMat);
  kneePadZone.rotation.x = -Math.PI / 2;
  kneePadZone.position.set(1.02, -4.555, 0.02);
  matGroup.add(kneePadZone);

  const midlineStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 7.0), matAccentMat);
  midlineStrip.rotation.x = -Math.PI / 2;
  midlineStrip.position.set(1.02, -4.553, -1.25);
  matGroup.add(midlineStrip);

  const nordicAnklePad = new THREE.Group();
  const ankleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 3.6, 14), matAccentMat);
  ankleBar.rotation.z = Math.PI / 2;
  ankleBar.position.set(1.02, -4.02, -3.55);
  nordicAnklePad.add(ankleBar);
  for (const sx of [-0.82, 2.86]) {
    const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 0.62, 10), matSurfaceMat);
    stanchion.position.set(sx, -4.30, -3.55);
    nordicAnklePad.add(stanchion);
  }
  matGroup.add(nordicAnklePad);

  // Standing / Split / RDL / Diver / Glider Floor Platform
  const standingFloorGroup = new THREE.Group();
  const floorBoard = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 8.6), matSurfaceMat);
  floorBoard.position.set(1.02, -8.04, 0.45);
  standingFloorGroup.add(floorBoard);

  const floorCenterLine = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 8.0), matAccentMat);
  floorCenterLine.rotation.x = -Math.PI / 2;
  floorCenterLine.position.set(1.02, -7.995, 0.45);
  standingFloorGroup.add(floorCenterLine);

  const stancePad = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.4), matAccentMat);
  stancePad.rotation.x = -Math.PI / 2;
  stancePad.position.set(1.02, -7.994, 0.05);
  standingFloorGroup.add(stancePad);

  const splitSupportProp = new THREE.Group();
  const supportPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.0, 12), matSurfaceMat);
  supportPost.position.set(2.16, -6.50, 4.45);
  splitSupportProp.add(supportPost);
  const supportBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 1.1), matAccentMat);
  supportBase.position.set(2.16, -7.96, 4.45);
  splitSupportProp.add(supportBase);
  const supportRoller = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.0, 12), matAccentMat);
  supportRoller.rotation.z = Math.PI / 2;
  supportRoller.position.set(2.16, -5.25, 4.20);
  splitSupportProp.add(supportRoller);
  standingFloorGroup.add(splitSupportProp);

  const gliderDiscMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.06, 20), matAccentMat);
  gliderDiscMesh.position.set(2.04, -7.97, -1.8);
  standingFloorGroup.add(gliderDiscMesh);

  const calfStepBox = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.56, 1.6), matAccentMat);
  calfStepBox.position.set(1.02, -7.72, 1.25);
  standingFloorGroup.add(calfStepBox);

  // Seated Calf Raise Bench & Forefoot Block
  const seatedCalfBench = new THREE.Group();
  const scSeat = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 3.8), matSurfaceMat);
  scSeat.position.set(1.02, -0.68, 1.35);
  seatedCalfBench.add(scSeat);
  for (const lz of [-0.15, 2.85]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 4.27, 12), matSurfaceMat);
    leg.position.set(1.02, -2.92, lz);
    seatedCalfBench.add(leg);
  }
  const scFloor = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.10, 7.6), matSurfaceMat);
  scFloor.position.set(1.02, -5.10, 2.55);
  seatedCalfBench.add(scFloor);
  const scStep = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.48, 1.4), matAccentMat);
  scStep.position.set(1.02, -4.81, 4.92);
  seatedCalfBench.add(scStep);

  // Seated Calf Raise Thigh/Knee Resistance Roller Pad (moves vertically with the lifted knee!)
  const seatedKneeLoadPad = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3.0, 16), matAccentMat);
  seatedKneeLoadPad.rotation.z = Math.PI / 2;
  seatedKneeLoadPad.position.set(1.02, 0.35, 3.90);
  seatedCalfBench.add(seatedKneeLoadPad);

  // Adductor & Groin Lab Rehab Props: Squeeze Ball, X-Axis Side-Lying Mat & Open-Underneath Copenhagen Bench
  const squeezeBallMesh = new THREE.Mesh(new THREE.SphereGeometry(1.0, 20, 16), mats.squeezeBallMat.clone());
  squeezeBallMesh.scale.setScalar(0.38);
  squeezeBallMesh.position.set(1.02, 1.5, 2.5);
  squeezeBallMesh.visible = false;

  // X-axis oriented lateral exercise mat (top surface sits at sideMatGroup.position.y!)
  const sideMatGroup = new THREE.Group();
  const sideMatBoard = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.10, 4.8), matSurfaceMat);
  sideMatBoard.position.set(0, -0.05, 0);
  sideMatBoard.receiveShadow = true;
  sideMatGroup.add(sideMatBoard);
  const sideMatStripe = new THREE.Mesh(new THREE.PlaneGeometry(15.4, 0.08), matAccentMat);
  sideMatStripe.rotation.x = -Math.PI / 2;
  sideMatStripe.position.set(0, 0.005, 0);
  sideMatGroup.add(sideMatStripe);
  sideMatGroup.visible = false;

  // Open-underneath Copenhagen bench (center z ∈ [-0.80, +0.80] is completely clear for bottom leg!)
  const copenhagenBenchGroup = new THREE.Group();
  const cophBenchPad = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 2.1), matAccentMat);
  cophBenchPad.position.set(0, -0.12, 0); // top surface at local y = 0.0, underside at y = -0.24
  copenhagenBenchGroup.add(cophBenchPad);
  const copenhagenBenchLegs = new THREE.Group();
  copenhagenBenchLegs.position.set(0, -0.24, 0); // scaled vertically in viewerShell down to sideMatTopY
  for (const lz of [0.92, -0.92]) {
    const legPost = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 0.14), matSurfaceMat);
    legPost.position.set(0, -0.5, lz);
    copenhagenBenchLegs.add(legPost);
  }
  copenhagenBenchGroup.add(copenhagenBenchLegs);
  copenhagenBenchGroup.visible = false;

  // Seated Reclined Leg Extension Bench
  const benchGroup = new THREE.Group();
  const seatPad = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 4.4), matSurfaceMat);
  seatPad.position.set(1.02, -0.58, 1.75);
  benchGroup.add(seatPad);

  const seatAccent = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 4.1), matAccentMat);
  seatAccent.rotation.x = -Math.PI / 2;
  seatAccent.position.set(1.02, -0.466, 1.75);
  benchGroup.add(seatAccent);

  const benchFrontLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 7.35, 12), matSurfaceMat);
  benchFrontLeg.position.set(1.02, -4.32, 3.55);
  benchGroup.add(benchFrontLeg);

  const benchRearLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 7.35, 12), matSurfaceMat);
  benchRearLeg.position.set(1.02, -4.32, -0.05);
  benchGroup.add(benchRearLeg);

  const benchFloorBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.10, 5.2), matSurfaceMat);
  benchFloorBase.position.set(1.02, -7.98, 1.75);
  benchGroup.add(benchFloorBase);

  const backrestPivot = new THREE.Group();
  backrestPivot.position.set(1.02, -0.46, -0.42);
  const backrestPad = new THREE.Mesh(new THREE.BoxGeometry(3.1, 4.1, 0.22), matSurfaceMat);
  backrestPad.position.set(0, 2.05, -0.50);
  backrestPivot.add(backrestPad);
  benchGroup.add(backrestPivot);

  // Supine Exercise Mat, Heel Slider Disc, Bridge Box & Hip-Thrust Bench
  const supineMatGroup = new THREE.Group();
  const supineBoard = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.10, 15.8), matSurfaceMat);
  supineBoard.position.set(1.02, -0.85, 1.9);
  supineMatGroup.add(supineBoard);
  const supineStripe = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 15.0), matAccentMat);
  supineStripe.rotation.x = -Math.PI / 2;
  supineStripe.position.set(1.02, -0.795, 1.9);
  supineMatGroup.add(supineStripe);

  const bridgeBoxMesh = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.34, 1.45), matAccentMat);
  bridgeBoxMesh.position.set(1.02, -0.13, 6.25);
  supineMatGroup.add(bridgeBoxMesh);

  const supineSliderDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.50, 0.05, 20), matAccentMat);
  supineSliderDisc.position.set(1.02, -0.775, 4.5);
  supineMatGroup.add(supineSliderDisc);

  const hipThrustBench = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.35, 2.2), matAccentMat);
  hipThrustBench.position.set(1.02, -0.125, -3.5);
  supineMatGroup.add(hipThrustBench);

  const plankForearmPad = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 0.72), matAccentMat);
  plankForearmPad.position.set(1.02, -0.73, 5.2);
  supineMatGroup.add(plankForearmPad);

  // 45° Roman Chair / Hyperextension Bench (anterior thigh/pelvis support; leaves posterior hamstrings clear)
  const romanChairGroup = new THREE.Group();
  const romanBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 8.2), matSurfaceMat);
  romanBase.position.set(1.02, -5.62, -3.4);
  romanChairGroup.add(romanBase);

  const romanMainBeam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 7.2), matSurfaceMat);
  romanMainBeam.position.set(1.02, -3.00, -3.35);
  romanMainBeam.rotation.x = Math.PI / 4;
  romanChairGroup.add(romanMainBeam);

  const romanFrontPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 5.0, 12), matSurfaceMat);
  romanFrontPost.position.set(1.02, -3.12, -0.45);
  romanChairGroup.add(romanFrontPost);

  const romanHipPad = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.40, 1.15), matAccentMat);
  romanHipPad.position.set(1.02, -0.72, -0.28);
  romanHipPad.rotation.x = -Math.PI / 4;
  romanChairGroup.add(romanHipPad);

  const romanFootGroup = new THREE.Group();
  const romanFootPlate = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.14, 1.1), matAccentMat);
  romanFootPlate.rotation.x = Math.PI / 4;
  romanFootGroup.add(romanFootPlate);
  const romanAnkleRoller = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.2, 14), matAccentMat);
  romanAnkleRoller.rotation.z = Math.PI / 2;
  romanAnkleRoller.position.set(0, 0.42, -0.26);
  romanFootGroup.add(romanAnkleRoller);
  romanChairGroup.add(romanFootGroup);

  // Dynamic Resistance Band
  const bandMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
  });
  const bandMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 10), bandMat);
  const bandAnchorMarker = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), matAccentMat);

  return {
    upperBodyGroup,
    shoulderBackProbe,
    rightLateralShoulderProbe,
    leftLateralShoulderProbe,
    leftHipGroup,
    leftShinGroup,
    leftFootPivot,
    leftFootSoleProbe,
    rightFootGroup,
    rightFootPivot,
    rightAnkleProbe,
    rightFootSoleProbe,
    rightHeelBackProbe,
    shinRollerMesh,
    matGroup,
    nordicAnklePad,
    standingFloorGroup,
    splitSupportProp,
    gliderDiscMesh,
    calfStepBox,
    seatedCalfBench,
    seatedCalfStep: scStep,
    seatedKneeLoadPad,
    squeezeBallMesh,
    sideMatGroup,
    copenhagenBenchGroup,
    copenhagenBenchLegs,
    benchGroup,
    backrestPivot,
    supineMatGroup,
    bridgeBoxMesh,
    supineSliderDisc,
    hipThrustBench,
    plankForearmPad,
    romanChairGroup,
    romanFootGroup,
    bandMesh,
    bandAnchorMarker,
  };
}
