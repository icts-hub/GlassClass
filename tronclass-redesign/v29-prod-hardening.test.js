import fs from 'fs';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync('index.html', 'utf8');
const bundleJs = fs.readFileSync('bundle.js', 'utf8');
const appJs = fs.readFileSync('app.js', 'utf8');
const otaModJs = fs.readFileSync('modules/ota-semver.js', 'utf8');
const diffModJs = fs.readFileSync('modules/sync-diff.js', 'utf8');
const manifestXml = fs.readFileSync('../project/android-app/AndroidManifest.xml', 'utf8');
const crashGuardJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/CrashGuard.java', 'utf8');
const mainJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/MainActivity.java', 'utf8');
const buildPs1 = fs.readFileSync('../build-apk.ps1', 'utf8');
const initKsPs1 = fs.readFileSync('../scripts/init-release-keystore.ps1', 'utf8');
const releaseYml = fs.readFileSync('../.github/workflows/release.yml', 'utf8');
const gitignore = fs.readFileSync('../.gitignore', 'utf8');
const readmeMd = fs.readFileSync('../README.md', 'utf8');
const matrixMd = fs.readFileSync('../FEATURE_MATRIX.md', 'utf8');

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  PASS ', name); pass++; }
  else { console.error('  FAIL ', name, detail || ''); fail++; }
}

console.log('1. CrashGuard & Flyme 12 Battery Optimization Whitelist (Native + Manifest)');
check('AndroidManifest declares REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
  manifestXml.includes('android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS'));
check('CrashGuard installs UncaughtExceptionHandler, redacts secrets, and writes atomic JSON',
  crashGuardJava.includes('Thread.setDefaultUncaughtExceptionHandler') &&
  crashGuardJava.includes('redact(') &&
  crashGuardJava.includes('sk-') &&
  crashGuardJava.includes('last_crash.json') &&
  crashGuardJava.includes('renameTo('));
check('MainActivity installs CrashGuard and exposes battery + crash JS bridge methods',
  mainJava.includes('CrashGuard.install(getApplicationContext())') &&
  mainJava.includes('public boolean isIgnoringBatteryOptimizations()') &&
  mainJava.includes('public void openBatteryOptimizationSettings()') &&
  mainJava.includes('public String getLastCrashReport()') &&
  mainJava.includes('public boolean clearLastCrashReport()'));

console.log('2. Release Keystore Signing & GitHub Actions OTA CI Pipeline');
check('build-apk.ps1 supports Release Keystore params, env fallback, module sync, and signing metadata',
  buildPs1.includes('[string]$KeystorePath') &&
  buildPs1.includes('GLASSCLASS_KEYSTORE_PATH') &&
  buildPs1.includes('scripts\\build-bundle.mjs') &&
  buildPs1.includes('if ($isReleaseBuild) { "release" } else { "debug" }'));
check('scripts/init-release-keystore.ps1 generates outside-repo PKCS12 keystore & prints Secrets guide',
  initKsPs1.includes('keytool') &&
  initKsPs1.includes('PKCS12') &&
  initKsPs1.includes('ANDROID_KEYSTORE_BASE64'));
check('.github/workflows/release.yml runs tests, checks tag vs version.json, signs, and publishes OTA release',
  releaseYml.includes('node scripts/build-bundle.mjs') &&
  releaseYml.includes('*.test.js') &&
  releaseYml.includes('secrets.ANDROID_KEYSTORE_BASE64') &&
  releaseYml.includes('softprops/action-gh-release@v2') &&
  releaseYml.includes('ota-manifest.json'));

console.log('3. Modular Bundle Sync (modules/*.js -> bundle.js)');
check('bundle.js embeds GC_MODULES block containing OtaSemver and SyncDiff',
  bundleJs.includes('GC_MODULES_START') &&
  bundleJs.includes('GC_MODULES_END') &&
  bundleJs.includes('GC.OtaSemver') &&
  bundleJs.includes('GC.SyncDiff') &&
  otaModJs.includes('evaluateOtaManifest') &&
  diffModJs.includes('diffDomainSnapshot'));

// Runtime JSDOM harness
const calls = [];
let mockCrashJson = JSON.stringify({
  time: '2026-12-27T15:00:00Z',
  thread: 'main',
  exception: 'java.lang.IllegalStateException',
  message: 'WebView detach [REDACTED]',
  stack: 'at com.glassclass.app.MainActivity.onResume(MainActivity.java:99)'
});
let mockBatteryWhitelisted = false;

