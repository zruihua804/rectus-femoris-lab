/**
 * modules/hamstring/hamRehabData.js
 * Evidence-based Hamstring Rehabilitation Framework integrating:
 *   - Askling L-Protocol (Askling et al. 2013, BJSM)
 *   - Muscle-Specific Strengthening Matrix (Bourne et al. 2018, Sports Med)
 *   - Pain-Threshold Loading RCT (Hickey et al. 2020, JOSPT)
 *   - Early vs Delayed Lengthening RCT (Vermeulen et al. 2022, BJSM)
 *   - Nordic Hamstring Meta-Analysis (van Dyk et al. 2019, BJSM)
 *   - Proximal Hamstring Tendinopathy Staging (Goom et al. 2016, JOSPT)
 *
 * Explicitly separates verified literature basis from custom educational 3D geometry
 * and avoids hard-coded fixed calendar return-to-play promises.
 */

export const HAM_REHAB_META = {
  frameworkNoteZh: '以「症状耐受＋对称力量＋长肌长度控制＋高速跑与 H-Test 通关」为核心驱动，融合 Askling L-Protocol (2013)、Bourne 力量动作选择矩阵 (2018)、Hickey 痛阈控制 RCT (2020) 与 Vermeulen 早期伸长位研究 (2022)。',
  cautionZh: '不同组织亚型（如 ST 肌筋膜 vs BFlh c 型肌内腱 vs SM 近端游离腱 vs 远端 T 形交界）愈合与再伤风险差异巨大，请勿套用单一“几周必定复出”时间表。',
};

export const HAM_REHAB_PHASES = [
  {
    id: 'acute',
    order: 1,
    shortZh: '1. 早期控制',
    titleZh: '阶段 1 · 急性保护与早阶等长控制 (Acute & Isometric)',
    color: '#ef4444',
    focusZh: '恢复无跛行正常步态，允许受控轻中度疼痛（NRS ≤ 4/10, Hickey 2020）下尽早接入短至中长度等长激活（如仰卧短/长力臂桥）与骨盆中立控制，避免暴力牵伸。',
    milestones: [
      '日常平地步态无痛且无保护性跛行',
      '双腿/单腿短力臂桥发力无锐痛（NRS ≤ 4/10）',
      '俯卧 90°/45° 温和等长屈膝对称性启动建立',
    ],
  },
  {
    id: 'lengthenedLoad',
    order: 2,
    shortZh: '2. 长长度重建',
    titleZh: '阶段 2 · 长肌长度离心与力量分流 (Lengthened Loading)',
    color: '#f59e0b',
    focusZh: '依据 Bourne 2018 同时布局屈髋主导（RDL / Diver / Glider，高募集 BFlh 与 SM）与屈膝主导（NHE / 长力臂桥，高募集 ST），配合 Askling L-Protocol 三件套安全拓展长肌长度！',
    milestones: [
      '患侧俯卧 15° 长长度位等长测力接近对称（LSI ≥ 80%–85%）',
      '无痛完成全幅 Askling Extender 与受控 Diver / RDL',
      '无压痛或压痛显著缩减，低速慢跑（<50% MSS）无代偿',
    ],
  },
  {
    id: 'highSpeedRun',
    order: 3,
    shortZh: '3. 高速冲刺',
    titleZh: '阶段 3 · 高速跑暴露与离心超负荷 (High-Speed Running)',
    color: '#10b981',
    focusZh: '逐步递增跑步速度暴露（60% → 80% → 95%+ MSS），维持每周高意图离心力量刺激（如受控 NHE 与单腿 RDL），重点监测骨盆前倾控制与摆动末期减速表现。',
    milestones: [
      '等速/NordBord 离心与长长度等长对称性 LSI ≥ 90%',
      '连续多次 ≥ 90%–95% 最大冲刺速度（MSS）暴露后次日无反应',
      'Askling H-Test 末端主动上踢无犹豫或防御性不安全感',
    ],
  },
  {
    id: 'returnToPerform',
    order: 4,
    shortZh: '4. 巩固防复发',
    titleZh: '阶段 4 · 重返赛场与韧性维持 (Return to Performance)',
    color: '#38bdf8',
    focusZh: '全面回归合练及比赛对抗，持续保持定期北欧挺（van Dyk 2019 证实可降低约 51% 拉伤率）＋臀大肌/髋铰链强化微周期维护。',
    milestones: [
      '所有临床、GPS 冲刺负荷及 H-Test 无退步',
      '微剂量长期维护 BFlh/ST 双通道离心力量',
      '根据伤前个人基线持续监测疲劳与急性/慢性负荷比',
    ],
  },
];

