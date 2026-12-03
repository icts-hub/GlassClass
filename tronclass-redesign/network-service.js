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

export const ErrorKind = Object.freeze({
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

export class NetworkError extends Error {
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
export function classify(raw, ctx = {}) {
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
export function backoffDelay(attempt, { base = 400, cap = 8000, retryAfterMs = null, random = Math.random } = {}) {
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

export class NetworkService {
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
