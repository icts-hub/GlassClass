(function(){
"use strict";
window.GC = window.GC || {};

/* ===== network-service.js ===== */
(function(){
/**
 * NetworkService —— 统一网络语义层（本项目自有实现，不依赖任何第三方 App 代码）
 *
 * 设计目标（对应 TRONCLASS_网络优化方案.md 第 3 节）：
 *  1. 错误必须被分类，而不是被降级成 { data: null }
 *  2. 只有可安全重放的请求才自动重试（GET/HEAD，或显式声明 idempotent）
 *  3. 超时、取消、重试三者互不干扰
 *  4. 缓存必须带 fetchedAt / stale 标记，UI 不允许把旧数据当新数据
 *  5. 每个请求有 traceId，日志可关联但不含凭据
 */

const ErrorKind = Object.freeze({
  OFFLINE: 'offline',
  TIMEOUT: 'timeout',
  DNS: 'dns',
  TLS: 'tls',
  CONNECTION: 'connection',
  AUTH: 'auth',            // 401
  PERMISSION: 'permission',// 403
  NOT_FOUND: 'not_found',  // 404
  SERVER: 'server',        // 5xx
  MAINTENANCE: 'maintenance', // 503 + 维护标识
  BUSINESS: 'business',    // 业务校验失败（2xx 但 error_code）
  CANCELED: 'canceled',
  UNKNOWN: 'unknown'
});

class NetworkError extends Error {
  constructor(kind, message, opts = {}) {
    super(message);
    this.name = 'NetworkError';
    this.kind = kind;
    this.status = opts.status ?? null;
    this.code = opts.code ?? null;
    this.traceId = opts.traceId ?? null;
    this.url = opts.url ?? null;
    this.method = opts.method ?? null;
    this.retryable = opts.retryable ?? false;
    this.cause = opts.cause ?? null;
  }
  toJSON() {
    return { kind: this.kind, status: this.status, code: this.code,
      traceId: this.traceId, method: this.method, url: this.url, retryable: this.retryable };
  }
}

const SAFE_RETRY_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** 把底层异常（fetch/XHR/原生桥）归一成 NetworkError */
function classify(raw, ctx = {}) {
  const { status, url, method, traceId } = ctx;
  const code = raw?.code || raw?.name || '';
  const msg = raw?.message || String(raw || '');

  // 1) 主动取消：绝不当成网络故障
  if (code === 'AbortError' || code === 'CANCELED' || raw?.canceled) {
    return new NetworkError(ErrorKind.CANCELED, 'request canceled',
      { url, method, traceId, cause: raw, retryable: false });
  }
  // 2) 超时
  if (code === 'ETIMEDOUT' || code === 'ECONNABORTED' || /timeout/i.test(msg)) {
    return new NetworkError(ErrorKind.TIMEOUT, msg, { url, method, traceId, cause: raw, retryable: true });
  }
  // 3) 离线（由上层注入 navigator.onLine，测试可注入）
  if (code === 'OFFLINE' || raw?.offline) {
    return new NetworkError(ErrorKind.OFFLINE, msg, { url, method, traceId, cause: raw, retryable: true });
  }
  // 4) DNS / TLS / 连接
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') {
    return new NetworkError(ErrorKind.DNS, msg, { url, method, traceId, cause: raw, retryable: true });
  }
  if (/CERT|SSL|TLS/i.test(code) || /certificate|ssl/i.test(msg)) {
    return new NetworkError(ErrorKind.TLS, msg, { url, method, traceId, cause: raw, retryable: false });
  }
  if (code === 'ECONNRESET' || code === 'ECONNREFUSED' || code === 'ERR_NETWORK') {
    return new NetworkError(ErrorKind.CONNECTION, msg, { url, method, traceId, cause: raw, retryable: true });
  }
  // 5) HTTP 状态
  if (typeof status === 'number' && status > 0) {
    if (status === 401) return new NetworkError(ErrorKind.AUTH, msg, { status, url, method, traceId, cause: raw, retryable: false });
    if (status === 403) return new NetworkError(ErrorKind.PERMISSION, msg, { status, url, method, traceId, cause: raw, retryable: false });
    if (status === 404) return new NetworkError(ErrorKind.NOT_FOUND, msg, { status, url, method, traceId, cause: raw, retryable: false });
    if (status === 503) return new NetworkError(ErrorKind.MAINTENANCE, msg, { status, url, method, traceId, cause: raw, retryable: true });
    if (status >= 500) return new NetworkError(ErrorKind.SERVER, msg, { status, url, method, traceId, cause: raw, retryable: true });
    if (status >= 400) return new NetworkError(ErrorKind.BUSINESS, msg, { status, url, method, traceId, cause: raw, retryable: false });
  }
  return new NetworkError(ErrorKind.UNKNOWN, msg, { url, method, traceId, cause: raw, retryable: false });
}

/** 指数退避 + 全抖动；服务器给出 Retry-After 时优先采用 */
function backoffDelay(attempt, { base = 400, cap = 8000, retryAfterMs = null, random = Math.random } = {}) {
  if (Number.isFinite(retryAfterMs) && retryAfterMs >= 0) return Math.min(retryAfterMs, cap);
  const exp = Math.min(cap, base * 2 ** attempt);
  return Math.round(exp * (0.5 + 0.5 * random()));
}

let seq = 0;
function newTraceId() {
  seq = (seq + 1) % 100000;
  const rnd = Math.random().toString(16).slice(2, 8);
  return `t${Date.now().toString(36)}-${seq.toString(36)}-${rnd}`;
}

class NetworkService {
  /**
   * @param {object} o
   * @param {(req)=>Promise<{status:number,headers:object,data:any}>} o.adapter 底层传输（fetch / XHR / 原生桥）
   * @param {number} [o.timeout=15000]
   * @param {number} [o.maxRetries=2]
   * @param {()=>boolean} [o.isOnline]
   * @param {(e:NetworkError)=>void} [o.onError] 只用于观测，不负责展示
   * @param {(entry:object)=>void} [o.onTrace]
   */
  constructor({ adapter, timeout = 15000, maxRetries = 2, isOnline = () => true, onError, onTrace } = {}) {
    if (typeof adapter !== 'function') throw new TypeError('adapter is required');
    this.adapter = adapter;
    this.timeout = timeout;
    this.maxRetries = maxRetries;
    this.isOnline = isOnline;
    this.onError = onError;
    this.onTrace = onTrace;
    this._controllers = new Map(); // key -> AbortController
    this._cache = new Map();       // key -> { data, fetchedAt }
  }

  cancel(key, reason = 'canceled') {
    const c = this._controllers.get(key);
    if (c) { c.abort(reason); this._controllers.delete(key); return true; }
    return false;
  }
  cancelAll(reason = 'page-leave') {
    for (const [, c] of this._controllers) c.abort(reason);
    this._controllers.clear();
  }

  _trace(entry) { if (this.onTrace) this.onTrace(entry); }

  async request({
    url, method = 'GET', headers = {}, body = null,
    key = null, cacheKey = null, timeout = this.timeout,
    retries = this.maxRetries, idempotent = null,
    parse = (d) => d
  }) {
    const m = method.toUpperCase();
    const replayable = idempotent === null ? SAFE_RETRY_METHODS.has(m) : !!idempotent;
    const traceId = newTraceId();
    const started = Date.now();
    const ctrl = new AbortController();
    const ctlKey = key || cacheKey || url;
    this._controllers.set(ctlKey, ctrl);

    let attempt = 0;
    let lastErr = null;
    try {
      while (attempt <= retries) {
        const t0 = Date.now();
        try {
          if (!this.isOnline()) {
            throw Object.assign(new Error('offline'), { code: 'OFFLINE', offline: true });
          }
          const timer = setTimeout(() => ctrl.abort('timeout'), timeout);
          let res;
          try {
            res = await this.adapter({ url, method: m, headers, body, signal: ctrl.signal });
          } finally { clearTimeout(timer); }

          if (res && res.status >= 400) {
            const err = classify({ message: `HTTP ${res.status}` },
              { status: res.status, url, method: m, traceId });
            err.retryAfterMs = Number(res.headers?.['retry-after']) * 1000 || null;
            throw err;
          }
          const data = parse(res?.data);
          this._trace({ traceId, url, method: m, ms: Date.now() - t0, attempt, ok: true, adapter: res?.adapter ?? 'unknown' });
          if (cacheKey) this._cache.set(cacheKey, { data, fetchedAt: Date.now() });
          return data;
        } catch (raw) {
          let err = raw instanceof NetworkError ? raw
            : classify(raw, { url, method: m, traceId });
          // 同一个 AbortController：超时要映射成 TIMEOUT，用户取消才是 CANCELED
          if (err.kind === ErrorKind.CANCELED && ctrl.signal.aborted && ctrl.signal.reason === 'timeout') {
            err = new NetworkError(ErrorKind.TIMEOUT, 'request timeout',
              { url, method: m, traceId, retryable: true, cause: raw });
          }
          lastErr = err;
          const willRetry = err.retryable && replayable && attempt < retries && !ctrl.signal.aborted;
          this._trace({ traceId, url, method: m, ms: Date.now() - t0, attempt, ok: false,
            kind: err.kind, status: err.status, retrying: willRetry });
          if (!willRetry) break;
          await new Promise(r => setTimeout(r, backoffDelay(attempt, { retryAfterMs: err.retryAfterMs })));
          attempt++;
        }
      }
      if (lastErr && lastErr.kind === ErrorKind.CANCELED) throw lastErr;
      if (this.onError) this.onError(lastErr);
      throw lastErr;
    } finally {
      if (this._controllers.get(ctlKey) === ctrl) this._controllers.delete(ctlKey);
      if (lastErr) lastErr.elapsedMs = Date.now() - started;
    }
  }

  /** 读取缓存，并显式携带新鲜度，避免 UI 把旧数据当新数据 */
  cache(cacheKey, { maxAgeMs = 0 } = {}) {
    const e = this._cache.get(cacheKey);
    if (!e) return null;
    const ageMs = Date.now() - e.fetchedAt;
    return { data: e.data, fetchedAt: e.fetchedAt, ageMs, stale: maxAgeMs > 0 ? ageMs > maxAgeMs : false };
  }
  clearCache(cacheKey) { cacheKey ? this._cache.delete(cacheKey) : this._cache.clear(); }
}

Object.assign(window.GC, {NetworkService: typeof NetworkService !== 'undefined' ? NetworkService : undefined, NetworkError: typeof NetworkError !== 'undefined' ? NetworkError : undefined, ErrorKind: typeof ErrorKind !== 'undefined' ? ErrorKind : undefined, classify: typeof classify !== 'undefined' ? classify : undefined, backoffDelay: typeof backoffDelay !== 'undefined' ? backoffDelay : undefined});
})();

/* ===== contracts.js ===== */
(function(){
/**
 * 契约层：把「路径 + 响应字段」固化成可测试的解析器。
 *
 * 证据来源（三方交叉）：
 *  [APK]  当前 2.16.0 的 assets/public/js（路径字面量 + 字段选择串）
 *  [LIB]  公开实现 tronclass-api@4.1.0（MIT，dist/api/*.js）
 *  [DOC]  TRONCLASS_API_接口清单.md / apinames.js
 *
 * 只做解析与结构校验，不发请求；不猜请求体；不涉及认证。
 */

/** 已交叉确认的只读端点。source 标记每条证据的来源组合。 */
const CONTRACTS = {
  courses: {
    // APK: /api/course（命名字面量 course）；LIB: /api/my-courses
    paths: { apk: '/api/course', lib: '/api/my-courses' },
    evidence: 'APK:LIB',
    method: 'GET',
    note: '两边路径不同，属于版本/实现差异；以配置注入为准，不写死'
  },
  recentCourses: {
    paths: { apk: '/api/user/recently-visited-courses', lib: '/api/user/recently-visited-courses' },
    evidence: 'APK:LIB',
    method: 'GET',
    note: '两侧完全一致'
  },
  courseDetail: {
    paths: { apk: '/api/course', lib: '/api/courses/{courseId}' },
    evidence: 'APK:LIB',
    method: 'GET'
  },
  courseModules: {
    paths: { lib: '/api/courses/{courseId}/modules' },
    evidence: 'LIB',
    method: 'GET'
  },
  activities: {
    // LIB 用 /homework-activities 且明确带 ?page=&page_size=
    paths: { apk: '/api/courses/{courseId}/activities', lib: '/api/courses/{courseId}/homework-activities' },
    evidence: 'APK:LIB',
    method: 'GET',
    pagination: { page: 'page', pageSize: 'page_size' },
    note: 'LIB 证实分页参数名为 page/page_size；APK 侧未见同名参数'
  },
  activityDetail: {
    paths: { apk: '/api/activities/{activityId}', lib: '/api/courses/{courseId}/homework-activities/{activityId}' },
    evidence: 'APK:LIB',
    method: 'GET'
  },
  submissions: {
    paths: {
      apk: '/api/courses/activities/{activityId}/submissions',
      lib: '/api/courses/{courseId}/homework-activities/{activityId}/submissions'
    },
    evidence: 'APK:LIB',
    method: 'GET',
    note: '两侧都只有「读取提交列表」的证据；写入方法仍未发现'
  },
  todos: {
    paths: { apk: '/api/todos', lib: '/api/todos' },
    evidence: 'APK:LIB',
    method: 'GET'
  },
  materials: {
    paths: { lib: '/api/courses/{courseId}/activities?sub_course_id=0' },
    evidence: 'LIB',
    method: 'GET',
    query: { sub_course_id: '0' }
  }
};

/** 课程必选字段（来自 APK 的字段选择串，缩到解析器需要的最小集合） */
const COURSE_REQUIRED = ['id', 'name'];
const COURSE_OPTIONAL = [
  'display_name', 'course_code', 'access', 'is_started', 'is_closed',
  'academic_year', 'semester', 'credit', 'course_type', 'cover'
];

function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function arr(v) { return Array.isArray(v) ? v : (v == null ? [] : [v]); }

/** 从课程对象取出稳定模型；缺必选字段时抛错，不静默填假值 */
function parseCourse(raw) {
  if (!isObj(raw)) throw new Error('parseCourse: not an object');
  const id = raw.id ?? raw.course_id ?? raw.courseId;
  const name = raw.name ?? raw.display_name;
  if (id == null || name == null) {
    throw new Error('parseCourse: missing required field(s) ' +
      (id == null ? 'id ' : '') + (name == null ? 'name' : ''));
  }
  const out = {
    id: String(id),
    name: String(name),
    code: raw.course_code ?? null,
    started: raw.is_started ?? null,
    closed: raw.is_closed ?? null,
    academicYear: raw.academic_year ?? null,
    semester: raw.semester ?? null,
    credit: raw.credit ?? null,
    courseType: raw.course_type ?? null,
    cover: raw.cover ?? null,
    // 嵌套关系：只取有证据的键，缺失就保持空数组，不造数据
    instructors: arr(raw.instructors).map(i => ({ id: i?.id ?? null, name: i?.name ?? null })),
    department: isObj(raw.department) ? { id: raw.department.id ?? null, name: raw.department.name ?? null } : null,
    modules: arr(raw.modules).map(m => ({
      id: m?.id ?? null, name: m?.name ?? null,
      syllabuses: arr(m?.syllabuses).map(s => ({ id: s?.id ?? null, summary: s?.summary ?? null }))
    }))
  };
  return out;
}

/** 活动/作业：两边字段名不一致，做兼容读取 */
function parseActivity(raw) {
  if (!isObj(raw)) throw new Error('parseActivity: not an object');
  const id = raw.id ?? raw.activity_id ?? raw.activityId;
  if (id == null) throw new Error('parseActivity: missing required field id');
  return {
    id: String(id),
    title: raw.title ?? raw.name ?? null,
    type: raw.type ?? raw.activity_type ?? raw.activityType ?? null,
    dueAt: raw.end_time ?? raw.due_at ?? raw.dueAt ?? raw.deadline ?? null,
    startAt: raw.start_time ?? raw.startAt ?? null,
    submitted: raw.submitted ?? raw.is_submitted ?? null,
    status: raw.status ?? null,
    courseId: raw.course_id ?? raw.courseId ?? null
  };
}

/** 待办：不假设统一结构，兼容 todos 数组或包裹对象 */
function parseTodos(payload) {
  const list = Array.isArray(payload) ? payload
    : (isObj(payload) ? (payload.todos ?? payload.items ?? payload.data ?? []) : []);
  return arr(list).filter(isObj).map(t => ({
    id: t.id ?? t.todo_id ?? null,
    title: t.title ?? t.name ?? null,
    dueAt: t.due_at ?? t.dueAt ?? t.end_time ?? null,
    courseId: t.course_id ?? t.courseId ?? null,
    activityId: t.activity_id ?? t.activityId ?? null,
    done: t.done ?? t.completed ?? null
  }));
}

/** 分页：LIB 证实 page/page_size；不同后端可能返回不同包裹 */
function parsePaged(payload, parser) {
  const items = Array.isArray(payload) ? payload
    : arr(payload?.items ?? payload?.data ?? payload?.list ?? []);
  const total = payload?.total ?? payload?.count ?? null;
  return {
    items: items.map(parser),
    total: typeof total === 'number' ? total : null,
    hasMore: typeof payload?.has_more === 'boolean' ? payload.has_more : null
  };
}

Object.assign(window.GC, {CONTRACTS: typeof CONTRACTS !== 'undefined' ? CONTRACTS : undefined, parseCourse: typeof parseCourse !== 'undefined' ? parseCourse : undefined, parseActivity: typeof parseActivity !== 'undefined' ? parseActivity : undefined, parseTodos: typeof parseTodos !== 'undefined' ? parseTodos : undefined, parsePaged: typeof parsePaged !== 'undefined' ? parsePaged : undefined});
})();

/* ===== providers.js ===== */
(function(){
/**
 * Provider 层：把「数据从哪来」与 UI 解耦。
 *
 * 设计约束（对应个人自用 + 只读优先的要求）：
 *  1. 不内置任何学校的 baseUrl、端点或凭据；全部由外部 config 注入
 *  2. 只实现只读方法；写操作（提交作业等）显式抛 WRITE_DISABLED，绝不猜测执行
 *  3. 每条记录带 source 标记，UI 必须能区分 local-demo 与 authorized-http
 *  4. 失败沿用 NetworkService 的错误语义，不做降级成空数据
 */
const { NetworkService, ErrorKind, NetworkError } = window.GC;

const SOURCE = Object.freeze({ DEMO: 'local-demo', HTTP: 'authorized-http' });

class ProviderError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.name = 'ProviderError';
    this.code = code;
    Object.assign(this, extra);
  }
}

/** 只读能力集合：允许的端点键与对应方法。写操作不在其中。 */
const READ_ONLY_ENDPOINTS = Object.freeze({
  profile: { path: '/api/profile', method: 'GET' },
  recentCourses: { path: '/api/user/recently-visited-courses', method: 'GET' },
  course: { path: '/api/course', method: 'GET' },
  courseActivities: { path: '/api/courses/{id}/activities', method: 'GET' },
  activity: { path: '/api/activities/{id}', method: 'GET' },
  todos: { path: '/api/todos', method: 'GET' }
});

const DEMO = {
  profile: { id: 'demo', name: '本地示例用户', source: SOURCE.DEMO },
  courses: [
    { id: 'demo-1', code: '25XK1702.18', name: '机械设计', dept: '机械工程与智能装备学院', source: SOURCE.DEMO },
    { id: 'demo-2', code: '25ZY1419.01', name: '有限元分析及应用', dept: '机械工程与智能装备学院', source: SOURCE.DEMO }
  ],
  activities: [
    { id: 'demo-a1', title: '作业 3：齿轮传动计算', dueAt: '2026-10-26T23:59:00+08:00', source: SOURCE.DEMO },
    { id: 'demo-a2', title: '课程讨论：有限元网格划分', dueAt: null, source: SOURCE.DEMO }
  ],
  todos: [{ id: 'demo-t1', title: '提交作业 3', due: '今天 23:59', source: SOURCE.DEMO }]
};

/** 本地演示实现：永不发起网络请求，所有数据带 local-demo 标记 */
function createDemoProvider() {
  const tag = (v) => (Array.isArray(v) ? v.map(x => ({ ...x })) : { ...v });
  return {
    source: SOURCE.DEMO,
    async getProfile() { return tag(DEMO.profile); },
    async listCourses() { return tag(DEMO.courses); },
    async listActivities() { return tag(DEMO.activities); },
    async listTodos() { return tag(DEMO.todos); },
    async getCourse(id) {
      const c = DEMO.courses.find(x => x.id === id);
      if (!c) throw new ProviderError('NOT_FOUND', 'course not found: ' + id);
      return tag(c);
    },
    async submitActivity() {
      throw new ProviderError('WRITE_DISABLED',
        '本地演示 Provider 不支持写入；提交必须在授权后端完成并确认服务端状态');
    }
  };
}

/**
 * 授权后端实现：端点与 baseUrl 由调用方注入（个人自用配置），代码本身不含任何学校地址。
 * @param {object} o
 * @param {string} o.baseUrl        例如 https://<your-school-host>
 * @param {()=>string|null} o.sessionId 返回当前会话（来自你自己的登录），不得硬编码
 * @param {object} [o.endpoints]    覆盖/补充 READ_ONLY_ENDPOINTS
 * @param {Function} [o.adapter]    底层传输，默认 fetch
 */
function createHttpProvider({ baseUrl, sessionId, endpoints = {}, adapter } = {}) {
  if (!baseUrl) throw new ProviderError('CONFIG_MISSING', 'baseUrl is required');
  if (typeof sessionId !== 'function') throw new ProviderError('CONFIG_MISSING', 'sessionId() is required');

  const table = { ...READ_ONLY_ENDPOINTS, ...endpoints };
  const fetchAdapter = adapter || (async ({ url, method, headers, signal }) => {
    const res = await fetch(url, { method, headers, signal });
    const text = await res.text();
    let data = text;
    try { data = text ? JSON.parse(text) : null; } catch { /* 保留原文 */ }
    return { status: res.status, headers: Object.fromEntries(res.headers), data, adapter: 'fetch' };
  });

  const net = new NetworkService({ adapter: fetchAdapter, timeout: 15000, maxRetries: 2 });

  function call(key, params = {}, query = {}) {
    const ep = table[key];
    if (!ep) throw new ProviderError('ENDPOINT_UNKNOWN', 'endpoint not configured: ' + key);
    if (ep.method !== 'GET') throw new ProviderError('WRITE_DISABLED', 'only GET endpoints are enabled');
    const sid = sessionId();
    if (!sid) throw new ProviderError('NOT_AUTHENTICATED', 'no session; sign in first');
    const path = ep.path.replace(/\{(\w+)\}/g, (_, k) => encodeURIComponent(params[k] ?? ''));
    const qs = Object.entries(query).filter(([, v]) => v != null)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
    const url = baseUrl.replace(/\/+$/, '') + path + (qs ? '?' + qs : '');
    return net.request({ url, method: 'GET', headers: { 'x-session-id': sid }, key });
  }

  const withSource = (rows) => (Array.isArray(rows) ? rows : [rows]).map(r =>
    (r && typeof r === 'object') ? { ...r, source: SOURCE.HTTP } : { value: r, source: SOURCE.HTTP });

  return {
    source: SOURCE.HTTP,
    async getProfile() { return withSource(await call('profile'))[0]; },
    async listCourses() { const d = await call('course'); return withSource(d?.courses ?? d ?? []); },
    async listActivities(courseId) {
      const d = await call('courseActivities', { id: courseId });
      return withSource(d?.activities ?? d ?? []);
    },
    async getCourse(id) { return withSource(await call('course', {}, { id }))[0]; },
    async listTodos() { const d = await call('todos'); return withSource(d?.todos ?? d ?? []); },
    async submitActivity() {
      throw new ProviderError('WRITE_DISABLED',
        '写入未实现：提交路径、请求体与幂等语义尚未验证，禁止猜测执行');
    },
    /** 供调用方做诊断，不对外暴露凭据 */
    describe() {
      return { source: SOURCE.HTTP, baseUrl, endpoints: Object.keys(table), readOnly: true };
    }
  };
}

/** 工厂：显式选择来源，避免 UI 误用 mock 冒充真实数据 */
function createProvider(config = {}) {
  if (config.mode === 'http') return createHttpProvider(config);
  if (config.mode === 'demo' || !config.mode) return createDemoProvider();
  throw new ProviderError('CONFIG_INVALID', 'unknown provider mode: ' + config.mode);
}



/* ============================================================================
 * Native provider: bridges to window.TronclassNative (Android Java bridge).
 * The Java side returns JSON *strings*; every failure is `{ok:false,error,...}`.
 * Nothing here fabricates data: missing bridge => explicit unavailable state.
 * ========================================================================== */
const NATIVE_SOURCE = Object.freeze({
  VERIFIED: 'remote-verified',
  ERROR: 'remote-error',
  UNAUTH: 'remote-unauthenticated',
  UNAVAILABLE: 'remote-unverified'
});

function createNativeProvider({ native, baseUrl: initialBaseUrl } = {}) {
  let baseUrl = initialBaseUrl || null;
  /* 真实 Java Bridge（TronclassClient.java）的方法名是 authState()；
   * 部分旧壳与测试替身暴露 getAuthState()。这里做一次显式适配：
   * 优先真实契约 authState()，缺失时才回退 getAuthState()，不做静默吞掉。 */
  const authMethod = native
    ? (typeof native.authState === 'function' ? 'authState'
      : typeof native.getAuthState === 'function' ? 'getAuthState' : null)
    : null;
  const available = !!(native && (authMethod ||
    ['login','logout','getCourses','getTodos','getProfile','setBaseUrl'].some(m => typeof native[m] === 'function')));

  function parseBridgeResult(name, raw) {
    if (raw === null || raw === undefined || raw === '') throw new ProviderError('NATIVE_EMPTY', name + ' returned nothing');
    let obj = raw;
    if (typeof raw === 'string') {
      try { obj = JSON.parse(raw); }
      catch (e) { throw new ProviderError('NATIVE_BAD_JSON', name + ' returned non-JSON'); }
    }
    if (obj && obj.ok === false) {
      const code = String(obj.error || 'error').toUpperCase();
      const kind = (code === 'UNAUTHENTICATED' || code === 'LOGIN_REJECTED') ? 'UNAUTH' : 'ERR';
      throw new ProviderError(kind === 'UNAUTH' ? 'REMOTE_UNAUTHENTICATED' : 'REMOTE_' + code,
        obj.message || obj.error || 'remote error', { remoteCode: obj.error || null });
    }
    return obj;
  }

  function bridge(name, ...args) {
    if (!available) throw new ProviderError('NATIVE_UNAVAILABLE', 'native bridge unavailable (browser preview)');
    if (typeof native[name] !== 'function') throw new ProviderError('NATIVE_MISSING_METHOD', 'bridge has no ' + name);
    let raw;
    try { raw = native[name](...args); }
    catch (e) { throw new ProviderError('NATIVE_THROW', 'bridge threw: ' + ((e && e.message) || e)); }
    return parseBridgeResult(name, raw);
  }

  let asyncSeq = 0;
  function bridgeAsync(name, ...args) {
    if (!available) return Promise.reject(new ProviderError('NATIVE_UNAVAILABLE', 'native bridge unavailable (browser preview)'));
    if (typeof native[name] !== 'function') return Promise.reject(new ProviderError('NATIVE_MISSING_METHOD', 'bridge has no ' + name));
    const host = (typeof window !== 'undefined' && window.GlassClassHost) ? window.GlassClassHost : null;
    if (host && typeof host.callTronclassAsync === 'function') {
      if (!window.__GC_NATIVE_PENDING__) window.__GC_NATIVE_PENDING__ = Object.create(null);
      if (!window.__GC_NATIVE_CB__) {
        window.__GC_NATIVE_CB__ = function (id, raw) {
          const entry = window.__GC_NATIVE_PENDING__ && window.__GC_NATIVE_PENDING__[id];
          if (!entry) return;
          delete window.__GC_NATIVE_PENDING__[id];
          try { entry.resolve(parseBridgeResult(entry.name, raw)); }
          catch (err) { entry.reject(err); }
        };
      }
      const reqId = 'r' + (++asyncSeq) + '_' + Date.now();
      return new Promise((resolve, reject) => {
        window.__GC_NATIVE_PENDING__[reqId] = { name, resolve, reject };
        try { host.callTronclassAsync(reqId, name, JSON.stringify(args)); }
        catch (e) {
          delete window.__GC_NATIVE_PENDING__[reqId];
          reject(new ProviderError('NATIVE_THROW', 'async bridge threw: ' + ((e && e.message) || e)));
        }
      });
    }
    try { return Promise.resolve(bridge(name, ...args)); }
    catch (e) { return Promise.reject(e); }
  }

  function ensureBase() {
    if (baseUrl) bridge('setBaseUrl', baseUrl);
    return bridge('getBaseUrl');
  }

  const pick = (...v) => v.find(x => x !== undefined && x !== null && x !== '') ?? null;
  /* CHD/TronClass 的 semester、academic_year、instructors[0] 是对象，不能直接塞进字符串。 */
  const text = (v) => {
    if (v === undefined || v === null) return null;
    if (typeof v === 'object') return pick(v.name, v.display_name, v.title, v.code);
    const s = String(v);
    return s === '' ? null : s;
  };

  function toCourse(raw, i) {
    if (!raw || typeof raw !== 'object') return null;
    const id = pick(raw.id, raw.course_id, raw.courseId);
    const name = pick(raw.name, raw.display_name, raw.title, raw.course_name);
    if (id === null && name === null) return null;
    return {
      id: String(id ?? ('remote-' + i)),
      name: String(name ?? '(未命名课程)'),
      code: text(pick(raw.course_code, raw.code)),
      term: text(raw.semester) || text(raw.academic_year),
      instructor: Array.isArray(raw.instructors) && raw.instructors[0] ? text(raw.instructors[0]) : null,
      source: NATIVE_SOURCE.VERIFIED
    };
  }

  function toTodo(raw, i) {
    if (!raw || typeof raw !== 'object') return null;
    const id = pick(raw.id, raw.todo_id);
    const title = pick(raw.title, raw.name, raw.content);
    if (id === null && title === null) return null;
    return {
      id: String(id ?? ('todo-' + i)),
      title: String(title ?? '(无标题)'),
      dueAt: pick(raw.due_at, raw.dueAt, raw.end_time),
      endAt: pick(raw.end_time, raw.endTime, raw.due_at, raw.dueAt),
      courseId: pick(raw.course_id, raw.courseId),
      courseName: text(pick(raw.course_name, raw.courseName)),
      type: pick(raw.type, raw.activity_type, raw.activityType),
      done: raw.done === true || raw.completed === true,
      source: NATIVE_SOURCE.VERIFIED
    };
  }

  /** 数字码统一成 4 位字符串：numeric 26 → "0026"，字符串原样保留前导零。 */
  function rollcallCode(value) {
    if (value === null || value === undefined) return null;
    const raw = String(value).trim();
    if (!raw) return null;
    return /^\d{1,4}$/.test(raw) ? raw.padStart(4, '0') : raw;
  }

  /** 判定签到类型：部分部署只给 is_number / is_radar 布尔，没有 type 字段。 */
  function rollcallType(raw) {
    const declared = String(pick(raw.type, raw.rollcall_type, raw.rollcallType) || '').toLowerCase();
    if (declared) return declared;
    if (raw.is_number === true || raw.isNumber === true) return 'number';
    if (raw.is_radar === true || raw.isRadar === true) return 'radar';
    if (raw.is_qrcode === true || raw.is_qr === true) return 'qrcode';
    return '';
  }

  function toRollcall(raw, i) {
    if (!raw || typeof raw !== 'object') return null;
    const id = pick(raw.id, raw.rollcall_id, raw.rollcallId);
    if (id === null) return null;
    return {
      id: String(id),
      title: text(pick(raw.title, raw.course_name, raw.course_title, raw.name)) || '课堂签到',
      type: rollcallType(raw),
      course: text(pick(raw.course_name, raw.course_title, raw.courseName)),
      courseId: pick(raw.course_id, raw.courseId),
      numberCode: rollcallCode(pick(raw.numberCode, raw.number_code)),
      endAt: pick(raw.end_time, raw.endTime),
      status: pick(raw.status, raw.student_status, raw.rollcall_status),
      source: NATIVE_SOURCE.VERIFIED
    };
  }

  function normalize(list, fn) {
    if (!Array.isArray(list)) return { rows: [], skipped: 0 };
    const rows = []; let skipped = 0;
    list.forEach((r, i) => { const x = fn(r, i); x ? rows.push(x) : skipped++; });
    return { rows, skipped };
  }

  return {
    source: available ? NATIVE_SOURCE.VERIFIED : NATIVE_SOURCE.UNAVAILABLE,
    available,
    async getAuthState() {
      if (!available) return { state: 'unavailable' };
      if (!authMethod) return { state: 'unavailable', error: 'NATIVE_MISSING_METHOD' };
      try { return await bridgeAsync(authMethod); }
      catch (e) { return { state: 'unknown', error: e.code || 'auth_state_failed' }; }
    },
    /**
     * 设置学校入口。Java 契约为同步 JSON 字符串：
     *   成功 {"ok":true,"baseUrl":"..."}；失败 {"ok":false,"error":"invalid_url"}。
     * {ok:false} 由 bridge() 转成异常，调用方必须显式处理，不得静默忽略。
     */
    async setBaseUrl(url) {
      const target = String(url == null ? '' : url).trim();
      if (!/^https?:\/\/\S+/i.test(target)) {
        throw new ProviderError('INVALID_BASE_URL', '学校入口必须是 http(s) 地址');
      }
      const obj = bridge('setBaseUrl', target);
      const applied = pick(obj && obj.baseUrl, obj && obj.url) || target;
      baseUrl = String(applied);
      return baseUrl;
    },
    async login({ loginUrl, username, password } = {}) {
      ensureBase();
      if (!username || !password) throw new ProviderError('MISSING_INPUT', 'username/password required');
      return bridgeAsync('login', loginUrl || '', username, password);
    },
    async logout() { return bridgeAsync('logout'); },
    async getProfile() { return bridgeAsync('getProfile'); },
    async getCourses() {
      ensureBase();
      const obj = await bridgeAsync('getCourses');
      const list = obj.courses ?? obj.data ?? obj;
      const { rows, skipped } = normalize(list, toCourse);
      return { rows, skipped, source: NATIVE_SOURCE.VERIFIED };
    },
    async getTodos() {
      ensureBase();
      const obj = await bridgeAsync('getTodos');
      const list = obj.todos ?? obj.data ?? obj;
      const { rows, skipped } = normalize(list, toTodo);
      return { rows, skipped, source: NATIVE_SOURCE.VERIFIED };
    },
    async getRollcalls() {
      ensureBase();
      const obj = await bridgeAsync('getRollcalls');
      const list = Array.isArray(obj) ? obj : (obj.rollcalls ?? obj.data ?? []);
      const { rows, skipped } = normalize(list, toRollcall);
      return { rows, skipped, source: NATIVE_SOURCE.VERIFIED };
    },
    /** 兜底取码：列表未下发 numberCode 时，走签到详情 + 课表接口（只读 GET）。 */
    async getNumberCode(id) {
      ensureBase();
      return bridgeAsync('getNumberCode', String(id));
    },
    /**
     * 通用只读 GET：路径由 Java 侧白名单校验（必须以 /api/ 开头且命中前缀）。
     * 新增页面时不必再改 Java，只要接口落在白名单前缀内。
     */
    async apiGet(path) {
      ensureBase();
      if (!/^\/api\/[A-Za-z0-9_\-/.?=&%]*$/.test(String(path))) {
        throw new ProviderError('INVALID_PATH', '只允许 /api/ 下的只读路径');
      }
      return bridgeAsync('apiGet', String(path));
    },
    /** 只读安全测试：只返回字段结构、掩码和哈希，不返回完整签到码。 */
    async securityProbeRollcalls() {
      ensureBase();
      return bridgeAsync('securityProbeRollcalls');
    },
    /** 数字签到：code 必须是老师给出的 4 位数字。 */
    async answerNumberRollcall(id, code) {
      ensureBase();
      return bridgeAsync('answerNumberRollcall', String(id), String(code));
    },
    /** 二维码签到：token 是二维码里的凭据，字段名由原生层依次尝试。 */
    async answerQrRollcall(id, token) {
      ensureBase();
      return bridgeAsync('answerQrRollcall', String(id), String(token));
    },    /** 自助签到（老师开启自助登记时）。 */
    async answerSelfRegistration(id) {
      ensureBase();
      return bridgeAsync('answerSelfRegistration', String(id));
    },
    /** 雷达/定位签到：提交当前定位坐标。 */
    async answerRadarRollcall(id, lat, lng, accuracy) {
      ensureBase();
      return bridgeAsync('answerRadarRollcall', String(id), Number(lat), Number(lng), Number(accuracy || 18));
    },
    /** 课程码加入课程。 */
    async joinCourseByAccessCode(code) {
      ensureBase();
      return bridgeAsync('joinCourseByAccessCode', String(code || '').trim());
    },
    /** 通知消息标记已读。 */
    async markAlertRead() {
      ensureBase();
      return bridgeAsync('markAlertRead');
    },
    /** 作业提交（支持正文 + 附件 ID 数组）。 */
    async submitHomework(id, comment, uploadIds) {
      ensureBase();
      if (Array.isArray(uploadIds) && uploadIds.length && typeof native.submitHomeworkWithUploads === 'function') {
        return bridgeAsync('submitHomeworkWithUploads', String(id), String(comment == null ? '' : comment), JSON.stringify(uploadIds));
      }
      return bridgeAsync('submitHomework', String(id), String(comment == null ? '' : comment));
    },
    /** 讨论区发帖。 */
    async createTopic(categoryId, title, content) {
      ensureBase();
      return bridgeAsync('createTopic', String(categoryId), String(title || ''), String(content || ''));
    },
    /** 讨论区回复。 */
    async replyTopic(topicId, content) {
      ensureBase();
      return bridgeAsync('replyTopic', String(topicId), String(content || ''));
    },
    /** 讨论区点赞。 */
    async likeTopic(topicId) {
      ensureBase();
      return bridgeAsync('likeTopic', String(topicId));
    },
    /** 课程公告标记已读。 */
    async markBulletinRead(id) {
      ensureBase();
      return bridgeAsync('markBulletinRead', String(id));
    }
  };
}
Object.assign(window.GC, {createProvider: typeof createProvider !== 'undefined' ? createProvider : undefined, createDemoProvider: typeof createDemoProvider !== 'undefined' ? createDemoProvider : undefined, createHttpProvider: typeof createHttpProvider !== 'undefined' ? createHttpProvider : undefined, ProviderError: typeof ProviderError !== 'undefined' ? ProviderError : undefined, SOURCE: typeof SOURCE !== 'undefined' ? SOURCE : undefined, READ_ONLY_ENDPOINTS: typeof READ_ONLY_ENDPOINTS !== 'undefined' ? READ_ONLY_ENDPOINTS : undefined, createNativeProvider: typeof createNativeProvider !== 'undefined' ? createNativeProvider : undefined, NATIVE_SOURCE: typeof NATIVE_SOURCE !== 'undefined' ? NATIVE_SOURCE : undefined});
})();

