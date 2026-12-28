import fs from 'fs';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync('index.html', 'utf8');
const bundleJs = fs.readFileSync('bundle.js', 'utf8');
const appJs = fs.readFileSync('app.js', 'utf8');
const glassCss = fs.readFileSync('glass.css', 'utf8');
const manifestXml = fs.readFileSync('../project/android-app/AndroidManifest.xml', 'utf8');
const mainJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/MainActivity.java', 'utf8');
const capsuleJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/ClassLiveCapsuleReceiver.java', 'utf8');
const hapticsJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/MEngineHaptics.java', 'utf8');
const quickNoteJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/QuickNoteActivity.java', 'utf8');
const nextTileJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/NextClassQuickTileService.java', 'utf8');
const ddlWidgetJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/DeadlineWidgetProvider.java', 'utf8');
const ttWidgetJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/TimetableWidgetProvider.java', 'utf8');
const nextWidgetJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/NextClassWidgetProvider.java', 'utf8');
const liveJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/LivePlayerActivity.java', 'utf8');

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  PASS ', name); pass++; }
  else { console.error('  FAIL ', name, detail || ''); fail++; }
}

console.log('1. F1 — Full-Matrix Flyme 12.7 Live Capsules (Urgent <=2h DDL, Progress & Seamless Handoff)');
check('ClassLiveCapsuleReceiver supports DDL urgent capsule, separate PROGRESS_NOTIF_ID & seamless inter-class handoff',
  capsuleJava.includes('COLOR_DDL_URGENT') &&
  capsuleJava.includes('PROGRESS_NOTIF_ID = 42089') &&
  capsuleJava.includes('postProgressCapsule(') &&
  capsuleJava.includes('trySeamlessHandoff(') &&
  capsuleJava.includes('CHANNEL_URGENT_DDL'));

check('MainActivity pushes OTA download progress into Flyme progress live capsule',
  mainJava.includes('ClassLiveCapsuleReceiver.postProgressCapsule(') &&
  mainJava.includes('public void updateProgressCapsule('));

console.log('2. F2 & F3 — Flyme Freeform 5.0 Compact Mode, QuickNote Window & Global ProcessText/Share');
check('Manifest enables resizeableActivity, Freeform layout sizes, QuickNoteActivity PROCESS_TEXT & SEND filters',
  manifestXml.includes('android:resizeableActivity="true"') &&
  manifestXml.includes('android:name=".QuickNoteActivity"') &&
  manifestXml.includes('android.intent.action.PROCESS_TEXT') &&
  manifestXml.includes('android.intent.action.SEND') &&
  manifestXml.includes('application/pdf') &&
  manifestXml.includes('image/*'));

check('QuickNoteActivity handles PROCESS_TEXT, SEND (text/image/pdf) & exposes consumePendingQuickNotes',
  quickNoteJava.includes('Intent.ACTION_PROCESS_TEXT') &&
  quickNoteJava.includes('Intent.ACTION_SEND') &&
  quickNoteJava.includes('importSharedCourseware(') &&
  quickNoteJava.includes('consumePendingQuickNotes(') &&
  quickNoteJava.includes('onMultiWindowModeChanged('));

check('MainActivity & LivePlayerActivity adapt to Flyme Freeform multi-window and glass.css defines body.is-freeform',
  mainJava.includes('onMultiWindowModeChanged(') &&
  mainJava.includes('window.__GC_FREEFORM__') &&
  liveJava.includes('onMultiWindowModeChanged(') &&
  glassCss.includes('body.is-freeform'));

console.log('3. F4 — Flyme Control Center NextClassQuickTileService (Tile.setSubtitle)');
check('NextClassQuickTileService registered with BIND_QUICK_SETTINGS_TILE & dynamically renders next class subtitle',
  manifestXml.includes('android:name=".NextClassQuickTileService"') &&
  nextTileJava.includes('extends TileService') &&
  nextTileJava.includes('tile.setSubtitle(') &&
  nextTileJava.includes('"course_live"'));

