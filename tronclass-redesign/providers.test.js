// Provider 层测试（只读契约 + 安全边界）。运行：node providers.test.js
import { createProvider, createHttpProvider, createDemoProvider, SOURCE, ProviderError } from './providers.js';

let pass = 0, fail = 0; const out = [];
const ok = (n, c, d = '') => { c ? (pass++, out.push('  PASS  ' + n)) : (fail++, out.push('  FAIL  ' + n + (d ? ' :: ' + d : ''))); };
const throwsCode = async (n, fn, code) => {
  try { await fn(); fail++; out.push('  FAIL  ' + n + ' :: 未抛错'); }
  catch (e) { (e.code === code) ? (pass++, out.push('  PASS  ' + n + ' (' + e.code + ')')) : (fail++, out.push('  FAIL  ' + n + ' :: 期望 ' + code + ' 实得 ' + e.code + '/' + e.message)); }
};

// 记录发出的请求
function spyAdapter(reply = { status: 200, headers: {}, data: {} }) {
  const calls = [];
  const fn = async (req) => { calls.push(req); return typeof reply === 'function' ? reply(req) : reply; };
  fn.calls = calls;
  return fn;
}

// ---- 1. 工厂与来源标记 ----
{
  const p = createProvider({});
  ok('无配置时回落到 demo', p.source === SOURCE.DEMO);
  const courses = await p.listCourses();
  ok('demo 数据全部带 local-demo 标记', courses.every(c => c.source === SOURCE.DEMO));
  await throwsCode('demo 不允许写入', () => p.submitActivity(), 'WRITE_DISABLED');
}

// ---- 2. HTTP provider 的配置校验 ----
{
  await throwsCode('缺 baseUrl 直接拒绝', async () => createHttpProvider({ sessionId: () => 'x' }), 'CONFIG_MISSING');
  await throwsCode('缺 sessionId 直接拒绝', async () => createHttpProvider({ baseUrl: 'https://example.invalid' }), 'CONFIG_MISSING');
  ok('未知 mode 拒绝', (() => { try { createProvider({ mode: 'nope' }); return false; } catch (e) { return e.code === 'CONFIG_INVALID'; } })());
}

// ---- 3. 请求形态：GET + x-session-id + 路径参数 ----
{
  const a = spyAdapter({ status: 200, headers: {}, data: { courses: [{ id: 1 }] } });
  const p = createHttpProvider({ baseUrl: 'https://school.example/', sessionId: () => 'sid-test', adapter: a });
  const rows = await p.listCourses();
  ok('只有 GET', a.calls.length === 1 && a.calls[0].method === 'GET');
  ok('携带 x-session-id 且不拼接 baseUrl 多余斜杠',
    a.calls[0].headers['x-session-id'] === 'sid-test' && a.calls[0].url === 'https://school.example/api/course');
  ok('响应被标注 authorized-http', rows[0].source === SOURCE.HTTP);

  const a2 = spyAdapter({ status: 200, headers: {}, data: { activities: [] } });
  const p2 = createHttpProvider({ baseUrl: 'https://school.example', sessionId: () => 's', adapter: a2 });
  await p2.listActivities('course/with space');
  ok('路径参数被 encodeURIComponent',
    a2.calls[0].url.endsWith('/api/courses/course%2Fwith%20space/activities'), a2.calls[0].url);
}

// ---- 4. 未登录 / 未知端点 / 只读边界 ----
{
  const a = spyAdapter();
  const p = createHttpProvider({ baseUrl: 'https://s.example', sessionId: () => null, adapter: a });
  await throwsCode('无会话时拒绝请求', () => p.listTodos(), 'NOT_AUTHENTICATED');
  ok('无会话时未发出网络请求', a.calls.length === 0);

  const p2 = createHttpProvider({
    baseUrl: 'https://s.example', sessionId: () => 'SECRET-SID-123', adapter: spyAdapter(),
    endpoints: { submit: { path: '/api/submit', method: 'POST' } }
  });
  await throwsCode('POST 端点被拒绝（写操作不启用）',
    async () => p2.submitActivity(), 'WRITE_DISABLED');
  ok('describe 暴露只读标记且不含会话值', (() => {
    const d = JSON.stringify(p2.describe());
    return d.includes('"readOnly":true') && !d.includes('SECRET-SID-123');
  })());
}

// ---- 5. 错误语义沿 NetworkService 传播 ----
{
  const p = createHttpProvider({
    baseUrl: 'https://s.example', sessionId: () => 's',
    adapter: spyAdapter({ status: 403, headers: {}, data: null })
  });
  try { await p.listCourses(); fail++; out.push('  FAIL  403 应抛出'); }
  catch (e) { (e.kind === 'permission' && e.retryable === false) ? (pass++, out.push('  PASS  403 → permission 且不重试 (kind=' + e.kind + ')')) : (fail++, out.push('  FAIL  403 分类错误: ' + e.kind)); }
}
{
  let n = 0;
  const p = createHttpProvider({
    baseUrl: 'https://s.example', sessionId: () => 's',
    adapter: async (req) => { n++; return n === 1 ? { status: 503, headers: {}, data: null } : { status: 200, headers: {}, data: { courses: [] } }; }
  });
  await p.listCourses();
  ok('GET 遇 503 自动重试并最终成功', n === 2, 'requests=' + n);
}

console.log(out.join('\n'));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
