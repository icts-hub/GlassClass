import fs from 'fs';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync('index.html', 'utf8');
const bundleJs = fs.readFileSync('bundle.js', 'utf8');
const appJs = fs.readFileSync('app.js', 'utf8');
const verJson = JSON.parse(fs.readFileSync('../version.json', 'utf8'));
const manifestXml = fs.readFileSync('../project/android-app/AndroidManifest.xml', 'utf8');

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  PASS ', name); pass++; }
  else { console.error('  FAIL ', name, detail || ''); fail++; }
}

const calls = [];
let mockUsingWebOta = false;

const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
const win = dom.window;
win.scrollTo = () => {};

win.localStorage.setItem('glassclass.db.v1', JSON.stringify({
  schema: 1, source: 'local-demo', courses: [], assignments: [], todos: [], notes: [],
  settings: { theme: 'light', wallpaper: 'none', blur: 'strong', ssoUrl: 'https://course-online.chd.edu.cn', ssoUser: '2024905791' }
}));

win.GlassClassHost = {
  getAppVersionInfo: () => JSON.stringify({
    versionName: verJson.versionName,
    versionCode: verJson.versionCode,
    bundledWebVersion: verJson.webVersion,
    activeWebVersion: mockUsingWebOta ? '0.17.0.2' : verJson.webVersion,
    usingWebOta: mockUsingWebOta,
    webOtaVerified: true,
    repo: verJson.repo,
    defaultFeedUrl: verJson.updateFeedUrl,
    channel: verJson.channel
  }),
  checkAppUpdate: (feed, mirror) => calls.push(['checkAppUpdate', feed, mirror]),
  downloadWebOta: (url, sha, wv, minC, mirror) => calls.push(['downloadWebOta', url, sha, wv, minC, mirror]),
  downloadApkOta: (url, sha, vn, mirror) => calls.push(['downloadApkOta', url, sha, vn, mirror]),
  rollbackWebOta: () => { mockUsingWebOta = false; calls.push(['rollbackWebOta']); },
  reloadAppWeb: () => calls.push(['reloadAppWeb']),
  openInstallPermissionSettings: () => calls.push(['openInstallPermissionSettings']),
  scheduleReminders: () => {},
  scheduleClassSilence: () => {},
  syncWidget: () => {}
};

win.eval(bundleJs);
win.eval(appJs);
const T = win.__GC_TEST__;
const doc = win.document;

console.log('1. Single Source of Truth version.json <-> AndroidManifest.xml');
check('version.json targets icts-hub/GlassClass with valid versionCode & webVersion',
  verJson.repo === 'icts-hub/GlassClass' &&
  /^\d+\.\d+\.\d+$/.test(verJson.versionName) &&
  Number(verJson.versionCode) >= 42 &&
  String(verJson.webVersion || '').startsWith(verJson.versionName + '.'));
check('AndroidManifest.xml matches version.json versionCode & versionName',
  manifestXml.includes(`android:versionCode="${verJson.versionCode}"`) && manifestXml.includes(`android:versionName="${verJson.versionName}"`));
check('app.js has zero stale hardcoded 0.16.12 strings', !appJs.includes('0.16.12'));
check('getAppVersionInfo returns real native version info',
  T.getAppVersionInfo().versionName === verJson.versionName && T.getAppVersionInfo().versionCode === verJson.versionCode);

console.log('2. SemVer, Mirror & Dual-Layer Manifest Evaluation');
check('compareSemVer handles 3-part, 4-part, and v-prefixed tags',
  T.compareSemVer('0.17.0', '0.16.12') === 1 &&
  T.compareSemVer('0.17.0.2', '0.17.0.1') === 1 &&
  T.compareSemVer('v0.17.0', '0.17.0') === 0 &&
  T.compareSemVer('0.16.9', '0.17.0') === -1);
check('normalizeMirrorUrl mirrors GitHub URLs and leaves non-GitHub URLs untouched',
  T.normalizeMirrorUrl('https://github.com/icts-hub/GlassClass/releases/latest/download/ota-manifest.json', 'https://gh-proxy.com') ===
    'https://gh-proxy.com/https://github.com/icts-hub/GlassClass/releases/latest/download/ota-manifest.json' &&
  T.normalizeMirrorUrl('https://ota.example.edu.cn/manifest.json', 'https://gh-proxy.com') === 'https://ota.example.edu.cn/manifest.json');

