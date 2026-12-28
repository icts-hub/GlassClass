import fs from 'fs';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync('index.html', 'utf8');
const bundleJs = fs.readFileSync('bundle.js', 'utf8');
const appJs = fs.readFileSync('app.js', 'utf8');
const glassCss = fs.readFileSync('glass.css', 'utf8');

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  PASS ', name); pass++; }
  else { console.error('  FAIL ', name, detail || ''); fail++; }
}

const calls = [];
const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
const win = dom.window;
win.scrollTo = () => {};
// Expose Node WebCrypto subtle inside JSDOM window for AES-256-GCM encrypted backup test
Object.defineProperty(win, 'crypto', { value: globalThis.crypto, configurable: true });

const now = new Date();
const todayWd = now.getDay() === 0 ? 7 : now.getDay();
const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (todayWd - 1) - 9 * 7);
const semStart = `${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, '0')}-${String(mon.getDate()).padStart(2, '0')}`;

win.localStorage.setItem('glassclass.db.v1', JSON.stringify({
  schema: 1, source: 'local-demo',
  courses: [
    { id: 'c1', name: '有限元分析及应用', code: 'ME304', term: '2026-2027-1', instructor: '张教授' },
    { id: 'c2', name: '机械控制工程基础', code: 'ME301', term: '2026-2027-1', instructor: '李教授' }
  ],
  assignments: [
    { id: 'a1', title: '急交实验报告', courseId: 'c1', dueAt: new Date(Date.now() + 6 * 3600000).toISOString(), status: 'todo' }
  ],
  todos: [], notes: [],
  settings: { theme: 'light', wallpaper: 'none', blur: 'strong', ssoUrl: 'https://course-online.chd.edu.cn' }
}));
win.localStorage.setItem('glassclass.timetable.v1', JSON.stringify({
  title: '2026秋', currentWeek: 10, totalWeeks: 20, semesterStart: semStart, weekSchema: 2,
  entries: [
    { name: '有限元分析及应用', teacher: '张教授', room: 'WM3102', weekday: todayWd, start: 1, end: 2, weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16] }
  ]
}));
// Seed extra cache keys to verify complete wipe & LRU pruning
const bigCache = {};
for (let i = 1; i <= 16; i++) bigCache[`c${i}:resources`] = { data: [{ id: i }], at: i * 1000 };
win.localStorage.setItem('glassclass.course_cache.v1', JSON.stringify(bigCache));
win.localStorage.setItem('glassclass.notephotos.v1', JSON.stringify({ n1: ['data:image/jpeg;base64,AAAA'] }));
win.localStorage.setItem('glassclass.ai.v1', JSON.stringify({ baseUrl: '', model: 'local', apiKey: '' }));

win.TronclassNative = {
  setBaseUrl: () => JSON.stringify({ ok: true }),
  getAuthState: () => JSON.stringify({ ok: true, state: 'expired' }),
  getCourses: () => JSON.stringify({ ok: false }),
  getTodos: () => JSON.stringify({ ok: false }),
  getRollcalls: () => JSON.stringify({ ok: false }),
  logout: () => JSON.stringify({ ok: true })
};

win.GlassClassHost = {
  hapticKind: (k) => calls.push(['hapticKind', k]),
  getBiometricStatus: () => JSON.stringify({ supported: true, enrolled: true }),
  biometricRelogin: () => calls.push(['biometricRelogin']),
  clearBiometricCredential: () => calls.push(['clearBiometricCredential']),
  startLanShare: () => JSON.stringify({ ok: true, running: true, ip: '192.168.1.88', port: 8848, pin: '4927', url: 'http://192.168.1.88:8848/', files: [{ name: '实验报告.pdf', localPath: '/data/lan_inbox/实验报告.pdf', size: 102400 }] }),
  stopLanShare: () => calls.push(['stopLanShare']),
  getLanShareStatus: () => JSON.stringify({ ok: true, running: true, ip: '192.168.1.88', port: 8848, pin: '4927', url: 'http://192.168.1.88:8848/', files: [] }),
  scheduleReminders: () => {},
  scheduleClassSilence: () => {},
  scheduleLiveCapsules: () => {},
  syncWidget: () => {}
};

win.eval(bundleJs);
win.eval(appJs);
const T = win.__GC_TEST__;
const doc = win.document;

console.log('1. StorageManager Quota Stats, LRU Pruning & Complete Wipe');
const pruned = win.GC.StorageManager.pruneCourseCache(win.localStorage, 12);
const cacheAfter = JSON.parse(win.localStorage.getItem('glassclass.course_cache.v1'));
check('StorageManager prunes course cache to LRU cap 12 and keeps newest entries',
  pruned === 4 && Object.keys(cacheAfter).length === 12 && !!cacheAfter['c16:resources'] && !cacheAfter['c1:resources']);

const stats = win.GC.StorageManager.getUsageStats(win.localStorage);
check('StorageManager computes core/cache/media storage breakdown accurately',
  stats.totalBytes > 0 && stats.cacheBytes > 0 && stats.mediaBytes > 0);

console.log('2. ErrorBoundary Fault Isolation');
const errHtml = win.GC.ErrorBoundary.safeRenderHtml('测试卡片', () => { throw new Error('dirty_field_boom'); });
check('ErrorBoundary catches render crash and renders calm fallback card without throwing',
  errHtml.includes('err-boundary-card') && errHtml.includes('dirty_field_boom') && errHtml.includes('data-act="err-retry-render"'));

