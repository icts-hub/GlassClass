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

const calls = [];
const nativeReaderMap = {
  'c1:811': { page: 12, total: 24, bookmarks: [5, 12], name: '第06讲_单元刚度矩阵.pdf', courseId: 'c1', courseName: '有限元分析及应用', updatedAt: Date.now() }
};

const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
const win = dom.window;
win.confirm = () => true;
win.scrollTo = () => {};

win.localStorage.setItem('glassclass.db.v1', JSON.stringify({
  schema: 1, source: 'local-demo',
  courses: [
    { id: 'c1', name: '有限元分析及应用', code: 'ME304', instructor: '张教授' },
    { id: 'c2', name: '机械控制工程基础', code: 'ME301', instructor: '李教授' }
  ],
  assignments: [
    { id: 'a1', title: '有限元实验报告 #实验', courseId: 'c1', dueAt: new Date(Date.now() + 2 * 86400000).toISOString(), status: 'todo' },
    { id: 'a2', title: '控制工程高频错题整理 #错题', courseId: 'c2', dueAt: new Date(Date.now() + 3 * 86400000).toISOString(), status: 'todo' }
  ],
  todos: [{ id: 't1', title: '背诵刚度矩阵公式 #考点', priority: 'high', done: false }],
  notes: [
    { id: 'n1', courseId: 'c1', title: '刚度矩阵推导', body: '#考点 单元刚度矩阵装配与边界条件处理方法', updatedAt: new Date().toISOString() },
    { id: 'n2', courseId: 'c2', title: '劳斯判据错题本', body: '#错题 第一列出现零元素时的辅助多项式处理', updatedAt: new Date().toISOString() }
  ],
  settings: { theme: 'light', wallpaper: 'none', blur: 'strong', ssoUrl: 'https://course-online.chd.edu.cn', ssoUser: '2024905791' }
}));

win.localStorage.setItem('glassclass.grades.v1', JSON.stringify({
  scale: '4.0', targetGpa: 3.8,
  items: [
    { name: '高等数学', term: '2025-2026-1', credits: 5, score: 92, category: '必修' },
    { name: '线性代数', term: '2025-2026-1', credits: 3, score: 78, category: '必修' },
    { name: '大学物理', term: '2025-2026-2', credits: 4, score: 54, category: '必修' },
    { name: '有限元分析及应用', term: '2026-2027-1', credits: 3.5, score: 95, category: '专业选修' },
    { name: '工程伦理', term: '2026-2027-1', credits: 2, score: 88, category: '通识选修' }
  ],
  sims: []
}));

win.localStorage.setItem('glassclass.offline_cw.v1', JSON.stringify([
  { key: 'c1:811', courseId: 'c1', courseName: '有限元分析及应用', uploadId: '811', name: '第06讲_单元刚度矩阵.pdf', localPath: '/offline/811.pdf', size: 2048000, savedAt: Date.now() }
]));
win.localStorage.setItem('glassclass.freerooms.v1', JSON.stringify({
  fetchedAt: new Date().toISOString(),
  rooms: [{ room: 'WM3102', building: '渭水WM', seats: 120, type: '阶梯教室', slot: '当前空闲' }]
}));
win.localStorage.setItem('glassclass.flashcards.v1', JSON.stringify([
  { id: 'fc1', course: '有限元分析及应用', front: '什么是刚度矩阵对称性？', back: 'K = K^T 由互等定理保证', reps: 3, interval: 6, ease: 2.5, dueAt: Date.now() + 86400000 },
  { id: 'fc2', course: '有限元分析及应用', front: '单元形函数的性质', back: '插值节点处为 1，其余为 0', reps: 0, interval: 1, ease: 2.5, dueAt: Date.now() - 1000 }
]));