/* ===== store.js ===== */
(function(){
/**
 * 本地数据层 v1：课程 / 作业 / 待办 / 笔记 / 设置
 * 纯函数式，storage 由外部注入（浏览器用 localStorage，测试用内存），便于测试与迁移。
 */
const SCHEMA_VERSION = 1;
const STORAGE_KEY = 'glassclass.db.v1';
const SOURCE = 'local-demo';

const empty = () => ({
  schema: SCHEMA_VERSION,
  source: SOURCE,
  courses: [],
  assignments: [],
  todos: [],
  notes: [],
  settings: { theme: 'system', wallpaper: 'aurora', blur: 'strong' }
});

function createMemoryStorage() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: k => { m.delete(k); }
  };
}

const uid = (p) => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);

/** 读取并做结构校验；损坏数据不覆盖，返回空库并标记问题 */
function load(storage) {
  const raw = storage.getItem(STORAGE_KEY);
  if (!raw) return { db: empty(), error: null };
  try {
    const parsed = JSON.parse(raw);
    if (!isObj(parsed) || parsed.schema !== SCHEMA_VERSION) {
      return { db: empty(), error: 'schema-mismatch' };
    }
    const db = Object.assign(empty(), parsed);
    for (const k of ['courses', 'assignments', 'todos', 'notes']) if (!Array.isArray(db[k])) db[k] = [];
    db.settings = Object.assign(empty().settings, isObj(parsed.settings) ? parsed.settings : {});
    return { db, error: null };
  } catch (e) {
    return { db: empty(), error: 'parse-error' };
  }
}

