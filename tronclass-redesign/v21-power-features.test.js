import fs from 'fs';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync('index.html', 'utf8');
const bundleJs = fs.readFileSync('bundle.js', 'utf8');
const appJs = fs.readFileSync('app.js', 'utf8');
const freeRoomExtractJs = fs.readFileSync('eams-free-room-extract.js', 'utf8');

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  PASS ', name); pass++; }
  else { console.error('  FAIL ', name, detail || ''); fail++; }
}

const calls = [];
let offlineStore = [];

const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
const win = dom.window;
win.confirm = () => true;
win.scrollTo = () => {};

win.localStorage.setItem('glassclass.db.v1', JSON.stringify({
  schema: 1, source: 'local-demo', courses: [], assignments: [], todos: [], notes: [],
  settings: { theme: 'light', wallpaper: 'none', blur: 'strong', ssoUrl: 'https://course-online.chd.edu.cn', ssoUser: '2024905791' }
}));

win.GlassClassHost = {
  openQrScanner: () => calls.push(['openQrScanner']),
  openTronclassWeb: (url, title) => calls.push(['openTronclassWeb', url, title]),
  openEamsFreeRooms: () => calls.push(['openEamsFreeRooms']),
  listOfflineCourseware: () => JSON.stringify(offlineStore),
  cacheCoursewareFile: (cid, cname, uid, ref, name) => {
    calls.push(['cacheCoursewareFile', cid, uid, name]);
    const entry = { key: `${cid}:${uid}`, courseId: cid, courseName: cname, uploadId: uid, refId: ref, name, localPath: `/files/offline_courseware/${cid}_${uid}_${name}`, size: 512000, savedAt: Date.now() };
    offlineStore = offlineStore.filter(x => x.key !== entry.key);
    offlineStore.unshift(entry);
    setTimeout(() => win.__GC_OFFLINE_CACHE_DONE__(JSON.stringify({ ok: true, entry })), 5);
  },
  openOfflineFile: (localPath, name) => calls.push(['openOfflineFile', localPath, name]),
  deleteOfflineCourseware: (target) => {
    calls.push(['deleteOfflineCourseware', target]);
    if (target === 'ALL') offlineStore = [];
    else offlineStore = offlineStore.filter(x => x.key !== target && x.courseId !== target);
    return JSON.stringify(offlineStore);
  },
  syncWidget: () => {},
  scheduleReminders: () => {},
  notifyReady: () => {},
  requestKeyboard: () => {},
  setLightBars: () => {}
};

win.TronclassNative = {
  setBaseUrl: (u) => JSON.stringify({ ok: true, baseUrl: u }),
  getBaseUrl: () => '"https://course-online.chd.edu.cn"',
  getAuthState: () => JSON.stringify({ ok: true, state: 'authenticated' }),
  getProfile: () => JSON.stringify({ ok: true, profile: { name: '王同学', user_no: '2024905791' } }),
  getCourses: () => JSON.stringify({ ok: true, courses: [{ id: 88, name: '有限元分析及应用', code: 'ME304', academic_year: '2026-2027-1' }] }),
  getTodos: () => JSON.stringify({ ok: true, todos: [{ id: 601, title: '有限元网格报告', course_name: '有限元分析及应用', end_time: '2026-12-30T23:59:00Z' }] }),
  getRollcalls: () => JSON.stringify({ ok: true, rollcalls: [] }),
  answerQrRollcall: (id, token) => { calls.push(['answerQrRollcall', id, token]); return JSON.stringify({ ok: true, field: 'code' }); },
  apiGet: (p) => {
    calls.push(['apiGet', p]);
    if (p.includes('/api/activities/601/submissions')) {
      return JSON.stringify({
        ok: true, status: 200,
        data: {
          submissions: [{
            score: 94, full_score: 100, status: 'marked',
            instructor_comment: '网格收敛性分析非常严谨，误差曲线清晰。',
            submitted_at: '2026-12-24T18:20:00Z',
            uploads: [{ id: 301, name: '2024905791_有限元报告.pdf', size: 204800 }],
            marked_uploads: [{ id: 302, name: '批注版_有限元报告.pdf', size: 245760 }]
          }]
        }
      });
    }
    if (p.includes('/api/activities/601')) {
      return JSON.stringify({ ok: true, status: 200, data: { id: 601, title: '有限元网格报告', description: '提交收敛性实验报告' } });
    }
    if (p.includes('/api/courses/88/activities')) {
      return JSON.stringify({
        ok: true, status: 200,
        data: {
          activities: [
            { id: 701, title: '第6章随堂测验', type: 'exam', uploads: [{ id: 811, name: 'Ch06_FEM.pdf', size: 1024000 }] },
            { id: 702, title: '课堂满意度问卷', type: 'questionnaire' },
            { id: 703, title: '大作业生生互评', type: 'peer_review', uploads: [{ id: 812, name: 'Ch07_Mesh.pptx', size: 2048000 }] }
          ]
        }
      });
    }
    if (p.includes('/api/courses/88/exams')) {
      return JSON.stringify({ ok: true, status: 200, data: { exams: [{ id: 901, title: '期中机考在线测试', type: 'exam' }] } });
    }
    return JSON.stringify({ ok: true, status: 200, data: {} });
  },
  logout: () => JSON.stringify({ ok: true })
};

