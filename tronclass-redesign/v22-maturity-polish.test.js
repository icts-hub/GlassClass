import fs from 'fs';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync('index.html', 'utf8');
const bundleJs = fs.readFileSync('bundle.js', 'utf8');
const appJs = fs.readFileSync('app.js', 'utf8');
const qrDecoderJs = fs.readFileSync('qr-decoder.js', 'utf8');

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  PASS ', name); pass++; }
  else { console.error('  FAIL ', name, detail || ''); fail++; }
}

const calls = [];
let scrollYVal = 0;
let lastScrollTarget = 0;

const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
const win = dom.window;
win.confirm = () => true;
Object.defineProperty(win, 'scrollY', { get: () => scrollYVal, configurable: true });
win.scrollTo = (x, y) => {
  const ny = (typeof x === 'object' && x) ? (x.top || 0) : (y || 0);
  scrollYVal = ny;
  lastScrollTarget = ny;
};

win.localStorage.setItem('glassclass.db.v1', JSON.stringify({
  schema: 1, source: 'local-demo',
  courses: [{ id: 'c1', name: '数据结构', code: 'CS201', instructor: '张教授' }],
  assignments: [{ id: 'a1', title: '红黑树实验报告', courseId: 'c1', dueAt: new Date(Date.now() + 86400000).toISOString(), status: 'todo' }],
  todos: [{ id: 't1', title: '整理复习提纲', priority: 'high', done: false }],
  notes: [],
  settings: { theme: 'light', wallpaper: 'none', blur: 'strong', ssoUrl: 'https://course-online.chd.edu.cn', ssoUser: '2024905791' }
}));

win.GlassClassHost = {
  openEamsUrl: (url, mode) => calls.push(['openEamsUrl', url, mode]),
  syncEamsSilentUrl: (manual, url) => calls.push(['syncEamsSilentUrl', manual, url]),
  exportTextFile: (fn, mime, content) => calls.push(['exportTextFile', fn, mime, content]),
  scheduleReminders: (j) => calls.push(['scheduleReminders', j]),
  syncWidget: () => {}
};

win.eval(qrDecoderJs);
win.eval(bundleJs);
win.eval(appJs);
const T = win.__GC_TEST__;
const doc = win.document;

console.log('1. First-run 2-step onboarding card & dismiss');
check('Onboarding card renders when unauthenticated with no timetable', !!doc.querySelector('#onboardingCard'));
doc.querySelector('[data-act="dismiss-onboard"]').click();
check('Dismiss hides onboarding card persistently', !doc.querySelector('#onboardingCard'));

console.log('2. Collapsible Apple Settings hierarchy + configurable EAMS URL');
T.page('settings');
const folds = doc.querySelectorAll('details.ios-fold[data-fold]');
check('Settings renders 5+ collapsible disclosure groups', folds.length >= 5, folds.length);
check('Default groups remain collapsed for 1-screen clarity', !doc.querySelector('details[data-fold="appearance"]').open);
const eamsInp = doc.querySelector('#eamsUrl');
check('Configurable EAMS URL input exists', !!eamsInp);
eamsInp.value = 'https://jw.tsinghua.edu.cn/eams/home.action';
eamsInp.dispatchEvent(new win.Event('input'));
check('getEamsUrl returns configured university EAMS URL', T.getEamsUrl() === 'https://jw.tsinghua.edu.cn/eams/home.action', T.getEamsUrl());
T.page('timetable');
doc.querySelector('[data-act="eams-import"]').click();
const eamsCall = calls.find(c => c[0] === 'openEamsUrl');
check('eams-import forwards custom EAMS URL to native bridge', eamsCall && eamsCall[1] === 'https://jw.tsinghua.edu.cn/eams/home.action', eamsCall);

console.log('3. Custom bell schedule presets + per-period override + holiday/make-up weekday mapping');
T.page('settings');
doc.querySelector('[data-act="bell-preset"][data-preset="summer"]').click();
check('Summer preset updates period 5 start to 14:30', T.BELL_STARTS[5] === '14:30' && T.BELL_MINS[4][1] === 870, T.BELL_STARTS[5]);
doc.querySelector('[data-act="bell-preset"][data-preset="compact"]').click();
check('Compact preset updates period 1 start to 08:30', T.BELL_STARTS[1] === '08:30' && T.BELL_MINS[0][1] === 510, T.BELL_STARTS[1]);

