/* 从树维/正方/强智等高校教务系统提取考试安排（支持当前页表格 + 自动抓取标准考试接口） */
(async function () {
  function send(obj) {
    if (window.EamsHost && window.EamsHost.onResult) {
      window.EamsHost.onResult(JSON.stringify(obj));
    }
  }
  function clean(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  function parseTableDoc(doc) {
    var tables = Array.from(doc.querySelectorAll('table'));
    var best = [];
    for (var ti = 0; ti < tables.length; ti++) {
      var rows = Array.from(tables[ti].querySelectorAll('tr'));
      if (rows.length < 2) continue;
      var headerRowIdx = 0;
      var headers = [];
      for (var hr = 0; hr < Math.min(3, rows.length); hr++) {
        var cand = Array.from(rows[hr].querySelectorAll('th,td')).map(function (c) { return clean(c.textContent); });
        if (cand.some(function (h) { return /课程名称|课程名|考试科目|科目|考试时间|考试日期|考场/.test(h); })) {
          headerRowIdx = hr;
          headers = cand;
          break;
        }
      }
      if (!headers.length) headers = Array.from(rows[0].querySelectorAll('th,td')).map(function (c) { return clean(c.textContent); });
      var idxCourse = headers.findIndex(function (h) { return /课程名称|课程名|考试科目|科目名称|科目/.test(h); });
      if (idxCourse < 0) {
        idxCourse = headers.findIndex(function (h) { return /课程/.test(h) && !/序号|编号|代码|号|学分|类别|性质/.test(h); });
      }
      var idxDate = headers.findIndex(function (h) { return /考试日期|日期/.test(h); });
      var idxTime = headers.findIndex(function (h) { return /考试时间|考试安排|时间|安排/.test(h); });
      var idxRoom = headers.findIndex(function (h) { return /考试地点|考场|教室|地点/.test(h); });
      var idxSeat = headers.findIndex(function (h) { return /座位号|座号/.test(h); });
      var idxType = headers.findIndex(function (h) { return /考试类型|考试类别|考试方式|考核|批次/.test(h); });
      if (idxCourse < 0 || (idxDate < 0 && idxTime < 0)) continue;
      var out = [];
      var skipped = 0;
      for (var r = headerRowIdx + 1; r < rows.length; r++) {
        var cells = Array.from(rows[r].querySelectorAll('td')).map(function (c) { return clean(c.textContent); });
        if (cells.length < 2) continue;
        var course = cells[idxCourse] || '';
        // 防止部分教务表因隐藏列或错位误读到“课程序号”（如 25XK1710.08）
        var looksLikeCode = /^[A-Za-z0-9._-]{4,}$/.test(course) && !/[\u4e00-\u9fa5]/.test(course);
        if (looksLikeCode) {
          var nextCell = cells[idxCourse + 1] || '';
          if (nextCell && !/^(期末|期中|补考|缓考|正常)/.test(nextCell)) {
            course = nextCell;
          } else {
            for (var ci = 0; ci < Math.min(cells.length, 4); ci++) {
              if (ci === idxCourse) continue;
              if (/[\u4e00-\u9fa5]/.test(cells[ci]) && !/^(期末|期中|补考|缓考|正常|时间未安排|地点未安排)/.test(cells[ci])) {
                course = cells[ci];
                break;
              }
            }
          }
        }
        if (!course || /没有|暂无|合计/.test(course)) continue;
        var rawDate = idxDate >= 0 ? (cells[idxDate] || '') : '';
        var rawTime = idxTime >= 0 ? (cells[idxTime] || '') : '';
        var combined = (rawDate + ' ' + rawTime).trim();
        // 过滤掉未安排时间的考试（例如“时间未安排”或没有具体日期）
        if (/未安排|待定|暂未/.test(combined)) { skipped++; continue; }
        var dm = combined.match(/(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})/);
        var tm = combined.match(/(\d{1,2}):(\d{2})(?:\s*[-~至]\s*(\d{1,2}):(\d{2}))?/);
        if (!dm) { skipped++; continue; }
        var dateIso = dm[1] + '-' + ('0' + dm[2]).slice(-2) + '-' + ('0' + dm[3]).slice(-2);
        var timeRange = tm ? (('0' + tm[1]).slice(-2) + ':' + tm[2] + (tm[3] ? '-' + ('0' + tm[3]).slice(-2) + ':' + tm[4] : '')) : '';
        var room = idxRoom >= 0 ? (cells[idxRoom] || '') : '';
        if (/未安排/.test(room)) room = '';
        var seat = idxSeat >= 0 ? (cells[idxSeat] || '') : '';
        if (/未安排/.test(seat)) seat = '';
        out.push({
          course: course,
          date: dateIso,
          time: timeRange,
          startIso: dateIso + 'T' + (tm ? (('0' + tm[1]).slice(-2) + ':' + tm[2]) : '09:00'),
          room: room,
          seat: seat,
          type: idxType >= 0 ? (cells[idxType] || '') : ''
        });
      }
      if (out.length > best.length) { best = out; best._skipped = skipped; }
    }
    return best;
  }

  function scanWindow(w) {
    try {
      var res = parseTableDoc(w.document);
      if (res.length) return res;
      for (var i = 0; i < w.frames.length; i++) {
        try {
          var sub = parseTableDoc(w.frames[i].document);
          if (sub.length) return sub;
        } catch (e) { }
      }
    } catch (e) { }
    return [];
  }

  function mergeExams(target, incoming) {
    if (!Array.isArray(incoming) || !incoming.length) return target;
    var map = {};
    target.forEach(function (it) {
      var k = [clean(it.course), clean(it.date), clean(it.time)].join('|');
      map[k] = it;
    });
    incoming.forEach(function (it) {
      if (!it || !it.course || !it.date) return;
      var k = [clean(it.course), clean(it.date), clean(it.time)].join('|');
      if (!map[k]) {
        map[k] = it;
        target.push(it);
      } else {
        var prev = map[k];
        if (!prev.room && it.room) prev.room = it.room;
        if (!prev.seat && it.seat) prev.seat = it.seat;
        if (!prev.type && it.type) prev.type = it.type;
        if (!prev.time && it.time) prev.time = it.time;
      }
    });
    return target;
  }

  function extractBatchIds(doc) {
    var ids = [];
    if (!doc || !doc.querySelectorAll) return ids;
    var opts = Array.from(doc.querySelectorAll('select[name*="examBatch"] option[value]'));
    opts.forEach(function (opt) {
      var v = clean(opt.value);
      if (v && /^\d+$/.test(v) && ids.indexOf(v) < 0) ids.push(v);
    });
    return ids.slice(0, 12);
  }

  try {
    var exams = [];
    var skippedTotal = 0;
    var seenBatches = {};
    var curExams = scanWindow(window);
    if (curExams.length) {
      mergeExams(exams, curExams);
      skippedTotal += curExams._skipped || 0;
    }

    var origin = location.origin;
    var parser = new DOMParser();

    async function fetchBatchList(batchIds) {
      for (var bi = 0; bi < batchIds.length; bi++) {
        var bid = batchIds[bi];
        if (seenBatches[bid]) continue;
        seenBatches[bid] = 1;
        try {
          var rb = await fetch(origin + '/eams/stdExamTable!examTable.action?examBatch.id=' + encodeURIComponent(bid), { credentials: 'include' });
          if (!rb.ok) continue;
          var dbDoc = parser.parseFromString(await rb.text(), 'text/html');
          var pb = parseTableDoc(dbDoc);
          if (pb.length) {
            mergeExams(exams, pb);
            skippedTotal += pb._skipped || 0;
          }
        } catch (e) { }
      }
    }

    // 若当前页就是考试批次页，顺便拉齐全部批次（避免期中/结课/期末只导出一批）
    var localBatches = extractBatchIds(document);
    if (localBatches.length > 1) {
      await fetchBatchList(localBatches);
    }

    if (!exams.length) {
      var candidates = [
        origin + '/eams/stdExamTable.action',
        origin + '/eams/stdExamTable!examTable.action',
        origin + '/eams/myExamTable.action'
      ];
      // 同时扫描页面菜单里的考试链接
      Array.from(document.querySelectorAll('a[href]')).forEach(function (a) {
        if (/考试|考场/.test(a.textContent || '') && /exam/i.test(a.getAttribute('href') || '')) {
          try { candidates.unshift(new URL(a.getAttribute('href'), location.href).href); } catch (e) { }
        }
      });
      for (var ci = 0; ci < candidates.length; ci++) {
        try {
          var resp = await fetch(candidates[ci], { credentials: 'include' });
          if (!resp.ok) continue;
          var html = await resp.text();
          var doc = parser.parseFromString(html, 'text/html');
          var parsed = parseTableDoc(doc);
          if (parsed.length) {
            mergeExams(exams, parsed);
            skippedTotal += parsed._skipped || 0;
          }
          var batchIds = extractBatchIds(doc);
          if (batchIds.length) {
            await fetchBatchList(batchIds);
          }
          if (exams.length) break;
        } catch (e) { }
      }
    }
    if (!exams.length) {
      send({ kind: 'exams', error: '当前页面未识别到考试安排表，请先在教务系统进入「我的考试」页面后再点导入考试' });
      return;
    }
    send({ kind: 'exams', title: document.title || '教务考试安排', exams: exams, skipped: skippedTotal });
  } catch (err) {
    send({ kind: 'exams', error: '考试提取失败：' + (err && err.message ? err.message : err) });
  }
})();
