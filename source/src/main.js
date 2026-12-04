/**
 * main.js
 * Application controller for Rectus Femoris 3D Lab.
 * Connects the Three.js WebGL viewer (Orbit + Panning + per-structure hide/opacity),
 * biarticular biomechanics solver, 4-grade injury stratification,
 * ACL 3-layer Tendon Stripper animation, movement speed & injury mechanism analysis,
 * and synchronized 2D SVGs.
 */
import './style.css';
import {
  ACL_RFT_MODULE,
  ANATOMY_INFO,
  BAMIC_MATRIX,
  GRADE_DEFINITIONS,
  INJURY_PATTERNS,
  MOVEMENT_DEMOS,
  REFERENCES,
} from './clinicalData.js';
import {
  ASPETAR_PATHWAY_META,
  ASPETAR_SIX_PHASES,
  ASPETAR_STRENGTH_PROGRESSIONS,
  ASPETAR_STRENGTH_STREAMS,
  REHAB_EXERCISE_ORDER,
  REHAB_EXERCISES,
} from './rehabData.js';
import {
  NEUTRAL_POSE,
  QUICK_BIOMECH_PRESETS,
  evaluateMovementAt,
  evaluateRehabExerciseAt,
  solveBiomechanics,
} from './biomechanics.js';
import {
  renderAxialCrossSectionSvg,
  renderBiomechanicsCurveSvg,
  renderRehabCurveSvg,
  renderRtsComparisonSvg,
  renderRtsTimelineSvg,
} from './crossSectionSvg.js';
import { RectusFemorisViewer, VISUAL_PRESETS } from './scene.js';

const LAYER_CONFIGS = [
  { key: 'bones', label: '骨盆/股骨/髌/胫骨', color: '#eae1cf' },
  { key: 'directHead', label: '近端直头 (AIIS)', color: '#f4efe2' },
  { key: 'reflectedHead', label: '近端反折头 (髋臼上缘)', color: '#fde68a' },
  { key: 'proximalAnteriorAponeurosis', label: '近端前方腱膜', color: '#e2e8f0' },
  { key: 'centralTendon', label: '肌内中央腱', color: '#f59e0b' },
  { key: 'outerUnipennate', label: '外层单羽状肌袖', color: '#c8434a' },
  { key: 'innerBipennate', label: '内层双羽状/放射核', color: '#f472b6' },
  { key: 'posteriorUAponeurosis', label: '远端后方 U 形腱膜', color: '#bae6fd' },
  { key: 'distalRFTendon', label: '远端股直肌腱 / 髌腱', color: '#f8fafc' },
  { key: 'deepQuadLayers', label: '深层股四头肌腱与髌上囊', color: '#a78bfa' },
  { key: 'synergists', label: '协同肌群 (髂腰/股三/腘)', color: '#10b981' },
  { key: 'energyFlow', label: '双关节能量传递矢量', color: '#38bdf8' },
  { key: 'axialRing', label: '3D 横断面指示环', color: '#7dd3fc' },
];

const appState = {
  activeMode: 'anatomy', // 'anatomy' | 'biomech' | 'injury' | 'rehab' | 'acl'
  sidebarHidden: false,
  visualPreset: 'xrayCentralTendon',
  biomechSubMode: 'free', // 'free' | 'movement'
  pose: { ...NEUTRAL_POSE },
  activeMovementId: 'kicking',
  movementPhase: 0.36,
  isPlaying: true,
  playbackSpeed: 0.4, // Calm educational default speed
  activeInjuryId: 'centralMtj',
  injuryGrade: 2,
  injurySubTab: 'imaging', // 'imaging' | 'diagnosis' | 'treatment' | 'rehab'
  showBamicPanel: false,
  showRtsOverview: false,
  rehabPhaseId: 'accumulation',
  rehabStreamId: 'kneeExtHipExtended',
  rehabExerciseId: 'reverseNordic',
  rehabProgress: 0.42,
  rehabPlaying: true,
  rehabSpeed: 0.4,
  rehabShowBodyGuide: true,
  rehabParamVal: 0,
  rehabCameraFocus: 'full', // 'full' | 'rfClose'
  aclStepId: 'step1_layers',
  aclProgress: 0.12,
  aclPlaying: false,
  aclLayerSpread: 0.45,
  aclKneeDeg: 80,
  axialLevel: 0.45,
  selectedInspectId: null,
  lightTheme: false,
  mobileExpanded: false,
  currentBio: solveBiomechanics(NEUTRAL_POSE),
};

// DOM References
const canvasEl = document.getElementById('scene-canvas');
const workspaceEl = document.querySelector('.workspace');
const panelContentEl = document.getElementById('panel-content');
const miniTelemetryEl = document.getElementById('mini-telemetry');
const playbackBarEl = document.getElementById('playback-bar');
const timelineSliderEl = document.getElementById('timeline-slider');
const btnPlayPauseEl = document.getElementById('btn-play-pause');
const btnSpeedEl = document.getElementById('btn-speed');
const inspectCardEl = document.getElementById('inspect-card');
const panelRightEl = document.getElementById('panel-right');
const mobileSheetTitleEl = document.getElementById('mobile-sheet-title');
const btnSheetToggleEl = document.getElementById('btn-sheet-toggle');
const btnRestoreHiddenEl = document.getElementById('btn-restore-hidden');
const btnToggleSidebarEl = document.getElementById('btn-toggle-sidebar');
const btnFloatingSidebarOpenEl = document.getElementById('btn-floating-sidebar-open');

// Initialize Three.js Viewer
const viewer = new RectusFemorisViewer(canvasEl, {
  onSelectAnatomy: (anatomyId) => showAnatomyInspectCard(anatomyId),
});

const ro = new ResizeObserver(() => viewer.resize());
ro.observe(document.getElementById('viewport-stage'));

// ============================================================================
// Closed-Chain Movement Posture Helper & Danger Intensity
// ============================================================================

function computePoseExtraForMovement(movementId, ev) {
  if (movementId === 'squat') {
    // Keep tibia nearly upright over planted foot; lean trunk/pelvis forward proportionally
    return {
      bodyLeanDeg: ev.pose.kneeFlexDeg * 0.62,
      verticalLift: -Math.sin(ev.pose.kneeFlexDeg * 0.55 * (Math.PI / 180)) * 1.1,
    };
  }
  if (movementId === 'jump') {
    const p = ev.phase;
    // Slight flight lift during p in [0.44, 0.72]
    const flight = p >= 0.42 && p <= 0.72 ? Math.sin(((p - 0.42) / 0.30) * Math.PI) * 0.85 : 0;
    const squatDrop = ev.pose.kneeFlexDeg > 25 ? -Math.sin((ev.pose.kneeFlexDeg - 25) * 0.008) * 0.65 : 0;
    return {
      bodyLeanDeg: ev.pose.kneeFlexDeg * 0.45,
      verticalLift: flight + squatDrop,
    };
  }
  return { bodyLeanDeg: 0, verticalLift: 0 };
}

function updateMovementDangerOverlay(movementId, phase01) {
  const mov = MOVEMENT_DEMOS.find((m) => m.id === movementId);
  if (!mov || !mov.injuryMechanism) {
    viewer.setMovementDanger(0, null);
    return;
  }
  const { dangerRange, vulnerableZone } = mov.injuryMechanism;
  if (phase01 >= dangerRange[0] && phase01 <= dangerRange[1]) {
    const span = Math.max(0.01, dangerRange[1] - dangerRange[0]);
    const local = (phase01 - dangerRange[0]) / span;
    const intensity = Math.sin(local * Math.PI) * 0.85 + 0.15;
    viewer.setMovementDanger(intensity, vulnerableZone);
  } else {
    viewer.setMovementDanger(0, null);
  }
}

// ============================================================================
// Mode Transitions & State Sync
// ============================================================================

function setSidebarHidden(hidden) {
  appState.sidebarHidden = Boolean(hidden);
  workspaceEl?.classList.toggle('sidebar-hidden', appState.sidebarHidden);
  if (btnToggleSidebarEl) {
    btnToggleSidebarEl.textContent = appState.sidebarHidden ? '展开边栏 ⇤' : '收起边栏 ⇥';
    btnToggleSidebarEl.setAttribute('aria-expanded', String(!appState.sidebarHidden));
    btnToggleSidebarEl.classList.toggle('active', appState.sidebarHidden);
  }
  btnFloatingSidebarOpenEl?.classList.toggle('hidden', !appState.sidebarHidden);
  viewer.resize();
  setTimeout(() => viewer.resize(), 250);
}

function applyRehabPose() {
  const ev = evaluateRehabExerciseAt(appState.rehabExerciseId, appState.rehabProgress, {
    paramVal: appState.rehabParamVal,
  });
  appState.currentBio = ev;
  viewer.updatePose(ev, ev.poseExtra);
  return ev;
}

function selectRehabExercise(exerciseId, reRender = true) {
  const ex = REHAB_EXERCISES[exerciseId] || REHAB_EXERCISES.reverseNordic;
  appState.rehabExerciseId = ex.id;
  appState.rehabStreamId = ex.streamId;
  appState.rehabParamVal = ex.contrastControl?.defaultVal ?? 0;
  appState.rehabProgress = Math.max(0.08, Math.min(0.85, ex.peakProgress * 0.85));
  appState.rehabCameraFocus = 'full';

  applyRehabPose();
  const cam = ex.cameraPreset || 'rehabFull';
  viewer.setCameraPreset(cam);
  syncCameraButtons(cam);
  syncPlaybackBarVisibility();
  updateMiniTelemetry();
  if (reRender) {
    renderRightPanel();
  } else {
    updateLiveRehabDom();
  }
}

function switchMode(mode) {
  appState.activeMode = mode;

  document.querySelectorAll('.mode-tab').forEach((btn) => {
    const active = btn.dataset.mode === mode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  viewer.setRehabPostureVisible(mode === 'rehab' && appState.rehabShowBodyGuide);

  if (mode === 'anatomy') {
    viewer.setInjuryHighlight(null);
    viewer.setAclMode(false);
    viewer.setMovementDanger(0, null);
    applyVisualPreset(appState.visualPreset);
    updatePoseFromState();
    mobileSheetTitleEl.textContent = '分层解剖控制与横断面';
  } else if (mode === 'biomech') {
    viewer.setInjuryHighlight(null);
    viewer.setAclMode(false);
    viewer.setLayerVisibility('synergists', true);
    viewer.setLayerVisibility('energyFlow', true);
    if (appState.biomechSubMode === 'movement') {
      const ev = evaluateMovementAt(appState.activeMovementId, appState.movementPhase);
      appState.currentBio = ev;
      updateMovementDangerOverlay(appState.activeMovementId, appState.movementPhase);
      viewer.updatePose(ev, computePoseExtraForMovement(appState.activeMovementId, ev));
    } else {
      viewer.setMovementDanger(0, null);
      updatePoseFromState();
    }
    mobileSheetTitleEl.textContent = '双关节力学与动作演示';
  } else if (mode === 'injury') {
    viewer.setAclMode(false);
    viewer.setMovementDanger(0, null);
    viewer.applyVisualPreset('xrayCentralTendon');
    viewer.setLayerVisibility('energyFlow', false);
    selectInjuryPattern(appState.activeInjuryId, false);
    mobileSheetTitleEl.textContent = '损伤定位 · 四级分型 · BAMIC';
  } else if (mode === 'rehab') {
    viewer.setInjuryHighlight(null);
    viewer.setAclMode(false);
    viewer.setMovementDanger(0, null);
    applyVisualPreset(appState.visualPreset);
    viewer.setLayerVisibility('energyFlow', false);
    const activeEx = REHAB_EXERCISES[appState.rehabExerciseId] || REHAB_EXERCISES.reverseNordic;
    applyRehabPose();
    const cam = appState.rehabCameraFocus === 'rfClose' ? null : (activeEx.cameraPreset || 'rehabFull');
    if (cam) {
      viewer.setCameraPreset(cam);
      syncCameraButtons(cam);
    } else {
      viewer.focusOnRectusFemoris();
    }
    mobileSheetTitleEl.textContent = '康复实验室 · Aspetar 全路径动作';
  } else if (mode === 'acl') {
    viewer.setInjuryHighlight(null);
    viewer.setMovementDanger(0, null);
    viewer.applyVisualPreset('aclSurgical');
    viewer.setLayerVisibility('energyFlow', false);
    appState.axialLevel = 0.88;
    viewer.setAxialLevel(0.88);
    selectAclStep(appState.aclStepId, false);
    mobileSheetTitleEl.textContent = 'ACL 取腱分层与取腱器动画';
  }

  syncPlaybackBarVisibility();
  syncHiddenBadge();
  renderRightPanel();
  updateMiniTelemetry();
}

function applyVisualPreset(presetKey) {
  appState.visualPreset = presetKey;
  viewer.applyVisualPreset(presetKey);
  document.querySelectorAll('[data-vpreset]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.vpreset === presetKey);
  });
  syncHiddenBadge();
}

function selectInjuryPattern(injuryId, reRender = true, overrideGrade = null) {
  appState.activeInjuryId = injuryId;
  const inj = INJURY_PATTERNS.find((p) => p.id === injuryId) || INJURY_PATTERNS[0];
  appState.injuryGrade = overrideGrade || inj.defaultGrade || 2;
  appState.axialLevel = inj.defaultSectionLevel;
  viewer.setAxialLevel(inj.defaultSectionLevel);
  viewer.setInjuryHighlight(inj.id, appState.injuryGrade);

  const pose = inj.id === 'distalTendon'
    ? { ...NEUTRAL_POSE, hipFlexDeg: 10, kneeFlexDeg: 35 }
    : { ...NEUTRAL_POSE, hipFlexDeg: 5, kneeFlexDeg: 12 };
  appState.pose = pose;
  appState.currentBio = solveBiomechanics(pose);
  viewer.updatePose(appState.currentBio);
  viewer.setCameraPreset(inj.cameraPreset);
  syncCameraButtons(inj.cameraPreset);

  if (reRender) {
    renderRightPanel();
    updateMiniTelemetry();
  }
}

function selectAclStep(stepId, reRender = true) {
  appState.aclStepId = stepId;
  appState.aclPlaying = false;
  const step = ACL_RFT_MODULE.steps.find((s) => s.id === stepId) || ACL_RFT_MODULE.steps[0];
  appState.aclProgress = step.progress;
  appState.aclKneeDeg = step.recommendedKneeDeg;
  const pose = {
    ...NEUTRAL_POSE,
    hipFlexDeg: step.recommendedHipDeg,
    kneeFlexDeg: step.recommendedKneeDeg,
  };
  appState.pose = pose;
  appState.currentBio = solveBiomechanics(pose);
  viewer.setAclMode(true, appState.aclProgress, appState.aclLayerSpread);
  viewer.updatePose(appState.currentBio);
  viewer.setCameraPreset(step.cameraPreset);
  syncCameraButtons(step.cameraPreset);

  if (reRender) {
    renderRightPanel();
    updateMiniTelemetry();
  }
}

function updatePoseFromState() {
  appState.currentBio = solveBiomechanics(appState.pose);
  viewer.updatePose(appState.currentBio);
  updateMiniTelemetry();
  updateLiveBiomechDom();
}

function syncCameraButtons(camName) {
  document.querySelectorAll('.cam-chip').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.cam === camName);
  });
}

