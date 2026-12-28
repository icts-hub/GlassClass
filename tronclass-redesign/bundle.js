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
/* === GC_MODULES_START === */
/* ===== modules/crypto-backup.js ===== */
/* GlassClass Module: AES-256-GCM PBKDF2 Encrypted Backup Envelope */
(function (GC) {
  'use strict';

  var MAGIC = 'GLASSCLASS_ENC_V1';
  var ITERATIONS = 120000;

  function getSubtle() {
    var c = (typeof globalThis !== 'undefined' && globalThis.crypto) || (typeof window !== 'undefined' && window.crypto);
    return (c && c.subtle) ? { crypto: c, subtle: c.subtle } : null;
  }

  function toBase64(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    if (typeof btoa === 'function') return btoa(bin);
    return Buffer.from(bytes).toString('base64');
  }

  function fromBase64(b64) {
    if (typeof atob === 'function') {
      var bin = atob(b64);
      var out = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }

  function utf8Encode(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    return new Uint8Array(Buffer.from(String(str), 'utf8'));
  }

  function utf8Decode(bytes) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(bytes);
    return Buffer.from(bytes).toString('utf8');
  }

  function isEncryptedBackup(rawText) {
    try {
      var obj = typeof rawText === 'string' ? JSON.parse(rawText) : rawText;
      return !!(obj && obj.magic === MAGIC && obj.salt && obj.iv && obj.ct);
    } catch (e) {
      return false;
    }
  }

  async function deriveAesKey(api, passphrase, salt) {
    var baseKey = await api.subtle.importKey('raw', utf8Encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    return api.subtle.deriveKey(
      { name: 'PBKDF2', salt: salt, iterations: ITERATIONS, hash: 'SHA-256' },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptBackup(plainObj, passphrase) {
    var pass = String(passphrase || '');
    if (pass.length < 4) throw new Error('加密口令至少需要 4 位字符');
    var api = getSubtle();
    if (!api) throw new Error('当前环境不支持 WebCrypto AES-GCM 加密');
    var salt = api.crypto.getRandomValues(new Uint8Array(16));
    var iv = api.crypto.getRandomValues(new Uint8Array(12));
    var key = await deriveAesKey(api, pass, salt);
    var plainBytes = utf8Encode(typeof plainObj === 'string' ? plainObj : JSON.stringify(plainObj));
    var ctBuf = await api.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, plainBytes);
    return JSON.stringify({
      magic: MAGIC,
      kdf: 'PBKDF2-SHA256',
      iter: ITERATIONS,
      salt: toBase64(salt),
      iv: toBase64(iv),
      ct: toBase64(new Uint8Array(ctBuf))
    }, null, 2);
  }

  async function decryptBackup(rawText, passphrase) {
    var obj = typeof rawText === 'string' ? JSON.parse(rawText) : rawText;
    if (!obj || obj.magic !== MAGIC) return obj;
    var pass = String(passphrase || '');
    if (!pass) throw new Error('此备份已加密，请输入导出时设置的口令');
    var api = getSubtle();
    if (!api) throw new Error('当前环境不支持 WebCrypto AES-GCM 解密');
    try {
      var salt = fromBase64(obj.salt);
      var iv = fromBase64(obj.iv);
      var ct = fromBase64(obj.ct);
      var key = await deriveAesKey(api, pass, salt);
      var plainBuf = await api.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, ct);
      return JSON.parse(utf8Decode(new Uint8Array(plainBuf)));
    } catch (e) {
      throw new Error('口令错误或加密备份文件已损坏');
    }
  }

  GC.CryptoBackup = {
    MAGIC: MAGIC,
    isEncryptedBackup: isEncryptedBackup,
    encryptBackup: encryptBackup,
    decryptBackup: decryptBackup
  };
})(window.GC = window.GC || {});

/* ===== modules/error-boundary.js ===== */
/* GlassClass Module: Page & Section Error Boundary */
(function (GC) {
  'use strict';

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function safeRenderHtml(sectionName, renderFn, onError) {
    try {
      return renderFn();
    } catch (err) {
      var msg = (err && (err.message || String(err))) || '未知渲染错误';
      var stack = (err && err.stack) ? String(err.stack).split('\n').slice(0, 4).join(' | ') : '';
      if (typeof onError === 'function') {
        try { onError(sectionName, msg, stack); } catch (e2) { }
      }
      return '<div class="ap-card err-boundary-card" role="alert" data-err-section="' + escHtml(sectionName) + '">' +
        '<div class="err-boundary-hd"><strong>模块异常已隔离 · ' + escHtml(sectionName) + '</strong>' +
        '<span class="pill-tag is-warn">安全兜底</span></div>' +
        '<p class="err-boundary-msg">' + escHtml(msg) + '</p>' +
        '<div class="err-boundary-actions">' +
          '<button type="button" class="mini is-solid" data-act="err-retry-render">重新渲染</button>' +
          '<button type="button" class="mini is-neutral" data-act="export-diagnostics">导出诊断</button>' +
        '</div>' +
      '</div>';
    }
  }

  GC.ErrorBoundary = {
    safeRenderHtml: safeRenderHtml
  };
})(window.GC = window.GC || {});

/* ===== modules/ota-semver.js ===== */
/* GlassClass Module: OTA SemVer, Mirror & Dual-Layer Manifest Evaluator */
(function (GC) {
  'use strict';

  function compareSemVer(a, b) {
    var pa = String(a || '').trim().replace(/^v/i, '').split('.');
    var pb = String(b || '').trim().replace(/^v/i, '').split('.');
    var len = Math.max(pa.length, pb.length);
    for (var i = 0; i < len; i++) {
      var na = parseInt(String(pa[i] || '0').replace(/[^0-9].*$/, ''), 10) || 0;
      var nb = parseInt(String(pb[i] || '0').replace(/[^0-9].*$/, ''), 10) || 0;
      if (na !== nb) return na > nb ? 1 : -1;
    }
    return 0;
  }

  function normalizeMirrorUrl(rawUrl, mirrorPrefix) {
    var u = String(rawUrl || '').trim();
    var m = String(mirrorPrefix || '').trim();
    if (!m || !/^https:\/\//i.test(m)) return u;
    if (/^https:\/\/(github\.com|raw\.githubusercontent\.com|objects\.githubusercontent\.com)\//i.test(u)) {
      if (m.charAt(m.length - 1) !== '/') m += '/';
      return m + u;
    }
    return u;
  }

  function parseGitHubReleaseToManifest(rel, defaultRepo) {
    if (!rel || typeof rel !== 'object') return null;
    var tag = String(rel.tag_name || '').trim().replace(/^v/i, '');
    var out = {
      schema: 1,
      repo: defaultRepo || 'icts-hub/GlassClass',
      versionName: tag,
      versionCode: 0,
      webVersion: tag ? (tag + '.1') : '',
      minNativeCode: 1,
      publishedAt: String(rel.published_at || ''),
      changelog: String(rel.body || ''),
      apk: null,
      web: null
    };
    (rel.assets || []).forEach(function (a) {
      if (!a || !a.name || !a.browser_download_url) return;
      var low = String(a.name).toLowerCase();
      var sha = String(a.digest || '').replace(/^sha256:/i, '');
      if (low.endsWith('.apk') && !out.apk) {
        out.apk = { name: a.name, url: a.browser_download_url, sha256: sha, size: Number(a.size || 0) };
      } else if (low.endsWith('.zip') && low.indexOf('web') > -1 && !out.web) {
        out.web = { name: a.name, url: a.browser_download_url, sha256: sha, size: Number(a.size || 0) };
      }
    });
    return out;
  }

  function evaluateOtaManifest(rawManifest, localVer, defaultRepo) {
    var cur = localVer || { versionCode: 1, versionName: '0.17.0', activeWebVersion: '0.17.0.1' };
    var m = (rawManifest && rawManifest.tag_name && Array.isArray(rawManifest.assets))
      ? parseGitHubReleaseToManifest(rawManifest, defaultRepo)
      : rawManifest;
    if (!m || typeof m !== 'object') return { ok: false, updateKind: 'none', apkAvailable: false, webAvailable: false };
    var curCode = Number(cur.versionCode || 1);
    var curName = String(cur.versionName || '0.17.0');
    var curWeb = String(cur.activeWebVersion || (curName + '.1'));
    var remCode = Number(m.versionCode || 0);
    var remName = String(m.versionName || '').replace(/^v/i, '');
    var remWeb = String(m.webVersion || '').replace(/^v/i, '');
    var remMinNative = Number(m.minNativeCode || 1);
    var apkObj = m.apk || (m.apkUrl ? { url: m.apkUrl, sha256: m.apkSha256 || '', size: Number(m.apkSize || 0) } : null);
    var webObj = m.web || (m.webBundleUrl ? { url: m.webBundleUrl, sha256: m.webSha256 || '', size: Number(m.webSize || 0) } : null);

    var apkAvailable = !!(apkObj && apkObj.url && (
      (remCode > 0 && remCode > curCode) || (remName && compareSemVer(remName, curName) > 0)
    ));
    var webAvailable = !apkAvailable && !!(webObj && webObj.url && remMinNative <= curCode && remWeb && compareSemVer(remWeb, curWeb) > 0);
    var updateKind = apkAvailable ? 'apk' : (webAvailable ? 'web' : 'none');
    return {
      ok: true,
      updateKind: updateKind,
      apkAvailable: apkAvailable,
      webAvailable: webAvailable,
      current: cur,
      remote: m,
      changelog: String(m.changelog || ''),
      publishedAt: String(m.publishedAt || ''),
      apk: apkObj,
      web: webObj
    };
  }

  GC.OtaSemver = {
    compareSemVer: compareSemVer,
    normalizeMirrorUrl: normalizeMirrorUrl,
    parseGitHubReleaseToManifest: parseGitHubReleaseToManifest,
    evaluateOtaManifest: evaluateOtaManifest
  };
})(window.GC = window.GC || {});

/* ===== modules/school-adapters.js ===== */
/* GlassClass Module: Pluggable Multi-University School Adapter Registry */
(function (GC) {
  'use strict';

  var ADAPTER_KEY = 'glassclass.school_adapter.v1';

  var PRESETS = [
    {
      id: 'chd-eams',
      name: '长安大学（默认）',
      systemType: 'eams',
      systemLabel: '树维 EAMS + 畅课',
      tronclassUrl: 'https://course-online.chd.edu.cn',
      eamsUrl: 'https://bkjw.chd.edu.cn/eams/courseTableForStd.action',
      bellStarts: ['08:00', '08:55', '10:10', '11:05', '14:00', '14:55', '16:00', '16:55', '19:00', '19:55'],
      periodMinutes: 45,
      totalWeeks: 20
    },
    {
      id: 'generic-eams',
      name: '通用树维 EAMS 高校',
      systemType: 'eams',
      systemLabel: '树维 EAMS',
      tronclassUrl: '',
      eamsUrl: '',
      bellStarts: ['08:00', '08:55', '10:10', '11:05', '14:00', '14:55', '16:00', '16:55', '19:00', '19:55', '20:50', '21:40'],
      periodMinutes: 45,
      totalWeeks: 20
    },
    {
      id: 'generic-zfsoft',
      name: '通用正方教务（JWGLXT）',
      systemType: 'zfsoft',
      systemLabel: '正方新版教务',
      tronclassUrl: '',
      eamsUrl: '',
      bellStarts: ['08:00', '08:50', '10:00', '10:50', '14:00', '14:50', '16:00', '16:50', '19:00', '19:50', '20:40', '21:30'],
      periodMinutes: 45,
      totalWeeks: 20
    },
    {
      id: 'generic-qz',
      name: '通用强智教务（JSXSD）',
      systemType: 'qz',
      systemLabel: '强智教务',
      tronclassUrl: '',
      eamsUrl: '',
      bellStarts: ['08:00', '08:55', '10:10', '11:05', '14:30', '15:25', '16:30', '17:25', '19:30', '20:25', '21:15', '22:05'],
      periodMinutes: 45,
      totalWeeks: 20
    }
  ];

  function listPresets() {
    return PRESETS.map(function (p) { return Object.assign({}, p, { bellStarts: p.bellStarts.slice() }); });
  }

  function findPreset(id) {
    for (var i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].id === id) return Object.assign({}, PRESETS[i], { bellStarts: PRESETS[i].bellStarts.slice() });
    }
    return Object.assign({}, PRESETS[0], { bellStarts: PRESETS[0].bellStarts.slice() });
  }

  function validateAdapterJson(raw) {
    var obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!obj || typeof obj !== 'object') throw new Error('适配规则必须为 JSON 对象');
    var name = String(obj.name || '').trim();
    if (!name) throw new Error('缺少院校名称字段 name');
    var sys = String(obj.systemType || 'eams').trim().toLowerCase();
    if (['eams', 'zfsoft', 'qz', 'custom'].indexOf(sys) < 0) {
      throw new Error('systemType 仅支持 eams / zfsoft / qz / custom');
    }
    var bells = Array.isArray(obj.bellStarts) && obj.bellStarts.length >= 4
      ? obj.bellStarts.map(function (t) { return String(t || '').trim(); }).filter(function (t) { return /^\d{1,2}:\d{2}$/.test(t); })
      : PRESETS[0].bellStarts.slice();
    return {
      id: String(obj.id || ('custom-' + Date.now())),
      name: name,
      systemType: sys,
      systemLabel: String(obj.systemLabel || sys.toUpperCase()),
      tronclassUrl: String(obj.tronclassUrl || '').trim().replace(/\/+$/, ''),
      eamsUrl: String(obj.eamsUrl || '').trim(),
      bellStarts: bells,
      periodMinutes: Math.max(30, Math.min(90, Number(obj.periodMinutes) || 45)),
      totalWeeks: Math.max(12, Math.min(28, Number(obj.totalWeeks) || 20))
    };
  }

  function readActiveAdapter(storage) {
    try {
      var raw = storage && storage.getItem(ADAPTER_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.name) return validateAdapterJson(parsed);
      }
    } catch (e) { }
    return findPreset('chd-eams');
  }

  function saveActiveAdapter(storage, adapterOrId) {
    var cfg = typeof adapterOrId === 'string' ? findPreset(adapterOrId) : validateAdapterJson(adapterOrId);
    if (storage) {
      try { storage.setItem(ADAPTER_KEY, JSON.stringify(cfg)); } catch (e) { }
    }
    return cfg;
  }

  GC.SchoolAdapters = {
    ADAPTER_KEY: ADAPTER_KEY,
    listPresets: listPresets,
    findPreset: findPreset,
    validateAdapterJson: validateAdapterJson,
    readActiveAdapter: readActiveAdapter,
    saveActiveAdapter: saveActiveAdapter
  };
})(window.GC = window.GC || {});

