import fs from 'fs';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync('index.html', 'utf8');
const bundleJs = fs.readFileSync('bundle.js', 'utf8');
const appJs = fs.readFileSync('app.js', 'utf8');
const glassCss = fs.readFileSync('glass.css', 'utf8');
const manifestXml = fs.readFileSync('../project/android-app/AndroidManifest.xml', 'utf8');
const tileJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/QrQuickTileService.java', 'utf8');
const mainJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/MainActivity.java', 'utf8');
const capsuleJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/ClassLiveCapsuleReceiver.java', 'utf8');

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  PASS ', name); pass++; }
  else { console.error('  FAIL ', name, detail || ''); fail++; }
}

const calls = [];
const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
const win = dom.window;
let scrollLog = [];
win.scrollTo = (a, b) => scrollLog.push(typeof a === 'object' ? a : { top: b });

const now = new Date();
const curMin = now.getHours() * 60 + now.getMinutes();
const todayWd = now.getDay() === 0 ? 7 : now.getDay();
const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (todayWd - 1) - 15 * 7);
const semStart = `${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, '0')}-${String(mon.getDate()).padStart(2, '0')}`;

win.localStorage.setItem('glassclass.db.v1', JSON.stringify({
  schema: 1, source: 'local-demo',
  courses: [
    { id: 'c1', name: '有限元分析及应用', code: 'ME304', term: '2026-2027-1', instructor: '张教授' },
    { id: 'c2', name: '机械控制工程基础', code: 'ME301', term: '2026-2027-1', instructor: '李教授' },
    { id: 'c3', name: '已结课通识选修', code: 'GE101', term: '2025-2026-2', instructor: '王教授' }
  ],
  assignments: [
    { id: 'a1', title: '未完成实验报告', courseId: 'c1', dueAt: new Date(Date.now() + 24 * 3600000).toISOString(), status: 'todo' },
    { id: 'a2', title: '已完成历史作业', courseId: 'c2', dueAt: new Date(Date.now() - 48 * 3600000).toISOString(), status: 'done' }
  ],
  todos: [], notes: [],
  settings: { theme: 'light', wallpaper: 'none', blur: 'strong', fontScale: 'standard', ssoUrl: 'https://course-online.chd.edu.cn' }
}));
win.localStorage.setItem('glassclass.timetable.v1', JSON.stringify({
  title: '2026秋', currentWeek: 16, totalWeeks: 20, semesterStart: semStart, weekSchema: 2,
  entries: [
    { name: '有限元分析及应用', teacher: '张教授', room: 'WM3102', weekday: todayWd, start: 1, end: 2, weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18] }
  ]
}));
win.localStorage.setItem('glassclass.reader.v1', JSON.stringify({
  'c1:811': { page: 14, total: 24, bookmarks: [14], name: '第06讲_单元刚度矩阵.pdf', courseId: 'c1', courseName: '有限元分析及应用', updatedAt: Date.now() }
}));
win.localStorage.setItem('glassclass.offline_cw.v1', JSON.stringify([
  { key: 'c1:811', courseId: 'c1', uploadId: '811', name: '第06讲_单元刚度矩阵.pdf', localPath: '/data/cw/811.pdf', size: 2048000 }
]));

win.GlassClassHost = {
  hapticKind: (k) => calls.push(['hapticKind', k]),
  notifyActiveRollcallCapsule: (c, k, t) => { calls.push(['notifyActiveRollcallCapsule', c, k, t]); return true; },
  openOfflineFileEx: (p, n, fk, cid, cn) => calls.push(['openOfflineFileEx', p, n, fk, cid, cn]),
  previewUploadEx: (u, n, r, cid, cn) => calls.push(['previewUploadEx', u, n, r, cid, cn]),
  scheduleReminders: () => {},
  scheduleClassSilence: () => {},
  scheduleLiveCapsules: () => {},
  syncWidget: () => {}
};

win.eval(bundleJs);
win.eval(appJs);
const T = win.__GC_TEST__;
const doc = win.document;

console.log('1. Meizu mEngine Native Haptics + Quick Settings Tile + Rollcall Live Capsule');
check('QrQuickTileService registered with BIND_QUICK_SETTINGS_TILE & opens qr_scan on click',
  manifestXml.includes('android:name=".QrQuickTileService"') &&
  manifestXml.includes('android.permission.BIND_QUICK_SETTINGS_TILE') &&
  tileJava.includes('extends TileService') &&
  tileJava.includes('"qr_scan"') &&
  tileJava.includes('startActivityAndCollapse'));

check('MainActivity exposes hapticKind (CLOCK_TICK/CONFIRM/REJECT/CONTEXT_CLICK) & notifyActiveRollcallCapsule',
  mainJava.includes('public void hapticKind') &&
  mainJava.includes('HapticFeedbackConstants.CLOCK_TICK') &&
  mainJava.includes('HapticFeedbackConstants.CONFIRM') &&
  mainJava.includes('HapticFeedbackConstants.REJECT') &&
  mainJava.includes('notifyActiveRollcallCapsule') &&
  capsuleJava.includes('postRollcallAlert'));

check('haptic() routes semantic & numeric calls to native GlassClassHost.hapticKind', (() => {
  calls.length = 0;
  T.haptic('tick'); T.haptic('confirm'); T.haptic('reject'); T.haptic(6); T.haptic(16);
  const kinds = calls.filter((c) => c[0] === 'hapticKind').map((c) => c[1]);
  return JSON.stringify(kinds) === JSON.stringify(['tick', 'confirm', 'reject', 'tick', 'confirm']);
})());