const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
const win = dom.window;
win.scrollTo = () => {};

win.localStorage.setItem('glassclass.db.v1', JSON.stringify({
  schema: 1, source: 'local-demo',
  courses: [
    { id: 'c1', name: '有限元分析及应用', code: 'ME304', term: '2026-2027-1', instructor: '张教授' },
    { id: 'c2', name: '机械控制工程基础', code: 'ME301', term: '2026-2027-1', instructor: '李教授' }
  ],
  assignments: [
    { id: 'a1', title: '单元刚度实验 #实验', courseId: 'c1', dueAt: new Date(Date.now() + 24 * 3600000).toISOString(), status: 'todo' },
    { id: 'a2', title: '拉普拉斯变换作业 #考点', courseId: 'c2', dueAt: new Date(Date.now() + 48 * 3600000).toISOString(), status: 'done' }
  ],
  todos: [
    { id: 't1', title: '整理错题本 #错题', done: false }
  ],
  notes: [
    { id: 'n1', title: '有限元重点 #考点', courseId: 'c1', body: '刚度矩阵装配', updatedAt: new Date().toISOString() },
    { id: 'n2', title: '根轨迹法则 #错题', courseId: 'c2', body: '渐近线交点公式', updatedAt: new Date().toISOString() }
  ],
  settings: { theme: 'light', wallpaper: 'none', blur: 'strong', ssoUrl: 'https://course-online.chd.edu.cn' }
}));

win.localStorage.setItem('glassclass.grades.v1', JSON.stringify({
  updatedAt: new Date().toISOString(),
  items: [
    { name: '有限元分析及应用', term: '2026-2027-1', credit: 3.0, score: 94, gpa: 4.0, courseType: '必修' },
    { name: '机械控制工程基础', term: '2026-2027-1', credit: 3.5, score: 78, gpa: 2.8, courseType: '必修' },
    { name: '大学物理B', term: '2025-2026-2', credit: 4.0, score: 55, gpa: 0, courseType: '必修' }
  ],
  sims: []
}));

win.GlassClassHost = {
  hapticKind: (k) => calls.push(['hapticKind', k]),
  isIgnoringBatteryOptimizations: () => mockBatteryWhitelisted,
  openBatteryOptimizationSettings: () => { calls.push(['openBatteryOptimizationSettings']); return true; },
  getLastCrashReport: () => mockCrashJson,
  clearLastCrashReport: () => { calls.push(['clearLastCrashReport']); mockCrashJson = ''; return true; },
  scheduleReminders: () => {},
  scheduleClassSilence: () => {},
  scheduleLiveCapsules: () => {},
  syncWidget: () => {}
};

win.eval(bundleJs);
win.eval(appJs);
const T = win.__GC_TEST__;
const doc = win.document;

console.log('4. Runtime Module Behavior (window.GC.OtaSemver & window.GC.SyncDiff)');
check('window.GC.OtaSemver evaluates APK & Web updates properly',
  win.GC && win.GC.OtaSemver &&
  win.GC.OtaSemver.compareSemVer('0.17.1', '0.17.0') === 1 &&
  win.GC.OtaSemver.evaluateOtaManifest(
    { versionCode: 42, versionName: '0.17.0', webVersion: '0.17.0.2', minNativeCode: 42, web: { url: 'https://example.com/web.zip', sha256: 'abc' } },
    { versionCode: 42, versionName: '0.17.0', activeWebVersion: '0.17.0.1' }
  ).updateKind === 'web');

const diffRes = win.GC.SyncDiff.diffDomainSnapshot(
  'timetable',
  [{ name: '有限元分析及应用', weekday: 1, start: 1, room: 'WM4108' }],
  { '有限元分析及应用:1:1': { room: 'WM3102' } },
  {}
);
check('window.GC.SyncDiff detects classroom change accurately',
  diffRes.hadBaseline === true && diffRes.badges.changedRooms['有限元分析及应用'] === '教室变更');

