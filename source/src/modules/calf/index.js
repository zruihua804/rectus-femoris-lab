/**
 * modules/calf/index.js
 * Complete Calf / Triceps Surae Muscle Injury Lab module implementing the shared Lower Limb Platform contract:
 *   - 5 modes: anatomy | biomech | injury | rehab | clinical (Achilles Repair & Tennis Leg Dynamic US)
 *   - Highlights Gastrocnemius vs Soleus load bearing, Soleus 3-aponeurosis complex,
 *     twisted Achilles subtendons, Silfverskiöld knee-ankle coupling & Green 2022 6-phase rehab
 */
import {
  CALF_ANATOMY_INFO,
  CALF_CLINICAL_PROCEDURES,
  CALF_CLINICAL_TESTS,
  CALF_INJURY_PATTERNS,
  CALF_REFERENCES,
  GASTROC_VS_SOLEUS_TABLE,
  PEDRET_MG_TYPES,
  PRAKASH_GRADES,
} from './calfClinicalData.js';
import {
  CALF_NEUTRAL_POSE,
  CALF_QUICK_PRESETS,
  evaluateCalfMovementAt,
  evaluateCalfRehabExerciseAt,
  solveCalfBiomechanics,
} from './calfBiomechanics.js';
import {
  CALF_BAXTER_TIERS,
  CALF_DOSAGE_COMPARISON,
  CALF_HEEL_RISE_NORMS,
  CALF_LOAD_SELECTION_MATRIX,
  CALF_PAIN_MONITORING,
  CALF_PRENTICE_ACHILLES_MILESTONES,
  CALF_REHAB_EXERCISES,
  CALF_REHAB_META,
  CALF_REHAB_ORDER,
  CALF_REHAB_PHASES,
} from './calfRehabData.js';
import {
  CALF_VISUAL_PRESETS,
  createCalfRigPlugin,
  setCalfMuscleOpacity,
} from './calfRig.js';
import { bindInjuryVizBarEvents, renderInjuryVizBarHtml } from '../../core/pathologyViz.js';
import {
  getCalfRefShort,
  renderCalfAxialCrossSectionSvg,
  renderCalfBiomechCurveSvg,
  renderCalfRehabCurveSvg,
  renderCalfRtsComparisonSvg,
  renderCalfRtsTimelineSvg,
} from './calfSvg.js';

const CALF_LAYER_CONFIGS = [
  { key: 'bones', label: '胫骨 / 腓骨 / 跟骨结节 / 足弓', color: '#eae1cf' },
  { key: 'gastroc', label: '腓肠肌 (MG 内侧低位 / LG 外侧高位)', color: '#fb7185' },
  { key: 'gsInterface', label: '腓-比交界滑动面 (GS Interface)', color: '#22d3ee' },
  { key: 'soleus', label: '比目鱼肌 (CT 中央腱 + MA/LA)', color: '#c084fc' },
  { key: 'achilles', label: '小腿三头肌总腱 / 连续跟腱 (GA/FGA→跟骨)', color: '#f4efe2' },
  { key: 'plantaris', label: '跖肌腱 (Plantaris)', color: '#cbd5e1' },
  { key: 'synergists', label: '深后/外侧协同 (胫后/踇屈/腓骨)', color: '#10b981' },
  { key: 'energyFlow', label: '踝-膝能量传递矢量', color: '#38bdf8' },
  { key: 'axialRing', label: '3D 横断面指示环', color: '#7dd3fc' },
];

const CALF_MOVEMENTS = [
  { id: 'tennisPushoff', titleZh: '网球急起/Tennis Leg', dangerRange: [0.16, 0.36], riskZh: '高危 · 直膝强背屈爆发', whyZh: '直膝叠加突然踝背屈将 MG 推向极限张力并放大 GS 界面剪切，是典型 Tennis Leg 撕裂机制。', linkedInjury: 'mgMyoaponeurotic' },
  { id: 'distanceRunning', titleZh: '中长跑稳态周期', dangerRange: [0.15, 0.34], riskZh: '中高危 · 比目鱼肌 6.5–8×BW', whyZh: '屈膝中支撑期比目鱼肌承受远超腓肠肌的重复负荷，累积过载直击中央腱 (CT) 与 MA/LA。', linkedInjury: 'soleusCentralTendon' },
  { id: 'sprintAcceleration', titleZh: '起跑加速蹬伸', dangerRange: [0.18, 0.38], riskZh: '高危 · 高跟腱储能释放', whyZh: '高前倾角叠加急速背-跖屈转化产生巨大跟腱峰值张力与亚腱扭转剪切。', linkedInjury: 'achillesMtjRupture' },
  { id: 'cuttingDecel', titleZh: '急停变向制动', dangerRange: [0.22, 0.42], riskZh: '中高危 · 偏心急刹', whyZh: '踩停瞬间快速背屈考验 MG/FGA 与比目鱼肌协同制动能力。', linkedInjury: 'mgFreeAponeurosis' },
  { id: 'countermovementJump', titleZh: '下蹲纵跳 (CMJ)', dangerRange: [0.24, 0.44], riskZh: '中危 · 屈膝深预蹲', whyZh: '深屈膝 + 高背屈显著卸载 MG 但将比目鱼肌推至极佳长长度预拉伸。', linkedInjury: 'soleusMedialLatApo' },
];

