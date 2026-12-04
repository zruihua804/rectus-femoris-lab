/**
 * geometry.js
 * Procedural 3D anatomical meshes & dynamic biarticular Rectus Femoris rig.
 * Coordinate system (Right Lower Limb, 1 unit = 10 cm):
 *   Origin (0, 0, 0) = Right Hip Joint Center
 *   +X = Medial (Anatomical Left), -X = Lateral
 *   +Y = Superior, +Z = Anterior
 */
import * as THREE from 'three';

/**
 * Generates procedural CanvasTextures in browser environments (returns nulls safely in Node)
 * to eliminate hard seams between aponeuroses, muscle bellies, and distal tendon.
 */
function createAnatomicalTextures() {
  if (typeof document === 'undefined') {
    return {
      proximalApoMap: null,
      proximalApoAlpha: null,
      posteriorUApoMap: null,
      posteriorUApoAlpha: null,
      muscleMap: null,
    };
  }

  const makeCanvas = (w = 256, h = 256) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };

  // 1. Proximal Anterior Aponeurosis: opaque at v=0 (top), feathering organically into muscle at v=1
  const pMapC = makeCanvas();
  const pMapCtx = pMapC.getContext('2d');
  const pGrad = pMapCtx.createLinearGradient(0, 0, 0, 256);
  pGrad.addColorStop(0.0, '#f4efe2');
  pGrad.addColorStop(0.45, '#e8e4dc');
  pGrad.addColorStop(1.0, '#d28688');
  pMapCtx.fillStyle = pGrad;
  pMapCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 4) {
    pMapCtx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(180,195,215,0.12)';
    pMapCtx.fillRect(x, 0, 2, 256);
  }

  const pAlphaC = makeCanvas();
  const pAlphaCtx = pAlphaC.getContext('2d');
  pAlphaCtx.fillStyle = '#000000';
  pAlphaCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x++) {
    const u = x / 255;
    // Jagged collagen tongues extending down along muscle surface
    const reach =
      0.52 +
      0.24 * Math.sin(u * Math.PI * 5.0) +
      0.12 * Math.cos(u * Math.PI * 13.0) +
      0.08 * Math.sin(u * Math.PI * 23.0);
    const edgeFade = Math.sin(u * Math.PI); // soft medial/lateral border fade
    const g = pAlphaCtx.createLinearGradient(0, 0, 0, Math.max(24, reach * 256));
    const peak = Math.round(255 * Math.min(1, 0.35 + edgeFade * 0.65));
    g.addColorStop(0.0, `rgb(${peak},${peak},${peak})`);
    g.addColorStop(0.32, `rgb(${Math.round(peak * 0.9)},${Math.round(peak * 0.9)},${Math.round(peak * 0.9)})`);
    g.addColorStop(0.76, `rgb(${Math.round(peak * 0.38)},${Math.round(peak * 0.38)},${Math.round(peak * 0.38)})`);
    g.addColorStop(1.0, 'rgb(0,0,0)');
    pAlphaCtx.fillStyle = g;
    pAlphaCtx.fillRect(x, 0, 1, 256);
  }

  // 2. Distal Posterior U-Shaped Aponeurosis: feathered origin at top (v=0) -> dense ivory tendon at bottom (v=1)
  const uMapC = makeCanvas();
  const uMapCtx = uMapC.getContext('2d');
  const uGrad = uMapCtx.createLinearGradient(0, 0, 0, 256);
  uGrad.addColorStop(0.0, '#d8a6a8');
  uGrad.addColorStop(0.45, '#e8ecf2');
  uGrad.addColorStop(1.0, '#f4efe2');
  uMapCtx.fillStyle = uGrad;
  uMapCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 4) {
    uMapCtx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(148,163,184,0.12)';
    uMapCtx.fillRect(x, 0, 2, 256);
  }

  const uAlphaC = makeCanvas();
  const uAlphaCtx = uAlphaC.getContext('2d');
  uAlphaCtx.fillStyle = '#000000';
  uAlphaCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x++) {
    const u = x / 255;
    const startFrac =
      0.10 +
      0.16 * Math.cos(u * Math.PI * 4.0) +
      0.08 * Math.sin(u * Math.PI * 11.0);
    const g = uAlphaCtx.createLinearGradient(0, startFrac * 256, 0, 256);
    g.addColorStop(0.0, 'rgb(0,0,0)');
    g.addColorStop(0.30, 'rgb(120,120,120)');
    g.addColorStop(0.65, 'rgb(225,225,225)');
    g.addColorStop(1.0, 'rgb(255,255,255)');
    uAlphaCtx.fillStyle = g;
    uAlphaCtx.fillRect(x, 0, 1, 256);
  }

  // 3. Outer Muscle Belly Texture: fibrous striations with organic MTJ pale collagen blending at proximal & distal ends
  const mC = makeCanvas();
  const mCtx = mC.getContext('2d');
  const mGrad = mCtx.createLinearGradient(0, 0, 0, 256);
  mGrad.addColorStop(0.0, '#eadfd6');
  mGrad.addColorStop(0.11, '#d47074');
  mGrad.addColorStop(0.24, '#c4454c');
  mGrad.addColorStop(0.72, '#be3f46');
  mGrad.addColorStop(0.86, '#d9888b');
  mGrad.addColorStop(1.0, '#f2ece0');
  mCtx.fillStyle = mGrad;
  mCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    mCtx.fillStyle = y % 6 === 0 ? 'rgba(255,235,235,0.06)' : 'rgba(70,10,14,0.08)';
    mCtx.fillRect(0, y, 256, 1);
  }

  const wrapTex = (canvas, isColor = true) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };

  return {
    proximalApoMap: wrapTex(pMapC, true),
    proximalApoAlpha: wrapTex(pAlphaC, false),
    posteriorUApoMap: wrapTex(uMapC, true),
    posteriorUApoAlpha: wrapTex(uAlphaC, false),
    muscleMap: wrapTex(mC, true),
  };
}

