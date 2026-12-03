// 课程详情页（活动 / 作业 / 公告 / 成绩）测试。运行：node course-page.test.js
import { JSDOM } from 'jsdom';
import fs from 'fs';

const read = f => fs.readFileSync(f, 'utf8');
let pass = 0, fail = 0; const out = [];
const ok = (n, c, d = '') => { c ? (pass++, out.push('  PASS  ' + n)) : (fail++, out.push('  FAIL  ' + n + (d ? ' :: ' + d : ''))); };

const FIXTURES = {
  activities: { activities: [
    { id: 11, title: 'ACTIVITY-A', type: 'homework', end_time: '2026-11-01T10:00:00+08:00' },
    { id: 12, title: 'ACTIVITY-B', type: 'material' }
  ] },
  homework: { homework: [{ id: 21, title: 'HOMEWORK-A', status: 'todo' }] },
  bulletins: { bulletins: [{ id: 31, title: 'BULLETIN-A' }] },
  scores: { scores: [{ name: '平时分', score: 88 }] }
};

function apiFor(path) {
  if (path.includes('/activities')) return FIXTURES.activities;
  if (path.includes('homework-activities')) return FIXTURES.homework;
  if (path.includes('bulletins')) return FIXTURES.bulletins;
  if (path.includes('score')) return FIXTURES.scores;
  return {};
}

function boot(opts = {}) {
  const html = read('index.html').replace(/<script[\s\S]*?<\/script>/g, '');
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  w.confirm = () => true;
  const calls = [];
  w.TronclassNative = {
    setBaseUrl: () => '{"ok":true,"baseUrl":"https://s.example"}',
    getBaseUrl: () => '"https://s.example"',
    getAuthState: () => JSON.stringify({ state: opts.authenticated === false ? 'unauthenticated' : 'authenticated' }),
    getProfile: () => '{"ok":true}',
    getCourses: () => JSON.stringify({ ok: true, courses: [{ id: 1, name: 'COURSE-ONE' }] }),
    getTodos: () => '{"ok":true,"todos":[]}',
    getRollcalls: () => '{"ok":true,"rollcalls":[]}',
    apiGet: (path) => {
      calls.push(path);
      if (opts.failPath && path.includes(opts.failPath)) return '{"ok":false,"error":"http_500","message":"boom"}';
      var data = apiFor(path);
      if (opts.scoreObject && path.includes('score')) {
        data = { score_percentages: { '课堂表现': 40, '期末考试': 60 } };
      }
      return JSON.stringify({ ok: true, status: 200, path: path, data: data });
    },
    logout: () => '{"ok":true}'
  };
  w.localStorage.setItem('glassclass.db.v1', JSON.stringify({
    schema: 1, source: 'local-demo', courses: [], assignments: [], todos: [], notes: [],
    settings: { theme: 'system', wallpaper: 'aurora', blur: 'strong', ssoUrl: 'https://s.example/login' }
  }));
  w.eval(read('bundle.js'));
  w.eval(read('app.js'));
  return { w, calls, view: () => w.document.getElementById('view').innerHTML };
}

async function until(pred, timeout = 2000) {
  const t0 = Date.now();
  for (;;) {
    if (pred()) return true;
    if (Date.now() - t0 > timeout) return false;
    await new Promise(r => setTimeout(r, 5));
  }
}
const click = (w, el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));

