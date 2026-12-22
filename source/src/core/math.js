/**
 * core/math.js
 * Shared mathematical utilities, BufferGeometry builders, and arc-length
 * Catmull-Rom spline frame helpers for the Lower Limb Muscle Injury Lab.
 */
import * as THREE from 'three';

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function tagAnatomy(obj, anatomyId) {
  obj.userData.anatomyId = anatomyId;
  obj.traverse((child) => {
    child.userData.anatomyId = anatomyId;
  });
  return obj;
}

/**
 * Creates a pre-allocated parametric grid BufferGeometry with clean [0,1] UVs.
 * u = circumferential/across (0..1), v = longitudinal along structure (0..1).
 */
export function createGridBufferGeometry(uSegs, vSegs, closedV = false) {
  const vCols = closedV ? vSegs : vSegs + 1;
  const vertCount = (uSegs + 1) * vCols;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = [];

  for (let i = 0; i <= uSegs; i++) {
    const vCoord = i / uSegs;
    for (let j = 0; j < vCols; j++) {
      const uCoord = j / vSegs;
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
 * Creates a single merged BufferGeometry holding `count` curved tubular fascicle strands.
 */
export function createMultiStrandBufferGeometry(count, axialSegs = 6, radSegs = 5) {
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
export const WORLD_REF_X = new THREE.Vector3(1, 0, 0);

export function computeCurveFrames(curve, uStart, uEnd, uSegs, medialRefVec) {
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

export function frameAtArc(curve, s, totalLen, medialRefVec) {
  const u = clamp(s / Math.max(1e-4, totalLen), 0, 1);
  const pt = curve.getPointAt(u);
  const tangent = curve.getTangentAt(u).normalize();
  const medial = new THREE.Vector3().copy(medialRefVec).addScaledVector(tangent, -medialRefVec.dot(tangent));
  if (medial.lengthSq() < 1e-5) medial.set(1, 0, 0);
  medial.normalize();
  const anterior = new THREE.Vector3().crossVectors(tangent, medial).normalize();
  return { s, u, pt, tangent, medial, anterior };
}

export function computeCurveFramesArc(curve, sStart, sEnd, totalLen, uSegs, medialRefVec) {
  const frames = [];
  for (let i = 0; i <= uSegs; i++) {
    const frac = uSegs === 0 ? 0 : i / uSegs;
    const s = sStart + (sEnd - sStart) * frac;
    frames.push(frameAtArc(curve, s, totalLen, medialRefVec));
  }
  return frames;
}

export function updateTubeFromCurve(mesh, curve, uSegs, radSegs, radiusFn, medialRef = WORLD_REF_X) {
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

export function updateTubeFromArcRange(mesh, curve, sStart, sEnd, totalLen, uSegs, radSegs, radiusFn, medialRef = WORLD_REF_X) {
  const posAttr = mesh.geometry.attributes.position;
  const frames = computeCurveFramesArc(curve, sStart, sEnd, totalLen, uSegs, medialRef);
  for (let i = 0; i <= uSegs; i++) {
    const f = frames[i];
    const frac = uSegs === 0 ? 0 : i / uSegs;
    const { rx, rz, offsetMed = 0, offsetAnt = 0 } = radiusFn(frac, f);
    for (let j = 0; j < radSegs; j++) {
      const ang = (j / radSegs) * Math.PI * 2;
      const cm = Math.cos(ang) * rx + offsetMed;
      const ca = Math.sin(ang) * rz + offsetAnt;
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

export function updateSingleStrandInMerged(bundle, strandIdx, p0, p1, p2, radius) {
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

export function sampleCycleKeyframes(keyframes, phase01, fields) {
  const p = ((phase01 % 1) + 1) % 1;
  let k0 = keyframes[0];
  let k1 = keyframes[keyframes.length - 1];
  for (let i = 0; i < keyframes.length - 1; i++) {
    if (p >= keyframes[i].t && p <= keyframes[i + 1].t) {
      k0 = keyframes[i];
      k1 = keyframes[i + 1];
      break;
    }
  }
  const span = Math.max(1e-5, k1.t - k0.t);
  const localT = clamp((p - k0.t) / span, 0, 1);
  const smooth = localT * localT * (3 - 2 * localT);
  const out = {};
  for (const f of fields) {
    out[f] = lerp(k0[f] ?? 0, k1[f] ?? 0, smooth);
  }
  return out;
}
