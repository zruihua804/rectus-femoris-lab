/**
 * modules/calf/calfRehabData.js
 * Evidence-based 6-phase Calf Rehabilitation Framework (Green et al. 2022),
 * Silbernagel 2007 Pain-Monitoring Model, Hébert-Losier 2017 Heel-Rise Norms,
 * and 6 dedicated 3D Rehab Exercises contrasting Straight-Knee (MG/GA) vs Bent-Knee (Soleus/CT).
 */

export const CALF_REHAB_META = {
  frameworkNoteZh: '依据 Green et al. (2022, Sports Med Open) 20 位国际专家共识 6 阶段路径：核心区别于大腿损伤在于必须将「直膝（腓肠肌/GA）」与「屈膝（比目鱼肌/中央腱）」双轨分离重建，并结合 Silbernagel (2007) 疼痛监测模型动态进阶。',
  cautionZh: '比目鱼肌中央腱（CT）与腓肠肌游离腱膜（FGA）愈合显著慢于浅表肌腹伤；严禁按单一“几周必定复出”时间表强行恢复跑步！',
};

export const CALF_REHAB_PHASES = [
  {
    id: 'phase1',
    order: 1,
    shortZh: '1. 早期控制',
    titleZh: '阶段 1 · 急性保护与早阶等长激活',
    color: '#ef4444',
    focusZh: '控制肿胀疼痛并恢复无跛行步态（必要时短期足跟垫减载，避免暴力拉筋），在 Silbernagel 0–2（可接受 ≤4/10）下尽早接入直膝/屈膝轻负荷等长跖屈。',
  },
  {
    id: 'phase2',
    order: 2,
    shortZh: '2. 负荷重建',
    titleZh: '阶段 2 · 双轨分离力量重建（直膝 vs 屈膝）',
    color: '#f59e0b',
    focusZh: '严格按 O’Neill 2019 与 Alfredson 1998 双轨配置：直膝站立提踵重建腓肠肌与 GA；坐姿/屈膝负重提踵重点重建比目鱼肌耐力与中央腱承载力。',
  },
  {
    id: 'phase3',
    order: 3,
    shortZh: '3. 全幅离心',
    titleZh: '阶段 3 · 台阶大负荷慢速离心与耐力',
    color: '#eab308',
    focusZh: '逐步解锁全幅背屈位台阶离心训练（Alfredson 直膝+屈膝），以 Hébert-Losier 2017 单腿提踵常模及双侧对称性跟踪耐力恢复。',
  },
  {
    id: 'phase4',
    order: 4,
    shortZh: '4. 弹性 SSC',
    titleZh: '阶段 4 · 牵伸-缩短周期 (SSC) 与刚度重建',
    color: '#10b981',
    focusZh: '从慢速力量过渡至快速弹性储能释放（双腿/单腿原位 Pogo 小跳、墙推加速驱动），训练跟腱螺旋亚腱弹性刚度。',
  },
  {
    id: 'phase5',
    order: 5,
    shortZh: '5. 跑步渐进',
    titleZh: '阶段 5 · 耐力跑与高速冲刺暴露',
    color: '#38bdf8',
    focusZh: '先恢复稳态慢跑（比目鱼肌承担 6.5–8× BW 高容量负荷），确认次日晨僵无加重后再逐级开放高速冲刺与急停变向。',
  },
  {
    id: 'phase6',
    order: 6,
    shortZh: '6. 赛场预防',
    titleZh: '阶段 6 · 重返赛场与长期微剂量维护',
    color: '#a78bfa',
    focusZh: '达成双侧直/屈膝力量与提踵耐力高度对称且无心理顾虑；回归后持续保留每周直膝＋屈膝双轨负荷维护预防复发（Green 2020）。',
  },
];