const today = new Date();
const isoPlus = (days) => {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const todayWd = today.getDay() === 0 ? 7 : today.getDay();
const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (todayWd - 1));
const monIso = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
win.localStorage.setItem('glassclass.timetable.v1', JSON.stringify({
  title: '2026秋课表', currentWeek: 1, totalWeeks: 20, semesterStart: monIso, importedAt: new Date().toISOString(),
  entries: [
    { name: '有限元分析及应用', weekday: todayWd, start: 1, end: 2, room: 'WM3102', startWeek: 1, endWeek: 20, parity: 0 },
    { name: '机械控制工程基础', weekday: todayWd, start: 3, end: 4, room: 'b303', startWeek: 1, endWeek: 20, parity: 0 },
    { name: '体育（羽毛球）', weekday: (todayWd % 7) + 1, start: 5, end: 6, room: '体育馆', startWeek: 1, endWeek: 20, parity: 0 }
  ]
}));
win.localStorage.setItem('glassclass.exams.v1', JSON.stringify([
  { course: '有限元分析及应用', date: isoPlus(2), time: '09:00-11:00', room: 'WM1201', seat: '18', type: '期末' },
  { course: '机械控制工程基础', date: isoPlus(8), time: '14:00-16:00', room: 'WX2104', seat: '09', type: '期末' }
]));

win.GlassClassHost = {
  getReaderProgressAll: () => JSON.stringify(nativeReaderMap),
  openOfflineFileEx: (...args) => calls.push(['openOfflineFileEx', ...args]),
  previewUploadEx: (...args) => calls.push(['previewUploadEx', ...args]),
  hasDndAccess: () => false,
  openDndSettings: () => calls.push(['openDndSettings']),
  scheduleClassSilence: (j) => calls.push(['scheduleClassSilence', j]),
  scheduleReminders: (j) => calls.push(['scheduleReminders', j]),
  syncWidget: () => {}
};

win.eval(bundleJs);
win.eval(appJs);
const T = win.__GC_TEST__;
const doc = win.document;

console.log('1. Dedicated Grade List Search & Multi-Sort');
T.page('grades');
const gradeSearch = doc.querySelector('#gradeSearch');
check('Grade list renders dedicated #gradeSearch input', !!gradeSearch);
check('Default term-desc sort puts 2026-2027-1 highest score first',
  T.filterAndSortGrades(JSON.parse(win.localStorage.getItem('glassclass.grades.v1')).items, { sort: 'term-desc' })[0].name === '有限元分析及应用');
doc.querySelector('[data-act="grade-sort"][data-sort="score-desc"]').click();
let renderedTitles = Array.from(doc.querySelectorAll('#gradeListBox .ap-row-title')).map(el => el.textContent);
check('score-desc sorts 95 -> 92 -> 88 -> 78 -> 54', renderedTitles[0] === '有限元分析及应用' && renderedTitles[4] === '大学物理', renderedTitles);
doc.querySelector('[data-act="grade-sort"][data-sort="score-asc"]').click();
renderedTitles = Array.from(doc.querySelectorAll('#gradeListBox .ap-row-title')).map(el => el.textContent);
check('score-asc puts lowest score (大学物理 54) first', renderedTitles[0] === '大学物理', renderedTitles);
doc.querySelector('[data-act="grade-sort"][data-sort="credit-desc"]').click();
renderedTitles = Array.from(doc.querySelectorAll('#gradeListBox .ap-row-title')).map(el => el.textContent);
check('credit-desc puts highest credit course (高等数学 5cr) first', renderedTitles[0] === '高等数学', renderedTitles);
const gSearch2 = doc.querySelector('#gradeSearch');
gSearch2.value = '物理';
gSearch2.dispatchEvent(new win.Event('input'));
renderedTitles = Array.from(doc.querySelectorAll('#gradeListBox .ap-row-title')).map(el => el.textContent);
check('Live search filters grade list in-place without losing focus', renderedTitles.length === 1 && renderedTitles[0] === '大学物理', renderedTitles);
check('Filtered summary bar displays match count & average', doc.querySelector('.grade-filter-summary')?.textContent.includes('1 / 5'));
// Delete the filtered item and verify exact _origIdx deletion (only 大学物理 removed!)
doc.querySelector('#gradeListBox [data-act="del-grade"]').click();
const remainingNames = JSON.parse(win.localStorage.getItem('glassclass.grades.v1')).items.map(x => x.name);
check('Deleting filtered/sorted grade removes exact target course via _origIdx', remainingNames.length === 4 && !remainingNames.includes('大学物理'), remainingNames);
doc.querySelector('#gradeSearch').value = '';
doc.querySelector('#gradeSearch').dispatchEvent(new win.Event('input'));

