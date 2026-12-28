import fs from 'fs';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync('index.html', 'utf8');
const bundleJs = fs.readFileSync('bundle.js', 'utf8');
const appJs = fs.readFileSync('app.js', 'utf8');
const gradeExtractJs = fs.readFileSync('eams-grade-extract.js', 'utf8');

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  PASS ', name); pass++; }
  else { console.error('  FAIL ', name, detail || ''); fail++; }
}

const hostCalls = [];
const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
const win = dom.window;
win.confirm = () => true;
win.scrollTo = () => {};

const todayWd = (() => { const d = new Date().getDay(); return d === 0 ? 7 : d; })();
const futureDue = new Date(Date.now() + 36 * 3600000).toISOString();
const futureExamDate = (() => {
  const d = new Date(Date.now() + 5 * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
})();

win.localStorage.setItem('glassclass.db.v1', JSON.stringify({
  schema: 1, source: 'local-demo', courses: [],
  assignments: [{ id: 'a_local_1', title: '信号处理实验三', courseId: 'c1', dueAt: futureDue, status: 'pending' }],
  todos: [],
  notes: [{ id: 'n_1', courseId: '10', title: '拉普拉斯变换与收敛域', body: '## 核心公式\n单边拉普拉斯变换：$F(s) = \\int_0^\\infty f(t)e^{-st}dt$\n- 收敛域：决定因果性与绝对可积范围\n- 极点位置：全部位于左半平面则因果系统稳定\n**注意**：<script>alert(1)</script> 必须被转义', updatedAt: new Date().toISOString() }],
  settings: { theme: 'light', wallpaper: 'aurora', blur: 'strong', ssoUrl: 'https://tc.edu.cn', ssoUser: '20260088' }
}));

win.localStorage.setItem('glassclass.timetable.v1', JSON.stringify({
  title: '2026秋课表', totalWeeks: 18,
  termStart: new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10),
  entries: [
    { name: '信号与系统', teacher: '周教授', room: '弘毅楼 302', weekday: todayWd, start: 1, end: 2, weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18] },
    { name: '数据结构', teacher: '王教授', room: '明远楼 204', weekday: todayWd, start: 5, end: 6, weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18] },
    { name: '算法设计', teacher: '林教授', room: '逸夫楼 108', weekday: todayWd === 7 ? 1 : todayWd + 1, start: 3, end: 4, weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18] }
  ]
}));

win.localStorage.setItem('glassclass.exams.v1', JSON.stringify([
  { course: '数据结构', date: futureExamDate, time: '09:00-11:00', room: '致远楼 401', seat: '18' }
]));

win.GlassClassHost = {
  syncWidget: (payload) => hostCalls.push(['syncWidget', JSON.parse(payload)]),
  scheduleReminders: (json) => hostCalls.push(['scheduleReminders', JSON.parse(json)]),
  testReminderNotification: (title, body) => hostCalls.push(['testReminderNotification', title, body]),
  exportTextFile: (fn, mime, content) => hostCalls.push(['exportTextFile', fn, mime, content]),
  pickAndUploadFile: (p, pid) => hostCalls.push(['pickAndUploadFile', p, pid]),
  pickAndUploadFileRenamed: (p, pid, base) => hostCalls.push(['pickAndUploadFileRenamed', p, pid, base]),
  pinWidget: (kind) => { hostCalls.push(['pinWidget', kind]); return true; },
  pinTimetableWidget: () => { hostCalls.push(['pinTimetableWidget']); return true; },
  notifyReady: () => hostCalls.push(['notifyReady']),
  openLiveEx: (url, fb, title) => hostCalls.push(['openLiveEx', url, fb, title]),
  requestKeyboard: () => {},
  setLightBars: () => {}
};