win.eval(bundleJs);
win.eval(appJs);

const tick = (ms = 60) => new Promise(r => setTimeout(r, ms));
await tick(90);

const doc = win.document;
const T = win.__GC_TEST__;

// Feature 1: Live Camera QR Scanner + Auto-Submit Callback
T.page('qr');
await tick(20);
const camBtn = doc.querySelector('[data-act="qr-camera-scan"]');
check('① 扫码签到页提供原生相机实时扫一扫入口', !!camBtn);
if (camBtn) camBtn.click();
check('① 点击立即扫码调用原生 openQrScanner()', calls.some(c => c[0] === 'openQrScanner'));
win.__GC_QR_SCANNED__('https://course-online.chd.edu.cn/rollcalls/5521?code=QR_LIVE_9988', '');
await tick(60);
check('① 原生扫码回调自动解析 rollcallId 与 token 并提交签到',
  calls.some(c => c[0] === 'answerQrRollcall' && String(c[1]) === '5521' && c[2] === 'QR_LIVE_9988'),
  JSON.stringify(calls.filter(c => c[0] === 'answerQrRollcall')));

// Feature 2: Homework Grade, Teacher Comment & Annotated Files
T.page('assignments');
await tick(20);
doc.querySelector('[data-act="submit-homework"]').click();
await tick(80);
const fbText = doc.getElementById('hwGradeFeedback')?.textContent || '';
check('② 作业详情自动拉取并渲染批改分数、老师评语与批注附件',
  fbText.includes('94 / 100') && fbText.includes('网格收敛性分析非常严谨') && fbText.includes('批注版_有限元报告.pdf'),
  fbText);
doc.querySelector('#modal [data-act="cancel"]')?.click();

// Feature 3: Quizzes / Polls / Peer Review Direct In-App Web Launch
T.page('courses');
await tick(20);
doc.querySelector('[data-act="open-course"]')?.click();
await tick(60);
const actBtns = Array.from(doc.querySelectorAll('[data-act="open-tc-activity"]'));
check('③ 课程活动页识别测验、问卷与作业互评并渲染直达按钮',
  actBtns.some(b => b.textContent.includes('进入测验')) &&
  actBtns.some(b => b.textContent.includes('填写问卷')) &&
  actBtns.some(b => b.textContent.includes('参与互评')),
  actBtns.map(b => b.textContent).join(','));
actBtns[0]?.click();
check('③ 点击测验直达调用原生免登录容器 openTronclassWeb',
  calls.some(c => c[0] === 'openTronclassWeb' && c[1].includes('/course/88/learning-activity/full-screen#/701')));

// Feature 4: Offline Courseware Batch Cache & Offline Library Tab
doc.querySelector('[data-act="course-tab"][data-tab="courseware"]')?.click();
await tick(60);
const batchBtn = doc.querySelector('[data-act="cache-course-all"]');
check('④ 课程课件页渲染「缓存本课全部」批量离线入口', !!batchBtn);
if (batchBtn) batchBtn.click();
await tick(80);
check('④ 批量离线缓存调用原生 cacheCoursewareFile 缓存全部 2 个课件',
  calls.filter(c => c[0] === 'cacheCoursewareFile').length === 2 && T.readOfflineCoursewareList().length === 2);
doc.querySelector('[data-act="open-offline-cw"]')?.click();
check('④ 已离线课件点击优先走原生本地离线打开 openOfflineFile',
  calls.some(c => c[0] === 'openOfflineFile' && c[1].includes('/files/offline_courseware/')));

T.page('resources');
await tick(20);
doc.querySelector('[data-act="res-tab"][data-tab="offline"]')?.click();
await tick(20);
check('④ 资源库「离线缓存」标签正确列出离线课件与大小并支持删除',
  doc.getElementById('view').textContent.includes('Ch06_FEM.pdf') && !!doc.querySelector('[data-act="del-offline-cw"]'));

// Feature 6: Empty Classroom EAMS Extractor + Finder Page
const eamsRoomHtml = `<table>
  <tr><th>校区</th><th>教学楼</th><th>教室名称</th><th>教室类型</th><th>座位数</th><th>空闲状态</th></tr>
  <tr><td>渭水校区</td><td>修远教学楼</td><td>*WM1204</td><td>多媒体教室</td><td>120</td><td>1-4节空闲</td></tr>
  <tr><td>渭水校区</td><td>明远教学楼</td><td>WX2302</td><td>研讨教室</td><td>48</td><td>当前空闲</td></tr>
</table>`;
const rDom = new JSDOM(eamsRoomHtml, { url: 'http://bkjw.chd.edu.cn/eams/classroom/apply/free.action', runScripts: 'outside-only' });
let extractedRooms = null;
rDom.window.EamsHost = { onResult: (s) => { extractedRooms = JSON.parse(s); } };
rDom.window.eval(freeRoomExtractJs);
await tick(40);
check('⑥ 教务空教室提取脚本准确解析楼栋、去星号教室名与座位数',
  extractedRooms && extractedRooms.kind === 'freerooms' && extractedRooms.rooms.length === 2 && extractedRooms.rooms[0].room === 'WM1204' && extractedRooms.rooms[0].seats === 120,
  JSON.stringify(extractedRooms));