export function createMaterials() {
  const tex = createAnatomicalTextures();

  return {
    bone: new THREE.MeshStandardMaterial({
      color: 0xeae1cf,
      roughness: 0.54,
      metalness: 0.04,
      transparent: true,
      opacity: 1.0,
    }),
    boneGhost: new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.65,
      metalness: 0.02,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
    cartilage: new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      roughness: 0.32,
      metalness: 0.05,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
    tendonBright: new THREE.MeshStandardMaterial({
      color: 0xf4efe2,
      emissive: 0x1e293b,
      emissiveIntensity: 0.14,
      roughness: 0.36,
      metalness: 0.05,
      transparent: true,
      opacity: 1.0,
      side: THREE.DoubleSide,
    }),
    centralTendon: new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xd97706,
      emissiveIntensity: 0.28,
      roughness: 0.28,
      metalness: 0.08,
      transparent: true,
      opacity: 1.0,
      side: THREE.DoubleSide,
    }),
    aponeurosisSheet: new THREE.MeshStandardMaterial({
      color: 0xf4efe4,
      map: tex.proximalApoMap,
      alphaMap: tex.proximalApoAlpha,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.08,
      roughness: 0.35,
      metalness: 0.06,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    posteriorUAponeurosis: new THREE.MeshStandardMaterial({
      color: 0xf0f4f8,
      map: tex.posteriorUApoMap,
      alphaMap: tex.posteriorUApoAlpha,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.10,
      roughness: 0.33,
      metalness: 0.06,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    outerMuscle: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.muscleMap,
      emissive: 0x3b0a0e,
      emissiveIntensity: 0.18,
      roughness: 0.45,
      metalness: 0.02,
      clearcoat: 0.14,
      clearcoatRoughness: 0.52,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    outerFiber: new THREE.MeshStandardMaterial({
      color: 0xe05a60,
      emissive: 0x450a0a,
      emissiveIntensity: 0.18,
      roughness: 0.45,
      transparent: true,
      opacity: 0.85,
    }),
    innerMuscle: new THREE.MeshStandardMaterial({
      color: 0x991b22,
      emissive: 0x450a0a,
      emissiveIntensity: 0.28,
      roughness: 0.42,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    }),
    innerFiber: new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0x831843,
      emissiveIntensity: 0.28,
      roughness: 0.38,
      transparent: true,
      opacity: 1.0,
    }),
    deepQuad: new THREE.MeshStandardMaterial({
      color: 0x8b5cf6,
      emissive: 0x2e1065,
      emissiveIntensity: 0.2,
      roughness: 0.46,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    deepQuadTendon: new THREE.MeshStandardMaterial({
      color: 0xc4b5fd,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.22,
      roughness: 0.36,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
    deepVastiWing: new THREE.MeshStandardMaterial({
      color: 0xa78bfa,
      emissive: 0x3b0764,
      emissiveIntensity: 0.18,
      roughness: 0.38,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    }),
    suprapatellarPouch: new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.32,
      roughness: 0.2,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    synergistIliopsoas: new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x064e3b,
      emissiveIntensity: 0.25,
      roughness: 0.45,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
    synergistVasti: new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.2,
      roughness: 0.48,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
    synergistHamstrings: new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x78350f,
      emissiveIntensity: 0.25,
      roughness: 0.46,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    }),
    injuryEdema: new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    injuryTear: new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.72,
      roughness: 0.3,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
    injuryDegloving: new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    dangerGlow: new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    aclStrip: new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.5,
      roughness: 0.3,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    }),
    aclMargin: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x334155,
      emissiveIntensity: 0.16,
      roughness: 0.38,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    }),
    aclCleavage: new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    aclMetal: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.85,
      roughness: 0.22,
    }),
    aclHandle: new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      metalness: 0.25,
      roughness: 0.42,
    }),
    axialRing: new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    axialRingEdge: new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.9,
    }),
    postureSilhouette: new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      emissive: 0x0f172a,
      emissiveIntensity: 0.16,
      roughness: 0.55,
      metalness: 0.05,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    postureMat: new THREE.MeshStandardMaterial({
      color: 0x162238,
      emissive: 0x0284c7,
      emissiveIntensity: 0.14,
      roughness: 0.85,
      metalness: 0.04,
      transparent: true,
      opacity: 0.78,
    }),
    postureMatAccent: new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    }),
  };
}

