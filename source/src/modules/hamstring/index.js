/**
 * modules/hamstring/index.js
 * Complete Hamstring Injury Lab module implementing the shared Lower Limb Platform contract:
 *   - 5 modes: anatomy | biomech | injury | rehab | surgical (Avulsion Repair + ACL ST Harvest)
 *   - Uses its OWN posterior-thigh 3D rig (BFlh, BFsh monoarticular, ST, SM, Sciatic Nerve)
 *   - Distinct Askling Type I/II, Distal T-Junction, Proximal Avulsion & PHT clinical content
 */
import {
  HAM_ANATOMY_INFO,
  HAM_CLINICAL_TESTS,
  HAM_INJURY_PATTERNS,
  HAM_REFERENCES,
  HAM_SURGICAL_MODULE,
  ASKLING_TYPES,
} from './hamClinicalData.js';
import {
  HAM_NEUTRAL_POSE,
  HAM_QUICK_PRESETS,
  evaluateHamMovementAt,
  evaluateHamRehabExerciseAt,
  solveHamstringBiomechanics,
} from './hamBiomechanics.js';
import {
  HAM_HICKEY_PROGRESSION,
  HAM_PREVENTION_PROGRAM,
  HAM_REHAB_EXERCISES,
  HAM_REHAB_META,
  HAM_REHAB_ORDER,
  HAM_REHAB_PHASES,
  HAM_RUNNING_PROGRESSION,
  HAM_SECONDARY_PREVENTION,
  HAM_STRENGTH_MATRIX,
} from './hamRehabData.js';
import {
  HAM_VISUAL_PRESETS,
  createHamRigPlugin,
  setHamMuscleOpacity,
} from './hamRig.js';
import { bindInjuryVizBarEvents, renderInjuryVizBarHtml } from '../../core/pathologyViz.js';
import {
  getHamRefShort,
  renderFifa11DrillSvg,
  renderHamAxialCrossSectionSvg,
  renderHamBiomechCurveSvg,
  renderHamRehabCurveSvg,
  renderHamRtsComparisonSvg,
  renderHamRtsTimelineSvg,
  renderHamRunningProgressionSvg,
} from './hamSvg.js';

const HAM_LAYER_CONFIGS = [
  { key: 'bones', label: '骨盆/坐骨结节/股/胫/腓骨头', color: '#eae1cf' },
  { key: 'bflh', label: '股二头肌长头 (BFlh + 中央腱)', color: '#cf4f47' },
  { key: 'bfsh', label: '股二头肌短头 (BFsh · 单关节)', color: '#a8324a' },
  { key: 'st', label: '半腱肌 (ST + 腱划 + 圆腱)', color: '#c9516d' },
  { key: 'sm', label: '半膜肌 (SM + 宽扁游离腱)', color: '#e2e8f0' },
  { key: 'sciaticNerve', label: '坐骨神经 / 胫 & 腓总神经', color: '#fde047' },
  { key: 'synergists', label: '后链协同 (臀大/大收/腓肠)', color: '#10b981' },
  { key: 'energyFlow', label: '双关节能量传递矢量', color: '#38bdf8' },
  { key: 'axialRing', label: '3D 横断面指示环', color: '#7dd3fc' },
];

const HAM_MOVEMENTS = [
  {
    id: 'sprinting',
    titleZh: '高速冲刺周期',
    dangerRange: [0.64, 0.88],
    vulnerableZone: 'bflhProxMtj',
    riskZh: '高危 · 摆动末期 (Late Swing)',
    whyZh: '高速冲刺摆动末期髋快速屈曲叠加膝伸展，BFlh 承受全肌群最大偏心伸长与负功制动；此时骨盆前倾失稳会进一步放大坐骨结节近端牵张！',
    linkedInjury: 'bflhProxMtj',
  },
  {
    id: 'highKick',
    titleZh: '高踢腿 / 牵伸',
    dangerRange: [0.46, 0.72],
    vulnerableZone: 'smProxFreeTendon',
    riskZh: '高危 · Askling II 型牵伸',
    whyZh: '极度屈髋（>100°）叠加几乎完全直膝将半膜肌（SM）宽扁近端游离腱推至牵伸极限，初发痛轻但恢复期远超冲刺型。',
    linkedInjury: 'smProxFreeTendon',
  },
  {
    id: 'acceleration',
    titleZh: '起跑加速蹬伸',
    dangerRange: [0.06, 0.28],
    vulnerableZone: 'bflhProxMtj',
    riskZh: '中高危 · 支撑早期剪切',
    whyZh: '起跑前倾姿态（高屈髋＋明显骨盆前倾 +14°）触地瞬间承受高伸髋力矩冲击，近端联合腱切应力显著。',
    linkedInjury: 'bflhIntratendinous',
  },
  {
    id: 'rdlHinge',
    titleZh: '硬拉髋铰链',
    dangerRange: [0.44, 0.66],
    vulnerableZone: 'bflhProxMtj',
    riskZh: '可控 · 长长度偏心训练',
    whyZh: '受控速度下维持微屈膝髋铰链，在可控张力下优先刺激双关节 BFlh 与 SM（注意 BFsh 长度几乎不变！）。',
    linkedInjury: 'proximalTendinopathy',
  },
  {
    id: 'runningGait',
    titleZh: '常规跑步步态',
    dangerRange: [0.74, 0.88],
    vulnerableZone: 'distalTJunction',
    riskZh: '低-中危 · 周期性交替',
    whyZh: '较冲刺显著降低峰值负功，可直观对比双关节三肌（BFlh/ST/SM）与单关节 BFsh 长度曲线分化。',
    linkedInjury: 'distalTJunction',
  },
];

function hamPoseExtraForMovement(movId, ev) {
  if (movId === 'rdlHinge') {
    return { bodyLeanDeg: ev.pose.hipFlexDeg * 0.86, verticalLift: 0 };
  }
  return { bodyLeanDeg: 0, verticalLift: 0 };
}

function bioToModulePatch(bio) {
  return {
    bflhDeltaPct: bio.muscles.bflh.mtuDeltaPct,
    bfshDeltaPct: bio.muscles.bfsh.mtuDeltaPct,
    stDeltaPct: bio.muscles.st.mtuDeltaPct,
    smDeltaPct: bio.muscles.sm.mtuDeltaPct,
    energyDirection: bio.energyTransfer.direction,
    energyIntensity: bio.energyTransfer.intensity,
    synergistDemands: {
      gluteMax: bio.synergists.gluteMax.demand,
      adductorMagnus: bio.synergists.adductorMagnus.demand,
      gastrocnemius: bio.synergists.gastrocnemius.demand,
    },
  };
}