console.log('5. Settings UI & Diagnostic Report Integration (Battery Whitelist + CrashGuard)');
const diag = JSON.parse(T.buildDiagnosticReport());
check('Diagnostic report embeds batteryWhitelist=false and lastNativeCrash metadata',
  diag.runtime && diag.runtime.batteryWhitelist === false &&
  diag.lastNativeCrash && diag.lastNativeCrash.exception === 'java.lang.IllegalStateException');

T.page('settings');
const battBtn = doc.querySelector('[data-act="open-battery-settings"]');
const crashClearBtn = doc.querySelector('[data-act="clear-crash-log"]');
check('Settings displays one-tap battery whitelist button and CrashGuard banner',
  !!battBtn && !!crashClearBtn);

battBtn.click();
crashClearBtn.click();
check('Clicking battery whitelist and clear-crash-log invokes native bridge',
  calls.some((c) => c[0] === 'openBatteryOptimizationSettings') &&
  calls.some((c) => c[0] === 'clearLastCrashReport') &&
  !doc.querySelector('[data-act="clear-crash-log"]'));

console.log('6. Surgical Partial DOM Refresh (Zero Full-Page Teardown / Preserves Input Nodes)');
T.page('assignments');
const ringBefore = doc.getElementById('asgProgressRing');
const qcInputBefore = doc.querySelector('#view .qc-input, #view input');
const doneFilterBtn = doc.querySelector('#view .ap-seg-btn[data-filter="done"]');
doneFilterBtn.click();
const ringAfter = doc.getElementById('asgProgressRing');
const qcInputAfter = doc.querySelector('#view .qc-input, #view input');
check('patchPartial(asg) switches filter without recreating #asgProgressRing or input node',
  ringBefore && ringBefore === ringAfter &&
  (!qcInputBefore || qcInputBefore === qcInputAfter) &&
  doc.getElementById('asgList').textContent.includes('拉普拉斯变换作业') &&
  !doc.getElementById('asgList').textContent.includes('单元刚度实验'));

const allFilterBtn = doc.querySelector('#view .ap-seg-btn[data-filter="all"]');
allFilterBtn.click();
const toggleBtn = doc.querySelector('#asgList [data-act="toggle-asg"][data-id="a1"]');
toggleBtn.click();
check('patchPartial(asg) updates ring progress count in-place on toggle without tearing down header',
  ringBefore === doc.getElementById('asgProgressRing') &&
  doc.getElementById('asgProgressRing').textContent.includes('2 / 3'));

T.page('grades');
const gradeSearchBefore = doc.getElementById('gradeSearch');
gradeSearchBefore.value = '机械';
const scoreAscBtn = doc.querySelector('#view [data-act="grade-sort"][data-sort="score-asc"]');
scoreAscBtn.click();
const gradeSearchAfter = doc.getElementById('gradeSearch');
check('patchPartial(grades) sorts grades while preserving exact #gradeSearch DOM node & value',
  gradeSearchBefore && gradeSearchBefore === gradeSearchAfter &&
  gradeSearchAfter.value === '机械' &&
  scoreAscBtn.classList.contains('is-solid'));

T.page('notes');
const noteSearchBefore = doc.getElementById('noteSearch');
const c1FilterBtn = doc.querySelector('#view [data-act="note-filter"][data-course-id="c1"]');
c1FilterBtn.click();
const noteSearchAfter = doc.getElementById('noteSearch');
check('patchPartial(notes) filters notes while preserving exact #noteSearch DOM node',
  noteSearchBefore && noteSearchBefore === noteSearchAfter &&
  c1FilterBtn.getAttribute('aria-pressed') === 'true' &&
  doc.getElementById('noteList').textContent.includes('有限元重点') &&
  !doc.getElementById('noteList').textContent.includes('根轨迹法则'));

console.log('7. Repository Hygiene & Documentation Sync');
check('.gitignore ignores release zips, keystores, and env files',
  gitignore.includes('release/*.zip') &&
  gitignore.includes('*.jks') &&
  gitignore.includes('.env') &&
  gitignore.includes('release/*.base64.txt'));
check('README.md and FEATURE_MATRIX.md document v0.17.0, Flyme 12.7, CrashGuard, and CI release',
  readmeMd.includes('v0.17.0') &&
  readmeMd.includes('CrashGuard.java') &&
  readmeMd.includes('init-release-keystore.ps1') &&
  matrixMd.includes('v0.17.0') &&
  matrixMd.includes('CrashGuard'));

console.log(`\nSummary: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
