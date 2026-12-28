import fs from 'fs';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync('index.html', 'utf8');
const bundleJs = fs.readFileSync('bundle.js', 'utf8');
const appJs = fs.readFileSync('app.js', 'utf8');
const glassCss = fs.readFileSync('glass.css', 'utf8');
const capsuleJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/ClassLiveCapsuleReceiver.java', 'utf8');
const mainJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/MainActivity.java', 'utf8');

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  PASS ', name); pass++; }
  else { console.error('  FAIL ', name, detail || ''); fail++; }
}

const calls = [];
const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
const win = dom.window;
win.scrollTo = () => {};

const now = new Date();
const todayWd = now.getDay() === 0 ? 7 : now.getDay();
const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (todayWd - 1) - 16 * 7);
const semStart = `${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, '0')}-${String(mon.getDate()).padStart(2, '0')}`;
const futureExamDate = new Date(Date.now() + 2 * 86400000);
const examIso = `${futureExamDate.getFullYear()}-${String(futureExamDate.getMonth() + 1).padStart(2, '0')}-${String(futureExamDate.getDate()).padStart(2, '0')}`;

win.localStorage.setItem('glassclass.db.v1', JSON.stringify({
  schema: 1, source: 'local-demo',
  courses: [
    { id: 'c1', name: '有限元分析及应用', code: 'ME304', term: '2026-2027-1', instructor: '张教授' }
  ],
  assignments: [
    { id: 'a1', title: '急交实验报告', courseId: 'c1', dueAt: new Date(Date.now() + 3 * 3600000).toISOString(), status: 'todo' },
    { id: 'a2', title: '下周大作业', courseId: 'c1', dueAt: new Date(Date.now() + 5 * 86400000).toISOString(), status: 'todo' }
  ],
  todos: [],
  notes: [
    { id: 'n1', title: '有限元刚度矩阵推导 #考点', courseId: 'c1', body: '单元刚度矩阵组装步骤', updatedAt: new Date().toISOString() }
  ],
  settings: { theme: 'light', wallpaper: 'none', blur: 'strong', ssoUrl: 'https://course-online.chd.edu.cn' }
}));
win.localStorage.setItem('glassclass.timetable.v1', JSON.stringify({
  title: '2026秋', currentWeek: 17, totalWeeks: 20, semesterStart: semStart, weekSchema: 2,
  entries: [
    { name: '有限元分析及应用', teacher: '张教授', room: 'WM3102（本科）', weekday: todayWd, start: 1, end: 2, weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18] }
  ]
}));
win.localStorage.setItem('glassclass.exams.v1', JSON.stringify([
  { course: '有限元分析及应用', date: examIso, time: '09:00-11:00', room: 'WM4201（本科）', seat: '18号', type: '期末笔试' }
]));
win.localStorage.setItem('glassclass.offline_cw.v1', JSON.stringify([
  { key: 'c1:901', courseId: 'c1', courseName: '有限元分析及应用', uploadId: '901', name: '第08讲_等参单元.pdf', localPath: '/data/cw/901.pdf', size: 1500000 }
]));
win.localStorage.setItem('glassclass.flashcards.v1', JSON.stringify([
  { id: 'fc1', course: '有限元分析及应用', q: '刚度矩阵的对称性来源？', a: '虚功原理与弹性势能极小值', dueAt: Date.now() - 1000, interval: 1, reps: 1, ef: 2.5 }
]));

win.GlassClassHost = {
  hapticKind: (k) => calls.push(['hapticKind', k]),
  openQrScanner: () => calls.push(['openQrScanner']),
  startLanShare: () => JSON.stringify({ ok: true, running: true, ip: '192.168.1.2', port: 8848, pin: '1357', url: 'http://192.168.1.2:8848/', files: [] }),
  stopLanShare: () => {},
  scheduleReminders: () => {},
  scheduleClassSilence: () => {},
  scheduleLiveCapsules: () => {},
  syncWidget: () => {}
};

win.eval(bundleJs);
win.eval(appJs);
const T = win.__GC_TEST__;
const doc = win.document;

console.log('1. Flyme Live Capsule 1-Tap Deep-Link into Courseware & Exam Review Desk');
check('Native ClassLiveCapsuleReceiver & MainActivity forward open_tab + open_course cleanly',
  capsuleJava.includes('isExam ? "exam_desk" : "course_live"') &&
  capsuleJava.includes('"open_course"') &&
  mainJava.includes('pendingOpenCourse') &&
  mainJava.includes('window.__GC_OPEN_TAB__'));

win.__GC_OPEN_TAB__('exam_desk', '有限元分析及应用');
check('__GC_OPEN_TAB__(exam_desk, course) opens Single-Subject Exam Review Desk directly',
  doc.querySelector('#view .exam-desk-hero') &&
  doc.querySelector('#view').textContent.includes('有限元分析及应用') &&
  doc.querySelector('#view').textContent.includes('WM4201') &&
  doc.querySelector('#view').textContent.includes('第08讲_等参单元.pdf') &&
  doc.querySelector('#view').textContent.includes('有限元刚度矩阵推导') &&
  doc.querySelector('#view').textContent.includes('刚度矩阵的对称性来源'));