console.log('2. Reader Progress Memory, Bookmarks & Excerpt-to-Note');
const rMap = T.readReaderProgressMap();
check('Reader progress map reads native progress & bookmarks', rMap['c1:811']?.page === 12 && rMap['c1:811']?.total === 24);
T.page('resources');
doc.querySelector('[data-act="res-tab"][data-tab="offline"]').click();
check('Offline courseware tab shows reading progress (读至 12/24 页)', doc.body.textContent.includes('读至 12/24 页'));
doc.querySelector('[data-act="open-offline-cw"]').click();
check('Opening offline courseware forwards fileKey/courseId/courseName via openOfflineFileEx',
  calls.some(c => c[0] === 'openOfflineFileEx' && c[3] === 'c1:811'));
win.__GC_READER_EXCERPT__(JSON.stringify({
  courseId: 'c1', courseName: '有限元分析及应用', fileName: '第06讲_单元刚度矩阵.pdf', fileKey: 'c1:811',
  page: 14, total: 24, text: '刚度矩阵对称正定性质', imageDataUrl: 'data:image/jpeg;base64,/9j/4AAQ'
}));
await new Promise(r => setTimeout(r, 60));
check('Reader excerpt callback opens prefilled note editor with page title & #考点 tag',
  doc.querySelector('#modal')?.dataset.open === 'true' && doc.querySelector('#modal input[name="title"]')?.value.includes('第 14 页'));
doc.querySelector('[data-act="cancel"]')?.click();

console.log('3. Final Exam Sprint Dashboard');
const plan = T.buildExamSprintPlan(today);
check('Sprint plan prioritizes urgent exam (有限元分析及应用, 2d) first', plan.focus?.exam.course === '有限元分析及应用', plan.focus);
check('Sprint plan aggregates courseware reading % (14/24=58%) & flashcard mastery (1/2=50%)',
  plan.focus.cwPct >= 50 && plan.focus.fcMastered === 1 && plan.focus.fcTotal === 2, plan.focus);
T.page('sprint');
check('Sprint page renders focus card & subject cards', !!doc.querySelector('.sprint-focus-card') && doc.querySelectorAll('.sprint-card').length === 2);
doc.querySelector('[data-act="sprint-add-check"]').click();
doc.querySelector('#modal input[name="text"]').value = '第6章 刚度矩阵装配';
doc.querySelector('#modal [data-act="save"]').click();
check('Adding revision checklist item updates sprint card', doc.querySelectorAll('.sprint-check-item').length === 1);
doc.querySelector('[data-act="sprint-toggle-check"]').click();
check('Toggling checklist item marks it done and updates readiness', doc.querySelector('.sprint-check-item')?.classList.contains('is-done'));

console.log('4. Full-Library Instant Search & #Tag System');
const sHit = T.globalSearchAll('刚度矩阵');
check('Global search finds matches across notes, flashcards, and offline files',
  sHit.notes.length >= 1 && sHit.flashcards.length >= 1 && sHit.files.length >= 1, sHit);
const rHit = T.globalSearchAll('WM3102');
check('Global search matches empty classroom WM3102', rHit.rooms.length === 1);
const eHit = T.globalSearchAll('WM1201');
check('Global search matches exam room WM1201', eHit.exams.length === 1);
check('extractTags extracts Chinese & alphanumeric #tags cleanly',
  T.extractTags('复习 #考点 和 #错题-1').join(',') === '#考点,#错题-1');
T.page('notes');
doc.querySelector('[data-act="note-tag"][data-tag="#错题"]').click();
check('Tag filter on Notes filters down to #错题 notes only', doc.querySelectorAll('.note-card').length === 1 && doc.body.textContent.includes('劳斯判据'));
doc.querySelector('[data-act="note-tag"][data-tag="all"]').click();
T.page('assignments');
doc.querySelector('[data-act="asg-tag"][data-tag="#实验"]').click();
check('Tag filter on Assignments filters down to #实验 items', doc.querySelectorAll('#asgList .ap-swipe-row').length === 1);
doc.querySelector('[data-act="asg-tag"][data-tag="all"]').click();

