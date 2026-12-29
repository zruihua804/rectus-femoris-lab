/**
 * core/pathologyViz.js
 * Shared Dual-Mode 3D Pathology & MRI-STIR Visualization Engine (Option D)
 * Replaces ALL floating red TorusGeometry injury rings across all four lower-limb modules with:
 *   1. Authentic Anatomy Pathology mode: feathery edema, dark crimson focal cleft/hematoma,
 *      frayed collagen/muscle tufts, slackened wavy tendon ("loss of tension"), crescentic
 *      intermuscular/cleft effusions, fusiform tendinopathy thickening, subchondral hyperemia,
 *      and soft posterior inguinal wall bulging.
 *   2. MRI T2/STIR Signal mode: fat-suppressed cyan-white hyperintensity gradients paired with
 *      a sleek oblique/axial MRI scan slice reference plane cutting through the lesion epicenter.
 *   3. Shared UI toggle bar (`renderInjuryVizBarHtml` / `bindInjuryVizBarEvents`) + callout payload.
 */
import * as THREE from 'three';
import { clamp, createGridBufferGeometry, updateTubeFromCurve } from './math.js';

function makeSliceBorderGeometry(w = 1.05, h = 1.05) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const pts = [
    -hw, -hh, 0,  hw, -hh, 0,
     hw, -hh, 0,  hw,  hh, 0,
     hw,  hh, 0, -hw,  hh, 0,
    -hw,  hh, 0, -hw, -hh, 0,
    // subtle corner tick crosshairs for diagnostic scan feel
    -hw - 0.06, 0, 0, -hw + 0.06, 0, 0,
     hw - 0.06, 0, 0,  hw + 0.06, 0, 0,
     0, -hh - 0.06, 0, 0, -hh + 0.06, 0,
     0,  hh - 0.06, 0, 0,  hh + 0.06, 0,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return geo;
}

export function buildPathologyRig(mats) {
  const group = new THREE.Group();
  group.visible = false;

  const edemaMatA = mats.pathEdemaAnatomy.clone();
  const edemaMatM = mats.pathEdemaStir.clone();
  const tearMatA = mats.pathTearAnatomy.clone();
  const tearMatM = mats.pathTearStir.clone();
  const fluidMatA = mats.pathFluidAnatomy.clone();
  const fluidMatM = mats.pathFluidStir.clone();
  const tendMatA = mats.pathTendinopathyAnatomy.clone();
  const tendMatM = mats.pathTendinopathyStir.clone();
  const bmeMatA = mats.pathBmeAnatomy.clone();
  const bmeMatM = mats.pathBmeStir.clone();

  // 1. Feathery edema sleeve/patch along injured muscle/MTJ
  const edemaCloudMesh = new THREE.Mesh(createGridBufferGeometry(20, 14, true), edemaMatA);
  edemaCloudMesh.renderOrder = 4;

  // 2. Organic partial-tear cleft / focal hematoma cavity
  const tearCleftMesh = new THREE.Mesh(createGridBufferGeometry(16, 12, true), tearMatA);
  tearCleftMesh.renderOrder = 5;

  // 3. Frayed irregular muscle/collagen fiber tufts along partial tears & avulsion stumps
  const frayedTufts = [];
  const tuftGeo = new THREE.ConeGeometry(0.022, 0.16, 6);
  for (let i = 0; i < 6; i++) {
    const t = new THREE.Mesh(tuftGeo, tearMatA);
    t.renderOrder = 6;
    frayedTufts.push(t);
  }

  // 4. Sinusoidal slackened wavy tendon cord ("loss of tendon tension" sign)
  const wavyTendonMesh = new THREE.Mesh(createGridBufferGeometry(24, 10, true), tendMatA);
  wavyTendonMesh.renderOrder = 6;

  // 5. Thin crescentic fluid sheet (degloving, myofascial, Tennis Leg GS interface, cleft signs, bursa)
  const fluidCrescentMesh = new THREE.Mesh(createGridBufferGeometry(18, 12, true), fluidMatA);
  fluidCrescentMesh.renderOrder = 5;

  // 6. Fusiform degenerative thickening sheath (chronic tendinopathy — NEVER a tear!)
  const thickenedTendonMesh = new THREE.Mesh(createGridBufferGeometry(18, 12, true), tendMatA);
  thickenedTendonMesh.renderOrder = 5;

  // 7. Diffuse intraosseous bone marrow edema / labral zone cloud
  const bmeBlobMesh = new THREE.Mesh(new THREE.SphereGeometry(1.0, 18, 14), bmeMatA);
  bmeBlobMesh.renderOrder = 4;

  // 8. Soft posterior inguinal wall bulge dome contour
  const wallBulgeMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.0, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    fluidMatA
  );
  wallBulgeMesh.renderOrder = 5;

  // 9. Sleek diagnostic MRI scan slice plane + border frame (visible ONLY in 'mri' mode!)
  const mriSliceGroup = new THREE.Group();
  const slicePlane = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), mats.pathMriSlicePlane.clone());
  const sliceBorder = new THREE.LineSegments(
    makeSliceBorderGeometry(1.05, 1.05),
    new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 })
  );
  mriSliceGroup.add(slicePlane, sliceBorder);
  mriSliceGroup.visible = false;

  group.add(
    edemaCloudMesh,
    tearCleftMesh,
    ...frayedTufts,
    wavyTendonMesh,
    fluidCrescentMesh,
    thickenedTendonMesh,
    bmeBlobMesh,
    wallBulgeMesh,
    mriSliceGroup
  );

  return {
    group,
    parts: {
      edemaCloudMesh,
      tearCleftMesh,
      frayedTufts,
      wavyTendonMesh,
      fluidCrescentMesh,
      thickenedTendonMesh,
      bmeBlobMesh,
      wallBulgeMesh,
      mriSliceGroup,
    },
    materials: {
      edemaMatA,
      edemaMatM,
      tearMatA,
      tearMatM,
      fluidMatA,
      fluidMatM,
      tendMatA,
      tendMatM,
      bmeMatA,
      bmeMatM,
    },
  };
}

