# GitHub Pages 部署与离线分发指南 · Rectus Femoris 3D Lab

本项目已配置好相对路径构建（`base: './'`）和自动化 GitHub Actions 工作流（`.github/workflows/deploy.yml`），无论部署在 GitHub 个人域名根目录还是子路径仓库（`https://<username>.github.io/<repo-name>/`），均可即开即用。

---

## 方法一：推送完整源码，通过 GitHub Actions 全自动构建发布（推荐）

1. 在 GitHub 上新建一个**公开仓库**（例如 `rectus-femoris-3d-lab`）。
2. 在本地项目根目录 `rectus-femoris-lab/` 内初始化 Git 并推送到 `main` 分支：
   ```bash
   cd rectus-femoris-lab
   git init
   git add .
   git commit -m "feat: initial release of Rectus Femoris 3D Lab"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/rectus-femoris-3d-lab.git
   git push -u origin main
   ```
3. 打开 GitHub 仓库页面 → **Settings** → **Pages** → **Build and deployment** → **Source** 下拉框选择 **GitHub Actions**。
4. 等待约 1 分钟，`Deploy Rectus Femoris 3D Lab to GitHub Pages` 工作流会自动执行 `npm install` → `npm run check`（生物力学与 3D 几何测试）→ `npm run build` 并发布到生产环境。
5. 发布成功后，Pages 设置页顶部会展示永久免费 HTTPS 链接：`https://<你的用户名>.github.io/rectus-femoris-3d-lab/`，手机微信、Safari、Chrome 及桌面端均可直接打开。

---

## 方法二：直接上传静态打包 ZIP / `dist` 文件（无需配置 Node 或 Actions）

1. 解压交付压缩包 `dist/rectus-femoris-3d-lab-static.zip`（包含 `index.html`、`assets/`、`rectus-femoris-3d-lab.html` 等纯静态文件）。
2. 将解压文件夹内的 `index.html` 与 `assets/` 文件夹直接上传至一个 GitHub 仓库的 `main` 分支根目录（或 `gh-pages` 分支）。
3. 进入仓库 **Settings** → **Pages** → **Source** 选择 **Deploy from a branch** → 选择对应分支和 `/ (root)` → 保存即可生效。

---

## 方法三：本地与离线打开说明

- **独立单文件版 (`dist/rectus-femoris-3d-lab.html`)**：已将全部 JavaScript（含 Three.js 内核）和 CSS 样式内联为单一 HTML 文件。在电脑端可直接通过支持 WebGL 的现代浏览器打开，或在任意本地静态服务下打开；若部分浏览器因 `file://` 安全策略限制 ES Module 脚本执行，请按以下任一方式用本地静态服务器启动（1 秒生效）：
  ```bash
  # 在 dist/ 目录下使用 Python 一键开启本地网页服务
  cd dist
  python3 -m http.server 8080
  # 随后浏览器访问 http://127.0.0.1:8080/ 或 http://127.0.0.1:8080/rectus-femoris-3d-lab.html
  ```
- **局域网手机实测预览**：在项目根目录运行 `npm run dev` 或 `npm run preview`，确保手机和电脑连在同一 Wi-Fi，用手机浏览器打开控制台显示的局域网地址（`http://<电脑IP>:5188/`）即可体验单指旋转与双指缩放。