function syncPlaybackBarVisibility() {
  const isMovPlay = appState.activeMode === 'biomech' && appState.biomechSubMode === 'movement';
  const isRehabPlay = appState.activeMode === 'rehab';
  const showPlay = isMovPlay || isRehabPlay;
  const activePlaying = isRehabPlay ? appState.rehabPlaying : appState.isPlaying;
  const activeSpeed = isRehabPlay ? appState.rehabSpeed : appState.playbackSpeed;
  const activeProgress = isRehabPlay ? appState.rehabProgress : appState.movementPhase;

  playbackBarEl.classList.toggle('hidden', !showPlay);
  if (showPlay) timelineSliderEl.value = String(Math.round(activeProgress * 1000));
  btnPlayPauseEl.textContent = activePlaying ? '⏸' : '▶';
  btnSpeedEl.textContent = `${activeSpeed.toFixed(2).replace(/0$/, '')}x`;
  miniTelemetryEl.classList.toggle('above-playback', showPlay);
  btnFloatingSidebarOpenEl?.classList.toggle('above-playback', showPlay);
}

function syncHiddenBadge() {
  const hiddenIds = viewer.getHiddenStructureIds();
  if (hiddenIds.length > 0) {
    btnRestoreHiddenEl.classList.remove('hidden');
    btnRestoreHiddenEl.textContent = `恢复显示 (${hiddenIds.length})`;
  } else {
    btnRestoreHiddenEl.classList.add('hidden');
  }
}

// ============================================================================
// Anatomy Click-to-Inspect Card (with Hide / Isolate / Opacity Controls)
// ============================================================================

function showAnatomyInspectCard(anatomyId) {
  const info = ANATOMY_INFO[anatomyId];
  if (!info) return;
  appState.selectedInspectId = anatomyId;

  document.getElementById('inspect-cat').textContent = info.category;
  document.getElementById('inspect-title').textContent = info.titleZh;
  document.getElementById('inspect-en').textContent = info.titleEn;

  syncInspectControlsDom();

  const refButtons = (info.refs || [])
    .map((rk) => {
      const r = REFERENCES[rk];
      if (!r) return '';
      return `<button class="ref-chip" data-open-ref="${r.id}">${r.authors.split(',')[0].split(' ')[0]} ${r.year}</button>`;
    })
    .join('');

  document.getElementById('inspect-body').innerHTML = `
    <p><strong>起止附着：</strong>${info.attachment}</p>
    <p><strong>构筑特征：</strong>${info.architecture}</p>
    <p><strong>生物力学角色：</strong>${info.biomechanicalRole}</p>
    <p><strong>临床相关性：</strong>${info.clinicalRelevance}</p>
    <p><strong>影像判读要点：</strong>${info.imagingNote}</p>
    ${refButtons ? `<div class="ref-chips">${refButtons}</div>` : ''}
  `;
  inspectCardEl.classList.remove('hidden');
}

function syncInspectControlsDom() {
  if (!appState.selectedInspectId) return;
  const st = viewer.getStructureState(appState.selectedInspectId);
  const toggleBtn = document.getElementById('btn-inspect-toggle');
  const opSlider = document.getElementById('sl-inspect-opacity');
  const opVal = document.getElementById('val-inspect-opacity');
  toggleBtn.textContent = st.visible ? '隐藏此结构' : '显示此结构';
  toggleBtn.classList.toggle('active', !st.visible);
  const pct = Math.round(st.opacity * 100);
  opSlider.value = String(pct);
  opVal.textContent = `${pct}%`;
}

document.getElementById('inspect-close').addEventListener('click', () => {
  inspectCardEl.classList.add('hidden');
  appState.selectedInspectId = null;
  viewer.setSelectedStructure(null);
});

document.getElementById('btn-inspect-toggle').addEventListener('click', () => {
  if (!appState.selectedInspectId) return;
  const st = viewer.getStructureState(appState.selectedInspectId);
  viewer.setStructureVisible(appState.selectedInspectId, !st.visible, true);
  syncInspectControlsDom();
  syncHiddenBadge();
  if (appState.activeMode === 'anatomy') renderRightPanel();
  else if (appState.activeMode === 'rehab') updateRehabLayerControlsDom();
});

document.getElementById('btn-inspect-isolate').addEventListener('click', () => {
  if (!appState.selectedInspectId) return;
  viewer.isolateStructure(appState.selectedInspectId);
  syncInspectControlsDom();
  syncHiddenBadge();
  if (appState.activeMode === 'anatomy') renderRightPanel();
  else if (appState.activeMode === 'rehab') updateRehabLayerControlsDom();
});

document.getElementById('btn-inspect-restore').addEventListener('click', () => {
  viewer.restoreAllStructures(appState.visualPreset || 'xrayCentralTendon');
  if (appState.activeMode === 'rehab') viewer.setLayerVisibility('energyFlow', false);
  syncInspectControlsDom();
  syncHiddenBadge();
  if (appState.activeMode === 'anatomy') renderRightPanel();
  else if (appState.activeMode === 'rehab') updateRehabLayerControlsDom();
});

document.getElementById('sl-inspect-opacity').addEventListener('input', (e) => {
  if (!appState.selectedInspectId) return;
  const op = Number(e.target.value) / 100;
  viewer.setStructureOpacity(appState.selectedInspectId, op, true);
  document.getElementById('val-inspect-opacity').textContent = `${e.target.value}%`;
  const toggleBtn = document.getElementById('btn-inspect-toggle');
  toggleBtn.textContent = op > 0.02 ? '隐藏此结构' : '显示此结构';
  syncHiddenBadge();
  if (appState.activeMode === 'rehab') updateRehabLayerControlsDom();
});

// ============================================================================
// Mini Telemetry HUD
// ============================================================================

function updateMiniTelemetry() {
  const bio = appState.currentBio;
  const reg = bio.lengthTrend.fiberRegime;
  const deltaSign = bio.lengthTrend.mtuDeltaPct > 0 ? '+' : '';
  const et = bio.energyTransfer;
  const etBadge = et.lombardParadoxActive
    ? '<span class="mt-pill tone-emerald">伦巴第悖论激活</span>'
    : '';

  miniTelemetryEl.innerHTML = `
    <div class="mt-row">
      <span>髋 / 膝 / 骨盆</span>
      <span class="mt-val">${bio.pose.hipFlexDeg}° / ${bio.pose.kneeFlexDeg}° / ${bio.pose.pelvicTiltDeg}°</span>
    </div>
    <div class="mt-row">
      <span>股直肌 MTU 长度 Δ</span>
      <span class="mt-val">${deltaSign}${bio.lengthTrend.mtuDeltaPct}% (${bio.lengthTrend.mtuDeltaMm}mm)</span>
    </div>
    <div class="mt-row">
      <span class="mt-pill tone-${reg.tone}">${reg.labelZh}</span>
      ${etBadge}
    </div>
    <div class="mt-row">
      <span style="color:var(--text-muted);font-size:10.5px;">${et.labelZh}</span>
    </div>
  `;
}

// ============================================================================
// Right Panel Rendering (4 Primary Modes)
// ============================================================================

function renderRightPanel() {
  if (appState.activeMode === 'anatomy') {
    panelContentEl.innerHTML = renderAnatomyPanelHtml();
    bindAnatomyPanelEvents();
  } else if (appState.activeMode === 'biomech') {
    panelContentEl.innerHTML = renderBiomechPanelHtml();
    bindBiomechPanelEvents();
    updateLiveBiomechDom();
  } else if (appState.activeMode === 'injury') {
    panelContentEl.innerHTML = renderInjuryPanelHtml();
    bindInjuryPanelEvents();
  } else if (appState.activeMode === 'rehab') {
    panelContentEl.innerHTML = renderRehabPanelHtml();
    bindRehabPanelEvents();
    updateLiveRehabDom();
    updateRehabLayerControlsDom();
  } else if (appState.activeMode === 'acl') {
    panelContentEl.innerHTML = renderAclPanelHtml();
    bindAclPanelEvents();
  }
}

// ----------------------------------------------------------------------------
// 1. Anatomy & Layers Panel
// ----------------------------------------------------------------------------