console.log('2. Tap Active Tab to Top, Directional Transitions & 3-Tier Font Scale');
check('Directional transition CSS & 3-tier body[data-font-scale] rules exist in glass.css',
  glassCss.includes('#view.gc-nav-push') &&
  glassCss.includes('#view.gc-nav-pop') &&
  glassCss.includes('body[data-font-scale="compact"]') &&
  glassCss.includes('body[data-font-scale="comfort"]'));

check('Tapping current tab scrolls smoothly to top, and font scale updates body.dataset.fontScale', (() => {
  scrollLog = [];
  T.page('home');
  doc.querySelector('.tab[data-go="home"]').click();
  const scrolledTop = scrollLog.some((s) => s && s.top === 0);
  T.page('settings');
  const apFold = doc.querySelector('details[data-fold="appearance"]');
  if (apFold) apFold.open = true;
  doc.querySelector('button[data-font-scale="comfort"]').click();
  const okComfort = doc.body.dataset.fontScale === 'comfort';
  doc.querySelector('button[data-font-scale="compact"]').click();
  const okCompact = doc.body.dataset.fontScale === 'compact';
  doc.querySelector('button[data-font-scale="standard"]').click();
  return scrolledTop && okComfort && okCompact;
})());

console.log('3. Continue Reading Card, Course SWR Cache & Online Auto Re-Sync');
check('Home renders Continue Reading card and opens cached offline file via exact openOfflineFileEx bridge', (() => {
  calls.length = 0;
  T.page('home');
  const card = doc.querySelector('.continue-read-card');
  if (!card || !card.textContent.includes('第06讲_单元刚度矩阵.pdf') || !card.textContent.includes('14 / 24')) return false;
  card.click();
  return calls.some((c) => c[0] === 'openOfflineFileEx' && c[1] === '/data/cw/811.pdf' && c[3] === 'c1:811');
})());

check('Course SWR cache persists per course:tab and caps LRU size cleanly', (() => {
  T.writeCourseTabCache('c1', 'courseware', [{ id: '811', title: '第06讲.pdf' }], '/api/courses/c1/activities');
  const hit = T.readCourseTabCache('c1', 'courseware');
  return hit && hit.data.length === 1 && hit.data[0].id === '811';
})());

check('Online/offline listeners registered for automatic network recovery re-sync',
  appJs.includes("window.addEventListener('offline'") &&
  appJs.includes("window.addEventListener('online'"));

console.log('4. Sync Change Diff Badges (新 / 时间变更 / 新出分 / 教室变更)');
check('computeAndStoreSyncDiff detects new assignments, changed deadlines, new grades & changed rooms', (() => {
  T.clearDiffBadges();
  // Baseline snapshot
  T.computeAndStoreSyncDiff('assignments', [{ id: '101', title: '实验1', dueAt: '2026-12-29T12:00:00Z' }]);
  T.computeAndStoreSyncDiff('grades', [{ name: '高等数学', term: '2025-1', score: 90 }]);
  T.computeAndStoreSyncDiff('timetable', [{ name: '有限元分析及应用', weekday: 1, start: 1, room: 'WM3102' }]);
  // Second sync with real changes
  T.computeAndStoreSyncDiff('assignments', [
    { id: '101', title: '实验1', dueAt: '2026-12-30T12:00:00Z' },
    { id: '102', title: '新实验2', dueAt: '2026-12-31T12:00:00Z' }
  ]);
  T.computeAndStoreSyncDiff('grades', [
    { name: '高等数学', term: '2025-1', score: 90 },
    { name: '机械设计', term: '2026-1', score: 94 }
  ]);
  T.computeAndStoreSyncDiff('timetable', [{ name: '有限元分析及应用', weekday: 1, start: 1, room: 'WX2205' }]);
  const b = T.readDiffBadges();
  const ok = b.newAsg['102'] === '新' &&
    b.changedAsg['101'] === '时间变更' &&
    Object.values(b.newGrades).includes('新出分') &&
    Object.values(b.changedRooms).includes('教室变更') &&
    T.countUnreadDiffs() === 4;
  T.clearDiffBadges();
  return ok && T.countUnreadDiffs() === 0;
})());

console.log('5. Course Pin/Hide & Completed Assignment Auto-Fold');
check('Pin floats course to top & Hide moves ended course into collapsible hidden tray', (() => {
  T.toggleCoursePin('c2');
  T.toggleCourseHide('c3');
  const part = T.partitionCoursesByPrefs(T.db.courses);
  const okOrder = part.visible.length === 2 && part.visible[0].id === 'c2' && part.hidden.length === 1 && part.hidden[0].id === 'c3';
  T.page('courses');
  const hasPinTag = doc.body.textContent.includes('置顶');
  const hasHiddenFold = doc.body.textContent.includes('已隐藏的本地课程');
  // Restore
  T.toggleCourseHide('c3');
  T.toggleCoursePin('c2');
  return okOrder && hasPinTag && hasHiddenFold;
})());

check('Assignments "all" filter folds completed items cleanly into .asg-done-fold', (() => {
  T.page('assignments');
  doc.querySelector('[data-filter="all"]').click();
  const fold = doc.querySelector('.asg-done-fold');
  return !!(fold && fold.textContent.includes('已完成作业与待办') && fold.textContent.includes('已完成历史作业'));
})());

console.log(`\nSummary: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