export const CALF_LOAD_SELECTION_MATRIX = [
  {
    axisZh: '直膝主导（Straight-Knee）',
    biasZh: '高募集 MG / LG / FGA（跨膝保持伸长）',
    examplesZh: '站立直膝提踵 · Alfredson 直膝台阶离心',
    color: '#f43f5e',
  },
  {
    axisZh: '屈膝主导（Bent-Knee）',
    biasZh: '卸载腓肠肌，聚焦 Soleus / 中央腱 (CT)',
    examplesZh: '坐姿屈膝负重提踵 · 屈膝墙推 · 屈膝等长控停',
    color: '#a855f7',
  },
  {
    axisZh: '弹性储能（SSC / Plyo）',
    biasZh: '重塑跟腱螺旋亚腱快速回弹刚度',
    examplesZh: '原位弹性 Pogo 小跳 · 渐进提速跑',
    color: '#10b981',
  },
];

export const CALF_PAIN_MONITORING = {
  titleZh: 'Silbernagel (2007) 疼痛监测模型（0–10 NRS）',
  zones: [
    { range: '0–2', labelZh: '安全区', color: '#10b981', descZh: '组织耐受良好，可按计划正常进阶。' },
    { range: '3–5', labelZh: '可接受区', color: '#f59e0b', descZh: '训练中允许轻中度可控不适，但次日晨僵与疼痛必须回落至基线。' },
    { range: '>5', labelZh: '过载警戒', color: '#ef4444', descZh: '立即减载或降阶，若次日晨痛持续加重需下调训练容量。' },
  ],
};

export const CALF_HEEL_RISE_NORMS = {
  titleZh: '单腿站立提踵耐力参考（Hébert-Losier 2017）',
  noteZh: '健康成人常模随年龄与性别波动（年轻成人常见中位数约 25–33 次且须保持全幅高度），临床应同时对比直膝与屈膝双角度左右对称性，勿将单次次数当作唯一复出标准。',
};

export const CALF_BAXTER_TIERS = [
  { tier: 'Tier 1', index: '< 0.25', peakBw: '0.5–1.8×', color: '#38bdf8', examplesZh: '坐姿双腿提踵 (0.10) · 坐姿单腿 (0.13) · 深蹲 (0.17) · 双腿站立提踵 (0.25)' },
  { tier: 'Tier 2', index: '0.25–0.50', peakBw: '2.1–3.3×', color: '#10b981', examplesZh: '弓步前腿 (0.29) · 步行支撑期 (0.36, 里程碑) · 双腿前跳 (0.41) · 单腿站立提踵 (0.49)' },
  { tier: 'Tier 3', index: '0.50–0.75', peakBw: '3.6–5.4×', color: '#f59e0b', examplesZh: '双腿落跳 (0.52) · 双腿弹跳 (0.56) · 跑步支撑期 (0.60) · 单腿纵跳 (0.71) · 单腿前跳 (0.74)' },
  { tier: 'Tier 4', index: '> 0.75', peakBw: '> 7.0×', color: '#ef4444', examplesZh: '单腿落跳、单腿连续爆发跳与全速冲刺变向（重返高阶运动门槛）' },
];

export const CALF_DOSAGE_COMPARISON = [
  { dim: '频率与周期', hsr: '3 次/周 × 12 周（依从性高）', alf: '2 次/天 × 7 天/周 × 12 周' },
  { dim: '动作节奏', hsr: '向心 3 s + 离心 3 s（共 6 s/次）', alf: '专注离心下放 3 s（健侧/双腿起）' },
  { dim: '组数与渐进', hsr: 'W1: 3×15RM → W2–3: 3×12RM → W4–5: 4×10RM → W6–8: 4×8RM → W9–12: 4×6RM', alf: '直膝 3×15 + 屈膝 3×15（疼痛耐受内逐步负重背包）' },
  { dim: '器械与部位', hsr: '坐姿提踵机 + 站立提踵/腿举（双轨负荷）', alf: '台阶边缘徒手/背包（全幅背屈下沉）' },
  { dim: '证据来源', hsr: 'Beyer et al. 2015 (AJSM RCT) · Chimenti 2024 CPG', alf: 'Alfredson et al. 1998 (AJSM) · Silbernagel 2020' },
];