// A. 进入课程 → 拉活动列表 → 渲染
{
  const { w, calls, view } = boot();
  await until(() => view().includes('COURSE-ONE') && w.document.querySelector('[data-act="open-course"]'));
  click(w, w.document.querySelector('[data-act="open-course"]'));
  await until(() => view().includes('ACTIVITY-A'));
  ok('进入课程触发 activities 请求', calls.some(c => c === '/api/courses/1/activities?page=1&per_page=30'), calls.join(','));
  ok('活动列表渲染到 DOM', view().includes('ACTIVITY-A') && view().includes('ACTIVITY-B'));
  ok('活动带截止时间', view().includes('11/1') || view().includes('2026'));
  ok('四个 tab 都在', ['活动', '作业', '公告', '成绩'].every(t => view().includes(t)));

  // B. 切到作业
  click(w, w.document.querySelector('[data-act="course-tab"][data-tab="homework"]'));
  await until(() => view().includes('HOMEWORK-A'));
  ok('作业 tab 请求 homework-activities', calls.some(c => c.includes('homework-activities')), calls.join(','));
  ok('作业列表渲染', view().includes('HOMEWORK-A'));

  // C. 切到公告
  click(w, w.document.querySelector('[data-act="course-tab"][data-tab="bulletins"]'));
  await until(() => view().includes('BULLETIN-A'));
  ok('公告 tab 请求 bulletins', calls.some(c => c.includes('/bulletins')), calls.join(','));
  ok('公告列表渲染', view().includes('BULLETIN-A'));

  // D. 切到成绩
  click(w, w.document.querySelector('[data-act="course-tab"][data-tab="scores"]'));
  await until(() => view().includes('平时分'));
  ok('成绩 tab 优先请求 score-percentages', calls.some(c => c.includes('score-percentages')), calls.join(','));
  ok('成绩行渲染出分数', view().includes('88'));

  // E. 原始响应面板
  click(w, w.document.querySelector('[data-act="course-raw"]'));
  await until(() => view().includes('调试'));
  ok('原始响应可展开', view().includes('平时分') && view().includes('{'));
}

// F. 未登录：不请求接口，给出提示
{
  const { w, calls, view } = boot({ authenticated: false });
  await until(() => view().includes('COURSE-ONE') || w.document.body.innerHTML.includes('未登录'));
  const open = w.document.querySelector('[data-act="open-course"]');
  if (open) { click(w, open); await until(() => w.document.querySelector('[data-act="course-tab"]')); }
  ok('未登录时不调用 apiGet', calls.filter(c => c.startsWith('/api/')).length === 0, calls.join(','));
  ok('未登录时给出提示', w.document.body.innerHTML.includes('未登录'));
}

// G. 接口失败：显示错误并可重试
{
  const { w, calls, view } = boot({ failPath: '/activities' });
  await until(() => w.document.querySelector('[data-act="open-course"]'));
  click(w, w.document.querySelector('[data-act="open-course"]'));
  await until(() => view().includes('加载失败'));
  ok('接口失败显示加载失败', view().includes('加载失败'));
  ok('失败时提供重试', !!w.document.querySelector('[data-act="course-reload"]'));
  const before = calls.length;
  click(w, w.document.querySelector('[data-act="course-reload"]'));
  await until(() => calls.length > before);
  ok('重试会重新请求', calls.length > before);
}

// H. 返回按钮回到课程页
{
  const { w, view } = boot();
  await until(() => w.document.querySelector('[data-act="open-course"]'));
  click(w, w.document.querySelector('[data-act="open-course"]'));
  await until(() => w.document.querySelector('[data-act="course-back"]'));
  click(w, w.document.querySelector('[data-act="course-back"]'));
  await until(() => view().includes('课程'));
  ok('返回按钮回到课程页', view().includes('COURSE-ONE') && !w.document.querySelector('[data-act="course-back"]'));
}

// I. 成绩构成返回对象（不是数组）也能渲染成行
{
  const { w, view, calls } = boot({ scoreObject: true });
  await until(() => w.document.querySelector('[data-act="open-course"]'));
  click(w, w.document.querySelector('[data-act="open-course"]'));
  await until(() => w.document.querySelector('[data-act="course-tab"]'));
  click(w, w.document.querySelector('[data-act="course-tab"][data-tab="scores"]'));
  await until(() => view().includes('课堂表现'));
  ok('对象形态的成绩构成被展开成行', view().includes('课堂表现') && view().includes('40'), calls.join(','));
}

// J. score-percentages 失败时回退到 /scores
{
  const { w, view, calls } = boot({ failPath: 'score-percentages' });
  await until(() => w.document.querySelector('[data-act="open-course"]'));
  click(w, w.document.querySelector('[data-act="open-course"]'));
  await until(() => w.document.querySelector('[data-act="course-tab"]'));
  click(w, w.document.querySelector('[data-act="course-tab"][data-tab="scores"]'));
  await until(() => view().includes('平时分') || view().includes('加载失败'));
  ok('成绩接口失败后回退到 /scores', calls.some(c => /\/scores$/.test(c)), calls.join(','));
  ok('回退成功后渲染分数', view().includes('平时分') && view().includes('88'));
}

console.log(out.join('\n'));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