win.TronclassNative = {
  setBaseUrl: (u) => JSON.stringify({ ok: true, baseUrl: u }),
  getBaseUrl: () => '"https://tc.edu.cn"',
  getAuthState: () => JSON.stringify({ ok: true, state: 'authenticated' }),
  getProfile: () => JSON.stringify({ ok: true, profile: { name: '陈同学', user_no: '20260088', department: { name: '电子信息学院' } } }),
  getCourses: () => JSON.stringify({ ok: true, courses: [{ id: 10, name: '信号与系统', code: 'EE201', academic_year: '2026-2027-1', instructors: [{ name: '周教授' }] }] }),
  getTodos: () => JSON.stringify({ ok: true, todos: [{ id: 701, title: '实验报告二', course_name: '信号与系统', end_time: futureDue }] }),
  getRollcalls: () => JSON.stringify({ ok: true, rollcalls: [] }),
  apiGet: (p) => {
    if (p.includes('/api/activities/701')) {
      return JSON.stringify({
        ok: true, status: 200,
        data: { id: 701, title: '实验报告二', data: { description: '<p>1. 完成频域采样仿真代码；2. 对比不同采样率误差曲线；3. 导出 PDF 附带实验总结。</p>' }, uploads: [] }
      });
    }
    if (p.includes('/live-activities')) {
      return JSON.stringify({ ok: true, status: 200, data: { live_activities: [{ id: 8801, title: '信号与系统第12讲直播', type: 'live_course' }] } });
    }
    if (p.includes('/api/activities/8801')) {
      return JSON.stringify({ ok: true, status: 200, data: { id: 8801, lesson_videos: [{ play_url: 'https://live.chd.edu.cn/stream/8801.m3u8' }] } });
    }
    return JSON.stringify({ ok: true, status: 200, data: { activities: [] } });
  },
  submitHomeworkWithUploads: (id, comment, uploadsJson) => {
    hostCalls.push(['submitHomeworkWithUploads', id, comment, uploadsJson]);
    return JSON.stringify({ ok: true });
  },
  submitHomework: (id, comment) => {
    hostCalls.push(['submitHomework', id, comment]);
    return JSON.stringify({ ok: true });
  }
};

win.eval(bundleJs);
win.eval(appJs);

const tick = (ms = 60) => new Promise(r => setTimeout(r, ms));
await tick(90);

const T = win.__GC_TEST__;
const doc = win.document;

// 1. Live Class Cockpit
const mockInClass = new Date(); mockInClass.setHours(8, 25, 0, 0);
const liveSess = T.getLiveClassSession(mockInClass);
check('上课中状态正确识别正在进行的课程与剩余分钟数',
  liveSess && liveSess.state === 'in-class' && liveSess.entry.name === '信号与系统' && liveSess.remainMin === 75,
  JSON.stringify(liveSess));

const mockWarmup = new Date(); mockWarmup.setHours(13, 45, 0, 0);
const warmSess = T.getLiveClassSession(mockWarmup);
check('课前 30 分钟内自动识别为准备上课状态',
  warmSess && warmSess.state === 'soon' && warmSess.entry.name === '数据结构' && warmSess.untilMin === 15,
  JSON.stringify(warmSess));

// 2. Smart Reminders
const remSched = T.computeReminderSchedule();
check('智能提醒排期包含课前、DDL 阶梯与考试提醒',
  remSched.some(r => r.kind === 'ddl') && remSched.some(r => r.kind === 'exam') && remSched.some(r => r.kind === 'class'),
  JSON.stringify(remSched.map(r => r.kind)));
check('启动时自动向原生 Android 桥同步 scheduleReminders',
  hostCalls.some(c => c[0] === 'scheduleReminders' && Array.isArray(c[1]) && c[1].length > 0));

// 3. RFC 5545 .ics Export
const icsOut = T.buildTimetableIcs();
const ics = icsOut && icsOut.ics ? icsOut.ics : '';
check('标准 .ics 导出包含 VCALENDAR、课程 VEVENT、考试 VEVENT 与 VALARM',
  icsOut.count > 0 && ics.includes('BEGIN:VCALENDAR') && ics.includes('SUMMARY:信号与系统') && ics.includes('SUMMARY:[考试] 数据结构') && ics.includes('BEGIN:VALARM'));

