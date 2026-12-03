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
const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
const win = dom.window;
win.confirm = () => true;
win.scrollTo = () => {};

win.localStorage.setItem('glassclass.db.v1', JSON.stringify({
  schema: 1, source: 'local-demo', courses: [], assignments: [], todos: [], notes: [],
  settings: { theme: 'light', wallpaper: 'aurora', blur: 'strong', ssoUrl: 'https://tc.edu.cn', ssoUser: '20260001' }
}));

win.GlassClassHost = {
  pickAndUploadFile: (purpose, parentId) => calls.push(['pickAndUploadFile', purpose, parentId]),
  downloadUpload: (id, name) => calls.push(['downloadUpload', id, name]),
  previewUpload: (id, name, refId) => calls.push(['previewUpload', id, name, refId]),
  requestLocation: () => {
    calls.push(['requestLocation']);
    win.__GC_LOCATION__(31.230416, 121.473701, 12, '');
  },
  requestKeyboard: () => {},
  setLightBars: () => {}
};

win.TronclassNative = {
  setBaseUrl: (u) => JSON.stringify({ ok: true, baseUrl: u }),
  getBaseUrl: () => '"https://tc.edu.cn"',
  login: () => JSON.stringify({ ok: true, verified: true }),
  getAuthState: () => JSON.stringify({ ok: true, state: 'authenticated' }),
  getProfile: () => JSON.stringify({ ok: true, profile: { name: '林同学', user_no: '20260001', department: { name: '计算机学院' } } }),
  getCourses: () => JSON.stringify({
    ok: true, courses: [
      { id: 10, name: '数据结构', code: 'CS101', academic_year: '2026-2027-1', instructors: [{ name: '王教授' }] },
      { id: 11, name: '离散数学', code: 'CS102', academic_year: '2025-2026-2', instructors: [{ name: '李教授' }] }
    ]
  }),
  getTodos: () => JSON.stringify({
    ok: true, todos: [{ id: 501, title: '链表实验报告', course_name: '数据结构', end_time: '2026-12-01T23:59:00Z' }]
  }),
  getRollcalls: () => JSON.stringify({
    ok: true, rollcalls: [{ id: 9001, title: '数据结构雷达点名', type: 'radar', course_name: '数据结构' }]
  }),
  apiGet: (p) => {
    calls.push(['apiGet', p]);
    if (p.includes('/modules')) {
      return JSON.stringify({ ok: true, status: 200, path: p, data: { modules: [{ name: '第一章', uploads: [{ id: 777, name: 'Ch01_Intro.pdf', size: 204800 }] }] } });
    }
    if (p.includes('/user/resources')) {
      return JSON.stringify({ ok: true, status: 200, path: p, data: { uploads: [{ id: 801, name: '作业目录', type: 'folder' }, { id: 802, name: '实验报告.pdf', size: 102400 }] } });
    }
    if (p.includes('/alert/messages')) {
      return JSON.stringify({ ok: true, status: 200, path: p, data: { messages: [{ id: 1, title: '新作业发布', read: false }] } });
    }
    if (p.includes('/org-bulletin')) {
      return JSON.stringify({ ok: true, status: 200, path: p, data: { bulletins: [{ id: 2, title: '期中考试安排' }] } });
    }
    if (p.includes('/topic-categories')) {
      return JSON.stringify({ ok: true, status: 200, path: p, data: { topic_categories: [{ id: 301, title: '课程答疑区' }] } });
    }
    if (p.includes('/forum/categories/301')) {
      return JSON.stringify({ ok: true, status: 200, path: p, data: { topics: [{ id: 401, title: '二叉树递归问题', author_name: '张同学' }] } });
    }
    if (p.includes('/api/activities/501')) {
      return JSON.stringify({
        ok: true, status: 200, path: p,
        data: {
          id: 501,
          title: '第四章补充作业',
          data: { description: '<p>见附件</p>' },
          uploads: [{ id: 777, reference_id: 888, name: '机械控制工程-补充习题-第4章.docx', size: 114073 }]
        }
      });
    }
    if (p.includes('/topics/401')) {
      return JSON.stringify({ ok: true, status: 200, path: p, data: { topic: { id: 401, title: '二叉树递归问题', content: '<p>怎么写？</p>', like_count: 3 }, replies: [] } });
    }
    return JSON.stringify({ ok: true, status: 200, path: p, data: { activities: [] } });
  },
  submitHomeworkWithUploads: (id, comment, uploadsJson) => {
    calls.push(['submitHomeworkWithUploads', id, comment, uploadsJson]);
    return JSON.stringify({ ok: true });
  },
  answerRadarRollcall: (id, lat, lng, acc) => {
    calls.push(['answerRadarRollcall', id, lat, lng, acc]);
    return JSON.stringify({ ok: true });
  },
  replyTopic: (id, content) => {
    calls.push(['replyTopic', id, content]);
    return JSON.stringify({ ok: true });
  },
  likeTopic: (id) => {
    calls.push(['likeTopic', id]);
    return JSON.stringify({ ok: true });
  },
  markAlertRead: () => {
    calls.push(['markAlertRead']);
    return JSON.stringify({ ok: true });
  },
  logout: () => JSON.stringify({ ok: true })
};

