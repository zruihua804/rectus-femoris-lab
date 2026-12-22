import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const stageDir = path.join(distDir, '_zip_stage');
const zipPath = path.join(distDir, 'lower-limb-muscle-injury-lab-static.zip');
const legacyZipPath = path.join(distDir, 'rectus-femoris-3d-lab-static.zip');

if (!fs.existsSync(path.join(distDir, 'index.html')) || !fs.existsSync(path.join(distDir, 'lower-limb-muscle-injury-lab.html'))) {
  throw new Error('Missing dist build outputs. Run "npm run build" before "npm run zip".');
}

fs.rmSync(stageDir, { recursive: true, force: true });
fs.rmSync(zipPath, { force: true });
fs.rmSync(legacyZipPath, { force: true });

const bundleRoot = path.join(stageDir, 'lower-limb-muscle-injury-lab-static');
fs.mkdirSync(bundleRoot, { recursive: true });

for (const name of ['index.html', 'lower-limb-muscle-injury-lab.html', 'rectus-femoris-3d-lab.html']) {
  const fp = path.join(distDir, name);
  if (fs.existsSync(fp)) fs.copyFileSync(fp, path.join(bundleRoot, name));
}
if (fs.existsSync(path.join(distDir, 'assets'))) {
  fs.cpSync(path.join(distDir, 'assets'), path.join(bundleRoot, 'assets'), { recursive: true });
}
for (const docName of ['README.md', 'DEPLOY_GITHUB_PAGES.md']) {
  const srcDoc = path.join(rootDir, docName);
  if (fs.existsSync(srcDoc)) {
    fs.copyFileSync(srcDoc, path.join(bundleRoot, docName));
  }
}

execFileSync('zip', ['-r', '-q', zipPath, 'lower-limb-muscle-injury-lab-static'], { cwd: stageDir });
fs.copyFileSync(zipPath, legacyZipPath);
fs.rmSync(stageDir, { recursive: true, force: true });

const kb = (fs.statSync(zipPath).size / 1024).toFixed(1);
console.log(`Generated static project ZIP:\n  - ${zipPath} (${kb} KB)\n  - ${legacyZipPath} (${kb} KB)`);