T.page('timetable');
await tick(30);
const icsBtn = doc.querySelector('[data-act="export-ics"]');
check('课程表页包含导出 .ics 日历按钮', !!icsBtn);
if (icsBtn) icsBtn.click();
check('点击导出 .ics 调用原生 exportTextFile 并携带 text/calendar MIME',
  hostCalls.some(c => c[0] === 'exportTextFile' && /\.ics$/.test(c[1]) && c[2].includes('text/calendar') && c[3].includes('BEGIN:VCALENDAR')));

// 4. Buddy Privacy-Safe Free-Slot Matcher
const ttObj = JSON.parse(win.localStorage.getItem('glassclass.timetable.v1'));
const myCode = T.encodeBuddyCode(ttObj, 3, '陈同学');
check('搭子空档码以 GCB1: 开头且不含任何课程名或教室明文',
  /^GCB1:[A-Za-z0-9+/=]+$/.test(myCode) && !myCode.includes('信号') && !myCode.includes('弘毅'), myCode);
const decoded = T.decodeBuddyCode(myCode);
check('搭子空档码双向解码还原准确占用矩阵（今日 1-2、5-6 节为忙）',
  decoded && decoded.matrix[todayWd - 1][0] === 1 && decoded.matrix[todayWd - 1][4] === 1 && decoded.matrix[todayWd - 1][2] === 0);
const sharedFree = T.findSharedFreeWindows(decoded.matrix, decoded.matrix);
check('共同空闲时间窗口计算排除忙节次并合并连续空节',
  Array.isArray(sharedFree) && sharedFree.length > 0 && sharedFree.every(w => w.len >= 2));

const buddyBtn = doc.querySelector('[data-act="tt-buddy"]');
check('课程表页包含搭子空档比对入口', !!buddyBtn);
if (buddyBtn) buddyBtn.click();
await tick(30);
const buddyDemoBtn = doc.querySelector('[data-act="buddy-demo"]');
if (buddyDemoBtn) buddyDemoBtn.click();
await tick(30);
check('搭子空档比对弹窗载入示例搭子后渲染比对矩阵与共同空闲胶囊',
  doc.querySelectorAll('.buddy-cell').length >= 50 && doc.querySelectorAll('.buddy-slot-pill').length >= 1,
  `cells=${doc.querySelectorAll('.buddy-cell').length} pills=${doc.querySelectorAll('.buddy-slot-pill').length}`);
const modalClose = doc.querySelector('#modal [data-act="cancel"]');
if (modalClose) modalClose.click();

// 5. GPA Simulator + EAMS Grade Extractor
const sampleGradesHtml = `
  <table>
    <tr><th>学年学期</th><th>课程代码</th><th>课程名称</th><th>课程性质</th><th>学分</th><th>总评成绩</th><th>绩点</th></tr>
    <tr><td>2025-2026-1</td><td>CS101</td><td>高等数学(上)</td><td>必修</td><td>5.0</td><td>92</td><td>4.0</td></tr>
    <tr><td>2025-2026-1</td><td>CS102</td><td>程序设计基础</td><td>必修</td><td>3.0</td><td>优秀</td><td>4.0</td></tr>
    <tr><td>2025-2026-2</td><td>EE201</td><td>电路分析</td><td>必修</td><td>4.0</td><td>83</td><td>3.3</td></tr>
    <tr><td>合计</td><td></td><td>平均学分绩</td><td></td><td>12.0</td><td></td><td></td></tr>
  </table>`;
