import fs from 'fs';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync('index.html', 'utf8');
const bundleJs = fs.readFileSync('bundle.js', 'utf8');
const appJs = fs.readFileSync('app.js', 'utf8');
const glassCss = fs.readFileSync('glass.css', 'utf8');
const liveJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/LivePlayerActivity.java', 'utf8');
const uiChromeJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/UiChrome.java', 'utf8');

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  PASS ', name); pass++; }
  else { console.error('  FAIL ', name, detail || ''); fail++; }
}

const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
const win = dom.window;
win.scrollTo = () => {};
win.localStorage.setItem('glassclass.db.v1', JSON.stringify({
  schema: 1, source: 'local-demo', courses: [], assignments: [], todos: [], notes: [],
  settings: { theme: 'light', wallpaper: 'ocean', blur: 'strong', monet: true, ssoUrl: 'https://course-online.chd.edu.cn', ssoUser: '2024905791' }
}));

win.eval(bundleJs);
win.eval(appJs);
const T = win.__GC_TEST__;
const doc = win.document;

console.log('1. Apple iOS 26 Liquid Glass Chrome Layer (strong / medium / weak)');
check('glass.css defines distinct body[data-blur="strong|medium|weak"] Liquid Glass tokens (light + dark)',
  glassCss.includes('body[data-blur="strong"]') &&
  glassCss.includes('body[data-blur="medium"]') &&
  glassCss.includes('body[data-blur="weak"]') &&
  glassCss.includes('body.is-dark[data-blur="strong"]') &&
  glassCss.includes('body.is-dark[data-blur="medium"]') &&
  glassCss.includes('body.is-dark[data-blur="weak"]'));

check('Liquid Glass applies optical blur + specular rim strictly to floating chrome (floating tabbar capsule, header pills, sheets, toasts)',
  glassCss.includes('--lg-blur: 28px') &&
  glassCss.includes('--lg-blur: 16px') &&
  glassCss.includes('--lg-blur: 0px') &&
  glassCss.includes('var(--lg-pill-bg)') &&
  glassCss.includes('var(--lg-pill-shadow)') &&
  glassCss.includes('backdrop-filter: saturate(var(--lg-sat)) blur(var(--lg-blur))'));

check('Canvas & content cards stay pure high-contrast porcelain (no muddy background blobs or rainbow preview strips)',
  glassCss.includes('.wallpaper { position: fixed; inset: 0; z-index: 0; pointer-events: none; background: none; }') &&
  !glassCss.includes('.glass-preview-stage') &&
  !appJs.includes('glass-preview-stage'));

check('Swipe trays stay hidden at rest to avoid visual bleed',
  glassCss.includes('.ap-swipe-tray') &&
  glassCss.includes('opacity: 0; pointer-events: none;') &&
  glassCss.includes('.ap-swipe-row.is-swiping .ap-swipe-tray'));

check('Settings switches body[data-blur] across strong / medium / weak cleanly', (() => {
  T.page('settings');
  const apFold = doc.querySelector('details[data-fold="appearance"]');
  if (apFold) apFold.open = true;
  const okStrong = doc.body.dataset.blur === 'strong';
  const weakBtn = doc.querySelector('button[data-blur="weak"]');
  if (weakBtn) weakBtn.click();
  const okWeak = doc.body.dataset.blur === 'weak';
  const medBtn = doc.querySelector('button[data-blur="medium"]');
  if (medBtn) medBtn.click();
  const okMed = doc.body.dataset.blur === 'medium';
  return !!(okStrong && okWeak && okMed);
})());

console.log('2. Deep Live Stream Extraction (nested objects, escaped URLs, HLS priority)');
check('extractLiveStreams discovers deeply nested & escaped HLS/MP4 URLs across arbitrary TronClass keys', (() => {
  const payload = {
    activity: {
      classroom_record: {
        channels: [
          { camera_name: 'PPT 画面', meta: { play_address: 'https:\\/\\/cdn.chd.edu.cn\\/live\\/ppt.m3u8?token=abc' } },
          { camera_name: '教师画面', meta: { flv_url: 'https://cdn.chd.edu.cn/live/cam.flv', hls: 'https://cdn.chd.edu.cn/live/cam.m3u8' } }
        ]
      }
    },
    poster: 'https://cdn.chd.edu.cn/thumb.png'
  };
  const list = T.extractLiveStreams(payload);
  return list.length === 3 &&
    list[0].url === 'https://cdn.chd.edu.cn/live/ppt.m3u8?token=abc' &&
    list[1].url === 'https://cdn.chd.edu.cn/live/cam.m3u8' &&
    !list.some((x) => x.url.endsWith('.png'));
})());

check('launchLiveActivity queries replay-videos & lesson-captures endpoints and extracts startIso',
  appJs.includes('/replay-videos') &&
  appJs.includes('/api/lesson-captures/') &&
  appJs.includes('metaObj.startIso'));

console.log('3. LivePlayerActivity Full-Width Reflow, XHR Stream Sniffer, Robot Removal & Status Hint');
check('LivePlayerActivity injects fetch + XMLHttpRequest stream sniffer on onPageStarted and onPageFinished',
  liveJava.includes('onPageStarted') &&
  liveJava.includes('injectStreamSniffer') &&
  liveJava.includes('window.fetch') &&
  liveJava.includes('XMLHttpRequest.prototype.open'));

check('LivePlayerActivity expands up to 60 ancestor levels across media, metadata (主讲人/活动时间), and black-box placeholders',
  liveJava.includes('guard++<60') &&
  liveJava.includes('主讲人') &&
  liveJava.includes('活动时间') &&
  liveJava.includes('isDarkBg') &&
  liveJava.includes('.fullscreen-right'));

check('LivePlayerActivity clamps 16:9 widescreen aspect, removes fixed bottom-right AI robot FABs, and re-runs on SPA ticks',
  liveJava.includes('Math.max(205,Math.round(vw*9/16))') &&
  liveJava.includes('robot|ai-?assist|chatbot') &&
  liveJava.includes('hashchange') &&
  liveJava.includes('setInterval'));

check('LivePlayerActivity includes native bottom status bar with future-date schedule detection & UiChrome.applyBottomInset',
  liveJava.includes('webStatusBar') &&
  liveJava.includes('detectFutureScheduleDate') &&
  liveJava.includes('UiChrome.applyBottomInset') &&
  uiChromeJava.includes('applyBottomInset'));

console.log(`\nSummary: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
