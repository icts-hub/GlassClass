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
export const CONTRACTS = {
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
export function parseCourse(raw) {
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
export function parseActivity(raw) {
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
export function parseTodos(payload) {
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
export function parsePaged(payload, parser) {
  const items = Array.isArray(payload) ? payload
    : arr(payload?.items ?? payload?.data ?? payload?.list ?? []);
  const total = payload?.total ?? payload?.count ?? null;
  return {
    items: items.map(parser),
    total: typeof total === 'number' ? total : null,
    hasMore: typeof payload?.has_more === 'boolean' ? payload.has_more : null
  };
}
