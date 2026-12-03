// 极简打包器：把 4 个 ESM 模块转成一个 classic 脚本（file:// WebView 不能加载 module）
import fs from 'fs';
import path from 'path';

const dir = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const mods = [
  { file: 'network-service.js', names: ['NetworkService', 'NetworkError', 'ErrorKind', 'classify', 'backoffDelay'] },
  { file: 'contracts.js', names: ['CONTRACTS', 'parseCourse', 'parseActivity', 'parseTodos', 'parsePaged'] },
  { file: 'providers.js', names: ['createProvider', 'createDemoProvider', 'createHttpProvider', 'ProviderError', 'SOURCE', 'READ_ONLY_ENDPOINTS', 'createNativeProvider', 'NATIVE_SOURCE'] },
  { file: 'store.js', names: ['SCHEMA_VERSION', 'STORAGE_KEY', 'load', 'save', 'add', 'update', 'remove', 'exportJSON', 'importJSON', 'wipe', 'createMemoryStorage', 'collections'] }
];

let out = '(function(){\n"use strict";\nwindow.GC = window.GC || {};\n';
for (const m of mods) {
  let src = fs.readFileSync(path.join(dir, m.file), 'utf8');
  // import { a, b } from './x.js';  ->  const { a, b } = window.GC;
  src = src.replace(/import\s*\{([^}]+)\}\s*from\s*['"][^'"]+['"];?/g, 'const {$1} = window.GC;');
  // export { a, b };  -> 删除（由下方显式挂载）
  src = src.replace(/export\s*\{[^}]*\};?/g, '');
  // export const/function/class/let  -> 去掉 export
  src = src.replace(/^export\s+(const|let|var|function|class)\s/gm, '$1 ');
  out += '\n/* ===== ' + m.file + ' ===== */\n(function(){\n' + src + '\n' +
    'Object.assign(window.GC, {' + m.names.map(n => `${n}: typeof ${n} !== 'undefined' ? ${n} : undefined`).join(', ') + '});\n' +
    '})();\n';
}
out += '\nwindow.GC.store = { load: window.GC.load, save: window.GC.save, add: window.GC.add, update: window.GC.update, remove: window.GC.remove, exportJSON: window.GC.exportJSON, importJSON: window.GC.importJSON, wipe: window.GC.wipe, SCHEMA_VERSION: window.GC.SCHEMA_VERSION };\n})();\n';

fs.writeFileSync(path.join(dir, 'bundle.js'), out, 'utf8');
console.log('bundle.js written:', (out.length / 1024).toFixed(1) + ' KB');