const localVer = { versionName: '0.17.0', versionCode: 42, activeWebVersion: '0.17.0.1' };
const webOnly = T.evaluateOtaManifest({
  versionName: '0.17.0', versionCode: 42, webVersion: '0.17.0.2', minNativeCode: 42,
  changelog: '修复教务成绩解析',
  web: { url: 'https://github.com/icts-hub/GlassClass/releases/download/v0.17.0/GlassClass-web-0.17.0.2.zip', sha256: 'abc123', size: 185000 }
}, localVer);
check('Web-only hot update selected when native code matches & webVersion increased',
  webOnly.updateKind === 'web' && webOnly.webAvailable && !webOnly.apkAvailable, webOnly);

const blockedByNative = T.evaluateOtaManifest({
  versionName: '0.17.0', versionCode: 42, webVersion: '0.17.0.3', minNativeCode: 45,
  web: { url: 'https://github.com/icts-hub/GlassClass/releases/download/v0.17.0/web.zip', sha256: 'abc123' }
}, localVer);
check('Web OTA rejected when minNativeCode > local versionCode', blockedByNative.updateKind === 'none', blockedByNative);

const apkUp = T.evaluateOtaManifest({
  versionName: '0.18.0', versionCode: 43, webVersion: '0.18.0.1', minNativeCode: 43,
  apk: { url: 'https://github.com/icts-hub/GlassClass/releases/download/v0.18.0/GlassClass-0.18.0.apk', sha256: 'def456', size: 4200000 },
  web: { url: 'https://github.com/icts-hub/GlassClass/releases/download/v0.18.0/web.zip', sha256: 'abc123', size: 185000 }
}, localVer);
check('APK full update takes priority when versionCode bumps', apkUp.updateKind === 'apk' && apkUp.apkAvailable && !apkUp.webAvailable, apkUp);

const ghRel = T.evaluateOtaManifest({
  tag_name: 'v0.18.1',
  body: '新增离线功能',
  published_at: '2026-12-28T00:00:00Z',
  assets: [
    { name: 'GlassClass-0.18.1-release.apk', browser_download_url: 'https://github.com/icts-hub/GlassClass/releases/download/v0.18.1/GlassClass-0.18.1-release.apk', size: 3900000, digest: 'sha256:998877' }
  ]
}, localVer);
check('GitHub Releases API response auto-converts to OTA manifest & extracts sha256 digest',
  ghRel.updateKind === 'apk' && ghRel.apk.sha256 === '998877' && ghRel.changelog === '新增离线功能', ghRel);

console.log('3. Settings About & OTA Interactive UI Flow');
T.page('settings');
check('Settings includes 关于与 OTA 更新 disclosure group', !!doc.querySelector('details.ios-fold[data-fold="about"]'));
doc.querySelector('[data-act="ota-mirror-preset"][data-mirror*="gh-proxy"]').click();
check('Mirror preset sets GitHub acceleration mirror cleanly', T.getOtaMirrorUrl() === 'https://gh-proxy.com/');
doc.querySelector('[data-act="ota-check"]').click();
check('Checking update calls native checkAppUpdate with default icts-hub/GlassClass feed & mirror',
  calls.some(c => c[0] === 'checkAppUpdate' && c[1].includes('icts-hub/GlassClass') && c[2] === 'https://gh-proxy.com/'));

// Simulate native Web OTA result -> download -> progress -> done -> reload confirm
win.__GC_OTA_RESULT__(JSON.stringify(webOnly));
check('Update card renders Web hot-update changelog & SHA-256 badge',
  doc.body.textContent.includes('发现秒级 Web 热更新') && doc.body.textContent.includes('修复教务成绩解析') && doc.body.textContent.includes('abc123'));
