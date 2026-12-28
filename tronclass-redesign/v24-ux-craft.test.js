import fs from 'fs';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync('index.html', 'utf8');
const bundleJs = fs.readFileSync('bundle.js', 'utf8');
const appJs = fs.readFileSync('app.js', 'utf8');

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  PASS ', name); pass++; }
  else { console.error('  FAIL ', name, detail || ''); fail++; }
}

const hostCalls = [];
let confirmCalled = 0;

const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
const win = dom.window;
win.confirm = () => { confirmCalled++; return true; };
win.scrollTo = () => {};

const now = new Date();
const in3h = new Date(now.getTime() + 3 * 3600000);
const pad = (n) => String(n).padStart(2, '0');
const examDate = `${in3h.getFullYear()}-${pad(in3h.getMonth() + 1)}-${pad(in3h.getDate())}`;
const examTime = `${pad(in3h.getHours())}:${pad(in3h.getMinutes())}-${pad((in3h.getHours() + 2) % 24)}:${pad(in3h.getMinutes())}`;

win.localStorage.setItem('glassclass.db.v1', JSON.stringify({
  schema: 1, source: 'local-demo',
  courses: [{ id: 'c1', name: '有限元分析及应用', code: 'ME304', instructor: '张教授' }],
  assignments: [{ id: 'a1', title: '单元刚度矩阵作业', courseId: 'c1', dueAt: new Date(Date.now() + 86400000).toISOString(), status: 'todo' }],
  todos: [{ id: 't1', title: '整理考前公式', priority: 'high', done: false }],
  notes: [{ id: 'n1', courseId: 'c1', title: '边界条件笔记', body: '置大数法处理约束', updatedAt: new Date().toISOString() }],
  settings: { theme: 'light', wallpaper: 'none', blur: 'strong', ssoUrl: 'https://course-online.chd.edu.cn', ssoUser: '2024905791' }
}));
win.localStorage.setItem('glassclass.grades.v1', JSON.stringify({
  scale: '4.0', targetGpa: 3.8,
  items: [
    { name: '高等数学', term: '2025-2026-1', credits: 5, score: 92, category: '必修' },
    { name: '线性代数', term: '2025-2026-1', credits: 3, score: 88, category: '必修' }
  ],
  sims: []
}));
win.localStorage.setItem('glassclass.exams.v1', JSON.stringify([
  { course: '有限元分析及应用', date: examDate, time: examTime, room: '渭水WM1201', seat: '21', type: '期末' }
]));
win.localStorage.setItem('glassclass.timetable.v1', JSON.stringify({
  title: '2026秋课表', currentWeek: 16, totalWeeks: 20, importedAt: new Date().toISOString(),
  entries: [
    { name: '有限元分析及应用', weekday: 1, start: 1, end: 2, room: 'WM3102', startWeek: 1, endWeek: 20, parity: 0 },
    { name: '机械控制工程基础', weekday: 3, start: 5, end: 6, room: 'b303', startWeek: 1, endWeek: 20, parity: 0 }
  ]
}));

win.GlassClassHost = {
  savePngToGallery: (fn, data) => hostCalls.push(['savePngToGallery', fn, data]),
  scheduleReminders: () => {},
  scheduleClassSilence: () => {},
  syncWidget: () => {}
};

win.eval(bundleJs);
win.eval(appJs);
const T = win.__GC_TEST__;
const doc = win.document;

