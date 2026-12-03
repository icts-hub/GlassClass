// 二维码签到的解析与提交流程测试。运行：node qr.test.js
import { JSDOM } from 'jsdom';
import fs from 'fs';

const read = f => fs.readFileSync(f, 'utf8');
let pass = 0, fail = 0; const out = [];
const ok = (n, c, d = '') => { c ? (pass++, out.push('  PASS  ' + n)) : (fail++, out.push('  FAIL  ' + n + (d ? ' :: ' + d : ''))); };

function boot(reply) {
  const html = read('index.html').replace(/<script[\s\S]*?<\/script>/g, '');
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  w.confirm = () => true;
  const calls = [];
  w.TronclassNative = {
    setBaseUrl: () => '{"ok":true,"baseUrl":"https://s.example"}',
    getBaseUrl: () => '"https://s.example"',
    getAuthState: () => '{"state":"authenticated"}',
    getProfile: () => '{"ok":true}',
    getCourses: () => '{"ok":true,"courses":[]}',
    getTodos: () => '{"ok":true,"todos":[]}',
    getRollcalls: () => JSON.stringify({ ok: true, rollcalls: [
      { id: 7, title: '二维码课', type: 'qr', status: 'absent', end_time: '2026-10-29T10:00:00Z' }
    ] }),
    answerQrRollcall: (id, token) => {
      calls.push([id, token]);
      return reply || JSON.stringify({ ok: true, attempt: 2, endpoint: '/answer_qr_rollcall', field: 'qr_code' });
    }
  };
  w.localStorage.setItem('glassclass.db.v1', JSON.stringify({
    schema: 1, source: 'local-demo', courses: [], assignments: [], todos: [], notes: [],
    settings: { theme: 'light', wallpaper: 'none', ssoUrl: 'https://s.example/login', ssoUser: 'u' }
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

// A. 解析：完整 URL
{
  const { w } = boot();
  const p = w.__GC_TEST__.parseQrPayload('https://course-online.chd.edu.cn/rollcall/12345?code=abcDEF123&t=1');
  ok('URL 里解析出签到 ID', String(p.id) === '12345', JSON.stringify(p));
  ok('URL 里解析出凭据', p.token === 'abcDEF123', p.token);
}

// B. 解析：JSON
{
  const { w } = boot();
  const p = w.__GC_TEST__.parseQrPayload('{"rollcall_id":9988,"qr_code":"XYZ"}');
  ok('JSON 里解析出 ID', String(p.id) === '9988');
  ok('JSON 里解析出凭据', p.token === 'XYZ');
}

// C. 解析：纯 ID / 纯凭据
{
  const { w } = boot();
  const a = w.__GC_TEST__.parseQrPayload('  24680 ');
  ok('纯数字当作签到 ID', String(a.id) === '24680');
  const b = w.__GC_TEST__.parseQrPayload('tok_ABC');
  ok('纯凭据保留原文', b.id === null && b.token === 'tok_ABC');
}

// D. 页面流程：列表出现扫码按钮 → 进页面 → 粘贴 → 提交
{
  const { w, calls, view } = boot();
  await until(() => w.document.querySelector('[data-act="qr-open"]'));
  ok('二维码签到行出现扫码按钮', !!w.document.querySelector('[data-act="qr-open"]'));

  click(w, w.document.querySelector('[data-act="qr-open"]'));
  await until(() => w.document.getElementById('qrRaw'));
  ok('进入扫码签到页', !!w.document.getElementById('qrRaw'));

  w.document.getElementById('qrRaw').value = 'https://x/rollcall/7?code=TOKEN-1';
  click(w, w.document.querySelector('[data-act="qr-submit"]'));
  await until(() => view().includes('提交成功'));
  ok('提交后调用桥并带解析结果', calls.length === 1 && calls[0][0] === '7' && calls[0][1] === 'TOKEN-1', JSON.stringify(calls));
  ok('成功提示写明生效字段', view().includes('qr_code'));
}

// E. 解析不到 ID 时用当前签到 ID
{
  const { w, calls, view } = boot();
  await until(() => w.document.querySelector('[data-act="qr-open"]'));
  click(w, w.document.querySelector('[data-act="qr-open"]'));
  await until(() => w.document.getElementById('qrRaw'));
  w.document.getElementById('qrRaw').value = 'ONLY-TOKEN-42';
  click(w, w.document.querySelector('[data-act="qr-submit"]'));
  await until(() => calls.length === 1);
  ok('无 ID 时回落到当前签到', calls[0][0] === '7' && calls[0][1] === 'ONLY-TOKEN-42', JSON.stringify(calls));
}

// F. 服务端拒绝时显示原因
{
  const { w, view } = boot('{"ok":false,"error":"qr_rejected","message":"服务端未接受该二维码（最后状态 422）"}');
  await until(() => w.document.querySelector('[data-act="qr-open"]'));
  click(w, w.document.querySelector('[data-act="qr-open"]'));
  await until(() => w.document.getElementById('qrRaw'));
  w.document.getElementById('qrRaw').value = 'https://x/rollcall/7?code=BAD';
  click(w, w.document.querySelector('[data-act="qr-submit"]'));
  await until(() => view().includes('提交失败'));
  ok('失败时展示服务端原因', view().includes('提交失败') && view().includes('二维码未被服务端接受'));
}

console.log(out.join('\n'));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
