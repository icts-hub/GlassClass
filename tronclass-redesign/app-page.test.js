import { JSDOM } from 'jsdom';
import fs from 'fs';

const read = f => fs.readFileSync(f, 'utf8');
let pass = 0, fail = 0; const out = [];
const ok = (n, c, d = '') => { c ? (pass++, out.push('  PASS  ' + n)) : (fail++, out.push('  FAIL  ' + n + (d ? ' :: ' + d : ''))); };

function boot(bridgeFactory, seed) {
  const html = read('index.html').replace(/<script[\s\S]*?<\/script>/g, '');
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  w.confirm = () => true;
  const calls = [];
  w.TronclassNative = bridgeFactory(calls);
  w.localStorage.setItem('glassclass.db.v1', JSON.stringify(seed || {
    schema: 1, source: 'local-demo', courses: [], assignments: [], todos: [],
    notes: [{ id: 'n1', title: 'note', body: 'my local note' }],
    settings: { theme: 'system', wallpaper: 'aurora', blur: 'strong', ssoUrl: 'https://s.example/login', ssoUser: 'u' }
  }));
  w.eval(read('bundle.js'));
  w.eval(read('app.js'));
  return { w, calls, view: () => w.document.getElementById('view').innerHTML };
}

/**
 * 等待真实异步流程推进到目标条件，而不是赌固定时长。
 * 条件必须是可观察的最终结果（DOM 或页面状态），超时则让断言失败。
 */
async function until(pred, timeout = 2000) {
  const t0 = Date.now();
  for (;;) {
    if (pred()) return true;
    if (Date.now() - t0 > timeout) return false;
    await new Promise(r => setTimeout(r, 5));
  }
}
const click = (w, el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));

function goodBridge(calls) {
  return {
    setBaseUrl: u => { calls.push('setBaseUrl'); return '{"ok":true}'; },
    getBaseUrl: () => '"x"',
    login: (a, b, c) => { calls.push('login'); return '{"ok":true,"verified":true}'; },
    getAuthState: () => { calls.push('authState'); return '{"state":"authenticated"}'; },
    getProfile: () => { calls.push('getProfile'); return '{"ok":true,"profile":{}}'; },
    getCourses: () => { calls.push('getCourses'); return JSON.stringify({ ok: true, courses: [{ id: 1, name: 'TEST-COURSE-A' }] }); },
    getTodos: () => { calls.push('getTodos'); return '{"ok":true,"todos":[]}'; },
    getRollcalls: () => '{"ok":true,"rollcalls":[]}',
    logout: () => { calls.push('logout'); return '{"ok":true}'; }
  };
}

// A. 启动恢复：先 setBaseUrl，再 authState，再 getProfile，再 getCourses
{
  const { calls, view, w } = boot(goodBridge);
  await until(() => view().includes('TEST-COURSE-A') && view().includes('已登录'));
  ok('启动先 setBaseUrl', calls.indexOf('setBaseUrl') > -1 && calls.indexOf('setBaseUrl') < calls.indexOf('authState'), calls.join(','));
  ok('authState 之后才 getProfile', calls.indexOf('authState') < calls.indexOf('getProfile'), calls.join(','));
  ok('getProfile 之后才 getCourses', calls.indexOf('getProfile') < calls.indexOf('getCourses'), calls.join(','));
  ok('真实课程进入页面 DOM', view().includes('TEST-COURSE-A'));
  ok('页面显示已登录徽章', view().includes('已登录') || w.document.body.innerHTML.includes('已登录'));
}

// B. 未配置入口：不发认证请求
{
  const { w, calls } = boot(goodBridge, { schema: 1, source: 'local-demo', courses: [], assignments: [], todos: [], notes: [], settings: { theme: 'system', wallpaper: 'aurora', blur: 'strong' } });
  await until(() => w.document.body.innerHTML.includes('未登录'));
  ok('未配置入口时不调用 authState', calls.indexOf('authState') === -1, calls.join(',') || 'none');
}

// C. 登录失败（未认证）不显示已登录
{
  const { w, calls } = boot(calls => ({ ...goodBridge(calls), getAuthState: () => { calls.push('authState'); return '{"state":"unauthenticated"}'; } }));
  await until(() => w.document.body.innerHTML.includes('未登录'));
  const view = w.document.getElementById('view').innerHTML;
  ok('未认证时课程区不出现课程数据', !view.includes('TEST-COURSE-A'));
  ok('未认证时不调用 getCourses', calls.indexOf('getCourses') === -1, calls.join(','));
}