function save(storage, db) {
  storage.setItem(STORAGE_KEY, JSON.stringify(db));
  return db;
}

const stamp = () => new Date().toISOString();
const withMeta = (o, prev) => ({ ...prev, ...o, updatedAt: stamp(), createdAt: prev?.createdAt || stamp() });

const collections = {
  courses: { required: ['name'], defaults: { code: '', term: '', instructor: '', note: '' } },
  assignments: { required: ['title'], defaults: { courseId: '', dueAt: '', status: 'todo', note: '' } },
  todos: { required: ['title'], defaults: { courseId: '', priority: 'normal', done: false } },
  notes: { required: ['body'], defaults: { courseId: '', title: '' } }
};

function add(db, kind, input) {
  const spec = collections[kind];
  if (!spec) throw new Error('unknown collection: ' + kind);
  const rec = { ...spec.defaults, ...input };
  for (const f of spec.required) {
    if (rec[f] == null || String(rec[f]).trim() === '') throw new Error(`${kind}.${f} is required`);
  }
  const item = withMeta({ ...rec, id: uid(kind), source: SOURCE }, null);
  db[kind] = [item, ...db[kind]];
  return item;
}

function update(db, kind, id, patch) {
  const i = db[kind].findIndex(x => x.id === id);
  if (i < 0) throw new Error('not found: ' + id);
  db[kind][i] = withMeta(patch, db[kind][i]);
  return db[kind][i];
}

