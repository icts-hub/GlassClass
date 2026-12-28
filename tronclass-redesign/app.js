/* ============================================================================
   GlassClass — Flagship Apple Liquid Glass & Fluid Motion Engine
   True Damping/Response Springs · Momentum Projection · Rubber-Banding
   Pointer Capture Scrubbing · 100% Native Bridge & Data Layer Compatible
   ========================================================================== */
(function () {
  var GC = window.GC || {};
  var S = GC.store;
  var mem = GC.createMemoryStorage;
  var storage = (function () {
    try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return localStorage; }
    catch (e) { return mem(); }
  })();

  var loaded = S.load(storage);
  var db = loaded.db;
  var storeError = loaded.error;
  var page = 'home';
  var prevPage = 'home';
  var ASG_FILTER = 'todo';
  var editing = null;
  var WALLPAPER_KEY = 'glassclass.wallpaper.v1';
  var PALETTE_KEY = 'glassclass.palette.v1';
  var TT_KEY = 'glassclass.timetable.v1';
  var EXAMS_KEY = 'glassclass.exams.v1';
  var REMINDERS_KEY = 'glassclass.reminders.v1';
  var GRADES_KEY = 'glassclass.grades.v1';
  var RECEIPTS_KEY = 'glassclass.receipts.v1';
  var HW_PREFS_KEY = 'glassclass.hwprefs.v1';
  var FLASHCARDS_KEY = 'glassclass.flashcards.v1';
  var AI_KEY = 'glassclass.ai.v1';
  var NOTE_PHOTOS_KEY = 'glassclass.notephotos.v1';
  var SWR_KEY = 'glassclass.swr.v1';
  var OFFLINE_CW_KEY = 'glassclass.offline_cw.v1';
  var FREEROOMS_KEY = 'glassclass.freerooms.v1';
  var SCHEDULE_KEY = 'glassclass.schedule.v1';
  var ONBOARD_KEY = 'glassclass.onboard.v1';
  var READER_KEY = 'glassclass.reader.v1';
  var SPRINT_KEY = 'glassclass.sprint.v1';
  var ARCHIVE_KEY = 'glassclass.term_archives.v1';
  var COURSE_CACHE_KEY = 'glassclass.course_cache.v1';
  var DIFF_SNAP_KEY = 'glassclass.diff_snap.v1';
  var DIFF_BADGE_KEY = 'glassclass.diff_badges.v1';
  var COURSE_PREFS_KEY = 'glassclass.course_prefs.v1';
  var DEFAULT_EAMS_URL = 'http://bkjw.chd.edu.cn/eams/home.action';
  var DEFAULT_OTA_REPO = 'icts-hub/GlassClass';
  var DEFAULT_OTA_FEED = 'https://github.com/icts-hub/GlassClass/releases/latest/download/ota-manifest.json';
  var DEFAULT_OTA_MIRROR = 'https://gh-proxy.com/';
  var APP_FALLBACK_VERSION = {
    versionName: '0.17.0',
    versionCode: 42,
    bundledWebVersion: '0.17.0.1',
    activeWebVersion: '0.17.0.1',
    usingWebOta: false,
    webOtaVerified: true,
    lastRollbackReason: '',
    repo: DEFAULT_OTA_REPO,
    defaultFeedUrl: DEFAULT_OTA_FEED,
    channel: 'stable',
    releaseNotes: '统一版本管理与双层 OTA 更新（Web 秒级热更 + APK 整包 SHA-256 校验）'
  };
  var OTA = { checking: false, downloading: false, stage: '', pct: 0, doneBytes: 0, totalBytes: 0, result: null, error: '', silent: false };
  var monetExtracting = false;
  var TT = { week: null, mode: 'grid' };
  var NOTE_FILTER = 'all';
  var NOTE_TAG_FILTER = 'all';
  var ASG_TAG_FILTER = 'all';
  var VIEWING_ARCHIVE_ID = null;
  var GRADE_VIEW = { query: '', sort: 'term-desc', term: 'all', failOnly: false };
  var draftPass = '';
  var TAB_SCROLL = {};
  var SETTINGS_OPEN = { account: false, reminders: false, schedule: false, appearance: false, ai: false, system: false, about: false };
  var pendingBgRender = false;
  var DIAG_LOG = [];
  var ACTIVE_UNDO = null;
  var CONFIRM_CALLBACK = null;
  var NAV_DIR = 'tab';
  var MAIN_TABS = { home: 1, timetable: 1, assignments: 1, courses: 1, notes: 1 };
  var IS_OFFLINE = (typeof navigator !== 'undefined' && navigator.onLine === false);
  var LIVE_ROLLCALL = null;
  var LAST_RC_PROBE = 0;
  var ASG_DONE_OPEN = false;
  var HIDDEN_COURSES_OPEN = false;

  var BELL_PRESETS = {
    standard: {
      label: '标准作息（08:00 / 14:00）',
      periods: [
        ['08:00', '08:45'], ['08:55', '09:40'], ['10:10', '10:55'], ['11:05', '11:50'],
        ['14:00', '14:45'], ['14:55', '15:40'], ['16:00', '16:45'], ['16:55', '17:40'],
        ['19:00', '19:45'], ['19:55', '20:40'], ['20:50', '21:35'], ['21:40', '22:25']
      ]
    },
    summer: {
      label: '夏令时（08:00 / 14:30）',
      periods: [
        ['08:00', '08:45'], ['08:55', '09:40'], ['10:10', '10:55'], ['11:05', '11:50'],
        ['14:30', '15:15'], ['15:25', '16:10'], ['16:30', '17:15'], ['17:25', '18:10'],
        ['19:30', '20:15'], ['20:25', '21:10'], ['21:20', '22:05'], ['22:10', '22:55']
      ]
    },
    compact: {
      label: '紧凑作息（08:30 / 13:30）',
      periods: [
        ['08:30', '09:15'], ['09:25', '10:10'], ['10:30', '11:15'], ['11:25', '12:10'],
        ['13:30', '14:15'], ['14:25', '15:10'], ['15:30', '16:15'], ['16:25', '17:10'],
        ['18:30', '19:15'], ['19:25', '20:10'], ['20:20', '21:05'], ['21:10', '21:55']
      ]
    }
  };
  var BELL_STARTS = ['', '08:00', '08:55', '10:10', '11:05', '14:00', '14:55', '16:00', '16:55', '19:00', '19:55', '20:50', '21:40'];
  var BELL_MINS = [
    [1, 480, 525], [2, 535, 580], [3, 610, 655], [4, 665, 710],
    [5, 840, 885], [6, 895, 940], [7, 960, 1005], [8, 1015, 1060],
    [9, 1140, 1185], [10, 1195, 1240], [11, 1250, 1295], [12, 1300, 1345]
  ];

  function parseHHMM(str, fallbackMin) {
    var m = String(str || '').trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return fallbackMin;
    var h = clamp(Number(m[1]), 0, 23), mi = clamp(Number(m[2]), 0, 59);
    return h * 60 + mi;
  }
  function fmtHHMM(mins) {
    var h = Math.floor(clamp(mins, 0, 1439) / 60), mi = clamp(mins, 0, 1439) % 60;
    return ('0' + h).slice(-2) + ':' + ('0' + mi).slice(-2);
  }
  function isoDateLocal(d) {
    var dt = (d && typeof d.getTime === 'function') ? d : new Date();
    return dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2) + '-' + ('0' + dt.getDate()).slice(-2);
  }
  function readScheduleConfig() {
    var raw = null;
    try { var s = storage.getItem(SCHEDULE_KEY); raw = s ? JSON.parse(s) : null; } catch (e) { }
    var preset = (raw && BELL_PRESETS[raw.preset]) ? raw.preset : 'standard';
    var basePeriods = BELL_PRESETS[preset].periods.map(function (p) { return [p[0], p[1]]; });
    var periods = (raw && Array.isArray(raw.periods) && raw.periods.length === 12)
      ? raw.periods.map(function (p, i) {
          var sMin = parseHHMM(p && p[0], parseHHMM(basePeriods[i][0], 480));
          var eMin = parseHHMM(p && p[1], sMin + 45);
          if (eMin <= sMin) eMin = Math.min(1435, sMin + 45);
          return [fmtHHMM(sMin), fmtHHMM(eMin)];
        })
      : basePeriods;
    var overrides = (raw && Array.isArray(raw.dayOverrides))
      ? raw.dayOverrides.filter(function (o) {
          return o && /^\d{4}-\d{2}-\d{2}$/.test(String(o.date || '')) && Number(o.asWeekday) >= 0 && Number(o.asWeekday) <= 7;
        }).map(function (o) {
          return { date: String(o.date), asWeekday: Number(o.asWeekday), label: String(o.label || '').trim() };
        })
      : [];
    return { preset: preset, periods: periods, dayOverrides: overrides };
  }
  function applyBellSchedule(cfg) {
    var sc = cfg || readScheduleConfig();
    BELL_STARTS.length = 0;
    BELL_STARTS.push('');
    BELL_MINS.length = 0;
    sc.periods.forEach(function (p, idx) {
      var sMin = parseHHMM(p[0], 480 + idx * 60);
      var eMin = parseHHMM(p[1], sMin + 45);
      BELL_STARTS.push(fmtHHMM(sMin));
      BELL_MINS.push([idx + 1, sMin, Math.max(sMin + 5, eMin)]);
    });
    return sc;
  }
  function saveScheduleConfig(cfg) {
    try { storage.setItem(SCHEDULE_KEY, JSON.stringify(cfg)); } catch (e) { }
    applyBellSchedule(cfg);
    syncDesktopWidget();
    syncReminders();
    syncClassSilence();
    syncLiveCapsules();
  }
  function getDayOverride(dateObj) {
    var iso = typeof dateObj === 'string' ? dateObj : isoDateLocal(dateObj || new Date());
    var list = readScheduleConfig().dayOverrides;
    for (var i = 0; i < list.length; i++) {
      if (list[i].date === iso) return list[i];
    }
    return null;
  }
  function effectiveWeekdayForDate(dateObj) {
    var d = (dateObj && typeof dateObj.getTime === 'function') ? dateObj : new Date();
    var ov = getDayOverride(d);
    if (ov) return ov.asWeekday; // 0 = holiday (no classes), 1..7 = substitute weekday
    var wd = d.getDay();
    return wd === 0 ? 7 : wd;
  }
  function getEamsUrl() {
    var raw = (db.settings && db.settings.eamsUrl) ? String(db.settings.eamsUrl).trim() : '';
    return /^https?:\/\/[^\s]+/i.test(raw) ? raw : DEFAULT_EAMS_URL;
  }
  function logDiag(scope, msg) {
    DIAG_LOG.push({ at: new Date().toISOString(), scope: String(scope || 'app'), msg: String(msg || '').slice(0, 240) });
    if (DIAG_LOG.length > 60) DIAG_LOG.shift();
  }
  function redactSensitive(text) {
    var out = String(text == null ? '' : text);
    var secrets = [];
    if (draftPass) secrets.push(draftPass);
    if (db.settings && db.settings.ssoUser && String(db.settings.ssoUser).length >= 4) secrets.push(String(db.settings.ssoUser));
    try {
      var ai = readJson(AI_KEY, null);
      if (ai && ai.apiKey) secrets.push(String(ai.apiKey));
    } catch (e) { }
    secrets.forEach(function (sec) {
      if (sec && sec.length >= 3) out = out.split(sec).join('[REDACTED]');
    });
    out = out
      .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1[REDACTED]')
      .replace(/((?:password|passwd|pwd|token|cookie|session|apikey|api_key|authorization)\s*[:=]\s*["']?)[^\s"',;}{]+/gi, '$1[REDACTED]')
      .replace(/\b(?:sk-[A-Za-z0-9_-]{8,}|AIza[A-Za-z0-9_-]{12,})\b/g, '[REDACTED_KEY]')
      .replace(/\b20\d{7,11}\b/g, '[REDACTED_ID]');
    return out;
  }
  function getAppVersionInfo() {
    if (window.GlassClassHost && window.GlassClassHost.getAppVersionInfo) {
      try {
        var parsed = JSON.parse(window.GlassClassHost.getAppVersionInfo() || '{}');
        if (parsed && parsed.versionName) return Object.assign({}, APP_FALLBACK_VERSION, parsed);
      } catch (e) { }
    }
    return Object.assign({}, APP_FALLBACK_VERSION);
  }
  function compareSemVer(a, b) {
    if (window.GC && window.GC.OtaSemver) return window.GC.OtaSemver.compareSemVer(a, b);
    var pa = String(a || '').trim().replace(/^v/i, '').split('.');
    var pb = String(b || '').trim().replace(/^v/i, '').split('.');
    var len = Math.max(pa.length, pb.length);
    for (var i = 0; i < len; i++) {
      var na = parseInt(String(pa[i] || '0').replace(/[^0-9].*$/, ''), 10) || 0;
      var nb = parseInt(String(pb[i] || '0').replace(/[^0-9].*$/, ''), 10) || 0;
      if (na !== nb) return na > nb ? 1 : -1;
    }
    return 0;
  }
  function normalizeMirrorUrl(rawUrl, mirrorPrefix) {
    if (window.GC && window.GC.OtaSemver) return window.GC.OtaSemver.normalizeMirrorUrl(rawUrl, mirrorPrefix);
    var u = String(rawUrl || '').trim(), m = String(mirrorPrefix || '').trim();
    if (!m || !/^https:\/\//i.test(m)) return u;
    if (/^https:\/\/(github\.com|raw\.githubusercontent\.com|objects\.githubusercontent\.com)\//i.test(u)) {
      if (m.charAt(m.length - 1) !== '/') m += '/';
      return m + u;
    }
    return u;
  }
  function parseGitHubReleaseToManifest(rel) {
    if (window.GC && window.GC.OtaSemver) return window.GC.OtaSemver.parseGitHubReleaseToManifest(rel, DEFAULT_OTA_REPO);
    return null;
  }
  function evaluateOtaManifest(rawManifest, localVer) {
    var cur = localVer || getAppVersionInfo();
    if (window.GC && window.GC.OtaSemver) return window.GC.OtaSemver.evaluateOtaManifest(rawManifest, cur, DEFAULT_OTA_REPO);
    return { ok: false, updateKind: 'none', apkAvailable: false, webAvailable: false };
  }
  function getOtaFeedUrl() {
    var raw = (db.settings && db.settings.otaFeedUrl) ? String(db.settings.otaFeedUrl).trim() : '';
    return /^https:\/\/[^\s]+/i.test(raw) ? raw : DEFAULT_OTA_FEED;
  }
  function getOtaMirrorUrl() {
    var raw = (db.settings && db.settings.otaMirrorUrl) ? String(db.settings.otaMirrorUrl).trim() : '';
    return /^https:\/\/[^\s]+/i.test(raw) ? raw : '';
  }
  function triggerOtaCheck(silent) {
    if (OTA.checking) return;
    OTA.checking = true;
    OTA.error = '';
    OTA.silent = !!silent;
    if (!silent) render();
    if (window.GlassClassHost && window.GlassClassHost.checkAppUpdate) {
      window.GlassClassHost.checkAppUpdate(getOtaFeedUrl(), getOtaMirrorUrl());
      return;
    }
    OTA.checking = false;
    OTA.error = '浏览器预览模式无法拉起原生 OTA，请在 Android 端检查更新';
    if (!silent) { render(); toast(OTA.error); }
  }

  function readLastNativeCrash() {
    if (window.GlassClassHost && window.GlassClassHost.getLastCrashReport) {
      try {
        var raw = window.GlassClassHost.getLastCrashReport();
        if (raw && raw.trim()) return JSON.parse(raw);
      } catch (e) { }
    }
    return null;
  }
  function buildDiagnosticReport() {
    var tt = readTimetable();
    var sc = readScheduleConfig();
    var verInfo = getAppVersionInfo();
    var lastCrash = readLastNativeCrash();
    var battOk = (window.GlassClassHost && window.GlassClassHost.isIgnoringBatteryOptimizations)
      ? !!window.GlassClassHost.isIgnoringBatteryOptimizations()
      : true;
    var eamsHost = '';
    try { eamsHost = new URL(getEamsUrl()).host; } catch (e) { eamsHost = 'invalid'; }
    var ssoHost = '';
    try { ssoHost = db.settings && db.settings.ssoUrl ? new URL(db.settings.ssoUrl).host : ''; } catch (e) { ssoHost = ''; }
    var report = {
      app: 'GlassClass',
      version: verInfo.versionName,
      versionCode: verInfo.versionCode,
      webVersion: verInfo.activeWebVersion,
      usingWebOta: !!verInfo.usingWebOta,
      exportedAt: new Date().toISOString(),
      privacyNotice: 'All passwords, cookies, tokens, API keys, and student IDs are stripped.',
      runtime: {
        nativeBridge: !!nativeProvider,
        hostBridge: !!window.GlassClassHost,
        authState: AUTH.state,
        activePage: page,
        theme: (db.settings && db.settings.theme) || 'system',
        ssoHost: ssoHost,
        eamsHost: eamsHost,
        swrActive: !!REMOTE.fromSwr,
        batteryWhitelist: battOk
      },
      lastNativeCrash: lastCrash,
      counts: {
        courses: (db.courses || []).length,
        remoteCourses: (REMOTE.courses || []).length,
        assignments: (db.assignments || []).length,
        todos: (db.todos || []).length,
        notes: (db.notes || []).length,
        timetableEntries: (tt && tt.entries) ? tt.entries.length : 0,
        exams: readExams().length,
        offlineCourseware: readOfflineCoursewareList().length,
        scheduledReminders: computeReminderSchedule().length
      },
      schedule: {
        preset: sc.preset,
        overrideCount: sc.dayOverrides.length
      },
      recentLogs: DIAG_LOG.slice(-30).map(function (it) {
        return { at: it.at, scope: it.scope, msg: redactSensitive(it.msg) };
      })
    };
    return redactSensitive(JSON.stringify(report, null, 2));
  }
  applyBellSchedule();

  var PAGE_META = {
    home:          { title: '今日',     back: null },
    timetable:     { title: '课表',     back: null },
    assignments:   { title: '作业',     back: null },
    todos:         { title: '待办',     back: { to: 'assignments', label: '作业' } },
    courses:       { title: '课程',       back: null },
    course:        { title: '课程详情',   back: { to: 'courses', label: '课程' } },
    grades:        { title: '成绩与 GPA', back: { to: 'home', label: '今日' } },
    sprint:        { title: '期末冲刺',   back: { to: 'home', label: '今日' } },
    exam_desk:     { title: '单科复习台', back: { to: 'sprint', label: '冲刺' } },
    freerooms:     { title: '空教室',     back: { to: 'timetable', label: '课表' } },
    notes:         { title: '随记',       back: null },
    resources:     { title: '资源库',   back: { to: 'home', label: '今日' } },
    notifications: { title: '通知',     back: { to: 'home', label: '今日' } },
    qr:            { title: '扫码签到', back: { to: 'home', label: '今日' } },
    radar:         { title: '定位签到', back: { to: 'home', label: '今日' } },
    settings:      { title: '设置',     back: { to: 'home', label: '今日' } }
  };

  function persist() { S.save(storage, db); }
  function $(sel) { return document.querySelector(sel); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pick() {
    for (var i = 0; i < arguments.length; i++) {
      if (arguments[i] !== undefined && arguments[i] !== null) return arguments[i];
    }
    return null;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function fmt(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return iso;
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function fmtBytes(n) {
    n = Number(n || 0);
    if (!n || n < 0) return '';
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  }
  function todayLabel() {
    var d = new Date();
    var w = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][d.getDay()];
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 · ' + w;
  }
  function timeGreeting() {
    var h = new Date().getHours();
    if (h < 6) return '夜深了';
    if (h < 11) return '早上好';
    if (h < 14) return '中午好';
    if (h < 18) return '下午好';
    return '晚上好';
  }
  function isDarkTheme() {
    var st = db.settings || {};
    return st.theme === 'dark' ||
      (st.theme !== 'light' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }
  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function isDesktopModal() {
    return (window.innerWidth || 390) >= 720;
  }
  function haptic(kindOrMs) {
    try {
      var sem = 'tap';
      if (typeof kindOrMs === 'string') {
        sem = kindOrMs;
      } else {
        var ms = Number(kindOrMs || 8);
        if (ms <= 6) sem = 'tick';
        else if (ms >= 14) sem = 'confirm';
        else sem = 'tap';
      }
      if (window.GlassClassHost && window.GlassClassHost.hapticKind) {
        window.GlassClassHost.hapticKind(sem);
        return;
      }
      if (navigator && navigator.vibrate) {
        var fallbackMs = typeof kindOrMs === 'number' ? kindOrMs : (sem === 'tick' ? 5 : sem === 'confirm' ? 14 : sem === 'reject' ? 24 : 8);
        navigator.vibrate(fallbackMs);
      }
    } catch (e) { }
  }
  function courseColorIdx(name) {
    var s = String(name || 'c');
    var h = 0;
    for (var i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return Math.abs(h) % 8;
  }
  function fileExtInfo(name, isFolder) {
    if (isFolder) return { label: 'DIR', cls: 'is-folder' };
    var m = String(name || '').match(/\.([a-z0-9]{1,5})$/i);
    var ext = m ? m[1].toUpperCase() : 'FILE';
    var cls = /PDF/.test(ext) ? 'is-pdf' : /DOC|PPT|XLS|KEY|PAGES/.test(ext) ? 'is-doc' : '';
    return { label: ext.slice(0, 4), cls: cls };
  }

  var COPY_ICON_SVG = '<span class="copy-ico" aria-hidden="true">' +
    '<svg class="cp-sq" viewBox="0 0 24 24"><rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/></svg>' +
    '<svg class="cp-ok" viewBox="0 0 24 24"><path d="M5.5 12.5l4.2 4.2L18.5 8"/></svg></span>';
  function triggerCopyCheck(el) {
    if (!el) return;
    clearTimeout(el._cpTimer);
    el.classList.remove('is-copied');
    void el.offsetWidth;
    el.classList.add('is-copied');
    el._cpTimer = setTimeout(function () { if (el.isConnected) el.classList.remove('is-copied'); }, 1800);
  }
  var CHECK_SVG = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3.2 8.4 6.5 11.7 12.8 4.8"/></svg>';
  var SEARCH_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  var CHEV_SVG = '<svg class="ap-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>';
  var SUN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M5.28 5.28l1.42 1.42M17.3 17.3l1.42 1.42M2.5 12h2M19.5 12h2M5.28 18.72l1.42-1.42M17.3 6.7l1.42-1.42"/></svg>';
  var MOON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

  /* ==========================================================================
     Apple Fluid Physics Engine (WWDC 2018 Designing Fluid Interfaces)
     ========================================================================== */
  function projectMomentum(velocityPxPerSec, decelerationRate) {
    var d = decelerationRate != null ? decelerationRate : 0.998;
    return (velocityPxPerSec / 1000) * d / (1 - d);
  }
  function rubberband(overshoot, dimension, constant) {
    var c = constant != null ? constant : 0.55;
    var dim = Math.max(1, dimension || 400);
    return (overshoot * dim * c) / (dim + c * Math.abs(overshoot));
  }
  function createVelocityTracker() {
    var pts = [];
    return {
      reset: function () { pts = []; },
      push: function (x, y, t) {
        var now = t || (performance ? performance.now() : Date.now());
        pts.push({ x: x, y: y, t: now });
        while (pts.length > 8 && now - pts[0].t > 100) pts.shift();
      },
      velocity: function () {
        if (pts.length < 2) return { vx: 0, vy: 0 };
        var last = pts[pts.length - 1], first = pts[0];
        for (var i = pts.length - 2; i >= 0; i--) {
          if (last.t - pts[i].t >= 16) { first = pts[i]; break; }
        }
        var dt = (last.t - first.t) / 1000;
        if (dt <= 0.001) return { vx: 0, vy: 0 };
        return { vx: clamp((last.x - first.x) / dt, -5000, 5000), vy: clamp((last.y - first.y) / dt, -5000, 5000) };
      }
    };
  }
  function createSpring(opts) {
    var value = opts.value || 0, target = value, velocity = 0;
    var dampingRatio = opts.dampingRatio != null ? opts.dampingRatio : 1.0;
    var response = opts.response != null ? opts.response : 0.36;
    var precision = opts.precision || 0.25;
    var rafId = 0, lastTime = 0;
    var onUpdate = opts.onUpdate || function () { }, onRest = opts.onRest || null;

    function stop() { if (rafId && window.cancelAnimationFrame) window.cancelAnimationFrame(rafId); rafId = 0; }
    function step(now) {
      rafId = 0;
      var rawDt = Math.min(0.048, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      var omega = (2 * Math.PI) / Math.max(0.05, response);
      var k = omega * omega, c = 2 * dampingRatio * omega;
      var steps = Math.max(1, Math.ceil(rawDt / 0.004)), h = rawDt / steps;
      for (var i = 0; i < steps; i++) {
        var force = -k * (value - target) - c * velocity;
        velocity += force * h;
        value += velocity * h;
      }
      if (Math.abs(target - value) < precision && Math.abs(velocity) < precision * 8) {
        value = target; velocity = 0; onUpdate(value);
        if (onRest) { var cb = onRest; onRest = null; cb(value); }
        return;
      }
      onUpdate(value);
      if (window.requestAnimationFrame) rafId = window.requestAnimationFrame(step);
    }
    return {
      get value() { return value; },
      get velocity() { return velocity; },
      stop: stop,
      setImmediate: function (v) { stop(); value = v; target = v; velocity = 0; onRest = null; onUpdate(v); },
      to: function (nextTarget, cfg) {
        cfg = cfg || {};
        target = nextTarget;
        if (cfg.dampingRatio != null) dampingRatio = cfg.dampingRatio;
        if (cfg.response != null) response = cfg.response;
        if (cfg.velocity != null) velocity = cfg.velocity;
        onRest = cfg.onRest || null;
        if (cfg.immediate || prefersReducedMotion() || !window.requestAnimationFrame) {
          stop(); value = target; velocity = 0; onUpdate(value);
          if (onRest) { var cb = onRest; onRest = null; cb(value); }
          return;
        }
        if (!rafId) { lastTime = performance ? performance.now() : Date.now(); rafId = window.requestAnimationFrame(step); }
      }
    };
  }

  /* ==========================================================================
     Unified Navigation Indicators & Ready-Made Motion Controls
     wl-design #047 Period_segmented_control · #048 Swipe-linked_underline_tabs
     ========================================================================== */
  var dockLensX = createSpring({
    value: 0, dampingRatio: 0.90, response: 0.28,
    onUpdate: function (x) {
      var pill = document.getElementById('dockPill');
      if (pill) pill.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
    }
  });
  var dockLensInitialized = false;
  var segLastIndex = {};

  function updateTabEdges(bar) {
    if (!bar || !bar.parentNode) return;
    var max = bar.scrollWidth - bar.clientWidth;
    bar.parentNode.style.setProperty('--fl', bar.scrollLeft > 4 ? '1' : '0');
    bar.parentNode.style.setProperty('--fr', bar.scrollLeft < max - 4 ? '1' : '0');
  }

  function positionGlidingIndicators(immediate) {
    // 1. Desktop Top Nav Underline (#048)
    var topInner = document.getElementById('topNavInner');
    var topLine = document.getElementById('topNavLens');
    if (topInner && topLine) {
      var activeTop = topInner.querySelector('.hdr-nav-btn[aria-current="page"]');
      if (activeTop && activeTop.offsetWidth > 0) {
        if (immediate || prefersReducedMotion()) topLine.style.transition = 'none';
        else topLine.style.transition = '';
        topLine.style.opacity = '1';
        topLine.style.width = Math.max(20, activeTop.offsetWidth - 20) + 'px';
        topLine.style.transform = 'translate3d(' + (activeTop.offsetLeft + 10) + 'px,0,0)';
      } else {
        topLine.style.opacity = '0';
      }
    }
    // 2. Mobile Docked Bottom Bar Indicator (#048)
    var dockInner = document.getElementById('dockInner');
    var dockPill = document.getElementById('dockPill');
    if (dockInner && dockPill) {
      var activeTab = dockInner.querySelector('.tab[aria-current="page"]');
      if (activeTab && activeTab.offsetWidth > 0) {
        var indW = Math.min(36, Math.max(24, activeTab.offsetWidth * 0.44));
        var targetX = activeTab.offsetLeft + (activeTab.offsetWidth - indW) / 2;
        dockPill.style.width = indW.toFixed(1) + 'px';
        dockPill.style.opacity = '1';
        if (immediate || !dockLensInitialized) {
          dockLensInitialized = true;
          dockLensX.setImmediate(targetX);
        } else {
          dockLensX.to(targetX, { dampingRatio: 0.90, response: 0.28 });
        }
      } else {
        dockPill.style.opacity = '0';
      }
    }
    // 3. Directional Stretch Segmented Controls (#047 Period_segmented_control)
    document.querySelectorAll('.ap-seg').forEach(function (seg, segIdx) {
      var thumb = seg.querySelector('.ap-seg-thumb');
      var btns = Array.prototype.slice.call(seg.querySelectorAll('.ap-seg-btn'));
      var curIdx = btns.findIndex(function (b) { return b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-current') === 'true'; });
      var cur = curIdx >= 0 ? btns[curIdx] : null;
      if (thumb && cur && cur.offsetWidth > 0) {
        var segKey = page + ':' + segIdx;
        var prevIdx = segLastIndex[segKey];
        var dir = (prevIdx != null && !immediate) ? (curIdx > prevIdx ? 1 : (curIdx < prevIdx ? -1 : 0)) : 0;
        segLastIndex[segKey] = curIdx;
        seg.classList.toggle('go-r', dir > 0);
        seg.classList.toggle('go-l', dir < 0);
        if (immediate || prefersReducedMotion() || dir === 0) thumb.style.transition = 'none';
        else thumb.style.transition = '';
        thumb.style.opacity = '1';
        thumb.style.setProperty('--l', cur.offsetLeft + 'px');
        thumb.style.setProperty('--r', Math.max(3, seg.clientWidth - cur.offsetLeft - cur.offsetWidth) + 'px');
        if (!seg._kbBound) {
          seg._kbBound = true;
          seg.addEventListener('keydown', function (e) {
            var d = e.key === 'ArrowRight' ? 1 : (e.key === 'ArrowLeft' ? -1 : 0);
            if (!d) return;
            var list = Array.prototype.slice.call(seg.querySelectorAll('.ap-seg-btn'));
            var idx = list.indexOf(document.activeElement);
            if (idx < 0) return;
            e.preventDefault();
            var next = list[(idx + d + list.length) % list.length];
            if (next) { next.focus(); next.click(); }
          });
        }
      }
    });
    // 4. Scrollable Underline Tabs with Edge Fades (#048 Course Detail Tabs)
    document.querySelectorAll('.ap-pill-tabs').forEach(function (bar) {
      var line = bar.querySelector('.ap-tab-line');
      var cur = bar.querySelector('.ap-pill-tab[aria-current="true"]');
      if (line && cur && cur.offsetWidth > 0) {
        if (immediate || prefersReducedMotion()) line.style.transition = 'none';
        else line.style.transition = '';
        line.style.width = Math.max(16, cur.offsetWidth - 16) + 'px';
        line.style.transform = 'translate3d(' + (cur.offsetLeft + 8) + 'px,0,0)';
        if (!immediate && bar.scrollTo) {
          try { bar.scrollTo({ left: cur.offsetLeft - (bar.clientWidth - cur.offsetWidth) / 2, behavior: prefersReducedMotion() ? 'auto' : 'smooth' }); } catch (e) { }
        }
      }
      if (!bar._edgeBound) {
        bar._edgeBound = true;
        bar.addEventListener('scroll', function () { updateTabEdges(bar); }, { passive: true });
      }
      updateTabEdges(bar);
    });
  }

  /* Crisp Stage Choreography (#308 Grid-to-list / View Transition Stagger) */
  var lastChoreoPage = null;
  var lastChoreoTtMode = null;
  function runStageChoreography() {
    if (prefersReducedMotion()) return;
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) return;
    if (lastChoreoPage === null) { lastChoreoPage = page; lastChoreoTtMode = TT.mode; return; }
    var isTtMorph = page === 'timetable' && lastChoreoPage === 'timetable' && TT.mode !== lastChoreoTtMode;
    lastChoreoTtMode = TT.mode;
    if (page === lastChoreoPage && !isTtMorph) return;
    lastChoreoPage = page;
    var view = document.getElementById('view');
    if (!view) return;
    view.classList.remove('gc-nav-push', 'gc-nav-pop', 'gc-nav-tab');
    void view.offsetWidth;
    view.classList.add(NAV_DIR === 'push' ? 'gc-nav-push' : (NAV_DIR === 'pop' ? 'gc-nav-pop' : 'gc-nav-tab'));
    var sel = isTtMorph
      ? '.tt-swipe-stage, .tt-daysec'
      : '.ed-masthead, .spotlight-card, .course-detail-hero, .studio-col > .ap-sec, .gc-stage > .ap-sec, .gc-stage > .tt-controls, .course-monograph, .note-card';
    var targets = view.querySelectorAll(sel);
    var limit = Math.min(targets.length, 6);
    for (var i = 0; i < limit; i++) {
      targets[i].style.setProperty('--stagger-delay', (i * 28) + 'ms');
      targets[i].classList.add('gc-stagger-in');
    }
  }

  function liveClockText() {
    var d = new Date();
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function dayProgressPct() {
    var d = new Date(), m = d.getHours() * 60 + d.getMinutes();
    return clamp(Math.round(((m - 480) / (1320 - 480)) * 100), 4, 100);
  }
  function syncLiveClock() {
    var el = document.getElementById('liveClock');
    if (el) el.textContent = liveClockText();
    var bar = document.getElementById('dayProgressFill');
    if (bar) bar.style.width = dayProgressPct() + '%';
    probeActiveRollcall(false);
  }

  function bindTabBarScrubbing() {
    var inner = document.getElementById('dockInner');
    var pill = document.getElementById('dockPill');
    if (!inner || !pill) return;
    var dragging = false, moved = false, startX = 0, pid = null, hoverTarget = null;
    inner.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pid = e.pointerId; startX = e.clientX; dragging = true; moved = false; hoverTarget = null;
      dockLensX.stop();
    });
    inner.addEventListener('pointermove', function (e) {
      if (!dragging || e.pointerId !== pid) return;
      var dx = e.clientX - startX;
      if (!moved && Math.abs(dx) < 8) return;
      if (!moved) { moved = true; try { inner.setPointerCapture(pid); } catch (err) { } }
      var rect = inner.getBoundingClientRect(), tabs = inner.querySelectorAll('.tab');
      if (!tabs.length) return;
      var tabW = rect.width / tabs.length, rawX = e.clientX - rect.left - tabW / 2, maxX = rect.width - tabW;
      var clampedX = rawX < 0 ? rubberband(rawX, tabW * 1.4, 0.45) : (rawX > maxX ? maxX + rubberband(rawX - maxX, tabW * 1.4, 0.45) : rawX);
      pill.style.width = tabW + 'px'; pill.style.opacity = '1';
      dockLensX.setImmediate(clampedX);
      var idx = clamp(Math.floor((e.clientX - rect.left) / tabW), 0, tabs.length - 1);
      var target = tabs[idx] && tabs[idx].dataset.go;
      if (target && target !== hoverTarget) { hoverTarget = target; haptic(5); }
    });
    function finishScrub(e) {
      if (!dragging || (pid != null && e.pointerId !== pid)) return;
      dragging = false;
      try { if (moved) inner.releasePointerCapture(pid); } catch (err) { }
      pid = null;
      if (moved && hoverTarget) { var go = hoverTarget; hoverTarget = null; moved = false; navigate(go); }
      else { moved = false; hoverTarget = null; positionGlidingIndicators(false); }
    }
    inner.addEventListener('pointerup', finishScrub);
    inner.addEventListener('pointercancel', finishScrub);
  }

  function syncTopbarScroll() {
    var bar = document.getElementById('topbar');
    if (bar) bar.classList.toggle('is-scrolled', (window.scrollY || 0) > 22);
  }

  /* ==========================================================================
     Spring Detent Bottom Sheet (wl-design #336 Bottom_sheet_with_three_detents)
     Integrator: vy += (-320 * (y - target) - 25 * vy) * dt · rubber-band 0.25
     ========================================================================== */
  var sheetOpen = false, sheetHeight = 460;
  var sheetY = 600, sheetVy = 0, sheetTarget = 600, sheetRaf = 0, sheetLast = 0, sheetRestCb = null;

  function applySheetFrame(y) {
    var m = $('#modal'), s = $('#scrim'), shell = $('#appShell');
    if (!m || isDesktopModal()) return;
    var h = Math.max(240, sheetHeight || m.offsetHeight || 460);
    m.style.transform = 'translate3d(-50%,' + y.toFixed(1) + 'px,0)';
    var progress = clamp(1 - Math.max(0, y) / h, 0, 1);
    m.style.opacity = progress > 0.01 ? '1' : '0';
    if (s) s.style.opacity = (0.4 * progress / 0.42).toFixed(3);
    if (shell) {
      var scale = 1 - progress * 0.024;
      shell.style.transform = progress > 0.002 ? ('scale(' + scale.toFixed(4) + ')') : '';
    }
  }
  function stopSheetSpring() {
    if (sheetRaf && window.cancelAnimationFrame) window.cancelAnimationFrame(sheetRaf);
    sheetRaf = 0; sheetRestCb = null;
  }
  function stepSheetSpring(now) {
    sheetRaf = 0;
    var dt = Math.min(0.032, Math.max(0, (now - sheetLast) / 1000));
    sheetLast = now;
    // Exact #336 underdamped spring constants: k=320, c=25
    sheetVy += (-320 * (sheetY - sheetTarget) - 25 * sheetVy) * dt;
    sheetY += sheetVy * dt;
    if (Math.abs(sheetY - sheetTarget) < 0.3 && Math.abs(sheetVy) < 6) {
      sheetY = sheetTarget; sheetVy = 0; applySheetFrame(sheetY);
      if (sheetRestCb) { var cb = sheetRestCb; sheetRestCb = null; cb(); }
      return;
    }
    applySheetFrame(sheetY);
    if (window.requestAnimationFrame) sheetRaf = window.requestAnimationFrame(stepSheetSpring);
  }
  function runSheetTo(nextTarget, opts) {
    opts = opts || {};
    sheetTarget = nextTarget;
    if (opts.velocity != null) sheetVy = opts.velocity;
    sheetRestCb = opts.onRest || null;
    if (opts.immediate || prefersReducedMotion() || !window.requestAnimationFrame) {
      stopSheetSpring(); sheetY = sheetTarget; sheetVy = 0; applySheetFrame(sheetY);
      if (opts.onRest) opts.onRest();
      return;
    }
    if (!sheetRaf) { sheetLast = performance ? performance.now() : Date.now(); sheetRaf = window.requestAnimationFrame(stepSheetSpring); }
  }

  function showModal(opts) {
    opts = opts || {};
    var m = $('#modal'), s = $('#scrim'), shell = $('#appShell');
    if (!m || !s) return;
    sheetOpen = true;
    m.classList.toggle('is-instant', !!opts.instant);
    m.dataset.open = 'true';
    s.dataset.open = 'true';
    if (isDesktopModal()) {
      m.style.transform = ''; m.style.opacity = ''; s.style.opacity = '';
      if (shell) shell.style.transform = '';
      return;
    }
    sheetHeight = Math.max(280, m.offsetHeight || 440);
    stopSheetSpring();
    sheetY = sheetHeight + 24; sheetVy = 0; applySheetFrame(sheetY);
    runSheetTo(0, { immediate: !!opts.instant });
  }

  function flushPendingBgRender() {
    if (!pendingBgRender || isUserInteracting()) return;
    pendingBgRender = false;
    render();
  }

  function isUserInteracting() {
    var m = document.getElementById('modal');
    if (m && m.dataset.open === 'true') return true;
    var ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName || '')) return true;
    return false;
  }

  function requestBackgroundRender() {
    if (isUserInteracting()) {
      pendingBgRender = true;
      return false;
    }
    pendingBgRender = false;
    render();
    return true;
  }

  function closeModal(dismissVelocity) {
    var m = $('#modal'), s = $('#scrim'), shell = $('#appShell');
    if (!m || !s) return;
    if (m.dataset.context === 'lan-share' && window.GlassClassHost && window.GlassClassHost.stopLanShare) {
      try { window.GlassClassHost.stopLanShare(); } catch (e) { }
    }
    sheetOpen = false; editing = null;
    if (isDesktopModal() || prefersReducedMotion() || !window.requestAnimationFrame) {
      stopSheetSpring();
      m.classList.remove('is-instant'); m.dataset.open = 'false'; s.dataset.open = 'false';
      m.style.transform = ''; m.style.opacity = ''; s.style.opacity = '';
      if (shell) shell.style.transform = '';
      if (pendingBgRender) flushPendingBgRender();
      return;
    }
    var h = Math.max(280, m.offsetHeight || sheetHeight || 440);
    sheetHeight = h;
    runSheetTo(h + 36, {
      velocity: dismissVelocity != null ? dismissVelocity : 0,
      onRest: function () {
        if (!sheetOpen) {
          m.dataset.open = 'false'; s.dataset.open = 'false';
          m.style.transform = ''; m.style.opacity = ''; s.style.opacity = '';
          if (shell) shell.style.transform = '';
          if (pendingBgRender) flushPendingBgRender();
        }
      }
    });
  }

  function bindModalGestures() {
    var m = $('#modal'), s = $('#scrim');
    if (!m || !s) return;
    var active = false, lockedDrag = false, pid = null, startX = 0, startY = 0, startSheetY = 0, hist = [];
    m.addEventListener('pointerdown', function (e) {
      if (isDesktopModal() || m.dataset.open !== 'true') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      var onInput = e.target && e.target.closest && e.target.closest('textarea, input, select, button, a');
      var onHandle = e.target && e.target.closest && e.target.closest('.grabber, h3');
      if (onInput && !onHandle) return;
      if (m.scrollTop > 0 && !onHandle) return;
      stopSheetSpring();
      sheetHeight = Math.max(280, m.offsetHeight || 440);
      startSheetY = sheetY; startX = e.clientX; startY = e.clientY;
      pid = e.pointerId; active = true; lockedDrag = false;
      hist = [[performance ? performance.now() : Date.now(), sheetY]];
    });
    m.addEventListener('pointermove', function (e) {
      if (!active || e.pointerId !== pid) return;
      var dx = e.clientX - startX, dy = e.clientY - startY;
      if (!lockedDrag) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) { active = false; return; }
        if (dy < -8 && m.scrollHeight > m.clientHeight + 4) { active = false; return; }
        if (Math.abs(dy) > 6) { lockedDrag = true; try { m.setPointerCapture(pid); } catch (err) { } }
      }
      if (lockedDrag) {
        var rawY = startSheetY + dy;
        // Exact #336 0.25 rubber-band past top detent
        sheetY = rawY < 0 ? rawY * 0.25 : rawY;
        applySheetFrame(sheetY);
        hist.push([performance ? performance.now() : Date.now(), sheetY]);
        if (hist.length > 6) hist.shift();
      }
    });
    function onEnd(e) {
      if (!active || (pid != null && e.pointerId !== pid)) return;
      active = false;
      try { if (lockedDrag) m.releasePointerCapture(pid); } catch (err) { }
      pid = null;
      if (!lockedDrag) return;
      lockedDrag = false;
      var a = hist[0], b = hist[hist.length - 1], dt = b && a ? (b[0] - a[0]) / 1000 : 0;
      var vy = dt > 0.001 ? clamp((b[1] - a[1]) / dt, -4000, 4000) : 0;
      // Exact #336 0.2s velocity projection
      var proj = sheetY + vy * 0.2;
      if (proj > sheetHeight * 0.34) { haptic(6); closeModal(Math.max(0, vy)); }
      else { sheetOpen = true; runSheetTo(0, { velocity: vy }); }
    }
    m.addEventListener('pointerup', onEnd);
    m.addEventListener('pointercancel', onEnd);
  }

  /* ==========================================================================
     Timetable Horizontal Week Swipe Gesture
     ========================================================================== */
  function bindTimetableSwipe() {
    var stage = document.getElementById('ttSwipeStage');
    if (!stage) return;
    var tracker = createVelocityTracker(), active = false, locked = false, pid = null, sx = 0, sy = 0, curX = 0;
    var swipeSpring = createSpring({
      value: 0, dampingRatio: 1.0, response: 0.32,
      onUpdate: function (x) { stage.style.transform = Math.abs(x) > 0.2 ? ('translate3d(' + x.toFixed(1) + 'px,0,0)') : ''; }
    });
    stage.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target && e.target.closest && e.target.closest('button')) return;
      swipeSpring.stop(); pid = e.pointerId; sx = e.clientX; sy = e.clientY; curX = 0; active = true; locked = false;
      tracker.reset(); tracker.push(e.clientX, e.clientY, e.timeStamp);
    });
    stage.addEventListener('pointermove', function (e) {
      if (!active || e.pointerId !== pid) return;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      tracker.push(e.clientX, e.clientY, e.timeStamp);
      if (!locked) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { active = false; return; }
        if (Math.abs(dx) > 12) { locked = true; try { stage.setPointerCapture(pid); } catch (err) { } }
      }
      if (locked) {
        var tt = readTimetable(), total = (tt && tt.totalWeeks) || 20;
        var wk = Math.max(1, Math.min(total, TT.week || liveCurrentWeek(tt)));
        var atEdge = (dx > 0 && wk <= 1) || (dx < 0 && wk >= total);
        curX = atEdge ? rubberband(dx, 260, 0.45) : clamp(dx * 0.55, -120, 120);
        swipeSpring.setImmediate(curX);
      }
    });
    function onEnd(e) {
      if (!active || (pid != null && e.pointerId !== pid)) return;
      active = false;
      try { if (locked) stage.releasePointerCapture(pid); } catch (err) { }
      pid = null;
      if (!locked) return;
      locked = false;
      var vel = tracker.velocity(), projected = curX + projectMomentum(vel.vx, 0.990);
      var tt = readTimetable(), total = (tt && tt.totalWeeks) || 20;
      var wk = Math.max(1, Math.min(total, TT.week || liveCurrentWeek(tt)));
      if (projected < -68 && wk < total) { haptic('tick'); TT.week = wk + 1; patchPartial('timetable'); syncDesktopWidget(); }
      else if (projected > 68 && wk > 1) { haptic('tick'); TT.week = wk - 1; patchPartial('timetable'); syncDesktopWidget(); }
      else swipeSpring.to(0, { dampingRatio: 0.88, response: 0.30, velocity: vel.vx * 0.4 });
    }
    stage.addEventListener('pointerup', onEnd);
    stage.addEventListener('pointercancel', onEnd);
  }

  /* ==========================================================================
     Timetable & Exam Parsing / Scheduling Engine
     ========================================================================== */
  function readTimetable() {
    try {
      var raw = storage.getItem(TT_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.entries || !o.entries.length) return null;
      if (!o.weekSchema) {
        var hasWeeksArr = o.entries.some(function (e) { return Array.isArray(e.weeks) && e.weeks.length > 0; });
        var hasWeek1 = o.entries.some(function (e) { return Array.isArray(e.weeks) && e.weeks.indexOf(1) > -1; });
        if (hasWeeksArr && !hasWeek1) {
          var maxW = 20;
          o.entries.forEach(function (e) {
            if (Array.isArray(e.weeks)) {
              e.weeks = e.weeks.map(function (w) { return w - 1; }).filter(function (w) { return w >= 1; });
              e.weeks.forEach(function (w) { if (w > maxW) maxW = w; });
            }
          });
          o.totalWeeks = Math.max(o.currentWeek || 1, maxW);
        }
        o.weekSchema = 2;
        saveTimetable(o);
      }
      return o;
    } catch (e) { return null; }
  }
  function saveTimetable(tt) {
    try {
      if (tt && Array.isArray(tt.entries) && tt.entries.length) computeAndStoreSyncDiff('timetable', tt.entries);
      storage.setItem(TT_KEY, JSON.stringify(tt));
    } catch (e) { }
  }

  function dayIndex(text) {
    var s = String(text == null ? '' : text).replace(/\s+/g, '');
    var map = {
      '星期一': 1, '周一': 1, '礼拜一': 1, '星期二': 2, '周二': 2, '礼拜二': 2,
      '星期三': 3, '周三': 3, '礼拜三': 3, '星期四': 4, '周四': 4, '礼拜四': 4,
      '星期五': 5, '周五': 5, '礼拜五': 5, '星期六': 6, '周六': 6, '礼拜六': 6,
      '星期日': 7, '星期天': 7, '周日': 7, '周天': 7, '礼拜日': 7
    };
    for (var k in map) if (s.indexOf(k) > -1) return map[k];
    return 0;
  }
  function parseWeeks(text) {
    var s = 1, e = 99, parity = 0;
    var m = String(text || '').match(/(\d{1,2})\s*[-~至]\s*(\d{1,2})\s*周/);
    if (m) { s = +m[1]; e = +m[2]; }
    else { m = String(text || '').match(/(?:第)?\s*(\d{1,2})\s*周/); if (m) { s = e = +m[1]; } }
    if (/单周/.test(text)) parity = 1;
    else if (/双周/.test(text)) parity = 2;
    return { startWeek: s, endWeek: e, parity: parity };
  }
  function parseCourseCell(text) {
    var raw = String(text || '').replace(/\r/g, '');
    var lines = raw.split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (lines.length === 1) lines = raw.split(/\s{2,}|[|@]/).map(function (s) { return s.trim(); }).filter(Boolean);
    var roomRe = /(楼|教室|室|场|馆|校区|实验|中心|\*?[A-Z]{1,3}\d{2,4})/;
    var weekRe = /(\d{1,2}\s*[-~至]\s*\d{1,2}\s*周|第?\s*\d{1,2}\s*周|单周|双周)/;
    var timeRe = /^(上午|下午|晚上|中午|\d{1,2}:\d{2}(\s*-\s*\d{1,2}:\d{2})?|\d{1,2}\s*-\s*\d{1,2}\s*节?)$/;
    var name = '', room = '', teacher = '';
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      if (timeRe.test(l) || weekRe.test(l)) continue;
      if (!room && roomRe.test(l)) { room = l.replace(/^\*/, ''); continue; }
      if (!name) { name = l; continue; }
      if (!teacher && /^[\u4e00-\u9fa5·]{2,10}$/.test(l)) { teacher = l; continue; }
    }
    if (!name) name = lines[0] || '';
    if (!room) { var rm = raw.match(/\*?[A-Z]{1,3}\d{2,4}/); if (rm) room = rm[0].replace(/^\*/, ''); }
    var w = parseWeeks(raw);
    return { name: name, room: room, teacher: teacher, startWeek: w.startWeek, endWeek: w.endWeek, parity: w.parity, raw: raw };
  }
  function localIsoDate(d) {
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function parseLocalIsoDate(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (!m) return null;
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return isNaN(d.getTime()) ? null : d;
  }
  function mondayOfDate(d) {
    var base = (d && !isNaN(d.getTime())) ? d : new Date();
    var day = base.getDay() === 0 ? 7 : base.getDay();
    return new Date(base.getFullYear(), base.getMonth(), base.getDate() - (day - 1));
  }
  function computeSemesterStart(weekNum, refDate) {
    var wk = Math.max(1, Number(weekNum) || 1);
    var mon = mondayOfDate(refDate || new Date());
    var start = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() - (wk - 1) * 7);
    return localIsoDate(start);
  }
  function parseEamsExtract(ex, prevTt) {
    if (ex && ex.error) throw new Error(ex.error);
    if (ex && ex.entries && ex.entries.length) {
      var rows = [];
      ex.entries.forEach(function (e) {
        var name = String(e.name || '').trim(), weekday = Number(e.weekday), start = Number(e.start);
        if (!name || !weekday || !start) return;
        var end = Number(e.end) || start;
        var weeks = Array.isArray(e.weeks) ? e.weeks.map(Number).filter(function (w) { return w >= 1 && w <= 60; }) : [];
        rows.push({ name: name, room: String(e.room || '').trim(), teacher: String(e.teacher || '').trim(), weekday: weekday, start: start, end: Math.max(start, end), weeks: weeks, raw: name });
      });
      if (!rows.length) throw new Error('课表里没有识别到课程');
      var total = Number(ex.totalWeeks) || 20;
      rows.forEach(function (e) { e.weeks.forEach(function (w) { if (w > total) total = w; }); });
      var weekDetected = ex.weekDetected !== false;
      var curWeek = Number(ex.currentWeek) || 1;
      var semStart = '';
      if (!weekDetected && prevTt) {
        var prevLive = liveCurrentWeek(prevTt);
        if (prevLive >= 1) {
          curWeek = prevLive;
          semStart = prevTt.semesterStart || computeSemesterStart(prevLive, new Date());
        }
      }
      if (!semStart) semStart = computeSemesterStart(curWeek, new Date());
      if (total < curWeek) total = curWeek;
      return {
        entries: rows, currentWeek: curWeek, totalWeeks: Math.max(total, 1),
        semesterStart: semStart, weekDetected: weekDetected, weekSchema: Number(ex.weekSchema) || 2,
        semesterId: ex.semesterId || '', title: ex.title || '教务课表', url: ex.url || '',
        importedAt: new Date().toISOString()
      };
    }
    if (!ex || !ex.cells || !ex.cells.length) throw new Error('页面没有可读表格，请先打开“我的课表”');
    var cells = ex.cells, dayCols = {}, headerRow = -1;
    cells.forEach(function (c) {
      var d = dayIndex(c.text);
      if (d) { if (dayCols[c.c] == null) dayCols[c.c] = d; if (headerRow < 0 || c.r < headerRow) headerRow = c.r; }
    });
    var explicitDays = Object.keys(dayCols).length >= 3;
    if (!explicitDays) {
      var maxC = 0, nums = 0;
      cells.forEach(function (c) { if (c.c > maxC) maxC = c.c; if (c.c === 0 && /^\d{1,2}$/.test(String(c.text || '').trim())) nums++; });
      if (maxC + 1 < 6 || nums < 3) throw new Error('当前页不是课表');
      dayCols = {}; for (var i = 1; i <= 7; i++) dayCols[i] = i; headerRow = 0;
    }
    var periodStart = -1;
    cells.forEach(function (c) { if (c.c === 0 && /^\d{1,2}$/.test(String(c.text || '').trim())) { if (periodStart < 0 || c.r < periodStart) periodStart = c.r; } });
    if (periodStart < 0) { if (!explicitDays) throw new Error('未识别到节次'); periodStart = headerRow + 1; }
    var entries = [];
    cells.forEach(function (c) {
      if (c.r < periodStart) return;
      var day = dayCols[c.c]; if (!day) return;
      var text = String(c.text || '').trim();
      if (!text || /^(上午|下午|晚上|中午)$/.test(text)) return;
      var course = parseCourseCell(text); if (!course.name) return;
      var start = c.r - periodStart + 1; if (start < 1) return;
      entries.push({ name: course.name, room: course.room, teacher: course.teacher, weekday: day, start: start, end: start + (c.rs || 1) - 1, startWeek: course.startWeek, endWeek: course.endWeek, parity: course.parity, raw: course.raw });
    });
    var seen = {};
    entries = entries.filter(function (e) { var k = [e.weekday, e.start, e.name, e.room].join('|'); if (seen[k]) return false; seen[k] = 1; return true; });
    var text = String(ex.text || ''), current = 1, total = 20;
    var m = text.match(/第\s*(\d{1,2})\s*周\s*\/\s*(\d{1,2})\s*周/);
    if (m) { current = +m[1]; total = +m[2]; }
    else {
      var cw = text.match(/(?:当前|本周)\s*[:：]?\s*第?\s*(\d{1,2})\s*周/); if (cw) current = +cw[1];
      var tw = text.match(/(?:共|总共|总计)\s*(\d{1,2})\s*周/); if (tw) total = +tw[1];
    }
    entries.forEach(function (e) { if (e.endWeek && e.endWeek > total && e.endWeek < 99) total = e.endWeek; });
    if (total < current) total = current; if (total < 1) total = 20;
    return {
      entries: entries, currentWeek: current, totalWeeks: total,
      semesterStart: computeSemesterStart(current, new Date()), weekSchema: 2,
      title: ex.title || '教务课表', url: ex.url || '', importedAt: new Date().toISOString()
    };
  }

  function ttInWeek(e, week) {
    if (e.weeks && e.weeks.length) return e.weeks.indexOf(week) > -1;
    var s = e.startWeek || 1, en = e.endWeek || 99;
    if (week < s || week > en) return false;
    if (e.parity === 1 && week % 2 === 0) return false;
    if (e.parity === 2 && week % 2 === 1) return false;
    return true;
  }
  function ttWeeksText(e) {
    if (e.weeks && e.weeks.length) {
      var ws = e.weeks.slice().sort(function (a, b) { return a - b; });
      var parts = [], s = ws[0], p = ws[0];
      for (var i = 1; i <= ws.length; i++) {
        if (i < ws.length && ws[i] === p + 1) { p = ws[i]; continue; }
        parts.push(s === p ? String(s) : s + '-' + p);
        if (i < ws.length) { s = p = ws[i]; }
      }
      return '第 ' + parts.join('、') + ' 周';
    }
    var st = e.startWeek || 1, en = e.endWeek || 99;
    if (st === 1 && en === 99) return '全学期';
    var t = st === en ? '第 ' + st + ' 周' : '第 ' + st + '-' + en + ' 周';
    if (e.parity === 1) t += '（单周）';
    if (e.parity === 2) t += '（双周）';
    return t;
  }
  function liveCurrentWeek(tt) {
    if (!tt) return 1;
    var total = Math.max(1, tt.totalWeeks || 20);
    var nowMon = mondayOfDate(new Date());
    var semMon = parseLocalIsoDate(tt.semesterStart);
    if (semMon) {
      var diffSem = Math.round((nowMon.getTime() - mondayOfDate(semMon).getTime()) / (7 * 86400000));
      return Math.max(1, Math.min(total, 1 + diffSem));
    }
    var base = tt.currentWeek || 1;
    if (!tt.importedAt) return Math.max(1, Math.min(total, base));
    var refDate = new Date(tt.importedAt);
    if (isNaN(refDate.getTime())) return Math.max(1, Math.min(total, base));
    var refMon = mondayOfDate(refDate);
    var diff = Math.round((nowMon.getTime() - refMon.getTime()) / (7 * 86400000));
    return Math.max(1, Math.min(total, base + diff));
  }
  function effectiveTimetable(tt, allExams) {
    if (tt) return tt;
    var anchorIso = null;
    if (allExams && allExams.length) {
      var dm = String(allExams[0].date || '').trim().match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
      if (dm) anchorIso = dm[1] + '-' + ('0' + dm[2]).slice(-2) + '-' + ('0' + dm[3]).slice(-2) + 'T12:00:00';
    }
    return { entries: [], currentWeek: 1, totalWeeks: 20, importedAt: anchorIso };
  }
  function ttWeekMonday(tt, week) {
    var semMon = tt ? parseLocalIsoDate(tt.semesterStart) : null;
    if (semMon) {
      var m1 = mondayOfDate(semMon);
      return new Date(m1.getFullYear(), m1.getMonth(), m1.getDate() + (week - 1) * 7);
    }
    var baseWeek = (tt && tt.currentWeek) ? tt.currentWeek : 1;
    var refDate = (tt && tt.importedAt) ? new Date(tt.importedAt) : new Date();
    if (isNaN(refDate.getTime())) refDate = new Date();
    var refMon = mondayOfDate(refDate);
    return new Date(refMon.getFullYear(), refMon.getMonth(), refMon.getDate() + (week - baseWeek) * 7);
  }
  function calibrateCurrentWeek(targetWeek) {
    var existing = readTimetable();
    var allEx = sortedExams();
    var base = existing ? Object.assign({}, existing) : { entries: [], currentWeek: 1, totalWeeks: 20, title: '我的课表', weekSchema: 2 };
    var total = Math.max(20, Number(base.totalWeeks) || 20, Number(targetWeek) || 1);
    var wk = Math.max(1, Math.min(total, Number(targetWeek) || 1));
    base.currentWeek = wk;
    base.totalWeeks = total;
    base.semesterStart = computeSemesterStart(wk, new Date());
    base.importedAt = new Date().toISOString();
    base.weekSchema = base.weekSchema || 2;
    base.weekDetected = true;
    saveTimetable(base);
    TT.week = wk;
    syncDesktopWidget();
    syncReminders();
    return { week: wk, semesterStart: base.semesterStart, exams: allEx.length };
  }
  function mergeExamLists(prev, incoming) {
    var out = [], map = {};
    function ingest(arr) {
      (Array.isArray(arr) ? arr : []).forEach(function (ex) {
        if (!ex || typeof ex !== 'object') return;
        var dt = String(ex.date || '').trim();
        if (!dt || /未安排|待定|暂未/.test(dt) || !/\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(dt)) return;
        var key = [String(ex.course || '').trim(), dt, String(ex.time || '').trim()].join('|');
        if (!map[key]) {
          var copy = Object.assign({}, ex);
          map[key] = copy;
          out.push(copy);
        } else {
          var cur = map[key];
          if (!cur.room && ex.room) cur.room = ex.room;
          if (!cur.seat && ex.seat) cur.seat = ex.seat;
          if (!cur.type && ex.type) cur.type = ex.type;
          if (!cur.startIso && ex.startIso) cur.startIso = ex.startIso;
        }
      });
    }
    ingest(prev);
    ingest(incoming);
    return out;
  }
  function ttWeekRangeText(tt, week) {
    var mon = ttWeekMonday(tt, week);
    var sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
    return (mon.getMonth() + 1) + '月' + mon.getDate() + '日 – ' + (sun.getMonth() + 1) + '月' + sun.getDate() + '日';
  }
  function examGridSlot(ex, tt) {
    if (!ex) return null;
    var dateStr = String(ex.date || '').trim();
    var m = dateStr.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    var dt = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
    if (!dt || isNaN(dt.getTime())) {
      var m2 = String(ex.startIso || '').trim().match(/(\d{4})-(\d{2})-(\d{2})/);
      if (m2) dt = new Date(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3]));
    }
    if (!dt || isNaN(dt.getTime())) return null;
    var weekday = dt.getDay() === 0 ? 7 : dt.getDay();
    var start = 1, end = 2;
    var tm = String(ex.time || ex.startIso || '').match(/(\d{1,2})[:：](\d{2})(?:\s*[-~至—–]\s*(\d{1,2})[:：](\d{2}))?/);
    if (tm) {
      var sMin = Number(tm[1]) * 60 + Number(tm[2]);
      var eMin = tm[3] ? (Number(tm[3]) * 60 + Number(tm[4])) : (sMin + 100);
      var hit = [];
      BELL_MINS.forEach(function (b) { if (Math.min(eMin, b[2]) - Math.max(sMin, b[1]) >= 15) hit.push(b[0]); });
      if (hit.length) { start = hit[0]; end = hit[hit.length - 1]; if (end === start && end < 11) end = start + 1; }
      else {
        if (sMin < 580) { start = 1; end = 2; }
        else if (sMin < 720) { start = 3; end = 4; }
        else if (sMin < 950) { start = 5; end = 6; }
        else if (sMin < 1080) { start = 7; end = 8; }
        else { start = 9; end = 10; }
      }
    }
    var baseWeek = (tt && tt.currentWeek) ? tt.currentWeek : 1;
    var refMon = ttWeekMonday(tt, baseWeek);
    var exMon = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() - (weekday - 1));
    var week = baseWeek + Math.round((exMon.getTime() - refMon.getTime()) / (7 * 86400000));
    return {
      course: ex.course || '考试', date: ex.date || '', time: ex.time || '', room: ex.room || '',
      seat: ex.seat || '', type: ex.type || '', countdown: examCountdown(ex),
      weekday: weekday, start: start, end: end, week: week
    };
  }
  function examsForTimetableWeek(tt, week) {
    var all = sortedExams(), eff = effectiveTimetable(tt, all);
    return all.map(function (ex) { return examGridSlot(ex, eff); }).filter(function (slot) { return slot && slot.week === week; });
  }
  function readExams() {
    try {
      var raw = storage.getItem(EXAMS_KEY), arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return [];
      return arr.filter(function (ex) {
        if (!ex || typeof ex !== 'object') return false;
        var dt = String(ex.date || '').trim();
        return !!dt && !/未安排|待定|暂未/.test(dt) && /\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(dt);
      });
    } catch (e) { return []; }
  }
  function saveExams(list) { try { storage.setItem(EXAMS_KEY, JSON.stringify(list || [])); } catch (e) { } syncDesktopWidget(); }
  function sortedExams() {
    return readExams().slice().sort(function (a, b) {
      var ax = (a.startIso || a.date || '9999'), bx = (b.startIso || b.date || '9999');
      return ax < bx ? -1 : ax > bx ? 1 : 0;
    });
  }
  function examCountdown(ex) {
    var iso = ex.startIso || (ex.date ? ex.date + 'T09:00' : '');
    if (!iso) return '';
    var d = new Date(iso); if (isNaN(d)) return '';
    var now = new Date(), diff = d.getTime() - now.getTime();
    if (diff < -7200000) return '已结束';
    var todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    var exMid = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    var dayDiff = Math.round((exMid - todayMid) / 86400000);
    if (dayDiff <= 0) {
      if (diff <= 0) return '进行中';
      var mins = Math.ceil(diff / 60000);
      return mins < 60 ? ('今天 · ' + mins + '分钟后') : ('今天 ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2));
    }
    return dayDiff === 1 ? '明天' : ('还有 ' + dayDiff + ' 天');
  }
  function courseNameById(id) {
    var c = (db.courses || []).filter(function (x) { return x.id === id; })[0];
    return c ? c.name : '';
  }

  function syncDesktopWidget() {
    if (!window.GlassClassHost || !window.GlassClassHost.syncWidget) return;
    try {
      var rawTt = readTimetable(), allEx = sortedExams(), tt = effectiveTimetable(rawTt, allEx);
      var totalWeeks = (tt && tt.totalWeeks) ? Math.max(1, tt.totalWeeks) : 20;
      var week = rawTt ? Math.max(1, Math.min(totalWeeks, TT.week || liveCurrentWeek(rawTt))) : Math.max(1, Math.min(totalWeeks, TT.week || 1));
      var today = new Date().getDay(); if (today === 0) today = 7;
      var courses = [];
      ((tt && tt.entries) || []).forEach(function (e) {
        if (!ttInWeek(e, week)) return;
        courses.push({ name: e.name || '课程', room: e.room || '', weekday: e.weekday || 1, start: e.start || 1, end: e.end || e.start || 1 });
      });
      var exams = examsForTimetableWeek(rawTt, week).map(function (ex) {
        return { name: ex.course || '考试', room: ex.room || '', date: ex.date || '', time: ex.time || '', weekday: ex.weekday || 1, start: ex.start || 1, end: ex.end || 2 };
      });
      var todos = [], nowMs = Date.now();
      function pushTodoItem(title, course, dueIso, done, isRemote, itemId, itemKind) {
        if (done || !title) return;
        var dueMs = dueIso ? new Date(dueIso).getTime() : NaN, dueTxt = '', urgent = false;
        if (!isNaN(dueMs)) {
          var diff = dueMs - nowMs;
          if (diff < 0) { dueTxt = '已逾期'; urgent = true; }
          else if (diff < 86400000) { var hrs = Math.max(1, Math.ceil(diff / 3600000)); dueTxt = hrs <= 12 ? (hrs + '小时内') : '今天截止'; urgent = true; }
          else { var d = Math.ceil(diff / 86400000); dueTxt = d === 1 ? '明天截止' : ('还有 ' + d + ' 天'); urgent = d <= 2; }
        }
        todos.push({ id: String(itemId || ''), kind: String(itemKind || (isRemote ? 'remote' : 'todo')), title: String(title), meta: String(course || (isRemote ? '畅课作业' : '本地待办')), due: dueTxt, urgent: urgent, _sort: isNaN(dueMs) ? 9e15 : dueMs });
      }
      (REMOTE.todos || []).forEach(function (t) { pushTodoItem(t.title, t.courseName, t.dueAt || t.endAt, t.done, true, t.id || '', 'remote'); });
      (db.assignments || []).forEach(function (a) { pushTodoItem(a.title, courseNameById(a.courseId) || '本地作业', a.dueAt, a.status === 'done', false, a.id || '', 'assignment'); });
      (db.todos || []).forEach(function (t) { pushTodoItem(t.title, t.priority === 'high' ? '优先待办' : '待办事项', t.dueAt, t.done, false, t.id || '', 'todo'); });
      todos.sort(function (a, b) { return a._sort - b._sort; });
      var allEntries = ((tt && tt.entries) || []).slice(0, 80).map(function (e) {
        return { name: e.name || '课程', room: e.room || '', weekday: e.weekday || 1, start: e.start || 1, end: e.end || e.start || 1, weeks: Array.isArray(e.weeks) ? e.weeks : [] };
      });
      var liveSess = getLiveClassSession();
      var todayCls = getTodayClasses();
      var nowM = (new Date()).getHours() * 60 + (new Date()).getMinutes();
      var nextClsObj = null;
      for (var ci = 0; ci < todayCls.list.length; ci++) {
        var ce = todayCls.list[ci], bm = BELL_MINS[(ce.start || 1) - 1];
        if (bm && bm[1] >= nowM) {
          nextClsObj = { name: ce.name || '课程', room: ce.room || '', start: BELL_STARTS[ce.start] || '', period: ce.start + (ce.end && ce.end !== ce.start ? '-' + ce.end : '') + '节' };
          break;
        }
      }
      var nextEx = sortedExams().filter(function (ex) { var cd = examCountdown(ex); return cd && cd !== '已结束'; })[0] || null;
      window.GlassClassHost.syncWidget(JSON.stringify({
        week: week, totalWeeks: totalWeeks, today: today, dateLabel: todayLabel(),
        courses: courses, allEntries: allEntries, exams: exams, todoTotal: todos.length,
        todos: todos.slice(0, 6).map(function (t) { return { id: t.id, kind: t.kind, title: t.title, meta: t.meta, due: t.due, urgent: t.urgent }; }),
        liveClass: liveSess && liveSess.state === 'in-class' ? { name: liveSess.entry.name, room: liveSess.entry.room || '', remainMin: liveSess.remainMin } : null,
        nextClass: nextClsObj,
        nextExam: nextEx ? { name: nextEx.course, date: nextEx.date || '', time: nextEx.time || '', room: nextEx.room || '', countdown: examCountdown(nextEx) } : null
      }));
    } catch (e) { }
  }

  function getTodayClasses(nowDate) {
    var tt = readTimetable();
    var now = (nowDate && typeof nowDate.getTime === 'function') ? nowDate : new Date();
    var ov = getDayOverride(now);
    var effWd = effectiveWeekdayForDate(now);
    if (!tt || !tt.entries || !tt.entries.length) return { week: 1, list: [], override: ov };
    var week = liveCurrentWeek(tt);
    if (effWd === 0) return { week: week, list: [], override: ov };
    var list = tt.entries.filter(function (e) { return e.weekday === effWd && ttInWeek(e, week); })
      .sort(function (a, b) { return (a.start || 0) - (b.start || 0); });
    return { week: week, list: list, override: ov };
  }

  /* ==========================================================================
     GlassClass 3.1 Studio Engines:
     1. Live Class Cockpit  2. Smart Reminders  3. .ics & Buddy Matcher
     4. GPA Simulator       5. Submission Vault 6. Markdown/Math/Photo Notes
     7. BYOK AI + SM-2 Flashcards
     ========================================================================== */
  function readJson(key, fallback) {
    try { var r = storage.getItem(key); return r ? JSON.parse(r) : fallback; } catch (e) { return fallback; }
  }
  function saveJson(key, val) {
    var raw = JSON.stringify(val);
    if (window.GC && window.GC.StorageManager) {
      window.GC.StorageManager.safeSetItem(storage, key, raw);
      return;
    }
    try { storage.setItem(key, raw); } catch (e) { }
  }
  function shortDigest(str) {
    var h1 = 0xdeadbeef ^ str.length, h2 = 0x41c6ce57 ^ str.length;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 'GC-' + ((h1 >>> 0).toString(16).padStart(8, '0').slice(0, 4) + '-' + (h2 >>> 0).toString(16).padStart(8, '0').slice(0, 4)).toUpperCase();
  }
  function downloadTextFile(filename, mime, content) {
    if (window.GlassClassHost && window.GlassClassHost.exportTextFile) {
      window.GlassClassHost.exportTextFile(filename, mime, content);
      return true;
    }
    try {
      var blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = filename; a.click();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      return true;
    } catch (e) { return false; }
  }

  var PRACTICAL_COURSE_RE = /课程设计|毕业设计|毕业论文|专业实习|生产实习|认识实习|金工实习|冷加工实习|电工实习|电子工艺实习|综合实训|工程实训|专业实训|社会实践|军事训练|军训|集中实践|野外实习|测绘实习|顶岗实习/;
  function isLongPracticalCourse(entry) {
    if (!entry) return false;
    var name = String(entry.name || entry.course || '').trim();
    if (PRACTICAL_COURSE_RE.test(name)) return true;
    var s = Number(entry.start || 0), e = Number(entry.end || s || 0);
    if (s > 0 && e >= s && (e - s + 1) >= 5) return true;
    return false;
  }

  /* ---------- 1. Live In-Class Cockpit Detection ---------- */
  function getLiveClassSession(nowDate) {
    var now = nowDate || new Date();
    var todayInfo = getTodayClasses(now);
    if (!todayInfo.list.length) return null;
    var prefs = readReminderPrefs();
    var mins = now.getHours() * 60 + now.getMinutes();
    var soonest = null;
    for (var i = 0; i < todayInfo.list.length; i++) {
      var e = todayInfo.list[i];
      if (prefs.skipLongPractical !== false && isLongPracticalCourse(e)) continue;
      var sIdx = clamp((e.start || 1) - 1, 0, BELL_MINS.length - 1);
      var eIdx = clamp((e.end || e.start || 1) - 1, sIdx, BELL_MINS.length - 1);
      var startMin = BELL_MINS[sIdx][1], endMin = BELL_MINS[eIdx][2];
      if (mins >= startMin && mins <= endMin) {
        var total = Math.max(1, endMin - startMin);
        return {
          state: 'in-class', entry: e, week: todayInfo.week,
          startMin: startMin, endMin: endMin,
          remainMin: Math.max(1, endMin - mins),
          elapsedPct: clamp((mins - startMin) / total, 0.04, 1)
        };
      }
      if (startMin > mins && startMin - mins <= 30 && !soonest) {
        soonest = {
          state: 'soon', entry: e, week: todayInfo.week,
          startMin: startMin, endMin: endMin,
          untilMin: startMin - mins
        };
      }
    }
    return soonest;
  }

  /* ---------- 2. Smart Reminders Engine (Class + DDL Ladder + Exams) ---------- */
  function readReminderPrefs() {
    var d = readJson(REMINDERS_KEY, null) || {};
    return {
      enabled: d.enabled !== false,
      classLeadMin: Number(d.classLeadMin || 15),
      ddlLadder: d.ddlLadder !== false,
      examAlerts: d.examAlerts !== false,
      quietEnabled: d.quietEnabled !== false,
      quietStart: String(d.quietStart || '23:00'),
      quietEnd: String(d.quietEnd || '07:30'),
      mutedCourses: Array.isArray(d.mutedCourses) ? d.mutedCourses.filter(Boolean) : [],
      classAutoSilence: !!d.classAutoSilence,
      liveCapsule: d.liveCapsule !== false,
      skipLongPractical: d.skipLongPractical !== false
    };
  }
  function saveReminderPrefs(p) {
    saveJson(REMINDERS_KEY, p);
    syncReminders();
    syncClassSilence();
    syncLiveCapsules();
  }
  function normCourseKey(name) {
    return String(name || '').replace(/[（(][^）)]*[）)]|\s+/g, '').toLowerCase();
  }
  function isCourseMuted(courseName, prefs) {
    var p = prefs || readReminderPrefs();
    var k = normCourseKey(courseName);
    if (!k || !p.mutedCourses || !p.mutedCourses.length) return false;
    return p.mutedCourses.some(function (m) {
      var mk = normCourseKey(m);
      return mk && (mk === k || k.indexOf(mk) > -1 || mk.indexOf(k) > -1);
    });
  }
  function adjustForQuietHours(fireMs, prefs) {
    var p = prefs || readReminderPrefs();
    if (!p.quietEnabled) return fireMs;
    var sMin = parseHHMM(p.quietStart, 23 * 60);
    var eMin = parseHHMM(p.quietEnd, 7 * 60 + 30);
    if (sMin === eMin) return fireMs;
    var dt = new Date(fireMs);
    var curMin = dt.getHours() * 60 + dt.getMinutes();
    var inQuiet = sMin > eMin ? (curMin >= sMin || curMin < eMin) : (curMin >= sMin && curMin < eMin);
    if (!inQuiet) return fireMs;
    var target = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), Math.floor(eMin / 60), eMin % 60, 0, 0);
    if (sMin > eMin && curMin >= sMin) target.setDate(target.getDate() + 1);
    return target.getTime();
  }
  function computeClassSilenceSlots(nowDate) {
    var prefs = readReminderPrefs();
    if (!prefs.classAutoSilence) return [];
    var tt = readTimetable();
    if (!tt || !tt.entries || !tt.entries.length) return [];
    var now = (nowDate && typeof nowDate.getTime === 'function') ? nowDate : new Date();
    var nowMs = now.getTime();
    var curWeek = liveCurrentWeek(tt);
    var rawSlots = [];
    for (var dOff = 0; dOff < 7; dOff++) {
      var dayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dOff);
      var calWd = dayDate.getDay(); if (calWd === 0) calWd = 7;
      var wd = effectiveWeekdayForDate(dayDate);
      if (wd === 0) continue;
      var wk = curWeek + (dOff > 0 && calWd < (now.getDay() === 0 ? 7 : now.getDay()) ? 1 : 0);
      tt.entries.forEach(function (e) {
        if (e.weekday !== wd || !ttInWeek(e, wk)) return;
        if (isCourseMuted(e.name, prefs)) return;
        if (prefs.skipLongPractical !== false && isLongPracticalCourse(e)) return;
        var sBm = BELL_MINS[clamp((e.start || 1) - 1, 0, BELL_MINS.length - 1)];
        var eBm = BELL_MINS[clamp((e.end || e.start || 1) - 1, 0, BELL_MINS.length - 1)];
        var startAt = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), Math.floor(sBm[1] / 60), sBm[1] % 60, 0).getTime();
        var endAt = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), Math.floor(eBm[2] / 60), eBm[2] % 60, 0).getTime();
        if (endAt > nowMs + 10000) {
          rawSlots.push({ id: 'sil_' + isoDateLocal(dayDate) + '_' + e.start, startAt: startAt, endAt: endAt, course: e.name || '课程' });
        }
      });
    }
    rawSlots.sort(function (a, b) { return a.startAt - b.startAt; });
    // Merge adjacent or overlapping class windows (gap <= 10 min) to avoid ringer flapping
    var merged = [];
    rawSlots.forEach(function (sl) {
      var last = merged[merged.length - 1];
      if (last && sl.startAt <= last.endAt + 10 * 60000) {
        if (sl.endAt > last.endAt) last.endAt = sl.endAt;
        if (last.course.indexOf(sl.course) < 0) last.course += ' / ' + sl.course;
      } else {
        merged.push(Object.assign({}, sl));
      }
    });
    return merged.slice(0, 24);
  }
  function syncClassSilence() {
    try {
      var slots = computeClassSilenceSlots();
      if (window.GlassClassHost && window.GlassClassHost.scheduleClassSilence) {
        window.GlassClassHost.scheduleClassSilence(JSON.stringify(slots));
      }
      return slots;
    } catch (e) { return []; }
  }
  function computeLiveCapsuleSlots(nowDate) {
    var prefs = readReminderPrefs();
    if (prefs.liveCapsule === false) return [];
    var now = (nowDate && typeof nowDate.getTime === 'function') ? nowDate : new Date();
    var nowMs = now.getTime();
    var leadMin = clamp(Number(prefs.classLeadMin || 15), 5, 45);
    var out = [];
    var tt = readTimetable();
    if (tt && tt.entries && tt.entries.length) {
      var curWeek = liveCurrentWeek(tt);
      for (var dOff = 0; dOff < 7; dOff++) {
        var dayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dOff);
        var calWd = dayDate.getDay(); if (calWd === 0) calWd = 7;
        var wd = effectiveWeekdayForDate(dayDate);
        if (wd === 0) continue;
        var wk = curWeek + (dOff > 0 && calWd < (now.getDay() === 0 ? 7 : now.getDay()) ? 1 : 0);
        tt.entries.forEach(function (e) {
          if (e.weekday !== wd || !ttInWeek(e, wk)) return;
          if (isCourseMuted(e.name, prefs)) return;
          if (prefs.skipLongPractical !== false && isLongPracticalCourse(e)) return;
          var sBm = BELL_MINS[clamp((e.start || 1) - 1, 0, BELL_MINS.length - 1)];
          var eBm = BELL_MINS[clamp((e.end || e.start || 1) - 1, 0, BELL_MINS.length - 1)];
          var startAt = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), Math.floor(sBm[1] / 60), sBm[1] % 60, 0).getTime();
          var endAt = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), Math.floor(eBm[2] / 60), eBm[2] % 60, 0).getTime();
          if (endAt <= nowMs + 10000) return;
          var sStr = BELL_STARTS[e.start] || (('0' + Math.floor(sBm[1] / 60)).slice(-2) + ':' + ('0' + (sBm[1] % 60)).slice(-2));
          var eStr = ('0' + Math.floor(eBm[2] / 60)).slice(-2) + ':' + ('0' + (eBm[2] % 60)).slice(-2);
          var secTxt = '第 ' + (e.start || 1) + (e.end && e.end !== e.start ? ('–' + e.end) : '') + ' 节';
          var wkTxt = ttWeeksText(e);
          out.push({
            id: 'cap_cls_' + isoDateLocal(dayDate) + '_' + e.start + '_' + shortDigest(e.name || ''),
            kind: 'class',
            course: String(e.name || '课程'),
            room: String(e.room || ''),
            teacher: String(e.teacher || ''),
            seat: '',
            sectionText: secTxt,
            weeksText: wkTxt ? ('第 ' + wkTxt + ' 周') : '',
            allowLongPractical: prefs.skipLongPractical === false,
            timeText: sStr && eStr ? (sStr + '–' + eStr) : secTxt,
            leadAt: startAt - leadMin * 60000,
            startAt: startAt,
            endAt: endAt
          });
        });
      }
    }
    sortedExams().forEach(function (ex) {
      var dm = String(ex.date || '').match(/(\d{4})-(\d{2})-(\d{2})/);
      if (!dm) return;
      var tm = String(ex.time || '').match(/(\d{1,2}):(\d{2})(?:\s*[-–~]\s*(\d{1,2}):(\d{2}))?/);
      var sh = tm ? Number(tm[1]) : 9, sm = tm ? Number(tm[2]) : 0;
      var eh = (tm && tm[3]) ? Number(tm[3]) : (sh + 2), em = (tm && tm[4]) ? Number(tm[4]) : sm;
      var startAt = new Date(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]), sh, sm, 0).getTime();
      var endAt = new Date(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]), eh, em, 0).getTime();
      if (endAt <= nowMs + 10000 || startAt > nowMs + 7 * 86400000) return;
      out.push({
        id: 'cap_ex_' + ex.date + '_' + shortDigest(ex.course || ''),
        kind: 'exam',
        course: String(ex.course || '期末考试'),
        room: String(ex.room || ''),
        teacher: '',
        seat: String(ex.seat || ''),
        timeText: String(ex.time || ''),
        leadAt: startAt - 45 * 60000,
        startAt: startAt,
        endAt: endAt
      });
    });
    // F1 作业 <=2h 临期警示实况胶囊（自动路由至 glassclass_urgent_ddl 灵动环渠道）
    var ddlCands = [];
    (REMOTE.todos || []).forEach(function (t) { if (!t.done && (t.dueAt || t.endAt)) ddlCands.push({ id: t.id || t.title, title: t.title, course: t.courseName || '畅课作业', dueIso: t.dueAt || t.endAt }); });
    (db.assignments || []).forEach(function (a) { if (a.status !== 'done' && a.dueAt) ddlCands.push({ id: a.id || a.title, title: a.title, course: courseNameById(a.courseId) || '本地作业', dueIso: a.dueAt }); });
    ddlCands.forEach(function (it) {
      var dueMs = new Date(it.dueIso).getTime();
      if (!Number.isFinite(dueMs) || dueMs <= nowMs + 60000 || dueMs > nowMs + 48 * 3600000) return;
      var leadAt = Math.max(nowMs - 5000, dueMs - 2 * 3600000);
      out.push({
        id: 'cap_ddl_' + shortDigest(String(it.id || it.title || '') + '_' + dueMs),
        kind: 'ddl',
        course: String(it.title || '临期作业'),
        room: String(it.course || '畅课作业'),
        teacher: '',
        seat: '',
        timeText: fmt(it.dueIso) + ' 截止',
        leadAt: leadAt,
        startAt: leadAt,
        endAt: dueMs
      });
    });
    out.sort(function (a, b) { return a.startAt - b.startAt; });
    return out.slice(0, 20);
  }
  function syncLiveCapsules() {
    try {
      var slots = computeLiveCapsuleSlots();
      if (window.GlassClassHost && window.GlassClassHost.scheduleLiveCapsules) {
        window.GlassClassHost.scheduleLiveCapsules(JSON.stringify(slots));
      }
      return slots;
    } catch (e) { return []; }
  }
  function getLiveCapsuleStatusInfo() {
    if (window.GlassClassHost && window.GlassClassHost.getLiveCapsuleStatus) {
      try {
        var parsed = JSON.parse(window.GlassClassHost.getLiveCapsuleStatus() || '{}');
        if (parsed && typeof parsed === 'object') return parsed;
      } catch (e) { }
    }
    return { isFlyme: false, isAndroid16: false, notificationsEnabled: true, modeLabel: '安装 Android APK 后自动启用魅族 Flyme / Android 16 实况胶囊' };
  }
  function computeReminderSchedule(nowDate) {
    var prefs = readReminderPrefs();
    if (!prefs.enabled) return [];
    var now = nowDate || new Date();
    var nowMs = now.getTime();
    var out = [];
    // A. Upcoming classes within 7 days (respects holiday/make-up overrides & muted courses)
    var tt = readTimetable();
    if (tt && tt.entries && tt.entries.length) {
      var curWeek = liveCurrentWeek(tt);
      for (var dOff = 0; dOff < 7; dOff++) {
        var dayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dOff);
        var calWd = dayDate.getDay(); if (calWd === 0) calWd = 7;
        var wd = effectiveWeekdayForDate(dayDate);
        if (wd === 0) continue;
        var wk = curWeek + (dOff > 0 && calWd < (now.getDay() === 0 ? 7 : now.getDay()) ? 1 : 0);
        tt.entries.forEach(function (e) {
          if (e.weekday !== wd || !ttInWeek(e, wk)) return;
          if (isCourseMuted(e.name, prefs)) return;
          if (prefs.skipLongPractical !== false && isLongPracticalCourse(e)) return;
          var bm = BELL_MINS[clamp((e.start || 1) - 1, 0, BELL_MINS.length - 1)];
          var clsTime = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), Math.floor(bm[1] / 60), bm[1] % 60, 0);
          var fireMs = clsTime.getTime() - prefs.classLeadMin * 60000;
          if (fireMs > nowMs + 30000) {
            out.push({
              id: 'cls_' + dayDate.getDate() + '_' + e.start + '_' + shortDigest(e.name || ''),
              at: fireMs, tab: 'timetable', kind: 'class',
              title: prefs.classLeadMin + ' 分钟后上课 · ' + (e.name || '课程'),
              body: [BELL_STARTS[e.start] || ('第' + e.start + '节'), e.room || '教室待定', e.teacher].filter(Boolean).join(' · ')
            });
          }
        });
      }
    }
    // B. DDL Ladder (24h / 3h / 1h before dueAt; respects muted courses & quiet hours)
    if (prefs.ddlLadder) {
      var steps = [[24, '24 小时后截止'], [3, '3 小时后截止'], [1, '最后 1 小时截止']];
      workItems().filter(function (w) { return !w.done && w.dueAt; }).forEach(function (w) {
        if (w.course && isCourseMuted(w.course, prefs)) return;
        var dueMs = new Date(w.dueAt).getTime();
        if (isNaN(dueMs) || dueMs <= nowMs) return;
        steps.forEach(function (st) {
          var rawFire = dueMs - st[0] * 3600000;
          var fireMs = adjustForQuietHours(rawFire, prefs);
          if (fireMs >= dueMs) fireMs = rawFire; // never push past actual deadline
          if (fireMs > nowMs + 30000 && fireMs < nowMs + 14 * 86400000) {
            out.push({
              id: 'ddl_' + st[0] + '_' + shortDigest(String(w.id) + w.title),
              at: fireMs, tab: 'assignments', kind: 'ddl',
              title: st[1] + ' · ' + w.title,
              body: [w.course || '作业与待办', '截止 ' + fmt(w.dueAt)].filter(Boolean).join(' · ')
            });
          }
        });
      });
    }
    // C. Exams (1 day prior 09:00 + morning 07:30; respects quiet hours)
    if (prefs.examAlerts) {
      sortedExams().forEach(function (ex) {
        var m = String(ex.date || '').match(/(\d{4})-(\d{2})-(\d{2})/);
        if (!m) return;
        var y = Number(m[1]), mo = Number(m[2]) - 1, da = Number(m[3]);
        var eve = adjustForQuietHours(new Date(y, mo, da - 1, 9, 0, 0).getTime(), prefs);
        var morn = adjustForQuietHours(new Date(y, mo, da, 7, 30, 0).getTime(), prefs);
        var detail = [ex.time, ex.room, ex.seat ? ('座号 ' + ex.seat) : ''].filter(Boolean).join(' · ');
        if (eve > nowMs + 30000) {
          out.push({ id: 'ex_eve_' + shortDigest(ex.course + ex.date), at: eve, tab: 'timetable', kind: 'exam', title: '明日考试 · ' + ex.course, body: detail || ex.date });
        }
        if (morn > nowMs + 30000) {
          out.push({ id: 'ex_day_' + shortDigest(ex.course + ex.date), at: morn, tab: 'timetable', kind: 'exam', title: '今日考试 · ' + ex.course, body: detail || ex.date });
        }
      });
    }
    out.sort(function (a, b) { return a.at - b.at; });
    return out.slice(0, 32);
  }

  /* ---------- 8. Reader Progress, Exam Sprint, Term Archives, Tags & Grade Search/Sort ---------- */
  function extractTags(text) {
    var m = String(text || '').match(/#[\u4e00-\u9fa5A-Za-z0-9_-]{1,16}/g);
    if (!m) return [];
    var out = [];
    m.forEach(function (t) { if (out.indexOf(t) < 0) out.push(t); });
    return out;
  }
  function readReaderProgressMap() {
    var local = readJson(READER_KEY, {}) || {};
    if (window.GlassClassHost && window.GlassClassHost.getReaderProgressAll) {
      try {
        var nativeMap = JSON.parse(window.GlassClassHost.getReaderProgressAll() || '{}');
        if (nativeMap && typeof nativeMap === 'object') return Object.assign({}, local, nativeMap);
      } catch (e) { }
    }
    return local;
  }
  function saveReaderProgressEntry(key, info) {
    if (!key || !info) return;
    var map = readJson(READER_KEY, {}) || {};
    map[key] = Object.assign({ page: 1, total: 1, bookmarks: [], updatedAt: Date.now() }, map[key] || {}, info);
    saveJson(READER_KEY, map);
  }
  function findReaderProgress(courseId, uploadId, fileName) {
    var map = readReaderProgressMap();
    var k1 = (courseId != null ? String(courseId) : '') + ':' + (uploadId != null ? String(uploadId) : '');
    if (map[k1]) return map[k1];
    if (fileName && map[fileName]) return map[fileName];
    var keys = Object.keys(map);
    for (var i = 0; i < keys.length; i++) {
      var v = map[keys[i]];
      if (v && fileName && v.name === fileName) return v;
    }
    return null;
  }

  function readTermArchives() {
    var arr = readJson(ARCHIVE_KEY, []);
    return Array.isArray(arr) ? arr : [];
  }
  function saveTermArchives(arr) {
    saveJson(ARCHIVE_KEY, Array.isArray(arr) ? arr.slice(0, 16) : []);
  }
  function archiveCurrentTimetable(customLabel) {
    var tt = readTimetable();
    if (!tt || !tt.entries || !tt.entries.length) return null;
    var exams = readExams();
    var label = String(customLabel || tt.title || '').trim();
    if (!label || label === '我的课表') {
      var d = new Date(tt.importedAt || Date.now());
      label = d.getFullYear() + (d.getMonth() >= 7 ? '秋学期' : '春学期');
    }
    var sig = shortDigest(JSON.stringify(tt.entries.map(function (e) { return [e.name, e.weekday, e.start, e.end]; })));
    var list = readTermArchives();
    var existing = list.filter(function (a) { return a && a.sig === sig; })[0];
    if (existing) {
      existing.label = label;
      existing.exams = exams;
      existing.archivedAt = new Date().toISOString();
      saveTermArchives(list);
      return existing;
    }
    var item = {
      id: 'arc_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      sig: sig,
      label: label,
      archivedAt: new Date().toISOString(),
      entryCount: tt.entries.length,
      examCount: exams.length,
      timetable: tt,
      exams: exams
    };
    list.unshift(item);
    saveTermArchives(list);
    return item;
  }
  function getViewingArchive() {
    if (!VIEWING_ARCHIVE_ID) return null;
    var list = readTermArchives();
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].id === VIEWING_ARCHIVE_ID) return list[i];
    }
    VIEWING_ARCHIVE_ID = null;
    return null;
  }

  function readSprintState() {
    var d = readJson(SPRINT_KEY, null) || {};
    return { checklists: (d.checklists && typeof d.checklists === 'object') ? d.checklists : {} };
  }
  function saveSprintState(st) { saveJson(SPRINT_KEY, st); }
  function examSprintKey(ex) { return normCourseKey(ex && ex.course) || String((ex && ex.course) || 'exam'); }

  function buildExamSprintPlan(nowDate) {
    var now = (nowDate && typeof nowDate.getTime === 'function') ? nowDate : new Date();
    var todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    var exams = sortedExams();
    var gs = readGradesState();
    var readerMap = readReaderProgressMap();
    var offlineCw = readOfflineCoursewareList();
    var cards = readFlashcards();
    var sprintSt = readSprintState();
    var subjects = [];

    exams.forEach(function (ex) {
      var m = String(ex.date || '').match(/(\d{4})-(\d{2})-(\d{2})/);
      var daysLeft = 999;
      if (m) {
        var exMid = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
        daysLeft = Math.round((exMid - todayMidnight) / 86400000);
      }
      if (daysLeft < 0) return;
      var cKey = examSprintKey(ex);
      var matchedCourse = matchCourseByName(ex.course);
      var matchedGrade = (gs.items || []).concat(gs.sims || []).filter(function (g) {
        var gk = normCourseKey(g && g.name);
        return gk && (gk === cKey || gk.indexOf(cKey) > -1 || cKey.indexOf(gk) > -1);
      })[0];
      var credits = matchedGrade && Number(matchedGrade.credits) > 0 ? Number(matchedGrade.credits) : 3.0;

      // Courseware reading progress
      var cwRead = 0, cwTotal = 0, cwFiles = 0;
      Object.keys(readerMap).forEach(function (k) {
        var r = readerMap[k];
        if (!r || !r.total) return;
        var rk = normCourseKey(r.courseName || r.name);
        var idMatch = matchedCourse && r.courseId && String(r.courseId) === String(matchedCourse.id);
        if (idMatch || (rk && (rk.indexOf(cKey) > -1 || cKey.indexOf(rk) > -1))) {
          cwFiles++; cwRead += Math.min(r.page || 0, r.total); cwTotal += r.total;
        }
      });
      var offMatched = offlineCw.filter(function (f) {
        var fk = normCourseKey((f.courseName || '') + ' ' + (f.name || ''));
        return (matchedCourse && String(f.courseId) === String(matchedCourse.id)) || (fk && fk.indexOf(cKey) > -1);
      }).length;
      var cwPct = cwTotal > 0 ? Math.round((cwRead / cwTotal) * 100) : (offMatched > 0 ? 15 : 0);

      // Flashcards mastery
      var matchedCards = cards.filter(function (c) {
        var ck = normCourseKey((c.course || '') + ' ' + (c.front || ''));
        return ck && (ck.indexOf(cKey) > -1 || cKey.indexOf(ck) > -1);
      });
      var fcMastered = matchedCards.filter(function (c) { return (c.reps || 0) >= 2; }).length;
      var fcPct = matchedCards.length > 0 ? Math.round((fcMastered / matchedCards.length) * 100) : 0;

      // Notes
      var noteCount = (db.notes || []).filter(function (n) {
        var nk = normCourseKey(courseNameById(n.courseId) + ' ' + (n.title || ''));
        return (matchedCourse && String(n.courseId) === String(matchedCourse.id)) || (nk && nk.indexOf(cKey) > -1);
      }).length;

      // Per-exam checklist
      var checks = Array.isArray(sprintSt.checklists[cKey]) ? sprintSt.checklists[cKey] : [];
      var checkDone = checks.filter(function (it) { return it && it.done; }).length;
      var checkPct = checks.length > 0 ? Math.round((checkDone / checks.length) * 100) : 0;

      // Weighted composite readiness
      var weights = [], vals = [];
      if (cwTotal > 0 || offMatched > 0) { weights.push(0.4); vals.push(cwPct); }
      if (matchedCards.length > 0) { weights.push(0.35); vals.push(fcPct); }
      if (checks.length > 0) { weights.push(0.45); vals.push(checkPct); }
      if (!weights.length) {
        weights.push(1); vals.push(Math.min(40, noteCount * 15));
      }
      var wSum = weights.reduce(function (a, b) { return a + b; }, 0);
      var readinessPct = clamp(Math.round(vals.reduce(function (s, v, idx) { return s + v * weights[idx]; }, 0) / wSum), 0, 100);
      var urgencyWeight = daysLeft <= 3 ? 3.0 : (daysLeft <= 7 ? 2.0 : (daysLeft <= 14 ? 1.3 : 0.8));
      var priorityScore = Number((credits * urgencyWeight * (1.15 - readinessPct / 100)).toFixed(2));
      var urgency = daysLeft <= 3 ? '冲刺' : (daysLeft <= 7 ? '临近' : '备考');

      subjects.push({
        key: cKey, exam: ex, courseId: matchedCourse ? matchedCourse.id : '',
        daysLeft: daysLeft, urgency: urgency, credits: credits,
        cwFiles: cwFiles, cwPct: cwPct,
        fcTotal: matchedCards.length, fcMastered: fcMastered, fcPct: fcPct,
        noteCount: noteCount, checks: checks, checkDone: checkDone,
        readinessPct: readinessPct, priorityScore: priorityScore
      });
    });

    subjects.sort(function (a, b) {
      if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
      return a.daysLeft - b.daysLeft;
    });
    return {
      subjects: subjects,
      focus: subjects[0] || null,
      avgReadiness: subjects.length ? Math.round(subjects.reduce(function (s, x) { return s + x.readinessPct; }, 0) / subjects.length) : 0
    };
  }

  function filterAndSortGrades(items, opts) {
    opts = opts || {};
    var q = String(opts.query || '').trim().toLowerCase();
    var term = String(opts.term || 'all');
    var failOnly = !!opts.failOnly;
    var sort = String(opts.sort || 'term-desc');

    var rows = (items || []).map(function (g, idx) {
      return Object.assign({}, g, { _origIdx: idx });
    }).filter(function (g) {
      if (term !== 'all' && String(g.term || '未分学期') !== term) return false;
      if (failOnly && Number(g.score) >= 60) return false;
      if (q) {
        var hay = [g.name, g.term, g.category, g.score, g.credits].join(' ').toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });

    rows.sort(function (a, b) {
      if (sort === 'score-desc') return Number(b.score || 0) - Number(a.score || 0);
      if (sort === 'score-asc') return Number(a.score || 0) - Number(b.score || 0);
      if (sort === 'credit-desc') {
        var cd = Number(b.credits || 0) - Number(a.credits || 0);
        return cd !== 0 ? cd : (Number(b.score || 0) - Number(a.score || 0));
      }
      if (sort === 'name-asc') return String(a.name || '').localeCompare(String(b.name || ''), 'zh-CN');
      // term-desc (default)
      var td = String(b.term || '').localeCompare(String(a.term || ''));
      return td !== 0 ? td : (Number(b.score || 0) - Number(a.score || 0));
    });
    return rows;
  }

  function globalSearchAll(rawQuery) {
    var q = String(rawQuery || '').trim().toLowerCase();
    if (!q) return { total: 0, courses: [], work: [], exams: [], notes: [], flashcards: [], files: [], rooms: [] };
    var out = { total: 0, courses: [], work: [], exams: [], notes: [], flashcards: [], files: [], rooms: [] };

    ((REMOTE.courses || []).concat(db.courses || [])).forEach(function (c) {
      if ((String(c.name || '') + ' ' + String(c.code || '') + ' ' + String(c.instructor || '')).toLowerCase().indexOf(q) > -1) {
        out.courses.push(c);
      }
    });
    workItems().forEach(function (w) {
      if ((String(w.title || '') + ' ' + String(w.course || '')).toLowerCase().indexOf(q) > -1) out.work.push(w);
    });
    sortedExams().forEach(function (ex) {
      if ([ex.course, ex.date, ex.time, ex.room, ex.seat].join(' ').toLowerCase().indexOf(q) > -1) out.exams.push(ex);
    });
    (db.notes || []).forEach(function (n) {
      var title = String(n.title || ''), body = String(n.body || '');
      var hay = (title + ' ' + body + ' ' + courseNameById(n.courseId)).toLowerCase();
      var pos = hay.indexOf(q);
      if (pos > -1) {
        var bPos = body.toLowerCase().indexOf(q);
        var snippet = bPos > -1 ? body.slice(Math.max(0, bPos - 14), bPos + q.length + 28).replace(/\s+/g, ' ') : body.slice(0, 42).replace(/\s+/g, ' ');
        out.notes.push({ note: n, snippet: snippet });
      }
    });
    readFlashcards().forEach(function (fc) {
      if ([fc.course, fc.front, fc.back].join(' ').toLowerCase().indexOf(q) > -1) out.flashcards.push(fc);
    });
    var seenFile = {};
    readOfflineCoursewareList().forEach(function (f) {
      if ([f.name, f.courseName].join(' ').toLowerCase().indexOf(q) > -1) {
        seenFile[f.name] = true;
        out.files.push({ name: f.name, courseName: f.courseName || '离线课件', localPath: f.localPath, offline: true });
      }
    });
    var rMap = readReaderProgressMap();
    Object.keys(rMap).forEach(function (k) {
      var r = rMap[k];
      if (!r || !r.name || seenFile[r.name]) return;
      if ([r.name, r.courseName].join(' ').toLowerCase().indexOf(q) > -1) {
        out.files.push({ name: r.name, courseName: r.courseName || '课件', page: r.page, total: r.total, offline: false });
      }
    });
    (readFreeRoomsState().rooms || []).forEach(function (rm) {
      if ([rm.room, rm.building, rm.type].join(' ').toLowerCase().indexOf(q) > -1) out.rooms.push(rm);
    });
    out.total = out.courses.length + out.work.length + out.exams.length + out.notes.length + out.flashcards.length + out.files.length + out.rooms.length;
    return out;
  }
  function syncReminders() {
    try {
      var list = computeReminderSchedule();
      if (window.GlassClassHost && window.GlassClassHost.scheduleReminders) {
        window.GlassClassHost.scheduleReminders(JSON.stringify(list));
      }
      return list;
    } catch (e) { return []; }
  }

  /* ---------- 3. RFC 5545 .ics Export & Buddy Privacy-Safe Free-Slot Matcher ---------- */
  function icsPad(n) { return ('0' + n).slice(-2); }
  function icsDateLocal(d, mins) {
    var hh = Math.floor(mins / 60), mm = mins % 60;
    return d.getFullYear() + icsPad(d.getMonth() + 1) + icsPad(d.getDate()) + 'T' + icsPad(hh) + icsPad(mm) + '00';
  }
  function icsEsc(s) {
    return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  }
  function buildTimetableIcs() {
    var tt = readTimetable(), allExams = sortedExams();
    var eff = effectiveTimetable(tt, allExams);
    var totalWeeks = Math.max(1, (eff && eff.totalWeeks) || 20);
    var lead = readReminderPrefs().classLeadMin || 15;
    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//GlassClass//Academic Studio//ZH',
      'CALSCALE:GREGORIAN',
      'X-WR-CALNAME:GlassClass 课表与考试',
      'X-WR-TIMEZONE:Asia/Shanghai'
    ];
    var nowStamp = icsDateLocal(new Date(), (new Date()).getHours() * 60 + (new Date()).getMinutes());
    var count = 0;
    if (tt && tt.entries && tt.entries.length) {
      for (var w = 1; w <= totalWeeks; w++) {
        var mon = ttWeekMonday(eff, w);
        for (var colDay = 1; colDay <= 7; colDay++) {
          var dt = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + (colDay - 1));
          var effWd = effectiveWeekdayForDate(dt);
          if (effWd === 0) continue;
          tt.entries.forEach(function (e, ei) {
            if (e.weekday !== effWd || !ttInWeek(e, w)) return;
            var sIdx = clamp((e.start || 1) - 1, 0, BELL_MINS.length - 1);
            var eIdx = clamp((e.end || e.start || 1) - 1, sIdx, BELL_MINS.length - 1);
            lines.push('BEGIN:VEVENT');
            lines.push('UID:gc-cls-w' + w + '-d' + colDay + '-p' + e.start + '-' + ei + '@glassclass');
            lines.push('DTSTAMP:' + nowStamp);
            lines.push('DTSTART;TZID=Asia/Shanghai:' + icsDateLocal(dt, BELL_MINS[sIdx][1]));
            lines.push('DTEND;TZID=Asia/Shanghai:' + icsDateLocal(dt, BELL_MINS[eIdx][2]));
            lines.push('SUMMARY:' + icsEsc(e.name || '课程'));
            if (e.room) lines.push('LOCATION:' + icsEsc(e.room));
            lines.push('DESCRIPTION:' + icsEsc(['第 ' + w + ' 周', '第 ' + e.start + '-' + (e.end || e.start) + ' 节', e.teacher].filter(Boolean).join(' · ')));
            lines.push('BEGIN:VALARM', 'TRIGGER:-PT' + lead + 'M', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc((e.name || '课程') + ' 即将开始'), 'END:VALARM');
            lines.push('END:VEVENT');
            count++;
          });
        }
      }
    }
    allExams.forEach(function (ex, xi) {
      var m = String(ex.date || '').match(/(\d{4})-(\d{2})-(\d{2})/);
      if (!m) return;
      var dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      var tm = String(ex.time || '').match(/(\d{1,2}):(\d{2})(?:\s*[-~至]\s*(\d{1,2}):(\d{2}))?/);
      var sM = tm ? Number(tm[1]) * 60 + Number(tm[2]) : 540;
      var eM = (tm && tm[3]) ? Number(tm[3]) * 60 + Number(tm[4]) : (sM + 120);
      lines.push('BEGIN:VEVENT');
      lines.push('UID:gc-exam-' + ex.date + '-' + xi + '@glassclass');
      lines.push('DTSTAMP:' + nowStamp);
      lines.push('DTSTART;TZID=Asia/Shanghai:' + icsDateLocal(dt, sM));
      lines.push('DTEND;TZID=Asia/Shanghai:' + icsDateLocal(dt, eM));
      lines.push('SUMMARY:' + icsEsc('[考试] ' + (ex.course || '考试')));
      if (ex.room) lines.push('LOCATION:' + icsEsc(ex.room + (ex.seat ? (' · 座号 ' + ex.seat) : '')));
      lines.push('DESCRIPTION:' + icsEsc([ex.type, ex.seat ? ('座号 ' + ex.seat) : ''].filter(Boolean).join(' · ')));
      lines.push('BEGIN:VALARM', 'TRIGGER:-PT60M', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc('考试提醒：' + (ex.course || '')), 'END:VALARM');
      lines.push('END:VEVENT');
      count++;
    });
    lines.push('END:VCALENDAR');
    return { ics: lines.join('\r\n') + '\r\n', count: count };
  }

  function buildOccupancyMatrix(tt, week) {
    var mat = [];
    for (var d = 0; d < 7; d++) { mat[d] = []; for (var p = 0; p < 12; p++) mat[d][p] = 0; }
    if (!tt || !tt.entries) return mat;
    var wk = week || liveCurrentWeek(tt);
    tt.entries.forEach(function (e) {
      if (!ttInWeek(e, wk)) return;
      var di = clamp((e.weekday || 1) - 1, 0, 6);
      var st = clamp((e.start || 1) - 1, 0, 11), en = clamp((e.end || e.start || 1) - 1, st, 11);
      for (var p = st; p <= en; p++) mat[di][p] = 1;
    });
    return mat;
  }
  function encodeBuddyCode(tt, week, nick) {
    var mat = buildOccupancyMatrix(tt, week);
    var bits = '';
    for (var d = 0; d < 7; d++) for (var p = 0; p < 12; p++) bits += mat[d][p] ? '1' : '0';
    var hex = '';
    for (var i = 0; i < bits.length; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
    var payload = JSON.stringify({ v: 1, w: week || 1, n: String(nick || '我').slice(0, 12), m: hex });
    var b64 = (typeof btoa === 'function') ? btoa(unescape(encodeURIComponent(payload))) : Buffer.from(payload, 'utf8').toString('base64');
    return 'GCB1:' + b64;
  }
  function decodeBuddyCode(raw) {
    var s = String(raw || '').trim();
    if (s.indexOf('GCB1:') === 0) s = s.slice(5);
    var jsonStr = (typeof atob === 'function') ? decodeURIComponent(escape(atob(s))) : Buffer.from(s, 'base64').toString('utf8');
    var o = JSON.parse(jsonStr);
    if (!o || typeof o.m !== 'string' || o.m.length < 21) throw new Error('课表码格式无效');
    var bits = '';
    for (var i = 0; i < 21; i++) bits += ('0000' + parseInt(o.m.charAt(i), 16).toString(2)).slice(-4);
    var mat = [];
    for (var d = 0; d < 7; d++) {
      mat[d] = [];
      for (var p = 0; p < 12; p++) mat[d][p] = bits.charAt(d * 12 + p) === '1' ? 1 : 0;
    }
    return { week: o.w || 1, nick: o.n || '搭子', matrix: mat };
  }
  function findSharedFreeWindows(myMat, buddyMat) {
    var dayNames = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    var wins = [];
    for (var d = 0; d < 5; d++) {
      var runStart = -1;
      for (var p = 0; p <= 10; p++) {
        var free = p < 10 && !myMat[d][p] && !buddyMat[d][p];
        if (free && runStart < 0) runStart = p;
        if (!free && runStart >= 0) {
          var len = p - runStart;
          if (len >= 2) {
            wins.push({
              day: dayNames[d], start: runStart + 1, end: p, len: len,
              label: dayNames[d] + ' ' + BELL_STARTS[runStart + 1] + ' · 第' + (runStart + 1) + '-' + p + '节 (' + len + '节连空)'
            });
          }
          runStart = -1;
        }
      }
    }
    wins.sort(function (a, b) { return b.len - a.len; });
    return wins.slice(0, 6);
  }

  /* ---------- 4. GPA Analytics & What-If Simulator ---------- */
  function readGradesState() {
    var st = readJson(GRADES_KEY, null);
    if (st && Array.isArray(st.items)) {
      if (!Array.isArray(st.sims)) st.sims = [];
      return st;
    }
    return { scale: '4.0', targetGpa: 3.80, items: [], sims: [] };
  }
  function saveGradesState(st) {
    if (st && Array.isArray(st.items) && st.items.length) computeAndStoreSyncDiff('grades', st.items);
    saveJson(GRADES_KEY, st);
  }
  function scoreToPoint(score, scale) {
    var n = Number(score);
    if (isNaN(n)) return 0;
    if (scale === '5.0') return n < 60 ? 0 : Math.max(0, Math.min(5, (n - 50) / 10));
    if (scale === '100') return Math.max(0, Math.min(100, n));
    // Standard 4.0 Chinese university piecewise scale
    if (n >= 90) return 4.0;
    if (n >= 85) return 3.7;
    if (n >= 82) return 3.3;
    if (n >= 78) return 3.0;
    if (n >= 75) return 2.7;
    if (n >= 72) return 2.3;
    if (n >= 68) return 2.0;
    if (n >= 64) return 1.5;
    if (n >= 60) return 1.0;
    return 0;
  }
  function calcGpaStats(items, sims, scale) {
    var all = (items || []).concat(sims || []);
    var totCred = 0, weightedGp = 0, weightedScore = 0;
    var termMap = {};
    all.forEach(function (g) {
      var cr = Math.max(0, Number(g.credits || 0));
      var sc = Number(g.score);
      if (cr <= 0 || isNaN(sc)) return;
      var gp = (g.gpa != null && scale === '4.0' && !g.isSim && Number(g.gpa) > 0 && Number(g.gpa) <= 4.0)
        ? Number(g.gpa)
        : scoreToPoint(sc, scale);
      totCred += cr;
      weightedGp += gp * cr;
      weightedScore += sc * cr;
      var tm = g.term || '当前学期';
      if (!termMap[tm]) termMap[tm] = { term: tm, cred: 0, gpSum: 0 };
      termMap[tm].cred += cr;
      termMap[tm].gpSum += gp * cr;
    });
    var terms = Object.keys(termMap).sort().map(function (k) {
      return { term: k, gpa: termMap[k].cred ? (termMap[k].gpSum / termMap[k].cred) : 0, cred: termMap[k].cred };
    });
    return {
      gpa: totCred ? (weightedGp / totCred) : 0,
      avgScore: totCred ? (weightedScore / totCred) : 0,
      totalCredits: totCred,
      count: all.length,
      terms: terms
    };
  }

  /* ---------- 10. Graduation Credit Progress Tracker ---------- */
  var DEFAULT_CREDIT_TARGETS = { required: 100, elective: 28, general: 16, practice: 16 };
  function classifyCreditBucket(category) {
    var c = String(category || '').trim();
    if (/实践|实验|实习|实训|课程设计|毕业设计|毕设/.test(c)) return 'practice';
    if (/通识|公选|公共选修|素质|美育|文化|体育|任选/.test(c)) return 'general';
    if (/专业选修|限选|方向选修|选修/.test(c)) return 'elective';
    return 'required';
  }
  function calcCreditProgress(items, customTargets) {
    var tg = Object.assign({}, DEFAULT_CREDIT_TARGETS, customTargets || {});
    var buckets = {
      required: { key: 'required', label: '必修课', earned: 0, target: Math.max(1, Number(tg.required) || 100) },
      elective: { key: 'elective', label: '专业选修', earned: 0, target: Math.max(1, Number(tg.elective) || 28) },
      general:  { key: 'general',  label: '通识选修', earned: 0, target: Math.max(1, Number(tg.general) || 16) },
      practice: { key: 'practice', label: '实践与实验', earned: 0, target: Math.max(1, Number(tg.practice) || 16) }
    };
    var retakes = [];
    (items || []).forEach(function (g) {
      if (!g) return;
      var cr = Math.max(0, Number(g.credits || 0));
      var sc = Number(g.score);
      if (cr <= 0 || isNaN(sc)) return;
      if (sc < 60) {
        retakes.push({ name: g.name || '未命名课程', score: sc, credits: cr, term: g.term || '' });
        return;
      }
      var bk = classifyCreditBucket(g.category);
      buckets[bk].earned = Math.round((buckets[bk].earned + cr) * 10) / 10;
    });
    var list = [buckets.required, buckets.elective, buckets.general, buckets.practice];
    var totalEarned = Math.round(list.reduce(function (s, b) { return s + b.earned; }, 0) * 10) / 10;
    var totalTarget = Math.round(list.reduce(function (s, b) { return s + b.target; }, 0) * 10) / 10;
    var pct = totalTarget > 0 ? clamp(Math.round((totalEarned / totalTarget) * 100), 0, 100) : 0;
    return { buckets: list, totalEarned: totalEarned, totalTarget: totalTarget, pct: pct, retakes: retakes };
  }

  /* ---------- 7. Offline SWR Snapshot Cache Engine ---------- */
  function swrAccountKey() {
    var base = normalizeEntry((db.settings && db.settings.ssoUrl) || '').base;
    var usr = String((db.settings && db.settings.ssoUser) || '').trim();
    return base ? (base + '|' + usr) : '';
  }
  function readSwrSnapshot() {
    var acct = swrAccountKey();
    if (!acct) return null;
    var snap = readJson(SWR_KEY, null);
    if (!snap || snap.account !== acct) return null;
    return snap;
  }
  function saveSwrSnapshot(patch) {
    var acct = swrAccountKey();
    if (!acct) return;
    var cur = readSwrSnapshot() || { account: acct, updatedAt: 0 };
    Object.keys(patch || {}).forEach(function (k) { cur[k] = patch[k]; });
    cur.account = acct;
    cur.updatedAt = Date.now();
    saveJson(SWR_KEY, cur);
  }
  function clearSwrSnapshot() {
    try { storage.removeItem(SWR_KEY); } catch (e) { }
  }

  /* ---------- 4. Offline Courseware Cache & Batch Download Engine ---------- */
  var OFFLINE_BATCH = { active: false, courseId: null, courseName: '', queue: [], done: 0, total: 0, failed: 0 };
  function readOfflineCoursewareList() {
    if (window.GlassClassHost && window.GlassClassHost.listOfflineCourseware) {
      try {
        var raw = window.GlassClassHost.listOfflineCourseware();
        var arr = raw ? JSON.parse(raw) : [];
        if (Array.isArray(arr)) return arr;
      } catch (e) { }
    }
    var local = readJson(OFFLINE_CW_KEY, []);
    return Array.isArray(local) ? local : [];
  }
  function saveOfflineCoursewareFallback(entry) {
    var arr = readJson(OFFLINE_CW_KEY, []);
    if (!Array.isArray(arr)) arr = [];
    arr = arr.filter(function (x) { return x && x.key !== entry.key; });
    arr.unshift(entry);
    saveJson(OFFLINE_CW_KEY, arr);
    return arr;
  }
  function findOfflineCourseware(uploadId) {
    var uid = String(uploadId || '');
    if (!uid) return null;
    var list = readOfflineCoursewareList();
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].uploadId) === uid) return list[i];
    }
    return null;
  }
  function kickNextOfflineBatchItem() {
    if (!OFFLINE_BATCH.active) return;
    if (!OFFLINE_BATCH.queue.length) {
      var okCnt = OFFLINE_BATCH.done - OFFLINE_BATCH.failed;
      var failCnt = OFFLINE_BATCH.failed;
      OFFLINE_BATCH.active = false;
      render();
      toast(failCnt ? ('离线缓存完成：成功 ' + okCnt + ' 个，失败 ' + failCnt + ' 个') : ('已完成本课 ' + okCnt + ' 个课件离线缓存'));
      return;
    }
    var next = OFFLINE_BATCH.queue.shift();
    if (window.GlassClassHost && window.GlassClassHost.cacheCoursewareFile) {
      window.GlassClassHost.cacheCoursewareFile(
        String(OFFLINE_BATCH.courseId || '0'),
        String(OFFLINE_BATCH.courseName || ''),
        String(next.id),
        String(next.refId || next.id),
        String(next.title || next.name || ('课件_' + next.id))
      );
    } else {
      // Browser/test preview fallback
      var entry = {
        key: String(OFFLINE_BATCH.courseId || '0') + ':' + String(next.id),
        courseId: String(OFFLINE_BATCH.courseId || '0'),
        courseName: String(OFFLINE_BATCH.courseName || ''),
        uploadId: String(next.id),
        refId: String(next.refId || next.id),
        name: String(next.title || next.name || ('课件_' + next.id)),
        localPath: 'offline://' + String(next.id),
        size: Number(next.size || 0),
        savedAt: Date.now()
      };
      saveOfflineCoursewareFallback(entry);
      OFFLINE_BATCH.done++;
      setTimeout(kickNextOfflineBatchItem, 10);
    }
  }
  function startBatchCacheCourseware(courseId, courseName, items) {
    var list = (items || []).filter(function (f) { return f && f.id && !findOfflineCourseware(f.id); });
    if (!list.length) { toast('本课程全部课件已离线缓存'); return; }
    OFFLINE_BATCH = { active: true, courseId: String(courseId || '0'), courseName: String(courseName || ''), queue: list.slice(), done: 0, total: list.length, failed: 0 };
    render();
    toast('开始离线缓存 ' + list.length + ' 个课件…');
    kickNextOfflineBatchItem();
  }

  /* ---------- 6. Empty Classroom Quick Finder State ---------- */
  var FREE_ROOMS = { building: 'all', keyword: '', minSeats: 0 };
  function readFreeRoomsState() {
    var st = readJson(FREEROOMS_KEY, null);
    if (st && Array.isArray(st.rooms)) return st;
    return { fetchedAt: '', rooms: [] };
  }
  function saveFreeRoomsState(st) { saveJson(FREEROOMS_KEY, st); }

  /* ---------- 2. Homework Submission Feedback Parser ---------- */
  function parseSubmissionFeedback(payload) {
    if (!payload || typeof payload !== 'object') return null;
    var list = pickList(payload, ['submissions', 'list', 'items', 'data']);
    var sub = null;
    if (list.length) {
      sub = list[0];
    } else if (payload.submission && typeof payload.submission === 'object') {
      sub = payload.submission;
    } else if (payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) {
      sub = payload.data.submission || payload.data;
    } else {
      sub = payload;
    }
    if (!sub || typeof sub !== 'object') return null;
    var score = pick(sub.score, sub.final_score, sub.instructor_score, sub.grade, sub.marked_score);
    var fullScore = pick(sub.full_score, sub.max_score, sub.total_score);
    var comment = stripHtmlKeepBreaks(pick(sub.instructor_comment, sub.teacher_comment, sub.remark, sub.feedback, sub.marked_comment));
    var studentText = stripHtmlKeepBreaks(pick(sub.comment, sub.content, sub.text));
    var statusRaw = String(pick(sub.status, sub.submission_status, sub.marking_status) || '').toLowerCase();
    var submittedAt = pick(sub.submitted_at, sub.updated_at, sub.created_at);
    var myUploads = extractCoursewareUploads({ uploads: sub.uploads || sub.attachments || [] });
    var markedUploads = extractCoursewareUploads({ uploads: sub.marked_uploads || sub.instructor_uploads || sub.feedback_uploads || [] });
    var hasAnything = (score !== null && score !== '') || !!comment || !!studentText || myUploads.length > 0 || markedUploads.length > 0 || !!submittedAt;
    if (!hasAnything) return null;
    var statusLabel = /return|reject|redo/.test(statusRaw) ? '已退回待重交'
      : ((score !== null && score !== '') || /mark|grade|scored/.test(statusRaw)) ? '已批改'
      : '已提交';
    return {
      score: score !== null && score !== '' ? String(score) : '',
      fullScore: fullScore !== null && fullScore !== '' ? String(fullScore) : '',
      statusLabel: statusLabel,
      comment: comment,
      studentText: studentText,
      submittedAt: submittedAt,
      myUploads: myUploads,
      markedUploads: markedUploads
    };
  }

  /* ---------- 3. Authenticated In-App TronClass Activity Launcher ---------- */
  function launchTronclassActivity(opts) {
    var base = normalizeEntry((db.settings && db.settings.ssoUrl) || '').base;
    var courseId = opts.courseId || COURSE.id || '';
    var actId = opts.activityId || '';
    var title = opts.title || '畅课活动';
    var url = opts.url || '';
    if (!url && base && courseId) {
      url = actId
        ? (base + '/course/' + encodeURIComponent(courseId) + '/learning-activity/full-screen#/' + encodeURIComponent(actId))
        : (base + '/course/' + encodeURIComponent(courseId) + '/ng#/' + (opts.section || 'exams'));
    }
    if (!url) { toast('请先在设置页配置畅课站点地址'); return; }
    if (window.GlassClassHost && window.GlassClassHost.openTronclassWeb) {
      window.GlassClassHost.openTronclassWeb(url, title);
    } else if (window.open) {
      window.open(url, '_blank');
    }
  }

  /* ---------- 5. Homework Auto-Rename & Submission Receipt Vault ---------- */
  function readHwPrefs() {
    var p = readJson(HW_PREFS_KEY, null) || {};
    return { autoRename: p.autoRename !== false, template: p.template || '{学号}_{姓名}_{作业名}' };
  }
  function saveHwPrefs(p) { saveJson(HW_PREFS_KEY, p); }
  function studentIdentity() {
    var pf = (REMOTE.profile && (REMOTE.profile.profile || REMOTE.profile.user || REMOTE.profile)) || {};
    return {
      no: String(pick(pf.user_no, pf.student_no, pf.username, db.settings && db.settings.ssoUser) || '学号').trim(),
      name: String(pick(pf.name, pf.nickname) || '姓名').trim()
    };
  }
  function formatStandardBaseName(hwTitle, template) {
    var id = studentIdentity();
    var cleanHw = String(hwTitle || '作业').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 36);
    return String(template || '{学号}_{姓名}_{作业名}')
      .replace(/\{学号\}/g, id.no)
      .replace(/\{姓名\}/g, id.name)
      .replace(/\{作业名\}/g, cleanHw)
      .replace(/[\\/:*?"<>|]+/g, '_');
  }
  function readReceipts() { return readJson(RECEIPTS_KEY, []); }
  function recordSubmissionReceipt(hwId, hwTitle, files, textLen) {
    var arr = readReceipts();
    var ts = new Date().toISOString();
    var fileList = (files || []).map(function (f) { return { name: f.name, size: Number(f.size || 0) }; });
    var rawSig = [hwId, hwTitle, ts, fileList.map(function (f) { return f.name + ':' + f.size; }).join(','), textLen].join('|');
    var entry = { id: 'rcpt_' + Date.now(), homeworkId: String(hwId || ''), title: hwTitle || '作业', submittedAt: ts, files: fileList, textLen: Number(textLen || 0), digest: shortDigest(rawSig) };
    arr.unshift(entry);
    saveJson(RECEIPTS_KEY, arr.slice(0, 80));
    return entry;
  }

  /* ---------- 6. Knowledge Notes: Markdown + Math + Blackboard Photos + Outline Export ---------- */
  function readNotePhotosMap() {
    if (window.GC && window.GC.StorageManager) {
      var raw = window.GC.StorageManager.getMediaBlobSync('notephotos', storage, NOTE_PHOTOS_KEY);
      if (raw) { try { return typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { } }
    }
    return readJson(NOTE_PHOTOS_KEY, {});
  }
  function saveNotePhotosMap(m) {
    var payload = JSON.stringify(m || {});
    if (window.GC && window.GC.StorageManager) {
      window.GC.StorageManager.putMediaBlob('notephotos', payload, function (idbOk) {
        if (idbOk) { try { storage.removeItem(NOTE_PHOTOS_KEY); } catch (e) { } }
      });
      if (!window.GC.StorageManager.isIdbReady()) {
        window.GC.StorageManager.safeSetItem(storage, NOTE_PHOTOS_KEY, payload);
      }
      return;
    }
    saveJson(NOTE_PHOTOS_KEY, m);
  }
  function getNotePhotos(noteId) { var m = readNotePhotosMap(); return Array.isArray(m[noteId]) ? m[noteId] : []; }
  function setNotePhotos(noteId, arr) {
    var m = readNotePhotosMap();
    if (arr && arr.length) m[noteId] = arr.slice(0, 4);
    else delete m[noteId];
    saveNotePhotosMap(m);
  }
  function formatMathExpr(tex) {
    var s = esc(tex);
    var map = {
      '\\alpha': 'α', '\\beta': 'β', '\\gamma': 'γ', '\\delta': 'δ', '\\epsilon': 'ε', '\\theta': 'θ',
      '\\lambda': 'λ', '\\mu': 'μ', '\\pi': 'π', '\\sigma': 'σ', '\\omega': 'ω', '\\Omega': 'Ω', '\\Delta': 'Δ',
      '\\sum': '∑', '\\prod': '∏', '\\int': '∫', '\\infty': '∞', '\\partial': '∂', '\\nabla': '∇',
      '\\le': '≤', '\\ge': '≥', '\\neq': '≠', '\\approx': '≈', '\\equiv': '≡', '\\pm': '±',
      '\\times': '×', '\\cdot': '·', '\\to': '→', '\\rightarrow': '→', '\\Rightarrow': '⇒',
      '\\in': '∈', '\\notin': '∉', '\\subset': '⊂', '\\cup': '∪', '\\cap': '∩', '\\forall': '∀', '\\exists': '∃'
    };
    s = s.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)');
    s = s.replace(/\\sqrt\{([^{}]+)\}/g, '√($1)');
    Object.keys(map).forEach(function (k) { s = s.split(k).join(map[k]); });
    s = s.replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>').replace(/\^([A-Za-z0-9])/g, '<sup>$1</sup>');
    s = s.replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>').replace(/_([A-Za-z0-9])/g, '<sub>$1</sub>');
    return s;
  }
  function renderInlineRich(line) {
    var out = esc(line);
    out = out.replace(/\$([^$\n]+)\$/g, function (_, tex) { return '<span class="note-math">' + formatMathExpr(tex) + '</span>'; });
    out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    return out;
  }
  function renderNoteMarkdown(raw) {
    var text = String(raw || '');
    if (!text.trim()) return '';
    // Protect fenced code blocks
    var codeBlocks = [];
    text = text.replace(/```([\s\S]*?)```/g, function (_, code) {
      var idx = codeBlocks.length;
      codeBlocks.push('<pre>' + esc(code.replace(/^\w*\n/, '').trim()) + '</pre>');
      return '@@CODEBLOCK_' + idx + '@@';
    });
    // Protect block math $$...$$
    var mathBlocks = [];
    text = text.replace(/\$\$([\s\S]+?)\$\$/g, function (_, tex) {
      var idx = mathBlocks.length;
      mathBlocks.push('<span class="note-math is-block">' + formatMathExpr(tex.trim()) + '</span>');
      return '@@MATHBLOCK_' + idx + '@@';
    });
    var lines = text.split(/\r?\n/), html = [], inUl = false;
    function inlineFmt(line) {
      var out = esc(line);
      out = out.replace(/\$([^$\n]+)\$/g, function (_, tex) { return '<span class="note-math">' + formatMathExpr(tex) + '</span>'; });
      out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
      out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
      return out;
    }
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i];
      if (/^@@CODEBLOCK_(\d+)@@$/.test(ln.trim())) { if (inUl) { html.push('</ul>'); inUl = false; } html.push(codeBlocks[Number(RegExp.$1)]); continue; }
      if (/^@@MATHBLOCK_(\d+)@@$/.test(ln.trim())) { if (inUl) { html.push('</ul>'); inUl = false; } html.push(mathBlocks[Number(RegExp.$1)]); continue; }
      if (/^##\s+(.+)/.test(ln)) { if (inUl) { html.push('</ul>'); inUl = false; } html.push('<h5>' + inlineFmt(RegExp.$1) + '</h5>'); continue; }
      if (/^#\s+(.+)/.test(ln)) { if (inUl) { html.push('</ul>'); inUl = false; } html.push('<h4>' + inlineFmt(RegExp.$1) + '</h4>'); continue; }
      if (/^>\s?(.+)/.test(ln)) { if (inUl) { html.push('</ul>'); inUl = false; } html.push('<blockquote>' + inlineFmt(RegExp.$1) + '</blockquote>'); continue; }
      if (/^[-*]\s+\[( |x|X)\]\s+(.+)/.test(ln)) {
        if (!inUl) { html.push('<ul>'); inUl = true; }
        html.push('<li>' + (RegExp.$1.toLowerCase() === 'x' ? '☑ ' : '☐ ') + inlineFmt(RegExp.$2) + '</li>'); continue;
      }
      if (/^[-*]\s+(.+)/.test(ln)) {
        if (!inUl) { html.push('<ul>'); inUl = true; }
        html.push('<li>' + inlineFmt(RegExp.$1) + '</li>'); continue;
      }
      if (inUl) { html.push('</ul>'); inUl = false; }
      if (ln.trim()) html.push('<p>' + inlineFmt(ln) + '</p>');
    }
    if (inUl) html.push('</ul>');
    return '<div class="note-md">' + html.join('') + '</div>';
  }
  function exportNotesMarkdown(courseIdFilter) {
    var rows = db.notes.filter(function (n) { return !courseIdFilter || courseIdFilter === 'all' || String(n.courseId || '') === String(courseIdFilter); });
    var courseTitle = courseIdFilter && courseIdFilter !== 'all' ? (courseNameById(courseIdFilter) || '课程复习提纲') : '全部课程随记提纲';
    var md = ['# ' + courseTitle, '', '> 导出自 GlassClass Studio · ' + new Date().toLocaleString(), ''];
    rows.forEach(function (n, idx) {
      var cn = courseNameById(n.courseId);
      md.push('## ' + (idx + 1) + '. ' + (n.title || '无标题随记') + (cn ? ('  `' + cn + '`') : ''));
      md.push('');
      md.push(String(n.body || ''));
      md.push('');
    });
    return { filename: courseTitle.replace(/[\\/:*?"<>|\s]+/g, '_') + '.md', content: md.join('\n') };
  }

  /* ---------- 7. Optional BYOK AI Copilot & SM-2 Spaced-Repetition Flashcards ---------- */
  function readAiConfig() {
    var c = readJson(AI_KEY, null) || {};
    return { baseUrl: String(c.baseUrl || 'https://api.openai.com/v1').trim(), apiKey: String(c.apiKey || '').trim(), model: String(c.model || 'gpt-4o-mini').trim() };
  }
  function saveAiConfig(c) { saveJson(AI_KEY, c); }
  async function callByokAi(systemPrompt, userPrompt) {
    var cfg = readAiConfig();
    if (!cfg.apiKey || typeof fetch !== 'function') return null;
    var url = cfg.baseUrl.replace(/\/+$/, '') + '/chat/completions';
    var resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.apiKey },
      body: JSON.stringify({
        model: cfg.model || 'gpt-4o-mini',
        temperature: 0.3,
        messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }]
      })
    });
    if (!resp.ok) throw new Error('AI HTTP ' + resp.status);
    var data = await resp.json();
    return data && data.choices && data.choices[0] && data.choices[0].message ? String(data.choices[0].message.content || '') : '';
  }
  function heuristicSplitHomeworkSteps(title, desc) {
    var lines = String(desc || '').split(/[\n。；;]+/).map(function (s) { return s.replace(/^[\d一二三四五六七八九十]+[.、)）\s]+/, '').trim(); }).filter(function (s) { return s.length >= 4 && s.length <= 72; });
    if (lines.length >= 2) return lines.slice(0, 5).map(function (l) { return (title ? ('[' + title.slice(0, 10) + '] ') : '') + l; });
    return [
      '通读「' + (title || '作业') + '」要求并整理参考资料',
      '完成「' + (title || '作业') + '」核心解答与实验代码',
      '检查格式命名并导出 PDF 准备提交'
    ];
  }
  function heuristicExtractFlashcards(title, body, course) {
    var cards = [], lines = String(body || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    lines.forEach(function (ln) {
      var m = ln.match(/^[-*]?\s*([^：:]{2,36})[：:]\s*(.{4,160})$/);
      if (m) cards.push({ q: m[1].replace(/[*_#`~]+/g, '').trim() + ' 是什么 / 核心要点？', a: m[2].trim(), course: course || '' });
    });
    if (!cards.length && (title || body)) {
      cards.push({ q: '回顾知识点：' + (title || '课堂笔记'), a: String(body || '').slice(0, 220), course: course || '' });
    }
    return cards.slice(0, 8);
  }
  function readFlashcards() { return readJson(FLASHCARDS_KEY, []); }
  function saveFlashcards(arr) { saveJson(FLASHCARDS_KEY, arr || []); }
  function addFlashcards(newCards) {
    var arr = readFlashcards(), now = Date.now(), added = 0;
    (newCards || []).forEach(function (c) {
      if (!c || !c.q || !c.a) return;
      arr.unshift({ id: 'fc_' + (now + added) + '_' + Math.floor(Math.random() * 999), course: c.course || '', q: String(c.q).trim(), a: String(c.a).trim(), ease: 2.5, interval: 0, reps: 0, dueAt: now });
      added++;
    });
    saveFlashcards(arr);
    return added;
  }
  function reviewFlashcardSm2(cardId, quality) {
    // quality: 1 (again), 3 (hard/fuzzy), 5 (easy/mastered)
    var arr = readFlashcards(), now = Date.now();
    for (var i = 0; i < arr.length; i++) {
      if (arr[i].id !== cardId) continue;
      var c = arr[i];
      if (quality < 3) {
        c.reps = 0; c.interval = 0; c.dueAt = now + 10 * 60000;
      } else {
        c.reps = (c.reps || 0) + 1;
        if (c.reps === 1) c.interval = 1;
        else if (c.reps === 2) c.interval = 6;
        else c.interval = Math.max(1, Math.round((c.interval || 1) * (c.ease || 2.5)));
        c.ease = Math.max(1.3, (c.ease || 2.5) + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
        c.dueAt = now + c.interval * 86400000;
      }
      saveFlashcards(arr);
      return c;
    }
    return null;
  }

  /* ==========================================================================
     Native Backend State & Rollcall Silent Polling
     ========================================================================== */
  var nativeBridge = window.TronclassNative || null;
  var nativeProvider = (GC.createNativeProvider && nativeBridge) ? GC.createNativeProvider({ native: nativeBridge }) : null;
  var AUTH = { state: 'unknown', busy: false, error: null };
  var REMOTE = {
    profile: null, semesters: [], semFilter: 'all',
    courses: null, error: null, loading: false, at: 0,
    todos: null, todosError: null, todosLoading: false,
    rollcalls: null, rollcallsError: null, rollcallsLoading: false
  };
  var RC_POLL_MS = 15000, rcTimer = null, codeCache = {}, codeTries = {}, codeNext = {};

  function normalizeEntry(entry) {
    var raw = String(entry == null ? '' : entry).trim().split('#')[0].replace(/\?.*$/, '').replace(/\/+$/, '');
    var isLogin = /\/login$/i.test(raw);
    var base = isLogin ? raw.replace(/\/login$/i, '') : raw;
    return { base: base, loginUrl: isLogin ? raw : base + '/login' };
  }
  var AUTH_LABEL = {
    unconfigured: '未登录', unauthenticated: '未登录', unknown: '未登录',
    checking: '校验中', authenticated: '已登录', expired: '已过期',
    error: '登录失败', unavailable: '本地模式', idle: '未检查'
  };
  function authLabel() { return AUTH_LABEL[AUTH.state] || AUTH.state; }
  function errText(err) {
    if (err == null || err === '') return '未知错误';
    var code = String((err && (err.code || err.message)) || err);
    var detail = (err && err.message && String(err.message) !== code) ? String(err.message) : '';
    function withDetail(base) { return (detail && base.indexOf(detail) < 0) ? base + '（' + detail + '）' : base; }
    var table = {
      NATIVE_UNAVAILABLE: '原生连接不可用', NATIVE_MISSING_METHOD: '原生接口缺失',
      NATIVE_THROW: '原生调用异常', NATIVE_EMPTY: '原生接口没有返回结果',
      NATIVE_BAD_JSON: '原生返回格式不正确', REMOTE_UNAUTHENTICATED: '会话已失效，请重新登录',
      REMOTE_NEED_CAPTCHA: '该登录页需要验证码，请在官方页面完成登录',
      REMOTE_INVALID_URL: '学校入口地址无效', REMOTE_NO_BASE_URL: '尚未设置学校入口',
      REMOTE_LOGIN_REJECTED: '账号或密码被拒绝', REMOTE_QR_REJECTED: '二维码未被服务端接受',
      REMOTE_LOGIN_PAGE_FAILED: '登录页打开失败', REMOTE_LOGIN_FAILED: '登录请求失败',
      REMOTE_SESSION_UNVERIFIED: '登录后会话校验失败', REMOTE_EMPTY_BODY: '服务器返回空响应',
      REMOTE_INVALID_JSON: '服务器返回的不是合法 JSON', INVALID_BASE_URL: '学校入口地址无效',
      invalid_base_url: '学校入口地址无效', auth_check_failed: '登录状态检查失败',
      session_unverified: '登录后会话未通过校验', missing_entry: '请先填写学校登录入口',
      logout_failed: '退出登录失败', REMOTE_INVALID_CODE: '签到码格式不正确',
      REMOTE_INVALID_ID: '签到/作业 ID 无效', REMOTE_EMPTY_COMMENT: '作业正文不能为空',
      REMOTE_SUBMIT_FAILED: '作业提交失败', REMOTE_ROLLCALL_FAILED: '签到失败',
      'REMOTE_HTTP_-1': '网络连接异常，请检查网络后重试', 'HTTP_-1': '网络连接异常，请检查网络后重试',
      REMOTE_NATIVE_EXCEPTION: '网络请求异常，请稍后重试'
    };
    if (table[code]) return withDetail(table[code]);
    if (/HTTP_-1$/i.test(code)) return '网络连接异常，请检查网络后重试';
    var m = /^REMOTE_HTTP_(\d{3})$/.exec(code);
    if (m) return 'HTTP ' + m[1];
    return withDetail(code.replace(/^REMOTE_/, ''));
  }

  function diagnoseError(err, retryAct) {
    var raw = String((err && (err.code || err.message)) || err || '');
    var text = errText(err);
    if (/UNAUTH|401|expired|会话/i.test(raw) || /会话已失效|已过期/.test(text)) {
      return { title: '畅课会话已过期', hint: '重新验证一次畅课账号即可恢复课程与作业同步', actionLabel: '重新登录', actionAct: 'onboard-login', text: text };
    }
    if (/CAPTCHA/i.test(raw)) {
      return { title: '需要完成图形验证', hint: '学校认证页触发了验证码，请前往设置页完成验证', actionLabel: '前往设置', actionAct: 'onboard-login', text: text };
    }
    if (/HTTP_-1|TIMEOUT|OFFLINE|ECONN|NETWORK|NATIVE_EXCEPTION/i.test(raw) || /网络连接异常/.test(text)) {
      return { title: '疑似未连接校园网或 VPN', hint: '无法访问校内服务器，请切换校园 Wi-Fi 或开启 VPN 后重试', actionLabel: '重试连接', actionAct: retryAct || 'native-refresh', text: text };
    }
    if (/HTTP_5\d\d|50[0234]/i.test(raw)) {
      return { title: '学校服务器暂时繁忙', hint: '畅课后台返回 ' + text + '，稍候几秒再刷新通常可恢复', actionLabel: '重试', actionAct: retryAct || 'native-refresh', text: text };
    }
    return { title: '同步遇到异常', hint: text, actionLabel: '重试', actionAct: retryAct || 'native-refresh', text: text };
  }

  function errorCardHtml(err, retryAct, prefix) {
    var d = diagnoseError(err, retryAct);
    return '<div class="inline-retry diag-error-card" role="alert">' +
      '<div class="diag-err-body"><b>' + esc((prefix || '连接失败') + '：' + d.title) + '</b><span>' + esc(d.hint) + '</span></div>' +
      (d.actionAct ? '<button type="button" data-act="' + esc(d.actionAct) + '">' + esc(d.actionLabel || '重试') + '</button>' : '') +
    '</div>';
  }

  function skeletonListHtml(count, withLead) {
    var rows = [];
    var widths = [['64%', '42%'], ['52%', '36%'], ['72%', '48%'], ['58%', '32%']];
    for (var i = 0; i < (count || 3); i++) {
      var w = widths[i % widths.length];
      rows.push('<div class="sk-row">' +
        (withLead ? '<span class="sk-ico"></span>' : '') +
        '<div class="sk-body"><span class="sk-line" style="width:' + w[0] + '"></span><span class="sk-line is-sub" style="width:' + w[1] + '"></span></div>' +
        '<span class="sk-pill"></span></div>');
    }
    return '<div class="ap-group sk-group" aria-busy="true"><span class="sr-only">正在加载…</span>' + rows.join('') + '</div>';
  }

  function getImminentExam(nowDate) {
    var now = (nowDate && typeof nowDate.getTime === 'function') ? nowDate : new Date();
    var nowMs = now.getTime();
    var best = null;
    sortedExams().forEach(function (ex) {
      var m = String(ex.date || '').match(/(\d{4})-(\d{2})-(\d{2})/);
      if (!m) return;
      var tm = String(ex.time || '').match(/(\d{1,2}):(\d{2})/);
      var hh = tm ? Number(tm[1]) : 9, mm = tm ? Number(tm[2]) : 0;
      var startMs = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), hh, mm, 0).getTime();
      var diffMin = Math.round((startMs - nowMs) / 60000);
      // Show from 24h before start up to 2h after start
      if (diffMin >= -120 && diffMin <= 24 * 60) {
        if (!best || startMs < best.startMs) {
          var statusText = diffMin <= 0
            ? '正在开考 · 请尽快入座'
            : (diffMin < 60
                ? ('距离开考 ' + diffMin + ' 分钟')
                : ('距离开考 ' + Math.floor(diffMin / 60) + ' 小时' + (diffMin % 60 ? (' ' + (diffMin % 60) + ' 分') : '')));
          best = { exam: ex, startMs: startMs, diffMin: diffMin, inProgress: diffMin <= 0, statusText: statusText };
        }
      }
    });
    return best;
  }

  function buildExamEntryCard(nowDate) {
    var imm = getImminentExam(nowDate);
    if (!imm) return '';
    var ex = imm.exam;
    return '<section class="ap-sec" id="examEntryCard">' +
      '<div class="exam-entry-card" data-act="tt-exam" ' +
        'data-course="' + esc(ex.course) + '" data-date="' + esc(ex.date) + '" data-time="' + esc(ex.time) + '" ' +
        'data-room="' + esc(ex.room) + '" data-seat="' + esc(ex.seat) + '" data-type="' + esc(ex.type) + '" data-countdown="' + esc(imm.statusText) + '">' +
        '<div class="exam-entry-top">' +
          '<span class="exam-entry-tag">' + (imm.inProgress ? '● 考试进行中' : '考场入场卡') + '</span>' +
          '<span class="exam-entry-cd">' + esc(imm.statusText) + '</span>' +
        '</div>' +
        '<div class="exam-entry-course">' + esc(ex.course || '考试') + '</div>' +
        '<div class="exam-entry-grid">' +
          '<div class="exam-entry-cell"><span>考场教室</span><b>' + esc(ex.room || '待定') + '</b></div>' +
          '<div class="exam-entry-cell"><span>座位号</span><b>' + esc(ex.seat ? (ex.seat + ' 号') : '以现场为准') + '</b></div>' +
        '</div>' +
        '<div class="exam-entry-foot"><span>' + esc([ex.date, ex.time].filter(Boolean).join(' · ')) + '</span><span>轻点查看详情 →</span></div>' +
      '</div></section>';
  }

  function validateHomeworkPreflight(attachments, commentText) {
    var list = Array.isArray(attachments) ? attachments : [];
    var errors = [], warnings = [], items = [];
    var MAX_BYTES = 64 * 1024 * 1024;
    var WARN_BYTES = 50 * 1024 * 1024;
    var BAD_EXT = /\.(exe|bat|cmd|sh|lnk|tmp|msi|scr)$/i;
    list.forEach(function (f) {
      var sz = Number(f && f.size);
      var hasSize = f && f.size !== undefined && f.size !== null && !isNaN(sz);
      var name = String((f && f.name) || '');
      var status = 'ok', note = '';
      if (hasSize && sz === 0) {
        status = 'error'; note = '0 字节空文件，请移除后重新选择';
        errors.push(name + ' 为 0 字节空文件');
      } else if (hasSize && sz > MAX_BYTES) {
        status = 'error'; note = '超过 64MB 单文件上限';
        errors.push(name + ' 超过 64MB 上限');
      } else if (hasSize && sz > WARN_BYTES) {
        status = 'warn'; note = '超过 50MB，校园网上传较慢';
        warnings.push(name + ' 体积较大（' + fmtBytes(sz) + '）');
      } else if (BAD_EXT.test(name)) {
        status = 'warn'; note = '非常规作业格式，请确认未选错文件';
        warnings.push(name + ' 为非常规格式');
      }
      items.push({ name: name, size: hasSize ? sz : 0, status: status, note: note });
    });
    var text = String(commentText || '').trim();
    var ok = errors.length === 0 && (list.length > 0 || text.length > 0);
    return { ok: ok, errors: errors, warnings: warnings, items: items };
  }

  function openConfirmSheet(opts) {
    opts = opts || {};
    CONFIRM_CALLBACK = typeof opts.onConfirm === 'function' ? opts.onConfirm : null;
    var m = $('#modal');
    m.querySelector('h3').textContent = opts.title || '确认操作';
    m.querySelector('.sheet-actions').innerHTML =
      '<p class="confirm-sheet-body">' + esc(opts.body || '请确认是否继续此操作。') + '</p>' +
      '<div class="row-btns">' +
        '<button type="button" class="btn btn-secondary" data-act="cancel">' + esc(opts.cancelText || '取消') + '</button>' +
        '<button type="button" class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-act="confirm-sheet-ok">' + esc(opts.confirmText || '确认') + '</button>' +
      '</div>';
    m._onSave = null;
    m.dataset.context = 'confirm-sheet';
    showModal();
  }

  function renderTimetablePng(tt, week, dark) {
    var allExams = sortedExams();
    var eff = effectiveTimetable(tt, allExams);
    var wk = Math.max(1, Math.min((eff && eff.totalWeeks) || 20, week || liveCurrentWeek(tt)));
    var days = [1, 2, 3, 4, 5, 6, 7];
    var labels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    var mon = ttWeekMonday(eff, wk);
    var entries = ((eff && eff.entries) || []).filter(function (e) { return ttInWeek(e, wk); });
    var weekExams = examsForTimetableWeek(tt, wk);
    var periods = 10;
    entries.forEach(function (e) { if ((e.end || e.start || 1) > periods) periods = Math.min(12, e.end || e.start); });
    weekExams.forEach(function (ex) { if ((ex.end || ex.start || 1) > periods) periods = Math.min(12, ex.end || ex.start); });

    var W = 1170, H = 2080;
    var filename = 'GlassClass_W' + wk + '_' + isoDateLocal(mon) + '.png';
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = null;
    try { ctx = canvas.getContext && canvas.getContext('2d'); } catch (e) { ctx = null; }
    if (!ctx) {
      return { ok: true, fallback: true, dataUrl: '', width: W, height: H, week: wk, courseCount: entries.length, examCount: weekExams.length, filename: filename };
    }

    var bg = dark ? '#000000' : '#F5F5F7';
    var card = dark ? '#1C1C1E' : '#FFFFFF';
    var ink = dark ? '#F5F5F7' : '#1D1D1F';
    var muted = dark ? '#98989D' : '#6E6E73';
    var sep = dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)';
    var palette = dark
      ? [
          { bg: '#202632', bar: '#7D9EC2', ink: '#E2EBF6' },
          { bg: '#24252B', bar: '#9C96AD', ink: '#ECEAF2' },
          { bg: '#1F2825', bar: '#7BA89C', ink: '#E3F0EC' },
          { bg: '#292520', bar: '#B89E7A', ink: '#F3ECE2' },
          { bg: '#292123', bar: '#BA8B92', ink: '#F4E7E9' },
          { bg: '#1F262A', bar: '#7CA4B8', ink: '#E3EFF5' },
          { bg: '#252821', bar: '#99A87E', ink: '#ECF1E4' },
          { bg: '#262228', bar: '#A88EB0', ink: '#F1E8F4' }
        ]
      : [
          { bg: '#EDF2F7', bar: '#587899', ink: '#1E2D3D' },
          { bg: '#F2F1F5', bar: '#777188', ink: '#2C2936' },
          { bg: '#EDF4F2', bar: '#578277', ink: '#1E332E' },
          { bg: '#F5F1EC', bar: '#937A5B', ink: '#362B1E' },
          { bg: '#F5EEEF', bar: '#966A70', ink: '#382226' },
          { bg: '#ECF2F5', bar: '#557E91', ink: '#1D303A' },
          { bg: '#F1F4EC', bar: '#75855C', ink: '#2B331F' },
          { bg: '#F3EEF5', bar: '#846A8C', ink: '#312336' }
        ];

    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Header
    ctx.fillStyle = ink;
    ctx.font = '700 54px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText((eff && eff.title) || '我的课程表', 56, 118);
    ctx.fillStyle = muted;
    ctx.font = '500 28px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText('第 ' + wk + ' 周  ·  ' + ttWeekRangeText(eff, wk), 56, 166);
    ctx.textAlign = 'right';
    ctx.fillText('GlassClass', W - 56, 118);
    ctx.textAlign = 'left';

    // Grid Card
    var gx = 36, gy = 212, gw = W - 72, gh = H - 280;
    roundRect(gx, gy, gw, gh, 36);
    ctx.fillStyle = card;
    ctx.fill();

    var gutterW = 92, headH = 104;
    var colW = (gw - gutterW) / 7;
    var rowH = (gh - headH - 24) / periods;

    // Day headers
    for (var d = 0; d < 7; d++) {
      var cx = gx + gutterW + d * colW + colW / 2;
      var cellDate = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + d);
      ctx.textAlign = 'center';
      ctx.fillStyle = muted;
      ctx.font = '600 24px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(labels[d], cx, gy + 44);
      ctx.fillStyle = ink;
      ctx.font = '700 28px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(String(cellDate.getDate()), cx, gy + 82);
    }
    ctx.textAlign = 'left';

    // Grid hairlines & period numbers
    ctx.strokeStyle = sep;
    ctx.lineWidth = 1.5;
    for (var p = 0; p < periods; p++) {
      var ry = gy + headH + p * rowH;
      ctx.beginPath(); ctx.moveTo(gx + 16, ry); ctx.lineTo(gx + gw - 16, ry); ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = ink;
      ctx.font = '700 24px -apple-system, sans-serif';
      ctx.fillText(String(p + 1), gx + gutterW / 2, ry + rowH * 0.44);
      ctx.fillStyle = muted;
      ctx.font = '500 18px -apple-system, sans-serif';
      ctx.fillText(BELL_STARTS[p + 1] || '', gx + gutterW / 2, ry + rowH * 0.72);
    }
    ctx.textAlign = 'left';

    function drawSlab(colIdx, startP, endP, title, sub, isExam) {
      var st = clamp(startP || 1, 1, periods), en = clamp(endP || st, st, periods);
      var x = gx + gutterW + colIdx * colW + 5;
      var y = gy + headH + (st - 1) * rowH + 5;
      var w = colW - 10, h = (en - st + 1) * rowH - 10;
      var pal = isExam
        ? { bg: dark ? '#361E20' : '#FDECEC', bar: '#FF3B30', ink: dark ? '#FFD4D1' : '#8A1C17' }
        : palette[courseColorIdx(title)];
      roundRect(x, y, w, h, 14);
      ctx.fillStyle = pal.bg;
      ctx.fill();
      roundRect(x, y, 7, h, 4);
      ctx.fillStyle = pal.bar;
      ctx.fill();

      ctx.fillStyle = pal.ink;
      ctx.font = '700 21px -apple-system, "PingFang SC", sans-serif';
      var maxChars = Math.max(4, Math.floor((w - 22) / 21));
      var lines = [];
      var txt = String(title || '');
      while (txt.length && lines.length < 4) {
        lines.push(txt.slice(0, maxChars));
        txt = txt.slice(maxChars);
      }
      var ty = y + 30;
      lines.forEach(function (ln) {
        if (ty < y + h - 12) { ctx.fillText(ln, x + 14, ty); ty += 26; }
      });
      if (sub && ty < y + h - 8) {
        ctx.fillStyle = muted;
        ctx.font = '500 18px -apple-system, "PingFang SC", sans-serif';
        ctx.fillText(String(sub).slice(0, maxChars + 2), x + 14, ty + 4);
      }
    }

    days.forEach(function (colDay, di) {
      var cellDate = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + di);
      var effWd = effectiveWeekdayForDate(cellDate);
      if (effWd > 0) {
        entries.filter(function (e) { return e.weekday === effWd; }).forEach(function (e) {
          drawSlab(di, e.start, e.end, e.name, e.room || e.teacher || '', false);
        });
      }
      weekExams.filter(function (ex) { return ex.weekday === colDay; }).forEach(function (ex) {
        drawSlab(di, ex.start, ex.end, '考·' + ex.course, ex.room || ex.time || '', true);
      });
    });

    var dataUrl = '';
    try { dataUrl = canvas.toDataURL('image/png'); } catch (e) { dataUrl = ''; }
    return { ok: true, dataUrl: dataUrl, width: W, height: H, week: wk, courseCount: entries.length, examCount: weekExams.length, filename: filename };
  }

  function rcSignature(rows) {
    try { return JSON.stringify((rows || []).map(function (r) { return [r.id, r.type, r.status, r.numberCode || '', r.endAt || '']; })); }
    catch (e) { return String(Date.now()); }
  }
  function startRollcallPolling() {
    if (rcTimer || !nativeProvider) return;
    rcTimer = setInterval(function () { if (document.hidden || AUTH.state !== 'authenticated') return; loadRollcalls(true); }, RC_POLL_MS);
  }
  function stopRollcallPolling() { if (rcTimer) { clearInterval(rcTimer); rcTimer = null; } }
  function hydrateCodes() {
    if (!nativeProvider || !nativeProvider.getNumberCode) return;
    var now = Date.now();
    (REMOTE.rollcalls || []).forEach(function (r) {
      if (String(r.type || '').indexOf('number') < 0) return;
      if (r.numberCode || codeCache[r.id] || (codeTries[r.id] || 0) >= 12) return;
      if (codeNext[r.id] && now < codeNext[r.id]) return;
      codeNext[r.id] = now + 60000; codeTries[r.id] = (codeTries[r.id] || 0) + 1;
      nativeProvider.getNumberCode(r.id).then(function (res) {
        var code = res && (res.code || res.numberCode);
        if (code) { codeCache[r.id] = String(code); render(); }
      }).catch(function () { });
    });
  }
  var rcInFlight = false;
  async function loadRollcalls(silent) {
    if (!nativeProvider || REMOTE.rollcallsLoading || rcInFlight) return;
    rcInFlight = true;
    var before = rcSignature(REMOTE.rollcalls);
    if (!silent) { REMOTE.rollcallsLoading = true; REMOTE.rollcallsError = null; render(); }
    var failed = null;
    try {
      var res = await nativeProvider.getRollcalls();
      REMOTE.rollcalls = (res && res.rows) || []; REMOTE.rollcallsError = null;
      if (AUTH.state === 'expired') AUTH.state = 'authenticated';
    } catch (e) {
      failed = (e && (e.code || e.message)) || 'error';
      var isUnauth = String(failed).indexOf('UNAUTH') > -1;
      if (isUnauth) {
        REMOTE.rollcallsError = failed; REMOTE.rollcalls = null;
        AUTH.state = 'expired'; stopRollcallPolling();
      } else if (!silent) {
        REMOTE.rollcallsError = failed; REMOTE.rollcalls = null;
      }
    } finally {
      rcInFlight = false;
      REMOTE.rollcallsLoading = false;
      var changed = !silent || (failed && String(failed).indexOf('UNAUTH') > -1) || rcSignature(REMOTE.rollcalls) !== before;
      if (changed) {
        if (silent) requestBackgroundRender();
        else render();
      }
    }
    if (!failed) hydrateCodes();
  }
  async function nativeLogin(entry, user, pass) {
    if (!nativeProvider) { toast('原生连接不可用'); return; }
    AUTH.busy = true; AUTH.error = null; AUTH.state = 'checking'; render();
    await new Promise(function (r) { setTimeout(r, 30); });
    try {
      if (!entry) throw new Error('missing_entry');
      var target = normalizeEntry(entry);
      if (!/^https?:\/\/[^\s/]+/i.test(target.base)) throw new Error('invalid_base_url');
      db.settings.ssoUrl = target.base; persist();
      await nativeProvider.setBaseUrl(target.base);
      await nativeProvider.login({ loginUrl: target.loginUrl, username: user, password: pass });
      var st = await nativeProvider.getAuthState();
      if (!st || st.state !== 'authenticated') throw new Error((st && st.error) || 'session_unverified');
      REMOTE.profile = await nativeProvider.getProfile();
      AUTH.state = 'authenticated';
      startRollcallPolling();
      await Promise.all([loadRemote(), loadRemoteTodos(), loadRollcalls()]);
    } catch (e) { AUTH.state = 'error'; AUTH.error = e || 'login_failed'; logDiag('auth', errText(e)); }
    finally { AUTH.busy = false; render(); }
  }
  async function loadRemote(silent) {
    if (!nativeProvider || REMOTE.loading) return;
    REMOTE.loading = true; REMOTE.error = null;
    if (!silent) render();
    try {
      var res = await nativeProvider.getCourses();
      REMOTE.courses = (res && res.rows) || []; REMOTE.at = Date.now(); REMOTE.fromSwr = false;
      saveSwrSnapshot({ courses: REMOTE.courses });
      if (AUTH.state === 'expired') AUTH.state = 'authenticated';
    } catch (e) {
      REMOTE.error = (e && (e.code || e.message)) || 'error';
      if (String(REMOTE.error).indexOf('UNAUTH') > -1) {
        REMOTE.courses = null; REMOTE.fromSwr = false; AUTH.state = 'expired';
      } else {
        var snap = readSwrSnapshot();
        if (snap && Array.isArray(snap.courses) && snap.courses.length) {
          REMOTE.courses = snap.courses; REMOTE.fromSwr = true; REMOTE.swrAt = snap.updatedAt;
        } else {
          REMOTE.courses = null;
        }
      }
    } finally { REMOTE.loading = false; if (!silent) render(); }
  }
  async function nativeLogout() {
    var failure = null; draftPass = ''; stopRollcallPolling();
    codeCache = {}; codeTries = {}; codeNext = {};
    clearSwrSnapshot();
    try { if (nativeProvider) await nativeProvider.logout(); }
    catch (e) { failure = (e && (e.code || e.message)) || 'logout_failed'; }
    AUTH.state = failure ? 'error' : 'unconfigured'; AUTH.error = failure;
    REMOTE.profile = null; REMOTE.semFilter = 'all';
    REMOTE.courses = null; REMOTE.error = null; REMOTE.at = 0; REMOTE.fromSwr = false; REMOTE.swrAt = 0;
    REMOTE.todos = null; REMOTE.todosError = null; REMOTE.rollcalls = null; REMOTE.rollcallsError = null;
    NOTIF.messages = []; NOTIF.bulletins = []; NOTIF.loaded = false;
    RES.mine = []; RES.shared = []; RES.parentId = 0; RES.stack = []; RES.loaded = false;
    HW_DRAFT.attachments = [];
    render(); toast(failure ? '退出失败：' + errText(failure) : '已退出登录');
  }
  async function restoreAuth() {
    if (!nativeProvider) { AUTH.state = 'unavailable'; AUTH.error = null; syncChrome(); return; }
    var savedBase = normalizeEntry((db.settings && db.settings.ssoUrl) || '').base;
    if (!/^https?:\/\/[^\s/]+/i.test(savedBase)) { AUTH.state = 'unconfigured'; AUTH.error = null; render(); return; }
    var swrSnap = readSwrSnapshot();
    if (swrSnap && (Array.isArray(swrSnap.courses) || Array.isArray(swrSnap.todos))) {
      if (swrSnap.profile && !REMOTE.profile) REMOTE.profile = swrSnap.profile;
      if (Array.isArray(swrSnap.courses) && REMOTE.courses === null) REMOTE.courses = swrSnap.courses;
      if (Array.isArray(swrSnap.todos) && REMOTE.todos === null) REMOTE.todos = swrSnap.todos;
      if (Array.isArray(swrSnap.messages) && !NOTIF.messages.length) NOTIF.messages = swrSnap.messages;
      if (Array.isArray(swrSnap.bulletins) && !NOTIF.bulletins.length) NOTIF.bulletins = swrSnap.bulletins;
      REMOTE.fromSwr = true; REMOTE.swrAt = swrSnap.updatedAt || Date.now();
    }
    AUTH.state = 'checking'; AUTH.error = null; syncChrome();
    try { await nativeProvider.setBaseUrl(savedBase); }
    catch (e) { AUTH.state = 'error'; AUTH.error = (e && (e.code || e.message)) || 'invalid_base_url'; render(); return; }
    var st;
    try { st = await nativeProvider.getAuthState(); }
    catch (e) { AUTH.state = 'error'; AUTH.error = (e && (e.code || e.message)) || 'auth_check_failed'; render(); return; }
    if (st && st.state === 'unknown' && st.code === -1) {
      await new Promise(function (r) { setTimeout(r, 500); });
      try { st = await nativeProvider.getAuthState(); } catch (e2) { }
    }
    var state = st && st.state;
    if (state === 'unauthenticated' || state === 'unconfigured') {
      REMOTE.courses = null; REMOTE.todos = null; REMOTE.profile = null; REMOTE.fromSwr = false;
      AUTH.state = 'unauthenticated'; AUTH.error = null; render(); return;
    }
    if (state !== 'authenticated') {
      if (REMOTE.fromSwr && swrSnap) {
        AUTH.state = 'authenticated'; AUTH.error = null; render(); return;
      }
      AUTH.state = (state === 'unavailable') ? 'unavailable' : 'error'; AUTH.error = (st && st.error) || 'auth_check_failed'; render(); return;
    }
    try {
      REMOTE.profile = await nativeProvider.getProfile();
      saveSwrSnapshot({ profile: REMOTE.profile });
    } catch (e) {
      if (e && e.code === 'REMOTE_UNAUTHENTICATED') {
        REMOTE.courses = null; REMOTE.todos = null; REMOTE.profile = null; REMOTE.fromSwr = false;
        AUTH.error = e.code; AUTH.state = 'unauthenticated'; render(); return;
      }
      if (!REMOTE.fromSwr) {
        AUTH.error = e && (e.code || e.message); AUTH.state = 'error'; render(); return;
      }
    }
    AUTH.state = 'authenticated'; AUTH.error = null;
    startRollcallPolling();
    await Promise.all([loadRemote(true), loadRemoteTodos(true), loadRollcalls(true)]);
    render();
    syncDesktopWidget();
  }
  function loadRemoteForPage() {
    if (!nativeProvider || AUTH.state !== 'authenticated') return;
    if ((page === 'todos' || page === 'assignments') && !REMOTE.todos && !REMOTE.todosLoading && !REMOTE.todosError) { loadRemoteTodos(); return; }
    if (page === 'courses' && REMOTE.courses === null && !REMOTE.error && !REMOTE.loading) loadRemote();
    if (page === 'notifications' && !NOTIF.loaded && !NOTIF.loading) loadNotifications();
    if (page === 'resources' && !RES.loaded && !RES.loading && RES.tab !== 'offline') loadResources();
  }
  async function loadRemoteTodos(silent) {
    if (!nativeProvider || REMOTE.todosLoading) return;
    REMOTE.todosLoading = true; REMOTE.todosError = null;
    if (!silent) render();
    try {
      var res = await nativeProvider.getTodos();
      REMOTE.todos = (res && res.rows) || []; REMOTE.fromSwr = false;
      computeAndStoreSyncDiff('assignments', REMOTE.todos);
      saveSwrSnapshot({ todos: REMOTE.todos });
      if (AUTH.state === 'expired') AUTH.state = 'authenticated';
    } catch (e) {
      REMOTE.todosError = (e && (e.code || e.message)) || 'error';
      if (String(REMOTE.todosError).indexOf('UNAUTH') > -1) {
        REMOTE.todos = null; REMOTE.fromSwr = false; AUTH.state = 'expired';
      } else {
        var snap = readSwrSnapshot();
        if (snap && Array.isArray(snap.todos)) {
          REMOTE.todos = snap.todos; REMOTE.fromSwr = true; REMOTE.swrAt = snap.updatedAt;
        } else {
          REMOTE.todos = null;
        }
      }
    } finally { REMOTE.todosLoading = false; if (!silent) { render(); syncDesktopWidget(); } }
  }

  /* ==========================================================================
     Course SWR Cache · Sync Change Diff Engine · Course Pin/Hide ·
     Continue Reading · Active Rollcall Prober
     ========================================================================== */
  function readCourseTabCache(courseId, tab) {
    try {
      var map = readJson(COURSE_CACHE_KEY, {}) || {};
      var entry = map[String(courseId) + ':' + String(tab)];
      return (entry && Array.isArray(entry.data)) ? entry : null;
    } catch (e) { return null; }
  }
  function writeCourseTabCache(courseId, tab, data, pathUsed) {
    if (!courseId || !tab || !Array.isArray(data)) return;
    try {
      var map = readJson(COURSE_CACHE_KEY, {}) || {};
      var nowTs = Date.now();
      map[String(courseId) + ':' + String(tab)] = {
        data: data.slice(0, 120),
        path: pathUsed || '',
        savedAt: nowTs,
        at: nowTs
      };
      saveJson(COURSE_CACHE_KEY, map);
      if (window.GC && window.GC.StorageManager) {
        window.GC.StorageManager.pruneCourseCache(storage, window.GC.StorageManager.COURSE_CACHE_MAX);
      }
    } catch (e) { }
  }

  function readCoursePrefs() {
    var d = readJson(COURSE_PREFS_KEY, null) || {};
    return {
      pinned: Array.isArray(d.pinned) ? d.pinned.map(String) : [],
      hidden: Array.isArray(d.hidden) ? d.hidden.map(String) : []
    };
  }
  function saveCoursePrefs(p) {
    saveJson(COURSE_PREFS_KEY, {
      pinned: Array.isArray(p.pinned) ? p.pinned.map(String) : [],
      hidden: Array.isArray(p.hidden) ? p.hidden.map(String) : []
    });
  }
  function isCoursePinned(id) { return readCoursePrefs().pinned.indexOf(String(id)) >= 0; }
  function isCourseHidden(id) { return readCoursePrefs().hidden.indexOf(String(id)) >= 0; }
  function toggleCoursePin(id) {
    var sId = String(id || ''); if (!sId) return false;
    var p = readCoursePrefs();
    var idx = p.pinned.indexOf(sId);
    if (idx >= 0) { p.pinned.splice(idx, 1); saveCoursePrefs(p); return false; }
    p.pinned.unshift(sId);
    p.hidden = p.hidden.filter(function (x) { return x !== sId; });
    saveCoursePrefs(p);
    return true;
  }
  function toggleCourseHide(id) {
    var sId = String(id || ''); if (!sId) return false;
    var p = readCoursePrefs();
    var idx = p.hidden.indexOf(sId);
    if (idx >= 0) { p.hidden.splice(idx, 1); saveCoursePrefs(p); return false; }
    p.hidden.push(sId);
    p.pinned = p.pinned.filter(function (x) { return x !== sId; });
    saveCoursePrefs(p);
    return true;
  }
  function partitionCoursesByPrefs(list) {
    var p = readCoursePrefs();
    var visible = [], hidden = [];
    (list || []).forEach(function (c) {
      if (!c) return;
      if (p.hidden.indexOf(String(c.id)) >= 0) hidden.push(c);
      else visible.push(c);
    });
    visible.sort(function (a, b) {
      var pa = p.pinned.indexOf(String(a.id)), pb = p.pinned.indexOf(String(b.id));
      var aPin = pa >= 0 ? 0 : 1, bPin = pb >= 0 ? 0 : 1;
      if (aPin !== bPin) return aPin - bPin;
      if (aPin === 0) return pa - pb;
      return 0;
    });
    return { visible: visible, hidden: hidden };
  }

  function readDiffBadges() {
    var d = readJson(DIFF_BADGE_KEY, null) || {};
    return {
      newAsg: (d.newAsg && typeof d.newAsg === 'object') ? d.newAsg : {},
      changedAsg: (d.changedAsg && typeof d.changedAsg === 'object') ? d.changedAsg : {},
      newGrades: (d.newGrades && typeof d.newGrades === 'object') ? d.newGrades : {},
      changedRooms: (d.changedRooms && typeof d.changedRooms === 'object') ? d.changedRooms : {}
    };
  }
  function saveDiffBadges(b) { saveJson(DIFF_BADGE_KEY, b); }
  function clearDiffBadges() {
    saveDiffBadges({ newAsg: {}, changedAsg: {}, newGrades: {}, changedRooms: {} });
  }
  function countUnreadDiffs() {
    var b = readDiffBadges();
    return Object.keys(b.newAsg).length + Object.keys(b.changedAsg).length +
      Object.keys(b.newGrades).length + Object.keys(b.changedRooms).length;
  }
  function computeAndStoreSyncDiff(domain, list) {
    if (!Array.isArray(list) || !list.length) return null;
    try {
      var snap = readJson(DIFF_SNAP_KEY, {}) || {};
      var prev = snap[domain];
      var badges = readDiffBadges();
      if (window.GC && window.GC.SyncDiff && window.GC.SyncDiff.diffDomainSnapshot) {
        var res = window.GC.SyncDiff.diffDomainSnapshot(domain, list, prev, badges);
        snap[domain] = res.nextMap;
        saveJson(DIFF_SNAP_KEY, snap);
        if (res.hadBaseline) saveDiffBadges(res.badges);
        return res.badges;
      }
      var nextMap = {};
      if (domain === 'assignments') {
        list.forEach(function (t) {
          if (!t || t.id == null) return;
          var k = String(t.id);
          nextMap[k] = { title: String(t.title || ''), dueAt: String(t.dueAt || '') };
          if (prev && typeof prev === 'object') {
            if (!prev[k]) badges.newAsg[k] = '新';
            else if (prev[k].dueAt && nextMap[k].dueAt && prev[k].dueAt !== nextMap[k].dueAt) badges.changedAsg[k] = '时间变更';
          }
        });
      }
      snap[domain] = nextMap;
      saveJson(DIFF_SNAP_KEY, snap);
      if (prev) saveDiffBadges(badges);
      return badges;
    } catch (e) { return null; }
  }
  function diffPillHtml(label, warn) {
    if (!label) return '';
    return '<span class="diff-pill' + (warn ? ' is-warn' : '') + '">' + esc(label) + '</span>';
  }

  function findLatestReadingEntry() {
    var map = readReaderProgressMap();
    var best = null;
    Object.keys(map || {}).forEach(function (k) {
      var v = map[k];
      if (!v || !v.name || Number(v.total || 0) <= 1) return;
      var scoreTs = Number(v.updatedAt || 0);
      if (!best || scoreTs > Number(best.updatedAt || 0)) {
        best = Object.assign({ key: k }, v);
      }
    });
    return best;
  }
  function buildContinueReadingCard() {
    var item = findLatestReadingEntry();
    if (!item) return '';
    var p = Math.max(1, Number(item.page || 1));
    var tot = Math.max(p, Number(item.total || 1));
    var pct = clamp(Math.round((p / tot) * 100), 4, 100);
    var parts = String(item.key || '').split(':');
    var cid = item.courseId || (parts.length === 2 ? parts[0] : '');
    var uid = item.uploadId || (parts.length === 2 ? parts[1] : '');
    var ext = fileExtInfo(item.name, false);
    return '<button type="button" class="continue-read-card" data-act="continue-reading" ' +
      'data-key="' + esc(item.key || '') + '" data-course-id="' + esc(cid) + '" data-course-name="' + esc(item.courseName || '') + '" data-upload-id="' + esc(uid) + '" data-name="' + esc(item.name) + '" data-page="' + p + '">' +
      '<span class="ap-file-badge ' + ext.cls + '">' + esc(ext.label) + '</span>' +
      '<span class="continue-read-body">' +
        '<span class="continue-read-kicker"><span>继续阅读' + (item.courseName ? (' · ' + esc(item.courseName)) : '') + '</span><span class="tnum">第 ' + p + ' / ' + tot + ' 页</span></span>' +
        '<span class="continue-read-title">' + esc(item.name) + '</span>' +
        '<span class="continue-read-bar"><span class="continue-read-fill" style="width:' + pct + '%"></span></span>' +
      '</span>' +
      CHEV_SVG +
    '</button>';
  }

  async function probeActiveRollcall(force) {
    if (!nativeProvider || AUTH.state !== 'authenticated') return null;
    var liveSess = getLiveClassSession();
    if (!liveSess || liveSess.state !== 'in-class') {
      LIVE_ROLLCALL = null;
      return null;
    }
    var nowMs = Date.now();
    if (!force && nowMs - LAST_RC_PROBE < 90000) return LIVE_ROLLCALL;
    LAST_RC_PROBE = nowMs;
    var matched = matchCourseByName(liveSess.entry && liveSess.entry.name);
    if (!matched || !matched.id) return null;
    try {
      var res = await nativeProvider.apiGet('/api/course/' + encodeURIComponent(matched.id) + '/students_rollcalls');
      var rows = pickList(res && res.data, ['rollcalls', 'student_rollcalls', 'items', 'data']);
      var active = rows.filter(function (r) {
        if (!r || typeof r !== 'object') return false;
        var st = String(pick(r.status, r.rollcall_status) || '').toLowerCase();
        var answered = r.student_status === 'on_call_fine' || r.student_status === 'signed' || r.is_answered === true || r.answered === true;
        return !answered && (st === 'on_call' || st === 'in_progress' || r.is_active === true || r.on_call === true);
      })[0] || null;
      if (!active) { LIVE_ROLLCALL = null; return null; }
      var srcType = String(pick(active.source, active.type, active.rollcall_type) || '').toLowerCase();
      var isQr = /qr/.test(srcType) || !!active.is_qr;
      var isRadar = /radar|gps|location/.test(srcType) || !!active.is_radar;
      var isNum = /number|code/.test(srcType) || !!active.is_number;
      var kLbl = isQr ? '二维码签到' : (isRadar ? '雷达定位签到' : (isNum ? '数字码签到' : '课堂签到'));
      var prevId = LIVE_ROLLCALL && LIVE_ROLLCALL.rollcallId;
      LIVE_ROLLCALL = {
        courseId: String(matched.id),
        courseName: String(matched.name || liveSess.entry.name || '当前课程'),
        rollcallId: String(pick(active.id, active.rollcall_id) || ''),
        title: String(pick(active.title, active.name) || kLbl),
        kindLabel: kLbl,
        isQr: isQr, isRadar: isRadar, isNumber: isNum,
        detectedAt: nowMs
      };
      if (prevId !== LIVE_ROLLCALL.rollcallId && window.GlassClassHost && window.GlassClassHost.notifyActiveRollcallCapsule) {
        window.GlassClassHost.notifyActiveRollcallCapsule(LIVE_ROLLCALL.courseName, kLbl, isQr ? 'qr_scan' : 'home');
      }
      if (page === 'home') requestBackgroundRender();
      return LIVE_ROLLCALL;
    } catch (e) { return null; }
  }

  /* ==========================================================================
     Course Detail / Resources / Notifications / Radar / QR State
     ========================================================================== */
  var COURSE = { id: null, tab: 'activities', data: null, payload: null, path: null, error: null, loading: false, raw: false, stale: false, cachedAt: 0 };
  var COURSE_TABS = [
    ['activities', '活动', ['/api/courses/{id}/activities?page=1&per_page=30']],
    ['courseware', '课件', ['/api/courses/{id}/activities?page=1&per_page=100', '/api/courses/{id}/homework-activities?page=1&per_page=50', '/api/courses/{id}/modules']],
    ['live',       '直播', ['/api/courses/{id}/live-activities', '/api/courses/{id}/extension-lives', '/api/courses/{id}/activities?page=1&per_page=100']],
    ['homework',   '作业', ['/api/courses/{id}/homework-activities?page=1&per_page=30']],
    ['exams',      '考试', ['/api/courses/{id}/exams?page=1&per_page=30', '/api/courses/{id}/exam-list?page=1&per_page=30']],
    ['forum',      '讨论', ['/api/courses/{id}/topic-categories?page=1&per_page=30']],
    ['bulletins',  '公告', ['/api/courses/{id}/bulletins?page=1&per_page=20']],
    ['scores',     '成绩', ['/api/course/{id}/score-percentages', '/api/course/{id}/scores']],
    ['rollcalls',  '签到', ['/api/course/{id}/students_rollcalls', '/api/course/{id}/rollcalls']]
  ];

  function openCourse(id) {
    NAV_DIR = 'push';
    COURSE.id = id; COURSE.tab = 'activities';
    COURSE.data = null; COURSE.payload = null; COURSE.path = null; COURSE.error = null; COURSE.raw = false; COURSE.stale = false; COURSE.cachedAt = 0;
    prevPage = page; page = 'course'; haptic('tap'); render(); loadCourseTab('activities');
    if (window.scrollTo) window.scrollTo(0, 0);
  }
  function remoteCourse(id) {
    var pool = (REMOTE.courses || []).concat(db.courses || []);
    for (var i = 0; i < pool.length; i++) if (String(pool[i].id) === String(id)) return pool[i];
    return { id: id, name: '课程 ' + id };
  }
  function courseTabPaths(tab) {
    var row = COURSE_TABS.filter(function (t) { return t[0] === tab; })[0] || COURSE_TABS[0];
    return row[2].map(function (p) { return p.replace('{id}', encodeURIComponent(COURSE.id)); });
  }
  function pickList(data, keys) {
    if (Array.isArray(data)) return data;
    if (!data || typeof data !== 'object') return [];
    for (var i = 0; i < keys.length; i++) if (Array.isArray(data[keys[i]])) return data[keys[i]];
    for (var k in data) if (Object.prototype.hasOwnProperty.call(data, k) && Array.isArray(data[k])) return data[k];
    return [];
  }
  function objectRows(obj, prefix) {
    var rows = [];
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return rows;
    Object.keys(obj).forEach(function (k) {
      var v = obj[k]; if (v === null || v === undefined) return;
      var label = prefix ? prefix + k : k;
      if (Array.isArray(v)) v.forEach(function (item) { if (item && typeof item === 'object') rows.push(item); else if (item != null) rows.push({ name: label, score: item }); });
      else if (typeof v === 'object') rows = rows.concat(objectRows(v, label + '.'));
      else rows.push({ name: label, score: v });
    });
    return rows;
  }
  function extractCoursewareUploads(payload) {
    var out = [], seen = {};
    function scan(node, chapter) {
      if (!node) return;
      if (Array.isArray(node)) { node.forEach(function (x) { scan(x, chapter); }); return; }
      if (typeof node !== 'object') return;
      var ch = pick(node.name, node.title) || chapter;
      var upList = node.uploads || node.attachments || node.files || node.upload_references;
      if (Array.isArray(upList)) {
        upList.forEach(function (u) {
          if (!u || typeof u !== 'object') return;
          var uploadId = pick(u.upload_id, u.id, u.reference_id);
          var refId = pick(u.reference_id, u.id, u.upload_id);
          if (!uploadId || seen[uploadId]) return;
          seen[uploadId] = true;
          out.push({ id: String(uploadId), refId: String(refId || uploadId), title: String(pick(u.name, u.title, u.filename) || ('附件 #' + uploadId)), size: u.size || 0, chapter: chapter || '' });
        });
      }
      ['modules', 'syllabuses', 'activities', 'learning_activities', 'items', 'data', 'references'].forEach(function (k) { if (node[k] && typeof node[k] === 'object') scan(node[k], ch); });
    }
    scan(payload, '');
    return out;
  }
  function courseRows(tab, payload) {
    if (tab === 'courseware') return extractCoursewareUploads(payload);
    var rows = pickList(payload, ['activities', 'live_activities', 'extension_lives', 'lives', 'lessons', 'modules', 'homework', 'exams', 'topic_categories', 'topics', 'bulletins', 'scores', 'rollcalls', 'student_rollcalls', 'data']);
    if (!rows.length && tab === 'scores') rows = objectRows((payload && payload.data && typeof payload.data === 'object') ? payload.data : payload, '');
    if (tab === 'live' && rows.length && COURSE.path && COURSE.path.indexOf('/activities') > -1 && COURSE.path.indexOf('live-activities') < 0) {
      rows = rows.filter(function (x) {
        var t = String(pick(x && x.type, x && x.activity_type, x && x.activityType) || '').toLowerCase();
        return /live|video|lesson|meeting|classin|zoom|webex|dingtalk|lark|lecture|replay|broadcast|classroom/.test(t) ||
          !!(x && (x.play_url || x.live_url || x.join_url || x.external_live_url || x.lesson_videos));
      });
    }
    return rows;
  }
  var SCORE_LABELS = { score_percentage_left: '已发布占比', score_percentage_total: '总占比', unpublished_percentage: '未发布占比', score_percentages: '成绩构成' };
  function scoreLabel(name) { var key = String(name == null ? '' : name).split('.').pop(); return SCORE_LABELS[key] || String(name == null ? '' : name); }
  function courseRow(tab, raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (tab === 'scores') {
      var rawName = pick(raw.name, raw.title, raw.item_name, raw.id), score = pick(raw.score, raw.percentage, raw.value, raw.total);
      var suffix = (/percentage/.test(String(rawName == null ? '' : rawName)) && score != null) ? '%' : '';
      return { title: scoreLabel(rawName), meta: score == null ? '' : String(score) + suffix };
    }
    var title = pick(raw.title, raw.name, raw.subject, raw.course_name); if (title == null) return null;
    return {
      id: pick(raw.id, raw.activity_id), title: String(title),
      type: String(pick(raw.type, raw.activity_type, raw.activityType) || '').toLowerCase(),
      endAt: pick(raw.end_time, raw.endTime, raw.due_at, raw.dueAt),
      status: String(pick(raw.status, raw.submission_status, raw.student_status) || '')
    };
  }
  async function loadCourseTab(tab) {
    if (!nativeProvider || AUTH.state !== 'authenticated') { COURSE.error = 'NOT_AUTHENTICATED'; render(); return; }
    COURSE.tab = tab; COURSE.error = null; COURSE.path = null;
    var cached = readCourseTabCache(COURSE.id, tab);
    if (cached && cached.data && cached.data.length) {
      COURSE.data = cached.data; COURSE.stale = true; COURSE.cachedAt = cached.savedAt || 0; COURSE.loading = false;
      render();
    } else {
      COURSE.data = null; COURSE.stale = false; COURSE.cachedAt = 0; COURSE.loading = true;
      render();
    }
    var paths = courseTabPaths(tab), lastError = null, freshData = null;
    for (var i = 0; i < paths.length; i++) {
      COURSE.path = paths[i];
      try {
        var res = await nativeProvider.apiGet(paths[i]), payload = res && res.data;
        COURSE.payload = payload; freshData = courseRows(tab, payload); lastError = null;
        if ((tab === 'courseware' || tab === 'live') && (!freshData || !freshData.length) && i + 1 < paths.length) continue;
        break;
      } catch (e) { lastError = (e && (e.code || e.message)) || 'error'; }
    }
    if (!lastError && freshData) {
      COURSE.data = freshData; COURSE.stale = false; COURSE.cachedAt = Date.now(); COURSE.error = null;
      writeCourseTabCache(COURSE.id, tab, freshData, COURSE.path);
    } else if (lastError && cached && cached.data && cached.data.length) {
      COURSE.data = cached.data; COURSE.stale = true; COURSE.error = null;
    } else {
      COURSE.error = lastError;
    }
    COURSE.loading = false; render();
  }

  function extractLiveStreams(obj) {
    var found = [], seen = {}, visited = 0;
    function pushUrl(u, label) {
      if (!u || typeof u !== 'string') return;
      var s = u.trim().replace(/\\\//g, '/');
      if (!/^https?:\/\//i.test(s) || seen[s]) return;
      if (/\.(png|jpe?g|gif|webp|svg|css|js|ico|woff2?)(\?|$)/i.test(s)) return;
      seen[s] = true;
      found.push({ url: s, label: String(label || '').trim() });
    }
    function isStreamLikeUrl(s) {
      return /^https?:\/\/.+(\.(m3u8|mp4|flv)(\?|$|#)|[?&](format|type)=(hls|m3u8|mp4|flv))/i.test(s);
    }
    function walk(node, hint, depth) {
      if (!node || depth > 6 || visited > 350) return;
      visited++;
      if (typeof node === 'string') {
        var trimmed = node.trim().replace(/\\\//g, '/');
        if (isStreamLikeUrl(trimmed)) pushUrl(trimmed, hint);
        return;
      }
      if (Array.isArray(node)) {
        node.slice(0, 24).forEach(function (item, idx) {
          var lb = (item && typeof item === 'object') ? pick(item.label, item.name, item.camera_name, item.stream_name, item.resolution, hint) : hint;
          walk(item, lb || ('机位 ' + (idx + 1)), depth + 1);
        });
        return;
      }
      if (typeof node !== 'object') return;
      var lbl = pick(node.label, node.name, node.camera_name, node.stream_name, node.resolution, hint);
      var keys = [
        'hls_url', 'm3u8_url', 'play_url', 'live_url', 'replay_url', 'replay_video_url',
        'stream_url', 'video_url', 'flv_url', 'mp4_url', 'pull_url', 'play_address', 'hls',
        'camera_url', 'screen_url', 'ppt_url', 'file_url', 'join_url', 'external_live_url', 'meeting_url'
      ];
      keys.forEach(function (k) {
        if (typeof node[k] === 'string') {
          var normVal = node[k].trim().replace(/\\\//g, '/');
          if (/^https?:\/\//i.test(normVal)) {
            var kLbl = lbl || (k === 'screen_url' || k === 'ppt_url' ? 'PPT 画面' : (k === 'camera_url' ? '教师画面' : ''));
            pushUrl(normVal, kLbl);
          }
        }
      });
      ['url', 'src', 'source'].forEach(function (uk) {
        if (typeof node[uk] === 'string') {
          var normU = node[uk].trim().replace(/\\\//g, '/');
          if (isStreamLikeUrl(normU)) pushUrl(normU, lbl);
        }
      });
      var allKeys = Object.keys(node);
      for (var i = 0; i < allKeys.length && i < 40; i++) {
        var k = allKeys[i];
        var val = node[k];
        if (!val) continue;
        if (typeof val === 'object') walk(val, lbl, depth + 1);
        else if (typeof val === 'string') {
          var nv = val.trim().replace(/\\\//g, '/');
          if (nv.indexOf('http') === 0 && isStreamLikeUrl(nv)) pushUrl(nv, lbl);
        }
      }
    }
    walk(obj, '', 0);
    // Prioritize direct native-decodable HLS/MP4 streams first
    found.sort(function (a, b) {
      var as = /\.(m3u8|mp4)(\?|$|#)/i.test(a.url) ? 0 : 1;
      var bs = /\.(m3u8|mp4)(\?|$|#)/i.test(b.url) ? 0 : 1;
      return as - bs;
    });
    return found;
  }
  function extractLiveStreamUrl(obj) {
    var list = extractLiveStreams(obj);
    return list.length ? list[0].url : '';
  }
  function parseStampToSec(text) {
    var m = String(text || '').match(/\[(\d{1,2}):(\d{2})(?::(\d{2}))?\]/);
    if (!m) return { timeSec: -1, stamp: '' };
    if (m[3] !== undefined) {
      var h = Number(m[1]) || 0, mi = Number(m[2]) || 0, s = Number(m[3]) || 0;
      return { timeSec: h * 3600 + mi * 60 + s, stamp: m[1] + ':' + m[2] + ':' + m[3] };
    }
    var mm = Number(m[1]) || 0, ss = Number(m[2]) || 0;
    return { timeSec: mm * 60 + ss, stamp: (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss };
  }
  function buildLiveLaunchExtra(courseId, courseName, streams, metaObj) {
    var cid = String(courseId || '');
    var cname = String(courseName || '').trim();
    if (!cname && cid) {
      var foundCourse = (db.courses || []).find(function (c) { return String(c.id) === cid; });
      if (foundCourse && foundCourse.name) cname = String(foundCourse.name);
      else if (COURSE && COURSE.detail && String(COURSE.id) === cid && COURSE.detail.name) cname = String(COURSE.detail.name);
    }
    var cKey = normCourseKey(cname);
    var cwAll = readOfflineCoursewareList();
    var courseware = cwAll.filter(function (f) {
      if (!f || !f.localPath) return false;
      if (cid && String(f.courseId || '') === cid) return true;
      if (cKey && normCourseKey(f.courseName || f.name || '') === cKey) return true;
      return false;
    }).slice(0, 30).map(function (f) {
      return { key: f.key || f.name || '', name: f.name || '课件', localPath: f.localPath || '' };
    });
    var notes = (db.notes || []).filter(function (n) {
      if (!n) return false;
      if (cid && String(n.courseId || '') === cid) return true;
      if (cKey && normCourseKey(n.title || '').indexOf(cKey) >= 0) return true;
      return false;
    }).slice(0, 30).map(function (n) {
      var parsed = parseStampToSec((n.body || '') + ' ' + (n.title || ''));
      var cleanBody = String(n.body || n.title || '').replace(/^#课堂回放\s*(?:\[\d{1,2}:\d{2}(?::\d{2})?\])?\s*/i, '').trim().slice(0, 240);
      return {
        timeSec: parsed.timeSec,
        stamp: parsed.stamp,
        text: cleanBody || String(n.title || '')
      };
    });
    return {
      courseId: cid,
      courseName: cname,
      streams: Array.isArray(streams) ? streams : [],
      meta: metaObj || {},
      courseware: courseware,
      notes: notes
    };
  }
  async function launchLiveActivity(opts) {
    var base = normalizeEntry((db.settings && db.settings.ssoUrl) || '').base;
    var courseId = opts.courseId || COURSE.id || '';
    var actId = opts.activityId || '';
    var title = opts.title || '课堂直播';
    var courseName = opts.courseName || (COURSE && COURSE.detail && String(COURSE.id) === String(courseId) ? (COURSE.detail.name || '') : '');
    var officialWebUrl = base
      ? (actId
          ? (base + '/course/' + encodeURIComponent(courseId) + '/learning-activity/full-screen#/' + encodeURIComponent(actId))
          : (base + '/course/' + encodeURIComponent(courseId) + '/ng#/course-live'))
      : '';
    var streams = [];
    if (opts.url && /^https?:\/\//i.test(opts.url) && opts.url.indexOf('/live/' + actId + '/info') < 0) {
      if (/\.(m3u8|mp4|flv)(\?|$|#)/i.test(opts.url) || opts.url.indexOf('/learning-activity/') < 0) {
        streams.push({ url: opts.url, label: '主画面' });
      }
    }
    var metaObj = { host: '', time: '', room: '', startIso: '', endIso: '' };
    if (!streams.length && actId && nativeProvider && AUTH.state === 'authenticated') {
      toast('正在获取直播流…');
      var detailPaths = [
        '/api/activities/' + encodeURIComponent(actId),
        '/api/live-activities/' + encodeURIComponent(actId),
        '/api/activities/' + encodeURIComponent(actId) + '/replay-videos',
        '/api/live-activities/' + encodeURIComponent(actId) + '/replay-videos',
        '/api/lessons/' + encodeURIComponent(actId),
        '/api/lesson-captures/' + encodeURIComponent(actId)
      ];
      var extraIds = [];
      for (var i = 0; i < detailPaths.length; i++) {
        try {
          var res = await nativeProvider.apiGet(detailPaths[i]);
          var d = (res && res.data) ? res.data : res;
          if (d && typeof d === 'object') {
            var act = (d.data && typeof d.data === 'object') ? d.data : d;
            if (!metaObj.host) metaObj.host = String(pick(d.instructor_name, act.instructor_name, act.host, d.created_by && d.created_by.name) || '');
            if (!metaObj.room) metaObj.room = String(pick(d.location, act.location, act.classroom_name, d.room) || '');
            var stRaw = pick(d.start_time, act.start_time), enRaw = pick(d.end_time, act.end_time);
            if (!metaObj.startIso && stRaw) metaObj.startIso = String(stRaw);
            if (!metaObj.endIso && enRaw) metaObj.endIso = String(enRaw);
            if (!metaObj.time && stRaw) metaObj.time = fmt(stRaw) + (enRaw ? (' – ' + fmt(enRaw)) : '');
            var lid = pick(d.lesson_id, act.lesson_id, d.capture_id, act.capture_id, d.live_id, act.live_id);
            if (lid && String(lid) !== String(actId) && extraIds.indexOf(String(lid)) < 0) {
              extraIds.push(String(lid));
              detailPaths.push('/api/lessons/' + encodeURIComponent(lid));
              detailPaths.push('/api/lesson-captures/' + encodeURIComponent(lid));
            }
            var found = extractLiveStreams(d);
            if (found.length) { streams = found; break; }
            // Check video uploads attached to recorded lecture activities
            var ups = Array.isArray(d.uploads) ? d.uploads : (Array.isArray(act.uploads) ? act.uploads : []);
            for (var ui = 0; ui < ups.length; ui++) {
              var uid = ups[ui] && (ups[ui].id || ups[ui].upload_id);
              if (!uid) continue;
              try {
                var vr = await nativeProvider.apiGet('/api/uploads/video/' + encodeURIComponent(uid) + '/url');
                var vf = extractLiveStreams(vr && vr.data ? vr.data : vr);
                if (vf.length) { streams = vf; break; }
              } catch (e2) { }
            }
            if (streams.length) break;
          }
        } catch (e) { }
      }
    }
    var primary = (streams[0] && streams[0].url) || officialWebUrl;
    var fallback = officialWebUrl || primary;
    if (!primary) { toast('未找到可用直播地址'); return; }
    var extraPayload = buildLiveLaunchExtra(courseId, courseName || title, streams, metaObj);
    if (window.GlassClassHost && window.GlassClassHost.openLiveEx) {
      window.GlassClassHost.openLiveEx(primary, fallback, title, JSON.stringify(extraPayload));
    } else if (window.GlassClassHost && window.GlassClassHost.openLive) {
      window.GlassClassHost.openLive(primary, title);
    } else {
      window.open(primary, '_blank');
    }
  }

  var RES = { tab: 'mine', parentId: 0, stack: [], mine: [], shared: [], loading: false, error: null, loaded: false };
  async function loadResources(force) {
    if (!nativeProvider || AUTH.state !== 'authenticated') return;
    if (RES.loading && !force) return;
    RES.loading = true; RES.error = null; if (page === 'resources') render();
    try {
      if (RES.tab === 'mine') {
        var cond = encodeURIComponent(JSON.stringify({ parent_id: RES.parentId || 0 }));
        var r1 = await nativeProvider.apiGet('/api/user/resources?conditions=' + cond + '&page=1&page_size=40');
        RES.mine = pickList(r1 && r1.data, ['uploads', 'resources', 'items', 'data']);
      } else {
        var r2 = await nativeProvider.apiGet('/api/shared-resources/recommended?page=1&page_size=30').catch(function () { return nativeProvider.apiGet('/api/shared-resources-to-me?page=1&page_size=30'); });
        RES.shared = pickList(r2 && r2.data, ['shared_resources', 'resources', 'uploads', 'items', 'data']);
      }
      RES.loaded = true;
    } catch (e) { RES.error = (e && (e.code || e.message)) || 'error'; }
    finally { RES.loading = false; if (page === 'resources') render(); }
  }

  var NOTIF = { messages: [], bulletins: [], loading: false, error: null, loaded: false };
  async function loadNotifications() {
    if (!nativeProvider || AUTH.state !== 'authenticated' || NOTIF.loading) return;
    NOTIF.loading = true; NOTIF.error = null; if (page === 'notifications') render();
    try {
      var results = await Promise.all([
        nativeProvider.apiGet('/api/alert/messages?page=1&per_page=20').catch(function () { return null; }),
        nativeProvider.apiGet('/api/org-bulletin/bulletins?page=1&per_page=15').catch(function () { return null; })
      ]);
      NOTIF.messages = results[0] ? pickList(results[0].data, ['messages', 'alerts', 'notifications', 'items', 'data']) : [];
      NOTIF.bulletins = results[1] ? pickList(results[1].data, ['bulletins', 'items', 'data']) : [];
      NOTIF.loaded = true;
      saveSwrSnapshot({ messages: NOTIF.messages, bulletins: NOTIF.bulletins });
    } catch (e) { NOTIF.error = (e && (e.code || e.message)) || 'error'; }
    finally { NOTIF.loading = false; syncChrome(); if (page === 'notifications' || page === 'home') render(); }
  }
  function unreadNotifCount() { return (NOTIF.messages || []).filter(function (m) { return m && (m.read === false || m.is_read === false); }).length; }

  var RADAR = { id: null, title: '', lat: '', lng: '', acc: 18, status: null, busy: false, locating: false };
  function openRadar(id, title) { RADAR.id = id || null; RADAR.title = title || '雷达定位签到'; RADAR.status = null; RADAR.busy = false; navigate('radar'); requestNativeLocation(); }
  function requestNativeLocation() {
    RADAR.locating = true; RADAR.status = '正在获取当前位置…'; render();
    if (window.GlassClassHost && window.GlassClassHost.requestLocation) { try { window.GlassClassHost.requestLocation(); return; } catch (e) { } }
    if (navigator.geolocation && navigator.geolocation.getCurrentPosition) {
      navigator.geolocation.getCurrentPosition(function (pos) {
        RADAR.locating = false; RADAR.lat = String(pos.coords.latitude.toFixed(6)); RADAR.lng = String(pos.coords.longitude.toFixed(6));
        RADAR.acc = Math.round(pos.coords.accuracy || 18); RADAR.status = '定位成功（精度 ±' + RADAR.acc + 'm），确认后提交签到'; render();
      }, function () { RADAR.locating = false; RADAR.status = '自动定位失败，可手动输入教室经纬度'; render(); }, { enableHighAccuracy: true, timeout: 8000 });
    } else { RADAR.locating = false; RADAR.status = '当前环境不支持自动定位，可手动输入经纬度'; render(); }
  }
  window.__GC_LOCATION__ = function (lat, lng, acc, errMsg) {
    RADAR.locating = false;
    if (errMsg) RADAR.status = errMsg;
    else if (lat || lng) { RADAR.lat = String(Number(lat).toFixed(6)); RADAR.lng = String(Number(lng).toFixed(6)); RADAR.acc = Math.round(acc || 18); RADAR.status = '已获取 GPS 定位（精度 ±' + RADAR.acc + 'm），确认后点击提交'; }
    if (page === 'radar') render();
  };
  async function submitRadar() {
    if (!nativeProvider || !nativeProvider.answerRadarRollcall) { RADAR.status = '原生连接不可用'; render(); return; }
    var latEl = document.getElementById('radarLat'), lngEl = document.getElementById('radarLng');
    var lat = parseFloat(latEl ? latEl.value : RADAR.lat), lng = parseFloat(lngEl ? lngEl.value : RADAR.lng);
    RADAR.lat = isNaN(lat) ? '' : String(lat); RADAR.lng = isNaN(lng) ? '' : String(lng);
    if (!RADAR.id) { RADAR.status = '缺少签到 ID'; render(); return; }
    if (isNaN(lat) || isNaN(lng)) { RADAR.status = '请先获取或填写有效经纬度'; render(); return; }
    RADAR.busy = true; RADAR.status = '正在提交雷达签到…'; render();
    try { await nativeProvider.answerRadarRollcall(RADAR.id, lat, lng, RADAR.acc || 18); RADAR.status = '雷达签到成功'; haptic(12); toast('雷达签到成功'); loadRollcalls(true); }
    catch (e) { RADAR.status = '签到失败：' + errText(e); }
    finally { RADAR.busy = false; render(); }
  }

  var QR = { id: null, raw: '', parsed: null, status: null, busy: false };
  function parseQrPayload(raw) {
    var text = String(raw == null ? '' : raw).trim(), out = { id: null, token: text, raw: text };
    if (!text) return out;
    if (text.charAt(0) === '{') {
      try { var o = JSON.parse(text); out.id = pick(o.rollcall_id, o.rollcallId, o.id, o.rollcall); out.token = pick(o.code, o.qr_code, o.qrCode, o.token, o.content) || text; return out; } catch (e) { }
    }
    var m = text.match(/rollcall[s]?\/(\d+)/i); if (m) out.id = m[1];
    var qs = text.indexOf('?') >= 0 ? text.slice(text.indexOf('?') + 1) : '';
    qs.split('&').forEach(function (kv) {
      if (!kv) return; var i = kv.indexOf('='); if (i < 0) return;
      var k = kv.slice(0, i), v = kv.slice(i + 1);
      try { v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { }
      if (/^(code|qr_code|qrCode|token|sign|signature)$/i.test(k)) out.token = v;
    });
    if (!out.id && /^\d{3,}$/.test(text)) out.id = text;
    return out;
  }
  function readQrInput() { var el = document.getElementById('qrRaw'); return el ? String(el.value || '') : QR.raw; }
  async function submitQr() {
    if (!nativeProvider) { QR.status = '原生连接不可用'; render(); return; }
    QR.raw = readQrInput(); var p = parseQrPayload(QR.raw); QR.parsed = p;
    var id = p.id || QR.id;
    if (!id) { QR.status = '没有识别到签到 ID，请检查二维码内容'; render(); return; }
    if (!p.token) { QR.status = '二维码内容为空'; render(); return; }
    QR.busy = true; QR.status = '提交中…'; render();
    try {
      var res = await nativeProvider.answerQrRollcall(id, p.token);
      QR.status = '提交成功（生效字段：' + ((res && (res.field || res.endpoint)) || 'code') + '）';
      haptic(12); toast('签到成功'); loadRollcalls(true);
    } catch (e) { QR.status = '提交失败：' + errText(e && (e.code || e.message)); }
    finally { QR.busy = false; render(); }
  }
  function pickQrImage() {
    var inp = document.getElementById('qrFile');
    if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'qrFile'; inp.style.display = 'none'; inp.addEventListener('change', onQrFile); document.body.appendChild(inp); }
    inp.value = ''; inp.click();
  }
  async function onQrFile(e) {
    var file = e.target.files && e.target.files[0]; if (!file) return;
    try {
      if (!('BarcodeDetector' in window)) throw new Error('当前 WebView 不支持本地识码，请直接粘贴二维码内容');
      var bmp = await createImageBitmap(file), det = new window.BarcodeDetector({ formats: ['qr_code'] }), codes = await det.detect(bmp);
      if (!codes || !codes.length) throw new Error('图片里没有识别到二维码');
      QR.raw = codes[0].rawValue || ''; QR.parsed = parseQrPayload(QR.raw); QR.status = '已从图片识别，确认无误后点提交';
    } catch (err) { QR.status = '识别失败：' + ((err && err.message) || err); }
    render();
  }

  /* ==========================================================================
     Unified Work Items
     ========================================================================== */
  function workItems() {
    var items = [];
    if (AUTH.state === 'authenticated' && REMOTE.todos) {
      REMOTE.todos.forEach(function (t) { items.push({ key: 'r:' + t.id, id: t.id, source: 'remote', type: t.type || '', title: t.title, course: t.courseName || '', dueAt: t.dueAt, done: !!t.done }); });
    }
    (db.assignments || []).forEach(function (a) { items.push({ key: 'a:' + a.id, id: a.id, source: 'local', type: 'homework', title: a.title, course: courseNameById(a.courseId), dueAt: a.dueAt, done: a.status === 'done' }); });
    (db.todos || []).forEach(function (t) { items.push({ key: 't:' + t.id, id: t.id, source: 'local', type: 'todo', title: t.title, course: '', dueAt: null, done: !!t.done }); });
    return items.sort(function (x, y) {
      if (x.done !== y.done) return x.done ? 1 : -1;
      var ax = x.dueAt || '9999', ay = y.dueAt || '9999';
      return ax < ay ? -1 : ax > ay ? 1 : 0;
    });
  }
  function dueText(item) {
    if (!item.dueAt) return '';
    var d = new Date(item.dueAt); if (isNaN(d)) return '截止 ' + item.dueAt;
    var left = d.getTime() - Date.now(), text = '截止 ' + fmt(item.dueAt);
    if (item.done) return text;
    if (left < 0) return text + ' · 已逾期';
    var days = Math.floor(left / 86400000);
    return text + (days >= 1 ? ' · 还有 ' + days + ' 天' : ' · 今天截止');
  }
  function dueShortBadge(item) {
    if (!item.dueAt) return '';
    var d = new Date(item.dueAt); if (isNaN(d)) return '';
    if (item.done) return '';
    var left = d.getTime() - Date.now();
    if (left < 0) return { text: '已逾期', urgent: true };
    var days = Math.floor(left / 86400000);
    if (days < 1) return { text: '今天截止', urgent: true };
    if (days === 1) return { text: '明天截止', urgent: false };
    return { text: '还有 ' + days + ' 天', urgent: false };
  }

  /* ==========================================================================
     Unified Cal.com Component Builders (GlassClass 4.0)
     ========================================================================== */
  function pageHead(title, subline, actionsHtml, isHero) {
    return '<div class="ed-masthead">' +
      '<div class="ed-masthead-main">' +
        (subline ? '<span class="ed-subline tnum">' + subline + '</span>' : '') +
        '<h1 class="' + (isHero ? 'ed-title' : 'ed-title-sub') + '">' + esc(title) + '</h1>' +
      '</div>' +
      (actionsHtml ? '<div class="ed-actions">' + actionsHtml + '</div>' : '') +
    '</div>';
  }
  function secHead(title, tag, actionsHtml) {
    return '<div class="ap-sec-head">' +
      '<div class="ap-sec-title"><h2>' + esc(title) + '</h2>' + (tag ? '<span class="sec-tag">' + esc(tag) + '</span>' : '') + '</div>' +
      (actionsHtml ? '<div class="ap-sec-acts">' + actionsHtml + '</div>' : '') +
    '</div>';
  }
  function quickComposer(placeholder, kind, embedded) {
    var label = kind === 'notes' ? '记录' : '添加';
    return '<div class="ap-composer' + (embedded ? ' is-embedded' : '') + '">' +
      '<input id="quickComposeInput" data-kind="' + kind + '" placeholder="' + esc(placeholder) + '">' +
      '<button class="ap-composer-btn" data-act="quick-post" data-kind="' + kind + '">' + label + '</button>' +
    '</div>';
  }
  function courseAvatarHtml(name) {
    var idx = courseColorIdx(name);
    var ch = String(name || '课').trim().charAt(0) || '课';
    return '<span class="ap-avatar-badge" style="background:var(--cc-' + idx + '-bg);color:var(--cc-' + idx + '-ink)">' + esc(ch) + '</span>';
  }
  function courseTileCard(c, showActions) {
    var idx = courseColorIdx(c.name);
    var code = c.code || (c.source === 'local-demo' ? '本地' : '课程');
    var pinned = isCoursePinned(c.id);
    return '<article class="course-monograph" data-act="open-course" data-id="' + esc(c.id) + '">' +
      '<div class="cm-top">' +
        '<span class="mono-code-pill"><span class="mono-swatch" style="background:var(--cc-' + idx + '-bar)"></span>' + esc(code) + '</span>' +
        '<div style="display:flex;align-items:center;gap:6px">' + (pinned ? '<span class="pin-tag">置顶</span>' : '') + CHEV_SVG + '</div>' +
      '</div>' +
      '<div class="cm-body">' +
        '<h4>' + esc(c.name) + '</h4>' +
        '<p>' + esc([c.instructor, c.term].filter(Boolean).join(' · ') || '进入课程详情') + '</p>' +
      '</div>' +
      (showActions ? (
        '<div class="cm-foot">' +
          '<div class="ap-inline-links" style="margin:0">' +
            '<button class="ap-inline-link" data-act="toggle-course-pin" data-id="' + esc(c.id) + '">' + (pinned ? '取消置顶' : '置顶') + '</button>' +
            '<button class="ap-inline-link" data-act="toggle-course-hide" data-id="' + esc(c.id) + '">隐藏</button>' +
            '<button class="ap-inline-link" data-act="edit-course" data-id="' + esc(c.id) + '">编辑</button>' +
            '<button class="ap-inline-link is-danger" data-act="del" data-kind="courses" data-id="' + esc(c.id) + '">删除</button>' +
          '</div>' +
        '</div>'
      ) : (
        '<div class="cm-foot">' +
          '<div class="ap-inline-links" style="margin:0">' +
            '<button class="ap-inline-link" data-act="toggle-course-pin" data-id="' + esc(c.id) + '">' + (pinned ? '取消置顶' : '置顶') + '</button>' +
            '<button class="ap-inline-link" data-act="toggle-course-hide" data-id="' + esc(c.id) + '">隐藏结课</button>' +
          '</div>' +
        '</div>'
      )) +
    '</article>';
  }
  function courseMonographRow(c) {
    var idx = courseColorIdx(c.name);
    var code = c.code || '课程';
    var pinned = isCoursePinned(c.id);
    return '<button class="mono-course-row" data-act="open-course" data-id="' + esc(c.id) + '">' +
      '<span class="mono-code-pill"><span class="mono-swatch" style="background:var(--cc-' + idx + '-bar)"></span>' + esc(code) + '</span>' +
      '<span class="mono-course-meta"><b>' + esc(c.name) + (pinned ? ' <span class="pin-tag">置顶</span>' : '') + '</b><span>' + esc([c.instructor, c.term].filter(Boolean).join(' · ') || '进入课程详情') + '</span></span>' +
      CHEV_SVG +
    '</button>';
  }

  function buildSpotlightMonolith() {
    var todayInfo = getTodayClasses();
    var liveSess = getLiveClassSession();
    var activeRc = (REMOTE.rollcalls && REMOTE.rollcalls.length) ? REMOTE.rollcalls[0] : null;
    var openWork = workItems().filter(function (w) { return !w.done; });
    var urgentWork = openWork[0] || null;
    var nextExam = sortedExams().filter(function (ex) { var cd = examCountdown(ex); return cd && cd !== '已结束'; })[0] || null;

    var cls = 'spotlight-card', go = 'timetable', act = '', kicker = '今日安排', timeTag = todayLabel().split(' · ')[0];
    var title = '今天没有紧急截止任务', meta = '按自己的节奏推进课程与复习即可', tags = [], cta = '查看课表';
    var cockpitHtml = '';

    if (activeRc) {
      cls += ' is-critical'; go = 'home';
      var rcType = String(activeRc.type || '').toLowerCase();
      if (rcType.indexOf('radar') > -1) act = ' data-act="radar-open" data-id="' + esc(activeRc.id) + '" data-title="' + esc(activeRc.title || '') + '"';
      else if (rcType.indexOf('qr') > -1) act = ' data-act="qr-open" data-id="' + esc(activeRc.id) + '"';
      kicker = '正在进行课堂签到';
      timeTag = fmt(activeRc.endAt) ? ('截止 ' + fmt(activeRc.endAt)) : '进行中';
      title = activeRc.title || activeRc.course || '课堂签到';
      meta = activeRc.course ? ('所属课程 · ' + activeRc.course) : '请及时完成签到';
      tags = [rcType.indexOf('radar') > -1 ? '雷达定位' : rcType.indexOf('qr') > -1 ? '二维码' : '数字签到'];
      cta = '立即签到';
    } else if (LIVE_ROLLCALL && liveSess && liveSess.state === 'in-class') {
      cls += ' is-critical';
      kicker = '检测到正在进行的签到 · ' + LIVE_ROLLCALL.kindLabel;
      timeTag = liveSess.entry && liveSess.entry.room ? liveSess.entry.room : '进行中';
      title = LIVE_ROLLCALL.courseName;
      meta = LIVE_ROLLCALL.title + ' · 已同步提醒至顶部实况胶囊';
      var rcActionBtn = LIVE_ROLLCALL.isQr
        ? '<button type="button" class="spot-cta" data-act="qr-open" data-id="' + esc(LIVE_ROLLCALL.rollcallId) + '"><span>立即扫码签到</span></button>'
        : (LIVE_ROLLCALL.isRadar
          ? '<button type="button" class="spot-cta" data-act="radar-open" data-id="' + esc(LIVE_ROLLCALL.rollcallId) + '" data-title="' + esc(LIVE_ROLLCALL.title) + '"><span>立即雷达签到</span></button>'
          : '<button type="button" class="spot-cta" data-act="open-course" data-id="' + esc(LIVE_ROLLCALL.courseId) + '"><span>前往签到</span></button>');
      cockpitHtml = '<div class="spot-cockpit-acts">' + rcActionBtn +
        '<button type="button" class="spot-ghost-btn" data-act="cockpit-courseware" data-course-name="' + esc(LIVE_ROLLCALL.courseName) + '">本课课件</button>' +
      '</div>';
    } else if (liveSess && liveSess.state === 'in-class') {
      var lc = liveSess.entry;
      cls += ' is-live-class';
      kicker = '正在上课 · 剩余 ' + liveSess.remainMin + ' 分钟';
      timeTag = (BELL_STARTS[lc.start] || '') + ' · 第 ' + lc.start + (lc.end && lc.end !== lc.start ? '–' + lc.end : '') + ' 节';
      title = lc.name || '课堂进行中';
      meta = [lc.room || '教室待定', lc.teacher, '第 ' + liveSess.week + ' 周'].filter(Boolean).join(' · ');
      cockpitHtml = '<div class="spot-cockpit-acts">' +
        '<button type="button" class="spot-cta" data-act="cockpit-note" data-course-name="' + esc(lc.name || '') + '" data-period="W' + liveSess.week + ' 第' + lc.start + '-' + (lc.end || lc.start) + '节"><span>记本堂随记</span></button>' +
        '<button type="button" class="spot-ghost-btn" data-act="cockpit-courseware" data-course-name="' + esc(lc.name || '') + '">本课课件</button>' +
        '<button type="button" class="spot-ghost-btn" data-act="home-rollcall">课堂签到</button>' +
      '</div>';
    } else if (nextExam && /^(今天|进行中|明天)|还有 [1-3] 天/.test(examCountdown(nextExam))) {
      var cdStr = examCountdown(nextExam);
      cls += ' is-critical'; go = 'timetable';
      kicker = '临近考试 · ' + cdStr;
      timeTag = nextExam.date || '';
      title = nextExam.course;
      meta = [nextExam.time, nextExam.room].filter(Boolean).join(' · ') || '考场安排已同步至周课表';
      if (nextExam.seat) tags.push('座号 ' + nextExam.seat);
      if (nextExam.type) tags.push(nextExam.type);
      cta = '查看考场';
    } else if (liveSess && liveSess.state === 'soon') {
      var sc = liveSess.entry;
      cls += ' is-live-class';
      kicker = liveSess.untilMin + ' 分钟后上课';
      timeTag = BELL_STARTS[sc.start] || ('第' + sc.start + '节');
      title = sc.name;
      meta = [sc.room || '教室待定', sc.teacher].filter(Boolean).join(' · ');
      cockpitHtml = '<div class="spot-cockpit-acts">' +
        '<button type="button" class="spot-cta" data-act="cockpit-note" data-course-name="' + esc(sc.name || '') + '" data-period="W' + liveSess.week + ' 第' + sc.start + '-' + (sc.end || sc.start) + '节"><span>预习 / 记随记</span></button>' +
        '<button type="button" class="spot-ghost-btn" data-act="cockpit-courseware" data-course-name="' + esc(sc.name || '') + '">打开课件</button>' +
        '<button type="button" class="spot-ghost-btn" data-go="timetable">周课表</button>' +
      '</div>';
    } else if (todayInfo.list.length) {
      var nextCls = todayInfo.list[0];
      go = 'timetable';
      kicker = '今日首节课程';
      timeTag = (BELL_STARTS[nextCls.start] || ('第' + nextCls.start + '节')) + ' · 第 ' + nextCls.start + (nextCls.end && nextCls.end !== nextCls.start ? '–' + nextCls.end : '') + ' 节';
      title = nextCls.name;
      meta = [nextCls.room || '教室待定', nextCls.teacher].filter(Boolean).join(' · ');
      tags = ['今日 ' + todayInfo.list.length + ' 门课', '第 ' + todayInfo.week + ' 周'];
      cta = '打开课表';
    } else if (urgentWork) {
      var isSoon = urgentWork.dueAt && (new Date(urgentWork.dueAt).getTime() - Date.now() < 86400000);
      if (isSoon) cls += ' is-critical';
      go = 'assignments';
      kicker = isSoon ? '24 小时内截止' : '下一项待交作业';
      timeTag = urgentWork.dueAt ? fmt(urgentWork.dueAt) : '待完成';
      title = urgentWork.title;
      meta = [urgentWork.course, dueText(urgentWork)].filter(Boolean).join(' · ') || '已合并排序至作业清单';
      tags = [openWork.length + ' 项待完成'];
      cta = '前往作业';
    } else if (nativeProvider && AUTH.state !== 'authenticated') {
      go = 'settings';
      kicker = '畅课账号未连接';
      timeTag = '本地模式';
      title = '登录畅课同步课程与作业';
      meta = '登录后自动同步课程、课件、作业提交与课堂签到';
      tags = ['本地安全存储'];
      cta = '前往设置';
    } else {
      var cCount = (REMOTE.courses && REMOTE.courses.length) || db.courses.length;
      go = 'courses';
      tags = [cCount + ' 门课程', db.notes.length + ' 篇随记'];
      cta = '浏览课程';
    }

    if (cockpitHtml) {
      return '<div class="' + cls + '" id="coverFeature">' +
        '<div class="spot-left">' +
          '<div class="spot-kicker-row">' +
            '<span class="spot-kicker"><span class="spot-beacon"></span><span>' + esc(kicker) + '</span></span>' +
            '<span class="spot-date-pill">' + esc(timeTag) + '</span>' +
          '</div>' +
          '<h2 class="spot-title">' + esc(title) + '</h2>' +
          '<p class="spot-meta">' + esc(meta) + '</p>' +
        '</div>' +
        '<div class="spot-foot">' + cockpitHtml + '</div>' +
      '</div>';
    }

    if (!activeRc && !(liveSess && (liveSess.state === 'in-class' || liveSess.state === 'soon')) && !(nextExam && /^(今天|进行中|明天)|还有 [1-3] 天/.test(examCountdown(nextExam))) && !todayInfo.list.length && !urgentWork && !(nativeProvider && AUTH.state !== 'authenticated')) {
      cls += ' is-calm';
    }
    return '<button class="' + cls + '" id="coverFeature" ' + (act ? act : ('data-go="' + go + '"')) + '>' +
      '<div class="spot-left">' +
        '<div class="spot-kicker-row">' +
          '<span class="spot-kicker"><span class="spot-beacon"></span><span>' + esc(kicker) + '</span></span>' +
          '<span class="spot-date-pill">' + esc(timeTag) + '</span>' +
        '</div>' +
        '<h2 class="spot-title">' + esc(title) + '</h2>' +
        '<p class="spot-meta">' + esc(meta) + '</p>' +
      '</div>' +
      '<div class="spot-foot">' +
        '<div class="spot-tags">' + tags.map(function (t) { return '<span class="spot-tag">' + esc(t) + '</span>'; }).join('') + '</div>' +
        '<span class="spot-cta"><span>' + esc(cta) + '</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>' +
      '</div>' +
    '</button>';
  }

  /* ==========================================================================
     Shared Blocks (Rollcalls, Remote Courses, Remote Todos, Exams)
     ========================================================================== */
  function rollcallBlock(quietEmpty) {
    if (!nativeProvider || AUTH.state !== 'authenticated') return '';
    var hasItems = REMOTE.rollcalls && REMOTE.rollcalls.length > 0;
    if (quietEmpty && !hasItems && !REMOTE.rollcallsLoading && !REMOTE.rollcallsError) return '';
    var head = secHead('课堂签到', hasItems ? (REMOTE.rollcalls.length + ' 项进行中') : null,
      '<button class="ap-link-btn" data-act="qr-manual">扫码</button>' +
      '<button class="ap-link-btn" data-act="rollcall-refresh">刷新</button>');
    var body;
    if (REMOTE.rollcallsLoading) body = '<div class="ap-group"><div class="empty">正在监测进行中的签到…</div></div>';
    else if (REMOTE.rollcallsError) body = '<div class="inline-retry" role="alert">签到列表读取失败：' + esc(errText(REMOTE.rollcallsError)) + '<button data-act="rollcall-refresh">重试</button></div>';
    else if (!hasItems) body = '<div class="ap-group"><div class="empty">当前暂无进行中的课堂签到</div></div>';
    else {
      body = '<div class="ap-group"><ul class="ap-list">' + REMOTE.rollcalls.map(function (r) {
        var type = String(r.type || '').toLowerCase();
        var meta = esc([r.course, fmt(r.endAt) ? '截止 ' + fmt(r.endAt) : ''].filter(Boolean).join(' · '));
        if (type.indexOf('number') > -1) {
          var code = r.numberCode || codeCache[r.id] || '';
          var chip = code ? '<button class="code-chip" data-act="copy-code" data-code="' + esc(code) + '" title="点击复制">' + COPY_ICON_SVG + '<span>数字码 ' + esc(code) + '</span></button>' : '<span class="src">取码中…</span>';
          var field = code ? '' : '<input class="rc-code-input" id="rc-' + esc(r.id) + '" inputmode="numeric" maxlength="4" placeholder="4位码">';
          return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(r.title) + '</b><span class="ap-row-sub">' + (meta || '数字签到') + '</span></div>' +
            '<div class="ap-row-actions">' + chip + field + '<button class="mini is-solid" data-act="checkin-number" data-id="' + esc(r.id) + '">签到</button></div></li>';
        }
        if (type.indexOf('qr') > -1) return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(r.title) + '</b><span class="ap-row-sub">' + (meta || '二维码签到') + '</span></div><div class="ap-row-actions"><button class="mini is-solid" data-act="qr-open" data-id="' + esc(r.id) + '">扫码</button></div></li>';
        if (type.indexOf('radar') > -1) return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(r.title) + '</b><span class="ap-row-sub">' + [meta, '雷达定位签到'].filter(Boolean).join(' · ') + '</span></div><div class="ap-row-actions"><button class="mini is-solid" data-act="radar-open" data-id="' + esc(r.id) + '" data-title="' + esc(r.title) + '">定位签到</button></div></li>';
        if (type.indexOf('self') > -1) return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(r.title) + '</b><span class="ap-row-sub">' + (meta || '自助签到') + '</span></div><div class="ap-row-actions"><button class="mini is-solid" data-act="checkin-self" data-id="' + esc(r.id) + '">签到</button></div></li>';
        return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(r.title) + '</b><span class="ap-row-sub">' + meta + '</span></div><div class="ap-row-actions"><button class="mini is-solid" data-act="radar-open" data-id="' + esc(r.id) + '" data-title="' + esc(r.title) + '">签到</button></div></li>';
      }).join('') + '</ul></div>';
    }
    return '<section class="ap-sec">' + head + body + '</section>';
  }

  function remoteCoursesBlock(limit) {
    var head = secHead('畅课课程', AUTH.state === 'authenticated' ? '已登录' : null,
      '<button class="ap-link-btn" data-act="native-refresh">刷新</button>');
    if (!nativeProvider) return '<section class="ap-sec">' + head + '<div class="ap-group"><div class="empty">原生连接不可用，当前仅显示本地数据</div></div></section>';
    if (nativeProvider.available === false) return '<section class="ap-sec">' + head + '<div class="inline-retry" role="alert">原生连接不可用（Bridge 缺少接口）</div></section>';
    var body;
    if (AUTH.state === 'authenticated') {
      if (REMOTE.loading) body = skeletonListHtml(limit || 4, true);
      else if (REMOTE.error) body = errorCardHtml(REMOTE.error, 'native-refresh', '连接失败');
      else if (REMOTE.courses && REMOTE.courses.length === 0) body = '<div class="ap-group"><div class="empty">服务器未返回课程</div></div>';
      else if (REMOTE.courses) {
        var terms = [];
        REMOTE.courses.forEach(function (x) { if (x.term && terms.indexOf(x.term) < 0) terms.push(x.term); });
        var filteredRaw = (!limit && REMOTE.semFilter && REMOTE.semFilter !== 'all')
          ? REMOTE.courses.filter(function (x) { return x.term === REMOTE.semFilter; })
          : REMOTE.courses;
        var part = partitionCoursesByPrefs(filteredRaw);
        var filtered = part.visible;
        var rows = (limit && filtered.length > limit) ? filtered.slice(0, limit) : filtered;
        if (limit) {
          body = '<div class="ap-group">' + rows.map(courseMonographRow).join('') + '</div>';
          if (filtered.length > limit) {
            body += '<p class="note-line">共 ' + filtered.length + ' 门课程 · <button class="ap-link-btn" style="padding:0;font-size:12.5px" data-go="courses">查看全部 →</button></p>';
          }
        } else {
          var semBar = terms.length > 1
            ? '<div class="chips">' +
                '<button class="chip" data-act="sem-filter" data-sem="all" aria-pressed="' + (REMOTE.semFilter === 'all') + '">全部学期 (' + REMOTE.courses.length + ')</button>' +
                terms.map(function (tm) { return '<button class="chip" data-act="sem-filter" data-sem="' + esc(tm) + '" aria-pressed="' + (REMOTE.semFilter === tm) + '">' + esc(tm) + '</button>'; }).join('') + '</div>'
            : '';
          var hiddenFold = part.hidden.length
            ? '<details class="ios-fold asg-done-fold" data-act="toggle-hidden-courses"' + (HIDDEN_COURSES_OPEN ? ' open' : '') + '>' +
                '<summary class="ios-fold-sum"><span class="ios-fold-title">已隐藏的结课课程</span><span class="ios-fold-meta">' + part.hidden.length + ' 门' + CHEV_SVG + '</span></summary>' +
                '<div class="ios-fold-body"><ul class="ap-list">' + part.hidden.map(function (hc) {
                  return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(hc.name) + '</b><span class="ap-row-sub">' + esc([hc.code, hc.term].filter(Boolean).join(' · ')) + '</span></div>' +
                    '<button type="button" class="mini is-neutral" data-act="toggle-course-hide" data-id="' + esc(hc.id) + '">恢复</button></li>';
                }).join('') + '</ul></div></details>'
            : '';
          body = semBar + (rows.length ? '<div class="course-gallery">' + rows.map(function (x) { return courseTileCard(x, false); }).join('') + '</div>' : '<div class="ap-group"><div class="empty">当前学期课程均已隐藏，可在下方展开恢复</div></div>') + hiddenFold;
        }
      } else body = '<div class="inline-retry" role="alert">尚未加载课程<button data-act="native-refresh">加载</button></div>';
    } else if (AUTH.state === 'expired') body = '<div class="inline-retry" role="alert">会话已过期，请重新登录<button data-act="native-refresh">重试</button></div>';
    else if (AUTH.state === 'error') body = '<div class="inline-retry" role="alert">认证失败：' + esc(errText(AUTH.error)) + '</div>';
    else if (AUTH.state === 'unauthenticated' || AUTH.state === 'unconfigured') body = '<div class="ap-group"><div class="empty">未登录：前往设置页填写学校入口并登录后同步课程</div></div>';
    else if (AUTH.state === 'unavailable') body = '<div class="inline-retry" role="alert">原生连接不可用，当前仅显示本地数据</div>';
    else body = '<div class="ap-group"><div class="empty">正在检查登录状态…</div></div>';
    return '<section class="ap-sec">' + head + body + '</section>';
  }

  function remoteTodosBlock() {
    if (!nativeProvider) return '<section class="ap-sec">' + secHead('课程平台待办') + '<div class="ap-group"><div class="empty">原生连接不可用，当前仅显示本地待办</div></div></section>';
    var head = secHead('课程平台待办', AUTH.state === 'authenticated' ? '已登录' : null, '<button class="ap-link-btn" data-act="native-todo-refresh">刷新</button>');
    var body;
    if (AUTH.state !== 'authenticated') {
      if (AUTH.state === 'expired') body = '<div class="inline-retry" role="alert">会话已过期，请重新登录<button data-act="native-todo-refresh">重试</button></div>';
      else if (AUTH.state === 'error') body = '<div class="inline-retry" role="alert">认证失败：' + esc(errText(AUTH.error)) + '</div>';
      else if (AUTH.state === 'unavailable' || nativeProvider.available === false) body = '<div class="inline-retry" role="alert">原生连接不可用（Bridge 缺少接口）</div>';
      else if (AUTH.state === 'unauthenticated' || AUTH.state === 'unconfigured') body = '<div class="ap-group"><div class="empty">未登录：登录后显示课程平台待办</div></div>';
      else body = '<div class="ap-group"><div class="empty">正在检查登录状态…</div></div>';
    } else if (REMOTE.todosLoading) body = skeletonListHtml(4, false);
    else if (REMOTE.todosError) body = errorCardHtml(REMOTE.todosError, 'native-todo-refresh', '连接失败');
    else if (REMOTE.todos && REMOTE.todos.length === 0) body = '<div class="ap-group"><div class="empty">服务器暂无待办</div></div>';
    else if (REMOTE.todos) {
      body = '<div class="ap-group"><ul class="ap-list">' + REMOTE.todos.map(function (t) {
        var meta = [t.courseName, fmt(t.dueAt) ? '截止 ' + fmt(t.dueAt) : ''].filter(Boolean).join(' · ');
        return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(t.title) + '</b><span class="ap-row-sub">' + esc(meta || '无截止时间') + '</span></div>' +
          '<button class="mini" data-act="submit-homework" data-id="' + esc(t.id) + '" data-title="' + esc(t.title) + '">提交</button></li>';
      }).join('') + '</ul></div>';
    } else body = '<div class="inline-retry" role="alert">尚未加载待办<button data-act="native-todo-refresh">加载</button></div>';
    return '<section class="ap-sec">' + head + body + '</section>';
  }

  function examsBlock() {
    var list = sortedExams();
    var head = secHead('考试日程', list.length ? (list.length + ' 场') : null,
      '<button class="ap-link-btn" data-act="eams-import">教务导入</button>' +
      '<button class="ap-link-btn" data-act="new-exam">+ 添加考试</button>');
    if (!list.length) {
      return '<section class="ap-sec">' + head + '<div class="ap-group"><div class="empty">暂无已排期考试，可通过「教务导入」自动同步或手动添加。</div></div></section>';
    }
    return '<section class="ap-sec">' + head + '<div class="ap-group"><ul class="ap-list">' + list.map(function (ex, i) {
      var cd = examCountdown(ex);
      var meta = [ex.date, ex.time, ex.room, ex.seat ? ('座号 ' + ex.seat) : '', ex.type].filter(Boolean).join(' · ');
      return '<li class="ap-row has-leading">' +
        '<span class="ap-avatar-badge" style="background:var(--danger-soft);color:var(--danger-ink)">考</span>' +
        '<div class="ap-row-body"><b class="ap-row-title">' + esc(ex.course || '考试') + '</b><span class="ap-row-sub">' + esc(meta || '时间待定') + '</span></div>' +
        '<div class="ap-row-actions">' + (cd ? '<span class="src is-danger">' + esc(cd) + '</span>' : '') +
        '<button class="mini is-neutral" data-act="del-exam" data-idx="' + i + '">移除</button></div></li>';
    }).join('') + '</ul></div></section>';
  }

  /* ==========================================================================
     Pages: 1. Home (Editorial Focus Monolith + Living Vertical Day Stream)
     ========================================================================== */
  /* ==========================================================================
     Contextual Adaptive Home Hero ("Apple Smart Stack" Intent Detection)
     ========================================================================== */
  function buildContextualHero(openWork) {
    // Priority 1: Active classroom rollcall live right now
    if (LIVE_ROLLCALL && LIVE_ROLLCALL.active) {
      var rcCourse = LIVE_ROLLCALL.course || '当前课堂';
      return '<section class="ap-sec"><div class="ctx-hero is-rollcall" data-ctx-kind="rollcall">' +
        '<div class="ctx-hero-kicker"><span class="ctx-dot is-pulse"></span><span>课堂签到进行中</span></div>' +
        '<h2 class="ctx-hero-title">' + esc(rcCourse) + ' · ' + esc(LIVE_ROLLCALL.kindLabel || '签到') + '</h2>' +
        '<p class="ctx-hero-sub">检测到教师已开启签到，轻点下方按钮直达响应页</p>' +
        '<div class="ctx-hero-actions">' +
          '<button type="button" class="mini is-solid" data-act="qr-manual">立即去签到</button>' +
          '<button type="button" class="mini is-neutral" data-go="home" data-act="rollcall-refresh">刷新状态</button>' +
        '</div></div></section>';
    }
    // Priority 2: Pre-class (<= 30 min) or In-class right now
    var liveSess = getLiveClassSession();
    if (liveSess && liveSess.entry) {
      var isLive = liveSess.state === 'in-class';
      var minsLeft = Math.max(1, Number(isLive ? liveSess.remainMin : liveSess.untilMin) || 1);
      var leadTitle = isLive
        ? ('正在上课 · 剩余 ' + minsLeft + ' 分钟')
        : ('距离上课还有 ' + minsLeft + ' 分钟');
      var e = liveSess.entry;
      return '<section class="ap-sec"><div class="ctx-hero ' + (isLive ? 'is-live' : 'is-pre') + '" data-ctx-kind="' + (isLive ? 'in-class' : 'pre-class') + '">' +
        '<div class="ctx-hero-kicker"><span class="ctx-dot"></span><span>' + esc(leadTitle) + '</span></div>' +
        '<h2 class="ctx-hero-title">' + esc(e.name) + '</h2>' +
        '<p class="ctx-hero-sub">' + esc([e.room || '教室待定', e.teacher, '第' + e.start + '–' + e.end + '节'].filter(Boolean).join(' · ')) + '</p>' +
        '<div class="ctx-hero-actions">' +
          (isLive
            ? '<button type="button" class="mini is-solid" data-act="new-note">拍板书 / 记随记</button>'
            : '<button type="button" class="mini is-solid" data-act="qr-manual">扫码签到</button>') +
          '<button type="button" class="mini is-neutral" data-go="timetable">查看课表</button>' +
        '</div></div></section>';
    }
    // Priority 3: Imminent Exam (<= 72h)
    var immExam = getImminentExam();
    if (immExam) {
      return buildExamEntryCard();
    }
    // Priority 4: Urgent Homework DDL (<= 24h)
    var nowMs = Date.now();
    var urgentHw = (openWork || []).find(function (w) {
      if (!w || w.done || !w.dueAt) return false;
      var diff = new Date(w.dueAt).getTime() - nowMs;
      return diff > -3600000 && diff <= 24 * 3600000;
    });
    if (urgentHw) {
      var hrs = Math.max(1, Math.round((new Date(urgentHw.dueAt).getTime() - nowMs) / 3600000));
      return '<section class="ap-sec"><div class="ctx-hero is-ddl" data-ctx-kind="urgent-ddl">' +
        '<div class="ctx-hero-kicker"><span class="ctx-dot"></span><span>24 小时内截止 · 剩约 ' + hrs + ' 小时</span></div>' +
        '<h2 class="ctx-hero-title">' + esc(urgentHw.title) + '</h2>' +
        '<p class="ctx-hero-sub">' + esc([urgentHw.course, fmt(urgentHw.dueAt)].filter(Boolean).join(' · ')) + '</p>' +
        '<div class="ctx-hero-actions">' +
          (urgentHw.source === 'remote'
            ? '<button type="button" class="mini is-solid" data-act="submit-homework" data-id="' + esc(urgentHw.id) + '" data-title="' + esc(urgentHw.title) + '">立即提交</button>'
            : '<button type="button" class="mini is-solid" data-go="assignments">前往处理</button>') +
          '<button type="button" class="mini is-neutral" data-act="open-lan-share">电脑传附件</button>' +
        '</div></div></section>';
    }
    return buildSpotlightMonolith();
  }

  function isSandboxActive() {
    try { return storage.getItem('glassclass.sandbox.v1') === '1'; } catch (e) { return false; }
  }
  function enterSandboxDemo() {
    var todayWd = new Date().getDay() === 0 ? 7 : new Date().getDay();
    var mon = new Date();
    mon.setDate(mon.getDate() - (todayWd - 1) - 7 * 7);
    var semStart = mon.getFullYear() + '-' + String(mon.getMonth() + 1).padStart(2, '0') + '-' + String(mon.getDate()).padStart(2, '0');
    saveTimetable({
      title: '演示学期（沙盒）', currentWeek: 8, totalWeeks: 20, semesterStart: semStart, weekSchema: 2,
      entries: [
        { name: '机械设计基础', teacher: '王教授', room: 'WM3102', weekday: todayWd, start: 1, end: 2, weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16] },
        { name: '有限元分析及应用', teacher: '张教授', room: 'WX2205', weekday: todayWd, start: 5, end: 6, weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16] },
        { name: '信号与系统', teacher: '李教授', room: 'WM1401', weekday: (todayWd % 5) + 1, start: 3, end: 4, weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16] }
      ]
    });
    if (!db.assignments.length) {
      S.add(db, 'assignments', { title: '有限元第四章网格划分实验 #实验', courseId: '', dueAt: new Date(Date.now() + 14 * 3600000).toISOString(), status: 'todo' });
    }
    if (!db.notes.length) {
      S.add(db, 'notes', { title: '刚度矩阵组装要点 #考点', body: '- 局部坐标系转全局坐标系\n- 边界条件处理：$Ku = F$', courseId: '' });
    }
    try { storage.setItem('glassclass.sandbox.v1', '1'); } catch (e) { }
    TT.week = 8; persist(); syncDesktopWidget(); render();
    toast('已进入交互演示沙盒，随时可在顶部一键退出');
  }
  function exitSandboxDemo() {
    try { storage.removeItem('glassclass.sandbox.v1'); storage.removeItem(TT_KEY); } catch (e) { }
    TT.week = 1; render(); toast('已退出演示沙盒');
  }

  function buildHomeOtaPill() {
    var r = OTA && OTA.result;
    if (!r || (!r.apkAvailable && !r.webAvailable)) return '';
    var rem = r.remote || {};
    var targetVer = r.updateKind === 'web'
      ? String(rem.webVersion || '')
      : ('v' + String(rem.versionName || ''));
    if (!targetVer) return '';
    try {
      if (storage.getItem('glassclass.ota.dismissed') === targetVer) return '';
    } catch (e) { }
    var actLabel = r.updateKind === 'web' ? '2 秒热更新' : '立即更新';
    return '<div class="home-ota-pill" id="homeOtaPill">' +
      '<button type="button" class="home-ota-main" data-act="open-ota-from-home">' +
        '<span class="ota-dot"></span>' +
        '<span>发现新版本 <b>' + esc(targetVer) + '</b> · ' + actLabel + '</span>' +
      '</button>' +
      '<button type="button" class="home-ota-close" data-act="dismiss-ota-pill" data-ver="' + esc(targetVer) + '" aria-label="暂不提示">×</button>' +
    '</div>';
  }

  function refreshHomeCtxHeroInPlace() {
    if (page !== 'home') return;
    var wrap = document.getElementById('homeCtxHeroWrap');
    if (!wrap) return;
    var openWork = workItems().filter(function (w) { return !w.done; });
    wrap.innerHTML = (window.GC && window.GC.ErrorBoundary)
      ? window.GC.ErrorBoundary.safeRenderHtml('今日焦点舞台', function () { return buildContextualHero(openWork); })
      : buildContextualHero(openWork);
  }

  function startLiveHeroTicker() {
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) return;
    setInterval(function () {
      if (document.hidden || page !== 'home') return;
      refreshHomeCtxHeroInPlace();
    }, 30000);
  }

  function pageHome() {
    var tt = readTimetable();
    var ttWeek = tt ? (TT.week || liveCurrentWeek(tt)) : 1;
    var allWork = workItems(), openWork = allWork.filter(function (w) { return !w.done; });
    var soon = openWork.slice(0, 5);
    var todayInfo = getTodayClasses();
    var displayCourses = partitionCoursesByPrefs((AUTH.state === 'authenticated' && REMOTE.courses && REMOTE.courses.length)
      ? REMOTE.courses
      : db.courses).visible.slice(0, 5);
    var diffs = readDiffBadges();
    var unreadDiffs = countUnreadDiffs();

    var quickGrid = '<div class="ios-quick-grid">' +
      '<button class="ios-quick-tile" data-act="qr-manual"><span class="ios-quick-ico is-blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V4h3M17 4h3v3M4 17v3h3M17 20h3v-3"/><rect x="8" y="8" width="8" height="8" rx="1.5"/></svg></span><span>扫码签到</span></button>' +
      '<button class="ios-quick-tile" data-go="grades"><span class="ios-quick-ico is-purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19h16"/><path d="M7 15l3.5-4.5 3.5 2.5 4.5-6"/></svg></span><span>成绩 GPA</span></button>' +
      '<button class="ios-quick-tile" data-go="resources"><span class="ios-quick-ico is-orange"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H10l2 2h6.5A2.5 2.5 0 0 1 21 9.5v8A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5z"/></svg></span><span>云端资源</span></button>' +
      '<button class="ios-quick-tile" data-act="open-flashcards"><span class="ios-quick-ico is-green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="14" rx="2.5"/><path d="M8 10h8M8 14h5"/></svg></span><span>闪卡复习</span></button>' +
    '</div>';

    var timelineSection = '<section class="ap-sec">' +
      secHead('今日日程',
        todayInfo.override && todayInfo.override.asWeekday === 0
          ? (todayInfo.override.label || '放假调休')
          : (todayInfo.override
              ? ((todayInfo.override.label || ('补' + ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'][todayInfo.override.asWeekday])) + ' · ' + todayInfo.list.length + ' 节')
              : (todayInfo.list.length ? (todayInfo.list.length + ' 节') : null)),
        '<button class="ap-link-btn" data-go="timetable">周课表 →</button>') +
      '<div class="ap-group">' +
        (todayInfo.list.length
          ? '<div class="vtl-list">' + todayInfo.list.map(function (e) {
              var idx = courseColorIdx(e.name);
              return '<button class="vtl-item" data-act="tt-course" ' +
                'data-name="' + esc(e.name) + '" data-room="' + esc(e.room || '') + '" ' +
                'data-teacher="' + esc(e.teacher || '') + '" data-weekday="' + esc(e.weekday) + '" ' +
                'data-start="' + esc(e.start) + '" data-end="' + esc(e.end) + '" data-weeks="' + esc(ttWeeksText(e)) + '">' +
                '<span class="vtl-time"><strong>' + esc(BELL_STARTS[e.start] || ('第' + e.start + '节')) + '</strong><span>' + esc(e.start) + (e.end && e.end !== e.start ? '–' + esc(e.end) : '') + '节</span></span>' +
                '<span class="vtl-spine"><span class="vtl-node" style="--node-color:var(--cc-' + idx + '-bar)"></span></span>' +
                '<span class="vtl-body"><b>' + esc(e.name) + diffPillHtml(diffs.changedRooms[normCourseKey(e.name)], true) + '</b><span>' + esc([e.room, e.teacher].filter(Boolean).join(' · ') || '教室待定') + '</span></span>' +
                CHEV_SVG +
              '</button>';
            }).join('') + '</div>'
          : '<div class="vtl-empty"><div class="vtl-empty-text"><b>' + (todayInfo.override && todayInfo.override.asWeekday === 0 ? esc(todayInfo.override.label || '今日放假') : '今日无排课') + '</b><span>专注推进作业、复习或整理随记</span></div><button class="mini is-neutral" data-go="timetable">查看课表</button></div>') +
      '</div></section>';

    var deadlinesSection = '<section class="ap-sec">' +
      secHead('临近截止', openWork.length ? (openWork.length + ' 项待办') : '已全部完成', '<button class="ap-link-btn" data-go="assignments">全部作业 →</button>') +
      '<div class="ap-group">' +
        (soon.length
          ? '<ul class="ap-list">' + soon.map(function (a) {
              var meta = [a.course, a.dueAt ? fmt(a.dueAt) : ''].filter(Boolean).join(' · ');
              var overdue = a.dueAt && !a.done && new Date(a.dueAt).getTime() < Date.now();
              var badge = dueShortBadge(a);
              var rightEl = a.source === 'remote'
                ? '<button class="mini is-solid" data-act="submit-homework" data-id="' + esc(a.id) + '" data-title="' + esc(a.title) + '">提交</button>'
                : (badge ? '<span class="src' + (badge.urgent ? ' is-danger' : '') + '">' + esc(badge.text) + '</span>' : '');
              var lead = a.source === 'local'
                ? '<button class="check" data-act="' + (a.type === 'todo' ? 'toggle-todo' : 'toggle-asg') + '" data-id="' + esc(a.id) + '" data-checked="' + a.done + '" aria-label="完成">' + CHECK_SVG + '</button>'
                : '';
              var aDiff = diffs.newAsg[String(a.id)] || diffs.changedAsg[String(a.id)] || '';
              return '<li class="ap-row' + (lead ? ' has-leading' : '') + '">' + lead +
                '<div class="ap-row-body"><b class="ap-row-title">' + esc(a.title) + diffPillHtml(aDiff, aDiff === '时间变更') + '</b>' + (meta ? '<span class="ap-row-sub' + (overdue ? ' is-danger' : '') + '">' + esc(meta) + '</span>' : '') + '</div>' +
                rightEl + '</li>';
            }).join('') + '</ul>'
          : '<div class="empty">当前没有未完成的截止任务</div>') +
        quickComposer('快速记一条待办，按回车添加…', 'todos', true) +
      '</div></section>';

    var rightCourses;
    if (nativeProvider && (AUTH.state === 'authenticated' || AUTH.state === 'expired' || AUTH.state === 'error' || REMOTE.loading)) {
      rightCourses = remoteCoursesBlock(5);
    } else {
      rightCourses = '<section class="ap-sec">' +
        secHead('本学期课程', displayCourses.length ? (displayCourses.length + ' 门') : null, '<button class="ap-link-btn" data-go="courses">全部课程 →</button>') +
        (displayCourses.length
          ? '<div class="ap-group">' + displayCourses.map(courseMonographRow).join('') + '</div>'
          : '<div class="ap-group"><div class="empty">尚未添加课程，前往课程页创建或登录畅课同步</div></div>') +
      '</section>';
    }

    var upcomingExams = sortedExams().filter(function (ex) { var cd = examCountdown(ex); return cd && cd !== '已结束'; }).slice(0, 3);
    var rightExams = upcomingExams.length
      ? '<section class="ap-sec">' +
          secHead('近期考试', upcomingExams.length + ' 场', '<button class="ap-link-btn" data-go="sprint">期末冲刺 →</button>') +
          '<div class="ap-group"><ul class="ap-list">' + upcomingExams.map(function (ex) {
            var cd = examCountdown(ex);
            var sub = [ex.date, ex.time, ex.room].filter(Boolean).join(' · ');
            return '<li class="ap-row is-interactive" data-act="tt-exam" data-course="' + esc(ex.course) + '" data-date="' + esc(ex.date) + '" data-time="' + esc(ex.time) + '" data-room="' + esc(ex.room) + '" data-seat="' + esc(ex.seat) + '" data-type="' + esc(ex.type) + '" data-countdown="' + esc(cd) + '">' +
              '<div class="ap-row-body"><b class="ap-row-title">' + esc(ex.course) + '</b><span class="ap-row-sub">' + esc(sub) + '</span></div>' +
              '<span class="src is-danger">' + esc(cd) + '</span></li>';
          }).join('') + '</ul></div></section>'
      : '';

    var footerHint = !nativeProvider
      ? '<p class="colophon-note">GlassClass Studio · 本地预览模式（原生连接不可用）</p>'
      : '';

    var customCover = (db.settings && db.settings.wallpaper === 'custom') ? wallpaperData() : '';
    var coverBanner = customCover
      ? '<div class="home-cover-banner" data-act="view-cover" style="background-image:url(&quot;' + esc(customCover) + '&quot;)" role="img" aria-label="首页自定义封面"></div>'
      : '';

    var onboardingCard = (AUTH.state !== 'authenticated' && !tt && storage.getItem(ONBOARD_KEY) !== 'dismissed')
      ? '<section class="ap-sec" id="onboardingCard"><div class="onboard-card">' +
          '<div class="onboard-hd"><div><b>快速开始 · 2 步完成配置</b><span>连接畅课与课表，解锁提醒、微件与离线课件</span></div>' +
          '<button type="button" class="ap-link-btn" style="font-size:13px" data-act="dismiss-onboard">暂不</button></div>' +
          '<div class="onboard-steps">' +
            '<div class="onboard-step"><span class="onboard-num">1</span><div class="onboard-body"><b>连接畅课账号</b><span>同步课程、作业批改、课件与签到</span></div><button type="button" class="mini is-solid" data-act="onboard-login">去连接</button></div>' +
            '<div class="onboard-step"><span class="onboard-num">2</span><div class="onboard-body"><b>导入教务课表</b><span>生成周视图、课前提醒与桌面微件</span></div><button type="button" class="mini is-neutral" data-act="eams-import">去导入</button></div>' +
            '<div class="onboard-step"><span class="onboard-num">✦</span><div class="onboard-body"><b>15 秒体验沙盒演示</b><span>未登录也能先试用课表、情境卡片与实况胶囊</span></div><button type="button" class="mini is-neutral" data-act="enter-sandbox">载入演示</button></div>' +
          '</div></div></section>'
      : '';

    var sandboxBar = isSandboxActive()
      ? '<div class="swr-banner"><span><i class="swr-dot" style="background:var(--orange)"></i>当前为交互演示沙盒数据</span><button type="button" class="ap-link-btn" style="font-size:12.5px" data-act="exit-sandbox">退出演示</button></div>'
      : '';
    var offlineBanner = IS_OFFLINE
      ? '<div class="offline-pill-bar"><span>当前处于离线状态 · 展示本地缓存，联网后自动同步</span></div>'
      : '';
    var diffBar = unreadDiffs > 0
      ? '<div class="swr-banner"><span><i class="swr-dot" style="background:var(--aui-primary)"></i>本次同步发现 ' + unreadDiffs + ' 项新发布或变更</span><button type="button" class="ap-link-btn" style="font-size:12.5px" data-act="clear-diffs">全部已读</button></div>'
      : '';
    var ctxHeroHtml = (window.GC && window.GC.ErrorBoundary)
      ? window.GC.ErrorBoundary.safeRenderHtml('今日焦点舞台', function () { return buildContextualHero(openWork); })
      : buildContextualHero(openWork);
    return coverBanner +
      pageHead('今日', todayLabel() + ' · 第 ' + ttWeek + ' 周', null, true) +
      buildHomeOtaPill() +
      sandboxBar +
      offlineBanner +
      diffBar +
      onboardingCard +
      '<div id="homeCtxHeroWrap">' + ctxHeroHtml + '</div>' +
      quickGrid +
      buildContinueReadingCard() +
      rollcallBlock(true) +
      '<div class="studio-grid">' +
        '<div class="studio-col">' + timelineSection + deadlinesSection + '</div>' +
        '<div class="studio-col">' + rightCourses + rightExams + '</div>' +
      '</div>' +
      footerHint;
  }

  /* ==========================================================================
     Pages: 2. Timetable (Swiss-Apple Architectural Schedule Grid)
     ========================================================================== */
  function nowLineRatio() {
    var now = new Date();
    var mins = now.getHours() * 60 + now.getMinutes();
    if (mins < 480 || mins > 1350) return null;
    for (var i = 0; i < BELL_MINS.length; i++) {
      var b = BELL_MINS[i], idx = b[0] - 1;
      if (mins <= b[2]) {
        var ratio = clamp((mins - b[1]) / Math.max(1, b[2] - b[1]), 0, 1);
        return idx + ratio;
      }
    }
    return null;
  }

  var TT_CONFLICTS = {};
  function layoutTimetableDay(items) {
    if (!items || !items.length) return [];
    var sorted = items.slice().sort(function (a, b) {
      if (a.start !== b.start) return a.start - b.start;
      if ((a.kind === 'exam') !== (b.kind === 'exam')) return a.kind === 'exam' ? -1 : 1;
      return (b.end - b.start) - (a.end - a.start);
    });
    var clusters = [];
    sorted.forEach(function (ev) {
      var last = clusters[clusters.length - 1];
      if (!last || ev.start > last.maxEnd) {
        clusters.push({ minStart: ev.start, maxEnd: ev.end, items: [ev] });
      } else {
        last.items.push(ev);
        if (ev.end > last.maxEnd) last.maxEnd = ev.end;
      }
    });
    clusters.forEach(function (cl) {
      var laneEnds = [];
      cl.items.forEach(function (ev) {
        var assigned = -1;
        for (var l = 0; l < laneEnds.length; l++) {
          if (laneEnds[l] < ev.start) { assigned = l; break; }
        }
        if (assigned < 0) { assigned = laneEnds.length; laneEnds.push(ev.end); }
        else laneEnds[assigned] = ev.end;
        ev.lane = assigned;
      });
      cl.lanes = Math.max(1, laneEnds.length);
    });
    return clusters;
  }

  function renderTtSlabHtml(ev, extraStyle) {
    if (ev.kind === 'exam') {
      var ex = ev.raw;
      return '<div class="tt-course tt-exam" data-act="tt-exam" ' +
        'data-course="' + esc(ex.course) + '" data-date="' + esc(ex.date) + '" ' +
        'data-time="' + esc(ex.time) + '" data-room="' + esc(ex.room) + '" ' +
        'data-seat="' + esc(ex.seat) + '" data-type="' + esc(ex.type) + '" data-countdown="' + esc(ex.countdown) + '"' +
        (extraStyle ? ' style="' + extraStyle + '"' : '') + '>' +
        '<b>考 · ' + esc(ex.course) + '</b>' +
        '<span>' + esc(ex.time || (ex.date ? ex.date.slice(5) : '')) + '</span>' +
        (ex.room ? '<span>' + esc(ex.room.replace(/（本科）|\(本科\)/g, '')) + '</span>' : '') + '</div>';
    }
    var e = ev.raw, cIdx = courseColorIdx(e.name);
    return '<div class="tt-course cc-' + cIdx + '" data-act="tt-course" ' +
      'data-name="' + esc(e.name) + '" data-room="' + esc(e.room || '') + '" ' +
      'data-teacher="' + esc(e.teacher || '') + '" data-weekday="' + esc(e.weekday) + '" ' +
      'data-start="' + esc(e.start) + '" data-end="' + esc(e.end) + '" data-weeks="' + esc(ttWeeksText(e)) + '"' +
      (extraStyle ? ' style="' + extraStyle + '"' : '') + '>' +
      '<b>' + esc(e.name) + '</b>' + (e.room ? '<span>' + esc(e.room) + '</span>' : '') + '</div>';
  }

  function ttGrid(tt, week, days, preWeekExams) {
    TT_CONFLICTS = {};
    var labels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    var now = new Date();
    var todayStr = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
    var mon = ttWeekMonday(tt, week);
    var todayCol = -1;
    var dayMeta = days.map(function (d) {
      var cellDate = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + (d - 1));
      var cellIso = isoDateLocal(cellDate);
      var ov = getDayOverride(cellIso);
      var effWd = ov ? ov.asWeekday : d;
      return { colWd: d, effWd: effWd, cellDate: cellDate, cellIso: cellIso, ov: ov };
    });
    var weekEntries = ((tt && tt.entries) || []).filter(function (e) { return ttInWeek(e, week); });
    var weekExams = Array.isArray(preWeekExams) ? preWeekExams : examsForTimetableWeek(tt, week);
    var maxP = 10;
    weekEntries.forEach(function (e) { if ((e.end || e.start || 1) > maxP) maxP = Math.min(12, e.end || e.start); });
    weekExams.forEach(function (ex) { if ((ex.end || ex.start || 1) > maxP) maxP = Math.min(12, ex.end || ex.start); });
    var periods = Math.max(10, Math.min(12, maxP));

    var out = '<div class="tt-swipe-stage" id="ttSwipeStage"><div class="tt-scroll"><div class="tt-grid" style="' +
      'grid-template-columns:var(--tt-gutter,48px) repeat(' + days.length + ',minmax(0,1fr));' +
      'grid-template-rows:var(--tt-head-h,52px) repeat(' + periods + ',var(--tt-row-h,60px))">';
    out += '<div class="tt-corner"></div>';

    dayMeta.forEach(function (dm, i) {
      var isToday = dm.cellIso === todayStr;
      if (isToday) todayCol = i + 2;
      var ovTag = dm.ov ? ('<i class="tt-ov-tag' + (dm.ov.asWeekday === 0 ? ' is-off' : '') + '">' + esc(dm.ov.asWeekday === 0 ? '休' : ('补' + labels[dm.ov.asWeekday - 1].slice(1))) + '</i>') : '';
      out += '<div class="tt-day' + (isToday ? ' tt-today' : '') +
        '" style="grid-column:' + (i + 2) + ';grid-row:1"><span>' + labels[dm.colWd - 1] + ovTag + '</span><em>' + dm.cellDate.getDate() + '</em></div>';
    });

    if (todayCol > 0) {
      out += '<div class="tt-today-col" style="grid-column:' + todayCol + ';grid-row:2/' + (periods + 2) + '"></div>';
    }

    for (var p = 1; p <= periods; p++) {
      out += '<div class="tt-period" style="grid-column:1;grid-row:' + (p + 1) + '"><b>' + p + '</b><i>' + (BELL_STARTS[p] || '') + '</i></div>';
    }

    var nowRatio = todayCol > 0 ? nowLineRatio() : null;
    if (nowRatio != null && nowRatio <= periods) {
      out += '<div class="tt-now-line" style="top:calc(var(--tt-head-h,52px) + ' + nowRatio.toFixed(3) + ' * var(--tt-row-h,60px))"></div>';
    }

    var visible = 0;
    dayMeta.forEach(function (dm, di) {
      var d = dm.colWd;
      var dayItems = [];
      if (dm.effWd > 0) {
        weekEntries.forEach(function (e) {
          if (e.weekday !== dm.effWd) return;
          var st = Math.max(1, Math.min(periods, e.start || 1));
          var en = Math.max(st, Math.min(periods, e.end || st));
          dayItems.push({ kind: 'course', start: st, end: en, raw: e });
        });
      }
      weekExams.forEach(function (ex) {
        if (ex.weekday !== d) return;
        var st = Math.max(1, Math.min(periods, ex.start || 1));
        var en = Math.max(st, Math.min(periods, ex.end || st));
        dayItems.push({ kind: 'exam', start: st, end: en, raw: ex });
      });
      var occupied = {};
      dayItems.forEach(function (ev) {
        for (var pp = ev.start; pp <= ev.end; pp++) occupied[pp] = true;
      });
      for (var ep = 1; ep <= periods; ep++) {
        if (occupied[ep]) continue;
        var epEnd = ep;
        if (ep % 2 === 1 && ep + 1 <= periods && !occupied[ep + 1]) epEnd = ep + 1;
        out += '<button type="button" class="tt-empty-cell" data-act="tt-add-slot" data-weekday="' + d +
          '" data-start="' + ep + '" data-end="' + epEnd + '" aria-label="在' + labels[d - 1] + '第' + ep + '节添加日程" ' +
          'style="grid-column:' + (di + 2) + ';grid-row:' + (ep + 1) + '/' + (epEnd + 2) + '"></button>';
        ep = epEnd;
      }
      var clusters = layoutTimetableDay(dayItems);
      clusters.forEach(function (cl, ci) {
        visible += cl.items.length;
        if (cl.items.length === 1) {
          var single = cl.items[0];
          out += renderTtSlabHtml(single, 'grid-column:' + (di + 2) + ';grid-row:' + (single.start + 1) + '/' + (single.end + 2));
          return;
        }
        var span = cl.maxEnd - cl.minStart + 1;
        var cid = 'c_' + d + '_' + cl.minStart + '_' + ci;
        TT_CONFLICTS[cid] = { weekday: d, minStart: cl.minStart, maxEnd: cl.maxEnd, items: cl.items };
        var mobMode = (cl.items.length === 2 && span >= 2) ? 'is-mobile-split' : 'is-mobile-stack';
        out += '<div class="tt-cluster ' + mobMode + '" data-conflict-id="' + cid + '" style="grid-column:' + (di + 2) + ';grid-row:' + (cl.minStart + 1) + '/' + (cl.maxEnd + 2) + '">';
        cl.items.forEach(function (ev) {
          var leftPct = (ev.lane / cl.lanes) * 100;
          var widthPct = 100 / cl.lanes;
          var topPct = ((ev.start - cl.minStart) / span) * 100;
          var heightPct = ((ev.end - ev.start + 1) / span) * 100;
          out += '<div class="tt-cluster-item" style="left:' + leftPct.toFixed(2) + '%;width:' + widthPct.toFixed(2) + '%;top:' + topPct.toFixed(2) + '%;height:' + heightPct.toFixed(2) + '%">' +
            renderTtSlabHtml(ev, '') + '</div>';
        });
        out += '<button type="button" class="tt-conflict-badge" data-act="tt-conflict" data-cid="' + cid + '" aria-label="查看冲突课程">×' + cl.items.length + '</button>';
        out += '</div>';
      });
    });
    out += '</div></div></div>';
    if (!visible) out += '<div class="empty">本周暂无排课或考试</div>';
    return out;
  }

  function ttAgenda(tt, week, days) {
    var labels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    var todayIso = isoDateLocal(new Date());
    var mon = ttWeekMonday(tt, week);
    var weekExams = examsForTimetableWeek(readTimetable(), week);
    var out = '<div class="tt-agenda">';
    days.forEach(function (d) {
      var cellDate = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + (d - 1));
      var cellIso = isoDateLocal(cellDate);
      var ov = getDayOverride(cellIso);
      var effWd = ov ? ov.asWeekday : d;
      var list = effWd > 0
        ? ((tt && tt.entries) || []).filter(function (e) { return e.weekday === effWd && ttInWeek(e, week); })
            .sort(function (a, b) { return (a.start || 0) - (b.start || 0); })
        : [];
      var dayExams = weekExams.filter(function (ex) { return ex.weekday === d; });
      var isToday = cellIso === todayIso, countTxt = [];
      if (ov) countTxt.push(ov.label || (ov.asWeekday === 0 ? '放假' : ('按' + labels[ov.asWeekday - 1] + '补课')));
      if (list.length) countTxt.push(list.length + ' 门课');
      if (dayExams.length) countTxt.push(dayExams.length + ' 场考试');
      out += '<div class="tt-daysec"><div class="tt-dayhead"><b>' + labels[d - 1] + (isToday ? '<span class="tt-today-tag">今天</span>' : '') + '</b><span>' + (countTxt.length ? countTxt.join(' · ') : '无排课') + '</span></div>';
      if (!list.length && !dayExams.length) out += '<div class="tt-no">' + (ov && ov.asWeekday === 0 ? esc(ov.label || '当日放假调休') : '当日无排课') + '</div>';
      dayExams.forEach(function (ex) {
        out += '<div class="tt-card tt-exam-card" data-act="tt-exam" data-course="' + esc(ex.course) + '" data-date="' + esc(ex.date) + '" data-time="' + esc(ex.time) + '" data-room="' + esc(ex.room) + '" data-seat="' + esc(ex.seat) + '" data-type="' + esc(ex.type) + '" data-countdown="' + esc(ex.countdown) + '">' +
          '<div class="tt-time" style="color:var(--danger-ink)">考试</div><div class="tt-info"><b>' + esc(ex.course) + '</b><span>' + esc([ex.date, ex.time, ex.room, ex.seat ? ('座号 ' + ex.seat) : ''].filter(Boolean).join(' · ') || '点击查看详情') + '</span>' +
          (ex.countdown ? '<em>' + esc(ex.countdown) + '</em>' : '') + '</div></div>';
      });
      list.forEach(function (e) {
        var idx = courseColorIdx(e.name);
        out += '<div class="tt-card" style="--cc-bar:var(--cc-' + idx + '-bar)" data-act="tt-course" data-name="' + esc(e.name) + '" data-room="' + esc(e.room || '') + '" data-teacher="' + esc(e.teacher || '') + '" data-weekday="' + esc(e.weekday) + '" data-start="' + esc(e.start) + '" data-end="' + esc(e.end) + '" data-weeks="' + esc(ttWeeksText(e)) + '">' +
          '<div class="tt-time" style="color:var(--cc-' + idx + '-ink)">' + esc(BELL_STARTS[e.start] || (e.start + '节')) + '</div>' +
          '<div class="tt-info"><b>' + esc(e.name) + '</b><span>' + esc([e.room, e.teacher].filter(Boolean).join(' · ') || '未填写教室/教师') + '</span><em>第 ' + esc(e.start) + (e.end && e.end !== e.start ? '–' + esc(e.end) : '') + ' 节 · ' + esc(ttWeeksText(e)) + '</em></div></div>';
      });
      out += '</div>';
    });
    return out + '</div>';
  }

  function pageTimetable() {
    var viewingArc = getViewingArchive();
    var tt = viewingArc ? viewingArc.timetable : readTimetable();
    var allExams = viewingArc ? (viewingArc.exams || []) : sortedExams();
    var hasGridData = !!(tt || allExams.length);
    var effectiveTt = effectiveTimetable(tt, allExams), mode = TT.mode === 'grid' ? 'grid' : 'list';
    var arcCount = readTermArchives().length;
    var primaryAct = viewingArc
      ? '<button class="mini is-solid" data-act="term-archive-exit">返回当前学期</button>'
      : '<button class="mini is-solid" data-act="eams-import">教务导入</button>';
    var archiveBanner = viewingArc
      ? '<div class="banner"><span>正在浏览归档学期：<b>' + esc(viewingArc.label) + '</b>（只读模式）</span><button class="mini is-neutral" data-act="term-archive-exit">回到本学期</button></div>'
      : '';
    var toolStrip = '<div class="ios-tool-strip">' +
      (viewingArc ? '' : '<button class="mini is-neutral" data-act="new-tt-entry">+ 添课</button>') +
      '<button class="mini is-neutral" data-go="sprint">期末冲刺</button>' +
      '<button class="mini is-neutral" data-go="freerooms">空教室</button>' +
      '<button class="mini is-neutral" data-act="open-term-archives">历史学期' + (arcCount ? (' (' + arcCount + ')') : '') + '</button>' +
      '<button class="mini is-neutral" data-act="tt-buddy">搭子空档</button>' +
      '<button class="mini is-neutral" data-act="export-tt-png">存高清图</button>' +
      '<button class="mini is-neutral" data-act="export-ics">.ics 日历</button>' +
      (tt && !viewingArc ? '<button class="mini is-neutral" data-act="eams-silent-sync">刷新课表</button>' : '') +
      '<button class="mini is-neutral" data-act="pin-widget">桌面微件</button>' +
    '</div>';

    if (!hasGridData) {
      return pageHead('课程表', null, primaryAct) + archiveBanner + toolStrip +
        '<section class="ap-sec"><div class="ap-group"><div class="empty">' +
        '尚未导入教务课表<br>登录学校教务系统一键同步整学期课表，或点击「+ 添课」手动录入。' +
        '<div style="margin-top:16px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap">' +
          '<button class="btn btn-primary" data-act="eams-import">打开教务系统</button>' +
          '<button class="btn btn-secondary" data-act="new-tt-entry">+ 手动添加课程</button>' +
        '</div></div></div></section>' + examsBlock();
    }
    var total = Math.max(1, effectiveTt.totalWeeks || 20);
    var week = tt ? Math.max(1, Math.min(total, TT.week || liveCurrentWeek(tt))) : Math.max(1, Math.min(total, TT.week || 1));
    var days = [1, 2, 3, 4, 5, 6, 7];

    var examWeekCounts = {};
    var outOfRangeExams = [];
    allExams.forEach(function (ex) {
      var sl = examGridSlot(ex, effectiveTt);
      if (!sl) return;
      if (sl.week >= 1 && sl.week <= total) examWeekCounts[sl.week] = (examWeekCounts[sl.week] || 0) + 1;
      else outOfRangeExams.push(sl);
    });
    var examJumpBtns = Object.keys(examWeekCounts).map(Number).sort(function (a, b) { return a - b; }).map(function (wk) {
      return '<button class="mini" data-act="tt-jump-week" data-week="' + wk + '">' + (wk === week ? '● ' : '') + '考试周 第' + wk + '周（' + examWeekCounts[wk] + '场）</button>';
    }).join('');
    var weekDriftNotice = (outOfRangeExams.length > 0 || (tt && tt.weekDetected === false))
      ? '<div class="tt-drift-notice">' +
          '<span>' + (outOfRangeExams.length > 0
            ? ('检测到 ' + outOfRangeExams.length + ' 场考试不在第 1–' + total + ' 周内，可能是当前教学周偏移')
            : '教务未返回当前教学周，如周次不准可一键校准') + '</span>' +
          '<button type="button" class="mini is-solid" data-act="tt-calibrate-week">校准当前周次</button>' +
        '</div>'
      : '';

    var controls = '<div class="tt-controls">' +
      '<div class="ap-seg"><div class="ap-seg-thumb"></div>' +
        '<button class="ap-seg-btn" data-act="tt-set-mode" data-mode="grid" aria-pressed="' + (mode === 'grid') + '">周视图</button>' +
        '<button class="ap-seg-btn" data-act="tt-set-mode" data-mode="list" aria-pressed="' + (mode === 'list') + '">列表</button>' +
      '</div>' +
      '<div class="tt-stepper-wrap">' +
        '<div class="tt-stepper">' +
          '<button class="tt-step-btn" data-act="tt-prev" aria-label="上一周">‹</button>' +
          '<button type="button" class="tt-week-label" id="ttWeekLabel" data-act="tt-calibrate-week" title="点击校准当前教学周">第 ' + week + ' 周<span>/ 共 ' + total + ' 周</span></button>' +
          '<button class="tt-step-btn" data-act="tt-next" aria-label="下一周">›</button>' +
        '</div>' +
        '<button class="mini is-neutral" style="height:30px;padding:0 10px" data-act="tt-today">本周</button>' +
      '</div>' +
    '</div>';

    var weekExams = allExams.map(function (ex) { return examGridSlot(ex, effectiveTt); }).filter(function (sl) { return sl && sl.week === week; });
    var wdLabels = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    var weekExamStrip = weekExams.length
      ? '<div class="tt-week-exams-bar"><div class="tt-week-exams-hd"><span>本周考试（' + weekExams.length + ' 场）</span><span>已在下方高亮</span></div><div class="tt-week-exams-list">' +
          weekExams.map(function (ex) {
            var meta = [wdLabels[ex.weekday] || '', ex.date ? ex.date.slice(5) : '', ex.time || ('第' + ex.start + '-' + ex.end + '节'), ex.room ? ex.room.replace(/（本科）|\(本科\)/g, '') : '', ex.seat ? ('座号 ' + ex.seat) : ''].filter(Boolean).join(' · ');
            return '<button type="button" class="tt-week-exam-pill" data-act="tt-exam" data-course="' + esc(ex.course) + '" data-date="' + esc(ex.date) + '" data-time="' + esc(ex.time) + '" data-room="' + esc(ex.room) + '" data-seat="' + esc(ex.seat) + '" data-type="' + esc(ex.type) + '" data-countdown="' + esc(ex.countdown) + '">' +
              '<div><b>' + esc(ex.course) + '</b><span>' + esc(meta) + '</span></div>' +
              (ex.countdown ? '<em>' + esc(ex.countdown) + '</em>' : '') + '</button>';
          }).join('') +
        '</div></div>'
      : '';

    var otherExamJumpBtns = Object.keys(examWeekCounts).map(Number).filter(function (wk) { return wk !== week; }).sort(function (a, b) { return a - b; }).map(function (wk) {
      return '<button class="mini" data-act="tt-jump-week" data-week="' + wk + '">考试周 第' + wk + '周（' + examWeekCounts[wk] + '场）</button>';
    }).join('');
    var showJumpStrip = otherExamJumpBtns || (!weekExams.length ? examJumpBtns : '');

    return pageHead('课程表', ttWeekRangeText(effectiveTt, week), primaryAct) +
      archiveBanner +
      controls +
      toolStrip +
      weekDriftNotice +
      '<div id="ttStageWrap">' +
      (showJumpStrip ? '<div class="tt-exam-jump">' + showJumpStrip + '</div>' : '') +
      weekExamStrip +
      '<section class="ap-sec">' +
        (mode === 'grid' ? ttGrid(effectiveTt, week, days, weekExams) : ttAgenda(effectiveTt, week, days)) +
        '<p class="note-line">轻点课程查看详情 · 点击「第 ' + week + ' 周」可校准周次 · 左右滑切换周</p>' +
      '</section></div>' + examsBlock();
  }

  /* ==========================================================================
     Pages: 3. Assignments (Progress Ring + Reminders) & 4. Todos
     ========================================================================== */
  function ddlUrgencyTier(item, nowMs) {
    if (!item || item.done) return 'done';
    if (!item.dueAt) return 'calm';
    var ts = new Date(item.dueAt).getTime();
    if (isNaN(ts)) return 'calm';
    var diffH = (ts - (nowMs || Date.now())) / 3600000;
    if (diffH <= 6) return 'critical';
    if (diffH <= 24) return 'soon';
    if (diffH <= 72) return 'normal';
    return 'calm';
  }

  function buildAsgCalmSummary(items, nowMs) {
    var open = (items || []).filter(function (i) { return i && !i.done; });
    if (!open.length) return { tier: 'calm', text: '所有作业与待办均已清空，保持轻松节奏' };
    var now = nowMs || Date.now();
    var crit = 0, soon = 0, mid = 0;
    open.forEach(function (it) {
      var u = ddlUrgencyTier(it, now);
      if (u === 'critical') crit++;
      else if (u === 'soon') soon++;
      else if (u === 'normal') mid++;
    });
    if (crit > 0) {
      var rest = open.length - crit;
      return { tier: 'critical', text: '6 小时内有 ' + crit + ' 项急交任务' + (rest > 0 ? ('，其余 ' + rest + ' 项时间充裕') : '，优先搞定即可') };
    }
    if (soon > 0) {
      var rest2 = open.length - soon;
      return { tier: 'soon', text: '24 小时内有 ' + soon + ' 项待交' + (rest2 > 0 ? ('，其余 ' + rest2 + ' 项都在明天之后') : '') };
    }
    if (mid > 0) {
      return { tier: 'normal', text: '未来 3 天内有 ' + mid + ' 项截止，今天可按节奏稳步推进' };
    }
    return { tier: 'calm', text: '未来 72 小时无紧迫截止，可以安心复习或提前预习' };
  }

  function renderAsgRowHtml(i, diffs) {
    var meta = [i.course, i.dueAt ? fmt(i.dueAt) : ''].filter(Boolean).join(' · ');
    var overdue = i.dueAt && !i.done && new Date(i.dueAt).getTime() < Date.now();
    var urgency = ddlUrgencyTier(i);
    var badge = dueShortBadge(i);
    var tags = extractTags(i.title);
    var tagHtml = tags.length ? ('<div class="tag-row">' + tags.map(function (tg) { return '<span class="tag-pill">' + esc(tg) + '</span>'; }).join('') + '</div>') : '';
    var dLbl = (diffs && (diffs.newAsg[String(i.id)] || diffs.changedAsg[String(i.id)])) || '';
    var leftMark = i.source === 'remote'
      ? '<span class="ap-avatar-badge" style="background:var(--brand-soft);color:var(--brand-ink)">作</span>'
      : '<button class="check" data-act="' + (i.type === 'todo' ? 'toggle-todo' : 'toggle-asg') + '" data-id="' + esc(i.id) + '" data-checked="' + i.done + '" aria-label="切换状态">' + CHECK_SVG + '</button>';
    if (i.source === 'remote') {
      var rightAct = '<button class="mini ' + (i.done ? 'is-neutral' : 'is-solid') + '" data-act="submit-homework" data-id="' + esc(i.id) + '" data-title="' + esc(i.title) + '">' + (i.done ? '查看批改' : '提交') + '</button>';
      return '<li class="ap-row has-leading asg-urg-' + urgency + (i.done ? ' is-done' : '') + '" data-urgency="' + urgency + '">' + leftMark +
        '<div class="ap-row-body"><b class="ap-row-title">' + esc(i.title) + diffPillHtml(dLbl, dLbl === '时间变更') + '</b>' +
        (meta ? '<span class="ap-row-sub' + (overdue ? ' is-danger' : '') + '">' + esc(meta) + '</span>' : '') +
        tagHtml + '</div>' + rightAct + '</li>';
    }
    var rightBadge = badge ? '<span class="src' + (badge.urgent ? ' is-danger' : '') + '">' + esc(badge.text) + '</span>' : '';
    return '<li class="ap-swipe-row asg-urg-' + urgency + (i.done ? ' is-done' : '') + '" data-swipe-row="1" data-urgency="' + urgency + '">' +
      '<div class="ap-swipe-tray">' +
        '<button type="button" class="ap-swipe-btn is-edit" data-act="' + (i.type === 'todo' ? 'edit-todo' : 'edit-asg') + '" data-id="' + esc(i.id) + '">编辑</button>' +
        '<button type="button" class="ap-swipe-btn is-del" data-act="del" data-kind="' + (i.type === 'todo' ? 'todos' : 'assignments') + '" data-id="' + esc(i.id) + '">删除</button>' +
      '</div>' +
      '<div class="ap-swipe-front ap-row has-leading">' + leftMark +
        '<div class="ap-row-body"><b class="ap-row-title">' + esc(i.title) + diffPillHtml(dLbl, dLbl === '时间变更') + '</b>' +
        (meta ? '<span class="ap-row-sub' + (overdue ? ' is-danger' : '') + '">' + esc(meta) + '</span>' : '') +
        tagHtml + '</div>' +
        rightBadge +
        '<button type="button" class="ap-more-btn" data-act="toggle-swipe" aria-label="更多操作">⋯</button>' +
      '</div></li>';
  }
  function asgList(filter) {
    var items = workItems();
    if (filter === 'todo') items = items.filter(function (i) { return !i.done; });
    else if (filter === 'done') items = items.filter(function (i) { return i.done; });
    if (ASG_TAG_FILTER !== 'all') {
      items = items.filter(function (i) { return extractTags(i.title).indexOf(ASG_TAG_FILTER) >= 0; });
    }
    if (!items.length) return '<div class="ap-group"><div class="empty">当前筛选下没有任务</div></div>';
    var diffs = readDiffBadges();
    if (filter === 'all') {
      var openItems = items.filter(function (i) { return !i.done; });
      var doneItems = items.filter(function (i) { return i.done; });
      if (openItems.length && doneItems.length) {
        return '<div class="ap-group"><ul class="ap-list">' + openItems.map(function (x) { return renderAsgRowHtml(x, diffs); }).join('') + '</ul></div>' +
          '<details class="ios-fold asg-done-fold" data-act="toggle-done-fold"' + (ASG_DONE_OPEN ? ' open' : '') + '>' +
            '<summary class="ios-fold-sum"><span class="ios-fold-title">已完成作业与待办</span><span class="ios-fold-meta">' + doneItems.length + ' 项已收纳' + CHEV_SVG + '</span></summary>' +
            '<div class="ios-fold-body"><ul class="ap-list">' + doneItems.map(function (x) { return renderAsgRowHtml(x, diffs); }).join('') + '</ul></div>' +
          '</details>';
      }
    }
    return '<div class="ap-group"><ul class="ap-list">' + items.map(function (x) { return renderAsgRowHtml(x, diffs); }).join('') + '</ul></div>';
  }

  function pageAssignments() {
    var items = workItems(), open = items.filter(function (i) { return !i.done; }).length, done = items.length - open;
    var pct = items.length ? Math.round((done / items.length) * 100) : 100;
    var r = 8.5, circ = 2 * Math.PI * r, dash = (circ * (1 - pct / 100)).toFixed(2);
    var ring = '<span class="progress-ring-pill" id="asgProgressRing" aria-label="完成进度 ' + pct + '%">' +
      '<svg width="22" height="22" viewBox="0 0 22 22"><circle cx="11" cy="11" r="' + r + '" fill="none" stroke="var(--sep-strong)" stroke-width="2.4"/>' +
      '<circle class="ring-fg" cx="11" cy="11" r="' + r + '" fill="none" stroke="' + (pct === 100 && items.length ? 'var(--green)' : 'var(--aui-primary)') + '" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="' + circ.toFixed(2) + '" stroke-dashoffset="' + dash + '" transform="rotate(-90 11 11)"/></svg>' +
      '<span>' + done + ' / ' + items.length + '</span></span>';

    var seg = '<div class="ap-seg" role="radiogroup" aria-label="作业筛选"><div class="ap-seg-thumb"></div>' +
      [['todo', '待完成 ' + open], ['done', '已完成 ' + done], ['all', '全部 ' + items.length]].map(function (f) {
        return '<button class="ap-seg-btn" data-filter="' + f[0] + '"' + (ASG_FILTER === f[0] ? ' aria-pressed="true" aria-current="true"' : ' aria-pressed="false"') + '>' + f[1] + '</button>';
      }).join('') + '</div>';

    var allAsgTags = [];
    items.forEach(function (it) { extractTags(it.title).forEach(function (tg) { if (allAsgTags.indexOf(tg) < 0) allAsgTags.push(tg); }); });
    var asgTagStrip = allAsgTags.length
      ? '<div class="chips is-scroll"><button class="chip" data-act="asg-tag" data-tag="all" aria-pressed="' + (ASG_TAG_FILTER === 'all') + '">全部标签</button>' +
          allAsgTags.map(function (tg) {
            return '<button class="chip" data-act="asg-tag" data-tag="' + esc(tg) + '" aria-pressed="' + (ASG_TAG_FILTER === tg) + '">' + esc(tg) + '</button>';
          }).join('') + '</div>'
      : '';

    var rcptCount = readReceipts().length;
    var calmSum = buildAsgCalmSummary(items);
    var calmBar = '<div class="asg-calm-bar is-' + calmSum.tier + '" id="asgCalmBar"><span class="ctx-dot"></span><span>' + esc(calmSum.text) + '</span></div>';
    var toolRow = '<div class="ios-tool-strip">' +
      '<button class="mini is-neutral" data-act="open-receipts">回执保险箱' + (rcptCount ? (' (' + rcptCount + ')') : '') + '</button>' +
      '<button class="mini is-neutral" data-act="open-lan-share">电脑快传附件</button>' +
      '<button class="mini is-neutral" data-act="native-todo-refresh">同步平台作业</button>' +
    '</div>';
    return '<div data-view="ASSIGNMENTS">' +
      pageHead('作业与待办', open ? (open + ' 项待完成') : '全部已完成',
        ring + '<button class="mini is-solid" data-act="new-assignment">+ 新建</button>') +
      calmBar + seg + toolRow + asgTagStrip + quickComposer('输入一条新待办（可用 #考点 #实验 标签），按回车添加…', 'todos') +
      '<div id="asgList">' + asgList(ASG_FILTER) + '</div></div>';
  }

  function pageTodos() {
    var rows = db.todos;
    return pageHead('本地待办', null, '<button class="mini is-neutral" data-go="assignments">合并作业视图</button><button class="mini is-solid" data-act="new-todo">+ 新建</button>') +
      quickComposer('输入一条新待办…', 'todos') + remoteTodosBlock() +
      '<section class="ap-sec">' + secHead('本地清单') +
      (rows.length
        ? '<div class="ap-group"><ul class="ap-list">' + rows.map(function (t) {
            var done = !!t.done;
            return '<li class="ap-swipe-row' + (done ? ' is-done' : '') + '" data-swipe-row="1">' +
              '<div class="ap-swipe-tray">' +
                '<button type="button" class="ap-swipe-btn is-edit" data-act="edit-todo" data-id="' + esc(t.id) + '">编辑</button>' +
                '<button type="button" class="ap-swipe-btn is-del" data-act="del" data-kind="todos" data-id="' + esc(t.id) + '">删除</button>' +
              '</div>' +
              '<div class="ap-swipe-front ap-row has-leading">' +
                '<button class="check" data-act="toggle-todo" data-id="' + esc(t.id) + '" data-checked="' + done + '" aria-label="完成">' + CHECK_SVG + '</button>' +
                '<div class="ap-row-body"><b class="ap-row-title">' + esc(t.title) + '</b><span class="ap-row-sub">' + (t.priority === 'high' ? '高优先级' : '普通待办') + '</span></div>' +
                '<button type="button" class="ap-more-btn" data-act="toggle-swipe" aria-label="更多操作">⋯</button>' +
              '</div></li>';
          }).join('') + '</ul></div>'
        : '<div class="ap-group"><div class="empty">暂无本地待办</div></div>') + '</section>';
  }

  /* ==========================================================================
     Pages: 5. Courses (Gallery Cards) & 6. Course Detail (Cinematic Header)
     ========================================================================== */
  function courseList(q) {
    q = (q || '').toLowerCase();
    var matched = db.courses.filter(function (c) { return !q || (c.name + ' ' + (c.code || '') + ' ' + (c.instructor || '')).toLowerCase().indexOf(q) > -1; });
    if (!matched.length) return '<div class="ap-group"><div class="empty">暂无本地课程，点击右上角「+ 新建」添加</div></div>';
    var part = partitionCoursesByPrefs(matched);
    var hiddenFold = part.hidden.length
      ? '<details class="ios-fold asg-done-fold" data-act="toggle-hidden-courses"' + (HIDDEN_COURSES_OPEN ? ' open' : '') + '>' +
          '<summary class="ios-fold-sum"><span class="ios-fold-title">已隐藏的本地课程</span><span class="ios-fold-meta">' + part.hidden.length + ' 门' + CHEV_SVG + '</span></summary>' +
          '<div class="ios-fold-body"><ul class="ap-list">' + part.hidden.map(function (hc) {
            return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(hc.name) + '</b></div>' +
              '<button type="button" class="mini is-neutral" data-act="toggle-course-hide" data-id="' + esc(hc.id) + '">恢复</button></li>';
          }).join('') + '</ul></div></details>'
      : '';
    return (part.visible.length ? '<div class="course-gallery is-wide">' + part.visible.map(function (c) { return courseTileCard(c, true); }).join('') + '</div>' : '<div class="ap-group"><div class="empty">本地课程均已隐藏</div></div>') + hiddenFold;
  }
  function pageCourses() {
    var acts = '<button class="mini is-neutral" data-go="grades">成绩与 GPA</button>' +
      (nativeProvider && AUTH.state === 'authenticated' ? '<button class="mini is-neutral" data-act="join-course">课程码加课</button>' : '') +
      '<button class="mini is-solid" data-act="new-course">+ 新建</button>';
    return pageHead('课程', null, acts) +
      '<div class="search-wrap">' + SEARCH_SVG + '<input class="search-input" id="courseSearch" placeholder="搜索课程名称、代号或教师"></div>' +
      '<div id="remoteCoursesWrap">' + (nativeProvider ? remoteCoursesBlock() : '') + '</div>' +
      '<section class="ap-sec">' + secHead('我的课程', db.courses.length ? (db.courses.length + ' 门') : null, '<button class="ap-link-btn" data-go="timetable">课程表</button>') +
        '<div id="courseList">' + courseList('') + '</div></section>';
  }

  /* ==========================================================================
     Pages: 6b. Grades & Interactive GPA What-If Simulator
     ========================================================================== */
  function formatTermAxisLabel(raw) {
    var s = String(raw || '').trim();
    var m = s.match(/^20(\d{2})[-/]20(\d{2})[-/](\d)$/);
    if (m) return m[1] + '-' + m[2] + '·' + m[3];
    return s.length > 9 ? s.slice(0, 9) : s;
  }
  function gpaTrendSvg(terms, scale, target) {
    if (!terms || !terms.length) {
      return '<div class="empty" style="padding:22px 10px">导入或录入至少 1 个学期的成绩后自动绘制绩点走势曲线</div>';
    }
    var maxV = scale === '100' ? 100 : (scale === '5.0' ? 5.0 : 4.0);
    var minV = scale === '100' ? 50 : 0;
    var W = 400, H = 124, padX = 32, padY = 20;
    var pts = terms.map(function (t, i) {
      var x = terms.length === 1 ? W / 2 : (padX + (i / (terms.length - 1)) * (W - padX * 2));
      var norm = clamp((t.gpa - minV) / Math.max(0.1, maxV - minV), 0.05, 1);
      var y = H - padY - norm * (H - padY * 2);
      return { x: x, y: y, term: t.term, val: scale === '100' ? t.gpa.toFixed(1) : t.gpa.toFixed(2) };
    });
    var d = pts.map(function (p, i) { return (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
    var area = pts.length > 1 ? (d + ' L' + pts[pts.length - 1].x.toFixed(1) + ',' + (H - 12) + ' L' + pts[0].x.toFixed(1) + ',' + (H - 12) + ' Z') : '';
    var targetLine = '';
    if (target != null && !isNaN(Number(target)) && Number(target) >= minV && Number(target) <= maxV) {
      var tNorm = clamp((Number(target) - minV) / Math.max(0.1, maxV - minV), 0.05, 1);
      var tY = H - padY - tNorm * (H - padY * 2);
      targetLine = '<line x1="12" y1="' + tY.toFixed(1) + '" x2="' + (W - 12) + '" y2="' + tY.toFixed(1) + '" stroke="var(--green)" stroke-width="1.2" stroke-dasharray="4 4" opacity="0.72"/>';
    }
    return '<svg class="gpa-chart-svg" viewBox="0 0 ' + W + ' ' + H + '">' +
      '<line x1="8" y1="' + (H - 12) + '" x2="' + (W - 8) + '" y2="' + (H - 12) + '" stroke="var(--sep)" stroke-width="1"/>' +
      targetLine +
      (area ? '<path d="' + area + '" fill="var(--brand-soft)" opacity="0.65"/>' : '') +
      (pts.length > 1 ? '<path d="' + d + '" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' : '') +
      pts.map(function (p) {
        return '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="4" fill="var(--aui-surface)" stroke="var(--ink)" stroke-width="2"/>' +
          '<text x="' + p.x.toFixed(1) + '" y="' + (p.y - 10).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="650" fill="var(--ink)" font-family="var(--aui-font-mono)">' + p.val + '</text>' +
          '<text x="' + p.x.toFixed(1) + '" y="' + (H - 1) + '" text-anchor="middle" font-size="10" fill="var(--ink-3)" font-family="var(--aui-font-mono)">' + esc(formatTermAxisLabel(p.term)) + '</text>';
      }).join('') +
    '</svg>';
  }

  function gradeListBodyHtml(gs) {
    var all = gs.items || [];
    if (!all.length) {
      return '<div class="ap-group"><div class="empty">暂无成绩记录 · 可通过「教务导入成绩」一键同步，或点右上角手动录入 / 载入示例体验</div></div>';
    }
    var filtered = filterAndSortGrades(all, GRADE_VIEW);
    var isFiltered = !!(GRADE_VIEW.query || GRADE_VIEW.term !== 'all' || GRADE_VIEW.failOnly);
    var summaryHtml = '';
    if (isFiltered && filtered.length) {
      var fs = calcGpaStats(filtered, [], gs.scale);
      summaryHtml = '<div class="grade-filter-summary"><span>命中 <b>' + filtered.length + '</b> / ' + all.length + ' 门</span>' +
        '<span>均分 <b>' + fs.avgScore.toFixed(2) + '</b> · ' + (gs.scale === '100' ? (fs.totalCredits.toFixed(1) + ' 学分') : ('GPA ' + fs.gpa.toFixed(2))) + '</span></div>';
    }
    if (!filtered.length) {
      return '<div class="ap-group"><div class="empty">没有匹配的课程成绩 · 试试清空搜索词或切换学期筛选</div></div>';
    }
    var gDiffs = readDiffBadges().newGrades || {};
    return summaryHtml + '<div class="ap-group"><ul class="ap-list">' + filtered.map(function (g) {
      var gp = scoreToPoint(g.score, gs.scale);
      var failed = Number(g.score) < 60;
      var gk = normCourseKey(g.name) + '@' + String(g.term || '');
      var gBadge = diffPillHtml(gDiffs[gk], false);
      return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(g.name) + gBadge + '</b>' +
        '<span class="ap-row-sub">' + esc([g.term || '当前学期', g.credits + ' 学分', g.category || ''].filter(Boolean).join(' · ')) + '</span></div>' +
        '<div class="ap-row-actions"><span class="src ' + (failed ? 'is-danger' : 'is-brand') + ' tnum">' + esc(g.score) + ' · ' + (gs.scale === '100' ? (g.credits + 'cr') : (gp.toFixed(1) + ' GPA')) + '</span>' +
        '<button class="mini is-neutral" data-act="del-grade" data-idx="' + g._origIdx + '">删除</button></div></li>';
    }).join('') + '</ul></div>';
  }

  function pageGrades() {
    var gs = readGradesState();
    var stats = calcGpaStats(gs.items, gs.sims, gs.scale);
    var mainVal = gs.scale === '100' ? stats.avgScore.toFixed(2) : stats.gpa.toFixed(3);
    var target = Number(gs.targetGpa || (gs.scale === '5.0' ? 4.2 : gs.scale === '100' ? 90 : 3.8));
    var curMetric = gs.scale === '100' ? stats.avgScore : stats.gpa;
    var delta = curMetric - target;
    var targetTag = stats.count
      ? (delta >= 0 ? ('已超越目标 +' + delta.toFixed(2)) : ('距目标 ' + target.toFixed(2) + ' 差 ' + Math.abs(delta).toFixed(2)))
      : '设定保研或奖学金目标线';

    var scaleSeg = '<div class="ap-seg"><div class="ap-seg-thumb"></div>' +
      [['4.0', '4.0 标准制'], ['5.0', '5.0 绩点制'], ['100', '百分加权']].map(function (s) {
        return '<button class="ap-seg-btn" data-act="gpa-scale" data-scale="' + s[0] + '" aria-pressed="' + (gs.scale === s[0]) + '">' + s[1] + '</button>';
      }).join('') + '</div>';

    var hero = '<div class="gpa-summary-grid">' +
      '<div class="gpa-monolith">' +
        '<div><span class="spot-kicker"><span class="spot-beacon" style="background:' + (delta >= 0 && stats.count ? 'var(--green)' : 'var(--ink-3)') + '"></span><span>学业绩点 · ' + esc(gs.scale) + ' 制</span></span>' +
          '<div class="gpa-big-num" id="gpaBigNum" style="margin-top:10px">' + mainVal + '</div>' +
          '<p class="spot-meta" id="gpaTargetDelta" style="margin-top:6px">' + esc(targetTag) + '</p></div>' +
        '<div class="gpa-sub-metrics">' +
          '<div><span>加权均分</span><b id="gpaAvgScore">' + stats.avgScore.toFixed(2) + '</b></div>' +
          '<div><span>已计学分</span><b id="gpaTotCred">' + stats.totalCredits.toFixed(1) + '</b></div>' +
          '<div><span>课程数</span><b>' + stats.count + '</b></div>' +
        '</div>' +
      '</div>' +
      '<div class="gpa-chart-card">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
          '<span class="sec-tag">学期绩点走势</span>' +
          '<button class="ap-link-btn" style="font-size:12px" data-act="gpa-set-target">目标线 ' + target.toFixed(2) + ' ✎</button>' +
        '</div>' +
        gpaTrendSvg(stats.terms, gs.scale, target) +
      '</div>' +
    '</div>';

    var simRows = (gs.sims || []).length
      ? '<div class="ap-group">' + gs.sims.map(function (s, idx) {
          return '<div class="sim-slider-row">' +
            '<div class="ap-row-body"><b class="ap-row-title">' + esc(s.name) + '</b><span class="ap-row-sub">' + esc(s.credits) + ' 学分 · 模拟课程</span></div>' +
            '<input type="range" class="sim-range" min="50" max="100" step="1" value="' + esc(s.score) + '" data-sim-idx="' + idx + '">' +
            '<span class="sim-score-val" id="simVal-' + idx + '">' + esc(s.score) + '</span>' +
            '<button class="mini is-neutral" data-act="del-sim-course" data-idx="' + idx + '">×</button>' +
          '</div>';
        }).join('') + '</div>'
      : '<div class="ap-group"><div class="empty">点击「+ 添加推演课程」，拖动预估分数滑块实时测算对总 GPA 的影响</div></div>';

    var gradeTerms = [];
    var hasFail = false;
    (gs.items || []).forEach(function (g) {
      var tm = String(g.term || '未分学期');
      if (gradeTerms.indexOf(tm) < 0) gradeTerms.push(tm);
      if (Number(g.score) < 60) hasFail = true;
    });
    gradeTerms.sort().reverse();

    var gradeControls = (gs.items || []).length
      ? '<div class="grade-toolbar">' +
          '<div class="search-wrap" style="margin-bottom:8px">' + SEARCH_SVG +
            '<input class="search-input" id="gradeSearch" value="' + esc(GRADE_VIEW.query || '') + '" placeholder="搜索课程名、学期、课程性质或分数…">' +
          '</div>' +
          '<div class="ios-tool-strip" style="margin-bottom:8px">' +
            [['term-desc', '按学期'], ['score-desc', '分数高→低'], ['score-asc', '分数低→高'], ['credit-desc', '学分高→低'], ['name-asc', '名称 A-Z']].map(function (o) {
              return '<button type="button" class="mini' + (GRADE_VIEW.sort === o[0] ? ' is-solid' : ' is-neutral') + '" data-act="grade-sort" data-sort="' + o[0] + '">' + o[1] + '</button>';
            }).join('') +
          '</div>' +
          ((gradeTerms.length > 1 || hasFail)
            ? '<div class="chips is-scroll" style="margin-bottom:10px">' +
                '<button type="button" class="chip" data-act="grade-term" data-term="all" aria-pressed="' + (GRADE_VIEW.term === 'all' && !GRADE_VIEW.failOnly) + '">全部学期</button>' +
                (hasFail ? '<button type="button" class="chip danger" data-act="grade-fail-toggle" aria-pressed="' + GRADE_VIEW.failOnly + '">仅看未通过</button>' : '') +
                gradeTerms.map(function (tm) {
                  return '<button type="button" class="chip" data-act="grade-term" data-term="' + esc(tm) + '" aria-pressed="' + (GRADE_VIEW.term === tm) + '">' + esc(tm) + '</button>';
                }).join('') +
              '</div>'
            : '') +
        '</div>'
      : '';

    var acts = '<button class="mini is-neutral" data-act="gpa-seed-demo">载入示例</button>' +
      '<button class="mini is-neutral" data-act="new-sim-course">+ 推演课程</button>' +
      '<button class="mini is-neutral" data-act="new-grade">+ 录入成绩</button>' +
      '<button class="mini is-solid" data-act="eams-import">教务导入</button>';

    var credProg = calcCreditProgress(gs.items || [], gs.creditTargets);
    var creditSection = '<section class="ap-sec">' +
      secHead('毕业学分进度', credProg.pct + '%', '<button class="ap-link-btn" data-act="gpa-edit-targets">编辑学分要求 ✎</button>') +
      '<div class="credit-prog-card">' +
        '<div class="credit-overall"><b>' + credProg.totalEarned.toFixed(1) + ' / ' + credProg.totalTarget.toFixed(1) + ' 学分</b><span>还差 ' + Math.max(0, credProg.totalTarget - credProg.totalEarned).toFixed(1) + ' 学分</span></div>' +
        credProg.buckets.map(function (b) {
          var p = clamp(Math.round((b.earned / Math.max(1, b.target)) * 100), 0, 100);
          return '<div class="credit-bar-row">' +
            '<div class="credit-bar-head"><span>' + esc(b.label) + '</span><em>' + b.earned.toFixed(1) + ' / ' + b.target.toFixed(1) + ' (' + p + '%)</em></div>' +
            '<div class="credit-bar-track"><div class="credit-bar-fill' + (p >= 100 ? ' is-met' : '') + '" style="width:' + p + '%"></div></div>' +
          '</div>';
        }).join('') +
        (credProg.retakes.length
          ? '<div class="credit-retake-box">未通过待重修/补考（' + credProg.retakes.length + ' 门）：' +
              credProg.retakes.map(function (r) { return esc(r.name + ' (' + r.score + '分)'); }).join('、') + '</div>'
          : '') +
      '</div></section>';

    return pageHead('成绩与 GPA', null, acts) +
      scaleSeg + hero +
      creditSection +
      '<section class="ap-sec">' + secHead('保研 / 绩点实时推演', null, '<button class="ap-link-btn" data-act="new-sim-course">+ 添加模拟课程</button>') + simRows + '</section>' +
      '<section class="ap-sec">' + secHead('全部成绩单', gs.items.length ? (gs.items.length + ' 门') : null) + gradeControls + '<div id="gradeListBox">' + gradeListBodyHtml(gs) + '</div></section>';
  }

  function pageSprint() {
    var plan = buildExamSprintPlan();
    var acts = '<button class="mini is-neutral" data-act="new-exam">+ 添加考试</button>' +
      '<button class="mini is-solid" data-act="eams-import">教务同步</button>';
    if (!plan.subjects.length) {
      return pageHead('期末冲刺', '按考试倒计时 × 学分权重自动排期', acts) +
        '<section class="ap-sec"><div class="ap-group"><div class="empty">暂无待考科目 · 导入教务考试或手动添加考试后，系统将自动聚合课件阅读进度、闪卡掌握率与考点清单生成冲刺看板。</div></div></section>';
    }
    var focus = plan.focus;
    var focusCard = '<div class="sprint-focus-card">' +
      '<span class="spot-kicker"><span class="spot-beacon" style="background:' + (focus.daysLeft <= 3 ? 'var(--danger)' : 'var(--aui-primary)') + '"></span><span>今日最高优先级复习</span></span>' +
      '<h2 class="sprint-focus-title">' + esc(focus.exam.course) + '</h2>' +
      '<p class="sprint-focus-meta">' + (focus.daysLeft === 0 ? '今天开考' : ('距考试 ' + focus.daysLeft + ' 天')) + ' · ' + esc(focus.credits.toFixed(1)) + ' 学分 · 当前准备度 ' + focus.readinessPct + '%</p>' +
      '<div class="sprint-focus-acts">' +
        '<button type="button" class="mini is-solid" data-act="sprint-add-check" data-key="' + esc(focus.key) + '" data-course="' + esc(focus.exam.course) + '">+ 加考点清单</button>' +
        '<button type="button" class="mini is-neutral" data-act="open-flashcards">刷复习闪卡</button>' +
        '<button type="button" class="mini is-neutral" data-go="notes">看课堂随记</button>' +
      '</div></div>';

    var cardsHtml = plan.subjects.map(function (s) {
      var checkListHtml = s.checks.length
        ? '<div class="sprint-checks">' + s.checks.map(function (ck, ci) {
            return '<div class="sprint-check-item' + (ck.done ? ' is-done' : '') + '">' +
              '<button type="button" class="check" data-act="sprint-toggle-check" data-key="' + esc(s.key) + '" data-idx="' + ci + '" data-checked="' + !!ck.done + '" aria-label="完成考点">' + CHECK_SVG + '</button>' +
              '<span>' + esc(ck.text) + '</span>' +
              '<button type="button" class="ap-inline-link is-danger" data-act="sprint-del-check" data-key="' + esc(s.key) + '" data-idx="' + ci + '">×</button>' +
            '</div>';
          }).join('') + '</div>'
        : '';
      return '<div class="sprint-card">' +
        '<div class="sprint-card-hd">' +
          '<div><b>' + esc(s.exam.course) + '</b><span>' + esc([s.exam.date, s.exam.time, s.exam.room].filter(Boolean).join(' · ') || '考场待定') + '</span></div>' +
          '<span class="src ' + (s.daysLeft <= 3 ? 'is-danger' : 'is-brand') + '">' + (s.daysLeft === 0 ? '今天' : (s.daysLeft + ' 天后')) + '</span>' +
        '</div>' +
        '<div class="credit-bar-row">' +
          '<div class="credit-bar-head"><span>综合复习准备度</span><em>' + s.readinessPct + '%</em></div>' +
          '<div class="credit-bar-track"><div class="credit-bar-fill' + (s.readinessPct >= 80 ? ' is-met' : '') + '" style="width:' + s.readinessPct + '%"></div></div>' +
        '</div>' +
        '<div class="sprint-metrics">' +
          '<span>课件阅读 ' + s.cwPct + '%</span>' +
          '<span>闪卡掌握 ' + (s.fcTotal ? (s.fcMastered + '/' + s.fcTotal) : '0') + '</span>' +
          '<span>随记 ' + s.noteCount + ' 篇</span>' +
          '<span>' + s.credits.toFixed(1) + ' 学分</span>' +
        '</div>' +
        checkListHtml +
        '<div class="sprint-card-foot">' +
          '<button type="button" class="ap-link-btn" style="font-size:12.5px" data-act="sprint-add-check" data-key="' + esc(s.key) + '" data-course="' + esc(s.exam.course) + '">+ 添加章节考点</button>' +
          '<button type="button" class="ap-link-btn" style="font-size:12.5px;font-weight:650" data-act="open-exam-desk" data-course="' + esc(s.exam.course) + '">进入复习台 →</button>' +
        '</div></div>';
    }).join('');

    return pageHead('期末冲刺', '共 ' + plan.subjects.length + ' 门待考 · 平均准备度 ' + plan.avgReadiness + '%', acts) +
      focusCard +
      '<section class="ap-sec">' + secHead('各科冲刺清单', '按学分与紧迫度排序') + '<div class="sprint-list">' + cardsHtml + '</div></section>';
  }

  var EXAM_DESK_COURSE = '';

  function openExamDesk(courseName) {
    EXAM_DESK_COURSE = String(courseName || '').trim();
    navigate('exam_desk', 'push');
  }

  function pageExamDesk() {
    var cname = EXAM_DESK_COURSE || '';
    var key = normCourseKey(cname);
    var exams = sortedExams();
    var ex = exams.find(function (e) { return normCourseKey(e.course) === key; }) || exams[0] || null;
    if (!cname && ex) { cname = ex.course || '科目复习'; key = normCourseKey(cname); }
    var matchedCourse = matchCourseByName(cname);
    var cd = ex ? (examCountdown(ex) || '') : '';
    var cleanVenue = ex && ex.room ? ex.room.replace(/[-_]?[（(]?(本科|研究生|多媒体)[）)]?/g, '').trim() : '';

    var heroHtml = '<div class="exam-desk-hero">' +
      '<div class="ctx-hero-kicker"><span class="ctx-dot" style="background:var(--danger)"></span><span>单科无干扰复习台' + (cd ? (' · ' + esc(cd)) : '') + '</span></div>' +
      '<h2>' + esc(cname || '单科复习台') + '</h2>' +
      (ex
        ? '<p class="ctx-hero-sub" style="margin-bottom:8px">' + esc([ex.date || '日期待定', ex.time || '时间待定', ex.type || ''].filter(Boolean).join(' · ')) + '</p>' +
          '<div class="exam-desk-meta">' +
            (cleanVenue ? '<button type="button" class="copy-room-chip" data-act="copy-code" data-code="' + esc(cleanVenue) + '">考场 ' + esc(cleanVenue) + ' · 点此复制</button>' : '') +
            (ex.seat ? '<span class="src is-danger">座号 ' + esc(ex.seat) + '</span>' : '') +
          '</div>'
        : '<p class="ctx-hero-sub">已按本学科自动聚合课件、错题随记与复习闪卡</p>') +
      '<div class="ctx-hero-actions" style="margin-top:12px">' +
        (matchedCourse ? '<button type="button" class="mini is-solid" data-act="open-course" data-id="' + esc(matchedCourse.id) + '">打开畅课课件</button>' : '') +
        '<button type="button" class="mini is-neutral" data-act="tt-deep-note" data-name="' + esc(cname) + '">+ 记本学科考点</button>' +
      '</div></div>';

    // 1. Offline courseware + Reader progress for this subject
    var rMap = readReaderProgressMap();
    var offList = readOfflineCoursewareList().filter(function (f) {
      if (!f) return false;
      if (matchedCourse && String(f.courseId) === String(matchedCourse.id)) return true;
      return key && (normCourseKey(f.courseName || '').indexOf(key) >= 0 || normCourseKey(f.name || '').indexOf(key) >= 0);
    });
    var readerEntries = Object.keys(rMap).map(function (rk) { return Object.assign({ _key: rk }, rMap[rk]); }).filter(function (re) {
      if (!re) return false;
      if (matchedCourse && String(re.courseId) === String(matchedCourse.id)) return true;
      return key && (normCourseKey(re.courseName || '').indexOf(key) >= 0 || normCourseKey(re.name || '').indexOf(key) >= 0);
    }).sort(function (a, b) { return Number(b.updatedAt || 0) - Number(a.updatedAt || 0); }).slice(0, 4);

    var cwRows = offList.slice(0, 6).map(function (f) {
      var prog = rMap[f.key];
      var sub = [fmtBytes(f.size || 0), prog && prog.total ? ('读到第 ' + prog.page + '/' + prog.total + ' 页') : '已离线缓存'].join(' · ');
      return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(f.name) + '</b><span class="ap-row-sub">' + esc(sub) + '</span></div>' +
        '<button type="button" class="mini is-solid" data-act="open-offline-cw" data-path="' + esc(f.localPath) + '" data-name="' + esc(f.name) + '" data-key="' + esc(f.key || '') + '" data-cid="' + esc(f.courseId || '') + '" data-cname="' + esc(f.courseName || cname) + '">继续读</button></li>';
    }).join('');
    if (!cwRows && readerEntries.length) {
      cwRows = readerEntries.map(function (re) {
        return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(re.name || '课件') + '</b>' +
          '<span class="ap-row-sub">上次读至第 ' + (re.page || 1) + ' / ' + (re.total || '?') + ' 页</span></div>' +
          (matchedCourse ? '<button type="button" class="mini is-neutral" data-act="open-course" data-id="' + esc(matchedCourse.id) + '">去打开</button>' : '') + '</li>';
      }).join('');
    }
    var cwSec = '<section class="ap-sec">' + secHead('本学科课件与续读', (offList.length || readerEntries.length) ? ((offList.length || readerEntries.length) + ' 份') : null) +
      '<div class="ap-group">' + (cwRows ? '<ul class="ap-list">' + cwRows + '</ul>' : '<div class="empty">暂无本学科离线课件 · 点上方「打开畅课课件」缓存后离线速览</div>') + '</div></section>';

    // 2. Subject Notes (#考点 / #错题)
    var subNotes = (db.notes || []).filter(function (n) {
      if (!n) return false;
      if (matchedCourse && String(n.courseId) === String(matchedCourse.id)) return true;
      var hay = normCourseKey((n.title || '') + ' ' + (n.body || ''));
      return key && hay.indexOf(key) >= 0;
    });
    var notesSec = '<section class="ap-sec">' + secHead('考点与错题随记', subNotes.length ? (subNotes.length + ' 篇') : null,
      '<button type="button" class="ap-link-btn" data-act="tt-deep-note" data-name="' + esc(cname) + '">+ 新建</button>') +
      '<div class="ap-group">' +
        (subNotes.length
          ? '<ul class="ap-list">' + subNotes.slice(0, 8).map(function (n) {
              return '<li class="ap-row is-interactive" data-act="edit-note" data-id="' + esc(n.id) + '">' +
                '<div class="ap-row-body"><b class="ap-row-title">' + esc(n.title || '随记') + '</b>' +
                '<span class="ap-row-sub">' + esc(String(n.body || '').replace(/\s+/g, ' ').slice(0, 64)) + '</span></div>' + CHEV_SVG + '</li>';
            }).join('') + '</ul>'
          : '<div class="empty">还没有本学科考点随记 · 点击右上角记一条 #考点 或拍板书</div>') +
      '</div></section>';

    // 3. Subject Flashcards (SM-2)
    var subCards = readFlashcards().filter(function (fc) {
      if (!fc) return false;
      return key && (normCourseKey(fc.course || '').indexOf(key) >= 0 || normCourseKey((fc.q || '') + ' ' + (fc.a || '')).indexOf(key) >= 0);
    });
    var fcSec = '<section class="ap-sec">' + secHead('本学科闪卡（SM-2）', subCards.length ? (subCards.length + ' 张') : null,
      '<button type="button" class="ap-link-btn" data-act="open-flashcards">开始刷卡 →</button>') +
      '<div class="ap-group">' +
        (subCards.length
          ? '<ul class="ap-list">' + subCards.slice(0, 6).map(function (fc) {
              return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(fc.q || '') + '</b>' +
                '<span class="ap-row-sub">' + esc(fc.a || '') + '</span></div></li>';
            }).join('') + '</ul>'
          : '<div class="empty">暂无本学科闪卡 · 可从随记一键生成 SM-2 记忆卡片</div>') +
      '</div></section>';

    return pageHead('单科复习台', cname || null, '<button type="button" class="mini is-neutral" data-go="sprint">全部冲刺</button>') +
      heroHtml + cwSec + notesSec + fcSec;
  }

  function pageFreeRooms() {
    var st = readFreeRoomsState();
    var all = st.rooms || [];
    var buildings = [];
    all.forEach(function (r) { if (r.building && buildings.indexOf(r.building) < 0) buildings.push(r.building); });
    var filtered = all.filter(function (r) {
      if (FREE_ROOMS.building !== 'all' && r.building !== FREE_ROOMS.building) return false;
      if (FREE_ROOMS.minSeats > 0 && Number(r.seats || 0) < FREE_ROOMS.minSeats) return false;
      return true;
    });
    var acts = '<button class="mini is-neutral" data-act="freerooms-demo">示例楼栋</button>' +
      '<button class="mini is-solid" data-act="eams-freerooms">教务快查</button>';
    var bChips = buildings.length
      ? '<div class="chips is-scroll">' +
          '<button class="chip" data-act="freerooms-building" data-b="all" aria-pressed="' + (FREE_ROOMS.building === 'all') + '">全部教学楼 (' + all.length + ')</button>' +
          buildings.map(function (b) {
            return '<button class="chip" data-act="freerooms-building" data-b="' + esc(b) + '" aria-pressed="' + (FREE_ROOMS.building === b) + '">' + esc(b) + '</button>';
          }).join('') +
        '</div>'
      : '';
    var seatBar = '<div class="ios-tool-strip">' +
      [[0, '不限容量'], [40, '40座+'], [80, '80座+'], [120, '大教室 120+']].map(function (o) {
        return '<button class="mini' + (FREE_ROOMS.minSeats === o[0] ? ' is-solid' : ' is-neutral') + '" data-act="freerooms-seats" data-seats="' + o[0] + '">' + o[1] + '</button>';
      }).join('') +
    '</div>';
    var body = filtered.length
      ? '<div class="ap-group"><ul class="ap-list">' + filtered.map(function (r) {
          return '<li class="ap-row">' +
            '<div class="ap-row-body"><b class="ap-row-title">' + esc(r.room) + '</b>' +
              '<div class="room-meta">' +
                '<span class="room-tag">' + esc(r.building || '教学楼') + '</span>' +
                (r.seats ? '<span class="room-tag">' + esc(r.seats) + ' 座</span>' : '') +
                (r.type ? '<span class="room-tag">' + esc(r.type) + '</span>' : '') +
              '</div></div>' +
            '<span class="src is-green">' + esc(r.slot || '空闲') + '</span>' +
          '</li>';
        }).join('') + '</ul></div>'
      : '<div class="ap-group"><div class="empty">暂无空闲教室数据 · 点右上角「教务快查」复用教务登录态直接拉取，或点「示例楼栋」体验筛选。</div></div>';
    var sub = st.fetchedAt ? ('更新于 ' + fmt(st.fetchedAt) + ' · 共 ' + filtered.length + ' 间空闲') : '复用教务 EAMS 会话快查自习空教室';
    return pageHead('空教室', sub, acts) + bChips + seatBar + '<section class="ap-sec">' + body + '</section>';
  }

  function pageCourseDetail() {
    var course = remoteCourse(COURSE.id), idx = courseColorIdx(course.name);
    var subMeta = [course.code, course.term, course.instructor].filter(Boolean).join(' · ') || '课程学习空间';
    var pinned = isCoursePinned(COURSE.id), hidden = isCourseHidden(COURSE.id);
    var banner = '<div class="course-detail-hero">' +
      '<div class="cd-top">' +
        '<span class="cd-code"><span class="mono-swatch" style="background:var(--cc-' + idx + '-bar)"></span>' + esc(course.code || '课程') + '</span>' +
        '<div class="cd-top-acts">' +
          '<button type="button" class="cd-pin-btn" data-act="toggle-course-pin" data-id="' + esc(COURSE.id) + '" aria-pressed="' + pinned + '">' + (pinned ? '已置顶' : '置顶') + '</button>' +
          '<button type="button" class="cd-pin-btn" data-act="toggle-course-hide" data-id="' + esc(COURSE.id) + '" aria-pressed="' + hidden + '">' + (hidden ? '已隐藏' : '隐藏') + '</button>' +
          '<button class="cd-back" data-act="course-back">← 返回课程</button>' +
        '</div>' +
      '</div>' +
      '<h1>' + esc(course.name) + '</h1>' +
      '<p>' + esc(subMeta) + '</p>' +
    '</div>' +
    (COURSE.stale ? '<div class="swr-banner"><span><i class="swr-dot"></i>离线缓存视图' + (COURSE.cachedAt ? (' · ' + fmt(new Date(COURSE.cachedAt).toISOString())) : '') + ' · 正在后台更新</span><button type="button" class="ap-link-btn" style="font-size:12.5px" data-act="course-reload">刷新</button></div>' : '');

    var tabs = '<div class="ap-tabs-wrap"><div class="ap-pill-tabs" role="tablist">' + COURSE_TABS.map(function (t) {
      var active = COURSE.tab === t[0];
      return '<button class="ap-pill-tab" role="tab" data-act="course-tab" data-tab="' + t[0] + '"' +
        (active ? ' aria-current="true" aria-selected="true" aria-pressed="true"' : ' aria-selected="false" aria-pressed="false"') + '>' + t[1] + '</button>';
    }).join('') + '<span class="ap-tab-line" aria-hidden="true"></span></div></div>';

    var officialBase = normalizeEntry((db.settings && db.settings.ssoUrl) || '').base;
    var officialLiveRoomUrl = officialBase ? (officialBase + '/course/' + encodeURIComponent(COURSE.id) + '/ng#/course-live') : '';
    var officialExamsUrl = officialBase ? (officialBase + '/course/' + encodeURIComponent(COURSE.id) + '/ng#/exams') : '';
    var liveHubBar = (COURSE.tab === 'live' && AUTH.state === 'authenticated' && officialLiveRoomUrl)
      ? '<div class="panel" style="margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:12px">' +
          '<div class="ap-row-body"><b class="ap-row-title">畅课官方直播与教室直录播</b><span class="ap-row-sub">支持双画面（教师 + PPT）、录播回放、全屏横屏与互动聊天</span></div>' +
          '<button class="mini is-solid" data-act="open-live" data-url="' + esc(officialLiveRoomUrl) + '" data-course-id="' + esc(COURSE.id) + '" data-title="' + esc((course.name || '课程') + ' · 官方直播间') + '">进入直播间</button>' +
        '</div>'
      : '';
    var examHubBar = (COURSE.tab === 'exams' && AUTH.state === 'authenticated' && officialExamsUrl)
      ? '<div class="panel" style="margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;gap:12px">' +
          '<div class="ap-row-body"><b class="ap-row-title">在线测验、问卷与作业互评</b><span class="ap-row-sub">复用畅课登录态免密直达，直接作答随堂小测与考试</span></div>' +
          '<button class="mini is-solid" data-act="open-tc-activity" data-url="' + esc(officialExamsUrl) + '" data-title="' + esc((course.name || '课程') + ' · 在线测验') + '">打开测验</button>' +
        '</div>'
      : '';
    var cwOfflineBar = '';
    if (COURSE.tab === 'courseware' && COURSE.data && COURSE.data.length) {
      var cachedCnt = COURSE.data.filter(function (f) { return f && findOfflineCourseware(f.id); }).length;
      var batchActive = OFFLINE_BATCH.active && String(OFFLINE_BATCH.courseId) === String(COURSE.id);
      var pctBatch = batchActive && OFFLINE_BATCH.total > 0 ? Math.round((OFFLINE_BATCH.done / OFFLINE_BATCH.total) * 100) : Math.round((cachedCnt / COURSE.data.length) * 100);
      cwOfflineBar = '<div class="cw-offline-bar">' +
        '<div class="cw-offline-top">' +
          '<div><b>课件离线缓存</b><span>已离线 ' + cachedCnt + ' / ' + COURSE.data.length + ' 个课件 · 图书馆断网也能秒开</span></div>' +
          '<button class="mini ' + (cachedCnt === COURSE.data.length ? 'is-neutral' : 'is-solid') + '" data-act="cache-course-all"' + (batchActive ? ' disabled' : '') + '>' +
            (batchActive ? ('缓存中 ' + OFFLINE_BATCH.done + '/' + OFFLINE_BATCH.total) : (cachedCnt === COURSE.data.length ? '已全部离线' : '缓存本课全部')) +
          '</button>' +
        '</div>' +
        '<div class="cw-progress-track"><div class="cw-progress-fill" style="width:' + pctBatch + '%"></div></div>' +
      '</div>';
    }

    var body;
    if (AUTH.state !== 'authenticated') {
      body = '<div class="inline-retry" role="alert">未登录：登录后显示课程实时内容</div>';
    } else if (COURSE.loading) {
      body = skeletonListHtml(5, COURSE.tab === 'courseware');
    } else if (COURSE.error && COURSE.tab !== 'live' && COURSE.tab !== 'exams') {
      body = errorCardHtml(COURSE.error, 'course-reload', '加载失败');
    } else if (!COURSE.data || !COURSE.data.length) {
      body = COURSE.tab === 'live'
        ? '<div class="ap-group"><div class="empty">接口未返回独立直播条目 · 可直接点上方「进入直播间」打开畅课官方教室直播/回放页</div></div>'
        : (COURSE.tab === 'exams'
          ? '<div class="ap-group"><div class="empty">接口未返回独立测验条目 · 可点上方「打开测验」进入畅课官方在线测试页</div></div>'
          : '<div class="ap-group"><div class="empty">当前分类下暂无内容</div></div>');
    } else {
      body = '<div class="ap-group"><ul class="ap-list">' + COURSE.data.map(function (raw) {
        var r = courseRow(COURSE.tab, raw); if (!r) return '';
        var sizeStr = raw && raw.size ? fmtBytes(raw.size) : '';
        var meta = esc([raw && raw.chapter || '', sizeStr, r.type || '', r.endAt ? fmt(r.endAt) : '', r.status || ''].filter(Boolean).join(' · '));
        var lead = '', actBtn = '';
        var liveUrl = extractLiveStreamUrl(raw);
        var isLiveOrVideo = COURSE.tab === 'live' || /live|video|lesson|meeting|classin|zoom|webex|dingtalk|lark|lecture|replay/.test(r.type || '');
        var isQuizLike = COURSE.tab === 'exams' || /exam|test|quiz|questionnaire|vote|survey|peer|mutual|interaction|classroom/.test(r.type || '');
        if (COURSE.tab === 'scores') {
          var numScore = parseFloat(String(r.meta || '').replace(/[^\d.]/g, ''));
          var barHtml = (!isNaN(numScore) && numScore >= 0 && numScore <= 100)
            ? '<div class="score-bar-track"><div class="score-bar-fill" style="width:' + clamp(numScore, 0, 100) + '%"></div></div>'
            : '';
          actBtn = '<div class="ap-row-actions">' + barHtml + '<span class="src is-brand tnum">' + esc(r.meta || '—') + '</span></div>';
        } else if (COURSE.tab === 'homework' && r.id) {
          var hwUpCount = (raw && Array.isArray(raw.uploads) && raw.uploads.length) || (raw && raw.data && Array.isArray(raw.data.uploads) && raw.data.uploads.length) || 0;
          if (hwUpCount > 0) meta = [meta, '含 ' + hwUpCount + ' 个附件'].filter(Boolean).join(' · ');
          actBtn = '<button class="mini is-solid" data-act="submit-homework" data-id="' + esc(r.id) + '" data-title="' + esc(r.title) + '">详情 / 批改</button>';
        } else if (COURSE.tab === 'courseware' && r.id) {
          var fi = fileExtInfo(r.title, false);
          var offEntry = findOfflineCourseware(r.id);
          var rp = findReaderProgress(COURSE.id, r.id, r.title);
          lead = '<span class="ap-file-badge ' + fi.cls + '">' + esc(fi.label) + '</span>';
          if (offEntry) meta = [meta, '已离线'].filter(Boolean).join(' · ');
          if (rp && rp.total > 0) {
            var bmStr = (rp.bookmarks && rp.bookmarks.length) ? (' · ★' + rp.bookmarks.length) : '';
            meta = [meta, (rp.page >= rp.total ? '已读完' : ('读至 ' + rp.page + '/' + rp.total + ' 页')) + bmStr].filter(Boolean).join(' · ');
          }
          actBtn = '<div class="ap-row-actions">' +
            (offEntry
              ? '<button class="mini is-solid" data-act="open-offline-cw" data-path="' + esc(offEntry.localPath) + '" data-name="' + esc(r.title) + '" data-key="' + esc(offEntry.key || (COURSE.id + ':' + r.id)) + '" data-course-id="' + esc(COURSE.id) + '" data-course-name="' + esc(course.name || '') + '">离线打开</button>'
              : '<button class="mini" data-act="preview-upload" data-id="' + esc(r.id) + '" data-ref="' + esc((raw && raw.refId) || r.id) + '" data-name="' + esc(r.title) + '" data-course-id="' + esc(COURSE.id) + '" data-course-name="' + esc(course.name || '') + '">预览</button>' +
                '<button class="mini is-neutral" data-act="cache-one-cw" data-id="' + esc(r.id) + '" data-ref="' + esc((raw && raw.refId) || r.id) + '" data-name="' + esc(r.title) + '" data-size="' + Number((raw && raw.size) || 0) + '">缓存</button>') +
            '<button class="mini is-neutral" data-act="download-upload" data-id="' + esc(r.id) + '" data-ref="' + esc((raw && raw.refId) || r.id) + '" data-name="' + esc(r.title) + '">下载</button></div>';
        } else if (isLiveOrVideo && (liveUrl || r.id)) {
          actBtn = '<button class="mini is-solid" data-act="open-live" data-url="' + esc(liveUrl) + '" data-id="' + esc(r.id || '') + '" data-course-id="' + esc(COURSE.id) + '" data-title="' + esc(r.title) + '">观看直播</button>';
        } else if (isQuizLike && r.id) {
          var qLbl = /questionnaire|vote|survey/.test(r.type || '') ? '填写问卷' : (/peer|mutual/.test(r.type || '') ? '参与互评' : '进入测验');
          actBtn = '<button class="mini is-solid" data-act="open-tc-activity" data-id="' + esc(r.id) + '" data-course-id="' + esc(COURSE.id) + '" data-title="' + esc(r.title) + '">' + qLbl + '</button>';
        } else if (COURSE.tab === 'forum' && r.id) actBtn = '<button class="mini" data-act="open-forum-cat" data-id="' + esc(r.id) + '" data-title="' + esc(r.title) + '">进入</button>';
        else if (COURSE.tab === 'bulletins' && r.id) actBtn = '<button class="mini" data-act="open-bulletin" data-id="' + esc(r.id) + '" data-title="' + esc(r.title) + '">查看</button>';
        else if (COURSE.tab === 'activities' && r.id && officialBase) {
          actBtn = '<button class="mini is-neutral" data-act="open-tc-activity" data-id="' + esc(r.id) + '" data-course-id="' + esc(COURSE.id) + '" data-title="' + esc(r.title) + '">打开</button>';
        }
        return '<li class="ap-row' + (lead ? ' has-leading' : '') + '">' + lead +
          '<div class="ap-row-body"><b class="ap-row-title">' + esc(r.title) + '</b>' + (meta ? '<span class="ap-row-sub">' + meta + '</span>' : '') + '</div>' + actBtn + '</li>';
      }).join('') + '</ul></div>';
    }

    var debug = '<div style="margin-top:22px;padding:0 4px">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
        '<span class="note-line" style="margin:0;color:var(--ink-3)">调试 · 接口 ' + esc(COURSE.path || '-') + '</span>' +
        '<button class="ap-link-btn" style="font-size:12.5px" data-act="course-raw">' + (COURSE.raw ? '收起原始响应' : '查看原始响应') + '</button>' +
      '</div>' +
      (COURSE.raw ? '<pre class="debug-pre">' + esc(JSON.stringify(COURSE.payload || COURSE.data || null, null, 2)) + '</pre>' : '') +
    '</div>';

    return banner + tabs + '<section class="ap-sec">' + liveHubBar + examHubBar + cwOfflineBar + body + '</section>' + debug;
  }

  /* ==========================================================================
     Pages: 7. Resources, 8. Notifications, 9. Notes, 10. QR, 11. Radar, 12. Settings
     ========================================================================== */
  function pageResources() {
    var offlineList = readOfflineCoursewareList();
    var acts = RES.tab === 'offline'
      ? (offlineList.length ? '<button class="mini danger" data-act="clear-offline-cw">清空离线缓存</button>' : '')
      : (AUTH.state === 'authenticated' ? '<button class="mini is-neutral" data-act="res-refresh">刷新</button><button class="mini is-solid" data-act="res-upload">+ 上传</button>' : '');
    var seg = '<div class="ap-seg"><div class="ap-seg-thumb"></div>' +
      '<button class="ap-seg-btn" data-act="res-tab" data-tab="mine" aria-pressed="' + (RES.tab === 'mine') + '">我的云盘</button>' +
      '<button class="ap-seg-btn" data-act="res-tab" data-tab="shared" aria-pressed="' + (RES.tab === 'shared') + '">共享推荐</button>' +
      '<button class="ap-seg-btn" data-act="res-tab" data-tab="offline" aria-pressed="' + (RES.tab === 'offline') + '">离线缓存' + (offlineList.length ? (' ' + offlineList.length) : '') + '</button></div>';
    var navBack = (RES.tab === 'mine' && RES.stack.length)
      ? '<div class="banner"><span>当前目录：' + esc(RES.stack[RES.stack.length - 1].name) + '</span><button class="mini is-neutral" data-act="res-up">← 返回上一级</button></div>' : '';
    var body;
    if (RES.tab === 'offline') {
      var totalSize = offlineList.reduce(function (s, x) { return s + Number(x.size || 0); }, 0);
      if (!offlineList.length) {
        body = '<div class="ap-group"><div class="empty">暂无离线课件 · 进入任意课程的「课件」标签点「缓存本课全部」即可离线复习</div></div>';
      } else {
        body = '<div class="banner"><span>共 ' + offlineList.length + ' 个离线课件' + (totalSize ? (' · 占用 ' + fmtBytes(totalSize)) : '') + '</span></div>' +
          '<div class="ap-group"><ul class="ap-list">' + offlineList.map(function (item) {
            var fi = fileExtInfo(item.name, false);
            var rp = findReaderProgress(item.courseId, item.uploadId, item.name);
            var rpTxt = (rp && rp.total > 0) ? (rp.page >= rp.total ? '已读完' : ('读至 ' + rp.page + '/' + rp.total + ' 页')) : '';
            var meta = [item.courseName || '课程课件', fmtBytes(item.size), rpTxt, item.savedAt ? fmt(new Date(item.savedAt).toISOString()) : ''].filter(Boolean).join(' · ');
            return '<li class="ap-row has-leading"><span class="ap-file-badge ' + fi.cls + '">' + esc(fi.label) + '</span>' +
              '<div class="ap-row-body"><b class="ap-row-title">' + esc(item.name) + '</b><span class="ap-row-sub">' + esc(meta) + '</span></div>' +
              '<div class="ap-row-actions"><button class="mini is-solid" data-act="open-offline-cw" data-path="' + esc(item.localPath) + '" data-name="' + esc(item.name) + '" data-key="' + esc(item.key || '') + '" data-course-id="' + esc(item.courseId || '') + '" data-course-name="' + esc(item.courseName || '') + '">离线打开</button>' +
              '<button class="mini is-neutral" data-act="del-offline-cw" data-key="' + esc(item.key) + '">移除</button></div></li>';
          }).join('') + '</ul></div>';
      }
    } else if (!nativeProvider || AUTH.state !== 'authenticated') body = '<div class="ap-group"><div class="empty">请先在设置页登录畅课账号，即可浏览与管理云端资源库</div></div>';
    else if (RES.loading) body = skeletonListHtml(5, true);
    else if (RES.error) body = errorCardHtml(RES.error, 'res-refresh', '加载失败');
    else {
      var list = RES.tab === 'mine' ? (RES.mine || []) : (RES.shared || []);
      if (!list.length) body = '<div class="ap-group"><div class="empty">' + (RES.tab === 'mine' ? '当前目录暂无文件，可点右上角「+ 上传」' : '暂无共享资源') + '</div></div>';
      else {
        body = '<div class="ap-group"><ul class="ap-list">' + list.map(function (item) {
          var id = pick(item.id, item.upload_id, item.reference_id);
          var name = String(pick(item.name, item.title, item.filename) || ('资源 #' + id));
          var isFolder = item.type === 'folder' || item.is_folder === true || item.resource_type === 'folder';
          var fi = fileExtInfo(name, isFolder);
          var meta = [isFolder ? '文件夹' : fmtBytes(item.size), fmt(pick(item.updated_at, item.created_at))].filter(Boolean).join(' · ');
          var btn = isFolder
            ? '<button class="mini" data-act="res-folder" data-id="' + esc(id) + '" data-name="' + esc(name) + '">打开</button>'
            : '<div class="ap-row-actions"><button class="mini" data-act="preview-upload" data-id="' + esc(id) + '" data-ref="' + esc(id) + '" data-name="' + esc(name) + '">预览</button>' +
              '<button class="mini is-neutral" data-act="download-upload" data-id="' + esc(id) + '" data-name="' + esc(name) + '">下载</button></div>';
          return '<li class="ap-row has-leading"><span class="ap-file-badge ' + fi.cls + '">' + esc(fi.label) + '</span>' +
            '<div class="ap-row-body"><b class="ap-row-title">' + esc(name) + '</b><span class="ap-row-sub">' + esc(meta || (isFolder ? '文件夹' : '云端文件')) + '</span></div>' + btn + '</li>';
        }).join('') + '</ul></div>';
      }
    }
    return pageHead('云端资源库', null, acts) + seg + navBack + '<section class="ap-sec">' + body + '</section>';
  }

  function pageNotifications() {
    var acts = AUTH.state === 'authenticated' ? '<button class="mini is-neutral" data-act="notif-read-all">全部已读</button><button class="mini" data-act="notif-refresh">刷新</button>' : '';
    var msgBody;
    if (!nativeProvider || AUTH.state !== 'authenticated') msgBody = '<div class="ap-group"><div class="empty">登录后自动同步畅课提醒与学校公告</div></div>';
    else if (NOTIF.loading) msgBody = skeletonListHtml(4, false);
    else if (!NOTIF.messages.length) msgBody = '<div class="ap-group"><div class="empty">暂无未读提醒</div></div>';
    else {
      msgBody = '<div class="ap-group"><ul class="ap-list">' + NOTIF.messages.map(function (m) {
        var title = pick(m.title, m.subject, m.content, m.message) || '课程通知';
        var sub = [pick(m.course_name, m.sender_name), fmt(pick(m.created_at, m.createdAt, m.updated_at))].filter(Boolean).join(' · ');
        return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(String(title).slice(0, 96)) + '</b><span class="ap-row-sub">' + esc(sub || '平台提醒') + '</span></div></li>';
      }).join('') + '</ul></div>';
    }
    var bulBody = (NOTIF.bulletins && NOTIF.bulletins.length)
      ? '<div class="ap-group"><ul class="ap-list">' + NOTIF.bulletins.map(function (b) {
          var t = pick(b.title, b.name, b.subject) || '学校公告';
          var sub = fmt(pick(b.created_at, b.updated_at, b.publish_time)) || '学校通知';
          return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(t) + '</b><span class="ap-row-sub">' + esc(sub) + '</span></div></li>';
        }).join('') + '</ul></div>'
      : '<div class="ap-group"><div class="empty">暂无学校公告</div></div>';
    return pageHead('通知与公告', null, acts) +
      '<section class="ap-sec">' + secHead('畅课提醒') + msgBody + '</section>' +
      '<section class="ap-sec">' + secHead('学校公告') + bulBody + '</section>';
  }

  function noteList(q) {
    q = (q || '').toLowerCase();
    var rows = db.notes.filter(function (n) {
      if (NOTE_FILTER !== 'all' && String(n.courseId || '') !== String(NOTE_FILTER)) return false;
      if (NOTE_TAG_FILTER !== 'all') {
        var tags = extractTags((n.title || '') + ' ' + (n.body || ''));
        if (tags.indexOf(NOTE_TAG_FILTER) < 0) return false;
      }
      return !q || ((n.title || '') + ' ' + (n.body || '')).toLowerCase().indexOf(q) > -1;
    });
    if (!rows.length) return '<div class="ap-group"><div class="empty">当前筛选下还没有课堂随记，支持 Markdown、`$LaTeX$` 公式、#标签 与拍板书附图</div></div>';
    return '<div class="notes-grid">' + rows.map(function (n) {
      var cn = courseNameById(n.courseId);
      var tags = extractTags((n.title || '') + ' ' + (n.body || ''));
      var tagHtml = tags.length ? ('<div class="tag-row">' + tags.map(function (tg) { return '<span class="tag-pill">' + esc(tg) + '</span>'; }).join('') + '</div>') : '';
      var photos = getNotePhotos(n.id);
      var photoStrip = photos.length
        ? '<div class="note-photos">' + photos.map(function (src, pi) {
            return '<img class="note-photo-thumb" src="' + esc(src) + '" alt="板书图片" data-act="view-note-photo" data-note="' + esc(n.id) + '" data-idx="' + pi + '">';
          }).join('') + '</div>'
        : '';
      return '<article class="note-card"><div class="note-head"><b>' + esc(n.title || '无标题随记') + '</b></div>' +
        tagHtml + renderNoteMarkdown(n.body) + photoStrip +
        '<div class="note-foot">' +
          (cn ? '<span class="meta-line">' + esc(cn) + '</span>' : '<span></span>') +
          '<div class="ap-inline-links" style="margin:0">' +
            '<button class="ap-inline-link" style="color:var(--aui-primary)" data-act="note-to-cards" data-id="' + esc(n.id) + '" title="提炼为复习闪卡">生成闪卡</button>' +
            '<button class="ap-inline-link" data-act="edit-note" data-id="' + esc(n.id) + '">编辑</button>' +
            '<button class="ap-inline-link is-danger" data-act="del" data-kind="notes" data-id="' + esc(n.id) + '">删除</button>' +
          '</div>' +
        '</div></article>';
    }).join('') + '</div>';
  }
  function pageNotes() {
    var fcCount = readFlashcards().length;
    var courseChips = db.courses.length
      ? '<div class="chips is-scroll"><button class="chip" data-act="note-filter" data-course-id="all" aria-pressed="' + (NOTE_FILTER === 'all') + '">全部课程</button>' +
        db.courses.map(function (c) {
          return '<button class="chip" data-act="note-filter" data-course-id="' + esc(c.id) + '" aria-pressed="' + (String(NOTE_FILTER) === String(c.id)) + '">' + esc(c.name) + '</button>';
        }).join('') + '</div>'
      : '';
    var tagPool = ['#考点', '#错题', '#实验'];
    (db.notes || []).forEach(function (n) {
      extractTags((n.title || '') + ' ' + (n.body || '')).forEach(function (tg) {
        if (tagPool.indexOf(tg) < 0) tagPool.push(tg);
      });
    });
    var tagChips = '<div class="chips is-scroll">' +
      '<button class="chip" data-act="note-tag" data-tag="all" aria-pressed="' + (NOTE_TAG_FILTER === 'all') + '">全部标签</button>' +
      tagPool.map(function (tg) {
        return '<button class="chip" data-act="note-tag" data-tag="' + esc(tg) + '" aria-pressed="' + (NOTE_TAG_FILTER === tg) + '">' + esc(tg) + '</button>';
      }).join('') + '</div>';
    var toolStrip = '<div class="ios-tool-strip">' +
      '<button class="mini is-neutral" data-act="open-flashcards">闪卡复习' + (fcCount ? (' (' + fcCount + ')') : '') + '</button>' +
      '<button class="mini is-neutral" data-act="export-notes-md">导出提纲 .md</button>' +
    '</div>';
    return pageHead('随记', db.notes.length ? ('共 ' + db.notes.length + ' 篇') : null, '<button class="mini is-solid" data-act="new-note">+ 新建</button>') +
      toolStrip +
      courseChips +
      tagChips +
      '<div class="search-wrap">' + SEARCH_SVG + '<input class="search-input" id="noteSearch" placeholder="搜索随记标题、#标签、Markdown 正文或公式"></div>' +
      quickComposer('随手记录一段课堂思考（支持 #考点 **加粗** 与 $公式$）…', 'notes') +
      '<div id="noteList">' + noteList('') + '</div>';
  }

  function pageQr() {
    var p = QR.parsed;
    var idText = p && p.id ? p.id : (QR.id ? QR.id + '（当前签到）' : '未识别');
    var tokenText = p && p.token ? String(p.token).slice(0, 96) : '—';
    return pageHead('扫码签到', null, '<button class="mini is-neutral" data-act="qr-back">← 返回</button>') +
      '<div class="panel" style="margin-bottom:12px">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px">' +
          '<div class="ap-row-body"><b class="ap-row-title">原生相机实时扫一扫</b><span class="ap-row-sub">对准投影大屏动态签到码秒级识别并自动解析提交</span></div>' +
          '<button class="mini is-solid" data-act="qr-camera-scan">立即扫码</button>' +
        '</div>' +
      '</div>' +
      '<div class="panel">' +
        '<label class="field"><span>二维码内容（链接 / JSON / 凭据）</span><textarea id="qrRaw" rows="4" placeholder="粘贴二维码内容，或点击上方相机扫一扫 / 下方相册识别">' + esc(QR.raw || '') + '</textarea></label>' +
        '<div class="chips"><button class="chip" data-act="qr-file">从相册识别</button><button class="chip" data-act="qr-parse">解析内容</button>' +
        '<button class="btn btn-primary" style="min-height:36px;padding:7px 18px;font-size:13.5px" data-act="qr-submit"' + (QR.busy ? ' disabled' : '') + '>' + (QR.busy ? '提交中…' : '提交签到') + '</button></div>' +
        '<p class="note-line">签到 ID：<b>' + esc(idText) + '</b><br>凭据：<code>' + esc(tokenText) + '</code></p>' +
        (QR.status ? '<p class="note-line" style="color:var(--brand-ink);font-weight:600">' + esc(QR.status) + '</p>' : '') +
      '</div>';
  }

  function pageRadar() {
    var scope = '<div class="radar-visual">' +
      '<svg class="radar-scope" viewBox="0 0 72 72" fill="none">' +
        '<circle cx="36" cy="36" r="32" stroke="var(--sep-strong)" stroke-width="1"/>' +
        '<circle cx="36" cy="36" r="21" stroke="var(--sep)" stroke-width="1"/>' +
        '<circle cx="36" cy="36" r="10" stroke="var(--sep)" stroke-width="1"/>' +
        '<path d="M36 4v64M4 36h64" stroke="var(--sep)" stroke-width="1"/>' +
        '<g class="radar-sweep"><path d="M36 36 L36 5 A31 31 0 0 1 62 20 Z" fill="var(--brand-soft)"/><line x1="36" y1="36" x2="36" y2="5" stroke="var(--brand)" stroke-width="1.6" stroke-linecap="round"/></g>' +
        '<circle cx="36" cy="36" r="3.5" fill="var(--brand)"/>' +
      '</svg>' +
      '<div><b style="display:block;font-size:14.5px;color:var(--ink)">高精度坐标校准</b><span style="display:block;font-size:12.5px;color:var(--ink-2);margin-top:3px">自动获取当前 GPS 位置，或手动微调教学楼经纬度后提交雷达签到。</span></div>' +
    '</div>';
    return pageHead(RADAR.title || '雷达定位签到', null, '<button class="mini is-neutral" data-act="qr-back">← 返回</button>') +
      '<div class="panel">' + scope +
        '<label class="field"><span>纬度 (Latitude)</span><input id="radarLat" inputmode="decimal" value="' + esc(RADAR.lat) + '" placeholder="例如 34.371234"></label>' +
        '<label class="field"><span>经度 (Longitude)</span><input id="radarLng" inputmode="decimal" value="' + esc(RADAR.lng) + '" placeholder="例如 108.905678"></label>' +
        '<div class="row-btns"><button class="btn btn-secondary" data-act="radar-locate"' + (RADAR.locating ? ' disabled' : '') + '>' + (RADAR.locating ? '定位中…' : '重新获取定位') + '</button>' +
        '<button class="btn btn-primary" data-act="radar-submit"' + (RADAR.busy ? ' disabled' : '') + '>' + (RADAR.busy ? '提交中…' : '提交雷达签到') + '</button></div>' +
        (RADAR.status ? '<p class="note-line" style="color:var(--brand-ink);font-weight:600">' + esc(RADAR.status) + '</p>' : '') +
      '</div>';
  }

  function backendPanel() {
    if (!nativeProvider) {
      return '<section class="ap-sec"><div class="panel"><p class="note-line" style="margin:0">原生连接不可用（浏览器预览模式），当前仅本地数据与交互演示可用。</p></div></section>';
    }
    var authed = AUTH.state === 'authenticated';
    var profHtml = '';
    if (authed && REMOTE.profile) {
      var pf = REMOTE.profile.profile || REMOTE.profile.user || REMOTE.profile;
      var pname = pick(pf.name, pf.nickname, db.settings.ssoUser) || '已登录用户';
      var pno = pick(pf.user_no, pf.student_no, pf.username, db.settings.ssoUser) || '';
      var pdept = (pf.department && pf.department.name) || pf.org_name || pf.email || '';
      profHtml = '<div class="profile-card"><span class="profile-avatar">' + esc(String(pname).charAt(0)) + '</span>' +
        '<div class="profile-info"><b>' + esc(pname) + '</b><span>' + esc([pno, pdept].filter(Boolean).join(' · ') || '畅课会话有效') + '</span></div>' +
        '<span class="src is-green">已登录</span></div>';
    }
    var accOpen = (!authed || SETTINGS_OPEN.account) ? ' open' : '';
    var bioStatus = { supported: false, enrolled: false };
    try {
      if (window.GlassClassHost && window.GlassClassHost.getBiometricStatus) {
        bioStatus = JSON.parse(window.GlassClassHost.getBiometricStatus() || '{}') || bioStatus;
      }
    } catch (e) { }
    var bioRowHtml = bioStatus.supported
      ? '<div class="field-row" style="margin-top:8px"><span>超声波指纹无感续期（硬件加密）</span><div style="display:flex;gap:6px;align-items:center">' +
          (bioStatus.enrolled
            ? '<button type="button" class="mini is-solid" data-act="bio-relogin">指纹续期</button><button type="button" class="mini is-neutral" data-act="bio-clear">解除</button>'
            : '<button type="button" class="mini is-neutral" data-act="bio-enroll">绑定指纹</button>') +
        '</div></div>'
      : '';
    return '<section class="ap-sec" data-settings-sec="account">' + secHead('畅课账号', authLabel()) + profHtml +
      '<details class="ios-fold" data-fold="account" data-cat="account" data-kw="账号 登录 畅课 站点 密码 指纹 生物识别 续期"' + accOpen + '>' +
        '<summary class="ios-fold-sum"><span class="ios-fold-title">账号凭据与切换站点</span><span class="ios-fold-meta">' + esc(authed ? '管理会话' : '点击登录') + CHEV_SVG + '</span></summary>' +
        '<div class="ios-fold-body">' +
          '<label class="field"><span>畅课站点地址（非教务系统）</span><input id="ssoUrl" type="url" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next" placeholder="https://course-online.chd.edu.cn" value="' + esc(db.settings.ssoUrl || '') + '"></label>' +
          '<label class="field"><span>学号 / 账号</span><input id="ssoUser" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next" value="' + esc(db.settings.ssoUser || '') + '"></label>' +
          '<label class="field"><span>密码</span><input id="ssoPass" type="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="仅用于本次登录，不落盘保存"></label>' +
          '<div class="row-btns"><button class="btn btn-primary" data-act="native-login"' + (AUTH.busy ? ' disabled' : '') + '>' + (AUTH.busy ? '登录中…' : '登录畅课') + '</button>' +
          '<button class="btn btn-secondary" data-act="native-logout">退出登录</button></div>' +
          bioRowHtml +
          (AUTH.error ? '<p class="note-line" style="color:var(--danger-ink)">错误：' + esc(errText(AUTH.error)) + '</p>' : '') +
          '<p class="note-line">密码默认仅留存于内存；仅在手动开启指纹续期时由系统硬件密钥（AndroidKeyStore）保护。</p>' +
        '</div>' +
      '</details></section>';
  }

  var SETTINGS_CAT = 'all';
  var SETTINGS_QUERY = '';

  function filterSettingsFolds() {
    var q = String(SETTINGS_QUERY || '').trim().toLowerCase();
    document.querySelectorAll('#view .ios-fold[data-cat]').forEach(function (det) {
      var catOk = SETTINGS_CAT === 'all' || det.dataset.cat === SETTINGS_CAT;
      var hay = ((det.dataset.kw || '') + ' ' + (det.textContent || '')).toLowerCase();
      var qOk = !q || hay.indexOf(q) >= 0;
      var show = catOk && qOk;
      det.style.display = show ? '' : 'none';
      if (q && show) det.open = true;
    });
    document.querySelectorAll('#view [data-act="settings-cat"]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.cat === SETTINGS_CAT));
    });
  }

  function pageSettings() {
    var st = db.settings;
    var customWallSrc = st.wallpaper === 'custom' ? wallpaperData() : '';
    var wallOrbs = [
      ['aurora', '极光', 'linear-gradient(135deg,#93c5fd,#c4b5fd)'],
      ['none',   '纯净', 'linear-gradient(135deg,#e5e7eb,#f9fafb)'],
      ['mono',   '素雅', 'linear-gradient(135deg,#cbd5e1,#94a3b8)'],
      ['ocean',  '海蓝', 'linear-gradient(135deg,#38bdf8,#2563eb)'],
      ['forest', '森绿', 'linear-gradient(135deg,#34d399,#0d9488)'],
      ['sunset', '霞红', 'linear-gradient(135deg,#fb923c,#ec4899)']
    ];
    var remPrefs = readReminderPrefs();
    var remQueue = computeReminderSchedule().slice(0, 4);
    var capInfo = getLiveCapsuleStatusInfo();
    var aiCfg = readAiConfig();
    var hwPrefs = readHwPrefs();
    var schedCfg = readScheduleConfig();
    var wdNames = ['放假无课', '按周一', '按周二', '按周三', '按周四', '按周五', '按周六', '按周日'];
    var themeLabel = st.theme === 'dark' ? '深色' : (st.theme === 'light' ? '浅色' : '跟随系统');
    var presetShort = schedCfg.preset === 'summer' ? '夏令时' : (schedCfg.preset === 'compact' ? '紧凑' : '标准');
    var activeAdapter = (window.GC && window.GC.SchoolAdapters)
      ? window.GC.SchoolAdapters.readActiveAdapter(storage)
      : { name: '长安大学（默认）', systemLabel: '树维 EAMS' };
    var storStats = (window.GC && window.GC.StorageManager)
      ? window.GC.StorageManager.getUsageStats(storage)
      : { totalBytes: 0, cacheBytes: 0, mediaBytes: 0, coreBytes: 0, pct: 0 };

    var dayNightSwitch = '<button type="button" class="u447-b" role="switch" data-act="quick-theme" aria-checked="' + isDarkTheme() + '" aria-label="深色模式切换">' +
      '<span class="u447-sky"></span><span class="u447-ngt"></span>' +
      '<svg class="u447-sr" viewBox="0 0 90 58" aria-hidden="true"><path d="M14 9Q14 14 19 14Q14 14 14 19Q14 14 9 14Q14 14 14 9Z"/><path d="M42 6Q42 10 46 10Q42 10 42 14Q42 10 38 10Q42 10 42 6Z"/><circle cx="28" cy="34" r="2.2"/><circle cx="62" cy="24" r="2"/></svg>' +
      '<svg class="u447-cl" viewBox="0 0 136 68" aria-hidden="true"><g fill="#CFE7FF"><circle cx="34" cy="46" r="18"/><circle cx="58" cy="36" r="20"/><circle cx="86" cy="40" r="18"/><circle cx="110" cy="28" r="21"/></g><g fill="#FFFFFF"><circle cx="22" cy="60" r="16"/><circle cx="46" cy="52" r="18"/><circle cx="74" cy="56" r="18"/><circle cx="98" cy="46" r="19"/></g></svg>' +
      '<span class="u447-th"><svg viewBox="0 0 62 62" aria-hidden="true"><circle cx="22" cy="24" r="6.5"/><circle cx="40" cy="38" r="8"/><circle cx="39" cy="18" r="3.6"/></svg></span></button>';

    var settingsNav = '<div class="search-wrap" style="margin-bottom:8px">' + SEARCH_SVG +
      '<input class="search-input" id="settingsSearch" value="' + esc(SETTINGS_QUERY) + '" placeholder="搜索设置项（如：实况、莫奈、快传、指纹、加密备份、OTA）"></div>' +
      '<div class="chips is-scroll" style="margin-bottom:12px">' +
        [['all', '全部'], ['account', '账号与同步'], ['appearance', '外观与阅读'], ['reminders', '实况与提醒'], ['system', '数据与工具']].map(function (c) {
          return '<button type="button" class="chip" data-act="settings-cat" data-cat="' + c[0] + '" aria-pressed="' + (SETTINGS_CAT === c[0]) + '">' + c[1] + '</button>';
        }).join('') +
      '</div>';

    var quickHubCards = '<div class="ios-tool-strip" style="margin-bottom:12px">' +
      '<button type="button" class="mini is-solid" data-act="open-lan-share">电脑局域网快传</button>' +
      '<button type="button" class="mini is-neutral" data-act="open-school-adapter">院校适配 · ' + esc(activeAdapter.name) + '</button>' +
      '<button type="button" class="mini is-neutral" data-act="export-encrypted">加密备份</button>' +
    '</div>';

    return pageHead('设置', null) +
      settingsNav +
      quickHubCards +
      backendPanel() +
      '<section class="ap-sec">' + secHead('偏好与扩展', '4 大分组 · 轻点展开') +
      '<div class="ios-fold-group">' +
        '<details class="ios-fold" data-fold="reminders" data-cat="reminders" data-kw="提醒 实况 胶囊 灵动岛 微件 勿扰 静音 电池 白名单 flyme"' + (SETTINGS_OPEN.reminders ? ' open' : '') + '>' +
          '<summary class="ios-fold-sum"><span class="ios-fold-title">智能提醒与桌面微件</span><span class="ios-fold-meta">' + (remPrefs.enabled ? ('提前 ' + remPrefs.classLeadMin + ' 分 · 3 微件') : '已关闭') + CHEV_SVG + '</span></summary>' +
          '<div class="ios-fold-body">' +
            '<div class="field-row"><span>课前与 DDL 本地提醒</span><button type="button" class="ios-switch" role="switch" data-act="rem-toggle" aria-pressed="' + remPrefs.enabled + '" aria-checked="' + remPrefs.enabled + '" aria-label="课前与 DDL 本地提醒"></button></div>' +
            '<div class="field-row"><span>DDL 24/3/1h 阶梯预警</span><button type="button" class="ios-switch" role="switch" data-act="rem-toggle-ddl" aria-pressed="' + remPrefs.ddlLadder + '" aria-checked="' + remPrefs.ddlLadder + '" aria-label="DDL 阶梯预警"></button></div>' +
            '<div class="field-row"><span>课前提前提醒</span><div class="ios-inline-seg">' +
              [10, 15, 30].map(function (m) {
                return '<button data-act="rem-lead" data-min="' + m + '" aria-pressed="' + (remPrefs.classLeadMin === m) + '">' + m + '分</button>';
              }).join('') + '</div></div>' +
            '<div class="field-row"><span>勿扰时段（自动顺延 DDL 推送）</span><button type="button" class="ios-switch" role="switch" data-act="rem-toggle-quiet" aria-pressed="' + remPrefs.quietEnabled + '" aria-checked="' + remPrefs.quietEnabled + '" aria-label="勿扰时段"></button></div>' +
            (remPrefs.quietEnabled
              ? '<div class="quiet-time-row"><span>起止</span><input id="quietStart" value="' + esc(remPrefs.quietStart) + '" placeholder="23:00"><span>至</span><input id="quietEnd" value="' + esc(remPrefs.quietEnd) + '" placeholder="07:30"></div>'
              : '') +
            '<div class="field-row"><span>上课自动震动 · 下课恢复</span><div style="display:flex;align-items:center;gap:8px">' +
              (window.GlassClassHost && window.GlassClassHost.hasDndAccess && !window.GlassClassHost.hasDndAccess()
                ? '<button type="button" class="ap-link-btn" style="font-size:12.5px" data-act="open-dnd-settings">授权勿扰</button>'
                : '') +
              '<button type="button" class="ios-switch" role="switch" data-act="rem-toggle-silence" aria-pressed="' + remPrefs.classAutoSilence + '" aria-checked="' + remPrefs.classAutoSilence + '" aria-label="上课自动震动"></button></div></div>' +
            (remPrefs.mutedCourses.length
              ? '<div class="field-row" style="flex-direction:column;align-items:stretch;gap:6px"><span>已静音课程（点击取消静音）</span><div class="chips">' +
                  remPrefs.mutedCourses.map(function (mc) {
                    return '<button type="button" class="chip" data-act="unmute-course" data-name="' + esc(mc) + '">🔇 ' + esc(mc) + ' ×</button>';
                  }).join('') + '</div></div>'
              : '') +
            '<div class="field-row"><span>上课实况胶囊（灵动岛）</span><button type="button" class="ios-switch" role="switch" data-act="rem-toggle-capsule" aria-pressed="' + (remPrefs.liveCapsule !== false) + '" aria-checked="' + (remPrefs.liveCapsule !== false) + '" aria-label="上课实况胶囊"></button></div>' +
            '<div class="field-row"><span>跳过课程设计 / 实习等全天实践课</span><button type="button" class="ios-switch" role="switch" data-act="rem-toggle-practical" aria-pressed="' + (remPrefs.skipLongPractical !== false) + '" aria-checked="' + (remPrefs.skipLongPractical !== false) + '" aria-label="跳过课程设计或全天实践课"></button></div>' +
            '<p class="note-line" style="margin:4px 0 8px">' + esc(capInfo.modeLabel || '魅族 Flyme / Android 16 实况胶囊') + '</p>' +
            '<div class="chips" style="margin-bottom:8px">' +
              '<button type="button" class="chip" data-act="capsule-preview" data-phase="pre">预览课前胶囊</button>' +
              '<button type="button" class="chip" data-act="capsule-preview" data-phase="live">预览上课进度</button>' +
              '<button type="button" class="chip" data-act="capsule-preview" data-phase="ddl">预览临期 DDL</button>' +
              '<button type="button" class="chip" data-act="capsule-preview" data-phase="progress">预览下载进度</button>' +
              '<button type="button" class="chip" data-act="capsule-dismiss">收起</button>' +
              '<button type="button" class="chip" data-act="open-live-notif-settings">实况权限</button>' +
            '</div>' +
            '<p class="note-line" style="margin:0 0 10px">魅族 Flyme 12：点「实况权限」开启「实况通知」与锁屏显示，课前/2h 临期 DDL/下载进度均支持状态栏药丸，课间 20 分钟内自动无缝接力下节教室。</p>' +
            '<div class="meizu-hub">' +
              '<div class="meizu-hub-head"><b>魅族 21 · Flyme 12.7 深度适配中心</b><span class="src is-blue">' + (capInfo.supportsMengine ? 'mEngine Ultra' : 'Flyme 12') + '</span></div>' +
              '<div class="field-row"><span>Aicy 灵动环绑定（2h 紧急 DDL 渠道）</span><button type="button" class="mini is-solid" data-act="open-flyme-channel" data-channel="glassclass_urgent_ddl">渠道设置</button></div>' +
              '<div class="field-row"><span>Flyme 自由小窗 · 独立闪念随记</span><button type="button" class="mini" data-act="open-quick-note-win">打开小窗</button></div>' +
              '<div class="field-row" style="flex-direction:column;align-items:stretch;gap:6px"><span>mEngine 602mm³ 线性马达触感词典</span>' +
                '<div class="chips">' +
                  '<button type="button" class="chip" data-act="test-mengine" data-kind="crown">表冠刻度</button>' +
                  '<button type="button" class="chip" data-act="test-mengine" data-kind="confirm">解压确认</button>' +
                  '<button type="button" class="chip" data-act="test-mengine" data-kind="reject">低频阻尼</button>' +
                  '<button type="button" class="chip" data-act="test-mengine" data-kind="capsule">实况轻振</button>' +
                '</div>' +
              '</div>' +
              '<div class="field-row" style="flex-direction:column;align-items:stretch;gap:6px"><span>Flyme 场景智能 / 背敲快捷指令协议（点此复制）</span>' +
                '<div class="chips">' +
                  '<button type="button" class="chip" data-act="copy-deeplink" data-uri="glassclass://scan">扫码签到</button>' +
                  '<button type="button" class="chip" data-act="copy-deeplink" data-uri="glassclass://next">今日课表</button>' +
                  '<button type="button" class="chip" data-act="copy-deeplink" data-uri="glassclass://quicknote">闪念小窗</button>' +
                  '<button type="button" class="chip" data-act="copy-deeplink" data-uri="glassclass://exam">考试复习台</button>' +
                '</div>' +
              '</div>' +
              '<p class="note-line" style="margin:4px 0 0">已注册全局划词「存入 GlassClass 随记」、微信群 PDF/照片系统分享归档，以及控制中心第 2 颗「下节课状态」实时磁贴。</p>' +
            '</div>' +
            (function () {
              var battOk = !(window.GlassClassHost && window.GlassClassHost.isIgnoringBatteryOptimizations) || !!window.GlassClassHost.isIgnoringBatteryOptimizations();
              return '<div class="field-row"><span>后台保活准点率（防 Flyme 冻结胶囊）</span>' +
                (battOk
                  ? '<span class="src is-green">已放行</span>'
                  : '<button type="button" class="mini is-solid" data-act="open-battery-settings">一键放行</button>') +
              '</div>';
            })() +
            '<div class="field-row"><span>立即验证提醒通知</span><button class="ap-link-btn" data-act="rem-test">测试推送</button></div>' +
            (remQueue.length
              ? '<div class="rem-list">' + remQueue.map(function (r) {
                  return '<div class="rem-item"><b>' + esc(r.title) + '</b><span>' + esc(fmt(new Date(r.at).toISOString())) + '</span></div>';
                }).join('') + '</div>'
              : '<p class="note-line">当前 7 天内暂无待触发提醒（重启手机后会自动恢复已排期提醒）。</p>') +
            '<div class="widget-matrix" style="margin-top:12px">' +
              '<button class="widget-preview-card" data-act="pin-widget" data-widget="timetable">' +
                '<span class="widget-row-ico is-blue">4×6</span>' +
                '<div class="widget-row-meta"><b>课表与待办微件</b><span>7 日周视图与待办清单</span></div>' +
                '<span class="widget-pin-pill">添加</span></button>' +
              '<button class="widget-preview-card" data-act="pin-widget" data-widget="deadline">' +
                '<span class="widget-row-ico is-red">2×2</span>' +
                '<div class="widget-row-meta"><b>DDL 倒计时微件</b><span>考试与临近截止倒数</span></div>' +
                '<span class="widget-pin-pill">添加</span></button>' +
              '<button class="widget-preview-card" data-act="pin-widget" data-widget="nextclass">' +
                '<span class="widget-row-ico is-green">4×1</span>' +
                '<div class="widget-row-meta"><b>下节课胶囊条</b><span>教室与上课时间极简条</span></div>' +
                '<span class="widget-pin-pill">添加</span></button>' +
            '</div>' +
          '</div>' +
        '</details>' +

        '<details class="ios-fold" data-fold="schedule" data-cat="reminders" data-kw="作息 节次 时间 调休 放假 补课"' + (SETTINGS_OPEN.schedule ? ' open' : '') + '>' +
          '<summary class="ios-fold-sum"><span class="ios-fold-title">作息时间与调休映射</span><span class="ios-fold-meta">' + esc(presetShort + ' ' + (BELL_STARTS[1] || '08:00') + ' · ' + schedCfg.dayOverrides.length + ' 条调休') + CHEV_SVG + '</span></summary>' +
          '<div class="ios-fold-body">' +
            '<div class="field-row"><span>作息预设</span><div class="ios-inline-seg">' +
              [['standard', '标准'], ['summer', '夏令时'], ['compact', '紧凑']].map(function (p) {
                return '<button type="button" data-act="bell-preset" data-preset="' + p[0] + '" aria-pressed="' + (schedCfg.preset === p[0]) + '">' + p[1] + '</button>';
              }).join('') + '</div></div>' +
            '<div class="field-row"><span>自定义每节起止时间</span><button type="button" class="ap-link-btn" data-act="edit-bells">编辑 1–12 节 →</button></div>' +
            '<p class="note-line" style="margin-top:4px">当前首节 ' + esc(BELL_STARTS[1] || '08:00') + ' · 午后第 5 节 ' + esc(BELL_STARTS[5] || '14:00') + ' · 晚间第 9 节 ' + esc(BELL_STARTS[9] || '19:00') + '</p>' +
            '<div class="field-row" style="margin-top:8px"><span>节假日放假 / 调休补课</span><button type="button" class="mini is-solid" data-act="add-day-override">+ 添加日期</button></div>' +
            (schedCfg.dayOverrides.length
              ? '<div class="rem-list">' + schedCfg.dayOverrides.map(function (ov, idx) {
                  return '<div class="rem-item"><b>' + esc(ov.date) + ' · ' + esc(wdNames[ov.asWeekday] || '调休') + (ov.label ? ('（' + esc(ov.label) + '）') : '') + '</b>' +
                    '<button type="button" class="ap-inline-link is-danger" data-act="del-day-override" data-idx="' + idx + '">移除</button></div>';
                }).join('') + '</div>'
              : '<p class="note-line">支持单日设为放假（跳过课前提醒）或指定按某周几补课（如周日按周四上课）。</p>') +
          '</div>' +
        '</details>' +

        '<details class="ios-fold" data-fold="appearance" data-cat="appearance" data-kw="外观 主题 深色 浅色 莫奈 封面 壁纸 玻璃 通透度 字号"' + (SETTINGS_OPEN.appearance ? ' open' : '') + '>' +
          '<summary class="ios-fold-sum"><span class="ios-fold-title">外观与莫奈配色</span><span class="ios-fold-meta">' + esc(themeLabel + (st.monet !== false ? ' · 莫奈' : '')) + CHEV_SVG + '</span></summary>' +
          '<div class="ios-fold-body">' +
            '<div class="field-row" style="flex-direction:column;align-items:stretch;gap:10px">' +
              '<div class="theme-bar"><span>外观模式</span>' + dayNightSwitch + '</div>' +
              '<div class="theme-cards">' +
                [['system', '跟随系统', 'is-system'], ['light', '浅色', 'is-light'], ['dark', '深色', 'is-dark']].map(function (t) {
                  return '<button class="theme-card" data-theme="' + t[0] + '"' + (st.theme === t[0] ? ' aria-pressed="true"' : '') + '>' +
                    '<span class="theme-thumb ' + t[2] + '"></span><span>' + t[1] + '</span></button>';
                }).join('') +
              '</div></div>' +
            '<div class="field-row"><span>学习封面与配色</span><div class="orb-row">' +
              wallOrbs.map(function (w) {
                return '<button class="orb-btn" data-wall="' + w[0] + '"' + ((st.wallpaper || 'aurora') === w[0] ? ' aria-pressed="true"' : '') + '>' +
                  '<span class="orb-dot" style="background:' + w[2] + '"></span><span>' + w[1] + '</span></button>';
              }).join('') +
              '<button class="chip" data-act="pick-wallpaper"' + (st.wallpaper === 'custom' ? ' aria-pressed="true"' : '') + '>上传封面图</button>' +
              (customWallSrc ? '<button class="chip danger" data-act="clear-wallpaper">恢复默认</button>' : '') +
            '</div></div>' +
            (customWallSrc
              ? '<div class="cover-thumb-card" data-act="view-cover" style="background-image:url(&quot;' + esc(customWallSrc) + '&quot;)" role="img" aria-label="封面预览"></div>' +
                '<p class="cover-thumb-note">封面仅展示在首页顶部独立横幅，课表、作业与设置页保持纯净纸感并应用莫奈配色。</p>'
              : '') +
            '<div class="field-row" style="margin-top:8px"><span>莫奈动态配色</span><div style="display:flex;align-items:center;gap:10px">' +
              '<span class="monet-palette-dots" title="莫奈衍生色板">' +
                '<span class="monet-swatch"></span><span class="monet-swatch is-c2"></span><span class="monet-swatch is-c3"></span><span class="monet-swatch is-c4"></span>' +
              '</span>' +
              '<button class="ap-link-btn" style="font-size:13px" data-act="recapture-monet">重取</button>' +
              '<button type="button" class="ios-switch" role="switch" data-act="toggle-monet" aria-pressed="' + (st.monet !== false) + '" aria-checked="' + (st.monet !== false) + '" aria-label="莫奈动态配色"></button>' +
            '</div></div>' +
            '<div class="field-row"><span>玻璃通透度</span><div class="ios-inline-seg">' +
              ['strong', 'medium', 'weak'].map(function (v) {
                return '<button data-blur="' + v + '"' + ((st.blur || 'strong') === v ? ' aria-pressed="true"' : '') + '>' + ({ strong: '强', medium: '中', weak: '轻' })[v] + '</button>';
              }).join('') + '</div></div>' +
            '<p class="note-line" style="margin-top:6px">作用于悬浮底栏胶囊、顶栏导航与弹窗浮层的液态玻璃折射强度，正文卡片保持纯净纸面阅读对比。</p>' +
            '<div class="field-row" style="margin-top:8px"><span>阅读字号密度</span><div class="ios-inline-seg">' +
              ['compact', 'standard', 'comfort'].map(function (fs) {
                return '<button data-font-scale="' + fs + '"' + ((st.fontScale || 'standard') === fs ? ' aria-pressed="true"' : '') + '>' + ({ compact: '紧凑', standard: '标准', comfort: '舒适' })[fs] + '</button>';
              }).join('') + '</div></div>' +
          '</div>' +
        '</details>' +

        '<details class="ios-fold" data-fold="ai" data-cat="system" data-kw="ai 副驾驶 作业 命名 回执 闪卡 api key"' + (SETTINGS_OPEN.ai ? ' open' : '') + '>' +
          '<summary class="ios-fold-sum"><span class="ios-fold-title">AI 副驾驶与作业防翻车</span><span class="ios-fold-meta">' + (aiCfg.apiKey ? '已配密钥' : '纯本地模式') + CHEV_SVG + '</span></summary>' +
          '<div class="ios-fold-body">' +
            '<div class="field-row"><span>作业自动规范命名</span><button type="button" class="ios-switch" role="switch" data-act="hw-toggle-rename" aria-pressed="' + hwPrefs.autoRename + '" aria-checked="' + hwPrefs.autoRename + '" aria-label="作业自动规范命名"></button></div>' +
            '<div class="field-row"><span>提交回执保险箱</span><button class="ap-link-btn" data-act="open-receipts">查看 ' + readReceipts().length + ' 条记录 →</button></div>' +
            '<label class="field" style="margin-top:12px"><span>附件命名模板（支持 {学号} {姓名} {作业名}）</span><input id="hwRenameTplInput" value="' + esc(hwPrefs.template) + '" placeholder="{学号}_{姓名}_{作业名}"></label>' +
            '<label class="field"><span>AI 接口地址（OpenAI 兼容，留空则使用纯本地智能提炼）</span><input id="aiBaseUrl" value="' + esc(aiCfg.baseUrl) + '" placeholder="https://api.openai.com/v1"></label>' +
            '<label class="field"><span>模型名称</span><input id="aiModel" value="' + esc(aiCfg.model) + '" placeholder="gpt-4o-mini / gemini-2.5-flash / deepseek-chat"></label>' +
            '<label class="field"><span>API Key（仅保存在本机，不随 JSON 备份导出）</span><input id="aiApiKey" type="password" value="' + esc(aiCfg.apiKey) + '" placeholder="sk-..."></label>' +
            '<div class="row-btns"><button class="btn btn-primary" data-act="save-ai-cfg">保存配置</button><button class="btn btn-secondary" data-act="open-flashcards">打开闪卡工坊</button></div>' +
          '</div>' +
        '</details>' +

        '<details class="ios-fold" data-fold="system" data-cat="system" data-kw="教务 院校 适配 备份 加密 导入 导出 存储 缓存 诊断 崩溃 探针 清空 快传"' + (SETTINGS_OPEN.system ? ' open' : '') + '>' +
          '<summary class="ios-fold-sum"><span class="ios-fold-title">教务适配、存储、备份与诊断</span><span class="ios-fold-meta">' + esc(fmtBytes(storStats.totalBytes)) + ' · ' + storStats.pct + '%' + CHEV_SVG + '</span></summary>' +
          '<div class="ios-fold-body">' +
            '<div class="field-row"><span>院校教务适配器</span><button type="button" class="ap-link-btn" data-act="open-school-adapter">' + esc(activeAdapter.name) + ' →</button></div>' +
            '<label class="field" style="margin-top:8px"><span>教务系统入口地址（支持各校 EAMS / 正方 / 强智）</span><input id="eamsUrl" type="url" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="' + esc(DEFAULT_EAMS_URL) + '" value="' + esc(db.settings.eamsUrl || DEFAULT_EAMS_URL) + '"></label>' +
            '<div class="storage-meter">' +
              '<div class="storage-meter-hd"><span>本地存储配额（IndexedDB 媒体分层已启用）</span><b>' + esc(fmtBytes(storStats.totalBytes)) + ' / 5 MB</b></div>' +
              '<div class="cw-progress-track"><div class="cw-progress-fill" style="width:' + Math.max(2, storStats.pct) + '%"></div></div>' +
              '<div class="storage-meter-foot"><span>核心 ' + esc(fmtBytes(storStats.coreBytes)) + ' · 缓存 ' + esc(fmtBytes(storStats.cacheBytes)) + ' · 媒体 ' + esc(fmtBytes(storStats.mediaBytes)) + '</span>' +
              '<button type="button" class="ap-link-btn" style="font-size:12.5px" data-act="clear-caches">清理缓存</button></div>' +
            '</div>' +
            '<div class="ios-action-stack">' +
              '<button class="ios-action-row" data-act="open-lan-share"><span>电脑局域网扫码快传（直传作业附件）</span>' + CHEV_SVG + '</button>' +
              '<button class="ios-action-row" data-act="export"><span>导出本地备份 (明文 JSON)</span>' + CHEV_SVG + '</button>' +
              '<button class="ios-action-row" data-act="export-encrypted"><span>导出加密备份 (AES-256-GCM 口令保护)</span>' + CHEV_SVG + '</button>' +
              '<button class="ios-action-row" data-act="import"><span>导入备份文件 (自动识别明文 / 加密)</span>' + CHEV_SVG + '</button>' +
              '<button class="ios-action-row" data-act="export-diagnostics"><span>导出脱敏诊断报告（不含密码/学号）</span>' + CHEV_SVG + '</button>' +
              '<button class="ios-action-row is-danger" data-act="wipe"><span>清空所有本地数据</span></button>' +
            '</div>' +
            (function () {
              var lc = readLastNativeCrash();
              if (!lc) return '';
              return '<div class="swr-banner" style="margin-top:10px"><span><i class="swr-dot" style="background:var(--danger)"></i>记录到上次原生异常（' + esc(lc.exception || 'Crash') + '），导出诊断报告会自动附带</span><button type="button" class="ap-link-btn" style="font-size:12.5px" data-act="clear-crash-log">清除</button></div>';
            })() +
            (nativeProvider ? '<div class="field-row" style="margin-top:10px"><span>只读签到安全探针</span><button class="mini is-neutral" data-act="security-probe">运行检查</button></div><pre id="securityResult" class="security-result" hidden></pre>' : '') +
          '</div>' +
        '</details>' +

        (function () {
          var ver = getAppVersionInfo();
          var hasUpd = !!(OTA.result && (OTA.result.apkAvailable || OTA.result.webAvailable));
          var sumRight = hasUpd
            ? '<span class="ota-dot"></span>发现新版本'
            : ('v' + ver.versionName + (ver.usingWebOta ? ' · 热更' : ''));
          var updCard = '';
          if (OTA.downloading) {
            var pct = clamp(Number(OTA.pct || 0), 0, 100);
            var progMeta = OTA.totalBytes > 0
              ? (fmtBytes(OTA.doneBytes) + ' / ' + fmtBytes(OTA.totalBytes) + ' (' + pct + '%)')
              : (OTA.doneBytes > 0 ? ('已下载 ' + fmtBytes(OTA.doneBytes)) : '正在连接更新源…');
            updCard = '<div class="ota-card"><div class="ota-card-hd"><b>' + (OTA.stage === 'web' ? '正在应用秒级 Web 热更新…' : '正在下载新版 APK…') + '</b><span>' + esc(progMeta) + '</span></div>' +
              '<div class="cw-progress-track"><div class="cw-progress-fill" style="width:' + pct + '%"></div></div></div>';
          } else if (OTA.error) {
            updCard = '<div class="ota-card is-err"><p class="note-line" style="margin:0;color:var(--danger-ink)">' + esc(OTA.error) + '</p></div>';
          } else if (hasUpd) {
            var isWeb = OTA.result.updateKind === 'web';
            var pkg = isWeb ? OTA.result.web : OTA.result.apk;
            var rem = OTA.result.remote || {};
            var shaShort = pkg && pkg.sha256 ? ('SHA-256: ' + String(pkg.sha256).slice(0, 12) + '…') : 'HTTPS 传输校验';
            var targetLabel = isWeb ? ('Web ' + (rem.webVersion || '')) : ('v' + (rem.versionName || ''));
            updCard = '<div class="ota-card">' +
              '<div class="ota-card-hd"><b>' + (isWeb ? '发现秒级 Web 热更新 · ' : '发现新版 APK · ') + esc(targetLabel) + '</b>' +
              '<span class="src is-brand">' + (isWeb ? '免重装' : (pkg && pkg.size ? fmtBytes(pkg.size) : '整包')) + '</span></div>' +
              (OTA.result.changelog ? '<div class="ota-notes">' + esc(OTA.result.changelog) + '</div>' : '') +
              '<div class="ota-card-foot"><span>' + esc(shaShort) + '</span>' +
                '<button type="button" class="mini is-solid" data-act="' + (isWeb ? 'ota-apply-web' : 'ota-apply-apk') + '">' + (isWeb ? '立即热更新' : '下载并安装') + '</button>' +
              '</div></div>';
          } else if (OTA.result && OTA.result.ok) {
            updCard = '<p class="note-line" style="margin:8px 0 4px;color:var(--green-ink)">✓ 当前已是最新版本（源：' + esc(OTA.result.source === 'github_api' ? 'GitHub Releases API' : 'OTA 清单') + '）</p>';
          }
          var curMirror = getOtaMirrorUrl();
          return '<details class="ios-fold" data-fold="about" data-cat="system" data-kw="关于 版本 ota 更新 热更新 镜像 签名"' + (SETTINGS_OPEN.about ? ' open' : '') + '>' +
            '<summary class="ios-fold-sum"><span class="ios-fold-title">关于与 OTA 更新</span><span class="ios-fold-meta">' + sumRight + CHEV_SVG + '</span></summary>' +
            '<div class="ios-fold-body">' +
              '<div class="ota-ver-head">' +
                '<div><b>GlassClass v' + esc(ver.versionName) + '</b><span>Build ' + esc(ver.versionCode) + ' · Web ' + esc(ver.activeWebVersion) + (ver.usingWebOta ? '（热更生效中）' : '（内置版）') + '</span></div>' +
                '<button type="button" class="mini is-solid" data-act="ota-check"' + (OTA.checking || OTA.downloading ? ' disabled' : '') + '>' + (OTA.checking ? '检查中…' : '检查更新') + '</button>' +
              '</div>' +
              updCard +
              (ver.usingWebOta ? '<div class="field-row" style="margin-top:8px"><span>热更新版本回退（支持崩溃自动回滚）</span><button type="button" class="mini is-neutral" data-act="ota-rollback">回滚内置版</button></div>' : '') +
              '<div class="field-row" style="margin-top:8px"><span>更新源线路（' + esc(ver.repo || DEFAULT_OTA_REPO) + '）</span><div class="ios-inline-seg">' +
                '<button type="button" data-act="ota-mirror-preset" data-mirror="" aria-pressed="' + (!curMirror) + '">直连 GitHub</button>' +
                '<button type="button" data-act="ota-mirror-preset" data-mirror="' + esc(DEFAULT_OTA_MIRROR) + '" aria-pressed="' + (!!curMirror) + '">镜像加速</button>' +
              '</div></div>' +
              '<label class="field" style="margin-top:8px"><span>OTA 清单地址（HTTPS，默认对接 ' + esc(ver.repo || DEFAULT_OTA_REPO) + '）</span><input id="otaFeedUrl" type="url" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="' + esc(DEFAULT_OTA_FEED) + '" value="' + esc(db.settings.otaFeedUrl || DEFAULT_OTA_FEED) + '"></label>' +
              '<label class="field"><span>GitHub 镜像前缀（选填，校园网直连慢时可填 https://gh-proxy.com/）</span><input id="otaMirrorUrl" type="url" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="留空直连 GitHub" value="' + esc(db.settings.otaMirrorUrl || '') + '"></label>' +
            '</div>' +
          '</details>';
        })() +
      '</div>' +
      '<p class="note-line">GlassClass v' + esc(getAppVersionInfo().versionName) + ' (Build ' + esc(getAppVersionInfo().versionCode) + ') · ' + (AUTH.state === 'authenticated' ? '畅课已连接' : '本地数据模式（local-demo）') + '</p></section>';
  }

  /* ==========================================================================
     Interactive Sheets (Detail, Search, Forum, Bulletin, Homework, Forms)
     ========================================================================== */
  function openTtConflictModal(cid) {
    var cl = TT_CONFLICTS[cid];
    if (!cl || !cl.items || !cl.items.length) return;
    var m = $('#modal'), labels = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    var dayStr = labels[cl.weekday] || ('周' + cl.weekday);
    m.querySelector('h3').textContent = '同时间冲突（' + dayStr + ' 第 ' + cl.minStart + '-' + cl.maxEnd + ' 节 · ' + cl.items.length + ' 项）';
    m.querySelector('.sheet-actions').innerHTML =
      '<div class="tt-conflict-list">' + cl.items.map(function (ev) {
        if (ev.kind === 'exam') {
          var ex = ev.raw;
          var em = [ex.date, ex.time, ex.room, ex.seat ? ('座号 ' + ex.seat) : ''].filter(Boolean).join(' · ');
          return '<button type="button" class="tt-conflict-card is-exam" data-act="tt-exam" ' +
            'data-course="' + esc(ex.course) + '" data-date="' + esc(ex.date) + '" data-time="' + esc(ex.time) + '" data-room="' + esc(ex.room) + '" data-seat="' + esc(ex.seat) + '" data-type="' + esc(ex.type) + '" data-countdown="' + esc(ex.countdown) + '">' +
            '<b>考 · ' + esc(ex.course) + '</b><span>' + esc(em || ('第 ' + ev.start + '-' + ev.end + ' 节')) + '</span></button>';
        }
        var e = ev.raw, ci = courseColorIdx(e.name);
        var cm = ['第 ' + ev.start + '-' + ev.end + ' 节', e.room, e.teacher, ttWeeksText(e)].filter(Boolean).join(' · ');
        return '<button type="button" class="tt-conflict-card" style="--cc-bar:var(--cc-' + ci + '-bar)" data-act="tt-course" ' +
          'data-name="' + esc(e.name) + '" data-room="' + esc(e.room || '') + '" data-teacher="' + esc(e.teacher || '') + '" data-weekday="' + esc(e.weekday) + '" data-start="' + esc(e.start) + '" data-end="' + esc(e.end) + '" data-weeks="' + esc(ttWeeksText(e)) + '">' +
          '<b>' + esc(e.name) + '</b><span>' + esc(cm) + '</span></button>';
      }).join('') + '</div>' +
      '<div class="row-btns"><button class="btn btn-primary" data-act="cancel">完成</button></div>';
    m._onSave = null; m.dataset.context = 'tt-conflict'; showModal();
  }
  function matchCourseByName(name) {
    var key = String(name || '').replace(/[（(][^）)]*[）)]|\s+/g, '').toLowerCase();
    if (!key) return null;
    var pool = (REMOTE.courses || []).concat(db.courses || []);
    for (var i = 0; i < pool.length; i++) {
      var n = String(pool[i].name || '').replace(/[（(][^）)]*[）)]|\s+/g, '').toLowerCase();
      if (n && n === key) return pool[i];
    }
    for (var j = 0; j < pool.length; j++) {
      var n2 = String(pool[j].name || '').replace(/[（(][^）)]*[）)]|\s+/g, '').toLowerCase();
      if (n2 && (n2.indexOf(key) > -1 || key.indexOf(n2) > -1)) return pool[j];
    }
    return null;
  }
  function openBellScheduleModal() {
    var sc = readScheduleConfig();
    var m = $('#modal');
    m.querySelector('h3').textContent = '自定义 1–12 节作息时间';
    var rows = sc.periods.map(function (p, i) {
      return '<div class="bell-edit-row"><b>第 ' + (i + 1) + ' 节</b>' +
        '<input name="s' + i + '" value="' + esc(p[0]) + '" placeholder="08:00">' +
        '<span>–</span>' +
        '<input name="e' + i + '" value="' + esc(p[1]) + '" placeholder="08:45"></div>';
    }).join('');
    m.querySelector('.sheet-actions').innerHTML =
      '<div class="bell-edit-grid">' + rows + '</div>' +
      '<p class="note-line">格式 HH:MM，保存后立即更新周课表时间轴、课前提醒与 .ics 导出。</p>' +
      '<div class="row-btns"><button class="btn btn-secondary" data-act="cancel">取消</button><button class="btn btn-primary" data-act="save">保存作息</button></div>';
    m.dataset.context = 'bell-editor';
    m._onSave = function (v) {
      var nextPeriods = [];
      for (var i = 0; i < 12; i++) {
        var sMin = parseHHMM(v['s' + i], parseHHMM(sc.periods[i][0], 480));
        var eMin = parseHHMM(v['e' + i], sMin + 45);
        if (eMin <= sMin) eMin = Math.min(1435, sMin + 45);
        nextPeriods.push([fmtHHMM(sMin), fmtHHMM(eMin)]);
      }
      sc.periods = nextPeriods;
      saveScheduleConfig(sc);
      render(); toast('自定义作息时间已生效');
    };
    showModal();
  }
  function openDayOverrideModal() {
    openForm('添加节假日放假或调休补课', [
      { label: '日期（YYYY-MM-DD）', name: 'date' },
      { label: '当日排课方式', name: 'asWeekday', type: 'select', options: [
        { value: '0', label: '放假（当日无课，跳过提醒）' },
        { value: '1', label: '按周一课表补课' },
        { value: '2', label: '按周二课表补课' },
        { value: '3', label: '按周三课表补课' },
        { value: '4', label: '按周四课表补课' },
        { value: '5', label: '按周五课表补课' },
        { value: '6', label: '按周六课表补课' },
        { value: '7', label: '按周日课表补课' }
      ] },
      { label: '备注（选填，如 国庆放假 / 五一调休）', name: 'label' }
    ], { date: isoDateLocal(new Date()), asWeekday: '0', label: '' }, function (v) {
      var dt = String(v.date || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dt)) { toast('请输入 YYYY-MM-DD 格式日期'); return false; }
      var sc = readScheduleConfig();
      sc.dayOverrides = sc.dayOverrides.filter(function (o) { return o.date !== dt; });
      sc.dayOverrides.push({ date: dt, asWeekday: clamp(Number(v.asWeekday) || 0, 0, 7), label: String(v.label || '').trim() });
      sc.dayOverrides.sort(function (a, b) { return a.date.localeCompare(b.date); });
      saveScheduleConfig(sc);
      render(); toast('已保存单日调休规则');
    });
  }
  function openTermArchivesModal() {
    var list = readTermArchives();
    var m = $('#modal');
    m.querySelector('h3').textContent = '历史学期归档';
    var curTt = readTimetable();
    var rows = list.length
      ? '<div class="ap-group" style="margin-top:10px"><ul class="ap-list">' + list.map(function (a) {
          var active = VIEWING_ARCHIVE_ID === a.id;
          return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(a.label) + (active ? ' · 浏览中' : '') + '</b>' +
            '<span class="ap-row-sub">' + esc(a.entryCount + ' 个课程块 · ' + (a.examCount || 0) + ' 场考试 · ' + fmt(a.archivedAt)) + '</span></div>' +
            '<div class="ap-row-actions">' +
              '<button type="button" class="mini ' + (active ? 'is-neutral' : 'is-solid') + '" data-act="term-archive-view" data-id="' + esc(a.id) + '">' + (active ? '当前' : '查看') + '</button>' +
              '<button type="button" class="mini is-neutral" data-act="term-archive-del" data-id="' + esc(a.id) + '">删除</button>' +
            '</div></li>';
        }).join('') + '</ul></div>'
      : '<p class="note-line">暂无历史学期归档。导入新学期课表时会自动归档上学期，或点击下方手动归档当前课表。</p>';
    m.querySelector('.sheet-actions').innerHTML =
      '<div class="chips">' +
        (curTt && curTt.entries && curTt.entries.length ? '<button type="button" class="chip" data-act="term-archive-now">+ 归档当前课表</button>' : '') +
        (VIEWING_ARCHIVE_ID ? '<button type="button" class="chip" data-act="term-archive-exit">返回当前学期</button>' : '') +
      '</div>' + rows +
      '<div class="row-btns" style="margin-top:14px"><button class="btn btn-primary" data-act="cancel">完成</button></div>';
    m._onSave = null; m.dataset.context = 'term-archives'; showModal();
  }
  function openTtCourse(d) {
    var m = $('#modal'), labels = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    var dayStr = labels[Number(d.weekday)] || ('周' + d.weekday);
    var cname = d.name || '课程详情';
    var muted = isCourseMuted(cname);
    var cleanRoom = String(d.room || '').replace(/[-_]?[（(]?(本科|研究生|多媒体)[）)]?/g, '').trim();
    var liveSess = getLiveClassSession();
    var liveBadge = (liveSess && liveSess.entry && normCourseKey(liveSess.entry.name) === normCourseKey(cname))
      ? (liveSess.state === 'in-class' ? ('正在上课 · 剩 ' + liveSess.remainMin + ' 分钟') : (liveSess.untilMin + ' 分钟后上课'))
      : '';
    m.querySelector('h3').textContent = cname;
    m.querySelector('.sheet-actions').innerHTML =
      '<div class="tt-detail">' +
        '<p><span>时间</span><b>' + esc(dayStr) + ' 第 ' + esc(d.start) + '-' + esc(d.end) + ' 节' + (BELL_STARTS[Number(d.start)] ? (' · ' + BELL_STARTS[Number(d.start)]) : '') + '</b></p>' +
        (liveBadge ? '<p><span>当前状态</span><b style="color:var(--aui-primary)">' + esc(liveBadge) + '</b></p>' : '') +
        '<p><span>教室</span>' + (cleanRoom ? ('<button type="button" class="copy-room-chip" data-act="copy-code" data-code="' + esc(cleanRoom) + '">' + esc(cleanRoom) + ' · 复制</button>') : '<b>未填写</b>') + '</p>' +
        '<p><span>教师</span><b>' + esc(d.teacher || '未填写') + '</b></p>' +
        '<p><span>周次</span><b>' + esc(d.weeks || '') + '</b></p>' +
      '</div>' +
      '<div class="tt-quick-links">' +
        '<button type="button" class="tt-qlink" data-act="tt-deep-courseware" data-name="' + esc(cname) + '">本课课件</button>' +
        '<button type="button" class="tt-qlink" data-act="tt-deep-homework" data-name="' + esc(cname) + '">本课作业</button>' +
        '<button type="button" class="tt-qlink" data-act="tt-deep-note" data-name="' + esc(cname) + '">记随记</button>' +
        '<button type="button" class="tt-qlink" data-act="tt-deep-live" data-name="' + esc(cname) + '">看直播</button>' +
      '</div>' +
      '<div class="row-btns"><button type="button" class="btn btn-secondary" data-act="toggle-course-mute" data-name="' + esc(cname) + '">' + (muted ? '已静音提醒 · 点此恢复' : '静音此课提醒') + '</button><button class="btn btn-primary" data-act="cancel">完成</button></div>';
    m._onSave = null; m.dataset.context = 'tt-course'; showModal();
  }
  function openTtExam(d) {
    var m = $('#modal');
    var cleanVenue = String(d.room || '').replace(/[-_]?[（(]?(本科|研究生|多媒体)[）)]?/g, '').trim();
    m.querySelector('h3').textContent = d.course || '考试详情';
    m.querySelector('.sheet-actions').innerHTML =
      '<div class="tt-detail">' +
        '<p><span>考试科目</span><b>' + esc(d.course || '未命名科目') + '</b></p>' +
        '<p><span>考试日期</span><b>' + esc(d.date || '待定') + '</b></p>' +
        '<p><span>考试时间</span><b>' + esc(d.time || '待定') + '</b></p>' +
        '<p><span>考场地点</span>' + (cleanVenue ? ('<button type="button" class="copy-room-chip" data-act="copy-code" data-code="' + esc(cleanVenue) + '">' + esc(cleanVenue) + ' · 复制</button>') : '<b>未填写</b>') + '</p>' +
        (d.seat ? '<p><span>座位号</span><b>' + esc(d.seat) + '</b></p>' : '') +
        (d.type ? '<p><span>考试类型</span><b>' + esc(d.type) + '</b></p>' : '') +
        (d.countdown ? '<p><span>状态</span><b style="color:var(--danger-ink)">' + esc(d.countdown) + '</b></p>' : '') +
      '</div><div class="row-btns"><button type="button" class="btn btn-secondary" data-act="cancel">关闭</button><button type="button" class="btn btn-primary" data-act="open-exam-desk" data-course="' + esc(d.course || '') + '">进入单科复习台</button></div>';
    m._onSave = null; m.dataset.context = 'tt-exam'; showModal();
  }
  function openGlobalSearch(instant) {
    var m = $('#modal');
    m.querySelector('h3').textContent = '全库搜索与指令';
    var quickCmds =
      '<div class="cmd-section-label">快捷指令</div>' +
      '<button class="cmd-item" data-act="cmd-lan-share"><span>电脑局域网扫码快传</span><span class="cmd-item-sub">快传</span></button>' +
      '<button class="cmd-item" data-act="cmd-qr"><span>扫码签到</span><span class="cmd-item-sub">签到</span></button>' +
      '<button class="cmd-item" data-act="search-go" data-target="sprint"><span>期末冲刺看板</span><span class="cmd-item-sub">冲刺</span></button>' +
      '<button class="cmd-item" data-act="search-go" data-target="timetable"><span>打开课程表</span><span class="cmd-item-sub">课表</span></button>' +
      '<button class="cmd-item" data-act="search-go" data-target="freerooms"><span>空教室自习快查</span><span class="cmd-item-sub">空教室</span></button>' +
      '<button class="cmd-item" data-act="search-go" data-target="grades"><span>成绩单、搜索与 GPA 推演</span><span class="cmd-item-sub">绩点</span></button>' +
      '<button class="cmd-item" data-act="cmd-buddy"><span>搭子课表空档比对</span><span class="cmd-item-sub">搭子</span></button>' +
      '<button class="cmd-item" data-act="cmd-ics"><span>导出标准 .ics 系统日历</span><span class="cmd-item-sub">.ics</span></button>' +
      '<button class="cmd-item" data-act="cmd-flashcards"><span>闪卡复习工坊（SM-2）</span><span class="cmd-item-sub">闪卡</span></button>' +
      '<button class="cmd-item" data-act="cmd-receipts"><span>作业提交回执保险箱</span><span class="cmd-item-sub">回执</span></button>' +
      '<button class="cmd-item" data-act="cmd-school-adapter"><span>切换院校教务适配器</span><span class="cmd-item-sub">院校</span></button>' +
      '<button class="cmd-item" data-act="cmd-enc-backup"><span>导出 AES-256 加密备份</span><span class="cmd-item-sub">加密</span></button>' +
      '<button class="cmd-item" data-act="cmd-clear-cache"><span>一键清理本地缓存</span><span class="cmd-item-sub">清理</span></button>' +
      '<button class="cmd-item" data-act="cmd-capsule-preview"><span>预览 Flyme 实况胶囊</span><span class="cmd-item-sub">实况</span></button>' +
      '<button class="cmd-item" data-act="search-go" data-target="resources"><span>打开云端与离线资源库</span><span class="cmd-item-sub">云盘</span></button>' +
      '<button class="cmd-item" data-act="cmd-theme"><span>切换深色 / 浅色外观</span><span class="cmd-item-sub">外观</span></button>' +
      '<button class="cmd-item" data-act="search-go" data-target="settings"><span>账号、提醒与微件设置</span><span class="cmd-item-sub">设置</span></button>';
    m.querySelector('.sheet-actions').innerHTML =
      '<div class="search-wrap" style="margin-bottom:10px">' + SEARCH_SVG +
      '<input class="search-input" id="globalSearchInput" placeholder="搜索课程、课件、考试、随记正文、#标签、闪卡、空教室…" autocomplete="off"></div>' +
      '<div id="globalSearchResults">' + quickCmds + '</div>';
    m._onSave = null; showModal({ instant: !!instant });
    var inp = document.getElementById('globalSearchInput');
    if (inp) {
      setTimeout(function () { try { inp.focus(); } catch (e) { } }, instant ? 10 : 100);
      inp.oninput = function () {
        var q = String(inp.value || '').trim(), box = document.getElementById('globalSearchResults');
        if (!box) return;
        if (!q) { box.innerHTML = quickCmds; return; }
        var res = globalSearchAll(q);
        if (!res.total) { box.innerHTML = '<div class="empty">未找到匹配内容</div>'; return; }
        var parts = [];
        if (res.courses.length) {
          parts.push('<div class="cmd-section-label">课程 (' + res.courses.length + ')</div>' + res.courses.slice(0, 4).map(function (c) {
            return '<button class="cmd-item" data-act="search-open-course" data-id="' + esc(c.id) + '"><span>' + esc(c.name) + '</span><span class="cmd-item-sub">' + esc(c.code || '课程') + '</span></button>';
          }).join(''));
        }
        if (res.files.length) {
          parts.push('<div class="cmd-section-label">课件与离线文件 (' + res.files.length + ')</div>' + res.files.slice(0, 4).map(function (f) {
            var sub = f.offline ? '离线' : (f.total ? ('读至 ' + f.page + '/' + f.total) : '课件');
            return f.offline
              ? '<button class="cmd-item" data-act="open-offline-cw" data-path="' + esc(f.localPath) + '" data-name="' + esc(f.name) + '"><span>' + esc(f.name) + '</span><span class="cmd-item-sub">' + esc(sub) + '</span></button>'
              : '<button class="cmd-item" data-act="search-go" data-target="resources"><span>' + esc(f.name) + '</span><span class="cmd-item-sub">' + esc(sub) + '</span></button>';
          }).join(''));
        }
        if (res.exams.length) {
          parts.push('<div class="cmd-section-label">考试与考场 (' + res.exams.length + ')</div>' + res.exams.slice(0, 4).map(function (ex) {
            return '<button class="cmd-item" data-act="tt-exam" data-course="' + esc(ex.course) + '" data-date="' + esc(ex.date) + '" data-time="' + esc(ex.time) + '" data-room="' + esc(ex.room) + '" data-seat="' + esc(ex.seat) + '"><span>' + esc(ex.course) + '</span><span class="cmd-item-sub">' + esc([ex.date, ex.room].filter(Boolean).join(' · ') || '考试') + '</span></button>';
          }).join(''));
        }
        if (res.work.length) {
          parts.push('<div class="cmd-section-label">作业与待办 (' + res.work.length + ')</div>' + res.work.slice(0, 4).map(function (w) {
            return '<button class="cmd-item" data-act="search-go" data-target="assignments"><span>' + esc(w.title) + '</span><span class="cmd-item-sub">' + esc(w.course || (w.done ? '已完成' : '待完成')) + '</span></button>';
          }).join(''));
        }
        if (res.notes.length) {
          parts.push('<div class="cmd-section-label">随记 (' + res.notes.length + ')</div>' + res.notes.slice(0, 4).map(function (hit) {
            return '<button class="cmd-item" data-act="search-go" data-target="notes"><span>' + esc(hit.note.title || '随记') + (hit.snippet ? (' · ' + esc(hit.snippet)) : '') + '</span><span class="cmd-item-sub">随记</span></button>';
          }).join(''));
        }
        if (res.flashcards.length) {
          parts.push('<div class="cmd-section-label">复习闪卡 (' + res.flashcards.length + ')</div>' + res.flashcards.slice(0, 3).map(function (fc) {
            return '<button class="cmd-item" data-act="cmd-flashcards"><span>' + esc(fc.front) + '</span><span class="cmd-item-sub">' + esc(fc.course || '闪卡') + '</span></button>';
          }).join(''));
        }
        if (res.rooms.length) {
          parts.push('<div class="cmd-section-label">空教室 (' + res.rooms.length + ')</div>' + res.rooms.slice(0, 3).map(function (rm) {
            return '<button class="cmd-item" data-act="search-go" data-target="freerooms"><span>' + esc(rm.room) + '</span><span class="cmd-item-sub">' + esc([rm.building, rm.seats ? (rm.seats + '座') : ''].filter(Boolean).join(' · ')) + '</span></button>';
          }).join(''));
        }
        box.innerHTML = parts.join('');
      };
    }
  }
  function openJoinCourseModal() {
    openForm('课程码加入课程', [{ label: '输入老师提供的课程邀请码', name: 'code' }], {}, function (v) {
      var code = String(v.code || '').trim();
      if (!code) { toast('请输入课程码'); return false; }
      if (!nativeProvider || !nativeProvider.joinCourseByAccessCode) { toast('请先登录畅课账号'); return false; }
      toast('正在加入课程…');
      nativeProvider.joinCourseByAccessCode(code).then(function () { toast('已成功加入课程'); loadRemote(); }).catch(function (e) { toast('加入失败：' + errText(e)); });
    });
  }
  async function openForumCategory(catId, title) {
    if (!nativeProvider) { toast('原生连接不可用'); return; }
    var m = $('#modal'); m.querySelector('h3').textContent = title || '讨论区';
    m.querySelector('.sheet-actions').innerHTML = '<div class="empty">正在加载主题列表…</div>';
    m._onSave = null; showModal();
    try {
      var res = await nativeProvider.apiGet('/api/forum/categories/' + encodeURIComponent(catId));
      var topics = pickList(res && res.data, ['topics', 'result', 'items', 'data']);
      var html = '<div class="row-btns" style="margin:0 0 10px"><button class="btn btn-primary" data-act="new-topic" data-cat="' + esc(catId) + '" data-title="' + esc(title) + '">+ 发表新主题</button><button class="btn btn-secondary" data-act="cancel">关闭</button></div>';
      if (!topics.length) html += '<div class="empty">暂无讨论主题，欢迎发表第一帖</div>';
      else {
        html += '<div class="ap-group"><ul class="ap-list">' + topics.map(function (t) {
          var tid = pick(t.id, t.topic_id), author = (t.created_by && t.created_by.name) || t.author_name || '';
          var meta = [author, fmt(pick(t.created_at, t.updated_at))].filter(Boolean).join(' · ');
          return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(t.title || '无标题') + '</b><span class="ap-row-sub">' + esc(meta || '讨论主题') + '</span></div><button class="mini" data-act="open-topic" data-id="' + esc(tid) + '">查看</button></li>';
        }).join('') + '</ul></div>';
      }
      m.querySelector('.sheet-actions').innerHTML = html;
    } catch (e) { m.querySelector('.sheet-actions').innerHTML = '<div class="inline-retry">加载失败：' + esc(errText(e)) + '</div><div class="row-btns"><button class="btn btn-secondary" data-act="cancel">关闭</button></div>'; }
  }
  async function openTopicDetail(topicId) {
    if (!nativeProvider) return;
    var m = $('#modal'); m.querySelector('h3').textContent = '主题详情';
    m.querySelector('.sheet-actions').innerHTML = '<div class="empty">正在加载讨论内容…</div>';
    m._onSave = null; showModal();
    try {
      var res = await nativeProvider.apiGet('/api/topics/' + encodeURIComponent(topicId));
      var t = (res && res.data && (res.data.topic || res.data)) || {}, replies = pickList(res && res.data, ['replies', 'comments']);
      var stripHtml = function (h) { return String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); };
      m.querySelector('h3').textContent = t.title || '主题详情';
      var html = '<p style="margin:0 0 10px;white-space:pre-wrap;line-height:1.6;color:var(--ink)">' + esc(stripHtml(t.content) || '（无正文）') + '</p>' +
        '<div class="chips"><button class="chip" data-act="like-topic" data-id="' + esc(topicId) + '">点赞 (' + Number(t.like_count || 0) + ')</button></div>' +
        '<label class="field"><span>发表回复</span><textarea id="topicReplyInput" rows="3" placeholder="输入回复内容…"></textarea></label>' +
        '<div class="row-btns"><button class="btn btn-secondary" data-act="cancel">关闭</button><button class="btn btn-primary" data-act="reply-topic" data-id="' + esc(topicId) + '">发送回复</button></div>';
      if (replies.length) {
        html += '<div style="margin-top:14px">' + secHead(replies.length + ' 条回复') + '<div class="ap-group"><ul class="ap-list">' +
          replies.map(function (r) { var who = (r.created_by && r.created_by.name) || r.author_name || '同学'; return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(who) + '</b><span class="ap-row-sub">' + esc(stripHtml(r.content)) + '</span></div></li>'; }).join('') +
        '</ul></div></div>';
      }
      m.querySelector('.sheet-actions').innerHTML = html;
    } catch (e) { m.querySelector('.sheet-actions').innerHTML = '<div class="inline-retry">加载失败：' + esc(errText(e)) + '</div><div class="row-btns"><button class="btn btn-secondary" data-act="cancel">关闭</button></div>'; }
  }
  function openNewTopicForm(catId, catTitle) {
    openForm('发表主题 · ' + (catTitle || '讨论区'), [{ label: '主题标题', name: 'title' }, { label: '正文内容', name: 'content' }], {}, function (v) {
      if (!String(v.title || '').trim()) { toast('请填写标题'); return false; }
      nativeProvider.createTopic(catId, v.title, v.content).then(function () { toast('已发表新主题'); openForumCategory(catId, catTitle); }).catch(function (e) { toast('发帖失败：' + errText(e)); });
      return true;
    });
  }
  async function openBulletinDetail(bulletinId, title) {
    if (!nativeProvider) return;
    var m = $('#modal'); m.querySelector('h3').textContent = title || '课程公告';
    m.querySelector('.sheet-actions').innerHTML = '<div class="empty">正在读取公告正文…</div>';
    m._onSave = null; showModal();
    try {
      var res = await nativeProvider.apiGet('/api/course/bulletins/' + encodeURIComponent(bulletinId)).catch(function () { return null; });
      var b = (res && res.data && (res.data.bulletin || res.data)) || {};
      var rawText = String(b.content || b.body || '').replace(/<[^>]+>/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      if (nativeProvider.markBulletinRead) nativeProvider.markBulletinRead(bulletinId).catch(function () { });
      m.querySelector('.sheet-actions').innerHTML = '<p style="margin:0 0 8px;white-space:pre-wrap;line-height:1.65;color:var(--ink)">' + esc(rawText || '暂无详细正文') + '</p>' +
        '<p class="note-line">' + esc(fmt(pick(b.created_at, b.updated_at)) || '已标记为已读') + '</p><div class="row-btns"><button class="btn btn-primary" data-act="cancel">我知道了</button></div>';
    } catch (e) { m.querySelector('.sheet-actions').innerHTML = '<div class="inline-retry">加载失败：' + esc(errText(e)) + '</div><div class="row-btns"><button class="btn btn-secondary" data-act="cancel">关闭</button></div>'; }
  }

  /* ---------- Homework Detail & Multi-Attachment Submission ---------- */
  var HW_DRAFT = { id: null, title: '', desc: '', attachments: [], uploading: false, cloudOpen: false };
  function renderHwAttachments() {
    var box = document.getElementById('hwAttachBox'); if (!box) return;
    if (!HW_DRAFT.attachments.length) {
      box.innerHTML = HW_DRAFT.uploading ? '<p class="note-line" style="color:var(--brand-ink)">正在上传附件到畅课服务器…</p>' : '<p class="note-line">尚未添加附件（支持 PDF / Word / PPT / ZIP / 图片，单文件上限 64MB）</p>';
      return;
    }
    var pf = validateHomeworkPreflight(HW_DRAFT.attachments, 'ok');
    var totalBytes = HW_DRAFT.attachments.reduce(function (acc, f) { return acc + Number(f.size || 0); }, 0);
    var statusBanner = pf.errors.length
      ? '<p class="note-line preflight-err">✕ 预检未通过：' + esc(pf.errors.join('；')) + '</p>'
      : (pf.warnings.length
          ? '<p class="note-line preflight-warn">⚠ 预检提示：' + esc(pf.warnings.join('；')) + '</p>'
          : '<p class="note-line" style="margin-top:4px;color:var(--green-ink)">✓ 提交前校验通过：共 ' + HW_DRAFT.attachments.length + ' 个附件' + (totalBytes ? (' · 合计 ' + fmtBytes(totalBytes)) : '') + '</p>');
    box.innerHTML = '<div class="attach-list">' + HW_DRAFT.attachments.map(function (f, idx) {
      var st = (pf.items[idx] && pf.items[idx].status) || 'ok';
      var mark = st === 'error' ? '<i class="pf-dot is-err">✕</i>' : (st === 'warn' ? '<i class="pf-dot is-warn">!</i>' : '<i class="pf-dot is-ok">✓</i>');
      return '<div class="attach-chip is-' + st + '"><span>' + mark + esc(f.name) + (f.size ? ' (' + fmtBytes(f.size) + ')' : '') + '</span><button type="button" data-act="hw-rm-attach" data-idx="' + idx + '" aria-label="移除附件">×</button></div>';
    }).join('') + '</div>' + statusBanner +
    (HW_DRAFT.uploading ? '<p class="note-line" style="color:var(--brand-ink)">正在上传新附件…</p>' : '');
  }
  function stripHtmlKeepBreaks(html) {
    if (!html) return '';
    return String(html).replace(/<\s*br\s*\/?>/gi, '\n').replace(/<\/\s*(p|div|li|h[1-6])\s*>/gi, '\n').replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/\n{3,}/g, '\n\n').trim();
  }
  function loadHomeworkTeacherDetail(id) {
    var box = document.getElementById('hwTeacherDetail');
    if (!box || !nativeProvider || !nativeProvider.apiGet || !id) return;
    box.innerHTML = '<p class="note-line" style="margin:4px 0 8px">正在读取作业要求与老师附件…</p>';
    function renderDetail(desc, files) {
      var target = document.getElementById('hwTeacherDetail');
      if (!target || String(HW_DRAFT.id) !== String(id)) return;
      HW_DRAFT.desc = desc || '';
      if (!desc && !files.length) { target.innerHTML = ''; return; }
      var html = '<div style="margin:6px 0 12px;padding:12px 14px;border-radius:14px;background:var(--fill-3);border:1px solid var(--sep)">';
      if (desc) {
        html += '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px">' +
          '<span style="font-size:12px;font-weight:600;color:var(--ink-2)">作业要求</span>' +
          '<button type="button" class="mini is-neutral" style="height:26px;font-size:11.5px;padding:0 10px" data-act="hw-ai-split">拆解为待办子步骤</button>' +
        '</div>' +
        '<div style="font-size:13.5px;line-height:1.55;color:var(--ink);white-space:pre-wrap;max-height:140px;overflow:auto">' + esc(desc) + '</div>';
      }
      if (files.length) {
        html += '<div style="font-size:12px;font-weight:600;color:var(--ink-2);margin:' + (desc ? '10px' : '0') + ' 0 6px">老师下发的附件（' + files.length + '）</div><div style="display:flex;flex-direction:column;gap:6px">' +
          files.map(function (f) {
            var fname = f.title || f.name || ('附件 #' + f.id);
            return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:10px;background:var(--surface);border:1px solid var(--sep)">' +
              '<div style="min-width:0;flex:1"><b style="display:block;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(fname) + '</b>' + (f.size ? '<span style="font-size:11.5px;color:var(--ink-2)">' + esc(fmtBytes(f.size)) + '</span>' : '') + '</div>' +
              '<div class="ap-row-actions"><button type="button" class="mini" data-act="preview-upload" data-id="' + esc(f.id) + '" data-ref="' + esc(f.refId || f.id) + '" data-name="' + esc(fname) + '">预览</button>' +
              '<button type="button" class="mini is-neutral" data-act="download-upload" data-id="' + esc(f.id) + '" data-ref="' + esc(f.refId || f.id) + '" data-name="' + esc(fname) + '">下载</button></div></div>';
          }).join('') + '</div>';
      }
      html += '</div>'; target.innerHTML = html;
    }
    nativeProvider.apiGet('/api/activities/' + encodeURIComponent(id)).then(function (res) {
      var act = (res && res.data && typeof res.data === 'object' && !Array.isArray(res.data)) ? res.data : res;
      var desc = stripHtmlKeepBreaks(pick(act && act.data && act.data.description, act && act.description, act && act.content, res && res.description));
      var files = extractCoursewareUploads(act);
      if (files.length) { renderDetail(desc, files); return; }
      nativeProvider.apiGet('/api/activities/' + encodeURIComponent(id) + '/upload_references').then(function (refRes) { renderDetail(desc, extractCoursewareUploads(refRes)); }).catch(function () { renderDetail(desc, []); });
    }).catch(function () { var target = document.getElementById('hwTeacherDetail'); if (target && String(HW_DRAFT.id) === String(id)) target.innerHTML = ''; });
  }
  function loadHomeworkSubmissionFeedback(id) {
    var box = document.getElementById('hwGradeFeedback');
    if (!box || !nativeProvider || !nativeProvider.apiGet || !id) return;
    function renderFb(fb) {
      var target = document.getElementById('hwGradeFeedback');
      if (!target || String(HW_DRAFT.id) !== String(id)) return;
      if (!fb) { target.innerHTML = ''; return; }
      var scoreBadge = fb.score
        ? '<span class="hw-score-pill">' + esc(fb.score) + (fb.fullScore ? (' / ' + esc(fb.fullScore)) : ' 分') + '</span>'
        : '<span class="src">' + esc(fb.statusLabel) + '</span>';
      var filesHtml = '';
      if (fb.markedUploads && fb.markedUploads.length) {
        filesHtml += '<div style="font-size:12px;font-weight:600;color:var(--ink-2);margin:8px 0 4px">老师批注附件（' + fb.markedUploads.length + '）</div>' +
          fb.markedUploads.map(function (f) {
            return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:8px;background:var(--bg);margin-top:4px">' +
              '<span style="font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(f.title) + '</span>' +
              '<button type="button" class="mini" data-act="preview-upload" data-id="' + esc(f.id) + '" data-ref="' + esc(f.refId || f.id) + '" data-name="' + esc(f.title) + '">预览</button></div>';
          }).join('');
      }
      if (fb.myUploads && fb.myUploads.length) {
        filesHtml += '<div style="font-size:12px;font-weight:600;color:var(--ink-2);margin:8px 0 4px">我已提交的附件（' + fb.myUploads.length + '）</div>' +
          fb.myUploads.map(function (f) {
            return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:8px;background:var(--bg);margin-top:4px">' +
              '<span style="font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(f.title) + '</span>' +
              '<button type="button" class="mini is-neutral" data-act="preview-upload" data-id="' + esc(f.id) + '" data-ref="' + esc(f.refId || f.id) + '" data-name="' + esc(f.title) + '">查看</button></div>';
          }).join('');
      }
      target.innerHTML = '<div class="hw-feedback-card">' +
        '<div class="hw-feedback-hd"><b>批改与提交记录 · ' + esc(fb.statusLabel) + '</b>' + scoreBadge + '</div>' +
        (fb.submittedAt ? '<div style="font-size:12px;color:var(--ink-3)">提交时间：' + esc(fmt(fb.submittedAt)) + '</div>' : '') +
        (fb.comment ? '<div class="hw-comment-box">老师评语：' + esc(fb.comment) + '</div>' : '') +
        filesHtml +
      '</div>';
    }
    nativeProvider.apiGet('/api/activities/' + encodeURIComponent(id) + '/submissions').then(function (res) {
      var fb = parseSubmissionFeedback(res && res.data ? res.data : res);
      if (fb) { renderFb(fb); return; }
      return nativeProvider.apiGet('/api/activities/' + encodeURIComponent(id) + '/student-submission').then(function (r2) {
        renderFb(parseSubmissionFeedback(r2 && r2.data ? r2.data : r2));
      });
    }).catch(function () {
      nativeProvider.apiGet('/api/activities/' + encodeURIComponent(id) + '/student-submission').then(function (r2) {
        renderFb(parseSubmissionFeedback(r2 && r2.data ? r2.data : r2));
      }).catch(function () { });
    });
  }
  var NOTE_DRAFT_KEY = 'glassclass.draft.note.v1';
  var HW_DRAFT_KEY = 'glassclass.draft.hw.v1';
  var LAN_ATTACH_TARGET_HW = false;

  function readNoteDraft() { return readJson(NOTE_DRAFT_KEY, null); }
  function saveNoteDraft(d) {
    if (!d || (!String(d.title || '').trim() && !String(d.body || '').trim())) {
      try { storage.removeItem(NOTE_DRAFT_KEY); } catch (e) { }
      return;
    }
    saveJson(NOTE_DRAFT_KEY, { title: String(d.title || ''), courseId: String(d.courseId || ''), body: String(d.body || ''), at: Date.now() });
  }
  function clearNoteDraft() { try { storage.removeItem(NOTE_DRAFT_KEY); } catch (e) { } }

  function readHwDraftText(hwId) {
    var map = readJson(HW_DRAFT_KEY, {}) || {};
    var item = map[String(hwId || '')];
    return (item && typeof item.comment === 'string') ? item.comment : '';
  }
  function saveHwDraftText(hwId, comment) {
    var map = readJson(HW_DRAFT_KEY, {}) || {};
    var k = String(hwId || '');
    if (!String(comment || '').trim()) delete map[k];
    else map[k] = { comment: String(comment), at: Date.now() };
    saveJson(HW_DRAFT_KEY, map);
  }
  function clearHwDraftText(hwId) {
    var map = readJson(HW_DRAFT_KEY, {}) || {};
    delete map[String(hwId || '')];
    saveJson(HW_DRAFT_KEY, map);
  }

  function exportReceiptCardPng(rcpt) {
    if (!rcpt) return false;
    var filesStr = (rcpt.files && rcpt.files.length) ? rcpt.files.map(function (f) { return f.name; }).join('、') : '纯正文作答';
    try {
      var canvas = document.createElement('canvas');
      canvas.width = 960; canvas.height = 540;
      var ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no-canvas');
      ctx.fillStyle = '#F5F5F7'; ctx.fillRect(0, 0, 960, 540);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(48, 44, 864, 452);
      ctx.fillStyle = '#0071E3'; ctx.fillRect(48, 44, 864, 8);
      ctx.fillStyle = '#6E6E73'; ctx.font = '600 22px -apple-system,sans-serif';
      ctx.fillText('GLASSCLASS · 作业提交电子回执', 88, 108);
      ctx.fillStyle = '#1D1D1F'; ctx.font = '700 34px -apple-system,sans-serif';
      ctx.fillText(String(rcpt.title || '作业提交').slice(0, 24), 88, 174);
      ctx.fillStyle = '#3A3A3C'; ctx.font = '400 24px -apple-system,sans-serif';
      ctx.fillText('提交时间：' + fmt(rcpt.submittedAt), 88, 242);
      ctx.fillText('提交附件：' + filesStr.slice(0, 32), 88, 288);
      ctx.fillText('正文字符：' + Number(rcpt.textLen || 0) + ' 字', 88, 334);
      ctx.fillStyle = '#F2F2F7'; ctx.fillRect(88, 376, 784, 72);
      ctx.fillStyle = '#0071E3'; ctx.font = '700 24px monospace';
      ctx.fillText('SHA-TAG · ' + String(rcpt.digest || ''), 112, 421);
      var dataUrl = canvas.toDataURL('image/png');
      var a = document.createElement('a');
      a.href = dataUrl; a.download = 'GlassClass-回执-' + String(rcpt.digest || 'proof') + '.png';
      a.click();
      toast('已生成防翻车电子回执卡片');
      return true;
    } catch (e) {
      var proof = '[GlassClass 作业提交回执]\n作业：' + rcpt.title + '\n时间：' + fmt(rcpt.submittedAt) + '\n附件：' + filesStr + '\n校验指纹：' + rcpt.digest;
      try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(proof); } catch (e2) { }
      toast('已复制回执凭证文本');
      return true;
    }
  }

  function openLanShareModal(forHomework) {
    LAN_ATTACH_TARGET_HW = !!forHomework;
    var m = $('#modal');
    m.querySelector('h3').textContent = forHomework ? '电脑局域网直传作业附件' : '电脑局域网扫码快传';
    var st = { ok: false, running: false, url: '', pin: '', files: [], error: '当前浏览器预览模式不支持本地局域网端口，请在 Android 客户端内使用' };
    try {
      if (window.GlassClassHost && window.GlassClassHost.startLanShare) {
        st = JSON.parse(window.GlassClassHost.startLanShare() || '{}') || st;
      }
    } catch (e) { st.error = e.message; }
    renderLanShareBody(st);
    m._onSave = null; m.dataset.context = 'lan-share'; showModal();
  }
  function renderLanShareBody(st) {
    var m = $('#modal'); if (!m) return;
    var files = (st && Array.isArray(st.files)) ? st.files : [];
    var filesHtml = files.length
      ? '<div class="cmd-section-label">已送达手机的文件（' + files.length + '）</div><div class="ap-group"><ul class="ap-list">' +
          files.map(function (f) {
            return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(f.name) + '</b>' +
              '<span class="ap-row-sub">' + esc(fmtBytes(f.size || 0)) + '</span></div>' +
              '<div class="ap-row-actions">' +
                (LAN_ATTACH_TARGET_HW
                  ? '<button type="button" class="mini is-solid" data-act="lan-attach-hw" data-path="' + esc(f.localPath) + '" data-name="' + esc(f.name) + '">直交作业</button>'
                  : '<button type="button" class="mini is-solid" data-act="lan-preview-file" data-path="' + esc(f.localPath) + '" data-name="' + esc(f.name) + '">预览</button>') +
              '</div></li>';
          }).join('') + '</ul></div>'
      : '<p class="note-line" style="margin-top:10px">在电脑浏览器打开上方地址并输入 4 位口令，拖拽 PDF / Word / PPT 即可瞬间直达手机，零云端中转。</p>';
    var headHtml = (st && st.ok && st.running)
      ? '<div class="lan-pin-box">' +
          '<div class="lan-url-row"><span>电脑浏览器访问</span><code>' + esc(st.url) + '</code></div>' +
          '<div class="lan-pin-row"><span>本次一次性安全口令</span><strong class="lan-pin-code">' + esc(st.pin) + '</strong></div>' +
        '</div>'
      : '<div class="inline-retry">' + esc((st && st.error) || '快传服务未启动（请确认手机与电脑处于同一 Wi-Fi 或热点）') + '</div>';
    m.querySelector('.sheet-actions').innerHTML = headHtml + filesHtml +
      '<div class="row-btns" style="margin-top:14px">' +
        (files.length ? '<button type="button" class="btn btn-secondary" data-act="lan-clear-inbox">清空收件箱</button>' : '') +
        '<button type="button" class="btn btn-primary" data-act="cancel">关闭并停止服务</button>' +
      '</div>';
  }

  function openSchoolAdapterModal() {
    var SA = window.GC && window.GC.SchoolAdapters;
    if (!SA) { toast('适配模块未就绪'); return; }
    var presets = SA.listPresets();
    var active = SA.readActiveAdapter(storage);
    var m = $('#modal');
    m.querySelector('h3').textContent = '院校教务适配器（多校插件化）';
    m.querySelector('.sheet-actions').innerHTML =
      '<p class="note-line" style="margin:0 0 10px">选择预设教务系统或粘贴社区 JSON 院校规则，自动配置教务入口、畅课地址与节次作息。</p>' +
      '<div class="ap-group"><ul class="ap-list">' + presets.map(function (p) {
        var isCur = active.id === p.id;
        return '<li class="ap-row"><div class="ap-row-body"><b class="ap-row-title">' + esc(p.name) + '</b>' +
          '<span class="ap-row-sub">' + esc(p.systemLabel + ' · ' + p.bellStarts.length + ' 节制 · 首节 ' + p.bellStarts[0]) + '</span></div>' +
          '<button type="button" class="mini ' + (isCur ? 'is-solid' : 'is-neutral') + '" data-act="select-school-adapter" data-id="' + esc(p.id) + '">' + (isCur ? '当前使用' : '切换') + '</button></li>';
      }).join('') + '</ul></div>' +
      '<label class="field" style="margin-top:12px"><span>自定义院校 JSON 适配规则（可选）</span>' +
        '<textarea id="customAdapterJson" rows="4" placeholder=\'{"name":"XX大学","systemType":"zfsoft","tronclassUrl":"https://...","eamsUrl":"https://...","bellStarts":["08:00","08:50","10:00","10:50"]}\'></textarea></label>' +
      '<div class="row-btns"><button type="button" class="btn btn-secondary" data-act="cancel">关闭</button>' +
      '<button type="button" class="btn btn-primary" data-act="apply-custom-adapter">应用自定义规则</button></div>';
    m._onSave = null; m.dataset.context = 'school-adapter'; showModal();
  }

  function openEncryptedExportModal() {
    var m = $('#modal');
    m.querySelector('h3').textContent = '导出 AES-256-GCM 加密备份';
    m.querySelector('.sheet-actions').innerHTML =
      '<p class="note-line" style="margin:0 0 10px">使用 PBKDF2-SHA256 + AES-256-GCM 端到端加密本地课表、随记与配置，防止换机传输泄露。请牢记口令，丢失后无法找回。</p>' +
      '<label class="field"><span>设置加密口令（至少 4 位）</span><input type="password" name="pass" id="encExportPass" placeholder="输入备份口令"></label>' +
      '<label class="field"><span>再次确认口令</span><input type="password" name="pass2" id="encExportPass2" placeholder="再次输入口令"></label>' +
      '<div class="row-btns"><button type="button" class="btn btn-secondary" data-act="cancel">取消</button><button type="button" class="btn btn-primary" data-act="save">加密并导出</button></div>';
    m.dataset.context = 'enc-export';
    m._onSave = function (v) {
      var p1 = String(v.pass || ''), p2 = String(v.pass2 || '');
      if (p1.length < 4) { toast('加密口令至少需要 4 位字符'); return false; }
      if (p1 !== p2) { toast('两次输入的口令不一致'); return false; }
      if (!(window.GC && window.GC.CryptoBackup)) { toast('加密模块不可用'); return false; }
      var raw = S.exportJSON(db);
      window.GC.CryptoBackup.encryptBackup(JSON.parse(raw), p1).then(function (encText) {
        downloadTextFile('glassclass-backup.gcbackup.json', 'application/json', encText);
        toast('已导出 AES-256-GCM 加密备份');
      }).catch(function (err) { toast('加密导出失败：' + (err && err.message ? err.message : '未知错误')); });
      return true;
    };
    showModal();
  }

  function openEncryptedImportModal(rawText) {
    var m = $('#modal');
    m.querySelector('h3').textContent = '解密并导入加密备份';
    m.querySelector('.sheet-actions').innerHTML =
      '<p class="note-line" style="margin:0 0 10px">检测到该文件为 GlassClass AES-256-GCM 加密备份，请输入导出时设置的口令进行解密恢复。</p>' +
      '<label class="field"><span>备份解密口令</span><input type="password" name="pass" id="encImportPass" placeholder="输入口令"></label>' +
      '<div class="row-btns"><button type="button" class="btn btn-secondary" data-act="cancel">取消</button><button type="button" class="btn btn-primary" data-act="save">解密并导入</button></div>';
    m.dataset.context = 'enc-import';
    m._onSave = function (v) {
      var pass = String(v.pass || '');
      if (!pass) { toast('请输入解密口令'); return false; }
      window.GC.CryptoBackup.decryptBackup(rawText, pass).then(function (plainObj) {
        var res = S.importJSON(db, JSON.stringify(plainObj));
        db = res.db; draftPass = ''; persist(); render();
        toast('解密成功，已导入 ' + res.added + ' 条数据');
      }).catch(function (err) { toast(err && err.message ? err.message : '解密失败'); });
      return true;
    };
    showModal();
  }

  function openHomeworkForm(id, title) {
    if (!nativeProvider) { toast('原生连接不可用'); return; }
    editing = {}; HW_DRAFT = { id: id, title: title || '作业', desc: '', attachments: [], uploading: false, cloudOpen: false };
    var hwPrefs = readHwPrefs();
    var savedHwDraft = readHwDraftText(id);
    var stdPreview = formatStandardBaseName(title || '作业', hwPrefs.template) + '.pdf';
    var m = $('#modal'); m.querySelector('h3').textContent = '作业详情与提交';
    m.querySelector('.sheet-actions').innerHTML =
      '<p class="note-line" style="margin:0 0 6px;font-weight:600;font-size:15px;color:var(--ink)">' + esc(title || '作业') + '</p>' +
      (savedHwDraft ? '<div class="draft-bar" id="hwDraftBar"><span>已自动恢复上次未提交草稿</span><button type="button" class="ap-link-btn" style="font-size:12px" data-act="clear-hw-draft" data-id="' + esc(id) + '">清空草稿</button></div>' : '') +
      '<div id="hwGradeFeedback"></div>' +
      '<div id="hwTeacherDetail"></div>' +
      '<div class="preflight-box">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
          '<span>防翻车规范命名' + (hwPrefs.autoRename ? '（上传自动套用）' : '（已关闭）') + '</span>' +
          '<button type="button" class="mini is-neutral" style="height:26px;font-size:11.5px" data-act="hw-toggle-rename-inline">' + (hwPrefs.autoRename ? '已开启' : '开启') + '</button>' +
        '</div>' +
        '<code class="preflight-preview" id="hwStdPreview">' + esc(stdPreview) + '</code>' +
      '</div>' +
      '<label class="field"><span>作答正文（自动保存草稿 · 选填）</span><textarea name="comment" id="hwCommentInput" rows="4" placeholder="输入作业正文或说明…">' + esc(savedHwDraft) + '</textarea></label>' +
      '<div class="chips"><button type="button" class="chip" data-act="hw-pick-local">+ 上传本地文件</button><button type="button" class="chip" data-act="hw-pick-lan">+ 电脑局域网快传</button><button type="button" class="chip" data-act="hw-pick-cloud">+ 云端资源库</button></div>' +
      '<div id="hwAttachBox"></div><div id="hwCloudPicker"></div>' +
      '<p class="note-line">提交成功后自动写入本地「回执保险箱」留存时间戳与校验指纹。</p>' +
      '<div class="row-btns"><button class="btn btn-secondary" data-act="cancel">取消</button><button class="btn btn-primary" data-act="save">确认提交</button></div>';
    var hwTxt = document.getElementById('hwCommentInput');
    if (hwTxt) hwTxt.oninput = function () { saveHwDraftText(id, hwTxt.value); };
    m.dataset.context = 'homework'; renderHwAttachments(); loadHomeworkTeacherDetail(id); loadHomeworkSubmissionFeedback(id);
    m._onSave = function (v) {
      if (HW_DRAFT.uploading) { toast('附件正在上传，请稍候'); return false; }
      var text = (v.comment || '').trim(), filesCopy = HW_DRAFT.attachments.slice(), uploadIds = filesCopy.map(function (f) { return f.id; });
      if (!text && !uploadIds.length) { toast('请输入作业正文或至少添加一个附件'); return false; }
      var pf = validateHomeworkPreflight(filesCopy, text);
      if (pf.errors.length) { toast('预检拦截：' + pf.errors[0]); return false; }
      nativeProvider.submitHomework(id, text, uploadIds).then(function () {
        clearHwDraftText(id);
        var rcpt = recordSubmissionReceipt(id, title || '作业', filesCopy, text.length);
        haptic('confirm'); toast('作业已提交 · 回执 ' + rcpt.digest);
        HW_DRAFT.attachments = []; loadRemoteTodos(); syncReminders();
      }).catch(function (e) { toast('提交失败：' + errText(e)); });
      return true;
    };
    showModal();
  }

  function openCalibrateWeekModal() {
    var tt = readTimetable();
    var total = Math.max(20, (tt && tt.totalWeeks) || 20);
    var cur = tt ? liveCurrentWeek(tt) : 1;
    var btns = '';
    for (var w = 1; w <= total; w++) {
      btns += '<button type="button" class="chip' + (w === cur ? ' is-selected' : '') + '" data-act="tt-apply-calibrate" data-week="' + w + '" aria-pressed="' + (w === cur) + '">第 ' + w + ' 周</button>';
    }
    var m = $('#modal');
    m.querySelector('h3').textContent = '校准本周是第几教学周';
    m.querySelector('.sheet-actions').innerHTML =
      '<p class="note-line" style="margin:0 0 10px">选择「今天（' + esc(todayLabel()) + '）」所在的真实教学周，课表排课与所有考试周次将立即自动对齐。</p>' +
      '<div class="tt-cal-grid">' + btns + '</div>' +
      '<div class="row-btns" style="margin-top:14px"><button class="btn btn-secondary" data-act="cancel">取消</button></div>';
    m._onSave = null; m.dataset.context = 'tt-calibrate'; showModal();
  }

  /* ---------- New Studio Modals: Buddy Free-Slot, Receipt Vault, Rich Note Editor, Lightbox, SM-2 Flashcards ---------- */
  function openBuddyModal() {
    var tt = readTimetable();
    var week = tt ? (TT.week || liveCurrentWeek(tt)) : 1;
    var nick = studentIdentity().name || '我';
    var myCode = encodeBuddyCode(tt, week, nick);
    var m = $('#modal');
    m.querySelector('h3').textContent = '搭子课表空档比对';
    m.querySelector('.sheet-actions').innerHTML =
      '<div class="preflight-box" style="margin-top:0">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
          '<span>我的脱敏课表码（第 ' + week + ' 周 · 不含课程名/教室）</span>' +
          '<button type="button" class="mini is-solid" data-act="copy-code" data-code="' + esc(myCode) + '">复制我的码</button>' +
        '</div>' +
        '<code class="preflight-preview">' + esc(myCode) + '</code>' +
      '</div>' +
      '<label class="field"><span>粘贴搭子的课表码</span><textarea id="buddyCodeInput" rows="2" placeholder="粘贴 GCB1:... 课表码"></textarea></label>' +
      '<div class="chips">' +
        '<button type="button" class="chip" data-act="buddy-compare">立即比对共同空闲</button>' +
        '<button type="button" class="chip" data-act="buddy-demo">载入示例搭子</button>' +
      '</div>' +
      '<div id="buddyCompareOut"></div>';
    m._onSave = null; m.dataset.context = 'buddy'; showModal();
  }
  function renderBuddyComparison(codeRaw) {
    var out = document.getElementById('buddyCompareOut'); if (!out) return;
    try {
      var tt = readTimetable();
      var week = tt ? (TT.week || liveCurrentWeek(tt)) : 1;
      var myMat = buildOccupancyMatrix(tt, week);
      var buddy = decodeBuddyCode(codeRaw);
      var wins = findSharedFreeWindows(myMat, buddy.matrix);
      var days = ['一', '二', '三', '四', '五', '六', '日'];
      var grid = '<div class="buddy-matrix"><div class="buddy-hd">节</div>' +
        days.map(function (d) { return '<div class="buddy-hd">' + d + '</div>'; }).join('');
      for (var p = 0; p < 10; p++) {
        grid += '<div class="buddy-pd">' + (p + 1) + '</div>';
        for (var d = 0; d < 7; d++) {
          var me = myMat[d][p], th = buddy.matrix[d][p];
          var cls = (!me && !th) ? 'is-both-free' : (me && th) ? 'is-both-busy' : me ? 'is-me' : 'is-them';
          grid += '<div class="buddy-cell ' + cls + '" title="周' + days[d] + ' 第' + (p + 1) + '节"></div>';
        }
      }
      grid += '</div>';
      out.innerHTML =
        '<div class="buddy-legend">' +
          '<span><i class="buddy-dot" style="background:var(--green)"></i>双方共同空闲</span>' +
          '<span><i class="buddy-dot" style="background:var(--brand)"></i>仅我有课</span>' +
          '<span><i class="buddy-dot" style="background:var(--orange)"></i>仅 ' + esc(buddy.nick) + ' 有课</span>' +
          '<span><i class="buddy-dot" style="background:var(--ink-3)"></i>双方都有课</span>' +
        '</div>' + grid +
        (wins.length
          ? '<div class="cmd-section-label">推荐约自习 / 吃饭黄金时段</div><div class="buddy-slots-list">' +
              wins.map(function (w) { return '<span class="buddy-slot-pill">' + esc(w.label) + '</span>'; }).join('') +
            '</div>'
          : '<p class="note-line">工作日暂无连续 2 节以上的共同空闲</p>');
    } catch (e) {
      out.innerHTML = '<div class="inline-retry">解析失败：' + esc(e && e.message ? e.message : '课表码无效') + '</div>';
    }
  }

  function openReceiptVault() {
    var list = readReceipts();
    var m = $('#modal'); m.querySelector('h3').textContent = '作业提交回执保险箱';
    var body = list.length
      ? list.map(function (r, idx) {
          var filesStr = (r.files && r.files.length) ? r.files.map(function (f) { return f.name; }).join('、') : '纯正文作答';
          return '<div class="receipt-card">' +
            '<div class="receipt-head"><b>' + esc(r.title) + '</b><div style="display:flex;gap:6px"><button type="button" class="copy-btn" style="height:28px;font-size:12px" data-act="export-receipt-card" data-idx="' + idx + '">存卡片</button><button type="button" class="copy-btn" style="height:28px;font-size:12px" data-act="copy-receipt" data-idx="' + idx + '">' + COPY_ICON_SVG + '<span>复制</span></button></div></div>' +
            '<div class="receipt-meta">提交时间：' + esc(fmt(r.submittedAt)) + ' · 附件：' + esc(filesStr) + '</div>' +
            '<span class="receipt-hash">SHA-TAG · ' + esc(r.digest) + '</span>' +
          '</div>';
        }).join('')
      : '<div class="empty">暂无提交回执 · 每次通过 GlassClass 提交畅课作业后将自动生成防翻车留档凭证。</div>';
    m.querySelector('.sheet-actions').innerHTML = body + '<div class="row-btns"><button class="btn btn-primary" data-act="cancel">关闭</button></div>';
    m._onSave = null; m.dataset.context = 'receipts'; showModal();
  }

  var NOTE_DRAFT_PHOTOS = [];
  function renderNoteDraftPhotos() {
    var box = document.getElementById('notePhotoDraftBox'); if (!box) return;
    if (!NOTE_DRAFT_PHOTOS.length) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="note-photos" style="margin-bottom:10px">' + NOTE_DRAFT_PHOTOS.map(function (src, i) {
      return '<div style="position:relative;flex-shrink:0"><img class="note-photo-thumb" src="' + esc(src) + '" alt="附图">' +
        '<button type="button" data-act="rm-note-draft-photo" data-idx="' + i + '" style="position:absolute;top:-5px;right:-5px;width:18px;height:18px;border-radius:50%;background:#111;color:#fff;font-size:12px;line-height:1">×</button></div>';
    }).join('') + '</div>';
  }
  function openNoteEditor(existing, prefill) {
    var savedDraft = (!existing && !prefill) ? readNoteDraft() : null;
    editing = existing || prefill || savedDraft || {};
    NOTE_DRAFT_PHOTOS = existing ? getNotePhotos(existing.id).slice() : (prefill && prefill.photoDataUrl ? [prefill.photoDataUrl] : []);
    var m = $('#modal'); m.querySelector('h3').textContent = existing ? '编辑课程随记' : '新建课程随记';
    var opts = [{ value: '', label: '（不关联课程）' }].concat(db.courses.map(function (c) { return { value: c.id, label: c.name }; }));
    m.querySelector('.sheet-actions').innerHTML =
      (savedDraft ? '<div class="draft-bar" id="noteDraftBar"><span>已自动恢复上次未保存草稿</span><button type="button" class="ap-link-btn" style="font-size:12px" data-act="clear-note-draft">清空草稿</button></div>' : '') +
      '<label class="field"><span>标题</span><input name="title" id="noteTitleInput" value="' + esc(editing.title || '') + '" placeholder="例如：红黑树左旋与性质推导"></label>' +
      '<label class="field"><span>关联课程</span><select name="courseId" id="noteCourseSelect">' + opts.map(function (o) {
        return '<option value="' + esc(o.value) + '"' + (String(editing.courseId || '') === String(o.value) ? ' selected' : '') + '>' + esc(o.label) + '</option>';
      }).join('') + '</select></label>' +
      '<div class="chips" style="margin-bottom:6px">' +
        ['#考点', '#错题', '#实验', '#公式'].map(function (tg) {
          return '<button type="button" class="chip" data-act="note-insert-tag" data-tag="' + esc(tg) + '">+ ' + esc(tg) + '</button>';
        }).join('') +
      '</div>' +
      '<label class="field"><span>正文（自动保存草稿 · 支持 #标签、Markdown 与 $LaTeX$）</span><textarea name="body" id="noteBodyInput" rows="5" placeholder="# 核心定理&#10;- 复杂度：$O(\\log n)$&#10;> 重点公式：$$E = mc^2$$">' + esc(editing.body || '') + '</textarea></label>' +
      '<div class="chips"><button type="button" class="chip" data-act="pick-note-photo">+ 拍板书 / 附图片</button></div>' +
      '<div id="notePhotoDraftBox"></div>' +
      '<div class="row-btns"><button class="btn btn-secondary" data-act="cancel">取消</button><button class="btn btn-primary" data-act="save">保存随记</button></div>';
    renderNoteDraftPhotos();
    if (!existing) {
      var ntEl = document.getElementById('noteTitleInput'), nbEl = document.getElementById('noteBodyInput'), ncEl = document.getElementById('noteCourseSelect');
      var syncDraft = function () { saveNoteDraft({ title: ntEl ? ntEl.value : '', body: nbEl ? nbEl.value : '', courseId: ncEl ? ncEl.value : '' }); };
      if (ntEl) ntEl.oninput = syncDraft;
      if (nbEl) nbEl.oninput = syncDraft;
      if (ncEl) ncEl.onchange = syncDraft;
    }
    m.dataset.context = 'note-editor';
    m._onSave = function (v) {
      var t = String(v.title || '').trim(), b = String(v.body || '').trim();
      if (!t && !b) { toast('请填写标题或正文'); return false; }
      var saved;
      if (existing && existing.id) {
        S.update(db, 'notes', existing.id, { title: t || b.slice(0, 18), body: b, courseId: v.courseId || '' });
        saved = existing;
      } else {
        saved = S.add(db, 'notes', { title: t || b.slice(0, 18), body: b, courseId: v.courseId || '' });
        clearNoteDraft();
      }
      if (saved && saved.id) setNotePhotos(saved.id, NOTE_DRAFT_PHOTOS);
      NOTE_DRAFT_PHOTOS = []; persist(); render(); toast('随记已保存');
      return true;
    };
    showModal();
  }
  function openPhotoLightbox(src, title) {
    var m = $('#modal'); m.querySelector('h3').textContent = title || '板书与课件附图';
    m.querySelector('.sheet-actions').innerHTML = '<img class="lightbox-img" src="' + esc(src) + '" alt="' + esc(title || '预览大图') + '"><div class="row-btns"><button class="btn btn-primary" data-act="cancel">关闭</button></div>';
    m._onSave = null; m.dataset.context = 'lightbox'; showModal();
  }

  var FC_SESSION = { idx: 0, flipped: false, deck: [] };
  function openFlashcardsModal() {
    var all = readFlashcards(), now = Date.now();
    var due = all.filter(function (c) { return (c.dueAt || 0) <= now; });
    FC_SESSION = { idx: 0, flipped: false, deck: due.length ? due : all.slice() };
    renderFlashcardsModal();
    showModal();
  }
  function renderFlashcardsModal() {
    var m = $('#modal'); if (!m) return;
    m.querySelector('h3').textContent = '闪卡复习工坊 · SM-2';
    m._onSave = null; m.dataset.context = 'flashcards';
    var deck = FC_SESSION.deck || [];
    if (!deck.length) {
      m.querySelector('.sheet-actions').innerHTML =
        '<div class="empty">还没有复习闪卡 · 在「随记」页点击任意笔记上的「闪卡」一键提炼，或点击下方手动新建。</div>' +
        '<div class="row-btns"><button class="btn btn-secondary" data-act="cancel">关闭</button><button class="btn btn-primary" data-act="new-flashcard">+ 新建闪卡</button></div>';
      return;
    }
    if (FC_SESSION.idx >= deck.length) {
      m.querySelector('.sheet-actions').innerHTML =
        '<div class="empty">🎉 本轮 ' + deck.length + ' 张闪卡已全部复习完成！系统已按 SM-2 记忆曲线排期下次复习。</div>' +
        '<div class="row-btns"><button class="btn btn-secondary" data-act="new-flashcard">+ 新建闪卡</button><button class="btn btn-primary" data-act="cancel">完成</button></div>';
      return;
    }
    var card = deck[FC_SESSION.idx];
    var pct = Math.round(((FC_SESSION.idx + 1) / deck.length) * 100);
    m.querySelector('.sheet-actions').innerHTML =
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;font-size:12px;color:var(--ink-3)">' +
        '<span>' + esc(card.course || '综合知识') + '</span>' +
        '<span class="mono">' + (FC_SESSION.idx + 1) + ' / ' + deck.length + '</span>' +
      '</div>' +
      '<div class="fc-progress-bar"><div class="fc-progress-fill" style="width:' + pct + '%"></div></div>' +
      '<div class="fc-stage"><div class="fc-card' + (FC_SESSION.flipped ? ' is-flipped' : '') + '" id="fcCard" data-act="fc-flip">' +
        '<div class="fc-face"><span class="fc-face-kicker">QUESTION · 点击翻面</span><div class="fc-face-text">' + renderInlineRich(card.q) + '</div></div>' +
        '<div class="fc-face fc-back"><span class="fc-face-kicker">ANSWER</span><div class="fc-face-text">' + renderInlineRich(card.a) + '</div></div>' +
      '</div></div>' +
      (FC_SESSION.flipped
        ? '<div class="fc-rate-row">' +
            '<button class="btn btn-secondary" data-act="fc-rate" data-q="1">重来 (10m)</button>' +
            '<button class="btn btn-secondary" data-act="fc-rate" data-q="3">模糊 (1天)</button>' +
            '<button class="btn btn-primary" data-act="fc-rate" data-q="5">掌握 ✓</button>' +
          '</div>'
        : '<div class="row-btns"><button class="btn btn-secondary" data-act="new-flashcard">+ 新建闪卡</button><button class="btn btn-primary" data-act="fc-flip">显示答案</button></div>');
  }

  function formRow(label, name, value, type) { return '<label class="field"><span>' + label + '</span><input name="' + name + '" type="' + (type || 'text') + '" value="' + esc(value || '') + '"></label>'; }
  function openForm(title, fields, values, onSave) {
    editing = values || {}; var m = $('#modal'); m.querySelector('h3').textContent = title;
    m.querySelector('.sheet-actions').innerHTML = fields.map(function (f) {
      if (f.type === 'select') {
        return '<label class="field"><span>' + f.label + '</span><select name="' + f.name + '">' +
          f.options.map(function (o) { return '<option value="' + esc(o.value) + '"' + ((editing[f.name] || '') === o.value ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('') + '</select></label>';
      }
      return formRow(f.label, f.name, editing[f.name], f.type);
    }).join('') + '<div class="row-btns"><button class="btn btn-secondary" data-act="cancel">取消</button><button class="btn btn-primary" data-act="save">保存</button></div>';
    m.dataset.context = 'form'; m._onSave = onSave; showModal();
    var first = m.querySelector('input,select'); if (first) first.focus();
  }
  function courseFields() { return [{ label: '课程名', name: 'name' }, { label: '课程代号', name: 'code' }, { label: '学期', name: 'term' }, { label: '教师', name: 'instructor' }]; }
  function assignmentFields() {
    var opts = [{ value: '', label: '（不关联课程）' }].concat(db.courses.map(function (c) { return { value: c.id, label: c.name }; }));
    return [{ label: '标题', name: 'title' }, { label: '截止时间', name: 'dueAt', type: 'datetime-local' }, { label: '所属课程', name: 'courseId', type: 'select', options: opts }, { label: '状态', name: 'status', type: 'select', options: [{ value: 'todo', label: '待完成' }, { value: 'done', label: '已完成' }] }];
  }
  function todoFields() { return [{ label: '内容', name: 'title' }, { label: '优先级', name: 'priority', type: 'select', options: [{ value: 'normal', label: '普通' }, { value: 'high', label: '高' }] }]; }
  function noteFields() {
    var opts = [{ value: '', label: '（不关联课程）' }].concat(db.courses.map(function (c) { return { value: c.id, label: c.name }; }));
    return [{ label: '标题', name: 'title' }, { label: '正文', name: 'body' }, { label: '关联课程', name: 'courseId', type: 'select', options: opts }];
  }

  /* ==========================================================================
     Theme, Wallpaper, Monet Accent & Chrome Sync
     ========================================================================== */
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, h = 0, s = 0;
    if (max !== min) {
      var d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return [h, s, l];
  }
  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    function hex2(v) { var t = Math.round(v * 255).toString(16); return t.length < 2 ? '0' + t : t; }
    function f(n) { var k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return hex2(l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)))); }
    return '#' + f(0) + f(8) + f(4);
  }
  function readPalette() { try { var raw = storage.getItem(PALETTE_KEY); if (!raw) return null; var o = JSON.parse(raw); if (typeof o.h === 'number' && typeof o.s === 'number') return o; } catch (e) { } return null; }
  function savePalette(p) { try { storage.setItem(PALETTE_KEY, JSON.stringify(p)); } catch (e) { } }
  function clearPalette() { try { storage.removeItem(PALETTE_KEY); } catch (e) { } }
  function extractPalette(canvas) {
    try {
      var c = document.createElement('canvas'); c.width = 64; c.height = 64;
      var x = c.getContext('2d'); x.drawImage(canvas, 0, 0, 64, 64);
      var data = x.getImageData(0, 0, 64, 64).data, bins = new Array(18).fill(0), hs = new Array(18).fill(0), ss = new Array(18).fill(0);
      for (var i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 200) continue;
        var hsl = rgbToHsl(data[i], data[i + 1], data[i + 2]);
        if (hsl[1] < 0.10 || hsl[2] < 0.10 || hsl[2] > 0.92) continue;
        var w = hsl[1] * (1 - Math.abs(hsl[2] - 0.5) * 0.75), bi = Math.floor(hsl[0] * 18) % 18;
        bins[bi] += w; hs[bi] += hsl[0] * w; ss[bi] += hsl[1] * w;
      }
      var best = 0; for (var j = 1; j < 18; j++) if (bins[j] > bins[best]) best = j;
      if (bins[best] < 0.02) return { h: 211, s: 0.62, h2: 165 };
      var h1 = Math.round(hs[best] / bins[best] * 360) % 360;
      var s1 = clamp(ss[best] / bins[best], 0.30, 0.76);
      // Extract distinct secondary harmony hue >= 40 deg away
      var second = -1, secondW = 0;
      for (var k = 0; k < 18; k++) {
        if (bins[k] <= secondW) continue;
        var candH = Math.round(hs[k] / bins[k] * 360) % 360;
        var dist = Math.min(Math.abs(candH - h1), 360 - Math.abs(candH - h1));
        if (dist >= 40) { second = k; secondW = bins[k]; }
      }
      var h2 = (second >= 0 && secondW > bins[best] * 0.14) ? (Math.round(hs[second] / bins[second] * 360) % 360) : ((h1 + 38) % 360);
      return { h: h1, s: s1, h2: h2 };
    } catch (e) { return { h: 211, s: 0.62, h2: 165 }; }
  }
  function monetPropList() {
    var list = [
      '--brand', '--brand-2', '--brand-soft', '--brand-ink', '--aui-focus',
      '--aui-primary', '--aui-on-primary',
      '--bg', '--aui-subtle', '--fill', '--fill-2', '--fill-3', '--sep', '--sep-strong',
      '--monet-c1', '--monet-c2', '--monet-c3', '--monet-c4',
      '--glass-orb-1', '--glass-orb-2', '--glass-orb-3'
    ];
    for (var i = 0; i < 8; i++) list.push('--cc-' + i + '-bg', '--cc-' + i + '-bar', '--cc-' + i + '-ink');
    return list;
  }
  function applyMonet(st) {
    var body = document.body, props = monetPropList();
    if (st.monet === false || st.wallpaper === 'aurora' || st.wallpaper === 'mono' || st.wallpaper === 'none') {
      props.forEach(function (p) { body.style.removeProperty(p); }); return;
    }
    var presets = {
      ocean:  { h: 208, s: 0.68, h2: 176 },
      forest: { h: 148, s: 0.52, h2: 192 },
      sunset: { h: 16,  s: 0.68, h2: 342 }
    };
    var pal = st.wallpaper === 'custom' ? readPalette() : (presets[st.wallpaper] || null);
    if (!pal && st.wallpaper === 'custom') { extractPaletteFromStoredWallpaper(false); return; }
    if (!pal) { props.forEach(function (p) { body.style.removeProperty(p); }); return; }
    var dark = isDarkTheme();
    var h = ((Number(pal.h) || 211) % 360 + 360) % 360;
    var s = clamp(Number(pal.s) || 0.55, 0.28, 0.76);
    var h2 = typeof pal.h2 === 'number' ? (((pal.h2 % 360) + 360) % 360) : ((h + 38) % 360);
    var sTint = clamp(s * 0.28, 0.08, 0.20);
    var sSoftPct = Math.round(clamp(s * 55, 18, 46));

    // 1. Primary brand & interactive accents (Vibrant Native iOS Tint)
    var brandHex = hslToHex(h, clamp(s, 0.44, 0.72), dark ? 0.62 : 0.46);
    var primaryHex = brandHex;
    var onPrimaryHex = '#FFFFFF';
    body.style.setProperty('--brand', brandHex);
    body.style.setProperty('--brand-2', hslToHex(h, s * 0.88, dark ? 0.72 : 0.54));
    body.style.setProperty('--brand-soft', 'hsla(' + h + ',' + Math.round(clamp(s, 0.44, 0.74) * 100) + '%,50%,' + (dark ? '0.18' : '0.11') + ')');
    body.style.setProperty('--brand-ink', hslToHex(h, clamp(s, 0.44, 0.72), dark ? 0.76 : 0.36));
    body.style.setProperty('--aui-focus', 'hsla(' + h + ',' + Math.round(clamp(s, 0.48, 0.78) * 100) + '%,' + (dark ? '62%' : '46%') + ',0.42)');
    body.style.setProperty('--aui-primary', primaryHex);
    body.style.setProperty('--aui-on-primary', onPrimaryHex);

    // 2. Whisper-tinted calm study canvas (Retains Apple Grouped Contrast vs #FFF/#1C1C1E)
    body.style.setProperty('--bg', hslToHex(h, sTint, dark ? 0.025 : 0.955));
    body.style.setProperty('--aui-subtle', hslToHex(h, sTint * 0.95, dark ? 0.095 : 0.928));
    body.style.setProperty('--fill-3', hslToHex(h, sTint * 0.92, dark ? 0.125 : 0.942));
    body.style.setProperty('--fill', 'hsla(' + h + ',' + sSoftPct + '%,' + (dark ? '72%' : '24%') + ',' + (dark ? '0.075' : '0.052') + ')');
    body.style.setProperty('--fill-2', 'hsla(' + h + ',' + sSoftPct + '%,' + (dark ? '76%' : '24%') + ',' + (dark ? '0.125' : '0.090') + ')');
    body.style.setProperty('--sep', 'hsla(' + h + ',' + Math.round(sSoftPct * 0.8) + '%,' + (dark ? '76%' : '22%') + ',' + (dark ? '0.105' : '0.082') + ')');
    body.style.setProperty('--sep-strong', 'hsla(' + h + ',' + Math.round(sSoftPct * 0.9) + '%,' + (dark ? '78%' : '22%') + ',' + (dark ? '0.185' : '0.148') + ')');

    // 3. Full 8-Course Harmonized Monet Palette
    var courseHues = [h, h2, (h + 36) % 360, (h + 324) % 360, (h + 150) % 360, (h + 196) % 360, (h + 84) % 360, (h + 266) % 360];
    var cs = clamp(s * 0.78, 0.34, 0.60);
    courseHues.forEach(function (ch, idx) {
      var chSatPct = Math.round(cs * 100);
      body.style.setProperty('--cc-' + idx + '-bg', 'hsla(' + ch + ',' + chSatPct + '%,' + (dark ? '56%' : '42%') + ',' + (dark ? '0.16' : '0.105') + ')');
      body.style.setProperty('--cc-' + idx + '-bar', hslToHex(ch, cs, dark ? 0.64 : 0.44));
      body.style.setProperty('--cc-' + idx + '-ink', hslToHex(ch, cs * 0.92, dark ? 0.82 : 0.27));
    });

    // 4. Settings 4-Dot Swatch Preview & Soft Frosted-Glass Ambient Light Orbs
    body.style.setProperty('--monet-c1', brandHex);
    body.style.setProperty('--monet-c2', hslToHex(h2, cs, dark ? 0.64 : 0.44));
    body.style.setProperty('--monet-c3', hslToHex((h + 150) % 360, cs, dark ? 0.64 : 0.44));
    body.style.setProperty('--monet-c4', primaryHex);
    var orbSat = Math.round(clamp(s * 72, 34, 62));
    body.style.setProperty('--glass-orb-1', 'hsla(' + h + ',' + orbSat + '%,' + (dark ? '54%' : '56%') + ',' + (dark ? '0.26' : '0.22') + ')');
    body.style.setProperty('--glass-orb-2', 'hsla(' + h2 + ',' + orbSat + '%,' + (dark ? '56%' : '58%') + ',' + (dark ? '0.22' : '0.18') + ')');
    body.style.setProperty('--glass-orb-3', 'hsla(' + ((h + 150) % 360) + ',' + Math.round(orbSat * 0.85) + '%,' + (dark ? '52%' : '60%') + ',' + (dark ? '0.18' : '0.15') + ')');
  }
  function extractPaletteFromStoredWallpaper(force) {
    if (monetExtracting) return;
    var data = wallpaperData();
    if (!data) { if (force) toast('当前没有自定义图片'); return; }
    if (force) clearPalette();
    monetExtracting = true;
    var img = new Image();
    img.onload = function () {
      try {
        var c = document.createElement('canvas'); c.width = 64; c.height = 64;
        c.getContext('2d').drawImage(img, 0, 0, 64, 64);
        savePalette(extractPalette(c)); monetExtracting = false;
        if (db.settings.monet !== false) applyMonet(db.settings);
        if (force) toast('已从背景图重新取色');
      } catch (e) { monetExtracting = false; if (force) toast('取色失败'); }
    };
    img.onerror = function () { monetExtracting = false; if (force) toast('图片读取失败'); };
    img.src = data;
  }
  function wallpaperData() {
    if (window.GC && window.GC.StorageManager) {
      return window.GC.StorageManager.getMediaBlobSync('wallpaper', storage, WALLPAPER_KEY) || '';
    }
    try { return storage.getItem(WALLPAPER_KEY) || ''; } catch (e) { return ''; }
  }
  function pickWallpaper() {
    var inp = document.getElementById('wallpaperFile');
    if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'wallpaperFile'; inp.style.display = 'none'; inp.addEventListener('change', onWallpaperFile); document.body.appendChild(inp); }
    inp.value = ''; inp.click();
  }
  function onWallpaperFile(e) {
    var file = e.target.files && e.target.files[0]; if (!file) return;
    if (!/^image\//.test(file.type || '')) { toast('请选择图片文件'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        try {
          var max = 1600, scale = Math.min(1, max / Math.max(img.width || 1, img.height || 1));
          var w = Math.max(1, Math.round((img.width || 1) * scale)), h = Math.max(1, Math.round((img.height || 1) * scale));
          var canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
          var ctx = canvas.getContext('2d'); if (!ctx) throw new Error('no-canvas');
          ctx.drawImage(img, 0, 0, w, h);
          var data = canvas.toDataURL('image/jpeg', 0.82);
          savePalette(extractPalette(canvas));
          if (window.GC && window.GC.StorageManager) {
            window.GC.StorageManager.putMediaBlob('wallpaper', data, function (idbOk) {
              if (idbOk) { try { storage.removeItem(WALLPAPER_KEY); } catch (e2) { } }
            });
            if (!window.GC.StorageManager.isIdbReady()) {
              if (!window.GC.StorageManager.safeSetItem(storage, WALLPAPER_KEY, data)) { toast('图片太大，保存失败'); return; }
            }
          } else {
            try { storage.setItem(WALLPAPER_KEY, data); } catch (err) { toast('图片太大，保存失败'); return; }
          }
          db.settings.wallpaper = 'custom'; db.settings.monet = true;
          persist(); render(); toast('已更新首页封面并提取莫奈配色');
        } catch (err) { toast('图片处理失败'); }
      };
      img.onerror = function () { toast('图片读取失败'); };
      img.src = reader.result;
    };
    reader.onerror = function () { toast('图片读取失败'); };
    reader.readAsDataURL(file);
  }
  function clearWallpaper() {
    monetExtracting = false;
    if (window.GC && window.GC.StorageManager) {
      window.GC.StorageManager.putMediaBlob('wallpaper', '');
    }
    try { storage.removeItem(WALLPAPER_KEY); storage.removeItem(PALETTE_KEY); } catch (e) { }
    db.settings.wallpaper = 'aurora'; persist(); render(); toast('已恢复默认背景');
  }

  function applySettings() {
    var st = db.settings;
    document.body.dataset.theme = st.theme;
    var dark = isDarkTheme();
    document.body.classList.toggle('is-dark', dark);
    var wall = st.wallpaper || 'aurora';
    document.body.dataset.wall = wall;
    var wp = document.getElementById('wallpaper'), custom = wall === 'custom' ? wallpaperData() : '';
    var hasCustomWall = !!(wall === 'custom' && custom);
    document.body.dataset.page = page;
    document.body.classList.toggle('has-custom-wall', hasCustomWall);
    if (wp) {
      if (wall === 'none' || wall === 'custom') { wp.className = 'wallpaper wp-none'; wp.style.backgroundImage = ''; wp.style.opacity = '1'; }
      else { wp.className = 'wallpaper wp-' + wall; wp.style.backgroundImage = ''; wp.style.opacity = String(st.wallDim != null ? st.wallDim : 1); }
    }
    document.body.dataset.blur = st.blur || 'strong';
    document.body.dataset.fontScale = st.fontScale || 'standard';
    applyMonet(st);
    var qtb = document.getElementById('quickThemeBtn');
    if (qtb) qtb.innerHTML = dark ? SUN_SVG : MOON_SVG;
    if (window.GlassClassHost && window.GlassClassHost.setLightBars) {
      try { window.GlassClassHost.setLightBars(!dark); } catch (e) { }
    }
  }

  function syncChrome() {
    var meta = PAGE_META[page] || PAGE_META.home;
    var pt = document.getElementById('pageTitle');
    if (pt) pt.textContent = page === 'course' ? (remoteCourse(COURSE.id).name || '课程详情') : meta.title;
    var backBtn = document.getElementById('topbarBack'), backLbl = document.getElementById('topbarBackLabel');
    if (backBtn) {
      if (meta.back) { backBtn.hidden = false; backBtn.dataset.backTo = meta.back.to; if (backLbl) backLbl.textContent = meta.back.label; }
      else backBtn.hidden = true;
    }
    if (document.body) {
      document.body.classList.toggle('has-back', !!meta.back);
      document.body.dataset.page = page;
    }
    var mb = document.getElementById('modeBadge');
    if (mb) { mb.textContent = nativeProvider ? authLabel() : '本地模式'; mb.dataset.auth = AUTH.state; }
    var dot = document.getElementById('notifDot'), unread = unreadNotifCount();
    if (dot) dot.classList.toggle('has-unread', unread > 0 || (NOTIF.messages || []).length > 0);
    var sbNotif = document.getElementById('sbNotifBadge');
    if (sbNotif) { var nCount = unread || (NOTIF.messages || []).length; sbNotif.hidden = nCount <= 0; sbNotif.textContent = String(nCount); }
    var openCount = workItems().filter(function (w) { return !w.done; }).length;
    var sbWork = document.getElementById('sbWorkBadge');
    if (sbWork) { sbWork.hidden = openCount <= 0; sbWork.textContent = String(openCount); }
    var tt = readTimetable(), sbWeek = document.getElementById('sbWeekMeta');
    if (sbWeek) sbWeek.textContent = (new Date().getMonth() + 1) + '月' + new Date().getDate() + '日' + (tt ? (' · W' + liveCurrentWeek(tt)) : '');
    var pf = (AUTH.state === 'authenticated' && REMOTE.profile) ? (REMOTE.profile.profile || REMOTE.profile.user || REMOTE.profile) : null;
    var uname = (pf && pick(pf.name, pf.nickname)) || (db.settings && db.settings.ssoUser) || 'GlassClass';
    var ustatus = nativeProvider ? authLabel() : '本地模式';
    var sbU = document.getElementById('sbUser'), sbS = document.getElementById('sbStatus'), sbAv = document.getElementById('sbAvatar');
    if (sbU) sbU.textContent = uname; if (sbS) sbS.textContent = ustatus; if (sbAv) sbAv.textContent = String(uname).charAt(0).toUpperCase();
    document.querySelectorAll('.tab, .sb-item[data-go]').forEach(function (b) {
      var target = b.dataset.go;
      var active = target === page || (target === 'courses' && page === 'course') || (target === 'assignments' && page === 'todos');
      if (active) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }

  /* ==========================================================================
     Navigation & Render Pipeline
     ========================================================================== */
  var PAGES = {
    home: pageHome, courses: pageCourses, course: pageCourseDetail, grades: pageGrades,
    sprint: pageSprint, exam_desk: pageExamDesk, freerooms: pageFreeRooms,
    assignments: pageAssignments, todos: pageTodos, resources: pageResources,
    notifications: pageNotifications, notes: pageNotes, settings: pageSettings,
    timetable: pageTimetable, qr: pageQr, radar: pageRadar
  };
  function navigate(target, dirOverride) {
    if (target === page) {
      haptic('tick');
      TAB_SCROLL[page] = 0;
      if (page === 'timetable') {
        var curTt = readTimetable();
        var liveWk = curTt ? liveCurrentWeek(curTt) : 1;
        if (TT.week !== liveWk) { TT.week = liveWk; render(); toast('已回到本周'); }
      }
      if (window.scrollTo) window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      return;
    }
    if (dirOverride) NAV_DIR = dirOverride;
    else if (MAIN_TABS[page] && !MAIN_TABS[target]) NAV_DIR = 'push';
    else if (!MAIN_TABS[page] && MAIN_TABS[target]) NAV_DIR = 'pop';
    else NAV_DIR = 'tab';
    var curY = (typeof window.scrollY === 'number' ? window.scrollY : 0) ||
      (document.documentElement && document.documentElement.scrollTop) || 0;
    TAB_SCROLL[page] = curY;
    prevPage = page; page = target; haptic('tick'); render(); loadRemoteForPage();
    var restoreY = target === 'course' ? 0 : (TAB_SCROLL[target] || 0);
    if (window.scrollTo) window.scrollTo(0, restoreY);
    syncTopbarScroll();
  }
  async function refreshActiveView() {
    if (page === 'timetable') {
      if (window.GlassClassHost && window.GlassClassHost.syncEamsSilentUrl) window.GlassClassHost.syncEamsSilentUrl(true, getEamsUrl());
      else if (window.GlassClassHost && window.GlassClassHost.syncEamsSilent) window.GlassClassHost.syncEamsSilent(true);
      else toast('课表已是最新');
      return;
    }
    if (!nativeProvider || AUTH.state !== 'authenticated') {
      render(); toast('已刷新本地视图'); return;
    }
    if (page === 'home') await Promise.all([loadRemote(true), loadRemoteTodos(true), loadRollcalls(true)]);
    else if (page === 'assignments' || page === 'todos') await loadRemoteTodos();
    else if (page === 'courses') await loadRemote();
    else if (page === 'course') await loadCourseTab(COURSE.tab);
    else if (page === 'notifications') await loadNotifications();
    else if (page === 'resources' && RES.tab !== 'offline') await loadResources(true);
    render();
    toast('已同步最新数据');
  }
  function bindPullToRefresh() {
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) return;
    var bar = document.getElementById('ptrBar'), lbl = document.getElementById('ptrLabel');
    if (!bar) return;
    var active = false, startY = 0, pull = 0, armed = false, busy = false;
    document.addEventListener('touchstart', function (e) {
      if (busy || (window.scrollY || 0) > 2 || !e.touches || e.touches.length !== 1) return;
      var m = document.getElementById('modal'); if (m && m.dataset.open === 'true') return;
      active = true; startY = e.touches[0].clientY; pull = 0; armed = false;
      bar.classList.add('is-pulling');
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!active || !e.touches || !e.touches.length) return;
      var dy = e.touches[0].clientY - startY;
      if (dy <= 0 || (window.scrollY || 0) > 2) { pull = 0; bar.style.height = '0px'; bar.style.opacity = '0'; return; }
      pull = rubberband(dy, 120, 0.48);
      bar.style.height = Math.min(60, pull).toFixed(1) + 'px';
      bar.style.opacity = String(clamp(pull / 48, 0, 1));
      var nowArmed = pull >= 44;
      if (nowArmed !== armed) {
        armed = nowArmed;
        if (armed) haptic('tick');
        if (lbl) lbl.textContent = armed ? '松开立即刷新' : '下拉刷新';
      }
    }, { passive: true });
    function endPtr() {
      if (!active) return;
      active = false; bar.classList.remove('is-pulling');
      if (armed && !busy) {
        busy = true; bar.style.height = ''; bar.style.opacity = '';
        bar.classList.add('is-refreshing');
        if (lbl) lbl.textContent = '正在同步…';
        Promise.resolve(refreshActiveView()).finally(function () {
          haptic('confirm');
          setTimeout(function () {
            busy = false; bar.classList.remove('is-refreshing');
            if (lbl) lbl.textContent = '下拉刷新';
          }, 260);
        });
      } else {
        bar.style.height = '0px'; bar.style.opacity = '0';
      }
    }
    document.addEventListener('touchend', endPtr, { passive: true });
    document.addEventListener('touchcancel', endPtr, { passive: true });
  }
  /* ==========================================================================
     Surgical Partial DOM Patching (Zero Full-Page Flicker / Keeps Input Focus)
     ========================================================================== */
  function patchPartial(kind) {
    if (kind === 'asg' && page === 'assignments') {
      var listEl = document.getElementById('asgList');
      if (!listEl) { render(); return false; }
      listEl.innerHTML = asgList(ASG_FILTER);
      var items = workItems(), open = items.filter(function (i) { return !i.done; }).length, done = items.length - open;
      var pct = items.length ? Math.round((done / items.length) * 100) : 100;
      var r = 8.5, circ = 2 * Math.PI * r, dash = (circ * (1 - pct / 100)).toFixed(2);
      var ringEl = document.getElementById('asgProgressRing');
      if (ringEl) {
        ringEl.setAttribute('aria-label', '完成进度 ' + pct + '%');
        var fg = ringEl.querySelector('.ring-fg');
        if (fg) { fg.setAttribute('stroke-dashoffset', dash); fg.setAttribute('stroke', pct === 100 && items.length ? 'var(--green)' : 'var(--aui-primary)'); }
        var sp = ringEl.querySelector('span');
        if (sp) sp.textContent = done + ' / ' + items.length;
      }
      var subEl = document.querySelector('#view .ed-subline');
      if (subEl) subEl.textContent = open ? (open + ' 项待完成') : '全部已完成';
      document.querySelectorAll('#view .ap-seg-btn[data-filter]').forEach(function (b) {
        var f = b.dataset.filter;
        var active = ASG_FILTER === f;
        b.setAttribute('aria-pressed', String(active));
        if (active) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
        b.textContent = f === 'todo' ? ('待完成 ' + open) : (f === 'done' ? ('已完成 ' + done) : ('全部 ' + items.length));
      });
      document.querySelectorAll('#view .chip[data-act="asg-tag"]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.tag === ASG_TAG_FILTER));
      });
      bindSwipeRows();
      if (window.requestAnimationFrame) window.requestAnimationFrame(function () { positionGlidingIndicators(false); });
      else positionGlidingIndicators(true);
      syncChrome();
      return true;
    }
    if (kind === 'grades' && page === 'grades') {
      var box = document.getElementById('gradeListBox');
      if (!box) { render(); return false; }
      box.innerHTML = gradeListBodyHtml(readGradesState());
      document.querySelectorAll('#view [data-act="grade-sort"]').forEach(function (b) {
        var on = b.dataset.sort === GRADE_VIEW.sort;
        b.classList.toggle('is-solid', on);
        b.classList.toggle('is-neutral', !on);
      });
      document.querySelectorAll('#view [data-act="grade-term"]').forEach(function (b) {
        var isAll = b.dataset.term === 'all';
        b.setAttribute('aria-pressed', String(isAll ? (GRADE_VIEW.term === 'all' && !GRADE_VIEW.failOnly) : (GRADE_VIEW.term === b.dataset.term)));
      });
      var failBtn = document.querySelector('#view [data-act="grade-fail-toggle"]');
      if (failBtn) failBtn.setAttribute('aria-pressed', String(!!GRADE_VIEW.failOnly));
      return true;
    }
    if (kind === 'notes' && page === 'notes') {
      var nl = document.getElementById('noteList');
      if (!nl) { render(); return false; }
      var qEl = document.getElementById('noteSearch');
      nl.innerHTML = noteList(qEl ? qEl.value : '');
      document.querySelectorAll('#view [data-act="note-filter"]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(String(NOTE_FILTER) === String(b.dataset.courseId)));
      });
      document.querySelectorAll('#view [data-act="note-tag"]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.tag === NOTE_TAG_FILTER));
      });
      return true;
    }
    if (kind === 'timetable' && page === 'timetable') {
      var stageWrap = document.getElementById('ttStageWrap');
      if (!stageWrap) { render(); return false; }
      var viewingArc = getViewingArchive();
      var tt = viewingArc ? viewingArc.timetable : readTimetable();
      var allExams = viewingArc ? (viewingArc.exams || []) : sortedExams();
      if (!tt && !allExams.length) { render(); return false; }
      var effectiveTt = effectiveTimetable(tt, allExams);
      var mode = TT.mode === 'grid' ? 'grid' : 'list';
      var total = Math.max(1, effectiveTt.totalWeeks || 20);
      var week = tt ? Math.max(1, Math.min(total, TT.week || liveCurrentWeek(tt))) : Math.max(1, Math.min(total, TT.week || 1));
      var days = [1, 2, 3, 4, 5, 6, 7];
      var examWeekCounts = {};
      allExams.forEach(function (ex) {
        var sl = examGridSlot(ex, effectiveTt);
        if (sl && sl.week >= 1 && sl.week <= total) examWeekCounts[sl.week] = (examWeekCounts[sl.week] || 0) + 1;
      });
      var weekExams = allExams.map(function (ex) { return examGridSlot(ex, effectiveTt); }).filter(function (sl) { return sl && sl.week === week; });
      var wdLabels = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'];
      var weekExamStrip = weekExams.length
        ? '<div class="tt-week-exams-bar"><div class="tt-week-exams-hd"><span>本周考试（' + weekExams.length + ' 场）</span><span>已在下方高亮</span></div><div class="tt-week-exams-list">' +
            weekExams.map(function (ex) {
              var meta = [wdLabels[ex.weekday] || '', ex.date ? ex.date.slice(5) : '', ex.time || ('第' + ex.start + '-' + ex.end + '节'), ex.room ? ex.room.replace(/（本科）|\(本科\)/g, '') : '', ex.seat ? ('座号 ' + ex.seat) : ''].filter(Boolean).join(' · ');
              return '<button type="button" class="tt-week-exam-pill" data-act="tt-exam" data-course="' + esc(ex.course) + '" data-date="' + esc(ex.date) + '" data-time="' + esc(ex.time) + '" data-room="' + esc(ex.room) + '" data-seat="' + esc(ex.seat) + '" data-type="' + esc(ex.type) + '" data-countdown="' + esc(ex.countdown) + '">' +
                '<div><b>' + esc(ex.course) + '</b><span>' + esc(meta) + '</span></div>' +
                (ex.countdown ? '<em>' + esc(ex.countdown) + '</em>' : '') + '</button>';
            }).join('') +
          '</div></div>'
        : '';
      var otherExamJumpBtns = Object.keys(examWeekCounts).map(Number).filter(function (wk) { return wk !== week; }).sort(function (a, b) { return a - b; }).map(function (wk) {
        return '<button class="mini" data-act="tt-jump-week" data-week="' + wk + '">考试周 第' + wk + '周（' + examWeekCounts[wk] + '场）</button>';
      }).join('');
      var allExamJumpBtns = Object.keys(examWeekCounts).map(Number).sort(function (a, b) { return a - b; }).map(function (wk) {
        return '<button class="mini" data-act="tt-jump-week" data-week="' + wk + '">' + (wk === week ? '● ' : '') + '考试周 第' + wk + '周（' + examWeekCounts[wk] + '场）</button>';
      }).join('');
      var showJumpStrip = otherExamJumpBtns || (!weekExams.length ? allExamJumpBtns : '');

      stageWrap.innerHTML = (showJumpStrip ? '<div class="tt-exam-jump">' + showJumpStrip + '</div>' : '') +
        weekExamStrip +
        '<section class="ap-sec">' +
          (mode === 'grid' ? ttGrid(effectiveTt, week, days, weekExams) : ttAgenda(effectiveTt, week, days)) +
          '<p class="note-line">轻点课程查看详情 · 点击「第 ' + week + ' 周」可校准周次 · 左右滑切换周</p>' +
        '</section>';
      var wkLbl = document.getElementById('ttWeekLabel');
      if (wkLbl) wkLbl.innerHTML = '第 ' + week + ' 周<span>/ 共 ' + total + ' 周</span>';
      var subEl2 = document.querySelector('#view .ed-subline');
      if (subEl2) subEl2.textContent = ttWeekRangeText(effectiveTt, week);
      document.querySelectorAll('#view [data-act="tt-set-mode"]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
      });
      bindTimetableSwipe();
      if (window.requestAnimationFrame) window.requestAnimationFrame(function () { positionGlidingIndicators(false); });
      else positionGlidingIndicators(true);
      return true;
    }
    if (kind === 'courses' && page === 'courses') {
      var cl = document.getElementById('courseList');
      if (!cl) { render(); return false; }
      var cq = document.getElementById('courseSearch');
      cl.innerHTML = courseList(cq ? cq.value : '');
      var rcw = document.getElementById('remoteCoursesWrap');
      if (rcw && nativeProvider) rcw.innerHTML = remoteCoursesBlock();
      return true;
    }
    render();
    return false;
  }

  function render() {
    var el = $('#view');
    var pageFn = PAGES[page] || pageHome;
    if (window.GC && window.GC.ErrorBoundary) {
      el.innerHTML = window.GC.ErrorBoundary.safeRenderHtml(page, pageFn, function (sec, msg) {
        logDiag('render_error', { section: sec, message: msg });
      });
    } else {
      el.innerHTML = pageFn();
    }
    if (REMOTE.fromSwr && !REMOTE.loading && (page === 'home' || page === 'courses' || page === 'assignments' || page === 'notifications')) {
      var swrTime = REMOTE.swrAt ? fmt(new Date(REMOTE.swrAt).toISOString()) : '刚刚';
      el.insertAdjacentHTML('afterbegin',
        '<div class="swr-banner"><span><i class="swr-dot"></i>离线快照 · 更新于 ' + esc(swrTime) + '</span>' +
        '<button class="ap-link-btn" style="font-size:12.5px;padding:0" data-act="swr-retry">重试同步</button></div>');
    }
    if (storeError) el.insertAdjacentHTML('afterbegin',
      '<div class="inline-retry" role="alert">本地数据读取异常（' + esc(storeError) + '），已从空数据启动<button data-act="wipe">重置</button></div>');
    applySettings(); syncChrome(); bindSearch(); bindSettings(); bindQuickComposer(); bindSwipeRows();
    if (page === 'timetable') { bindTimetableSwipe(); autoScrollTimetableToNow(); }
    if (page === 'grades') bindGradeSliders();
    runStageChoreography();
    if (window.requestAnimationFrame) window.requestAnimationFrame(function () { positionGlidingIndicators(false); });
    else positionGlidingIndicators(true);
  }
  function autoScrollTimetableToNow() {
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) return;
    if (page !== 'timetable' || TT.mode === 'list') return;
    setTimeout(function () {
      var target = document.querySelector('#view .tt-now-line') || document.querySelector('#view .tt-today-col');
      if (target && target.scrollIntoView) {
        try { target.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { }
      }
    }, 90);
  }

  function handleTabLongPress(tabName) {
    haptic('confirm');
    if (tabName === 'home') { openGlobalSearch(false); return 'search'; }
    if (tabName === 'timetable') {
      navigate('qr');
      if (window.GlassClassHost && window.GlassClassHost.openQrScanner) window.GlassClassHost.openQrScanner();
      return 'qr_scan';
    }
    if (tabName === 'assignments') { openLanShareModal(false); return 'lan_share'; }
    if (tabName === 'courses') { navigate('grades'); return 'grades'; }
    if (tabName === 'notes') { openNoteEditor(null, null); return 'new_note'; }
    return '';
  }

  function bindTabLongPress() {
    var nav = document.querySelector('.gc-tabbar');
    if (!nav || nav._lpBound) return;
    nav._lpBound = true;
    var timer = null, fired = false;
    var hints = {
      home: '长按直呼全库搜索与指令',
      timetable: '长按秒开扫码签到',
      assignments: '长按打开电脑局域网快传',
      courses: '长按查看成绩与 GPA',
      notes: '长按直接新建随记/拍板书'
    };
    nav.querySelectorAll('[data-go]').forEach(function (b) {
      if (hints[b.dataset.go]) b.setAttribute('title', hints[b.dataset.go]);
    });
    nav.addEventListener('pointerdown', function (e) {
      var btn = e.target && e.target.closest && e.target.closest('[data-go]');
      if (!btn) return;
      fired = false;
      clearTimeout(timer);
      timer = setTimeout(function () {
        fired = true;
        handleTabLongPress(btn.dataset.go);
      }, 420);
    }, { passive: true });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
      nav.addEventListener(ev, function () { clearTimeout(timer); }, { passive: true });
    });
    nav.addEventListener('click', function (e) {
      if (fired) { fired = false; e.preventDefault(); e.stopPropagation(); }
    }, true);
  }

  function openTtEntryPrefilled(prefill) {
    var pf = prefill || {};
    var wd = String(pf.weekday || '1'), st = String(pf.start || '1'), en = String(pf.end || Math.min(12, Number(st) + 1));
    return openForm('添加课程表排课', [
      { label: '课程名称', name: 'name' },
      { label: '星期', name: 'weekday', type: 'select', options: [
        { value: '1', label: '周一' }, { value: '2', label: '周二' }, { value: '3', label: '周三' },
        { value: '4', label: '周四' }, { value: '5', label: '周五' }, { value: '6', label: '周六' }, { value: '7', label: '周日' }
      ] },
      { label: '起始节次（1-12）', name: 'start', type: 'number' },
      { label: '结束节次（1-12）', name: 'end', type: 'number' },
      { label: '教室（选填）', name: 'room' },
      { label: '教师（选填）', name: 'teacher' }
    ], { weekday: wd, start: st, end: en }, function (v) {
      var nm = String(v.name || '').trim();
      if (!nm) { toast('请填写课程名称'); return false; }
      var sVal = clamp(Number(v.start) || 1, 1, 12), eVal = clamp(Number(v.end) || sVal, sVal, 12);
      var tt = readTimetable() || { entries: [], currentWeek: 1, totalWeeks: 20, title: '我的课表', importedAt: new Date().toISOString(), weekSchema: 2 };
      tt.entries.push({ name: nm, weekday: clamp(Number(v.weekday) || 1, 1, 7), start: sVal, end: eVal, room: String(v.room || '').trim(), teacher: String(v.teacher || '').trim(), startWeek: 1, endWeek: tt.totalWeeks || 20, parity: 0 });
      saveTimetable(tt); syncDesktopWidget(); syncLiveCapsules(); render(); toast('已添加至周课表');
    });
  }

  function bindGradeSliders() {
    document.querySelectorAll('.sim-range[data-sim-idx]').forEach(function (inp) {
      inp.oninput = function () {
        var idx = Number(inp.dataset.simIdx);
        var gs = readGradesState();
        if (!gs.sims || !gs.sims[idx]) return;
        gs.sims[idx].score = Number(inp.value);
        saveGradesState(gs);
        var lbl = document.getElementById('simVal-' + idx);
        if (lbl) lbl.textContent = String(inp.value);
        var st = calcGpaStats(gs.items, gs.sims, gs.scale);
        var big = document.getElementById('gpaBigNum');
        if (big) big.textContent = gs.scale === '100' ? st.avgScore.toFixed(2) : st.gpa.toFixed(3);
        var avg = document.getElementById('gpaAvgScore');
        if (avg) avg.textContent = st.avgScore.toFixed(2);
        var cr = document.getElementById('gpaTotCred');
        if (cr) cr.textContent = st.totalCredits.toFixed(1);
        var target = Number(gs.targetGpa || (gs.scale === '5.0' ? 4.2 : gs.scale === '100' ? 90 : 3.8));
        var delta = (gs.scale === '100' ? st.avgScore : st.gpa) - target;
        var dt = document.getElementById('gpaTargetDelta');
        if (dt) dt.textContent = delta >= 0 ? ('已超越目标 +' + delta.toFixed(2)) : ('距目标 ' + target.toFixed(2) + ' 差 ' + Math.abs(delta).toFixed(2));
      };
    });
  }
  function bindSearch() {
    var c = $('#courseSearch'); if (c) c.oninput = function () { $('#courseList').innerHTML = courseList(c.value); };
    var n = $('#noteSearch'); if (n) n.oninput = function () { $('#noteList').innerHTML = noteList(n.value); };
    var g = $('#gradeSearch');
    if (g) g.oninput = function () {
      GRADE_VIEW.query = g.value;
      var box = $('#gradeListBox');
      if (box) box.innerHTML = gradeListBodyHtml(readGradesState());
    };
  }
  function bindQuickComposer() {
    var q = $('#quickComposeInput');
    if (q) q.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); submitQuickCompose(q.dataset.kind || 'todos'); } };
  }
  function submitQuickCompose(kind) {
    var q = $('#quickComposeInput'), val = q ? q.value.trim() : '';
    if (!val) { toast('先写点内容再保存'); if (q) q.focus(); return; }
    haptic(8);
    if (kind === 'notes') { S.add(db, 'notes', { title: val.slice(0, 18), body: val }); persist(); render(); toast('已保存随记'); }
    else { S.add(db, 'todos', { title: val, priority: 'normal' }); persist(); render(); toast('已添加待办'); }
  }
  function bindSwipeRows() {
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) return;
    document.querySelectorAll('.ap-swipe-row').forEach(function (row) {
      var front = row.querySelector('.ap-swipe-front');
      if (!front) return;
      var sx = 0, sy = 0, dx = 0, tracking = false, horiz = false, wasOpen = false;
      row.addEventListener('touchstart', function (e) {
        if (!e.touches || e.touches.length !== 1) return;
        sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; tracking = true; horiz = false;
        wasOpen = row.classList.contains('is-swiped');
        front.style.transition = 'none';
      }, { passive: true });
      row.addEventListener('touchmove', function (e) {
        if (!tracking || !e.touches || !e.touches.length) return;
        var mx = e.touches[0].clientX - sx, my = e.touches[0].clientY - sy;
        if (!horiz) {
          if (Math.abs(my) > 12 && Math.abs(my) > Math.abs(mx)) { tracking = false; front.style.transition = ''; return; }
          if (Math.abs(mx) > 10) { horiz = true; row.classList.add('is-swiping'); } else return;
        }
        var base = wasOpen ? -120 : 0;
        dx = clamp(base + mx, -132, 0);
        front.style.transform = 'translate3d(' + dx + 'px,0,0)';
      }, { passive: true });
      function endSwipe() {
        row.classList.remove('is-swiping');
        if (!tracking) return;
        tracking = false;
        front.style.transition = '';
        front.style.transform = '';
        if (!horiz) return;
        var open = dx <= -44;
        if (open) {
          document.querySelectorAll('.ap-swipe-row.is-swiped').forEach(function (other) {
            if (other !== row) other.classList.remove('is-swiped');
          });
        }
        row.classList.toggle('is-swiped', open);
      }
      row.addEventListener('touchend', endSwipe, { passive: true });
      row.addEventListener('touchcancel', endSwipe, { passive: true });
    });
  }
  function bindSettings() {
    var u = $('#ssoUrl'), n = $('#ssoUser'), p = $('#ssoPass'), em = $('#eamsUrl');
    if (u) { u.value = db.settings.ssoUrl || ''; u.oninput = u.onchange = function () { db.settings.ssoUrl = u.value; persist(); }; u.onkeydown = function (e) { if (e.key === 'Enter' && n) { e.preventDefault(); n.focus(); } }; }
    if (n) { n.value = db.settings.ssoUser || ''; n.oninput = n.onchange = function () { db.settings.ssoUser = n.value; persist(); }; n.onkeydown = function (e) { if (e.key === 'Enter' && p) { e.preventDefault(); p.focus(); } }; }
    if (p) {
      p.value = draftPass; p.oninput = p.onchange = function () { draftPass = p.value; };
      p.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); var btn = document.querySelector('[data-act="native-login"]'); if (btn && !btn.disabled) btn.click(); } };
    }
    if (em) {
      em.value = db.settings.eamsUrl || DEFAULT_EAMS_URL;
      em.oninput = em.onchange = function () { db.settings.eamsUrl = em.value.trim(); persist(); };
    }
    var ofu = $('#otaFeedUrl'), omu = $('#otaMirrorUrl');
    if (ofu) {
      ofu.value = db.settings.otaFeedUrl || DEFAULT_OTA_FEED;
      ofu.oninput = ofu.onchange = function () { db.settings.otaFeedUrl = ofu.value.trim(); persist(); };
    }
    if (omu) {
      omu.value = db.settings.otaMirrorUrl || '';
      omu.oninput = omu.onchange = function () { db.settings.otaMirrorUrl = omu.value.trim(); persist(); };
    }
    var qs = $('#quietStart'), qe = $('#quietEnd');
    if (qs) qs.onchange = function () { var rp = readReminderPrefs(); rp.quietStart = qs.value.trim() || '23:00'; saveReminderPrefs(rp); toast('勿扰开始时间已更新'); };
    if (qe) qe.onchange = function () { var rp = readReminderPrefs(); rp.quietEnd = qe.value.trim() || '07:30'; saveReminderPrefs(rp); toast('勿扰结束时间已更新'); };
    var ss = $('#settingsSearch');
    if (ss) {
      ss.oninput = function () {
        SETTINGS_QUERY = ss.value || '';
        filterSettingsFolds();
      };
      if (SETTINGS_CAT !== 'all' || SETTINGS_QUERY) filterSettingsFolds();
    }
    document.querySelectorAll('details.ios-fold[data-fold]').forEach(function (det) {
      det.ontoggle = function () { SETTINGS_OPEN[det.dataset.fold] = !!det.open; };
    });
  }
  /* ==========================================================================
     #435 Toast_notifications — Stacking Swipe-to-Dismiss Toast Deck
     ========================================================================== */
  var TOAST_DECK = { list: [], open: false, paused: false, bound: false };
  function layoutToastDeck() {
    var rg = document.getElementById('toastDeck');
    if (!rg) return;
    var live = TOAST_DECK.list.filter(function (x) { return !x.gone; }), n = live.length;
    live.forEach(function (t, k) {
      var i = n - 1 - k;
      var y = TOAST_DECK.open ? i * 54 : i * 7;
      var s = TOAST_DECK.open ? 1 : (1 - i * 0.045);
      t.el.style.setProperty('--y', y + 'px');
      t.el.style.setProperty('--s', s.toFixed(3));
      t.el.style.setProperty('--o', i < 3 ? '1' : '0');
      t.el.style.zIndex = String(20 - i);
      t.el.classList.toggle('is-back', !TOAST_DECK.open && i > 0);
    });
    rg.style.height = (TOAST_DECK.open && n > 1 ? (n * 54) : 56) + 'px';
  }
  function dismissToastItem(t, dir, quiet) {
    if (!t || t.gone) return;
    t.gone = true;
    clearTimeout(t.tm);
    var el = t.el;
    el.style.pointerEvents = 'none';
    var done = function () {
      if (el.parentNode) el.parentNode.removeChild(el);
      var i = TOAST_DECK.list.indexOf(t);
      if (i >= 0) TOAST_DECK.list.splice(i, 1);
    };
    layoutToastDeck();
    if (prefersReducedMotion() || !el.animate) { done(); return; }
    var y = el.style.getPropertyValue('--y') || '0px', s = el.style.getPropertyValue('--s') || '1';
    if (dir) {
      var v = Math.max(1.2, Math.abs(t.v || 0)), dist = 360, dur = Math.max(160, Math.min(300, dist / v));
      el.classList.add('is-drag');
      el.animate([
        { transform: 'translate3d(' + (t.dx || 0) + 'px,' + y + ',0) scale(' + s + ')', opacity: 1 },
        { transform: 'translate3d(' + (dir * dist) + 'px,' + y + ',0) scale(' + s + ') rotate(' + (dir * 5) + 'deg)', opacity: 0 }
      ], { duration: dur, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }).onfinish = done;
    } else {
      el.animate([
        { opacity: quiet ? 0 : 1 },
        { transform: 'translate3d(0,calc(' + y + ' + 12px),0) scale(' + (Number(s) * 0.94).toFixed(3) + ')', opacity: 0 }
      ], { duration: 240, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }).onfinish = done;
    }
  }
  function bindToastDeckEvents(rg) {
    if (TOAST_DECK.bound || !rg) return;
    TOAST_DECK.bound = true;
    var leaveT = 0;
    function setOpen(v) {
      if (TOAST_DECK.open === v) return;
      TOAST_DECK.open = v; TOAST_DECK.paused = v;
      rg.classList.toggle('is-paused', v);
      TOAST_DECK.list.forEach(function (t) {
        if (t.gone) return;
        if (v) { clearTimeout(t.tm); t.left = Math.max(600, t.left - (Date.now() - t.t0)); }
        else { t.t0 = Date.now(); t.tm = setTimeout(function () { dismissToastItem(t); }, t.left); }
      });
      layoutToastDeck();
    }
    rg.addEventListener('pointerenter', function () { clearTimeout(leaveT); setOpen(true); });
    rg.addEventListener('pointerleave', function () { clearTimeout(leaveT); leaveT = setTimeout(function () { setOpen(false); }, 120); });
    rg.addEventListener('focusin', function () { setOpen(true); });
    rg.addEventListener('focusout', function (e) { if (!rg.contains(e.relatedTarget)) setOpen(false); });
  }
  function toast(msg, opts) {
    opts = opts || {};
    var hasAction = !!(opts.actionLabel && typeof opts.onAction === 'function');
    var life = opts.duration || (hasAction ? 5500 : (/失败|错误|无效|异常|不可用|不能为空|请输入/.test(String(msg || '')) ? 4200 : 3000));
    if (hasAction) ACTIVE_UNDO = opts.onAction;
    var t = $('#toast');
    if (t) {
      if (hasAction) {
        t.innerHTML = '<span>' + esc(msg) + '</span><button type="button" class="toast-act-btn" data-act="toast-undo">' + esc(opts.actionLabel) + '</button>';
      } else {
        t.textContent = msg;
      }
      t.dataset.open = 'true';
      clearTimeout(t._t); t._t = setTimeout(function () { t.dataset.open = 'false'; }, life);
    }
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) return;
    var rg = document.getElementById('toastDeck');
    if (!rg) return;
    bindToastDeckEvents(rg);
    var isErr = !hasAction && /失败|错误|无效|异常|不可用|不能为空|请输入/.test(String(msg || ''));
    var el = document.createElement('div');
    el.className = 'u435-t' + (isErr ? ' is-err' : '');
    el.innerHTML =
      '<span class="u435-ic' + (isErr ? ' is-err' : '') + '" aria-hidden="true">' +
        (isErr
          ? '<svg viewBox="0 0 24 24"><path d="M12 7v6M12 17h.01"/></svg>'
          : '<svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9"/></svg>') +
      '</span>' +
      '<span class="u435-tx">' + esc(msg) + '</span>' +
      (hasAction ? '<button type="button" class="u435-act" data-act="toast-undo">' + esc(opts.actionLabel) + '</button>' : '') +
      '<button type="button" class="u435-x" aria-label="关闭通知"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
      '<span class="u435-pb" aria-hidden="true"><i style="animation-duration:' + life + 'ms"></i></span>';
    var item = { el: el, left: life, t0: Date.now(), gone: false, dx: 0, v: 0 };
    var actEl = el.querySelector('.u435-act');
    if (actEl) actEl.addEventListener('click', function () { dismissToastItem(item); });
    el.querySelector('.u435-x').addEventListener('click', function () { dismissToastItem(item); });
    // Sideways flick dismiss (#435: |dx| > 80 or |v| > 0.6)
    var dragOn = false, x0 = 0, lastPts = [];
    el.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || (e.target && e.target.closest && e.target.closest('button')) || item.gone) return;
      dragOn = true; x0 = e.clientX; item.dx = 0; item.v = 0; lastPts = [[e.clientX, e.timeStamp]];
      el.classList.add('is-drag');
      try { el.setPointerCapture(e.pointerId); } catch (er) { }
    });
    el.addEventListener('pointermove', function (e) {
      if (!dragOn) return;
      item.dx = e.clientX - x0;
      lastPts.push([e.clientX, e.timeStamp]);
      if (lastPts.length > 5) lastPts.shift();
      el.style.setProperty('--x', item.dx.toFixed(1) + 'px');
      el.style.opacity = String(Math.max(0.35, 1 - Math.abs(item.dx) / 300));
    });
    function endSwipe() {
      if (!dragOn) return;
      dragOn = false;
      var a = lastPts[0], b = lastPts[lastPts.length - 1];
      item.v = (b && a && b[1] > a[1]) ? (b[0] - a[0]) / (b[1] - a[1]) : 0;
      el.style.opacity = '';
      if (Math.abs(item.dx) > 80 || Math.abs(item.v) > 0.6) {
        dismissToastItem(item, (Math.abs(item.v) > 0.6 ? item.v : item.dx) > 0 ? 1 : -1);
        return;
      }
      el.classList.remove('is-drag');
      el.style.setProperty('--x', '0px');
      item.dx = 0;
    }
    el.addEventListener('pointerup', endSwipe);
    el.addEventListener('pointercancel', endSwipe);

    TOAST_DECK.list.push(item);
    if (!prefersReducedMotion()) {
      el.style.setProperty('--y', '-56px'); el.style.setProperty('--s', '.94'); el.style.setProperty('--o', '0');
      el.style.transition = 'none';
      rg.appendChild(el);
      void el.offsetWidth;
      el.style.transition = '';
    } else {
      rg.appendChild(el);
    }
    if (!TOAST_DECK.paused) item.tm = setTimeout(function () { dismissToastItem(item); }, life);
    var live = TOAST_DECK.list.filter(function (x) { return !x.gone; });
    if (live.length > 3) dismissToastItem(live[0], 0, true);
    layoutToastDeck();
  }

  /* ==========================================================================
     Unified Action Router
     ========================================================================== */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-go],[data-act],button[data-theme],button[data-wall],button[data-wall-dim],button[data-blur],button[data-font-scale],[data-filter],[data-course]');
    if (!el || el === document.body || el === document.documentElement) return;
    var a = el.dataset.act;

    if (el.dataset.go && !a) { navigate(el.dataset.go); return; }
    if (el.dataset.course && !a) { openCourse(el.dataset.course); return; }
    if (el.dataset.theme) { db.settings.theme = el.dataset.theme; haptic('tick'); persist(); render(); return; }
    if (el.dataset.wall) { db.settings.wallpaper = el.dataset.wall; haptic('tick'); persist(); render(); return; }
    if (el.dataset.wallDim) { db.settings.wallDim = parseFloat(el.dataset.wallDim); persist(); render(); return; }
    if (el.dataset.blur) { db.settings.blur = el.dataset.blur; haptic('tick'); persist(); render(); return; }
    if (el.dataset.fontScale) { db.settings.fontScale = el.dataset.fontScale; haptic('tick'); persist(); render(); toast('已切换至' + ({ compact: '紧凑', standard: '标准', comfort: '舒适' }[el.dataset.fontScale] || '标准') + '字号'); return; }
    if (el.dataset.filter) { ASG_FILTER = el.dataset.filter; haptic('tick'); patchPartial('asg'); return; }

    try {
      if (a === 'nav-back') { navigate(el.dataset.backTo || 'home', 'pop'); return; }
      if (a === 'clear-diffs') { clearDiffBadges(); haptic('confirm'); render(); toast('已清除全部新变更标记'); return; }
      if (a === 'toggle-course-pin') {
        e.stopPropagation();
        var pinnedNow = toggleCoursePin(el.dataset.id);
        haptic('tick');
        if (page === 'courses') patchPartial('courses'); else render();
        toast(pinnedNow ? '已置顶课程' : '已取消置顶');
        return;
      }
      if (a === 'toggle-course-hide') {
        e.stopPropagation();
        var hiddenNow = toggleCourseHide(el.dataset.id);
        haptic('tick');
        if (page === 'courses') patchPartial('courses'); else render();
        toast(hiddenNow ? '已隐藏该课程（可在底部恢复）' : '已恢复课程显示');
        return;
      }
      if (a === 'err-retry-render') { render(); return; }
      if (a === 'settings-cat') { SETTINGS_CAT = el.dataset.cat || 'all'; haptic('tick'); filterSettingsFolds(); return; }
      if (a === 'clear-caches') {
        var freed = (window.GC && window.GC.StorageManager) ? window.GC.StorageManager.clearCachesOnly(storage) : 0;
        haptic('confirm'); render(); toast('已清理缓存并释放 ' + fmtBytes(freed)); return;
      }
      if (a === 'enter-sandbox') { haptic('confirm'); enterSandboxDemo(); return; }
      if (a === 'exit-sandbox') { haptic('tick'); exitSandboxDemo(); return; }
      if (a === 'open-lan-share') { openLanShareModal(false); return; }
      if (a === 'hw-pick-lan') { openLanShareModal(true); return; }
      if (a === 'lan-attach-hw') {
        if (!window.GlassClassHost || !window.GlassClassHost.uploadLocalInboxFile) { toast('仅 Android 客户端支持快传文件直传作业'); return; }
        HW_DRAFT.uploading = true;
        window.GlassClassHost.uploadLocalInboxFile(el.dataset.path || '', 'homework', 0);
        closeModal();
        toast('正在将电脑文件上传至作业附件…');
        return;
      }
      if (a === 'lan-preview-file') {
        if (window.GlassClassHost && window.GlassClassHost.openOfflineFileEx) {
          window.GlassClassHost.openOfflineFileEx(el.dataset.path || '', el.dataset.name || '文件', 'lan:' + (el.dataset.name || ''), '', '局域网快传');
        } else { toast('请在 Android 客户端中预览本地文件'); }
        return;
      }
      if (a === 'lan-clear-inbox') {
        if (window.GlassClassHost && window.GlassClassHost.clearLanInbox) window.GlassClassHost.clearLanInbox();
        if (window.GlassClassHost && window.GlassClassHost.getLanShareStatus) {
          try { renderLanShareBody(JSON.parse(window.GlassClassHost.getLanShareStatus() || '{}')); } catch (e2) { }
        }
        toast('已清空局域网快传收件箱'); return;
      }
      if (a === 'open-school-adapter') { openSchoolAdapterModal(); return; }
      if (a === 'select-school-adapter') {
        var SA2 = window.GC && window.GC.SchoolAdapters;
        if (!SA2) return;
        var chosen = SA2.saveActiveAdapter(storage, el.dataset.id || 'chd-eams');
        if (chosen.tronclassUrl) db.settings.ssoUrl = chosen.tronclassUrl;
        if (chosen.eamsUrl) db.settings.eamsUrl = chosen.eamsUrl;
        persist(); closeModal(); render();
        toast('已切换院校适配器：' + chosen.name); return;
      }
      if (a === 'apply-custom-adapter') {
        var SA3 = window.GC && window.GC.SchoolAdapters;
        var rawAd = (document.getElementById('customAdapterJson') || {}).value || '';
        try {
          var custom = SA3.saveActiveAdapter(storage, SA3.validateAdapterJson(rawAd));
          if (custom.tronclassUrl) db.settings.ssoUrl = custom.tronclassUrl;
          if (custom.eamsUrl) db.settings.eamsUrl = custom.eamsUrl;
          persist(); closeModal(); render();
          toast('已应用自定义院校规则：' + custom.name);
        } catch (errAd) { toast('规则校验失败：' + errAd.message); }
        return;
      }
      if (a === 'export-encrypted') { openEncryptedExportModal(); return; }
      if (a === 'export-receipt-card') {
        var rList2 = readReceipts(), rc2 = rList2[Number(el.dataset.idx)];
        if (rc2) exportReceiptCardPng(rc2);
        return;
      }
      if (a === 'clear-note-draft') {
        clearNoteDraft();
        var nt2 = document.getElementById('noteTitleInput'), nb2 = document.getElementById('noteBodyInput'), dbBar = document.getElementById('noteDraftBar');
        if (nt2) nt2.value = ''; if (nb2) nb2.value = ''; if (dbBar) dbBar.remove();
        toast('已清空随记草稿'); return;
      }
      if (a === 'clear-hw-draft') {
        clearHwDraftText(el.dataset.id || '');
        var hwT = document.getElementById('hwCommentInput'), hwBar = document.getElementById('hwDraftBar');
        if (hwT) hwT.value = ''; if (hwBar) hwBar.remove();
        toast('已清空作业草稿'); return;
      }
      if (a === 'bio-enroll') {
        if (!window.GlassClassHost || !window.GlassClassHost.saveBiometricCredential) { toast('仅 Android 客户端支持指纹续期'); return; }
        var bUrl = (document.getElementById('ssoUrl') || {}).value || db.settings.ssoUrl || '';
        var bUser = (document.getElementById('ssoUser') || {}).value || db.settings.ssoUser || '';
        var bPass = (document.getElementById('ssoPass') || {}).value || draftPass || '';
        if (!bUser || !bPass) { toast('请先在上方填写学号与密码，再点「绑定指纹」'); return; }
        window.GlassClassHost.saveBiometricCredential(bUrl, bUser, bPass);
        return;
      }
      if (a === 'bio-relogin') {
        if (!window.GlassClassHost || !window.GlassClassHost.biometricRelogin) { toast('仅 Android 客户端支持指纹续期'); return; }
        window.GlassClassHost.biometricRelogin();
        return;
      }
      if (a === 'bio-clear') {
        if (window.GlassClassHost && window.GlassClassHost.clearBiometricCredential) window.GlassClassHost.clearBiometricCredential();
        render(); toast('已解除指纹托管并销毁硬件密钥'); return;
      }
      if (a === 'toggle-done-fold') {
        setTimeout(function () { ASG_DONE_OPEN = !!el.open; }, 0);
        return;
      }
      if (a === 'toggle-hidden-courses') {
        setTimeout(function () { HIDDEN_COURSES_OPEN = !!el.open; }, 0);
        return;
      }
      if (a === 'continue-reading') {
        haptic('tap');
        var crCid = el.dataset.courseId || '', crUid = el.dataset.uploadId || '', crName = el.dataset.name || '课件';
        var crKey = el.dataset.key || (crCid + ':' + crUid), crCName = el.dataset.courseName || '';
        var cachedCw = crUid ? findOfflineCourseware(crUid) : null;
        if (cachedCw && window.GlassClassHost && window.GlassClassHost.openOfflineFileEx) {
          window.GlassClassHost.openOfflineFileEx(cachedCw.localPath, crName, crKey, crCid, crCName);
          return;
        }
        if (crUid && window.GlassClassHost && window.GlassClassHost.previewUploadEx) {
          window.GlassClassHost.previewUploadEx(crUid, crName, crUid, crCid, crCName);
          return;
        }
        if (crCid) { openCourse(crCid); loadCourseTab('courseware'); return; }
        navigate('resources');
        return;
      }
      if (a === 'quick-theme') {
        db.settings.theme = isDarkTheme() ? 'light' : 'dark';
        persist(); haptic(6); render();
        toast(db.settings.theme === 'dark' ? '已切换为深色外观' : '已切换为浅色外观');
        return;
      }
      if (a === 'open-search') { openGlobalSearch(false); return; }
      if (a === 'search-open-course') { closeModal(); openCourse(el.dataset.id); return; }
      if (a === 'search-go') { closeModal(); navigate(el.dataset.target || 'home'); return; }
      if (a === 'cmd-qr') { closeModal(); QR.id = null; QR.raw = ''; QR.parsed = null; QR.status = null; navigate('qr'); return; }
      if (a === 'cmd-buddy') { openBuddyModal(); return; }
      if (a === 'cmd-receipts') { openReceiptVault(); return; }
      if (a === 'cmd-flashcards') { openFlashcardsModal(); return; }
      if (a === 'cmd-ics' || a === 'export-ics') {
        closeModal();
        var icsRes = buildTimetableIcs();
        if (!icsRes.count) { toast('课表与考试为空，请先导入或添加课程'); return; }
        downloadTextFile('glassclass-schedule.ics', 'text/calendar;charset=utf-8', icsRes.ics);
        toast('已导出 ' + icsRes.count + ' 条日程至 .ics 日历文件');
        return;
      }
      if (a === 'tt-buddy') { openBuddyModal(); return; }
      if (a === 'buddy-compare') {
        var bInp = document.getElementById('buddyCodeInput');
        if (!bInp || !bInp.value.trim()) { toast('请先粘贴搭子的课表码'); return; }
        renderBuddyComparison(bInp.value); return;
      }
      if (a === 'buddy-demo') {
        var demoTt = {
          entries: [
            { weekday: 1, start: 3, end: 4, startWeek: 1, endWeek: 20, parity: 0 },
            { weekday: 2, start: 1, end: 2, startWeek: 1, endWeek: 20, parity: 0 },
            { weekday: 3, start: 5, end: 6, startWeek: 1, endWeek: 20, parity: 0 },
            { weekday: 4, start: 1, end: 2, startWeek: 1, endWeek: 20, parity: 0 },
            { weekday: 5, start: 3, end: 4, startWeek: 1, endWeek: 20, parity: 0 }
          ]
        };
        var demoCode = encodeBuddyCode(demoTt, 1, '室友示例');
        var bInp2 = document.getElementById('buddyCodeInput');
        if (bInp2) bInp2.value = demoCode;
        renderBuddyComparison(demoCode);
        return;
      }
      if (a === 'cockpit-note') {
        var cn = el.dataset.courseName || '', pd = el.dataset.period || '';
        var matched = db.courses.find(function (c) { return c.name === cn; });
        openNoteEditor(null, { title: (cn || '课堂随记') + (pd ? (' · ' + pd) : ''), courseId: matched ? matched.id : '', body: '# 课堂要点\n- ' });
        return;
      }
      if (a === 'cockpit-courseware') {
        var cname = el.dataset.courseName || '';
        var pool = (REMOTE.courses || []).concat(db.courses || []);
        var mc = pool.find(function (c) { return c.name === cname || (cname && String(c.name || '').indexOf(cname) > -1); });
        if (mc) { COURSE.tab = 'courseware'; openCourse(mc.id); }
        else navigate('courses');
        return;
      }
      if (a === 'open-receipts') { openReceiptVault(); return; }
      if (a === 'copy-receipt') {
        var rList = readReceipts(), rc = rList[Number(el.dataset.idx)];
        if (!rc) return;
        var proof = '[GlassClass 作业提交回执]\n作业：' + rc.title + '\n时间：' + fmt(rc.submittedAt) + '\n附件：' + ((rc.files || []).map(function (f) { return f.name; }).join('、') || '正文作答') + '\n校验指纹：' + rc.digest;
        try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(proof); } catch (err) { }
        triggerCopyCheck(el); haptic(8); toast('已复制提交回执 ' + rc.digest); return;
      }
      if (a === 'hw-toggle-rename' || a === 'hw-toggle-rename-inline') {
        var hp = readHwPrefs(); hp.autoRename = !hp.autoRename; saveHwPrefs(hp);
        if (a === 'hw-toggle-rename-inline') openHomeworkForm(HW_DRAFT.id, HW_DRAFT.title);
        else render();
        toast(hp.autoRename ? '已开启自动规范命名' : '已关闭自动规范命名');
        return;
      }
      if (a === 'hw-ai-split') {
        var hwT = HW_DRAFT.title || '作业', hwD = HW_DRAFT.desc || '';
        toast('正在拆解作业子步骤…');
        (async function () {
          var steps = null;
          try {
            var aiOut = await callByokAi('把大学课程作业要求拆解为3到5条简短可执行的待办步骤，每行一条，不要编号。', '作业标题：' + hwT + '\n要求：' + hwD);
            if (aiOut) steps = aiOut.split(/\r?\n/).map(function (s) { return s.replace(/^[-*\d.、)\s]+/, '').trim(); }).filter(Boolean).slice(0, 5);
          } catch (e) { }
          if (!steps || !steps.length) steps = heuristicSplitHomeworkSteps(hwT, hwD);
          steps.forEach(function (st) { S.add(db, 'todos', { title: st, priority: 'normal' }); });
          persist(); syncReminders(); toast('已将 ' + steps.length + ' 条子步骤加入待办');
        })();
        return;
      }
      if (a === 'gpa-scale') {
        var gs0 = readGradesState(); gs0.scale = el.dataset.scale || '4.0'; saveGradesState(gs0); render(); return;
      }
      if (a === 'gpa-set-target') {
        var gs1 = readGradesState();
        return openForm('设定目标绩点 / 均分线', [{ label: '目标值（如 3.80 / 4.20 / 90）', name: 'target', type: 'number' }], { target: gs1.targetGpa || 3.8 }, function (v) {
          var num = parseFloat(v.target); if (isNaN(num) || num <= 0) { toast('请输入有效目标值'); return false; }
          gs1.targetGpa = num; saveGradesState(gs1); render(); toast('目标线已更新为 ' + num.toFixed(2));
        });
      }
      if (a === 'gpa-seed-demo') {
        var gs2 = readGradesState();
        gs2.items = [
          { name: '高等数学（上）', term: '2025-2026-1', credits: 5.0, score: 91, category: '必修' },
          { name: '程序设计基础', term: '2025-2026-1', credits: 3.5, score: 95, category: '必修' },
          { name: '线性代数与矩阵论', term: '2025-2026-2', credits: 3.0, score: 88, category: '必修' },
          { name: '离散数学', term: '2025-2026-2', credits: 3.5, score: 92, category: '必修' },
          { name: '大学物理', term: '2025-2026-2', credits: 4.0, score: 84, category: '必修' }
        ];
        gs2.sims = [
          { name: '数据结构与算法（预估）', term: '2026-2027-1', credits: 4.0, score: 92, isSim: true },
          { name: '操作系统原理（预估）', term: '2026-2027-1', credits: 3.5, score: 89, isSim: true }
        ];
        saveGradesState(gs2); render(); toast('已载入示例成绩与推演滑块'); return;
      }
      if (a === 'new-grade') {
        return openForm('录入课程成绩', [
          { label: '课程名称', name: 'name' },
          { label: '学期（如 2026-2027-1）', name: 'term' },
          { label: '学分', name: 'credits', type: 'number' },
          { label: '百分成绩（0-100）', name: 'score', type: 'number' }
        ], { term: '2026-2027-1', credits: '3', score: '90' }, function (v) {
          if (!String(v.name || '').trim()) { toast('请填写课程名称'); return false; }
          var gs3 = readGradesState();
          gs3.items.unshift({ name: String(v.name).trim(), term: String(v.term || '当前学期').trim(), credits: Math.max(0.5, parseFloat(v.credits) || 2), score: clamp(parseFloat(v.score) || 0, 0, 100) });
          saveGradesState(gs3); render(); toast('已添加成绩记录');
        });
      }
      if (a === 'del-grade') {
        var gs4 = readGradesState(), gi = Number(el.dataset.idx);
        if (!isNaN(gi) && gs4.items[gi]) {
          var removedG = gs4.items.splice(gi, 1)[0];
          saveGradesState(gs4); render();
          toast('已删除成绩「' + (removedG.name || '') + '」', {
            actionLabel: '撤销',
            onAction: function () {
              var gCur = readGradesState();
              gCur.items.splice(Math.min(gi, gCur.items.length), 0, removedG);
              saveGradesState(gCur); render(); toast('已恢复成绩');
            }
          });
        }
        return;
      }
      if (a === 'new-sim-course') {
        return openForm('添加 GPA 推演课程', [
          { label: '未出分课程名称', name: 'name' },
          { label: '学分', name: 'credits', type: 'number' },
          { label: '初始预估分（50-100）', name: 'score', type: 'number' }
        ], { credits: '3.5', score: '90' }, function (v) {
          if (!String(v.name || '').trim()) { toast('请填写课程名'); return false; }
          var gs5 = readGradesState();
          gs5.sims.push({ name: String(v.name).trim(), term: '2026-2027-1', credits: Math.max(0.5, parseFloat(v.credits) || 3), score: clamp(parseFloat(v.score) || 88, 50, 100), isSim: true });
          saveGradesState(gs5); render(); toast('已加入实时推演滑块');
        });
      }
      if (a === 'del-sim-course') {
        var gs6 = readGradesState(), si = Number(el.dataset.idx);
        if (!isNaN(si) && gs6.sims[si]) { gs6.sims.splice(si, 1); saveGradesState(gs6); render(); }
        return;
      }
      if (a === 'note-filter') { NOTE_FILTER = el.dataset.courseId || 'all'; haptic('tick'); patchPartial('notes'); return; }
      if (a === 'export-notes-md') {
        var exp = exportNotesMarkdown(NOTE_FILTER);
        downloadTextFile(exp.filename, 'text/markdown;charset=utf-8', exp.content);
        toast('已导出复习提纲 ' + exp.filename); return;
      }
      if (a === 'pick-note-photo') {
        var pinp = document.getElementById('notePhotoPicker');
        if (!pinp) {
          pinp = document.createElement('input'); pinp.type = 'file'; pinp.accept = 'image/*'; pinp.id = 'notePhotoPicker'; pinp.style.display = 'none';
          pinp.onchange = function (ev) {
            var file = ev.target.files && ev.target.files[0]; if (!file) return;
            var rd = new FileReader();
            rd.onload = function () {
              var img = new Image();
              img.onload = function () {
                try {
                  var max = 1080, sc = Math.min(1, max / Math.max(img.width || 1, img.height || 1));
                  var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * sc)); c.height = Math.max(1, Math.round(img.height * sc));
                  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                  NOTE_DRAFT_PHOTOS.push(c.toDataURL('image/jpeg', 0.78));
                  renderNoteDraftPhotos(); toast('已添加板书图片');
                } catch (e) { NOTE_DRAFT_PHOTOS.push(rd.result); renderNoteDraftPhotos(); }
              };
              img.src = rd.result;
            };
            rd.readAsDataURL(file);
          };
          document.body.appendChild(pinp);
        }
        pinp.value = ''; pinp.click(); return;
      }
      if (a === 'rm-note-draft-photo') {
        var pi = Number(el.dataset.idx); if (!isNaN(pi)) { NOTE_DRAFT_PHOTOS.splice(pi, 1); renderNoteDraftPhotos(); } return;
      }
      if (a === 'view-note-photo') {
        var phs = getNotePhotos(el.dataset.note), src = phs[Number(el.dataset.idx)];
        if (src) openPhotoLightbox(src); return;
      }
      if (a === 'note-to-cards') {
        var nt = db.notes.find(function (x) { return x.id === el.dataset.id; });
        if (!nt) return;
        var cname2 = courseNameById(nt.courseId);
        toast('正在从随记提炼复习闪卡…');
        (async function () {
          var cards = null;
          try {
            var aiTxt = await callByokAi('将以下课堂笔记提炼为3到6张问答闪卡，严格返回 JSON 数组 [{"q":"问题","a":"答案"}]，不要其他文字。', '标题：' + nt.title + '\n正文：' + nt.body);
            if (aiTxt) {
              var m = aiTxt.match(/\[[\s\S]*\]/);
              if (m) cards = JSON.parse(m[0]).map(function (c) { return { q: c.q, a: c.a, course: cname2 }; });
            }
          } catch (e) { }
          if (!cards || !cards.length) cards = heuristicExtractFlashcards(nt.title, nt.body, cname2);
          var nAdded = addFlashcards(cards);
          render(); toast('已提炼 ' + nAdded + ' 张闪卡至复习工坊');
          openFlashcardsModal();
        })();
        return;
      }
      if (a === 'open-flashcards') { openFlashcardsModal(); return; }
      if (a === 'fc-flip') { FC_SESSION.flipped = !FC_SESSION.flipped; renderFlashcardsModal(); return; }
      if (a === 'fc-rate') {
        var curCard = FC_SESSION.deck[FC_SESSION.idx];
        if (curCard) reviewFlashcardSm2(curCard.id, Number(el.dataset.q || 3));
        FC_SESSION.idx++; FC_SESSION.flipped = false; haptic(6); renderFlashcardsModal(); return;
      }
      if (a === 'new-flashcard') {
        return openForm('新建复习闪卡', [
          { label: '所属课程（选填）', name: 'course' },
          { label: '正面问题 (Question)', name: 'q' },
          { label: '背面答案 (Answer)', name: 'a' }
        ], {}, function (v) {
          if (!String(v.q || '').trim() || !String(v.a || '').trim()) { toast('请填写问题与答案'); return false; }
          addFlashcards([{ course: v.course, q: v.q, a: v.a }]);
          toast('已加入闪卡库'); openFlashcardsModal(); return false;
        });
      }
      if (a === 'rem-toggle') {
        var rp = readReminderPrefs(); rp.enabled = !rp.enabled; saveReminderPrefs(rp); render();
        toast(rp.enabled ? '已开启课前与 DDL 本地提醒' : '已关闭本地提醒'); return;
      }
      if (a === 'rem-toggle-ddl') {
        var rp2 = readReminderPrefs(); rp2.ddlLadder = !rp2.ddlLadder; saveReminderPrefs(rp2); render();
        toast(rp2.ddlLadder ? '已开启 DDL 24/3/1h 阶梯提醒' : '已关闭 DDL 阶梯提醒'); return;
      }
      if (a === 'rem-lead') {
        var rp3 = readReminderPrefs(); rp3.classLeadMin = Number(el.dataset.min || 15); saveReminderPrefs(rp3); render();
        toast('已设为课前 ' + rp3.classLeadMin + ' 分钟提醒'); return;
      }
      if (a === 'rem-test') {
        var sched = syncReminders();
        if (window.GlassClassHost && window.GlassClassHost.testReminderNotification) {
          window.GlassClassHost.testReminderNotification('GlassClass 提醒通道就绪', '已为您排期未来 7 天共 ' + sched.length + ' 条课前与 DDL 提醒');
        } else if (typeof Notification !== 'undefined') {
          try {
            if (Notification.permission === 'granted') new Notification('GlassClass 提醒已就绪', { body: '已排期 ' + sched.length + ' 条课前与 DDL 提醒' });
            else if (Notification.requestPermission) Notification.requestPermission();
          } catch (e) { }
        }
        toast('提醒引擎正常 · 已排期 ' + sched.length + ' 条日程'); return;
      }
      if (a === 'save-ai-cfg') {
        var hp2 = readHwPrefs();
        var tplEl = document.getElementById('hwRenameTplInput');
        if (tplEl && tplEl.value.trim()) { hp2.template = tplEl.value.trim(); saveHwPrefs(hp2); }
        saveAiConfig({
          baseUrl: (document.getElementById('aiBaseUrl') || {}).value || 'https://api.openai.com/v1',
          model: (document.getElementById('aiModel') || {}).value || 'gpt-4o-mini',
          apiKey: (document.getElementById('aiApiKey') || {}).value || ''
        });
        toast('已保存 AI 与命名配置'); render(); return;
      }
      if (a === 'cmd-theme') {
        closeModal();
        db.settings.theme = isDarkTheme() ? 'light' : 'dark';
        persist(); haptic(6); render();
        toast(db.settings.theme === 'dark' ? '已切换为深色外观' : '已切换为浅色外观');
        return;
      }
      if (a === 'join-course') { openJoinCourseModal(); return; }
      if (a === 'home-rollcall') {
        if (AUTH.state !== 'authenticated') { navigate('settings'); toast('请先登录畅课账号'); return; }
        loadRollcalls(); toast('正在刷新进行中的课堂签到…'); return;
      }
      if (a === 'radar-open') { openRadar(el.dataset.id, el.dataset.title); return; }
      if (a === 'radar-locate') { requestNativeLocation(); return; }
      if (a === 'radar-submit') { submitRadar(); return; }
      if (a === 'notif-refresh') { loadNotifications(); return; }
      if (a === 'notif-read-all') {
        if (!nativeProvider || !nativeProvider.markAlertRead) { toast('原生连接不可用'); return; }
        nativeProvider.markAlertRead().then(function () { toast('已全部标记为已读'); loadNotifications(); }).catch(function (e) { toast('操作失败：' + errText(e)); });
        return;
      }
      if (a === 'sem-filter') { REMOTE.semFilter = el.dataset.sem || 'all'; render(); return; }
      if (a === 'res-tab') {
        RES.tab = el.dataset.tab === 'shared' ? 'shared' : (el.dataset.tab === 'offline' ? 'offline' : 'mine');
        if (RES.tab === 'offline') { render(); return; }
        RES.loaded = false; loadResources(true); return;
      }
      if (a === 'open-tc-activity') {
        launchTronclassActivity({ url: el.dataset.url || '', activityId: el.dataset.id || '', courseId: el.dataset.courseId || COURSE.id || '', title: el.dataset.title || '畅课活动' });
        return;
      }
      if (a === 'cache-course-all') {
        var curCourse = remoteCourse(COURSE.id);
        startBatchCacheCourseware(COURSE.id, curCourse && curCourse.name, COURSE.data || []);
        return;
      }
      if (a === 'cache-one-cw') {
        var curCourse1 = remoteCourse(COURSE.id);
        startBatchCacheCourseware(COURSE.id, curCourse1 && curCourse1.name, [{ id: el.dataset.id, refId: el.dataset.ref || el.dataset.id, title: el.dataset.name || '课件', size: Number(el.dataset.size || 0) }]);
        return;
      }
      if (a === 'open-offline-cw') {
        if (window.GlassClassHost && window.GlassClassHost.openOfflineFileEx) {
          window.GlassClassHost.openOfflineFileEx(el.dataset.path || '', el.dataset.name || '离线课件', el.dataset.key || '', el.dataset.courseId || '', el.dataset.courseName || '');
        } else if (window.GlassClassHost && window.GlassClassHost.openOfflineFile) {
          window.GlassClassHost.openOfflineFile(el.dataset.path || '', el.dataset.name || '离线课件');
        } else {
          toast('离线文件就绪：' + (el.dataset.name || '课件'));
        }
        return;
      }
      if (a === 'del-offline-cw') {
        var dk = el.dataset.key || '';
        if (window.GlassClassHost && window.GlassClassHost.deleteOfflineCourseware) {
          window.GlassClassHost.deleteOfflineCourseware(dk);
        } else {
          var arrOff = readJson(OFFLINE_CW_KEY, []).filter(function (x) { return x && x.key !== dk; });
          saveJson(OFFLINE_CW_KEY, arrOff);
        }
        render(); toast('已移除离线缓存'); return;
      }
      if (a === 'clear-offline-cw') {
        openConfirmSheet({
          title: '清空离线课件',
          body: '将移除本地已缓存的所有离线课件文件，云端原文件不受影响。',
          confirmText: '全部清空',
          danger: true,
          onConfirm: function () {
            if (window.GlassClassHost && window.GlassClassHost.deleteOfflineCourseware) {
              window.GlassClassHost.deleteOfflineCourseware('ALL');
            } else {
              saveJson(OFFLINE_CW_KEY, []);
            }
            render(); toast('已清空全部离线课件');
          }
        });
        return;
      }
      if (a === 'eams-freerooms') {
        if (window.GlassClassHost && window.GlassClassHost.openEamsUrl) window.GlassClassHost.openEamsUrl(getEamsUrl(), 'freerooms');
        else if (window.GlassClassHost && window.GlassClassHost.openEamsFreeRooms) window.GlassClassHost.openEamsFreeRooms();
        else if (window.GlassClassHost && window.GlassClassHost.openEams) window.GlassClassHost.openEams();
        else toast('请在 Android 端点击调用教务空教室查询，或点「示例楼栋」体验');
        return;
      }
      if (a === 'dismiss-onboard') {
        try { storage.setItem(ONBOARD_KEY, 'dismissed'); } catch (e) { }
        render(); return;
      }
      if (a === 'onboard-login') {
        SETTINGS_OPEN.account = true;
        navigate('settings');
        setTimeout(function () { var u = document.getElementById('ssoUser'); if (u) try { u.focus(); } catch (e) { } }, 60);
        return;
      }
      if (a === 'toggle-swipe') {
        var sr = el.closest && el.closest('.ap-swipe-row');
        if (sr) {
          var nextOpen = !sr.classList.contains('is-swiped');
          document.querySelectorAll('.ap-swipe-row.is-swiped').forEach(function (other) { if (other !== sr) other.classList.remove('is-swiped'); });
          sr.classList.toggle('is-swiped', nextOpen);
        }
        return;
      }
      if (a === 'bell-preset') {
        var pk = el.dataset.preset;
        if (BELL_PRESETS[pk]) {
          var sc0 = readScheduleConfig();
          sc0.preset = pk;
          sc0.periods = BELL_PRESETS[pk].periods.map(function (p) { return [p[0], p[1]]; });
          saveScheduleConfig(sc0);
          render(); toast('已切换至 ' + BELL_PRESETS[pk].label);
        }
        return;
      }
      if (a === 'edit-bells') { openBellScheduleModal(); return; }
      if (a === 'add-day-override') { openDayOverrideModal(); return; }
      if (a === 'del-day-override') {
        var scD = readScheduleConfig(), oIdx = Number(el.dataset.idx);
        if (!isNaN(oIdx) && scD.dayOverrides[oIdx]) {
          scD.dayOverrides.splice(oIdx, 1);
          saveScheduleConfig(scD);
          render(); toast('已移除该日调休规则');
        }
        return;
      }
      if (a === 'export-diagnostics') {
        downloadTextFile('glassclass-diagnostics.json', 'application/json', buildDiagnosticReport());
        toast('已导出脱敏诊断报告（已自动移除密码、Cookie 与学号）');
        return;
      }
      if (a === 'ota-check') {
        SETTINGS_OPEN.about = true;
        triggerOtaCheck(false);
        return;
      }
      if (a === 'ota-mirror-preset') {
        db.settings.otaMirrorUrl = el.dataset.mirror || '';
        persist();
        SETTINGS_OPEN.about = true;
        render();
        toast(db.settings.otaMirrorUrl ? '已切换至国内镜像加速线路' : '已切换为直连 GitHub');
        return;
      }
      if (a === 'ota-apply-web') {
        var rWeb = OTA.result && OTA.result.web;
        var remW = OTA.result && OTA.result.remote;
        if (!rWeb || !rWeb.url) { toast('热更新包地址缺失'); return; }
        if (!window.GlassClassHost || !window.GlassClassHost.downloadWebOta) { toast('仅 Android 端支持应用内热更新'); return; }
        OTA.downloading = true; OTA.stage = 'web'; OTA.pct = 0; OTA.doneBytes = 0; OTA.totalBytes = Number(rWeb.size || 0); OTA.error = '';
        render();
        window.GlassClassHost.downloadWebOta(rWeb.url, rWeb.sha256 || '', (remW && remW.webVersion) || '', Number((remW && remW.minNativeCode) || 1), getOtaMirrorUrl());
        return;
      }
      if (a === 'ota-apply-apk') {
        var rApk = OTA.result && OTA.result.apk;
        var remA = OTA.result && OTA.result.remote;
        if (!rApk || !rApk.url) { toast('安装包地址缺失'); return; }
        if (!window.GlassClassHost || !window.GlassClassHost.downloadApkOta) { toast('仅 Android 端支持应用内安装 APK'); return; }
        OTA.downloading = true; OTA.stage = 'apk'; OTA.pct = 0; OTA.doneBytes = 0; OTA.totalBytes = Number(rApk.size || 0); OTA.error = '';
        render();
        window.GlassClassHost.downloadApkOta(rApk.url, rApk.sha256 || '', (remA && remA.versionName) || '', getOtaMirrorUrl());
        return;
      }
      if (a === 'ota-rollback') {
        openConfirmSheet({
          title: '回滚至内置 Web 版本',
          body: '将移除当前热更新包并立即重载 APK 内置界面，本地课表、随记与闪卡数据不会受影响。',
          confirmText: '立即回滚',
          danger: true,
          onConfirm: function () {
            if (window.GlassClassHost && window.GlassClassHost.rollbackWebOta) {
              window.GlassClassHost.rollbackWebOta();
            } else {
              toast('已回滚至内置版本');
            }
          }
        });
        return;
      }
      if (a === 'grade-sort') {
        GRADE_VIEW.sort = el.dataset.sort || 'term-desc';
        haptic('tick'); patchPartial('grades'); return;
      }
      if (a === 'grade-term') {
        GRADE_VIEW.term = el.dataset.term || 'all';
        if (GRADE_VIEW.term === 'all') GRADE_VIEW.failOnly = false;
        haptic('tick'); patchPartial('grades'); return;
      }
      if (a === 'grade-fail-toggle') {
        GRADE_VIEW.failOnly = !GRADE_VIEW.failOnly;
        haptic('tick'); patchPartial('grades'); return;
      }
      if (a === 'note-tag') {
        NOTE_TAG_FILTER = el.dataset.tag || 'all';
        haptic('tick'); patchPartial('notes'); return;
      }
      if (a === 'asg-tag') {
        ASG_TAG_FILTER = el.dataset.tag || 'all';
        haptic('tick'); patchPartial('asg'); return;
      }
      if (a === 'open-battery-settings') {
        if (window.GlassClassHost && window.GlassClassHost.openBatteryOptimizationSettings) {
          window.GlassClassHost.openBatteryOptimizationSettings();
        } else {
          toast('请在系统「设置 → 电池 / 应用管理 → GlassClass」中允许后台高耗电/无限制');
        }
        return;
      }
      if (a === 'clear-crash-log') {
        if (window.GlassClassHost && window.GlassClassHost.clearLastCrashReport) window.GlassClassHost.clearLastCrashReport();
        render(); toast('已清除崩溃记录'); return;
      }
      if (a === 'note-insert-tag') {
        var nb = document.getElementById('noteBodyInput');
        var tg = el.dataset.tag || '';
        if (nb && tg) {
          nb.value = (nb.value ? (nb.value.trimEnd() + ' ') : '') + tg + ' ';
          try { nb.focus(); } catch (e) { }
        }
        return;
      }
      if (a === 'rem-toggle-quiet') {
        var rpq = readReminderPrefs(); rpq.quietEnabled = !rpq.quietEnabled; saveReminderPrefs(rpq);
        render(); toast(rpq.quietEnabled ? '已开启勿扰时段' : '已关闭勿扰时段'); return;
      }
      if (a === 'rem-toggle-silence') {
        var rps = readReminderPrefs(); rps.classAutoSilence = !rps.classAutoSilence; saveReminderPrefs(rps);
        render();
        if (rps.classAutoSilence && window.GlassClassHost && window.GlassClassHost.hasDndAccess && !window.GlassClassHost.hasDndAccess()) {
          toast('请点「授权勿扰」以启用上课自动震动');
        } else {
          toast(rps.classAutoSilence ? '已开启上课自动震动（下课自动恢复）' : '已关闭上课自动震动');
        }
        return;
      }
      if (a === 'rem-toggle-capsule') {
        var rpc = readReminderPrefs(); rpc.liveCapsule = !(rpc.liveCapsule !== false); saveReminderPrefs(rpc);
        render();
        toast(rpc.liveCapsule ? '已开启上课实况胶囊（下课自动收起）' : '已关闭上课实况胶囊');
        return;
      }
      if (a === 'rem-toggle-practical') {
        var rpp = readReminderPrefs(); rpp.skipLongPractical = !(rpp.skipLongPractical !== false); saveReminderPrefs(rpp);
        render();
        toast(rpp.skipLongPractical ? '已自动跳过课程设计/实习等全天实践课提示' : '已恢复课程设计/实习类课程提示');
        return;
      }
      if (a === 'capsule-preview') {
        var ph = el.dataset.phase || 'pre';
        var ttSample = (readTimetable() && readTimetable().entries && readTimetable().entries[0]) || null;
        var sCourse = (ttSample && ttSample.name) || '有限元分析及应用';
        var sRoom = (ttSample && ttSample.room) || 'WM3102';
        if (window.GlassClassHost && window.GlassClassHost.previewLiveCapsule) {
          var okCap = window.GlassClassHost.previewLiveCapsule(ph, sCourse, sRoom);
          var phMsg = ph === 'live' ? '已发送「上课中」实况胶囊（90秒自动收起）'
            : (ph === 'ddl' ? '已发送「2h 临期 DDL」警示胶囊（走灵动环渠道）'
              : (ph === 'progress' ? '已发送「下载进度」实况胶囊（不覆盖上课胶囊）' : '已发送「即将上课」实况胶囊（90秒自动收起）'));
          toast(okCap ? phMsg : '请先授予通知与实况通知权限');
        } else {
          toast('请在魅族 21 安装新版 APK 后预览系统状态栏胶囊');
        }
        return;
      }
      if (a === 'open-flyme-channel') {
        var chId = el.dataset.channel || 'glassclass_urgent_ddl';
        if (window.GlassClassHost && window.GlassClassHost.openFlymeChannelSettings) {
          window.GlassClassHost.openFlymeChannelSettings(chId);
        } else if (window.GlassClassHost && window.GlassClassHost.openLiveNotificationSettings) {
          window.GlassClassHost.openLiveNotificationSettings();
        } else {
          toast('请在魅族 21 系统设置中开启「2小时临期 DDL」灵动环灯效');
        }
        return;
      }
      if (a === 'open-quick-note-win') {
        haptic('tick');
        var liveNow = getLiveClassSession();
        var qCourse = (liveNow && liveNow.entry && liveNow.entry.name) || '';
        if (window.GlassClassHost && window.GlassClassHost.openQuickNoteWindow) {
          window.GlassClassHost.openQuickNoteWindow(qCourse, '');
        } else {
          openNoteEditor(null, null);
        }
        return;
      }
      if (a === 'test-mengine') {
        var mk = el.dataset.kind || 'crown';
        haptic(mk);
        toast('mEngine 触感已触发：' + (mk === 'crown' ? '机械表冠刻度' : mk === 'confirm' ? '两段解压确认' : mk === 'reject' ? '低频阻尼' : '实况轻振'));
        return;
      }
      if (a === 'copy-deeplink') {
        var dlUri = el.dataset.uri || 'glassclass://scan';
        haptic('confirm');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(dlUri).catch(function () {});
        }
        toast('已复制协议 ' + dlUri + '（可粘贴进 Flyme 场景智能/快捷指令）');
        return;
      }
      if (a === 'capsule-dismiss') {
        if (window.GlassClassHost && window.GlassClassHost.dismissLiveCapsule) {
          window.GlassClassHost.dismissLiveCapsule();
          toast('已收起实况胶囊');
        } else {
          toast('当前无活动胶囊');
        }
        return;
      }
      if (a === 'open-live-notif-settings') {
        if (window.GlassClassHost && window.GlassClassHost.openLiveNotificationSettings) {
          window.GlassClassHost.openLiveNotificationSettings();
        } else {
          toast('请在系统「设置 → 通知和状态栏 → 实况通知」中开启 GlassClass');
        }
        return;
      }
      if (a === 'open-dnd-settings') {
        if (window.GlassClassHost && window.GlassClassHost.openDndSettings) window.GlassClassHost.openDndSettings();
        else toast('请在 Android 系统设置中授予 GlassClass 勿扰权限');
        return;
      }
      if (a === 'toggle-course-mute' || a === 'unmute-course') {
        var mName = String(el.dataset.name || '').trim();
        if (!mName) return;
        var rpm = readReminderPrefs();
        var existsM = isCourseMuted(mName, rpm);
        if (existsM) {
          var nk = normCourseKey(mName);
          rpm.mutedCourses = rpm.mutedCourses.filter(function (x) { return normCourseKey(x) !== nk; });
          saveReminderPrefs(rpm);
          toast('已恢复「' + mName + '」提醒');
        } else {
          rpm.mutedCourses.push(mName);
          saveReminderPrefs(rpm);
          toast('已静音「' + mName + '」提醒与自动震动');
        }
        if (a === 'toggle-course-mute') closeModal();
        render(); return;
      }
      if (a === 'open-term-archives') { openTermArchivesModal(); return; }
      if (a === 'term-archive-now') {
        var arc = archiveCurrentTimetable();
        toast(arc ? ('已归档：' + arc.label) : '当前没有可归档的课表');
        openTermArchivesModal(); return;
      }
      if (a === 'term-archive-view') {
        VIEWING_ARCHIVE_ID = el.dataset.id || null;
        TT.week = 1; closeModal(); render(); toast('已切换至历史归档学期（只读）'); return;
      }
      if (a === 'term-archive-exit') {
        VIEWING_ARCHIVE_ID = null;
        var curLiveTt = readTimetable();
        TT.week = curLiveTt ? liveCurrentWeek(curLiveTt) : 1;
        closeModal(); render(); toast('已返回当前学期'); return;
      }
      if (a === 'term-archive-del') {
        var delId = el.dataset.id || '';
        var keptArc = readTermArchives().filter(function (x) { return x && x.id !== delId; });
        saveTermArchives(keptArc);
        if (VIEWING_ARCHIVE_ID === delId) VIEWING_ARCHIVE_ID = null;
        openTermArchivesModal(); toast('已删除该学期归档'); return;
      }
      if (a === 'sprint-add-check') {
        var sk = el.dataset.key || '', scName = el.dataset.course || '科目';
        return openForm('添加复习考点 · ' + scName, [{ label: '章节或考点名称', name: 'text' }], {}, function (v) {
          var txt = String(v.text || '').trim();
          if (!txt) { toast('请输入考点名称'); return false; }
          var sst = readSprintState();
          if (!Array.isArray(sst.checklists[sk])) sst.checklists[sk] = [];
          sst.checklists[sk].push({ id: 'ck_' + Date.now(), text: txt, done: false });
          saveSprintState(sst); render(); toast('已加入复习清单');
        });
      }
      if (a === 'sprint-toggle-check') {
        var sk2 = el.dataset.key || '', ci2 = Number(el.dataset.idx);
        var sst2 = readSprintState();
        if (sst2.checklists[sk2] && sst2.checklists[sk2][ci2]) {
          sst2.checklists[sk2][ci2].done = !sst2.checklists[sk2][ci2].done;
          saveSprintState(sst2); haptic(6); render();
        }
        return;
      }
      if (a === 'sprint-del-check') {
        var sk3 = el.dataset.key || '', ci3 = Number(el.dataset.idx);
        var sst3 = readSprintState();
        if (sst3.checklists[sk3] && sst3.checklists[sk3][ci3]) {
          var removedCk = sst3.checklists[sk3].splice(ci3, 1)[0];
          saveSprintState(sst3); render();
          toast('已移除考点', {
            actionLabel: '撤销',
            onAction: function () {
              var sCur = readSprintState();
              if (!Array.isArray(sCur.checklists[sk3])) sCur.checklists[sk3] = [];
              sCur.checklists[sk3].splice(Math.min(ci3, sCur.checklists[sk3].length), 0, removedCk);
              saveSprintState(sCur); render(); toast('已恢复考点');
            }
          });
        }
        return;
      }
      if (a === 'toast-undo') {
        var fn = ACTIVE_UNDO;
        ACTIVE_UNDO = null;
        var tEl = $('#toast'); if (tEl) tEl.dataset.open = 'false';
        if (typeof fn === 'function') fn();
        return;
      }
      if (a === 'confirm-sheet-ok') {
        var cb = CONFIRM_CALLBACK;
        CONFIRM_CALLBACK = null;
        closeModal();
        if (typeof cb === 'function') cb();
        return;
      }
      if (a === 'export-tt-png') {
        var viewArc = getViewingArchive();
        var srcTt = viewArc ? viewArc.timetable : readTimetable();
        if (!srcTt || !srcTt.entries || !srcTt.entries.length) { toast('暂无课表可导出，请先导入或添加课程'); return; }
        var curW = TT.week || liveCurrentWeek(srcTt);
        var outPng = renderTimetablePng(srcTt, curW, isDarkTheme());
        if (window.GlassClassHost && window.GlassClassHost.savePngToGallery && outPng.dataUrl) {
          toast('正在保存高清课表图到相册…');
          window.GlassClassHost.savePngToGallery(outPng.filename, outPng.dataUrl);
        } else if (outPng.dataUrl) {
          try {
            var lnk = document.createElement('a');
            lnk.href = outPng.dataUrl; lnk.download = outPng.filename; lnk.click();
            toast('已导出高清课表图：' + outPng.filename);
          } catch (e) { toast('已生成高清课表图'); }
        } else {
          toast('高清课表图已就绪（' + outPng.width + '×' + outPng.height + '）');
        }
        return;
      }
      if (a === 'tt-deep-courseware' || a === 'tt-deep-homework' || a === 'tt-deep-live' || a === 'tt-deep-note') {
        var dName = el.dataset.name || '';
        var matched = matchCourseByName(dName);
        closeModal();
        if (a === 'tt-deep-note') {
          navigate('notes');
          setTimeout(function () {
            openNoteEditor(null, { courseId: matched ? matched.id : '', title: dName ? (dName + ' 课堂随记') : '' });
          }, 40);
          return;
        }
        var targetTab = a === 'tt-deep-courseware' ? 'courseware' : (a === 'tt-deep-homework' ? 'homework' : 'live');
        if (matched && nativeProvider && AUTH.state === 'authenticated') {
          openCourse(matched.id);
          loadCourseTab(targetTab);
        } else if (a === 'tt-deep-homework') {
          navigate('assignments');
        } else if (a === 'tt-deep-courseware') {
          navigate('resources');
        } else {
          navigate('courses');
          toast('请先连接畅课以查看「' + dName + '」课堂直播');
        }
        return;
      }
      if (a === 'freerooms-building') { FREE_ROOMS.building = el.dataset.b || 'all'; render(); return; }
      if (a === 'freerooms-seats') { FREE_ROOMS.minSeats = Number(el.dataset.seats || 0); render(); return; }
      if (a === 'freerooms-demo') {
        saveFreeRoomsState({
          fetchedAt: new Date().toISOString(),
          rooms: [
            { room: 'WM1102', building: '渭水WM', seats: 120, type: '多媒体阶梯教室', slot: '当前空闲' },
            { room: 'WM2205', building: '渭水WM', seats: 60, type: '智慧教室', slot: '当前空闲' },
            { room: 'WX3104', building: '渭水WX', seats: 90, type: '多媒体教室', slot: '1-4节空闲' },
            { room: 'WX2301', building: '渭水WX', seats: 48, type: '研讨教室', slot: '5-8节空闲' },
            { room: 'b303', building: '明远教学楼', seats: 140, type: '合堂教室', slot: '当前空闲' }
          ]
        });
        FREE_ROOMS.building = 'all'; FREE_ROOMS.minSeats = 0; render(); toast('已载入示例空教室'); return;
      }
      if (a === 'gpa-edit-targets') {
        var gsT = readGradesState();
        var tg = Object.assign({}, DEFAULT_CREDIT_TARGETS, gsT.creditTargets || {});
        return openForm('设置毕业学分要求', [
          { label: '必修课目标学分', name: 'required', type: 'number' },
          { label: '专业选修目标学分', name: 'elective', type: 'number' },
          { label: '通识选修目标学分', name: 'general', type: 'number' },
          { label: '实践与实验目标学分', name: 'practice', type: 'number' }
        ], tg, function (v) {
          gsT.creditTargets = {
            required: Math.max(1, parseFloat(v.required) || 100),
            elective: Math.max(1, parseFloat(v.elective) || 28),
            general: Math.max(1, parseFloat(v.general) || 16),
            practice: Math.max(1, parseFloat(v.practice) || 16)
          };
          saveGradesState(gsT); render(); toast('毕业学分目标已更新');
        });
      }
      if (a === 'swr-retry') { refreshActiveView(); return; }
      if (a === 'qr-camera-scan') {
        if (window.GlassClassHost && window.GlassClassHost.openQrScanner) {
          window.GlassClassHost.openQrScanner();
        } else {
          toast('当前浏览器预览无原生相机桥，可使用下方相册识别或手动粘贴');
        }
        return;
      }
      if (a === 'res-folder') { RES.stack.push({ id: RES.parentId, name: el.dataset.name || '文件夹' }); RES.parentId = Number(el.dataset.id) || 0; loadResources(true); return; }
      if (a === 'res-up') { var prev = RES.stack.pop(); RES.parentId = prev ? (prev.id || 0) : 0; loadResources(true); return; }
      if (a === 'res-refresh') { loadResources(true); return; }
      if (a === 'res-upload') {
        if (window.GlassClassHost && window.GlassClassHost.pickAndUploadFile) { toast('正在打开文件选择器…'); window.GlassClassHost.pickAndUploadFile('resources', RES.parentId || 0); }
        else toast('当前环境不支持原生上传');
        return;
      }
      if (a === 'preview-upload') {
        if (window.GlassClassHost && window.GlassClassHost.previewUploadEx && el.dataset.courseId) {
          toast('正在打开预览：' + (el.dataset.name || '文件'));
          window.GlassClassHost.previewUploadEx(el.dataset.id, el.dataset.name || '', el.dataset.ref || el.dataset.id || '', el.dataset.courseId || '', el.dataset.courseName || '');
        } else if (window.GlassClassHost && window.GlassClassHost.previewUpload) {
          toast('正在打开预览：' + (el.dataset.name || '文件'));
          window.GlassClassHost.previewUpload(el.dataset.id, el.dataset.name || '', el.dataset.ref || el.dataset.id || '');
        } else toast('当前环境不支持应用内预览');
        return;
      }
      if (a === 'download-upload') {
        if (window.GlassClassHost && window.GlassClassHost.downloadUploadWithRef) { toast('开始下载：' + (el.dataset.name || '文件')); window.GlassClassHost.downloadUploadWithRef(el.dataset.id, el.dataset.name || '', el.dataset.ref || el.dataset.id || ''); }
        else if (window.GlassClassHost && window.GlassClassHost.downloadUpload) { toast('开始下载：' + (el.dataset.name || '文件')); window.GlassClassHost.downloadUpload(el.dataset.id, el.dataset.name || ''); }
        else toast('当前环境不支持原生下载');
        return;
      }
      if (a === 'open-live') {
        launchLiveActivity({ url: el.dataset.url || '', activityId: el.dataset.id || '', courseId: el.dataset.courseId || COURSE.id || '', title: el.dataset.title || '课堂直播' });
        return;
      }
      if (a === 'pin-widget') {
        syncDesktopWidget();
        var wKind = el.dataset.widget || 'timetable';
        if (window.GlassClassHost && window.GlassClassHost.pinWidget) {
          var okPinW = window.GlassClassHost.pinWidget(wKind);
          toast(okPinW ? '请在弹窗中确认添加微件到桌面' : '请长按手机桌面 → 小组件 → 添加 GlassClass');
        } else if (window.GlassClassHost && window.GlassClassHost.pinTimetableWidget) {
          var okPin = window.GlassClassHost.pinTimetableWidget();
          toast(okPin ? '请在弹窗中确认添加到桌面' : '请长按手机桌面 → 小组件 → 添加 GlassClass');
        } else toast('微件预览已同步 · 在 Android 端可一键固定至手机桌面');
        return;
      }
      if (a === 'open-exam-desk') { closeModal(); openExamDesk(el.dataset.course || ''); return; }
      if (a === 'open-ota-from-home') { SETTINGS_OPEN.about = true; navigate('settings', 'push'); return; }
      if (a === 'dismiss-ota-pill') {
        try { storage.setItem('glassclass.ota.dismissed', String(el.dataset.ver || '')); } catch (e) { }
        var op = document.getElementById('homeOtaPill'); if (op) op.remove();
        haptic('tick'); return;
      }
      if (a === 'cmd-lan-share') { closeModal(); openLanShareModal(false); return; }
      if (a === 'cmd-school-adapter') { closeModal(); openSchoolAdapterModal(); return; }
      if (a === 'cmd-enc-backup') { closeModal(); openEncryptedExportModal(); return; }
      if (a === 'cmd-clear-cache') {
        closeModal();
        var freedCmd = (window.GC && window.GC.StorageManager) ? window.GC.StorageManager.clearCachesOnly(storage) : 0;
        haptic('confirm'); toast('已清理本地缓存并释放 ' + fmtBytes(freedCmd)); return;
      }
      if (a === 'cmd-capsule-preview') {
        closeModal();
        if (window.GlassClassHost && window.GlassClassHost.previewLiveCapsule) {
          window.GlassClassHost.previewLiveCapsule('live', '有限元分析及应用', 'WM3102');
          toast('已推送 Flyme 实况胶囊示例（90 秒后自动收起）');
        } else { toast('请在 Android 客户端内预览系统实况胶囊'); }
        return;
      }
      if (a === 'tt-add-slot') {
        haptic('tick');
        return openTtEntryPrefilled({ weekday: el.dataset.weekday, start: el.dataset.start, end: el.dataset.end });
      }
      if (a === 'new-tt-entry') {
        return openTtEntryPrefilled({ weekday: '1', start: '1', end: '2' });
      }
      if (a === 'new-exam') {
        return openForm('添加考试日程', [
          { label: '考试科目', name: 'course' }, { label: '考试日期（YYYY-MM-DD）', name: 'date' },
          { label: '考试时间（如 09:00-11:00）', name: 'time' }, { label: '考场 / 教室', name: 'room' }, { label: '座位号（选填）', name: 'seat' }
        ], {}, function (v) {
          if (!String(v.course || '').trim()) { toast('请填写考试科目'); return false; }
          var arr = readExams(), d = String(v.date || '').trim(), t = String(v.time || '').trim(), tm = t.match(/(\d{1,2}:\d{2})/);
          arr.push({ course: String(v.course).trim(), date: d, time: t, startIso: d ? (d + 'T' + (tm ? tm[1] : '09:00')) : '', room: String(v.room || '').trim(), seat: String(v.seat || '').trim(), type: '手动添加' });
          saveExams(arr); render(); toast('已加入考试时间表');
        });
      }
      if (a === 'del-exam') {
        var eIdx = Number(el.dataset.idx), eArr = sortedExams();
        if (!isNaN(eIdx) && eArr[eIdx]) {
          var removedEx = eArr.splice(eIdx, 1)[0];
          saveExams(eArr); syncDesktopWidget(); syncReminders(); render();
          toast('已移除考试「' + (removedEx.course || '') + '」', {
            actionLabel: '撤销',
            onAction: function () {
              var curEx = readExams();
              curEx.push(removedEx);
              saveExams(curEx); syncDesktopWidget(); syncReminders(); render(); toast('已恢复考试日程');
            }
          });
        }
        return;
      }
      if (a === 'open-forum-cat') { openForumCategory(el.dataset.id, el.dataset.title); return; }
      if (a === 'open-topic') { openTopicDetail(el.dataset.id); return; }
      if (a === 'new-topic') { openNewTopicForm(el.dataset.cat, el.dataset.title); return; }
      if (a === 'like-topic') { nativeProvider.likeTopic(el.dataset.id).then(function () { haptic(8); toast('已点赞'); openTopicDetail(el.dataset.id); }).catch(function (e) { toast('点赞失败：' + errText(e)); }); return; }
      if (a === 'reply-topic') {
        var rInp = document.getElementById('topicReplyInput'), rText = rInp ? String(rInp.value || '').trim() : '';
        if (!rText) { toast('回复内容不能为空'); return; }
        nativeProvider.replyTopic(el.dataset.id, rText).then(function () { toast('回复已发送'); openTopicDetail(el.dataset.id); }).catch(function (e) { toast('回复失败：' + errText(e)); });
        return;
      }
      if (a === 'open-bulletin') { openBulletinDetail(el.dataset.id, el.dataset.title); return; }
      if (a === 'hw-pick-local') {
        var hpUp = readHwPrefs();
        var stdBase = hpUp.autoRename ? formatStandardBaseName(HW_DRAFT.title || '作业', hpUp.template) : '';
        if (window.GlassClassHost && window.GlassClassHost.pickAndUploadFileRenamed && stdBase) {
          HW_DRAFT.uploading = true; renderHwAttachments(); window.GlassClassHost.pickAndUploadFileRenamed('homework', 0, stdBase);
        } else if (window.GlassClassHost && window.GlassClassHost.pickAndUploadFile) {
          HW_DRAFT.uploading = true; renderHwAttachments(); window.GlassClassHost.pickAndUploadFile('homework', 0);
        } else toast('当前预览环境不支持本地上传，请在 Android 端使用');
        return;
      }
      if (a === 'hw-pick-cloud') {
        var box = document.getElementById('hwCloudPicker'); if (!box) return;
        HW_DRAFT.cloudOpen = !HW_DRAFT.cloudOpen; if (!HW_DRAFT.cloudOpen) { box.innerHTML = ''; return; }
        box.innerHTML = '<p class="note-line">正在读取云端资源库…</p>';
        var cond = encodeURIComponent(JSON.stringify({ parent_id: 0 }));
        nativeProvider.apiGet('/api/user/resources?conditions=' + cond + '&page=1&page_size=25').then(function (r) {
          var files = pickList(r && r.data, ['uploads', 'resources', 'items', 'data']).filter(function (x) { return x && x.type !== 'folder' && !x.is_folder; });
          if (!files.length) { box.innerHTML = '<p class="note-line">云端资源库根目录暂无可选文件</p>'; return; }
          box.innerHTML = '<div class="attach-list">' + files.slice(0, 12).map(function (f) {
            var fid = pick(f.id, f.upload_id), fname = String(pick(f.name, f.title, f.filename) || ('文件 #' + fid));
            return '<div class="attach-chip"><span>' + esc(fname) + '</span><button type="button" style="color:var(--brand)" data-act="hw-add-cloud" data-id="' + esc(fid) + '" data-name="' + esc(fname) + '" data-size="' + Number(f.size || 0) + '">+ 添加</button></div>';
          }).join('') + '</div>';
        }).catch(function (e) { box.innerHTML = '<p class="note-line">读取失败：' + esc(errText(e)) + '</p>'; });
        return;
      }
      if (a === 'hw-add-cloud') {
        var cid = Number(el.dataset.id) || el.dataset.id;
        if (!HW_DRAFT.attachments.some(function (x) { return String(x.id) === String(cid); })) {
          HW_DRAFT.attachments.push({ id: cid, name: el.dataset.name || ('文件 #' + cid), size: Number(el.dataset.size || 0) });
          renderHwAttachments(); toast('已添加云端附件');
        }
        return;
      }
      if (a === 'hw-rm-attach') { var rIdx = Number(el.dataset.idx); if (!isNaN(rIdx)) { HW_DRAFT.attachments.splice(rIdx, 1); renderHwAttachments(); } return; }
      if (a === 'quick-post') { submitQuickCompose(el.dataset.kind || 'todos'); return; }
      if (a === 'fab-smart') {
        if (page === 'courses') return openForm('新建课程', courseFields(), {}, function (v) { S.add(db, 'courses', v); persist(); render(); toast('已添加课程'); });
        if (page === 'assignments') return openForm('新建作业', assignmentFields(), { status: 'todo' }, function (v) { S.add(db, 'assignments', v); persist(); render(); toast('已添加作业'); });
        if (page === 'notes') return openForm('新建随记', noteFields(), {}, function (v) { S.add(db, 'notes', v); persist(); render(); toast('已保存随记'); });
        if (page === 'timetable') { var b = document.querySelector('[data-act="new-tt-entry"]'); if (b) { b.click(); return; } }
        return openForm('新建待办', todoFields(), { priority: 'normal' }, function (v) { S.add(db, 'todos', v); persist(); render(); toast('已添加待办'); });
      }
      if (a === 'pick-wallpaper') { pickWallpaper(); return; }
      if (a === 'view-cover') { var cSrc = wallpaperData(); if (cSrc) openPhotoLightbox(cSrc, '学习封面'); return; }
      if (a === 'clear-wallpaper') { clearWallpaper(); return; }
      if (a === 'toggle-monet') { db.settings.monet = !(db.settings.monet !== false); persist(); render(); toast(db.settings.monet ? '已开启莫奈取色' : '已恢复默认强调色'); return; }
      if (a === 'recapture-monet') { extractPaletteFromStoredWallpaper(true); return; }
      if (a === 'security-probe') {
        if (!nativeProvider || !nativeProvider.securityProbeRollcalls) { toast('原生探针不可用'); return; }
        openConfirmSheet({
          title: '运行只读安全检查',
          body: '仅 GET 读取签到列表结构、掩码与 SHA-256，不会提交签到，也不会显示完整数字码。',
          confirmText: '开始检查',
          onConfirm: function () {
            var out = document.getElementById('securityResult'); if (out) { out.hidden = false; out.textContent = '检查中…'; }
            nativeProvider.securityProbeRollcalls().then(function (res) { if (out) out.textContent = JSON.stringify(res, null, 2); toast('只读检查完成'); })
              .catch(function (e) { if (out) out.textContent = '失败：' + errText(e); toast('检查失败：' + errText(e)); });
          }
        });
        return;
      }
      if (a === 'tt-course') { openTtCourse(el.dataset); return; }
      if (a === 'tt-exam') { openTtExam(el.dataset); return; }
      if (a === 'tt-conflict') { openTtConflictModal(el.dataset.cid); return; }
      if (a === 'tt-jump-week') { TT.week = Math.max(1, Number(el.dataset.week) || 1); TT.mode = 'grid'; haptic('tick'); patchPartial('timetable'); syncDesktopWidget(); return; }
      if (a === 'open-course') { openCourse(el.dataset.id); return; }
      if (a === 'course-back') { navigate('courses'); return; }
      if (a === 'course-tab') { loadCourseTab(el.dataset.tab || 'activities'); return; }
      if (a === 'course-reload') { loadCourseTab(COURSE.tab); return; }
      if (a === 'course-raw') { COURSE.raw = !COURSE.raw; render(); return; }
      if (a === 'qr-open' || a === 'qr-manual') { QR.id = el.dataset.id || null; QR.raw = ''; QR.parsed = null; QR.status = null; navigate('qr'); return; }
      if (a === 'qr-back') { navigate('home'); return; }
      if (a === 'qr-parse') { QR.raw = readQrInput(); QR.parsed = parseQrPayload(QR.raw); render(); return; }
      if (a === 'qr-submit') { submitQr(); return; }
      if (a === 'qr-file') { pickQrImage(); return; }
      if (a === 'copy-code') {
        var cc = el.dataset.code || ''; if (!cc) return;
        var copied = false;
        try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(cc); copied = true; } } catch (err) { }
        if (!copied) { try { var ta = document.createElement('textarea'); ta.value = cc; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); copied = true; } catch (err2) { } }
        triggerCopyCheck(el); haptic(8); toast(copied ? ('已复制签到码 ' + cc) : ('签到码：' + cc)); return;
      }
      if (a === 'new-course') return openForm('新建课程', courseFields(), {}, function (v) { S.add(db, 'courses', v); persist(); render(); toast('已添加课程'); });
      if (a === 'edit-course') { var c = db.courses.find(function (x) { return x.id === el.dataset.id; }); return openForm('编辑课程', courseFields(), c, function (v) { S.update(db, 'courses', c.id, v); persist(); render(); toast('已保存'); }); }
      if (a === 'new-assignment') return openForm('新建作业', assignmentFields(), { status: 'todo' }, function (v) { S.add(db, 'assignments', v); persist(); render(); toast('已添加作业'); });
      if (a === 'edit-asg') { var g = db.assignments.find(function (x) { return x.id === el.dataset.id; }); return openForm('编辑作业', assignmentFields(), g, function (v) { S.update(db, 'assignments', g.id, v); persist(); render(); toast('已保存'); }); }
      if (a === 'new-todo') return openForm('新建待办', todoFields(), { priority: 'normal' }, function (v) { S.add(db, 'todos', v); persist(); render(); toast('已添加待办'); });
      if (a === 'edit-todo') { var t = db.todos.find(function (x) { return x.id === el.dataset.id; }); return openForm('编辑待办', todoFields(), t, function (v) { S.update(db, 'todos', t.id, v); persist(); render(); toast('已保存'); }); }
      if (a === 'new-note') return openNoteEditor(null, NOTE_FILTER !== 'all' ? { courseId: NOTE_FILTER } : null);
      if (a === 'edit-note') { var n = db.notes.find(function (x) { return x.id === el.dataset.id; }); return openNoteEditor(n); }
      if (a === 'toggle-asg') { var x1 = db.assignments.find(function (i) { return i.id === el.dataset.id; }); if (!x1) return; S.update(db, 'assignments', x1.id, { status: x1.status === 'done' ? 'todo' : 'done' }); haptic('confirm'); persist(); if (page === 'assignments') patchPartial('asg'); else render(); return; }
      if (a === 'toggle-todo') { var x2 = db.todos.find(function (i) { return i.id === el.dataset.id; }); if (!x2) return; S.update(db, 'todos', x2.id, { done: !x2.done }); haptic('confirm'); persist(); if (page === 'assignments') patchPartial('asg'); else render(); return; }
      if (a === 'del') {
        var delKind = el.dataset.kind, delId = el.dataset.id;
        var listRef = db[delKind];
        var snapIdx = Array.isArray(listRef) ? listRef.findIndex(function (it) { return it && String(it.id) === String(delId); }) : -1;
        var snapItem = snapIdx >= 0 ? Object.assign({}, listRef[snapIdx]) : null;
        var snapPhotos = delKind === 'notes' ? getNotePhotos(delId).slice() : null;
        S.remove(db, delKind, delId); persist(); syncDesktopWidget(); syncReminders(); render();
        if (snapItem) {
          toast('已删除「' + String(snapItem.title || snapItem.name || '记录').slice(0, 14) + '」', {
            actionLabel: '撤销',
            onAction: function () {
              if (Array.isArray(db[delKind])) {
                db[delKind].splice(Math.min(snapIdx, db[delKind].length), 0, snapItem);
                if (delKind === 'notes' && snapPhotos && snapPhotos.length) setNotePhotos(snapItem.id, snapPhotos);
                persist(); syncDesktopWidget(); syncReminders(); render(); toast('已撤销删除');
              }
            }
          });
        } else {
          toast('已删除');
        }
        return;
      }
      if (a === 'native-login') {
        var entry = (document.getElementById('ssoUrl') || {}).value || '', user = (document.getElementById('ssoUser') || {}).value || '';
        var passEl = document.getElementById('ssoPass'), pass = passEl ? passEl.value : '';
        if (passEl) passEl.value = ''; draftPass = '';
        db.settings.ssoUrl = entry; db.settings.ssoUser = user; persist();
        nativeLogin(entry, user, pass); pass = null; return;
      }
      if (a === 'native-todo-refresh') { if (AUTH.state === 'unconfigured' || AUTH.state === 'unauthenticated' || AUTH.state === 'unavailable') { toast('请先在设置页登录'); return; } loadRemoteTodos(); return; }
      if (a === 'rollcall-refresh') { loadRollcalls(); return; }
      if (a === 'eams-import') {
        if (window.GlassClassHost && window.GlassClassHost.openEamsUrl) window.GlassClassHost.openEamsUrl(getEamsUrl(), '');
        else if (window.GlassClassHost && window.GlassClassHost.openEams) window.GlassClassHost.openEams();
        else toast('当前环境不支持教务导入');
        return;
      }
      if (a === 'tt-prev' || a === 'tt-next') { var tt = effectiveTimetable(readTimetable(), sortedExams()); var d2 = a === 'tt-next' ? 1 : -1; TT.week = Math.max(1, Math.min(tt.totalWeeks || 20, (TT.week || liveCurrentWeek(readTimetable())) + d2)); haptic('tick'); patchPartial('timetable'); syncDesktopWidget(); return; }
      if (a === 'tt-today') { var tt2 = readTimetable(); TT.week = liveCurrentWeek(tt2); haptic('tick'); patchPartial('timetable'); syncDesktopWidget(); return; }
      if (a === 'tt-calibrate-week') { openCalibrateWeekModal(); return; }
      if (a === 'tt-apply-calibrate') {
        var cw = Number(el.dataset.week) || 1;
        calibrateCurrentWeek(cw);
        closeModal(); render(); toast('已将本周校准为第 ' + cw + ' 教学周');
        return;
      }
      if (a === 'eams-silent-sync') {
        if (window.GlassClassHost && window.GlassClassHost.syncEamsSilentUrl) { toast('正在免登录后台更新课表与考试…'); window.GlassClassHost.syncEamsSilentUrl(true, getEamsUrl()); }
        else if (window.GlassClassHost && window.GlassClassHost.syncEamsSilent) { toast('正在免登录后台更新课表与考试…'); window.GlassClassHost.syncEamsSilent(true); }
        else toast('当前环境不支持后台教务同步');
        return;
      }
      if (a === 'tt-mode') { TT.mode = TT.mode === 'grid' ? 'list' : 'grid'; haptic('tick'); patchPartial('timetable'); return; }
      if (a === 'tt-set-mode') { var nm = el.dataset.mode === 'grid' ? 'grid' : 'list'; if (nm === TT.mode) return; TT.mode = nm; haptic('tick'); patchPartial('timetable'); return; }
      if (a === 'submit-homework') { openHomeworkForm(el.dataset.id, el.dataset.title || '作业'); return; }
      if (a === 'checkin-number') {
        if (!nativeProvider) { toast('原生连接不可用'); return; }
        var rid = el.dataset.id, ci = document.getElementById('rc-' + rid);
        var rcEntry = (REMOTE.rollcalls || []).filter(function (x) { return String(x.id) === String(rid); })[0] || {};
        var code = ci ? String(ci.value || '').trim() : String(rcEntry.numberCode || codeCache[rid] || '').trim();
        if (!/^\d{4}$/.test(code)) { toast('请输入 4 位数字签到码'); return; }
        openConfirmSheet({
          title: '确认提交数字签到',
          body: '即将使用签到码 ' + code + ' 向畅课提交本次考勤。',
          confirmText: '立即签到',
          onConfirm: function () {
            nativeProvider.answerNumberRollcall(rid, code).then(function () { haptic(12); toast('签到成功'); loadRollcalls(); }).catch(function (e) { toast('签到失败：' + errText(e)); });
          }
        });
        return;
      }
      if (a === 'checkin-self') {
        if (!nativeProvider) { toast('原生连接不可用'); return; }
        var selfRid = el.dataset.id;
        openConfirmSheet({
          title: '确认提交自助签到',
          body: '即将向畅课提交本次课堂自助签到。',
          confirmText: '立即签到',
          onConfirm: function () {
            nativeProvider.answerSelfRegistration(selfRid).then(function () { haptic(12); toast('签到成功'); loadRollcalls(); }).catch(function (e) { toast('签到失败：' + errText(e)); });
          }
        });
        return;
      }
      if (a === 'native-logout') { nativeLogout(); return; }
      if (a === 'native-refresh') { if (AUTH.state === 'unconfigured' || AUTH.state === 'unauthenticated' || AUTH.state === 'unavailable') { toast('请先在设置页登录'); return; } loadRemote(); return; }
      if (a === 'cancel') return closeModal();
      if (a === 'save') {
        var form = $('#modal'), out = {};
        form.querySelectorAll('input,select,textarea').forEach(function (i) { out[i.name] = i.value; });
        if (form._onSave && form._onSave(out) === false) return;
        closeModal(); return;
      }
      if (a === 'export') {
        var jsonText = S.exportJSON(db);
        if (window.GlassClassHost && window.GlassClassHost.exportJson) { window.GlassClassHost.exportJson(jsonText); return; }
        var blob = new Blob([jsonText], { type: 'application/json' }), url = URL.createObjectURL(blob), link = document.createElement('a');
        link.href = url; link.download = 'glassclass-backup.json'; link.click();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000); toast('已导出备份'); return;
      }
      if (a === 'import') {
        var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json,.gcbackup,text/plain';
        inp.onchange = function () {
          var f = inp.files[0]; if (!f) return;
          var rd = new FileReader();
          rd.onload = function () {
            try {
              if (window.GC && window.GC.CryptoBackup && window.GC.CryptoBackup.isEncryptedBackup(rd.result)) {
                openEncryptedImportModal(rd.result);
                return;
              }
              var res = S.importJSON(db, rd.result); db = res.db; draftPass = ''; persist(); render(); toast('已导入 ' + res.added + ' 条');
            }
            catch (err) { toast('导入失败：' + err.message); }
          };
          rd.readAsText(f);
        };
        inp.click(); return;
      }
      if (a === 'wipe') {
        openConfirmSheet({
          title: '清空所有本地数据',
          body: '将永久清除本地课表、随记、闪卡、考试、缓存、指纹托管与配置，此操作不可恢复。建议先导出备份。',
          confirmText: '确认清空',
          danger: true,
          onConfirm: function () {
            if (window.GC && window.GC.StorageManager) {
              window.GC.StorageManager.wipeAll(storage);
            } else {
              try { storage.removeItem(WALLPAPER_KEY); storage.removeItem(PALETTE_KEY); storage.removeItem(TT_KEY); storage.removeItem(EXAMS_KEY); storage.removeItem(SWR_KEY); storage.removeItem(FREEROOMS_KEY); storage.removeItem(OFFLINE_CW_KEY); storage.removeItem(ARCHIVE_KEY); storage.removeItem(SPRINT_KEY); storage.removeItem(READER_KEY); } catch (e) { }
            }
            if (window.GlassClassHost && window.GlassClassHost.clearBiometricCredential) {
              try { window.GlassClassHost.clearBiometricCredential(); } catch (e) { }
            }
            db = S.wipe(storage); draftPass = ''; TT.week = 1; VIEWING_ARCHIVE_ID = null; render(); toast('已彻底清空所有本地数据');
          }
        });
        return;
      }
    } catch (err) { toast('操作失败：' + err.message); }
  });

  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && String(e.key || '').toLowerCase() === 'k') { e.preventDefault(); openGlobalSearch(true); return; }
    if (e.key === 'Escape') { closeModal(); return; }
    var m = document.getElementById('modal');
    if (m && m.dataset.open === 'true' && m.dataset.context === 'flashcards') {
      if (e.key === ' ' || e.code === 'Space') { e.preventDefault(); FC_SESSION.flipped = !FC_SESSION.flipped; renderFlashcardsModal(); }
      else if (FC_SESSION.flipped && (e.key === '1' || e.key === '2' || e.key === '3')) {
        var qMap = { '1': 1, '2': 3, '3': 5 };
        var cc = FC_SESSION.deck[FC_SESSION.idx];
        if (cc) reviewFlashcardSm2(cc.id, qMap[e.key]);
        FC_SESSION.idx++; FC_SESSION.flipped = false; renderFlashcardsModal();
      }
    }
  });
  var scrim = document.getElementById('scrim'); if (scrim) scrim.addEventListener('click', function () { closeModal(); });

  document.addEventListener('click', function (e) {
    var field = e.target && e.target.closest && e.target.closest('input, textarea');
    if (!field) { var lbl = e.target && e.target.closest && e.target.closest('label.field'); if (lbl) field = lbl.querySelector('input, textarea'); }
    if (field && !field.disabled && !field.readOnly) {
      if (document.activeElement !== field) { try { field.focus(); } catch (err) { } }
      if (window.GlassClassHost && window.GlassClassHost.requestKeyboard) { try { window.GlassClassHost.requestKeyboard(); } catch (err2) { } }
    }
  }, true);

  document.addEventListener('focusin', function (e) {
    var t = e.target; if (!t || !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (/^(INPUT|TEXTAREA)$/.test(t.tagName) && window.GlassClassHost && window.GlassClassHost.requestKeyboard) { try { window.GlassClassHost.requestKeyboard(); } catch (err0) { } }
    setTimeout(function () {
      try { if (!t.getBoundingClientRect || !t.scrollIntoView) return; var rect = t.getBoundingClientRect(), vh = window.innerHeight || 640; if (rect.bottom > vh - 72 || rect.top < 110) t.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (err) { }
    }, 240);
  });

  document.addEventListener('focusout', function () {
    if (!pendingBgRender) return;
    setTimeout(flushPendingBgRender, 60);
  });

  if (window.addEventListener) {
    window.addEventListener('error', function (ev) {
      logDiag('error', (ev && ev.message) || 'runtime_error');
    });
    window.addEventListener('unhandledrejection', function (ev) {
      var r = ev && ev.reason;
      logDiag('promise', (r && r.message) || String(r || 'rejection'));
    });
    window.addEventListener('scroll', syncTopbarScroll, { passive: true });
    window.addEventListener('resize', function () {
      if (window.requestAnimationFrame) window.requestAnimationFrame(function () { positionGlidingIndicators(true); });
      else positionGlidingIndicators(true);
    }, { passive: true });
  }

  /* ==========================================================================
     Native Android Host Callbacks & Test Hooks
     ========================================================================== */
  window.__GC_EAMS_IMPORT__ = function (raw) {
    try {
      var ex = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (ex && ex.error) { toast(ex.error); return; }
      var prevTt = readTimetable();
      var tt = parseEamsExtract(ex, prevTt);
      if (!tt.entries.length) { toast('未识别到课程，请确认当前页是课表'); return; }
      if (prevTt && prevTt.entries && prevTt.entries.length) {
        archiveCurrentTimetable();
      }
      VIEWING_ARCHIVE_ID = null;
      saveTimetable(tt); syncDesktopWidget(); syncReminders(); syncClassSilence(); syncLiveCapsules(); TT.week = liveCurrentWeek(tt); TT.mode = 'grid';
      navigate('timetable');
      toast(tt.weekDetected === false
        ? ('已导入 ' + tt.entries.length + ' 个课程块（教务未返回周次，如不准可点「校准周次」）')
        : ('已导入 ' + tt.entries.length + ' 个课程块，已定位至第 ' + TT.week + ' 周'));
    } catch (e) { toast('课表解析失败：' + (e && e.message ? e.message : '格式不识别')); }
  };
  window.__GC_EAMS_EXAMS_IMPORT__ = function (raw) {
    try {
      var ex = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (ex && ex.error) { toast(ex.error); return; }
      var list = mergeExamLists([], (ex && Array.isArray(ex.exams)) ? ex.exams : []);
      if (!list.length) { toast('当前没有已安排时间的考试'); return; }
      saveExams(list); syncReminders(); syncLiveCapsules();
      var rawTt = readTimetable(), effTt = effectiveTimetable(rawTt, list), totalW = (effTt && effTt.totalWeeks) ? effTt.totalWeeks : 20;
      var slots = sortedExams().map(function (item) { return examGridSlot(item, effTt); }).filter(function (sl) { return sl && sl.week >= 1 && sl.week <= totalW; });
      var upcoming = slots.filter(function (sl) { return sl.countdown !== '已结束'; });
      if (upcoming.length) TT.week = upcoming[0].week; else if (slots.length) TT.week = slots[0].week;
      TT.mode = 'grid'; syncDesktopWidget(); navigate('timetable');
      var skipNote = (ex && ex.skipped > 0) ? ('（已跳过 ' + ex.skipped + ' 门未排期）') : '';
      toast('已导入 ' + list.length + ' 门已排期考试' + skipNote);
    } catch (e) { toast('考试信息解析失败'); }
  };
  window.__GC_UPLOAD_DONE__ = function (purpose, rawJson) {
    HW_DRAFT.uploading = false;
    try {
      var res = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      if (!res || res.cancelled) { renderHwAttachments(); return; }
      if (!res.ok) { toast('上传失败：' + (res.message || res.error || '未知错误')); renderHwAttachments(); return; }
      if (purpose === 'homework') { HW_DRAFT.attachments.push({ id: res.id, name: res.name || ('附件 #' + res.id), size: res.size || 0 }); renderHwAttachments(); toast('已上传附件：' + (res.name || '成功')); }
      else { toast('已上传到资源库：' + (res.name || '成功')); loadResources(true); }
    } catch (e) { toast('上传结果解析失败'); renderHwAttachments(); }
  };
  window.__GC_LAN_FILE__ = function (rawJson) {
    try {
      var meta = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      if (!meta || !meta.name) return;
      haptic('confirm');
      toast('收到电脑文件：' + meta.name);
      var m = document.getElementById('modal');
      if (m && m.dataset.open === 'true' && m.dataset.context === 'lan-share' && window.GlassClassHost && window.GlassClassHost.getLanShareStatus) {
        renderLanShareBody(JSON.parse(window.GlassClassHost.getLanShareStatus() || '{}'));
      }
    } catch (e) { }
  };
  window.__GC_BIO_RESULT__ = function (rawJson) {
    try {
      var r = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      if (!r) return;
      if (r.action === 'save') {
        if (r.ok) { haptic('confirm'); render(); toast('已开启超声波指纹无感续期（硬件加密托管）'); }
        else toast(r.error || '指纹绑定失败');
      } else if (r.action === 'relogin') {
        if (r.ok) {
          haptic('confirm'); AUTH.state = 'authenticated'; AUTH.error = null;
          loadRemote(); render(); toast('指纹验证通过，畅课会话已无感恢复');
        } else {
          toast('指纹续期失败：' + (r.error || '请改用密码登录'));
        }
      }
    } catch (e) { }
  };
  window.__GC_DOWNLOAD_DONE__ = function (ok, msg) { toast(msg || (ok ? '下载完成' : '下载失败')); };
  window.__GC_EXPORT_DONE__ = function (ok) { toast(ok ? '已导出备份文件' : '导出已取消'); };
  window.__GC_SET_INSETS__ = function (topPx, bottomPx, imePx) {
    var root = document.documentElement;
    if (typeof topPx === 'number' && topPx >= 0) root.style.setProperty('--safe-top', topPx + 'px');
    if (typeof bottomPx === 'number' && bottomPx >= 0) root.style.setProperty('--safe-bottom', bottomPx + 'px');
    if (typeof imePx === 'number' && imePx >= 0) { root.style.setProperty('--ime-bottom', imePx + 'px'); document.body.classList.toggle('ime-open', imePx > 60); }
  };
  window.__GC_BACK__ = function () {
    var m = document.getElementById('modal'); if (m && m.dataset.open === 'true') { closeModal(); return true; }
    if (page === 'course') { navigate('courses'); return true; }
    if (page === 'qr' || page === 'radar') { navigate('home'); return true; }
    if (page !== 'home') { navigate('home'); return true; }
    return false;
  };
  window.__GC_EAMS_SILENT_SYNC__ = function (kind, raw, manual) {
    try {
      if (kind === 'expired') { if (manual) toast('教务免登录会话已过期，点「教务导入」登录一次即可恢复自动更新'); return; }
      if (kind === 'error') {
        var er = null; try { er = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e0) { }
        if (manual) toast((er && er.error) || '后台教务连接失败');
        return;
      }
      var data = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (!data || data.error) { if (manual) toast((data && data.error) || '后台更新未取到数据'); return; }
      if (kind === 'timetable') {
        var prevTt = readTimetable();
        var tt = parseEamsExtract(data, prevTt);
        if (tt && tt.entries && tt.entries.length) {
          // 防呆：未明确识别到教学周时绝不把原本正常的学期周次重置成第 1 周
          if (data.weekDetected === false && prevTt) {
            var prevW = liveCurrentWeek(prevTt);
            tt.currentWeek = prevW;
            tt.semesterStart = prevTt.semesterStart || computeSemesterStart(prevW, new Date());
          }
          saveTimetable(tt); TT.week = liveCurrentWeek(tt); syncDesktopWidget(); syncReminders();
          if (manual) render(); else requestBackgroundRender();
          try { storage.setItem('glassclass.eams.lastSync', String(Date.now())); } catch (e) { }
          if (manual) toast('课表已更新（当前第 ' + TT.week + ' 周）');
        }
      } else if (kind === 'exams') {
        var list = Array.isArray(data.exams) ? data.exams.filter(function (item) {
          var dt = String((item && item.date) || '').trim();
          return /\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(dt) && !/未安排|待定|暂未/.test(dt);
        }) : [];
        if (list.length) {
          var merged = mergeExamLists(readExams(), list);
          saveExams(merged); syncDesktopWidget(); syncReminders();
          if (manual) render(); else requestBackgroundRender();
          try { storage.setItem('glassclass.eams.lastSync', String(Date.now())); } catch (e) { }
          if (manual) toast('考试日程已更新（共 ' + merged.length + ' 门已排期）');
        }
      }
    } catch (e) { }
  };
  window.__GC_EAMS_GRADES_IMPORT__ = function (raw) {
    try {
      var ex = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (ex && ex.error) { toast(ex.error); return; }
      var list = (ex && Array.isArray(ex.grades)) ? ex.grades.filter(function (g) { return g && g.name && !isNaN(Number(g.score)); }) : [];
      if (!list.length) { toast('未识别到有效成绩记录'); return; }
      var gs = readGradesState();
      gs.items = list;
      saveGradesState(gs);
      navigate('grades');
      toast('已导入 ' + list.length + ' 门课程成绩');
    } catch (e) { toast('成绩单解析失败'); }
  };
  window.__GC_EAMS_FREEROOMS_IMPORT__ = function (raw) {
    try {
      var ex = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (ex && ex.error) { toast(ex.error); return; }
      var list = (ex && Array.isArray(ex.rooms)) ? ex.rooms.filter(function (r) { return r && r.room; }) : [];
      if (!list.length) { toast('未识别到空闲教室'); return; }
      saveFreeRoomsState({ fetchedAt: ex.fetchedAt || new Date().toISOString(), rooms: list });
      FREE_ROOMS.building = 'all'; FREE_ROOMS.minSeats = 0;
      navigate('freerooms');
      toast('已同步 ' + list.length + ' 间空闲教室');
    } catch (e) { toast('空教室解析失败'); }
  };
  window.__GC_QR_SCANNED__ = function (raw, err) {
    if (err) { toast(err); page = 'qr'; render(); return; }
    if (!raw) return;
    QR.raw = String(raw);
    QR.parsed = parseQrPayload(QR.raw);
    QR.status = '已实时扫码识别';
    page = 'qr';
    render();
    var parsedId = (QR.parsed && QR.parsed.id) || QR.id;
    if (parsedId && QR.parsed && QR.parsed.token && nativeProvider && AUTH.state === 'authenticated') {
      submitQr();
    } else {
      toast('已识别二维码，请确认后提交签到');
    }
  };
  window.__GC_OFFLINE_CACHE_DONE__ = function (rawJson) {
    try {
      var res = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      if (OFFLINE_BATCH.active) {
        OFFLINE_BATCH.done++;
        if (!res || !res.ok) OFFLINE_BATCH.failed++;
        render();
        kickNextOfflineBatchItem();
      } else {
        render();
        toast(res && res.ok ? ('已离线缓存：' + ((res.entry && res.entry.name) || '课件')) : ('缓存失败：' + ((res && res.message) || '未知错误')));
      }
    } catch (e) {
      if (OFFLINE_BATCH.active) { OFFLINE_BATCH.done++; OFFLINE_BATCH.failed++; kickNextOfflineBatchItem(); }
    }
  };
  window.__GC_OTA_RESULT__ = function (rawJson) {
    OTA.checking = false;
    try {
      var res = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      if (!res || !res.ok) {
        OTA.error = (res && res.error) || '检查更新失败';
        if (!OTA.silent) { render(); toast(OTA.error); }
        return;
      }
      OTA.result = res;
      OTA.error = '';
      if (res.apkAvailable || res.webAvailable) {
        try { storage.setItem('glassclass.ota.lastCheck', String(Date.now())); } catch (e) { }
        if (!OTA.silent) {
          render();
          toast(res.updateKind === 'web' ? '发现秒级 Web 热更新，可免重装升级' : ('发现新版本 v' + ((res.remote && res.remote.versionName) || '')));
        } else {
          requestBackgroundRender();
        }
      } else if (!OTA.silent) {
        try { storage.setItem('glassclass.ota.lastCheck', String(Date.now())); } catch (e) { }
        render();
        toast('当前已是最新版本');
      }
    } catch (e) {
      OTA.error = '更新清单解析失败';
      if (!OTA.silent) render();
    }
  };
  window.__GC_OTA_PROGRESS__ = function (rawJson) {
    try {
      var p = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      if (!p) return;
      OTA.downloading = true;
      OTA.stage = p.stage || OTA.stage;
      OTA.doneBytes = Number(p.done || 0);
      OTA.totalBytes = Number(p.total || 0);
      if (typeof p.pct === 'number' && p.pct >= 0) OTA.pct = p.pct;
      if (page === 'settings') render();
    } catch (e) { }
  };
  window.__GC_OTA_DONE__ = function (rawJson) {
    OTA.downloading = false;
    try {
      var r = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      if (!r || !r.ok) {
        OTA.error = (r && r.error) || '更新下载失败';
        render(); toast(OTA.error); return;
      }
      OTA.error = '';
      if (r.kind === 'web') {
        render();
        openConfirmSheet({
          title: 'Web 热更新已就绪',
          body: '新资源包（' + (r.webVersion || '') + '）已通过 SHA-256 校验。立即重载即可生效，若启动异常将自动回滚。',
          confirmText: '立即生效',
          onConfirm: function () {
            if (window.GlassClassHost && window.GlassClassHost.reloadAppWeb) window.GlassClassHost.reloadAppWeb();
            else if (window.location && window.location.reload) window.location.reload();
          }
        });
      } else if (r.kind === 'apk') {
        render();
        if (r.needInstallPermission) {
          openConfirmSheet({
            title: '需要授予安装应用权限',
            body: '新版 APK 已下载并通过 SHA-256 校验。请先在系统设置中允许 GlassClass 安装未知应用，返回后将自动调起安装器。',
            confirmText: '前往授权',
            onConfirm: function () {
              if (window.GlassClassHost && window.GlassClassHost.openInstallPermissionSettings) {
                window.GlassClassHost.openInstallPermissionSettings();
              }
            }
          });
        } else {
          toast('已通过 SHA-256 校验，正在启动系统安装器…');
        }
      }
    } catch (e) {
      OTA.error = '更新结果解析异常';
      render();
    }
  };
  window.__GC_READER_EXCERPT__ = function (rawJson) {
    try {
      var ex = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      if (!ex) return;
      if (ex.fileKey && ex.total) {
        saveReaderProgressEntry(ex.fileKey, { page: ex.page || 1, total: ex.total, name: ex.fileName || '', courseId: ex.courseId || '', courseName: ex.courseName || '' });
      }
      var title = (ex.fileName ? ex.fileName.replace(/\.[^.]+$/, '') : '课件') + ' · 第 ' + (ex.page || 1) + ' 页摘录';
      var body = '#考点 ' + (ex.text ? ('\n\n' + ex.text) : ('摘录自 ' + (ex.fileName || '课件') + ' 第 ' + (ex.page || 1) + ' 页'));
      navigate('notes');
      setTimeout(function () {
        openNoteEditor(null, { courseId: ex.courseId || '', title: title, body: body, photoDataUrl: ex.imageDataUrl || '' });
      }, 40);
    } catch (e) { }
  };
  window.__GC_READER_SYNC__ = function () {
    if (page === 'course' || page === 'resources' || page === 'sprint') requestBackgroundRender();
  };
  window.__GC_FREEFORM__ = function (isFreeform) {
    try {
      document.body.classList.toggle('is-freeform', !!isFreeform);
    } catch (e) { }
  };
  window.__GC_QUICK_NOTES__ = function (rawJson) {
    try {
      var parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      var list = Array.isArray(parsed) ? parsed : (parsed ? [parsed] : []);
      var added = 0, fcCount = 0;
      list.forEach(function (it) {
        if (!it) return;
        var body = String(it.body || '').trim();
        var photo = String(it.photoDataUrl || '');
        if (!body && !photo) return;
        var cid = '';
        if (it.courseName) {
          var mc = matchCourseByName(it.courseName);
          if (mc && mc.id) cid = String(mc.id);
        }
        var title = String(it.title || body.slice(0, 18) || '闪念随记').trim();
        var saved = S.add(db, 'notes', { title: title, body: body, courseId: cid });
        if (saved && saved.id && photo) setNotePhotos(saved.id, [photo]);
        added++;
        if (it.makeFlashcard && body) {
          addFlashcards([{ course: it.courseName || '通用', q: title, a: body }]);
          fcCount++;
        }
      });
      if (added > 0) {
        persist();
        render();
        toast('已同步 ' + added + ' 条闪念随记' + (fcCount ? ('（含 ' + fcCount + ' 张闪卡）') : ''));
      }
      return added;
    } catch (e) { return 0; }
  };
  window.__GC_WIDGET_TOGGLES__ = function (rawJson) {
    try {
      var parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      var list = Array.isArray(parsed) ? parsed : (parsed ? [parsed] : []);
      var changed = 0;
      list.forEach(function (it) {
        if (!it) return;
        var id = String(it.id || ''), title = String(it.title || ''), kind = String(it.kind || '');
        if (kind === 'assignment' || (!kind && id)) {
          var a = (db.assignments || []).find(function (x) { return (id && String(x.id) === id) || (!id && x.title === title); });
          if (a && a.status !== 'done') { S.update(db, 'assignments', a.id, { status: 'done' }); changed++; return; }
        }
        var td = (db.todos || []).find(function (x) { return (id && String(x.id) === id) || (!id && x.title === title); });
        if (td && !td.done) { S.update(db, 'todos', td.id, { done: true }); changed++; return; }
        var rt = (REMOTE.todos || []).find(function (x) { return (id && String(x.id) === id) || (x.title === title); });
        if (rt && !rt.done) { rt.done = true; changed++; }
      });
      if (changed > 0) {
        persist();
        syncDesktopWidget();
        render();
        toast('已同步桌面微件完成的 ' + changed + ' 项任务');
      }
      return changed;
    } catch (e) { return 0; }
  };
  window.__GC_LIVE_NOTES__ = function (rawJson) {
    try {
      var parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      var list = Array.isArray(parsed) ? parsed : (parsed ? [parsed] : []);
      var added = 0;
      list.forEach(function (it) {
        if (!it) return;
        var text = String(it.text || '').trim();
        if (!text) return;
        var stamp = String(it.stamp || '').trim();
        if (!stamp && Number.isFinite(Number(it.timeSec)) && Number(it.timeSec) >= 0) {
          var sTotal = Math.max(0, Math.floor(Number(it.timeSec)));
          var mm = Math.floor(sTotal / 60), ss = sTotal % 60;
          stamp = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
        }
        var cid = String(it.courseId || '');
        if (!cid && it.courseName) {
          var mc = matchCourseByName(it.courseName);
          if (mc && mc.id) cid = String(mc.id);
        }
        var head = String(it.lectureTitle || it.courseName || '课堂回放').trim();
        var title = head + (stamp ? (' · [' + stamp + ']') : ' · 课堂笔记');
        var body = '#课堂回放' + (stamp ? (' [' + stamp + ']') : '') + '\n' + text;
        var dup = (db.notes || []).some(function (n) { return n && n.title === title && n.body === body; });
        if (!dup) {
          S.add(db, 'notes', { title: title, body: body, courseId: cid });
          added++;
        }
      });
      if (added > 0) {
        persist();
        render();
        toast('已同步 ' + added + ' 条课堂时间戳随记');
      }
      return added;
    } catch (e) {
      return 0;
    }
  };
  window.__GC_OPEN_TAB__ = function (tab, courseName) {
    var t = String(tab || '');
    var cn = String(courseName || '').trim();
    if (!t) return;
    if (t === 'qr_scan') {
      navigate('qr');
      if (window.GlassClassHost && window.GlassClassHost.openQrScanner) {
        window.GlassClassHost.openQrScanner();
      }
      return;
    }
    if (t === 'quick_note') {
      navigate('notes');
      setTimeout(function () { openNoteEditor(null, null); }, 60);
      return;
    }
    if (t === 'exam_desk') {
      openExamDesk(cn);
      return;
    }
    if (t === 'course_live') {
      if (cn) {
        var matched = matchCourseByName(cn);
        if (matched && matched.id) {
          openCourse(matched.id);
          loadCourseTab('resources');
          return;
        }
        navigate('timetable');
        var ttNow = readTimetable();
        var ent = ttNow && ttNow.entries && ttNow.entries.find(function (e) { return normCourseKey(e.name) === normCourseKey(cn); });
        if (ent) {
          setTimeout(function () {
            openTtCourse({ name: ent.name, room: ent.room || '', teacher: ent.teacher || '', weekday: ent.weekday, start: ent.start, end: ent.end, weeks: ttWeeksText(ent) });
          }, 60);
        }
        return;
      }
      navigate('timetable');
      return;
    }
    navigate(t);
  };

  function dismissSplash() {
    var sp = document.getElementById('splashScreen'); if (!sp) return;
    var isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
    if (isJsdom || window.GlassClassHost) { sp.classList.add('splash-done'); if (!isJsdom && sp.parentNode) sp.parentNode.removeChild(sp); return; }
    setTimeout(function () { sp.classList.add('splash-done'); setTimeout(function () { if (sp && sp.parentNode) sp.parentNode.removeChild(sp); }, 320); }, 360);
  }

  function canEdgeSwipeBack(targetPage) {
    var meta = PAGE_META[targetPage || page];
    return !!(meta && meta.back && meta.back.to);
  }
  function bindEdgeSwipeBack() {
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) return;
    var indicator = document.getElementById('edgeBackIndicator');
    if (!indicator) {
      indicator = document.createElement('div');
      indicator.id = 'edgeBackIndicator';
      indicator.className = 'edge-back-pill';
      indicator.setAttribute('aria-hidden', 'true');
      indicator.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>';
      document.body.appendChild(indicator);
    }
    var active = false, locked = false, sx = 0, sy = 0, dx = 0, t0 = 0;
    document.addEventListener('touchstart', function (e) {
      if (!e.touches || e.touches.length !== 1 || !canEdgeSwipeBack(page)) return;
      var m = document.getElementById('modal'); if (m && m.dataset.open === 'true') return;
      var x = e.touches[0].clientX;
      if (x > 26) return;
      active = true; locked = false; sx = x; sy = e.touches[0].clientY; dx = 0; t0 = Date.now();
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!active || !e.touches || !e.touches.length) return;
      var mx = e.touches[0].clientX - sx, my = e.touches[0].clientY - sy;
      if (!locked) {
        if (Math.abs(my) > 16 && Math.abs(my) > Math.abs(mx)) { active = false; return; }
        if (mx > 12) locked = true; else return;
      }
      dx = Math.max(0, Math.min(220, mx));
      var view = document.getElementById('view');
      if (view) { view.style.transition = 'none'; view.style.transform = 'translate3d(' + (dx * 0.36).toFixed(1) + 'px,0,0)'; }
      var prog = clamp(dx / 92, 0, 1);
      indicator.style.opacity = String(prog);
      indicator.style.transform = 'translate3d(' + (prog * 14 - 8).toFixed(1) + 'px,-50%,0) scale(' + (0.78 + prog * 0.22).toFixed(2) + ')';
      indicator.classList.toggle('is-armed', dx >= 84);
    }, { passive: true });
    function finishEdge() {
      if (!active) return;
      active = false;
      var view = document.getElementById('view');
      if (view) { view.style.transition = 'transform 220ms cubic-bezier(.22,1,.36,1)'; view.style.transform = ''; }
      indicator.style.opacity = '0';
      indicator.classList.remove('is-armed');
      if (!locked) return;
      var dt = Math.max(1, Date.now() - t0);
      var vx = dx / dt;
      if (dx >= 84 || (dx >= 48 && vx > 0.55)) {
        var meta = PAGE_META[page];
        if (meta && meta.back && meta.back.to) {
          haptic(8);
          navigate(meta.back.to);
        }
      }
    }
    document.addEventListener('touchend', finishEdge, { passive: true });
    document.addEventListener('touchcancel', finishEdge, { passive: true });
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('offline', function () {
      IS_OFFLINE = true;
      render();
    });
    window.addEventListener('online', function () {
      var wasOffline = IS_OFFLINE;
      IS_OFFLINE = false;
      if (wasOffline) {
        render();
        toast('网络已恢复，正在自动同步');
        refreshActiveView();
      }
    });
  }
  bindModalGestures();
  bindTabBarScrubbing();
  bindPullToRefresh();
  bindEdgeSwipeBack();
  bindTabLongPress();
  startLiveHeroTicker();
  render();
  syncDesktopWidget();
  syncReminders();
  syncClassSilence();
  syncLiveCapsules();
  dismissSplash();
  if (window.GlassClassHost && window.GlassClassHost.notifyReady) {
    try { window.GlassClassHost.notifyReady(); } catch (e) { }
  }
  if (!(typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || ''))) {
    setInterval(syncLiveClock, 15000);
    if (window.GlassClassHost && window.GlassClassHost.checkAppUpdate) {
      var lastOtaCheck = Number(storage.getItem('glassclass.ota.lastCheck') || 0);
      if (Date.now() - lastOtaCheck > 24 * 3600000) {
        setTimeout(function () { triggerOtaCheck(true); }, 4500);
      }
    }
  }
  if (window.GC && window.GC.StorageManager && typeof indexedDB !== 'undefined') {
    window.GC.StorageManager.hydrateMediaFromIdb(storage, function (hydrated) {
      if (hydrated && (page === 'home' || page === 'notes' || page === 'settings')) requestBackgroundRender();
    });
  }
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) {
    restoreAuth();
  } else {
    setTimeout(restoreAuth, 160);
  }

  window.__GC_TEST__ = {
    get db() { return db; }, get auth() { return AUTH; }, get remote() { return REMOTE; },
    render: render, page: function (p) { page = p; render(); }, parseQrPayload: parseQrPayload,
    getLiveClassSession: getLiveClassSession, computeReminderSchedule: computeReminderSchedule,
    buildTimetableIcs: buildTimetableIcs, encodeBuddyCode: encodeBuddyCode, decodeBuddyCode: decodeBuddyCode,
    findSharedFreeWindows: findSharedFreeWindows, calcGpaStats: calcGpaStats,
    calcCreditProgress: calcCreditProgress, classifyCreditBucket: classifyCreditBucket,
    parseSubmissionFeedback: parseSubmissionFeedback,
    readSwrSnapshot: readSwrSnapshot, saveSwrSnapshot: saveSwrSnapshot, clearSwrSnapshot: clearSwrSnapshot,
    readOfflineCoursewareList: readOfflineCoursewareList, readFreeRoomsState: readFreeRoomsState,
    refreshActiveView: refreshActiveView,
    formatStandardBaseName: formatStandardBaseName, readReceipts: readReceipts,
    renderNoteMarkdown: renderNoteMarkdown, exportNotesMarkdown: exportNotesMarkdown,
    addFlashcards: addFlashcards, reviewFlashcardSm2: reviewFlashcardSm2, readFlashcards: readFlashcards,
    layoutTimetableDay: layoutTimetableDay, calibrateCurrentWeek: calibrateCurrentWeek,
    mergeExamLists: mergeExamLists, parseEamsExtract: parseEamsExtract,
    liveCurrentWeek: liveCurrentWeek, examGridSlot: examGridSlot,
    readScheduleConfig: readScheduleConfig, saveScheduleConfig: saveScheduleConfig,
    applyBellSchedule: applyBellSchedule, effectiveWeekdayForDate: effectiveWeekdayForDate,
    getTodayClasses: getTodayClasses, getEamsUrl: getEamsUrl,
    isUserInteracting: isUserInteracting, requestBackgroundRender: requestBackgroundRender,
    flushPendingBgRender: flushPendingBgRender,
    get pendingBgRender() { return pendingBgRender; },
    get tabScroll() { return TAB_SCROLL; },
    logDiag: logDiag, redactSensitive: redactSensitive, buildDiagnosticReport: buildDiagnosticReport,
    matchCourseByName: matchCourseByName, BELL_STARTS: BELL_STARTS, BELL_MINS: BELL_MINS,
    extractTags: extractTags, filterAndSortGrades: filterAndSortGrades, globalSearchAll: globalSearchAll,
    readReaderProgressMap: readReaderProgressMap, saveReaderProgressEntry: saveReaderProgressEntry,
    readTermArchives: readTermArchives, archiveCurrentTimetable: archiveCurrentTimetable,
    buildExamSprintPlan: buildExamSprintPlan, readSprintState: readSprintState,
    adjustForQuietHours: adjustForQuietHours, isCourseMuted: isCourseMuted,
    computeClassSilenceSlots: computeClassSilenceSlots,
    computeLiveCapsuleSlots: computeLiveCapsuleSlots, syncLiveCapsules: syncLiveCapsules,
    isLongPracticalCourse: isLongPracticalCourse,
    readReminderPrefs: readReminderPrefs, saveReminderPrefs: saveReminderPrefs,
    get gradeView() { return GRADE_VIEW; },
    diagnoseError: diagnoseError, skeletonListHtml: skeletonListHtml,
    getImminentExam: getImminentExam, buildExamEntryCard: buildExamEntryCard,
    validateHomeworkPreflight: validateHomeworkPreflight, openConfirmSheet: openConfirmSheet,
    renderTimetablePng: renderTimetablePng, canEdgeSwipeBack: canEdgeSwipeBack,
    getAppVersionInfo: getAppVersionInfo, compareSemVer: compareSemVer,
    normalizeMirrorUrl: normalizeMirrorUrl, parseGitHubReleaseToManifest: parseGitHubReleaseToManifest,
    evaluateOtaManifest: evaluateOtaManifest, getOtaFeedUrl: getOtaFeedUrl, getOtaMirrorUrl: getOtaMirrorUrl,
    extractLiveStreams: extractLiveStreams, extractLiveStreamUrl: extractLiveStreamUrl,
    buildLiveLaunchExtra: buildLiveLaunchExtra, launchLiveActivity: launchLiveActivity, parseStampToSec: parseStampToSec,
    haptic: haptic, readCourseTabCache: readCourseTabCache, writeCourseTabCache: writeCourseTabCache,
    readCoursePrefs: readCoursePrefs, toggleCoursePin: toggleCoursePin, toggleCourseHide: toggleCourseHide,
    partitionCoursesByPrefs: partitionCoursesByPrefs, computeAndStoreSyncDiff: computeAndStoreSyncDiff,
    readDiffBadges: readDiffBadges, clearDiffBadges: clearDiffBadges, countUnreadDiffs: countUnreadDiffs,
    findLatestReadingEntry: findLatestReadingEntry, buildContinueReadingCard: buildContinueReadingCard,
    probeActiveRollcall: probeActiveRollcall,
    patchPartial: patchPartial, readLastNativeCrash: readLastNativeCrash,
    buildContextualHero: buildContextualHero, enterSandboxDemo: enterSandboxDemo, exitSandboxDemo: exitSandboxDemo,
    readNoteDraft: readNoteDraft, saveNoteDraft: saveNoteDraft, clearNoteDraft: clearNoteDraft,
    readHwDraftText: readHwDraftText, saveHwDraftText: saveHwDraftText, clearHwDraftText: clearHwDraftText,
    openLanShareModal: openLanShareModal, openSchoolAdapterModal: openSchoolAdapterModal,
    openEncryptedExportModal: openEncryptedExportModal, exportReceiptCardPng: exportReceiptCardPng,
    filterSettingsFolds: filterSettingsFolds,
    ddlUrgencyTier: ddlUrgencyTier, buildAsgCalmSummary: buildAsgCalmSummary,
    buildHomeOtaPill: buildHomeOtaPill, openExamDesk: openExamDesk,
    handleTabLongPress: handleTabLongPress, openTtEntryPrefilled: openTtEntryPrefilled,
    get liveRollcall() { return LIVE_ROLLCALL; },
    get navDir() { return NAV_DIR; },
    get ota() { return OTA; }
  };
})();