win.__GC_EAMS_FREEROOMS_IMPORT__(JSON.stringify(extractedRooms));
await tick(30);
check('⑥ 导入空教室后自动打开空教室页并渲染教学楼筛选与容量筛选',
  doc.getElementById('view').textContent.includes('WM1204') && doc.getElementById('view').textContent.includes('修远教学楼'));
doc.querySelector('[data-act="freerooms-seats"][data-seats="80"]')?.click();
await tick(20);
check('⑥ 按座位数筛选（80座+）正确过滤小教室只留大教室',
  doc.getElementById('view').textContent.includes('WM1204') && !doc.getElementById('view').textContent.includes('WX2302'));
doc.querySelector('[data-act="eams-freerooms"]')?.click();
check('⑥ 点击教务快查调用原生 openEamsFreeRooms()', calls.some(c => c[0] === 'openEamsFreeRooms'));

// Feature 7: SWR Offline Snapshot Cache (Save -> Offline Rehydrate -> Wipe on Logout)
const snap = T.readSwrSnapshot();
check('⑦ 在线加载成功后自动持久化 SWR 离线快照（含课程与待办）',
  !!snap && Array.isArray(snap.courses) && snap.courses.some(c => c.name === '有限元分析及应用'));

// Feature 8: App Shortcuts Deep-Link Handling + Native XML Manifest Check
win.__GC_OPEN_TAB__('qr_scan');
await tick(20);
check('⑧ 桌面长按捷径 qr_scan 直接拉起原生实时扫码器',
  calls.filter(c => c[0] === 'openQrScanner').length >= 2);
win.__GC_OPEN_TAB__('quick_note');
await tick(80);
check('⑧ 桌面长按捷径 quick_note 自动切至随记页并打开新建随记弹窗',
  doc.getElementById('modal')?.dataset.open === 'true' && doc.getElementById('modal')?.dataset.context === 'note-editor');
doc.querySelector('#modal [data-act="cancel"]')?.click();

const manifestXml = fs.readFileSync('../project/android-app/AndroidManifest.xml', 'utf8');
const shortcutsXml = fs.readFileSync('../project/android-app/res/xml/shortcuts.xml', 'utf8');
check('⑧ AndroidManifest 声明 CAMERA 权限、新 Activity 与 App Shortcuts 元数据',
  manifestXml.includes('android.permission.CAMERA') && manifestXml.includes('.QrScannerActivity') &&
  manifestXml.includes('.TronclassWebActivity') && manifestXml.includes('android.app.shortcuts') &&
  shortcutsXml.includes('qr_scan') && shortcutsXml.includes('quick_note'));

// Feature 10: Graduation Credit Progress Tracker in GPA Page
const creditStats = T.calcCreditProgress([
  { name: '高等数学', credits: 5, score: 90, category: '公共必修' },
  { name: '机器人导论', credits: 3, score: 85, category: '专业选修' },
  { name: '艺术鉴赏', credits: 2, score: 92, category: '通识选修' },
  { name: '金工实习', credits: 4, score: 88, category: '集中实践环节' },
  { name: '大学物理', credits: 4, score: 52, category: '学科必修' }
], { required: 100, elective: 20, general: 10, practice: 10 });
check('⑩ 毕业学分引擎准确按四类归集已通过学分，排除不及格课程并标出重修清单',
  creditStats.totalEarned === 14 && creditStats.retakes.length === 1 && creditStats.retakes[0].name === '大学物理' &&
  creditStats.buckets.find(b => b.key === 'practice').earned === 4,
  JSON.stringify(creditStats));

win.__GC_EAMS_GRADES_IMPORT__(JSON.stringify({
  kind: 'grades',
  grades: [
    { name: '高等数学', term: '2025-2026-1', credits: 5, score: 90, category: '必修' },
    { name: '机器人导论', term: '2025-2026-2', credits: 3, score: 85, category: '专业选修' },
    { name: '大学物理', term: '2025-2026-2', credits: 4, score: 52, category: '必修' }
  ]
}));
await tick(30);
check('⑩ 成绩与 GPA 页渲染毕业学分进度卡片与不及格待重修提醒',
  !!doc.querySelector('.credit-prog-card') && doc.getElementById('view').textContent.includes('未通过待重修/补考') && doc.getElementById('view').textContent.includes('大学物理'));

// Verify logout wipes SWR snapshot cleanly
T.page('settings');
await tick(20);
doc.querySelector('[data-act="native-logout"]')?.click();
await tick(40);
check('⑦ 退出登录彻底清除 SWR 离线快照，防止多账号串数据', T.readSwrSnapshot() === null);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