export function tagAnatomy(obj, anatomyId) {
  obj.userData.anatomyId = anatomyId;
  obj.traverse((child) => {
    child.userData.anatomyId = anatomyId;
  });
  return obj;
}

/**
 * Builds the Right Hemipelvis with independent per-structure bone materials
 * so pelvis, AIIS, and supra-acetabular rim can each be faded/hidden individually.
 */
export function buildPelvis(mats) {
  const group = new THREE.Group();
  const pelvisBoneMat = mats.bone.clone();
  const aiisBoneMat = mats.bone.clone();
  const acetabBoneMat = mats.bone.clone();
  const ghostMat = mats.boneGhost.clone();

  // Acetabulum socket shell at origin
  const acetabulum = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 24, 18, 0, Math.PI * 1.4, 0.25, Math.PI * 0.78),
    acetabBoneMat
  );
  acetabulum.rotation.set(0.2, -Math.PI * 0.65, 0.15);
  tagAnatomy(acetabulum, 'acetabularRim');
  group.add(acetabulum);

  // Raised supra-acetabular groove / rim (Reflected Head origin)
  const rimCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.24, 0.24),
    new THREE.Vector3(-0.18, 0.31, 0.08),
    new THREE.Vector3(-0.20, 0.26, -0.14),
    new THREE.Vector3(-0.14, 0.14, -0.28),
  ]);
  const supraRim = new THREE.Mesh(new THREE.TubeGeometry(rimCurve, 22, 0.065, 10, false), acetabBoneMat);
  tagAnatomy(supraRim, 'acetabularRim');
  group.add(supraRim);

  // Iliac wing (extruded contoured anatomical profile)
  const iliumShape = new THREE.Shape();
  iliumShape.moveTo(0.05, 0.25);
  iliumShape.bezierCurveTo(0.45, 0.45, 0.65, 0.95, 0.46, 1.38); // ASIS
  iliumShape.bezierCurveTo(0.15, 1.56, -0.45, 1.58, -0.78, 1.24); // Iliac crest to PSIS
  iliumShape.bezierCurveTo(-0.85, 0.88, -0.58, 0.56, -0.48, 0.36); // Greater sciatic notch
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

  // Iliac crest lip ridge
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

  // ASIS tubercle
  const asisMesh = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), pelvisBoneMat);
  asisMesh.position.set(-0.06, 1.22, 0.54);
  tagAnatomy(asisMesh, 'pelvis');
  group.add(asisMesh);

  // Prominent AIIS (Direct Head Origin)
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

  // Superior & Inferior Pubic Rami + Ischial Tuberosity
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

  // Ischial tuberosity prominence (Hamstrings origin)
  const ischialTub = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), pelvisBoneMat);
  ischialTub.position.set(0.45, -0.62, -0.24);
  ischialTub.scale.set(0.9, 1.15, 1.2);
  tagAnatomy(ischialTub, 'pelvis');
  group.add(ischialTub);

  // Translucent Contralateral Left Hemipelvis & Sacrum Outline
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

  const anchors = {
    aiisOrigin: new THREE.Vector3(0.06, 0.42, 0.51),
    acetabBack: new THREE.Vector3(-0.18, 0.25, -0.16),
    acetabMid: new THREE.Vector3(-0.20, 0.30, 0.06),
    acetabAnt: new THREE.Vector3(-0.08, 0.24, 0.24),
    iliopsoasOrigin: new THREE.Vector3(0.42, 0.92, -0.02),
    ischialOrigin: new THREE.Vector3(0.45, -0.62, -0.24),
  };

  return {
    group,
    anchors,
    parts: {
      pelvis: { meshes: [iliumMesh, crestMesh, asisMesh, pubisMesh, ischialTub, ghostGroup], materials: [pelvisBoneMat, ghostMat] },
      aiis: { meshes: [aiisGroup], materials: [aiisBoneMat] },
      acetabularRim: { meshes: [acetabulum, supraRim], materials: [acetabBoneMat] },
    },
  };
}