function renderAnatomyPanelHtml() {
  const presetBtns = Object.entries(VISUAL_PRESETS)
    .map(
      ([k, p]) =>
        `<button class="choice-btn ${appState.visualPreset === k ? 'active' : ''}" data-panel-vpreset="${k}">${p.labelZh}</button>`
    )
    .join('');

  const layerChecks = LAYER_CONFIGS.map((cfg) => {
    const checked = viewer.state.layers[cfg.key] ? 'checked' : '';
    return `
      <label class="layer-toggle">
        <input type="checkbox" data-layer-key="${cfg.key}" ${checked} />
        <span class="swatch" style="background:${cfg.color}"></span>
        <span>${cfg.label}</span>
      </label>
    `;
  }).join('');

  return `
    <div class="sec-card">
      <div class="sec-title">快速解剖观察模式 <span style="font-size:11px;color:var(--text-muted)">Hasselman 1995</span></div>
      <div class="btn-grid">${presetBtns}</div>
    </div>

    <div class="sec-card">
      <div class="sec-title">透明度与“肌中肌”剥离调节</div>
      <div class="slider-row">
        <div class="slider-label">
          <span>外层单羽状肌腹透明度</span>
          <span class="slider-val" id="val-outer-op">${Math.round(viewer.state.outerMuscleOpacity * 100)}%</span>
        </div>
        <input id="sl-outer-op" type="range" min="0" max="100" value="${Math.round(viewer.state.outerMuscleOpacity * 100)}" />
      </div>
      <div class="slider-row">
        <div class="slider-label">
          <span>骨骼参考透明度（透视肌起点）</span>
          <span class="slider-val" id="val-bone-op">${Math.round(viewer.state.boneOpacity * 100)}%</span>
        </div>
        <input id="sl-bone-op" type="range" min="15" max="100" value="${Math.round(viewer.state.boneOpacity * 100)}" />
      </div>
      <div class="layer-list" style="margin-top:8px;">
        <label class="layer-toggle">
          <input type="checkbox" id="chk-outer-fibers" ${viewer.state.outerFibers ? 'checked' : ''} />
          <span>外层单羽状斜行肌束</span>
        </label>
        <label class="layer-toggle">
          <input type="checkbox" id="chk-inner-fibers" ${viewer.state.innerFibers ? 'checked' : ''} />
          <span>内层双羽状/放射肌束</span>
        </label>
      </div>
    </div>

    <div class="sec-card">
      <div class="sec-title">独立结构分层显隐（点击 3D 结构亦可单独隐藏/透明）</div>
      <div class="layer-list">${layerChecks}</div>
    </div>

    <div class="sec-card">
      <div class="sec-title">
        <span>同步横断面教学切片 (3D 环联动)</span>
        <span class="slider-val" id="val-axial-lvl">${Math.round(appState.axialLevel * 100)}%</span>
      </div>
      <div class="slider-row">
        <input id="sl-axial-lvl" type="range" min="8" max="96" value="${Math.round(appState.axialLevel * 100)}" />
      </div>
      <div id="axial-svg-host">${renderAxialCrossSectionSvg(appState.axialLevel, null, false)}</div>
    </div>

    <div class="sec-card">
      <div class="sec-title">双起止与肌内构筑核心解析</div>
      <ul class="info-list">
        <li><strong>直头 (Direct Head)</strong>：起自 AIIS，延续为渐进羽化的近端前方腱膜，发出外层单羽状肌束包绕于外周。</li>
        <li><strong>反折头 (Reflected Head)</strong>：起自髋臼上缘沟槽，内旋深入成为近中段垂直贯穿的<strong>肌内中央腱</strong>，发出内层双羽状/放射状肌束。</li>
        <li><strong>远端后方 U 形腱膜</strong>：自中下段平滑融合并收集内外两层肌束，直接移行延续为连接髌骨上极的远端股直肌腱。</li>
      </ul>
      <div class="ref-chips">
        <button class="ref-chip" data-open-ref="hasselman1995">Hasselman 1995</button>
        <button class="ref-chip" data-open-ref="ryan2014">Ryan 2014</button>
        <button class="ref-chip" data-open-ref="grob2016">Grob 2016</button>
      </div>
    </div>
  `;
}

function bindAnatomyPanelEvents() {
  panelContentEl.querySelectorAll('[data-panel-vpreset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyVisualPreset(btn.dataset.panelVpreset);
      renderRightPanel();
    });
  });

  const slOuter = document.getElementById('sl-outer-op');
  slOuter?.addEventListener('input', (e) => {
    const v = Number(e.target.value) / 100;
    viewer.setOuterMuscleOpacity(v);
    document.getElementById('val-outer-op').textContent = `${e.target.value}%`;
  });

  const slBone = document.getElementById('sl-bone-op');
  slBone?.addEventListener('input', (e) => {
    const v = Number(e.target.value) / 100;
    viewer.setBoneOpacity(v);
    document.getElementById('val-bone-op').textContent = `${e.target.value}%`;
  });

  document.getElementById('chk-outer-fibers')?.addEventListener('change', (e) => {
    viewer.setFiberVisibility({ outerFibers: e.target.checked });
  });
  document.getElementById('chk-inner-fibers')?.addEventListener('change', (e) => {
    viewer.setFiberVisibility({ innerFibers: e.target.checked });
  });

  panelContentEl.querySelectorAll('[data-layer-key]').forEach((chk) => {
    chk.addEventListener('change', (e) => {
      viewer.setLayerVisibility(chk.dataset.layerKey, e.target.checked);
      syncHiddenBadge();
    });
  });

  const slAxial = document.getElementById('sl-axial-lvl');
  slAxial?.addEventListener('input', (e) => {
    const lvl = Number(e.target.value) / 100;
    appState.axialLevel = lvl;
    viewer.setAxialLevel(lvl);
    document.getElementById('val-axial-lvl').textContent = `${e.target.value}%`;
    document.getElementById('axial-svg-host').innerHTML = renderAxialCrossSectionSvg(lvl, null, false);
  });
}

// ----------------------------------------------------------------------------
// 2. Biomechanics & 5 Functional Movements Panel
// ----------------------------------------------------------------------------

function renderBiomechPanelHtml() {
  const isMov = appState.biomechSubMode === 'movement';

  const freeControlsHtml = `
    <div class="sec-card">
      <div class="sec-title">独立关节角度操控（实时观测双关节长度漂移）</div>
      <div class="slider-row">
        <div class="slider-label">
          <span>髋关节屈曲 / 后伸 (+屈 / -伸)</span>
          <span class="slider-val" id="val-hip">${appState.pose.hipFlexDeg}°</span>
        </div>
        <input id="sl-hip" type="range" min="-25" max="120" value="${appState.pose.hipFlexDeg}" />
      </div>
      <div class="slider-row">
        <div class="slider-label">
          <span>膝关节屈曲角度 (0° 伸直 → 140° 深屈)</span>
          <span class="slider-val" id="val-knee">${appState.pose.kneeFlexDeg}°</span>
        </div>
        <input id="sl-knee" type="range" min="0" max="140" value="${appState.pose.kneeFlexDeg}" />
      </div>
      <div class="slider-row">
        <div class="slider-label">
          <span>骨盆矢状倾角 (+前倾降低 AIIS / -后倾牵拉)</span>
          <span class="slider-val" id="val-tilt">${appState.pose.pelvicTiltDeg}°</span>
        </div>
        <input id="sl-tilt" type="range" min="-15" max="20" value="${appState.pose.pelvicTiltDeg}" />
      </div>
      <div class="btn-grid" style="margin-top:8px;">
        ${QUICK_BIOMECH_PRESETS.map(
          (p) => `<button class="choice-btn" data-bpreset="${p.id}" title="${p.descZh}">${p.labelZh}</button>`
        ).join('')}
      </div>
    </div>
  `;

  const activeMov = MOVEMENT_DEMOS.find((m) => m.id === appState.activeMovementId) || MOVEMENT_DEMOS[0];
  const mech = activeMov.injuryMechanism;
  const speedPresets = [0.15, 0.4, 0.7, 1.0, 1.5];

  const movementControlsHtml = `
    <div class="sec-card">
      <div class="sec-title">五大典型动作阶段演示</div>
      <div class="btn-grid">
        ${MOVEMENT_DEMOS.map(
          (m) =>
            `<button class="choice-btn ${m.id === appState.activeMovementId ? 'active' : ''}" data-mov-id="${m.id}">${m.titleZh.split(' (')[0]}</button>`
        ).join('')}
      </div>

      <div class="slider-row" style="margin-top:10px;">
        <div class="slider-label">
          <span>演示播放速度（推荐 0.4x 慢放观察细节）</span>
          <span class="slider-val" id="val-mov-speed">${appState.playbackSpeed.toFixed(2).replace(/0$/, '')}x</span>
        </div>
        <input id="sl-mov-speed" type="range" min="10" max="150" step="5" value="${Math.round(appState.playbackSpeed * 100)}" />
        <div class="speed-pills">
          ${speedPresets
            .map(
              (sp) =>
                `<button class="speed-pill ${Math.abs(appState.playbackSpeed - sp) < 0.03 ? 'active' : ''}" data-speed-pill="${sp}">${sp}x</button>`
            )
            .join('')}
          <button class="speed-pill" id="btn-freeze-danger" style="border-color:rgba(239,68,68,0.55);color:#fca5a5;margin-left:auto;">定格高危瞬间</button>
        </div>
      </div>

      <p class="sec-sub" style="margin-top:8px;margin-bottom:4px;">${activeMov.summaryZh}</p>
      <div class="callout-box emerald" style="margin-bottom:8px;">${activeMov.keyTakeawayZh}</div>
      <div id="curve-svg-host">${renderBiomechanicsCurveSvg(activeMov.id, appState.movementPhase, mech?.dangerRange)}</div>
    </div>

    ${
      mech
        ? `
    <div class="sec-card">
      <div class="sec-title">
        <span>股四头肌 / 股直肌损伤机制剖析</span>
        <span class="mt-pill ${mech.riskLevel === 'very-high' || mech.riskLevel === 'high' ? 'tone-red' : mech.riskLevel === 'moderate' ? 'tone-amber' : 'tone-emerald'}">${mech.riskBadgeZh.split(' · ')[0]}</span>
      </div>
      <div class="callout-box ${mech.riskLevel === 'very-high' || mech.riskLevel === 'high' ? 'red' : ''}" style="margin-top:0;margin-bottom:8px;">
        <strong>为什么此动作容易致伤？</strong><br/>${mech.whyInjuriousZh}
      </div>
      <p style="font-size:12px;margin-bottom:6px;"><strong>高危诱发因素：</strong>${mech.triggerConditionsZh}</p>
      <div class="inspect-btn-row">
        ${mech.linkedInjuryIds
          .map((iid) => {
            const pat = INJURY_PATTERNS.find((x) => x.id === iid);
            if (!pat) return '';
            return `<button class="ref-chip" data-jump-injury="${pat.id}">查看对应 3D 损伤：${pat.shortLabel} →</button>`;
          })
          .join('')}
      </div>
    </div>
    `
        : ''
    }

    <div class="sec-card">
      <div class="sec-title">动作分期生物力学解析 <span class="slider-val" id="val-phase-pct">${Math.round(appState.movementPhase * 100)}%</span></div>
      <div id="mov-phases-list">
        ${activeMov.phases
          .map(
            (ph, idx) => `
          <div class="phase-step-card" data-phase-range="${ph.range[0]},${ph.range[1]}" data-phase-idx="${idx}">
            <h4>${ph.nameZh}</h4>
            <p>${ph.biomechZh}</p>
          </div>
        `
          )
          .join('')}
      </div>
      <div class="ref-chips">
        ${activeMov.refs
          .map((rk) => `<button class="ref-chip" data-open-ref="${rk}">${REFERENCES[rk]?.authors.split(',')[0].split(' ')[0]} ${REFERENCES[rk]?.year}</button>`)
          .join('')}
      </div>
    </div>
  `;

  return `
    <div class="sec-card">
      <div class="seg-tabs">
        <button class="seg-btn ${!isMov ? 'active' : ''}" data-bsub="free">自由关节实验室</button>
        <button class="seg-btn ${isMov ? 'active' : ''}" data-bsub="movement">5 大动作周期演示</button>
      </div>
      ${!isMov ? '<p class="sec-sub" style="margin:0;">提示：单独屈髋缩短股直肌，单独屈膝拉长股直肌；同时屈髋屈膝时呈现准等长“肌腱传导动作”。</p>' : '<p class="sec-sub" style="margin:0;">可调慢至 0.15x–0.4x 慢放或点击「定格高危瞬间」，结合红框危险期理解为什么该瞬时易撕裂股直肌。</p>'}
    </div>

    ${isMov ? movementControlsHtml : freeControlsHtml}

    <div class="sec-card">
      <div class="sec-title">实时肌腱长度趋势、力臂与力矩潜能</div>
      <div class="metric-grid">
        <div class="metric-box">
          <div class="metric-box-label">MTU 相对长度变化</div>
          <div class="metric-box-val" id="bm-mtu-delta">0.0%</div>
          <div class="bar-track"><div class="bar-fill" id="bm-mtu-bar" style="width:50%;background:var(--emerald)"></div></div>
        </div>
        <div class="metric-box">
          <div class="metric-box-label">肌纤维主动出力潜能</div>
          <div class="metric-box-val" id="bm-force-cap">100%</div>
          <div class="bar-track"><div class="bar-fill" id="bm-force-bar" style="width:90%;background:var(--accent)"></div></div>
        </div>
        <div class="metric-box">
          <div class="metric-box-label">屈髋有效力臂 / 力矩趋势</div>
          <div class="metric-box-val" id="bm-hip-ma">4.1 cm</div>
          <div class="bar-track"><div class="bar-fill" id="bm-hip-tq-bar" style="width:70%;background:#38bdf8"></div></div>
        </div>
        <div class="metric-box">
          <div class="metric-box-label">伸膝有效力臂 / 力矩趋势</div>
          <div class="metric-box-val" id="bm-knee-ma">4.3 cm</div>
          <div class="bar-track"><div class="bar-fill" id="bm-knee-tq-bar" style="width:75%;background:#a78bfa"></div></div>
        </div>
      </div>
      <div id="bm-regime-box" class="callout-box" style="margin-top:10px;"></div>
    </div>

    <div class="sec-card">
      <div class="sec-title">双关节能量传递与协同肌状态</div>
      <div id="bm-energy-box" class="callout-box emerald" style="margin-top:0;margin-bottom:8px;"></div>
      <div id="bm-synergists-list" class="info-list"></div>
      <div class="ref-chips">
        <button class="ref-chip" data-open-ref="vanIngenSchenau1989">van Ingen Schenau 1989</button>
        <button class="ref-chip" data-open-ref="visser1990">Visser 1990</button>
        <button class="ref-chip" data-open-ref="prilutsky1994">Prilutsky 1994</button>
        <button class="ref-chip" data-open-ref="arnold2010">Arnold 2010</button>
      </div>
    </div>
  `;
}