console.log('2. 6.55" One-Handed Ergonomics: TabBar Long-Press + Empty Timetable Slot Add');
check('handleTabLongPress dispatches thumb quick actions with mEngine confirm haptic',
  T.handleTabLongPress('home') === 'search' &&
  T.handleTabLongPress('assignments') === 'lan_share' &&
  T.handleTabLongPress('notes') === 'new_note' &&
  T.handleTabLongPress('courses') === 'grades' &&
  calls.some((c) => c[0] === 'hapticKind' && c[1] === 'confirm'));

T.page('timetable');
const emptyCell = doc.querySelector('#view .tt-empty-cell[data-act="tt-add-slot"]');
check('Timetable grid renders clickable empty cells with weekday & start/end periods',
  !!emptyCell && !!emptyCell.dataset.weekday && !!emptyCell.dataset.start);
emptyCell.click();
check('Clicking empty timetable cell opens pre-filled add-schedule sheet',
  doc.getElementById('modal').dataset.open === 'true' &&
  doc.querySelector('#modal [name="weekday"]').value === emptyCell.dataset.weekday &&
  doc.querySelector('#modal [name="start"]').value === emptyCell.dataset.start);
doc.querySelector('#modal [data-act="cancel"]').click();

console.log('3. Room/Venue 1-Tap Copy, Live Hero Container & Pull-to-Refresh mEngine Haptic');
doc.querySelector('#view .tt-course[data-act="tt-course"]').click();
const copyRoomChip = doc.querySelector('#modal .copy-room-chip[data-act="copy-code"]');
check('Course detail modal strips -本科 noise and provides 1-tap copy chip',
  !!copyRoomChip && copyRoomChip.dataset.code === 'WM3102');
doc.querySelector('#modal [data-act="cancel"]').click();

check('Pull-to-refresh uses mEngine tick on arm threshold and confirm on sync finish',
  appJs.includes("if (armed) haptic('tick');") &&
  appJs.includes("Promise.resolve(refreshActiveView()).finally(function () {\n          haptic('confirm');"));

console.log('4. DDL Urgency Color-Temp, Calm Summary, Home Minimalist OTA Pill & Spotlight Commands');
check('ddlUrgencyTier classifies <6h critical, <24h soon, <72h normal, >72h calm',
  T.ddlUrgencyTier({ dueAt: new Date(Date.now() + 2 * 3600000).toISOString(), done: false }) === 'critical' &&
  T.ddlUrgencyTier({ dueAt: new Date(Date.now() + 12 * 3600000).toISOString(), done: false }) === 'soon' &&
  T.ddlUrgencyTier({ dueAt: new Date(Date.now() + 48 * 3600000).toISOString(), done: false }) === 'normal' &&
  T.ddlUrgencyTier({ dueAt: new Date(Date.now() + 120 * 3600000).toISOString(), done: false }) === 'calm');

T.page('assignments');
const calmBar = doc.getElementById('asgCalmBar');
const critRow = doc.querySelector('#asgList [data-urgency="critical"]');
check('Assignments page renders calm human-language summary bar & urgency color-temp rows',
  !!calmBar && calmBar.textContent.includes('6 小时内有 1 项急交') && !!critRow);

// Simulate available OTA update -> verify Home OTA pill renders & dismisses persistently
T.ota.result = { ok: true, updateKind: 'web', webAvailable: true, apkAvailable: false, remote: { versionName: '0.17.2', webVersion: '0.17.2.1' } };
T.page('home');
const otaPill = doc.getElementById('homeOtaPill');
check('Home displays restrained single-line OTA pill when update is available + #homeCtxHeroWrap container',
  !!otaPill && otaPill.textContent.includes('0.17.2.1') && !!doc.getElementById('homeCtxHeroWrap'));
doc.querySelector('[data-act="dismiss-ota-pill"]').click();
T.page('home');
check('Dismissing Home OTA pill persists across re-renders for that version',
  !doc.getElementById('homeOtaPill'));

// Spotlight expanded quick commands
doc.querySelector('[data-act="open-search"]').click();
const modalTxt = doc.getElementById('modal').innerHTML;
check('Global Search Spotlight exposes new direct commands (LAN drop, school adapter, encrypted backup, clear cache, capsule preview)',
  modalTxt.includes('cmd-lan-share') &&
  modalTxt.includes('cmd-school-adapter') &&
  modalTxt.includes('cmd-enc-backup') &&
  modalTxt.includes('cmd-clear-cache') &&
  modalTxt.includes('cmd-capsule-preview'));

check('glass.css defines styles for home-ota-pill, asg-calm-bar, tt-empty-cell, exam-desk-hero, and copy-room-chip',
  glassCss.includes('.home-ota-pill') &&
  glassCss.includes('.asg-calm-bar') &&
  glassCss.includes('.tt-empty-cell') &&
  glassCss.includes('.exam-desk-hero') &&
  glassCss.includes('.copy-room-chip'));

console.log(`\nSummary: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
