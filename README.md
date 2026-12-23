# Lower Limb Muscle Injury Lab（下肢肌肉运动损伤实验室）

面向骨科运动医学医生与物理治疗师的三维交互教学平台（中文为主、术语双语），由**股直肌（Rectus Femoris）**实验室升级而来，保留原版本全部功能并新增独立的**腘绳肌（Hamstring）**损伤与预防实验室。

## 在线访问（GitHub Pages）

- 平台总入口（默认进入股直肌模块，可切换总览）：https://zruihua804.github.io/rectus-femoris-lab/
- 直达股直肌实验室：https://zruihua804.github.io/rectus-femoris-lab/?module=rectus-femoris
- 直达腘绳肌实验室：https://zruihua804.github.io/rectus-femoris-lab/?module=hamstring

## 核心模块

1. **股直肌损伤实验室（Rectus Femoris 3D Lab）**：双起源头（直头 AIIS / 反折头髋臼上缘）、肌内中央腱与前后方腱膜、髋膝双关节生物力学、BAMIC 分级与 7 种解剖损伤模式、Wallace 2026 / Aspetar 康复实验室（6 个 3D 动作）、ACL 重建 RFT 取腱动画。
2. **腘绳肌损伤与预防实验室（Hamstring Injury Lab）**：
   - 独立四肌构筑（BFlh + 单关节 BFsh + ST 含斜行腱划与圆腱 + SM 宽扁近端游离腱）、坐骨神经与胫/腓总神经分叉、BFsh 零髋力臂不变性、Askling I/II 型对照、远端 T 形交界与 7 亚型 × 4 级损伤；
   - **康复进阶（*Sports Injuries* 2025 第 43 章 · Ito 等 / Hickey 2022a）**：3×3 力量渐进矩阵（疼痛 ≤ 4/10 门禁）、100 m 三阶段渐进跑图解、改良 Askling H-Test 与 **11 个 3D 训练/预防动作**（两点仰卧接触求解器、独立臀推凳、仰卧滑盘、动态跟垫箱、45° 罗马椅、俯卧平板垫，零穿模）；
   - **损伤预防（*Sports Injuries* 2025 第 42 章 · Bizzini & Silvers-Granelli 2025）**：采用**方案 A 混合模式** —— 全部 **FIFA 11+ 15 项动作均配原创高清医学矢量图（SVG）**，高价值动作（#7 平板单腿抬起、#9 北欧挺 NHE、#11 行进弓步及 Part 3 冲刺周期）支持一键联动 **3D 透视演示**；内置丹麦 10 周与荷兰 13 周 NHE RCT 处方表及 Table 3 层级落地矩阵；
   - **双手术动画**：近端撕脱锚钉修复与 ACL 半腱肌腱（ST）取腱。
3. **共享交互与文献库**：**70 篇**经核实 DOI/PMID 原始参考文献、旋转/平移/缩放、点选隐藏与透明化、设计署名与「专注观看 / 退出专注」沉浸 3D 视角（移动端友好）。

## 仓库结构与版本保留

- `index.html`：GitHub Pages 直接发布的独立单文件构建产物（由 `source/` 构建生成）。
- `source/`：模块化 Vite + Three.js 完整可编辑源码（`src/core/`、`src/platform/`、`src/modules/`）。
- `rectus-femoris-source.zip`：`source/` 目录的离线源码压缩包。
- `archive/v1-rectus-femoris` 分支：完整保留升级前的原版股直肌 v1.0 线上版本（提交 `4db2524`）。

> 本平台为程序化解剖与生物力学教学示意模型，不替代真实患者 MRI/CT/超声影像或个体化诊疗决策。
> 设计署名：张瑞华医生设计（Designed by Dr. Zhang Ruihua）