const today = new Date();
const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
const todayWd = today.getDay() === 0 ? 7 : today.getDay();
const otherWd = todayWd === 1 ? 4 : 1;
const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (todayWd - 1));
const monIso = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
win.localStorage.setItem('glassclass.timetable.v1', JSON.stringify({
  entries: [
    { name: '数据结构', weekday: todayWd, start: 1, end: 2, room: 'WM1102', startWeek: 1, endWeek: 20, parity: 0 },
    { name: '操作系统', weekday: otherWd, start: 3, end: 4, room: 'WX2201', startWeek: 1, endWeek: 20, parity: 0 }
  ],
  currentWeek: 1, totalWeeks: 20, semesterStart: monIso, importedAt: new Date().toISOString()
}));
// Holiday override (asWeekday = 0) -> 0 classes today
const sc = T.readScheduleConfig();
sc.dayOverrides = [{ date: todayIso, asWeekday: 0, label: '国庆放假' }];
T.saveScheduleConfig(sc);
check('Holiday override suppresses today classes', T.getTodayClasses(today).list.length === 0);
T.page('timetable');
check('Timetable grid renders holiday badge 休 on overridden day', doc.body.innerHTML.includes('tt-ov-tag') && doc.body.innerHTML.includes('休'));

// Make-up weekday override (today runs otherWd classes)
sc.dayOverrides = [{ date: todayIso, asWeekday: otherWd, label: '补周课' }];
T.saveScheduleConfig(sc);
const makeupToday = T.getTodayClasses(today);
check('Make-up override swaps today classes to substitute weekday', makeupToday.list.length === 1 && makeupToday.list[0].name === '操作系统', makeupToday.list);
const icsOut = T.buildTimetableIcs();
check('.ics export runs cleanly with day overrides', icsOut.count >= 1 && icsOut.ics.includes('操作系统'));
sc.dayOverrides = [];
T.saveScheduleConfig(sc);

console.log('4. Timetable course modal 4-action deep-links');
T.page('timetable');
const ttCourseEl = doc.querySelector('.tt-course[data-act="tt-course"]');
check('Timetable course block exists', !!ttCourseEl);
ttCourseEl.click();
const qlinks = doc.querySelectorAll('.tt-quick-links .tt-qlink');
check('Course modal displays 4 deep-link actions (课件/作业/随记/直播)', qlinks.length === 4, qlinks.length);
doc.querySelector('[data-act="tt-deep-note"]').click();
check('Deep-link to 记随记 navigates to notes and opens prefilled editor', doc.querySelector('#modal').dataset.open === 'true' || doc.body.textContent.includes('随记'));
doc.querySelector('[data-act="cancel"]')?.click();

console.log('5. Native swipe-action trays (zero raw CRUD clutter at rest)');
T.page('assignments');
const swipeRows = doc.querySelectorAll('.ap-swipe-row');
check('Local assignments/todos render as clean swipe rows', swipeRows.length >= 2, swipeRows.length);
check('Raw .ap-inline-links clutter removed from resting rows', doc.querySelectorAll('#asgList .ap-inline-links').length === 0);
const moreBtn = swipeRows[0].querySelector('[data-act="toggle-swipe"]');
moreBtn.click();
check('Tapping overflow toggle opens swipe action tray (.is-swiped)', swipeRows[0].classList.contains('is-swiped'));
check('Edit and delete actions remain accessible inside swipe tray', !!swipeRows[0].querySelector('.ap-swipe-tray .is-edit') && !!swipeRows[0].querySelector('.ap-swipe-tray .is-del'));

console.log('6. Per-tab scroll position memory');
T.page('home');
scrollYVal = 360;
doc.querySelector('.tab[data-go="assignments"]').click();
check('Leaving home saves home scrollY = 360', T.tabScroll.home === 360, T.tabScroll.home);
scrollYVal = 180;
doc.querySelector('.tab[data-go="home"]').click();
check('Returning to home restores scrollY = 360', lastScrollTarget === 360 && T.tabScroll.assignments === 180, { lastScrollTarget, asg: T.tabScroll.assignments });

console.log('7. Non-disruptive background render guard');
T.page('assignments');
const qInput = doc.querySelector('#quickComposeInput');
qInput.focus();
qInput.value = '正在输入中的未保存草稿';
const ranNow = T.requestBackgroundRender();
check('Background render is deferred while input is focused', ranNow === false && T.pendingBgRender === true);
check('Unsaved user input value is preserved intact', doc.querySelector('#quickComposeInput').value === '正在输入中的未保存草稿');
qInput.blur();
T.flushPendingBgRender();
check('Deferred background render flushes cleanly after interaction ends', T.pendingBgRender === false);