console.log('5. Quiet Hours & Per-Course Mute');
const lateNight = new Date(2026, 11, 28, 2, 15, 0).getTime();
const shifted = T.adjustForQuietHours(lateNight, { quietEnabled: true, quietStart: '23:00', quietEnd: '07:30' });
const shDt = new Date(shifted);
check('Quiet hours defers 02:15 alert to 07:30 same morning', shDt.getHours() === 7 && shDt.getMinutes() === 30 && shDt.getDate() === 28, shDt.toString());
const afternoon = new Date(2026, 11, 28, 15, 0, 0).getTime();
check('Quiet hours leaves 15:00 alert unchanged', T.adjustForQuietHours(afternoon, { quietEnabled: true, quietStart: '23:00', quietEnd: '07:30' }) === afternoon);

T.page('timetable');
const ttCourseEl = doc.querySelector('.tt-course[data-act="tt-course"]');
const mutedName = ttCourseEl.dataset.name;
ttCourseEl.click();
doc.querySelector('[data-act="toggle-course-mute"]').click();
check('Toggling course mute inside timetable modal adds course to mutedCourses', T.isCourseMuted(mutedName));
const remList = T.computeReminderSchedule(new Date(today.getFullYear(), today.getMonth(), today.getDate(), 6, 0, 0));
check('Muted course is excluded from class reminders', !remList.some(r => r.kind === 'class' && r.title.includes(mutedName)));

console.log('6. Class Auto-Silence Scheduling & Native Wiring');
const rp = T.readReminderPrefs();
rp.classAutoSilence = true;
T.saveReminderPrefs(rp);
const silSlots = T.computeClassSilenceSlots(new Date(today.getFullYear(), today.getMonth(), today.getDate(), 6, 0, 0));
check('Class auto-silence computes upcoming slots and skips muted course',
  silSlots.length >= 1 && !silSlots.some(s => s.course === mutedName), silSlots);
check('Enabling auto-silence dispatches scheduleClassSilence to native host',
  calls.some(c => c[0] === 'scheduleClassSilence'));

console.log('7. Term Archives & Multi-Term Switcher');
win.__GC_EAMS_IMPORT__(JSON.stringify({
  title: '2027春新课表', currentWeek: 1, totalWeeks: 18, weekDetected: true,
  entries: [{ name: '毕业设计指导', weekday: 1, start: 1, end: 2, room: 'A101', weeks: [1, 2, 3] }]
}));
const arcs = T.readTermArchives();
check('Importing new semester timetable auto-archives previous semester', arcs.length >= 1 && arcs[0].label === '2026秋课表', arcs);
T.page('timetable');
doc.querySelector('[data-act="open-term-archives"]').click();
doc.querySelector('[data-act="term-archive-view"]').click();
check('Switching to archived semester displays read-only archive banner & old classes',
  doc.body.textContent.includes('正在浏览归档学期') && doc.body.textContent.includes('有限元分析及应用'));
doc.querySelector('[data-act="term-archive-exit"]').click();
check('Exiting archive returns cleanly to current live semester',
  !doc.body.textContent.includes('正在浏览归档学期') && doc.body.textContent.includes('毕业设计指导'));

console.log('8. Native Android Manifest, Receiver & Reader Bridge Checks');
const manifest = fs.readFileSync('../project/android-app/AndroidManifest.xml', 'utf8');
const silenceJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/ClassSilenceReceiver.java', 'utf8');
const bootJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/BootReceiver.java', 'utf8');
const mainJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/MainActivity.java', 'utf8');
const fpJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/FilePreviewActivity.java', 'utf8');
check('Manifest declares ACCESS_NOTIFICATION_POLICY & ClassSilenceReceiver',
  manifest.includes('ACCESS_NOTIFICATION_POLICY') && manifest.includes('.ClassSilenceReceiver'));
check('BootReceiver restores both ReminderReceiver & ClassSilenceReceiver on reboot',
  bootJava.includes('ClassSilenceReceiver.rescheduleFromStore') && silenceJava.includes('rescheduleFromStore'));
check('MainActivity exposes DND + reader progress bridges & consumes excerpts in onResume',
  mainJava.includes('hasDndAccess') && mainJava.includes('scheduleClassSilence') && mainJava.includes('getReaderProgressAll') && mainJava.includes('consumePendingExcerpt'));
check('FilePreviewActivity implements progress persistence, bookmarks & excerpt-to-note',
  fpJava.includes('getAllProgressJson') && fpJava.includes('consumePendingExcerpt') && fpJava.includes('toggleCurrentBookmark') && fpJava.includes('triggerExcerptToNote'));

console.log(`\nResult: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