/* ===== modules/storage-manager.js ===== */
/* GlassClass Module: Storage Manager, Quota Guard, LRU Cache & IndexedDB Media Offload */
(function (GC) {
  'use strict';

  var ALL_STORAGE_KEYS = [
    'glassclass.db.v1',
    'glassclass.wallpaper.v1',
    'glassclass.palette.v1',
    'glassclass.timetable.v1',
    'glassclass.exams.v1',
    'glassclass.reminders.v1',
    'glassclass.grades.v1',
    'glassclass.receipts.v1',
    'glassclass.hwprefs.v1',
    'glassclass.flashcards.v1',
    'glassclass.ai.v1',
    'glassclass.notephotos.v1',
    'glassclass.swr.v1',
    'glassclass.offline_cw.v1',
    'glassclass.freerooms.v1',
    'glassclass.schedule.v1',
    'glassclass.onboard.v1',
    'glassclass.reader.v1',
    'glassclass.sprint.v1',
    'glassclass.term_archives.v1',
    'glassclass.course_cache.v1',
    'glassclass.diff_snap.v1',
    'glassclass.diff_badges.v1',
    'glassclass.course_prefs.v1',
    'glassclass.school_adapter.v1',
    'glassclass.draft.note.v1',
    'glassclass.draft.hw.v1',
    'glassclass.ota.lastCheck',
    'glassclass.ota.dismissed',
    'glassclass.sandbox.v1'
  ];

  var CACHE_ONLY_KEYS = [
    'glassclass.swr.v1',
    'glassclass.course_cache.v1',
    'glassclass.freerooms.v1',
    'glassclass.diff_snap.v1',
    'glassclass.diff_badges.v1'
  ];

  var MEDIA_KEYS = [
    'glassclass.wallpaper.v1',
    'glassclass.notephotos.v1'
  ];

  var QUOTA_ESTIMATE_BYTES = 5 * 1024 * 1024;
  var COURSE_CACHE_KEY = 'glassclass.course_cache.v1';
  var COURSE_CACHE_MAX = 12;

  function byteLen(str) {
    if (!str) return 0;
    return String(str).length * 2;
  }

  function pruneCourseCache(storage, maxEntries) {
    if (!storage) return 0;
    var limit = typeof maxEntries === 'number' ? maxEntries : COURSE_CACHE_MAX;
    try {
      var raw = storage.getItem(COURSE_CACHE_KEY);
      if (!raw) return 0;
      var map = JSON.parse(raw);
      if (!map || typeof map !== 'object') return 0;
      var keys = Object.keys(map);
      if (keys.length <= limit) return 0;
      keys.sort(function (a, b) {
        return Number((map[b] && map[b].at) || 0) - Number((map[a] && map[a].at) || 0);
      });
      var next = {};
      for (var i = 0; i < Math.min(limit, keys.length); i++) next[keys[i]] = map[keys[i]];
      var removed = keys.length - Object.keys(next).length;
      if (limit <= 0) storage.removeItem(COURSE_CACHE_KEY);
      else storage.setItem(COURSE_CACHE_KEY, JSON.stringify(next));
      return removed;
    } catch (e) {
      try { storage.removeItem(COURSE_CACHE_KEY); } catch (e2) { }
      return 1;
    }
  }

  function safeSetItem(storage, key, value) {
    if (!storage) return false;
    try {
      storage.setItem(key, value);
      return true;
    } catch (err) {
      // QuotaExceededError recovery: progressively evict caches
      try {
        pruneCourseCache(storage, 4);
        storage.setItem(key, value);
        return true;
      } catch (err2) {
        try {
          storage.removeItem(COURSE_CACHE_KEY);
          storage.removeItem('glassclass.swr.v1');
          storage.removeItem('glassclass.freerooms.v1');
          storage.setItem(key, value);
          return true;
        } catch (err3) {
          return false;
        }
      }
    }
  }

  function getUsageStats(storage) {
    var total = 0, media = 0, cache = 0, core = 0;
    var breakdown = [];
    if (storage) {
      var seen = {};
      var keys = ALL_STORAGE_KEYS.slice();
      try {
        for (var i = 0; i < storage.length; i++) {
          var k = storage.key(i);
          if (k && k.indexOf('glassclass.') === 0 && keys.indexOf(k) < 0) keys.push(k);
        }
      } catch (e) { }
      keys.forEach(function (k) {
        if (seen[k]) return;
        seen[k] = true;
        var val = '';
        try { val = storage.getItem(k) || ''; } catch (e) { }
        if (!val) return;
        var bytes = byteLen(k) + byteLen(val);
        total += bytes;
        if (MEDIA_KEYS.indexOf(k) >= 0) media += bytes;
        else if (CACHE_ONLY_KEYS.indexOf(k) >= 0) cache += bytes;
        else core += bytes;
        breakdown.push({ key: k, bytes: bytes });
      });
    }
    breakdown.sort(function (a, b) { return b.bytes - a.bytes; });
    return {
      totalBytes: total,
      mediaBytes: media,
      cacheBytes: cache,
      coreBytes: core,
      quotaBytes: QUOTA_ESTIMATE_BYTES,
      pct: Math.min(100, Math.round((total / QUOTA_ESTIMATE_BYTES) * 100)),
      topKeys: breakdown.slice(0, 5)
    };
  }

  function clearCachesOnly(storage) {
    var before = getUsageStats(storage).totalBytes;
    if (storage) {
      CACHE_ONLY_KEYS.forEach(function (k) {
        try { storage.removeItem(k); } catch (e) { }
      });
    }
    var after = getUsageStats(storage).totalBytes;
    return Math.max(0, before - after);
  }

  /* IndexedDB Media Offload (frees localStorage 5MB quota from base64 covers & note photos) */
  var IDB_NAME = 'glassclass_media_v1';
  var IDB_STORE = 'blobs';
  var idbDb = null;
  var idbReady = false;
  var memBlobs = {};

  function openMediaDb(cb) {
    if (idbDb) { if (cb) cb(idbDb); return; }
    if (typeof indexedDB === 'undefined') { if (cb) cb(null); return; }
    try {
      var req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = function (ev) {
        var db = ev.target.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      };
      req.onsuccess = function (ev) {
        idbDb = ev.target.result;
        idbReady = true;
        if (cb) cb(idbDb);
      };
      req.onerror = function () { if (cb) cb(null); };
    } catch (e) {
      if (cb) cb(null);
    }
  }

  function putMediaBlob(key, value, onDone) {
    if (value == null || value === '') {
      delete memBlobs[key];
    } else {
      memBlobs[key] = value;
    }
    openMediaDb(function (db) {
      if (!db) { if (onDone) onDone(false); return; }
      try {
        var tx = db.transaction(IDB_STORE, 'readwrite');
        var st = tx.objectStore(IDB_STORE);
        if (value == null || value === '') st.delete(key);
        else st.put(value, key);
        tx.oncomplete = function () { if (onDone) onDone(true); };
        tx.onerror = function () { if (onDone) onDone(false); };
      } catch (e) {
        if (onDone) onDone(false);
      }
    });
  }

  function getMediaBlobSync(key, fallbackStorage, legacyKey) {
    if (Object.prototype.hasOwnProperty.call(memBlobs, key)) return memBlobs[key];
    if (fallbackStorage && legacyKey) {
      try {
        var raw = fallbackStorage.getItem(legacyKey);
        if (raw) {
          memBlobs[key] = raw;
          return raw;
        }
      } catch (e) { }
    }
    return '';
  }

  function hydrateMediaFromIdb(storage, onHydrated) {
    openMediaDb(function (db) {
      if (!db) { if (onHydrated) onHydrated(false); return; }
      try {
        var tx = db.transaction(IDB_STORE, 'readonly');
        var st = tx.objectStore(IDB_STORE);
        var loaded = 0;
        var checkDone = function () {
          loaded++;
          if (loaded === 2) {
            // Lazy-migrate legacy localStorage media into IndexedDB to free quota
            try {
              var legWp = storage && storage.getItem('glassclass.wallpaper.v1');
              if (legWp && !memBlobs.wallpaper) {
                memBlobs.wallpaper = legWp;
                putMediaBlob('wallpaper', legWp, function (ok) {
                  if (ok && storage) { try { storage.removeItem('glassclass.wallpaper.v1'); } catch (e) { } }
                });
              }
              var legNp = storage && storage.getItem('glassclass.notephotos.v1');
              if (legNp && !memBlobs.notephotos) {
                memBlobs.notephotos = legNp;
                putMediaBlob('notephotos', legNp, function (ok) {
                  if (ok && storage) { try { storage.removeItem('glassclass.notephotos.v1'); } catch (e) { } }
                });
              }
            } catch (e) { }
            if (onHydrated) onHydrated(true);
          }
        };
        var r1 = st.get('wallpaper');
        r1.onsuccess = function () { if (r1.result) memBlobs.wallpaper = r1.result; checkDone(); };
        r1.onerror = checkDone;
        var r2 = st.get('notephotos');
        r2.onsuccess = function () { if (r2.result) memBlobs.notephotos = r2.result; checkDone(); };
        r2.onerror = checkDone;
      } catch (e) {
        if (onHydrated) onHydrated(false);
      }
    });
  }

  function wipeAll(storage) {
    if (storage) {
      ALL_STORAGE_KEYS.forEach(function (k) {
        try { storage.removeItem(k); } catch (e) { }
      });
      try {
        var extra = [];
        for (var i = 0; i < storage.length; i++) {
          var k = storage.key(i);
          if (k && k.indexOf('glassclass.') === 0) extra.push(k);
        }
        extra.forEach(function (k) { try { storage.removeItem(k); } catch (e) { } });
      } catch (e) { }
    }
    memBlobs = {};
    openMediaDb(function (db) {
      if (!db) return;
      try {
        var tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).clear();
      } catch (e) { }
    });
  }

  GC.StorageManager = {
    ALL_STORAGE_KEYS: ALL_STORAGE_KEYS,
    CACHE_ONLY_KEYS: CACHE_ONLY_KEYS,
    COURSE_CACHE_MAX: COURSE_CACHE_MAX,
    pruneCourseCache: pruneCourseCache,
    safeSetItem: safeSetItem,
    getUsageStats: getUsageStats,
    clearCachesOnly: clearCachesOnly,
    putMediaBlob: putMediaBlob,
    getMediaBlobSync: getMediaBlobSync,
    hydrateMediaFromIdb: hydrateMediaFromIdb,
    wipeAll: wipeAll,
    isIdbReady: function () { return idbReady; }
  };
})(window.GC = window.GC || {});

