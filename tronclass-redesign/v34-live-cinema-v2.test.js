import fs from 'fs';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync('index.html', 'utf8');
const bundleJs = fs.readFileSync('bundle.js', 'utf8');
const appJs = fs.readFileSync('app.js', 'utf8');
const liveJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/LivePlayerActivity.java', 'utf8');
const mainJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/MainActivity.java', 'utf8');

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  PASS ', name); pass++; }
  else { console.error('  FAIL ', name, detail || ''); fail++; }
}

console.log('1. Plan A — 0ms Native Cinema Shell, Headless Sniffer, Custom Gestures & Dual-Camera PiP');
check('Mounts native dark cinema shell at 0ms and runs headless background WebView sniffer',
  liveJava.includes('ensureNativeShell();') &&
  liveJava.includes('showNativeStage();') &&
  liveJava.includes('startHeadlessSniff(') &&
  liveJava.includes('web.setVisibility(View.INVISIBLE)') &&
  liveJava.includes('buildStagePosterOverlay()'));

check('Eliminates ancient Android MediaController completely',
  !liveJava.includes('new MediaController(') &&
  !liveJava.includes('import android.widget.MediaController'));

check('Provides custom Apple-style translucent cinema overlay with SeekBar, speed & fullscreen',
  liveJava.includes('buildCustomCinemaOverlay()') &&
  liveJava.includes('cinemaOverlay') &&
  liveJava.includes('ovSeekBar') &&
  liveJava.includes('ovSpeedBtn') &&
  liveJava.includes('ovFullBtn'));

check('Supports cinema gestures: double-tap +/-15s & play/pause, horizontal scrub, brightness & volume',
  liveJava.includes('installCinemaGestures()') &&
  liveJava.includes('onDoubleTap(') &&
  liveJava.includes('seekRelative(-15000)') &&
  liveJava.includes('seekRelative(15000)') &&
  liveJava.includes('screenBrightness') &&
  liveJava.includes('AudioManager.STREAM_MUSIC') &&
  liveJava.includes('gestureHud'));

check('Supports Dual-Camera corner PiP sub-window (muted secondary stream + Z-order overlay + tap to swap main/sub)',
  liveJava.includes('buildDualCamSubWindow()') &&
  liveJava.includes('dualCamBox') &&
  liveJava.includes('dualCamVideo') &&
  liveJava.includes('dualCamVideo.setZOrderMediaOverlay(true)') &&
  liveJava.includes('mp.setVolume(0f, 0f)') &&
  liveJava.includes('swapDualCamera()') &&
  liveJava.includes('toggleDualCamera()'));

// Static crash guard: no child View may ever be added via both addWithGap() and addView()
const gapVars = [...liveJava.matchAll(/addWithGap\(\s*([A-Za-z0-9_]+)\s*,\s*([A-Za-z0-9_]+)\s*\)/g)];
const dupAddViews = gapVars.filter(m => new RegExp(`${m[1]}\\.addView\\(\\s*${m[2]}\\b`).test(liveJava));
check('Zero duplicate addWithGap + addView parent-attachment crash bugs in LivePlayerActivity',
  gapVars.length >= 6 && dupAddViews.length === 0,
  dupAddViews.map(m => `${m[1]}.${m[2]}`).join(', '));

check('Preserves system Picture-in-Picture (PiP) controls',
  liveJava.includes('enterPipMode()') &&
  liveJava.includes('new Rational(16, 9)') &&
  liveJava.includes('onUserLeaveHint()') &&
  liveJava.includes('onPictureInPictureModeChanged(') &&
  liveJava.includes('ACTION_PIP_CONTROL'));

console.log('2. Plan B — Fallback Web Mode Video/Iframe Portal Extraction & Overview Scale Toggle');
check('Extracts cramped video/iframe into 100vw x 16:9 #gc-video-portal and offers overview scale toggle',
  liveJava.includes('#gc-video-portal') &&
  liveJava.includes('portalExtract(') &&
  liveJava.includes('toggleWebOverviewScale()') &&
  liveJava.includes('webOverviewMode') &&
  liveJava.includes('webScaleBtn') &&
  liveJava.includes('guard++<60'));

console.log('3. Plan C — 3-Tab Native Classroom Workbench & MainActivity Live Notes Bridge');
check('Builds 3-tab workbench (课堂详情 / 时间戳随记 / 本课课件) and opens FilePreviewActivity directly',
  liveJava.includes('buildWorkbenchTabs()') &&
  liveJava.includes('课堂详情') &&
  liveJava.includes('时间戳随记') &&
  liveJava.includes('本课课件') &&
  liveJava.includes('addTimestampedNote()') &&
  liveJava.includes('consumePendingLiveNotes(') &&
  liveJava.includes('FilePreviewActivity.class'));