function bindBiomechPanelEvents() {
  panelContentEl.querySelectorAll('[data-bsub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.biomechSubMode = btn.dataset.bsub;
      if (appState.biomechSubMode === 'movement') {
        const ev = evaluateMovementAt(appState.activeMovementId, appState.movementPhase);
        appState.currentBio = ev;
        updateMovementDangerOverlay(appState.activeMovementId, appState.movementPhase);
        viewer.updatePose(ev, computePoseExtraForMovement(appState.activeMovementId, ev));
      } else {
        viewer.setMovementDanger(0, null);
        updatePoseFromState();
      }
      syncPlaybackBarVisibility();
      renderRightPanel();
      updateMiniTelemetry();
    });
  });

  const slHip = document.getElementById('sl-hip');
  const slKnee = document.getElementById('sl-knee');
  const slTilt = document.getElementById('sl-tilt');

  const onFreeSlider = () => {
    appState.pose = {
      ...appState.pose,
      hipFlexDeg: Number(slHip.value),
      kneeFlexDeg: Number(slKnee.value),
      pelvicTiltDeg: Number(slTilt.value),
      hipVelDegPerSec: 0,
      kneeVelDegPerSec: 0,
      activationContext: 'passive',
    };
    document.getElementById('val-hip').textContent = `${slHip.value}°`;
    document.getElementById('val-knee').textContent = `${slKnee.value}°`;
    document.getElementById('val-tilt').textContent = `${slTilt.value}°`;
    updatePoseFromState();
  };
  slHip?.addEventListener('input', onFreeSlider);
  slKnee?.addEventListener('input', onFreeSlider);
  slTilt?.addEventListener('input', onFreeSlider);

  panelContentEl.querySelectorAll('[data-bpreset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = QUICK_BIOMECH_PRESETS.find((x) => x.id === btn.dataset.bpreset);
      if (!p) return;
      appState.pose = { ...p.pose };
      if (slHip) slHip.value = p.pose.hipFlexDeg;
      if (slKnee) slKnee.value = p.pose.kneeFlexDeg;
      if (slTilt) slTilt.value = p.pose.pelvicTiltDeg;
      if (document.getElementById('val-hip')) document.getElementById('val-hip').textContent = `${p.pose.hipFlexDeg}°`;
      if (document.getElementById('val-knee')) document.getElementById('val-knee').textContent = `${p.pose.kneeFlexDeg}°`;
      if (document.getElementById('val-tilt')) document.getElementById('val-tilt').textContent = `${p.pose.pelvicTiltDeg}°`;
      updatePoseFromState();
    });
  });

  panelContentEl.querySelectorAll('[data-mov-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.activeMovementId = btn.dataset.movId;
      appState.movementPhase = 0.35;
      appState.isPlaying = true;
      const ev = evaluateMovementAt(appState.activeMovementId, appState.movementPhase);
      appState.currentBio = ev;
      updateMovementDangerOverlay(appState.activeMovementId, appState.movementPhase);
      viewer.updatePose(ev, computePoseExtraForMovement(appState.activeMovementId, ev));
      syncPlaybackBarVisibility();
      renderRightPanel();
      updateMiniTelemetry();
    });
  });

  const slSpeed = document.getElementById('sl-mov-speed');
  const setSpeed = (sp) => {
    appState.playbackSpeed = Math.max(0.1, Math.min(1.5, sp));
    if (slSpeed) slSpeed.value = String(Math.round(appState.playbackSpeed * 100));
    const lbl = document.getElementById('val-mov-speed');
    if (lbl) lbl.textContent = `${appState.playbackSpeed.toFixed(2).replace(/0$/, '')}x`;
    panelContentEl.querySelectorAll('[data-speed-pill]').forEach((b) => {
      b.classList.toggle('active', Math.abs(Number(b.dataset.speedPill) - appState.playbackSpeed) < 0.03);
    });
    syncPlaybackBarVisibility();
  };

  slSpeed?.addEventListener('input', (e) => setSpeed(Number(e.target.value) / 100));
  panelContentEl.querySelectorAll('[data-speed-pill]').forEach((b) => {
    b.addEventListener('click', () => setSpeed(Number(b.dataset.speedPill)));
  });

  document.getElementById('btn-freeze-danger')?.addEventListener('click', () => {
    const mov = MOVEMENT_DEMOS.find((m) => m.id === appState.activeMovementId);
    if (!mov?.injuryMechanism) return;
    appState.isPlaying = false;
    appState.movementPhase = mov.injuryMechanism.peakPhase;
    timelineSliderEl.value = String(Math.round(appState.movementPhase * 1000));
    const ev = evaluateMovementAt(appState.activeMovementId, appState.movementPhase);
    appState.currentBio = ev;
    updateMovementDangerOverlay(appState.activeMovementId, appState.movementPhase);
    viewer.updatePose(ev, computePoseExtraForMovement(appState.activeMovementId, ev));
    syncPlaybackBarVisibility();
    updateMiniTelemetry();
    updateLiveBiomechDom();
  });

  panelContentEl.querySelectorAll('[data-jump-injury]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.activeInjuryId = btn.dataset.jumpInjury;
      switchMode('injury');
    });
  });
}

function updateLiveBiomechDom() {
  if (appState.activeMode !== 'biomech') return;
  const bio = appState.currentBio;
  const mtuEl = document.getElementById('bm-mtu-delta');
  if (!mtuEl) return;

  const pct = bio.lengthTrend.mtuDeltaPct;
  mtuEl.textContent = `${pct > 0 ? '+' : ''}${pct}%`;
  const mtuBar = document.getElementById('bm-mtu-bar');
  const normW = Math.max(5, Math.min(100, ((pct + 25) / 55) * 100));
  mtuBar.style.width = `${normW}%`;
  mtuBar.style.background =
    pct >= 14 ? 'var(--red)' : pct <= -10 ? 'var(--amber)' : 'var(--emerald)';

  document.getElementById('bm-force-cap').textContent = `${bio.lengthTrend.activeForceCapacityPct}%`;
  document.getElementById('bm-force-bar').style.width = `${bio.lengthTrend.activeForceCapacityPct}%`;

  document.getElementById('bm-hip-ma').textContent = `${bio.momentArms.hipFlexMomentArmCm} cm`;
  document.getElementById('bm-hip-tq-bar').style.width = `${bio.torqueTrend.hipTorquePotential}%`;

  document.getElementById('bm-knee-ma').textContent = `${bio.momentArms.kneeExtMomentArmCm} cm`;
  document.getElementById('bm-knee-tq-bar').style.width = `${bio.torqueTrend.kneeTorquePotential}%`;

  const reg = bio.lengthTrend.fiberRegime;
  const regBox = document.getElementById('bm-regime-box');
  regBox.className = `callout-box ${reg.tone === 'red' ? 'red' : reg.tone === 'emerald' ? 'emerald' : ''}`;
  regBox.innerHTML = `<strong>${reg.labelZh}：</strong>${reg.detailZh}`;

  const et = bio.energyTransfer;
  const energyBox = document.getElementById('bm-energy-box');
  energyBox.className = `callout-box ${et.direction === 'eccentric-stretch' ? 'red' : et.direction === 'hip-to-knee' ? 'emerald' : ''}`;
  energyBox.innerHTML = `<strong>${et.labelZh}</strong>${et.lombardParadoxActive ? ' · <b>[伦巴第悖论激活]</b>' : ''}<br/>${et.explanationZh}`;

  const synList = document.getElementById('bm-synergists-list');
  synList.innerHTML = Object.values(bio.synergists)
    .map(
      (s) => `<li><strong>${s.nameZh}</strong>（募集倾向 ${s.demand}%）：${s.roleZh}</li>`
    )
    .join('');

  if (appState.biomechSubMode === 'movement') {
    const phasePctEl = document.getElementById('val-phase-pct');
    if (phasePctEl) phasePctEl.textContent = `${Math.round(appState.movementPhase * 100)}%`;

    const activeMov = MOVEMENT_DEMOS.find((m) => m.id === appState.activeMovementId);
    const curveHost = document.getElementById('curve-svg-host');
    if (curveHost) {
      curveHost.innerHTML = renderBiomechanicsCurveSvg(
        appState.activeMovementId,
        appState.movementPhase,
        activeMov?.injuryMechanism?.dangerRange
      );
    }

    panelContentEl.querySelectorAll('.phase-step-card').forEach((card) => {
      const [a, b] = card.dataset.phaseRange.split(',').map(Number);
      const active = appState.movementPhase >= a && appState.movementPhase <= b;
      card.style.borderColor = active ? 'var(--accent)' : 'var(--border)';
      card.style.background = active ? 'var(--accent-soft)' : '';
    });
  }
}

// ----------------------------------------------------------------------------
// 3. Injury Patterns & 4-Grade BAMIC Panel
// ----------------------------------------------------------------------------

