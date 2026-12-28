import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const webDir = path.join(root, 'tronclass-redesign');
const bundlePath = path.join(webDir, 'bundle.js');
const modulesDir = path.join(webDir, 'modules');

const START = '\n/* === GC_MODULES_START === */';
const END = '/* === GC_MODULES_END === */\n';

const rawBundle = fs.readFileSync(bundlePath, 'utf8');
const startIdx = rawBundle.indexOf('/* === GC_MODULES_START === */');
const baseBundle = (startIdx >= 0 ? rawBundle.slice(0, startIdx) : rawBundle).trimEnd();

const moduleFiles = fs.existsSync(modulesDir)
  ? fs.readdirSync(modulesDir).filter((f) => f.endsWith('.js')).sort()
  : [];

const parts = moduleFiles.map((file) => {
  const src = fs.readFileSync(path.join(modulesDir, file), 'utf8').trim();
  return `/* ===== modules/${file} ===== */\n${src}`;
});

const nextBundle = parts.length
  ? `${baseBundle}${START}\n${parts.join('\n\n')}\n${END}`
  : `${baseBundle}\n`;

if (nextBundle !== rawBundle) {
  fs.writeFileSync(bundlePath, nextBundle, 'utf8');
  console.log(`Synced ${moduleFiles.length} modules into tronclass-redesign/bundle.js (${moduleFiles.join(', ')})`);
} else {
  console.log(`tronclass-redesign/bundle.js already up-to-date (${moduleFiles.length} modules)`);
}
