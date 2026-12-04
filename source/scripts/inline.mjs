import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const distDir = path.resolve(process.cwd(), 'dist');
const indexPath = path.join(distDir, 'index.html');
const outPath = path.join(distDir, 'rectus-femoris-3d-lab.html');

let html = fs.readFileSync(indexPath, 'utf8');

// Inline stylesheets
html = html.replace(/<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi, (full, href) => {
  const cleanHref = href.replace(/^\.\//, '').replace(/^\//, '');
  const cssPath = path.join(distDir, cleanHref);
  if (!fs.existsSync(cssPath)) return full;
  const css = fs.readFileSync(cssPath, 'utf8');
  return `<style>\n${css}\n</style>`;
});

// Inline module scripts (escape </script so script tags inside strings never close early)
html = html.replace(/<script\b[^>]*type=["']module["'][^>]*src=["']([^"']+)["'][^>]*><\/script>/gi, (full, src) => {
  const cleanSrc = src.replace(/^\.\//, '').replace(/^\//, '');
  const jsPath = path.join(distDir, cleanSrc);
  if (!fs.existsSync(jsPath)) return full;
  const js = fs.readFileSync(jsPath, 'utf8').replace(/<\/script/gi, '<\\/script');
  return `<script type="module">\n${js}\n</script>`;
});

// Verify no unresolved external local asset references remain
assert.ok(!/<link\b[^>]*rel=["']stylesheet["'][^>]*href=["'][^"']+["']/i.test(html), 'Unresolved stylesheet href remained in standalone bundle');
assert.ok(!/<script\b[^>]*src=["'][^"']+["']/i.test(html), 'Unresolved script src remained in standalone bundle');

fs.writeFileSync(outPath, html, 'utf8');
const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
console.log(`Generated standalone offline bundle: ${outPath} (${kb} KB)`);