export function createHamstringModule() {
  const rigPlugin = createHamRigPlugin();

  const state = {
    activeMode: 'anatomy',
    visualPreset: 'xrayTendonNerve',
    biomechSubMode: 'free',
    pose: { ...HAM_NEUTRAL_POSE },
    activeMovementId: 'sprinting',
    movementPhase: 0.72,
    isPlaying: true,
    playbackSpeed: 0.4,
    activeInjuryId: 'bflhProxMtj',
    injuryGrade: 2,
    injurySubTab: 'imaging',
    showAsklingPanel: false,
    showRtsOverview: false,
    rehabPhaseId: 'lengthenedLoad',
    rehabSubTab: 'rehab',
    activeFifaPart: 'part2',
    activeNheTable: 'danish',
    rehabExerciseId: 'nordic',
    activeHickeyCellId: 'ekf2',
    activeRunStageId: 'stage1',
    rehabProgress: 0.56,
    rehabPlaying: true,
    rehabSpeed: 0.4,
    rehabShowBodyGuide: true,
    rehabParamVal: 0,
    surgicalProcedure: 'avulsionRepair',
    surgicalStepId: 'av1_neurolysis',
    surgicalProgress: 0.14,
    surgicalPlaying: false,
    axialLevel: 0.42,
    currentBio: solveHamstringBiomechanics(HAM_NEUTRAL_POSE),
  };

  let ctx = null;

  function applyBio(bio, poseExtra = { bodyLeanDeg: 0, verticalLift: 0 }) {
    state.currentBio = bio;
    ctx.viewer.updatePose(bio.pose, poseExtra, bioToModulePatch(bio));
  }

  function updateDangerOverlay(movId, phase01) {
    const mov = HAM_MOVEMENTS.find((m) => m.id === movId);
    if (!mov) {
      ctx.viewer.setModuleState({ movementDangerIntensity: 0, movementVulnerableZone: null });
      return;
    }
    const [a, b] = mov.dangerRange;
    if (phase01 >= a && phase01 <= b) {
      const local = (phase01 - a) / Math.max(0.01, b - a);
      ctx.viewer.setModuleState({
        movementDangerIntensity: Math.sin(local * Math.PI) * 0.85 + 0.15,
        movementVulnerableZone: mov.vulnerableZone,
      });
    } else {
      ctx.viewer.setModuleState({ movementDangerIntensity: 0, movementVulnerableZone: null });
    }
  }

  function applyRehabPose() {
    const ev = evaluateHamRehabExerciseAt(state.rehabExerciseId, state.rehabProgress, {
      paramVal: state.rehabParamVal,
    });
    applyBio(ev, ev.poseExtra);
    return ev;
  }

  function selectInjuryPattern(id, reRender = true, overrideGrade = null) {
    state.activeInjuryId = id;
    const inj = HAM_INJURY_PATTERNS.find((x) => x.id === id) || HAM_INJURY_PATTERNS[0];
    state.injuryGrade = overrideGrade || inj.defaultGrade || 2;
    state.axialLevel = inj.defaultSectionLevel;
    ctx.viewer.setModuleState({
      activeInjuryId: inj.id,
      injuryGrade: state.injuryGrade,
      axialLevel: inj.defaultSectionLevel,
    });
    const pose =
      inj.id === 'distalTJunction'
        ? { ...HAM_NEUTRAL_POSE, hipFlexDeg: 14, kneeFlexDeg: 22 }
        : { ...HAM_NEUTRAL_POSE, hipFlexDeg: 12, kneeFlexDeg: 10 };
    state.pose = pose;
    applyBio(solveHamstringBiomechanics(pose));
    ctx.viewer.setCameraPreset(inj.cameraPreset);
    ctx.syncCameraButtons(inj.cameraPreset);
    if (reRender) {
      ctx.renderRightPanel();
      ctx.updateMiniTelemetry();
    }
  }

  function selectSurgicalStep(stepId, reRender = true) {
    const proc = HAM_SURGICAL_MODULE.procedures[state.surgicalProcedure];
    const step = proc.steps.find((s) => s.id === stepId) || proc.steps[0];
    state.surgicalStepId = step.id;
    state.surgicalProgress = step.progress;
    state.surgicalPlaying = false;
    state.pose = {
      ...HAM_NEUTRAL_POSE,
      hipFlexDeg: proc.recommendedHipDeg,
      kneeFlexDeg: proc.recommendedKneeDeg,
    };
    ctx.viewer.setModuleState({
      surgicalActive: true,
      surgicalProcedure: proc.id,
      surgicalProgress: step.progress,
      activeInjuryId: null,
      axialLevel: proc.id === 'stHarvest' ? 0.88 : 0.12,
    });
    applyBio(solveHamstringBiomechanics(state.pose));
    ctx.viewer.setCameraPreset(proc.cameraPreset);
    ctx.syncCameraButtons(proc.cameraPreset);
    if (reRender) {
      ctx.renderRightPanel();
      ctx.updateMiniTelemetry();
    }
  }

  function switchMode(mode) {
    state.activeMode = mode;
    ctx.viewer.setRehabPostureVisible(mode === 'rehab' && state.rehabShowBodyGuide);

    if (mode === 'anatomy') {
      ctx.viewer.setModuleState({ activeInjuryId: null, surgicalActive: false, movementDangerIntensity: 0 });
      ctx.applyVisualPreset(state.visualPreset);
      applyBio(solveHamstringBiomechanics(state.pose));
      ctx.setMobileSheetTitle('腘绳肌四头分层与坐骨神经');
    } else if (mode === 'biomech') {
      ctx.viewer.setModuleState({ activeInjuryId: null, surgicalActive: false });
      ctx.viewer.setLayerVisibility('synergists', true);
      ctx.viewer.setLayerVisibility('energyFlow', true);
      if (state.biomechSubMode === 'movement') {
        const ev = evaluateHamMovementAt(state.activeMovementId, state.movementPhase);
        updateDangerOverlay(state.activeMovementId, state.movementPhase);
        applyBio(ev, hamPoseExtraForMovement(state.activeMovementId, ev));
      } else {
        ctx.viewer.setModuleState({ movementDangerIntensity: 0 });
        applyBio(solveHamstringBiomechanics(state.pose));
      }
      ctx.setMobileSheetTitle('四肌独立力学与冲刺演示');
    } else if (mode === 'injury') {
      ctx.viewer.setModuleState({ surgicalActive: false, movementDangerIntensity: 0 });
      ctx.applyVisualPreset('xrayTendonNerve');
      ctx.viewer.setLayerVisibility('energyFlow', false);
      selectInjuryPattern(state.activeInjuryId, false);
      ctx.setMobileSheetTitle('Askling I/II 型 · T形交界 · RTS');
    } else if (mode === 'rehab') {
      ctx.viewer.setModuleState({ activeInjuryId: null, surgicalActive: false, movementDangerIntensity: 0 });
      ctx.applyVisualPreset(state.visualPreset);
      ctx.viewer.setLayerVisibility('energyFlow', false);
      const ex = HAM_REHAB_EXERCISES[state.rehabExerciseId] || HAM_REHAB_EXERCISES.nordic;
      applyRehabPose();
      ctx.viewer.setCameraPreset(ex.cameraPreset || 'rehabNordic');
      ctx.syncCameraButtons(ex.cameraPreset || 'rehabNordic');
      ctx.setMobileSheetTitle('腘绳肌康复 · NHE / RDL / L-Protocol');
    } else if (mode === 'surgical') {
      ctx.viewer.setModuleState({ activeInjuryId: null, movementDangerIntensity: 0 });
      ctx.applyVisualPreset('xrayTendonNerve');
      ctx.viewer.setLayerVisibility('energyFlow', false);
      selectSurgicalStep(state.surgicalStepId, false);
      ctx.setMobileSheetTitle('近端撕脱修复 & ACL ST 取腱');
    }

    ctx.syncPlaybackBar();
    ctx.syncHiddenBadge();
    ctx.renderRightPanel();
    ctx.updateMiniTelemetry();
  }

  function renderTelemetryHtml() {
    const bio = state.currentBio;
    const m = bio.muscles;
    const fmt = (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}%`;
    return `
      <div class="mt-row">
        <span>髋 / 膝 / 骨盆</span>
        <span class="mt-val">${bio.pose.hipFlexDeg}° / ${bio.pose.kneeFlexDeg}° / ${bio.pose.pelvicTiltDeg}°</span>
      </div>
      <div class="mt-row" style="gap:8px;font-size:10.5px;">
        <span style="color:#fca5a5;">BFlh ${fmt(m.bflh.mtuDeltaPct)}</span>
        <span style="color:#d8b4fe;">BFsh ${fmt(m.bfsh.mtuDeltaPct)}</span>
      </div>
      <div class="mt-row" style="gap:8px;font-size:10.5px;">
        <span style="color:#fde68a;">ST ${fmt(m.st.mtuDeltaPct)}</span>
        <span style="color:#7dd3fc;">SM ${fmt(m.sm.mtuDeltaPct)}</span>
      </div>
      <div class="mt-row">
        <span class="mt-pill tone-${m.bflh.fiberRegime.tone}">T交界剪切指数 ${bio.tJunctionShearIdx}</span>
      </div>
    `;
  }

  function updateLiveBiomechDom() {
    const bio = state.currentBio;
    const m = bio.muscles;
    const fmt = (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}%`;
    for (const id of ['bflh', 'bfsh', 'st', 'sm']) {
      const el = document.getElementById(`hm-mtu-${id}`);
      const bar = document.getElementById(`hm-bar-${id}`);
      const lev = document.getElementById(`hm-lev-${id}`);
      if (el) el.textContent = fmt(m[id].mtuDeltaPct);
      if (bar) bar.style.width = `${Math.max(5, Math.min(100, 50 + m[id].mtuDeltaPct * 2.2))}%`;
      if (lev) lev.textContent = `髋 ${m[id].hipMomentArmCm}cm · 膝 ${m[id].kneeMomentArmCm}cm`;
    }
    const sh = document.getElementById('hm-tjunc-shear');
    if (sh) sh.textContent = `${bio.tJunctionShearIdx}/100`;
    if (state.biomechSubMode === 'movement') {
      const host = document.getElementById('hm-curve-svg-host');
      const mov = HAM_MOVEMENTS.find((x) => x.id === state.activeMovementId);
      if (host && mov) host.innerHTML = renderHamBiomechCurveSvg(mov.id, state.movementPhase, mov.dangerRange);
      const pct = document.getElementById('hm-phase-pct');
      if (pct) pct.textContent = `${Math.round(state.movementPhase * 100)}%`;
    }
  }

  function updateLiveRehabDom() {
    const ex = HAM_REHAB_EXERCISES[state.rehabExerciseId];
    const host = document.getElementById('hm-rehab-svg-host');
    if (host && ex) {
      host.innerHTML = renderHamRehabCurveSvg(ex.id, state.rehabProgress, state.rehabParamVal, { band: ex.curveBand, shortZh: ex.shortZh });
    }
    const pct = document.getElementById('hm-rehab-pct');
    if (pct) pct.textContent = `${Math.round(state.rehabProgress * 100)}%`;
    const activePhase = ex?.phases.find((ph) => state.rehabProgress >= ph.range[0] && state.rehabProgress <= ph.range[1]);
    const phEl = document.getElementById('hm-rehab-active-phase');
    if (phEl && activePhase) {
      phEl.innerHTML = `<strong>${activePhase.nameZh}</strong><br/>${activePhase.descZh}`;
    }
  }

  function renderPanelHtml() {
    if (state.activeMode === 'anatomy') {
      return `
        <div class="sec-card">
          <div class="sec-title">快速解剖观察模式 <span style="font-size:11px;color:var(--text-muted)">van der Made 2015</span></div>
          <div class="btn-grid">
            ${Object.entries(HAM_VISUAL_PRESETS)
              .map(([k, p]) => `<button class="choice-btn ${state.visualPreset === k ? 'active' : ''}" data-hm-vpreset="${k}">${p.labelZh}</button>`)
              .join('')}
          </div>
        </div>
        <div class="sec-card">
          <div class="sec-title">四肌透明度与骨骼参考</div>
          <div class="slider-row">
            <div class="slider-label">
              <span>肌腹透明度（透视中央腱与游离腱）</span>
              <span class="slider-val" id="hm-val-mus-op">${Math.round((ctx.viewer.state.moduleState.muscleOpacity ?? 0.34) * 100)}%</span>
            </div>
            <input id="hm-sl-mus-op" type="range" min="0" max="100" value="${Math.round((ctx.viewer.state.moduleState.muscleOpacity ?? 0.34) * 100)}" />
          </div>
          <div class="slider-row">
            <div class="slider-label">
              <span>骨骼透明度（透视前外/后内侧双骨面）</span>
              <span class="slider-val" id="hm-val-bone-op">${Math.round(ctx.viewer.state.boneOpacity * 100)}%</span>
            </div>
            <input id="hm-sl-bone-op" type="range" min="15" max="100" value="${Math.round(ctx.viewer.state.boneOpacity * 100)}" />
          </div>
        </div>
        <div class="sec-card">
          <div class="sec-title">独立解剖层显隐</div>
          <div class="layer-list">
            ${HAM_LAYER_CONFIGS.map((cfg) => `
              <label class="layer-toggle">
                <input type="checkbox" data-hm-layer="${cfg.key}" ${ctx.viewer.state.layers[cfg.key] ? 'checked' : ''} />
                <span class="swatch" style="background:${cfg.color}"></span>
                <span>${cfg.label}</span>
              </label>
            `).join('')}
          </div>
        </div>
        <div class="sec-card">
          <div class="sec-title">
            <span>同步后侧横断面图谱 (3D 环联动)</span>
            <span class="slider-val" id="hm-val-axial">${Math.round(state.axialLevel * 100)}%</span>
          </div>
          <input id="hm-sl-axial" type="range" min="4" max="96" value="${Math.round(state.axialLevel * 100)}" />
          <div id="hm-axial-host">${renderHamAxialCrossSectionSvg(state.axialLevel, null, null, 2)}</div>
        </div>
        <div class="sec-card">
          <div class="sec-title">四块腘绳肌构筑与神经支配差异</div>
          <ul class="info-list">
            <li><strong>股二头肌长头 (BFlh)</strong>：起自坐骨后内侧联合腱，含长<strong>金色中央腱</strong>（胫神经支配）；短肌束＋长腱膜，冲刺损伤率 ~75%–80%。</li>
            <li><strong>股二头肌短头 (BFsh)</strong>：<strong>唯一单关节肌</strong>（起自股骨粗线，<strong>腓总神经支配！</strong>），与 BFlh 汇成<strong>远端 T 形交界</strong>。</li>
            <li><strong>半腱肌 (ST)</strong>：中段含斜行<strong>腱划 (Raphe)</strong>，远端为占全长 ~40% 的细长圆绳索腱止于鹅足（ACL 常用移植物）。</li>
            <li><strong>半膜肌 (SM)</strong>：独立起自坐骨<strong>前外侧面</strong>，近端为<strong>宽扁膜状游离腱</strong>，远端分化为三臂止点复合体。</li>
          </ul>
          <div class="ref-chips">
            <button class="ref-chip" data-open-ref="vanDerMade2015">van der Made 2015</button>
            <button class="ref-chip" data-open-ref="kellis2018">Kellis 2018</button>
            <button class="ref-chip" data-open-ref="beltran2003">Beltran 2003</button>
          </div>
        </div>
      `;
    }

    if (state.activeMode === 'biomech') {
      const isMov = state.biomechSubMode === 'movement';
      const mov = HAM_MOVEMENTS.find((x) => x.id === state.activeMovementId) || HAM_MOVEMENTS[0];
      return `
        <div class="sec-card">
          <div class="seg-tabs">
            <button class="seg-btn ${!isMov ? 'active' : ''}" data-hm-bsub="free">四肌自由关节实验室</button>
            <button class="seg-btn ${isMov ? 'active' : ''}" data-hm-bsub="movement">5 大动作周期演示</button>
          </div>
          <p class="sec-sub" style="margin:0;">方向与股直肌<strong>完全相反</strong>：屈髋 / 骨盆前倾<strong>拉长</strong>双关节 BFlh/ST/SM，但对单关节 <strong>BFsh (髋力臂=0) 毫无影响！</strong></p>
        </div>
        ${isMov ? `
          <div class="sec-card">
            <div class="sec-title">腘绳肌高危与典型动作</div>
            <div class="btn-grid">
              ${HAM_MOVEMENTS.map((x) => `<button class="choice-btn ${x.id === mov.id ? 'active' : ''}" data-hm-mov="${x.id}">${x.titleZh}</button>`).join('')}
            </div>
            <div class="callout-box red" style="margin-top:8px;">
              <strong>${mov.riskZh}：</strong>${mov.whyZh}
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin:6px 0;">
              <span style="font-size:11px;color:var(--text-muted)">当前周期进度：<strong id="hm-phase-pct">${Math.round(state.movementPhase * 100)}%</strong></span>
              <button class="speed-pill" id="hm-btn-freeze-danger" style="border-color:rgba(239,68,68,0.5);color:#fca5a5;">定格高危瞬间</button>
            </div>
            <div id="hm-curve-svg-host">${renderHamBiomechCurveSvg(mov.id, state.movementPhase, mov.dangerRange)}</div>
            <button class="ref-chip" data-hm-jump-inj="${mov.linkedInjury}" style="margin-top:6px;">查看对应损伤 3D 定位 →</button>
          </div>
        ` : `
          <div class="sec-card">
            <div class="sec-title">独立关节角度操控</div>
            <div class="slider-row">
              <div class="slider-label"><span>髋关节屈曲 / 后伸 (+屈拉长!)</span><span class="slider-val" id="hm-val-hip">${state.pose.hipFlexDeg}°</span></div>
              <input id="hm-sl-hip" type="range" min="-25" max="120" value="${state.pose.hipFlexDeg}" />
            </div>
            <div class="slider-row">
              <div class="slider-label"><span>膝关节屈曲 (0° 直膝 → 140° 缩短)</span><span class="slider-val" id="hm-val-knee">${state.pose.kneeFlexDeg}°</span></div>
              <input id="hm-sl-knee" type="range" min="0" max="140" value="${state.pose.kneeFlexDeg}" />
            </div>
            <div class="slider-row">
              <div class="slider-label"><span>骨盆矢状倾角 (+前倾拉长双关节肌!)</span><span class="slider-val" id="hm-val-tilt">${state.pose.pelvicTiltDeg}°</span></div>
              <input id="hm-sl-tilt" type="range" min="-15" max="20" value="${state.pose.pelvicTiltDeg}" />
            </div>
            <div class="btn-grid">
              ${HAM_QUICK_PRESETS.map((p) => `<button class="choice-btn" data-hm-preset="${p.id}" title="${p.descZh}">${p.labelZh}</button>`).join('')}
            </div>
          </div>
        `}
        <div class="sec-card">
          <div class="sec-title">四肌实时长度 & 力臂对照 <span style="font-size:10.5px;color:var(--violet)">T交界剪切: <b id="hm-tjunc-shear">0/100</b></span></div>
          <div class="metric-grid">
            ${[
              ['bflh', 'BFlh 长头 (双关节)', '#f87171'],
              ['bfsh', 'BFsh 短头 (单关节!)', '#c084fc'],
              ['st', 'ST 半腱肌 (大屈膝力臂)', '#fbbf24'],
              ['sm', 'SM 半膜肌 (游离腱敏感)', '#38bdf8'],
            ].map(([id, lbl, col]) => `
              <div class="metric-box">
                <div class="metric-box-label">${lbl}</div>
                <div class="metric-box-val" id="hm-mtu-${id}" style="color:${col}">0.0%</div>
                <div class="bar-track"><div class="bar-fill" id="hm-bar-${id}" style="width:50%;background:${col}"></div></div>
                <div style="font-size:10px;color:var(--text-muted);margin-top:2px;" id="hm-lev-${id}"></div>
              </div>
            `).join('')}
          </div>
          <div class="ref-chips" style="margin-top:8px;">
            <button class="ref-chip" data-open-ref="chumanov2011">Chumanov 2011</button>
            <button class="ref-chip" data-open-ref="schache2012">Schache 2012</button>
            <button class="ref-chip" data-open-ref="arnold2010">Arnold 2010</button>
          </div>
        </div>
      `;
    }

    if (state.activeMode === 'injury') {
      const inj = HAM_INJURY_PATTERNS.find((x) => x.id === state.activeInjuryId) || HAM_INJURY_PATTERNS[0];
      const spec = inj.gradeSpecs[state.injuryGrade];
      const tabContent =
        state.injurySubTab === 'imaging'
          ? inj.imagingZh
          : state.injurySubTab === 'diagnosis'
          ? inj.diagnosisZh
          : state.injurySubTab === 'treatment'
          ? inj.treatmentZh
          : inj.rehabZh;
      return `
        ${renderInjuryVizBarHtml(ctx.viewer)}
        <div class="sec-card">
          <div class="sec-title">Askling I / II 型与七大损伤模式</div>
          <div class="btn-grid">
            ${HAM_INJURY_PATTERNS.map((p) => `<button class="choice-btn ${p.id === inj.id ? 'active' : ''}" data-hm-inj="${p.id}">${p.shortLabel}</button>`).join('')}
          </div>
          <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;">
            <button class="speed-pill ${state.showAsklingPanel ? 'active' : ''}" id="hm-toggle-askling">Askling I vs II 型对照</button>
            <button class="speed-pill ${state.showRtsOverview ? 'active' : ''}" id="hm-toggle-rts">七亚型 RTS 对比图</button>
          </div>
          ${state.showAsklingPanel ? `
            <div style="margin-top:8px;display:grid;gap:6px;">
              ${ASKLING_TYPES.map((t) => `
                <div class="phase-step-card">
                  <h4>${t.titleZh}</h4>
                  <p><strong>靶点：</strong>${t.targetZh}<br/><strong>机制：</strong>${t.mechanismZh}<br/><strong>预后：</strong>${t.prognosisZh}</p>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
        <div class="sec-card">
          <div class="sec-title">${inj.titleZh}</div>
          <div class="provenance-row">
            <span class="prov-badge demo">${inj.asklingType}</span>
            <span class="prov-badge paper">${inj.bamicCode}</span>
          </div>
          <div class="seg-tabs" style="margin:6px 0;">
            ${[1, 2, 3, 4].map((g) => `<button class="seg-btn ${state.injuryGrade === g ? 'active' : ''}" data-hm-grade="${g}">G${g}${inj.gradeSpecs[g].applicable ? '' : '→'}</button>`).join('')}
          </div>
          <p class="sec-sub" style="margin:4px 0 8px;">${spec?.applicable ? `<strong>Grade ${state.injuryGrade} (${spec.bamic})：</strong>${spec.descZh}` : spec?.reasonZh}</p>
          ${renderHamRtsTimelineSvg(inj, state.injuryGrade)}
          ${state.showRtsOverview ? `<div style="margin-top:8px;">${renderHamRtsComparisonSvg(inj.id)}</div>` : ''}
        </div>
        <div class="sec-card">
          <div class="seg-tabs">
            ${[['imaging', '影像'], ['diagnosis', '诊断'], ['treatment', '治疗'], ['rehab', '康复']].map(([k, l]) => `<button class="seg-btn ${state.injurySubTab === k ? 'active' : ''}" data-hm-itab="${k}">${l}</button>`).join('')}
          </div>
          <p style="font-size:12.5px;margin:8px 0;">${tabContent}</p>
          ${renderHamAxialCrossSectionSvg(inj.defaultSectionLevel, inj.id, null, state.injuryGrade)}
          <div class="ref-chips" style="margin-top:8px;">
            ${inj.refs.map((rk) => `<button class="ref-chip" data-open-ref="${rk}">${getHamRefShort(rk)}</button>`).join('')}
          </div>
        </div>
        <div class="sec-card">
          <div class="sec-title">专项临床体格检查与筛查</div>
          <ul class="info-list">
            ${HAM_CLINICAL_TESTS.map((t) => `<li><strong>${t.nameZh}：</strong>${t.findingZh}</li>`).join('')}
          </ul>
        </div>
      `;
    }

    if (state.activeMode === 'rehab') {
      const subBar = `
        <div class="seg-tabs" style="margin-bottom:8px;">
          <button class="seg-btn ${state.rehabSubTab === 'rehab' ? 'active' : ''}" data-hm-rsub="rehab">康复进阶（第 43 章）</button>
          <button class="seg-btn ${state.rehabSubTab === 'prevention' ? 'active' : ''}" data-hm-rsub="prevention">损伤预防（第 42 章）</button>
        </div>
      `;

      if (state.rehabSubTab === 'prevention') {
        const part = HAM_PREVENTION_PROGRAM.fifa11Plus[state.activeFifaPart] || HAM_PREVENTION_PROGRAM.fifa11Plus.part2;
        const nheTbl = HAM_PREVENTION_PROGRAM.nheProtocols[state.activeNheTable] || HAM_PREVENTION_PROGRAM.nheProtocols.danish;
        return `
          ${subBar}
          <div class="sec-card">
            <div class="sec-title">FIFA 11+ 完整预防热身序列（Fig. 1 · 15 项 × 3 部分）</div>
            <p class="sec-sub" style="margin-bottom:5px;">${HAM_PREVENTION_PROGRAM.sourceLabelZh}</p>
            <div class="callout-box emerald" style="margin-bottom:7px;">${HAM_PREVENTION_PROGRAM.headlineStatsZh}</div>
            <div class="seg-tabs" style="margin-bottom:6px;">
              <button class="seg-btn ${part.id === 'part1' ? 'active' : ''}" data-hm-fpart="part1">Part 1 · 8min</button>
              <button class="seg-btn ${part.id === 'part2' ? 'active' : ''}" data-hm-fpart="part2">Part 2 · 10min</button>
              <button class="seg-btn ${part.id === 'part3' ? 'active' : ''}" data-hm-fpart="part3">Part 3 · 2min</button>
            </div>
            <p class="sec-sub" style="margin-bottom:6px;"><strong>${part.titleZh}：</strong>${part.descZh}</p>
            <div class="fifa-list">
              ${part.exercises.map((item) => `
                <div class="fifa-ex-item">
                  <div class="fifa-ex-head">
                    <span class="fifa-num">${item.num}</span>
                    <strong>${item.titleZh}</strong>
                    <span class="fifa-en">${item.titleEn}</span>
                    ${item.doseZh ? `<span class="fifa-dose">${item.doseZh}</span>` : ''}
                  </div>
                  <div class="fifa-svg-box">${renderFifa11DrillSvg(item.num)}</div>
                  ${item.cueZh ? `<p class="fifa-cue">${item.cueZh}</p>` : ''}
                  ${item.tiers ? `
                    <div class="fifa-tier-grid">
                      ${item.tiers.map((t) => `
                        <div class="fifa-tier-cell">
                          <span class="fifa-lvl">${t.level} · ${t.nameZh}</span>
                          <span>${t.cueZh}</span>
                        </div>
                      `).join('')}
                    </div>
                  ` : ''}
                  ${item.linkedExerciseId ? `<button class="speed-pill active" style="margin-top:5px;" data-hm-launch-ex="${item.linkedExerciseId}">${item.launchLabelZh || '在 3D 视口透视演示 →'}</button>` : ''}
                </div>
              `).join('')}
            </div>
            ${part.linkedMovementId ? `<button class="choice-btn active" style="margin-top:7px;width:100%;" data-hm-launch-sprint="1">切换至 3D 冲刺力学周期查看摆动末期 →</button>` : ''}
          </div>

          <div class="sec-card">
            <div class="sec-title">经典北欧挺（NHE）RCT 渐进处方（Table 1–2 &amp; Fig. 2）</div>
            <div class="seg-tabs" style="margin-bottom:6px;">
              <button class="seg-btn ${nheTbl.id === 'danish' ? 'active' : ''}" data-hm-nhetbl="danish">丹麦 10 周（Table 1）</button>
              <button class="seg-btn ${nheTbl.id === 'dutch' ? 'active' : ''}" data-hm-nhetbl="dutch">荷兰 13 周（Table 2）</button>
            </div>
            <table class="prev-table">
              <thead><tr><th>周次</th><th>频次/周</th><th>组数与次数</th></tr></thead>
              <tbody>
                ${nheTbl.rows.map((r) => `<tr><td>${r.week}</td><td>${r.freq}</td><td>${r.volume}</td></tr>`).join('')}
              </tbody>
            </table>
            <div class="callout-box" style="margin-top:7px;">${HAM_PREVENTION_PROGRAM.nheProtocols.lumbopelvicCueZh}</div>
            <div class="btn-grid" style="margin-top:6px;">
              <button class="choice-btn" data-hm-launch-nhe="0">3D 演示 · 标准锁髋 (0°)</button>
              <button class="choice-btn" data-hm-launch-nhe="32">3D 演示 · 折髋代偿 (+32°)</button>
            </div>
          </div>

          <div class="sec-card">
            <div class="sec-title">不同层级落地策略（Table 3）与循证边界</div>
            <table class="prev-table">
              <thead><tr><th>层级</th><th>团队策略</th><th>个体策略</th><th>协同方</th></tr></thead>
              <tbody>
                ${HAM_PREVENTION_PROGRAM.implementationTable.map((row) => `
                  <tr><td><strong>${row.levelZh}</strong></td><td>${row.teamZh}</td><td>${row.individualZh}</td><td>${row.stakeholdersZh}</td></tr>
                `).join('')}
              </tbody>
            </table>
            <div class="callout-box warn" style="margin-top:7px;">
              ${HAM_PREVENTION_PROGRAM.evidenceBoundariesZh.map((pt) => `• ${pt}`).join('<br/>')}
            </div>
            <div class="ref-chips" style="margin-top:8px;">
              ${['bizzini2025', 'thorborg2017', 'petersen2011', 'vanDerHorst2015', 'ekstrand2022nhe', 'edouard2023'].map((rk) => `<button class="ref-chip" data-open-ref="${rk}">${getHamRefShort(rk)}</button>`).join('')}
            </div>
          </div>
        `;
      }

      const ex = HAM_REHAB_EXERCISES[state.rehabExerciseId] || HAM_REHAB_EXERCISES.nordic;
      const phase = HAM_REHAB_PHASES.find((p) => p.id === state.rehabPhaseId) || HAM_REHAB_PHASES[1];
      const cc = ex.contrastControl;
      const allHCells = HAM_HICKEY_PROGRESSION.tracks.flatMap((t) => t.levels.map((lv) => ({ ...lv, trackTitleZh: t.titleZh, color: t.color })));
      const activeHCell = allHCells.find((c) => c.id === state.activeHickeyCellId) || allHCells[1];
      const activeRunStage = HAM_RUNNING_PROGRESSION.stages.find((s) => s.id === state.activeRunStageId) || HAM_RUNNING_PROGRESSION.stages[0];
      return `
        ${subBar}
        <div class="sec-card">
          <div class="sec-title">循证腘绳肌康复实验室</div>
          <p class="sec-sub" style="margin-bottom:6px;">${HAM_REHAB_META.frameworkNoteZh}</p>
          <div class="rehab-phase-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));">
            ${HAM_REHAB_PHASES.map((ph) => `
              <button class="rehab-phase-btn ${ph.id === phase.id ? 'active' : ''}" style="--phase-color:${ph.color}" data-hm-rphase="${ph.id}">${ph.shortZh}</button>
            `).join('')}
          </div>
          <div class="callout-box" style="margin-top:7px;">
            <strong>${phase.titleZh}</strong><br/>${phase.focusZh}
          </div>
          <div style="display:grid;gap:5px;margin-top:6px;">
            ${HAM_STRENGTH_MATRIX.map((row) => `
              <div class="prog-axis-row" style="border-left:3px solid ${row.color};">
                <strong>${row.axisZh}</strong> · <span style="color:var(--text-muted)">${row.biasZh}</span><br/>
                <span style="font-size:10.5px">${row.examplesZh}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="sec-card">
          <div class="sec-title">Sports Injuries 2025（第 43 章）· 3×3 力量渐进矩阵（Hickey 2022a）</div>
          <p class="sec-sub" style="margin-bottom:6px;">${HAM_HICKEY_PROGRESSION.sourceLabelZh}</p>
          <div class="pain-gate-bar">全活动度完成且疼痛 ≤ 4/10 → 各轨独立进阶</div>
          <div class="hickey-matrix-wrap">
            ${HAM_HICKEY_PROGRESSION.tracks.map((tr) => `
              <div class="hickey-track-row">
                <div class="hickey-track-label" style="border-left:3px solid ${tr.color};">
                  <strong>${tr.titleZh}</strong> <span>${tr.titleEn}</span>
                </div>
                <div class="hickey-matrix-track">
                  ${tr.levels.map((lv) => `
                    <button class="hickey-cell ${lv.id === activeHCell.id ? 'active' : ''}" style="--track-color:${tr.color}" data-hm-hcell="${lv.id}">
                      <span class="hickey-lvl">${lv.levelNum} 阶</span>
                      <span class="hickey-var">${lv.variantsZh.map((v) => v.split('（')[0]).join(' / ')}</span>
                    </button>
                  `).join('')}
                </div>
              </div>
            `).join('')}
          </div>
          <div class="callout-box emerald" style="margin-top:7px;">
            <strong>${activeHCell.trackTitleZh} · ${activeHCell.titleZh}</strong>（${activeHCell.titleEn}）<br/>
            <span style="font-size:10.5px;">动作变式：${activeHCell.variantsZh.join('；')}</span><br/>
            <span style="font-size:10.5px;color:var(--text-muted);">${activeHCell.clinicalCueZh}</span>
          </div>
          <p class="sec-sub" style="margin:5px 0 0;">${HAM_HICKEY_PROGRESSION.ruleZh}</p>
        </div>

        <div class="sec-card">
          <div class="sec-title">11 个核心 3D 训练与预防动作切换</div>
          <div class="btn-grid rehab-ex-grid-3">
            ${HAM_REHAB_ORDER.map((id) => {
              const item = HAM_REHAB_EXERCISES[id];
              return `<button class="choice-btn ${id === ex.id ? 'active' : ''}" data-hm-rex="${id}">${item.shortZh}</button>`;
            }).join('')}
          </div>
          <div class="provenance-row" style="margin-top:8px;">
            <span class="prov-badge paper">${ex.sourceBadgeZh}</span>
            <span class="prov-badge demo">${ex.badgeZh}</span>
          </div>
          <h4 style="font-size:13px;margin:4px 0;">${ex.titleZh}</h4>
          <p class="sec-sub" style="margin-bottom:6px;">${ex.paperBasisZh}</p>
          <div class="acl-player-row" style="margin-bottom:6px;">
            <button id="hm-btn-rehab-play" class="play-btn">${state.rehabPlaying ? '⏸' : '▶'}</button>
            <button class="speed-pill" id="hm-btn-rehab-peak" style="margin-left:auto;">${ex.peakBtnLabelZh}</button>
            <span class="slider-val" id="hm-rehab-pct">${Math.round(state.rehabProgress * 100)}%</span>
          </div>
          <label class="layer-toggle" style="margin-bottom:6px;">
            <input type="checkbox" id="hm-chk-posture" ${state.rehabShowBodyGuide ? 'checked' : ''} />
            <span>显示简化全身姿势与训练器械垫面</span>
          </label>
          <div class="slider-row">
            <div class="slider-label">
              <span>肌腹透视透明度</span>
              <span class="slider-val" id="hm-val-rehab-op">${Math.round((ctx.viewer.state.moduleState.muscleOpacity ?? 0.34) * 100)}%</span>
            </div>
            <input id="hm-sl-rehab-op" type="range" min="0" max="100" value="${Math.round((ctx.viewer.state.moduleState.muscleOpacity ?? 0.34) * 100)}" />
          </div>
          <div class="slider-row">
            <div class="slider-label"><span>${cc.labelZh}</span><span class="slider-val" id="hm-val-rparam">${state.rehabParamVal}${cc.unit}</span></div>
            <input id="hm-sl-rparam" type="range" min="${cc.min}" max="${cc.max}" step="${cc.step}" value="${state.rehabParamVal}" />
            <div class="speed-pills">
              <button class="speed-pill ${state.rehabParamVal === cc.presetAVal ? 'active' : ''}" id="hm-btn-rparam-a">${cc.presetALabelZh}</button>
              <button class="speed-pill ${state.rehabParamVal === cc.presetBVal ? 'active' : ''}" id="hm-btn-rparam-b">${cc.presetBLabelZh}</button>
            </div>
          </div>
          <p class="sec-sub" style="margin:4px 0 8px;">${cc.explainZh}</p>
          <div id="hm-rehab-svg-host">${renderHamRehabCurveSvg(ex.id, state.rehabProgress, state.rehabParamVal, { band: ex.curveBand, shortZh: ex.shortZh })}</div>
          <div class="callout-box emerald" id="hm-rehab-active-phase" style="margin-top:6px;"></div>
          <div class="ref-chips" style="margin-top:8px;">
            ${ex.refs.map((rk) => `<button class="ref-chip" data-open-ref="${rk}">${getHamRefShort(rk)}</button>`).join('')}
          </div>
        </div>
        <div class="sec-card">
          <div class="sec-title">动作要领与“定长肌腱 / 收缩肌腹”观察</div>
          <ul class="info-list">${ex.postureCuesZh.map((c) => `<li>${c}</li>`).join('')}</ul>
          <div class="callout-box" style="margin-top:6px;">${ex.observationTipsZh.join('<br/>')}</div>
        </div>

        <div class="sec-card">
          <div class="sec-title">100 m 三阶段渐进跑与冲刺恢复（Fig. 5 · Hickey 2022a）</div>
          <p class="sec-sub" style="margin-bottom:6px;">${HAM_RUNNING_PROGRESSION.entryGateZh}</p>
          <div class="seg-tabs" style="margin-bottom:6px;">
            ${HAM_RUNNING_PROGRESSION.stages.map((st, idx) => `
              <button class="seg-btn ${st.id === activeRunStage.id ? 'active' : ''}" data-hm-runstage="${st.id}">阶段 ${idx + 1}</button>
            `).join('')}
          </div>
          ${renderHamRunningProgressionSvg(activeRunStage.id)}
          <div class="callout-box" style="margin-top:6px;border-left:3px solid ${activeRunStage.color};">
            <strong>${activeRunStage.titleZh}</strong><br/>
            <span style="font-size:11px;">${activeRunStage.zonesZh}</span><br/>
            <span style="font-size:10.5px;color:var(--text-muted);">${activeRunStage.gateZh}</span>
          </div>
          <p class="sec-sub" style="margin:6px 0 3px;">${HAM_RUNNING_PROGRESSION.workloadRuleZh}</p>
          <p class="sec-sub" style="margin:0;">${HAM_RUNNING_PROGRESSION.agilityNoteZh}</p>
        </div>

        <div class="sec-card">
          <div class="sec-title">重返运动门禁、改良 H-Test 与二级预防（Ito 2025 · Fig. 6）</div>
          <ul class="info-list">
            ${HAM_SECONDARY_PREVENTION.rtsGates.map((g) => `<li><strong>${g.titleZh}：</strong>${g.descZh}</li>`).join('')}
          </ul>
          <div class="callout-box warn" style="margin-top:7px;">
            ${HAM_SECONDARY_PREVENTION.preventionPoints.map((pt) => `• ${pt}`).join('<br/>')}
          </div>
          <div class="ref-chips" style="margin-top:8px;">
            ${['ito2025', 'hickey2022rehab', 'kocak2023', 'shah2022', 'martin2022cpg'].map((rk) => `<button class="ref-chip" data-open-ref="${rk}">${getHamRefShort(rk)}</button>`).join('')}
          </div>
        </div>
      `;
    }

    // Surgical & Graft Harvest Mode
    const proc = HAM_SURGICAL_MODULE.procedures[state.surgicalProcedure];
    const step = proc.steps.find((s) => s.id === state.surgicalStepId) || proc.steps[0];
    return `
      <div class="sec-card">
        <div class="seg-tabs">
          <button class="seg-btn ${proc.id === 'avulsionRepair' ? 'active' : ''}" data-hm-proc="avulsionRepair">近端撕脱锚钉修复</button>
          <button class="seg-btn ${proc.id === 'stHarvest' ? 'active' : ''}" data-hm-proc="stHarvest">ACL 半腱肌腱 (ST) 取腱</button>
        </div>
        <p class="sec-sub" style="margin:6px 0 0;">${proc.introZh}</p>
      </div>
      <div class="sec-card">
        <div class="sec-title">${proc.titleZh}</div>
        <div class="btn-grid">
          ${proc.steps.map((s) => `<button class="choice-btn ${s.id === step.id ? 'active' : ''}" data-hm-sstep="${s.id}">步骤 ${s.stepNum}</button>`).join('')}
        </div>
        <div class="acl-player-row" style="margin-top:8px;">
          <button id="hm-btn-surg-play" class="play-btn">${state.surgicalPlaying ? '⏸' : '▶'}</button>
          <input id="hm-sl-surg-prog" type="range" min="0" max="1000" value="${Math.round(state.surgicalProgress * 1000)}" />
          <span class="slider-val" id="hm-val-surg-prog">${Math.round(state.surgicalProgress * 100)}%</span>
        </div>
        <div class="phase-step-card" style="margin-top:10px;border-color:var(--emerald);">
          <h4 id="hm-surg-title">${step.titleZh}</h4>
          <p id="hm-surg-desc">${step.descZh}</p>
          <p id="hm-surg-lm"><strong>关键标志：</strong>${step.landmarksZh}</p>
          <p id="hm-surg-pearl" style="color:var(--amber);"><strong>避坑要点：</strong>${step.pearlsZh}</p>
        </div>
        ${renderHamAxialCrossSectionSvg(proc.id === 'stHarvest' ? 0.88 : 0.10, proc.id === 'avulsionRepair' ? 'proximalAvulsion' : null, proc.id, 4)}
        <div class="ref-chips" style="margin-top:8px;">
          ${proc.refs.map((rk) => `<button class="ref-chip" data-open-ref="${rk}">${getHamRefShort(rk)}</button>`).join('')}
        </div>
      </div>
    `;
  }

  function bindPanelEvents(panelEl) {
    panelEl.querySelectorAll('[data-hm-vpreset]').forEach((b) => {
      b.addEventListener('click', () => {
        state.visualPreset = b.dataset.hmVpreset;
        ctx.applyVisualPreset(state.visualPreset);
        ctx.renderRightPanel();
      });
    });
    panelEl.querySelector('#hm-sl-mus-op')?.addEventListener('input', (e) => {
      const v = Number(e.target.value) / 100;
      setHamMuscleOpacity(ctx.viewer, v);
      panelEl.querySelector('#hm-val-mus-op').textContent = `${e.target.value}%`;
    });
    panelEl.querySelector('#hm-sl-bone-op')?.addEventListener('input', (e) => {
      ctx.viewer.setBoneOpacity(Number(e.target.value) / 100);
      panelEl.querySelector('#hm-val-bone-op').textContent = `${e.target.value}%`;
    });
    panelEl.querySelectorAll('[data-hm-layer]').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        ctx.viewer.setLayerVisibility(chk.dataset.hmLayer, e.target.checked);
        ctx.syncHiddenBadge();
      });
    });
    panelEl.querySelector('#hm-sl-axial')?.addEventListener('input', (e) => {
      const lvl = Number(e.target.value) / 100;
      state.axialLevel = lvl;
      ctx.viewer.setModuleState({ axialLevel: lvl });
      panelEl.querySelector('#hm-val-axial').textContent = `${e.target.value}%`;
      panelEl.querySelector('#hm-axial-host').innerHTML = renderHamAxialCrossSectionSvg(lvl, null, null, 2);
    });

    // Biomechanics
    panelEl.querySelectorAll('[data-hm-bsub]').forEach((b) => {
      b.addEventListener('click', () => {
        state.biomechSubMode = b.dataset.hmBsub;
        switchMode('biomech');
      });
    });
    const onFree = () => {
      state.pose = {
        ...state.pose,
        hipFlexDeg: Number(panelEl.querySelector('#hm-sl-hip').value),
        kneeFlexDeg: Number(panelEl.querySelector('#hm-sl-knee').value),
        pelvicTiltDeg: Number(panelEl.querySelector('#hm-sl-tilt').value),
        hipVelDegPerSec: 0,
        kneeVelDegPerSec: 0,
      };
      panelEl.querySelector('#hm-val-hip').textContent = `${state.pose.hipFlexDeg}°`;
      panelEl.querySelector('#hm-val-knee').textContent = `${state.pose.kneeFlexDeg}°`;
      panelEl.querySelector('#hm-val-tilt').textContent = `${state.pose.pelvicTiltDeg}°`;
      applyBio(solveHamstringBiomechanics(state.pose));
      ctx.updateMiniTelemetry();
      updateLiveBiomechDom();
    };
    ['#hm-sl-hip', '#hm-sl-knee', '#hm-sl-tilt'].forEach((sel) => {
      panelEl.querySelector(sel)?.addEventListener('input', onFree);
    });
    panelEl.querySelectorAll('[data-hm-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        const p = HAM_QUICK_PRESETS.find((x) => x.id === b.dataset.hmPreset);
        if (!p) return;
        state.pose = { ...p.pose };
        applyBio(solveHamstringBiomechanics(state.pose));
        ctx.renderRightPanel();
        ctx.updateMiniTelemetry();
      });
    });
    panelEl.querySelectorAll('[data-hm-mov]').forEach((b) => {
      b.addEventListener('click', () => {
        state.activeMovementId = b.dataset.hmMov;
        const mov = HAM_MOVEMENTS.find((x) => x.id === state.activeMovementId);
        state.movementPhase = mov ? (mov.dangerRange[0] + mov.dangerRange[1]) * 0.5 : 0.5;
        state.isPlaying = true;
        const ev = evaluateHamMovementAt(state.activeMovementId, state.movementPhase);
        updateDangerOverlay(state.activeMovementId, state.movementPhase);
        applyBio(ev, hamPoseExtraForMovement(state.activeMovementId, ev));
        ctx.syncPlaybackBar();
        ctx.renderRightPanel();
        ctx.updateMiniTelemetry();
      });
    });
    panelEl.querySelector('#hm-btn-freeze-danger')?.addEventListener('click', () => {
      const mov = HAM_MOVEMENTS.find((x) => x.id === state.activeMovementId);
      if (!mov) return;
      state.isPlaying = false;
      state.movementPhase = (mov.dangerRange[0] + mov.dangerRange[1]) * 0.5;
      const ev = evaluateHamMovementAt(mov.id, state.movementPhase);
      updateDangerOverlay(mov.id, state.movementPhase);
      applyBio(ev, hamPoseExtraForMovement(mov.id, ev));
      ctx.syncPlaybackBar();
      ctx.updateMiniTelemetry();
      updateLiveBiomechDom();
    });
    panelEl.querySelectorAll('[data-hm-jump-inj]').forEach((b) => {
      b.addEventListener('click', () => {
        state.activeInjuryId = b.dataset.hmJumpInj;
        ctx.setMode('injury');
      });
    });

    // Injury
    bindInjuryVizBarEvents(panelEl, ctx.viewer, () => ctx.renderRightPanel());
    panelEl.querySelectorAll('[data-hm-inj]').forEach((b) => {
      b.addEventListener('click', () => selectInjuryPattern(b.dataset.hmInj));
    });
    panelEl.querySelectorAll('[data-hm-grade]').forEach((b) => {
      b.addEventListener('click', () => {
        const g = Number(b.dataset.hmGrade);
        const inj = HAM_INJURY_PATTERNS.find((x) => x.id === state.activeInjuryId);
        const sp = inj?.gradeSpecs[g];
        if (sp && !sp.applicable && sp.redirectTo) {
          selectInjuryPattern(sp.redirectTo, true, g);
        } else {
          state.injuryGrade = g;
          ctx.viewer.setModuleState({ injuryGrade: g });
          ctx.renderRightPanel();
        }
      });
    });
    panelEl.querySelectorAll('[data-hm-itab]').forEach((b) => {
      b.addEventListener('click', () => {
        state.injurySubTab = b.dataset.hmItab;
        ctx.renderRightPanel();
      });
    });
    panelEl.querySelector('#hm-toggle-askling')?.addEventListener('click', () => {
      state.showAsklingPanel = !state.showAsklingPanel;
      ctx.renderRightPanel();
    });
    panelEl.querySelector('#hm-toggle-rts')?.addEventListener('click', () => {
      state.showRtsOverview = !state.showRtsOverview;
      ctx.renderRightPanel();
    });

    // Rehab
    // Rehab & Prevention Sub-tab
    panelEl.querySelectorAll('[data-hm-rsub]').forEach((b) => {
      b.addEventListener('click', () => {
        state.rehabSubTab = b.dataset.hmRsub;
        ctx.renderRightPanel();
      });
    });
    panelEl.querySelectorAll('[data-hm-fpart]').forEach((b) => {
      b.addEventListener('click', () => {
        state.activeFifaPart = b.dataset.hmFpart;
        ctx.renderRightPanel();
      });
    });
    panelEl.querySelectorAll('[data-hm-nhetbl]').forEach((b) => {
      b.addEventListener('click', () => {
        state.activeNheTable = b.dataset.hmNhetbl;
        ctx.renderRightPanel();
      });
    });
    panelEl.querySelectorAll('[data-hm-launch-ex]').forEach((b) => {
      b.addEventListener('click', () => {
        const exId = b.dataset.hmLaunchEx;
        const ex = HAM_REHAB_EXERCISES[exId];
        if (!ex) return;
        state.rehabSubTab = 'rehab';
        state.rehabExerciseId = ex.id;
        if (ex.id === 'nordic') state.activeHickeyCellId = 'ekf2';
        state.rehabParamVal = ex.contrastControl.defaultVal;
        state.rehabProgress = ex.peakProgress;
        state.rehabPlaying = false;
        applyRehabPose();
        ctx.viewer.setCameraPreset(ex.cameraPreset);
        ctx.syncCameraButtons(ex.cameraPreset);
        ctx.syncPlaybackBar();
        ctx.renderRightPanel();
        ctx.updateMiniTelemetry();
      });
    });
    panelEl.querySelectorAll('[data-hm-launch-nhe]').forEach((b) => {
      b.addEventListener('click', () => {
        const compDeg = Number(b.dataset.hmLaunchNhe) || 0;
        const ex = HAM_REHAB_EXERCISES.nordic;
        state.rehabSubTab = 'rehab';
        state.rehabExerciseId = 'nordic';
        state.activeHickeyCellId = 'ekf2';
        state.rehabParamVal = compDeg;
        state.rehabProgress = ex.peakProgress;
        state.rehabPlaying = false;
        applyRehabPose();
        ctx.viewer.setCameraPreset(ex.cameraPreset);
        ctx.syncCameraButtons(ex.cameraPreset);
        ctx.syncPlaybackBar();
        ctx.renderRightPanel();
        ctx.updateMiniTelemetry();
      });
    });
    panelEl.querySelectorAll('[data-hm-launch-sprint]').forEach((b) => {
      b.addEventListener('click', () => {
        state.biomechSubMode = 'movement';
        state.activeMovementId = 'sprinting';
        state.movementPhase = 0.72;
        state.isPlaying = true;
        ctx.setMode('biomech');
      });
    });
    panelEl.querySelectorAll('[data-hm-rphase]').forEach((b) => {
      b.addEventListener('click', () => {
        state.rehabPhaseId = b.dataset.hmRphase;
        ctx.renderRightPanel();
      });
    });
    panelEl.querySelectorAll('[data-hm-hcell]').forEach((b) => {
      b.addEventListener('click', () => {
        const cellId = b.dataset.hmHcell;
        const allCells = HAM_HICKEY_PROGRESSION.tracks.flatMap((t) => t.levels);
        const cell = allCells.find((c) => c.id === cellId);
        if (!cell) return;
        state.activeHickeyCellId = cellId;
        const ex = HAM_REHAB_EXERCISES[cell.linkedExerciseId];
        if (ex) {
          state.rehabExerciseId = ex.id;
          state.rehabParamVal = ex.contrastControl.defaultVal;
          state.rehabProgress = ex.peakProgress;
          applyRehabPose();
          ctx.viewer.setCameraPreset(ex.cameraPreset);
          ctx.syncCameraButtons(ex.cameraPreset);
          ctx.syncPlaybackBar();
        }
        ctx.renderRightPanel();
        ctx.updateMiniTelemetry();
      });
    });
    panelEl.querySelectorAll('[data-hm-runstage]').forEach((b) => {
      b.addEventListener('click', () => {
        state.activeRunStageId = b.dataset.hmRunstage;
        ctx.renderRightPanel();
      });
    });
    panelEl.querySelectorAll('[data-hm-rex]').forEach((b) => {
      b.addEventListener('click', () => {
        const ex = HAM_REHAB_EXERCISES[b.dataset.hmRex];
        if (!ex) return;
        state.rehabExerciseId = ex.id;
        state.rehabParamVal = ex.contrastControl.defaultVal;
        state.rehabProgress = ex.peakProgress;
        applyRehabPose();
        ctx.viewer.setCameraPreset(ex.cameraPreset);
        ctx.syncCameraButtons(ex.cameraPreset);
        ctx.syncPlaybackBar();
        ctx.renderRightPanel();
        ctx.updateMiniTelemetry();
      });
    });
    panelEl.querySelector('#hm-btn-rehab-play')?.addEventListener('click', (e) => {
      state.rehabPlaying = !state.rehabPlaying;
      e.currentTarget.textContent = state.rehabPlaying ? '⏸' : '▶';
      ctx.syncPlaybackBar();
    });
    panelEl.querySelector('#hm-btn-rehab-peak')?.addEventListener('click', () => {
      const ex = HAM_REHAB_EXERCISES[state.rehabExerciseId];
      state.rehabPlaying = false;
      state.rehabProgress = ex.peakProgress;
      applyRehabPose();
      ctx.syncPlaybackBar();
      ctx.updateMiniTelemetry();
      updateLiveRehabDom();
    });
    panelEl.querySelector('#hm-chk-posture')?.addEventListener('change', (e) => {
      state.rehabShowBodyGuide = e.target.checked;
      ctx.viewer.setRehabPostureVisible(state.rehabShowBodyGuide);
    });
    panelEl.querySelector('#hm-sl-rehab-op')?.addEventListener('input', (e) => {
      setHamMuscleOpacity(ctx.viewer, Number(e.target.value) / 100);
      panelEl.querySelector('#hm-val-rehab-op').textContent = `${e.target.value}%`;
    });
    const setParam = (val) => {
      const ex = HAM_REHAB_EXERCISES[state.rehabExerciseId];
      state.rehabParamVal = val;
      const sl = panelEl.querySelector('#hm-sl-rparam');
      if (sl) sl.value = String(val);
      panelEl.querySelector('#hm-val-rparam').textContent = `${val}${ex.contrastControl.unit}`;
      panelEl.querySelector('#hm-btn-rparam-a')?.classList.toggle('active', val === ex.contrastControl.presetAVal);
      panelEl.querySelector('#hm-btn-rparam-b')?.classList.toggle('active', val === ex.contrastControl.presetBVal);
      applyRehabPose();
      ctx.updateMiniTelemetry();
      updateLiveRehabDom();
    };
    panelEl.querySelector('#hm-sl-rparam')?.addEventListener('input', (e) => setParam(Number(e.target.value)));
    panelEl.querySelector('#hm-btn-rparam-a')?.addEventListener('click', () => setParam(HAM_REHAB_EXERCISES[state.rehabExerciseId].contrastControl.presetAVal));
    panelEl.querySelector('#hm-btn-rparam-b')?.addEventListener('click', () => setParam(HAM_REHAB_EXERCISES[state.rehabExerciseId].contrastControl.presetBVal));

    // Surgical
    panelEl.querySelectorAll('[data-hm-proc]').forEach((b) => {
      b.addEventListener('click', () => {
        state.surgicalProcedure = b.dataset.hmProc;
        const firstStep = HAM_SURGICAL_MODULE.procedures[state.surgicalProcedure].steps[0];
        selectSurgicalStep(firstStep.id);
      });
    });
    panelEl.querySelectorAll('[data-hm-sstep]').forEach((b) => {
      b.addEventListener('click', () => selectSurgicalStep(b.dataset.hmSstep));
    });
    panelEl.querySelector('#hm-btn-surg-play')?.addEventListener('click', (e) => {
      state.surgicalPlaying = !state.surgicalPlaying;
      e.currentTarget.textContent = state.surgicalPlaying ? '⏸' : '▶';
    });
    panelEl.querySelector('#hm-sl-surg-prog')?.addEventListener('input', (e) => {
      state.surgicalPlaying = false;
      state.surgicalProgress = Number(e.target.value) / 1000;
      panelEl.querySelector('#hm-val-surg-prog').textContent = `${Math.round(state.surgicalProgress * 100)}%`;
      ctx.viewer.setModuleState({ surgicalProgress: state.surgicalProgress });
      syncSurgStepDetails();
    });
  }

  function syncSurgStepDetails() {
    const proc = HAM_SURGICAL_MODULE.procedures[state.surgicalProcedure];
    const p = state.surgicalProgress;
    const idx = p >= 0.84 ? 3 : p >= 0.56 ? 2 : p >= 0.28 ? 1 : 0;
    const step = proc.steps[idx];
    if (!step) return;
    state.surgicalStepId = step.id;
    document.querySelectorAll('[data-hm-sstep]').forEach((b) => b.classList.toggle('active', b.dataset.hmSstep === step.id));
    const t = document.getElementById('hm-surg-title');
    const d = document.getElementById('hm-surg-desc');
    const l = document.getElementById('hm-surg-lm');
    const pr = document.getElementById('hm-surg-pearl');
    if (t) t.textContent = step.titleZh;
    if (d) d.innerHTML = step.descZh;
    if (l) l.innerHTML = `<strong>关键标志：</strong>${step.landmarksZh}`;
    if (pr) pr.innerHTML = `<strong>避坑要点：</strong>${step.pearlsZh}`;
  }

  return {
    id: 'hamstring',
    rigPlugin,
    brandSubZh: 'Hamstring Injury Lab · 四头构筑 · 双神经支配 · Askling I/II · 撕脱与ST取腱',
    modes: [
      { id: 'anatomy', label: '解剖分层', mobileLabel: '解剖' },
      { id: 'biomech', label: '四肌力学与动作', mobileLabel: '力学' },
      { id: 'injury', label: '损伤与分型', mobileLabel: '损伤' },
      { id: 'rehab', label: '康复实验室', mobileLabel: '康复' },
      { id: 'surgical', label: '手术与取腱', mobileLabel: '手术' },
    ],
    visualPresetsHud: [
      { id: 'fullAnatomy', label: '全层实体' },
      { id: 'xrayTendonNerve', label: '透视神经腱' },
      { id: 'tendonSkeleton', label: '纯腱骨架' },
      { id: 'bicepsTJunction', label: 'T形交界' },
    ],
    cameraPresetsHud: [
      { id: 'obliquePosterior', label: '后斜' },
      { id: 'posterior', label: '后面' },
      { id: 'lateral', label: '外侧' },
      { id: 'medial', label: '内侧' },
      { id: 'ischialClose', label: '坐骨' },
      { id: 'tJunctionClose', label: 'T交界' },
    ],
    getActiveMode: () => state.activeMode,
    getActiveVisualPreset: () => state.visualPreset,
    getAnatomyInfo: (id) => HAM_ANATOMY_INFO[id] || null,
    getPlaybackState: () => {
      const isMov = state.activeMode === 'biomech' && state.biomechSubMode === 'movement';
      const isRehab = state.activeMode === 'rehab';
      return {
        visible: isMov || isRehab,
        playing: isRehab ? state.rehabPlaying : state.isPlaying,
        speed: isRehab ? state.rehabSpeed : state.playbackSpeed,
        progress: isRehab ? state.rehabProgress : state.movementPhase,
      };
    },
    mount(platformCtx) {
      ctx = platformCtx;
      ctx.viewer.mountRigPlugin(rigPlugin);
      switchMode(state.activeMode);
    },
    switchMode,
    applyVisualPreset(key) {
      state.visualPreset = key;
      ctx.viewer.applyVisualPreset(key);
      if (state.activeMode === 'rehab') ctx.viewer.setLayerVisibility('energyFlow', false);
    },
    onRestoreAll() {
      ctx.viewer.restoreAllStructures(state.visualPreset || 'xrayTendonNerve');
      if (state.activeMode === 'rehab') ctx.viewer.setLayerVisibility('energyFlow', false);
    },
    renderRightPanelHtml: renderPanelHtml,
    bindRightPanelEvents(panelEl) {
      bindPanelEvents(panelEl);
      if (state.activeMode === 'biomech') updateLiveBiomechDom();
      if (state.activeMode === 'rehab') updateLiveRehabDom();
    },
    renderMiniTelemetryHtml: renderTelemetryHtml,
    togglePlayPause() {
      if (state.activeMode === 'rehab') state.rehabPlaying = !state.rehabPlaying;
      else state.isPlaying = !state.isPlaying;
    },
    cycleSpeed() {
      const speeds = [0.15, 0.4, 0.7, 1.0];
      if (state.activeMode === 'rehab') {
        const i = speeds.findIndex((s) => Math.abs(s - state.rehabSpeed) < 0.05);
        state.rehabSpeed = speeds[(i + 1) % speeds.length];
      } else {
        const i = speeds.findIndex((s) => Math.abs(s - state.playbackSpeed) < 0.05);
        state.playbackSpeed = speeds[(i + 1) % speeds.length];
      }
    },
    scrubProgress(val01) {
      if (state.activeMode === 'rehab') {
        state.rehabPlaying = false;
        state.rehabProgress = val01;
        applyRehabPose();
        updateLiveRehabDom();
      } else {
        state.isPlaying = false;
        state.movementPhase = val01;
        const ev = evaluateHamMovementAt(state.activeMovementId, val01);
        updateDangerOverlay(state.activeMovementId, val01);
        applyBio(ev, hamPoseExtraForMovement(state.activeMovementId, ev));
        updateLiveBiomechDom();
      }
    },
    tick(dt) {
      if (state.activeMode === 'biomech' && state.biomechSubMode === 'movement' && state.isPlaying) {
        state.movementPhase = (state.movementPhase + dt * 0.28 * state.playbackSpeed) % 1;
        const ev = evaluateHamMovementAt(state.activeMovementId, state.movementPhase);
        updateDangerOverlay(state.activeMovementId, state.movementPhase);
        applyBio(ev, hamPoseExtraForMovement(state.activeMovementId, ev));
        updateLiveBiomechDom();
        return state.movementPhase;
      }
      if (state.activeMode === 'rehab' && state.rehabPlaying) {
        state.rehabProgress = (state.rehabProgress + dt * 0.22 * state.rehabSpeed) % 1;
        applyRehabPose();
        updateLiveRehabDom();
        return state.rehabProgress;
      }
      if (state.activeMode === 'surgical' && state.surgicalPlaying) {
        state.surgicalProgress = (state.surgicalProgress + dt * 0.16) % 1;
        ctx.viewer.setModuleState({ surgicalProgress: state.surgicalProgress });
        const sl = document.getElementById('hm-sl-surg-prog');
        const lbl = document.getElementById('hm-val-surg-prog');
        if (sl) sl.value = String(Math.round(state.surgicalProgress * 1000));
        if (lbl) lbl.textContent = `${Math.round(state.surgicalProgress * 100)}%`;
        syncSurgStepDetails();
      }
      return null;
    },
  };
}