const gDom = new JSDOM(sampleGradesHtml, { url: 'http://bkjw.chd.edu.cn/eams/teach/grade/course/person.action', runScripts: 'outside-only' });
let extractedGradePayload = null;
gDom.window.EamsHost = { onResult: (s) => { extractedGradePayload = JSON.parse(s); } };
gDom.window.eval(gradeExtractJs);
await tick(40);
const parsedGrades = (extractedGradePayload && extractedGradePayload.grades) || [];
check('教务成绩单提取器准确解析百分制与等级制（优秀→95）并跳过合计行',
  extractedGradePayload && extractedGradePayload.kind === 'grades' &&
  parsedGrades.length === 3 && parsedGrades[0].name === '高等数学(上)' && parsedGrades[1].score === 95 && parsedGrades[2].credits === 4,
  JSON.stringify(extractedGradePayload));

win.__GC_EAMS_GRADES_IMPORT__(JSON.stringify({ kind: 'grades', grades: parsedGrades }));
await tick(40);
const stats4 = T.calcGpaStats(parsedGrades, [], '4.0');
const stats5 = T.calcGpaStats(parsedGrades, [], '5.0');
check('GPA 引擎准确计算 4.0 / 5.0 制绩点、总学分与分学期趋势',
  stats4.totalCredits === 12 && stats4.gpa > 3.5 && stats5.gpa > stats4.gpa && stats4.terms.length === 2,
  JSON.stringify({ s4: stats4.gpa, s5: stats5.gpa }));
check('导入成绩后自动切至成绩与 GPA 页并渲染黑曜总卡、趋势曲线与模拟入口',
  !!doc.querySelector('.gpa-monolith') && !!doc.querySelector('.gpa-chart-card svg') && !!doc.querySelector('[data-act="new-sim-course"]'));

// Seed demo (which includes simulated courses) & test live What-If slider update
const seedBtn = doc.querySelector('[data-act="gpa-seed-demo"]');
if (seedBtn) seedBtn.click();
await tick(40);
const firstSlider = doc.querySelector('.sim-range');
const beforeGpaText = doc.getElementById('gpaBigNum') ? doc.getElementById('gpaBigNum').textContent : '';
if (firstSlider) {
  firstSlider.value = '55';
  firstSlider.dispatchEvent(new win.Event('input', { bubbles: true }));
}
const afterGpaText = doc.getElementById('gpaBigNum') ? doc.getElementById('gpaBigNum').textContent : '';
check('拖动 GPA 推演滑块实时原地刷新总绩点读数',
  !!firstSlider && beforeGpaText !== afterGpaText && Number(afterGpaText) < Number(beforeGpaText),
  `${beforeGpaText} -> ${afterGpaText}`);

// 6. Homework Pre-Flight Auto-Rename & Receipt Vault
const stdName = T.formatStandardBaseName('实验报告二', '{学号}_{姓名}_{作业名}');
check('作业自动规范命名生成 {学号}_{姓名}_{作业名}',
  stdName === '20260088_陈同学_实验报告二', stdName);

T.page('assignments');
await tick(40);
const openHwBtn = doc.querySelector('[data-act="submit-homework"]');
check('作业页存在提交入口', !!openHwBtn);
if (openHwBtn) openHwBtn.click();
await tick(80);

const renameUploadBtn = doc.querySelector('[data-act="hw-pick-local"]');
if (renameUploadBtn) renameUploadBtn.click();
check('作业上传附件优先调用原生 pickAndUploadFileRenamed 自动规范文件名',
  hostCalls.some(c => c[0] === 'pickAndUploadFileRenamed' && c[3] === '20260088_陈同学_实验报告二'),
  JSON.stringify(hostCalls.filter(c => c[0].includes('pickAndUpload'))));

// Simulate native upload finishing with standardized filename
win.__GC_UPLOAD_DONE__('homework', JSON.stringify({
  ok: true, id: 991, name: '20260088_陈同学_实验报告二.pdf', size: 128000
}));
await tick(40);

// AI/Offline homework split
const splitBtn = doc.querySelector('[data-act="hw-ai-split"]');
check('作业提交面板内含一键拆解子任务按钮', !!splitBtn);
const todosBeforeSplit = T.db.todos.length;
if (splitBtn) splitBtn.click();
await tick(80);
check('无 API Key 时自动离线规则拆解老师要求并写入待办',
  T.db.todos.length > todosBeforeSplit, `${todosBeforeSplit} -> ${T.db.todos.length}`);