/* ===== modules/sync-diff.js ===== */
/* GlassClass Module: Pure Sync Change Diff Engine */
(function (GC) {
  'use strict';

  function normCourseKey(name) {
    return String(name || '').replace(/[（(][^）)]*[）)]|\s+/g, '').toLowerCase();
  }

  function diffDomainSnapshot(domain, list, prevMap, badgesIn) {
    var badges = {
      newAsg: Object.assign({}, (badgesIn && badgesIn.newAsg) || {}),
      changedAsg: Object.assign({}, (badgesIn && badgesIn.changedAsg) || {}),
      newGrades: Object.assign({}, (badgesIn && badgesIn.newGrades) || {}),
      changedRooms: Object.assign({}, (badgesIn && badgesIn.changedRooms) || {})
    };
    var nextMap = {};
    var hasPrev = !!(prevMap && typeof prevMap === 'object');

    if (domain === 'assignments') {
      (list || []).forEach(function (t) {
        if (!t || t.id == null) return;
        var k = String(t.id);
        nextMap[k] = { title: String(t.title || ''), dueAt: String(t.dueAt || '') };
        if (hasPrev) {
          if (!prevMap[k]) badges.newAsg[k] = '新';
          else if (prevMap[k].dueAt && nextMap[k].dueAt && prevMap[k].dueAt !== nextMap[k].dueAt) {
            badges.changedAsg[k] = '时间变更';
          }
        }
      });
    } else if (domain === 'grades') {
      (list || []).forEach(function (g) {
        if (!g || !g.name) return;
        var k = normCourseKey(g.name) + '@' + String(g.term || '');
        nextMap[k] = { score: String(g.score) };
        if (hasPrev) {
          if (!prevMap[k]) badges.newGrades[k] = '新出分';
          else if (prevMap[k].score !== nextMap[k].score) badges.newGrades[k] = '分数更新';
        }
      });
    } else if (domain === 'timetable') {
      (list || []).forEach(function (e) {
        if (!e || !e.name) return;
        var ck = normCourseKey(e.name);
        var k = ck + ':' + String(e.weekday || '') + ':' + String(e.start || '');
        nextMap[k] = { room: String(e.room || '') };
        if (hasPrev && prevMap[k] && prevMap[k].room && nextMap[k].room && prevMap[k].room !== nextMap[k].room) {
          badges.changedRooms[ck] = '教室变更';
        }
      });
    }

    return { nextMap: nextMap, badges: badges, hadBaseline: hasPrev };
  }

  GC.SyncDiff = {
    diffDomainSnapshot: diffDomainSnapshot
  };
})(window.GC = window.GC || {});
/* === GC_MODULES_END === */