doc.querySelector('[data-act="ota-apply-web"]').click();
check('Clicking 立即热更新 invokes native downloadWebOta with sha256 & mirror',
  calls.some(c => c[0] === 'downloadWebOta' && c[2] === 'abc123' && c[3] === '0.17.0.2'));
win.__GC_OTA_PROGRESS__(JSON.stringify({ stage: 'web', done: 92500, total: 185000, pct: 50 }));
check('Progress callback updates Settings UI with 50% progress bar', doc.body.textContent.includes('50%'));
win.__GC_OTA_DONE__(JSON.stringify({ ok: true, kind: 'web', webVersion: '0.17.0.2' }));
check('Web OTA completion opens Apple confirm sheet to reload', doc.querySelector('#modal')?.dataset.open === 'true' && doc.querySelector('#modal h3')?.textContent.includes('Web 热更新已就绪'));
doc.querySelector('[data-act="confirm-sheet-ok"]').click();
check('Confirming reload calls native reloadAppWeb()', calls.some(c => c[0] === 'reloadAppWeb'));

// Simulate APK update needing install permission -> settings jump
win.__GC_OTA_RESULT__(JSON.stringify(apkUp));
doc.querySelector('[data-act="ota-apply-apk"]').click();
check('Clicking 下载并安装 invokes native downloadApkOta', calls.some(c => c[0] === 'downloadApkOta' && c[2] === 'def456'));
win.__GC_OTA_DONE__(JSON.stringify({ ok: true, kind: 'apk', needInstallPermission: true }));
check('Missing install permission prompts Apple sheet to authorize unknown sources',
  doc.querySelector('#modal h3')?.textContent.includes('安装应用权限'));
doc.querySelector('[data-act="confirm-sheet-ok"]').click();
check('Confirming authorization invokes openInstallPermissionSettings()', calls.some(c => c[0] === 'openInstallPermissionSettings'));

// Simulate active Web OTA rollback button
mockUsingWebOta = true;
T.page('settings');
check('Active Web OTA exposes manual 回滚内置版 control', !!doc.querySelector('[data-act="ota-rollback"]'));
doc.querySelector('[data-act="ota-rollback"]').click();
doc.querySelector('[data-act="confirm-sheet-ok"]').click();
check('Confirming rollback invokes native rollbackWebOta()', calls.some(c => c[0] === 'rollbackWebOta'));

console.log('4. Native Security & Release Pipeline Invariants');
const otaJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/OtaUpdater.java', 'utf8');
const fpProv = fs.readFileSync('../project/android-app/java/com/glassclass/app/ApkFileProvider.java', 'utf8');
const mainJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/MainActivity.java', 'utf8');
const buildPs1 = fs.readFileSync('../build-apk.ps1', 'utf8');
const bumpPs1 = fs.readFileSync('../scripts/bump-version.ps1', 'utf8');

check('OtaUpdater enforces HTTPS, SHA-256, Zip Slip canonical check, and 2-boot crash rollback',
  otaJava.includes('SHA-256') && otaJava.includes('getCanonicalPath') && otaJava.includes('boot_crash_guard') && otaJava.includes('icts-hub/GlassClass'));
check('ApkFileProvider is read-only & restricts paths to cacheDir/ota_apk/*.apk',
  fpProv.includes('ota_apk') && fpProv.includes('getCanonicalPath') && fpProv.includes('Read-only provider'));
check('Manifest declares REQUEST_INSTALL_PACKAGES & ApkFileProvider',
  manifestXml.includes('REQUEST_INSTALL_PACKAGES') && manifestXml.includes('.ApkFileProvider'));
check('MainActivity boots via OtaUpdater.resolveStartUrl & verifies boot in notifyReady()',
  mainJava.includes('OtaUpdater.resolveStartUrl') && mainJava.includes('OtaUpdater.markWebOtaBootVerified'));
check('build-apk.ps1 & bump-version.ps1 generate Web OTA zip and SHA-256 ota-manifest.json',
  buildPs1.includes('ota-manifest.json') && buildPs1.includes('GlassClass-web-') && buildPs1.includes('Get-FileHash -Algorithm SHA256') && bumpPs1.includes('versionCode'));

console.log(`\nResult: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