// Submit homework & verify Receipt Vault
const hwComment = doc.querySelector('#modal textarea[name="comment"]');
if (hwComment) hwComment.value = '已按规范命名提交';
const hwSaveBtn = doc.querySelector('#modal [data-act="save"]');
if (hwSaveBtn) hwSaveBtn.click();
await tick(80);
const receipts = T.readReceipts();
check('作业提交成功后自动写入防翻车回执保险箱（含 GC 校验指纹与规范附件名）',
  receipts.length >= 1 && receipts[0].title === '实验报告二' && /^GC-[0-9A-F]{4}-[0-9A-F]{4}$/.test(receipts[0].digest) &&
  receipts[0].files.length === 1 && receipts[0].files[0].name === '20260088_陈同学_实验报告二.pdf',
  JSON.stringify(receipts[0]));

// 7. Course Knowledge Notes (Markdown + Math + XSS Escape + Export)
const mdHtml = T.renderNoteMarkdown('## 标题\n$x^2 + \\alpha_1 \\le \\infty$\n- **加粗** `code`\n<script>evil()</script>');
check('知识本 Markdown 与 LaTeX 数学公式渲染正确且完全转义脚本标签',
  mdHtml.includes('<h5>标题</h5>') && mdHtml.includes('note-math') && mdHtml.includes('α') && mdHtml.includes('≤') && !mdHtml.includes('<script>'),
  mdHtml);

const mdExport = T.exportNotesMarkdown();
check('一键导出复习提纲生成完整 Markdown 知识手册',
  mdExport && /\.md$/.test(mdExport.filename) && mdExport.content.includes('GlassClass') && mdExport.content.includes('拉普拉斯变换与收敛域'));

// 8. SM-2 Flashcards + Note-to-Cards + Privacy Guarantee
T.page('notes');
await tick(40);
const noteToCardBtn = doc.querySelector('[data-act="note-to-cards"]');
check('随记知识本卡片提供「生成闪卡」入口', !!noteToCardBtn);
if (noteToCardBtn) noteToCardBtn.click();
await tick(80);
const cards = T.readFlashcards();
check('随记一键提炼闪卡并持久化至 SM-2 词库', cards.length >= 1, JSON.stringify(cards));

const firstCardId = cards[0] && cards[0].id;
const reviewed = firstCardId ? T.reviewFlashcardSm2(firstCardId, 3) : null;
check('SM-2 遗忘曲线复习算法准确更新间隔天数与复习次数',
  reviewed && reviewed.reps === 1 && reviewed.interval >= 1 && reviewed.dueAt > Date.now(),
  JSON.stringify(reviewed));

// Verify AI key isolation from glassclass.db.v1
win.localStorage.setItem('glassclass.ai.v1', JSON.stringify({ baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: 'sk-secret-test-999' }));
const rawMainDb = win.localStorage.getItem('glassclass.db.v1') || '';
check('BYOK AI 密钥隔离存放，绝不写入 glassclass.db.v1 备份主库', !rawMainDb.includes('sk-secret-test-999'));

// 9. 3-Widget Matrix Payload & Pinning
const latestWidget = hostCalls.filter(c => c[0] === 'syncWidget').slice(-1)[0];
check('桌面微件同步载荷包含 nextExam、courses 与 todos',
  latestWidget && latestWidget[1] && latestWidget[1].nextExam && latestWidget[1].nextExam.name === '数据结构' && Array.isArray(latestWidget[1].courses));

T.page('settings');
await tick(40);
const pinBtns = doc.querySelectorAll('[data-act="pin-widget"]');
check('设置页渲染 3 卡片桌面微件矩阵（4×6 / 2×2 / 4×1）', pinBtns.length === 3);
const pinDeadline = doc.querySelector('[data-act="pin-widget"][data-widget="deadline"]');
if (pinDeadline) pinDeadline.click();
check('点击 DDL 倒计时微件触发原生 pinWidget("deadline")',
  hostCalls.some(c => c[0] === 'pinWidget' && c[1] === 'deadline'));