function remove(db, kind, id) {
  const before = db[kind].length;
  db[kind] = db[kind].filter(x => x.id !== id);
  if (db[kind].length === before) throw new Error('not found: ' + id);
  return true;
}

/** 导出：带 schema 与导出时间，可回导 */
function exportJSON(db) {
  return JSON.stringify({ schema: SCHEMA_VERSION, exportedAt: stamp(), source: db.source, data: db }, null, 2);
}

/** 导入：先校验后合并，失败时原库不变 */
function importJSON(db, text) {
  let payload;
  try { payload = JSON.parse(text); } catch { throw new Error('invalid-json'); }
  if (!isObj(payload) || !isObj(payload.data)) throw new Error('invalid-shape');
  if (payload.schema !== SCHEMA_VERSION) throw new Error('unsupported-schema:' + payload.schema);
  const incoming = payload.data;
  const next = { ...db };
  let added = 0;
  for (const kind of ['courses', 'assignments', 'todos', 'notes']) {
    const rows = Array.isArray(incoming[kind]) ? incoming[kind].filter(isObj) : [];
    const have = new Set(next[kind].map(x => x.id));
    const fresh = rows.filter(r => r.id && !have.has(r.id)).map(r => ({ ...r, source: SOURCE }));
    next[kind] = [...fresh, ...next[kind]];
    added += fresh.length;
  }
  if (isObj(incoming.settings)) next.settings = { ...next.settings, ...incoming.settings };
  return { db: next, added };
}

