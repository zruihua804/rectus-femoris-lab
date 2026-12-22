# 下肢肌肉运动损伤实验室 · Lower Limb Muscle Injury Lab (v2.0)

面向骨科运动医学医生、康复治疗师与运动科学教学的 **模块化三维下肢肌肉损伤交互式实验平台**。当前平台已上线两大独立模块，并预留可扩展下肢肌群插件架构：

1. **股直肌损伤实验室 (`Rectus Femoris 3D Lab`)** — 大腿前侧双关节屈髋/伸膝肌群（完整保留 v1.0 全部功能与质量）
2. **腘绳肌损伤实验室 (`Hamstring Injury Lab`)** — 大腿后侧四头肌群与双神经支配独立建模

> **版本保留说明**：原始单模块版 `Rectus Femoris 3D Lab v1.0` 已完整保留在 Git 分支 `main`（标签 `v1.0-rectus-femoris`）；当前升级版平台与腘绳肌模块在独立分支 `feat/lower-limb-hamstring-lab` 开发。

---

## 一、模块化平台架构

```text
src/
├── core/                         # 共享底层三维引擎与解剖几何工具
│   ├── math.js                   # 参数化网格、弧长样条帧、关键帧插值
│   ├── materials.js              # 共享 PBR/CanvasTexture 解剖材质库
│   ├── skeleton.js               # 共享右半骨盆（含坐骨双面/AIIS/骶结节韧带）、股骨（含粗线）、髌骨恒长滑车求解、胫腓骨头、取腱器与全身姿势道具
│   └── viewerShell.js            # LowerLimbViewer 插件宿主（支持旋转/平移/聚焦/单结构隐藏透明/闭链贴地贴垫求解）
├── platform/                     # 统一平台入口与共享服务
│   ├── app.js                    # 模块切换、平台总览 Hub、共享文献库筛选、共享科学边界声明、动态导航与动画驱动
│   ├── registry.js               # 已上线模块与规划扩展槽位注册表（小腿三头肌 / 内收肌预留）
│   └── references.js             # 合并去重 59 篇经 DOI/PMID 核实的原始医学文献
├── modules/
│   ├── rectusFemoris/            # 股直肌独立模块（rfBiomechanics / rfClinicalData / rfRehabData / rfRig / rfSvg / index）
│   └── hamstring/                # 腘绳肌独立模块（hamBiomechanics / hamClinicalData / hamRehabData / hamRig / hamSvg / index）
└── main.js                       # 平台启动入口
```

---

## 二、两大模块核心特性对照

| 维度 | 股直肌模块 (RF) | 腘绳肌模块 (HS) |
| --- | --- | --- |
| **3D 独立解剖** | 直头 (AIIS)、反折头、前方腱膜、肌内中央腱、外层单羽状+内层双羽状“肌中肌”、后方 U 形腱膜、远端三层股四头肌腱与髌上囊 | **BFlh**（后内侧联合腱 + 金色中央腱）、**BFsh**（单关节粗线起点 + **远端 T 形交界**）、**ST**（斜行腱划 + ~40% 长圆绳索腱→鹅足）、**SM**（前外侧独立面 + 宽扁膜状游离腱 + 三臂止点）及 **坐骨神经 → 胫/腓总神经分叉** |
| **定长肌腱 / 收缩肌腹** | 近端直头 `5.1%` / 远端腱 `5.0%` / 髌腱 `0.0%` 恒长；肌腹 `2.51 → 4.41`（`1.42x` 体积膨隆） | BFlh 近端 `6.7%` / 远端 `6.3%` / ST 圆腱 `6.3%` / SM 游离腱 `7.0%` 恒长；BFlh 肌腹 `2.58 → 4.23`（`1.40x` 体积膨隆） |
| **生物力学差异** | 屈髋缩短、屈膝拉长 | **方向完全相反**：屈髋/骨盆前倾拉长双关节 BFlh/ST/SM；**单关节 BFsh 髋力臂严格为 `0.0 cm`** |
| **动作机制与损伤分型** | 踢球/冲刺/深蹲/跳跃/步态 + 7 模式 × 4 级 + BAMIC | 高速冲刺（Late Swing）/高踢牵伸/起跑加速/RDL/跑步 + **Askling I vs II 型** + **7 大亚型（含远端 T 形交界 & PHT & 近端撕脱）** |
| **康复实验室** | Aspetar 2026 六阶段 + 6 个 3D 动作（反向北欧挺、后仰坐姿伸膝等） | **NHE 北欧挺 + RDL 硬拉 + Askling L-Protocol（Extender / Diver / Glider）+ 仰卧长力臂桥**（Bourne 2018 屈髋/屈膝双通道 + Hickey 2020 痛阈） |
| **手术与取腱示意** | ACL 浅层股直肌腱（RFT）三层分离与取腱器推进 | ① **近端腘绳肌撕脱锚钉修复与坐骨神经松解**；② **ACL 半腱肌腱（ST）鹅足取腱与附属腱索离断** |

---

## 三、本地开发、验证与交付产物

```bash
npm run check      # 运行 RF + 腘绳肌全部力学/几何/文献/SVG 自动化测试
npm run build      # 构建 dist/ 并内联生成单文件离线 HTML
npm run zip        # 打包静态发布 ZIP（不含本地受版权保护的 PDF）
npm run preview    # 启动本地预览（默认端口 5189）
```

- **离线单文件（双击即可使用）**：`dist/lower-limb-muscle-injury-lab.html`（同步保留 `dist/rectus-femoris-3d-lab.html`）
- **静态发布包**：`dist/lower-limb-muscle-injury-lab-static.zip`
- **URL 直达指定模块**：`?module=hamstring` 或 `#hamstring` 直达腘绳肌模块；默认启动股直肌模块。

---

## 四、后续可扩展新肌群模块方式

1. 在 `src/modules/<muscleId>/` 下新建 `*Biomechanics.js`、`*ClinicalData.js`、`*RehabData.js`、`*Rig.js`、`*Svg.js` 与 `index.js`；
2. 实现统一的 `LowerLimbViewer` Rig 插件接口与 UI 模块契约（`mount / switchMode / renderRightPanelHtml / bindRightPanelEvents / renderMiniTelemetryHtml / tick`）；
3. 在 `src/platform/registry.js`、`src/platform/references.js` 与 `src/platform/app.js` 中注册即可上线。

---

## 五、科学边界声明

- 本平台全部 3D 模型、横断面 SVG 与力臂/MTU 曲线为基于公开同行评议文献构建的**教学示意模型**，严禁替代具体患者的 MRI/CT/超声影像诊断或有限元力学测算。
- 所有康复进阶与重返运动窗口均为群体文献参考区间，临床决策应严格依据无痛功能、等长/离心肌力对称性（LSI）、Askling H-Test 及专项跑跳测试通关标准。