function buildWavyCurve(baseCurve, waveAmp, waveFreq, sideAxis, normAxis, samples = 24) {
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const p = baseCurve.getPointAt(u);
    const env = Math.sin(u * Math.PI);
    const w = Math.sin(u * Math.PI * waveFreq) * waveAmp * env;
    const n = Math.cos(u * Math.PI * (waveFreq * 0.7)) * waveAmp * 0.35 * env;
    p.addScaledVector(sideAxis, w).addScaledVector(normAxis, n);
    pts.push(p);
  }
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
}

function safeNorm(v, fallback) {
  if (!v || v.lengthSq() < 1e-8) return fallback.clone();
  return v.clone().normalize();
}

/**
 * Updates the shared pathology rig from a declarative spec, returning projected callout info.
 * When `spec` is null/undefined, hides all meshes cleanly and returns null.
 */
export function updatePathologyRig(pathRig, spec) {
  const { group, parts, materials } = pathRig;
  if (!spec) {
    group.visible = false;
    parts.mriSliceGroup.visible = false;
    return null;
  }

  group.visible = true;
  const isMri = spec.vizMode === 'mri';
  const grade = clamp(Math.round(Number(spec.grade) || 2), 1, 4);
  const kind = spec.kind || 'mtjTear';
  const gScale = grade === 1 ? 0.68 : grade === 2 ? 0.90 : grade === 3 ? 1.12 : 1.28;
  const animT = spec.animTimeSec || 0;
  const pulse = 0.94 + 0.06 * Math.sin(animT * 3.0);

  // Swap materials cleanly between Anatomy Pathology vs MRI STIR mode
  parts.edemaCloudMesh.material = isMri ? materials.edemaMatM : materials.edemaMatA;
  parts.tearCleftMesh.material = isMri ? materials.tearMatM : materials.tearMatA;
  parts.frayedTufts.forEach((t) => { t.material = isMri ? materials.tearMatM : materials.tearMatA; });
  parts.wavyTendonMesh.material = isMri ? materials.tendMatM : materials.tendMatA;
  parts.fluidCrescentMesh.material = isMri ? materials.fluidMatM : materials.fluidMatA;
  parts.thickenedTendonMesh.material = isMri ? materials.tendMatM : materials.tendMatA;
  parts.bmeBlobMesh.material = isMri ? materials.bmeMatM : materials.bmeMatA;
  parts.wallBulgeMesh.material = isMri ? materials.fluidMatM : materials.fluidMatA;

  // Hide all sub-parts before enabling only the relevant pathology primitives
  parts.edemaCloudMesh.visible = false;
  parts.tearCleftMesh.visible = false;
  parts.frayedTufts.forEach((t) => { t.visible = false; });
  parts.wavyTendonMesh.visible = false;
  parts.fluidCrescentMesh.visible = false;
  parts.thickenedTendonMesh.visible = false;
  parts.bmeBlobMesh.visible = false;
  parts.wallBulgeMesh.visible = false;

  const med = safeNorm(spec.axisMed, new THREE.Vector3(1, 0, 0));
  const ant = safeNorm(spec.axisAnt, new THREE.Vector3(0, 0, 1));
  const rxBase = spec.radius?.rx ?? 0.11;
  const rzBase = spec.radius?.rz ?? 0.09;

  // Primary curve & epicenter
  const curve = spec.curve || null;
  const epicenter = spec.center
    ? spec.center.clone()
    : curve
    ? curve.getPointAt(0.5)
    : new THREE.Vector3();

  // Compute local tangent at lesion center for frayed tuft / MRI slice orientation
  let tangent = new THREE.Vector3(0, -1, 0);
  if (curve) {
    const tVec = curve.getTangentAt(0.5);
    if (tVec.lengthSq() > 1e-6) tangent = tVec.normalize();
  }

  // Helper to place frayed collagen/muscle tufts around a point or split stump face
  const placeTufts = (originA, dirA, originB, dirB, spreadScale = 1.0, lenScale = 1.0) => {
    parts.frayedTufts.forEach((tuft, idx) => {
      const useB = originB && idx >= 3;
      const localI = originB ? (idx % 3) - 1 : idx - 2.5;
      const offM = localI * 0.036 * spreadScale;
      const offA = (idx % 2 === 0 ? 1 : -1) * 0.018 * spreadScale;
      const orig = (useB ? originB : originA).clone().addScaledVector(med, offM).addScaledVector(ant, offA);
      const dir = safeNorm(useB ? dirB : dirA, tangent);
      tuft.visible = true;
      tuft.position.copy(orig).addScaledVector(dir, 0.065 * lenScale);
      tuft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      tuft.scale.set(0.9 + (idx % 2) * 0.25, clamp(lenScale, 0.45, 1.45), 0.9);
    });
  };

  if (kind === 'edema' && curve) {
    parts.edemaCloudMesh.visible = true;
    updateTubeFromCurve(
      parts.edemaCloudMesh,
      curve,
      20,
      14,
      (u) => {
        const e = Math.sin(u * Math.PI);
        return { rx: rxBase * (0.72 + 0.52 * e) * gScale * pulse, rz: rzBase * (0.72 + 0.48 * e) * gScale * pulse };
      },
      med
    );
  } else if (kind === 'mtjTear' && curve) {
    // Feathery surrounding edema + focal irregular tear cleft/hematoma (G2+) + frayed fibers (G3+)
    parts.edemaCloudMesh.visible = true;
    updateTubeFromCurve(
      parts.edemaCloudMesh,
      curve,
      20,
      14,
      (u) => {
        const e = Math.sin(u * Math.PI);
        return { rx: rxBase * (0.85 + 0.58 * e) * gScale * pulse, rz: rzBase * (0.82 + 0.52 * e) * gScale * pulse };
      },
      med
    );
    if (grade >= 2) {
      const subPts = [curve.getPointAt(0.28), curve.getPointAt(0.50), curve.getPointAt(0.72)];
      parts.tearCleftMesh.visible = true;
      updateTubeFromCurve(
        parts.tearCleftMesh,
        new THREE.CatmullRomCurve3(subPts),
        16,
        12,
        (u) => {
          const e = Math.sin(u * Math.PI);
          return { rx: rxBase * (0.34 + 0.36 * e) * gScale, rz: rzBase * (0.30 + 0.30 * e) * gScale };
        },
        med
      );
    }
    if (grade >= 3) {
      placeTufts(
        curve.getPointAt(0.42),
        tangent,
        curve.getPointAt(0.58),
        tangent.clone().negate(),
        0.95 * gScale,
        0.72 * gScale
      );
    }
  } else if (kind === 'intratendinous' && curve) {
    // Sinusoidal slackened wavy tendon ("loss of tension" sign) + split defect + feathery edema
    parts.edemaCloudMesh.visible = true;
    updateTubeFromCurve(
      parts.edemaCloudMesh,
      curve,
      20,
      14,
      (u) => {
        const e = Math.sin(u * Math.PI);
        return { rx: rxBase * (0.78 + 0.50 * e) * gScale * pulse, rz: rzBase * (0.78 + 0.48 * e) * gScale * pulse };
      },
      med
    );
    const waveAmp = 0.022 + grade * 0.011;
    const wavyCurve = buildWavyCurve(curve, waveAmp, 5.2, med, ant, 24);
    parts.wavyTendonMesh.visible = true;
    updateTubeFromCurve(
      parts.wavyTendonMesh,
      wavyCurve,
      24,
      10,
      (u) => ({
        rx: rxBase * (0.36 + 0.14 * Math.sin(u * Math.PI)),
        rz: rzBase * (0.36 + 0.14 * Math.sin(u * Math.PI)),
      }),
      med
    );
    if (grade >= 2) {
      parts.tearCleftMesh.visible = true;
      updateTubeFromCurve(
        parts.tearCleftMesh,
        new THREE.CatmullRomCurve3([curve.getPointAt(0.32), curve.getPointAt(0.50), curve.getPointAt(0.68)]),
        16,
        12,
        (u) => ({
          rx: rxBase * 0.28 * gScale * Math.sin(u * Math.PI),
          rz: rzBase * 0.42 * gScale * Math.sin(u * Math.PI),
        }),
        med
      );
    }
  } else if (kind === 'avulsion') {
    const gapC = spec.gapCenter ? spec.gapCenter.clone() : epicenter;
    const gLen = clamp(spec.gapLen ?? 0.26, 0.12, 0.52);
    const proxPt = spec.proxFace ? spec.proxFace.clone() : gapC.clone().addScaledVector(tangent, -gLen * 0.5);
    const distPt = spec.distFace ? spec.distFace.clone() : gapC.clone().addScaledVector(tangent, gLen * 0.5);
    const hemCurve = new THREE.CatmullRomCurve3([proxPt, gapC, distPt]);
    parts.tearCleftMesh.visible = true;
    updateTubeFromCurve(
      parts.tearCleftMesh,
      hemCurve,
      16,
      12,
      (u) => {
        const e = Math.sin(u * Math.PI);
        return { rx: rxBase * (0.55 + 0.55 * e) * Math.min(1.3, gScale), rz: rzBase * (0.50 + 0.48 * e) * Math.min(1.3, gScale) };
      },
      med
    );
    parts.edemaCloudMesh.visible = true;
    updateTubeFromCurve(
      parts.edemaCloudMesh,
      new THREE.CatmullRomCurve3([
        proxPt.clone().addScaledVector(tangent, -0.14),
        gapC,
        distPt.clone().addScaledVector(tangent, 0.22),
      ]),
      20,
      14,
      (u) => {
        const e = Math.sin(u * Math.PI);
        return { rx: rxBase * (0.72 + 0.65 * e) * pulse, rz: rzBase * (0.68 + 0.55 * e) * pulse };
      },
      med
    );
    placeTufts(proxPt, tangent, distPt, tangent.clone().negate(), 1.05, clamp(gLen / 0.26, 0.65, 1.3));
  } else if (kind === 'fluidCrescent' && curve) {
    // Thin curved crescentic effusion/hematoma sheet (degloving, Tennis Leg GS, cleft sign, iliopsoas bursa)
    parts.fluidCrescentMesh.visible = true;
    updateTubeFromCurve(
      parts.fluidCrescentMesh,
      curve,
      18,
      12,
      (u) => {
        const e = Math.sin(u * Math.PI);
        return {
          rx: rxBase * (0.58 + 0.62 * e) * gScale * pulse,
          rz: Math.max(0.022, rzBase * (0.28 + 0.34 * e) * Math.min(1.25, gScale)),
        };
      },
      med
    );
    if (grade >= 2) {
      parts.edemaCloudMesh.visible = true;
      updateTubeFromCurve(
        parts.edemaCloudMesh,
        curve,
        20,
        14,
        (u) => {
          const e = Math.sin(u * Math.PI);
          return { rx: rxBase * (0.75 + 0.58 * e) * gScale, rz: rzBase * (0.55 + 0.42 * e) * gScale };
        },
        med
      );
    }
    if (grade >= 3) {
      placeTufts(curve.getPointAt(0.38), tangent, curve.getPointAt(0.62), tangent.clone().negate(), 0.85, 0.68);
    }
  } else if (kind === 'myofascial' && curve) {
    parts.fluidCrescentMesh.visible = true;
    updateTubeFromCurve(
      parts.fluidCrescentMesh,
      curve,
      18,
      12,
      (u) => {
        const e = Math.sin(u * Math.PI);
        return { rx: rxBase * (0.70 + 0.55 * e) * gScale, rz: Math.max(0.018, rzBase * 0.28 * e * gScale) };
      },
      med
    );
    parts.edemaCloudMesh.visible = true;
    updateTubeFromCurve(
      parts.edemaCloudMesh,
      curve,
      20,
      14,
      (u) => {
        const e = Math.sin(u * Math.PI);
        return { rx: rxBase * (0.85 + 0.62 * e) * gScale * pulse, rz: rzBase * (0.42 + 0.32 * e) * gScale };
      },
      med
    );
  } else if (kind === 'tendinopathy' && curve) {
    // Fusiform degenerative thickening (NEVER rendered as a tear/rupture!)
    parts.thickenedTendonMesh.visible = true;
    updateTubeFromCurve(
      parts.thickenedTendonMesh,
      curve,
      18,
      12,
      (u) => {
        const e = Math.pow(Math.sin(u * Math.PI), 0.78);
        return {
          rx: rxBase * (0.72 + 0.58 * e) * Math.min(1.22, 0.78 + grade * 0.12),
          rz: rzBase * (0.72 + 0.58 * e) * Math.min(1.22, 0.78 + grade * 0.12),
        };
      },
      med
    );
    if (isMri || grade >= 3) {
      parts.edemaCloudMesh.visible = true;
      updateTubeFromCurve(
        parts.edemaCloudMesh,
        curve,
        20,
        14,
        (u) => {
          const e = Math.sin(u * Math.PI);
          return { rx: rxBase * (0.95 + 0.52 * e) * pulse, rz: rzBase * (0.95 + 0.52 * e) * pulse };
        },
        med
      );
    }
  } else if (kind === 'boneMarrowEdema') {
    parts.bmeBlobMesh.visible = true;
    parts.bmeBlobMesh.position.copy(epicenter);
    parts.bmeBlobMesh.scale.set(
      rxBase * (0.85 + grade * 0.14) * pulse,
      rzBase * (0.85 + grade * 0.14) * pulse,
      rxBase * 0.72 * pulse
    );
    if (curve) {
      // Optional secondary/inferior cleft fluid line for pubic symphysis
      parts.fluidCrescentMesh.visible = true;
      updateTubeFromCurve(
        parts.fluidCrescentMesh,
        curve,
        18,
        12,
        (u) => ({ rx: 0.032 * Math.sin(u * Math.PI) * gScale, rz: 0.022 * Math.sin(u * Math.PI) }),
        med
      );
    }
  } else if (kind === 'wallBulge') {
    parts.wallBulgeMesh.visible = true;
    parts.wallBulgeMesh.position.copy(epicenter);
    parts.wallBulgeMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ant);
    parts.wallBulgeMesh.scale.set(
      rxBase * (0.85 + grade * 0.12) * pulse,
      rzBase * (0.65 + grade * 0.22) * pulse,
      rxBase * 0.62 * pulse
    );
    if (curve) {
      parts.edemaCloudMesh.visible = true;
      updateTubeFromCurve(
        parts.edemaCloudMesh,
        curve,
        20,
        14,
        (u) => ({ rx: 0.055 * Math.sin(u * Math.PI), rz: 0.042 * Math.sin(u * Math.PI) }),
        med
      );
    }
  }

  // Diagnostic MRI scan slice plane (ONLY visible in MRI STIR mode!)
  parts.mriSliceGroup.visible = isMri;
  if (isMri) {
    const sliceN = safeNorm(spec.sliceNormal || tangent, new THREE.Vector3(0, 1, 0));
    parts.mriSliceGroup.position.copy(epicenter);
    parts.mriSliceGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), sliceN);
    const sSize = clamp(Math.max(rxBase, rzBase) * 4.4, 0.78, 1.45);
    parts.mriSliceGroup.scale.setScalar(sSize);
  }

  if (!spec.callout) return null;
  return {
    visible: true,
    worldPos: epicenter.clone(),
    modeTag: isMri ? (spec.callout.mriTagZh || 'MRI STIR 高信号') : (spec.callout.pathologyTagZh || '解剖病理示意'),
    title: spec.callout.title || '',
    sub: spec.callout.sub || '',
    accent: isMri ? '#38bdf8' : kind === 'tendinopathy' ? '#f59e0b' : kind === 'edema' ? '#f472b6' : '#f43f5e',
    isMri,
  };
}