console.log('4. F5 — Meizu 21 mEngine Ultra 602mm³ Haptic Dictionary');
check('MEngineHaptics uses VibrationEffect.Composition primitives (crown/confirm/reject/capsule) & wires into Main/Live',
  manifestXml.includes('android.permission.VIBRATE') &&
  hapticsJava.includes('VibrationEffect.startComposition()') &&
  hapticsJava.includes('PRIMITIVE_LOW_TICK') &&
  hapticsJava.includes('PRIMITIVE_QUICK_RISE') &&
  hapticsJava.includes('PRIMITIVE_THUD') &&
  mainJava.includes('MEngineHaptics.play(MainActivity.this') &&
  liveJava.includes('MEngineHaptics.play(LivePlayerActivity.this, "crown")'));

console.log('5. F6 — Interactive + Monet Wallpaper-Adaptive Flyme Desktop Widgets');
check('All 3 desktop widgets adapt to Android 12+ system_accent1 Monet palette & support interactive taps',
  ddlWidgetJava.includes('system_accent1_200') &&
  ddlWidgetJava.includes('ACTION_TOGGLE_TODO') &&
  ddlWidgetJava.includes('consumePendingWidgetToggles(') &&
  nextWidgetJava.includes('system_accent1_200') &&
  nextWidgetJava.includes('widget_nextclass_qr') &&
  ttWidgetJava.includes('ACTION_WEEK_STEP') &&
  ttWidgetJava.includes('filterEntriesForWeek('));

console.log('6. F7 — glassclass:// Deep-Link Protocol & Aicy Ring Split Notification Channels');
check('Manifest & MainActivity handle glassclass:// deep links and split Flyme Aicy Ring channels',
  manifestXml.includes('android:scheme="glassclass"') &&
  mainJava.includes('"glassclass".equalsIgnoreCase(data.getScheme())') &&
  mainJava.includes('openFlymeChannelSettings(') &&
  mainJava.includes('ACTION_CHANNEL_NOTIFICATION_SETTINGS') &&
  capsuleJava.includes('ensureAllFlymeChannels(') &&
  capsuleJava.includes('CHANNEL_URGENT_DDL'));

console.log('7. Runtime JSDOM — Meizu 21 Hub UI, Urgent DDL Capsule Scheduling, Freeform, QuickNotes & Widget Sync');
const calls = [];
const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
const win = dom.window;
win.scrollTo = () => {};

const dueSoonIso = new Date(Date.now() + 90 * 60000).toISOString();
win.localStorage.setItem('glassclass.db.v1', JSON.stringify({
  schema: 1, source: 'local-demo',
  courses: [{ id: 'c1', name: '有限元分析及应用', code: 'ME304', term: '2026-2027-1' }],
  assignments: [
    { id: 'asg_urgent', title: '有限元实验三报告', courseId: 'c1', dueAt: dueSoonIso, status: 'todo' }
  ],
  todos: [
    { id: 'td_1', title: '打印期末复习提纲', done: false, priority: 'high' }
  ],
  notes: [],
  settings: { theme: 'light', wallpaper: 'none', blur: 'strong', ssoUrl: 'https://course-online.chd.edu.cn' }
}));
win.localStorage.setItem('glassclass.reminders.v1', JSON.stringify({
  enabled: true, classLeadMin: 15, liveCapsule: true, mutedCourses: []
}));

win.GlassClassHost = {
  hapticKind: (k) => calls.push(['hapticKind', k]),
  previewLiveCapsule: (ph, c, r) => { calls.push(['previewLiveCapsule', ph, c, r]); return true; },
  openFlymeChannelSettings: (ch) => calls.push(['openFlymeChannelSettings', ch]),
  openQuickNoteWindow: (c, b) => calls.push(['openQuickNoteWindow', c, b]),
  getLiveCapsuleStatus: () => JSON.stringify({
    isFlyme: true, flymeVersion: 'Flyme 12.7', supportsMengine: true,
    notificationsEnabled: true, modeLabel: '已识别魅族 Flyme 12.7 · 实况胶囊与 mEngine 协议就绪'
  }),
  scheduleReminders: () => {},
  scheduleClassSilence: () => {},
  scheduleLiveCapsules: () => {},
  syncWidget: (json) => calls.push(['syncWidget', json])
};