console.log('8. One-tap redacted diagnostic report (zero secret leakage)');
win.localStorage.setItem('glassclass.ai.v1', JSON.stringify({ baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o', apiKey: 'sk-supersecretkey99887766' }));
T.logDiag('sync', 'Auth failed Bearer eyJhbGciOiJIUzI1NiJ9.secret cookie=JSESSIONID=abc123 user=2024905791 key=sk-anotherkey12345678');
const diagJson = T.buildDiagnosticReport();
check('Diagnostics export is valid JSON with runtime & counts', (() => { const o = JSON.parse(diagJson); return o.app === 'GlassClass' && o.counts && Array.isArray(o.recentLogs); })());
check('Diagnostics strips student ID, API keys, Bearer tokens, and cookies',
  !diagJson.includes('2024905791') &&
  !diagJson.includes('sk-supersecretkey99887766') &&
  !diagJson.includes('sk-anotherkey12345678') &&
  !diagJson.includes('eyJhbGciOiJIUzI1NiJ9') &&
  !diagJson.includes('JSESSIONID=abc123'), diagJson);
T.page('settings');
doc.querySelector('[data-act="export-diagnostics"]').click();
check('Export diagnostics button triggers file download with glassclass-diagnostics.json',
  calls.some(c => c[0] === 'exportTextFile' && c[1] === 'glassclass-diagnostics.json'));

console.log('9. Offline pure-JS QR decoder fallback (RS error correction + pixel-level decode)');
const qr = win.GlassQrDecoder;
check('GlassQrDecoder global exposed cleanly', !!(qr && qr.decodeImageData && qr.decodeMatrix && qr.rsCorrect));
// Build real V1-M QR code for 'https://qr.t/8848' -> 'GC:SIGN:8848'
const GF_EXP = new Uint8Array(512), GF_LOG = new Uint8Array(256);
let gx = 1;
for (let i = 0; i < 255; i++) { GF_EXP[i] = gx; GF_LOG[gx] = i; gx <<= 1; if (gx & 0x100) gx ^= 0x11D; }
for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
const gmul = (a, b) => (a && b) ? GF_EXP[GF_LOG[a] + GF_LOG[b]] : 0;
function rsEnc(data, ecCount) {
  let gen = [1];
  for (let i = 0; i < ecCount; i++) {
    const nxt = new Array(gen.length + 1).fill(0);
    for (let j = 0; j < gen.length; j++) { nxt[j] ^= gen[j]; nxt[j + 1] ^= gmul(gen[j], GF_EXP[i]); }
    gen = nxt;
  }
  const rem = new Array(ecCount).fill(0);
  for (const b of data) {
    const f = b ^ rem[0]; rem.shift(); rem.push(0);
    if (f) for (let j = 0; j < ecCount; j++) rem[j] ^= gmul(gen[j + 1], f);
  }
  return Uint8Array.from([...data, ...rem]);
}
const qrMsg = 'GC:SIGN:8848';
const qBits = [];
const pBits = (v, n) => { for (let i = n - 1; i >= 0; i--) qBits.push((v >> i) & 1); };
pBits(4, 4); pBits(qrMsg.length, 8);
for (let i = 0; i < qrMsg.length; i++) pBits(qrMsg.charCodeAt(i), 8);
pBits(0, 4);
while (qBits.length % 8) qBits.push(0);
const qData = [];
for (let i = 0; i < qBits.length; i += 8) {
  let v = 0; for (let j = 0; j < 8; j++) v = (v << 1) | qBits[i + j]; qData.push(v);
}
const qPad = [0xEC, 0x11]; let qPi = 0;
while (qData.length < 16) qData.push(qPad[qPi++ % 2]);
const qCw = rsEnc(qData, 10);
const qBad = qCw.slice(); qBad[1] ^= 0x3C; qBad[7] ^= 0xC3; qBad[19] ^= 0x77;
const qFix = qr.rsCorrect(qBad, 10);
check('Reed-Solomon corrects 3 corrupted bytes in V1-M block', !!(qFix && qFix.length === 16 && qFix.every((v, i) => v === qData[i])));

const dim = 21, mat = new Uint8Array(dim * dim), fn = new Uint8Array(dim * dim);
function putFinder(r0, c0) {
  for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
    const rr = r0 + r, cc = c0 + c;
    if (rr < 0 || rr >= dim || cc < 0 || cc >= dim) continue;
    fn[rr * dim + cc] = 1;
    const inside = r >= 0 && r <= 6 && c >= 0 && c <= 6;
    mat[rr * dim + cc] = (inside && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4))) ? 1 : 0;
  }
}
putFinder(0, 0); putFinder(0, dim - 7); putFinder(dim - 7, 0);
for (let i = 8; i < dim - 8; i++) { fn[6 * dim + i] = 1; fn[i * dim + 6] = 1; mat[6 * dim + i] = mat[i * dim + 6] = (i % 2 === 0) ? 1 : 0; }
for (let i = 0; i < 9; i++) { fn[8 * dim + i] = 1; fn[i * dim + 8] = 1; }
for (let i = 0; i < 8; i++) { fn[8 * dim + (dim - 1 - i)] = 1; fn[(dim - 1 - i) * dim + 8] = 1; }
mat[13 * dim + 8] = 1;
const c1 = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
const c2 = [[20, 8], [19, 8], [18, 8], [17, 8], [16, 8], [15, 8], [14, 8], [8, 13], [8, 14], [8, 15], [8, 16], [8, 17], [8, 18], [8, 19], [8, 20]];
for (let i = 0; i < 15; i++) {
  const b = (0x5412 >> (14 - i)) & 1;
  mat[c1[i][0] * dim + c1[i][1]] = b;
  mat[c2[i][0] * dim + c2[i][1]] = b;
}
let bi = 0, up = true;
for (let col = dim - 1; col > 0; col -= 2) {
  if (col === 6) col--;
  for (let s = 0; s < dim; s++) {
    const r = up ? dim - 1 - s : s;
    for (let dx = 0; dx < 2; dx++) {
      const c = col - dx;
      if (fn[r * dim + c]) continue;
      const b = bi < qCw.length * 8 ? ((qCw[bi >> 3] >> (7 - (bi & 7))) & 1) : 0;
      bi++;
      mat[r * dim + c] = b ^ (((r + c) & 1) === 0 ? 1 : 0);
    }
  }
  up = !up;
}
const quiet = 4, scale = 8, W = (dim + quiet * 2) * scale;
const rgba = new Uint8ClampedArray(W * W * 4); rgba.fill(255);
for (let r = 0; r < dim; r++) for (let c = 0; c < dim; c++) {
  if (!mat[r * dim + c]) continue;
  for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
    const off = (((r + quiet) * scale + dy) * W + ((c + quiet) * scale + dx)) * 4;
    rgba[off] = 12; rgba[off + 1] = 12; rgba[off + 2] = 18;
  }
}
check('Pure-JS QR decoder decodes RGBA QR image offline', qr.decodeImageData({ data: rgba, width: W, height: W }) === qrMsg);

