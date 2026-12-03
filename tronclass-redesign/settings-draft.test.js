// 设置页输入保持：重绘、切页、主题切换都不能清空正在填的站点/账号/密码。
import { JSDOM } from 'jsdom';
import fs from 'fs';

const read = f => fs.readFileSync(f, 'utf8');
let pass = 0, fail = 0; const out = [];
const ok = (n, c, d = '') => { c ? (pass++, out.push('  PASS  ' + n)) : (fail++, out.push('  FAIL  ' + n + (d ? ' :: ' + d : ''))); };

const html = read('index.html').replace(/<script[\s\S]*?<\/script>/g, '');
const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only', pretendToBeVisual: true });
const w = dom.window;
w.confirm = () => true;
w.TronclassNative = {
  setBaseUrl: () => '{"ok":true}',
  getBaseUrl: () => '"x"',
  login: () => '{"ok":true,"verified":true}',
  getAuthState: () => '{"state":"unauthenticated"}',
  getProfile: () => '{"ok":true,"profile":{}}',
  getCourses: () => '{"ok":true,"courses":[]}',
  getTodos: () => '{"ok":true,"todos":[]}',
  getRollcalls: () => '{"ok":true,"rollcalls":[]}',
  logout: () => '{"ok":true}'
};
w.localStorage.setItem('glassclass.db.v1', JSON.stringify({
  schema: 1, source: 'local-demo', courses: [], assignments: [], todos: [], notes: [],
  settings: { theme: 'system', wallpaper: 'aurora', blur: 'strong', ssoUrl: '', ssoUser: '' }
}));
w.eval(read('bundle.js'));
w.eval(read('app.js'));

const $ = id => w.document.getElementById(id);
const type = (id, value) => {
  const el = $(id);
  el.value = value;
  el.dispatchEvent(new w.Event('input', { bubbles: true }));
};
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));

const SITE = 'https://course-online.chd.edu.cn/#/';
const USER = '20260001';
const PASS = 'TestPass123!';

w.__GC_TEST__.page('settings');
type('ssoUrl', SITE);
type('ssoUser', USER);
type('ssoPass', PASS);

// 1) 同页重绘
w.__GC_TEST__.page('settings');
ok('重绘后网址仍在', $('ssoUrl').value === SITE, $('ssoUrl').value);
ok('重绘后账号仍在', $('ssoUser').value === USER, $('ssoUser').value);
ok('重绘后密码仍在内存草稿', $('ssoPass').value === PASS);

// 2) 点击主题按钮会触发 persist + render
const theme = w.document.querySelector('[data-theme="dark"]');
ok('设置页存在主题按钮', !!theme);
if (theme) click(theme);
ok('主题重绘后网址/账号仍在', $('ssoUrl').value === SITE && $('ssoUser').value === USER);
ok('主题重绘后密码仍在', $('ssoPass').value === PASS);

// 3) 切到别的页面再回来
w.__GC_TEST__.page('courses');
w.__GC_TEST__.page('settings');
ok('切页回来网址/账号仍在', $('ssoUrl').value === SITE && $('ssoUser').value === USER);

// 4) 密码不能落盘
const raw = w.localStorage.getItem('glassclass.db.v1') || '';
ok('密码未进入 localStorage', !raw.includes(PASS) && !raw.includes('"password"'));

console.log(out.join('\n'));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