export const HAM_STRENGTH_MATRIX = [
  {
    axisZh: '屈髋主导 (Hip-Dominant)',
    biasZh: '优先募集 BFlh 与 SM（近端伸髋力臂占优）',
    examplesZh: '罗马尼亚硬拉 (RDL) · Askling Diver · Askling Glider',
    color: '#f97316',
  },
  {
    axisZh: '屈膝主导 (Knee-Dominant)',
    biasZh: '优先募集 ST 与 BFsh（远端屈膝力臂占优）',
    examplesZh: '北欧挺 (NHE) · 仰卧长力臂桥 (Long-Lever Bridge)',
    color: '#a78bfa',
  },
];

export const HAM_REHAB_ORDER = [
  'nordic',
  'rdl',
  'asklingExtender',
  'asklingDiver',
  'asklingGlider',
  'longLeverBridge',
];

export const HAM_REHAB_EXERCISES = {
  nordic: {
    id: 'nordic',
    shortZh: '北欧挺 NHE',
    badgeZh: '屈膝主导 · ST/BFlh 离心',
    sourceBadgeZh: 'Meta 依据 (van Dyk 2019)',
    titleZh: '北欧挺 (Nordic Hamstring Exercise, NHE)',
    titleEn: 'Nordic Hamstring Eccentric Knee-Flexion Curl',
    cameraPreset: 'rehabNordic',
    peakProgress: 0.56,
    peakBtnLabelZh: '定格离心下放 (56%)',
    paperBasisZh: '【论文依据】van Dyk et al. (2019, BJSM) Meta 分析（8459 名运动员）证实北欧挺可将腘绳肌拉伤率降低约 51%；Bourne et al. (2018) 提示屈膝主导 NHE 对 ST 募集极高，同时有效刺激 BFlh 肌束长度适应。',
    demoBoundaryZh: '【自制教学示意】三维垫面、脚踝固定垫与“屈髋折腰代偿 (0° vs 32°)”对比曲线为教学几何模拟，实际断裂点角度因人而异。',
    curveBand: { start: 0.14, end: 0.62, labelZh: '前倾离心伸膝制动' },
    contrastControl: {
      labelZh: '折髋代偿幅度（0° 标准锁髋伸直 vs +32° 屈髋折腰）',
      min: 0,
      max: 36,
      step: 2,
      unit: '°',
      defaultVal: 0,
      presetALabelZh: '标准锁髋 (0°)',
      presetAVal: 0,
      presetBLabelZh: '屈髋折腰代偿 (+32°)',
      presetBVal: 32,
      explainZh: '屈髋折腰虽然缩短了躯干对膝关节的重力外力臂“看起来更容易完成”，但同时显著拉高了双关节 BFlh/SM 近端张力并改变力学意图——教学上常以此区分真正离心力矩与代偿。',
    },
    postureCuesZh: [
      '双膝跪于缓冲垫，脚踝牢靠锁定于后方护垫下方。',
      '收紧臀肌与核心维持肩-髋-膝近似共线（避免撅臀折髋）。',
      '尽可能慢速有控制地向前倾斜伸膝离心下放（90°→32°），接近失控点双手轻撑缓冲。',
    ],
    observationTipsZh: [
      '切换至「透视肌腱与神经」并隐藏简化全身姿势：',
      '① 重点观察远端 ST 绳索腱与 BFlh 远端腱长度保持近乎恒定，真正拉长的是中间四块肌腹（尤其 ST 与 BFlh）；',
      '② 对比 BFsh（深紫红单关节）与 BFlh：在标准锁髋 0° 下两者同受屈膝驱动拉长，而加入折髋 +32° 后仅双关节肌进一步改变！',
    ],
    phases: [
      { range: [0.0, 0.14], nameZh: 'Ⅰ. 高跪中立预备 (0%–14%)', descZh: '膝 90°、髋 0° 锁定核心与骨盆中立位。' },
      { range: [0.14, 0.52], nameZh: 'Ⅱ. 匀速前倾离心伸膝 (14%–52%)', descZh: '膝逐渐伸展拉长全部四块腘绳肌，力臂随重力投影增大而剧增。' },
      { range: [0.52, 0.66], nameZh: 'Ⅲ. 临界控制峰 (52%–66%)', descZh: '高强度离心制动，考验 ST/BFlh 远近端协同耐受。' },
      { range: [0.66, 1.0], nameZh: 'Ⅳ. 轻推协助向心回位 (66%–100%)', descZh: '平稳回到起始高跪位准备下一重复。' },
    ],
    refs: ['vanDyk2019', 'bourne2018', 'hickey2020'],
  },

  rdl: {
    id: 'rdl',
    shortZh: '罗马尼亚硬拉',
    badgeZh: '屈髋主导 · BFlh/SM 偏心',
    sourceBadgeZh: '框架依据 (Bourne 2018)',
    titleZh: '罗马尼亚硬拉 (Romanian Deadlift, RDL)',
    titleEn: 'Hip-Dominant Biarticular Hamstring Hinge',
    cameraPreset: 'rehabStand',
    peakProgress: 0.50,
    peakBtnLabelZh: '定格最低铰链 (50%)',
    paperBasisZh: '【论文依据】Bourne et al. (2018, Sports Med) 明确将 RDL 等屈髋主导动作列为高激活 BFlh 与 SM 的首选力量手段，弥补纯屈膝动作（如 NHE）的肌群选择差异。',
    demoBoundaryZh: '【自制教学示意】三维站立地板与“屈膝 14° 偏直膝 vs 48° 深屈膝”对比为教学示意，实际训练负荷与组次依阶段个体化制定。',
    curveBand: { start: 0.14, end: 0.60, labelZh: '屈髋后移长长度离心' },
    contrastControl: {
      labelZh: '屈膝微屈角度对比（14° 偏直膝优先牵拉 vs 48° 深屈膝卸力）',
      min: 10,
      max: 55,
      step: 2,
      unit: '°',
      defaultVal: 14,
      presetALabelZh: '偏直膝 14° (高拉伸)',
      presetAVal: 14,
      presetBLabelZh: '深屈膝 48° (卸力)',
      presetBVal: 48,
      explainZh: '屈膝仅 14° 时，髋前屈把双关节 BFlh/ST/SM 推至显著长肌长度；若下蹲时屈膝增至 48°，远端缩短直接抵消近端牵张，动作退化为臀肌/股四头肌主导！',
    },
    postureCuesZh: [
      '双足与髋同宽稳站地面，双膝保持固定轻微屈曲（约 14°–18°）不再继续下蹲。',
      '保持脊柱中立，纯由髋关节向后推臀折髋（Hip Hinge），直至大腿后侧产生明确长长度牵张感。',
      '臀大肌与腘绳肌协同发力伸髋站直回位，避免腰椎反弓或弓背代偿。',
    ],
    observationTipsZh: [
      '开启「透视肌腱与神经」对比 BFlh（长头）vs BFsh（短头）：',
      '① 观察 BFsh（紫红单关节）几乎完全静止不变长，因为膝角度保持固定而髋角变化对 BFsh 力臂为 0；',
      '② BFlh/ST/SM 三块双关节肌腹随髋铰链加深大幅拉长变细，近端坐骨联合腱与 SM 宽扁游离腱长度则几乎恒定！',
    ],
    phases: [
      { range: [0.0, 0.14], nameZh: 'Ⅰ. 直立微屈膝定位 (0%–14%)', descZh: '锁稳脊柱与 14° 膝角准备髋铰链。' },
      { range: [0.14, 0.45], nameZh: 'Ⅱ. 后推臀部离心下放 (14%–45%)', descZh: '双关节 BFlh/SM/ST 持续被近端坐骨结节拉长。' },
      { range: [0.45, 0.60], nameZh: 'Ⅲ. 最低位长长度控停 (45%–60%)', descZh: '髋屈约 82° 叠加微屈膝，达安全可控偏心拉伸峰。' },
      { range: [0.60, 1.0], nameZh: 'Ⅳ. 臀肌＋腘绳肌伸髋起立 (60%–100%)', descZh: '髋前推回中立直立位。' },
    ],
    refs: ['bourne2018', 'kellis2018'],
  },

  asklingExtender: {
    id: 'asklingExtender',
    shortZh: 'Askling · Extender',
    badgeZh: 'L-Protocol Ⅰ · 伸展者',
    sourceBadgeZh: 'RCT 依据 (Askling 2013)',
    titleZh: 'Askling L-Protocol：伸展者 (The Extender)',
    titleEn: 'Askling Supine Active Knee-Extension Lengthening',
    cameraPreset: 'rehabSupine',
    peakProgress: 0.50,
    peakBtnLabelZh: '定格直膝牵伸 (50%)',
    paperBasisZh: '【论文依据】Askling et al. (2013, BJSM) 随机对照试验核心动作之一：仰卧固定屈髋 90° 主动慢速伸膝，在低负荷安全控速下实现长肌长度牵伸；L-Protocol 组较传统组平均 28 天 vs 51 天重返全队训练。',
    demoBoundaryZh: '【自制教学示意】三维仰卧垫与“90° 标准屈髋 vs 65° 保护屈髋”滑块为配合 RCT 描述构建的教学几何模型。',
    curveBand: { start: 0.14, end: 0.60, labelZh: '仰卧主动伸膝牵伸' },
    contrastControl: {
      labelZh: '屈髋固定角（90° 标准位置 vs 65° 早期保护降阶）',
      min: 55,
      max: 100,
      step: 5,
      unit: '°',
      defaultVal: 90,
      presetALabelZh: '标准屈髋 90°',
      presetAVal: 90,
      presetBLabelZh: '降阶保护 65°',
      presetBVal: 65,
      explainZh: '早期如在 90° 伸膝末端诱发明显刺痛，可将屈髋降至 65° 温和减载，待症状消退再回推至 90° 全长拉伸！',
    },
    postureCuesZh: [
      '仰卧平躺于垫面，双手扶抱患侧大腿后侧保持稳定屈髋 90°。',
      '股四头肌缓慢主动发力伸直膝关节（92°→14°），至温和牵伸边缘而非暴力强拉。',
      '缓慢回屈放松，全程维持对侧腿自然稳贴垫面避免骨盆后旋代偿。',
    ],
    observationTipsZh: [
      '固定在伸膝最高点（50%）：此时同时屈髋 90°＋伸膝 14°；',
      '① 观察所有四块肌肉（包括单关节 BFsh！）随伸膝共同明显拉长；',
      '② 切换「透视肌腱与神经」可见黄色坐骨神经与近端 SM 扁平游离腱一同呈平顺拉伸走向。',
    ],
    phases: [
      { range: [0.0, 0.14], nameZh: 'Ⅰ. 仰卧锁髋预备 (0%–14%)', descZh: '屈髋固定 90°、屈膝 92° 柔和起步。' },
      { range: [0.14, 0.44], nameZh: 'Ⅱ. 主动慢速伸膝 (14%–44%)', descZh: '借交互抑制温和伸展后侧全肌群至可耐受末端。' },
      { range: [0.44, 0.60], nameZh: 'Ⅲ. 末端长长度停留 (44%–60%)', descZh: '短暂停留感受大腿后侧匀称张力（无锐痛）。' },
      { range: [0.60, 1.0], nameZh: 'Ⅳ. 控速屈膝回收 (60%–100%)', descZh: '缓慢屈膝释放负荷准备下一周期。' },
    ],
    refs: ['askling2013lprotocol', 'vermeulen2022rct'],
  },

  asklingDiver: {
    id: 'asklingDiver',
    shortZh: 'Askling · Diver',
    badgeZh: 'L-Protocol Ⅱ · 俯冲者',
    sourceBadgeZh: 'RCT 依据 (Askling 2013)',
    titleZh: 'Askling L-Protocol：俯冲者 (The Diver)',
    titleEn: 'Askling Single-Leg Hip-Extension Balance Lengthening',
    cameraPreset: 'rehabStand',
    peakProgress: 0.50,
    peakBtnLabelZh: '定格俯冲平衡 (50%)',
    paperBasisZh: '【论文依据】Askling et al. (2013, BJSM) L-Protocol 核心动作之一：单腿站立前倾模拟“俯冲”，在近端骨盆动态稳定下对支撑侧腘绳肌施以高长肌长度负荷。',
    demoBoundaryZh: '【自制教学示意】三维单腿站立俯冲姿态及对侧摆腿连动为教学示意模型。',
    curveBand: { start: 0.14, end: 0.60, labelZh: '单腿前倾长长度稳定' },
    contrastControl: {
      labelZh: '支撑侧屈膝角度（15° 标准微屈 vs 40° 保护卸力）',
      min: 10,
      max: 45,
      step: 5,
      unit: '°',
      defaultVal: 15,
      presetALabelZh: '标准微屈 15°',
      presetAVal: 15,
      presetBLabelZh: '保护屈膝 40°',
      presetBVal: 40,
      explainZh: '支撑腿保持约 15° 微屈能实现充分后侧牵伸与力量刺激；若早期疼痛或失稳明显，适度增至 40° 可保护性卸载张力。',
    },
    postureCuesZh: [
      '患侧单腿稳站（微屈膝 15°），核心收紧防止骨盆过度侧旋翻开。',
      '躯干缓慢前倾下压同时对侧腿向后上方水平伸展，如“俯冲”般连成直线。',
      '在完全可控幅度内稳停后由支撑腿臀肌＋腘绳肌拉回直立位。',
    ],
    observationTipsZh: [
      '单腿支撑俯冲时，关注支撑侧 BFlh 中央腱与 SM 近端游离腱在保持膝角不变下的持续延长；',
      '提示：临床常见错误是骨盆向健侧翻开外旋，削弱对 BFlh 的真正矢状面牵拉。',
    ],
    phases: [
      { range: [0.0, 0.14], nameZh: 'Ⅰ. 单腿微屈稳定 (0%–14%)', descZh: '全掌扎根建立足-膝-髋动态力线。' },
      { range: [0.14, 0.44], nameZh: 'Ⅱ. 同步前倾后展 (14%–44%)', descZh: '髋屈加深至约 78°，承受闭链旋转稳定挑战。' },
      { range: [0.44, 0.60], nameZh: 'Ⅲ. 俯冲顶峰控稳 (44%–60%)', descZh: '长肌长度下协调 BFlh/SM/臀大肌稳定平衡。' },
      { range: [0.60, 1.0], nameZh: 'Ⅳ. 控速回收直立 (60%–100%)', descZh: '平稳收回对侧腿返回直立准备位。' },
    ],
    refs: ['askling2013lprotocol', 'bourne2018'],
  },

  asklingGlider: {
    id: 'asklingGlider',
    shortZh: 'Askling · Glider',
    badgeZh: 'L-Protocol Ⅲ · 滑行者',
    sourceBadgeZh: 'RCT 依据 (Askling 2013)',
    titleZh: 'Askling L-Protocol：滑行者 (The Glider)',
    titleEn: 'Askling Dynamic Sliding Split-Stance Lengthening',
    cameraPreset: 'rehabStand',
    peakProgress: 0.52,
    peakBtnLabelZh: '定格最远滑行 (52%)',
    paperBasisZh: '【论文依据】Askling et al. (2013, BJSM) L-Protocol 高阶动作：微前倾躯干下健侧脚向后低摩擦滑行，将前侧患腿推进至动态偏心极限牵张区间，高度契合冲刺步态末期生物力学需求。',
    demoBoundaryZh: '【自制教学示意】三维地面滑行圆盘（gliderDisc）与“躯干前倾 22° vs 直立 0°”对照为教学模型。',
    curveBand: { start: 0.14, end: 0.62, labelZh: '动态后滑牵伸极限' },
    contrastControl: {
      labelZh: '躯干前倾角度（22° 标准前倾 vs 0° 直立降阶）',
      min: 0,
      max: 30,
      step: 2,
      unit: '°',
      defaultVal: 22,
      presetALabelZh: '标准前倾 22°',
      presetAVal: 22,
      presetBLabelZh: '直立降阶 0°',
      presetBVal: 0,
      explainZh: '躯干前倾 22° 使前侧支撑腿有效屈髋再增加 ~16°，大幅强化对 BFlh 与 SM 的高张力动态牵拉；早期改为直立 0° 可安全减载。',
    },
    postureCuesZh: [
      '前侧患腿全脚掌踩稳、微屈膝约 16°–24°，对侧脚踏低摩擦滑盘准备后滑。',
      '躯干维持轻度前倾 20°–22°，双手轻扶稳固支撑杆确保安全控距。',
      '健侧脚缓慢向后滑出拉大前后弓步距，随后借助上肢扶助或前腿控制平稳收回。',
    ],
    observationTipsZh: [
      '定格在最远滑行点（52%），对比「冲刺摆动末期」姿态：',
      '可见前侧支撑腿 BFlh / ST / SM 同时达极佳动态长长度暴露，同时近远端游离腱维持近似定长而中间肌腹充分展开！',
    ],
    phases: [
      { range: [0.0, 0.14], nameZh: 'Ⅰ. 弓步预备定位 (0%–14%)', descZh: '前腿微屈稳踩，后脚置滑盘准备。' },
      { range: [0.14, 0.46], nameZh: 'Ⅱ. 后脚受控滑行拉长 (14%–46%)', descZh: '患侧有效屈髋渐增至 74°+，模拟奔跑前侧着地前拉伸态。' },
      { range: [0.46, 0.62], nameZh: 'Ⅲ. 最远端安全停留 (46%–62%)', descZh: '维持核心骨盆稳定无刺痛，感受可控张力峰。' },
      { range: [0.62, 1.0], nameZh: 'Ⅳ. 控速回收归位 (62%–100%)', descZh: '借可控发力平稳滑回起始位置。' },
    ],
    refs: ['askling2013lprotocol', 'chumanov2011'],
  },

  longLeverBridge: {
    id: 'longLeverBridge',
    shortZh: '仰卧长力臂桥',
    badgeZh: '等长/早中阶 · 屈膝力臂调控',
    sourceBadgeZh: '临床共识示意',
    titleZh: '仰卧长力臂腘绳肌桥 (Long-Lever Hamstring Bridge)',
    titleEn: 'Elevated Heel Isometric Long-Lever Bridge',
    cameraPreset: 'rehabBridge',
    peakProgress: 0.48,
    peakBtnLabelZh: '定格抬臀等长 (48%)',
    paperBasisZh: '【临床依据】广泛用于急性期无代偿等长镇痛与力量监测（如 Hickey 2020 痛阈推进与早期无压缩 PHT 管理 Goom 2016）：通过改变足跟距臀距离（屈膝 30° vs 85°）平滑调节力臂与肌长度负荷。',
    demoBoundaryZh: '【自制教学示意】三维抬高垫箱与屈膝角对照滑块为教学几何模型，具体单腿/双腿负荷与时长依耐受定制。',
    curveBand: { start: 0.14, end: 0.62, labelZh: '抬臀等长稳定期' },
    contrastControl: {
      labelZh: '屈膝力臂调节（30° 长力臂高负荷 vs 85° 短力臂保护）',
      min: 20,
      max: 95,
      step: 5,
      unit: '°',
      defaultVal: 30,
      presetALabelZh: '长力臂 30° (高负荷)',
      presetAVal: 30,
      presetBLabelZh: '短力臂 85° (早期保护)',
      presetBVal: 85,
      explainZh: '屈膝 85° 时足跟贴近臀部，重担偏向臀大肌且腘绳肌处较短安全位；移远至 30° 长力臂则显著增加屈膝力臂与长肌长度负荷！',
    },
    postureCuesZh: [
      '仰卧双肩贴稳地面，脚跟放于垫箱上，按阶段设定屈膝 85°（早期）或 30°（进阶）。',
      '通过脚跟垂直下压平稳抬起骨盆使肩-髋-膝近似共线（切勿过度反弓腰椎）。',
      '保持稳定等长或慢速起落，重点监测大腿后侧中段而非腰部发力感。',
    ],
    observationTipsZh: [
      '切换「30° 长力臂」与「85° 短力臂」对比观察：',
      '① 30° 位时包括单关节 BFsh 在内的四块肌腹均明显拉长，更贴合高速冲刺功能角度；',
      '② 85° 位时所有四块肌肉大幅缩短隆起，适合急性早期安全激活。',
    ],
    phases: [
      { range: [0.0, 0.14], nameZh: 'Ⅰ. 仰卧足跟下压预备 (0%–14%)', descZh: '臀肌与核心微收准备抬臀。' },
      { range: [0.14, 0.36], nameZh: 'Ⅱ. 平稳抬升骨盆 (14%–36%)', descZh: '髋伸至近 0° 中立位，建立后侧张力支撑。' },
      { range: [0.36, 0.62], nameZh: 'Ⅲ. 等长支撑保持 (36%–62%)', descZh: '维持水平骨盆避免侧塌与腰椎过伸。' },
      { range: [0.62, 1.0], nameZh: 'Ⅳ. 控速下放归垫 (62%–100%)', descZh: '缓慢回落放松准备下一循环。' },
    ],
    refs: ['hickey2020', 'goom2016', 'bourne2018'],
  },
};
