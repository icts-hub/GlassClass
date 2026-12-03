// NetworkService 单元测试（无第三方依赖，node network-service.test.js）
import { NetworkService, NetworkError, ErrorKind, classify, backoffDelay } from './network-service.js';

let passed = 0, failed = 0;
const results = [];
function ok(name, cond, detail = '') {
  if (cond) { passed++; results.push(`  PASS  ${name}`); }
  else { failed++; results.push(`  FAIL  ${name}${detail ? ' :: ' + detail : ''}`); }
}
async function throwsKind(name, fn, kind) {
  try { await fn(); failed++; results.push(`  FAIL  ${name} :: 未抛错`); }
  catch (e) {
    const good = e instanceof NetworkError && e.kind === kind;
    if (good) { passed++; results.push(`  PASS  ${name} (kind=${e.kind})`); }
    else { failed++; results.push(`  FAIL  ${name} :: 期望 ${kind} 实得 ${e?.kind} / ${e?.message}`); }
  }
}

// ---- 1. 错误分类 ----
ok('401 → AUTH 不可重试', (() => { const e = classify({ message: 'x' }, { status: 401 }); return e.kind === ErrorKind.AUTH && e.retryable === false; })());
ok('403 → PERMISSION', classify({ message: 'x' }, { status: 403 }).kind === ErrorKind.PERMISSION);
ok('503 → MAINTENANCE 可重试', (() => { const e = classify({ message: 'x' }, { status: 503 }); return e.kind === ErrorKind.MAINTENANCE && e.retryable === true; })());
ok('500 → SERVER', classify({ message: 'x' }, { status: 500 }).kind === ErrorKind.SERVER);
ok('TLS 不重试', classify({ name: 'ERR_CERT_AUTHORITY_INVALID', message: 'cert' }).kind === ErrorKind.TLS);
ok('DNS → DNS 可重试', classify({ code: 'ENOTFOUND', message: 'dns' }).kind === ErrorKind.DNS);
ok('Abort → CANCELED 不重试', (() => { const e = classify({ name: 'AbortError' }); return e.kind === ErrorKind.CANCELED && e.retryable === false; })());

// ---- 2. 退避 ----
ok('退避落在 [0.5x, 1x] 且封顶', (() => {
  const d = backoffDelay(0, { random: () => 0.5 });          // 400*1*(0.5+0.25)=300
  const cap = backoffDelay(20, { random: () => 1 });
  return d === 300 && cap === 8000;
})());
ok('Retry-After 优先', backoffDelay(3, { retryAfterMs: 1200 }) === 1200);

// ---- 3. 行为：GET 重试 / POST 不重试 ----
function adapterSeq(seq) {
  let i = 0;
  const calls = [];
  const fn = async (req) => {
    calls.push(req.method);
    const r = seq[Math.min(i++, seq.length - 1)];
    if (r instanceof Error) throw r;
    return r;
  };
  fn.calls = calls;
  return fn;
}

{
  const a = adapterSeq([{ status: 503, headers: {}, data: 'down' }, { status: 200, headers: {}, data: { ok: 1 } }]);
  const s = new NetworkService({ adapter: a, maxRetries: 2 });
  const data = await s.request({ url: '/x', method: 'GET' });
  ok('GET 遇 503 自动重试后成功', data.ok === 1 && a.calls.length === 2, `calls=${a.calls.length}`);
}
{
  const a = adapterSeq([{ status: 503, headers: {}, data: 'down' }]);
  const s = new NetworkService({ adapter: a, maxRetries: 2 });
  await throwsKind('POST 遇 503 不重试（写操作安全）', () => s.request({ url: '/x', method: 'POST', body: '{}' }), ErrorKind.MAINTENANCE);
  ok('POST 只请求一次', a.calls.length === 1, `calls=${a.calls.length}`);
}
{
  const a = adapterSeq([{ status: 403, headers: {}, data: null }, { status: 200, headers: {}, data: { ok: 1 } }]);
  const s = new NetworkService({ adapter: a, maxRetries: 2 });
  await throwsKind('403 不重试', () => s.request({ url: '/x', method: 'GET' }), ErrorKind.PERMISSION);
  ok('403 只请求一次', a.calls.length === 1, `calls=${a.calls.length}`);
  const after = await s.request({ url: '/y', method: 'GET' });
  ok('403 之后服务仍可正常请求', after.ok === 1 && a.calls.length === 2);
}

// ---- 4. 超时 vs 取消 ----
{
  const slow = (req) => new Promise((_, rej) => {
    req.signal.addEventListener('abort', () => {
      const e = new Error('aborted'); e.name = 'AbortError'; rej(e);
    });
  });
  const s = new NetworkService({ adapter: slow, timeout: 30, maxRetries: 0 });
  await throwsKind('超时映射为 TIMEOUT', () => s.request({ url: '/slow', method: 'GET' }), ErrorKind.TIMEOUT);
}
{
  const slow = (req) => new Promise((_, rej) => {
    req.signal.addEventListener('abort', () => { const e = new Error('canceled'); e.name = 'AbortError'; rej(e); });
  });
  let reported = 0;
  const s = new NetworkService({ adapter: slow, timeout: 5000, onError: () => reported++ });
  const p = s.request({ url: '/slow', method: 'GET', key: 'page:home' });
  setTimeout(() => s.cancel('page:home'), 20);
  await throwsKind('主动取消映射为 CANCELED', () => p, ErrorKind.CANCELED);
  ok('取消不触发 onError 展示', reported === 0, `reported=${reported}`);
}

// ---- 5. 离线 ----
{
  const s = new NetworkService({ adapter: async () => ({ status: 200, data: 1 }), isOnline: () => false, maxRetries: 0 });
  await throwsKind('离线 → OFFLINE', () => s.request({ url: '/x' }), ErrorKind.OFFLINE);
}

// ---- 6. 缓存新鲜度 ----
{
  const s = new NetworkService({ adapter: async () => ({ status: 200, headers: {}, data: { list: [1, 2] } }) });
  await s.request({ url: '/courses', cacheKey: 'courses' });
  const fresh = s.cache('courses', { maxAgeMs: 60_000 });
  ok('缓存带 fetchedAt 且可判定新鲜', fresh && typeof fresh.fetchedAt === 'number' && fresh.stale === false);
  await new Promise(r => setTimeout(r, 25));
  const stale = s.cache('courses', { maxAgeMs: 10 });
  ok('超过 maxAge 标记 stale', stale && stale.stale === true && stale.ageMs >= 10);
}

// ---- 7. 追踪 ----
{
  const traces = [];
  const a = adapterSeq([{ status: 503, headers: {}, data: 0 }, { status: 200, headers: {}, data: 'ok' }]);
  const s = new NetworkService({ adapter: a, maxRetries: 1, onTrace: (t) => traces.push(t) });
  await s.request({ url: '/t', method: 'GET' });
  ok('每次尝试都有 traceId/耗时/adapter', traces.length === 2 && traces[0].traceId && typeof traces[0].ms === 'number');
  ok('重试尝试带 retrying 标记', traces[0].retrying === true && traces[1].ok === true);
}

console.log(results.join('\n'));
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
