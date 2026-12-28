import fs from 'fs';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync('index.html', 'utf8');
const bundleJs = fs.readFileSync('bundle.js', 'utf8');
const appJs = fs.readFileSync('app.js', 'utf8');
const manifestXml = fs.readFileSync('../project/android-app/AndroidManifest.xml', 'utf8');
const bootJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/BootReceiver.java', 'utf8');
const mainJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/MainActivity.java', 'utf8');
const capsuleJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/ClassLiveCapsuleReceiver.java', 'utf8');
const capsuleIcon = fs.readFileSync('../project/android-app/res/drawable/ic_capsule_class.xml', 'utf8');

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  PASS ', name); pass++; }
  else { console.error('  FAIL ', name, detail || ''); fail++; }
}

const calls = [];
const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
const win = dom.window;
win.scrollTo = () => {};

const today = new Date();
const todayWd = today.getDay() === 0 ? 7 : today.getDay();
const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
const tomIso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
const mon = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (todayWd - 1) - 15 * 7);
const semStart = `${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, '0')}-${String(mon.getDate()).padStart(2, '0')}`;

win.localStorage.setItem('glassclass.db.v1', JSON.stringify({
  schema: 1, source: 'local-demo', courses: [], assignments: [], todos: [], notes: [],
  settings: { theme: 'light', wallpaper: 'none', blur: 'strong', ssoUrl: 'https://course-online.chd.edu.cn' }
}));
win.localStorage.setItem('glassclass.timetable.v1', JSON.stringify({
  title: '2026秋', currentWeek: 16, totalWeeks: 20, semesterStart: semStart, weekSchema: 2,
  entries: [
    { name: '有限元分析及应用', teacher: '张教授', room: 'WM3102', weekday: (todayWd % 7) + 1, start: 1, end: 2, weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18] },
    { name: '被静音选修课', teacher: '某老师', room: 'A101', weekday: (todayWd % 7) + 1, start: 3, end: 4, weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18] }
  ]
}));
win.localStorage.setItem('glassclass.exams.v1', JSON.stringify([
  { course: '机械设计', date: tomIso, time: '14:00-16:00', room: '渭水WM1201', seat: '21' }
]));
win.localStorage.setItem('glassclass.reminders.v1', JSON.stringify({
  enabled: true, classLeadMin: 15, liveCapsule: true, mutedCourses: ['被静音选修课']
}));

win.GlassClassHost = {
  scheduleReminders: () => {},
  scheduleClassSilence: () => {},
  scheduleLiveCapsules: (json) => calls.push(['scheduleLiveCapsules', json]),
  previewLiveCapsule: (ph, c, r) => { calls.push(['previewLiveCapsule', ph, c, r]); return true; },
  dismissLiveCapsule: () => calls.push(['dismissLiveCapsule']),
  getLiveCapsuleStatus: () => JSON.stringify({
    isFlyme: true, flymeVersion: 'Flyme 12.7', isAndroid16: true, canPostPromoted: true,
    notificationsEnabled: true, modeLabel: '已识别魅族 Flyme 12.7 · 实况胶囊协议就绪'
  }),
  openLiveNotificationSettings: () => calls.push(['openLiveNotificationSettings']),
  syncWidget: () => {}
};

win.eval(bundleJs);
win.eval(appJs);
const T = win.__GC_TEST__;
const doc = win.document;

console.log('1. Native Flyme 12 & Android 16 Live Capsule Protocol Verification');
check('AndroidManifest declares flyme.permission.READ_NOTIFICATION_LIVE_STATE, POST_PROMOTED_NOTIFICATIONS & ClassLiveCapsuleReceiver',
  manifestXml.includes('flyme.permission.READ_NOTIFICATION_LIVE_STATE') &&
  manifestXml.includes('android.permission.POST_PROMOTED_NOTIFICATIONS') &&
  manifestXml.includes('android:name=".ClassLiveCapsuleReceiver"'));