const testRemBtn = doc.querySelector('[data-act="rem-test"]');
if (testRemBtn) testRemBtn.click();
check('设置页智能提醒中心支持测试原生通知通道',
  hostCalls.some(c => c[0] === 'testReminderNotification'));

// 10. Plan 1 Independent Cover Banner + Pure Study Canvas + Rich Monet Palette
win.localStorage.setItem('glassclass.wallpaper.v1', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
win.localStorage.setItem('glassclass.palette.v1', JSON.stringify({ h: 148, s: 0.56, h2: 204 }));
T.db.settings.wallpaper = 'custom';
T.db.settings.monet = true;
T.page('home');
await tick(40);
const coverEl = doc.querySelector('.home-cover-banner');
const wpEl = doc.getElementById('wallpaper');
check('方案一：首页顶部渲染独立圆角封面横幅（不压字）且全局背景层保持纯净无贴图',
  !!coverEl && coverEl.textContent.trim() === '' &&
  !!wpEl && wpEl.classList.contains('wp-none') && !wpEl.style.backgroundImage);

check('莫奈取色完整联动主按钮、纸面基调、分隔线及 8 组课程卡片色板',
  !!doc.body.style.getPropertyValue('--aui-primary') &&
  !!doc.body.style.getPropertyValue('--bg') &&
  !!doc.body.style.getPropertyValue('--cc-0-bar') &&
  !!doc.body.style.getPropertyValue('--cc-7-ink') &&
  !!doc.body.style.getPropertyValue('--monet-c4'));

T.page('settings');
await tick(40);
check('设置页精简为封面缩略预览 + 4 色莫奈色板点阵',
  !!doc.querySelector('.cover-thumb-card') && doc.querySelectorAll('.monet-palette-dots .monet-swatch').length === 4);

const monetToggle = doc.querySelector('[data-act="toggle-monet"]');
if (monetToggle) monetToggle.click();
await tick(20);
check('关闭莫奈取色后彻底清除所有衍生 CSS 变量恢复默认纸感',
  !doc.body.style.getPropertyValue('--aui-primary') && !doc.body.style.getPropertyValue('--cc-0-bar') && !doc.body.style.getPropertyValue('--bg'));

// 11. Weekend Exam Visibility + Same-Slot Timetable Collision Layout
const nowD = new Date();
const curDow = nowD.getDay() === 0 ? 7 : nowD.getDay();
const thisSat = new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate() + (6 - curDow));
const satIso = `${thisSat.getFullYear()}-${String(thisSat.getMonth() + 1).padStart(2, '0')}-${String(thisSat.getDate()).padStart(2, '0')}`;
// Inject 2 courses colliding on the exact same slot (Mon periods 1-2) + 1 partially overlapping (Mon periods 2-3)
const ttWithConflicts = JSON.parse(win.localStorage.getItem('glassclass.timetable.v1'));
ttWithConflicts.entries.push(
  { name: '并行选修A', teacher: '赵老师', room: '北楼101', weekday: 2, start: 1, end: 2, weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18] },
  { name: '并行选修B', teacher: '钱老师', room: '北楼102', weekday: 2, start: 1, end: 2, weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18] }
);
win.localStorage.setItem('glassclass.timetable.v1', JSON.stringify(ttWithConflicts));
win.localStorage.setItem('glassclass.exams.v1', JSON.stringify([
  { course: '大学物理期末', date: satIso, time: '14:00-16:00', room: '渭水WM1201', seat: '27' }
]));