function renderInjuryPanelHtml() {
  const inj = INJURY_PATTERNS.find((p) => p.id === appState.activeInjuryId) || INJURY_PATTERNS[0];
  const grade = appState.injuryGrade || inj.defaultGrade || 2;
  const gSpec = inj.gradeSpecs?.[grade];

  const injuryBtns = INJURY_PATTERNS.map(
    (p) =>
      `<button class="choice-btn danger-active ${p.id === inj.id ? 'active' : ''}" data-injury-id="${p.id}">${p.shortLabel}</button>`
  ).join('');

  const gradeBtns = GRADE_DEFINITIONS.grades
    .map(
      (g) =>
        `<button class="choice-btn danger-active ${g.grade === grade ? 'active' : ''}" data-grade="${g.grade}" style="text-align:center;padding:6px 4px;font-size:11.5px;">${g.shortZh}</button>`
    )
    .join('');

  let detailHtml = '';
  if (appState.injurySubTab === 'imaging') {
    detailHtml = `
      <div id="injury-axial-host">${renderAxialCrossSectionSvg(appState.axialLevel, inj.id, false, grade)}</div>
      <h4 style="font-size:12px;color:var(--accent);margin:10px 0 5px;">MRI 典型信号与解剖定位特征</h4>
      <ul class="info-list">${inj.mriFeatures.map((x) => `<li>${x}</li>`).join('')}</ul>
      <h4 style="font-size:12px;color:var(--emerald);margin:10px 0 5px;">肌肉骨骼超声 (静态 + 动态) 特征</h4>
      <ul class="info-list">${inj.usFeatures.map((x) => `<li>${x}</li>`).join('')}</ul>
    `;
  } else if (appState.injurySubTab === 'diagnosis') {
    detailHtml = `
      <p style="font-size:12px;margin-bottom:6px;"><strong>受伤机制：</strong>${inj.diagnosis.mechanismZh}</p>
      <p style="font-size:12px;margin-bottom:6px;"><strong>体格检查要点：</strong>${inj.diagnosis.physicalExamZh}</p>
      <div class="callout-box"><strong>核心鉴别诊断：</strong>${inj.diagnosis.differentialZh}</div>
    `;
  } else if (appState.injurySubTab === 'treatment') {
    detailHtml = `
      <div class="callout-box emerald" style="margin-top:0;margin-bottom:8px;"><strong>保守治疗决策：</strong>${inj.treatment.conservativeZh}</div>
      <div class="callout-box red" style="margin-top:0;"><strong>手术指征与术式边界：</strong>${inj.treatment.surgicalZh}</div>
    `;
  } else if (appState.injurySubTab === 'rehab') {
    detailHtml = `
      ${renderRtsTimelineSvg(inj, grade)}
      <p class="sec-sub" style="margin-top:8px;">声明：以上文献重返运动参考窗仅作群体趋势对照；临床推进严格遵循“症状消除 + 组织负荷耐受 + 客观功能标准”通关制，不设固定日历天数承诺。</p>
      ${inj.rehabPhases
        .map(
          (ph) => `
        <div class="phase-step-card">
          <h4>${ph.phase}</h4>
          <p><strong>核心目标：</strong>${ph.goalZh}</p>
          <p><strong>干预策略：</strong>${ph.interventionsZh}</p>
          <p style="color:var(--emerald);"><strong>进阶门槛：</strong>${ph.exitCriteriaZh}</p>
        </div>
      `
        )
        .join('')}
      <h4 style="font-size:12px;color:var(--accent);margin:8px 0 5px;">重返运动 (RTP) 循证评估依据</h4>
      <ul class="info-list">${inj.rtpCriteria.map((x) => `<li>${x}</li>`).join('')}</ul>
    `;
  }

  const bamicPanelHtml = appState.showBamicPanel
    ? `
    <div class="sec-card">
      <div class="sec-title">BAMIC 分级系统 vs. 解剖损伤模式对照 <span style="font-size:11px;color:var(--text-muted)">Pollock 2014</span></div>
      <p class="sec-sub">${BAMIC_MATRIX.introZh}</p>
      <table class="bamic-table">
        <thead><tr><th>分级</th><th>MRI 范围定义</th><th>临床特征</th></tr></thead>
        <tbody>
          ${BAMIC_MATRIX.grades.map((g) => `<tr><td><strong>${g.grade}</strong></td><td>${g.criteriaZh}</td><td>${g.clinicalNoteZh}</td></tr>`).join('')}
        </tbody>
      </table>
      <table class="bamic-table" style="margin-top:8px;">
        <thead><tr><th>后缀</th><th>组织解剖层</th><th>预后与进阶含义</th></tr></thead>
        <tbody>
          ${BAMIC_MATRIX.suffixes.map((s) => `<tr><td><strong>${s.code}</strong></td><td>${s.nameZh}</td><td>${s.rehabImpactZh}</td></tr>`).join('')}
        </tbody>
      </table>
      <div style="margin-top:10px;display:flex;flex-direction:column;gap:6px;">
        ${BAMIC_MATRIX.distinctions.map((d) => `<div class="callout-box" style="margin:0;"><strong>${d.titleZh}</strong><br/>${d.detailZh}</div>`).join('')}
      </div>
    </div>
  `
    : '';

  const rtsOverviewHtml = appState.showRtsOverview ? renderRtsComparisonSvg(inj.id, grade) : '';

  return `
    <div class="sec-card">
      <div class="sec-title rts-sec-title">
        <span>1. 选择损伤解剖部位与模式 (7 类)</span>
        <div class="rts-header-actions">
          <button class="pill-btn ${appState.showRtsOverview ? 'active' : ''}" id="btn-toggle-rts-overview">${appState.showRtsOverview ? '收起时间轴总览' : '重返运动时间轴总览'}</button>
          <button class="pill-btn ${appState.showBamicPanel ? 'active' : ''}" id="btn-toggle-bamic">${appState.showBamicPanel ? '收起 BAMIC 对照' : 'BAMIC vs 解剖对照'}</button>
        </div>
      </div>
      <div class="btn-grid">${injuryBtns}</div>

      <div class="sec-title" style="margin-top:12px;margin-bottom:5px;">
        <span>2. 四级严重度分层 (Grade 1–4 实时联动 3D/横断面)</span>
      </div>
      <div class="grade-grid">${gradeBtns}</div>
      ${
        gSpec
          ? `
        <div class="callout-box ${!gSpec.applicable ? '' : grade >= 3 ? 'red' : 'emerald'}" style="margin-top:8px;">
          <strong>对应分型：${gSpec.bamicCode}</strong>（${gSpec.extentLabel}）<br/>
          <strong>影像判读：</strong>${gSpec.imagingDetailZh}<br/>
          <strong>治疗倾斜：</strong>${gSpec.treatmentBiasZh}<br/>
          <strong>康复警示：</strong>${gSpec.rehabCautionZh}
          ${
            gSpec.timeline
              ? `<br/><strong>大致重返运动参考窗：</strong>${gSpec.timeline.rtpLabelZh} <button class="inline-jump-btn" id="btn-jump-rehab-tab">查看分阶段时间轴 →</button>`
              : gSpec.redirectTarget
              ? `<br/><button class="inline-jump-btn" data-redirect-injury="${gSpec.redirectTarget.injuryId}" data-redirect-grade="${gSpec.redirectTarget.grade}">${gSpec.redirectTarget.labelZh} →</button>`
              : ''
          }
        </div>
      `
          : ''
      }
      <p style="font-size:11px;color:var(--text-muted);margin-top:5px;">${GRADE_DEFINITIONS.introNote}</p>
    </div>

    ${rtsOverviewHtml}
    ${bamicPanelHtml}

    <div class="sec-card">
      <div class="sec-title">${inj.titleZh}</div>
      <div class="sec-sub" style="margin-bottom:6px;">${inj.titleEn}</div>
      <div class="callout-box" style="margin-top:0;margin-bottom:8px;">
        <strong>整体 BAMIC 对应范围：</strong>${inj.bamicTypical}<br/>
        <strong>解剖亚型补足：</strong>${inj.anatomicalPatternNote}
      </div>

      <div class="seg-tabs">
        <button class="seg-btn ${appState.injurySubTab === 'imaging' ? 'active' : ''}" data-injtab="imaging">MRI/US</button>
        <button class="seg-btn ${appState.injurySubTab === 'diagnosis' ? 'active' : ''}" data-injtab="diagnosis">临床诊断</button>
        <button class="seg-btn ${appState.injurySubTab === 'treatment' ? 'active' : ''}" data-injtab="treatment">治疗指征</button>
        <button class="seg-btn ${appState.injurySubTab === 'rehab' ? 'active' : ''}" data-injtab="rehab">时间轴与康复</button>
      </div>

      ${detailHtml}

      <div class="ref-chips">
        ${inj.refs
          .map((rk) => `<button class="ref-chip" data-open-ref="${rk}">${REFERENCES[rk]?.authors.split(',')[0].split(' ')[0]} ${REFERENCES[rk]?.year}</button>`)
          .join('')}
      </div>
    </div>
  `;
}

function bindInjuryPanelEvents() {
  panelContentEl.querySelectorAll('[data-injury-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectInjuryPattern(btn.dataset.injuryId, true);
    });
  });

  panelContentEl.querySelectorAll('[data-grade]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.injuryGrade = Number(btn.dataset.grade);
      viewer.setInjuryHighlight(appState.activeInjuryId, appState.injuryGrade);
      renderRightPanel();
    });
  });

  document.getElementById('btn-toggle-rts-overview')?.addEventListener('click', () => {
    appState.showRtsOverview = !appState.showRtsOverview;
    renderRightPanel();
  });

  document.getElementById('btn-toggle-bamic')?.addEventListener('click', () => {
    appState.showBamicPanel = !appState.showBamicPanel;
    renderRightPanel();
  });

  document.getElementById('btn-jump-rehab-tab')?.addEventListener('click', () => {
    appState.injurySubTab = 'rehab';
    renderRightPanel();
    panelContentEl.querySelector('.rts-chart-card, .rts-redirect-box')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  panelContentEl.querySelectorAll('[data-redirect-injury]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextInjury = btn.dataset.redirectInjury;
      const nextGrade = Number(btn.dataset.redirectGrade || 2);
      appState.injurySubTab = 'rehab';
      selectInjuryPattern(nextInjury, true, nextGrade);
    });
  });

  panelContentEl.querySelectorAll('[data-injtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.injurySubTab = btn.dataset.injtab;
      renderRightPanel();
    });
  });
}

// ----------------------------------------------------------------------------
// 3B. Rehab Laboratory (Aspetar 6 Phases × 4 Strength Streams + 6 3D Methods)
// ----------------------------------------------------------------------------

