/**
 * 本地数据层 v1：课程 / 作业 / 待办 / 笔记 / 设置
 * 纯函数式，storage 由外部注入（浏览器用 localStorage，测试用内存），便于测试与迁移。
 */
export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'glassclass.db.v1';
export const SOURCE = 'local-demo';

const empty = () => ({
  schema: SCHEMA_VERSION,
  source: SOURCE,
  courses: [],
  assignments: [],
  todos: [],
  notes: [],
  settings: { theme: 'system', wallpaper: 'aurora', blur: 'strong' }
});

export function createMemoryStorage() {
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
export function load(storage) {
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

export function save(storage, db) {
  storage.setItem(STORAGE_KEY, JSON.stringify(db));
  return db;
}

const stamp = () => new Date().toISOString();
const withMeta = (o, prev) => ({ ...prev, ...o, updatedAt: stamp(), createdAt: prev?.createdAt || stamp() });

export const collections = {
  courses: { required: ['name'], defaults: { code: '', term: '', instructor: '', note: '' } },
  assignments: { required: ['title'], defaults: { courseId: '', dueAt: '', status: 'todo', note: '' } },
  todos: { required: ['title'], defaults: { courseId: '', priority: 'normal', done: false } },
  notes: { required: ['body'], defaults: { courseId: '', title: '' } }
};

export function add(db, kind, input) {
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

export function update(db, kind, id, patch) {
  const i = db[kind].findIndex(x => x.id === id);
  if (i < 0) throw new Error('not found: ' + id);
  db[kind][i] = withMeta(patch, db[kind][i]);
  return db[kind][i];
}

export function remove(db, kind, id) {
  const before = db[kind].length;
  db[kind] = db[kind].filter(x => x.id !== id);
  if (db[kind].length === before) throw new Error('not found: ' + id);
  return true;
}

/** 导出：带 schema 与导出时间，可回导 */
export function exportJSON(db) {
  return JSON.stringify({ schema: SCHEMA_VERSION, exportedAt: stamp(), source: db.source, data: db }, null, 2);
}

/** 导入：先校验后合并，失败时原库不变 */
export function importJSON(db, text) {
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

export function wipe(storage) {
  storage.removeItem(STORAGE_KEY);
  return empty();
}
