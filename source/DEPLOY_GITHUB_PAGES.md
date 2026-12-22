# GitHub Pages 部署与离线分发指南 · Lower Limb Muscle Injury Lab（下肢肌肉运动损伤实验室）

本项目已配置好相对路径构建（`base: './'`）和自动化 GitHub Actions 工作流（`.github/workflows/deploy.yml`），无论部署在 GitHub 个人域名根目录还是子路径仓库（`https://<username>.github.io/<repo-name>/`），均可即开即用。

当前升级版包含统一平台入口与两个独立肌群实验室，支持 URL 参数直达：
- 平台总入口：`./`（展示股直肌与腘绳肌两大模块卡片）
- 股直肌实验室：`?module=rectus-femoris`
- 腘绳肌损伤实验室：`?module=hamstring`

> 分支说明：原始单模块版本已完整保留在 `main` 分支（标签 `v1.0-rectus-femoris`，提交 `4548d45`）；模块化平台与腘绳肌损伤模块在独立分支 `feat/lower-limb-hamstring-lab` 开发。

---

## 方法一：推送完整源码，通过 GitHub Actions 全自动构建发布（推荐）

1. 在 GitHub 上新建一个**公开仓库**（例如 `lower-limb-muscle-injury-lab`）。
2. 如需发布升级后的双模块版本，可在合并至默认分支后推送到 GitHub（或直接推送当前功能分支）：
   ```bash
   cd rectus-femoris-lab
   # 如需保留 v1.0 标签并推送分支
   git remote add origin https://github.com/<你的用户名>/lower-limb-muscle-injury-lab.git
   git push -u origin main --tags
   git push -u origin feat/lower-limb-hamstring-lab
   ```
3. 打开 GitHub 仓库页面 → **Settings** → **Pages** → **Build and deployment** → **Source** 下拉框选择 **GitHub Actions**。
4. 等待约 1 分钟，工作流会自动执行 `npm install` → `npm run check`（双模块生物力学、肌腱等长、参考文献完整性测试）→ `npm run build` 并发布到生产环境。
5. 发布成功后，Pages 设置页顶部会展示永久免费 HTTPS 链接：
   - 平台总入口：`https://<你的用户名>.github.io/lower-limb-muscle-injury-lab/`
   - 直达股直肌：`https://<你的用户名>.github.io/lower-limb-muscle-injury-lab/?module=rectus-femoris`
   - 直达腘绳肌：`https://<你的用户名>.github.io/lower-limb-muscle-injury-lab/?module=hamstring`

手机微信、Safari、Chrome 及桌面端均可直接打开。

---

## 方法二：直接上传静态打包 ZIP / `dist` 文件（无需配置 Node 或 Actions）

1. 解压交付压缩包 `dist/lower-limb-muscle-injury-lab-static.zip`（包含 `index.html`、`assets/`、单文件版 `lower-limb-muscle-injury-lab.html` 以及向后兼容副本 `rectus-femoris-3d-lab.html`）。
2. 将解压文件夹内的 `index.html` 与 `assets/` 文件夹直接上传至一个 GitHub 仓库的 `main` 分支根目录（或 `gh-pages` 分支）。
3. 进入仓库 **Settings** → **Pages** → **Source** 选择 **Deploy from a branch** → 选择对应分支和 `/ (root)` → 保存即可生效。

---

## 方法三：本地与离线打开说明

- **独立单文件版 (`dist/lower-limb-muscle-injury-lab.html`)**：已将全部 JavaScript（含 Three.js 内核）和 CSS 样式内联为单一 HTML 文件（同时生成兼容副本 `dist/rectus-femoris-3d-lab.html`）。若部分浏览器因 `file://` 安全策略限制 ES Module 脚本执行，请用本地静态服务器启动（1 秒生效）：
  ```bash
  # 在 dist/ 目录下使用 Python 一键开启本地网页服务
  cd dist
  python3 -m http.server 8080
  # 平台入口：http://127.0.0.1:8080/
  # 单文件直达腘绳肌：http://127.0.0.1:8080/lower-limb-muscle-injury-lab.html?module=hamstring
  # 单文件直达股直肌：http://127.0.0.1:8080/lower-limb-muscle-injury-lab.html?module=rectus-femoris
  ```
- **开发 / 局域网手机实测预览**：在项目根目录运行 `npm run dev` 或 `npm run preview`，确保手机和电脑连在同一 Wi-Fi，用手机浏览器打开控制台显示的局域网地址即可体验单指旋转、双指缩放与底部抽屉交互。
