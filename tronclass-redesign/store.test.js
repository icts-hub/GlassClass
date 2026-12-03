// 本地数据层测试（离线，内存 storage，不代表真实服务端）
import { createMemoryStorage, load, save, add, update, remove, exportJSON, importJSON, wipe, SCHEMA_VERSION, STORAGE_KEY } from './store.js';

let pass = 0, fail = 0; const out = [];
const ok = (n, c, d = '') => { c ? (pass++, out.push('  PASS  ' + n)) : (fail++, out.push('  FAIL  ' + n + (d ? ' :: ' + d : ''))); };
const throws = (n, fn, re) => { try { fn(); fail++; out.push('  FAIL  ' + n + ' :: 未抛错'); } catch (e) { re.test(e.message) ? (pass++, out.push('  PASS  ' + n)) : (fail++, out.push('  FAIL  ' + n + ' :: ' + e.message)); } };

const s = createMemoryStorage();
let { db } = load(s);
ok('初始为空库且 schema 正确', db.schema === SCHEMA_VERSION && db.courses.length === 0);

// 课程 CRUD + 持久化
const c = add(db, 'courses', { name: '机械设计', code: '25XK1702', term: '2026-1' });
ok('新增课程带 id/source/时间戳', !!c.id && c.source === 'local-demo' && !!c.createdAt);
update(db, 'courses', c.id, { name: '机械设计(改)' });
ok('编辑课程生效', db.courses[0].name === '机械设计(改)');
save(s, db);
const r2 = load(s);
ok('重新加载后数据仍在（持久化）', r2.db.courses.length === 1 && r2.db.courses[0].name === '机械设计(改)');

// 必填校验
throws('课程缺 name 抛错', () => add(db, 'courses', { code: 'x' }), /courses\.name is required/);
throws('未知集合抛错', () => add(db, 'nope', { name: 'x' }), /unknown collection/);

// 作业 / 待办 / 笔记
const a = add(db, 'assignments', { title: '作业 3', courseId: c.id, dueAt: '2026-10-26T23:59', status: 'todo' });
update(db, 'assignments', a.id, { status: 'done' });
ok('作业状态可修改', db.assignments[0].status === 'done');
const t = add(db, 'todos', { title: '复习', priority: 'high' });
update(db, 'todos', t.id, { done: true });
ok('待办可完成', db.todos[0].done === true);
const n = add(db, 'notes', { body: '齿轮模数计算', courseId: c.id });
ok('笔记保存并关联课程', db.notes.length === 1 && db.notes[0].courseId === c.id);
save(s, db);
ok('重启后笔记/作业/待办都在', load(s).db.notes.length === 1 && load(s).db.assignments.length === 1);

// 删除
remove(db, 'todos', t.id);
ok('删除待办生效', db.todos.length === 0);
throws('删除不存在记录抛错', () => remove(db, 'todos', 'nope'), /not found/);

// 导出 / 导入
const text = exportJSON(db);
ok('导出包含 schema 与 data', JSON.parse(text).schema === SCHEMA_VERSION && !!JSON.parse(text).data);
const fresh = createMemoryStorage();
let freshDb = load(fresh).db;
const res = importJSON(freshDb, text);
ok('导入统计新增条数', res.added === 3 && res.db.courses.length === 1);
ok('重复导入不产生重复', importJSON(res.db, text).added === 0);

// 导入失败保护
throws('非 JSON 拒绝', () => importJSON(freshDb, 'not json'), /invalid-json/);
throws('结构不对拒绝', () => importJSON(freshDb, '{"a":1}'), /invalid-shape/);
throws('schema 不兼容拒绝', () => importJSON(freshDb, JSON.stringify({ schema: 99, data: {} })), /unsupported-schema/);
ok('导入失败后原库未变', freshDb.courses.length === 0);

// 损坏数据
const bad = createMemoryStorage(); bad.setItem(STORAGE_KEY, '{oops');
const badLoad = load(bad);
ok('损坏 JSON 不崩溃且标记 parse-error', badLoad.error === 'parse-error' && badLoad.db.courses.length === 0);

// 清空
wipe(s);
ok('清空后回到空库', load(s).db.courses.length === 0);

console.log(out.join('\n'));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
