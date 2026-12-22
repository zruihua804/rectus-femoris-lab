# 可编辑源码 · Lower Limb Muscle Injury Lab

本目录包含下肢肌肉运动损伤实验室（股直肌 + 腘绳肌）的模块化 Vite + Three.js 可编辑项目：

- `src/core/`：共享数学、材质、骨骼/全身姿势层与可插拔 Three.js 视口壳层
- `src/platform/`：模块注册表、平台主控与 59 篇统一核实文献库
- `src/modules/rectusFemoris/`：股直肌 3D 实验室独立模块
- `src/modules/hamstring/`：腘绳肌损伤 3D 实验室独立模块

仓库根目录的 `index.html` 是 GitHub Pages 直接发布的独立单文件构建产物；修改源码后，请执行：

```bash
npm install
npm run check
npm run build
```

并将生成的 `dist/lower-limb-muscle-injury-lab.html` 覆盖更新到仓库根目录 `index.html`。
