/**
 * modules/adductor/addRehabData.js
 * Professional Aspetar 2026 Groin & Adductor Rehabilitation Lab Framework
 * Grounded in Aspetar Sports Medicine Journal Vol. 15 (2026):
 *   - Power et al. (Acute Groin Injury Pathway — The Aspetar Way, pp. 498–505)
 *   - Palladino et al. (Athletic Groin Pain Rehabilitation — The Aspetar Way, pp. 506–513)
 *   - King et al. (2018, BJSM 205-patient intersegmental control cohort)
 *   - Hölmich et al. (1999, Lancet RCT), Harøy et al. (2019, BJSM CAE RCT),
 *     Serner et al. (2014 EMG / 2020 Criteria-Based RTS), Delahunt et al. (2011), Thorborg et al. (2011)
 * Adapted with practical clinic/gym-accessible surrogates so non-elite active adults still receive
 * full specialist-level criteria-based rehabilitation without needing lab force plates or GPS.
 */

export const ADD_REHAB_META = {
  frameworkNoteZh: '遵循 Aspetar 2026 六阶段循证路径（Power & Palladino 2026）与跨节段运动控制理念（King 2018）：不设死板周数，按「组织耐受度 × 客观 KPI 通关」推进。面向普通运动人群保留完整专业框架，同时提供无需测力台/GPS 的门诊与居家替代评估指标。',
  cautionZh: '先排红旗再进康复：出现夜间静息痛、单腿负重即痛、发热、包块或排尿异常时立即就医排查。',
};

// Aspetar 2026 Three-Pillar Functional Reasoning Model (Palladino 2026, pp. 506–508)
export const ADD_THREE_PILLARS = [
  {
    id: 'capacity',
    titleZh: '组织耐受度 (Tissue Capacity)',
    descZh: '以激惹度与每日 0°/45°/90° 挤压测试量化当前承力上限，决定切入阶段与训练量。',
  },
  {
    id: 'biomechanics',
    titleZh: '生物力学与跨节段控制 (Biomechanics)',
    descZh: '关注骨盆 drop、胸腰-髋分离与变向力线；King 2018 证明改善跨节段控制可令 >85% 患者无痛回归。',
  },
  {
    id: 'load',
    titleZh: '训练与生活负荷 (Training Load)',
    descZh: '“静息痛消失 ≠ 问题解决”（Rest can look like recovery）：需渐进暴露跑跳与变向，避免停练复发。',
  },
];

// Authentic Aspetar 2026 Six-Phase Pathway (Power 2026 Fig. 1 & Palladino 2026 Fig. 1)
export const ADD_REHAB_PHASES = [
  {
    id: 'foundation',
    order: 1,
    shortZh: '1. 基础修复',
    titleZh: '阶段 1 · 基础修复 (Foundation: Repair & Restore)',
    color: '#ef4444',
    focusZh: '控制激惹度与日常活动疼痛（ADLs），建立早期等长内收耐受（0°/45°/90° 挤压）与基础腰-骨盆运动控制（通常 5 次/周温和微剂量）。',
    linkedExercises: ['supineSqueeze45', 'sideLyingAdduction'],
  },
  {
    id: 'reload',
    order: 2,
    shortZh: '2. 重建加载',
    titleZh: '阶段 2 · 重建加载 (Reload: Strength & Movement)',
    color: '#f59e0b',
    focusZh: '全幅度渐进强化、恢复左右肌力对称性，介入复合动作控制（宽蹲/弓步）与跑姿技术练习，准备通过改良 Thomas 跨线征解锁慢跑（约 3 次/周力量）。',
    linkedExercises: ['sideLyingAdduction', 'sumoSquatControl', 'sideLungeSlide'],
  },
  {
    id: 'accumulation',
    order: 3,
    shortZh: '3. 容积累积',
    titleZh: '阶段 3 · 容积累积 (Accumulation: Volume & Cable Kick)',
    color: '#eab308',
    focusZh: '线性跑量递增（>12 km/h 或个人轻松跑速度），导入弹力带/滑轮斜向踢摆作为首个爆发性内收刺激，并逐步加入计划内变向技术（COD mechanics）。',
    linkedExercises: ['standingBandAdduction', 'copenhagenAdduction', 'sideLungeSlide'],
  },
  {
    id: 'transition',
    order: 4,
    shortZh: '4. 专项过渡',
    titleZh: '阶段 4 · 专项过渡 (Transition: High-Speed & COD)',
    color: '#10b981',
    focusZh: '引入弧线跑（显著增大内侧腿额/水平面负荷）、高速度冲刺与高强度变向；角度递增优先于速度与量，斜跨/凌空类高负荷动作不连续两天训练。',
    linkedExercises: ['copenhagenAdduction', 'standingBandAdduction'],
  },
  {
    id: 'simulation',
    order: 5,
    shortZh: '5. 场景模拟',
    titleZh: '阶段 5 · 场景模拟 (Simulation: Game/Sport Intensity)',
    color: '#06b6d4',
    focusZh: '接近真实球局/赛事最坏场景暴露：无固定预判反应性变向、对抗/累态下保持技术质量与耐受；大众人群在此阶段完成完整无痛对抗热身与半场/全节奏参与。',
    linkedExercises: ['copenhagenAdduction', 'sideLungeSlide', 'sumoSquatControl'],
  },
  {
    id: 'resilience',
    order: 6,
    shortZh: '6. 韧性维护',
    titleZh: '阶段 6 · 韧性维护 (Resilience: Return to Performance)',
    color: '#38bdf8',
    focusZh: '回归并非终点！将动态热身与“收尾微强化”（如每周 1 次哥本哈根内收与多平面弓步）嵌入日常运动周计划，高强度课后留意 48–72 h 延迟酸痛反应。',
    linkedExercises: ['copenhagenAdduction', 'sumoSquatControl'],
  },
];