export function createCalfModule() {
  const rigPlugin = createCalfRigPlugin();

  const state = {
    activeMode: 'anatomy',
    visualPreset: 'xrayAponeurosis',
    biomechSubMode: 'free',
    pose: { ...CALF_NEUTRAL_POSE },
    activeMovementId: 'tennisPushoff',
    movementPhase: 0.25,
    isPlaying: true,
    playbackSpeed: 0.4,
    activeInjuryId: 'soleusCentralTendon',
    injuryGrade: 2,
    injurySubTab: 'imaging',
    injuryMomentPlaying: false,
    injuryMomentProgress: 1.0,
    showComparePanel: false,
    showRtsOverview: false,
    showBaxterTable: true,
    showDosageTable: false,
    showPostOpTable: false,
    rehabPhaseId: 'phase2',
    rehabExerciseId: 'standingCalfRaise',
    rehabProgress: 0.50,
    rehabPlaying: true,
    rehabSpeed: 0.4,
    rehabShowBodyGuide: true,
    rehabParamVal: 4,
    clinicalProcedure: 'achillesRepair',
    clinicalStepId: 'ar1_expose',
    clinicalProgress: 0.14,
    clinicalPlaying: false,
    axialLevel: 0.44,
    currentBio: solveCalfBiomechanics(CALF_NEUTRAL_POSE),
  };

  let ctx = null;

  function applyBio(bio, poseExtra = { bodyLeanDeg: 0, verticalLift: 0 }) {
    state.currentBio = bio;
    ctx.viewer.updatePose(bio.pose, poseExtra, {
      energyDirection: bio.energyTransfer.direction,
      energyIntensity: bio.energyTransfer.intensity,
    });
  }

  function applyRehabPose() {
    const ev = evaluateCalfRehabExerciseAt(state.rehabExerciseId, state.rehabProgress, { paramVal: state.rehabParamVal });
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
      ankleDeg: Math.round(lerpV(im.poseStart.ankleDeg, im.posePeak.ankleDeg)),
      loadContext: im.posePeak.loadContext || 'explosivePush',
    };
    ctx.viewer.setModuleState({ activeInjuryId: inj.id, injuryGrade: state.injuryGrade });
    applyBio(solveCalfBiomechanics(pose));
  }

  function applyAchillesRepairPose(prog) {
    let ankleDeg = 0;
    if (prog >= 0.55 && prog <= 0.82) {
      const t = (prog - 0.55) / 0.27;
      const smooth = t * t * (3 - 2 * t);
      ankleDeg = Math.round(0 + (-20 - 0) * smooth);
    } else if (prog > 0.82) {
      ankleDeg = -20;
    }
    ctx.viewer.setModuleState({ clinicalActive: true, clinicalProcedure: state.clinicalProcedure, clinicalProgress: prog });
    applyBio(solveCalfBiomechanics({ hipFlexDeg: 0, kneeFlexDeg: 10, ankleDeg }));
  }

  function switchMode(modeId) {
    state.activeMode = modeId;
    state.injuryMomentPlaying = false;
    ctx.viewer.setModuleState({
      activeInjuryId: null,
      clinicalActive: false,
    });
    ctx.viewer.setRehabPostureVisible(false);

    if (modeId === 'anatomy') {
      applyBio(solveCalfBiomechanics(state.pose));
      ctx.applyVisualPreset(state.visualPreset);
      ctx.viewer.setCameraPreset('obliquePosterior');
      ctx.syncCameraButtons('obliquePosterior');
      ctx.setMobileSheetTitle('小腿三头肌分层解剖与腱膜');
    } else if (modeId === 'biomech') {
      ctx.applyVisualPreset('xrayAponeurosis');
      if (state.biomechSubMode === 'movement') {
        const ev = evaluateCalfMovementAt(state.activeMovementId, state.movementPhase);
        applyBio(ev);
      } else {
        applyBio(solveCalfBiomechanics(state.pose));
      }
      ctx.viewer.setCameraPreset('lateral');
      ctx.syncCameraButtons('lateral');
      ctx.setMobileSheetTitle('膝踝联动生物力学与动作');
    } else if (modeId === 'injury') {
      const inj = CALF_INJURY_PATTERNS.find((x) => x.id === state.activeInjuryId) || CALF_INJURY_PATTERNS[0];
      state.injuryMomentProgress = 1.0;
      ctx.applyVisualPreset('xrayAponeurosis');
      applyInjuryMomentPose(inj, 1.0);
      ctx.viewer.setCameraPreset(inj.injuryMoment?.cameraPreset || 'posterior');
      ctx.syncCameraButtons(inj.injuryMoment?.cameraPreset || 'posterior');
      ctx.setMobileSheetTitle('Prakash / Pedret 分型与损伤');
    } else if (modeId === 'rehab') {
      ctx.applyVisualPreset('xrayAponeurosis');
      const ex = CALF_REHAB_EXERCISES[state.rehabExerciseId] || CALF_REHAB_EXERCISES.standingCalfRaise;
      applyRehabPose();
      ctx.viewer.setCameraPreset(ex.cameraPreset);
      ctx.syncCameraButtons(ex.cameraPreset);
      ctx.setMobileSheetTitle('Green 2022 / Baxter 小腿康复');
    } else if (modeId === 'clinical') {
      ctx.applyVisualPreset('xrayAponeurosis');
      if (state.clinicalProcedure === 'achillesRepair') {
        applyAchillesRepairPose(state.clinicalProgress);
      } else {
        ctx.viewer.setModuleState({ clinicalActive: true, clinicalProcedure: state.clinicalProcedure, clinicalProgress: state.clinicalProgress });
        applyBio(solveCalfBiomechanics({ hipFlexDeg: 0, kneeFlexDeg: 10, ankleDeg: 12 }));
      }
      ctx.viewer.setCameraPreset('achillesClose');
      ctx.syncCameraButtons('achillesClose');
      ctx.setMobileSheetTitle('跟腱 Krackow 修复与动态超声');
    }

    ctx.syncPlaybackBar();
    ctx.renderRightPanel();
    ctx.updateMiniTelemetry();
  }

  function renderRightPanelHtml() {
    if (state.activeMode === 'anatomy') {
      const mgOp = Math.round((ctx.viewer.state.moduleState.mgOpacity ?? 0.28) * 100);
      const solOp = Math.round((ctx.viewer.state.moduleState.soleusOpacity ?? 0.34) * 100);
      return `
        <div class="sec-card">
          <div class="sec-title">快速解剖观察模式 <span style="color:var(--text-muted);font-weight:500;">Balius 2013 / Pękala 2017</span></div>
          <div class="btn-grid">
            ${Object.entries(CALF_VISUAL_PRESETS).map(([k, v]) => `
              <button class="choice-btn ${state.visualPreset === k ? 'active' : ''}" data-cf-vpreset="${k}">${v.labelZh}</button>
            `).join('')}
          </div>
        </div>
        <div class="sec-card">
          <div class="sec-title">深浅肌层透视（区分腓肠肌 vs 比目鱼肌）</div>
          <div class="slider-row">
            <div class="slider-label"><span>表层腓肠肌透明度 (MG/LG)</span><span class="slider-val" id="cf-val-mgop">${mgOp}%</span></div>
            <input id="cf-sl-mgop" type="range" min="0" max="100" value="${mgOp}" />
          </div>
          <div class="slider-row">
            <div class="slider-label"><span>深层比目鱼肌透明度 (透视 CT/MA/LA)</span><span class="slider-val" id="cf-val-solop">${solOp}%</span></div>
            <input id="cf-sl-solop" type="range" min="0" max="100" value="${solOp}" />
          </div>
        </div>
        <div class="sec-card">
          <div class="sec-title">独立解剖层显隐</div>
          <div class="layer-grid">
            ${CALF_LAYER_CONFIGS.map((l) => `
              <label class="layer-toggle">
                <input type="checkbox" data-cf-layer="${l.key}" ${ctx.viewer.state.layers[l.key] !== false ? 'checked' : ''} />
                <span class="layer-dot" style="background:${l.color}"></span>
                <span>${l.label}</span>
              </label>
            `).join('')}
          </div>
        </div>
        <div class="sec-card">
          <div class="sec-title">同步四层面后侧横断面（3D 环联动）</div>
          <div class="slider-row">
            <div class="slider-label"><span>近端腘窝 → 跟腱螺旋扭转区</span><span class="slider-val" id="cf-val-axial">${Math.round(state.axialLevel * 100)}%</span></div>
            <input id="cf-sl-axial" type="range" min="0" max="100" value="${Math.round(state.axialLevel * 100)}" />
          </div>
          <div id="cf-axial-host">${renderCalfAxialCrossSectionSvg(state.axialLevel)}</div>
        </div>
      `;
    }

    if (state.activeMode === 'biomech') {
      const bio = state.currentBio;
      const mov = CALF_MOVEMENTS.find((m) => m.id === state.activeMovementId) || CALF_MOVEMENTS[0];
      return `
        <div class="sec-card">
          <div class="seg-tabs">
            <button class="seg-btn ${state.biomechSubMode === 'free' ? 'active' : ''}" data-cf-bsub="free">自由膝踝联动 (Silfverskiöld)</button>
            <button class="seg-btn ${state.biomechSubMode === 'movement' ? 'active' : ''}" data-cf-bsub="movement">5 大动作与高危机制</button>
          </div>
        </div>
        ${state.biomechSubMode === 'free' ? `
          <div class="sec-card">
            <div class="sec-title">快捷姿态对比</div>
            <div class="btn-grid">
              ${CALF_QUICK_PRESETS.map((p) => `<button class="choice-btn" data-cf-preset="${p.id}">${p.labelZh}</button>`).join('')}
            </div>
            <div class="slider-row" style="margin-top:8px;">
              <div class="slider-label"><span>膝关节屈曲角 (Knee Flex)</span><span class="slider-val" id="cf-val-knee">${bio.pose.kneeFlexDeg}°</span></div>
              <input id="cf-sl-knee" type="range" min="0" max="115" value="${bio.pose.kneeFlexDeg}" />
            </div>
            <div class="slider-row">
              <div class="slider-label"><span>踝关节 (+背屈拉长 / -跖屈提踵)</span><span class="slider-val" id="cf-val-ankle">${bio.pose.ankleDeg}°</span></div>
              <input id="cf-sl-ankle" type="range" min="-42" max="32" value="${bio.pose.ankleDeg}" />
            </div>
            <div class="callout-box emerald" style="margin-top:6px;">
              验证单关节定律：固定踝角仅拖拉「膝屈曲 0°→90°」，<strong>比目鱼肌 (Soleus) 长度严格不变（膝力臂 0.0 cm）</strong>，而双关节 MG/LG 显著缩短并把承力重心移向比目鱼肌！
            </div>
          </div>
        ` : `
          <div class="sec-card">
            <div class="btn-grid">
              ${CALF_MOVEMENTS.map((m) => `<button class="choice-btn ${m.id === mov.id ? 'active' : ''}" data-cf-mov="${m.id}">${m.titleZh}</button>`).join('')}
            </div>
            <div id="cf-danger-banner" class="callout-box ${(state.movementPhase >= mov.dangerRange[0] && state.movementPhase <= mov.dangerRange[1]) ? 'red' : ''}" style="margin-top:8px;">
              <strong>${(state.movementPhase >= mov.dangerRange[0] && state.movementPhase <= mov.dangerRange[1]) ? '⚠ 正处于高危致伤瞬间！ · ' : ''}${mov.riskZh}：</strong>${mov.whyZh}
              <div style="margin-top:5px;">
                <button class="speed-pill active" id="cf-btn-freeze-danger">定格高危瞬间</button>
                <button class="speed-pill" data-cf-jump-inj="${mov.linkedInjury}">查看对应损伤 →</button>
              </div>
            </div>
            <div id="cf-biomech-svg-host" style="margin-top:6px;">${renderCalfBiomechCurveSvg(mov.id, state.movementPhase, mov.dangerRange)}</div>
          </div>
        `}
        <div class="sec-card" id="cf-live-metrics">
          ${renderBioMetricsHtml(bio)}
        </div>
      `;
    }

    if (state.activeMode === 'injury') {
      const inj = CALF_INJURY_PATTERNS.find((x) => x.id === state.activeInjuryId) || CALF_INJURY_PATTERNS[0];
      const gSpec = inj.gradeSpecs[state.injuryGrade];
      return `
        ${renderInjuryVizBarHtml(ctx.viewer)}
        <div class="sec-card">
          <div class="btn-grid" style="margin-bottom:6px;">
            <button class="choice-btn ${state.showComparePanel ? 'active' : ''}" id="cf-toggle-compare">腓肠肌 vs 比目鱼肌对照</button>
            <button class="choice-btn ${state.showRtsOverview ? 'active' : ''}" id="cf-toggle-rts">七亚型 RTS 对比图</button>
          </div>
          ${state.showComparePanel ? `
            <table class="prev-table" style="margin-bottom:8px;">
              <thead><tr><th>维度</th><th>腓肠肌 (MG/LG)</th><th>比目鱼肌 (Soleus)</th></tr></thead>
              <tbody>${GASTROC_VS_SOLEUS_TABLE.map((r) => `<tr><td><strong>${r.dim}</strong></td><td>${r.mg}</td><td>${r.sol}</td></tr>`).join('')}</tbody>
            </table>
          ` : ''}
          ${state.showRtsOverview ? renderCalfRtsComparisonSvg(inj.id) : ''}
          <div class="sec-title">7 大特异性小腿损伤模式</div>
          <div class="btn-grid">
            ${CALF_INJURY_PATTERNS.map((p) => `<button class="choice-btn ${p.id === inj.id ? 'active' : ''}" data-cf-inj="${p.id}">${p.shortZh}</button>`).join('')}
          </div>
          <div class="sec-title" style="margin-top:8px;">Prakash 2018 结缔组织 MRI 严重度分级（0–3 / 临床 1–4 阶）</div>
          <div class="speed-pills">
            ${[1, 2, 3, 4].map((g) => `<button class="speed-pill ${state.injuryGrade === g ? 'active' : ''}" data-cf-grade="${g}">G${g} · ${PRAKASH_GRADES[g - 1].rtpZh}</button>`).join('')}
          </div>
          <div class="callout-box" style="margin-top:7px;">
            <strong>${inj.titleZh} · ${gSpec.bamicCode}</strong><br/>${gSpec.imagingDetailZh}
          </div>
          ${inj.injuryMoment ? `
            <div class="callout-box red" style="margin-top:7px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <strong>致伤瞬间定义：${inj.injuryMoment.labelZh}</strong>
              </div>
              <div style="font-size:11px;margin-top:4px;">
                <strong>峰值姿态：</strong>膝 ${inj.injuryMoment.posePeak.kneeFlexDeg}° × 踝 ${inj.injuryMoment.posePeak.ankleDeg > 0 ? '+' : ''}${inj.injuryMoment.posePeak.ankleDeg}°（${inj.injuryMoment.phaseTypeZh}）<br/>
                <strong>失效机制：</strong>${inj.injuryMoment.biomechTriggerZh}<br/>
                <strong>易损靶区：</strong>${inj.injuryMoment.dangerHighlightZh}
              </div>
              <div class="speed-pills" style="margin-top:6px;">
                <button class="speed-pill active" id="cf-btn-play-moment">▶ 回放致伤瞬间</button>
                <button class="speed-pill" id="cf-btn-freeze-moment">定格断裂瞬间</button>
              </div>
            </div>
          ` : ''}
          <div style="margin-top:6px;">${renderCalfRtsTimelineSvg(inj, state.injuryGrade)}</div>
        </div>
        <div class="sec-card">
          <div class="seg-tabs" style="margin-bottom:6px;">
            <button class="seg-btn ${state.injurySubTab === 'imaging' ? 'active' : ''}" data-cf-itab="imaging">MRI / 超声</button>
            <button class="seg-btn ${state.injurySubTab === 'tx' ? 'active' : ''}" data-cf-itab="tx">诊断与治疗</button>
            <button class="seg-btn ${state.injurySubTab === 'rehab' ? 'active' : ''}" data-cf-itab="rehab">分型与检查</button>
          </div>
          ${state.injurySubTab === 'imaging' ? `
            <ul class="info-list">
              ${inj.mriFeatures.map((x) => `<li>[MRI] ${x}</li>`).join('')}
              ${inj.usFeatures.map((x) => `<li>[US] ${x}</li>`).join('')}
            </ul>
            ${renderCalfAxialCrossSectionSvg(inj.id === 'achillesMtjRupture' ? 0.88 : inj.id === 'mgFreeAponeurosis' ? 0.68 : 0.44, inj.id, null, state.injuryGrade)}
          ` : state.injurySubTab === 'tx' ? `
            <p class="sec-sub"><strong>鉴别要点：</strong>${inj.diagnosis.differentialZh}</p>
            <p class="sec-sub"><strong>保守管理：</strong>${inj.treatment.conservativeZh}</p>
            <p class="sec-sub"><strong>手术/介入边界：</strong>${inj.treatment.surgicalZh}</p>
          ` : `
            <div style="font-size:11px;font-weight:700;color:var(--accent);margin-bottom:4px;">Pedret 2020 · MG 超声 5 型分型</div>
            <ul class="info-list">${PEDRET_MG_TYPES.map((t) => `<li><strong>${t.code} ${t.nameZh}：</strong>${t.descZh}</li>`).join('')}</ul>
            <div style="font-size:11px;font-weight:700;color:var(--emerald);margin:6px 0 4px;">4 项核心临床检查</div>
            <ul class="info-list">${CALF_CLINICAL_TESTS.map((t) => `<li><strong>${t.nameZh}：</strong>${t.findingZh}</li>`).join('')}</ul>
          `}
          <div class="ref-chips" style="margin-top:8px;">
            ${inj.refs.map((rk) => `<button class="ref-chip" data-open-ref="${rk}">${getCalfRefShort(rk)}</button>`).join('')}
          </div>
        </div>
      `;
    }

    if (state.activeMode === 'rehab') {
      const ex = CALF_REHAB_EXERCISES[state.rehabExerciseId] || CALF_REHAB_EXERCISES.standingCalfRaise;
      const phase = CALF_REHAB_PHASES.find((p) => p.id === state.rehabPhaseId) || CALF_REHAB_PHASES[1];
      const cc = ex.contrastControl;
      return `
        <div class="sec-card">
          <div class="sec-title">Green 2022 小腿循证康复实验室（6 阶段路径）</div>
          <p class="sec-sub" style="margin-bottom:6px;">${CALF_REHAB_META.frameworkNoteZh}</p>
          <div class="rehab-phase-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;">
            ${CALF_REHAB_PHASES.map((ph) => `
              <button class="rehab-phase-btn ${ph.id === phase.id ? 'active' : ''}" style="--phase-color:${ph.color}" data-cf-rphase="${ph.id}">${ph.shortZh}</button>
            `).join('')}
          </div>
          <div class="callout-box" style="margin-top:7px;"><strong>${phase.titleZh}</strong><br/>${phase.focusZh}</div>
          <div style="display:grid;gap:5px;margin-top:6px;">
            ${CALF_LOAD_SELECTION_MATRIX.map((r) => `
              <div class="prog-axis-row" style="border-left:3px solid ${r.color};">
                <strong>${r.axisZh}</strong> · <span style="color:var(--text-muted)">${r.biasZh}</span><br/>
                <span style="font-size:10.3px;">${r.examplesZh}</span>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="sec-card">
          <div class="sec-title">6 个核心 3D 训练动作切换</div>
          <div class="btn-grid rehab-ex-grid-3">
            ${CALF_REHAB_ORDER.map((id) => `<button class="choice-btn ${id === ex.id ? 'active' : ''}" data-cf-rex="${id}">${CALF_REHAB_EXERCISES[id].shortZh}</button>`).join('')}
          </div>
          <div class="provenance-row" style="margin-top:8px;">
            <span class="prov-badge paper">${ex.sourceBadgeZh}</span>
            <span class="prov-badge demo">${ex.badgeZh}</span>
          </div>
          <h4 style="font-size:13px;margin:4px 0;">${ex.titleZh}</h4>
          <p class="sec-sub" style="margin-bottom:5px;">${ex.paperBasisZh}</p>
          ${ex.baxterTierZh ? `<div class="callout-box emerald" style="margin-bottom:5px;font-size:11px;"><strong>负荷分级：</strong>${ex.baxterTierZh}<br/><strong>剂量参考：</strong>${ex.protocolNoteZh}</div>` : ''}
          <div class="acl-player-row" style="margin-bottom:6px;">
            <button id="cf-btn-rehab-play" class="play-btn">${state.rehabPlaying ? '⏸' : '▶'}</button>
            <button class="speed-pill" id="cf-btn-rehab-peak" style="margin-left:auto;">${ex.peakBtnLabelZh}</button>
            <span class="slider-val" id="cf-rehab-pct">${Math.round(state.rehabProgress * 100)}%</span>
          </div>
          <label class="layer-toggle" style="margin-bottom:6px;">
            <input type="checkbox" id="cf-chk-posture" ${state.rehabShowBodyGuide ? 'checked' : ''} />
            <span>显示简化全身姿势与台阶/坐凳器械</span>
          </label>
          <div class="slider-row">
            <div class="slider-label"><span>${cc.labelZh}</span><span class="slider-val" id="cf-val-rparam">${state.rehabParamVal}${cc.unit}</span></div>
            <input id="cf-sl-rparam" type="range" min="${cc.min}" max="${cc.max}" step="${cc.step}" value="${state.rehabParamVal}" />
            <div class="speed-pills">
              <button class="speed-pill ${state.rehabParamVal === cc.presetAVal ? 'active' : ''}" id="cf-btn-rparam-a">${cc.presetALabelZh}</button>
              <button class="speed-pill ${state.rehabParamVal === cc.presetBVal ? 'active' : ''}" id="cf-btn-rparam-b">${cc.presetBLabelZh}</button>
            </div>
          </div>
          <p class="sec-sub" style="margin:4px 0 8px;">${cc.explainZh}</p>
          <div id="cf-rehab-svg-host">${renderCalfRehabCurveSvg(ex.id, state.rehabProgress, state.rehabParamVal, { band: ex.curveBand, shortZh: ex.shortZh })}</div>
          <div style="margin-top:8px;">
            <div style="font-size:11px;font-weight:700;color:var(--emerald);margin-bottom:4px;">临床动作要领（Coaching Cues）</div>
            <ul class="info-list">${ex.postureCuesZh.map((c) => `<li>${c}</li>`).join('')}</ul>
            <div style="font-size:11px;font-weight:700;color:var(--accent);margin:6px 0 4px;">3D 透视观察重点</div>
            <ul class="info-list">${ex.observationTipsZh.map((c) => `<li>${c}</li>`).join('')}</ul>
            <div style="font-size:11px;font-weight:700;color:var(--text);margin:6px 0 4px;">动作 4 时相分解</div>
            <div style="display:grid;gap:4px;">
              ${ex.phases.map((ph) => `<div class="prog-axis-row" style="font-size:10.8px;"><strong>${ph.nameZh}：</strong>${ph.descZh}</div>`).join('')}
            </div>
          </div>
          <div class="ref-chips" style="margin-top:8px;">
            ${ex.refs.map((rk) => `<button class="ref-chip" data-open-ref="${rk}">${getCalfRefShort(rk)}</button>`).join('')}
          </div>
        </div>
        <div class="sec-card">
          <div class="sec-title">循证康复剂量与负荷参考表（Prentice 7e / Baxter / Beyer）</div>
          <div class="btn-grid btn-grid-3" style="margin-bottom:7px;">
            <button class="choice-btn ${state.showBaxterTable ? 'active' : ''}" id="cf-btn-tab-baxter" style="text-align:center;">Baxter 四阶</button>
            <button class="choice-btn ${state.showDosageTable ? 'active' : ''}" id="cf-btn-tab-dosage" style="text-align:center;">HSR vs 离心</button>
            <button class="choice-btn ${state.showPostOpTable ? 'active' : ''}" id="cf-btn-tab-postop" style="text-align:center;">跟腱术后里程碑</button>
          </div>
          ${state.showBaxterTable ? `
            <p class="sec-sub" style="margin-bottom:4px;">Baxter et al. (2021) 跟腱负荷指数（50% 峰力 + 30% 冲量 + 20% 加载率）：</p>
            <div style="display:grid;gap:4px;">
              ${CALF_BAXTER_TIERS.map((bt) => `
                <div class="prog-axis-row" style="border-left:3px solid ${bt.color};font-size:10.8px;">
                  <strong>${bt.tier}（指数 ${bt.index} · ${bt.peakBw} BW）</strong><br/>${bt.examplesZh}
                </div>
              `).join('')}
            </div>
          ` : ''}
          ${state.showDosageTable ? `
            <table class="bamic-table">
              <thead><tr><th>维度</th><th>Beyer 2015 HSR</th><th>Alfredson 1998 离心</th></tr></thead>
              <tbody>${CALF_DOSAGE_COMPARISON.map((r) => `<tr><td><strong>${r.dim}</strong></td><td>${r.hsr}</td><td>${r.alf}</td></tr>`).join('')}</tbody>
            </table>
          ` : ''}
          ${state.showPostOpTable ? `
            <p class="sec-sub" style="margin-bottom:4px;">综合 Prentice 第 22 章（Halverson & Hirth 2020）、Willits 2010 与 Chimenti 2024 CPG：</p>
            <div style="display:grid;gap:4px;">
              ${CALF_PRENTICE_ACHILLES_MILESTONES.map((ms) => `
                <div class="prog-axis-row" style="border-left:3px solid var(--accent);font-size:10.8px;">
                  <strong>${ms.phaseZh}</strong><br/>${ms.detailZh}
                </div>
              `).join('')}
            </div>
          ` : ''}
          <div class="ref-chips" style="margin-top:8px;">
            ${['baxter2021', 'beyer2015', 'silbernagel2020', 'chimenti2024', 'halverson2020'].map((rk) => `<button class="ref-chip" data-open-ref="${rk}">${getCalfRefShort(rk)}</button>`).join('')}
          </div>
        </div>
        <div class="sec-card">
          <div class="sec-title">${CALF_PAIN_MONITORING.titleZh}</div>
          <div style="display:grid;gap:4px;">
            ${CALF_PAIN_MONITORING.zones.map((z) => `
              <div class="prog-axis-row" style="border-left:3px solid ${z.color};">
                <strong>${z.range} 分 · ${z.labelZh}</strong>：${z.descZh}
              </div>
            `).join('')}
          </div>
          <div class="callout-box emerald" style="margin-top:7px;">
            <strong>${CALF_HEEL_RISE_NORMS.titleZh}</strong><br/>${CALF_HEEL_RISE_NORMS.noteZh}
          </div>
        </div>
      `;
    }

    // Clinical / Surgical mode
    const proc = CALF_CLINICAL_PROCEDURES[state.clinicalProcedure];
    const step = proc.steps.find((s) => s.id === state.clinicalStepId) || proc.steps[0];
    return `
      <div class="sec-card">
        <div class="seg-tabs">
          <button class="seg-btn ${proc.id === 'achillesRepair' ? 'active' : ''}" data-cf-proc="achillesRepair">跟腱断裂 Krackow 修复</button>
          <button class="seg-btn ${proc.id === 'tennisLegUs' ? 'active' : ''}" data-cf-proc="tennisLegUs">Tennis Leg 动态超声鉴别</button>
        </div>
        <p class="sec-sub" style="margin:6px 0 0;">${proc.introZh}</p>
      </div>
      <div class="sec-card">
        <div class="sec-title">${proc.titleZh}</div>
        <div class="btn-grid">
          ${proc.steps.map((s) => `<button class="choice-btn ${s.id === step.id ? 'active' : ''}" data-cf-cstep="${s.id}">步骤 ${s.stepNum}</button>`).join('')}
        </div>
        <div class="acl-player-row" style="margin-top:8px;">
          <button id="cf-btn-clin-play" class="play-btn">${state.clinicalPlaying ? '⏸' : '▶'}</button>
          <input id="cf-sl-clin-prog" type="range" min="0" max="1000" value="${Math.round(state.clinicalProgress * 1000)}" />
          <span class="slider-val" id="cf-val-clin-prog">${Math.round(state.clinicalProgress * 100)}%</span>
        </div>
        <div class="phase-step-card" style="margin-top:8px;border-color:var(--emerald);">
          <h4 id="cf-clin-title">${step.titleZh}</h4>
          <p id="cf-clin-desc">${step.descZh}</p>
          <p id="cf-clin-lm"><strong>关键标志：</strong>${step.landmarksZh}</p>
          <p id="cf-clin-pearl" style="color:var(--amber);"><strong>避坑要点：</strong>${step.pearlsZh}</p>
        </div>
        ${renderCalfAxialCrossSectionSvg(proc.id === 'achillesRepair' ? 0.88 : 0.68, proc.id === 'achillesRepair' ? 'achillesMtjRupture' : 'mgFreeAponeurosis', proc.id, 3)}
        <div class="ref-chips" style="margin-top:8px;">
          ${proc.refs.map((rk) => `<button class="ref-chip" data-open-ref="${rk}">${getCalfRefShort(rk)}</button>`).join('')}
        </div>
      </div>
    `;
  }

  function renderBioMetricsHtml(bio) {
    return `
      <div class="sec-title">实时双肌承力与剪切趋势（Dorn 2012）</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:11px;margin-bottom:6px;">
        <div class="prog-axis-row" style="border-left:3px solid #fb7185;">
          <strong>MG 腓肠肌内侧</strong><br/>${bio.muscles.mg.mtuDeltaPct > 0 ? '+' : ''}${bio.muscles.mg.mtuDeltaPct}% · 膝力臂 ${bio.muscles.mg.kneeMomentArmCm} cm
        </div>
        <div class="prog-axis-row" style="border-left:3px solid #c084fc;">
          <strong>Soleus 比目鱼肌</strong><br/>${bio.muscles.soleus.mtuDeltaPct > 0 ? '+' : ''}${bio.muscles.soleus.mtuDeltaPct}% · 膝力臂 0.0 cm
        </div>
      </div>
      <div class="callout-box">
        承力占比：<strong>腓肠肌 ${bio.loadShare.gastrocPct}%</strong> vs <strong>比目鱼肌 ${bio.loadShare.soleusPct}%</strong> · 跟腱负荷趋势 <strong>~${bio.achillesForceBw}× BW</strong> · GS 界面剪切指数 <strong>${bio.gsInterfaceShearIdx}/100</strong>
      </div>
    `;
  }

  function bindRightPanelEvents(panelEl) {
    panelEl.querySelectorAll('[data-cf-vpreset]').forEach((b) => {
      b.addEventListener('click', () => {
        state.visualPreset = b.dataset.cfVpreset;
        ctx.applyVisualPreset(state.visualPreset);
        ctx.renderRightPanel();
      });
    });
    panelEl.querySelector('#cf-sl-mgop')?.addEventListener('input', (e) => {
      setCalfMuscleOpacity(ctx.viewer, Number(e.target.value) / 100, undefined);
      panelEl.querySelector('#cf-val-mgop').textContent = `${e.target.value}%`;
    });
    panelEl.querySelector('#cf-sl-solop')?.addEventListener('input', (e) => {
      setCalfMuscleOpacity(ctx.viewer, undefined, Number(e.target.value) / 100);
      panelEl.querySelector('#cf-val-solop').textContent = `${e.target.value}%`;
    });
    panelEl.querySelectorAll('[data-cf-layer]').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        ctx.viewer.setLayerVisibility(chk.dataset.cfLayer, e.target.checked);
        ctx.syncHiddenBadge();
      });
    });
    panelEl.querySelector('#cf-sl-axial')?.addEventListener('input', (e) => {
      const lvl = Number(e.target.value) / 100;
      state.axialLevel = lvl;
      ctx.viewer.setModuleState({ axialLevel: lvl });
      panelEl.querySelector('#cf-val-axial').textContent = `${e.target.value}%`;
      panelEl.querySelector('#cf-axial-host').innerHTML = renderCalfAxialCrossSectionSvg(lvl);
    });

    // Biomech
    panelEl.querySelectorAll('[data-cf-bsub]').forEach((b) => {
      b.addEventListener('click', () => {
        state.biomechSubMode = b.dataset.cfBsub;
        switchMode('biomech');
      });
    });
    const onFree = () => {
      state.pose = {
        ...state.pose,
        kneeFlexDeg: Number(panelEl.querySelector('#cf-sl-knee').value),
        ankleDeg: Number(panelEl.querySelector('#cf-sl-ankle').value),
      };
      const bio = solveCalfBiomechanics(state.pose);
      panelEl.querySelector('#cf-val-knee').textContent = `${state.pose.kneeFlexDeg}°`;
      panelEl.querySelector('#cf-val-ankle').textContent = `${state.pose.ankleDeg}°`;
      applyBio(bio);
      ctx.updateMiniTelemetry();
      const box = panelEl.querySelector('#cf-live-metrics');
      if (box) box.innerHTML = renderBioMetricsHtml(bio);
    };
    ['#cf-sl-knee', '#cf-sl-ankle'].forEach((s) => panelEl.querySelector(s)?.addEventListener('input', onFree));
    panelEl.querySelectorAll('[data-cf-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        const p = CALF_QUICK_PRESETS.find((x) => x.id === b.dataset.cfPreset);
        if (!p) return;
        state.pose = { ...p.pose };
        applyBio(solveCalfBiomechanics(state.pose));
        ctx.renderRightPanel();
        ctx.updateMiniTelemetry();
      });
    });
    panelEl.querySelectorAll('[data-cf-mov]').forEach((b) => {
      b.addEventListener('click', () => {
        state.activeMovementId = b.dataset.cfMov;
        const mov = CALF_MOVEMENTS.find((x) => x.id === state.activeMovementId);
        state.movementPhase = mov ? (mov.dangerRange[0] + mov.dangerRange[1]) * 0.5 : 0.25;
        state.isPlaying = true;
        applyBio(evaluateCalfMovementAt(state.activeMovementId, state.movementPhase));
        ctx.syncPlaybackBar();
        ctx.renderRightPanel();
        ctx.updateMiniTelemetry();
      });
    });
    panelEl.querySelector('#cf-btn-freeze-danger')?.addEventListener('click', () => {
      const mov = CALF_MOVEMENTS.find((x) => x.id === state.activeMovementId);
      if (!mov) return;
      state.isPlaying = false;
      state.movementPhase = (mov.dangerRange[0] + mov.dangerRange[1]) * 0.5;
      applyBio(evaluateCalfMovementAt(mov.id, state.movementPhase));
      ctx.syncPlaybackBar();
      ctx.updateMiniTelemetry();
    });
    panelEl.querySelectorAll('[data-cf-jump-inj]').forEach((b) => {
      b.addEventListener('click', () => {
        state.activeInjuryId = b.dataset.cfJumpInj;
        ctx.setMode('injury');
      });
    });

    // Injury
    panelEl.querySelector('#cf-toggle-compare')?.addEventListener('click', () => {
      state.showComparePanel = !state.showComparePanel;
      ctx.renderRightPanel();
    });
    bindInjuryVizBarEvents(panelEl, ctx.viewer, () => ctx.renderRightPanel());
    panelEl.querySelector('#cf-toggle-rts')?.addEventListener('click', () => {
      state.showRtsOverview = !state.showRtsOverview;
      ctx.renderRightPanel();
    });
    panelEl.querySelectorAll('[data-cf-inj]').forEach((b) => {
      b.addEventListener('click', () => {
        state.activeInjuryId = b.dataset.cfInj;
        state.injuryMomentPlaying = false;
        state.injuryMomentProgress = 1.0;
        const inj = CALF_INJURY_PATTERNS.find((x) => x.id === state.activeInjuryId);
        if (inj) {
          applyInjuryMomentPose(inj, 1.0);
          ctx.viewer.setCameraPreset(inj.injuryMoment?.cameraPreset || 'posterior');
          ctx.syncCameraButtons(inj.injuryMoment?.cameraPreset || 'posterior');
        }
        ctx.renderRightPanel();
        ctx.updateMiniTelemetry();
      });
    });
    panelEl.querySelector('#cf-btn-play-moment')?.addEventListener('click', () => {
      state.injuryMomentProgress = 0.0;
      state.injuryMomentPlaying = true;
      const inj = CALF_INJURY_PATTERNS.find((x) => x.id === state.activeInjuryId);
      if (inj) applyInjuryMomentPose(inj, 0.0);
      ctx.updateMiniTelemetry();
    });
    panelEl.querySelector('#cf-btn-freeze-moment')?.addEventListener('click', () => {
      state.injuryMomentPlaying = false;
      state.injuryMomentProgress = 1.0;
      const inj = CALF_INJURY_PATTERNS.find((x) => x.id === state.activeInjuryId);
      if (inj) applyInjuryMomentPose(inj, 1.0);
      ctx.updateMiniTelemetry();
    });
    panelEl.querySelectorAll('[data-cf-grade]').forEach((b) => {
      b.addEventListener('click', () => {
        const g = Number(b.dataset.cfGrade);
        const inj = CALF_INJURY_PATTERNS.find((x) => x.id === state.activeInjuryId);
        const gs = inj?.gradeSpecs[g];
        if (gs && !gs.applicable && gs.redirectTarget) {
          state.activeInjuryId = gs.redirectTarget.injuryId;
          state.injuryGrade = gs.redirectTarget.grade;
        } else {
          state.injuryGrade = g;
        }
        const curInj = CALF_INJURY_PATTERNS.find((x) => x.id === state.activeInjuryId);
        if (curInj) applyInjuryMomentPose(curInj, 1.0);
        ctx.renderRightPanel();
      });
    });
    panelEl.querySelectorAll('[data-cf-itab]').forEach((b) => {
      b.addEventListener('click', () => {
        state.injurySubTab = b.dataset.cfItab;
        ctx.renderRightPanel();
      });
    });

    // Rehab
    panelEl.querySelectorAll('[data-cf-rphase]').forEach((b) => {
      b.addEventListener('click', () => {
        state.rehabPhaseId = b.dataset.cfRphase;
        ctx.renderRightPanel();
      });
    });
    panelEl.querySelectorAll('[data-cf-rex]').forEach((b) => {
      b.addEventListener('click', () => {
        const ex = CALF_REHAB_EXERCISES[b.dataset.cfRex];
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
    panelEl.querySelector('#cf-btn-rehab-play')?.addEventListener('click', (e) => {
      state.rehabPlaying = !state.rehabPlaying;
      e.currentTarget.textContent = state.rehabPlaying ? '⏸' : '▶';
      ctx.syncPlaybackBar();
    });
    panelEl.querySelector('#cf-btn-rehab-peak')?.addEventListener('click', () => {
      const ex = CALF_REHAB_EXERCISES[state.rehabExerciseId];
      state.rehabPlaying = false;
      state.rehabProgress = ex.peakProgress;
      applyRehabPose();
      ctx.syncPlaybackBar();
      ctx.updateMiniTelemetry();
      const pct = panelEl.querySelector('#cf-rehab-pct');
      if (pct) pct.textContent = `${Math.round(state.rehabProgress * 100)}%`;
    });
    panelEl.querySelector('#cf-chk-posture')?.addEventListener('change', (e) => {
      state.rehabShowBodyGuide = e.target.checked;
      ctx.viewer.setRehabPostureVisible(state.rehabShowBodyGuide);
    });
    const setParam = (val) => {
      const ex = CALF_REHAB_EXERCISES[state.rehabExerciseId];
      state.rehabParamVal = val;
      const sl = panelEl.querySelector('#cf-sl-rparam');
      if (sl) sl.value = String(val);
      panelEl.querySelector('#cf-val-rparam').textContent = `${val}${ex.contrastControl.unit}`;
      panelEl.querySelector('#cf-btn-rparam-a')?.classList.toggle('active', val === ex.contrastControl.presetAVal);
      panelEl.querySelector('#cf-btn-rparam-b')?.classList.toggle('active', val === ex.contrastControl.presetBVal);
      applyRehabPose();
      ctx.updateMiniTelemetry();
      const host = panelEl.querySelector('#cf-rehab-svg-host');
      if (host) host.innerHTML = renderCalfRehabCurveSvg(ex.id, state.rehabProgress, state.rehabParamVal, { band: ex.curveBand, shortZh: ex.shortZh });
    };
    panelEl.querySelector('#cf-sl-rparam')?.addEventListener('input', (e) => setParam(Number(e.target.value)));
    panelEl.querySelector('#cf-btn-rparam-a')?.addEventListener('click', () => setParam(CALF_REHAB_EXERCISES[state.rehabExerciseId].contrastControl.presetAVal));
    panelEl.querySelector('#cf-btn-rparam-b')?.addEventListener('click', () => setParam(CALF_REHAB_EXERCISES[state.rehabExerciseId].contrastControl.presetBVal));

    panelEl.querySelector('#cf-btn-tab-baxter')?.addEventListener('click', () => {
      state.showBaxterTable = true;
      state.showDosageTable = false;
      state.showPostOpTable = false;
      ctx.renderRightPanel();
    });
    panelEl.querySelector('#cf-btn-tab-dosage')?.addEventListener('click', () => {
      state.showBaxterTable = false;
      state.showDosageTable = true;
      state.showPostOpTable = false;
      ctx.renderRightPanel();
    });
    panelEl.querySelector('#cf-btn-tab-postop')?.addEventListener('click', () => {
      state.showBaxterTable = false;
      state.showDosageTable = false;
      state.showPostOpTable = true;
      ctx.renderRightPanel();
    });

    // Clinical
    const selectStep = (stepId) => {
      const proc = CALF_CLINICAL_PROCEDURES[state.clinicalProcedure];
      const st = proc.steps.find((s) => s.id === stepId) || proc.steps[0];
      state.clinicalStepId = st.id;
      state.clinicalProgress = (st.range[0] + st.range[1]) * 0.5;
      state.clinicalPlaying = false;
      if (proc.id === 'achillesRepair') {
        applyAchillesRepairPose(state.clinicalProgress);
      } else {
        ctx.viewer.setModuleState({ clinicalActive: true, clinicalProcedure: proc.id, clinicalProgress: state.clinicalProgress });
      }
      ctx.renderRightPanel();
      ctx.updateMiniTelemetry();
    };
    panelEl.querySelectorAll('[data-cf-proc]').forEach((b) => {
      b.addEventListener('click', () => {
        state.clinicalProcedure = b.dataset.cfProc;
        selectStep(CALF_CLINICAL_PROCEDURES[state.clinicalProcedure].steps[0].id);
      });
    });
    panelEl.querySelectorAll('[data-cf-cstep]').forEach((b) => {
      b.addEventListener('click', () => selectStep(b.dataset.cfCstep));
    });
    panelEl.querySelector('#cf-btn-clin-play')?.addEventListener('click', (e) => {
      state.clinicalPlaying = !state.clinicalPlaying;
      e.currentTarget.textContent = state.clinicalPlaying ? '⏸' : '▶';
    });
    panelEl.querySelector('#cf-sl-clin-prog')?.addEventListener('input', (e) => {
      state.clinicalPlaying = false;
      state.clinicalProgress = Number(e.target.value) / 1000;
      panelEl.querySelector('#cf-val-clin-prog').textContent = `${Math.round(state.clinicalProgress * 100)}%`;
      if (state.clinicalProcedure === 'achillesRepair') {
        applyAchillesRepairPose(state.clinicalProgress);
      } else {
        ctx.viewer.setModuleState({ clinicalProgress: state.clinicalProgress });
      }
      ctx.updateMiniTelemetry();
    });
  }

  return {
    id: 'calf',
    brandSubZh: 'Calf Injury Lab · 腓肠肌/比目鱼肌三腱膜 · 连续统一跟腱 · Tennis Leg',
    modes: [
      { id: 'anatomy', label: '解剖与腱膜', mobileLabel: '解剖' },
      { id: 'biomech', label: '膝踝联动', mobileLabel: '力学' },
      { id: 'injury', label: '损伤与影像', mobileLabel: '损伤' },
      { id: 'rehab', label: '康复实验室', mobileLabel: '康复' },
      { id: 'clinical', label: '修复与超声', mobileLabel: '超声' },
    ],
    visualPresetsHud: [
      { id: 'fullAnatomy', label: '全层实体' },
      { id: 'xrayAponeurosis', label: '透视三腱膜' },
      { id: 'soleusFocus', label: '专看比目鱼' },
      { id: 'tendonSkeleton', label: '纯腱膜骨架' },
    ],
    cameraPresetsHud: [
      { id: 'obliquePosterior', label: '后斜' },
      { id: 'posterior', label: '后面' },
      { id: 'medial', label: '内侧' },
      { id: 'lateral', label: '外侧' },
      { id: 'soleusClose', label: '比目鱼' },
      { id: 'achillesClose', label: '跟腱' },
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
    getAnatomyInfo: (id) => CALF_ANATOMY_INFO[id] || null,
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
      if (state.activeMode === 'rehab') {
        state.rehabSpeed = steps[(steps.indexOf(state.rehabSpeed) + 1) % steps.length];
      } else {
        state.playbackSpeed = steps[(steps.indexOf(state.playbackSpeed) + 1) % steps.length];
      }
    },
    scrubProgress(p) {
      if (state.activeMode === 'rehab') {
        state.rehabPlaying = false;
        state.rehabProgress = p;
        applyRehabPose();
        const host = document.getElementById('cf-rehab-svg-host');
        const ex = CALF_REHAB_EXERCISES[state.rehabExerciseId];
        if (host && ex) host.innerHTML = renderCalfRehabCurveSvg(ex.id, p, state.rehabParamVal, { band: ex.curveBand, shortZh: ex.shortZh });
        const pct = document.getElementById('cf-rehab-pct');
        if (pct) pct.textContent = `${Math.round(p * 100)}%`;
      } else if (state.activeMode === 'biomech' && state.biomechSubMode === 'movement') {
        state.isPlaying = false;
        state.movementPhase = p;
        applyBio(evaluateCalfMovementAt(state.activeMovementId, p));
      }
    },
    tick(dt) {
      if (state.activeMode === 'biomech' && state.biomechSubMode === 'movement' && state.isPlaying) {
        state.movementPhase = (state.movementPhase + dt * state.playbackSpeed * 0.45) % 1;
        applyBio(evaluateCalfMovementAt(state.activeMovementId, state.movementPhase));
        const banner = document.getElementById('cf-danger-banner');
        const mov = CALF_MOVEMENTS.find((m) => m.id === state.activeMovementId);
        if (banner && mov) {
          const inDanger = state.movementPhase >= mov.dangerRange[0] && state.movementPhase <= mov.dangerRange[1];
          banner.classList.toggle('red', inDanger);
        }
        return state.movementPhase;
      }
      if (state.activeMode === 'injury' && state.injuryMomentPlaying) {
        state.injuryMomentProgress = Math.min(1.0, state.injuryMomentProgress + dt * 0.65);
        const inj = CALF_INJURY_PATTERNS.find((x) => x.id === state.activeInjuryId);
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
        if (state.clinicalProcedure === 'achillesRepair') {
          applyAchillesRepairPose(state.clinicalProgress);
        } else {
          ctx.viewer.setModuleState({ clinicalProgress: state.clinicalProgress });
        }
        const sl = document.getElementById('cf-sl-clin-prog');
        if (sl) sl.value = String(Math.round(state.clinicalProgress * 1000));
        const val = document.getElementById('cf-val-clin-prog');
        if (val) val.textContent = `${Math.round(state.clinicalProgress * 100)}%`;
        ctx.updateMiniTelemetry();
      }
      return null;
    },
    renderMiniTelemetryHtml() {
      const b = state.currentBio;
      return `
        <div class="tele-row"><span>膝 / 踝角</span><strong style="color:var(--accent)">${Math.round(b.pose.kneeFlexDeg)}° / ${Math.round(b.pose.ankleDeg)}°</strong></div>
        <div class="tele-row"><span>MG ${b.muscles.mg.mtuDeltaPct > 0 ? '+' : ''}${b.muscles.mg.mtuDeltaPct}%</span><span>SOL ${b.muscles.soleus.mtuDeltaPct > 0 ? '+' : ''}${b.muscles.soleus.mtuDeltaPct}%</span></div>
        <div class="tele-row"><span>承力 MG/SOL</span><strong style="color:var(--emerald)">${b.loadShare.gastrocPct}% / ${b.loadShare.soleusPct}%</strong></div>
        <div class="tele-badge">GS 剪切指数 ${b.gsInterfaceShearIdx} · ~${b.achillesForceBw}×BW</div>
      `;
    },
    renderRightPanelHtml,
    bindRightPanelEvents,
  };
}