win.eval(bundleJs);
win.eval(appJs);

const tick = (ms = 40) => new Promise(r => setTimeout(r, ms));
await tick(80);

// 1. Splash screen exists and dismisses in jsdom
check('开屏节点存在且在无头测试自动收起', win.document.getElementById('splashScreen')?.classList.contains('splash-done'));

// 2. Swiss urgent focus poster detects active radar rollcall
check('瑞士最紧要焦点卡置顶雷达签到', win.document.getElementById('coverFeature')?.classList.contains('is-critical'));

// 3. Radar rollcall end-to-end
const radarBtn = win.document.querySelector('[data-act="radar-open"]');
check('首页签到区渲染雷达定位签到按钮', !!radarBtn);
radarBtn.click();
await tick();
win.document.querySelector('[data-act="radar-submit"]').click();
await tick();
check('雷达签到成功提交 GPS 坐标', calls.some(c => c[0] === 'answerRadarRollcall' && c[1] === '9001' && Math.abs(c[2] - 31.230416) < 0.001));

// 4. Homework multi-attachment upload + submit
win.__GC_TEST__.page('assignments');
await tick();
const subBtn = win.document.querySelector('[data-act="submit-homework"]');
check('作业页存在提交按钮', !!subBtn);
subBtn.click();
await tick(60);
const teacherDetail = win.document.getElementById('hwTeacherDetail')?.textContent || '';
check('作业详情正确渲染老师要求与下发附件并支持下载',
  teacherDetail.includes('见附件') && teacherDetail.includes('机械控制工程-补充习题-第4章.docx')
  && !!win.document.querySelector('#hwTeacherDetail [data-act="download-upload"][data-id="777"]'));
win.document.querySelector('[data-act="hw-pick-local"]').click();
win.__GC_UPLOAD_DONE__('homework', JSON.stringify({ ok: true, id: 901, name: '报告.pdf', size: 51200 }));
win.__GC_UPLOAD_DONE__('homework', JSON.stringify({ ok: true, id: 902, name: '源码.zip', size: 10240 }));
check('作业表单渲染 2 个已上传附件', win.document.querySelectorAll('.attach-chip').length === 2);
win.document.querySelector('[data-act="save"]').click();
await tick();
check('作业带多附件调用 submitHomeworkWithUploads', calls.some(c => c[0] === 'submitHomeworkWithUploads' && c[3] === '[901,902]'));

// 5. Resource library page + download
win.document.querySelector('[data-go="resources"]').click();
await tick(60);
check('资源库渲染文件夹与文件', win.document.getElementById('view').textContent.includes('实验报告.pdf'));
win.document.querySelector('[data-act="preview-upload"]').click();
check('点击预览调用应用内文件预览器', calls.some(c => c[0] === 'previewUpload' && c[1] === '802'));
win.document.querySelector('[data-act="download-upload"]').click();
check('点击下载调用原生下载器', calls.some(c => c[0] === 'downloadUpload' && c[1] === '802'));