/**
 * Builds Right Femur with independent bone material clone.
 */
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

/**
 * Builds Right Patella with independent bone material clone.
 */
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

/**
 * Solves patellar trochlear position and tilt in femur coordinates so patellar tendon
 * length remains constant (~0.578 units) across 0..140 deg of knee flexion.
 */
export function solvePatellarTrochlearPose(kneeFlexDeg = 5) {
  const rad = kneeFlexDeg * (Math.PI / 180);
  // Tibial tuberosity in femur space (tibiaGroup center = (-0.12, -4.25, 0.02), tub = (0.01, -0.55, 0.29))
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

/**
 * Builds Right Tibia + Proximal Fibula with independent bone material clone.
 */
export function buildTibiaAndFibula(mats) {
  const group = new THREE.Group();
  const boneMat = mats.bone.clone();

  const plateau = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.22, 0.34, 20), boneMat);
  plateau.scale.set(1.14, 1.0, 0.88);
  plateau.position.set(0, -0.22, -0.02);
  group.add(plateau);

  const tuberosity = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), boneMat);
  tuberosity.scale.set(0.85, 1.35, 1.05);
  tuberosity.position.set(0.01, -0.56, 0.24);
  group.add(tuberosity);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.125, 3.35, 16), boneMat);
  shaft.position.set(0.02, -2.02, -0.02);
  shaft.castShadow = true;
  group.add(shaft);

  const fibHead = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), boneMat);
  fibHead.position.set(-0.36, -0.40, -0.13);
  group.add(fibHead);

  const fibShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 3.05, 10), boneMat);
  fibShaft.position.set(-0.34, -1.96, -0.14);
  group.add(fibShaft);

  tagAnatomy(group, 'tibia');

  const anchors = {
    tibialTuberosityLocal: new THREE.Vector3(0.01, -0.55, 0.29),
    pesAnserinusLocal: new THREE.Vector3(0.21, -0.58, 0.06),
    fibulaHeadLocal: new THREE.Vector3(-0.36, -0.40, -0.13),
  };

  return { group, anchors, material: boneMat };
}

/**
 * Helper to create a pre-allocated parametric grid BufferGeometry with clean [0,1] UVs.
 * u = circumferential/across (0..1), v = longitudinal along structure (0..1).
 */