export const CALF_PRENTICE_ACHILLES_MILESTONES = [
  { phaseZh: '0–4 周 · 保护与早动', detailZh: '跖屈支具保护渐减足跟垫、控制肿胀；开链轻柔活动与痛阈内等长激活，维持心肺（骑行/上肢功量计）。' },
  { phaseZh: '4–8 周 · 渐进负重', detailZh: '随术者/医师许可从部分负重过渡至全负重；弹力带开链跖屈过渡至闭链轻载（Total Gym / 双腿提踵），先重向心后加离心。' },
  { phaseZh: '10–12 周 · 力量与慢跑', detailZh: '稳步导入离心与 HSR 重负荷抗阻；满足无跛行步态及对称控制后方可启动走跑交替与等速测试。' },
  { phaseZh: '3–6+ 月 · 复出客观门禁', detailZh: '依据 Prentice 第 22 章 (Halverson & Hirth 2020)：① 主动全幅 ROM 对称；② 等速跖屈峰力 90%–95%；③ 30 s 全幅单腿提踵次数 90%–95%；④ 无痛跑跳专项通关。' },
];

export const CALF_REHAB_ORDER = [
  'standingCalfRaise',
  'seatedSoleusRaise',
  'alfredsonEccentric',
  'bentKneeIsoHold',
  'soleusWallDrive',
  'pogoPlyoHop',
];

