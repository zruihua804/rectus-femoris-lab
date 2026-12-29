/**
 * modules/adductor/index.js
 * Complete Adductor & Groin Pain Lab module tailored to active / recreational sports populations:
 *   - 5 modes: anatomy | biomech | injury | rehab | clinical (Doha 4-Step Exam & PLAC Care)
 *   - Integrates Aspetar 2026 Decoding Groin Pain, Doha Agreement 2015, PLAC 6-type MRI,
 *     Neumann 2010 sagittal torque inversion, Harøy 2019 Copenhagen progression, and Red Flag screening
 */
import {
  ADD_ANATOMY_INFO,
  ADD_CLINICAL_PROCEDURES,
  ADD_INJURY_PATTERNS,
  DOHA_ENTITIES,
  DOHA_EXAM_MATRIX,
  GROIN_IMAGING_MODALITIES,
  GROIN_RED_FLAGS,
  INTERVENTION_SAFETY_RULES,
  MRI_AL_TYPES,
  MRI_CLEFT_SIGNS,
  PLAC_CLASSIFICATION,
  POST_DOHA_PRINCIPLES,
  PUBIC_APOPHYSIS_STAGES,
} from './addClinicalData.js';
import {
  ADD_NEUTRAL_POSE,
  ADD_QUICK_PRESETS,
  evaluateAddMovementAt,
  evaluateAddRehabExerciseAt,
  solveAdductorBiomechanics,
} from './addBiomechanics.js';
import {
  ADD_ASPETAR_KPIS,
  ADD_CAE_PROGRESSION_TABLE,
  ADD_DAILY_TRAFFIC_LIGHT,
  ADD_HAGOS_SELF_CHECK,
  ADD_REHAB_EXERCISES,
  ADD_REHAB_META,
  ADD_REHAB_ORDER,
  ADD_REHAB_PHASES,
  ADD_STRENGTH_STREAMS,
  ADD_THREE_PILLARS,
} from './addRehabData.js';
import {
  ADD_VISUAL_PRESETS,
  createAdductorRigPlugin,
  setAddMuscleOpacity,
} from './addRig.js';
import { bindInjuryVizBarEvents, renderInjuryVizBarHtml } from '../../core/pathologyViz.js';
import {
  getAddRefShort,
  renderAddAxialCrossSectionSvg,
  renderAddBiomechCurveSvg,
  renderAddRehabCurveSvg,
  renderAddRtsComparisonSvg,
  renderAddRtsTimelineSvg,
} from './addSvg.js';

const ADD_LAYER_CONFIGS = [
  { key: 'bones', label: '骨盆 / 耻骨联合盘 / 股骨', color: '#99f6e4' },
  { key: 'adductorLongus', label: '长收肌 (近端腱 + 扇形肌腹)', color: '#ec4899' },
  { key: 'plac', label: 'PLAC 复合体 (锥状肌/韧带/腹直肌)', color: '#fef3c7' },
  { key: 'deepAdductors', label: '深层内收 (耻骨肌/短收/大收肌)', color: '#f97316' },
  { key: 'gracilis', label: '股薄肌 (唯一双关节内收肌)', color: '#be185d' },
  { key: 'groinDiff', label: '鉴别层 (腹股沟韧带/髂腰肌/髋囊)', color: '#38bdf8' },
  { key: 'axialRing', label: '3D 横断面指示环', color: '#7dd3fc' },
];

const ADD_MOVEMENTS = [
  { id: 'badmintonLunge', titleZh: '羽毛球/网球跨步', dangerRange: [0.20, 0.42], riskZh: '高危 · 大外展伸够制动', whyZh: '后侧/撑地腿处于大外展 + 髋后伸 + 外旋瞬间，长收肌近端 MTJ 承受极限偏心拉应力。', linkedInjury: 'adductorLongusProx' },
  { id: 'changeOfDirection', titleZh: '急停侧切变向', dangerRange: [0.22, 0.44], riskZh: '高危 · 外展打滑风险', whyZh: '业余球类变向失衡打滑易将长收肌拉过生理耐受极限。', linkedInjury: 'adductorLongusProx' },
  { id: 'insideKick', titleZh: '足内侧传射动作', dangerRange: [0.18, 0.40], riskZh: '中高危 · 后摆外展预拉', whyZh: '后摆外旋拉紧 PLAC 与长收肌起点，前摆骤然内收产生高剪切力。', linkedInjury: 'placAvulsion' },
  { id: 'deepWideSquat', titleZh: '宽距深蹲反转', dangerRange: [0.36, 0.62], riskZh: '中危 · 屈髋 >60° 反转', whyZh: '大收肌与长收肌协同伸髋起立；若合并 FAI 前部撞击易诱发深部 C 字痛。', linkedInjury: 'hipJointFai' },
  { id: 'skatingPushoff', titleZh: '侧蹬滑行/滑雪', dangerRange: [0.24, 0.46], riskZh: '中高危 · 持续侧向负荷', whyZh: '宽外展角度反复推蹬累积诱发慢性内收肌与耻骨联合应力。', linkedInjury: 'chronicAdductorPain' },
];