function createGridBufferGeometry(uSegs, vSegs, closedV = false) {
  const vCols = closedV ? vSegs : vSegs + 1;
  const vertCount = (uSegs + 1) * vCols;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = [];

  for (let i = 0; i <= uSegs; i++) {
    const vCoord = i / uSegs;
    for (let j = 0; j < vCols; j++) {
      const uCoord = closedV ? j / vSegs : j / vSegs;
      const idx = i * vCols + j;
      uvs[idx * 2] = uCoord;
      uvs[idx * 2 + 1] = vCoord;
    }
  }

  for (let i = 0; i < uSegs; i++) {
    for (let j = 0; j < vSegs; j++) {
      const nextJ = closedV ? (j + 1) % vSegs : j + 1;
      const a = i * vCols + j;
      const b = (i + 1) * vCols + j;
      const c = (i + 1) * vCols + nextJ;
      const d = i * vCols + nextJ;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to create a single merged BufferGeometry holding `count` curved tubular strands.
 */
function createMultiStrandBufferGeometry(count, axialSegs = 6, radSegs = 5) {
  const vertsPerStrand = (axialSegs + 1) * radSegs;
  const totalVerts = count * vertsPerStrand;
  const positions = new Float32Array(totalVerts * 3);
  const indices = [];

  for (let s = 0; s < count; s++) {
    const base = s * vertsPerStrand;
    for (let i = 0; i < axialSegs; i++) {
      for (let j = 0; j < radSegs; j++) {
        const nj = (j + 1) % radSegs;
        const a = base + i * radSegs + j;
        const b = base + (i + 1) * radSegs + j;
        const c = base + (i + 1) * radSegs + nj;
        const d = base + i * radSegs + nj;
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, count, axialSegs, radSegs, vertsPerStrand };
}

const _tmpT = new THREE.Vector3();
const _tmpN = new THREE.Vector3();
const _tmpB = new THREE.Vector3();
const _worldRefX = new THREE.Vector3(1, 0, 0);

function computeCurveFrames(curve, uStart, uEnd, uSegs, medialRefVec) {
  const frames = [];
  for (let i = 0; i <= uSegs; i++) {
    const frac = uSegs === 0 ? 0 : i / uSegs;
    const t = Math.max(0, Math.min(1, uStart + (uEnd - uStart) * frac));
    const pt = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const medial = new THREE.Vector3().copy(medialRefVec).addScaledVector(tangent, -medialRefVec.dot(tangent));
    if (medial.lengthSq() < 1e-5) medial.set(1, 0, 0);
    medial.normalize();
    const anterior = new THREE.Vector3().crossVectors(tangent, medial).normalize();
    frames.push({ t, pt, tangent, medial, anterior });
  }
  return frames;
}

function frameAtArc(curve, s, totalLen, medialRefVec) {
  const u = clamp(s / Math.max(1e-4, totalLen), 0, 1);
  const pt = curve.getPointAt(u);
  const tangent = curve.getTangentAt(u).normalize();
  const medial = new THREE.Vector3().copy(medialRefVec).addScaledVector(tangent, -medialRefVec.dot(tangent));
  if (medial.lengthSq() < 1e-5) medial.set(1, 0, 0);
  medial.normalize();
  const anterior = new THREE.Vector3().crossVectors(tangent, medial).normalize();
  return { s, u, pt, tangent, medial, anterior };
}

function computeCurveFramesArc(curve, sStart, sEnd, totalLen, uSegs, medialRefVec) {
  const frames = [];
  for (let i = 0; i <= uSegs; i++) {
    const frac = uSegs === 0 ? 0 : i / uSegs;
    const s = sStart + (sEnd - sStart) * frac;
    frames.push(frameAtArc(curve, s, totalLen, medialRefVec));
  }
  return frames;
}

function updateTubeFromCurve(mesh, curve, uSegs, radSegs, radiusFn, medialRef = _worldRefX) {
  const posAttr = mesh.geometry.attributes.position;
  const frames = computeCurveFrames(curve, 0, 1, uSegs, medialRef);
  for (let i = 0; i <= uSegs; i++) {
    const f = frames[i];
    const u = i / uSegs;
    const { rx, rz } = radiusFn(u);
    for (let j = 0; j < radSegs; j++) {
      const ang = (j / radSegs) * Math.PI * 2;
      const cm = Math.cos(ang) * rx;
      const ca = Math.sin(ang) * rz;
      const idx = i * radSegs + j;
      posAttr.setXYZ(
        idx,
        f.pt.x + f.medial.x * cm + f.anterior.x * ca,
        f.pt.y + f.medial.y * cm + f.anterior.y * ca,
        f.pt.z + f.medial.z * cm + f.anterior.z * ca
      );
    }
  }
  posAttr.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

function updateSingleStrandInMerged(bundle, strandIdx, p0, p1, p2, radius) {
  const { geo, axialSegs, radSegs, vertsPerStrand } = bundle;
  const posAttr = geo.attributes.position;
  const base = strandIdx * vertsPerStrand;

  for (let i = 0; i <= axialSegs; i++) {
    const s = i / axialSegs;
    const inv = 1 - s;
    const px = inv * inv * p0.x + 2 * inv * s * p1.x + s * s * p2.x;
    const py = inv * inv * p0.y + 2 * inv * s * p1.y + s * s * p2.y;
    const pz = inv * inv * p0.z + 2 * inv * s * p1.z + s * s * p2.z;

    _tmpT.set(
      2 * inv * (p1.x - p0.x) + 2 * s * (p2.x - p1.x),
      2 * inv * (p1.y - p0.y) + 2 * s * (p2.y - p1.y),
      2 * inv * (p1.z - p0.z) + 2 * s * (p2.z - p1.z)
    );
    if (_tmpT.lengthSq() < 1e-6) _tmpT.set(0, -1, 0);
    _tmpT.normalize();

    _tmpN.set(0, 0, 1).addScaledVector(_tmpT, -_tmpT.z);
    if (_tmpN.lengthSq() < 1e-5) _tmpN.set(1, 0, 0);
    _tmpN.normalize();
    _tmpB.crossVectors(_tmpT, _tmpN).normalize();

    const taper = Math.sin(s * Math.PI) * 0.45 + 0.55;
    const r = radius * taper;

    for (let j = 0; j < radSegs; j++) {
      const ang = (j / radSegs) * Math.PI * 2;
      const cn = Math.cos(ang) * r;
      const cb = Math.sin(ang) * r;
      const vIdx = base + i * radSegs + j;
      posAttr.setXYZ(
        vIdx,
        px + _tmpN.x * cn + _tmpB.x * cb,
        py + _tmpN.y * cn + _tmpB.y * cb,
        pz + _tmpN.z * cn + _tmpB.z * cb
      );
    }
  }
}

/**
 * Builds the 3D Surgical Tendon Stripper (ring cutter head + neck + shaft + handle).
 */
function buildTendonStripperTool(mats) {
  const g = new THREE.Group();
  // Ring cutter aperture oriented along Z in local coords (will align along RF axis)
  const cutterRing = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.015, 12, 24), mats.aclMetal.clone());
  cutterRing.scale.set(1.28, 0.72, 1.0);
  g.add(cutterRing);

  // Subtle side bridge connecting ring to shaft
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.16, 10), mats.aclMetal.clone());
  neck.position.set(0, 0.095, -0.05);
  neck.rotation.x = 0.45;
  g.add(neck);

  // Long cylindrical surgical shaft extending distally (-Z in tool local space)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.55, 12), mats.aclMetal.clone());
  shaft.rotation.x = Math.PI / 2;
  shaft.position.set(0, 0.15, -0.86);
  g.add(shaft);

  // Ergonomic handle
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.48, 14), mats.aclHandle.clone());
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0, 0.15, -1.85);
  g.add(handle);

  return g;
}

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

  // 11. Injury Highlight Overlays (4-Grade scalable)
  const injuryGroup = new THREE.Group();
  injuryGroup.visible = false;
  const injTearRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.042, 12, 28), mats.injuryTear.clone());
  const injEdemaSleeve = new THREE.Mesh(createGridBufferGeometry(18, 16, true), mats.injuryEdema.clone());
  const injCoreLesion = new THREE.Mesh(createGridBufferGeometry(14, 12, true), mats.injuryTear.clone());
  const injDegloveShell = new THREE.Mesh(createGridBufferGeometry(20, 18, true), mats.injuryDegloving.clone());
  const injMyofascialSheet = new THREE.Mesh(createGridBufferGeometry(16, 12, false), mats.injuryEdema.clone());
  injuryGroup.add(injTearRing, injEdemaSleeve, injCoreLesion, injDegloveShell, injMyofascialSheet);
  root.add(injuryGroup);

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
      injuryGroup,
      injTearRing,
      injEdemaSleeve,
      injCoreLesion,
      injDegloveShell,
      injMyofascialSheet,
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

  // 11. Update 4-Grade Injury Overlays (arc-length aligned with real tendon & belly zones)
  if (activeInjuryId) {
    layers.injuryGroup.visible = true;
    const pulse = 0.86 + 0.14 * Math.sin(animTimeSec * 4.5);
    const gradeScale = grade === 1 ? 0.55 : grade === 2 ? 0.85 : grade === 3 ? 1.18 : 1.38;
    const halfSpanS = (grade === 1 ? 0.25 : grade === 2 ? 0.42 : grade === 3 ? 0.62 : 0.78);

    layers.injTearRing.visible = false;
    layers.injEdemaSleeve.visible = false;
    layers.injCoreLesion.visible = false;
    layers.injDegloveShell.visible = false;
    layers.injMyofascialSheet.visible = false;

    const sCtFocus = lerp(s_ctStart, s_ctEnd, 0.55);

    if (activeInjuryId === 'proximalDirect') {
      const gapS = grade === 4 ? L_direct * 0.55 : L_direct * 0.38;
      layers.injTearRing.visible = grade >= 2;
      layers.injTearRing.position.copy(ptAt(gapS));
      layers.injTearRing.rotation.x = Math.PI / 2;
      layers.injTearRing.scale.setScalar(0.65 * gradeScale * pulse);

      layers.injCoreLesion.visible = true;
      updateTubeFromCurve(
        layers.injCoreLesion,
        new THREE.CatmullRomCurve3([
          aiisWorld.clone(),
          ptAt(clamp(L_direct * (0.40 + grade * 0.15), 0.18, L_direct * 1.15)),
        ]),
        14,
        12,
        () => ({ rx: 0.075 * gradeScale, rz: 0.062 * gradeScale }),
        medAxis
      );
    } else if (activeInjuryId === 'proximalReflected') {
      layers.injTearRing.visible = grade >= 2;
      layers.injTearRing.position.copy(acetabMidWorld);
      layers.injTearRing.rotation.y = Math.PI / 2;
      layers.injTearRing.scale.setScalar(0.65 * gradeScale * pulse);

      layers.injCoreLesion.visible = true;
      updateTubeFromCurve(
        layers.injCoreLesion,
        new THREE.CatmullRomCurve3([
          acetabBackWorld.clone(),
          acetabMidWorld.clone(),
          acetabAntWorld.clone(),
        ]),
        14,
        12,
        () => ({ rx: 0.07 * gradeScale, rz: 0.056 * gradeScale }),
        medAxis
      );
    } else if (activeInjuryId === 'centralMtj') {
      layers.injEdemaSleeve.visible = true;
      const sA = Math.max(s_ctStart + 0.1, sCtFocus - halfSpanS);
      const sB = Math.min(s_ctEnd, sCtFocus + halfSpanS);
      const mtjCurve = new THREE.CatmullRomCurve3([
        ptAt(sA),
        ptAt(0.5 * (sA + sB)),
        ptAt(sB),
      ]);
      updateTubeFromCurve(
        layers.injEdemaSleeve,
        mtjCurve,
        18,
        16,
        (u) => {
          const env = Math.sin(u * Math.PI);
          return { rx: (0.075 + 0.055 * env * pulse) * gradeScale, rz: (0.095 + 0.055 * env * pulse) * gradeScale };
        },
        medAxis
      );
    } else if (activeInjuryId === 'intratendinous') {
      layers.injCoreLesion.visible = true;
      const sA = Math.max(s_ctStart + 0.1, sCtFocus - halfSpanS * 0.85);
      const sB = Math.min(s_ctEnd, sCtFocus + halfSpanS * 0.85);
      const intraCurve = new THREE.CatmullRomCurve3([
        ptAt(sA),
        ptAt(0.5 * (sA + sB)),
        ptAt(sB),
      ]);
      updateTubeFromCurve(
        layers.injCoreLesion,
        intraCurve,
        14,
        12,
        (u) => ({
          rx: 0.042 * gradeScale * (0.6 + 0.45 * Math.sin(u * Math.PI)),
          rz: 0.092 * gradeScale * (0.6 + 0.45 * Math.sin(u * Math.PI)),
        }),
        medAxis
      );
      layers.injTearRing.visible = grade >= 2;
      layers.injTearRing.position.copy(ptAt(grade === 4 ? lerp(s_ctStart, s_ctEnd, 0.42) : sCtFocus));
      layers.injTearRing.rotation.x = Math.PI / 2;
      layers.injTearRing.scale.setScalar(0.8 * gradeScale * pulse);
    } else if (activeInjuryId === 'degloving') {
      layers.injDegloveShell.visible = true;
      const sA = Math.max(s_innerStart + 0.08, sCtFocus - halfSpanS);
      const sB = Math.min(s_innerEnd - 0.08, sCtFocus + halfSpanS);
      const degCurve = new THREE.CatmullRomCurve3([
        ptAt(sA),
        ptAt(0.5 * (sA + sB)),
        ptAt(sB),
      ]);
      updateTubeFromCurve(
        layers.injDegloveShell,
        degCurve,
        20,
        18,
        (u) => {
          const env = Math.sin(u * Math.PI);
          return { rx: (0.095 + 0.068 * env * pulse) * Math.min(1.25, gradeScale), rz: (0.088 + 0.06 * env * pulse) * Math.min(1.25, gradeScale) };
        },
        medAxis
      );
      layers.injTearRing.visible = true;
      layers.injTearRing.position.copy(ptAt(grade >= 4 ? lerp(s_innerStart, s_innerEnd, 0.35) : lerp(s_innerStart, s_innerEnd, 0.72)));
      layers.injTearRing.rotation.x = Math.PI / 2;
      layers.injTearRing.scale.setScalar(0.95 * gradeScale * pulse);
    } else if (activeInjuryId === 'myofascial') {
      layers.injMyofascialSheet.visible = true;
      const mfSegs = 16;
      const sMidMf = s_bellyStart + L_belly * 0.65;
      const sMfA = Math.max(s_bellyStart + L_belly * 0.40, sMidMf - halfSpanS * 0.75);
      const sMfB = Math.min(s_bellyEnd - 0.14, sMidMf + halfSpanS * 0.75);
      const mfFrames = computeCurveFramesArc(rfCurve, sMfA, sMfB, totalLen, mfSegs, medAxis);
      const pos = layers.injMyofascialSheet.geometry.attributes.position;
      for (let i = 0; i <= mfSegs; i++) {
        const f = mfFrames[i];
        const s = i / mfSegs;
        const { rx, rz } = outerRadiiAtArc(f.s);
        const env = Math.sin(s * Math.PI);
        for (let j = 0; j <= 12; j++) {
          const frac = j / 12 - 0.5;
          const ang = -Math.PI * 0.65 + frac * Math.PI * 0.72;
          const cm = Math.cos(ang) * (rx + 0.025 * gradeScale * env * pulse);
          const ca = Math.sin(ang) * (rz + 0.025 * gradeScale * env * pulse);
          pos.setXYZ(
            i * 13 + j,
            f.pt.x + f.medial.x * cm + f.anterior.x * ca,
            f.pt.y + f.medial.y * cm + f.anterior.y * ca,
            f.pt.z + f.medial.z * cm + f.anterior.z * ca
          );
        }
      }
      pos.needsUpdate = true;
      layers.injMyofascialSheet.geometry.computeVertexNormals();
    } else if (activeInjuryId === 'distalTendon') {
      layers.injCoreLesion.visible = true;
      const sDistInj = grade >= 3 ? s_distalStart : s_distalStart + L_distal * 0.28;
      updateTubeFromCurve(
        layers.injCoreLesion,
        new THREE.CatmullRomCurve3([ptAt(sDistInj), ptAt(lerp(sDistInj, totalLen, 0.5)), patellaSupWorld.clone()]),
        14,
        12,
        (u) => ({
          rx: 0.11 * Math.min(1.25, gradeScale) * (0.7 + 0.35 * Math.sin(u * Math.PI)),
          rz: 0.036 * gradeScale * pulse,
        }),
        medAxis
      );
      layers.injTearRing.visible = grade >= 2;
      layers.injTearRing.position.copy(pQTMid2);
      layers.injTearRing.rotation.x = Math.PI / 2;
      layers.injTearRing.scale.setScalar(0.85 * gradeScale * pulse);
    }
  } else {
    layers.injuryGroup.visible = false;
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

/**
 * Builds the toggleable translucent Simplified Whole-Body Posture Layer + Exercise Mat
 * for the Rehab Lab. Intentionally sets NO `userData.anatomyId` on any mesh so click-to-inspect
 * raycasting passes directly through to the anatomical Right Rectus Femoris & bones.
 */
export function buildWholeBodyPostureLayer(mats) {
  const sMat = mats.postureSilhouette;
  const matSurfaceMat = mats.postureMat;
  const matAccentMat = mats.postureMatAccent;

  // 1. Upper Body Silhouette (child of pelvisGroup; midline at x = +1.02)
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

  // Crossed arms over chest (Reverse Nordic standard cue, stays well clear of RF)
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

  // 2. Contralateral Left Limb (child of limbPoseRoot at x = +2.04, synced to hip/knee angles)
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

  // 3. Right Ankle / Foot Outline & Resistance Anchor Probe (child of tibiaGroup at distal tibia)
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

  // Foam shin roller (child of tibiaGroup, visible ONLY for seated leg extension)
  const shinRollerMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.15, 14), matAccentMat);
  shinRollerMesh.rotation.z = Math.PI / 2;
  shinRollerMesh.position.set(-0.04, -3.10, 0.30);

  // 4A. Kneeling Exercise Mat (world ground reference at y = -4.56 top surface, propMode='mat')
  const matGroup = new THREE.Group();
  const matBoard = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.08, 6.6), matSurfaceMat);
  matBoard.position.set(1.02, -4.60, -1.75);
  matBoard.receiveShadow = true;
  matGroup.add(matBoard);

  const kneePadZone = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 1.25), matAccentMat);
  kneePadZone.rotation.x = -Math.PI / 2;
  kneePadZone.position.set(1.02, -4.555, 0.02);
  matGroup.add(kneePadZone);

  const midlineStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 6.2), matAccentMat);
  midlineStrip.rotation.x = -Math.PI / 2;
  midlineStrip.position.set(1.02, -4.553, -1.75);
  matGroup.add(midlineStrip);

  // 4B. Standing / Split-Stance Platform + Optional Front Shin Support Bar (propMode='floor'|'splitFloor'|'standingBand*')
  const standingFloorGroup = new THREE.Group();
  const floorBoard = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 7.6), matSurfaceMat);
  floorBoard.position.set(1.02, -8.04, 0.45);
  standingFloorGroup.add(floorBoard);

  const floorCenterLine = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 7.2), matAccentMat);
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

  // 4C. Seated Reclined Leg Extension Bench (propMode='bench')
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

  // 4D. Dynamic Resistance Band & Floor/Rear Anchor (propMode='standingBandRear'|'standingBandFloor')
  const bandMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
  });
  const bandMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 10), bandMat);
  const bandAnchorMarker = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), matAccentMat);

  return {
    upperBodyGroup,
    leftHipGroup,
    leftShinGroup,
    leftFootPivot,
    leftFootSoleProbe,
    rightFootGroup,
    rightFootPivot,
    rightAnkleProbe,
    shinRollerMesh,
    matGroup,
    standingFloorGroup,
    splitSupportProp,
    benchGroup,
    backrestPivot,
    bandMesh,
    bandAnchorMarker,
  };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}