// 6. Courseware tab + Forum interactive reply/like
win.document.querySelector('[data-go="courses"]').click();
await tick();
check('课程页显示学期筛选胶囊', win.document.querySelectorAll('[data-act="sem-filter"]').length >= 3);
win.document.querySelector('[data-act="open-course"]').click();
await tick();
win.document.querySelector('[data-act="course-tab"][data-tab="courseware"]').click();
await tick();
check('课程课件标签提取出 Ch01_Intro.pdf 并支持下载', win.document.getElementById('view').textContent.includes('Ch01_Intro.pdf'));
win.document.querySelector('[data-act="course-tab"][data-tab="forum"]').click();
await tick();
win.document.querySelector('[data-act="open-forum-cat"]').click();
await tick();
win.document.querySelector('[data-act="open-topic"]').click();
await tick();
win.document.querySelector('[data-act="like-topic"]').click();
win.document.getElementById('topicReplyInput').value = '感谢解答';
win.document.querySelector('[data-act="reply-topic"]').click();
await tick();
check('讨论区点赞与回复调用原生接口', calls.some(c => c[0] === 'likeTopic' && c[1] === '401') && calls.some(c => c[0] === 'replyTopic' && c[2] === '感谢解答'));

// 7. Notifications + mark all read
win.document.querySelector('[data-go="notifications"]').click();
await tick(60);
check('通知中心渲染平台提醒与学校公告', win.document.getElementById('view').textContent.includes('新作业发布') && win.document.getElementById('view').textContent.includes('期中考试安排'));
win.document.querySelector('[data-act="notif-read-all"]').click();
await tick();
check('通知中心一键全部已读生效', calls.some(c => c[0] === 'markAlertRead'));

// 8. Profile card in Settings + logout cleanup
win.document.querySelector('[data-go="settings"]').click();
await tick();
check('设置页渲染学生个人档案卡', win.document.getElementById('view').textContent.includes('林同学') && win.document.getElementById('view').textContent.includes('计算机学院'));

// 9. EAMS exam import renders directly inside 7-day grid (七日星图) with course name & syncs full weekly timetable widget
let lastWidgetPayload = null;
win.GlassClassHost.syncWidget = (p) => { lastWidgetPayload = JSON.parse(p); };
win.__GC_EAMS_EXAMS_IMPORT__(JSON.stringify({
  kind: 'exams',
  exams: [{ course: '数据结构与算法', date: '2026-11-25', time: '09:00-11:00', room: '渭水WM1201', seat: '18', type: '期末' }]
}));
await tick();
const examGridCell = win.document.querySelector('.tt-course.tt-exam');
check('考试导入后直接显示在七日星图网格中并包含考试科目', !!examGridCell && examGridCell.textContent.includes('数据结构与算法'));
check('桌面课表小组件同步整周课程表结构（含 courses、exams 与 todos）',
  !!(lastWidgetPayload && Array.isArray(lastWidgetPayload.courses) && Array.isArray(lastWidgetPayload.exams)
    && Array.isArray(lastWidgetPayload.todos) && lastWidgetPayload.exams.some(e => e.name === '数据结构与算法')));

// 9b. eams-exam-extract.js against real Chang'an Univ EAMS table HTML: picks 课程名称 (never 课程序号) & skips 时间未安排
const examScript = fs.readFileSync('eams-exam-extract.js', 'utf8');
const eamsDom = new JSDOM(`<!doctype html><html><body><table>
  <tr><th>课程序号</th><th>课程名称</th><th>考试类别</th><th>考试日期</th><th>考试安排</th><th>考试地点</th><th>考场座位号</th><th>考试情况</th></tr>
  <tr><td>25XK1710.08</td><td>工程材料与机械制造</td><td>期末考试</td><td>2026-11-26</td><td>10:15~11:50</td><td>*b201（本科）</td><td>21</td><td>正常</td></tr>
  <tr><td>16SZ6005.31</td><td>形势与政策（五）</td><td>期末考试</td><td>时间未安排</td><td>时间未安排</td><td>地点未安排</td><td>地点未安排</td><td>正常</td></tr>
</table></body></html>`, { url: 'http://bkjw.chd.edu.cn/eams/stdExamTable!examTable.action', runScripts: 'dangerously' });
let extractedResult = null;
eamsDom.window.EamsHost = { onResult: (s) => { extractedResult = JSON.parse(s); } };
eamsDom.window.eval(examScript);
await tick(30);
check('教务考试提取准确读取课程名称而非课程序号，并跳过未安排时间的考试',
  !!(extractedResult && extractedResult.exams && extractedResult.exams.length === 1
    && extractedResult.exams[0].course === '工程材料与机械制造'
    && extractedResult.skipped === 1));

win.document.querySelector('[data-go="settings"]').click();
await tick();
win.document.querySelector('[data-act="native-logout"]').click();
await tick();
check('退出登录清空个人档案与缓存', !win.document.getElementById('view').textContent.includes('林同学'));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