function wipe(storage) {
  storage.removeItem(STORAGE_KEY);
  return empty();
}

Object.assign(window.GC, {SCHEMA_VERSION: typeof SCHEMA_VERSION !== 'undefined' ? SCHEMA_VERSION : undefined, STORAGE_KEY: typeof STORAGE_KEY !== 'undefined' ? STORAGE_KEY : undefined, load: typeof load !== 'undefined' ? load : undefined, save: typeof save !== 'undefined' ? save : undefined, add: typeof add !== 'undefined' ? add : undefined, update: typeof update !== 'undefined' ? update : undefined, remove: typeof remove !== 'undefined' ? remove : undefined, exportJSON: typeof exportJSON !== 'undefined' ? exportJSON : undefined, importJSON: typeof importJSON !== 'undefined' ? importJSON : undefined, wipe: typeof wipe !== 'undefined' ? wipe : undefined, createMemoryStorage: typeof createMemoryStorage !== 'undefined' ? createMemoryStorage : undefined, collections: typeof collections !== 'undefined' ? collections : undefined});
})();

window.GC.store = { load: window.GC.load, save: window.GC.save, add: window.GC.add, update: window.GC.update, remove: window.GC.remove, exportJSON: window.GC.exportJSON, importJSON: window.GC.importJSON, wipe: window.GC.wipe, SCHEMA_VERSION: window.GC.SCHEMA_VERSION };
})();