// D. 退出登录：调用 logout，清空远端显示，保留本地笔记
{
  const { w, calls, view } = boot(goodBridge);
  await until(() => view().includes('TEST-COURSE-A'));
  const homeLogout = !!w.document.querySelector('[data-act="native-logout"]');
  w.__GC_TEST__.page('settings');
  const b2 = w.document.querySelector('[data-act="native-logout"]');
  ok('退出按钮存在于设置页（先切页）', !homeLogout && !!b2);
  ok('设置页渲染出退出登录按钮', !!b2);
  if (b2) click(w, b2);
  await until(() => w.__GC_TEST__.auth.state === 'unconfigured');
  ok('调用了原生 logout', calls.indexOf('logout') > -1, calls.join(','));
  ok('退出后课程数据不再显示', !w.document.getElementById('view').innerHTML.includes('TEST-COURSE-A'));
  ok('本地笔记未被删除', (w.__GC_TEST__.db.notes || []).length === 1);
  ok('密码未进入 localStorage', !JSON.stringify(w.localStorage.getItem('glassclass.db.v1')).includes('password'));
}

// E. 空课程列表显示空状态，不注入示例
{
  const { w } = boot(calls => ({ ...goodBridge(calls), getCourses: () => { calls.push('getCourses'); return '{"ok":true,"courses":[]}'; } }));
  await until(() => w.document.body.innerHTML.includes('服务器未返回课程'));
  w.__GC_TEST__.page('courses');
  const v = w.document.getElementById('view').innerHTML;
  ok('空列表显示服务器未返回课程', v.includes('服务器未返回课程'));
  ok('空列表不注入示例课程', !v.includes('机械设计'));
}

// F. 课程请求失败 → 显示连接失败 + 重试（并验证重试真的会重新请求）
{
  const { w, calls } = boot(calls => ({ ...goodBridge(calls), getCourses: () => { calls.push('getCourses'); return '{"ok":false,"error":"http_500"}'; } }));
  await until(() => w.document.body.innerHTML.includes('连接失败'));
  w.__GC_TEST__.page('courses');
  const v = w.document.getElementById('view').innerHTML;
  const retry = w.document.querySelector('[data-act="native-refresh"]');
  const before = calls.filter(x => x === 'getCourses').length;
  if (retry) { click(w, retry); await until(() => calls.filter(x => x === 'getCourses').length > before, 800); }
  const retried = calls.filter(x => x === 'getCourses').length > before;
  ok('失败显示连接失败', v.includes('连接失败') || v.includes('HTTP'));
  ok('失败提供重试入口', v.includes('重试') && !!retry && retried, calls.join(','));
  ok('失败不显示示例课程', !v.includes('机械设计'));
}

// G. 作业 = 待办：服务器待办与本地待办合并进同一个作业页
{
  const seed = { schema: 1, source: 'local-demo', courses: [], assignments: [],
    todos: [{ id: 't1', title: 'LOCAL-TODO', priority: 'normal', done: false }],
    notes: [], settings: { theme: 'system', wallpaper: 'aurora', blur: 'strong', ssoUrl: 'https://s.example/login' } };
  const { w } = boot(calls => ({ ...goodBridge(calls), getTodos: () => { calls.push('getTodos'); return '{"ok":true,"todos":[{"id":9,"title":"SERVER-TODO"}]}'; } }), seed);
  await until(() => w.__GC_TEST__.remote.todos !== null);
  w.__GC_TEST__.page('assignments');
  const v = w.document.getElementById('view').innerHTML;
  ok('服务器作业出现在作业页', v.includes('SERVER-TODO'));
  ok('本地待办也合并进作业页', v.includes('LOCAL-TODO'));
  ok('只有一个作业标题，不再有独立待办页', v.includes('ASSIGNMENTS') && !v.includes('课程平台待办'));
}

// H. 无 Bridge：显示原生连接不可用
{
  const html = read('index.html').replace(/<script[\s\S]*?<\/script>/g, '');
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
  const w = dom.window; w.confirm = () => true;
  w.eval(read('bundle.js')); w.eval(read('app.js'));
  await until(() => w.document.body.innerHTML.includes('原生连接不可用'));
  w.__GC_TEST__.page('settings');
  const v = w.document.getElementById('view').innerHTML;
  ok('无 Bridge 时提示原生连接不可用', v.includes('原生连接不可用'));
}

console.log(out.join('\n'));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
