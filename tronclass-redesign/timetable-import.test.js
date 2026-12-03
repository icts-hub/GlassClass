import { JSDOM } from 'jsdom';
import fs from 'fs';
const read = f => fs.readFileSync(f, 'utf8');
const html = read('index.html').replace(/<script[\s\S]*?<\/script>/g, '');
const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only', pretendToBeVisual: true });
const w = dom.window;
w.scrollTo = function () { };
w.TronclassNative = null;
w.localStorage.setItem('glassclass.db.v1', JSON.stringify({
  schema: 1, source: 'local-demo', courses: [], assignments: [], todos: [], notes: [],
  settings: { theme: 'light', wallpaper: 'aurora', blur: 'strong', ssoUrl: '' }
}));
w.eval(read('bundle.js'));
w.eval(read('app.js'));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const view = () => w.document.querySelector('#view').innerHTML;

const cells = [
  { r: 0, c: 0, rs: 1, cs: 1, text: '节次' },
  { r: 0, c: 1, rs: 1, cs: 1, text: '星期一' },
  { r: 0, c: 2, rs: 1, cs: 1, text: '星期二' },
  { r: 0, c: 3, rs: 1, cs: 1, text: '星期三' },
  { r: 0, c: 4, rs: 1, cs: 1, text: '星期四' },
  { r: 0, c: 5, rs: 1, cs: 1, text: '星期五' },
  { r: 1, c: 0, rs: 1, cs: 1, text: '1' },
  { r: 1, c: 1, rs: 2, cs: 1, text: '高等数学\n张三\n*WM3403\n1-16周' },
  { r: 1, c: 2, rs: 1, cs: 1, text: '大学英语\n李四\nWX2201\n1-16周' },
  { r: 2, c: 0, rs: 1, cs: 1, text: '2' },
  { r: 2, c: 3, rs: 1, cs: 1, text: '计算方法\n王五\n*WH1102\n1-16周' },
  { r: 3, c: 0, rs: 1, cs: 1, text: '3' },
  { r: 3, c: 4, rs: 1, cs: 1, text: '材料力学\n赵六\n*WH2107\n1-16周' }
];
const extract = { title: '我的课表', url: 'http://bkjw.chd.edu.cn/eams/courseTableForStd.action', rows: 4, cols: 6, cells, text: '第9周 / 19周' };
w.__GC_EAMS_IMPORT__(JSON.stringify(extract));
ok(view().includes('课程表'), 'timetable page');
ok(view().includes('第 9 周'), 'current week');
ok(view().includes('高等数学'), 'course name');
ok(view().includes('WM3403'), 'room');
ok(view().includes('张三'), 'teacher');
ok(view().includes('共 19 周'), 'total weeks');

w.document.querySelector('[data-act="tt-next"]').click();
ok(view().includes('第 10 周'), 'next week');
ok(view().includes('周六') && view().includes('tt-grid'), 'grid keeps all 7 days');

w.__GC_EAMS_IMPORT__('{"error":"no-table"}');
ok(view().includes('第 10 周'), 'error keeps page');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