// Aspetar 2026 Four Strength Streams + Explosive Cable Kicking / Motor Control Notes
export const ADD_STRENGTH_STREAMS = [
  {
    id: 'adductor',
    titleZh: '① 内收肌孤立流 (Adductor)',
    descZh: '从短力臂/等长（45° 夹球）→ 主动向心（侧卧）→ 长力臂离心与高速度（哥本哈根/滑行）。',
    exerciseIds: ['supineSqueeze45', 'sideLyingAdduction', 'copenhagenAdduction'],
  },
  {
    id: 'hipFlexion',
    titleZh: '② 屈髋与前侧链流 (Hip Flexion / Cable Kick)',
    descZh: '弥补急性腹股沟伤后常见屈髋力衰减；弹力带/滑轮多角度摆腿（前摆 → 45° 斜跨）重建伸-屈爆发传递。',
    exerciseIds: ['standingBandAdduction'],
  },
  {
    id: 'compound',
    titleZh: '③ 复合下肢力线流 (Compound)',
    descZh: '宽距深蹲、弓步滑行整合大收肌伸髋反转（Neumann 2010）与骨盆-膝-踝协调。',
    exerciseIds: ['sumoSquatControl', 'sideLungeSlide'],
  },
  {
    id: 'agonist',
    titleZh: '④ 协同与骨盆稳定流 (Agonist / Supportive)',
    descZh: '同步强化臀中肌、外旋肌、躯干抗旋与髋屈-骨盆后倾解耦（补偿减少内收肌孤立过载）。',
    exerciseIds: ['sideLyingAdduction', 'standingBandAdduction'],
  },
];

// Aspetar 2026 Daily & Twice-Weekly KPIs (with clinic/recreational accessible equivalents!)
export const ADD_ASPETAR_KPIS = [
  {
    cadenceZh: '每日追踪 (Daily)',
    metricZh: '0° / 45° / 90° 内收挤压测试（含 0° 哥本哈根挤压变式）',
    thresholdZh: '疼痛平稳 ≤2–3/10，且 24 h 内回落基线（警惕次日晨僵加重）',
    recNoteZh: '居家无测力计只需固定软球/血压计袖带对比痛感与主观发力舒适度。',
  },
  {
    cadenceZh: '每日追踪 (Daily)',
    metricZh: '仰卧 vs 俯卧髋内旋 ROM（双体位对照）',
    thresholdZh: '双侧对称逐步恢复；无运动后进行性僵硬',
    recNoteZh: '仰卧受限但俯卧正常常提示软组织/神经肌肉保护性紧绷。',
  },
  {
    cadenceZh: '解锁直线跑前 (2次/周)',
    metricZh: '改良 Thomas 跨线征 (Crossover Sign)',
    thresholdZh: '无痛完成',
    recNoteZh: 'Aspetar 2026 关键入跑门槛，并结合日常快走/单腿微跳无痛。',
  },
  {
    cadenceZh: '解锁变向/踢球前 (2次/周)',
    metricZh: '同侧抗阻屈髋 + 长力臂斜跨测试 + 内收肌 LSI',
    thresholdZh: '抗阻测试无痛且内收力对称性 LSI ≥ 80%（长力臂斜跨往往最后正常化）',
    recNoteZh: '无手持测力仪时可对照双侧侧卧/短力臂哥本哈根无痛重复次数与主观费力感。',
  },
];

