/**
 * platform/registry.js
 * Metadata registry for live Lower Limb Muscle Injury Lab modules and planned expansion slots.
 */
export const PLATFORM_MODULES_META = [
  {
    id: 'rectusFemoris',
    status: 'live',
    code: 'RF',
    accent: '#38bdf8',
    shortZh: '股直肌',
    regionZh: '大腿前侧 · 双关节伸膝/屈髋肌',
    titleZh: '股直肌损伤实验室 (Rectus Femoris 3D Lab)',
    summaryZh: '直头/反折头双起源、肌内中央腱与“肌中肌”双层羽状构筑、5大动作机制、BAMIC与7模式4级分型、Aspetar六阶段康复（6个3D动作）及 ACL 浅层 RFT 取腱示意。',
    highlights: ['肌中肌双层构筑', 'BAMIC + 7模式×4级', 'Aspetar 2026 六阶段', 'ACL RFT 三层取腱'],
    quickModes: [
      { id: 'anatomy', label: '解剖分层' },
      { id: 'biomech', label: '力学与动作' },
      { id: 'injury', label: '损伤与 BAMIC' },
      { id: 'rehab', label: '康复实验室' },
      { id: 'acl', label: 'ACL 取腱' },
    ],
  },
  {
    id: 'hamstring',
    status: 'live',
    code: 'HS',
    accent: '#f97316',
    shortZh: '腘绳肌',
    regionZh: '大腿后侧 · 四头肌群 / 双神经支配',
    titleZh: '腘绳肌损伤实验室 (Hamstring Injury Lab)',
    summaryZh: '独立呈现 BFlh（中央腱）/ BFsh（单关节腓总N）/ ST（腱划+长圆腱）/ SM（宽扁游离腱+三臂止点）及坐骨神经分叉；Askling I/II 型机制、远端 T 形交界、L-Protocol + NHE + RDL 康复及撕脱修复/ST取腱。',
    highlights: ['四肌独立建模与坐骨神经', 'BFsh 单关节零髋力臂验证', 'Askling I/II + T形交界', '撕脱锚钉修复 + ST取腱'],
    quickModes: [
      { id: 'anatomy', label: '解剖分层' },
      { id: 'biomech', label: '四肌力学' },
      { id: 'injury', label: '损伤分型' },
      { id: 'rehab', label: '康复实验室' },
      { id: 'surgical', label: '手术与取腱' },
    ],
  },
  {
    id: 'calf',
    status: 'live',
    code: 'CS',
    accent: '#10b981',
    shortZh: '小腿三头肌',
    regionZh: '小腿后侧 · 腓肠肌/比目鱼肌/跟腱复合体',
    titleZh: '小腿三头肌损伤实验室 (Calf / Triceps Surae Lab)',
    summaryZh: '独立呈现双关节腓肠肌 (MG 内侧低位 / LG 外侧高位)、单关节比目鱼肌三腱膜系统 (CT/MA/LA) 与连续汇合的小腿三头肌总腱 / 跟腱（Doral 2010; Szaro 2009）；验证 Silfverskiöld 零膝力臂不变性、Tennis Leg (Pedret 2020) 与 Prakash 0–3 分级、Green 2022 六阶段与 Alfredson 康复。',
    highlights: ['比目鱼肌三腱膜 + 连续统一跟腱', 'Silfverskiöld 零膝力臂验证', 'Tennis Leg vs CT 分型', 'Green 2022 六阶段康复'],
    quickModes: [
      { id: 'anatomy', label: '解剖分层' },
      { id: 'biomech', label: '膝踝联动' },
      { id: 'injury', label: '损伤分型' },
      { id: 'rehab', label: '康复实验室' },
      { id: 'clinical', label: '修复与超声' },
    ],
  },
  {
    id: 'adductor',
    status: 'live',
    code: 'AD',
    accent: '#ec4899',
    shortZh: '内收肌',
    regionZh: '大腿内侧与腹股沟 · 长收肌/PLAC/Doha 五大实体',
    titleZh: '内收肌与运动性腹股沟痛实验室 (Adductor & Groin Pain Lab)',
    summaryZh: '独立呈现长收肌（扇形股骨粗线附着）、PLAC 耻骨前复合体（锥状肌/耻骨前韧带/耻骨下韧带/腹直肌分层）、深层内收肌、双关节股薄肌与腹股沟鉴别层；整合 Aspetar 2026 六阶段循证康复实验室、Doha 5 步查体与多模态影像评估、Neumann 矢状面力矩反转及零穿模 3D 动作。',
    highlights: ['扇形骨皮质附着 + PLAC', 'Doha 5 步查体与影像评估', 'Neumann 矢状面力矩反转', 'Aspetar 2026 六阶段康复'],
    quickModes: [
      { id: 'anatomy', label: '解剖分层' },
      { id: 'biomech', label: '力学与反转' },
      { id: 'injury', label: 'Doha 与 PLAC' },
      { id: 'rehab', label: '康复实验室' },
      { id: 'clinical', label: '查体与影像' },
    ],
  },
];

export const PLANNED_EXPANSION_SLOTS = [
  {
    id: 'ankleLigament',
    code: 'AL',
    titleZh: '踝外侧韧带与不稳 (规划中)',
    descZh: '后续可接入 ATFL/CFL 韧带复合体、急性踝扭伤分级与本体感觉阶梯康复模块。',
  },
  {
    id: 'glutealHip',
    code: 'GH',
    titleZh: '臀肌与髋外展/深旋肌群 (规划中)',
    descZh: '后续可扩展臀中/小肌肌腱病、大转子疼痛综合征 (GTPS) 与髋关节稳定训练模块。',
  },
];