export function renderInjuryVizBarHtml(viewer) {
  const mode = viewer?.state?.injuryVizMode || 'anatomy';
  const showCallout = viewer?.state?.showInjuryCallout !== false;
  return `
    <div class="sec-card inj-viz-card">
      <div class="sec-title" style="margin-bottom:5px;">
        <span>损伤视觉模式</span>
        <span style="font-size:10px;color:var(--text-muted);font-weight:500;">解剖病理 ⇄ MRI STIR</span>
      </div>
      <div class="seg-tabs" style="margin-bottom:6px;">
        <button class="seg-btn ${mode === 'anatomy' ? 'active' : ''}" data-inj-viz-mode="anatomy">解剖病理态</button>
        <button class="seg-btn ${mode === 'mri' ? 'active' : ''}" data-inj-viz-mode="mri">MRI STIR 信号态</button>
      </div>
      <label class="layer-toggle" style="margin-bottom:4px;">
        <input type="checkbox" data-inj-callout-toggle="1" ${showCallout ? 'checked' : ''} />
        <span>显示 3D 医学引线标注</span>
      </label>
      <div class="inj-viz-legend">
        ${mode === 'mri'
          ? 'STIR 压脂逻辑：青白高信号水肿/积液/血肿 · 蓝色参考扫描切面'
          : '病理形态：羽毛状水肿 · 暗红裂隙与血肿 · 毛糙残端 · 界面积液 · 梭形增粗'}
      </div>
    </div>
  `;
}

export function bindInjuryVizBarEvents(panelEl, viewer, onAfterChange) {
  panelEl.querySelectorAll('[data-inj-viz-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      viewer.setInjuryVizMode(btn.dataset.injVizMode);
      if (onAfterChange) onAfterChange();
    });
  });
  panelEl.querySelectorAll('[data-inj-callout-toggle]').forEach((chk) => {
    chk.addEventListener('change', (e) => {
      viewer.setShowInjuryCallout(e.target.checked);
    });
  });
}