const dayClusters = T.layoutTimetableDay([
  { kind: 'course', start: 1, end: 2, raw: { name: 'A' } },
  { kind: 'exam', start: 1, end: 2, raw: { course: 'EX' } },
  { kind: 'course', start: 2, end: 3, raw: { name: 'B' } }
]);
check('重叠布局引擎正确聚合同时间与部分重叠课程、分配独立车道并将考试置顶',
  dayClusters.length === 1 && dayClusters[0].lanes === 3 && dayClusters[0].items[0].kind === 'exam' &&
  dayClusters[0].items[0].lane !== dayClusters[0].items[1].lane,
  JSON.stringify(dayClusters));

T.page('timetable');
await tick(40);
const jumpExamBtn = doc.querySelector('[data-act="tt-jump-week"]');
if (jumpExamBtn) jumpExamBtn.click();
await tick(40);
const examCell = doc.querySelector('.tt-course.tt-exam');
const examGridCol = examCell ? (examCell.style.gridColumn || (examCell.closest('.tt-cluster') && examCell.closest('.tt-cluster').style.gridColumn) || '') : '';
const weekExamBar = doc.querySelector('.tt-week-exams-bar');
check('周末考试在课程表 7 日全宽网格（周六列）与本周考试速览条中同时清晰呈现',
  !!examCell && examCell.textContent.includes('大学物理期末') &&
  examGridCol.includes('7') &&
  !!weekExamBar && weekExamBar.textContent.includes('大学物理期末'),
  `cell=${examCell ? examGridCol + ':' + examCell.textContent : 'null'} bar=${!!weekExamBar}`);

const conflictCluster = doc.querySelector('.tt-cluster.is-mobile-split');
const conflictItems = conflictCluster ? conflictCluster.querySelectorAll('.tt-cluster-item') : [];
const conflictBadge = conflictCluster ? conflictCluster.querySelector('[data-act="tt-conflict"]') : null;
check('同时间两门课在网格内自动分列渲染（不叠字）并附带 ×2 冲突角标',
  !!conflictCluster && conflictItems.length === 2 &&
  parseFloat(conflictItems[0].style.left) === 0 && parseFloat(conflictItems[1].style.left) === 50 &&
  !!conflictBadge && conflictBadge.textContent.trim() === '×2',
  conflictCluster ? conflictCluster.innerHTML.slice(0, 220) : 'none');

if (conflictBadge) conflictBadge.click();
await tick(30);
check('点击冲突角标弹出同时间冲突课程详情面板并完整列出两门课',
  doc.querySelectorAll('#modal .tt-conflict-card').length === 2 &&
  doc.getElementById('modal').textContent.includes('并行选修A') &&
  doc.getElementById('modal').textContent.includes('并行选修B'));

// 12. Cold-Start Ready Signal & Smart Live Stream Resolution
check('冷启动首帧渲染后立即通知原生层平滑收起开屏（notifyReady）',
  hostCalls.some(c => c[0] === 'notifyReady'));

const closeConflict = doc.querySelector('#modal [data-act="cancel"]');
if (closeConflict) closeConflict.click();
T.page('courses');
await tick(40);
const openCourseBtn = doc.querySelector('[data-act="open-course"][data-id="10"]');
if (openCourseBtn) openCourseBtn.click();
await tick(50);
const liveTabBtn = doc.querySelector('[data-act="course-tab"][data-tab="live"]');
if (liveTabBtn) liveTabBtn.click();
await tick(60);
const liveBtns = doc.querySelectorAll('[data-act="open-live"]');
check('课程直播页提供「官方直播间」直达卡与单场「观看直播」入口', liveBtns.length >= 2);
const streamBtn = doc.querySelector('[data-act="open-live"][data-id="8801"]');
if (streamBtn) streamBtn.click();
await tick(60);
const liveCall = hostCalls.filter(c => c[0] === 'openLiveEx').slice(-1)[0];
check('点击观看直播自动解析活动详情真实 m3u8 流并携带畅课全屏官方页作为回退通道',
  !!liveCall && liveCall[1] === 'https://live.chd.edu.cn/stream/8801.m3u8' &&
  liveCall[2].includes('/course/10/learning-activity/full-screen#/8801'),
  JSON.stringify(liveCall));