console.log('1. Zero native confirm() + Undo Toast & Apple Confirm Sheet');
check('app.js contains zero native confirm() calls', !/\bconfirm\s*\(/.test(appJs));
T.page('assignments');
const beforeTodos = T.db.todos.length;
doc.querySelector('[data-act="del"][data-kind="todos"]').click();
check('Deleting todo executes without native confirm() and shows Undo button',
  confirmCalled === 0 && T.db.todos.length === beforeTodos - 1 && !!doc.querySelector('[data-act="toast-undo"]'));
doc.querySelector('[data-act="toast-undo"]').click();
check('Clicking Undo restores deleted todo immediately', T.db.todos.length === beforeTodos);

T.page('grades');
doc.querySelector('#gradeListBox [data-act="del-grade"]').click();
check('Deleting grade shows Undo toast', JSON.parse(win.localStorage.getItem('glassclass.grades.v1')).items.length === 1 && !!doc.querySelector('[data-act="toast-undo"]'));
doc.querySelector('[data-act="toast-undo"]').click();
check('Undo restores deleted grade record', JSON.parse(win.localStorage.getItem('glassclass.grades.v1')).items.length === 2);

T.page('settings');
doc.querySelector('[data-act="wipe"]').click();
check('High-risk wipe opens Apple Confirm Sheet instead of window.confirm()',
  confirmCalled === 0 && doc.querySelector('#modal').dataset.open === 'true' && doc.querySelector('#modal').dataset.context === 'confirm-sheet');
doc.querySelector('[data-act="cancel"]').click();
check('Canceling Apple Confirm Sheet leaves local data untouched', T.db.courses.length === 1);

console.log('2. Height-Matched Skeleton Loaders');
const sk = T.skeletonListHtml(4, true);
check('Skeleton generator emits 4 shimmer rows with aria-busy and leading icon',
  sk.includes('aria-busy="true"') && (sk.match(/class="sk-row"/g) || []).length === 4 && sk.includes('sk-ico'));

console.log('3. iOS Left-Edge Swipe-Back Route Map');
check('Secondary pages enable left-edge swipe back (course, grades, sprint, freerooms, settings)',
  T.canEdgeSwipeBack('course') && T.canEdgeSwipeBack('grades') && T.canEdgeSwipeBack('sprint') && T.canEdgeSwipeBack('freerooms') && T.canEdgeSwipeBack('settings'));
check('Root tab pages do not hijack left-edge swipe back (home, timetable, assignments, courses, notes)',
  !T.canEdgeSwipeBack('home') && !T.canEdgeSwipeBack('timetable') && !T.canEdgeSwipeBack('assignments') && !T.canEdgeSwipeBack('courses') && !T.canEdgeSwipeBack('notes'));

console.log('4. Readable Campus-Network / Session Error Diagnosis');
const netDiag = T.diagnoseError('REMOTE_HTTP_-1', 'native-refresh');
check('HTTP_-1 maps to campus Wi-Fi/VPN hint with retry action', netDiag.title.includes('校园网') && netDiag.actionAct === 'native-refresh', netDiag);
const authDiag = T.diagnoseError('REMOTE_UNAUTHENTICATED', 'native-refresh');
check('UNAUTHENTICATED maps to re-login action', authDiag.title.includes('过期') && authDiag.actionAct === 'onboard-login', authDiag);
const srvDiag = T.diagnoseError('REMOTE_HTTP_503', 'course-reload');
check('503 maps to server busy hint with course-reload action', srvDiag.title.includes('繁忙') && srvDiag.actionAct === 'course-reload', srvDiag);

console.log('5. Exam Day Large-Type Entry Card on Home');
const imm = T.getImminentExam(now);
check('Imminent exam within 24h detected accurately', !!imm && imm.exam.course === '有限元分析及应用' && imm.exam.seat === '21', imm);
T.page('home');
const entryCard = doc.querySelector('#examEntryCard');
check('Home renders large-type exam entry card with room & seat number',
  !!entryCard && entryCard.textContent.includes('渭水WM1201') && entryCard.textContent.includes('21 号'));

console.log('6. Timetable HD PNG Export');
T.page('timetable');
const pngBtn = doc.querySelector('[data-act="export-tt-png"]');
check('Timetable toolbar includes 存高清图 button', !!pngBtn);
const pngRes = T.renderTimetablePng(JSON.parse(win.localStorage.getItem('glassclass.timetable.v1')), 16, false);
check('renderTimetablePng produces 1170x2080 wallpaper output with courses',
  pngRes.ok && pngRes.width === 1170 && pngRes.height === 2080 && pngRes.courseCount === 2 && pngRes.filename.endsWith('.png'), pngRes);

console.log('7. Homework Pre-Submit Attachment Preflight Validation');
const pfZero = T.validateHomeworkPreflight([{ name: '空白报告.pdf', size: 0 }], '');
check('Preflight blocks 0-byte empty files', !pfZero.ok && pfZero.errors.length === 1);
const pfOver = T.validateHomeworkPreflight([{ name: '视频演示.mp4', size: 70 * 1024 * 1024 }], '');
check('Preflight blocks >64MB files', !pfOver.ok && pfOver.errors.length === 1);
const pfWarn = T.validateHomeworkPreflight([{ name: '大型模型.zip', size: 55 * 1024 * 1024 }, { name: 'setup.exe', size: 4096 }], '');
check('Preflight warns on >50MB and unusual .exe extension while allowing submit',
  pfWarn.ok && pfWarn.warnings.length === 2, pfWarn);
const pfGood = T.validateHomeworkPreflight([{ name: '2024905791_实验报告.pdf', size: 524288 }], '');
check('Preflight passes valid PDF cleanly with zero errors/warnings',
  pfGood.ok && pfGood.errors.length === 0 && pfGood.warnings.length === 0);

console.log('8. Native MainActivity PNG Gallery Export Check');
const mainJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/MainActivity.java', 'utf8');
check('MainActivity exposes savePngToGallery using MediaStore Pictures/GlassClass',
  mainJava.includes('public void savePngToGallery') && mainJava.includes('DIRECTORY_PICTURES'));

console.log(`\nResult: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
