// 原生 Provider 测试：模拟 Java bridge 的 JSON 字符串返回与错误形态
import { createNativeProvider, NATIVE_SOURCE } from './providers.js';

let pass = 0, fail = 0; const out = [];
const ok = (n, c, d = '') => { c ? (pass++, out.push('  PASS  ' + n)) : (fail++, out.push('  FAIL  ' + n + (d ? ' :: ' + d : ''))); };
const throwsCode = async (n, fn, code) => {
  try { await fn(); fail++; out.push('  FAIL  ' + n + ' :: 未抛错'); }
  catch (e) { e.code === code ? (pass++, out.push('  PASS  ' + n + ' (' + e.code + ')')) : (fail++, out.push('  FAIL  ' + n + ' :: 期望 ' + code + ' 实得 ' + e.code)); }
};

// 假 bridge：按 Java 的真实行为返回**字符串**
function fakeBridge(map) {
  const calls = [];
  const api = { calls };
  for (const [k, v] of Object.entries(map)) {
    api[k] = (...args) => { calls.push(k); return typeof v === 'function' ? v(...args) : v; };
  }
  return api;
}

// 1. 无 bridge（浏览器预览）
{
  const p = createNativeProvider({});
  ok('无 bridge 时 available=false', p.available === false);
  ok('无 bridge 时 source 标记 unverified', p.source === NATIVE_SOURCE.UNAVAILABLE);
  await throwsCode('无 bridge 调用 getCourses 抛 NATIVE_UNAVAILABLE', () => p.getCourses(), 'NATIVE_UNAVAILABLE');
  const st = await p.getAuthState();
  ok('无 bridge 时 authState=unavailable', st.state === 'unavailable');
}

// 2. 正常链路：JSON 字符串 → 结构化课程
{
  const nb = fakeBridge({
    setBaseUrl: () => '{"ok":true}',
    getBaseUrl: () => '"https://s.example"',
    getCourses: () => JSON.stringify({
      ok: true,
      courses: [
        { id: 11, name: '机械设计', course_code: '25XK1702', semester: '2026-1', instructors: [{ name: '张老师' }] },
        { course_id: 12, display_name: '有限元分析' },
        { id: null, name: null }                       // 无身份字段 → 应被丢弃
      ]
    })
  });
  const p = createNativeProvider({ native: nb, baseUrl: 'https://s.example' });
  const res = await p.getCourses();
  ok('解析出 2 条有效课程，丢弃 1 条无标识的', res.rows.length === 2 && res.skipped === 1, JSON.stringify({ n: res.rows.length, s: res.skipped }));
  ok('字段映射 id/name/code/term/instructor',
    res.rows[0].id === '11' && res.rows[0].name === '机械设计' &&
    res.rows[0].code === '25XK1702' && res.rows[0].term === '2026-1' && res.rows[0].instructor === '张老师');
  ok('兼容 course_id/display_name 变体', res.rows[1].id === '12' && res.rows[1].name === '有限元分析');
  ok('每条课程标记 remote-verified', res.rows.every(r => r.source === NATIVE_SOURCE.VERIFIED));
  ok('调用前已 setBaseUrl', nb.calls.includes('setBaseUrl'));
}

// 3. 空列表 ≠ 示例数据
{
  const nb = fakeBridge({ setBaseUrl: () => '{"ok":true}', getBaseUrl: () => '""', getCourses: () => '{"ok":true,"courses":[]}' });
  const p = createNativeProvider({ native: nb, baseUrl: 'https://s.example' });
  const res = await p.getCourses();
  ok('空列表返回 0 条且不注入示例', res.rows.length === 0 && res.skipped === 0);
}

// 4. 错误形态
{
  const nb = fakeBridge({
    setBaseUrl: () => '{"ok":true}', getBaseUrl: () => '""',
    getCourses: () => '{"ok":false,"error":"unauthenticated","message":"会话已失效"}',
    getTodos: () => '{"ok":false,"error":"http_500"}'
  });
  const p = createNativeProvider({ native: nb, baseUrl: 'https://s.example' });
  await throwsCode('401 映射为 REMOTE_UNAUTHENTICATED', () => p.getCourses(), 'REMOTE_UNAUTHENTICATED');
  try { await p.getTodos(); } catch (e) { ok('5xx 映射为 REMOTE_HTTP_500', e.code === 'REMOTE_HTTP_500', e.code); }
}

// 5. 异常返回
{
  const nb = fakeBridge({ setBaseUrl: () => '{"ok":true}', getBaseUrl: () => '""', getCourses: () => 'not-json' });
  const p = createNativeProvider({ native: nb, baseUrl: 'https://s.example' });
  await throwsCode('非 JSON 字符串 → NATIVE_BAD_JSON', () => p.getCourses(), 'NATIVE_BAD_JSON');

  const nb2 = fakeBridge({ setBaseUrl: () => '{"ok":true}', getBaseUrl: () => '""', getCourses: () => { throw new Error('boom'); } });
  await throwsCode('bridge 抛异常 → NATIVE_THROW', () => createNativeProvider({ native: nb2, baseUrl: 'x' }).getCourses(), 'NATIVE_THROW');

  const nb3 = fakeBridge({ setBaseUrl: () => '{"ok":true}', getBaseUrl: () => '""', getCourses: () => '' });
  await throwsCode('空返回 → NATIVE_EMPTY', () => createNativeProvider({ native: nb3, baseUrl: 'x' }).getCourses(), 'NATIVE_EMPTY');
}

// 6. 登录：缺参 / 验证码 / 成功
{
  const nb = fakeBridge({
    setBaseUrl: () => '{"ok":true}', getBaseUrl: () => '""',
    login: (...a) => a[1] === 'u' && a[2] === 'p' ? '{"ok":true,"verified":true}' : '{"ok":false,"error":"need_captcha"}'
  });
  const p = createNativeProvider({ native: nb, baseUrl: 'https://s.example' });
  await throwsCode('缺账号密码 → MISSING_INPUT', () => p.login({ loginUrl: 'x' }), 'MISSING_INPUT');
  const good = await p.login({ loginUrl: 'https://sso', username: 'u', password: 'p' });
  ok('登录成功返回 verified', good.ok === true && good.verified === true);
  try { await p.login({ loginUrl: 'https://sso', username: 'x', password: 'y' }); }
  catch (e) { ok('验证码映射为 REMOTE_NEED_CAPTCHA', e.code === 'REMOTE_NEED_CAPTCHA', e.code); }
}

// 7. 凭据不落盘：provider 不持有密码
{
  const nb = fakeBridge({ setBaseUrl: () => '{"ok":true}', getBaseUrl: () => '""', login: () => '{"ok":true}' });
  const p = createNativeProvider({ native: nb, baseUrl: 'https://s.example' });
  await p.login({ loginUrl: 's', username: 'u', password: 'TOPSECRET' });
  ok('Provider 对象上不残留密码', !JSON.stringify(Object.keys(p)).includes('TOPSECRET') && !JSON.stringify(p).includes('TOPSECRET'));
}

// 8. 待办
{
  const nb = fakeBridge({ setBaseUrl: () => '{"ok":true}', getBaseUrl: () => '""', getTodos: () => '{"ok":true,"todos":[{"id":1,"title":"交作业","due_at":"2026-10-30"}]}' });
  const res = await createNativeProvider({ native: nb, baseUrl: 'x' }).getTodos();
  ok('待办解析 title/dueAt/source', res.rows[0].title === '交作业' && res.rows[0].dueAt === '2026-10-30' && res.rows[0].source === 'remote-verified');
}

console.log(out.join('\n'));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