check('MainActivity.onResume drains LivePlayerActivity pending notes into window.__GC_LIVE_NOTES__',
  mainJava.includes('LivePlayerActivity.consumePendingLiveNotes(getApplicationContext())') &&
  mainJava.includes('window.__GC_LIVE_NOTES__'));

console.log('4. Runtime JSDOM — Launch Payload Enrichment & Live Notes Roundtrip Sync');
const openLiveCalls = [];
const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
const win = dom.window;
win.scrollTo = () => {};

win.localStorage.setItem('glassclass.db.v1', JSON.stringify({
  schema: 1, source: 'local-demo',
  courses: [
    { id: 'c101', name: '有限元分析及应用', code: 'ME304', term: '2026-2027-1', instructor: '张教授' }
  ],
  assignments: [],
  todos: [],
  notes: [
    { id: 'n1', title: '有限元回放 · [14:32]', courseId: 'c101', body: '#课堂回放 [14:32]\n刚度矩阵奇异性处理方法', updatedAt: new Date().toISOString() },
    { id: 'n2', title: '其他课随记', courseId: 'c999', body: '不应混入有限元课', updatedAt: new Date().toISOString() }
  ],
  settings: { theme: 'light', wallpaper: 'none', blur: 'strong', ssoUrl: 'https://course-online.chd.edu.cn' }
}));
win.localStorage.setItem('glassclass.offline_cw.v1', JSON.stringify([
  { key: 'c101:501', courseId: 'c101', courseName: '有限元分析及应用', uploadId: '501', name: '第09讲_高斯积分.pdf', localPath: '/data/cw/501.pdf', size: 1200000 },
  { key: 'c999:502', courseId: 'c999', courseName: '复变函数', uploadId: '502', name: '留数定理.pdf', localPath: '/data/cw/502.pdf', size: 800000 }
]));

win.GlassClassHost = {
  openLiveEx: (primary, fallback, title, extraJson) => openLiveCalls.push({ primary, fallback, title, extraJson }),
  listOfflineCourseware: () => win.localStorage.getItem('glassclass.offline_cw.v1'),
  hapticKind: () => {},
  scheduleReminders: () => {},
  scheduleClassSilence: () => {},
  scheduleLiveCapsules: () => {},
  syncWidget: () => {}
};

win.eval(bundleJs);
win.eval(appJs);
const T = win.__GC_TEST__;

await T.launchLiveActivity({
  courseId: 'c101',
  courseName: '有限元分析及应用',
  activityId: 'act888',
  title: '2026-12-28-有限元分析及应用',
  url: 'https://stream.chd.edu.cn/live/main.m3u8'
});

check('launchLiveActivity calls openLiveEx with enriched courseId, courseName, courseware & timestamped notes',
  openLiveCalls.length === 1 && (() => {
    const ex = JSON.parse(openLiveCalls[0].extraJson);
    return ex.courseId === 'c101' &&
      ex.courseName === '有限元分析及应用' &&
      ex.streams.length === 1 &&
      ex.courseware.length === 1 &&
      ex.courseware[0].name === '第09讲_高斯积分.pdf' &&
      ex.courseware[0].localPath === '/data/cw/501.pdf' &&
      ex.notes.length === 1 &&
      ex.notes[0].timeSec === 872 &&
      ex.notes[0].stamp === '14:32' &&
      ex.notes[0].text.includes('刚度矩阵奇异性处理方法');
  })(), openLiveCalls[0] ? openLiveCalls[0].extraJson : 'no call');

const incomingPayload = JSON.stringify([
  {
    courseId: 'c101',
    courseName: '有限元分析及应用',
    lectureTitle: '2026-12-28-有限元分析及应用',
    timeSec: 1085,
    stamp: '18:05',
    text: '期末必考：等参单元雅可比矩阵行列式必须大于零',
    createdAt: Date.now()
  }
]);
const added1 = win.__GC_LIVE_NOTES__(incomingPayload);
const added2 = win.__GC_LIVE_NOTES__(incomingPayload); // idempotent dedup
const syncedNote = T.db.notes.find(n => n.body && n.body.includes('雅可比矩阵行列式'));

check('window.__GC_LIVE_NOTES__ persists native timestamped note to db.notes with #课堂回放 and deduplicates',
  added1 === 1 &&
  added2 === 0 &&
  syncedNote &&
  syncedNote.courseId === 'c101' &&
  syncedNote.title.includes('[18:05]') &&
  syncedNote.body.includes('#课堂回放 [18:05]') &&
  syncedNote.body.includes('等参单元雅可比矩阵行列式必须大于零'));

console.log(`\nSummary: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