win.eval(bundleJs);
win.eval(appJs);
const T = win.__GC_TEST__;
const doc = win.document;

// 7a. Urgent <=2h DDL scheduled into live capsules
const slots = T.computeLiveCapsuleSlots();
check('computeLiveCapsuleSlots schedules <=2h urgent assignment as kind=ddl live capsule',
  slots.some(s => s.kind === 'ddl' && s.course === '有限元实验三报告' && s.endAt > s.startAt));

// 7b. Flyme Freeform mode toggle
win.__GC_FREEFORM__(true);
const freeformOn = doc.body.classList.contains('is-freeform');
win.__GC_FREEFORM__(false);
const freeformOff = !doc.body.classList.contains('is-freeform');
check('__GC_FREEFORM__ toggles body.is-freeform compact mode cleanly', freeformOn && freeformOff);

// 7c. QuickNote / Global Highlight -> db.notes + SM-2 flashcard
const qAdded = win.__GC_QUICK_NOTES__(JSON.stringify([
  { courseName: '有限元分析及应用', title: '划词摘录', body: '#考点 刚度矩阵必对称且半正定', makeFlashcard: true }
]));
const savedQ = T.db.notes.find(n => n.body && n.body.includes('刚度矩阵必对称且半正定'));
const savedFc = T.readFlashcards().find(f => f.a && f.a.includes('刚度矩阵必对称且半正定'));
check('__GC_QUICK_NOTES__ persists note with courseId and auto-generates SM-2 flashcard',
  qAdded === 1 && savedQ && savedQ.courseId === 'c1' && !!savedFc);

// 7d. Desktop Widget interactive check-off sync
const wChanged = win.__GC_WIDGET_TOGGLES__(JSON.stringify([
  { id: 'asg_urgent', kind: 'assignment', title: '有限元实验三报告' },
  { id: 'td_1', kind: 'todo', title: '打印期末复习提纲' }
]));
const asgDone = T.db.assignments.find(a => a.id === 'asg_urgent').status === 'done';
const tdDone = T.db.todos.find(t => t.id === 'td_1').done === true;
check('__GC_WIDGET_TOGGLES__ syncs Flyme desktop widget check-offs to db.assignments & db.todos',
  wChanged === 2 && asgDone && tdDone);

// 7e. Settings Meizu 21 Hub interactive controls
calls.length = 0;
T.page('settings');
const remFold = doc.querySelector('details[data-fold="reminders"]');
if (remFold) remFold.open = true;
doc.querySelector('[data-act="capsule-preview"][data-phase="ddl"]').click();
doc.querySelector('[data-act="capsule-preview"][data-phase="progress"]').click();
doc.querySelector('[data-act="open-flyme-channel"]').click();
doc.querySelector('[data-act="open-quick-note-win"]').click();
doc.querySelector('[data-act="test-mengine"][data-kind="crown"]').click();
check('Settings Meizu 21 × Flyme 12.7 Hub triggers DDL/progress capsules, Aicy Ring channel, QuickNote & mEngine crown haptic',
  calls.some(c => c[0] === 'previewLiveCapsule' && c[1] === 'ddl') &&
  calls.some(c => c[0] === 'previewLiveCapsule' && c[1] === 'progress') &&
  calls.some(c => c[0] === 'openFlymeChannelSettings' && c[1] === 'glassclass_urgent_ddl') &&
  calls.some(c => c[0] === 'openQuickNoteWindow') &&
  calls.some(c => c[0] === 'hapticKind' && c[1] === 'crown'));

console.log(`\nSummary: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
