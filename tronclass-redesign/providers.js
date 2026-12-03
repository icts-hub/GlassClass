/**
 * Provider 层：把「数据从哪来」与 UI 解耦。
 *
 * 设计约束（对应个人自用 + 只读优先的要求）：
 *  1. 不内置任何学校的 baseUrl、端点或凭据；全部由外部 config 注入
 *  2. 只实现只读方法；写操作（提交作业等）显式抛 WRITE_DISABLED，绝不猜测执行
 *  3. 每条记录带 source 标记，UI 必须能区分 local-demo 与 authorized-http
 *  4. 失败沿用 NetworkService 的错误语义，不做降级成空数据
 */
import { NetworkService, ErrorKind, NetworkError } from './network-service.js';

export const SOURCE = Object.freeze({ DEMO: 'local-demo', HTTP: 'authorized-http' });

export class ProviderError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.name = 'ProviderError';
    this.code = code;
    Object.assign(this, extra);
  }
}

/** 只读能力集合：允许的端点键与对应方法。写操作不在其中。 */
export const READ_ONLY_ENDPOINTS = Object.freeze({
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
export function createDemoProvider() {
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
export function createHttpProvider({ baseUrl, sessionId, endpoints = {}, adapter } = {}) {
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
export function createProvider(config = {}) {
  if (config.mode === 'http') return createHttpProvider(config);
  if (config.mode === 'demo' || !config.mode) return createDemoProvider();
  throw new ProviderError('CONFIG_INVALID', 'unknown provider mode: ' + config.mode);
}

export { ErrorKind, NetworkError };

/* ============================================================================
 * Native provider: bridges to window.TronclassNative (Android Java bridge).
 * The Java side returns JSON *strings*; every failure is `{ok:false,error,...}`.
 * Nothing here fabricates data: missing bridge => explicit unavailable state.
 * ========================================================================== */
export const NATIVE_SOURCE = Object.freeze({
  VERIFIED: 'remote-verified',
  ERROR: 'remote-error',
  UNAUTH: 'remote-unauthenticated',
  UNAVAILABLE: 'remote-unverified'
});

export function createNativeProvider({ native, baseUrl: initialBaseUrl } = {}) {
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

  function bridge(name, ...args) {
    if (!available) throw new ProviderError('NATIVE_UNAVAILABLE', 'native bridge unavailable (browser preview)');
    if (typeof native[name] !== 'function') throw new ProviderError('NATIVE_MISSING_METHOD', 'bridge has no ' + name);
    let raw;
    try { raw = native[name](...args); }
    catch (e) { throw new ProviderError('NATIVE_THROW', 'bridge threw: ' + ((e && e.message) || e)); }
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
      try { return bridge(authMethod); }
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
      return bridge('login', loginUrl || '', username, password);
    },
    async logout() { return bridge('logout'); },
    async getProfile() { return bridge('getProfile'); },
    async getCourses() {
      ensureBase();
      const obj = bridge('getCourses');
      const list = obj.courses ?? obj.data ?? obj;
      const { rows, skipped } = normalize(list, toCourse);
      return { rows, skipped, source: NATIVE_SOURCE.VERIFIED };
    },
    async getTodos() {
      ensureBase();
      const obj = bridge('getTodos');
      const list = obj.todos ?? obj.data ?? obj;
      const { rows, skipped } = normalize(list, toTodo);
      return { rows, skipped, source: NATIVE_SOURCE.VERIFIED };
    },
    async getRollcalls() {
      ensureBase();
      const obj = bridge('getRollcalls');
      const list = Array.isArray(obj) ? obj : (obj.rollcalls ?? obj.data ?? []);
      const { rows, skipped } = normalize(list, toRollcall);
      return { rows, skipped, source: NATIVE_SOURCE.VERIFIED };
    },
    /** 兜底取码：列表未下发 numberCode 时，走签到详情 + 课表接口（只读 GET）。 */
    async getNumberCode(id) {
      ensureBase();
      return bridge('getNumberCode', String(id));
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
      return bridge('apiGet', String(path));
    },
    /** 只读安全测试：只返回字段结构、掩码和哈希，不返回完整签到码。 */
    async securityProbeRollcalls() {
      ensureBase();
      return bridge('securityProbeRollcalls');
    },
    /** 数字签到：code 必须是老师给出的 4 位数字。 */
    async answerNumberRollcall(id, code) {
      ensureBase();
      return bridge('answerNumberRollcall', String(id), String(code));
    },
    /** 二维码签到：token 是二维码里的凭据，字段名由原生层依次尝试。 */
    async answerQrRollcall(id, token) {
      ensureBase();
      return bridge('answerQrRollcall', String(id), String(token));
    },    /** 自助签到（老师开启自助登记时）。 */
    async answerSelfRegistration(id) {
      ensureBase();
      return bridge('answerSelfRegistration', String(id));
    },
    /** 雷达/定位签到：提交当前定位坐标。 */
    async answerRadarRollcall(id, lat, lng, accuracy) {
      ensureBase();
      return bridge('answerRadarRollcall', String(id), Number(lat), Number(lng), Number(accuracy || 18));
    },
    /** 课程码加入课程。 */
    async joinCourseByAccessCode(code) {
      ensureBase();
      return bridge('joinCourseByAccessCode', String(code || '').trim());
    },
    /** 通知消息标记已读。 */
    async markAlertRead() {
      ensureBase();
      return bridge('markAlertRead');
    },
    /** 作业提交（支持正文 + 附件 ID 数组）。 */
    async submitHomework(id, comment, uploadIds) {
      ensureBase();
      if (Array.isArray(uploadIds) && uploadIds.length && typeof native.submitHomeworkWithUploads === 'function') {
        return bridge('submitHomeworkWithUploads', String(id), String(comment == null ? '' : comment), JSON.stringify(uploadIds));
      }
      return bridge('submitHomework', String(id), String(comment == null ? '' : comment));
    },
    /** 讨论区发帖。 */
    async createTopic(categoryId, title, content) {
      ensureBase();
      return bridge('createTopic', String(categoryId), String(title || ''), String(content || ''));
    },
    /** 讨论区回复。 */
    async replyTopic(topicId, content) {
      ensureBase();
      return bridge('replyTopic', String(topicId), String(content || ''));
    },
    /** 讨论区点赞。 */
    async likeTopic(topicId) {
      ensureBase();
      return bridge('likeTopic', String(topicId));
    },
    /** 课程公告标记已读。 */
    async markBulletinRead(id) {
      ensureBase();
      return bridge('markBulletinRead', String(id));
    }
  };
}