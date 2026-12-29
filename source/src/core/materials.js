/**
 * core/materials.js
 * Shared procedural anatomical CanvasTextures and PBR/Standard materials
 * supporting both Rectus Femoris and Hamstring (plus extensible lower-limb) 3D rigs.
 */
import * as THREE from 'three';

function createAnatomicalTextures() {
  if (typeof document === 'undefined') {
    return {
      proximalApoMap: null,
      proximalApoAlpha: null,
      posteriorUApoMap: null,
      posteriorUApoAlpha: null,
      muscleMap: null,
      muscleMapWarm: null,
      muscleMapDeep: null,
      muscleMapRose: null,
      achillesUnifiedTex: null,
    };
  }

  const makeCanvas = (w = 256, h = 256) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };

  // 1. Proximal Anterior Aponeurosis: opaque at v=0, feathering into muscle at v=1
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
    const reach =
      0.52 +
      0.24 * Math.sin(u * Math.PI * 5.0) +
      0.12 * Math.cos(u * Math.PI * 13.0) +
      0.08 * Math.sin(u * Math.PI * 23.0);
    const edgeFade = Math.sin(u * Math.PI);
    const g = pAlphaCtx.createLinearGradient(0, 0, 0, Math.max(24, reach * 256));
    const peak = Math.round(255 * Math.min(1, 0.35 + edgeFade * 0.65));
    g.addColorStop(0.0, `rgb(${peak},${peak},${peak})`);
    g.addColorStop(0.32, `rgb(${Math.round(peak * 0.9)},${Math.round(peak * 0.9)},${Math.round(peak * 0.9)})`);
    g.addColorStop(0.76, `rgb(${Math.round(peak * 0.38)},${Math.round(peak * 0.38)},${Math.round(peak * 0.38)})`);
    g.addColorStop(1.0, 'rgb(0,0,0)');
    pAlphaCtx.fillStyle = g;
    pAlphaCtx.fillRect(x, 0, 1, 256);
  }

  // 2. Distal Posterior U-Shaped Aponeurosis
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

  const buildMuscleMap = (cMid1, cMid2, cEdge) => {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#eadfd6');
    grad.addColorStop(0.11, cEdge);
    grad.addColorStop(0.24, cMid1);
    grad.addColorStop(0.72, cMid2);
    grad.addColorStop(0.86, cEdge);
    grad.addColorStop(1.0, '#f2ece0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(255,235,235,0.06)' : 'rgba(70,10,14,0.08)';
      ctx.fillRect(0, y, 256, 1);
    }
    return c;
  };

  const mC = buildMuscleMap('#c4454c', '#be3f46', '#d47074');
  const mWarm = buildMuscleMap('#cf4f47', '#b83c36', '#de817a');
  const mDeep = buildMuscleMap('#a8324a', '#91263d', '#c7697b');
  const mRose = buildMuscleMap('#c9516d', '#b33d5a', '#df8599');

  // 3. Unified Achilles Tendon fibrous collagen map (ivory-cream + gentle ~22° spiraled fiber striations)
  const achC = makeCanvas(256, 256);
  const achCtx = achC.getContext('2d');
  const achGrad = achCtx.createLinearGradient(0, 0, 0, 256);
  achGrad.addColorStop(0.0, '#eef1f5');
  achGrad.addColorStop(0.28, '#f5f0e5');
  achGrad.addColorStop(0.72, '#ebe3d2');
  achGrad.addColorStop(1.0, '#f4efe2');
  achCtx.fillStyle = achGrad;
  achCtx.fillRect(0, 0, 256, 256);
  for (let i = -64; i < 320; i += 5) {
    achCtx.beginPath();
    achCtx.moveTo(i, 0);
    achCtx.bezierCurveTo(i + 18, 86, i + 44, 172, i + 64, 256);
    achCtx.strokeStyle = i % 10 === 0 ? 'rgba(255,255,255,0.42)' : 'rgba(182,166,138,0.22)';
    achCtx.lineWidth = i % 10 === 0 ? 1.8 : 1.1;
    achCtx.stroke();
  }
  for (let x = 0; x < 256; x += 6) {
    achCtx.fillStyle = x % 12 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(160,148,128,0.08)';
    achCtx.fillRect(x, 0, 2, 256);
  }

  // 4. Feathery pennate edema alpha mask (MRI STIR & anatomy edema)
  const edC = makeCanvas(256, 256);
  const edCtx = edC.getContext('2d');
  edCtx.fillStyle = '#000000';
  edCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const v = y / 255;
    const envY = Math.pow(Math.sin(v * Math.PI), 0.72);
    const wave = 0.68 + 0.32 * Math.sin(v * Math.PI * 19.0 + Math.cos(v * 31.0) * 1.4);
    const alpha = Math.max(0, Math.min(255, Math.round(envY * wave * 255)));
    const g = edCtx.createLinearGradient(0, y, 256, y);
    g.addColorStop(0.0, 'rgba(0,0,0,0)');
    g.addColorStop(0.18, `rgba(${alpha},${alpha},${alpha},1)`);
    g.addColorStop(0.50, `rgba(${Math.min(255, Math.round(alpha * 1.1))},${Math.min(255, Math.round(alpha * 1.1))},${Math.min(255, Math.round(alpha * 1.1))},1)`);
    g.addColorStop(0.82, `rgba(${alpha},${alpha},${alpha},1)`);
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    edCtx.fillStyle = g;
    edCtx.fillRect(0, y, 256, 1);
  }
  // diagonal feathery streaks mimicking intramuscular pennate edema
  edCtx.strokeStyle = 'rgba(255,255,255,0.42)';
  for (let i = -128; i < 384; i += 9) {
    edCtx.lineWidth = (i % 18 === 0) ? 2.4 : 1.3;
    edCtx.beginPath();
    edCtx.moveTo(0, i);
    edCtx.lineTo(128, i + 42);
    edCtx.lineTo(256, i);
    edCtx.stroke();
  }

  // 5. Organic clotted hemorrhage mottled texture (deep crimson-burgundy, never neon)
  const hmC = makeCanvas(256, 256);
  const hmCtx = hmC.getContext('2d');
  const hmGrad = hmCtx.createLinearGradient(0, 0, 0, 256);
  hmGrad.addColorStop(0.0, '#69171e');
  hmGrad.addColorStop(0.5, '#4c0f15');
  hmGrad.addColorStop(1.0, '#7a1f28');
  hmCtx.fillStyle = hmGrad;
  hmCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 95; i++) {
    const x = (i * 73) % 256;
    const y = (i * 41) % 256;
    const r = 10 + (i % 22);
    const rg = hmCtx.createRadialGradient(x, y, 1, x, y, r);
    rg.addColorStop(0.0, i % 3 === 0 ? 'rgba(180,38,48,0.48)' : 'rgba(38,6,10,0.52)');
    rg.addColorStop(1.0, 'rgba(80,15,20,0)');
    hmCtx.fillStyle = rg;
    hmCtx.beginPath();
    hmCtx.arc(x, y, r, 0, Math.PI * 2);
    hmCtx.fill();
  }

  // 6. Fluid-rim effusion gradient texture (for crescentic intermuscular / cleft fluid)
  const flC = makeCanvas(256, 256);
  const flCtx = flC.getContext('2d');
  const flGrad = flCtx.createLinearGradient(0, 0, 256, 0);
  flGrad.addColorStop(0.0, '#000000');
  flGrad.addColorStop(0.18, '#a0a0a0');
  flGrad.addColorStop(0.5, '#ffffff');
  flGrad.addColorStop(0.82, '#a0a0a0');
  flGrad.addColorStop(1.0, '#000000');
  flCtx.fillStyle = flGrad;
  flCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const v = y / 255;
    const rim = Math.sin(v * Math.PI);
    flCtx.fillStyle = `rgba(0,0,0,${(1 - Math.pow(rim, 0.55)).toFixed(3)})`;
    flCtx.fillRect(0, y, 256, 1);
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
    muscleMapWarm: wrapTex(mWarm, true),
    muscleMapDeep: wrapTex(mDeep, true),
    muscleMapRose: wrapTex(mRose, true),
    achillesUnifiedTex: wrapTex(achC, true),
    featheryEdemaAlpha: wrapTex(edC, false),
    hemorrhageMap: wrapTex(hmC, true),
    cleftFluidAlpha: wrapTex(flC, false),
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
    boneFacet: new THREE.MeshStandardMaterial({
      color: 0xd9cbb1,
      emissive: 0x334155,
      emissiveIntensity: 0.08,
      roughness: 0.48,
      metalness: 0.05,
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
    ligament: new THREE.MeshStandardMaterial({
      color: 0xe7dec8,
      emissive: 0x1e293b,
      emissiveIntensity: 0.10,
      roughness: 0.44,
      metalness: 0.04,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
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
    tendonSilver: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x0284c7,
      emissiveIntensity: 0.14,
      roughness: 0.32,
      metalness: 0.08,
      transparent: true,
      opacity: 0.96,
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
    hamBflhMuscle: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.muscleMapWarm,
      emissive: 0x450a0a,
      emissiveIntensity: 0.20,
      roughness: 0.44,
      metalness: 0.02,
      clearcoat: 0.14,
      clearcoatRoughness: 0.50,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
    hamBfshMuscle: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.muscleMapDeep,
      emissive: 0x3b0764,
      emissiveIntensity: 0.20,
      roughness: 0.46,
      metalness: 0.02,
      clearcoat: 0.12,
      clearcoatRoughness: 0.54,
      transparent: true,
      opacity: 0.90,
      side: THREE.DoubleSide,
    }),
    hamStMuscle: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.muscleMapRose,
      emissive: 0x500724,
      emissiveIntensity: 0.18,
      roughness: 0.44,
      metalness: 0.02,
      clearcoat: 0.14,
      clearcoatRoughness: 0.52,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
    hamSmMuscle: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.muscleMap,
      emissive: 0x4c1d18,
      emissiveIntensity: 0.22,
      roughness: 0.46,
      metalness: 0.02,
      clearcoat: 0.12,
      clearcoatRoughness: 0.54,
      transparent: true,
      opacity: 0.90,
      side: THREE.DoubleSide,
    }),
    sciaticNerve: new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xca8a04,
      emissiveIntensity: 0.34,
      roughness: 0.34,
      metalness: 0.04,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    }),
    tJunctionHighlight: new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x7e22ce,
      emissiveIntensity: 0.32,
      roughness: 0.30,
      metalness: 0.08,
      transparent: true,
      opacity: 0.95,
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
    sutureAnchor: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0369a1,
      emissiveIntensity: 0.45,
      metalness: 0.65,
      roughness: 0.25,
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
    // Calf / Triceps Surae materials
    calfMgMuscle: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.muscleMapWarm,
      emissive: 0x4c0519,
      emissiveIntensity: 0.20,
      roughness: 0.44,
      metalness: 0.02,
      clearcoat: 0.14,
      clearcoatRoughness: 0.50,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
    calfLgMuscle: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.muscleMapRose,
      emissive: 0x500724,
      emissiveIntensity: 0.18,
      roughness: 0.45,
      metalness: 0.02,
      clearcoat: 0.12,
      clearcoatRoughness: 0.52,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
    calfSoleusMuscle: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.muscleMapDeep,
      emissive: 0x3b0764,
      emissiveIntensity: 0.22,
      roughness: 0.46,
      metalness: 0.02,
      clearcoat: 0.12,
      clearcoatRoughness: 0.54,
      transparent: true,
      opacity: 0.90,
      side: THREE.DoubleSide,
    }),
    gsInterfacePlane: new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    achillesUnified: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.achillesUnifiedTex,
      emissive: 0x292524,
      emissiveIntensity: 0.08,
      roughness: 0.34,
      metalness: 0.03,
      clearcoat: 0.16,
      clearcoatRoughness: 0.42,
      transparent: true,
      opacity: 1.0,
      side: THREE.DoubleSide,
    }),
    achillesMgMat: new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xd97706,
      emissiveIntensity: 0.18,
      roughness: 0.30,
      metalness: 0.06,
      transparent: true,
      opacity: 0.98,
      side: THREE.DoubleSide,
    }),
    achillesLgMat: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x0284c7,
      emissiveIntensity: 0.16,
      roughness: 0.30,
      metalness: 0.06,
      transparent: true,
      opacity: 0.98,
      side: THREE.DoubleSide,
    }),
    achillesSolMat: new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xb45309,
      emissiveIntensity: 0.24,
      roughness: 0.28,
      metalness: 0.08,
      transparent: true,
      opacity: 0.98,
      side: THREE.DoubleSide,
    }),
    // Adductor & Groin Pain Lab materials
    addLongusMuscle: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.muscleMapRose,
      emissive: 0x831843,
      emissiveIntensity: 0.20,
      roughness: 0.44,
      metalness: 0.02,
      clearcoat: 0.14,
      clearcoatRoughness: 0.50,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
    addMagnusMuscle: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.muscleMapDeep,
      emissive: 0x4c0519,
      emissiveIntensity: 0.22,
      roughness: 0.46,
      metalness: 0.02,
      clearcoat: 0.12,
      clearcoatRoughness: 0.54,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
    }),
    addDeepMuscle: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.muscleMapWarm,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.18,
      roughness: 0.46,
      metalness: 0.02,
      clearcoat: 0.12,
      clearcoatRoughness: 0.54,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
    }),
    addGracilisMuscle: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.muscleMap,
      emissive: 0x881337,
      emissiveIntensity: 0.18,
      roughness: 0.44,
      metalness: 0.02,
      clearcoat: 0.14,
      clearcoatRoughness: 0.50,
      transparent: true,
      opacity: 0.90,
      side: THREE.DoubleSide,
    }),
    placAponeurosis: new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xd97706,
      emissiveIntensity: 0.26,
      roughness: 0.30,
      metalness: 0.06,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    }),
    inguinalLigMat: new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x0284c7,
      emissiveIntensity: 0.24,
      roughness: 0.34,
      metalness: 0.05,
      transparent: true,
      opacity: 0.90,
      side: THREE.DoubleSide,
    }),
    pubicDiscMat: new THREE.MeshStandardMaterial({
      color: 0x99f6e4,
      emissive: 0x0d9488,
      emissiveIntensity: 0.24,
      roughness: 0.42,
      metalness: 0.04,
      transparent: true,
      opacity: 0.92,
    }),
    squeezeBallMat: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0369a1,
      emissiveIntensity: 0.30,
      roughness: 0.48,
      metalness: 0.08,
      transparent: true,
      opacity: 0.86,
    }),
    pyramidalisMuscle: new THREE.MeshPhysicalMaterial({
      color: 0xfb7185,
      emissive: 0x9f1239,
      emissiveIntensity: 0.24,
      roughness: 0.42,
      metalness: 0.03,
      clearcoat: 0.14,
      clearcoatRoughness: 0.48,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    }),
    inferiorPubicLigMat: new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xb45309,
      emissiveIntensity: 0.22,
      roughness: 0.32,
      metalness: 0.06,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
    }),
    // Option D — Dual-Mode Pathology & MRI-STIR Materials (cloned per rig instance)
    pathEdemaAnatomy: new THREE.MeshStandardMaterial({
      color: 0xf9a8d4,
      alphaMap: tex.featheryEdemaAlpha || null,
      emissive: 0x9d174d,
      emissiveIntensity: 0.22,
      roughness: 0.65,
      metalness: 0.0,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    pathEdemaStir: new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      alphaMap: tex.featheryEdemaAlpha || null,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    pathTearAnatomy: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.hemorrhageMap || null,
      emissive: 0x3b0a0e,
      emissiveIntensity: 0.26,
      roughness: 0.58,
      metalness: 0.02,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    }),
    pathTearStir: new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.85,
      roughness: 0.25,
      metalness: 0.0,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    }),
    pathFluidAnatomy: new THREE.MeshStandardMaterial({
      color: 0x9f1239,
      alphaMap: tex.cleftFluidAlpha || null,
      emissive: 0x4c0519,
      emissiveIntensity: 0.28,
      roughness: 0.22,
      metalness: 0.08,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    pathFluidStir: new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      alphaMap: tex.cleftFluidAlpha || null,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    pathTendinopathyAnatomy: new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0x78350f,
      emissiveIntensity: 0.22,
      roughness: 0.52,
      metalness: 0.04,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    }),
    pathTendinopathyStir: new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.62,
      roughness: 0.30,
      metalness: 0.0,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
    }),
    pathBmeAnatomy: new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    pathBmeStir: new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    pathMriSlicePlane: new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  };
}