export const ADD_DAILY_TRAFFIC_LIGHT = [
  { range: '0–2 分', labelZh: '绿灯 · 正常进阶', color: '#10b981', descZh: '训练中微酸/可控，24 h 内完全回落且动作质量不走样，可按 KPI 渐进。' },
  { range: '3–4 分', labelZh: '黄灯 · 维持观察', color: '#f59e0b', descZh: '训练中轻痛但 24 h 内恢复；维持当前力臂/负荷，留意高负荷后 48–72 h 延迟反应。' },
  { range: '≥5 分', labelZh: '红灯 · 减载排查', color: '#ef4444', descZh: '静息痛、压痛或动作代偿明显升高；退回上一阶段并复核红旗与多实体共存。' },
];

export const ADD_CAE_PROGRESSION_TABLE = [
  { level: 'Level 1 · 初阶短力臂', leverZh: '侧撑垫托膝内侧（屈膝 ~78°，卸载股薄肌）', doseZh: '起步：2–3 组 × 5–8 次/侧，每周 2 次', targetZh: '疼痛 ≤3/10，建立近端等长-离心耐受' },
  { level: 'Level 2 · 中阶过渡', leverZh: '直膝小腿中下段支撑 / 低凳辅助', doseZh: '强化：2–3 组 × 6–10 次/侧，每周 2–3 次', targetZh: '逐步拉长内收力臂与离心负荷' },
  { level: 'Level 3 · 高阶维护', leverZh: '标准直膝哥本哈根（脚踝支撑）', doseZh: 'Harøy 2019 参考：3 组 × 12–15 次，回归后每周 1 次', targetZh: '整群 RCT 证实降低腹股沟问题风险 41%' },
];

export const ADD_HAGOS_SELF_CHECK = [
  '日常门槛：翻身、上下车、穿鞋袜与正常快走均无痛',
  'KPI 自评：0° / 45° 夹球挤压 ≥8/10 力度无熟悉腹股沟痛',
  '动态质量：单腿蹲/侧跨无明显骨盆掉髋 (pelvic drop) 或躯干代偿',
  '标准化量表：推荐使用 HAGOS（Thorborg 2011）每 4 周量化运动/日常/生活质量分值',
];

export const ADD_REHAB_ORDER = [
  'supineSqueeze45',
  'sideLyingAdduction',
  'standingBandAdduction',
  'copenhagenAdduction',
  'sideLungeSlide',
  'sumoSquatControl',
];