// 13. EAMS Week-Drift Guard, Multi-Batch Exam Merge & One-Tap Week Calibration
const parsedWithSchema = T.parseEamsExtract({
  entries: [{ name: '有限元分析', room: 'WM3102', weekday: 3, start: 3, end: 4, weeks: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16] }],
  currentWeek: 16, weekDetected: true, totalWeeks: 20, weekSchema: 2
});
check('parseEamsExtract 保留 weekSchema:2 与 semesterStart，不误减课程周次',
  parsedWithSchema.weekSchema === 2 && /^\d{4}-\d{2}-\d{2}$/.test(parsedWithSchema.semesterStart) &&
  parsedWithSchema.entries[0].weeks[0] === 2);

win.localStorage.setItem('glassclass.timetable.v1', JSON.stringify(parsedWithSchema));
win.__GC_EAMS_SILENT_SYNC__('timetable', JSON.stringify({
  entries: parsedWithSchema.entries, currentWeek: 1, weekDetected: false, totalWeeks: 20, weekSchema: 2
}), false);
const ttAfterSilent = JSON.parse(win.localStorage.getItem('glassclass.timetable.v1'));
check('教务未识别到教学周时，后台更新绝不把第 16 周篡改回第 1 周',
  T.liveCurrentWeek(ttAfterSilent) === 16 && ttAfterSilent.currentWeek === 16,
  JSON.stringify({ cur: ttAfterSilent.currentWeek, live: T.liveCurrentWeek(ttAfterSilent), start: ttAfterSilent.semesterStart }));

const prevExDay = new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate() - 42); // 6 weeks ago -> Week 10
const nextExDay = new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate() + 7);  // next week -> Week 17
const fmtIso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
win.localStorage.setItem('glassclass.exams.v1', JSON.stringify([
  { course: '理论力学期中', date: fmtIso(prevExDay), time: '09:00-11:00', room: 'WM1101', type: '期中' }
]));
win.__GC_EAMS_SILENT_SYNC__('exams', JSON.stringify({
  kind: 'exams',
  exams: [
    { course: '有限元分析期末', date: fmtIso(nextExDay), time: '14:00-16:00', room: 'WM2201', type: '期末' }
  ]
}), false);
const mergedExams = JSON.parse(win.localStorage.getItem('glassclass.exams.v1'));
check('教务同步考试时合并多批次并去重，不抹掉已有期中/结课考试',
  mergedExams.length === 2 &&
  mergedExams.some(e => e.course === '理论力学期中') &&
  mergedExams.some(e => e.course === '有限元分析期末'));

// Simulate previously corrupted currentWeek=1 -> drift notice appears -> one-tap calibrate to Week 16 restores Week 10 & Week 17
T.calibrateCurrentWeek(1);
T.page('timetable');
await tick(30);
check('周次偏移导致考试落在第 1 周之前时自动提示一键校准横条',
  !!doc.querySelector('.tt-drift-notice [data-act="tt-calibrate-week"]'));

doc.querySelector('.tt-drift-notice [data-act="tt-calibrate-week"]').click();
await tick(20);
const calW16 = doc.querySelector('#modal [data-act="tt-apply-calibrate"][data-week="16"]');
if (calW16) calW16.click();
await tick(30);
const fixedTt = JSON.parse(win.localStorage.getItem('glassclass.timetable.v1'));
const prevSlot = T.examGridSlot(mergedExams.find(e => e.course === '理论力学期中'), fixedTt);
const nextSlot = T.examGridSlot(mergedExams.find(e => e.course === '有限元分析期末'), fixedTt);
check('点击一键校准至第 16 周后，旧考试与未来考试立即精准回归第 10 周与第 17 周',
  T.liveCurrentWeek(fixedTt) === 16 && prevSlot.week === 10 && nextSlot.week === 17 &&
  !doc.querySelector('.tt-drift-notice'),
  JSON.stringify({ live: T.liveCurrentWeek(fixedTt), prev: prevSlot.week, next: nextSlot.week }));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