export const CALF_REHAB_EXERCISES = {
  standingCalfRaise: {
    id: 'standingCalfRaise',
    shortZh: '站立提踵',
    badgeZh: '直膝 vs 屈膝对照',
    sourceBadgeZh: '共识依据 (Green 2022)',
    baxterTierZh: 'Baxter Tier 1 (双腿 0.25) → Tier 2 (单腿 0.49, ~3.0× BW)',
    protocolNoteZh: 'HSR 参考：3 次/周，3 s 向心 / 3 s 离心（Beyer 2015）；复出参考：双侧 30 s 单腿提踵 ≥90%–95% 对称（Halverson 2020）。',
    titleZh: '站立单/双腿提踵 (Standing Calf Raise)',
    titleEn: 'Straight-Knee vs Bent-Knee Standing Heel Rise',
    cameraPreset: 'rehabStep',
    peakProgress: 0.50,
    peakBtnLabelZh: '定格顶峰跖屈 (50%)',
    paperBasisZh: '【论文依据】Hébert-Losier et al. (2012, 2017) 与 Green et al. (2022) 明确站立直膝提踵是重建腓肠肌与测试单腿耐力的基石；屈膝角度改变会显著重组 MG 与 Soleus 承力比例。',
    curveBand: { start: 0.14, end: 0.60, labelZh: '向心跖屈顶峰保持' },
    contrastControl: {
      labelZh: '屈膝角度对照（4° 直膝腓肠肌主导 vs 35° 微屈转比目鱼肌）',
      min: 0,
      max: 45,
      step: 5,
      unit: '°',
      defaultVal: 4,
      presetALabelZh: '直膝 4° (MG 主导)',
      presetAVal: 4,
      presetBLabelZh: '屈膝 35° (SOL 增强)',
      presetBVal: 35,
      explainZh: '保持直膝 4° 时双关节 MG 充分拉长高效参与；微屈至 35° 后 MG 缩短卸力，比目鱼肌（单关节零膝力臂）承力占比大幅抬升！',
    },
    postureCuesZh: [
      '前足掌稳踩台阶边缘，身体保持垂直中立位（避免髋部前顶借力）。',
      '以匀称节奏垂直抬高足跟至全幅跖屈顶峰（-32°），短暂控稳 1 s。',
      '慢速下放足跟回到水平或微背屈位，全程感受跟骨稳定对齐。',
    ],
    observationTipsZh: [
      '切换「4° 直膝」与「35° 屈膝」实时观察下方遥测：',
      '① 比目鱼肌长度完全不受屈膝影响，而 MG 长度明显缩短；',
      '② 红色/深紫红肌腹显著收缩膨隆，连续统一跟腱游离段长度保持近似恒定！',
    ],
    phases: [
      { range: [0.0, 0.14], nameZh: 'Ⅰ. 台阶边缘起步 (0%–14%)', descZh: '足跟略微下沉预加载准备起跳/提踵。' },
      { range: [0.14, 0.44], nameZh: 'Ⅱ. 向心跖屈抬高 (14%–44%)', descZh: '全幅提升跟骨结节至顶峰。' },
      { range: [0.44, 0.60], nameZh: 'Ⅲ. 顶峰等长锁定 (44%–60%)', descZh: '避免外翻撇脚代偿，稳定第一跖骨发力。' },
      { range: [0.60, 1.0], nameZh: 'Ⅳ. 控速离心下放 (60%–100%)', descZh: '平稳下放恢复准备位。' },
    ],
    refs: ['hebertLosier2012', 'hebertLosier2017', 'green2022'],
  },

  seatedSoleusRaise: {
    id: 'seatedSoleusRaise',
    shortZh: '坐姿屈膝提踵',
    badgeZh: '比目鱼肌专属核心',
    sourceBadgeZh: '循证依据 (O’Neill 2019)',
    baxterTierZh: 'Baxter Tier 1 (双腿 0.10 / 单腿 0.13, ~0.5–0.7× BW)',
    protocolNoteZh: '膝上负重渐进（Beyer 2015 HSR：15RM→6RM，慢速 3s–3s）；早期即可安全高容量重建比目鱼肌及中央腱耐力。',
    titleZh: '坐姿屈膝负重提踵 (Seated Soleus Raise)',
    titleEn: 'Isolated Bent-Knee Soleus Strengthening',
    cameraPreset: 'rehabSeated',
    peakProgress: 0.50,
    peakBtnLabelZh: '定格顶峰跖屈 (50%)',
    paperBasisZh: '【论文依据】O’Neill et al. (2019) 与 Pedret et al. (2015) 强调：屈膝 85°–90° 可彻底卸载跨膝腓肠肌，是唯一能够高负荷精确刺激比目鱼肌及其中央腱 (CT) 的基础训练模式。',
    curveBand: { start: 0.14, end: 0.60, labelZh: '屈膝孤立比目鱼肌发力' },
    contrastControl: {
      labelZh: '屈膝角度调节（88° 纯比目鱼肌 vs 45° 混合过渡）',
      min: 40,
      max: 95,
      step: 5,
      unit: '°',
      defaultVal: 88,
      presetALabelZh: '坐姿 88° (纯 SOL)',
      presetAVal: 88,
      presetBLabelZh: '半屈 45° (MG 介入)',
      presetBVal: 45,
      explainZh: '88° 屈膝下 MG 处于主动不足缩短态，负荷占比超过 85% 集中于比目鱼肌（中央腱/MA/LA）；减小至 45° 则逐渐重新激活 MG。',
    },
    postureCuesZh: [
      '端坐训练凳保持双膝约 88°–90°，前足踏稳垫块，膝上可逐步施加负重。',
      '全幅抬高足跟并短暂顶峰停顿，保持小腿轴线垂直不内外摆。',
      '慢速 3 s 离心下放足跟至可控温和背屈位（疼痛控制在 Silbernagel 安全区）。',
    ],
    observationTipsZh: [
      '隐藏表层 MG/LG（切换「专注比目鱼肌三腱膜」预设）观察：',
      '可见金白色中央腱 (CT) 与两侧银色 MA/LA 腱膜在屈膝位直接承受跖屈张力，深紫红比目鱼肌肌腹清晰缩伸！',
    ],
    phases: [
      { range: [0.0, 0.14], nameZh: 'Ⅰ. 坐姿屈膝预备 (0%–14%)', descZh: '卸载腓肠肌，稳固前足支撑点。' },
      { range: [0.14, 0.44], nameZh: 'Ⅱ. 向心跖屈推进 (14%–44%)', descZh: '主力募集深层比目鱼肌慢肌纤维。' },
      { range: [0.44, 0.60], nameZh: 'Ⅲ. 顶峰控制 (44%–60%)', descZh: '确认无脚趾过度蜷缩代偿。' },
      { range: [0.60, 1.0], nameZh: 'Ⅳ. 控速离心回落 (60%–100%)', descZh: '以慢速离心重塑中央腱耐力。' },
    ],
    refs: ['oneill2019', 'hebertLosier2012', 'pedret2015'],
  },

  alfredsonEccentric: {
    id: 'alfredsonEccentric',
    shortZh: 'Alfredson 台阶离心',
    badgeZh: '经典双轨离心方案',
    sourceBadgeZh: '经典 RCT (Alfredson 1998)',
    baxterTierZh: 'Baxter Tier 2 (全幅背屈慢离心，随负重升至中高冲量)',
    protocolNoteZh: 'Alfredson 1998：直膝 3×15 + 屈膝 3×15，2 次/天 × 12 周（疼痛 ≤5/10 且次日晨僵回落基线）。',
    titleZh: 'Alfredson 台阶大负荷离心下放',
    titleEn: 'Heavy-Load Straight & Bent-Knee Eccentric Heel Drop',
    cameraPreset: 'rehabStep',
    peakProgress: 0.60,
    peakBtnLabelZh: '定格最低背屈 (60%)',
    paperBasisZh: '【论文依据】Alfredson et al. (1998, AJSM) 经典方案明确要求双轨并行：直膝台阶离心（目标 MG/跟腱浅层）与屈膝台阶离心（目标 Soleus/深前层），配合 Silbernagel (2007) 疼痛监测控制。',
    curveBand: { start: 0.14, end: 0.68, labelZh: '慢速全幅背屈离心' },
    contrastControl: {
      labelZh: '直膝 / 屈膝双轨切换（4° 腓肠肌轨 vs 35° 比目鱼肌轨）',
      min: 0,
      max: 45,
      step: 5,
      unit: '°',
      defaultVal: 4,
      presetALabelZh: '直膝 4° (MG/GA)',
      presetAVal: 4,
      presetBLabelZh: '屈膝 35° (SOL/CT)',
      presetBVal: 35,
      explainZh: '直膝下沉至 +22° 背屈把 MG 与 FGA 拉至极端长长度；屈膝 35° 下沉则将同等大负荷背屈转移至比目鱼肌中央腱！',
    },
    postureCuesZh: [
      '由健侧协助或双腿蹬起至顶峰跖屈，再将重心移至患侧单腿慢速下放（约 3 s）。',
      '直膝版锁稳膝约 4°；屈膝版保持固定约 30°–35° 下沉足跟低于台阶平面。',
      '切忌在急性期 FGA / CT 撕裂尚未稳定时过早进行超全幅暴力背屈！',
    ],
    observationTipsZh: [
      '定格在 60% 最低背屈位：观察三条跟腱扭转亚腱向跟骨外旋拉直，而 MG/Soleus 肌腹大幅拉长变细。',
    ],
    phases: [
      { range: [0.0, 0.14], nameZh: 'Ⅰ. 顶峰移重准备 (0%–14%)', descZh: '顶峰位置平稳切换至目标侧承载。' },
      { range: [0.14, 0.56], nameZh: 'Ⅱ. 慢速离心下沉 (14%–56%)', descZh: '匀速落向台阶下方全幅背屈位。' },
      { range: [0.56, 0.68], nameZh: 'Ⅲ. 最低位轻停 (56%–68%)', descZh: '监测疼痛 ≤ 5/10（Silbernagel 准则）。' },
      { range: [0.68, 1.0], nameZh: 'Ⅳ. 双腿/健侧协助复位 (68%–100%)', descZh: '平稳回到起始顶峰位。' },
    ],
    refs: ['alfredson1998', 'silbernagel2007', 'green2022'],
  },

  bentKneeIsoHold: {
    id: 'bentKneeIsoHold',
    shortZh: '屈膝等长控停',
    badgeZh: '早期镇痛 · 中央腱保护',
    sourceBadgeZh: '临床共识 (Green 2022)',
    baxterTierZh: 'Baxter Tier 1 (低加载率等长激活)',
    protocolNoteZh: 'Silbernagel 2020 / Prentice 第 22 章推荐急性早期用于疼痛调控与神经肌肉维持，避开暴力背屈末端。',
    titleZh: '屈膝位比目鱼肌等长保持 (Bent-Knee Iso Hold)',
    titleEn: 'Early Submaximal Isometric Soleus Loading',
    cameraPreset: 'rehabStep',
    peakProgress: 0.50,
    peakBtnLabelZh: '定格等长保持 (50%)',
    paperBasisZh: '【临床依据】Green et al. (2022) 推荐急性早期以无暴力背屈的温和等长保持启动神经肌肉募集与镇痛；可随疼痛消退平滑过渡到坐姿重负荷抗阻。',
    curveBand: { start: 0.15, end: 0.85, labelZh: '恒定角度等长加载' },
    contrastControl: {
      labelZh: '膝屈曲调节（55° 比目鱼肌保护 vs 10° 直膝混合）',
      min: 5,
      max: 75,
      step: 5,
      unit: '°',
      defaultVal: 55,
      presetALabelZh: '屈膝 55° (SOL 主导)',
      presetAVal: 55,
      presetBLabelZh: '近直 10° (MG 介入)',
      presetBVal: 10,
      explainZh: '早期 Tennis Leg（MG 伤）可借屈膝 55° 安全维持比目鱼肌体能而避免牵拉受伤 MG；反之亦然！',
    },
    postureCuesZh: [
      '前足稳踩支撑面微屈膝 55°，保持踝轻度背屈 6°（避免末端过度压缩）。',
      '维持匀速温和跖屈发力等长保持（疼痛控制在 0–3/10）。',
      '观察次日晨起是否无深层发紧加重，再决定是否增加负荷。',
    ],
    observationTipsZh: [
      '对比「55°」与「10°」可见屈膝角度如何精准“开关”腓肠肌张力而不改变比目鱼肌长度！',
    ],
    phases: [
      { range: [0.0, 0.2], nameZh: 'Ⅰ. 对位稳重心 (0%–20%)', descZh: '设定温和膝踝角度准备等长。' },
      { range: [0.2, 0.5], nameZh: 'Ⅱ. 渐增发力至目标 (20%–50%)', descZh: '避免突发弹震发力。' },
      { range: [0.5, 0.8], nameZh: 'Ⅲ. 稳定等长保持 (50%–80%)', descZh: '持续均衡招募慢肌纤维。' },
      { range: [0.8, 1.0], nameZh: 'Ⅳ. 控速放松卸载 (80%–100%)', descZh: '平顺释放张力。' },
    ],
    refs: ['green2022', 'silbernagel2007'],
  },

  soleusWallDrive: {
    id: 'soleusWallDrive',
    shortZh: '扶墙斜撑提踵',
    badgeZh: '加速蹬伸姿态过渡',
    sourceBadgeZh: '力学应用 (Dorn 2012)',
    baxterTierZh: 'Baxter Tier 2–3 过渡（水平推力与加载率渐升）',
    protocolNoteZh: '衔接慢速 HSR/离心力量与阶段 5 跑步加速蹬伸（Green 2022；Chimenti 2024）。',
    titleZh: '扶墙前倾比目鱼肌驱动 (Wall-Drive Soleus Raise)',
    titleEn: 'Forward-Lean Acceleration-Specific Calf Drive',
    cameraPreset: 'rehabWall',
    peakProgress: 0.50,
    peakBtnLabelZh: '定格蹬伸顶峰 (50%)',
    paperBasisZh: '【力学依据】模拟起跑/加速蹬伸前倾力线（躯干前倾 ~28° + 膝微屈 42°），桥接慢速力量与高速奔跑推进所需的水平反作用力传递。',
    curveBand: { start: 0.14, end: 0.62, labelZh: '水平蹬伸驱动' },
    contrastControl: {
      labelZh: '支撑腿屈膝度（42° 加速驱动 vs 8° 偏直膝）',
      min: 5,
      max: 55,
      step: 5,
      unit: '°',
      defaultVal: 42,
      presetALabelZh: '屈膝 42° (SOL 驱动)',
      presetAVal: 42,
      presetBLabelZh: '直膝 8° (MG/FGA)',
      presetBVal: 8,
      explainZh: '前倾加速中后腿处于屈膝约 42° 时比目鱼肌承载绝大部分蹬地力；接近完全蹬直 8° 时张力迅速转移给 MG 与跟腱！',
    },
    postureCuesZh: [
      '双手推墙呈前倾约 25°–30° 跑姿，非支撑腿提膝预备。',
      '保持躯干稳定不塌腰，支撑腿快速有控制地压地蹬踵。',
      '慢速落回感受足弓与跟腱的协同回弹张力。',
    ],
    observationTipsZh: [
      '观察前倾位膝踝角度联动与能量传递矢量由踝向膝推进的清晰转向！',
    ],
    phases: [
      { range: [0.0, 0.14], nameZh: 'Ⅰ. 扶墙前倾蓄势 (0%–14%)', descZh: '足底前掌扎实着力。' },
      { range: [0.14, 0.44], nameZh: 'Ⅱ. 主动推进蹬踵 (14%–44%)', descZh: '将跖屈力转化为前倾水平推力。' },
      { range: [0.44, 0.62], nameZh: 'Ⅲ. 顶峰支撑稳态 (44%–62%)', descZh: '严防踝外翻塌陷。' },
      { range: [0.62, 1.0], nameZh: 'Ⅳ. 控速回收蓄力 (62%–100%)', descZh: '平顺回落准备下一驱动。' },
    ],
    refs: ['dorn2012', 'green2022'],
  },

  pogoPlyoHop: {
    id: 'pogoPlyoHop',
    shortZh: '弹性 Pogo 小跳',
    badgeZh: 'SSC 刚度 · 回归跑跳前',
    sourceBadgeZh: '共识依据 (Green 2022)',
    baxterTierZh: 'Baxter Tier 3–4 (双腿跳 0.56 → 跑步 0.60 → 单腿跳 >7.0× BW)',
    protocolNoteZh: '须先通过无痛全幅单腿力量与耐心测试（Prentice 第 22 章），每周保留 ≥48 h 恢复间隔。',
    titleZh: '原位弹性小跳 (Pogo Plyometric Hop)',
    titleEn: 'Stretch-Shortening Cycle Achilles Stiffness Drill',
    cameraPreset: 'rehabStep',
    peakProgress: 0.45,
    peakBtnLabelZh: '定格腾空蹬伸 (45%)',
    paperBasisZh: '【共识依据】Green et al. (2022) 指出恢复跑步与高速冲刺前，必须完成快速牵伸-缩短周期（SSC）弹性负荷训练以重建跟腱亚腱刚度与缓冲效率。',
    curveBand: { start: 0.12, end: 0.68, labelZh: '快速触地弹性回弹' },
    contrastControl: {
      labelZh: '触地屈膝弹性（14° 刚性快弹 vs 38° 软着陆吸震）',
      min: 8,
      max: 45,
      step: 5,
      unit: '°',
      defaultVal: 14,
      presetALabelZh: '快弹刚性 14° (跟腱储能)',
      presetAVal: 14,
      presetBLabelZh: '屈膝吸震 38° (SOL 缓冲)',
      presetBVal: 38,
      explainZh: '14° 刚性快弹极大考验跟腱螺旋亚腱瞬时弹性储能（高阶回归前）；38° 软着陆则将更多冲击吸收分散至比目鱼肌与臀股肌群。',
    },
    postureCuesZh: [
      '躯干直立核心微收，仅用前脚掌轻快垂直原地弹跳。',
      '尽量缩短触地时间（高刚性弹跳），落地不出现足跟重砸地面。',
      '必须先通过无痛全幅双/单腿力量与耐力门槛后再解锁本动作。',
    ],
    observationTipsZh: [
      '观察腾空-着陆期间连续统一跟腱在高弹性负载下的快速张力循环与 GS 剪切指示！',
    ],
    phases: [
      { range: [0.0, 0.2], nameZh: 'Ⅰ. 触地预加载 (0%–20%)', descZh: '前脚掌短时着地储存跟腱弹性能。' },
      { range: [0.2, 0.45], nameZh: 'Ⅱ. 爆发蹬离腾空 (20%–45%)', descZh: '快速跖屈释放弹性储能。' },
      { range: [0.45, 0.68], nameZh: 'Ⅲ. 腾空姿态保持 (45%–68%)', descZh: '脚尖轻勾准备下一触地。' },
      { range: [0.68, 1.0], nameZh: 'Ⅳ. 轻柔前掌吸震 (68%–100%)', descZh: '控制踝内/外翻稳定缓冲。' },
    ],
    refs: ['green2022', 'pekala2017', 'dorn2012'],
  },
};