function renderRehabPanelHtml() {
  const phase = ASPETAR_SIX_PHASES.find((p) => p.id === appState.rehabPhaseId) || ASPETAR_SIX_PHASES[2];
  const stream = ASPETAR_STRENGTH_STREAMS.find((s) => s.id === appState.rehabStreamId) || ASPETAR_STRENGTH_STREAMS[0];
  const ex = REHAB_EXERCISES[appState.rehabExerciseId] || REHAB_EXERCISES.reverseNordic;
  const cc = ex.contrastControl;
  const speedPresets = [0.15, 0.4, 0.7, 1.0];

  const exSelectorHtml = REHAB_EXERCISE_ORDER.map((id) => {
    const item = REHAB_EXERCISES[id];
    const active = item.id === ex.id;
    return `
      <button class="rehab-ex-btn ${active ? 'active' : ''}" data-rehab-ex="${item.id}">
        <div class="rehab-ex-meta">
          <span>${item.streamBadgeZh}</span>
          ${item.isTeachingExample ? '<em class="rehab-ex-tag">教学示例</em>' : '<em class="rehab-ex-tag paper">文献对应</em>'}
        </div>
        <div class="rehab-ex-name">${item.shortZh}</div>
      </button>
    `;
  }).join('');

  const phaseBtnsHtml = ASPETAR_SIX_PHASES.map(
    (p) =>
      `<button class="rehab-phase-btn ${p.id === phase.id ? 'active' : ''}" data-rehab-phase="${p.id}" style="--phase-color:${p.color};">${p.shortZh}</button>`
  ).join('');

  const streamBtnsHtml = ASPETAR_STRENGTH_STREAMS.map(
    (s) =>
      `<button class="choice-btn ${s.id === stream.id ? 'active' : ''}" data-rehab-stream="${s.id}">${s.shortZh}</button>`
  ).join('');

  const streamExLinksHtml = stream.exerciseIds
    .map((id) => {
      const target = REHAB_EXERCISES[id];
      if (!target) return '';
      const active = target.id === ex.id;
      return `<button class="inline-jump-btn ${active ? 'active' : ''}" data-rehab-ex="${target.id}">${active ? '✓ 当前正在演示：' : '切换到 3D 动作：'}${target.shortZh} →</button>`;
    })
    .join('');

  const streamDetailHtml = `
    <div class="callout-box ${stream.id === 'kneeExtHipExtended' || stream.id === 'explosiveKicking' ? 'emerald' : ''}" style="margin-top:8px;margin-bottom:0;">
      <div class="provenance-row">
        <span class="prov-badge paper">${stream.code} · 文献路径</span>
        ${stream.id === 'kneeExtHipExtended' ? '<span class="prov-badge demo">含 Fig 3A 原型 + 反向北欧挺教学示例</span>' : ''}
      </div>
      <strong>长度与力学特征：</strong>${stream.lengthProfileZh}<br/>
      <strong>论文依据摘要：</strong>${stream.paperBasisZh}<br/>
      <span style="color:var(--text-muted);">${stream.statusNoteZh}</span>
      ${streamExLinksHtml ? `<div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:5px;">${streamExLinksHtml}</div>` : ''}
    </div>
  `;

  const layerPresetChips = [
    { key: 'fullAnatomy', label: '全层实体' },
    { key: 'xrayCentralTendon', label: '透视中央腱' },
    { key: 'tendonSkeleton', label: '纯腱骨架 (隐肌腹)' },
  ]
    .map(
      (vp) =>
        `<button class="choice-btn ${appState.visualPreset === vp.key ? 'active' : ''}" data-rehab-vpreset="${vp.key}" style="text-align:center;padding:5px 4px;font-size:11px;">${vp.label}</button>`
    )
    .join('');

  const curParam = Number.isFinite(Number(appState.rehabParamVal)) ? Number(appState.rehabParamVal) : cc.defaultVal;
  const presetABtnActive = Math.abs(curParam - cc.presetAVal) <= Math.max(1, cc.step * 0.5);
  const presetBBtnActive = Math.abs(curParam - cc.presetBVal) <= Math.max(1, cc.step * 0.5);

  return `
    <div class="sec-card">
      <div class="sec-title">
        <span>1. 选择训练方法 (共 6 项 · 对应 Wallace 2026)</span>
        <button class="ref-chip" data-open-ref="wallace2026">Wallace 2026</button>
      </div>
      <div class="provenance-row">
        <span class="prov-badge paper">Fig 3A 四条力量路径实拍原型</span>
        <span class="prov-badge paper">Box 1 爆发开链摆腿</span>
        <span class="prov-badge demo">含反向北欧挺教学示例</span>
      </div>
      <div class="rehab-ex-grid">${exSelectorHtml}</div>

      <div style="font-size:11.5px;font-weight:700;color:var(--accent);margin:10px 0 4px;">A. Aspetar 力量与爆发分类浏览（Fig 3A &amp; Box 1）</div>
      <div class="rehab-stream-grid">${streamBtnsHtml}</div>
      ${streamDetailHtml}

      <div style="font-size:11.5px;font-weight:700;color:var(--accent);margin:10px 0 4px;">B. Aspetar 六阶段康复路径与里程碑（Fig 2A–B · 自由对照）</div>
      <div class="rehab-phase-grid">${phaseBtnsHtml}</div>

      <div class="rehab-milestone-group" style="border-left:3px solid ${phase.color};">
        <h5>${phase.titleZh}</h5>
        <p style="font-size:11px;margin-bottom:4px;"><strong>Strength：</strong>${phase.focusSummary.strength}</p>
        <p style="font-size:11px;margin-bottom:4px;"><strong>Motor Control / 爆发 / 跑踢：</strong>${phase.focusSummary.motorControl}；${phase.focusSummary.running}</p>
        <div style="font-size:11px;font-weight:700;color:var(--emerald);margin:4px 0 2px;">阶段退出客观里程碑（论文原载）：</div>
        <ul class="info-list">
          ${phase.milestones.clinical.map((c) => `<li>[临床] ${c}</li>`).join('')}
          ${phase.milestones.field.map((f) => `<li>[场地] ${f}</li>`).join('')}
          ${phase.milestones.lab.map((l) => `<li>[实验室] ${l}</li>`).join('')}
        </ul>
      </div>

      <div style="font-size:11.5px;font-weight:700;color:var(--accent);margin:10px 0 4px;">四轴强度进阶原则（Fig 3B）</div>
      <div class="progression-strip">
        ${ASPETAR_STRENGTH_PROGRESSIONS.map(
          (ax) => `
          <div class="prog-axis-row">
            <div class="prog-axis-head">${ax.labelZh}</div>
            <div class="prog-axis-endpoints">
              <span>${ax.startZh}</span>
              <span class="prog-axis-arrow">→</span>
              <span style="color:var(--emerald);font-weight:600;">${ax.endZh}</span>
            </div>
          </div>
        `
        ).join('')}
      </div>
    </div>

    <div class="sec-card">
      <div class="sec-title">
        <span>2. ${ex.titleZh}</span>
        <span class="prov-badge ${ex.isTeachingExample ? 'demo' : 'paper'}">${ex.sourceBadgeZh}</span>
      </div>
      <div class="sec-sub" style="margin-bottom:6px;">${ex.aspetarPhaseStatusZh}</div>

      <div class="acl-player-row" style="margin-top:0;margin-bottom:8px;">
        <button id="btn-rehab-play" class="play-btn" aria-label="播放或暂停动作">${appState.rehabPlaying ? '⏸' : '▶'}</button>
        <input id="sl-rehab-progress" type="range" min="0" max="1000" value="${Math.round(appState.rehabProgress * 1000)}" />
        <span class="slider-val" id="val-rehab-pct" style="min-width:36px;text-align:right;">${Math.round(appState.rehabProgress * 100)}%</span>
      </div>

      <div class="slider-row" style="margin-bottom:8px;">
        <div class="slider-label">
          <span>慢放与节奏速度（任意进度暂停后皆可 360° 旋转/剥离肌肉）</span>
          <span class="slider-val" id="val-rehab-speed">${appState.rehabSpeed.toFixed(2).replace(/0$/, '')}x</span>
        </div>
        <div class="speed-pills">
          ${speedPresets
            .map(
              (sp) =>
                `<button class="speed-pill ${Math.abs(appState.rehabSpeed - sp) < 0.03 ? 'active' : ''}" data-rehab-speed="${sp}">${sp}x</button>`
            )
            .join('')}
          <button class="speed-pill" id="btn-rehab-freeze-peak" style="border-color:rgba(16,185,129,0.55);color:#34d399;margin-left:auto;">${ex.peakBtnLabelZh}</button>
        </div>
      </div>

      <div style="font-size:11.5px;font-weight:700;color:var(--accent);margin-bottom:4px;">同进度分层解剖观察（隐藏表层肌肉看中央腱与前后腱膜）</div>
      <div class="btn-grid btn-grid-3" style="margin-bottom:8px;">${layerPresetChips}</div>

      <div class="slider-row" style="margin-bottom:8px;">
        <div class="slider-label">
          <span>表层外层肌袖透明度（拖至 0% 纯粹观察深层中央腱）</span>
          <span class="slider-val" id="val-rehab-outer-op">${Math.round(viewer.state.outerMuscleOpacity * 100)}%</span>
        </div>
        <input id="sl-rehab-outer-op" type="range" min="0" max="100" value="${Math.round(viewer.state.outerMuscleOpacity * 100)}" />
      </div>

      <div class="btn-grid" style="margin-bottom:8px;">
        <button class="choice-btn ${appState.rehabShowBodyGuide ? 'active' : ''}" id="btn-rehab-posture-toggle">
          ${appState.rehabShowBodyGuide ? '✓ 简化全身姿势与器械' : '显示简化全身姿势'}
        </button>
        <button class="choice-btn ${appState.rehabCameraFocus === 'rfClose' ? 'active' : ''}" id="btn-rehab-cam-focus">
          ${appState.rehabCameraFocus === 'rfClose' ? '切回完整全身视角' : '聚焦右股直肌与腱膜'}
        </button>
      </div>

      <h4 style="font-size:12px;color:var(--emerald);margin:6px 0 4px;">动作周期分期与姿势执行要点</h4>
      <div id="rehab-phases-list">
        ${ex.phases
          .map(
            (ph, idx) => `
          <div class="phase-step-card rehab-phase-card" data-rphase-range="${ph.range[0]},${ph.range[1]}" data-rphase-idx="${idx}">
            <h4>${ph.nameZh}</h4>
            <p>${ph.descZh}</p>
          </div>
        `
          )
          .join('')}
      </div>
      <ul class="info-list" style="margin-top:6px;">
        ${ex.postureCuesZh.map((c) => `<li>${c}</li>`).join('')}
      </ul>
      <div class="callout-box" style="margin-top:8px;margin-bottom:0;">
        <strong>观察中央腱与前后腱膜提示：</strong><br/>
        ${ex.tendonObservationTipsZh.join('<br/>')}
      </div>
    </div>

    <div class="sec-card">
      <div class="sec-title">
        <span>3. 髋膝角度耦合实验与 MTU 相对长度</span>
        <span class="prov-badge demo">自制教学实验</span>
      </div>
      <div class="slider-row" style="margin-bottom:6px;">
        <div class="slider-label">
          <span>${cc.labelZh}</span>
          <span class="slider-val" id="val-rehab-param">${curParam}${cc.unit}</span>
        </div>
        <input id="sl-rehab-param" type="range" min="${cc.min}" max="${cc.max}" step="${cc.step}" value="${curParam}" />
        <div class="speed-pills">
          <button class="speed-pill ${presetABtnActive ? 'active' : ''}" id="btn-rehab-param-a">${cc.presetALabelZh}</button>
          <button class="speed-pill ${presetBBtnActive ? 'active' : ''}" id="btn-rehab-param-b">${cc.presetBLabelZh}</button>
        </div>
      </div>
      <p class="sec-sub" style="margin-bottom:8px;">${cc.explainZh}</p>

      <div class="metric-grid" style="margin-bottom:8px;">
        <div class="metric-box">
          <div class="metric-box-label">髋 / 骨盆倾角</div>
          <div class="metric-box-val" id="rh-hip-val">0° / 0°</div>
        </div>
        <div class="metric-box">
          <div class="metric-box-label">膝关节屈曲角</div>
          <div class="metric-box-val" id="rh-knee-val">90°</div>
        </div>
        <div class="metric-box">
          <div class="metric-box-label">股直肌 MTU 长度 Δ%</div>
          <div class="metric-box-val" id="rh-mtu-val">+0.0%</div>
        </div>
        <div class="metric-box">
          <div class="metric-box-label">主动出力 / 张力指数</div>
          <div class="metric-box-val" id="rh-tension-val">100% / 0</div>
        </div>
      </div>

      <div id="rh-regime-box" class="callout-box emerald" style="margin-top:0;margin-bottom:8px;"></div>
      <div id="rehab-curve-host">${renderRehabCurveSvg(ex.id, appState.rehabProgress, curParam, { band: ex.curveBand, shortZh: ex.shortZh })}</div>
    </div>

    <div class="sec-card">
      <div class="sec-title">4. 循证边界与待核实字段（故意留空）</div>
      <div class="callout-box emerald" style="margin-top:0;margin-bottom:6px;">${ex.paperBasisZh}</div>
      <div class="callout-box" style="margin-top:0;margin-bottom:8px;">${ex.demoBoundaryZh}</div>

      <div style="font-size:11.5px;font-weight:700;color:var(--amber);margin-bottom:3px;">资料未明确之剂量与单动作进阶阈值（刻意留空，等待核对 Supplemental Appendix 1）</div>
      <div class="blank-rx-grid">
        <div class="blank-rx-cell"><div class="blank-rx-label">组数 (Sets)</div><div class="blank-rx-val">${ex.dosage.sets ?? '—'}</div></div>
        <div class="blank-rx-cell"><div class="blank-rx-label">次数 (Reps)</div><div class="blank-rx-val">${ex.dosage.reps ?? '—'}</div></div>
        <div class="blank-rx-cell"><div class="blank-rx-label">外部负荷 (Load)</div><div class="blank-rx-val">${ex.dosage.load ?? '—'}</div></div>
        <div class="blank-rx-cell"><div class="blank-rx-label">节奏 (Tempo)</div><div class="blank-rx-val">${ex.dosage.tempo ?? '—'}</div></div>
        <div class="blank-rx-cell"><div class="blank-rx-label">周频次 (Freq)</div><div class="blank-rx-val">${ex.dosage.frequency ?? '—'}</div></div>
        <div class="blank-rx-cell"><div class="blank-rx-label">专属进阶阈值</div><div class="blank-rx-val">${ex.exerciseProgressionThreshold ?? '—'}</div></div>
      </div>
      <p class="sec-sub" style="margin-top:6px;margin-bottom:6px;">${ASPETAR_PATHWAY_META.appendixNoteZh}</p>
      <p class="sec-sub" style="margin-bottom:4px;color:var(--amber);">${ASPETAR_PATHWAY_META.cautionZh}</p>

      <div class="ref-chips">
        ${ex.refs
          .map((rk) => `<button class="ref-chip" data-open-ref="${rk}">${REFERENCES[rk]?.authors.split(',')[0].split(' ')[0]} ${REFERENCES[rk]?.year}</button>`)
          .join('')}
      </div>
    </div>
  `;
}

function updateRehabLayerControlsDom() {
  if (appState.activeMode !== 'rehab') return;
  panelContentEl.querySelectorAll('[data-rehab-vpreset]').forEach((b) => {
    b.classList.toggle('active', b.dataset.rehabVpreset === appState.visualPreset);
  });
  const opPct = Math.round(viewer.state.outerMuscleOpacity * 100);
  const sl = document.getElementById('sl-rehab-outer-op');
  const lbl = document.getElementById('val-rehab-outer-op');
  if (sl) sl.value = String(opPct);
  if (lbl) lbl.textContent = `${opPct}%`;
}

function updateLiveRehabDom() {
  if (appState.activeMode !== 'rehab') return;
  const bio = appState.currentBio;
  const ex = REHAB_EXERCISES[appState.rehabExerciseId] || REHAB_EXERCISES.reverseNordic;
  if (!bio) return;

  const pctEl = document.getElementById('val-rehab-pct');
  if (pctEl) pctEl.textContent = `${Math.round(appState.rehabProgress * 100)}%`;

  const slProg = document.getElementById('sl-rehab-progress');
  if (slProg) slProg.value = String(Math.round(appState.rehabProgress * 1000));

  const hipEl = document.getElementById('rh-hip-val');
  const kneeEl = document.getElementById('rh-knee-val');
  const mtuEl = document.getElementById('rh-mtu-val');
  const tenEl = document.getElementById('rh-tension-val');
  if (hipEl) hipEl.textContent = `${bio.pose.hipFlexDeg}° / ${bio.pose.pelvicTiltDeg}°`;
  if (kneeEl) kneeEl.textContent = `${bio.pose.kneeFlexDeg}°`;
  if (mtuEl) {
    const sign = bio.lengthTrend.mtuDeltaPct > 0 ? '+' : '';
    mtuEl.textContent = `${sign}${bio.lengthTrend.mtuDeltaPct}% (${bio.lengthTrend.mtuDeltaMm}mm)`;
  }
  if (tenEl) {
    tenEl.textContent = `${bio.lengthTrend.activeForceCapacityPct}% / 牵张${bio.lengthTrend.passiveTensionIdx}`;
  }

  const reg = bio.lengthTrend.fiberRegime;
  const regBox = document.getElementById('rh-regime-box');
  if (regBox) {
    regBox.className = `callout-box ${reg.tone === 'red' ? 'red' : reg.tone === 'emerald' ? 'emerald' : ''}`;
    regBox.innerHTML = `<strong>${reg.labelZh}：</strong>${reg.detailZh}`;
  }

  const curveHost = document.getElementById('rehab-curve-host');
  if (curveHost) {
    curveHost.innerHTML = renderRehabCurveSvg(ex.id, appState.rehabProgress, appState.rehabParamVal, {
      band: ex.curveBand,
      shortZh: ex.shortZh,
    });
  }

  panelContentEl.querySelectorAll('.rehab-phase-card').forEach((card) => {
    const [a, b] = card.dataset.rphaseRange.split(',').map(Number);
    const active = appState.rehabProgress >= a && appState.rehabProgress <= b;
    card.style.borderColor = active ? 'var(--accent)' : 'var(--border)';
    card.style.background = active ? 'var(--accent-soft)' : '';
  });
}

function bindRehabPanelEvents() {
  const ex = REHAB_EXERCISES[appState.rehabExerciseId] || REHAB_EXERCISES.reverseNordic;
  const cc = ex.contrastControl;

  panelContentEl.querySelectorAll('[data-rehab-ex]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectRehabExercise(btn.dataset.rehabEx, true);
    });
  });

  panelContentEl.querySelectorAll('[data-rehab-phase]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.rehabPhaseId = btn.dataset.rehabPhase;
      renderRightPanel();
    });
  });

  panelContentEl.querySelectorAll('[data-rehab-stream]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.rehabStreamId = btn.dataset.rehabStream;
      renderRightPanel();
    });
  });

  document.getElementById('btn-rehab-play')?.addEventListener('click', () => {
    appState.rehabPlaying = !appState.rehabPlaying;
    document.getElementById('btn-rehab-play').textContent = appState.rehabPlaying ? '⏸' : '▶';
    syncPlaybackBarVisibility();
  });

  document.getElementById('sl-rehab-progress')?.addEventListener('input', (e) => {
    appState.rehabPlaying = false;
    appState.rehabProgress = Number(e.target.value) / 1000;
    const playBtn = document.getElementById('btn-rehab-play');
    if (playBtn) playBtn.textContent = '▶';
    applyRehabPose();
    syncPlaybackBarVisibility();
    updateMiniTelemetry();
    updateLiveRehabDom();
  });

  panelContentEl.querySelectorAll('[data-rehab-speed]').forEach((b) => {
    b.addEventListener('click', () => {
      appState.rehabSpeed = Number(b.dataset.rehabSpeed);
      panelContentEl.querySelectorAll('[data-rehab-speed]').forEach((x) => {
        x.classList.toggle('active', Math.abs(Number(x.dataset.rehabSpeed) - appState.rehabSpeed) < 0.03);
      });
      const lbl = document.getElementById('val-rehab-speed');
      if (lbl) lbl.textContent = `${appState.rehabSpeed.toFixed(2).replace(/0$/, '')}x`;
      syncPlaybackBarVisibility();
    });
  });

  document.getElementById('btn-rehab-freeze-peak')?.addEventListener('click', () => {
    appState.rehabPlaying = false;
    appState.rehabProgress = ex.peakProgress;
    const playBtn = document.getElementById('btn-rehab-play');
    if (playBtn) playBtn.textContent = '▶';
    applyRehabPose();
    syncPlaybackBarVisibility();
    updateMiniTelemetry();
    updateLiveRehabDom();
  });

  panelContentEl.querySelectorAll('[data-rehab-vpreset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyVisualPreset(btn.dataset.rehabVpreset);
      viewer.setLayerVisibility('energyFlow', false);
      updateRehabLayerControlsDom();
    });
  });

  document.getElementById('sl-rehab-outer-op')?.addEventListener('input', (e) => {
    const op = Number(e.target.value) / 100;
    viewer.setLayerVisibility('outerUnipennate', op > 0.02);
    viewer.setOuterMuscleOpacity(op);
    document.getElementById('val-rehab-outer-op').textContent = `${e.target.value}%`;
    syncHiddenBadge();
  });

  document.getElementById('btn-rehab-posture-toggle')?.addEventListener('click', () => {
    appState.rehabShowBodyGuide = !appState.rehabShowBodyGuide;
    viewer.setRehabPostureVisible(appState.rehabShowBodyGuide);
    renderRightPanel();
  });

  document.getElementById('btn-rehab-cam-focus')?.addEventListener('click', () => {
    appState.rehabCameraFocus = appState.rehabCameraFocus === 'rfClose' ? 'full' : 'rfClose';
    if (appState.rehabCameraFocus === 'rfClose') {
      viewer.focusOnRectusFemoris();
    } else {
      const cam = ex.cameraPreset || 'rehabFull';
      viewer.setCameraPreset(cam);
      syncCameraButtons(cam);
    }
    renderRightPanel();
  });

  const slParam = document.getElementById('sl-rehab-param');
  const setParam = (val) => {
    appState.rehabParamVal = Math.max(cc.min, Math.min(cc.max, Number(val)));
    if (slParam) slParam.value = String(appState.rehabParamVal);
    const valEl = document.getElementById('val-rehab-param');
    if (valEl) valEl.textContent = `${appState.rehabParamVal}${cc.unit}`;
    document.getElementById('btn-rehab-param-a')?.classList.toggle(
      'active',
      Math.abs(appState.rehabParamVal - cc.presetAVal) <= Math.max(1, cc.step * 0.5)
    );
    document.getElementById('btn-rehab-param-b')?.classList.toggle(
      'active',
      Math.abs(appState.rehabParamVal - cc.presetBVal) <= Math.max(1, cc.step * 0.5)
    );
    applyRehabPose();
    updateMiniTelemetry();
    updateLiveRehabDom();
  };

  slParam?.addEventListener('input', (e) => setParam(Number(e.target.value)));
  document.getElementById('btn-rehab-param-a')?.addEventListener('click', () => setParam(cc.presetAVal));
  document.getElementById('btn-rehab-param-b')?.addEventListener('click', () => setParam(cc.presetBVal));
}

// ----------------------------------------------------------------------------
// 4. Extra Module: ACL Reconstruction RFT Stripper & Layer Anatomy Panel
// ----------------------------------------------------------------------------

function renderAclPanelHtml() {
  const step = ACL_RFT_MODULE.steps.find((s) => s.id === appState.aclStepId) || ACL_RFT_MODULE.steps[0];

  return `
    <div class="sec-card">
      <div class="sec-title">${ACL_RFT_MODULE.titleZh}</div>
      <p class="sec-sub" style="margin-bottom:6px;">${ACL_RFT_MODULE.introZh}</p>

      <div class="slider-row">
        <div class="slider-label">
          <span>三层解剖展开间距（观察浅层 RFT vs 中/深层空间关系）</span>
          <span class="slider-val" id="val-acl-spread">${Math.round(appState.aclLayerSpread * 100)}%</span>
        </div>
        <input id="sl-acl-spread" type="range" min="0" max="100" value="${Math.round(appState.aclLayerSpread * 100)}" />
      </div>

      <div class="slider-row">
        <div class="slider-label">
          <span>术中屈膝定位角（推荐 70°–90° 展平腱膜）</span>
          <span class="slider-val" id="val-acl-knee">${appState.aclKneeDeg}°</span>
        </div>
        <input id="sl-acl-knee" type="range" min="0" max="115" value="${appState.aclKneeDeg}" />
      </div>

      <div class="layer-list" style="margin-top:8px;">
        <label class="layer-toggle">
          <input type="checkbox" data-acl-layer="distalRFTendon" ${viewer.state.layers.distalRFTendon ? 'checked' : ''} />
          <span>浅层股直肌腱 (RFT)</span>
        </label>
        <label class="layer-toggle">
          <input type="checkbox" data-acl-layer="deepQuadLayers" ${viewer.state.layers.deepQuadLayers ? 'checked' : ''} />
          <span>中层 VL/VM + 深层 VI + 髌上囊</span>
        </label>
      </div>
    </div>

    <div class="sec-card">
      <div class="sec-title">取腱器动态解剖分层取腱动画</div>
      <div class="btn-grid">
        ${ACL_RFT_MODULE.steps
          .map(
            (s) =>
              `<button class="choice-btn ${s.id === step.id ? 'active' : ''}" data-acl-step="${s.id}">步骤 ${s.stepNum}</button>`
          )
          .join('')}
      </div>

      <div class="acl-player-row">
        <button id="btn-acl-play" class="play-btn" aria-label="播放或暂停取腱动画">${appState.aclPlaying ? '⏸' : '▶'}</button>
        <input id="sl-acl-progress" type="range" min="0" max="1000" value="${Math.round(appState.aclProgress * 1000)}" />
        <span class="slider-val" id="val-acl-progress" style="min-width:36px;text-align:right;">${Math.round(appState.aclProgress * 100)}%</span>
      </div>

      <div class="phase-step-card" style="margin-top:10px;border-color:var(--emerald);">
        <h4 id="acl-step-title">${step.titleZh}</h4>
        <p id="acl-step-desc">${step.stepDescriptionZh}</p>
        <p id="acl-step-lm"><strong>核心解剖标志：</strong>${step.keyLandmarksZh}</p>
        <p id="acl-step-pearl" style="color:var(--amber);"><strong>安全避坑要点：</strong>${step.safetyPearlsZh}</p>
      </div>
      <div>${renderAxialCrossSectionSvg(0.88, null, true)}</div>
    </div>

    <div class="sec-card">
      <div class="sec-title">远端股四头肌腱三层解剖关系对照</div>
      <ul class="info-list">
        ${ACL_RFT_MODULE.layersSummary.map((l) => `<li><strong>${l.nameZh}：</strong>${l.detailZh}</li>`).join('')}
      </ul>
      <div class="metric-grid" style="margin-top:8px;">
        ${ACL_RFT_MODULE.graftMetrics
          .map(
            (m) => `
          <div class="metric-box">
            <div class="metric-box-label">${m.labelZh}</div>
            <div style="font-size:11.5px;font-weight:700;color:var(--emerald);margin-top:2px;">${m.value}</div>
          </div>
        `
          )
          .join('')}
      </div>
    </div>

    <div class="sec-card">
      <div class="sec-title">解剖变异与临床局限警示</div>
      <ul class="info-list">
        ${ACL_RFT_MODULE.caveatsAndRisks.map((c) => `<li>${c}</li>`).join('')}
      </ul>
      <div class="ref-chips">
        ${ACL_RFT_MODULE.refs
          .map((rk) => `<button class="ref-chip" data-open-ref="${rk}">${REFERENCES[rk]?.authors.split(',')[0].split(' ')[0]} ${REFERENCES[rk]?.year}</button>`)
          .join('')}
      </div>
    </div>
  `;
}

function syncAclStepDetailsFromProgress() {
  const p = appState.aclProgress;
  let stepIdx = 0;
  if (p >= 0.84) stepIdx = 3;
  else if (p >= 0.50) stepIdx = 2;
  else if (p >= 0.25) stepIdx = 1;
  const step = ACL_RFT_MODULE.steps[stepIdx];
  if (!step || step.id === appState.aclStepId) return;
  appState.aclStepId = step.id;
  panelContentEl.querySelectorAll('[data-acl-step]').forEach((b) => {
    b.classList.toggle('active', b.dataset.aclStep === step.id);
  });
  const t = document.getElementById('acl-step-title');
  const d = document.getElementById('acl-step-desc');
  const l = document.getElementById('acl-step-lm');
  const pr = document.getElementById('acl-step-pearl');
  if (t) t.textContent = step.titleZh;
  if (d) d.innerHTML = step.stepDescriptionZh;
  if (l) l.innerHTML = `<strong>核心解剖标志：</strong>${step.keyLandmarksZh}`;
  if (pr) pr.innerHTML = `<strong>安全避坑要点：</strong>${step.safetyPearlsZh}`;
}

function bindAclPanelEvents() {
  panelContentEl.querySelectorAll('[data-acl-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectAclStep(btn.dataset.aclStep);
    });
  });

  document.getElementById('btn-acl-play')?.addEventListener('click', (e) => {
    appState.aclPlaying = !appState.aclPlaying;
    e.currentTarget.textContent = appState.aclPlaying ? '⏸' : '▶';
  });

  document.getElementById('sl-acl-progress')?.addEventListener('input', (e) => {
    appState.aclPlaying = false;
    const playBtn = document.getElementById('btn-acl-play');
    if (playBtn) playBtn.textContent = '▶';
    appState.aclProgress = Number(e.target.value) / 1000;
    document.getElementById('val-acl-progress').textContent = `${Math.round(appState.aclProgress * 100)}%`;
    viewer.setAclMode(true, appState.aclProgress, appState.aclLayerSpread);
    syncAclStepDetailsFromProgress();
  });

  document.getElementById('sl-acl-spread')?.addEventListener('input', (e) => {
    appState.aclLayerSpread = Number(e.target.value) / 100;
    document.getElementById('val-acl-spread').textContent = `${e.target.value}%`;
    viewer.setAclMode(true, appState.aclProgress, appState.aclLayerSpread);
  });

  const slAclKnee = document.getElementById('sl-acl-knee');
  slAclKnee?.addEventListener('input', (e) => {
    const k = Number(e.target.value);
    appState.aclKneeDeg = k;
    document.getElementById('val-acl-knee').textContent = `${k}°`;
    appState.pose = { ...appState.pose, kneeFlexDeg: k };
    updatePoseFromState();
  });

  panelContentEl.querySelectorAll('[data-acl-layer]').forEach((chk) => {
    chk.addEventListener('change', (e) => {
      viewer.setLayerVisibility(chk.dataset.aclLayer, e.target.checked);
      syncHiddenBadge();
    });
  });
}

// ============================================================================
// References Modal & Scientific Boundaries Modal
// ============================================================================

function openReferencesModal(highlightId = null) {
  const modal = document.getElementById('modal-references');
  const searchInput = document.getElementById('ref-search-input');
  searchInput.value = '';
  renderReferencesList('', highlightId);
  modal.classList.remove('hidden');

  if (highlightId) {
    const targetEl = document.getElementById(`ref-card-${highlightId}`);
    if (targetEl) targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function renderReferencesList(query = '', highlightId = null) {
  const q = query.trim().toLowerCase();
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  const body = document.getElementById('refs-modal-body');
  const items = Object.values(REFERENCES).filter((r) => {
    if (!tokens.length) return true;
    const hay = `${r.authors} ${r.year} ${r.title} ${r.journal} ${r.category} ${r.takeawayZh}`.toLowerCase();
    return tokens.every((tok) => hay.includes(tok));
  });

  body.innerHTML = items
    .map(
      (r) => `
    <div class="ref-item" id="ref-card-${r.id}" style="${highlightId === r.id ? 'border-color:var(--accent);background:var(--accent-soft);' : ''}">
      <div class="ref-meta">${r.category} · ${r.journal} (${r.year}) ${r.volume}</div>
      <div class="ref-title">${r.authors} ${r.title}</div>
      <div class="ref-takeaway">${r.takeawayZh}</div>
      <div class="ref-links">
        <a href="https://doi.org/${r.doi}" target="_blank" rel="noopener noreferrer">DOI: ${r.doi}</a>
        ${r.pmid ? `<a href="https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/" target="_blank" rel="noopener noreferrer">PMID: ${r.pmid}</a>` : ''}
      </div>
    </div>
  `
    )
    .join('');
}

document.getElementById('ref-search-input').addEventListener('input', (e) => {
  renderReferencesList(e.target.value, null);
});

document.getElementById('btn-refs-modal').addEventListener('click', () => openReferencesModal(null));
document.getElementById('btn-disclaimer-modal').addEventListener('click', () => {
  document.getElementById('modal-disclaimer').classList.remove('hidden');
});

document.querySelectorAll('[data-close-modal]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById(btn.dataset.closeModal).classList.add('hidden');
  });
});

document.querySelectorAll('.modal-backdrop').forEach((bd) => {
  bd.addEventListener('click', (e) => {
    if (e.target === bd) bd.classList.add('hidden');
  });
});

document.addEventListener('click', (e) => {
  const refBtn = e.target.closest('[data-open-ref]');
  if (refBtn) {
    openReferencesModal(refBtn.dataset.openRef);
  }
});

// ============================================================================
// Topbar, HUDs & Playback Loop Wiring
// ============================================================================

const focusViewButton = document.getElementById('btn-focus-view');
const appShell = document.getElementById('app');
function setFocusView(enabled) {
  appShell.classList.toggle('focus-view', enabled);
  focusViewButton.textContent = enabled ? '退出专注' : '专注观看';
  focusViewButton.setAttribute('aria-pressed', String(enabled));
  viewer.resize();
  setTimeout(() => viewer.resize(), 260);
}
focusViewButton.addEventListener('click', () => {
  setFocusView(!appShell.classList.contains('focus-view'));
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && appShell.classList.contains('focus-view')) setFocusView(false);
});

document.querySelectorAll('.mode-tab').forEach((btn) => {
  btn.addEventListener('click', () => switchMode(btn.dataset.mode));
});

btnToggleSidebarEl?.addEventListener('click', () => {
  setSidebarHidden(!appState.sidebarHidden);
});

btnFloatingSidebarOpenEl?.addEventListener('click', () => {
  setSidebarHidden(false);
});

document.querySelectorAll('[data-vpreset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    applyVisualPreset(btn.dataset.vpreset);
    if (appState.activeMode === 'rehab') {
      viewer.setLayerVisibility('energyFlow', false);
      updateRehabLayerControlsDom();
    } else if (appState.activeMode === 'anatomy') {
      renderRightPanel();
    }
  });
});

document.getElementById('btn-mode-orbit').addEventListener('click', () => {
  viewer.setInteractionMode('orbit');
  document.getElementById('btn-mode-orbit').classList.add('active');
  document.getElementById('btn-mode-pan').classList.remove('active');
});

document.getElementById('btn-mode-pan').addEventListener('click', () => {
  viewer.setInteractionMode('pan');
  document.getElementById('btn-mode-pan').classList.add('active');
  document.getElementById('btn-mode-orbit').classList.remove('active');
});

document.getElementById('btn-reset-view').addEventListener('click', () => {
  viewer.resetView();
});

btnRestoreHiddenEl.addEventListener('click', () => {
  viewer.restoreAllStructures(appState.visualPreset || 'xrayCentralTendon');
  if (appState.activeMode === 'rehab') viewer.setLayerVisibility('energyFlow', false);
  syncInspectControlsDom();
  syncHiddenBadge();
  if (appState.activeMode === 'anatomy' || appState.activeMode === 'acl' || appState.activeMode === 'rehab') {
    renderRightPanel();
  }
});

document.querySelectorAll('.cam-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    const cam = btn.dataset.cam;
    viewer.setCameraPreset(cam);
    syncCameraButtons(cam);
  });
});

document.getElementById('btn-theme').addEventListener('click', (e) => {
  appState.lightTheme = !appState.lightTheme;
  document.body.classList.toggle('theme-light', appState.lightTheme);
  e.currentTarget.textContent = appState.lightTheme ? '🌙' : '☀';
});

btnSheetToggleEl.addEventListener('click', () => {
  appState.mobileExpanded = !appState.mobileExpanded;
  panelRightEl.classList.toggle('expanded', appState.mobileExpanded);
  btnSheetToggleEl.textContent = appState.mobileExpanded ? '收起 ⬇' : '展开 ⬆';
  setTimeout(() => viewer.resize(), 260);
});

btnPlayPauseEl.addEventListener('click', () => {
  if (appState.activeMode === 'rehab') {
    appState.rehabPlaying = !appState.rehabPlaying;
    const panelPlay = document.getElementById('btn-rehab-play');
    if (panelPlay) panelPlay.textContent = appState.rehabPlaying ? '⏸' : '▶';
  } else {
    appState.isPlaying = !appState.isPlaying;
  }
  syncPlaybackBarVisibility();
});

btnSpeedEl.addEventListener('click', () => {
  const speeds = [0.15, 0.4, 0.7, 1.0, 1.5];
  if (appState.activeMode === 'rehab') {
    const rehabSpeeds = [0.15, 0.4, 0.7, 1.0];
    const curIdx = rehabSpeeds.findIndex((s) => Math.abs(s - appState.rehabSpeed) < 0.05);
    const nextSpeed = rehabSpeeds[(curIdx + 1) % rehabSpeeds.length];
    appState.rehabSpeed = nextSpeed;
    const lbl = document.getElementById('val-rehab-speed');
    if (lbl) lbl.textContent = `${nextSpeed.toFixed(2).replace(/0$/, '')}x`;
    panelContentEl.querySelectorAll('[data-rehab-speed]').forEach((b) => {
      b.classList.toggle('active', Math.abs(Number(b.dataset.rehabSpeed) - nextSpeed) < 0.03);
    });
    syncPlaybackBarVisibility();
    return;
  }
  const curIdx = speeds.findIndex((s) => Math.abs(s - appState.playbackSpeed) < 0.05);
  const nextSpeed = speeds[(curIdx + 1) % speeds.length];
  appState.playbackSpeed = nextSpeed;
  syncPlaybackBarVisibility();
  if (appState.activeMode === 'biomech' && appState.biomechSubMode === 'movement') {
    const sl = document.getElementById('sl-mov-speed');
    const lbl = document.getElementById('val-mov-speed');
    if (sl) sl.value = String(Math.round(nextSpeed * 100));
    if (lbl) lbl.textContent = `${nextSpeed.toFixed(2).replace(/0$/, '')}x`;
    panelContentEl.querySelectorAll('[data-speed-pill]').forEach((b) => {
      b.classList.toggle('active', Math.abs(Number(b.dataset.speedPill) - nextSpeed) < 0.03);
    });
  }
});

timelineSliderEl.addEventListener('input', (e) => {
  if (appState.activeMode === 'rehab') {
    appState.rehabPlaying = false;
    appState.rehabProgress = Number(e.target.value) / 1000;
    const panelPlay = document.getElementById('btn-rehab-play');
    if (panelPlay) panelPlay.textContent = '▶';
    applyRehabPose();
    syncPlaybackBarVisibility();
    updateMiniTelemetry();
    updateLiveRehabDom();
    return;
  }
  appState.isPlaying = false;
  appState.movementPhase = Number(e.target.value) / 1000;
  const ev = evaluateMovementAt(appState.activeMovementId, appState.movementPhase);
  appState.currentBio = ev;
  updateMovementDangerOverlay(appState.activeMovementId, appState.movementPhase);
  viewer.updatePose(ev, computePoseExtraForMovement(appState.activeMovementId, ev));
  syncPlaybackBarVisibility();
  updateMiniTelemetry();
  updateLiveBiomechDom();
});

// Animation loop for Movements, Rehab Exercises & ACL Stripper
let lastFrameMs = performance.now();
function animateLoop(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastFrameMs) / 1000);
  lastFrameMs = nowMs;

  if (appState.activeMode === 'biomech' && appState.biomechSubMode === 'movement' && appState.isPlaying) {
    const cycleRates = { gait: 0.30, running: 0.34, kicking: 0.28, squat: 0.25, jump: 0.26 };
    const rate = cycleRates[appState.activeMovementId] || 0.28;
    appState.movementPhase = (appState.movementPhase + dt * rate * appState.playbackSpeed) % 1;
    timelineSliderEl.value = String(Math.round(appState.movementPhase * 1000));

    const ev = evaluateMovementAt(appState.activeMovementId, appState.movementPhase);
    appState.currentBio = ev;
    updateMovementDangerOverlay(appState.activeMovementId, appState.movementPhase);
    viewer.updatePose(ev, computePoseExtraForMovement(appState.activeMovementId, ev));
    updateMiniTelemetry();
    updateLiveBiomechDom();
  } else if (appState.activeMode === 'rehab' && appState.rehabPlaying) {
    appState.rehabProgress = (appState.rehabProgress + dt * 0.22 * appState.rehabSpeed) % 1;
    timelineSliderEl.value = String(Math.round(appState.rehabProgress * 1000));
    applyRehabPose();
    updateMiniTelemetry();
    updateLiveRehabDom();
  } else if (appState.activeMode === 'acl' && appState.aclPlaying) {
    appState.aclProgress = (appState.aclProgress + dt * 0.16) % 1;
    viewer.setAclMode(true, appState.aclProgress, appState.aclLayerSpread);
    const slProg = document.getElementById('sl-acl-progress');
    const valProg = document.getElementById('val-acl-progress');
    if (slProg) slProg.value = String(Math.round(appState.aclProgress * 1000));
    if (valProg) valProg.textContent = `${Math.round(appState.aclProgress * 100)}%`;
    syncAclStepDetailsFromProgress();
  }

  requestAnimationFrame(animateLoop);
}
requestAnimationFrame(animateLoop);

document.getElementById('ref-count-badge').textContent = String(Object.keys(REFERENCES).length);
switchMode('anatomy');
