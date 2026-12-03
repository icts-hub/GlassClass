// 契约解析测试（离线 fixture，明确标注为 fixture，不代表真实服务端）
import { parseCourse, parseActivity, parseTodos, parsePaged, CONTRACTS } from './contracts.js';
import { createProvider, SOURCE } from './providers.js';

let pass = 0, fail = 0; const out = [];
const ok = (n, c, d = '') => { c ? (pass++, out.push('  PASS  ' + n)) : (fail++, out.push('  FAIL  ' + n + (d ? ' :: ' + d : ''))); };
const throws = (n, fn, re) => { try { fn(); fail++; out.push('  FAIL  ' + n + ' :: 未抛错'); } catch (e) { re.test(e.message) ? (pass++, out.push('  PASS  ' + n)) : (fail++, out.push('  FAIL  ' + n + ' :: ' + e.message)); } };

// fixture：按字段选择串手造，仅用于解析器测试
const COURSE = {
  id: 101, name: '机械设计', display_name: '机械设计(2026秋)', course_code: '25XK1702',
  is_started: true, is_closed: false, academic_year: '2026', semester: '1', credit: 3,
  instructors: [{ id: 7, name: '张老师' }, { id: 8 }],
  department: { id: 3, name: '机械工程与智能装备学院' },
  modules: [{ id: 1, name: '模块一', syllabuses: [{ id: 11, summary: '绪论' }, { id: 12 }] }, { id: 2, name: '模块二' }]
};

// 1. 正常解析（含嵌套）
{
  const c = parseCourse(COURSE);
  ok('course 正常解析：必选字段', c.id === '101' && c.name === '机械设计');
  ok('course 嵌套 instructors 保留缺失项', c.instructors.length === 2 && c.instructors[1].name === null);
  ok('course 嵌套 modules→syllabuses', c.modules[0].syllabuses.length === 2 && c.modules[1].syllabuses.length === 0);
}

// 2. 必选缺失 → 抛错，不造值
throws('course 缺 name 抛错', () => parseCourse({ id: 1 }), /missing required.*name/);
throws('course 缺 id 抛错', () => parseCourse({ name: 'x' }), /missing required.*id/);
throws('course 非对象抛错', () => parseCourse(null), /not an object/);

// 3. 可选字段全缺 → 仍可解析
{
  const c = parseCourse({ id: 2, name: '最简课程' });
  ok('course 可选字段缺失时安全置空',
    c.code === null && c.department === null && c.modules.length === 0 && c.instructors.length === 0);
}

// 4. 活动：两种命名风格都兼容
{
  const a1 = parseActivity({ id: 5, title: '作业 3', end_time: '2026-10-26T23:59:00+08:00', is_submitted: false });
  const a2 = parseActivity({ activity_id: 6, name: '测验', dueAt: '2026-11-01', submitted: true });
  ok('activity 兼容 APK 风格字段', a1.id === '5' && a1.title === '作业 3' && a1.submitted === false);
  ok('activity 兼容 LIB 风格字段', a2.id === '6' && a2.dueAt === '2026-11-01' && a2.submitted === true);
  throws('activity 缺 id 抛错', () => parseActivity({ title: 'x' }), /missing required field id/);
}

// 5. 待办：数组 / 包裹对象 / 空
{
  ok('todos 直接数组', parseTodos([{ id: 1, title: 'A' }]).length === 1);
  ok('todos 包裹在 todos 键', parseTodos({ todos: [{ id: 2, title: 'B' }] })[0].id === 2);
  ok('todos 空/异常输入返回空数组', parseTodos(null).length === 0 && parseTodos({ foo: 1 }).length === 0);
  ok('todos 过滤非对象项', parseTodos([null, { id: 3 }, 'x']).length === 1);
}

// 6. 分页
{
  const p = parsePaged({ items: [{ id: 1, name: 'a' }], total: 42, has_more: true }, parseCourse);
  ok('paged 解析 items/total/hasMore', p.items.length === 1 && p.total === 42 && p.hasMore === true);
  const p2 = parsePaged([], parseCourse);
  ok('paged 空列表 + 未知 total', p2.items.length === 0 && p2.total === null && p2.hasMore === null);
  const p3 = parsePaged({ data: [{ id: 2, name: 'b' }] }, parseCourse);
  ok('paged 兼容 data 包裹', p3.items.length === 1 && p3.items[0].name === 'b');
}

// 7. 契约表：交叉验证标记与分页参数
{
  ok('CONTRACTS 覆盖 4 个核心端点',
    ['courses', 'activities', 'activityDetail', 'todos'].every(k => CONTRACTS[k]));
  ok('activities 分页参数来自 LIB 证据',
    CONTRACTS.activities.pagination.page === 'page' && CONTRACTS.activities.pagination.pageSize === 'page_size');
  ok('路径差异被记录而不是抹平',
    CONTRACTS.courses.paths.apk !== CONTRACTS.courses.paths.lib);
  ok('submissions 标注为只读证据', /只有/.test(CONTRACTS.submissions.note));
}

// 8. 来源标记：demo 与 remote 不混
{
  const demo = createProvider({});
  const rows = await demo.listCourses();
  ok('demo 数据 source=local-demo', rows.every(r => r.source === SOURCE.DEMO));
  ok('SOURCE 常量区分两种来源', SOURCE.DEMO === 'local-demo' && SOURCE.HTTP === 'authorized-http');
}

console.log(out.join('\n'));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