check('ClassLiveCapsuleReceiver writes verbatim Flyme 11/12 live capsule Bundle keys',
  capsuleJava.includes('putBoolean("is_live", true)') &&
  capsuleJava.includes('putInt("notification.live.operation", 0)') &&
  capsuleJava.includes('putInt("notification.live.type", 2)') &&
  capsuleJava.includes('putBundle("notification.live.capsule", capsuleBundle)') &&
  capsuleJava.includes('notification.live.capsuleStatus') &&
  capsuleJava.includes('notification.live.capsuleType') &&
  capsuleJava.includes('notification.live.capsuleContent') &&
  capsuleJava.includes('notification.live.capsuleIcon') &&
  capsuleJava.includes('notification.live.capsuleBgColor') &&
  capsuleJava.includes('notification.live.capsuleContentColor'));

check('ClassLiveCapsuleReceiver bridges Android 16 Live Updates safely via reflection & provides QR/Timetable/Dismiss actions',
  capsuleJava.includes('setRequestPromotedOngoing') &&
  capsuleJava.includes('setShortCriticalText') &&
  capsuleJava.includes('Notification$ProgressStyle') &&
  capsuleJava.includes('"qr_scan"') &&
  capsuleJava.includes('ACTION_DISMISS') &&
  capsuleJava.includes('setUsesChronometer(true)') &&
  !capsuleJava.includes('setColorized(true)'));

check('BootReceiver restores live capsules after reboot & vector capsule icon exists',
  bootJava.includes('ClassLiveCapsuleReceiver.rescheduleFromStore') &&
  mainJava.includes('scheduleLiveCapsules') &&
  mainJava.includes('previewLiveCapsule') &&
  mainJava.includes('openLiveNotificationSettings') &&
  capsuleIcon.includes('<vector') && capsuleIcon.includes('#FFFFFFFF'));

console.log('2. Frontend Live Capsule Scheduler & Settings Interactive Controls');
check('computeLiveCapsuleSlots schedules both unmuted classes and upcoming exams with room/seat & excludes muted courses', (() => {
  const slots = T.computeLiveCapsuleSlots();
  const hasCls = slots.some((s) => s.kind === 'class' && s.course === '有限元分析及应用' && s.room === 'WM3102' && s.leadAt === s.startAt - 15 * 60000);
  const hasExam = slots.some((s) => s.kind === 'exam' && s.course === '机械设计' && s.seat === '21' && s.leadAt === s.startAt - 45 * 60000);
  const excludedMuted = !slots.some((s) => s.course === '被静音选修课');
  return hasCls && hasExam && excludedMuted;
})());

check('Settings displays detected Meizu Flyme 12.7 status and triggers live preview, dismiss, permission & toggle', (() => {
  T.page('settings');
  const remFold = doc.querySelector('details[data-fold="reminders"]');
  if (remFold) remFold.open = true;
  const hasFlymeText = doc.body.textContent.includes('已识别魅族 Flyme 12.7');
  doc.querySelector('[data-act="capsule-preview"][data-phase="pre"]').click();
  doc.querySelector('[data-act="capsule-preview"][data-phase="live"]').click();
  doc.querySelector('[data-act="capsule-dismiss"]').click();
  doc.querySelector('[data-act="open-live-notif-settings"]').click();
  doc.querySelector('[data-act="rem-toggle-capsule"]').click();
  const afterOff = T.computeLiveCapsuleSlots();
  const okCalls =
    calls.some((c) => c[0] === 'previewLiveCapsule' && c[1] === 'pre' && c[2] === '有限元分析及应用') &&
    calls.some((c) => c[0] === 'previewLiveCapsule' && c[1] === 'live') &&
    calls.some((c) => c[0] === 'dismissLiveCapsule') &&
    calls.some((c) => c[0] === 'openLiveNotificationSettings') &&
    afterOff.length === 0;
  return hasFlymeText && okCalls;
})());

console.log(`\nSummary: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
