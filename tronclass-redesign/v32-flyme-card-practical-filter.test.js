import fs from 'fs';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync('index.html', 'utf8');
const bundleJs = fs.readFileSync('bundle.js', 'utf8');
const appJs = fs.readFileSync('app.js', 'utf8');
const capsuleJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/ClassLiveCapsuleReceiver.java', 'utf8');
const cardXml = fs.readFileSync('../project/android-app/res/layout/notif_live_class_card.xml', 'utf8');
const lightColors = fs.readFileSync('../project/android-app/res/values/colors.xml', 'utf8');
const darkColors = fs.readFileSync('../project/android-app/res/values-night/colors.xml', 'utf8');

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  PASS ', name); pass++; }
  else { console.error('  FAIL ', name, detail || ''); fail++; }
}

console.log('1. Flyme 12.7 Expanded Live Card (RemoteViews Detail Layout & Light/Dark Theme)');
check('notif_live_class_card.xml defines status, countdown, title, primary/secondary meta, progress bar, and 3 action buttons',
  cardXml.includes('live_card_status') &&
  cardXml.includes('live_card_countdown') &&
  cardXml.includes('live_card_title') &&
  cardXml.includes('live_card_meta_primary') &&
  cardXml.includes('live_card_meta_secondary') &&
  cardXml.includes('live_card_progress') &&
  cardXml.includes('live_btn_qr') &&
  cardXml.includes('live_btn_open') &&
  cardXml.includes('live_btn_dismiss'));
check('Day/night color palettes exist for expanded live card readability',
  lightColors.includes('live_card_ink') && darkColors.includes('live_card_ink'));
check('ClassLiveCapsuleReceiver attaches custom RemoteViews on Flyme and avoids blank Chronometer template',
  capsuleJava.includes('buildExpandedCardRemoteViews') &&
  capsuleJava.includes('setCustomContentView(rv)') &&
  capsuleJava.includes('setCustomBigContentView(rv)') &&
  capsuleJava.includes('setCustomHeadsUpContentView(rv)') &&
  capsuleJava.includes('cleanRoomName('));
check('ClassLiveCapsuleReceiver has native long-practical guard for 课程设计 / 实习 / >=4.5h blocks',
  capsuleJava.includes('isLongPracticalSlot') &&
  capsuleJava.includes('课程设计') &&
  capsuleJava.includes('MAX_NORMAL_CLASS_MS'));

console.log('2. Runtime Long Practical / Design Course Filtering & Rich Slot Metadata');
const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
const win = dom.window;
win.scrollTo = () => {};

const now = new Date();
const todayWd = now.getDay() === 0 ? 7 : now.getDay();
const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (todayWd - 1) - 16 * 7);
const semStart = `${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, '0')}-${String(mon.getDate()).padStart(2, '0')}`;

win.localStorage.setItem('glassclass.db.v1', JSON.stringify({
  schema: 1, source: 'local-demo',
  courses: [], assignments: [], todos: [], notes: [],
  settings: { theme: 'light', wallpaper: 'none', blur: 'strong', ssoUrl: 'https://course-online.chd.edu.cn' }
}));
win.localStorage.setItem('glassclass.timetable.v1', JSON.stringify({
  title: '2026秋', currentWeek: 17, totalWeeks: 20, semesterStart: semStart, weekSchema: 2,
  entries: [
    { name: '机械设计课程设计', teacher: '赵老师', room: 'b635-本科', weekday: todayWd, start: 1, end: 8, weeks: [16, 17, 18] },
    { name: '冷加工实习', teacher: '工程中心', room: '实训楼', weekday: todayWd, start: 1, end: 6, weeks: [16, 17] },
    { name: '有限元分析及应用', teacher: '张教授', room: 'WM3102（本科）', weekday: todayWd, start: 9, end: 10, weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18] }
  ]
}));

win.GlassClassHost = {
  scheduleReminders: () => {},
  scheduleClassSilence: () => {},
  scheduleLiveCapsules: () => {},
  syncWidget: () => {}
};

win.eval(bundleJs);
win.eval(appJs);
const T = win.__GC_TEST__;
const doc = win.document;

check('isLongPracticalCourse flags 机械设计课程设计, 冷加工实习, and >=5-period blocks, but keeps normal lectures',
  T.isLongPracticalCourse({ name: '机械设计课程设计', start: 1, end: 2 }) === true &&
  T.isLongPracticalCourse({ name: '冷加工实习', start: 1, end: 4 }) === true &&
  T.isLongPracticalCourse({ name: '普通实验全天班', start: 1, end: 6 }) === true &&
  T.isLongPracticalCourse({ name: '有限元分析及应用', start: 9, end: 10 }) === false);

// Simulate 08:30 AM today (during 机械设计课程设计 1-8 periods, before 有限元 9-10 periods)
const morning = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 8, 30, 0);
const caps = T.computeLiveCapsuleSlots(morning);
const rems = T.computeReminderSchedule(morning);
const liveSess = T.getLiveClassSession(morning);

check('computeLiveCapsuleSlots skips 机械设计课程设计 & 冷加工实习, keeps normal 有限元分析及应用 with full detail metadata',
  !caps.some((c) => c.course.includes('课程设计') || c.course.includes('实习')) &&
  caps.some((c) => c.course === '有限元分析及应用' && c.sectionText.includes('9–10') && c.weeksText.includes('周') && c.teacher === '张教授'));

check('computeReminderSchedule skips multi-week practical/design courses by default',
  !rems.some((r) => r.title.includes('课程设计') || r.title.includes('实习')) &&
  rems.some((r) => r.title.includes('有限元分析及应用')));

check('getLiveClassSession ignores full-day practical/design blocks so Home Hero is not stuck all day',
  liveSess === null || !liveSess.entry.name.includes('课程设计'));

// Verify Settings toggle lets user opt back in if ever desired
T.page('settings');
const practToggle = doc.querySelector('[data-act="rem-toggle-practical"]');
check('Settings exposes toggle to skip/allow practical & design courses (default ON)',
  !!practToggle && practToggle.getAttribute('aria-pressed') === 'true');
practToggle.click();
const capsAfterOptIn = T.computeLiveCapsuleSlots(morning);
check('Toggling practical skip OFF allows practical courses if explicitly requested',
  capsAfterOptIn.some((c) => c.course === '机械设计课程设计' && c.allowLongPractical === true));

console.log(`\nSummary: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