export function createAdductorModule() {
  const rigPlugin = createAdductorRigPlugin();

  const state = {
    activeMode: 'anatomy',
    visualPreset: 'xrayDeepAdductors',
    biomechSubMode: 'free',
    pose: { ...ADD_NEUTRAL_POSE },
    activeMovementId: 'badmintonLunge',
    movementPhase: 0.30,
    isPlaying: true,
    playbackSpeed: 0.4,
    activeInjuryId: 'adductorLongusProx',
    injuryGrade: 2,
    injurySubTab: 'doha',
    injuryMomentPlaying: false,
    injuryMomentProgress: 1.0,
    showRedFlags: true,
    showPlacTable: false,
    showRtsOverview: false,
    rehabPhaseId: 'foundation',
    rehabExerciseId: 'supineSqueeze45',
    rehabProgress: 0.50,
    rehabPlaying: true,
    rehabSpeed: 0.4,
    rehabShowBodyGuide: true,
    rehabParamVal: 45,
    clinicalSubTab: 'exam', // 'exam' | 'imaging' | 'placCare'
    imagingFocus: null,
    clinicalProcedure: 'groinExamDoha',
    clinicalStepId: 'ge0_history',
    clinicalProgress: 0.10,
    clinicalPlaying: false,
    axialLevel: 0.32,
    currentBio: solveAdductorBiomechanics(ADD_NEUTRAL_POSE),
  };

  let ctx = null;

  function applyBio(bio, poseExtra = { bodyLeanDeg: 0, verticalLift: 0 }) {
    state.currentBio = bio;
    ctx.viewer.updatePose(bio.pose, poseExtra);
  }

  function applyRehabPose() {
    const ev = evaluateAddRehabExerciseAt(state.rehabExerciseId, state.rehabProgress, { paramVal: state.rehabParamVal });
    applyBio(ev, ev.poseExtra);
    ctx.viewer.setRehabPostureVisible(state.rehabShowBodyGuide);
  }

  function applyInjuryMomentPose(inj, t01 = 1.0) {
    const im = inj?.injuryMoment;
    if (!im) return;
    const t = Math.max(0, Math.min(1, t01));
    const lerpV = (a, b) => a + (b - a) * t;
    const pose = {
      hipFlexDeg: Math.round(lerpV(im.poseStart.hipFlexDeg, im.posePeak.hipFlexDeg)),
      kneeFlexDeg: Math.round(lerpV(im.poseStart.kneeFlexDeg, im.posePeak.kneeFlexDeg)),
      hipAbdDeg: Math.round(lerpV(im.poseStart.hipAbdDeg, im.posePeak.hipAbdDeg)),
      hipExtRotDeg: Math.round(lerpV(im.poseStart.hipExtRotDeg, im.posePeak.hipExtRotDeg)),
      pelvicTiltDeg: 0,
      loadContext: 'explosive',
    };
    ctx.viewer.setModuleState({ activeInjuryId: inj.id, injuryGrade: state.injuryGrade });
    applyBio(solveAdductorBiomechanics(pose));
  }

  function switchMode(modeId) {
    state.activeMode = modeId;
    state.injuryMomentPlaying = false;
    ctx.viewer.setModuleState({ activeInjuryId: null, clinicalActive: false, imagingFocus: null });
    ctx.viewer.setRehabPostureVisible(false);

    if (modeId === 'anatomy') {
      applyBio(solveAdductorBiomechanics(state.pose));
      ctx.applyVisualPreset(state.visualPreset);
      ctx.viewer.setCameraPreset('anteriorOblique');
      ctx.syncCameraButtons('anteriorOblique');
      ctx.setMobileSheetTitle('内收肌群与耻骨前 PLAC');
    } else if (modeId === 'biomech') {
      ctx.applyVisualPreset('xrayDeepAdductors');
      if (state.biomechSubMode === 'movement') {
        applyBio(evaluateAddMovementAt(state.activeMovementId, state.movementPhase));
      } else {
        applyBio(solveAdductorBiomechanics(state.pose));
      }
      ctx.viewer.setCameraPreset('anterior');
      ctx.syncCameraButtons('anterior');
      ctx.setMobileSheetTitle('多平面力学与扭矩反转');
    } else if (modeId === 'injury') {
      const inj = ADD_INJURY_PATTERNS.find((x) => x.id === state.activeInjuryId) || ADD_INJURY_PATTERNS[0];
      state.injuryMomentProgress = 1.0;
      ctx.applyVisualPreset('xrayDeepAdductors');
      applyInjuryMomentPose(inj, 1.0);
      ctx.viewer.setCameraPreset(inj.injuryMoment?.cameraPreset || 'anteriorOblique');
      ctx.syncCameraButtons(inj.injuryMoment?.cameraPreset || 'anteriorOblique');
      ctx.setMobileSheetTitle('Doha 腹股沟痛与红旗筛查');
    } else if (modeId === 'rehab') {
      ctx.applyVisualPreset('xrayDeepAdductors');
      const ex = ADD_REHAB_EXERCISES[state.rehabExerciseId] || ADD_REHAB_EXERCISES.supineSqueeze45;
      applyRehabPose();
      ctx.viewer.setCameraPreset(ex.cameraPreset);
      ctx.syncCameraButtons(ex.cameraPreset);
      ctx.setMobileSheetTitle('康复实验室 · Aspetar 2026 六阶段');
    } else if (modeId === 'clinical') {
      if (state.clinicalSubTab === 'imaging') {
        const focus = state.imagingFocus || 'obliquePlac';
        state.imagingFocus = focus;
        ctx.applyVisualPreset('dohaMap');
        ctx.viewer.setModuleState({ clinicalActive: false, imagingFocus: focus });
        applyBio(solveAdductorBiomechanics({ hipFlexDeg: 8, kneeFlexDeg: 10, hipAbdDeg: 8 }));
      } else {
        const procId = state.clinicalSubTab === 'placCare' ? 'placAvulsionCare' : 'groinExamDoha';
        state.clinicalProcedure = procId;
        state.imagingFocus = null;
        ctx.applyVisualPreset('placFocus');
        ctx.viewer.setModuleState({ clinicalActive: true, clinicalProcedure: procId, clinicalProgress: state.clinicalProgress, imagingFocus: null });
        applyBio(solveAdductorBiomechanics({ hipFlexDeg: procId === 'groinExamDoha' && state.clinicalProgress >= 0.2 && state.clinicalProgress < 0.4 ? 45 : 8, kneeFlexDeg: procId === 'groinExamDoha' && state.clinicalProgress >= 0.2 && state.clinicalProgress < 0.4 ? 90 : 12, hipAbdDeg: 6 }));
      }
      ctx.viewer.setCameraPreset('pubicClose');
      ctx.syncCameraButtons('pubicClose');
      ctx.setMobileSheetTitle('Doha 查体与多模态影像');
    }

    ctx.syncPlaybackBar();
    ctx.renderRightPanel();
    ctx.updateMiniTelemetry();
  }

  function renderBioMetricsHtml(bio) {
    return `
      <div class="sec-title">实时内收肌力学与矢状面反转（Neumann 2010）</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:11px;margin-bottom:6px;">
        <div class="prog-axis-row" style="border-left:3px solid #ec4899;">
          <strong>长收肌 AL (单关节)</strong><br/>${bio.muscles.adductorLongus.mtuDeltaPct > 0 ? '+' : ''}${bio.muscles.adductorLongus.mtuDeltaPct}% · 膝力臂 0.0 cm
        </div>
        <div class="prog-axis-row" style="border-left:3px solid #38bdf8;">
          <strong>股薄肌 GRA (双关节)</strong><br/>${bio.muscles.gracilis.mtuDeltaPct > 0 ? '+' : ''}${bio.muscles.gracilis.mtuDeltaPct}% · 膝力臂 ${bio.muscles.gracilis.kneeMomentArmCm} cm
        </div>
      </div>
      <div class="callout-box">
        矢状面角色：<strong>${bio.torqueRoleZh}</strong>（力臂 ${bio.muscles.adductorLongus.hipSagittalMaCm > 0 ? '+' : ''}${bio.muscles.adductorLongus.hipSagittalMaCm} cm）<br/>
        大收肌 AM：<strong>${bio.muscles.adductorMagnus.mtuDeltaPct > 0 ? '+' : ''}${bio.muscles.adductorMagnus.mtuDeltaPct}%</strong> · PLAC 张力指数：<strong>${bio.placTensionIdx}/100</strong>
      </div>
    `;
  }

  function renderRightPanelHtml() {
    if (state.activeMode === 'anatomy') {
      const alOp = Math.round((ctx.viewer.state.moduleState.alOpacity ?? 0.32) * 100);
      const deepOp = Math.round((ctx.viewer.state.moduleState.deepOpacity ?? 0.42) * 100);
      return `
        <div class="sec-card">
          <div class="sec-title">快速解剖观察模式 <span style="color:var(--text-muted);font-weight:500;">Schilders 2017 / Aspetar 2026</span></div>
          <div class="btn-grid">
            ${Object.entries(ADD_VISUAL_PRESETS).map(([k, v]) => `
              <button class="choice-btn ${state.visualPreset === k ? 'active' : ''}" data-ad-vpreset="${k}">${v.labelZh}</button>
            `).join('')}
          </div>
        </div>
        <div class="sec-card">
          <div class="sec-title">浅深肌层透视</div>
          <div class="slider-row">
            <div class="slider-label"><span>浅层长收肌 / 腹直肌透明度</span><span class="slider-val" id="ad-val-alop">${alOp}%</span></div>
            <input id="ad-sl-alop" type="range" min="0" max="100" value="${alOp}" />
          </div>
          <div class="slider-row">
            <div class="slider-label"><span>深层耻骨肌 / 短大收肌 / 股薄肌</span><span class="slider-val" id="ad-val-deepop">${deepOp}%</span></div>
            <input id="ad-sl-deepop" type="range" min="0" max="100" value="${deepOp}" />
          </div>
        </div>
        <div class="sec-card">
          <div class="sec-title">独立解剖层显隐</div>
          <div class="layer-grid">
            ${ADD_LAYER_CONFIGS.map((l) => `
              <label class="layer-toggle">
                <input type="checkbox" data-ad-layer="${l.key}" ${ctx.viewer.state.layers[l.key] !== false ? 'checked' : ''} />
                <span class="layer-dot" style="background:${l.color}"></span>
                <span>${l.label}</span>
              </label>
            `).join('')}
          </div>
        </div>
        <div class="sec-card">
          <div class="sec-title">同步四层面腹股沟/内收轴位断面</div>
          <div class="slider-row">
            <div class="slider-label"><span>耻骨 PLAC → 收肌结节裂孔</span><span class="slider-val" id="ad-val-axial">${Math.round(state.axialLevel * 100)}%</span></div>
            <input id="ad-sl-axial" type="range" min="0" max="100" value="${Math.round(state.axialLevel * 100)}" />
          </div>
          <div id="ad-axial-host">${renderAddAxialCrossSectionSvg(state.axialLevel)}</div>
        </div>
      `;
    }

    if (state.activeMode === 'biomech') {
      const bio = state.currentBio;
      const mov = ADD_MOVEMENTS.find((m) => m.id === state.activeMovementId) || ADD_MOVEMENTS[0];
      return `
        <div class="sec-card">
          <div class="seg-tabs">
            <button class="seg-btn ${state.biomechSubMode === 'free' ? 'active' : ''}" data-ad-bsub="free">多平面控制 (反转与零膝力臂)</button>
            <button class="seg-btn ${state.biomechSubMode === 'movement' ? 'active' : ''}" data-ad-bsub="movement">5 大日常运动与高危机制</button>
          </div>
        </div>
        ${state.biomechSubMode === 'free' ? `
          <div class="sec-card">
            <div class="sec-title">快捷姿态对比</div>
            <div class="btn-grid">
              ${ADD_QUICK_PRESETS.map((p) => `<button class="choice-btn" data-ad-preset="${p.id}">${p.labelZh}</button>`).join('')}
            </div>
            <div class="slider-row" style="margin-top:8px;">
              <div class="slider-label"><span>髋外展角 (Abduction · 致伤主轴)</span><span class="slider-val" id="ad-val-abd">${bio.pose.hipAbdDeg}°</span></div>
              <input id="ad-sl-abd" type="range" min="-15" max="50" value="${bio.pose.hipAbdDeg}" />
            </div>
            <div class="slider-row">
              <div class="slider-label"><span>髋屈曲角 (跨过 60° 扭矩反转!)</span><span class="slider-val" id="ad-val-hip">${bio.pose.hipFlexDeg}°</span></div>
              <input id="ad-sl-hip" type="range" min="-20" max="110" value="${bio.pose.hipFlexDeg}" />
            </div>
            <div class="slider-row">
              <div class="slider-label"><span>髋外旋角 (External Rotation)</span><span class="slider-val" id="ad-val-er">${bio.pose.hipExtRotDeg}°</span></div>
              <input id="ad-sl-er" type="range" min="-25" max="32" value="${bio.pose.hipExtRotDeg}" />
            </div>
            <div class="slider-row">
              <div class="slider-label"><span>膝屈曲角 (仅影响双关节股薄肌)</span><span class="slider-val" id="ad-val-knee">${bio.pose.kneeFlexDeg}°</span></div>
              <input id="ad-sl-knee" type="range" min="0" max="115" value="${bio.pose.kneeFlexDeg}" />
            </div>
            <div class="callout-box emerald" style="margin-top:6px;">
              双重规律验证：① 拖拉「膝屈曲 0°→90°」，<strong>长收肌 AL 严格不变（0.0 cm 膝力臂）</strong>而股薄肌显著缩短；② 拖拉「髋屈曲 10°→85°」，长收肌从<strong>协助屈髋反转协助伸髋</strong>！
            </div>
          </div>
        ` : `
          <div class="sec-card">
            <div class="btn-grid">
              ${ADD_MOVEMENTS.map((m) => `<button class="choice-btn ${m.id === mov.id ? 'active' : ''}" data-ad-mov="${m.id}">${m.titleZh}</button>`).join('')}
            </div>
            <div id="ad-danger-banner" class="callout-box ${(state.movementPhase >= mov.dangerRange[0] && state.movementPhase <= mov.dangerRange[1]) ? 'red' : ''}" style="margin-top:8px;">
              <strong>${(state.movementPhase >= mov.dangerRange[0] && state.movementPhase <= mov.dangerRange[1]) ? '⚠ 高危致伤瞬间 · ' : ''}${mov.riskZh}：</strong>${mov.whyZh}
              <div style="margin-top:5px;">
                <button class="speed-pill active" id="ad-btn-freeze-danger">定格高危瞬间</button>
                <button class="speed-pill" data-ad-jump-inj="${mov.linkedInjury}">查看对应损伤 →</button>
              </div>
            </div>
            <div id="ad-biomech-svg-host" style="margin-top:6px;">${renderAddBiomechCurveSvg(mov.id, state.movementPhase, mov.dangerRange)}</div>
          </div>
        `}
        <div class="sec-card" id="ad-live-metrics">${renderBioMetricsHtml(bio)}</div>
      `;
    }

    if (state.activeMode === 'injury') {
      const inj = ADD_INJURY_PATTERNS.find((x) => x.id === state.activeInjuryId) || ADD_INJURY_PATTERNS[0];
      const gSpec = inj.gradeSpecs[state.injuryGrade];
      return `
        ${renderInjuryVizBarHtml(ctx.viewer)}
        <div class="sec-card">
          <div class="btn-grid btn-grid-3" style="margin-bottom:6px;">
            <button class="choice-btn ${state.showRedFlags ? 'active' : ''}" id="ad-toggle-flags" style="text-align:center;">红旗必排清单</button>
            <button class="choice-btn ${state.showPlacTable ? 'active' : ''}" id="ad-toggle-plac" style="text-align:center;">PLAC 6 型表</button>
            <button class="choice-btn ${state.showRtsOverview ? 'active' : ''}" id="ad-toggle-rts" style="text-align:center;">7 类周期对比</button>
          </div>
          ${state.showRedFlags ? `
            <div class="callout-box red" style="margin-bottom:8px;">
              <strong>大众运动者腹股沟痛 · 红旗必排（Iqbal, Aspetar 2026）</strong>
              <ul class="info-list" style="margin-top:4px;">${GROIN_RED_FLAGS.map((rf) => `<li><strong>${rf.titleZh}：</strong>${rf.descZh}</li>`).join('')}</ul>
            </div>
          ` : ''}
          ${state.showPlacTable ? `
            <table class="bamic-table" style="margin-bottom:8px;">
              <thead><tr><th>PLAC 型</th><th>纤维软骨</th><th>锥-长连接</th><th>耻骨肌</th></tr></thead>
              <tbody>${PLAC_CLASSIFICATION.map((r) => `<tr><td><strong>${r.type}</strong></td><td>${r.fibro}</td><td>${r.pyAl}</td><td>${r.pect}</td></tr>`).join('')}</tbody>
            </table>
          ` : ''}
          ${state.showRtsOverview ? renderAddRtsComparisonSvg(inj.id) : ''}
          <div class="sec-title">7 大运动性腹股沟痛 / 损伤实体</div>
          <div class="btn-grid">
            ${ADD_INJURY_PATTERNS.map((p) => `<button class="choice-btn ${p.id === inj.id ? 'active' : ''}" data-ad-inj="${p.id}">${p.shortZh}</button>`).join('')}
          </div>
          <div class="sec-title" style="margin-top:8px;">严重度分级（临床 1–4 阶）</div>
          <div class="speed-pills">
            ${[1, 2, 3, 4].map((g) => `<button class="speed-pill ${state.injuryGrade === g ? 'active' : ''}" data-ad-grade="${g}">G${g} · ${inj.gradeSpecs[g].bamicCode}</button>`).join('')}
          </div>
          <div class="callout-box" style="margin-top:7px;">
            <strong>${inj.titleZh} · ${gSpec.bamicCode}</strong><br/>${gSpec.imagingDetailZh}
          </div>
          ${inj.injuryMoment ? `
            <div class="callout-box red" style="margin-top:7px;">
              <strong>致伤瞬间：${inj.injuryMoment.labelZh}</strong>
              <div style="font-size:11px;margin-top:3px;">
                <strong>峰值姿态：</strong>外展 ${inj.injuryMoment.posePeak.hipAbdDeg}° × 髋屈 ${inj.injuryMoment.posePeak.hipFlexDeg}° × 外旋 ${inj.injuryMoment.posePeak.hipExtRotDeg}°<br/>
                <strong>机制：</strong>${inj.injuryMoment.biomechTriggerZh}
              </div>
              <div class="speed-pills" style="margin-top:5px;">
                <button class="speed-pill active" id="ad-btn-play-moment">▶ 回放致伤瞬间</button>
                <button class="speed-pill" id="ad-btn-freeze-moment">定格峰值</button>
              </div>
            </div>
          ` : ''}
          <div style="margin-top:6px;">${renderAddRtsTimelineSvg(inj, state.injuryGrade)}</div>
        </div>
        <div class="sec-card">
          <div class="seg-tabs" style="margin-bottom:6px;">
            <button class="seg-btn ${state.injurySubTab === 'doha' ? 'active' : ''}" data-ad-itab="doha">Doha 实体对照</button>
            <button class="seg-btn ${state.injurySubTab === 'imaging' ? 'active' : ''}" data-ad-itab="imaging">MRI / 超声</button>
            <button class="seg-btn ${state.injurySubTab === 'tx' ? 'active' : ''}" data-ad-itab="tx">诊断与保守原则</button>
          </div>
          ${state.injurySubTab === 'doha' ? `
            <div style="display:grid;gap:4px;">
              ${DOHA_ENTITIES.map((de) => `
                <div class="prog-axis-row" style="border-left:3px solid ${de.color};font-size:11px;">
                  <strong>${de.nameZh}</strong>（${de.freqZh}）<br/>${de.criteriaZh}
                </div>
              `).join('')}
            </div>
            <p class="sec-sub" style="margin-top:6px;">Aspetar 2026 提示：Doha 实体常<strong>多项共存</strong>，务必结合日常功能与红旗综合判断而非孤立贴标签。</p>
          ` : state.injurySubTab === 'imaging' ? `
            <ul class="info-list">
              ${inj.mriFeatures.map((x) => `<li>[MRI] ${x}</li>`).join('')}
              ${inj.usFeatures.map((x) => `<li>[US] ${x}</li>`).join('')}
            </ul>
            <table class="bamic-table" style="margin-top:6px;">
              <thead><tr><th>AL MRI 分型 (Pardo 2026)</th><th>占比</th><th>特点</th></tr></thead>
              <tbody>${MRI_AL_TYPES.map((t) => `<tr><td><strong>${t.type}</strong></td><td>${t.freq}</td><td>${t.descZh}</td></tr>`).join('')}</tbody>
            </table>
            ${renderAddAxialCrossSectionSvg(inj.id === 'placAvulsion' || inj.id === 'pubicOsteitis' ? 0.12 : 0.34, inj.id, null, state.injuryGrade)}
          ` : `
            <p class="sec-sub"><strong>鉴别要点：</strong>${inj.diagnosis.differentialZh}</p>
            <p class="sec-sub"><strong>大众保守管理：</strong>${inj.treatment.conservativeZh}</p>
            <p class="sec-sub"><strong>手术/转诊边界：</strong>${inj.treatment.surgicalZh}</p>
          `}
          <div class="ref-chips" style="margin-top:8px;">
            ${inj.refs.map((rk) => `<button class="ref-chip" data-open-ref="${rk}">${getAddRefShort(rk)}</button>`).join('')}
          </div>
        </div>
      `;
    }

    if (state.activeMode === 'rehab') {
      const ex = ADD_REHAB_EXERCISES[state.rehabExerciseId] || ADD_REHAB_EXERCISES.supineSqueeze45;
      const phase = ADD_REHAB_PHASES.find((p) => p.id === state.rehabPhaseId) || ADD_REHAB_PHASES[0];
      const cc = ex.contrastControl;
      return `
        <div class="sec-card">
          <div class="sec-title">康复实验室 · Aspetar 2026 六阶段循证路径</div>
          <p class="sec-sub" style="margin-bottom:6px;">${ADD_REHAB_META.frameworkNoteZh}</p>
          <div style="display:grid;gap:4px;margin-bottom:7px;">
            ${ADD_THREE_PILLARS.map((pl) => `
              <div class="prog-axis-row" style="font-size:10.5px;">
                <strong>${pl.titleZh}：</strong>${pl.descZh}
              </div>
            `).join('')}
          </div>
          <div class="rehab-phase-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;">
            ${ADD_REHAB_PHASES.map((ph) => `
              <button class="rehab-phase-btn ${ph.id === phase.id ? 'active' : ''}" style="--phase-color:${ph.color};font-size:10.5px;padding:6px 4px;" data-ad-rphase="${ph.id}">${ph.shortZh}</button>
            `).join('')}
          </div>
          <div class="callout-box" style="margin-top:7px;">
            <strong>${phase.titleZh}</strong><br/>${phase.focusZh}
            <div class="speed-pills" style="margin-top:5px;">
              ${(phase.linkedExercises || []).map((eid) => `<button class="speed-pill" data-ad-rex="${eid}">联动：${ADD_REHAB_EXERCISES[eid]?.shortZh || eid}</button>`).join('')}
            </div>
          </div>
        </div>
        <div class="sec-card">
          <div class="sec-title">6 个专业 3D 动作示意（全零穿模闭链求解）</div>
          <div class="btn-grid rehab-ex-grid-3">
            ${ADD_REHAB_ORDER.map((id) => `<button class="choice-btn ${id === ex.id ? 'active' : ''}" data-ad-rex="${id}">${ADD_REHAB_EXERCISES[id].shortZh}</button>`).join('')}
          </div>
          <div class="provenance-row" style="margin-top:8px;">
            <span class="prov-badge paper">${ex.sourceBadgeZh}</span>
            <span class="prov-badge demo">${ex.badgeZh}</span>
          </div>
          <h4 style="font-size:13px;margin:4px 0;">${ex.titleZh}</h4>
          <p class="sec-sub" style="margin-bottom:5px;">${ex.paperBasisZh}</p>
          <div class="callout-box emerald" style="margin-bottom:6px;font-size:11px;">
            <strong>激活与路径定位：</strong>${ex.emgNoteZh}<br/>
            <strong>参考剂量：</strong>${ex.dosageZh}
          </div>
          <div class="acl-player-row" style="margin-bottom:6px;">
            <button id="ad-btn-rehab-play" class="play-btn">${state.rehabPlaying ? '⏸' : '▶'}</button>
            <button class="speed-pill" id="ad-btn-rehab-peak" style="margin-left:auto;">${ex.peakBtnLabelZh}</button>
            <span class="slider-val" id="ad-rehab-pct">${Math.round(state.rehabProgress * 100)}%</span>
          </div>
          <label class="layer-toggle" style="margin-bottom:6px;">
            <input type="checkbox" id="ad-chk-posture" ${state.rehabShowBodyGuide ? 'checked' : ''} />
            <span>显示简化全身姿势与训练器械（软球/镂空凳/弹力带/滑盘）</span>
          </label>
          <div class="slider-row">
            <div class="slider-label"><span>${cc.labelZh}</span><span class="slider-val" id="ad-val-rparam">${state.rehabParamVal}${cc.unit}</span></div>
            <input id="ad-sl-rparam" type="range" min="${cc.min}" max="${cc.max}" step="${cc.step}" value="${state.rehabParamVal}" />
            <div class="speed-pills">
              <button class="speed-pill ${state.rehabParamVal === cc.presetAVal ? 'active' : ''}" id="ad-btn-rparam-a">${cc.presetALabelZh}</button>
              <button class="speed-pill ${state.rehabParamVal === cc.presetBVal ? 'active' : ''}" id="ad-btn-rparam-b">${cc.presetBLabelZh}</button>
            </div>
          </div>
          <p class="sec-sub" style="margin:4px 0 8px;">${cc.explainZh}</p>
          <div id="ad-rehab-svg-host">${renderAddRehabCurveSvg(ex.id, state.rehabProgress, state.rehabParamVal, { band: ex.curveBand, shortZh: ex.shortZh })}</div>
          <div style="margin-top:8px;">
            <div style="font-size:11px;font-weight:700;color:var(--emerald);margin-bottom:4px;">动作要领</div>
            <ul class="info-list">${ex.postureCuesZh.map((c) => `<li>${c}</li>`).join('')}</ul>
            <div style="font-size:11px;font-weight:700;color:var(--accent);margin:6px 0 4px;">3D 透视观察重点</div>
            <ul class="info-list">${ex.observationTipsZh.map((c) => `<li>${c}</li>`).join('')}</ul>
          </div>
          <div class="ref-chips" style="margin-top:8px;">
            ${ex.refs.map((rk) => `<button class="ref-chip" data-open-ref="${rk}">${getAddRefShort(rk)}</button>`).join('')}
          </div>
        </div>
        <div class="sec-card">
          <div class="sec-title">Aspetar 2026 四大力量训练流</div>
          <div style="display:grid;gap:4px;margin-bottom:8px;">
            ${ADD_STRENGTH_STREAMS.map((st) => `
              <div class="prog-axis-row" style="font-size:10.7px;">
                <strong>${st.titleZh}</strong><br/>
                <span style="color:var(--text-muted);">${st.descZh}</span>
              </div>
            `).join('')}
          </div>
          <div class="sec-title">每日与每周两次进阶 KPI（含门诊/大众替代）</div>
          <div style="display:grid;gap:4px;margin-bottom:8px;">
            ${ADD_ASPETAR_KPIS.map((k) => `
              <div class="prog-axis-row" style="border-left:3px solid var(--accent);font-size:10.5px;">
                <strong>${k.cadenceZh} · ${k.metricZh}</strong><br/>
                标准：${k.thresholdZh}<br/>
                <span style="color:var(--text-muted);">大众替代：${k.recNoteZh}</span>
              </div>
            `).join('')}
          </div>
          <div class="sec-title">Harøy 2019 哥本哈根内收 3 级渐进</div>
          <div style="display:grid;gap:4px;margin-bottom:8px;">
            ${ADD_CAE_PROGRESSION_TABLE.map((r) => `
              <div class="prog-axis-row" style="font-size:10.6px;">
                <strong>${r.level}</strong> · ${r.leverZh}<br/>
                <span style="color:var(--text-muted);">${r.doseZh}（${r.targetZh}）</span>
              </div>
            `).join('')}
          </div>
          <div class="sec-title">24 小时疼痛红绿灯（0–10 NRS）</div>
          <div style="display:grid;gap:4px;margin-bottom:8px;">
            ${ADD_DAILY_TRAFFIC_LIGHT.map((z) => `
              <div class="prog-axis-row" style="border-left:3px solid ${z.color};font-size:10.6px;">
                <strong>${z.range} · ${z.labelZh}</strong>：${z.descZh}
              </div>
            `).join('')}
          </div>
          <div class="callout-box emerald" style="font-size:11px;">
            <strong>回归自评清单（HAGOS · Thorborg 2011）</strong>
            <ul class="info-list" style="margin-top:4px;">${ADD_HAGOS_SELF_CHECK.map((x) => `<li>${x}</li>`).join('')}</ul>
          </div>
        </div>
      `;
    }

    // Clinical & Imaging mode (3 sub-tabs: exam | imaging | placCare)
    const proc = ADD_CLINICAL_PROCEDURES[state.clinicalProcedure];
    const step = proc.steps.find((s) => s.id === state.clinicalStepId) || proc.steps[0];
    return `
      <div class="sec-card">
        <div class="seg-tabs">
          <button class="seg-btn ${state.clinicalSubTab === 'exam' ? 'active' : ''}" data-ad-ctab="exam">Doha 5 步查体</button>
          <button class="seg-btn ${state.clinicalSubTab === 'imaging' ? 'active' : ''}" data-ad-ctab="imaging">影像学评估</button>
          <button class="seg-btn ${state.clinicalSubTab === 'placCare' ? 'active' : ''}" data-ad-ctab="placCare">PLAC 与介入</button>
        </div>
      </div>
      ${state.clinicalSubTab === 'imaging' ? `
        <div class="sec-card">
          <div class="sec-title">多模态影像学评估（Pardo 2026 / Johnson &amp; Schilders 2026）</div>
          <p class="sec-sub" style="margin-bottom:6px;">点击任意影像模态可在 3D 视口中切换至对应解剖扫描靶区（光环指示）。</p>
          <div style="display:grid;gap:6px;">
            ${GROIN_IMAGING_MODALITIES.map((im) => `
              <div class="prog-axis-row" style="border-left:3px solid ${state.imagingFocus === im.focusKey ? 'var(--accent)' : 'var(--border)'};font-size:10.8px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <strong>${im.titleZh}</strong>
                  <button class="speed-pill ${state.imagingFocus === im.focusKey ? 'active' : ''}" data-ad-imgfocus="${im.focusKey}">3D 靶区</button>
                </div>
                <div style="color:var(--emerald);margin:2px 0;">${im.roleZh}</div>
                <div>${im.protocolZh}</div>
                <div style="color:var(--amber);margin-top:2px;">⚠ 误诊陷阱：${im.pitfallsZh}</div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="sec-card">
          <div class="sec-title">三大耻骨裂隙征对照（Pardo 2026 Table 5）</div>
          <div style="display:grid;gap:4px;margin-bottom:8px;">
            ${MRI_CLEFT_SIGNS.map((c) => `
              <div class="prog-axis-row" style="border-left:3px solid ${c.color};font-size:10.7px;">
                <strong>${c.nameZh}</strong> — ${c.entityZh}<br/>
                ${c.structZh}；<span style="color:var(--text-muted);">${c.prognosisZh}</span>
              </div>
            `).join('')}
          </div>
          <div class="sec-title">长收肌 MRI 病变分布（Pardo 2026 Table 4）</div>
          <table class="bamic-table" style="margin-bottom:8px;">
            <thead><tr><th>AL MRI 类型</th><th>占比</th><th>特点</th></tr></thead>
            <tbody>${MRI_AL_TYPES.map((t) => `<tr><td><strong>${t.type}</strong></td><td>${t.freq}</td><td>${t.descZh}</td></tr>`).join('')}</tbody>
          </table>
          <div class="sec-title">耻骨骨骺成熟阶段（青年防误诊 · Table 1）</div>
          <table class="bamic-table" style="margin-bottom:8px;">
            <thead><tr><th>阶段</th><th>生长板</th><th>骨化中心</th><th>提示</th></tr></thead>
            <tbody>${PUBIC_APOPHYSIS_STAGES.map((p) => `<tr><td><strong>${p.stage}</strong></td><td>${p.plateZh}</td><td>${p.centerZh}</td><td>${p.noteZh}</td></tr>`).join('')}</tbody>
          </table>
          ${renderAddAxialCrossSectionSvg(state.imagingFocus === 'obliquePlac' || state.imagingFocus === 'cleftSigns' ? 0.12 : 0.30, state.imagingFocus === 'cleftSigns' ? 'pubicOsteitis' : null, null, 2)}
          <div class="ref-chips" style="margin-top:8px;">
            ${['zoga2008', 'johnson2025', 'griffin2016', 'aspetar2026Groin'].map((rk) => `<button class="ref-chip" data-open-ref="${rk}">${getAddRefShort(rk)}</button>`).join('')}
          </div>
        </div>
      ` : `
        <div class="sec-card">
          <div class="sec-title">${proc.titleZh}</div>
          <p class="sec-sub" style="margin:0 0 6px;">${proc.introZh}</p>
          <div class="btn-grid">
            ${proc.steps.map((s) => `<button class="choice-btn ${s.id === step.id ? 'active' : ''}" data-ad-cstep="${s.id}">步骤 ${s.stepNum}</button>`).join('')}
          </div>
          <div class="acl-player-row" style="margin-top:8px;">
            <button id="ad-btn-clin-play" class="play-btn">${state.clinicalPlaying ? '⏸' : '▶'}</button>
            <input id="ad-sl-clin-prog" type="range" min="0" max="1000" value="${Math.round(state.clinicalProgress * 1000)}" />
            <span class="slider-val" id="ad-val-clin-prog">${Math.round(state.clinicalProgress * 100)}%</span>
          </div>
          <div class="phase-step-card" style="margin-top:8px;border-color:var(--emerald);">
            <h4>${step.titleZh}</h4>
            <p>${step.descZh}</p>
            <p><strong>关键标志：</strong>${step.landmarksZh}</p>
            <p style="color:var(--amber);"><strong>避坑要点：</strong>${step.pearlsZh}</p>
          </div>
          ${state.clinicalSubTab === 'exam' ? `
            <div class="sec-title" style="margin-top:8px;">Doha 共识后 4 项核心推理原则（King 2026）</div>
            <div style="display:grid;gap:4px;margin-bottom:8px;">
              ${POST_DOHA_PRINCIPLES.map((p) => `<div class="prog-axis-row" style="font-size:10.6px;"><strong>${p.titleZh}：</strong>${p.descZh}</div>`).join('')}
            </div>
            <div class="sec-title">结构化床旁检查矩阵（Bojovic 2026 Table 2）</div>
            <table class="bamic-table" style="margin-bottom:8px;">
              <thead><tr><th>检查域</th><th>内容</th><th>意义</th></tr></thead>
              <tbody>${DOHA_EXAM_MATRIX.map((r) => `<tr><td><strong>${r.domainZh}</strong></td><td>${r.checkZh}</td><td>${r.valueZh}</td></tr>`).join('')}</tbody>
            </table>
          ` : `
            <div class="callout-box red" style="margin:8px 0;">
              <strong>介入安全红线（Johnson &amp; Schilders 2026）</strong>
              <ul class="info-list" style="margin-top:4px;">${INTERVENTION_SAFETY_RULES.map((x) => `<li>${x}</li>`).join('')}</ul>
            </div>
            <table class="bamic-table" style="margin-bottom:8px;">
              <thead><tr><th>PLAC 型</th><th>纤维软骨</th><th>锥-长连接</th><th>耻骨肌</th></tr></thead>
              <tbody>${PLAC_CLASSIFICATION.map((r) => `<tr><td><strong>${r.type}</strong></td><td>${r.fibro}</td><td>${r.pyAl}</td><td>${r.pect}</td></tr>`).join('')}</tbody>
            </table>
          `}
          ${renderAddAxialCrossSectionSvg(proc.id === 'placAvulsionCare' ? 0.12 : 0.30, proc.id === 'placAvulsionCare' ? 'placAvulsion' : null, proc.id, 3)}
          <div class="ref-chips" style="margin-top:8px;">
            ${proc.refs.map((rk) => `<button class="ref-chip" data-open-ref="${rk}">${getAddRefShort(rk)}</button>`).join('')}
          </div>
        </div>
      `}
    `;
  }

  function bindRightPanelEvents(panelEl) {
    panelEl.querySelectorAll('[data-ad-vpreset]').forEach((b) => {
      b.addEventListener('click', () => {
        state.visualPreset = b.dataset.adVpreset;
        ctx.applyVisualPreset(state.visualPreset);
        ctx.renderRightPanel();
      });
    });
    panelEl.querySelector('#ad-sl-alop')?.addEventListener('input', (e) => {
      setAddMuscleOpacity(ctx.viewer, Number(e.target.value) / 100, undefined);
      panelEl.querySelector('#ad-val-alop').textContent = `${e.target.value}%`;
    });
    panelEl.querySelector('#ad-sl-deepop')?.addEventListener('input', (e) => {
      setAddMuscleOpacity(ctx.viewer, undefined, Number(e.target.value) / 100);
      panelEl.querySelector('#ad-val-deepop').textContent = `${e.target.value}%`;
    });
    panelEl.querySelectorAll('[data-ad-layer]').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        ctx.viewer.setLayerVisibility(chk.dataset.adLayer, e.target.checked);
        ctx.syncHiddenBadge();
      });
    });
    panelEl.querySelector('#ad-sl-axial')?.addEventListener('input', (e) => {
      const lvl = Number(e.target.value) / 100;
      state.axialLevel = lvl;
      ctx.viewer.setModuleState({ axialLevel: lvl });
      panelEl.querySelector('#ad-val-axial').textContent = `${e.target.value}%`;
      panelEl.querySelector('#ad-axial-host').innerHTML = renderAddAxialCrossSectionSvg(lvl);
    });

    // Biomech
    panelEl.querySelectorAll('[data-ad-bsub]').forEach((b) => {
      b.addEventListener('click', () => {
        state.biomechSubMode = b.dataset.adBsub;
        switchMode('biomech');
      });
    });
    const onFree = () => {
      state.pose = {
        ...state.pose,
        hipAbdDeg: Number(panelEl.querySelector('#ad-sl-abd').value),
        hipFlexDeg: Number(panelEl.querySelector('#ad-sl-hip').value),
        hipExtRotDeg: Number(panelEl.querySelector('#ad-sl-er').value),
        kneeFlexDeg: Number(panelEl.querySelector('#ad-sl-knee').value),
      };
      const bio = solveAdductorBiomechanics(state.pose);
      panelEl.querySelector('#ad-val-abd').textContent = `${state.pose.hipAbdDeg}°`;
      panelEl.querySelector('#ad-val-hip').textContent = `${state.pose.hipFlexDeg}°`;
      panelEl.querySelector('#ad-val-er').textContent = `${state.pose.hipExtRotDeg}°`;
      panelEl.querySelector('#ad-val-knee').textContent = `${state.pose.kneeFlexDeg}°`;
      applyBio(bio);
      ctx.updateMiniTelemetry();
      const box = panelEl.querySelector('#ad-live-metrics');
      if (box) box.innerHTML = renderBioMetricsHtml(bio);
    };
    ['#ad-sl-abd', '#ad-sl-hip', '#ad-sl-er', '#ad-sl-knee'].forEach((s) => panelEl.querySelector(s)?.addEventListener('input', onFree));
    panelEl.querySelectorAll('[data-ad-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        const p = ADD_QUICK_PRESETS.find((x) => x.id === b.dataset.adPreset);
        if (!p) return;
        state.pose = { ...p.pose };
        applyBio(solveAdductorBiomechanics(state.pose));
        ctx.renderRightPanel();
        ctx.updateMiniTelemetry();
      });
    });
    panelEl.querySelectorAll('[data-ad-mov]').forEach((b) => {
      b.addEventListener('click', () => {
        state.activeMovementId = b.dataset.adMov;
        const mov = ADD_MOVEMENTS.find((x) => x.id === state.activeMovementId);
        state.movementPhase = mov ? (mov.dangerRange[0] + mov.dangerRange[1]) * 0.5 : 0.3;
        state.isPlaying = true;
        applyBio(evaluateAddMovementAt(state.activeMovementId, state.movementPhase));
        ctx.syncPlaybackBar();
        ctx.renderRightPanel();
        ctx.updateMiniTelemetry();
      });
    });
    panelEl.querySelector('#ad-btn-freeze-danger')?.addEventListener('click', () => {
      const mov = ADD_MOVEMENTS.find((x) => x.id === state.activeMovementId);
      if (!mov) return;
      state.isPlaying = false;
      state.movementPhase = (mov.dangerRange[0] + mov.dangerRange[1]) * 0.5;
      applyBio(evaluateAddMovementAt(mov.id, state.movementPhase));
      ctx.syncPlaybackBar();
      ctx.updateMiniTelemetry();
    });
    panelEl.querySelectorAll('[data-ad-jump-inj]').forEach((b) => {
      b.addEventListener('click', () => {
        state.activeInjuryId = b.dataset.adJumpInj;
        ctx.setMode('injury');
      });
    });

    // Injury
    bindInjuryVizBarEvents(panelEl, ctx.viewer, () => ctx.renderRightPanel());
    panelEl.querySelector('#ad-toggle-flags')?.addEventListener('click', () => { state.showRedFlags = !state.showRedFlags; ctx.renderRightPanel(); });
    panelEl.querySelector('#ad-toggle-plac')?.addEventListener('click', () => { state.showPlacTable = !state.showPlacTable; ctx.renderRightPanel(); });
    panelEl.querySelector('#ad-toggle-rts')?.addEventListener('click', () => { state.showRtsOverview = !state.showRtsOverview; ctx.renderRightPanel(); });
    panelEl.querySelectorAll('[data-ad-inj]').forEach((b) => {
      b.addEventListener('click', () => {
        state.activeInjuryId = b.dataset.adInj;
        state.injuryMomentPlaying = false;
        const inj = ADD_INJURY_PATTERNS.find((x) => x.id === state.activeInjuryId);
        if (inj) {
          applyInjuryMomentPose(inj, 1.0);
          ctx.viewer.setCameraPreset(inj.injuryMoment?.cameraPreset || 'anteriorOblique');
          ctx.syncCameraButtons(inj.injuryMoment?.cameraPreset || 'anteriorOblique');
        }
        ctx.renderRightPanel();
        ctx.updateMiniTelemetry();
      });
    });
    panelEl.querySelector('#ad-btn-play-moment')?.addEventListener('click', () => {
      state.injuryMomentProgress = 0.0;
      state.injuryMomentPlaying = true;
      const inj = ADD_INJURY_PATTERNS.find((x) => x.id === state.activeInjuryId);
      if (inj) applyInjuryMomentPose(inj, 0.0);
      ctx.updateMiniTelemetry();
    });
    panelEl.querySelector('#ad-btn-freeze-moment')?.addEventListener('click', () => {
      state.injuryMomentPlaying = false;
      state.injuryMomentProgress = 1.0;
      const inj = ADD_INJURY_PATTERNS.find((x) => x.id === state.activeInjuryId);
      if (inj) applyInjuryMomentPose(inj, 1.0);
      ctx.updateMiniTelemetry();
    });
    panelEl.querySelectorAll('[data-ad-grade]').forEach((b) => {
      b.addEventListener('click', () => {
        const g = Number(b.dataset.adGrade);
        const inj = ADD_INJURY_PATTERNS.find((x) => x.id === state.activeInjuryId);
        const gs = inj?.gradeSpecs[g];
        if (gs && !gs.applicable && gs.redirectTarget) {
          state.activeInjuryId = gs.redirectTarget.injuryId;
          state.injuryGrade = gs.redirectTarget.grade;
        } else {
          state.injuryGrade = g;
        }
        const curInj = ADD_INJURY_PATTERNS.find((x) => x.id === state.activeInjuryId);
        if (curInj) applyInjuryMomentPose(curInj, 1.0);
        ctx.renderRightPanel();
      });
    });
    panelEl.querySelectorAll('[data-ad-itab]').forEach((b) => {
      b.addEventListener('click', () => { state.injurySubTab = b.dataset.adItab; ctx.renderRightPanel(); });
    });

    // Rehab
    panelEl.querySelectorAll('[data-ad-rphase]').forEach((b) => {
      b.addEventListener('click', () => { state.rehabPhaseId = b.dataset.adRphase; ctx.renderRightPanel(); });
    });
    panelEl.querySelectorAll('[data-ad-rex]').forEach((b) => {
      b.addEventListener('click', () => {
        const ex = ADD_REHAB_EXERCISES[b.dataset.adRex];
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
    panelEl.querySelector('#ad-btn-rehab-play')?.addEventListener('click', (e) => {
      state.rehabPlaying = !state.rehabPlaying;
      e.currentTarget.textContent = state.rehabPlaying ? '⏸' : '▶';
      ctx.syncPlaybackBar();
    });
    panelEl.querySelector('#ad-btn-rehab-peak')?.addEventListener('click', () => {
      const ex = ADD_REHAB_EXERCISES[state.rehabExerciseId];
      state.rehabPlaying = false;
      state.rehabProgress = ex.peakProgress;
      applyRehabPose();
      ctx.syncPlaybackBar();
      ctx.updateMiniTelemetry();
      const pct = panelEl.querySelector('#ad-rehab-pct');
      if (pct) pct.textContent = `${Math.round(state.rehabProgress * 100)}%`;
    });
    panelEl.querySelector('#ad-chk-posture')?.addEventListener('change', (e) => {
      state.rehabShowBodyGuide = e.target.checked;
      ctx.viewer.setRehabPostureVisible(state.rehabShowBodyGuide);
    });
    const setParam = (val) => {
      const ex = ADD_REHAB_EXERCISES[state.rehabExerciseId];
      state.rehabParamVal = val;
      const sl = panelEl.querySelector('#ad-sl-rparam');
      if (sl) sl.value = String(val);
      panelEl.querySelector('#ad-val-rparam').textContent = `${val}${ex.contrastControl.unit}`;
      panelEl.querySelector('#ad-btn-rparam-a')?.classList.toggle('active', val === ex.contrastControl.presetAVal);
      panelEl.querySelector('#ad-btn-rparam-b')?.classList.toggle('active', val === ex.contrastControl.presetBVal);
      applyRehabPose();
      ctx.updateMiniTelemetry();
      const host = panelEl.querySelector('#ad-rehab-svg-host');
      if (host) host.innerHTML = renderAddRehabCurveSvg(ex.id, state.rehabProgress, state.rehabParamVal, { band: ex.curveBand, shortZh: ex.shortZh });
    };
    panelEl.querySelector('#ad-sl-rparam')?.addEventListener('input', (e) => setParam(Number(e.target.value)));
    panelEl.querySelector('#ad-btn-rparam-a')?.addEventListener('click', () => setParam(ADD_REHAB_EXERCISES[state.rehabExerciseId].contrastControl.presetAVal));
    panelEl.querySelector('#ad-btn-rparam-b')?.addEventListener('click', () => setParam(ADD_REHAB_EXERCISES[state.rehabExerciseId].contrastControl.presetBVal));

    // Clinical & Imaging
    const selectStep = (stepId) => {
      const proc = ADD_CLINICAL_PROCEDURES[state.clinicalProcedure];
      const st = proc.steps.find((s) => s.id === stepId) || proc.steps[0];
      state.clinicalStepId = st.id;
      state.clinicalProgress = (st.range[0] + st.range[1]) * 0.5;
      state.clinicalPlaying = false;
      state.imagingFocus = null;
      ctx.viewer.setModuleState({ clinicalActive: true, clinicalProcedure: proc.id, clinicalProgress: state.clinicalProgress, imagingFocus: null });
      if (proc.id === 'groinExamDoha') {
        if (st.stepNum === 2) applyBio(solveAdductorBiomechanics({ hipFlexDeg: 45, kneeFlexDeg: 90, hipAbdDeg: -6, loadContext: 'squeeze' }));
        else if (st.stepNum === 5) applyBio(solveAdductorBiomechanics({ hipFlexDeg: 90, kneeFlexDeg: 90, hipAbdDeg: -10, hipExtRotDeg: -20 }));
        else applyBio(solveAdductorBiomechanics({ hipFlexDeg: 10, kneeFlexDeg: 12, hipAbdDeg: 8 }));
      } else {
        applyBio(solveAdductorBiomechanics({ hipFlexDeg: 4, kneeFlexDeg: 10, hipAbdDeg: 16 }));
      }
      ctx.renderRightPanel();
      ctx.updateMiniTelemetry();
    };
    panelEl.querySelectorAll('[data-ad-ctab]').forEach((b) => {
      b.addEventListener('click', () => {
        state.clinicalSubTab = b.dataset.adCtab;
        state.clinicalPlaying = false;
        if (state.clinicalSubTab === 'imaging') {
          const focus = state.imagingFocus || 'obliquePlac';
          state.imagingFocus = focus;
          ctx.applyVisualPreset('dohaMap');
          ctx.viewer.setModuleState({ clinicalActive: false, imagingFocus: focus });
          applyBio(solveAdductorBiomechanics({ hipFlexDeg: 8, kneeFlexDeg: 10, hipAbdDeg: 8 }));
          ctx.viewer.setCameraPreset('pubicClose');
          ctx.syncCameraButtons('pubicClose');
          ctx.renderRightPanel();
          ctx.updateMiniTelemetry();
        } else {
          state.clinicalProcedure = state.clinicalSubTab === 'placCare' ? 'placAvulsionCare' : 'groinExamDoha';
          ctx.applyVisualPreset('placFocus');
          selectStep(ADD_CLINICAL_PROCEDURES[state.clinicalProcedure].steps[0].id);
        }
      });
    });
    panelEl.querySelectorAll('[data-ad-imgfocus]').forEach((b) => {
      b.addEventListener('click', () => {
        state.imagingFocus = b.dataset.adImgfocus;
        ctx.viewer.setModuleState({ clinicalActive: false, imagingFocus: state.imagingFocus });
        ctx.viewer.setCameraPreset(state.imagingFocus === 'hipFaiDunn' ? 'anteriorOblique' : 'pubicClose');
        ctx.syncCameraButtons(state.imagingFocus === 'hipFaiDunn' ? 'anteriorOblique' : 'pubicClose');
        ctx.renderRightPanel();
      });
    });
    panelEl.querySelectorAll('[data-ad-cstep]').forEach((b) => {
      b.addEventListener('click', () => selectStep(b.dataset.adCstep));
    });
    panelEl.querySelector('#ad-btn-clin-play')?.addEventListener('click', (e) => {
      state.clinicalPlaying = !state.clinicalPlaying;
      e.currentTarget.textContent = state.clinicalPlaying ? '⏸' : '▶';
    });
    panelEl.querySelector('#ad-sl-clin-prog')?.addEventListener('input', (e) => {
      state.clinicalPlaying = false;
      state.clinicalProgress = Number(e.target.value) / 1000;
      panelEl.querySelector('#ad-val-clin-prog').textContent = `${Math.round(state.clinicalProgress * 100)}%`;
      ctx.viewer.setModuleState({ clinicalProgress: state.clinicalProgress });
    });
  }

  return {
    id: 'adductor',
    brandSubZh: 'Adductor & Groin Lab · 长收肌/PLAC · Doha 分型与大众运动康复',
    modes: [
      { id: 'anatomy', label: '解剖与 PLAC', mobileLabel: '解剖' },
      { id: 'biomech', label: '多平面力学', mobileLabel: '力学' },
      { id: 'injury', label: '腹股沟痛/红旗', mobileLabel: '损伤' },
      { id: 'rehab', label: '康复实验室', mobileLabel: '康复' },
      { id: 'clinical', label: '查体与影像', mobileLabel: '查体/影像' },
    ],
    visualPresetsHud: [
      { id: 'fullAnatomy', label: '全层实体' },
      { id: 'xrayDeepAdductors', label: '透视深层' },
      { id: 'placFocus', label: '聚焦 PLAC' },
      { id: 'dohaMap', label: 'Doha 图谱' },
    ],
    cameraPresetsHud: [
      { id: 'anteriorOblique', label: '前斜' },
      { id: 'anterior', label: '前面' },
      { id: 'medial', label: '内侧' },
      { id: 'posterior', label: '后斜' },
      { id: 'pubicClose', label: '耻骨/PLAC' },
      { id: 'superiorPelvic', label: '前上' },
    ],
    mount(platformCtx) {
      ctx = platformCtx;
      ctx.viewer.mountRigPlugin(rigPlugin);
    },
    switchMode,
    getActiveMode: () => state.activeMode,
    getActiveVisualPreset: () => state.visualPreset,
    applyVisualPreset(key) {
      state.visualPreset = key;
      ctx.viewer.applyVisualPreset(key);
    },
    getAnatomyInfo: (id) => ADD_ANATOMY_INFO[id] || null,
    onRestoreAll() {
      ctx.viewer.restoreAllStructures();
      ctx.applyVisualPreset(state.visualPreset);
    },
    getPlaybackState() {
      if (state.activeMode === 'biomech' && state.biomechSubMode === 'movement') {
        return { visible: true, playing: state.isPlaying, progress: state.movementPhase, speed: state.playbackSpeed };
      }
      if (state.activeMode === 'rehab') {
        return { visible: true, playing: state.rehabPlaying, progress: state.rehabProgress, speed: state.rehabSpeed };
      }
      return { visible: false, playing: false, progress: 0, speed: 0.4 };
    },
    togglePlayPause() {
      if (state.activeMode === 'rehab') state.rehabPlaying = !state.rehabPlaying;
      else state.isPlaying = !state.isPlaying;
    },
    cycleSpeed() {
      const steps = [0.25, 0.4, 0.75, 1.0];
      if (state.activeMode === 'rehab') state.rehabSpeed = steps[(steps.indexOf(state.rehabSpeed) + 1) % steps.length];
      else state.playbackSpeed = steps[(steps.indexOf(state.playbackSpeed) + 1) % steps.length];
    },
    scrubProgress(p) {
      if (state.activeMode === 'rehab') {
        state.rehabPlaying = false;
        state.rehabProgress = p;
        applyRehabPose();
        const host = document.getElementById('ad-rehab-svg-host');
        const ex = ADD_REHAB_EXERCISES[state.rehabExerciseId];
        if (host && ex) host.innerHTML = renderAddRehabCurveSvg(ex.id, p, state.rehabParamVal, { band: ex.curveBand, shortZh: ex.shortZh });
        const pct = document.getElementById('ad-rehab-pct');
        if (pct) pct.textContent = `${Math.round(p * 100)}%`;
      } else if (state.activeMode === 'biomech' && state.biomechSubMode === 'movement') {
        state.isPlaying = false;
        state.movementPhase = p;
        applyBio(evaluateAddMovementAt(state.activeMovementId, p));
      }
    },
    tick(dt) {
      if (state.activeMode === 'biomech' && state.biomechSubMode === 'movement' && state.isPlaying) {
        state.movementPhase = (state.movementPhase + dt * state.playbackSpeed * 0.45) % 1;
        applyBio(evaluateAddMovementAt(state.activeMovementId, state.movementPhase));
        const banner = document.getElementById('ad-danger-banner');
        const mov = ADD_MOVEMENTS.find((m) => m.id === state.activeMovementId);
        if (banner && mov) {
          banner.classList.toggle('red', state.movementPhase >= mov.dangerRange[0] && state.movementPhase <= mov.dangerRange[1]);
        }
        return state.movementPhase;
      }
      if (state.activeMode === 'injury' && state.injuryMomentPlaying) {
        state.injuryMomentProgress = Math.min(1.0, state.injuryMomentProgress + dt * 0.65);
        const inj = ADD_INJURY_PATTERNS.find((x) => x.id === state.activeInjuryId);
        if (inj) applyInjuryMomentPose(inj, state.injuryMomentProgress);
        if (state.injuryMomentProgress >= 1.0) state.injuryMomentPlaying = false;
        ctx.updateMiniTelemetry();
        return null;
      }
      if (state.activeMode === 'rehab' && state.rehabPlaying) {
        state.rehabProgress = (state.rehabProgress + dt * state.rehabSpeed * 0.45) % 1;
        applyRehabPose();
        return state.rehabProgress;
      }
      if (state.activeMode === 'clinical' && state.clinicalPlaying) {
        state.clinicalProgress = (state.clinicalProgress + dt * 0.16) % 1;
        ctx.viewer.setModuleState({ clinicalProgress: state.clinicalProgress });
        const sl = document.getElementById('ad-sl-clin-prog');
        if (sl) sl.value = String(Math.round(state.clinicalProgress * 1000));
        const val = document.getElementById('ad-val-clin-prog');
        if (val) val.textContent = `${Math.round(state.clinicalProgress * 100)}%`;
      }
      return null;
    },
    renderMiniTelemetryHtml() {
      const b = state.currentBio;
      return `
        <div class="tele-row"><span>外展 / 髋屈</span><strong style="color:var(--accent)">${Math.round(b.pose.hipAbdDeg)}° / ${Math.round(b.pose.hipFlexDeg)}°</strong></div>
        <div class="tele-row"><span>AL ${b.muscles.adductorLongus.mtuDeltaPct > 0 ? '+' : ''}${b.muscles.adductorLongus.mtuDeltaPct}%</span><span>GRA ${b.muscles.gracilis.mtuDeltaPct > 0 ? '+' : ''}${b.muscles.gracilis.mtuDeltaPct}%</span></div>
        <div class="tele-row"><span>PLAC 张力</span><strong style="color:var(--emerald)">${b.placTensionIdx}/100</strong></div>
        <div class="tele-badge">${b.torqueRoleZh}</div>
      `;
    },
    renderRightPanelHtml,
    bindRightPanelEvents,
  };
}