export const ADD_REHAB_EXERCISES = {
  supineSqueeze45: {
    id: 'supineSqueeze45',
    shortZh: '仰卧夹球等长',
    badgeZh: 'Foundation · 每日 KPI',
    sourceBadgeZh: 'Aspetar 2026 / Delahunt 2011',
    titleZh: '仰卧 0°/45°/90° 夹球等长收缩 (Adductor Squeeze)',
    titleEn: 'Supine 0°/45°/90° Isometric Adductor Squeeze',
    emgNoteZh: '中-高激活 · 兼具每日激惹度监测 KPI 功能（Delahunt 2011 / Palladino 2026）',
    dosageZh: '参考：3–5 组 × 10–30 s 温和保持（疼痛 ≤3/10），居家软球/厚枕即可执行；未规定固定周数。',
    cameraPreset: 'rehabSqueeze',
    peakProgress: 0.50,
    peakBtnLabelZh: '定格等长挤压 (50%)',
    paperBasisZh: '【文献依据】Delahunt 2011 证实屈髋 45° 可产生最大内收压力与激活；Aspetar 2026 将 0°/45°/90° 三角度夹球纳入每日痛感与耐受监控。',
    curveBand: { start: 0.15, end: 0.85, labelZh: '恒定角度等长保持' },
    contrastControl: {
      labelZh: '屈髋测试角度（0° 长力臂 / 45° 经典 / 90° 短力臂）',
      min: 0,
      max: 90,
      step: 45,
      unit: '°',
      defaultVal: 45,
      presetALabelZh: '屈髋 45° (经典 KPI)',
      presetAVal: 45,
      presetBLabelZh: '直腿 0° (长力臂挑战)',
      presetBVal: 0,
      explainZh: '早期先从 45° 或 90° 屈膝短力臂入手；切至 0° 直腿位时股薄肌与 PLAC 张力显著提高，用于评估中后期耐受！',
    },
    postureCuesZh: [
      '仰卧双脚踩平垫面（0° 直腿位脚跟轻贴垫），两膝间夹软球/厚枕稳合不脱落。',
      '匀速加力挤球，避免憋气或过度拱腰代偿。',
      '同步记录疼痛 0–10 分及疼痛具体位置，并与次日晨间对比。',
    ],
    observationTipsZh: [
      '切换「45°」与「0°」：长收肌受膝角影响为零（0.0 cm 膝力臂），而双关节股薄肌在 0° 位显著拉长！',
    ],
    phases: [
      { range: [0.0, 0.2], nameZh: 'Ⅰ. 摆位夹球 (0%–20%)', descZh: '骨盆中立，双膝贴实软球。' },
      { range: [0.2, 0.5], nameZh: 'Ⅱ. 渐进发力 (20%–50%)', descZh: '平稳增加内收力矩至无痛上限。' },
      { range: [0.5, 0.8], nameZh: 'Ⅲ. 等长保持 (50%–80%)', descZh: '均匀呼吸、监测发力对称性。' },
      { range: [0.8, 1.0], nameZh: 'Ⅳ. 控速放松 (80%–100%)', descZh: '缓慢卸载避免骤松。' },
    ],
    refs: ['delahunt2011', 'aspetar2026Groin'],
  },

  sideLyingAdduction: {
    id: 'sideLyingAdduction',
    shortZh: '侧卧内收抬腿',
    badgeZh: 'Foundation→Reload · 主动基础',
    sourceBadgeZh: 'Hölmich 1999 Lancet RCT',
    titleZh: '侧卧位直腿内收抬起 (Side-Lying Adduction)',
    titleEn: 'Active Side-Lying Hip Adduction',
    emgNoteZh: '中低负荷 · 衔接等长与站立/哥本哈根的关键过渡（Serner 2014）',
    dosageZh: '参考：2–3 组 × 10–15 次/侧，向心 2 s / 离心 3 s，可随耐受递增轻沙袋。',
    cameraPreset: 'rehabSideLying',
    peakProgress: 0.50,
    peakBtnLabelZh: '定格顶峰内收 (50%)',
    paperBasisZh: '【文献依据】Hölmich 1999《柳叶刀》证实主动内收肌力训练显著优于被动理疗；下方训练腿垂直抬起、上方腿屈膝前踩稳定骨盆。',
    curveBand: { start: 0.14, end: 0.60, labelZh: '主动向心抬起' },
    contrastControl: {
      labelZh: '下腿髋屈微调（0° 纯内收 vs 25° 舒适前屈）',
      min: 0,
      max: 30,
      step: 5,
      unit: '°',
      defaultVal: 0,
      presetALabelZh: '中立 0° (标准)',
      presetAVal: 0,
      presetBLabelZh: '微屈 25° (减张入门)',
      presetBVal: 25,
      explainZh: '微屈髋 25° 可适当卸载伸髋位前内侧初张力，适合早期伸展痛敏感者。',
    },
    postureCuesZh: [
      '侧卧于横向垫上，下方训练腿（解剖模型右腿）伸直悬离垫面，上方腿屈膝前踩稳定骨盆。',
      '躯干保持垂直不后仰，脚内缘垂直向上发力抬起。',
      '慢速 3 s 落回但不砸垫，避免借腰部摆动甩腿。',
    ],
    observationTipsZh: [
      '3D 透明视角可清晰观察长收肌扇形肌腹沿股骨粗线中 1/3 附着点在抬腿顶峰明显缩短增粗。',
    ],
    phases: [
      { range: [0.0, 0.14], nameZh: 'Ⅰ. 侧卧摆正 (0%–14%)', descZh: '上腿前踩锁稳骨盆。' },
      { range: [0.14, 0.44], nameZh: 'Ⅱ. 垂直抬起 (14%–44%)', descZh: '下腿内收离开垫面。' },
      { range: [0.44, 0.60], nameZh: 'Ⅲ. 顶峰控制 (44%–60%)', descZh: '确认大腿内侧集中发力。' },
      { range: [0.60, 1.0], nameZh: 'Ⅳ. 离心下放 (60%–100%)', descZh: '慢放维持连续张力。' },
    ],
    refs: ['holmich1999', 'serner2014'],
  },

  standingBandAdduction: {
    id: 'standingBandAdduction',
    shortZh: '弹力带内收/斜跨',
    badgeZh: 'Accumulation · 滑轮踢摆替代',
    sourceBadgeZh: 'Aspetar 2026 / Serner 2014',
    titleZh: '站立弹力带内收与 45° 斜跨踢摆 (Cable Kicking Alternative)',
    titleEn: 'Standing Lateral Band Adduction / Oblique Cross-Body Kick',
    emgNoteZh: '中高激活 · 对应 Aspetar 2026 爆发流“滑轮踢摆（前/45°/侧脚/斜跨）”居家版',
    dosageZh: '参考：3 组 × 10–12 次/侧；原则为“先增角度、再提速度与阻力”，斜跨日避免连续两天安排。',
    cameraPreset: 'rehabStanding',
    peakProgress: 0.48,
    peakBtnLabelZh: '定格内收顶峰 (48%)',
    paperBasisZh: '【文献依据】Power (Aspetar 2026, p. 503) 将多角度滑轮踢摆列为 Accumulation 阶段首个爆发性腹股沟刺激；弹力带外侧水平牵拉精准复现额面与斜跨负荷。',
    curveBand: { start: 0.14, end: 0.60, labelZh: '外侧抗阻内收/斜跨' },
    contrastControl: {
      labelZh: '运动平面切换（0° 纯内收 vs 45° 斜跨踢摆）',
      min: 0,
      max: 45,
      step: 15,
      unit: '°',
      defaultVal: 0,
      presetALabelZh: '0° 纯额面内收',
      presetAVal: 0,
      presetBLabelZh: '45° 斜跨踢摆 (进阶)',
      presetBVal: 45,
      explainZh: '0° 纯额面聚焦长收肌基础抗阻；切至 45° 斜跨则加入后摆伸髋预拉 + 前摆跨中线，模拟踢球/转身机制（需无痛解锁）！',
    },
    postureCuesZh: [
      '弹力带锚定于训练腿外侧立柱（拉力向外展方向），对侧腿稳定站立不塌髋。',
      '微屈膝约 14° 保证摆动脚尖不擦地，用大腿内侧主导拉过中线。',
      '回放时严控节奏，切勿被弹力带拽回导致急拉。',
    ],
    observationTipsZh: [
      '对比「0° 纯内收」与「45° 斜跨」下 PLAC 张力指数变化及后摆预拉瞬间。',
    ],
    phases: [
      { range: [0.0, 0.14], nameZh: 'Ⅰ. 外展/后摆预拉 (0%–14%)', descZh: '稳定骨盆建立初张力。' },
      { range: [0.14, 0.44], nameZh: 'Ⅱ. 主动拉过中线 (14%–44%)', descZh: '大腿内侧主导内收摆动。' },
      { range: [0.44, 0.60], nameZh: 'Ⅲ. 顶峰控制 (44%–60%)', descZh: '躯干保持直立不侧倾。' },
      { range: [0.60, 1.0], nameZh: 'Ⅳ. 离心控放 (60%–100%)', descZh: '平稳抵抗外展回弹。' },
    ],
    refs: ['serner2014', 'holmich1999', 'aspetar2026Groin'],
  },

  copenhagenAdduction: {
    id: 'copenhagenAdduction',
    shortZh: '渐进哥本哈根内收',
    badgeZh: 'Accumulation→Resilience · RCT',
    sourceBadgeZh: 'Harøy 2019 BJSM RCT',
    titleZh: '哥本哈根内收 (Copenhagen Adduction · 长/短力臂)',
    titleEn: 'Progressive Copenhagen Adduction Exercise (CAE)',
    emgNoteZh: '最高长收肌激活（~108% MVC，Serner 2014）· 降低腹股沟问题风险 41%',
    dosageZh: '参考：Level 1 短力臂屈膝 2–3 组 × 5–8 次 → 成熟后 Level 3 直膝并保留每周 1 次维护（Harøy 2019）。',
    cameraPreset: 'rehabCopenhagen',
    peakProgress: 0.48,
    peakBtnLabelZh: '定格水平顶峰 (48%)',
    paperBasisZh: '【文献依据】Harøy 2019 整群 RCT 证明 3 级渐进 CAE 可减少 41% 腹股沟问题；Aspetar 2026 将其贯穿 Accumulation 至 Resilience“收尾微强化”。',
    curveBand: { start: 0.14, end: 0.60, labelZh: '顶部支撑抬髋离心' },
    contrastControl: {
      labelZh: '力臂阶梯（78° 屈膝短力臂 vs 12° 直膝标准）',
      min: 8,
      max: 85,
      step: 5,
      unit: '°',
      defaultVal: 78,
      presetALabelZh: 'Level 1 · 屈膝 78°',
      presetAVal: 78,
      presetBLabelZh: 'Level 3 · 直膝 12°',
      presetBVal: 12,
      explainZh: '上方支撑腿架在镂空训练凳上，下方腿在凳下自由抬合无穿模！入门选屈膝短力臂保护膝内侧与股薄肌，进阶再直膝。',
    },
    postureCuesZh: [
      '上方工作腿稳架训练凳（入门垫膝部，高阶垫脚踝），下方腿自凳下空隙自由悬垂并上抬合拢。',
      '头-胸-骨盆成直线，避免骨盆前旋或塌腰。',
      '离心下沉慢控 3 s，膝内侧剧痛即降级力臂。',
    ],
    observationTipsZh: [
      '对比「78° 屈膝」与「12° 直膝」：长收肌长度不变，但股薄肌在直膝位拉长负荷骤增！',
    ],
    phases: [
      { range: [0.0, 0.14], nameZh: 'Ⅰ. 离心底端起势 (0%–14%)', descZh: '骨盆受控下沉、凳下腿准备上合。' },
      { range: [0.14, 0.45], nameZh: 'Ⅱ. 上腿夹压抬体 (14%–45%)', descZh: '内收肌发力将骨盆推回水平。' },
      { range: [0.45, 0.60], nameZh: 'Ⅲ. 水平顶峰稳定 (45%–60%)', descZh: '双腿轻合、核心稳锁。' },
      { range: [0.60, 1.0], nameZh: 'Ⅳ. 慢速离心下沉 (60%–100%)', descZh: '高张力控速回落。' },
    ],
    refs: ['haroy2019', 'serner2014', 'aspetar2026Groin'],
  },

  sideLungeSlide: {
    id: 'sideLungeSlide',
    shortZh: '侧向弓步滑行',
    badgeZh: 'Reload→Simulation · 外展离心',
    sourceBadgeZh: 'Serner 2019/2020 · King 2018',
    titleZh: '侧向弓步滑行 (Sliding Lateral Lunge)',
    titleEn: 'Controlled Eccentric Lateral Slide Lunge',
    emgNoteZh: '中-高激活 · 双足水平闭链模拟“跨步伸够”致伤机制',
    dosageZh: '参考：2–3 组 × 8–10 次/侧（脚踩滑盘或袜子），滑出 3 s / 拉回 2 s。',
    cameraPreset: 'rehabStanding',
    peakProgress: 0.50,
    peakBtnLabelZh: '定格外展最深处 (50%)',
    paperBasisZh: '【文献依据】Serner 2019 证实长收肌撕裂高发于快速外展伸够瞬间；闭链滑行重建大外展角度下的偏心制动与骨盆控制（King 2018）。',
    curveBand: { start: 0.14, end: 0.62, labelZh: '双足水平外展离心' },
    contrastControl: {
      labelZh: '外展滑行幅度（24° 早期 vs 42° 进阶长力臂）',
      min: 16,
      max: 44,
      step: 4,
      unit: '°',
      defaultVal: 28,
      presetALabelZh: '温和 24° (Reload)',
      presetAVal: 24,
      presetBLabelZh: '深幅 42° (进阶)',
      presetBVal: 42,
      explainZh: '闭链求解器保持双足同时平踩地面（滑盘随右足同步滑动），直腿侧长收肌与股薄肌承受平滑递增加载。',
    },
    postureCuesZh: [
      '直腿侧（模型右腿）踩滑盘向外滑开，重心稳落屈膝支撑侧臀部。',
      '双足始终水平踩地不垫脚尖，用内收肌平稳“拖”回中立。',
    ],
    observationTipsZh: [
      '观察外展最深处长收肌近端 MTJ 被大幅拉长且股骨附着点无任何分离悬空。',
    ],
    phases: [
      { range: [0.0, 0.14], nameZh: 'Ⅰ. 直立稳重心 (0%–14%)', descZh: '足底扎实抓地。' },
      { range: [0.14, 0.46], nameZh: 'Ⅱ. 控速侧滑外展 (14%–46%)', descZh: '支撑侧屈髋屈膝承重。' },
      { range: [0.46, 0.62], nameZh: 'Ⅲ. 最深端控制 (46%–62%)', descZh: '维持温和拉长张力。' },
      { range: [0.62, 1.0], nameZh: 'Ⅳ. 内收拉回中立 (62%–100%)', descZh: '避免猛然弹回代偿。' },
    ],
    refs: ['serner2019', 'serner2020', 'king2018'],
  },

  sumoSquatControl: {
    id: 'sumoSquatControl',
    shortZh: '宽距深蹲控制',
    badgeZh: 'Compound · 力矩反转',
    sourceBadgeZh: 'Aspetar 2026 / Neumann 2010',
    titleZh: '宽距深蹲控制（复合力量与矢状面反转）',
    titleEn: 'Wide-Stance Squat — Compound Control & Torque Inversion',
    emgNoteZh: '屈髋 >60° 后长收肌反转为辅助伸髋，与大收肌协同推起',
    dosageZh: '参考：3 组 × 8–12 次；若合并 FAI 前深部卡痛，缩窄站距并控制于无痛深度。',
    cameraPreset: 'rehabStanding',
    peakProgress: 0.50,
    peakBtnLabelZh: '定格蹲底反转 (50%)',
    paperBasisZh: '【文献依据】Aspetar 2026 复合运动控制流核心动作，结合 Neumann 2010 阐明内收肌群在深蹲底部承担重要伸髋协同贡献。',
    curveBand: { start: 0.25, end: 0.62, labelZh: '扭矩反转区 (>60°)' },
    contrastControl: {
      labelZh: '站距外展宽度（14° 窄距舒适 vs 34° 宽距强化）',
      min: 10,
      max: 36,
      step: 4,
      unit: '°',
      defaultVal: 26,
      presetALabelZh: '舒适窄距 14° (FAI 友好)',
      presetAVal: 14,
      presetBLabelZh: '宽距相扑 34° (内收强化)',
      presetBVal: 34,
      explainZh: '若蹲底出现腹股沟深部 C 字卡痛，缩窄站距与微调脚尖常能即刻缓解撞击！',
    },
    postureCuesZh: [
      '脚尖微外展约 18°，双膝沿脚尖轨迹稳定运行防内扣。',
      '保持躯干-骨盆协同控制，在无痛深度平稳推地起立。',
    ],
    observationTipsZh: [
      '关注屈髋跨过 60° 时长收肌从「协助屈髋」实时切换为「反转协助伸髋」。',
    ],
    phases: [
      { range: [0.0, 0.14], nameZh: 'Ⅰ. 站距对齐 (0%–14%)', descZh: '足弓稳定、核心轻锁。' },
      { range: [0.14, 0.46], nameZh: 'Ⅱ. 控速下蹲 (14%–46%)', descZh: '平稳跨过反转过渡区。' },
      { range: [0.46, 0.60], nameZh: 'Ⅲ. 底部无痛停顿 (46%–60%)', descZh: '避开深部卡痛硬压。' },
      { range: [0.60, 1.0], nameZh: 'Ⅳ. 伸髋推起 (60%–100%)', descZh: '臀-大收肌协同发力。' },
    ],
    refs: ['neumann2010', 'griffin2016', 'aspetar2026Groin'],
  },
};
