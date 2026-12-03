/* GlassClass Vol.IX (0.12.1) — Baroque × Surrealism Editorial UI + Complete 0.12.0 Feature Set + Unified Motion Engine */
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
  var homeTab = 'all';
  var shouldCascade = true;
  var navDir = 1;
  var astroDeg = 0;
  var ASG_FILTER = 'todo';
  var editing = null;
  var WALLPAPER_KEY = 'glassclass.wallpaper.v1';
  var PALETTE_KEY = 'glassclass.palette.v1';
  var TT_KEY = 'glassclass.timetable.v1';
  var EXAMS_KEY = 'glassclass.exams.v1';
  var monetExtracting = false;
  var TT = { week: null, mode: 'grid' };
  var PAGE_ORDER = ['home', 'courses', 'course', 'timetable', 'assignments', 'todos', 'resources', 'notifications', 'notes', 'qr', 'radar', 'settings'];
  var FOLIO_META = {
    home:          { en: 'TODAY',         cn: '今日学程',     kicker: '大学课程 · 课表 · 签到 · 作业' },
    courses:       { en: 'COURSES',       cn: '我的课程',     kicker: '课程档案 · 学期筛选 · 课程码加入' },
    course:        { en: 'COURSE HUB',    cn: '课程详情',     kicker: '活动 · 课件 · 作业 · 考试 · 讨论 · 公告 · 成绩 · 签到' },
    timetable:     { en: 'TIMETABLE',     cn: '课程表',       kicker: '每周课表 · 教务系统一键导入' },
    assignments:   { en: 'ASSIGNMENTS',   cn: '作业与待办',   kicker: '平台作业与本地待办统一截止倒计时' },
    todos:         { en: 'TASKS',         cn: '待办清单',     kicker: '日常待办与快捷记录' },
    resources:     { en: 'RESOURCES',     cn: '云端资源库',   kicker: '个人云盘 · 课件下载 · 共享资源' },
    notifications: { en: 'NOTIFICATIONS', cn: '通知与公告',   kicker: '畅课提醒 · 学校公告' },
    notes:         { en: 'NOTES',         cn: '课堂随记',     kicker: '课堂笔记与随手归档' },
    qr:            { en: 'QR ROLLCALL',   cn: '扫码签到',     kicker: '相册识码 · 链接与凭据提交' },
    radar:         { en: 'RADAR CHECKIN', cn: '雷达定位签到', kicker: 'GPS 定位签到 · 支持坐标校验' },
    settings:      { en: 'SETTINGS',      cn: '账号与设置',   kicker: 'GlassClass 0.15 · 畅课登录与外观' }
  };

  /* 密码只在内存里跨重绘保留，绝不写入 localStorage；登录/退出/清空/导入时清除。 */
  var draftPass = '';

  function persist() { S.save(storage, db); }
  function $(sel) { return document.querySelector(sel); }
  function isWideSpread() { return window.innerWidth >= 820 && window.innerHeight >= 500; }
  function pick() {
    for (var i = 0; i < arguments.length; i++) {
      if (arguments[i] !== undefined && arguments[i] !== null) return arguments[i];
    }
    return null;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function fmt(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return iso;
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function fmtRomanIndex(i) { return (i + 1) < 10 ? ('0' + (i + 1)) : String(i + 1); }
  function todayColophon() {
    return '大学课程 · 课表 · 签到 · 作业助手';
  }
  function todayLabel() {
    var d = new Date();
    var w = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 · ' + w;
  }
  function badge(src) {
    if (src === 'local-demo') return '<span class="src">本地</span>';
    if (src === 'remote-verified') return '<span class="src">服务器</span>';
    return '<span class="src">' + esc(src) + '</span>';
  }
  function isDarkTheme() {
    var st = db.settings || {};
    return st.theme === 'dark' ||
      (st.theme !== 'light' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  var CHECK_SVG = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3.2 8.4 6.5 11.7 12.8 4.8"/></svg>';
  var SEARCH_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';

  /* ==========================================================================
     Unified Baroque × Surrealism Motion & Optical Canvas Engine
     - Shared rAF Scroll Damping (--sp) + Scroll Velocity Impulse -> Canvas Dust Motes
     - Triple-Gear Astrolabe (+1x / -1.55x / +2.35x) + Aldus Engraving Crest Veil
     - FLIP Gliding Dock Pill / Spine Gold Bar / Subtab Underline
     - Prismatic Touch Ripples + Diagonal Golden Light Sweep on Page / Theme Shifts
     ========================================================================== */
  var scrollCurrent = 0;
  var scrollTarget = 0;
  var scrollVel = 0;
  var lastRawY = 0;
  var scrollRaf = 0;

  var fxCanvas = null;
  var fxCtx = null;
  var fxW = 0, fxH = 0, fxDpr = 1;
  var fxMotes = [];
  var fxRipples = [];
  var fxSweeps = [];
  var fxRunning = false;
  var fxLastT = 0;

  function initBaroqueCanvas() {
    fxCanvas = document.getElementById('baroqueFx');
    if (!fxCanvas || !fxCanvas.getContext) return;
    try { fxCtx = fxCanvas.getContext('2d'); } catch (e) { fxCtx = null; }
    if (!fxCtx) return;

    function resizeFx() {
      fxDpr = Math.min(window.devicePixelRatio || 1, 2);
      fxW = window.innerWidth || 390;
      fxH = window.innerHeight || 844;
      fxCanvas.width = Math.round(fxW * fxDpr);
      fxCanvas.height = Math.round(fxH * fxDpr);
      fxCtx.setTransform(fxDpr, 0, 0, fxDpr, 0, 0);
    }
    resizeFx();
    window.addEventListener('resize', resizeFx, { passive: true });

    fxMotes = [];
    for (var i = 0; i < 26; i++) {
      fxMotes.push({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.006,
        vy: -0.004 - Math.random() * 0.009,
        r: 1.0 + Math.random() * 2.1,
        a: 0.14 + Math.random() * 0.34,
        phase: Math.random() * Math.PI * 2,
        depth: 0.4 + Math.random() * 0.9
      });
    }

    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    fxRunning = true;
    fxLastT = performance ? performance.now() : Date.now();
    if (window.requestAnimationFrame) window.requestAnimationFrame(stepBaroqueCanvas);
  }

  function spawnTapWave(x, y) {
    if (!fxCtx || typeof x !== 'number' || typeof y !== 'number' || (x === 0 && y === 0)) return;
    fxRipples.push({ x: x, y: y, t: 0, dur: 520, rot: (astroDeg % 360) * Math.PI / 180 });
    /* Radial physical shockwave impulse on nearby golden dust motes */
    for (var i = 0; i < fxMotes.length; i++) {
      var m = fxMotes[i];
      var mx = m.x * fxW, my = m.y * fxH;
      var dx = mx - x, dy = my - y;
      var dist = Math.sqrt(dx * dx + dy * dy) || 1;
      if (dist < 170) {
        var push = (1 - dist / 170) * 0.09;
        m.vx += (dx / dist) * push;
        m.vy += (dy / dist) * push;
      }
    }
  }

  function fireLightSweep(dir) {
    if (!fxCtx) return;
    fxSweeps.push({ t: 0, dur: 540, dir: dir >= 0 ? 1 : -1 });
    /* Sweep imparts coherent horizontal drift to motes along navigation direction */
    for (var i = 0; i < fxMotes.length; i++) {
      fxMotes[i].vx += (dir >= 0 ? 1 : -1) * 0.032 * fxMotes[i].depth;
    }
  }

  function stepBaroqueCanvas(now) {
    if (!fxRunning || !fxCtx) return;
    if (window.requestAnimationFrame) window.requestAnimationFrame(stepBaroqueCanvas);
    if (document.hidden) { fxLastT = now; return; }
    var dt = Math.min(48, Math.max(8, now - fxLastT)) / 1000;
    fxLastT = now;

    fxCtx.clearRect(0, 0, fxW, fxH);
    var dark = isDarkTheme();
    var goldRgb = dark ? '255, 69, 58' : '229, 50, 36';
    var lightRgb = dark ? '244, 244, 242' : '17, 17, 17';

    /* 1. Chiaroscuro Gold-Leaf Dust Motes confined mostly to cover gallery aperture */
    var coverBoundX = isWideSpread() ? Math.min(500, fxW * 0.44) : fxW;
    var coverBoundY = isWideSpread() ? fxH : Math.min(460, fxH * 0.54);
    scrollVel *= 0.88;

    for (var i = 0; i < fxMotes.length; i++) {
      var m = fxMotes[i];
      m.vx *= 0.965;
      m.vy = m.vy * 0.97 + (-0.005 - m.depth * 0.004) * 0.03;
      m.x += (m.vx + Math.sin(now * 0.0005 + m.phase) * 0.004) * dt;
      m.y += (m.vy - scrollVel * 0.00045 * m.depth) * dt;
      if (m.y < -0.04) { m.y = 1.04; m.x = Math.random(); }
      if (m.y > 1.06) { m.y = -0.02; m.x = Math.random(); }
      if (m.x < -0.04) m.x = 1.02;
      if (m.x > 1.04) m.x = -0.02;

      var px = m.x * coverBoundX;
      var py = m.y * coverBoundY;
      var pulse = 0.65 + 0.35 * Math.sin(now * 0.0018 + m.phase);
      var alpha = m.a * pulse * (dark ? 0.92 : 0.62);
      fxCtx.beginPath();
      fxCtx.arc(px, py, m.r, 0, Math.PI * 2);
      fxCtx.fillStyle = 'rgba(' + goldRgb + ',' + alpha.toFixed(3) + ')';
      fxCtx.fill();
    }

    /* 2. Crisp Subtle Tap Feedback Ring (Clean Material/Apple Optical Ripple) */
    for (var r = fxRipples.length - 1; r >= 0; r--) {
      var rp = fxRipples[r];
      rp.t += dt * 1000;
      var u = rp.t / rp.dur;
      if (u >= 1) { fxRipples.splice(r, 1); continue; }
      var eu = 1 - Math.pow(1 - u, 3);
      var rad = 8 + eu * 28;
      var ra = Math.pow(1 - u, 1.5) * (dark ? 0.34 : 0.26);
      fxCtx.save();
      fxCtx.translate(rp.x, rp.y);
      fxCtx.strokeStyle = 'rgba(' + goldRgb + ',' + ra.toFixed(3) + ')';
      fxCtx.lineWidth = 1.0;
      fxCtx.beginPath(); fxCtx.arc(0, 0, rad, 0, Math.PI * 2); fxCtx.stroke();
      fxCtx.restore();
    }
  }

  function tickScrollRig() {
    scrollRaf = 0;
    var diff = scrollTarget - scrollCurrent;
    if (Math.abs(diff) < 0.0008) scrollCurrent = scrollTarget;
    else {
      scrollCurrent += diff * 0.2;
      if (window.requestAnimationFrame) scrollRaf = window.requestAnimationFrame(tickScrollRig);
    }
    document.documentElement.style.setProperty('--sp', scrollCurrent.toFixed(4));
  }

  function updateScrollTarget() {
    var y = window.scrollY || 0;
    scrollVel = clamp(y - lastRawY, -45, 45);
    lastRawY = y;
    scrollTarget = Math.max(0, Math.min(1, y / 340));
    if (!scrollRaf && window.requestAnimationFrame) scrollRaf = window.requestAnimationFrame(tickScrollRig);
    else if (!window.requestAnimationFrame) document.documentElement.style.setProperty('--sp', scrollTarget.toFixed(4));
  }

  function stepAstrolabe(deltaDeg) {
    astroDeg += deltaDeg;
    document.documentElement.style.setProperty('--astro-deg', astroDeg + 'deg');
  }

  function triggerCoupledShift(dir) {
    navDir = dir >= 0 ? 1 : -1;
    document.documentElement.style.setProperty('--nav-dir', String(navDir));
    stepAstrolabe(navDir * 24);

    var viewEl = document.getElementById('view');
    if (viewEl) {
      viewEl.classList.remove('view-enter');
      void viewEl.offsetWidth;
      viewEl.classList.add('view-enter');
      clearTimeout(viewEl._vt);
      viewEl._vt = setTimeout(function () { viewEl.classList.remove('view-enter'); }, 300);
    }
  }

  function setSheetDepth(p, immediate) {
    var shell = document.getElementById('magShell');
    var clamped = Math.max(0, Math.min(1, p));
    if (document.body) document.body.classList.toggle('sheet-open', clamped > 0.001);
    if (shell) {
      if (immediate) shell.classList.add('dragging-sheet');
      else shell.classList.remove('dragging-sheet');
    }
    document.documentElement.style.setProperty('--sheet-p', clamped.toFixed(3));
  }

  function positionGlidingIndicators() {
    var dockInner = document.getElementById('dockInner');
    var dockPill = document.getElementById('dockPill');
    if (dockInner && dockPill) {
      var activeTab = dockInner.querySelector('.tab[aria-current="page"]');
      if (activeTab && activeTab.offsetWidth > 0) {
        dockPill.style.width = activeTab.offsetWidth + 'px';
        dockPill.style.transform = 'translate3d(' + activeTab.offsetLeft + 'px, 0, 0)';
        dockPill.style.opacity = '1';
      } else {
        dockPill.style.opacity = '0';
      }
    }

    var spineNav = document.getElementById('spineNav');
    var spineInd = document.getElementById('spineIndicator');
    if (spineNav && spineInd) {
      var activeSpine = spineNav.querySelector('.spine-btn[aria-current="page"]');
      if (activeSpine && activeSpine.offsetHeight > 0) {
        var topOffset = activeSpine.offsetTop + Math.round((activeSpine.offsetHeight - 32) / 2);
        spineInd.style.transform = 'translate3d(0, ' + topOffset + 'px, 0)';
        spineInd.style.opacity = '1';
      } else {
        spineInd.style.opacity = '0';
      }
    }

    document.querySelectorAll('.ed-subtabs').forEach(function (wrap) {
      var bar = wrap.querySelector('.ed-subtab-bar');
      var cur = wrap.querySelector('.ed-subtab[aria-pressed="true"], .ed-subtab[aria-current="true"]');
      if (bar && cur && cur.offsetWidth > 0) {
        bar.style.width = cur.offsetWidth + 'px';
        bar.style.transform = 'translate3d(' + cur.offsetLeft + 'px, 0, 0)';
      }
    });
  }

  function applyCascadeStagger(container) {
    if (!container || !shouldCascade) return;
    var items = container.querySelectorAll('.ed-item');
    for (var i = 0; i < items.length; i++) {
      items[i].style.setProperty('--stagger', String(Math.min(i, 9)));
      items[i].classList.add('ed-cascade');
    }
    shouldCascade = false;
  }

  function bumpArchiveCounter() {
    setTimeout(function () {
      var el = document.querySelector('.bento-big-num, .sym-tile.is-anchor .sym-top');
      if (!el) return;
      el.classList.remove('counter-bump');
      void el.offsetWidth;
      el.classList.add('counter-bump');
    }, 30);
  }

  /* ---------- 教务课表解析 / 周视图 ---------- */
  function readTimetable() {
    try {
      var raw = storage.getItem(TT_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.entries || !o.entries.length) return null;
      // 自动修正旧版本 validWeeks 首位占位 0 导致的全部周次 +1 偏移（无需用户重导）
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
  function saveTimetable(tt) { try { storage.setItem(TT_KEY, JSON.stringify(tt)); } catch (e) { } }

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
    else {
      m = String(text || '').match(/(?:第)?\s*(\d{1,2})\s*周/);
      if (m) { s = e = +m[1]; }
    }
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

  function parseEamsExtract(ex) {
    if (ex && ex.error) throw new Error(ex.error);
    if (ex && ex.entries && ex.entries.length) {
      var rows = [];
      ex.entries.forEach(function (e) {
        var name = String(e.name || '').trim();
        var weekday = Number(e.weekday), start = Number(e.start);
        if (!name || !weekday || !start) return;
        var end = Number(e.end) || start;
        var weeks = Array.isArray(e.weeks) ? e.weeks.map(Number).filter(function (w) { return w >= 1 && w <= 60; }) : [];
        rows.push({
          name: name, room: String(e.room || '').trim(), teacher: String(e.teacher || '').trim(),
          weekday: weekday, start: start, end: Math.max(start, end), weeks: weeks, raw: name
        });
      });
      if (!rows.length) throw new Error('课表里没有识别到课程');
      var total = Number(ex.totalWeeks) || 20;
      rows.forEach(function (e) { e.weeks.forEach(function (w) { if (w > total) total = w; }); });
      return {
        entries: rows, currentWeek: Number(ex.currentWeek) || 1, totalWeeks: Math.max(total, 1),
        title: ex.title || '教务课表', url: ex.url || '', importedAt: new Date().toISOString()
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
      cells.forEach(function (c) {
        if (c.c > maxC) maxC = c.c;
        if (c.c === 0 && /^\d{1,2}$/.test(String(c.text || '').trim())) nums++;
      });
      if (maxC + 1 < 6 || nums < 3) throw new Error('当前页不是课表');
      dayCols = {}; for (var i = 1; i <= 7; i++) dayCols[i] = i; headerRow = 0;
    }
    var periodStart = -1;
    cells.forEach(function (c) {
      if (c.c === 0 && /^\d{1,2}$/.test(String(c.text || '').trim())) {
        if (periodStart < 0 || c.r < periodStart) periodStart = c.r;
      }
    });
    if (periodStart < 0) { if (!explicitDays) throw new Error('未识别到节次'); periodStart = headerRow + 1; }
    var entries = [];
    cells.forEach(function (c) {
      if (c.r < periodStart) return;
      var day = dayCols[c.c]; if (!day) return;
      var text = String(c.text || '').trim();
      if (!text || /^(上午|下午|晚上|中午)$/.test(text)) return;
      var course = parseCourseCell(text); if (!course.name) return;
      var start = c.r - periodStart + 1; if (start < 1) return;
      entries.push({
        name: course.name, room: course.room, teacher: course.teacher,
        weekday: day, start: start, end: start + (c.rs || 1) - 1,
        startWeek: course.startWeek, endWeek: course.endWeek, parity: course.parity, raw: course.raw
      });
    });
    var seen = {};
    entries = entries.filter(function (e) {
      var k = [e.weekday, e.start, e.name, e.room].join('|');
      if (seen[k]) return false; seen[k] = 1; return true;
    });
    var text = String(ex.text || ''), current = 1, total = 20;
    var m = text.match(/第\s*(\d{1,2})\s*周\s*\/\s*(\d{1,2})\s*周/);
    if (m) { current = +m[1]; total = +m[2]; }
    else {
      var cw = text.match(/(?:当前|本周)\s*[:：]?\s*第?\s*(\d{1,2})\s*周/); if (cw) current = +cw[1];
      var tw = text.match(/(?:共|总共|总计)\s*(\d{1,2})\s*周/); if (tw) total = +tw[1];
    }
    entries.forEach(function (e) { if (e.endWeek && e.endWeek > total && e.endWeek < 99) total = e.endWeek; });
    if (total < current) total = current; if (total < 1) total = 20;
    return { entries: entries, currentWeek: current, totalWeeks: total, title: ex.title || '教务课表', url: ex.url || '', importedAt: new Date().toISOString() };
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
    var base = tt.currentWeek || 1;
    var total = Math.max(1, tt.totalWeeks || 20);
    if (!tt.importedAt) return Math.max(1, Math.min(total, base));
    var refDate = new Date(tt.importedAt);
    if (isNaN(refDate.getTime())) return Math.max(1, Math.min(total, base));
    var now = new Date();
    var refDay = refDate.getDay() === 0 ? 7 : refDate.getDay();
    var refMon = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate() - (refDay - 1));
    var nowDay = now.getDay() === 0 ? 7 : now.getDay();
    var nowMon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (nowDay - 1));
    var diff = Math.round((nowMon.getTime() - refMon.getTime()) / (7 * 86400000));
    return Math.max(1, Math.min(total, base + diff));
  }

  function ttWeekMonday(tt, week) {
    var baseWeek = (tt && tt.currentWeek) ? tt.currentWeek : 1;
    var refDate = (tt && tt.importedAt) ? new Date(tt.importedAt) : new Date();
    if (isNaN(refDate.getTime())) refDate = new Date();
    var refDay = refDate.getDay() === 0 ? 7 : refDate.getDay();
    var refMon = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate() - (refDay - 1));
    return new Date(refMon.getFullYear(), refMon.getMonth(), refMon.getDate() + (week - baseWeek) * 7);
  }

  function examGridSlot(ex, tt) {
    if (!ex) return null;
    var dateStr = String(ex.date || '').trim();
    var m = dateStr.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    var dt = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
    if (!dt || isNaN(dt.getTime())) {
      var iso = String(ex.startIso || '').trim();
      var m2 = iso.match(/(\d{4})-(\d{2})-(\d{2})/);
      if (m2) dt = new Date(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3]));
    }
    if (!dt || isNaN(dt.getTime())) return null;
    var weekday = dt.getDay() === 0 ? 7 : dt.getDay();

    // 按标准高校作息时间表做重叠匹配，避免 09:30-11:30 错排进 1-2 节
    var bells = [
      [1, 480, 525], [2, 535, 580], [3, 610, 655], [4, 665, 710],
      [5, 840, 885], [6, 895, 940], [7, 960, 1005], [8, 1015, 1060],
      [9, 1140, 1185], [10, 1195, 1240], [11, 1250, 1295]
    ];
    var start = 1, end = 2;
    var tm = String(ex.time || ex.startIso || '').match(/(\d{1,2}):(\d{2})(?:\s*[-~至]\s*(\d{1,2}):(\d{2}))?/);
    if (tm) {
      var sMin = Number(tm[1]) * 60 + Number(tm[2]);
      var eMin = tm[3] ? (Number(tm[3]) * 60 + Number(tm[4])) : (sMin + 100);
      var hit = [];
      bells.forEach(function (b) {
        var ov = Math.min(eMin, b[2]) - Math.max(sMin, b[1]);
        if (ov >= 15) hit.push(b[0]);
      });
      if (hit.length) {
        start = hit[0];
        end = hit[hit.length - 1];
        if (end === start && end < 11) end = start + 1;
      } else {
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
    var diffWeeks = Math.round((exMon.getTime() - refMon.getTime()) / (7 * 86400000));
    var week = baseWeek + diffWeeks;

    return {
      course: ex.course || '考试',
      date: ex.date || '',
      time: ex.time || '',
      room: ex.room || '',
      seat: ex.seat || '',
      type: ex.type || '',
      countdown: examCountdown(ex),
      weekday: weekday,
      start: start,
      end: end,
      week: week
    };
  }

  function examsForTimetableWeek(tt, week) {
    return sortedExams().map(function (ex) { return examGridSlot(ex, tt); }).filter(function (slot) {
      return slot && slot.week === week;
    });
  }

  function ttGrid(tt, week, days) {
    var periods = 12;
    var out = '<div class="tt-scroll ed-item"><div class="tt-grid" style="' +
      'grid-template-columns:30px repeat(' + days.length + ',minmax(0,1fr));' +
      'grid-template-rows:40px repeat(' + periods + ',56px)">';
    out += '<div class="tt-corner"></div>';
    var labels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    var now = new Date();
    var todayStr = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
    var mon = ttWeekMonday(tt, week);
    days.forEach(function (d, i) {
      var cellDate = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + (d - 1));
      var cellIso = cellDate.getFullYear() + '-' + ('0' + (cellDate.getMonth() + 1)).slice(-2) + '-' + ('0' + cellDate.getDate()).slice(-2);
      var md = (cellDate.getMonth() + 1) + '/' + cellDate.getDate();
      out += '<div class="tt-day' + (cellIso === todayStr ? ' tt-today' : '') +
        '" style="grid-column:' + (i + 2) + ';grid-row:1;flex-direction:column;gap:2px"><span>' + labels[d - 1] + '</span><em style="font:500 9px/1 var(--font-mono);opacity:.65;font-style:normal">' + md + '</em></div>';
    });
    for (var p = 1; p <= periods; p++) {
      out += '<div class="tt-period" style="grid-column:1;grid-row:' + (p + 1) + '">' + p + '</div>';
    }
    var visible = 0;
    ((tt && tt.entries) || []).forEach(function (e) {
      var di = days.indexOf(e.weekday);
      if (di < 0 || !ttInWeek(e, week)) return;
      var start = Math.max(1, Math.min(periods, e.start || 1));
      var end = Math.max(start, Math.min(periods, e.end || start));
      visible++;
      out += '<div class="tt-course" data-act="tt-course" ' +
        'data-name="' + esc(e.name) + '" data-room="' + esc(e.room || '') + '" ' +
        'data-teacher="' + esc(e.teacher || '') + '" data-weekday="' + esc(e.weekday) + '" ' +
        'data-start="' + esc(e.start) + '" data-end="' + esc(e.end) + '" ' +
        'data-weeks="' + esc(ttWeeksText(e)) + '" ' +
        'style="grid-column:' + (di + 2) + ';grid-row:' + (start + 1) + '/' + (end + 2) + '"><b>' + esc(e.name) + '</b></div>';
    });
    examsForTimetableWeek(tt, week).forEach(function (ex) {
      var di = days.indexOf(ex.weekday);
      if (di < 0) return;
      var start = Math.max(1, Math.min(periods, ex.start || 1));
      var end = Math.max(start, Math.min(periods, ex.end || start));
      visible++;
      out += '<div class="tt-course tt-exam" data-act="tt-exam" ' +
        'data-course="' + esc(ex.course) + '" data-date="' + esc(ex.date) + '" ' +
        'data-time="' + esc(ex.time) + '" data-room="' + esc(ex.room) + '" ' +
        'data-seat="' + esc(ex.seat) + '" data-type="' + esc(ex.type) + '" ' +
        'data-countdown="' + esc(ex.countdown) + '" ' +
        'style="grid-column:' + (di + 2) + ';grid-row:' + (start + 1) + '/' + (end + 2) + '">' +
        '<b>[考] ' + esc(ex.course) + '</b>' +
        '<span>' + esc(ex.time || (ex.date ? ex.date.slice(5) : '')) + '</span>' +
        (ex.room ? '<span>' + esc(ex.room.replace(/（本科）|\(本科\)/g, '')) + '</span>' : '') + '</div>';
    });
    out += '</div></div>';
    if (!visible) out += '<div class="empty">本周没有课程或考试</div>';
    return out;
  }

  function ttAgenda(tt, week, days) {
    var labels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    var today = new Date().getDay(); if (today === 0) today = 7;
    var weekExams = examsForTimetableWeek(tt, week);
    var out = '<div class="tt-agenda">';
    days.forEach(function (d) {
      var list = ((tt && tt.entries) || []).filter(function (e) {
        return e.weekday === d && ttInWeek(e, week);
      }).sort(function (a, b) { return (a.start || 0) - (b.start || 0); });
      var dayExams = weekExams.filter(function (ex) { return ex.weekday === d; });
      var isToday = d === today;
      var countTxt = [];
      if (list.length) countTxt.push(list.length + ' 门课');
      if (dayExams.length) countTxt.push(dayExams.length + ' 场考试');
      out += '<div class="tt-daysec ed-item' + (isToday ? ' tt-today' : '') + '">' +
        '<div class="tt-dayhead"><b>' + labels[d - 1] + (isToday ? '<span class="tt-today-tag">TODAY</span>' : '') + '</b><span>' +
        (countTxt.length ? countTxt.join(' · ') : '无排课') + '</span></div>';
      if (!list.length && !dayExams.length) out += '<div class="tt-no">当日无排课</div>';
      dayExams.forEach(function (ex) {
        out += '<div class="tt-card tt-exam-card" data-act="tt-exam" ' +
          'data-course="' + esc(ex.course) + '" data-date="' + esc(ex.date) + '" ' +
          'data-time="' + esc(ex.time) + '" data-room="' + esc(ex.room) + '" ' +
          'data-seat="' + esc(ex.seat) + '" data-type="' + esc(ex.type) + '" ' +
          'data-countdown="' + esc(ex.countdown) + '">' +
          '<div class="tt-time">考试</div>' +
          '<div class="tt-info"><b>' + esc(ex.course) + '</b>' +
          '<span>' + esc([ex.date, ex.time, ex.room, ex.seat ? ('座号 ' + ex.seat) : ''].filter(Boolean).join(' · ') || '点击查看详情') + '</span>' +
          (ex.countdown ? '<em>' + esc(ex.countdown) + '</em>' : '') + '</div></div>';
      });
      list.forEach(function (e) {
        out += '<div class="tt-card" data-act="tt-course" ' +
          'data-name="' + esc(e.name) + '" data-room="' + esc(e.room || '') + '" ' +
          'data-teacher="' + esc(e.teacher || '') + '" data-weekday="' + esc(e.weekday) + '" ' +
          'data-start="' + esc(e.start) + '" data-end="' + esc(e.end) + '" ' +
          'data-weeks="' + esc(ttWeeksText(e)) + '">' +
          '<div class="tt-time">' + esc(e.start) + (e.end && e.end !== e.start ? '–' + esc(e.end) : '') + ' 节</div>' +
          '<div class="tt-info"><b>' + esc(e.name) + '</b>' +
          '<span>' + esc([e.room, e.teacher].filter(Boolean).join(' · ') || '未填写教室/教师') + '</span>' +
          '<em>' + esc(ttWeeksText(e)) + '</em></div></div>';
      });
      out += '</div>';
    });
    return out + '</div>';
  }

  function getTodayClasses() {
    var tt = readTimetable();
    if (!tt || !tt.entries || !tt.entries.length) return { week: 1, list: [] };
    var today = new Date().getDay(); if (today === 0) today = 7;
    var week = liveCurrentWeek(tt);
    var list = tt.entries.filter(function (e) {
      return e.weekday === today && ttInWeek(e, week);
    }).sort(function (a, b) { return (a.start || 0) - (b.start || 0); });
    return { week: week, list: list };
  }

  function todayTimetableBlock() {
    var info = getTodayClasses();
    if (!info.list.length) return '';
    return '<div class="sec ed-item"><div class="sec-head"><h3>SCHEDULE</h3><span class="sec-cn">今日课程</span>' +
      '<span class="src">W' + info.week + '</span>' +
      '<a class="more" data-go="timetable">全部 ↗</a></div>' +
      '<ul class="todos">' + info.list.map(function (e, i) {
        return '<li class="ed-item" data-act="tt-course" style="cursor:pointer" ' +
          'data-name="' + esc(e.name) + '" data-room="' + esc(e.room || '') + '" ' +
          'data-teacher="' + esc(e.teacher || '') + '" data-weekday="' + esc(e.weekday) + '" ' +
          'data-start="' + esc(e.start) + '" data-end="' + esc(e.end) + '" ' +
          'data-weeks="' + esc(ttWeeksText(e)) + '">' +
          '<span class="toc-num">' + fmtRomanIndex(i) + '</span>' +
          '<div class="txt"><b>' + esc(e.name) + '</b>' +
          '<span>第 ' + esc(e.start) + (e.end && e.end !== e.start ? '–' + esc(e.end) : '') + ' 节 · ' +
          esc([e.room, e.teacher].filter(Boolean).join(' · ') || '点击查看详情') + '</span></div>' +
          '<span class="toc-arrow">↗</span></li>';
      }).join('') + '</ul></div>';
  }

  function openTtCourse(d) {
    var m = $('#modal');
    var labels = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    var dayStr = labels[Number(d.weekday)] || ('周' + d.weekday);
    m.querySelector('h3').textContent = d.name || '课程详情';
    m.querySelector('.sheet-actions').innerHTML =
      '<div class="tt-detail">' +
        '<p><span>时间</span><b>' + esc(dayStr) + ' 第 ' + esc(d.start) + '-' + esc(d.end) + ' 节</b></p>' +
        '<p><span>教室</span><b>' + esc(d.room || '未填写') + '</b></p>' +
        '<p><span>教师</span><b>' + esc(d.teacher || '未填写') + '</b></p>' +
        '<p><span>周次</span><b>' + esc(d.weeks || '') + '</b></p>' +
      '</div>' +
      '<div class="row-btns"><button class="btn btn-primary" data-act="cancel">关闭</button></div>';
    m._onSave = null; m.dataset.context = 'tt-course'; showModal();
  }

  function openTtExam(d) {
    var m = $('#modal');
    m.querySelector('h3').textContent = (d.course || '考试详情');
    m.querySelector('.sheet-actions').innerHTML =
      '<div class="tt-detail">' +
        '<p><span>考试科目</span><b>' + esc(d.course || '未命名科目') + '</b></p>' +
        '<p><span>考试日期</span><b>' + esc(d.date || '待定') + '</b></p>' +
        '<p><span>考试时间</span><b>' + esc(d.time || '待定') + '</b></p>' +
        '<p><span>考场地点</span><b>' + esc(d.room || '未填写') + '</b></p>' +
        (d.seat ? '<p><span>座位号</span><b>' + esc(d.seat) + '</b></p>' : '') +
        (d.type ? '<p><span>考试类型</span><b>' + esc(d.type) + '</b></p>' : '') +
        (d.countdown ? '<p><span>状态</span><b style="color:var(--brand)">' + esc(d.countdown) + '</b></p>' : '') +
      '</div>' +
      '<div class="row-btns"><button class="btn btn-primary" data-act="cancel">关闭</button></div>';
    m._onSave = null; m.dataset.context = 'tt-exam'; showModal();
  }

  function readExams() {
    try {
      var raw = storage.getItem(EXAMS_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return [];
      return arr.filter(function (ex) {
        if (!ex || typeof ex !== 'object') return false;
        var dt = String(ex.date || '').trim();
        if (!dt || /未安排|待定|暂未/.test(dt)) return false;
        return /\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(dt);
      });
    } catch (e) { return []; }
  }
  function saveExams(list) {
    try { storage.setItem(EXAMS_KEY, JSON.stringify(list || [])); } catch (e) { }
    syncDesktopWidget();
  }
  function sortedExams() {
    return readExams().slice().sort(function (a, b) {
      var ax = (a.startIso || a.date || '9999'), bx = (b.startIso || b.date || '9999');
      return ax < bx ? -1 : ax > bx ? 1 : 0;
    });
  }
  function examCountdown(ex) {
    var iso = ex.startIso || (ex.date ? ex.date + 'T09:00' : '');
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    var now = new Date();
    var diff = d.getTime() - now.getTime();
    if (diff < -7200000) return '已结束';
    var todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    var exMid = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    var dayDiff = Math.round((exMid - todayMid) / 86400000);
    if (dayDiff <= 0) {
      if (diff <= 0) return '进行中';
      var mins = Math.ceil(diff / 60000);
      if (mins < 60) return '今天 · ' + mins + '分钟后';
      return '今天 ' + (('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2));
    }
    if (dayDiff === 1) return '明天';
    return '还有 ' + dayDiff + ' 天';
  }
  function syncDesktopWidget() {
    if (!window.GlassClassHost || !window.GlassClassHost.syncWidget) return;
    try {
      var tt = readTimetable();
      var totalWeeks = (tt && tt.totalWeeks) ? Math.max(1, tt.totalWeeks) : 20;
      var week = Math.max(1, Math.min(totalWeeks, TT.week || liveCurrentWeek(tt)));
      var today = new Date().getDay(); if (today === 0) today = 7;
      var courses = [];
      ((tt && tt.entries) || []).forEach(function (e) {
        if (!ttInWeek(e, week)) return;
        courses.push({
          name: e.name || '课程',
          room: e.room || '',
          weekday: e.weekday || 1,
          start: e.start || 1,
          end: e.end || e.start || 1
        });
      });
      var exams = examsForTimetableWeek(tt, week).map(function (ex) {
        return {
          name: ex.course || '考试',
          room: ex.room || '',
          date: ex.date || '',
          time: ex.time || '',
          weekday: ex.weekday || 1,
          start: ex.start || 1,
          end: ex.end || 2
        };
      });
      var todos = [];
      var nowMs = Date.now();
      function pushTodoItem(title, course, dueIso, done, isRemote) {
        if (done || !title) return;
        var dueMs = dueIso ? new Date(dueIso).getTime() : NaN;
        var dueTxt = '';
        var urgent = false;
        if (!isNaN(dueMs)) {
          var diff = dueMs - nowMs;
          if (diff < 0) { dueTxt = '已逾期'; urgent = true; }
          else if (diff < 86400000) {
            var hrs = Math.max(1, Math.ceil(diff / 3600000));
            dueTxt = hrs <= 12 ? (hrs + '小时内') : '今天截止';
            urgent = true;
          } else {
            var d = Math.ceil(diff / 86400000);
            dueTxt = d === 1 ? '明天截止' : ('还有 ' + d + ' 天');
            urgent = d <= 2;
          }
        }
        todos.push({
          title: String(title),
          meta: String(course || (isRemote ? '畅课作业' : '本地待办')),
          due: dueTxt,
          urgent: urgent,
          _sort: isNaN(dueMs) ? 9e15 : dueMs
        });
      }
      (REMOTE.todos || []).forEach(function (t) {
        pushTodoItem(t.title, t.courseName, t.dueAt || t.endAt, t.done, true);
      });
      (db.assignments || []).forEach(function (a) {
        pushTodoItem(a.title, courseName(a.courseId) || '本地作业', a.dueAt, a.status === 'done', false);
      });
      (db.todos || []).forEach(function (t) {
        pushTodoItem(t.title, t.priority === 'high' ? '优先待办' : '待办事项', t.dueAt, t.done, false);
      });
      todos.sort(function (a, b) { return a._sort - b._sort; });
      var todoTotal = todos.length;
      var compactTodos = todos.slice(0, 6).map(function (t) {
        return { title: t.title, meta: t.meta, due: t.due, urgent: t.urgent };
      });
      var payload = {
        week: week,
        totalWeeks: totalWeeks,
        today: today,
        dateLabel: todayLabel(),
        courses: courses,
        exams: exams,
        todoTotal: todoTotal,
        todos: compactTodos
      };
      window.GlassClassHost.syncWidget(JSON.stringify(payload));
    } catch (e) { }
  }
  function examsBlock() {
    var list = sortedExams();
    var head = '<div class="sec-head"><h3>EXAMS</h3><span class="sec-cn">考试日程</span>' +
      '<button class="more btn-link" data-act="eams-import">教务导入 ↗</button>' +
      '<button class="more btn-link" data-act="new-exam">+ 添加</button></div>';
    if (!list.length) {
      return '<section class="sec ed-item">' + head +
        '<div class="empty">暂无考试安排，可点「教务导入」进入教务系统点「导入考试」，或手动添加。</div></section>';
    }
    return '<section class="sec ed-item">' + head + '<ul class="todos">' + list.map(function (ex, i) {
      var cd = examCountdown(ex);
      var meta = [ex.date, ex.time, ex.room, ex.seat ? ('座号 ' + ex.seat) : '', ex.type].filter(Boolean).join(' · ');
      return '<li class="ed-item"><span class="toc-num" style="color:var(--brand)">考</span>' +
        '<div class="txt"><b>' + esc(ex.course || '考试') + '</b><span>' + esc(meta || '时间待定') + '</span></div>' +
        '<div class="row-actions">' + (cd ? '<span class="src">' + esc(cd) + '</span>' : '') +
        '<button class="mini" data-act="del-exam" data-idx="' + i + '">删</button></div></li>';
    }).join('') + '</ul></section>';
  }

  function pageTimetable() {
    var tt = readTimetable();
    var allExams = sortedExams();
    var hasGridData = !!(tt || allExams.length);
    var effectiveTt = tt || { entries: [], currentWeek: 1, totalWeeks: 20 };
    var mode = TT.mode === 'grid' ? 'grid' : 'list';
    var subtabs = hasGridData ? (
      '<div class="ed-subtabs ed-item">' +
        '<button class="ed-subtab" data-act="tt-set-mode" data-mode="list" aria-pressed="' + (mode === 'list') + '">周列表</button>' +
        '<button class="ed-subtab" data-act="tt-set-mode" data-mode="grid" aria-pressed="' + (mode === 'grid') + '">七日星图</button>' +
        '<div class="ed-subtab-bar"></div>' +
      '</div>'
    ) : '';
    var head = '<div class="sec-head"><h3>TIMETABLE</h3><span class="sec-cn">课程表</span>' +
      (tt ? '<button class="more btn-link" data-act="eams-silent-sync">免登录刷新</button>' : '') +
      '<button class="more btn-link" data-act="pin-widget">添加到桌面</button>' +
      '<button class="more btn-link" data-act="eams-import">' + (tt ? '教务导入 ↗' : '从教务导入 ↗') + '</button></div>';
    if (!hasGridData) {
      return examsBlock() + '<section class="sec ed-item">' + head +
        '<div class="empty">尚未导入教务课表。<br>点击「从教务导入」，在教务系统登录后可一键导入课表与考试。' +
        '<br><button class="btn btn-primary" data-act="eams-import" style="margin-top:16px">打开教务系统</button></div></section>';
    }
    var total = Math.max(1, effectiveTt.totalWeeks || 20);
    var week = Math.max(1, Math.min(total, TT.week || liveCurrentWeek(effectiveTt)));
    var days = [1, 2, 3, 4, 5, 6, 7];

    // 汇总含考试的周次，方便在七日星图里一键直达考试周
    var examWeekCounts = {};
    allExams.forEach(function (ex) {
      var sl = examGridSlot(ex, effectiveTt);
      if (sl && sl.week >= 1 && sl.week <= total) examWeekCounts[sl.week] = (examWeekCounts[sl.week] || 0) + 1;
    });
    var examJumpBtns = Object.keys(examWeekCounts).map(Number).sort(function (a, b) { return a - b; })
      .map(function (wk) {
        return '<button class="mini" data-act="tt-jump-week" data-week="' + wk + '">' +
          (wk === week ? '● ' : '') + '考试周 W' + wk + '（' + examWeekCounts[wk] + '场）→</button>';
      }).join('');

    return subtabs + '<section class="sec">' + head +
      '<div class="tt-nav ed-item">' +
        '<button class="mini" data-act="tt-prev" aria-label="上一周">‹</button>' +
        '<b>第 ' + week + ' 周</b><span>/ 共 ' + total + ' 周</span>' +
        '<button class="mini" data-act="tt-next" aria-label="下一周">›</button>' +
        '<button class="mini" data-act="tt-today">本周</button>' +
        '<button class="mini" data-act="tt-mode">' + (mode === 'grid' ? '列表' : '七日星图') + '</button>' +
      '</div>' +
      (examJumpBtns ? '<div class="tt-exam-jump ed-item">' + examJumpBtns + '</div>' : '') +
      (mode === 'grid' ? ttGrid(effectiveTt, week, days) : ttAgenda(effectiveTt, week, days)) +
      '<p class="note-line">点课程/红框考试看详情 · 点右上角「添加到桌面」将整周课程表固定到手机桌面</p>' +
    '</section>' + examsBlock();
  }

  window.__GC_EAMS_IMPORT__ = function (raw) {
    try {
      var ex = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (ex && ex.error) { toast(ex.error); return; }
      var tt = parseEamsExtract(ex);
      if (!tt.entries.length) { toast('未识别到课程，请确认当前页是课表'); return; }
      saveTimetable(tt);
      syncDesktopWidget();
      TT.week = liveCurrentWeek(tt); TT.mode = 'grid';
      navigate('timetable');
      toast('已导入 ' + tt.entries.length + ' 个课程块，已定位至第 ' + TT.week + ' 周');
    } catch (e) { toast('课表解析失败：' + (e && e.message ? e.message : '格式不识别')); }
  };

  window.__GC_EAMS_EXAMS_IMPORT__ = function (raw) {
    try {
      var ex = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (ex && ex.error) { toast(ex.error); return; }
      var list = (ex && Array.isArray(ex.exams)) ? ex.exams : [];
      list = list.filter(function (item) {
        var dt = String((item && item.date) || '').trim();
        return /\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(dt) && !/未安排|待定|暂未/.test(dt);
      });
      if (!list.length) { toast('当前没有已安排时间的考试'); return; }
      saveExams(list);
      var tt = readTimetable();
      var totalW = (tt && tt.totalWeeks) ? tt.totalWeeks : 20;
      var upcoming = sortedExams().map(function (item) { return examGridSlot(item, tt); })
        .filter(function (sl) { return sl && sl.week >= 1 && sl.week <= totalW && sl.countdown !== '已结束'; });
      if (upcoming.length) TT.week = upcoming[0].week;
      TT.mode = 'grid';
      syncDesktopWidget();
      navigate('timetable');
      var skipNote = (ex && ex.skipped > 0) ? ('（已跳过 ' + ex.skipped + ' 门未排期）') : '';
      toast('已导入 ' + list.length + ' 门已排期考试' + skipNote);
    } catch (e) { toast('考试信息解析失败'); }
  };

  /* ---------- 0.16.0 课程详情页：完整 9 标签（活动/课件/直播/作业/考试/讨论/公告/成绩/签到） ---------- */
  var COURSE = { id: null, tab: 'activities', data: null, payload: null, path: null, error: null, loading: false, raw: false };
  var COURSE_TABS = [
    ['activities', '活动',   ['/api/courses/{id}/activities?page=1&per_page=30']],
    ['courseware', '课件',   ['/api/courses/{id}/activities?page=1&per_page=100', '/api/courses/{id}/homework-activities?page=1&per_page=50', '/api/courses/{id}/modules']],
    ['live',       '直播',   ['/api/courses/{id}/live-activities', '/api/courses/{id}/extension-lives']],
    ['homework',   '作业',   ['/api/courses/{id}/homework-activities?page=1&per_page=30']],
    ['exams',      '考试',   ['/api/courses/{id}/exams?page=1&per_page=30', '/api/courses/{id}/exam-list?page=1&per_page=30']],
    ['forum',      '讨论',   ['/api/courses/{id}/topic-categories?page=1&per_page=30']],
    ['bulletins',  '公告',   ['/api/courses/{id}/bulletins?page=1&per_page=20']],
    ['scores',     '成绩',   ['/api/course/{id}/score-percentages', '/api/course/{id}/scores']],
    ['rollcalls',  '签到',   ['/api/course/{id}/students_rollcalls', '/api/course/{id}/rollcalls']]
  ];

  function openCourse(id) {
    COURSE.id = id;
    COURSE.tab = 'activities';
    COURSE.data = null; COURSE.payload = null; COURSE.path = null; COURSE.error = null; COURSE.raw = false;
    prevPage = page; page = 'course';
    shouldCascade = true;
    triggerCoupledShift(1, true);
    render();
    loadCourseTab('activities');
    if (window.scrollTo) window.scrollTo(0, 0);
  }

  function remoteCourse(id) {
    var pool = (REMOTE.courses || []).concat(db.courses || []);
    for (var i = 0; i < pool.length; i++) {
      if (String(pool[i].id) === String(id)) return pool[i];
    }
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
      var v = obj[k];
      if (v === null || v === undefined) return;
      var label = prefix ? prefix + k : k;
      if (Array.isArray(v)) {
        v.forEach(function (item) {
          if (item && typeof item === 'object') rows.push(item);
          else if (item !== null && item !== undefined) rows.push({ name: label, score: item });
        });
      } else if (typeof v === 'object') {
        rows = rows.concat(objectRows(v, label + '.'));
      } else {
        rows.push({ name: label, score: v });
      }
    });
    return rows;
  }

  function extractCoursewareUploads(payload) {
    var out = [];
    var seen = {};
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
          out.push({
            id: String(uploadId),
            refId: String(refId || uploadId),
            title: String(pick(u.name, u.title, u.filename) || ('附件 #' + uploadId)),
            size: u.size || 0,
            chapter: chapter || ''
          });
        });
      }
      ['modules', 'syllabuses', 'activities', 'learning_activities', 'items', 'data', 'references'].forEach(function (k) {
        if (node[k] && typeof node[k] === 'object') scan(node[k], ch);
      });
    }
    scan(payload, '');
    return out;
  }

  function courseRows(tab, payload) {
    if (tab === 'courseware') {
      return extractCoursewareUploads(payload);
    }
    var rows = pickList(payload, ['activities', 'modules', 'homework', 'exams', 'topic_categories', 'topics', 'bulletins', 'scores', 'rollcalls', 'student_rollcalls', 'data']);
    if (!rows.length && tab === 'scores') {
      var inner = (payload && payload.data && typeof payload.data === 'object') ? payload.data : payload;
      rows = objectRows(inner, '');
    }
    return rows;
  }

  var SCORE_LABELS = {
    score_percentage_left: '已发布占比',
    score_percentage_total: '总占比',
    unpublished_percentage: '未发布占比',
    score_percentages: '成绩构成'
  };
  function scoreLabel(name) {
    var key = String(name == null ? '' : name).split('.').pop();
    return SCORE_LABELS[key] || String(name == null ? '' : name);
  }

  function courseRow(tab, raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (tab === 'scores') {
      var rawName = pick(raw.name, raw.title, raw.item_name, raw.id);
      var score = pick(raw.score, raw.percentage, raw.value, raw.total);
      var suffix = (/percentage/.test(String(rawName == null ? '' : rawName)) && score != null) ? '%' : '';
      return { title: scoreLabel(rawName), meta: score == null ? '' : String(score) + suffix };
    }
    var title = pick(raw.title, raw.name, raw.subject, raw.course_name);
    if (title == null) return null;
    var type = String(pick(raw.type, raw.activity_type, raw.activityType) || '').toLowerCase();
    var end = pick(raw.end_time, raw.endTime, raw.due_at, raw.dueAt);
    var status = pick(raw.status, raw.submission_status, raw.student_status);
    return { id: pick(raw.id, raw.activity_id), title: String(title), type: type, endAt: end, status: status == null ? '' : String(status) };
  }

  async function loadCourseTab(tab) {
    if (!nativeProvider || AUTH.state !== 'authenticated') { COURSE.error = 'NOT_AUTHENTICATED'; render(); return; }
    COURSE.tab = tab;
    COURSE.loading = true; COURSE.error = null; COURSE.data = null; COURSE.path = null;
    render();
    var paths = courseTabPaths(tab);
    var lastError = null;
    for (var i = 0; i < paths.length; i++) {
      COURSE.path = paths[i];
      try {
        var res = await nativeProvider.apiGet(paths[i]);
        var payload = res && res.data;
        COURSE.payload = payload;
        COURSE.data = courseRows(tab, payload);
        lastError = null;
        if (tab === 'courseware' && (!COURSE.data || !COURSE.data.length) && i + 1 < paths.length) continue;
        break;
      } catch (e) {
        lastError = (e && (e.code || e.message)) || 'error';
      }
    }
    COURSE.error = lastError;
    COURSE.loading = false;
    shouldCascade = true;
    render();
  }

  function pageCourseDetail() {
    var course = remoteCourse(COURSE.id);
    var head = '<div class="sec-head"><h3>MONOGRAPH</h3><span class="sec-cn">' + esc(course.name) + '</span>' +
      '<button class="more btn-link" data-act="course-back">← 返回</button></div>';
    var tabs = '<div class="ed-subtabs ed-item">' + COURSE_TABS.map(function (t) {
      var active = COURSE.tab === t[0];
      return '<button class="ed-subtab" data-act="course-tab" data-tab="' + t[0] + '"' +
        (active ? ' aria-current="true" aria-pressed="true"' : ' aria-pressed="false"') + '>' +
        t[1] + '</button>';
    }).join('') + '<div class="ed-subtab-bar"></div></div>';

    var body;
    if (AUTH.state !== 'authenticated') {
      body = '<div class="inline-retry" role="alert">未登录：登录后显示课程内容</div>';
    } else if (COURSE.loading) {
      body = '<div class="empty">正在检索课程卷宗…</div>';
    } else if (COURSE.error) {
      body = '<div class="inline-retry" role="alert">加载失败：' + esc(errText(COURSE.error)) +
        '<button data-act="course-reload">重试</button></div>';
    } else if (!COURSE.data || !COURSE.data.length) {
      body = '<div class="empty">这个分类下暂无内容</div>';
    } else {
      body = '<ul class="todos">' + COURSE.data.map(function (raw, i) {
        var r = courseRow(COURSE.tab, raw);
        if (!r) return '';
        var sizeStr = raw && raw.size ? fmtBytes(raw.size) : '';
        var meta = esc([raw && raw.chapter || '', sizeStr, r.type || '', r.endAt ? fmt(r.endAt) : '', r.status || '', r.meta || ''].filter(Boolean).join(' · '));
        var actBtn = '';
        var liveUrl = pick(raw && raw.play_url, raw && raw.live_url, raw && raw.join_url, raw && raw.external_live_url, raw && raw.stream_url, raw && raw.url);
        if (!liveUrl && raw && Array.isArray(raw.lesson_videos) && raw.lesson_videos[0]) liveUrl = raw.lesson_videos[0].play_url || raw.lesson_videos[0].file_url;
        var isLiveOrVideo = COURSE.tab === 'live' || /live|video|meeting|classin|zoom|webex|dingtalk|lark/.test(r.type || '');
        if (COURSE.tab === 'homework' && r.id) {
          var hwUpCount = (raw && Array.isArray(raw.uploads) && raw.uploads.length) || (raw && raw.data && Array.isArray(raw.data.uploads) && raw.data.uploads.length) || 0;
          if (hwUpCount > 0) meta = [meta, '含 ' + hwUpCount + ' 个附件'].filter(Boolean).join(' · ');
          actBtn = '<button class="mini" data-act="submit-homework" data-id="' + esc(r.id) + '" data-title="' + esc(r.title) + '">详情 / 提交</button>';
        } else if (COURSE.tab === 'courseware' && r.id) {
          actBtn = '<div class="row-actions">' +
            '<button class="mini" data-act="preview-upload" data-id="' + esc(r.id) + '" data-ref="' + esc((raw && raw.refId) || r.id) + '" data-name="' + esc(r.title) + '">预览</button>' +
            '<button class="mini" data-act="download-upload" data-id="' + esc(r.id) + '" data-ref="' + esc((raw && raw.refId) || r.id) + '" data-name="' + esc(r.title) + '">下载</button>' +
          '</div>';
        } else if (isLiveOrVideo && (liveUrl || r.id)) {
          var fallbackLive = liveUrl || (normalizeEntry((db.settings && db.settings.ssoUrl) || '').base + '/course/' + encodeURIComponent(COURSE.id) + '/live/' + encodeURIComponent(r.id) + '/info');
          actBtn = '<button class="mini" data-act="open-live" data-url="' + esc(fallbackLive) + '" data-title="' + esc(r.title) + '">观看直播</button>';
        } else if (COURSE.tab === 'forum' && r.id) {
          actBtn = '<button class="mini" data-act="open-forum-cat" data-id="' + esc(r.id) + '" data-title="' + esc(r.title) + '">进入</button>';
        } else if (COURSE.tab === 'bulletins' && r.id) {
          actBtn = '<button class="mini" data-act="open-bulletin" data-id="' + esc(r.id) + '" data-title="' + esc(r.title) + '">详情</button>';
        }
        return '<li class="ed-item"><span class="toc-num">' + fmtRomanIndex(i) + '</span>' +
          '<div class="txt"><b>' + esc(r.title) + '</b>' + (meta ? '<span>' + meta + '</span>' : '') + '</div>' +
          actBtn + '</li>';
      }).join('') + '</ul>';
    }

    var debug = '<div class="sec ed-item"><div class="sec-head"><h3>DEBUG</h3><span class="sec-cn">调试</span>' +
      '<button class="more btn-link" data-act="course-raw">' + (COURSE.raw ? '收起原始响应' : '查看原始响应') + '</button></div>' +
      '<p class="note-line">接口：' + esc(COURSE.path || '-') + (COURSE.error ? ' · 失败：' + esc(COURSE.error) : '') + '</p>' +
      (COURSE.raw ? '<pre class="debug-pre">' + esc(JSON.stringify(COURSE.payload || COURSE.data || null, null, 2)) + '</pre>' : '') + '</div>';
    return '<div class="sec">' + head + tabs + body + '</div>' + debug;
  }

  function fmtBytes(n) {
    n = Number(n || 0);
    if (!n || n < 0) return '';
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  }

  /* ---------- 0.15.0 云端资源库（个人云盘 / 文件夹钻取 / 上传下载 / 共享资源） ---------- */
  var RES = { tab: 'mine', parentId: 0, stack: [], mine: [], shared: [], loading: false, error: null, loaded: false, query: '' };

  async function loadResources(force) {
    if (!nativeProvider || AUTH.state !== 'authenticated') return;
    if (RES.loading && !force) return;
    RES.loading = true; RES.error = null;
    if (page === 'resources') render();
    try {
      if (RES.tab === 'mine') {
        var cond = encodeURIComponent(JSON.stringify({ parent_id: RES.parentId || 0 }));
        var r1 = await nativeProvider.apiGet('/api/user/resources?conditions=' + cond + '&page=1&page_size=40');
        RES.mine = pickList(r1 && r1.data, ['uploads', 'resources', 'items', 'data']);
      } else {
        var r2 = await nativeProvider.apiGet('/api/shared-resources/recommended?page=1&page_size=30').catch(function () {
          return nativeProvider.apiGet('/api/shared-resources-to-me?page=1&page_size=30');
        });
        RES.shared = pickList(r2 && r2.data, ['shared_resources', 'resources', 'uploads', 'items', 'data']);
      }
      RES.loaded = true;
    } catch (e) {
      RES.error = (e && (e.code || e.message)) || 'error';
    } finally {
      RES.loading = false;
      if (page === 'resources') render();
    }
  }

  function pageResources() {
    var head = '<div class="sec-head"><h3>RESOURCES</h3><span class="sec-cn">云端资源库</span>' +
      (AUTH.state === 'authenticated'
        ? '<button class="more btn-link" data-act="res-upload">+ 上传文件</button><button class="more btn-link" data-act="res-refresh">刷新</button>'
        : '') + '</div>';
    var tabs = '<div class="ed-subtabs ed-item">' +
      '<button class="ed-subtab" data-act="res-tab" data-tab="mine" aria-pressed="' + (RES.tab === 'mine') + '">我的云盘</button>' +
      '<button class="ed-subtab" data-act="res-tab" data-tab="shared" aria-pressed="' + (RES.tab === 'shared') + '">共享与推荐</button>' +
      '<div class="ed-subtab-bar"></div></div>';
    var navBack = (RES.tab === 'mine' && RES.stack.length)
      ? '<div class="banner"><span>当前目录：' + esc(RES.stack[RES.stack.length - 1].name) + '</span><button class="mini" data-act="res-up">← 返回上一级</button></div>'
      : '';
    var body;
    if (!nativeProvider || AUTH.state !== 'authenticated') {
      body = '<div class="empty">请先在「账号与设置」登录畅课账号，即可浏览与管理云端资源库</div>';
    } else if (RES.loading) {
      body = '<div class="empty">正在同步资源库…</div>';
    } else if (RES.error) {
      body = '<div class="inline-retry" role="alert">加载失败：' + esc(errText(RES.error)) + '<button data-act="res-refresh">重试</button></div>';
    } else {
      var list = RES.tab === 'mine' ? (RES.mine || []) : (RES.shared || []);
      if (!list.length) {
        body = '<div class="empty">' + (RES.tab === 'mine' ? '当前目录暂无文件，可点击右上角「+ 上传文件」' : '暂无共享资源') + '</div>';
      } else {
        body = '<ul class="todos">' + list.map(function (item, i) {
          var id = pick(item.id, item.upload_id, item.reference_id);
          var name = String(pick(item.name, item.title, item.filename) || ('资源 #' + id));
          var isFolder = item.type === 'folder' || item.is_folder === true || item.resource_type === 'folder';
          var meta = [isFolder ? '文件夹' : fmtBytes(item.size), fmt(pick(item.updated_at, item.created_at))].filter(Boolean).join(' · ');
          var btn = isFolder
            ? '<button class="mini" data-act="res-folder" data-id="' + esc(id) + '" data-name="' + esc(name) + '">打开 →</button>'
            : '<div class="row-actions">' +
                '<button class="mini" data-act="preview-upload" data-id="' + esc(id) + '" data-ref="' + esc(id) + '" data-name="' + esc(name) + '">预览</button>' +
                '<button class="mini" data-act="download-upload" data-id="' + esc(id) + '" data-name="' + esc(name) + '">下载</button>' +
              '</div>';
          return '<li class="ed-item"><span class="toc-num">' + fmtRomanIndex(i) + '</span>' +
            '<div class="txt"><b>' + esc(name) + '</b><span>' + esc(meta || (isFolder ? '文件夹' : '云端文件')) + '</span></div>' + btn + '</li>';
        }).join('') + '</ul>';
      }
    }
    return '<div class="sec">' + head + tabs + navBack + body + '</div>';
  }

  /* ---------- 0.15.0 讨论区看帖/发帖/回复/点赞 & 公告详情 ---------- */
  async function openForumCategory(catId, title) {
    if (!nativeProvider) { toast('原生连接不可用'); return; }
    var m = $('#modal');
    m.querySelector('h3').textContent = title || '讨论区';
    m.querySelector('.sheet-actions').innerHTML = '<div class="empty">正在加载主题列表…</div>';
    m._onSave = null; showModal();
    try {
      var res = await nativeProvider.apiGet('/api/forum/categories/' + encodeURIComponent(catId));
      var topics = pickList(res && res.data, ['topics', 'result', 'items', 'data']);
      var html = '<div class="row-btns" style="margin-top:0;margin-bottom:8px">' +
        '<button class="btn btn-primary" data-act="new-topic" data-cat="' + esc(catId) + '" data-title="' + esc(title) + '">+ 发表新主题</button>' +
        '<button class="btn btn-ghost" data-act="cancel">关闭</button></div>';
      if (!topics.length) html += '<div class="empty">暂无讨论主题，欢迎发表第一帖</div>';
      else {
        html += '<ul class="todos">' + topics.map(function (t, i) {
          var tid = pick(t.id, t.topic_id);
          var author = (t.created_by && t.created_by.name) || t.author_name || '';
          var meta = [author, fmt(pick(t.created_at, t.updated_at))].filter(Boolean).join(' · ');
          return '<li class="ed-item"><span class="toc-num">' + fmtRomanIndex(i) + '</span>' +
            '<div class="txt"><b>' + esc(t.title || '无标题') + '</b><span>' + esc(meta || '讨论主题') + '</span></div>' +
            '<button class="mini" data-act="open-topic" data-id="' + esc(tid) + '">查看</button></li>';
        }).join('') + '</ul>';
      }
      m.querySelector('.sheet-actions').innerHTML = html;
    } catch (e) {
      m.querySelector('.sheet-actions').innerHTML = '<div class="inline-retry">加载失败：' + esc(errText(e)) + '</div><div class="row-btns"><button class="btn btn-ghost" data-act="cancel">关闭</button></div>';
    }
  }

  async function openTopicDetail(topicId) {
    if (!nativeProvider) return;
    var m = $('#modal');
    m.querySelector('h3').textContent = '主题详情';
    m.querySelector('.sheet-actions').innerHTML = '<div class="empty">正在加载讨论内容…</div>';
    m._onSave = null; showModal();
    try {
      var res = await nativeProvider.apiGet('/api/topics/' + encodeURIComponent(topicId));
      var t = (res && res.data && (res.data.topic || res.data)) || {};
      var replies = pickList(res && res.data, ['replies', 'comments']);
      var stripHtml = function (h) { return String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); };
      m.querySelector('h3').textContent = t.title || '主题详情';
      var html = '<p style="white-space:pre-wrap;line-height:1.6;color:var(--ink)">' + esc(stripHtml(t.content) || '（无正文）') + '</p>' +
        '<div class="chips" style="margin-bottom:10px">' +
          '<button class="chip" data-act="like-topic" data-id="' + esc(topicId) + '">点赞 (' + Number(t.like_count || 0) + ')</button>' +
        '</div>' +
        '<label class="field"><span>发表回复</span><textarea id="topicReplyInput" rows="3" placeholder="输入回复内容…"></textarea></label>' +
        '<div class="row-btns"><button class="btn btn-ghost" data-act="cancel">关闭</button>' +
        '<button class="btn btn-primary" data-act="reply-topic" data-id="' + esc(topicId) + '">发送回复</button></div>';
      if (replies.length) {
        html += '<div class="sec-head" style="margin-top:14px"><h3>REPLIES</h3><span class="sec-cn">' + replies.length + ' 条回复</span></div>' +
          '<ul class="todos">' + replies.map(function (r, i) {
            var who = (r.created_by && r.created_by.name) || r.author_name || '同学';
            return '<li class="ed-item"><span class="toc-num">' + fmtRomanIndex(i) + '</span><div class="txt"><b>' + esc(who) + '</b><span>' + esc(stripHtml(r.content)) + '</span></div></li>';
          }).join('') + '</ul>';
      }
      m.querySelector('.sheet-actions').innerHTML = html;
    } catch (e) {
      m.querySelector('.sheet-actions').innerHTML = '<div class="inline-retry">加载失败：' + esc(errText(e)) + '</div><div class="row-btns"><button class="btn btn-ghost" data-act="cancel">关闭</button></div>';
    }
  }

  function openNewTopicForm(catId, catTitle) {
    openForm('发表主题 · ' + (catTitle || '讨论区'), [
      { label: '主题标题', name: 'title' },
      { label: '正文内容', name: 'content' }
    ], {}, function (v) {
      if (!String(v.title || '').trim()) { toast('请填写标题'); return false; }
      nativeProvider.createTopic(catId, v.title, v.content).then(function () {
        toast('已发表新主题');
        openForumCategory(catId, catTitle);
      }).catch(function (e) { toast('发帖失败：' + errText(e)); });
      return true;
    });
  }

  async function openBulletinDetail(bulletinId, title) {
    if (!nativeProvider) return;
    var m = $('#modal');
    m.querySelector('h3').textContent = title || '课程公告';
    m.querySelector('.sheet-actions').innerHTML = '<div class="empty">正在读取公告正文…</div>';
    m._onSave = null; showModal();
    try {
      var res = await nativeProvider.apiGet('/api/course/bulletins/' + encodeURIComponent(bulletinId)).catch(function () { return null; });
      var b = (res && res.data && (res.data.bulletin || res.data)) || {};
      var rawText = String(b.content || b.body || '').replace(/<[^>]+>/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      if (nativeProvider.markBulletinRead) nativeProvider.markBulletinRead(bulletinId).catch(function () { });
      m.querySelector('.sheet-actions').innerHTML =
        '<p style="white-space:pre-wrap;line-height:1.65;color:var(--ink)">' + esc(rawText || '暂无详细正文') + '</p>' +
        '<p class="note-line">' + esc(fmt(pick(b.created_at, b.updated_at)) || '已标记为已读') + '</p>' +
        '<div class="row-btns"><button class="btn btn-primary" data-act="cancel">我知道了</button></div>';
    } catch (e) {
      m.querySelector('.sheet-actions').innerHTML = '<div class="inline-retry">加载失败：' + esc(errText(e)) + '</div><div class="row-btns"><button class="btn btn-ghost" data-act="cancel">关闭</button></div>';
    }
  }

  /* ---------- 0.13.0 雷达/定位签到页（对标官方畅课 RadarRollcallAnswer） ---------- */
  var RADAR = { id: null, title: '', lat: '', lng: '', acc: 18, status: null, busy: false, locating: false };

  function openRadar(id, title) {
    RADAR.id = id || null;
    RADAR.title = title || '雷达定位签到';
    RADAR.status = null; RADAR.busy = false;
    navigate('radar');
    requestNativeLocation();
  }
  function requestNativeLocation() {
    RADAR.locating = true;
    RADAR.status = '正在获取当前位置…';
    render();
    if (window.GlassClassHost && window.GlassClassHost.requestLocation) {
      try { window.GlassClassHost.requestLocation(); return; } catch (e) { }
    }
    if (navigator.geolocation && navigator.geolocation.getCurrentPosition) {
      navigator.geolocation.getCurrentPosition(function (pos) {
        RADAR.locating = false;
        RADAR.lat = String(pos.coords.latitude.toFixed(6));
        RADAR.lng = String(pos.coords.longitude.toFixed(6));
        RADAR.acc = Math.round(pos.coords.accuracy || 18);
        RADAR.status = '定位成功（精度 ±' + RADAR.acc + 'm），确认后提交签到';
        render();
      }, function () {
        RADAR.locating = false;
        RADAR.status = '自动定位失败，可手动输入教室经纬度';
        render();
      }, { enableHighAccuracy: true, timeout: 8000 });
    } else {
      RADAR.locating = false;
      RADAR.status = '当前环境不支持自动定位，可手动输入经纬度';
      render();
    }
  }
  window.__GC_LOCATION__ = function (lat, lng, acc, errMsg) {
    RADAR.locating = false;
    if (errMsg) {
      RADAR.status = errMsg;
    } else if (lat || lng) {
      RADAR.lat = String(Number(lat).toFixed(6));
      RADAR.lng = String(Number(lng).toFixed(6));
      RADAR.acc = Math.round(acc || 18);
      RADAR.status = '已获取 GPS 定位（精度 ±' + RADAR.acc + 'm），确认后点击提交';
    }
    if (page === 'radar') render();
  };
  async function submitRadar() {
    if (!nativeProvider || !nativeProvider.answerRadarRollcall) { RADAR.status = '原生连接不可用'; render(); return; }
    var latEl = document.getElementById('radarLat'), lngEl = document.getElementById('radarLng');
    var lat = parseFloat(latEl ? latEl.value : RADAR.lat);
    var lng = parseFloat(lngEl ? lngEl.value : RADAR.lng);
    RADAR.lat = isNaN(lat) ? '' : String(lat);
    RADAR.lng = isNaN(lng) ? '' : String(lng);
    if (!RADAR.id) { RADAR.status = '缺少签到 ID'; render(); return; }
    if (isNaN(lat) || isNaN(lng)) { RADAR.status = '请先获取或填写有效经纬度'; render(); return; }
    RADAR.busy = true; RADAR.status = '正在提交雷达签到…'; render();
    try {
      await nativeProvider.answerRadarRollcall(RADAR.id, lat, lng, RADAR.acc || 18);
      RADAR.status = '雷达签到成功';
      toast('雷达签到成功');
      loadRollcalls(true);
    } catch (e) {
      RADAR.status = '签到失败：' + errText(e);
    } finally {
      RADAR.busy = false;
      render();
    }
  }
  function pageRadar() {
    return '<div class="sec ed-item"><div class="sec-head"><h3>RADAR CHECKIN</h3><span class="sec-cn">' + esc(RADAR.title || '雷达定位签到') + '</span>' +
      '<button class="more btn-link" data-act="qr-back">← 返回</button></div>' +
      '<div class="panel">' +
        '<p class="note-line" style="margin-top:0">使用当前 GPS 定位向畅课服务器提交课堂雷达签到。</p>' +
        '<label class="field"><span>纬度 (Latitude)</span><input id="radarLat" inputmode="decimal" value="' + esc(RADAR.lat) + '" placeholder="例如 31.230416"></label>' +
        '<label class="field"><span>经度 (Longitude)</span><input id="radarLng" inputmode="decimal" value="' + esc(RADAR.lng) + '" placeholder="例如 121.473701"></label>' +
        '<div class="chips">' +
          '<button class="chip" data-act="radar-locate"' + (RADAR.locating ? ' disabled' : '') + '>' + (RADAR.locating ? '定位中…' : '重新获取定位') + '</button>' +
          '<button class="chip" data-act="radar-submit"' + (RADAR.busy ? ' disabled' : '') + '>' + (RADAR.busy ? '提交中…' : '提交雷达签到') + '</button>' +
        '</div>' +
        (RADAR.status ? '<p class="note-line" style="color:var(--brand-ink);font-weight:600">' + esc(RADAR.status) + '</p>' : '') +
      '</div></div>';
  }

  /* ---------- 0.13.0 通知与学校公告中心（/api/alert/messages + /api/org-bulletin/bulletins） ---------- */
  var NOTIF = { messages: [], bulletins: [], loading: false, error: null, loaded: false };

  async function loadNotifications() {
    if (!nativeProvider || AUTH.state !== 'authenticated' || NOTIF.loading) return;
    NOTIF.loading = true; NOTIF.error = null;
    if (page === 'notifications') render();
    try {
      var results = await Promise.all([
        nativeProvider.apiGet('/api/alert/messages?page=1&per_page=20').catch(function () { return null; }),
        nativeProvider.apiGet('/api/org-bulletin/bulletins?page=1&per_page=15').catch(function () { return null; })
      ]);
      NOTIF.messages = results[0] ? pickList(results[0].data, ['messages', 'alerts', 'notifications', 'items', 'data']) : [];
      NOTIF.bulletins = results[1] ? pickList(results[1].data, ['bulletins', 'items', 'data']) : [];
      NOTIF.loaded = true;
    } catch (e) {
      NOTIF.error = (e && (e.code || e.message)) || 'error';
    } finally {
      NOTIF.loading = false;
      syncNotifDot();
      if (page === 'notifications' || page === 'home') render();
    }
  }
  function unreadNotifCount() {
    return (NOTIF.messages || []).filter(function (m) { return m && m.read === false || m && m.is_read === false; }).length;
  }
  function syncNotifDot() {
    var dot = document.getElementById('notifDot');
    if (dot) dot.classList.toggle('has-unread', unreadNotifCount() > 0 || (NOTIF.messages || []).length > 0);
  }
  function pageNotifications() {
    var head = '<div class="sec-head"><h3>NOTIFICATIONS</h3><span class="sec-cn">畅课提醒</span>' +
      (AUTH.state === 'authenticated' ? '<button class="more btn-link" data-act="notif-read-all">全部已读</button><button class="more btn-link" data-act="notif-refresh">刷新</button>' : '') +
    '</div>';
    var msgBody;
    if (!nativeProvider || AUTH.state !== 'authenticated') {
      msgBody = '<div class="empty">登录后自动同步畅课课程通知与学校公告</div>';
    } else if (NOTIF.loading) {
      msgBody = '<div class="empty">正在同步通知…</div>';
    } else if (!NOTIF.messages.length) {
      msgBody = '<div class="empty">暂无未读提醒</div>';
    } else {
      msgBody = '<ul class="todos">' + NOTIF.messages.map(function (m, i) {
        var title = pick(m.title, m.subject, m.content, m.message) || '课程通知';
        var sub = [pick(m.course_name, m.sender_name), fmt(pick(m.created_at, m.createdAt, m.updated_at))].filter(Boolean).join(' · ');
        return '<li class="ed-item"><span class="toc-num">' + fmtRomanIndex(i) + '</span>' +
          '<div class="txt"><b>' + esc(String(title).slice(0, 80)) + '</b><span>' + esc(sub || '平台提醒') + '</span></div></li>';
      }).join('') + '</ul>';
    }
    var bulBody = (NOTIF.bulletins && NOTIF.bulletins.length)
      ? '<ul class="todos">' + NOTIF.bulletins.map(function (b, i) {
          var t = pick(b.title, b.name, b.subject) || '学校公告';
          var sub = fmt(pick(b.created_at, b.updated_at, b.publish_time)) || '学校通知';
          return '<li class="ed-item"><span class="toc-num">' + fmtRomanIndex(i) + '</span>' +
            '<div class="txt"><b>' + esc(t) + '</b><span>' + esc(sub) + '</span></div></li>';
        }).join('') + '</ul>'
      : '<div class="empty">暂无学校公告</div>';
    return '<div class="sec">' + head + msgBody + '</div>' +
      '<div class="sec ed-item"><div class="sec-head"><h3>BULLETINS</h3><span class="sec-cn">学校公告</span></div>' + bulBody + '</div>';
  }

  /* ---------- 0.13.0 全局搜索与课程码加课 ---------- */
  function openGlobalSearch() {
    var m = $('#modal');
    m.querySelector('h3').textContent = '全局搜索';
    m.querySelector('.sheet-actions').innerHTML =
      '<div class="search-wrap" style="margin-bottom:10px">' + SEARCH_SVG +
      '<input class="search-input" id="globalSearchInput" placeholder="搜索课程、作业、待办或随记…" autocomplete="off"></div>' +
      '<div id="globalSearchResults"><div class="empty">输入关键词即时检索全部课程与学习资料</div></div>' +
      '<div class="row-btns"><button class="btn btn-ghost" data-act="cancel">关闭</button></div>';
    m._onSave = null;
    showModal();
    var inp = document.getElementById('globalSearchInput');
    if (inp) {
      setTimeout(function () { try { inp.focus(); } catch (e) { } }, 180);
      inp.oninput = function () {
        var q = String(inp.value || '').trim().toLowerCase();
        var box = document.getElementById('globalSearchResults');
        if (!box) return;
        if (!q) { box.innerHTML = '<div class="empty">输入关键词即时检索全部课程与学习资料</div>'; return; }
        var hits = [];
        ((REMOTE.courses || []).concat(db.courses || [])).forEach(function (c) {
          if ((String(c.name || '') + ' ' + String(c.code || '') + ' ' + String(c.instructor || '')).toLowerCase().indexOf(q) > -1) {
            hits.push('<li class="ed-item" data-act="search-open-course" data-id="' + esc(c.id) + '"><span class="toc-num">课</span><div class="txt"><b>' + esc(c.name) + '</b><span>' + esc(c.instructor || c.code || '课程') + '</span></div></li>');
          }
        });
        workItems().forEach(function (w) {
          if ((String(w.title || '') + ' ' + String(w.course || '')).toLowerCase().indexOf(q) > -1) {
            hits.push('<li class="ed-item" data-act="search-go" data-target="assignments"><span class="toc-num">作</span><div class="txt"><b>' + esc(w.title) + '</b><span>' + esc(w.course || (w.done ? '已完成' : '待完成')) + '</span></div></li>');
          }
        });
        (db.notes || []).forEach(function (n) {
          if ((String(n.title || '') + ' ' + String(n.body || '')).toLowerCase().indexOf(q) > -1) {
            hits.push('<li class="ed-item" data-act="search-go" data-target="notes"><span class="toc-num">记</span><div class="txt"><b>' + esc(n.title) + '</b><span>' + esc(String(n.body || '').slice(0, 48)) + '</span></div></li>');
          }
        });
        box.innerHTML = hits.length ? '<ul class="todos">' + hits.slice(0, 12).join('') + '</ul>' : '<div class="empty">未找到匹配内容</div>';
      };
    }
  }
  function openJoinCourseModal() {
    openForm('课程码加入课程', [{ label: '输入老师提供的课程邀请码', name: 'code' }], {}, function (v) {
      var code = String(v.code || '').trim();
      if (!code) { toast('请输入课程码'); return false; }
      if (!nativeProvider || !nativeProvider.joinCourseByAccessCode) { toast('请先登录畅课账号'); return false; }
      toast('正在加入课程…');
      nativeProvider.joinCourseByAccessCode(code).then(function () {
        toast('已成功加入课程');
        loadRemote();
      }).catch(function (e) {
        toast('加入失败：' + errText(e));
      });
    });
  }

  /* ---------- 0.12.0 二维码签到页（解析 URL / JSON / 裸凭据 + 相册识码 + 多字段提交） ---------- */
  var QR = { id: null, raw: '', parsed: null, status: null, busy: false };

  function parseQrPayload(raw) {
    var text = String(raw == null ? '' : raw).trim();
    var out = { id: null, token: text, raw: text };
    if (!text) return out;
    if (text.charAt(0) === '{') {
      try {
        var o = JSON.parse(text);
        out.id = pick(o.rollcall_id, o.rollcallId, o.id, o.rollcall);
        out.token = pick(o.code, o.qr_code, o.qrCode, o.token, o.content) || text;
        return out;
      } catch (e) { }
    }
    var m = text.match(/rollcall[s]?\/(\d+)/i);
    if (m) out.id = m[1];
    var qs = text.indexOf('?') >= 0 ? text.slice(text.indexOf('?') + 1) : '';
    qs.split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      if (i < 0) return;
      var k = kv.slice(0, i), v = kv.slice(i + 1);
      try { v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { }
      if (/^(code|qr_code|qrCode|token|sign|signature)$/i.test(k)) out.token = v;
    });
    if (!out.id && /^\d{3,}$/.test(text)) out.id = text;
    return out;
  }

  function readQrInput() {
    var el = document.getElementById('qrRaw');
    return el ? String(el.value || '') : QR.raw;
  }

  function pageQr() {
    var p = QR.parsed;
    var idText = p && p.id ? p.id : (QR.id ? QR.id + '（当前签到）' : '未识别');
    var tokenText = p && p.token ? String(p.token).slice(0, 96) : '—';
    return '<div class="sec ed-item"><div class="sec-head"><h3>QR ROLLCALL</h3><span class="sec-cn">扫码签到</span>' +
      '<button class="more btn-link" data-act="qr-back">← 返回</button></div>' +
      '<div class="panel">' +
        '<span class="src" style="display:inline-block;margin-bottom:10px">QR VERIFICATION</span>' +
        '<label class="field"><span>二维码内容（链接 / JSON / 凭据）</span>' +
          '<textarea id="qrRaw" rows="4" placeholder="粘贴二维码内容，或点击下方从相册识别">' + esc(QR.raw || '') + '</textarea></label>' +
        '<div class="chips">' +
          '<button class="chip" data-act="qr-file">从相册识别</button>' +
          '<button class="chip" data-act="qr-parse">解析</button>' +
          '<button class="chip" data-act="qr-submit"' + (QR.busy ? ' disabled' : '') + '>' + (QR.busy ? '提交中…' : '提交签到') + '</button>' +
        '</div>' +
        '<p class="note-line">签到 ID：<b>' + esc(idText) + '</b><br>凭据：<code>' + esc(tokenText) + '</code></p>' +
        (QR.status ? '<p class="note-line" style="color:var(--brand-ink);font-weight:600">' + esc(QR.status) + '</p>' : '') +
      '</div></div>';
  }

  async function submitQr() {
    if (!nativeProvider) { QR.status = '原生连接不可用'; render(); return; }
    QR.raw = readQrInput();
    var p = parseQrPayload(QR.raw);
    QR.parsed = p;
    var id = p.id || QR.id;
    if (!id) { QR.status = '没有识别到签到 ID，请检查二维码内容'; render(); return; }
    if (!p.token) { QR.status = '二维码内容为空'; render(); return; }
    QR.busy = true; QR.status = '提交中…'; render();
    try {
      var res = await nativeProvider.answerQrRollcall(id, p.token);
      var field = (res && (res.field || res.endpoint)) || 'code';
      QR.status = '提交成功（生效字段：' + field + '）';
      toast('签到成功');
      loadRollcalls(true);
    } catch (e) {
      QR.status = '提交失败：' + errText(e && (e.code || e.message));
    } finally {
      QR.busy = false;
      render();
    }
  }

  function pickQrImage() {
    var inp = document.getElementById('qrFile');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'qrFile'; inp.style.display = 'none';
      inp.addEventListener('change', onQrFile); document.body.appendChild(inp);
    }
    inp.value = ''; inp.click();
  }

  async function onQrFile(e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      if (!('BarcodeDetector' in window)) throw new Error('当前 WebView 不支持本地识码，请直接粘贴二维码内容');
      var bmp = await createImageBitmap(file);
      var det = new window.BarcodeDetector({ formats: ['qr_code'] });
      var codes = await det.detect(bmp);
      if (!codes || !codes.length) throw new Error('图片里没有识别到二维码');
      QR.raw = codes[0].rawValue || '';
      QR.parsed = parseQrPayload(QR.raw);
      QR.status = '已从图片识别，确认无误后点提交';
    } catch (err) {
      QR.status = '识别失败：' + ((err && err.message) || err);
    }
    render();
  }

  /* ---------- 0.12.0 作业 = 待办合并视图 + 倒计时 ---------- */
  function workItems() {
    var items = [];
    if (AUTH.state === 'authenticated' && REMOTE.todos) {
      REMOTE.todos.forEach(function (t) {
        items.push({
          key: 'r:' + t.id, id: t.id, source: 'remote', type: t.type || '',
          title: t.title, course: t.courseName || '', dueAt: t.dueAt, done: !!t.done
        });
      });
    }
    (db.assignments || []).forEach(function (a) {
      var c = (db.courses || []).filter(function (x) { return x.id === a.courseId; })[0];
      items.push({
        key: 'a:' + a.id, id: a.id, source: 'local', type: 'homework',
        title: a.title, course: c ? c.name : '', dueAt: a.dueAt, done: a.status === 'done'
      });
    });
    (db.todos || []).forEach(function (t) {
      items.push({
        key: 't:' + t.id, id: t.id, source: 'local', type: 'todo',
        title: t.title, course: '', dueAt: null, done: !!t.done
      });
    });
    return items.sort(function (x, y) {
      if (x.done !== y.done) return x.done ? 1 : -1;
      var ax = x.dueAt || '9999', ay = y.dueAt || '9999';
      return ax < ay ? -1 : ax > ay ? 1 : 0;
    });
  }

  function dueText(item) {
    if (!item.dueAt) return '';
    var d = new Date(item.dueAt);
    if (isNaN(d)) return '截止 ' + item.dueAt;
    var left = d.getTime() - Date.now();
    var text = '截止 ' + fmt(item.dueAt);
    if (item.done) return text;
    if (left < 0) return text + ' · 已过期';
    var days = Math.floor(left / 86400000);
    return text + (days >= 1 ? ' · 还有 ' + days + ' 天' : ' · 今天截止');
  }

  /* ---------- Editorial Inline Margin Composer ---------- */
  function quickComposer(placeholder, kind) {
    var label = kind === 'notes' ? '归档' : '记入';
    return '<div class="ed-composer ed-item">' +
      '<span class="ed-composer-glyph" aria-hidden="true">§</span>' +
      '<input id="quickComposeInput" data-kind="' + kind + '" placeholder="' + esc(placeholder) + '">' +
      '<button class="ed-post-btn" data-act="quick-post" data-kind="' + kind + '">' + label + '</button>' +
    '</div>';
  }

  /* ---------- Editorial Magazine Home Page ---------- */
  function pageHome() {
    var localCourses = db.courses.slice(0, 6);
    var remoteCourses = (AUTH.state === 'authenticated' && REMOTE.courses) ? REMOTE.courses : [];
    var displayCourses = localCourses.length ? localCourses : remoteCourses.slice(0, 6);
    var totalCourseCount = remoteCourses.length || db.courses.length;
    var allWork = workItems();
    var openWork = allWork.filter(function (w) { return !w.done; });
    var soon = openWork.slice(0, 5);
    var tt = readTimetable();
    var ttWeek = tt ? (TT.week || liveCurrentWeek(tt)) : 1;
    var rcCount = (REMOTE.rollcalls || []).length;

    var tabs =
      '<div class="ed-subtabs ed-item">' +
        '<button class="ed-subtab" data-hometab="all" aria-pressed="' + (homeTab === 'all') + '">I · 目录总览</button>' +
        '<button class="ed-subtab" data-hometab="courses" aria-pressed="' + (homeTab === 'courses') + '">II · 课程典藏</button>' +
        '<button class="ed-subtab" data-hometab="tasks" aria-pressed="' + (homeTab === 'tasks') + '">III · 临近截止</button>' +
        '<div class="ed-subtab-bar"></div>' +
      '</div>';

    var bento =
      '<div class="bento-spread ed-item">' +
        '<div class="bento-obsidian" data-go="assignments">' +
          '<div class="bento-kicker">✦ EDITORIAL NOTE · ' + esc(todayLabel()) + '</div>' +
          '<h2>秩序与灵感 · 第 ' + ttWeek + ' 教学周</h2>' +
          '<p>' + totalCourseCount + ' 门课程 · ' + openWork.length + ' 项待办作业 · ' + rcCount + ' 项签到 · ' + db.notes.length + ' 篇手稿</p>' +
        '</div>' +
        '<div class="bento-archive glass-shard" data-go="courses">' +
          '<div class="bento-kicker">◈ ARCHIVE</div>' +
          '<b class="bento-big-num">' + totalCourseCount + '</b>' +
          '<span>已收录课程档案 ↗</span>' +
        '</div>' +
      '</div>';

    var collage =
      '<div class="symbol-collage ed-item">' +
        '<button class="sym-tile is-anchor" data-go="courses"><span class="sym-top">✦ ' + totalCourseCount + '</span><span class="sym-lbl">课程</span></button>' +
        '<button class="sym-tile" data-go="timetable"><span class="sym-top">◈ W' + ttWeek + '</span><span class="sym-lbl">星图</span></button>' +
        '<button class="sym-tile" data-go="assignments"><span class="sym-top">✠ ' + (openWork.length < 10 ? '0' + openWork.length : openWork.length) + '</span><span class="sym-lbl">作业</span></button>' +
        '<button class="sym-tile" data-go="notes"><span class="sym-top">❦ ' + (db.notes.length < 10 ? '0' + db.notes.length : db.notes.length) + '</span><span class="sym-lbl">随记</span></button>' +
      '</div>';

    var soonBlock =
      '<div class="sec"><div class="sec-head"><h3>DEADLINES</h3><span class="sec-cn">临近截止</span><a class="more" data-go="assignments">全部 ↗</a></div>' +
        (soon.length ? '<ul class="todos">' + soon.map(function (a, i) {
          var meta = [a.course, dueText(a) || '无截止时间'].filter(Boolean).join(' · ');
          var overdue = a.dueAt && !a.done && new Date(a.dueAt).getTime() < Date.now();
          var rightBtn = a.source === 'remote'
            ? '<button class="mini" data-act="submit-homework" data-id="' + esc(a.id) + '" data-title="' + esc(a.title) + '">提交</button>'
            : '<span class="due ' + (overdue ? '' : 'later') + '">' + (overdue ? '已过期' : '待提交') + '</span>';
          return '<li class="ed-item">' +
            '<span class="toc-num">' + fmtRomanIndex(i) + '</span>' +
            '<div class="txt"><b>' + esc(a.title) + '</b><span>' + esc(meta) + '</span></div>' +
            rightBtn +
          '</li>';
        }).join('') + '</ul>' : '<div class="empty">本期目录暂无待提交作业</div>') +
      '</div>';

    var recentBlock =
      '<div class="sec ed-item"><div class="sec-head"><h3>RECENT</h3><span class="sec-cn">最近课程</span><a class="more" data-go="courses">全部 ↗</a></div>' +
        '<div class="rail">' + (displayCourses.length ? displayCourses.map(function (c, i) {
          return '<article class="card" data-course="' + esc(c.id) + '">' +
            '<div class="card-body"><span class="card-code"><span>N° ' + fmtRomanIndex(i) + '</span><span>' + esc(c.code || 'COURSE') + '</span></span>' +
            '<h4>' + esc(c.name) + '</h4>' +
            '<p>' + esc(c.instructor || '未填教师') + ' · ' + badge(c.source) + '</p></div></article>';
        }).join('') : '<div class="empty" style="width:100%">暂无收录课程</div>') + '</div>' +
      '</div>';

    var todayInfo = getTodayClasses();
    var nextClassText = todayInfo.list.length ? (todayInfo.list[0].name + ' · 第' + todayInfo.list[0].start + '节') : (tt ? '今日无课 · 第 ' + ttWeek + ' 周' : '点击导入教务课表');
    var rcText = rcCount ? (rcCount + ' 项签到进行中') : (AUTH.state === 'authenticated' ? '暂无进行中签到' : '登录后自动监测');
    var workText = openWork.length ? (openWork.length + ' 项待完成') : '全部已完成';
    var notifCount = (NOTIF.messages || []).length + (NOTIF.bulletins || []).length;
    var notifText = notifCount ? (notifCount + ' 条通知与公告') : '查看课程与学校公告';

    var arrowDiag = '<svg class="sw-arrow diag" style="width:14px;height:14px" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square"><path d="M5 15L15 5M7 5h8v8"/></svg>';
    var arrowRight = '<svg class="sw-arrow" style="width:14px;height:14px" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square"><path d="M3 10h14M11 4l6 6-6 6"/></svg>';

    var launchpad =
      '<div class="launchpad-grid ed-item">' +
        '<button class="launch-card" data-go="timetable"><div class="launch-top"><span>第 ' + ttWeek + ' 周</span>' + arrowDiag + '</div><div class="launch-title">课表</div><div class="launch-sub">' + esc(nextClassText) + '</div></button>' +
        '<button class="launch-card' + (rcCount ? ' is-live' : '') + '" data-act="home-rollcall"><div class="launch-top"><span>' + (rcCount ? '进行中' : '数字 / 扫码 / 雷达') + '</span>' + arrowRight + '</div><div class="launch-title">签到</div><div class="launch-sub">' + esc(rcText) + '</div></button>' +
        '<button class="launch-card" data-go="assignments"><div class="launch-top"><span>' + openWork.length + ' 项待交</span>' + arrowRight + '</div><div class="launch-title">作业</div><div class="launch-sub">' + esc(workText) + '</div></button>' +
        '<button class="launch-card" data-go="resources"><div class="launch-top"><span>云盘与课件</span>' + arrowDiag + '</div><div class="launch-title">资源库</div><div class="launch-sub">上传附件与下载课件</div></button>' +
      '</div>';

    if (homeTab === 'courses') return tabs + remoteCoursesBlock() + recentBlock;
    if (homeTab === 'tasks') return tabs + rollcallBlock() + soonBlock;
    return tabs + launchpad + rollcallBlock() + todayTimetableBlock() + soonBlock + remoteCoursesBlock(6) + recentBlock + quickComposer('记一条待办…', 'todos');
  }

  function formRow(label, name, value, type) {
    return '<label class="field"><span>' + label + '</span><input name="' + name + '" type="' + (type || 'text') + '" value="' + esc(value || '') + '"></label>';
  }

  function pageCourses() {
    return '' +
      remoteCoursesBlock() +
      '<div class="sec"><div class="sec-head"><h3>COURSES</h3><span class="sec-cn">本地课程</span>' +
      (nativeProvider && AUTH.state === 'authenticated' ? '<button class="more btn-link" data-act="join-course">课程码加课</button>' : '') +
      '<button class="more btn-link" data-go="timetable">课程表</button>' +
      '<button class="more btn-link" data-act="new-course">+ 新建</button></div>' +
      '<div class="search-wrap ed-item">' + SEARCH_SVG + '<input class="search-input" id="courseSearch" placeholder="检索课程名称或编号"></div>' +
      '<div id="courseList">' + courseList() + '</div></div>';
  }
  function courseList(q) {
    q = (q || '').toLowerCase();
    var rows = db.courses.filter(function (c) {
      return !q || (c.name + ' ' + (c.code || '')).toLowerCase().indexOf(q) > -1;
    });
    if (!rows.length) return '<div class="empty">暂无本地课程，点击「+ 新建」收录</div>';
    return '<ul class="todos">' + rows.map(function (c, i) {
      return '<li class="ed-item"><span class="toc-num">' + fmtRomanIndex(i) + '</span>' +
        '<div class="txt"><b>' + esc(c.name) + '</b>' +
        '<span>' + esc([c.code, c.term, c.instructor].filter(Boolean).join(' · ') || '本地课程') + '</span>' +
        '<div class="post-actions">' +
          '<button class="post-act" data-act="edit-course" data-id="' + esc(c.id) + '">编辑</button>' +
          '<button class="post-act danger" data-act="del" data-kind="courses" data-id="' + esc(c.id) + '">删除</button>' +
        '</div></div><button class="mini" data-act="open-course" data-id="' + esc(c.id) + '">进入</button></li>';
    }).join('') + '</ul>';
  }

  function pageAssignments() {
    var items = workItems();
    var open = items.filter(function (i) { return !i.done; }).length;
    var done = items.length - open;
    return '<div class="ed-subtabs ed-item">' +
        '<button class="ed-subtab" data-go="assignments" aria-pressed="true">I · 作业清单</button>' +
        '<button class="ed-subtab" data-go="todos" aria-pressed="false">II · 待办目录</button>' +
        '<div class="ed-subtab-bar"></div>' +
      '</div>' +
      '<div class="sec"><div class="sec-head"><h3>ASSIGNMENTS</h3><span class="sec-cn">作业</span>' +
      '<button class="more btn-link" data-act="native-todo-refresh">刷新</button>' +
      '<button class="more btn-link" data-act="new-assignment">+ 新建</button></div>' +
      '<p class="note-line">服务器作业与本地作业/待办合并排序 · ' + open + ' 项未完成 · ' + done + ' 项已完成</p>' +
      '<div class="chips ed-item">' + [['todo', '未完成'], ['done', '已完成'], ['all', '全部']].map(function (f) {
        return '<button class="chip" data-filter="' + f[0] + '"' + (ASG_FILTER === f[0] ? ' aria-pressed="true" aria-current="true"' : '') + '>' + f[1] + '</button>';
      }).join('') + '</div>' +
      '<div id="asgList">' + asgList(ASG_FILTER) + '</div></div>';
  }
  function asgList(filter) {
    var items = workItems();
    if (filter === 'todo') items = items.filter(function (i) { return !i.done; });
    else if (filter === 'done') items = items.filter(function (i) { return i.done; });
    if (!items.length) return '<div class="empty">当前筛选下没有作业</div>';
    return '<ul class="todos">' + items.map(function (i, idx) {
      var meta = [i.course, dueText(i)].filter(Boolean).join(' · ');
      var overdue = i.dueAt && !i.done && new Date(i.dueAt).getTime() < Date.now();
      var leftMark = i.source === 'remote'
        ? '<span class="toc-num">' + fmtRomanIndex(idx) + '</span>'
        : '<button class="check" data-act="' + (i.type === 'todo' ? 'toggle-todo' : 'toggle-asg') + '" data-id="' + esc(i.id) + '" data-checked="' + i.done + '" aria-label="切换状态">' + CHECK_SVG + '</button>';
      var rightAct = i.source === 'remote'
        ? '<button class="mini" data-act="submit-homework" data-id="' + esc(i.id) + '" data-title="' + esc(i.title) + '">提交</button>'
        : (overdue ? '<span class="due">已过期</span>' : '');
      var localBtns = i.source === 'local'
        ? '<div class="post-actions">' +
            '<button class="post-act" data-act="' + (i.type === 'todo' ? 'edit-todo' : 'edit-asg') + '" data-id="' + esc(i.id) + '">编辑</button>' +
            '<button class="post-act danger" data-act="del" data-kind="' + (i.type === 'todo' ? 'todos' : 'assignments') + '" data-id="' + esc(i.id) + '">删除</button>' +
          '</div>'
        : '';
      return '<li class="ed-item ' + (i.done ? 'is-done' : '') + '">' + leftMark +
        '<div class="txt"><b>' + esc(i.title) + '</b>' +
        (meta ? '<span style="' + (overdue ? 'color:var(--danger)' : '') + '">' + esc(meta) + '</span>' : '') +
        localBtns + '</div>' + rightAct + '</li>';
    }).join('') + '</ul>';
  }

  function pageTodos() {
    var rows = db.todos;
    return '<div class="ed-subtabs ed-item">' +
        '<button class="ed-subtab" data-go="assignments" aria-pressed="false">I · 作业清单</button>' +
        '<button class="ed-subtab" data-go="todos" aria-pressed="true">II · 待办目录</button>' +
        '<div class="ed-subtab-bar"></div>' +
      '</div>' +
      quickComposer('输入一条新待办...', 'todos') +
      remoteTodosBlock() +
      '<div class="sec"><div class="sec-head"><h3>AGENDA</h3><span class="sec-cn">本地待办</span><button class="more btn-link" data-act="new-todo">+ 新建</button></div>' +
      (rows.length ? '<ul class="todos">' + rows.map(function (t, i) {
        var done = !!t.done;
        return '<li class="ed-item ' + (done ? 'is-done' : '') + '">' +
          '<button class="check" data-act="toggle-todo" data-id="' + esc(t.id) + '" data-checked="' + done + '" aria-label="完成">' + CHECK_SVG + '</button>' +
          '<span class="toc-num">' + fmtRomanIndex(i) + '</span>' +
          '<div class="txt"><b>' + esc(t.title) + '</b>' +
          '<span>' + (t.priority === 'high' ? '✦ 高优先级' : '普通条目') + '</span>' +
          '<div class="post-actions">' +
            '<button class="post-act" data-act="edit-todo" data-id="' + esc(t.id) + '">编辑</button>' +
            '<button class="post-act danger" data-act="del" data-kind="todos" data-id="' + esc(t.id) + '">删除</button>' +
          '</div></div></li>';
      }).join('') + '</ul>' : '<div class="empty">目录清爽，暂无待办</div>') + '</div>';
  }

  function pageNotes() {
    return quickComposer('写下一段课堂手稿或批注...', 'notes') +
      '<div class="sec"><div class="sec-head"><h3>MARGINALIA</h3><span class="sec-cn">随记手稿</span><button class="more btn-link" data-act="new-note">+ 新建</button></div>' +
      '<div class="search-wrap ed-item">' + SEARCH_SVG + '<input class="search-input" id="noteSearch" placeholder="检索手稿标题或正文"></div>' +
      '<div id="noteList">' + noteList('') + '</div></div>';
  }
  function noteList(q) {
    q = (q || '').toLowerCase();
    var rows = db.notes.filter(function (n) { return !q || ((n.title || '') + n.body).toLowerCase().indexOf(q) > -1; });
    if (!rows.length) return '<div class="empty">尚未收录随记手稿</div>';
    return rows.map(function (n) {
      var cn = (db.courses.find(function (c) { return c.id === n.courseId; }) || {}).name;
      return '<div class="note ed-item"><div class="note-head"><b>' + esc(n.title || '无题手稿') + '</b>' +
        '<span class="row-actions"><button class="mini" data-act="edit-note" data-id="' + esc(n.id) + '">编辑</button>' +
        '<button class="mini danger" data-act="del" data-kind="notes" data-id="' + esc(n.id) + '">删除</button></span></div>' +
        '<p>' + esc(n.body) + '</p>' + (cn ? '<span class="meta-line">❦ 关联：' + esc(cn) + '</span>' : '') + '</div>';
    }).join('');
  }

  function pageSettings() {
    var st = db.settings;
    var curDim = String(st.wallDim != null ? st.wallDim : (st.wallpaper === 'custom' ? 0.5 : 0.72));
    return backendPanel() + '<div class="sec ed-item"><div class="sec-head"><h3>EDITION</h3><span class="sec-cn">画廊与材质</span></div>' +
      '<div class="panel">' +
        '<div class="field-row"><span>画廊版式</span><div class="chips">' +
          ['system', 'light', 'dark'].map(function (v) {
            return '<button class="chip" data-theme="' + v + '"' + (st.theme === v ? ' aria-pressed="true"' : '') + '>' + ({ system: '跟随系统', light: '日光典藏', dark: '暗夜明暗' })[v] + '</button>';
          }).join('') + '</div></div>' +
        '<div class="field-row"><span>纸面底色</span><div class="chips">' +
          ['aurora', 'none', 'mono', 'ocean', 'forest', 'sunset'].map(function (v) {
            return '<button class="chip" data-wall="' + v + '"' + ((st.wallpaper || 'aurora') === v ? ' aria-pressed="true"' : '') + '>' + ({ aurora: '石灰华', none: '纯净', mono: '素纸', ocean: '雾蓝', forest: '苔绿', sunset: '绛红' })[v] + '</button>';
          }).join('') +
          '<button class="chip" data-act="pick-wallpaper"' + (st.wallpaper === 'custom' ? ' aria-pressed="true"' : '') + '>自定义封面</button>' +
          (st.wallpaper === 'custom' ? '<button class="chip danger" data-act="clear-wallpaper">恢复雕塑</button>' : '') +
        '</div></div>' +
        '<div class="field-row"><span>底图强度</span><div class="chips">' +
          [['0.18', '淡'], ['0.32', '中'], ['0.5', '浓'], ['0.72', '原图']].map(function (p) {
            return '<button class="chip" data-wall-dim="' + p[0] + '"' + (curDim === p[0] ? ' aria-pressed="true"' : '') + '>' + p[1] + '</button>';
          }).join('') + '</div></div>' +
        '<div class="field-row"><span>莫奈取色</span><div class="chips">' +
          '<button class="chip" data-act="toggle-monet" aria-pressed="' + (st.monet !== false) + '">' +
            (st.monet !== false ? '跟随封面' : '古铜金') + '</button>' +
          '<button class="chip" data-act="recapture-monet">重新取色</button>' +
          '<span class="monet-swatch" title="强调色预览"></span>' +
        '</div></div>' +
        '<div class="field-row"><span>毛玻璃</span><div class="chips">' +
          ['strong', 'medium', 'weak'].map(function (v) {
            return '<button class="chip" data-blur="' + v + '"' + (st.blur === v ? ' aria-pressed="true"' : '') + '>' + ({ strong: '强雾化', medium: '中雾化', weak: '轻薄' })[v] + '</button>';
          }).join('') + '</div></div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="field-row"><span>档案数据</span><div class="chips">' +
          '<button class="chip" data-act="export">导出 JSON</button>' +
          '<button class="chip" data-act="import">导入 JSON</button>' +
          '<button class="chip danger" data-act="wipe">清空数据</button>' +
        '</div></div>' +
        '<p class="note-line">GlassClass 0.15.0 · ' + (AUTH.state === 'authenticated' ? '课程平台已登录' : '本地数据模式（local-demo）') + ' · 本地档案始终可用</p>' +
      '</div>' +
      (nativeProvider ? '<div class="panel">' +
        '<div class="field-row"><span>安全探针</span><div class="chips">' +
          '<button class="chip" data-act="security-probe">只读检查签到码</button>' +
        '</div></div>' +
        '<p class="note-line">仅 GET 签到列表；不提交签到；只显示字段名、类型、长度、掩码和 SHA-256。</p>' +
        '<pre id="securityResult" class="security-result" hidden></pre>' +
      '</div>' : '') +
      '</div>';
  }

  /* ---------- native backend state + 0.12.0 rollcall silent polling ---------- */
  var nativeBridge = window.TronclassNative || null;
  var nativeProvider = (GC.createNativeProvider && nativeBridge)
    ? GC.createNativeProvider({ native: nativeBridge }) : null;
  var AUTH = { state: 'unknown', busy: false, error: null };
  var REMOTE = {
    profile: null, semesters: [], semFilter: 'all',
    courses: null, error: null, loading: false, at: 0,
    todos: null, todosError: null, todosLoading: false,
    rollcalls: null, rollcallsError: null, rollcallsLoading: false
  };

  var RC_POLL_MS = 15000;
  var rcTimer = null;
  var codeCache = {};
  var codeTries = {};
  var codeNext = {};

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
      REMOTE_SUBMIT_FAILED: '作业提交失败', REMOTE_ROLLCALL_FAILED: '签到失败'
    };
    if (table[code]) return withDetail(table[code]);
    var m = /^REMOTE_HTTP_(\d{3})$/.exec(code);
    if (m) return 'HTTP ' + m[1];
    return withDetail(code.replace(/^REMOTE_/, ''));
  }

  function backendPanel() {
    if (!nativeProvider) {
      return '<div class="sec ed-item"><div class="panel"><p class="note-line" style="margin-top:0">原生连接不可用（浏览器预览），当前仅本地数据可用。</p></div></div>';
    }
    var profHtml = '';
    if (AUTH.state === 'authenticated' && REMOTE.profile) {
      var pf = REMOTE.profile.profile || REMOTE.profile.user || REMOTE.profile;
      var pname = pick(pf.name, pf.nickname, db.settings.ssoUser) || '已登录用户';
      var pno = pick(pf.user_no, pf.student_no, pf.username, db.settings.ssoUser) || '';
      var pdept = (pf.department && pf.department.name) || pf.org_name || pf.email || '';
      profHtml = '<div class="profile-card"><div><b>' + esc(pname) + '</b><span>' + esc([pno, pdept].filter(Boolean).join(' · ') || '畅课会话有效') + '</span></div><span class="src">已登录</span></div>';
    }
    return '<div class="sec ed-item"><div class="sec-head"><h3>TRONCLASS</h3><span class="sec-cn">畅课账号</span><span class="src">' + esc(authLabel()) + '</span></div>' +
      profHtml +
      '<div class="panel">' +
      '<label class="field"><span>畅课站点地址（不是教务系统）</span><input id="ssoUrl" type="url" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next" placeholder="https://tronclass.example.edu.cn" value="' + esc(db.settings.ssoUrl || '') + '"></label>' +
      '<label class="field"><span>账号</span><input id="ssoUser" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next" value="' + esc(db.settings.ssoUser || '') + '"></label>' +
      '<label class="field"><span>密码</span><input id="ssoPass" type="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="仅用于本次登录，不保存"></label>' +
      '<div class="row-btns">' +
        '<button class="btn btn-primary" data-act="native-login"' + (AUTH.busy ? ' disabled' : '') + '>' + (AUTH.busy ? '登录中...' : '登录畅课') + '</button>' +
        '<button class="btn btn-ghost" data-act="native-logout">退出登录</button>' +
      '</div>' +
      (AUTH.error ? '<p class="note-line" style="color:var(--danger)">错误：' + esc(errText(AUTH.error)) + '</p>' : '') +
      '<p class="note-line">密码不会写入本地存储；退出登录会清除原生会话。</p>' +
    '</div></div>';
  }

  function remoteCoursesBlock(limit) {
    var head = '<div class="sec-head"><h3>SERVER</h3><span class="sec-cn">课程平台课程</span>' +
      (AUTH.state === 'authenticated' ? '<span class="src">已登录</span>' : '') +
      '<button class="more btn-link" data-act="native-refresh">刷新</button></div>';
    if (!nativeProvider) return '<div class="sec ed-item">' + head + '<div class="empty">原生连接不可用，当前仅显示本地数据</div></div>';
    if (nativeProvider.available === false) return '<div class="sec ed-item">' + head + '<div class="inline-retry" role="alert">原生连接不可用（Bridge 缺少接口）</div></div>';
    var body;
    if (AUTH.state === 'authenticated') {
      if (REMOTE.loading) body = '<div class="empty">正在同步课程典藏...</div>';
      else if (REMOTE.error) body = '<div class="inline-retry" role="alert">连接失败：' + esc(errText(REMOTE.error)) + '<button data-act="native-refresh">重试</button></div>';
      else if (REMOTE.courses && REMOTE.courses.length === 0) body = '<div class="empty">服务器未返回课程</div>';
      else if (REMOTE.courses) {
        var terms = [];
        REMOTE.courses.forEach(function (x) { if (x.term && terms.indexOf(x.term) < 0) terms.push(x.term); });
        var filtered = (!limit && REMOTE.semFilter && REMOTE.semFilter !== 'all')
          ? REMOTE.courses.filter(function (x) { return x.term === REMOTE.semFilter; })
          : REMOTE.courses;
        var all = filtered, rows = (limit && all.length > limit) ? all.slice(0, limit) : all;
        var semBar = (!limit && terms.length > 1)
          ? '<div class="chips" style="margin-bottom:10px">' +
              '<button class="chip" data-act="sem-filter" data-sem="all" aria-pressed="' + (REMOTE.semFilter === 'all') + '">全部学期 (' + REMOTE.courses.length + ')</button>' +
              terms.map(function (tm) {
                return '<button class="chip" data-act="sem-filter" data-sem="' + esc(tm) + '" aria-pressed="' + (REMOTE.semFilter === tm) + '">' + esc(tm) + '</button>';
              }).join('') + '</div>'
          : '';
        body = semBar + '<ul class="todos">' + rows.map(function (x, i) {
          return '<li class="ed-item"><span class="toc-num">' + fmtRomanIndex(i) + '</span>' +
            '<div class="txt"><b>' + esc(x.name) + '</b>' +
            '<span>' + esc([x.code, x.term, x.instructor].filter(Boolean).join(' · ') || x.id) + '</span></div>' +
            '<span class="row-actions"><button class="mini" data-act="open-course" data-id="' + esc(x.id) + '">进入</button></span></li>';
        }).join('') + '</ul>';
        if (limit && all.length > limit) {
          body += '<p class="note-line">还有 ' + (all.length - limit) +
            ' 门课程，去<a data-go="courses" style="color:var(--brand-ink);font-weight:600;cursor:pointer">课程典藏</a>查看全部。</p>';
        }
      } else body = '<div class="inline-retry" role="alert">尚未加载课程<button data-act="native-refresh">加载</button></div>';
    } else if (AUTH.state === 'expired') body = '<div class="inline-retry" role="alert">会话已过期，请重新登录<button data-act="native-refresh">重试</button></div>';
    else if (AUTH.state === 'error') body = '<div class="inline-retry" role="alert">认证失败：' + esc(errText(AUTH.error)) + '</div>';
    else if (AUTH.state === 'unauthenticated' || AUTH.state === 'unconfigured') body = '<div class="empty">未登录：前往「刊务与暗房」填写学校入口并登录后显示课程</div>';
    else if (AUTH.state === 'unavailable') body = '<div class="inline-retry" role="alert">原生连接不可用，当前仅显示本地数据</div>';
    else body = '<div class="empty">正在检查登录状态...</div>';
    return '<div class="sec ed-item">' + head + body + '</div>';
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
    } catch (e) { AUTH.state = 'error'; AUTH.error = e || 'login_failed'; }
    finally { AUTH.busy = false; render(); }
  }

  async function loadRemote() {
    if (!nativeProvider || REMOTE.loading) return;
    REMOTE.loading = true; REMOTE.error = null; render();
    try {
      var res = await nativeProvider.getCourses();
      REMOTE.courses = (res && res.rows) || []; REMOTE.at = Date.now();
      if (AUTH.state === 'expired') AUTH.state = 'authenticated';
    } catch (e) {
      REMOTE.error = (e && (e.code || e.message)) || 'error'; REMOTE.courses = null;
      if (String(REMOTE.error).indexOf('UNAUTH') > -1) AUTH.state = 'expired';
    } finally { REMOTE.loading = false; render(); }
  }

  async function nativeLogout() {
    var failure = null; draftPass = '';
    stopRollcallPolling();
    codeCache = {}; codeTries = {}; codeNext = {};
    try { if (nativeProvider) await nativeProvider.logout(); }
    catch (e) { failure = (e && (e.code || e.message)) || 'logout_failed'; }
    AUTH.state = failure ? 'error' : 'unconfigured'; AUTH.error = failure;
    REMOTE.profile = null; REMOTE.semFilter = 'all';
    REMOTE.courses = null; REMOTE.error = null; REMOTE.at = 0;
    REMOTE.todos = null; REMOTE.todosError = null;
    REMOTE.rollcalls = null; REMOTE.rollcallsError = null;
    NOTIF.messages = []; NOTIF.bulletins = []; NOTIF.loaded = false;
    RES.mine = []; RES.shared = []; RES.parentId = 0; RES.stack = []; RES.loaded = false;
    HW_DRAFT.attachments = [];
    render();
    toast(failure ? '退出失败：' + errText(failure) : '已退出登录');
  }

  async function restoreAuth() {
    if (!nativeProvider) { AUTH.state = 'unavailable'; AUTH.error = null; render(); return; }
    var savedBase = normalizeEntry((db.settings && db.settings.ssoUrl) || '').base;
    if (!/^https?:\/\/[^\s/]+/i.test(savedBase)) { AUTH.state = 'unconfigured'; AUTH.error = null; render(); return; }
    AUTH.state = 'checking'; AUTH.error = null; render();
    try { await nativeProvider.setBaseUrl(savedBase); }
    catch (e) { AUTH.state = 'error'; AUTH.error = (e && (e.code || e.message)) || 'invalid_base_url'; render(); return; }
    var st;
    try { st = await nativeProvider.getAuthState(); }
    catch (e) { AUTH.state = 'error'; AUTH.error = (e && (e.code || e.message)) || 'auth_check_failed'; render(); return; }
    var state = st && st.state;
    if (state === 'unauthenticated' || state === 'unconfigured') { AUTH.state = 'unauthenticated'; AUTH.error = null; render(); return; }
    if (state !== 'authenticated') { AUTH.state = (state === 'unavailable') ? 'unavailable' : 'error'; AUTH.error = (st && st.error) || 'auth_check_failed'; render(); return; }
    try { REMOTE.profile = await nativeProvider.getProfile(); }
    catch (e) { AUTH.error = e && (e.code || e.message); AUTH.state = (e && e.code === 'REMOTE_UNAUTHENTICATED') ? 'unauthenticated' : 'error'; render(); return; }
    AUTH.state = 'authenticated'; AUTH.error = null; render();
    startRollcallPolling();
    await Promise.all([loadRemote(), loadRemoteTodos(), loadRollcalls()]);
    render();
  }

  function loadRemoteForPage() {
    if (!nativeProvider || AUTH.state !== 'authenticated') return;
    if ((page === 'todos' || page === 'assignments') && !REMOTE.todos && !REMOTE.todosLoading && !REMOTE.todosError) { loadRemoteTodos(); return; }
    if (page === 'courses' && REMOTE.courses === null && !REMOTE.error && !REMOTE.loading) loadRemote();
    if (page === 'notifications' && !NOTIF.loaded && !NOTIF.loading) loadNotifications();
    if (page === 'resources' && !RES.loaded && !RES.loading) loadResources();
  }

  async function loadRemoteTodos() {
    if (!nativeProvider || REMOTE.todosLoading) return;
    REMOTE.todosLoading = true; REMOTE.todosError = null; render();
    try {
      var res = await nativeProvider.getTodos();
      REMOTE.todos = (res && res.rows) || [];
      if (AUTH.state === 'expired') AUTH.state = 'authenticated';
    } catch (e) {
      REMOTE.todosError = (e && (e.code || e.message)) || 'error'; REMOTE.todos = null;
      if (String(REMOTE.todosError).indexOf('UNAUTH') > -1) AUTH.state = 'expired';
    } finally { REMOTE.todosLoading = false; render(); syncDesktopWidget(); }
  }

  /* ---------- 0.12.0 签到静默轮询 + 数字码兜底 ---------- */
  function rcSignature(rows) {
    try {
      return JSON.stringify((rows || []).map(function (r) {
        return [r.id, r.type, r.status, r.numberCode || '', r.endAt || ''];
      }));
    } catch (e) { return String(Date.now()); }
  }
  function startRollcallPolling() {
    if (rcTimer || !nativeProvider) return;
    rcTimer = setInterval(function () {
      if (document.hidden || AUTH.state !== 'authenticated') return;
      loadRollcalls(true);
    }, RC_POLL_MS);
  }
  function stopRollcallPolling() {
    if (rcTimer) { clearInterval(rcTimer); rcTimer = null; }
  }
  function hydrateCodes() {
    if (!nativeProvider || !nativeProvider.getNumberCode) return;
    var now = Date.now();
    (REMOTE.rollcalls || []).forEach(function (r) {
      if (String(r.type || '').indexOf('number') < 0) return;
      if (r.numberCode || codeCache[r.id]) return;
      if ((codeTries[r.id] || 0) >= 12) return;
      if (codeNext[r.id] && now < codeNext[r.id]) return;
      codeNext[r.id] = now + 60000;
      codeTries[r.id] = (codeTries[r.id] || 0) + 1;
      nativeProvider.getNumberCode(r.id).then(function (res) {
        var code = res && (res.code || res.numberCode);
        if (code) { codeCache[r.id] = String(code); render(); }
      }).catch(function () { });
    });
  }

  async function loadRollcalls(silent) {
    if (!nativeProvider || REMOTE.rollcallsLoading) return;
    var before = rcSignature(REMOTE.rollcalls);
    if (!silent) { REMOTE.rollcallsLoading = true; REMOTE.rollcallsError = null; render(); }
    var failed = null;
    try {
      var res = await nativeProvider.getRollcalls();
      REMOTE.rollcalls = (res && res.rows) || [];
      REMOTE.rollcallsError = null;
      if (AUTH.state === 'expired') AUTH.state = 'authenticated';
    } catch (e) {
      failed = (e && (e.code || e.message)) || 'error';
      REMOTE.rollcallsError = failed; REMOTE.rollcalls = null;
      if (String(failed).indexOf('UNAUTH') > -1) { AUTH.state = 'expired'; stopRollcallPolling(); }
    } finally {
      REMOTE.rollcallsLoading = false;
      if (!silent || failed || rcSignature(REMOTE.rollcalls) !== before) render();
    }
    if (!failed) hydrateCodes();
  }

  function rollcallBlock() {
    if (!nativeProvider || AUTH.state !== 'authenticated') return '';
    var head = '<div class="sec-head"><h3>ROLLCALL</h3><span class="sec-cn">课堂签到</span>' +
      '<button class="more btn-link" data-go="timetable">课程表</button>' +
      '<button class="more btn-link" data-act="rollcall-refresh">刷新</button></div>';
    var body;
    if (REMOTE.rollcallsLoading) body = '<div class="empty">正在检查签到...</div>';
    else if (REMOTE.rollcallsError) body = '<div class="inline-retry" role="alert">签到列表读取失败：' + esc(errText(REMOTE.rollcallsError)) + '</div>';
    else if (!REMOTE.rollcalls || !REMOTE.rollcalls.length) body = '<div class="empty">暂无进行中的签到</div>';
    else {
      body = '<ul class="todos">' + REMOTE.rollcalls.map(function (r, i) {
        var type = String(r.type || '').toLowerCase();
        var meta = esc([r.course, fmt(r.endAt) ? '截止 ' + fmt(r.endAt) : ''].filter(Boolean).join(' · '));
        if (type.indexOf('number') > -1) {
          var code = r.numberCode || codeCache[r.id] || '';
          var chip = code
            ? '<button class="code-chip" data-act="copy-code" data-code="' + esc(code) + '" title="点击复制">数字码 ' + esc(code) + '</button>'
            : '<span class="src">取码中…</span>';
          var field = code ? '' : '<input class="rc-code-input" id="rc-' + esc(r.id) + '" inputmode="numeric" maxlength="4" placeholder="4位码">';
          return '<li class="ed-item"><span class="toc-num">' + fmtRomanIndex(i) + '</span><div class="txt"><b>' + esc(r.title) + '</b><span>' + meta + '</span></div>' +
            '<div class="row-actions">' + chip + field + '<button class="mini" data-act="checkin-number" data-id="' + esc(r.id) + '">签到</button></div></li>';
        }
        if (type.indexOf('qr') > -1) {
          return '<li class="ed-item"><span class="toc-num">' + fmtRomanIndex(i) + '</span><div class="txt"><b>' + esc(r.title) + '</b><span>' + meta + '</span></div>' +
            '<button class="mini" data-act="qr-open" data-id="' + esc(r.id) + '">扫码</button></li>';
        }
        if (type.indexOf('radar') > -1) {
          return '<li class="ed-item"><span class="toc-num">' + fmtRomanIndex(i) + '</span><div class="txt"><b>' + esc(r.title) + '</b><span>' + meta + ' · 雷达定位签到</span></div>' +
            '<button class="mini" data-act="radar-open" data-id="' + esc(r.id) + '" data-title="' + esc(r.title) + '">定位签到</button></li>';
        }
        if (type.indexOf('self') > -1) {
          return '<li class="ed-item"><span class="toc-num">' + fmtRomanIndex(i) + '</span><div class="txt"><b>' + esc(r.title) + '</b><span>' + meta + '</span></div>' +
            '<button class="mini" data-act="checkin-self" data-id="' + esc(r.id) + '">签到</button></li>';
        }
        return '<li class="ed-item"><span class="toc-num">' + fmtRomanIndex(i) + '</span><div class="txt"><b>' + esc(r.title) + '</b><span>' + meta + '</span></div>' +
          '<button class="mini" data-act="radar-open" data-id="' + esc(r.id) + '" data-title="' + esc(r.title) + '">签到</button></li>';
      }).join('') + '</ul>';
    }
    return '<div class="sec ed-item">' + head + body + '</div>';
  }

  function remoteTodosBlock() {
    if (!nativeProvider) return '<div class="sec ed-item"><div class="sec-head"><h3>SERVER</h3><span class="sec-cn">课程平台待办</span></div><div class="empty">原生连接不可用，当前仅显示本地待办</div></div>';
    var head = '<div class="sec-head"><h3>SERVER</h3><span class="sec-cn">课程平台待办</span>' +
      (AUTH.state === 'authenticated' ? '<span class="src">已登录</span>' : '') +
      '<button class="more btn-link" data-act="native-todo-refresh">刷新</button></div>';
    var body;
    if (AUTH.state !== 'authenticated') {
      if (AUTH.state === 'expired') body = '<div class="inline-retry" role="alert">会话已过期，请重新登录<button data-act="native-todo-refresh">重试</button></div>';
      else if (AUTH.state === 'error') body = '<div class="inline-retry" role="alert">认证失败：' + esc(errText(AUTH.error)) + '</div>';
      else if (AUTH.state === 'unavailable' || nativeProvider.available === false) body = '<div class="inline-retry" role="alert">原生连接不可用（Bridge 缺少接口）</div>';
      else if (AUTH.state === 'unauthenticated' || AUTH.state === 'unconfigured') body = '<div class="empty">未登录：登录后显示课程平台待办</div>';
      else body = '<div class="empty">正在检查登录状态...</div>';
    } else if (REMOTE.todosLoading) body = '<div class="empty">正在加载待办...</div>';
    else if (REMOTE.todosError) body = '<div class="inline-retry" role="alert">连接失败：' + esc(errText(REMOTE.todosError)) + '<button data-act="native-todo-refresh">重试</button></div>';
    else if (REMOTE.todos && REMOTE.todos.length === 0) body = '<div class="empty">服务器暂无待办</div>';
    else if (REMOTE.todos) {
      body = '<ul class="todos">' + REMOTE.todos.map(function (t, i) {
        var meta = [t.courseName, fmt(t.dueAt) ? '截止 ' + fmt(t.dueAt) : ''].filter(Boolean).join(' · ');
        return '<li class="ed-item"><span class="toc-num">' + fmtRomanIndex(i) + '</span><div class="txt"><b>' + esc(t.title) + '</b><span>' + esc(meta || '无截止时间') + '</span></div>' +
          '<button class="mini" data-act="submit-homework" data-id="' + esc(t.id) + '" data-title="' + esc(t.title) + '">提交</button></li>';
      }).join('') + '</ul>';
    } else body = '<div class="inline-retry" role="alert">尚未加载待办<button data-act="native-todo-refresh">加载</button></div>';
    return '<div class="sec ed-item">' + head + body + '</div>';
  }

  /* ---------- Synchronize Cover Aperture, Spine, Folio Header & Drawer ---------- */
  function syncCoverAndChrome() {
    var dark = isDarkTheme();
    document.body.classList.toggle('is-dark', dark);

    var cover = document.getElementById('magCover');
    if (cover) cover.classList.toggle('is-compact', page !== 'home');

    var colophon = document.getElementById('coverColophon');
    if (colophon) colophon.textContent = 'GlassClass';
    var dateTag = document.getElementById('swissDateTag');
    if (dateTag) {
      var ttMeta = readTimetable();
      var wNum = ttMeta ? (TT.week || liveCurrentWeek(ttMeta)) : 1;
      dateTag.textContent = todayLabel() + ' · 第 ' + wNum + ' 周';
    }

    var meta = FOLIO_META[page] || FOLIO_META.home;
    var todayInfo = getTodayClasses();
    var activeRc = (REMOTE.rollcalls && REMOTE.rollcalls.length) ? REMOTE.rollcalls[0] : null;
    var openWorkList = workItems().filter(function (w) { return !w.done; });
    var urgentWork = openWorkList.length ? openWorkList[0] : null;
    var cfKicker = document.getElementById('cfKicker');
    var cfTitle = document.getElementById('cfTitle');
    var cfMeta = document.getElementById('cfMeta');
    var cfCta = document.getElementById('cfCtaText');
    var cfBox = document.getElementById('coverFeature');

    var nextExam = sortedExams().filter(function (ex) { var cd = examCountdown(ex); return cd && cd !== '已结束'; })[0] || null;
    if (cfKicker && cfTitle && cfMeta) {
      if (cfBox) cfBox.classList.remove('is-critical');
      if (activeRc) {
        if (cfBox) { cfBox.classList.add('is-critical'); cfBox.dataset.go = 'home'; }
        cfKicker.textContent = '正在签到';
        cfTitle.textContent = activeRc.title || activeRc.course || '课堂签到';
        cfMeta.textContent = [activeRc.course, fmt(activeRc.endAt) ? '截止 ' + fmt(activeRc.endAt) : '点击立即签到'].filter(Boolean).join(' · ');
        if (cfCta) cfCta.textContent = '去签到';
      } else if (nextExam && /^(今天|进行中|明天)|还有 [1-3] 天/.test(examCountdown(nextExam))) {
        if (cfBox) { cfBox.classList.add('is-critical'); cfBox.dataset.go = 'timetable'; }
        cfKicker.textContent = '临近考试 · ' + examCountdown(nextExam);
        cfTitle.textContent = nextExam.course;
        cfMeta.textContent = [nextExam.date, nextExam.time, nextExam.room, nextExam.seat ? ('座号 ' + nextExam.seat) : ''].filter(Boolean).join(' · ');
        if (cfCta) cfCta.textContent = '看考试日程';
      } else if (todayInfo.list.length) {
        var nextCls = todayInfo.list[0];
        cfKicker.textContent = '下一节课 · 第 ' + nextCls.start + ' 节';
        cfTitle.textContent = nextCls.name;
        cfMeta.textContent = [nextCls.room || '教室待定', nextCls.teacher].filter(Boolean).join(' · ');
        if (cfBox) cfBox.dataset.go = 'timetable';
        if (cfCta) cfCta.textContent = '看今日课表';
      } else if (urgentWork) {
        if (cfBox) {
          var isToday = urgentWork.dueAt && (new Date(urgentWork.dueAt).getTime() - Date.now() < 86400000);
          if (isToday) cfBox.classList.add('is-critical');
          cfBox.dataset.go = 'assignments';
        }
        cfKicker.textContent = '快截止的作业';
        cfTitle.textContent = urgentWork.title;
        cfMeta.textContent = [urgentWork.course, dueText(urgentWork) || '待提交'].filter(Boolean).join(' · ');
        if (cfCta) cfCta.textContent = '去提交';
      } else if (nativeProvider && AUTH.state !== 'authenticated') {
        cfKicker.textContent = '未登录';
        cfTitle.textContent = '登录学校畅课';
        cfMeta.textContent = '登录后自动同步课程、作业、成绩和签到';
        if (cfBox) cfBox.dataset.go = 'settings';
        if (cfCta) cfCta.textContent = '去登录';
      } else {
        cfKicker.textContent = '今天';
        cfTitle.textContent = '暂无待办事项';
        cfMeta.textContent = ((REMOTE.courses && REMOTE.courses.length) || db.courses.length) +
          ' 门课程 · ' + db.notes.length + ' 条随记';
        if (cfBox) cfBox.dataset.go = 'courses';
        if (cfCta) cfCta.textContent = '查看课程';
      }
    }

    var fe = document.getElementById('folioEn'); if (fe) fe.textContent = meta.en;
    var pt = document.getElementById('pageTitle'); if (pt) pt.textContent = meta.cn;
    var ftb = document.getElementById('folioThemeBtn'); if (ftb) ftb.textContent = dark ? '日光版' : '暗夜版';

    document.querySelectorAll('.tab, .spine-btn[data-go], .drawer-item').forEach(function (b) {
      var target = b.dataset.go;
      var active = target === page ||
        (target === 'courses' && page === 'course') ||
        (b.classList.contains('tab') && target === 'assignments' && page === 'todos');
      if (active) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });

    var uname = (db.settings && db.settings.ssoUser) ? db.settings.ssoUser : 'GlassClass';
    var ustatus = nativeProvider ? authLabel() : '本地模式';
    var du = document.getElementById('drawerUser'); if (du) du.textContent = uname;
    var ds = document.getElementById('drawerStatus'); if (ds) ds.textContent = ustatus;
    var dstats = document.getElementById('drawerStats');
    if (dstats) {
      dstats.innerHTML = '<span><b>' + ((REMOTE.courses && REMOTE.courses.length) || db.courses.length) + '</b> 课程</span>' +
        '<span><b>' + workItems().filter(function (w) { return !w.done; }).length + '</b> 作业</span>' +
        '<span><b>' + db.notes.length + '</b> 手稿</span>';
    }
  }

  function closeFab() { var f = document.getElementById('fabWrap'); if (f) f.dataset.fab = 'false'; }
  function openDrawer() {
    var d = document.getElementById('drawer'), s = document.getElementById('drawerScrim');
    if (d) d.dataset.open = 'true';
    if (s) s.dataset.open = 'true';
    setSheetDepth(1, false);
  }
  function closeDrawer() {
    var d = document.getElementById('drawer'), s = document.getElementById('drawerScrim');
    if (d) d.dataset.open = 'false';
    if (s) s.dataset.open = 'false';
    var m = document.getElementById('modal');
    if (!m || m.dataset.open !== 'true') setSheetDepth(0, false);
  }

  function navigate(target) {
    closeDrawer(); closeFab();
    if (target === page) { if (window.scrollTo) window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    var fromIdx = PAGE_ORDER.indexOf(page), toIdx = PAGE_ORDER.indexOf(target);
    var dir = (fromIdx >= 0 && toIdx >= 0 && toIdx < fromIdx) ? -1 : 1;
    prevPage = page; page = target;
    shouldCascade = true;
    triggerCoupledShift(dir, true);
    render();
    loadRemoteForPage();
    if (window.scrollTo) window.scrollTo(0, 0);
    scrollTarget = 0;
    updateScrollTarget();
  }

  /* ---------- 渲染 ---------- */
  var PAGES = {
    home: pageHome, courses: pageCourses, course: pageCourseDetail,
    assignments: pageAssignments, todos: pageTodos, resources: pageResources,
    notifications: pageNotifications, notes: pageNotes, settings: pageSettings,
    timetable: pageTimetable, qr: pageQr, radar: pageRadar
  };
  function render() {
    var el = $('#view');
    el.innerHTML = (PAGES[page] || pageHome)();
    if (storeError) el.insertAdjacentHTML('afterbegin',
      '<div class="inline-retry" role="alert">本地数据读取异常（' + esc(storeError) + '），已从空数据启动<button data-act="wipe">重置</button></div>');
    applySettings();
    syncCoverAndChrome();
    applyCascadeStagger(el);
    bindSearch();
    bindSettings();
    bindQuickComposer();
    if (window.requestAnimationFrame) window.requestAnimationFrame(positionGlidingIndicators);
    else positionGlidingIndicators();
  }

  function applySettings() {
    var st = db.settings;
    document.body.dataset.theme = st.theme;
    var wall = st.wallpaper || 'aurora';
    document.body.dataset.wall = wall;
    var wp = document.getElementById('wallpaper');
    var coverCustom = document.getElementById('coverCustom');
    var custom = wall === 'custom' ? wallpaperData() : '';
    document.body.classList.toggle('has-custom-wp', !!custom);
    if (wp) {
      if (wall === 'none') {
        wp.className = 'wallpaper wp-none';
        wp.style.backgroundImage = '';
        wp.style.opacity = '1';
      } else if (custom) {
        wp.className = 'wallpaper wp-custom';
        wp.style.backgroundImage = 'url("' + custom + '")';
        wp.style.opacity = String(st.wallDim != null ? st.wallDim : 0.5);
      } else {
        wp.className = 'wallpaper wp-' + (wall === 'custom' ? 'aurora' : wall);
        wp.style.backgroundImage = '';
        wp.style.opacity = String(st.wallDim != null ? st.wallDim : 1);
      }
    }
    if (coverCustom) coverCustom.style.backgroundImage = custom ? ('url("' + custom + '")') : '';
    document.body.dataset.blur = st.blur || 'strong';
    applyMonet(st);
    if (window.GlassClassHost && window.GlassClassHost.setLightBars) {
      try { window.GlassClassHost.setLightBars(!isDarkTheme()); } catch (e) { }
    }
    var mb = document.getElementById('modeBadge');
    if (mb) { mb.textContent = nativeProvider ? authLabel() : '本地模式'; mb.dataset.auth = AUTH.state; }
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, h = 0, s = 0;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return [h, s, l];
  }
  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    function hex2(v) { var t = Math.round(v * 255).toString(16); return t.length < 2 ? '0' + t : t; }
    function f(n) {
      var k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l);
      return hex2(l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1))));
    }
    return '#' + f(0) + f(8) + f(4);
  }
  function readPalette() {
    try { var raw = storage.getItem(PALETTE_KEY); if (!raw) return null; var o = JSON.parse(raw); if (typeof o.h === 'number' && typeof o.s === 'number') return o; } catch (e) { }
    return null;
  }
  function savePalette(p) { try { storage.setItem(PALETTE_KEY, JSON.stringify(p)); } catch (e) { } }
  function clearPalette() { try { storage.removeItem(PALETTE_KEY); } catch (e) { } }

  function extractPalette(canvas) {
    try {
      var c = document.createElement('canvas'); c.width = 64; c.height = 64;
      var x = c.getContext('2d'); x.drawImage(canvas, 0, 0, 64, 64);
      var data = x.getImageData(0, 0, 64, 64).data;
      var bins = new Array(18).fill(0), hs = new Array(18).fill(0), ss = new Array(18).fill(0);
      for (var i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 200) continue;
        var hsl = rgbToHsl(data[i], data[i + 1], data[i + 2]);
        if (hsl[1] < 0.10 || hsl[2] < 0.10 || hsl[2] > 0.92) continue;
        var w = hsl[1] * (1 - Math.abs(hsl[2] - 0.5) * 0.8), bi = Math.floor(hsl[0] * 18) % 18;
        bins[bi] += w; hs[bi] += hsl[0] * w; ss[bi] += hsl[1] * w;
      }
      var best = 0; for (var j = 1; j < 18; j++) if (bins[j] > bins[best]) best = j;
      if (bins[best] < 0.02) return { h: 38, s: 0.54 };
      return { h: Math.round(hs[best] / bins[best] * 360), s: clamp(ss[best] / bins[best], 0.22, 0.72) };
    } catch (e) { return { h: 38, s: 0.54 }; }
  }

  function applyMonet(st) {
    var body = document.body;
    var props = ['--brand', '--brand-2', '--brand-soft', '--brand-ink'];
    if (st.monet === false || st.wallpaper === 'aurora' || st.wallpaper === 'mono' || st.wallpaper === 'none') {
      props.forEach(function (p) { body.style.removeProperty(p); });
      return;
    }
    var pal = st.wallpaper === 'custom' ? readPalette() : ({ ocean: { h: 208, s: 0.44 }, forest: { h: 146, s: 0.36 }, sunset: { h: 348, s: 0.48 } }[st.wallpaper] || null);
    if (!pal && st.wallpaper === 'custom') { extractPaletteFromStoredWallpaper(false); return; }
    if (!pal) { props.forEach(function (p) { body.style.removeProperty(p); }); return; }
    var dark = isDarkTheme(), h = pal.h, s = clamp(pal.s, 0.18, 0.72);
    body.style.setProperty('--brand', hslToHex(h, s, dark ? 0.62 : 0.44));
    body.style.setProperty('--brand-2', hslToHex(h, s * 0.85, dark ? 0.72 : 0.54));
    body.style.setProperty('--brand-soft', 'hsla(' + h + ',' + Math.round(s * 72) + '%,50%,0.13)');
    body.style.setProperty('--brand-ink', hslToHex(h, s, dark ? 0.66 : 0.40));
  }

  function extractPaletteFromStoredWallpaper(force) {
    if (monetExtracting) return;
    var data = wallpaperData();
    if (!data) { if (force) toast('当前没有自定义封面'); return; }
    if (force) clearPalette();
    monetExtracting = true;
    var img = new Image();
    img.onload = function () {
      try {
        var c = document.createElement('canvas'); c.width = 64; c.height = 64;
        var x = c.getContext('2d'); x.drawImage(img, 0, 0, 64, 64);
        savePalette(extractPalette(c)); monetExtracting = false;
        if (db.settings.monet !== false) applyMonet(db.settings);
        if (force) toast('已从封面重新取色');
      } catch (e) { monetExtracting = false; if (force) toast('取色失败'); }
    };
    img.onerror = function () { monetExtracting = false; if (force) toast('图片读取失败'); };
    img.src = data;
  }

  function wallpaperData() { try { return storage.getItem(WALLPAPER_KEY) || ''; } catch (e) { return ''; } }
  function pickWallpaper() {
    var inp = document.getElementById('wallpaperFile');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'wallpaperFile'; inp.style.display = 'none';
      inp.addEventListener('change', onWallpaperFile); document.body.appendChild(inp);
    }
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
          try { storage.setItem(WALLPAPER_KEY, data); } catch (err) { toast('图片太大，保存失败'); return; }
          db.settings.wallpaper = 'custom'; db.settings.monet = true;
          persist(); triggerCoupledShift(1, false); render(); toast('封面图已更新');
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
    try { storage.removeItem(WALLPAPER_KEY); storage.removeItem(PALETTE_KEY); } catch (e) { }
    db.settings.wallpaper = 'aurora'; persist(); triggerCoupledShift(-1, false); render(); toast('已恢复雕塑原版封面');
  }

  function bindSearch() {
    var c = $('#courseSearch'); if (c) c.oninput = function () { $('#courseList').innerHTML = courseList(c.value); };
    var n = $('#noteSearch'); if (n) n.oninput = function () { $('#noteList').innerHTML = noteList(n.value); };
  }
  function bindQuickComposer() {
    var q = $('#quickComposeInput');
    if (q) q.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); submitQuickCompose(q.dataset.kind || 'todos'); } };
  }
  function submitQuickCompose(kind) {
    var q = $('#quickComposeInput'), val = q ? q.value.trim() : '';
    if (!val) { toast('先写点内容再归档'); if (q) q.focus(); return; }
    if (kind === 'notes') { S.add(db, 'notes', { title: val.slice(0, 18), body: val }); persist(); shouldCascade = true; stepAstrolabe(18); render(); bumpArchiveCounter(); toast('已归档手稿'); }
    else { S.add(db, 'todos', { title: val, priority: 'normal' }); persist(); shouldCascade = true; stepAstrolabe(18); render(); bumpArchiveCounter(); toast('已记入目录'); }
  }
  function bindSettings() {
    var u = $('#ssoUrl');
    var n = $('#ssoUser');
    var p = $('#ssoPass');
    if (u) {
      u.value = db.settings.ssoUrl || '';
      u.oninput = u.onchange = function () { db.settings.ssoUrl = u.value; persist(); };
      u.onkeydown = function (e) { if (e.key === 'Enter' && n) { e.preventDefault(); n.focus(); } };
    }
    if (n) {
      n.value = db.settings.ssoUser || '';
      n.oninput = n.onchange = function () { db.settings.ssoUser = n.value; persist(); };
      n.onkeydown = function (e) { if (e.key === 'Enter' && p) { e.preventDefault(); p.focus(); } };
    }
    if (p) {
      p.value = draftPass;
      p.oninput = p.onchange = function () { draftPass = p.value; };
      p.onkeydown = function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          var btn = document.querySelector('[data-act="native-login"]');
          if (btn && !btn.disabled) btn.click();
        }
      };
    }
  }

  /* ---------- Modal & Touch-Safe Gesture Engine ---------- */
  function showModal() {
    var m = $('#modal'), s = $('#scrim');
    m.style.transform = ''; m.classList.remove('dragging');
    m.dataset.open = 'true'; s.dataset.open = 'true'; s.style.opacity = '';
    setSheetDepth(1, false);
  }
  function closeModal() {
    var m = $('#modal'), s = $('#scrim');
    m.style.transform = ''; m.classList.remove('dragging');
    m.dataset.open = 'false'; s.dataset.open = 'false'; s.style.opacity = '';
    editing = null;
    var d = document.getElementById('drawer');
    if (!d || d.dataset.open !== 'true') setSheetDepth(0, false);
  }
  function bindModalGestures() {
    var m = $('#modal'), s = $('#scrim'); if (!m || !s) return;
    var startX = 0, startY = 0, dy = 0, active = false, lockedDrag = false;
    m.addEventListener('touchstart', function (e) {
      if (m.dataset.open !== 'true' || !e.touches || e.touches.length !== 1) return;
      /* Never hijack touch scrolling or selection inside form inputs/textareas/selects */
      var onInput = e.target && e.target.closest && e.target.closest('textarea, input, select');
      var onHandle = e.target && e.target.closest && e.target.closest('.grabber, h3');
      if (onInput && !onHandle) return;
      if (m.scrollTop > 0 && !onHandle) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      dy = 0; active = true; lockedDrag = false;
    }, { passive: true });
    m.addEventListener('touchmove', function (e) {
      if (!active || !e.touches || !e.touches.length) return;
      var curX = e.touches[0].clientX - startX;
      var curY = e.touches[0].clientY - startY;
      if (!lockedDrag) {
        if (Math.abs(curX) > 8 && Math.abs(curX) > Math.abs(curY)) { active = false; return; }
        if (curY < -6) { active = false; return; }
        if (curY > 8) lockedDrag = true;
      }
      if (lockedDrag) {
        dy = Math.max(0, curY);
        var remain = Math.max(0, 1 - dy / 320);
        m.classList.add('dragging');
        m.style.transform = 'translate3d(0,' + dy + 'px,0)';
        s.style.opacity = String(remain);
        setSheetDepth(remain, true);
      }
    }, { passive: true });
    function onEnd() {
      if (!active) return;
      active = false;
      m.classList.remove('dragging');
      if (lockedDrag && dy > 90) closeModal();
      else { m.style.transform = ''; s.style.opacity = ''; setSheetDepth(1, false); }
      lockedDrag = false; dy = 0;
    }
    m.addEventListener('touchend', onEnd, { passive: true });
    m.addEventListener('touchcancel', onEnd, { passive: true });
  }

  /* Tactile Specular Touch Highlight on Glass Shards */
  function bindGlassSpecularTouch() {
    document.addEventListener('pointerdown', function (e) {
      var card = e.target && e.target.closest && e.target.closest('.glass-shard');
      if (!card) return;
      var rect = card.getBoundingClientRect();
      card.style.setProperty('--px', Math.round(e.clientX - rect.left) + 'px');
      card.style.setProperty('--py', Math.round(e.clientY - rect.top) + 'px');
      card.classList.add('is-pressed');
      clearTimeout(card._pt);
      card._pt = setTimeout(function () { card.classList.remove('is-pressed'); }, 360);
    }, { passive: true });
  }

  var HW_DRAFT = { id: null, title: '', attachments: [], uploading: false, cloudOpen: false };

  function renderHwAttachments() {
    var box = document.getElementById('hwAttachBox');
    if (!box) return;
    if (!HW_DRAFT.attachments.length) {
      box.innerHTML = HW_DRAFT.uploading
        ? '<p class="note-line" style="color:var(--brand)">正在上传附件到畅课服务器…</p>'
        : '<p class="note-line">尚未添加附件（支持 PDF / Word / PPT / ZIP / 图片，单文件上限 64MB）</p>';
      return;
    }
    box.innerHTML = '<div class="attach-list">' + HW_DRAFT.attachments.map(function (f, idx) {
      return '<div class="attach-chip"><span>' + esc(f.name) + (f.size ? ' (' + fmtBytes(f.size) + ')' : '') + '</span>' +
        '<button type="button" data-act="hw-rm-attach" data-idx="' + idx + '" aria-label="移除附件">×</button></div>';
    }).join('') + '</div>' + (HW_DRAFT.uploading ? '<p class="note-line" style="color:var(--brand)">正在上传新附件…</p>' : '');
  }

  function stripHtmlKeepBreaks(html) {
    if (!html) return '';
    return String(html)
      .replace(/<\s*br\s*\/?>/gi, '\n')
      .replace(/<\/\s*(p|div|li|h[1-6])\s*>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function loadHomeworkTeacherDetail(id) {
    var box = document.getElementById('hwTeacherDetail');
    if (!box || !nativeProvider || !nativeProvider.apiGet || !id) return;
    box.innerHTML = '<p class="note-line" style="margin:4px 0 8px">正在读取作业要求与老师附件…</p>';

    function renderDetail(desc, files) {
      var target = document.getElementById('hwTeacherDetail');
      if (!target || String(HW_DRAFT.id) !== String(id)) return;
      if (!desc && !files.length) {
        target.innerHTML = '';
        return;
      }
      var html = '<div style="margin:6px 0 12px;padding:10px 12px;border-radius:12px;background:var(--bg-subtle);border:1px solid var(--line)">';
      if (desc) {
        html += '<div style="font-size:12px;font-weight:600;color:var(--ink-2);margin-bottom:4px">作业要求</div>' +
          '<div style="font-size:13px;line-height:1.5;color:var(--ink);white-space:pre-wrap;max-height:140px;overflow:auto">' + esc(desc) + '</div>';
      }
      if (files.length) {
        html += '<div style="font-size:12px;font-weight:600;color:var(--ink-2);margin:' + (desc ? '10px' : '0') + ' 0 6px">老师下发的附件（' + files.length + '）</div>' +
          '<div style="display:flex;flex-direction:column;gap:6px">' + files.map(function (f) {
            var fname = f.title || f.name || ('附件 #' + f.id);
            return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:9px;background:var(--bg);border:1px solid var(--line)">' +
              '<div style="min-width:0;flex:1"><b style="display:block;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(fname) + '</b>' +
              (f.size ? '<span style="font-size:11px;color:var(--ink-2)">' + esc(fmtBytes(f.size)) + '</span>' : '') + '</div>' +
              '<div class="row-actions">' +
              '<button type="button" class="mini" data-act="preview-upload" data-id="' + esc(f.id) + '" data-ref="' + esc(f.refId || f.id) + '" data-name="' + esc(fname) + '">预览</button>' +
              '<button type="button" class="mini" data-act="download-upload" data-id="' + esc(f.id) + '" data-ref="' + esc(f.refId || f.id) + '" data-name="' + esc(fname) + '">下载 ↓</button></div></div>';
          }).join('') + '</div>';
      }
      html += '</div>';
      target.innerHTML = html;
    }

    nativeProvider.apiGet('/api/activities/' + encodeURIComponent(id)).then(function (res) {
      var act = (res && res.data && typeof res.data === 'object' && !Array.isArray(res.data)) ? res.data : res;
      var desc = stripHtmlKeepBreaks(pick(
        act && act.data && act.data.description,
        act && act.description,
        act && act.content,
        res && res.description
      ));
      var files = extractCoursewareUploads(act);
      if (files.length) {
        renderDetail(desc, files);
        return;
      }
      // 兜底：部分畅课版本把作业附件单独挂在 /api/activities/{id}/upload_references
      nativeProvider.apiGet('/api/activities/' + encodeURIComponent(id) + '/upload_references').then(function (refRes) {
        var refFiles = extractCoursewareUploads(refRes);
        renderDetail(desc, refFiles);
      }).catch(function () {
        renderDetail(desc, []);
      });
    }).catch(function () {
      var target = document.getElementById('hwTeacherDetail');
      if (target && String(HW_DRAFT.id) === String(id)) target.innerHTML = '';
    });
  }

  function openHomeworkForm(id, title) {
    if (!nativeProvider) { toast('原生连接不可用'); return; }
    editing = {};
    HW_DRAFT = { id: id, title: title || '作业', attachments: [], uploading: false, cloudOpen: false };
    var m = $('#modal');
    m.querySelector('h3').textContent = '作业详情与提交';
    m.querySelector('.sheet-actions').innerHTML =
      '<p class="note-line" style="margin-top:0;font-weight:600;color:var(--ink)">' + esc(title || '作业') + '</p>' +
      '<div id="hwTeacherDetail"></div>' +
      '<label class="field"><span>我的作答正文（选填，至少填写正文或上传附件）</span><textarea name="comment" rows="4" placeholder="输入作业正文或说明…"></textarea></label>' +
      '<div class="chips" style="margin-bottom:6px">' +
        '<button type="button" class="chip" data-act="hw-pick-local">+ 上传本地文件</button>' +
        '<button type="button" class="chip" data-act="hw-pick-cloud">+ 从云端资源库选取</button>' +
      '</div>' +
      '<div id="hwAttachBox"></div>' +
      '<div id="hwCloudPicker"></div>' +
      '<p class="note-line">支持多附件直传畅课；提交后可能无法撤回。</p>' +
      '<div class="row-btns"><button class="btn btn-ghost" data-act="cancel">取消</button>' +
      '<button class="btn btn-primary" data-act="save">确认提交</button></div>';
    m.dataset.context = 'homework';
    renderHwAttachments();
    loadHomeworkTeacherDetail(id);
    m._onSave = function (v) {
      if (HW_DRAFT.uploading) { toast('附件正在上传，请稍候'); return false; }
      var text = (v.comment || '').trim();
      var uploadIds = HW_DRAFT.attachments.map(function (f) { return f.id; });
      if (!text && !uploadIds.length) { toast('请输入作业正文或至少添加一个附件'); return false; }
      if (!confirm('确认提交到课程平台？' + (uploadIds.length ? '（含 ' + uploadIds.length + ' 个附件）' : ''))) return false;
      nativeProvider.submitHomework(id, text, uploadIds).then(function () {
        toast('作业已提交');
        HW_DRAFT.attachments = [];
        loadRemoteTodos();
      }).catch(function (e) { toast('提交失败：' + errText(e)); });
      return true;
    };
    showModal();
  }

  window.__GC_UPLOAD_DONE__ = function (purpose, rawJson) {
    HW_DRAFT.uploading = false;
    try {
      var res = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      if (!res || res.cancelled) { renderHwAttachments(); return; }
      if (!res.ok) {
        toast('上传失败：' + (res.message || res.error || '未知错误'));
        renderHwAttachments();
        return;
      }
      if (purpose === 'homework') {
        HW_DRAFT.attachments.push({ id: res.id, name: res.name || ('附件 #' + res.id), size: res.size || 0 });
        renderHwAttachments();
        toast('已上传附件：' + (res.name || '成功'));
      } else {
        toast('已上传到资源库：' + (res.name || '成功'));
        loadResources(true);
      }
    } catch (e) {
      toast('上传结果解析失败');
      renderHwAttachments();
    }
  };
  window.__GC_DOWNLOAD_DONE__ = function (ok, msg) {
    toast(msg || (ok ? '下载完成' : '下载失败'));
  };

  function openForm(title, fields, values, onSave) {
    closeFab(); editing = values || {}; var m = $('#modal');
    m.querySelector('h3').textContent = title;
    m.querySelector('.sheet-actions').innerHTML = fields.map(function (f) {
      if (f.type === 'select') {
        return '<label class="field"><span>' + f.label + '</span><select name="' + f.name + '">' +
          f.options.map(function (o) { return '<option value="' + esc(o.value) + '"' + ((editing[f.name] || '') === o.value ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('') + '</select></label>';
      }
      return formRow(f.label, f.name, editing[f.name], f.type);
    }).join('') + '<div class="row-btns"><button class="btn btn-ghost" data-act="cancel">取消</button><button class="btn btn-primary" data-act="save">保存</button></div>';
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

  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.dataset.open = 'true'; clearTimeout(t._t); t._t = setTimeout(function () { t.dataset.open = 'false'; }, 2200); }

  /* ---------- 交互事件总路由 ---------- */
  document.addEventListener('click', function (e) {
    if (e.clientX || e.clientY) spawnTapWave(e.clientX, e.clientY);
    var el = e.target.closest('[data-go],[data-act],button[data-theme],button[data-wall],button[data-wall-dim],button[data-blur],[data-filter],[data-course],[data-hometab]');
    if (!el || el === document.body || el === document.documentElement) { closeFab(); return; }
    var a = el.dataset.act;

    if (el.dataset.hometab) {
      var order = ['all', 'courses', 'tasks'];
      var d = order.indexOf(el.dataset.hometab) < order.indexOf(homeTab) ? -1 : 1;
      homeTab = el.dataset.hometab;
      shouldCascade = true;
      triggerCoupledShift(d, false);
      render();
      return;
    }
    if (el.dataset.go && !a) { navigate(el.dataset.go); return; }
    if (el.dataset.course && !a) { openCourse(el.dataset.course); return; }
    if (el.dataset.theme) { db.settings.theme = el.dataset.theme; persist(); triggerCoupledShift(1, false); stepAstrolabe(46); render(); return; }
    if (el.dataset.wall) { db.settings.wallpaper = el.dataset.wall; persist(); stepAstrolabe(30); render(); return; }
    if (el.dataset.wallDim) { db.settings.wallDim = parseFloat(el.dataset.wallDim); persist(); render(); return; }
    if (el.dataset.blur) { db.settings.blur = el.dataset.blur; persist(); render(); return; }
    if (el.dataset.filter) {
      ASG_FILTER = el.dataset.filter;
      shouldCascade = true;
      render();
      return;
    }

    try {
      if (a === 'open-drawer') { openDrawer(); return; }
      if (a === 'close-drawer') { closeDrawer(); return; }
      if (a === 'open-plate') { openPlateViewer(); return; }
      if (a === 'close-plate') { closePlateViewer(); return; }
      if (a === 'open-search') { openGlobalSearch(); return; }
      if (a === 'search-open-course') { closeModal(); openCourse(el.dataset.id); return; }
      if (a === 'search-go') { closeModal(); navigate(el.dataset.target || 'home'); return; }
      if (a === 'join-course') { openJoinCourseModal(); return; }
      if (a === 'home-rollcall') {
        if (AUTH.state !== 'authenticated') { navigate('settings'); toast('请先登录畅课账号'); return; }
        loadRollcalls();
        toast('正在刷新进行中的课堂签到…');
        return;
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
        RES.tab = el.dataset.tab === 'shared' ? 'shared' : 'mine';
        RES.loaded = false;
        loadResources(true);
        return;
      }
      if (a === 'res-folder') {
        RES.stack.push({ id: RES.parentId, name: el.dataset.name || '文件夹' });
        RES.parentId = Number(el.dataset.id) || 0;
        loadResources(true);
        return;
      }
      if (a === 'res-up') {
        var prev = RES.stack.pop();
        RES.parentId = prev ? (prev.id || 0) : 0;
        loadResources(true);
        return;
      }
      if (a === 'res-refresh') { loadResources(true); return; }
      if (a === 'res-upload') {
        if (window.GlassClassHost && window.GlassClassHost.pickAndUploadFile) {
          toast('正在打开文件选择器…');
          window.GlassClassHost.pickAndUploadFile('resources', RES.parentId || 0);
        } else { toast('当前环境不支持原生上传'); }
        return;
      }
      if (a === 'preview-upload') {
        if (window.GlassClassHost && window.GlassClassHost.previewUpload) {
          toast('正在打开预览：' + (el.dataset.name || '文件'));
          window.GlassClassHost.previewUpload(el.dataset.id, el.dataset.name || '', el.dataset.ref || el.dataset.id || '');
        } else { toast('当前环境不支持应用内预览'); }
        return;
      }
      if (a === 'download-upload') {
        if (window.GlassClassHost && window.GlassClassHost.downloadUploadWithRef) {
          toast('开始下载：' + (el.dataset.name || '文件'));
          window.GlassClassHost.downloadUploadWithRef(el.dataset.id, el.dataset.name || '', el.dataset.ref || el.dataset.id || '');
        } else if (window.GlassClassHost && window.GlassClassHost.downloadUpload) {
          toast('开始下载：' + (el.dataset.name || '文件'));
          window.GlassClassHost.downloadUpload(el.dataset.id, el.dataset.name || '');
        } else { toast('当前环境不支持原生下载'); }
        return;
      }
      if (a === 'open-live') {
        var liveTarget = el.dataset.url || '';
        if (!liveTarget) { toast('未找到直播地址'); return; }
        if (window.GlassClassHost && window.GlassClassHost.openLive) {
          window.GlassClassHost.openLive(liveTarget, el.dataset.title || '课堂直播');
        } else {
          window.open(liveTarget, '_blank');
        }
        return;
      }
      if (a === 'pin-widget') {
        syncDesktopWidget();
        if (window.GlassClassHost && window.GlassClassHost.pinTimetableWidget) {
          var okPin = window.GlassClassHost.pinTimetableWidget();
          toast(okPin ? '请在弹窗中确认添加到手机桌面' : '请长按手机桌面 → 小组件 → 添加「GlassClass 课表与考试」');
        } else {
          toast('请在手机桌面长按添加「GlassClass 课表与考试」小组件');
        }
        return;
      }
      if (a === 'new-exam') {
        return openForm('添加考试日程', [
          { label: '考试科目', name: 'course' },
          { label: '考试日期（YYYY-MM-DD）', name: 'date' },
          { label: '考试时间（如 09:00-11:00）', name: 'time' },
          { label: '考场 / 教室', name: 'room' },
          { label: '座位号（选填）', name: 'seat' }
        ], {}, function (v) {
          if (!String(v.course || '').trim()) { toast('请填写考试科目'); return false; }
          var arr = readExams();
          var d = String(v.date || '').trim();
          var t = String(v.time || '').trim();
          var tm = t.match(/(\d{1,2}:\d{2})/);
          arr.push({
            course: String(v.course).trim(),
            date: d, time: t,
            startIso: d ? (d + 'T' + (tm ? tm[1] : '09:00')) : '',
            room: String(v.room || '').trim(),
            seat: String(v.seat || '').trim(),
            type: '手动添加'
          });
          saveExams(arr);
          render();
          toast('已加入考试时间表');
        });
      }
      if (a === 'del-exam') {
        var eIdx = Number(el.dataset.idx);
        var eArr = sortedExams();
        if (!isNaN(eIdx) && eArr[eIdx]) {
          eArr.splice(eIdx, 1);
          saveExams(eArr);
          render();
          toast('已移除考试日程');
        }
        return;
      }
      if (a === 'open-forum-cat') { openForumCategory(el.dataset.id, el.dataset.title); return; }
      if (a === 'open-topic') { openTopicDetail(el.dataset.id); return; }
      if (a === 'new-topic') { openNewTopicForm(el.dataset.cat, el.dataset.title); return; }
      if (a === 'like-topic') {
        nativeProvider.likeTopic(el.dataset.id).then(function () { toast('已点赞'); openTopicDetail(el.dataset.id); }).catch(function (e) { toast('点赞失败：' + errText(e)); });
        return;
      }
      if (a === 'reply-topic') {
        var rInp = document.getElementById('topicReplyInput');
        var rText = rInp ? String(rInp.value || '').trim() : '';
        if (!rText) { toast('回复内容不能为空'); return; }
        nativeProvider.replyTopic(el.dataset.id, rText).then(function () { toast('回复已发送'); openTopicDetail(el.dataset.id); }).catch(function (e) { toast('回复失败：' + errText(e)); });
        return;
      }
      if (a === 'open-bulletin') { openBulletinDetail(el.dataset.id, el.dataset.title); return; }
      if (a === 'hw-pick-local') {
        if (window.GlassClassHost && window.GlassClassHost.pickAndUploadFile) {
          HW_DRAFT.uploading = true; renderHwAttachments();
          window.GlassClassHost.pickAndUploadFile('homework', 0);
        } else { toast('当前预览环境不支持本地上传，请在 Android 端使用'); }
        return;
      }
      if (a === 'hw-pick-cloud') {
        var box = document.getElementById('hwCloudPicker');
        if (!box) return;
        HW_DRAFT.cloudOpen = !HW_DRAFT.cloudOpen;
        if (!HW_DRAFT.cloudOpen) { box.innerHTML = ''; return; }
        box.innerHTML = '<p class="note-line">正在读取云端资源库…</p>';
        var cond = encodeURIComponent(JSON.stringify({ parent_id: 0 }));
        nativeProvider.apiGet('/api/user/resources?conditions=' + cond + '&page=1&page_size=25').then(function (r) {
          var files = pickList(r && r.data, ['uploads', 'resources', 'items', 'data']).filter(function (x) {
            return x && x.type !== 'folder' && !x.is_folder;
          });
          if (!files.length) { box.innerHTML = '<p class="note-line">云端资源库根目录暂无可选文件</p>'; return; }
          box.innerHTML = '<div class="attach-list">' + files.slice(0, 12).map(function (f) {
            var fid = pick(f.id, f.upload_id);
            var fname = String(pick(f.name, f.title, f.filename) || ('文件 #' + fid));
            return '<div class="attach-chip"><span>' + esc(fname) + '</span>' +
              '<button type="button" style="color:var(--brand)" data-act="hw-add-cloud" data-id="' + esc(fid) + '" data-name="' + esc(fname) + '" data-size="' + Number(f.size || 0) + '">+ 添加</button></div>';
          }).join('') + '</div>';
        }).catch(function (e) { box.innerHTML = '<p class="note-line">读取失败：' + esc(errText(e)) + '</p>'; });
        return;
      }
      if (a === 'hw-add-cloud') {
        var cid = Number(el.dataset.id) || el.dataset.id;
        if (!HW_DRAFT.attachments.some(function (x) { return String(x.id) === String(cid); })) {
          HW_DRAFT.attachments.push({ id: cid, name: el.dataset.name || ('文件 #' + cid), size: Number(el.dataset.size || 0) });
          renderHwAttachments();
          toast('已添加云端附件');
        }
        return;
      }
      if (a === 'hw-rm-attach') {
        var rIdx = Number(el.dataset.idx);
        if (!isNaN(rIdx)) { HW_DRAFT.attachments.splice(rIdx, 1); renderHwAttachments(); }
        return;
      }
      if (a === 'quick-theme') {
        db.settings.theme = isDarkTheme() ? 'light' : 'dark';
        persist();
        triggerCoupledShift(db.settings.theme === 'dark' ? 1 : -1, false);
        stepAstrolabe(46);
        render();
        toast(db.settings.theme === 'dark' ? '暗夜明暗版 · Chiaroscuro' : '日光石灰华版 · Travertine');
        return;
      }
      if (a === 'quick-post') { submitQuickCompose(el.dataset.kind || 'todos'); return; }
      if (a === 'fab-smart') {
        if (page === 'courses') return openForm('新建课程', courseFields(), {}, function (v) { S.add(db, 'courses', v); persist(); shouldCascade = true; render(); toast('已收录课程'); });
        if (page === 'assignments') return openForm('新建作业', assignmentFields(), { status: 'todo' }, function (v) { S.add(db, 'assignments', v); persist(); shouldCascade = true; render(); toast('已新建作业'); });
        if (page === 'todos') return openForm('新建待办', todoFields(), { priority: 'normal' }, function (v) { S.add(db, 'todos', v); persist(); shouldCascade = true; render(); toast('已记入目录'); });
        if (page === 'notes') return openForm('新建随记', noteFields(), {}, function (v) { S.add(db, 'notes', v); persist(); shouldCascade = true; render(); toast('已归档手稿'); });
        var fw = document.getElementById('fabWrap');
        if (fw && !isWideSpread()) { fw.dataset.fab = fw.dataset.fab === 'true' ? 'false' : 'true'; return; }
        return openForm('新建待办', todoFields(), { priority: 'normal' }, function (v) { S.add(db, 'todos', v); persist(); shouldCascade = true; render(); toast('已记入目录'); });
      }
      if (a === 'pick-wallpaper') { pickWallpaper(); return; }
      if (a === 'clear-wallpaper') { clearWallpaper(); return; }
      if (a === 'toggle-monet') { db.settings.monet = !(db.settings.monet !== false); persist(); render(); toast(db.settings.monet ? '已开启封面莫奈取色' : '已切换古典古铜金'); return; }
      if (a === 'recapture-monet') { extractPaletteFromStoredWallpaper(true); return; }
      if (a === 'security-probe') {
        if (!nativeProvider || !nativeProvider.securityProbeRollcalls) { toast('原生探针不可用'); return; }
        if (!confirm('只读检查：不会提交签到，也不会显示完整数字码。继续？')) return;
        var out = document.getElementById('securityResult'); if (out) { out.hidden = false; out.textContent = '检查中...'; }
        nativeProvider.securityProbeRollcalls().then(function (res) { if (out) out.textContent = JSON.stringify(res, null, 2); toast('只读检查完成'); })
          .catch(function (e) { if (out) out.textContent = '失败：' + errText(e); toast('检查失败：' + errText(e)); });
        return;
      }
      if (a === 'tt-course') { openTtCourse(el.dataset); return; }
      if (a === 'tt-exam') { openTtExam(el.dataset); return; }
      if (a === 'tt-jump-week') { TT.week = Math.max(1, Number(el.dataset.week) || 1); TT.mode = 'grid'; render(); syncDesktopWidget(); return; }
      if (a === 'open-course') { openCourse(el.dataset.id); return; }
      if (a === 'course-back') { navigate('courses'); return; }
      if (a === 'course-tab') {
        var newTab = el.dataset.tab || 'activities';
        var tabKeys = COURSE_TABS.map(function (t) { return t[0]; });
        triggerCoupledShift(tabKeys.indexOf(newTab) < tabKeys.indexOf(COURSE.tab) ? -1 : 1, false);
        loadCourseTab(newTab);
        return;
      }
      if (a === 'course-reload') { loadCourseTab(COURSE.tab); return; }
      if (a === 'course-raw') { COURSE.raw = !COURSE.raw; render(); return; }
      if (a === 'qr-open' || a === 'qr-manual') {
        closeFab();
        QR.id = el.dataset.id || null; QR.raw = ''; QR.parsed = null; QR.status = null;
        navigate('qr');
        return;
      }
      if (a === 'qr-back') { navigate('home'); return; }
      if (a === 'qr-parse') { QR.raw = readQrInput(); QR.parsed = parseQrPayload(QR.raw); render(); return; }
      if (a === 'qr-submit') { submitQr(); return; }
      if (a === 'qr-file') { pickQrImage(); return; }
      if (a === 'copy-code') {
        var cc = el.dataset.code || '';
        if (!cc) return;
        var copied = false;
        try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(cc); copied = true; } } catch (err) { }
        if (!copied) {
          try {
            var ta = document.createElement('textarea');
            ta.value = cc; ta.style.position = 'fixed'; ta.style.opacity = '0';
            document.body.appendChild(ta); ta.select(); document.execCommand('copy');
            document.body.removeChild(ta); copied = true;
          } catch (err2) { }
        }
        toast(copied ? ('已复制数字码 ' + cc) : ('数字码：' + cc));
        return;
      }
      if (a === 'new-course') return openForm('新建课程', courseFields(), {}, function (v) { S.add(db, 'courses', v); persist(); shouldCascade = true; render(); bumpArchiveCounter(); toast('已收录课程'); });
      if (a === 'edit-course') { var c = db.courses.find(function (x) { return x.id === el.dataset.id; }); return openForm('编辑课程', courseFields(), c, function (v) { S.update(db, 'courses', c.id, v); persist(); render(); toast('已保存'); }); }
      if (a === 'new-assignment') return openForm('新建作业', assignmentFields(), { status: 'todo' }, function (v) { S.add(db, 'assignments', v); persist(); shouldCascade = true; render(); bumpArchiveCounter(); toast('已新建作业'); });
      if (a === 'edit-asg') { var g = db.assignments.find(function (x) { return x.id === el.dataset.id; }); return openForm('编辑作业', assignmentFields(), g, function (v) { S.update(db, 'assignments', g.id, v); persist(); render(); toast('已保存'); }); }
      if (a === 'new-todo') return openForm('新建待办', todoFields(), { priority: 'normal' }, function (v) { S.add(db, 'todos', v); persist(); shouldCascade = true; render(); bumpArchiveCounter(); toast('已记入目录'); });
      if (a === 'edit-todo') { var t = db.todos.find(function (x) { return x.id === el.dataset.id; }); return openForm('编辑待办', todoFields(), t, function (v) { S.update(db, 'todos', t.id, v); persist(); render(); toast('已保存'); }); }
      if (a === 'new-note') return openForm('新建随记', noteFields(), {}, function (v) { S.add(db, 'notes', v); persist(); shouldCascade = true; render(); bumpArchiveCounter(); toast('已归档手稿'); });
      if (a === 'edit-note') { var n = db.notes.find(function (x) { return x.id === el.dataset.id; }); return openForm('编辑随记', noteFields(), n, function (v) { S.update(db, 'notes', n.id, v); persist(); render(); toast('已保存'); }); }
      if (a === 'toggle-asg') {
        var x1 = db.assignments.find(function (i) { return i.id === el.dataset.id; });
        if (!x1) return;
        S.update(db, 'assignments', x1.id, { status: x1.status === 'done' ? 'todo' : 'done' });
        persist(); stepAstrolabe(18); render(); bumpArchiveCounter(); return;
      }
      if (a === 'toggle-todo') {
        var x2 = db.todos.find(function (i) { return i.id === el.dataset.id; });
        if (!x2) return;
        S.update(db, 'todos', x2.id, { done: !x2.done });
        persist(); stepAstrolabe(18); render(); bumpArchiveCounter(); return;
      }
      if (a === 'del') { if (!confirm('确定删除？此操作不可撤销')) return; S.remove(db, el.dataset.kind, el.dataset.id); persist(); render(); toast('已移除'); return; }
      if (a === 'native-login') {
        var entry = (document.getElementById('ssoUrl') || {}).value || '', user = (document.getElementById('ssoUser') || {}).value || '';
        var passEl = document.getElementById('ssoPass'), pass = passEl ? passEl.value : '';
        if (passEl) passEl.value = ''; draftPass = '';
        db.settings.ssoUrl = entry; db.settings.ssoUser = user; persist();
        nativeLogin(entry, user, pass); pass = null; return;
      }
      if (a === 'native-todo-refresh') { if (AUTH.state === 'unconfigured' || AUTH.state === 'unauthenticated' || AUTH.state === 'unavailable') { toast('请先在设置页登录'); return; } loadRemoteTodos(); return; }
      if (a === 'rollcall-refresh') { loadRollcalls(); return; }
      if (a === 'eams-import') { closeFab(); if (window.GlassClassHost && window.GlassClassHost.openEams) window.GlassClassHost.openEams(); else toast('当前环境不支持教务导入'); return; }
      if (a === 'tt-prev' || a === 'tt-next') { var tt = readTimetable(); if (!tt) return; var d2 = a === 'tt-next' ? 1 : -1; TT.week = Math.max(1, Math.min(tt.totalWeeks || 20, (TT.week || liveCurrentWeek(tt)) + d2)); shouldCascade = true; triggerCoupledShift(d2, false); render(); syncDesktopWidget(); return; }
      if (a === 'tt-today') { var tt2 = readTimetable(); TT.week = liveCurrentWeek(tt2); shouldCascade = true; triggerCoupledShift(-1, false); render(); syncDesktopWidget(); return; }
      if (a === 'eams-silent-sync') {
        if (window.GlassClassHost && window.GlassClassHost.syncEamsSilent) {
          toast('正在免登录后台更新课表与考试…');
          window.GlassClassHost.syncEamsSilent(true);
        } else {
          toast('当前环境不支持后台教务同步');
        }
        return;
      }
      if (a === 'tt-mode') { TT.mode = TT.mode === 'grid' ? 'list' : 'grid'; shouldCascade = true; triggerCoupledShift(TT.mode === 'grid' ? 1 : -1, false); render(); return; }
      if (a === 'tt-set-mode') { var nm = el.dataset.mode === 'grid' ? 'grid' : 'list'; if (nm === TT.mode) return; TT.mode = nm; shouldCascade = true; triggerCoupledShift(nm === 'grid' ? 1 : -1, false); render(); return; }
      if (a === 'submit-homework') { openHomeworkForm(el.dataset.id, el.dataset.title || '作业'); return; }
      if (a === 'checkin-number') {
        if (!nativeProvider) { toast('原生连接不可用'); return; }
        var rid = el.dataset.id, ci = document.getElementById('rc-' + rid);
        var rcEntry = (REMOTE.rollcalls || []).filter(function (x) { return String(x.id) === String(rid); })[0] || {};
        var code = ci ? String(ci.value || '').trim() : String(rcEntry.numberCode || codeCache[rid] || '').trim();
        if (!/^\d{4}$/.test(code)) { toast('请输入 4 位数字签到码'); return; }
        if (!confirm('确认提交签到？')) return;
        nativeProvider.answerNumberRollcall(rid, code).then(function () { toast('签到成功'); loadRollcalls(); }).catch(function (e) { toast('签到失败：' + errText(e)); });
        return;
      }
      if (a === 'checkin-self') {
        if (!nativeProvider) { toast('原生连接不可用'); return; }
        if (!confirm('确认提交签到？')) return;
        nativeProvider.answerSelfRegistration(el.dataset.id).then(function () { toast('签到成功'); loadRollcalls(); }).catch(function (e) { toast('签到失败：' + errText(e)); });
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
        if (window.GlassClassHost && window.GlassClassHost.exportJson) {
          window.GlassClassHost.exportJson(jsonText);
          return;
        }
        var blob = new Blob([jsonText], { type: 'application/json' });
        var url = URL.createObjectURL(blob), link = document.createElement('a');
        link.href = url; link.download = 'glassclass-backup.json'; link.click();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000); toast('已导出档案'); return;
      }
      if (a === 'import') {
        var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json,text/plain';
        inp.onchange = function () {
          var f = inp.files[0]; if (!f) return;
          var rd = new FileReader();
          rd.onload = function () {
            try { var res = S.importJSON(db, rd.result); db = res.db; draftPass = ''; persist(); shouldCascade = true; render(); toast('导入 ' + res.added + ' 条'); }
            catch (err) { toast('导入失败：' + err.message); }
          };
          rd.readAsText(f);
        };
        inp.click(); return;
      }
      if (a === 'wipe') {
        if (!confirm('清空全部本地数据？建议先导出备份')) return;
        try { storage.removeItem(WALLPAPER_KEY); storage.removeItem(PALETTE_KEY); storage.removeItem(TT_KEY); } catch (e) { }
        db = S.wipe(storage); draftPass = ''; TT.week = 1; shouldCascade = true; render(); toast('已清空'); return;
      }
    } catch (err) { toast('操作失败：' + err.message); }
  });

  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closePlateViewer(); closeModal(); closeDrawer(); closeFab(); } });
  var scrim = document.getElementById('scrim'); if (scrim) scrim.addEventListener('click', closeModal);
  var dscrim = document.getElementById('drawerScrim'); if (dscrim) dscrim.addEventListener('click', closeDrawer);

  /* Bulletproof Tap-to-Focus + Android IME Trigger + Safe Auto-Scroll */
  document.addEventListener('click', function (e) {
    var field = e.target && e.target.closest && e.target.closest('input, textarea');
    if (!field) {
      var lbl = e.target && e.target.closest && e.target.closest('label.field');
      if (lbl) field = lbl.querySelector('input, textarea');
    }
    if (field && !field.disabled && !field.readOnly) {
      if (document.activeElement !== field) {
        try { field.focus(); } catch (err) { }
      }
      if (window.GlassClassHost && window.GlassClassHost.requestKeyboard) {
        try { window.GlassClassHost.requestKeyboard(); } catch (err2) { }
      }
    }
  }, true);

  document.addEventListener('focusin', function (e) {
    var t = e.target;
    if (!t || !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (/^(INPUT|TEXTAREA)$/.test(t.tagName) && window.GlassClassHost && window.GlassClassHost.requestKeyboard) {
      try { window.GlassClassHost.requestKeyboard(); } catch (err0) { }
    }
    setTimeout(function () {
      try {
        if (!t.getBoundingClientRect || !t.scrollIntoView) return;
        var rect = t.getBoundingClientRect();
        var vh = window.innerHeight || 640;
        if (rect.bottom > vh - 72 || rect.top < 110) {
          t.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      } catch (err) { }
    }, 240);
  });

  /* ---------- Full-Plate Cover Gallery Lightbox (Pull-Up / Pull-Down / Tap to View Full Image) ---------- */
  function currentCoverPlateSrc() {
    var st = db.settings || {};
    var custom = (st.wallpaper === 'custom') ? wallpaperData() : '';
    if (custom) return { src: custom, label: 'PLATE IX · CUSTOM ARCHIVE COVER' };
    return isDarkTheme()
      ? { src: 'cover-dark.jpg', label: 'PLATE IX · CHIAROSCURO EDITION' }
      : { src: 'cover-light.jpg', label: 'PLATE IX · TRAVERTINE EDITION' };
  }
  function openPlateViewer() {
    var pv = document.getElementById('plateViewer');
    var img = document.getElementById('plateViewerImg');
    var title = document.getElementById('plateViewerTitle');
    var frame = document.getElementById('plateViewerFrame');
    if (!pv || !img) return;
    var info = currentCoverPlateSrc();
    img.src = info.src;
    img.classList.remove('fit-contain');
    if (title) title.textContent = info.label;
    if (frame) { frame.style.transform = ''; frame.classList.remove('dragging'); }
    pv.dataset.open = 'true';
    stepAstrolabe(32);
    fireLightSweep(1);
    setSheetDepth(1, false);
  }
  function closePlateViewer() {
    var pv = document.getElementById('plateViewer');
    var img = document.getElementById('plateViewerImg');
    var frame = document.getElementById('plateViewerFrame');
    if (!pv || pv.dataset.open !== 'true') return;
    pv.dataset.open = 'false';
    if (img) img.classList.remove('fit-contain');
    if (frame) { frame.style.transform = ''; frame.classList.remove('dragging'); }
    var m = document.getElementById('modal'), d = document.getElementById('drawer');
    if ((!m || m.dataset.open !== 'true') && (!d || d.dataset.open !== 'true')) setSheetDepth(0, false);
  }
  function bindCoverPlateGestures() {
    var cover = document.getElementById('magCover');
    if (cover) {
      var sx = 0, sy = 0, dx = 0, dy = 0, tracking = false, swipingUp = false;
      cover.addEventListener('touchstart', function (e) {
        if (!e.touches || e.touches.length !== 1) return;
        if (e.target && e.target.closest && e.target.closest('button, a, .mode, .cover-feature')) return;
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
        dx = 0; dy = 0; tracking = true; swipingUp = false;
      }, { passive: true });
      cover.addEventListener('touchmove', function (e) {
        if (!tracking || !e.touches || !e.touches.length) return;
        dx = e.touches[0].clientX - sx;
        dy = e.touches[0].clientY - sy;
        /* Direct swipe-up on cover tracks finger 1:1 and prevents page scroll hijack */
        if (dy < -10 && Math.abs(dy) > Math.abs(dx)) {
          swipingUp = true;
          if (e.cancelable) e.preventDefault();
          var pull = Math.min(1, Math.abs(dy) / 140);
          var plates = cover.querySelectorAll('.cover-plate');
          cover.classList.add('dragging-cover');
          for (var i = 0; i < plates.length; i++) {
            plates[i].style.transform = 'translate3d(0,' + Math.round(dy * 0.16) + 'px,0) scale(' + (1.02 + pull * 0.12).toFixed(3) + ')';
          }
        }
      }, { passive: false });
      function endCoverTouch() {
        if (!tracking) return;
        tracking = false;
        cover.classList.remove('dragging-cover');
        var plates = cover.querySelectorAll('.cover-plate');
        for (var i = 0; i < plates.length; i++) plates[i].style.transform = '';
        if (swipingUp && dy < -36) {
          openPlateViewer();
        }
        swipingUp = false;
      }
      cover.addEventListener('touchend', endCoverTouch, { passive: true });
      cover.addEventListener('touchcancel', endCoverTouch, { passive: true });
    }

    var pv = document.getElementById('plateViewer');
    var frame = document.getElementById('plateViewerFrame');
    var img = document.getElementById('plateViewerImg');
    if (pv && frame && img) {
      var lastTap = 0;
      img.addEventListener('click', function (e) {
        e.stopPropagation();
        var now = Date.now();
        if (now - lastTap < 300) {
          img.classList.toggle('fit-contain');
          lastTap = 0;
        } else {
          lastTap = now;
        }
      });
      var psy = 0, pdy = 0, pDrag = false;
      frame.addEventListener('touchstart', function (e) {
        if (!e.touches || e.touches.length !== 1) return;
        psy = e.touches[0].clientY; pdy = 0; pDrag = true;
      }, { passive: true });
      frame.addEventListener('touchmove', function (e) {
        if (!pDrag || !e.touches || !e.touches.length) return;
        pdy = e.touches[0].clientY - psy;
        if (Math.abs(pdy) > 8) {
          frame.classList.add('dragging');
          var sc = Math.max(0.86, 1 - Math.abs(pdy) / 760);
          frame.style.transform = 'translate3d(0,' + Math.round(pdy * 0.68) + 'px,0) scale(' + sc.toFixed(3) + ')';
        }
      }, { passive: true });
      function endPlateDrag() {
        if (!pDrag) return;
        pDrag = false;
        frame.classList.remove('dragging');
        if (Math.abs(pdy) > 72) closePlateViewer();
        else frame.style.transform = '';
      }
      frame.addEventListener('touchend', endPlateDrag, { passive: true });
      frame.addEventListener('touchcancel', endPlateDrag, { passive: true });
    }
  }

  if (window.addEventListener) {
    window.addEventListener('scroll', function () {
      updateScrollTarget();
    }, { passive: true });
    window.addEventListener('resize', function () {
      if (window.requestAnimationFrame) window.requestAnimationFrame(positionGlidingIndicators);
      else positionGlidingIndicators();
    }, { passive: true });
  }

  window.__GC_SET_INSETS__ = function (topPx, bottomPx, imePx) {
    var root = document.documentElement;
    if (typeof topPx === 'number' && topPx >= 0) root.style.setProperty('--safe-top', topPx + 'px');
    if (typeof bottomPx === 'number' && bottomPx >= 0) root.style.setProperty('--safe-bottom', bottomPx + 'px');
    if (typeof imePx === 'number' && imePx >= 0) {
      root.style.setProperty('--ime-bottom', imePx + 'px');
      document.body.classList.toggle('ime-open', imePx > 60);
    }
  };
  window.__GC_EXPORT_DONE__ = function (ok) {
    toast(ok ? '已导出备份文件' : '导出已取消');
  };
  window.__GC_BACK__ = function () {
    var pv = document.getElementById('plateViewer'); if (pv && pv.dataset.open === 'true') { closePlateViewer(); return true; }
    var m = document.getElementById('modal'); if (m && m.dataset.open === 'true') { closeModal(); return true; }
    var d = document.getElementById('drawer'); if (d && d.dataset.open === 'true') { closeDrawer(); return true; }
    var f = document.getElementById('fabWrap'); if (f && f.dataset.fab === 'true') { closeFab(); return true; }
    if (page === 'course') { navigate('courses'); return true; }
    if (page === 'qr' || page === 'radar') { navigate('home'); return true; }
    if (page !== 'home') { navigate('home'); return true; }
    return false;
  };

  window.__GC_EAMS_SILENT_SYNC__ = function (kind, raw, manual) {
    try {
      if (kind === 'expired') {
        if (manual) toast('教务免登录会话已过期，点「教务导入」登录一次即可恢复自动更新');
        return;
      }
      var data = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (!data || data.error) {
        if (manual) toast((data && data.error) || '后台更新未取到数据');
        return;
      }
      if (kind === 'timetable') {
        var tt = parseEamsExtract(data);
        if (tt && tt.entries && tt.entries.length) {
          saveTimetable(tt);
          TT.week = liveCurrentWeek(tt);
          syncDesktopWidget();
          render();
          try { storage.setItem('glassclass.eams.lastSync', String(Date.now())); } catch (e) { }
          if (manual) toast('课表已免登录更新（第 ' + TT.week + ' 周）');
        }
      } else if (kind === 'exams') {
        var list = Array.isArray(data.exams) ? data.exams.filter(function (item) {
          var dt = String((item && item.date) || '').trim();
          return /\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(dt) && !/未安排|待定|暂未/.test(dt);
        }) : [];
        if (list.length) {
          saveExams(list);
          syncDesktopWidget();
          render();
          try { storage.setItem('glassclass.eams.lastSync', String(Date.now())); } catch (e) { }
          if (manual) toast('考试日程已免登录更新（' + list.length + ' 门已排期）');
        }
      }
    } catch (e) { }
  };

  window.__GC_OPEN_TAB__ = function (tab) {
    if (tab) navigate(String(tab));
  };

  function dismissSplash() {
    var sp = document.getElementById('splashScreen');
    if (!sp) return;
    var isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
    // 原生 Android 端由 MainActivity 原生 60fps 开屏层接管，Web 层直接退场避免二次遮挡
    if (isJsdom || window.GlassClassHost) {
      sp.classList.add('splash-done');
      if (!isJsdom && sp.parentNode) sp.parentNode.removeChild(sp);
      return;
    }
    setTimeout(function () {
      sp.classList.add('splash-done');
      setTimeout(function () { if (sp && sp.parentNode) sp.parentNode.removeChild(sp); }, 420);
    }, 650);
  }

  initBaroqueCanvas();
  bindModalGestures();
  bindGlassSpecularTouch();
  bindCoverPlateGestures();
  render();
  syncDesktopWidget();
  dismissSplash();
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) {
    restoreAuth();
  } else {
    setTimeout(restoreAuth, 180);
    // 启动 2.5s 后若距离上次同步超过 6 小时且已登录过教务，静默免登录刷新课表与考试
    setTimeout(function () {
      try {
        if (!window.GlassClassHost || !window.GlassClassHost.syncEamsSilent) return;
        if (!readTimetable() && !readExams().length) return;
        var last = Number(storage.getItem('glassclass.eams.lastSync') || '0');
        if (Date.now() - last > 6 * 3600 * 1000) {
          window.GlassClassHost.syncEamsSilent(false);
        }
      } catch (e) { }
    }, 2500);
  }
  window.__GC_TEST__ = {
    get db() { return db; }, get auth() { return AUTH; }, get remote() { return REMOTE; },
    render: render, page: function (p) { page = p; render(); },
    parseQrPayload: parseQrPayload
  };
})();
