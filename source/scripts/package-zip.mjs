import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const stageDir = path.join(distDir, '_zip_stage');
const zipPath = path.join(distDir, 'rectus-femoris-3d-lab-static.zip');

if (!fs.existsSync(path.join(distDir, 'index.html')) || !fs.existsSync(path.join(distDir, 'rectus-femoris-3d-lab.html'))) {
  throw new Error('Missing dist build outputs. Run "npm run build" before "npm run zip".');
}

fs.rmSync(stageDir, { recursive: true, force: true });
fs.rmSync(zipPath, { force: true });

const bundleRoot = path.join(stageDir, 'rectus-femoris-3d-lab-static');
fs.mkdirSync(bundleRoot, { recursive: true });

fs.copyFileSync(path.join(distDir, 'index.html'), path.join(bundleRoot, 'index.html'));
fs.copyFileSync(path.join(distDir, 'rectus-femoris-3d-lab.html'), path.join(bundleRoot, 'rectus-femoris-3d-lab.html'));

if (fs.existsSync(path.join(distDir, 'assets'))) {
  fs.cpSync(path.join(distDir, 'assets'), path.join(bundleRoot, 'assets'), { recursive: true });
}
for (const docName of ['README.md', 'DEPLOY_GITHUB_PAGES.md']) {
  const srcDoc = path.join(rootDir, docName);
  if (fs.existsSync(srcDoc)) {
    fs.copyFileSync(srcDoc, path.join(bundleRoot, docName));
  }
}

execFileSync('zip', ['-r', '-q', zipPath, 'rectus-femoris-3d-lab-static'], { cwd: stageDir });
fs.rmSync(stageDir, { recursive: true, force: true });

const kb = (fs.statSync(zipPath).size / 1024).toFixed(1);
console.log(`Generated static project ZIP: ${zipPath} (${kb} KB)`);