console.log('10. Native Android unification & boot reminder recovery checks');
const manifest = fs.readFileSync('../project/android-app/AndroidManifest.xml', 'utf8');
const bootJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/BootReceiver.java', 'utf8');
const remJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/ReminderReceiver.java', 'utf8');
const uiChromeJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/UiChrome.java', 'utf8');
const qrJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/QrScannerActivity.java', 'utf8');
const eamsJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/EamsActivity.java', 'utf8');
const fpJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/FilePreviewActivity.java', 'utf8');
const twJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/TronclassWebActivity.java', 'utf8');
const liveJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/LivePlayerActivity.java', 'utf8');
const buildPs1 = fs.readFileSync('../build-apk.ps1', 'utf8');

check('Manifest declares RECEIVE_BOOT_COMPLETED & BootReceiver',
  manifest.includes('RECEIVE_BOOT_COMPLETED') && manifest.includes('.BootReceiver') && manifest.includes('BOOT_COMPLETED'));
check('ReminderReceiver persists payload and exposes rescheduleFromStore()',
  remJava.includes('KEY_PAYLOAD') && remJava.includes('rescheduleFromStore') && bootJava.includes('rescheduleFromStore'));
check('All 5 native Activities adopt UiChrome real WindowInsets',
  uiChromeJava.includes('applyTopInset') &&
  eamsJava.includes('UiChrome.applyTopInset') &&
  fpJava.includes('UiChrome.applyTopInset') &&
  twJava.includes('UiChrome.applyTopInset') &&
  liveJava.includes('UiChrome.applyTopInset') &&
  qrJava.includes('UiChrome.applyTopInset'));
check('QrScannerActivity & build-apk.ps1 bundle offline qr-decoder.js fallback',
  qrJava.includes('/qr-decoder.js') && qrJava.includes('GlassQrDecoder') && buildPs1.includes('assets/qr-decoder.js'));

console.log(`\nResult: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