console.log('3. Pluggable Multi-University School Adapters');
const SA = win.GC.SchoolAdapters;
const presets = SA.listPresets();
const custom = SA.validateAdapterJson(JSON.stringify({
  name: '清华大学演示适配', systemType: 'zfsoft', tronclassUrl: 'https://learn.example.edu.cn/', eamsUrl: 'https://jw.example.edu.cn', bellStarts: ['08:00', '08:50', '09:50', '10:40']
}));
SA.saveActiveAdapter(win.localStorage, custom);
const readBack = SA.readActiveAdapter(win.localStorage);
check('SchoolAdapters supports 4 built-in presets + validated custom JSON university adapter',
  presets.length >= 4 && readBack.name === '清华大学演示适配' && readBack.tronclassUrl === 'https://learn.example.edu.cn');

console.log('4. AES-256-GCM PBKDF2 Encrypted Backup Round-Trip');
const CB = win.GC.CryptoBackup;
const sampleObj = { schema: 1, courses: [{ id: 'c1', name: '有限元' }], notes: [{ id: 'n1', body: '秘籍' }] };
const encJson = await CB.encryptBackup(sampleObj, 'glass2026');
check('CryptoBackup encrypts payload into GLASSCLASS_ENC_V1 envelope',
  CB.isEncryptedBackup(encJson) && !encJson.includes('有限元'));
const decObj = await CB.decryptBackup(encJson, 'glass2026');
let wrongFailed = false;
try { await CB.decryptBackup(encJson, 'wrongpass'); } catch (e) { wrongFailed = true; }
check('CryptoBackup decrypts with correct passphrase and rejects wrong passphrase',
  decObj.courses[0].name === '有限元' && wrongFailed === true);

console.log('5. Contextual Adaptive Home Hero & Sandbox Mode');
T.page('home');
const ctxHero = doc.querySelector('#view .ctx-hero');
check('Contextual Adaptive Home surfaces urgent 24h DDL / active class hero card',
  !!ctxHero && (ctxHero.dataset.ctxKind === 'urgent-ddl' || ctxHero.dataset.ctxKind === 'pre-class' || ctxHero.dataset.ctxKind === 'in-class'));

console.log('6. Complete Partial DOM Patching (Timetable Week Switch & Courses Pin/Hide)');
T.page('timetable');
const wkLabelBefore = doc.getElementById('ttWeekLabel');
const nextBtn = doc.querySelector('#view [data-act="tt-next"]');
nextBtn.click();
const wkLabelAfter = doc.getElementById('ttWeekLabel');
check('patchPartial(timetable) advances week without recreating #ttWeekLabel header DOM node',
  wkLabelBefore && wkLabelBefore === wkLabelAfter && wkLabelAfter.textContent.includes('第 11 周'));

T.page('courses');
const courseSearchBefore = doc.getElementById('courseSearch');
courseSearchBefore.value = '有限元';
const pinBtn = doc.querySelector('#courseList [data-act="toggle-course-pin"]');
pinBtn.click();
const courseSearchAfter = doc.getElementById('courseSearch');
check('patchPartial(courses) pins course while preserving exact #courseSearch DOM node & value',
  courseSearchBefore && courseSearchBefore === courseSearchAfter && courseSearchAfter.value === '有限元');

console.log('7. Settings IA Search/Filter, Biometric Reauth, LAN Share Modal & Draft Autosave');
T.page('settings');
const settingsSearch = doc.getElementById('settingsSearch');
const catBtns = doc.querySelectorAll('#view [data-act="settings-cat"]');
const bioReloginBtn = doc.querySelector('[data-act="bio-relogin"]');
const lanBtn = doc.querySelector('[data-act="open-lan-share"]');
check('Settings renders search bar, 4-group category filters, biometric reauth, storage meter, and LAN drop entry',
  !!settingsSearch && catBtns.length === 5 && !!bioReloginBtn && !!lanBtn &&
  !!doc.querySelector('.storage-meter') && !!doc.querySelector('[data-act="export-encrypted"]'));

bioReloginBtn.click();
check('Biometric relogin button calls native GlassClassHost.biometricRelogin()',
  calls.some((c) => c[0] === 'biometricRelogin'));

lanBtn.click();
const lanPin = doc.querySelector('#modal .lan-pin-code');
check('LAN Share modal shows 4-digit PIN and received files from PC',
  !!lanPin && lanPin.textContent.trim() === '4927' && doc.querySelector('#modal').textContent.includes('实验报告.pdf'));
doc.querySelector('#modal [data-act="cancel"]').click();
check('Closing LAN Share modal immediately stops local HTTP server',
  calls.some((c) => c[0] === 'stopLanShare'));

// Real-time note draft autosave & restore
T.saveNoteDraft({ title: '未保存草稿标题', body: '矩阵求逆', courseId: 'c1' });
T.page('notes');
doc.querySelector('[data-act="new-note"]').click();
check('Note editor automatically restores unsaved draft with clear banner',
  !!doc.getElementById('noteDraftBar') &&
  doc.getElementById('noteTitleInput').value === '未保存草稿标题' &&
  doc.getElementById('noteBodyInput').value === '矩阵求逆');
doc.querySelector('#modal [data-act="cancel"]').click();

// Complete wipe clears ALL keys (including previously leaked keys)
win.GC.StorageManager.wipeAll(win.localStorage);
check('StorageManager.wipeAll removes previously leaked notephotos, course_cache, ai, and school_adapter keys',
  win.localStorage.getItem('glassclass.notephotos.v1') === null &&
  win.localStorage.getItem('glassclass.course_cache.v1') === null &&
  win.localStorage.getItem('glassclass.ai.v1') === null &&
  win.localStorage.getItem('glassclass.school_adapter.v1') === null);

check('glass.css defines styles for contextual hero, storage meter, LAN PIN box, and error boundary',
  glassCss.includes('.ctx-hero') &&
  glassCss.includes('.storage-meter') &&
  glassCss.includes('.lan-pin-code') &&
  glassCss.includes('.err-boundary-card'));

console.log(`\nSummary: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
