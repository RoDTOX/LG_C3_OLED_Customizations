import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.join(__dirname, '..', 'radio-webos-app');

const errors = [];

function checkFileExists(rel) {
  const p = path.join(APP_DIR, rel);
  if (!fs.existsSync(p)) {
    errors.push(`Missing required webOS file: ${rel}`);
    return null;
  }
  return fs.readFileSync(p, 'utf8');
}

const html = checkFileExists('index.html');
const css = checkFileExists('css/style.css');
const appinfoRaw = checkFileExists('appinfo.json');

if (html) {
  if (!/width=1280,\s*height=720/.test(html)) {
    errors.push('index.html must preserve viewport width=1280, height=720');
  }
  if (/<audio[^>]*crossorigin/i.test(html)) {
    errors.push('index.html <audio> must NOT include crossorigin attribute');
  }
  if (!/class="[^"]*focusable/.test(html)) {
    errors.push('index.html must include .focusable D-pad elements');
  }
}

if (css) {
  if (/backdrop-filter/i.test(css)) {
    errors.push('css/style.css must NOT contain backdrop-filter (unsupported/slow on LG webOS)');
  }
  if (!/1280px/.test(css) || !/720px/.test(css)) {
    errors.push('css/style.css must preserve 1280x720 fixed TV canvas dimensions');
  }
}

if (appinfoRaw) {
  try {
    const info = JSON.parse(appinfoRaw);
    if (info.resolution !== '1280x720') {
      errors.push('appinfo.json resolution must remain 1280x720');
    }
  } catch (e) {
    errors.push(`Invalid appinfo.json: ${e.message}`);
  }
}

const jsDir = path.join(APP_DIR, 'js');
const jsFiles = fs.existsSync(jsDir)
  ? fs.readdirSync(jsDir).filter((f) => f.endsWith('.js'))
  : [];

for (const file of jsFiles) {
  const full = path.join(jsDir, file);
  const src = fs.readFileSync(full, 'utf8');

  // Check syntax using Node vm.Script
  try {
    new vm.Script(src, { filename: file });
  } catch (e) {
    errors.push(`Syntax error in js/${file}: ${e.message}`);
  }

  // Strip single-line and block comments plus simple string literals for operator checks
  const stripped = src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\])\/\/.*$/gm, '$1')
    .replace(/'(?:\\.|[^'\\])*'/g, "''")
    .replace(/"(?:\\.|[^"\\])*"/g, '""');

  if (/\?\./.test(stripped)) {
    errors.push(`js/${file} contains forbidden optional chaining (?.)`);
  }
  if (/\?\?/.test(stripped)) {
    errors.push(`js/${file} contains nullish coalescing (??) - avoid for older webOS Chromium`);
  }
  if (/crossorigin/i.test(src)) {
    errors.push(`js/${file} references crossorigin - avoid on <audio> streams`);
  }
}

if (errors.length) {
  console.error('webOS verification FAILED:');
  for (const err of errors) console.error('  - ' + err);
  process.exit(1);
}

console.log(`webOS verification PASSED (${jsFiles.length} JS modules, CSS, HTML, appinfo.json valid).`);
