/* 从树维/正方/强智等高校教务系统提取历年/学期成绩单（支持当前页表格 + 自动抓取标准成绩接口） */
(function (root) {
  function clean(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  function parseScoreNum(raw) {
    var s = clean(raw);
    if (!s) return NaN;
    var num = parseFloat(s.replace(/[^\d.-]/g, ''));
    if (!isNaN(num) && num >= 0 && num <= 150) return num;
    if (/优秀|优|^A\+?$|^A-$/i.test(s)) return 95;
    if (/良好|良|^B\+?$/i.test(s)) return 85;
    if (/中等|中|^B-$|^C\+?$/i.test(s)) return 75;
    if (/及格|合格|通过|^C$|^D$|^P$/i.test(s)) return 65;
    if (/不及格|不合格|未通过|^F$/i.test(s)) return 50;
    return NaN;
  }

  function parseGradeTableDoc(doc) {
    if (!doc || !doc.querySelectorAll) return [];
    var tables = Array.from(doc.querySelectorAll('table'));
    var best = [];
    for (var ti = 0; ti < tables.length; ti++) {
      var rows = Array.from(tables[ti].querySelectorAll('tr'));
      if (rows.length < 2) continue;
      var headerRowIdx = 0;
      var headers = [];
      for (var hr = 0; hr < Math.min(3, rows.length); hr++) {
        var cand = Array.from(rows[hr].querySelectorAll('th,td')).map(function (c) { return clean(c.textContent); });
        if (cand.some(function (h) { return /课程名称|课程名|科目/.test(h); }) &&
            cand.some(function (h) { return /成绩|最终|总评|学分|绩点/.test(h); })) {
          headerRowIdx = hr;
          headers = cand;
          break;
        }
      }
      if (!headers.length) headers = Array.from(rows[0].querySelectorAll('th,td')).map(function (c) { return clean(c.textContent); });
      var idxName = headers.findIndex(function (h) { return /课程名称|课程名|科目名称/.test(h); });
      if (idxName < 0) {
        idxName = headers.findIndex(function (h) { return /课程/.test(h) && !/序号|编号|代码|号|学分|类别|性质/.test(h); });
      }
      var idxTerm = headers.findIndex(function (h) { return /学年学期|学期/.test(h); });
      var idxCredit = headers.findIndex(function (h) { return /学分/.test(h) && !/绩点/.test(h); });
      var idxCat = headers.findIndex(function (h) { return /课程类别|课程性质|修读性质|性质|类别/.test(h); });
      var idxGpa = headers.findIndex(function (h) { return /绩点|GPA/i.test(h); });
      var idxScore = headers.findIndex(function (h) { return /最终|总评成绩|总成绩/.test(h); });
      if (idxScore < 0) {
        idxScore = headers.findIndex(function (h) { return /成绩|分数/.test(h) && !/平时|期中|实验|绩点|补考|说明/.test(h); });
      }
      if (idxScore < 0) {
        idxScore = headers.findIndex(function (h) { return /成绩/.test(h) && !/绩点/.test(h); });
      }
      if (idxName < 0 || idxScore < 0) continue;

      var out = [];
      var seen = {};
      for (var r = headerRowIdx + 1; r < rows.length; r++) {
        var cells = Array.from(rows[r].querySelectorAll('td')).map(function (c) { return clean(c.textContent); });
        if (cells.length < 2) continue;
        var name = cells[idxName] || '';
        var looksLikeCode = /^[A-Za-z0-9._-]{4,}$/.test(name) && !/[\u4e00-\u9fa5]/.test(name);
        if (looksLikeCode && cells[idxName + 1] && /[\u4e00-\u9fa5]/.test(cells[idxName + 1])) {
          name = cells[idxName + 1];
        }
        if (!name || /没有|暂无|合计|总计|平均/.test(name)) continue;
        var score = parseScoreNum(cells[idxScore]);
        if (isNaN(score)) continue;
        var credits = idxCredit >= 0 ? parseFloat(String(cells[idxCredit] || '').replace(/[^\d.]/g, '')) : 2;
        if (isNaN(credits) || credits <= 0) credits = 2;
        var gpa = idxGpa >= 0 ? parseFloat(String(cells[idxGpa] || '').replace(/[^\d.]/g, '')) : NaN;
        var term = idxTerm >= 0 ? (cells[idxTerm] || '') : '';
        if (!term) term = '当前学期';
        var category = idxCat >= 0 ? (cells[idxCat] || '') : '';
        var key = term + '|' + name;
        if (seen[key]) continue;
        seen[key] = true;
        out.push({
          id: 'eg_' + out.length + '_' + Math.abs(name.length * 31 + Math.round(score)),
          term: term,
          name: name,
          credits: Math.round(credits * 10) / 10,
          score: Math.round(score * 10) / 10,
          gpa: isNaN(gpa) ? null : Math.round(gpa * 100) / 100,
          category: category || '专业课'
        });
      }
      if (out.length > best.length) best = out;
    }
    return best;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { parseGradeTableDoc: parseGradeTableDoc, parseScoreNum: parseScoreNum };
    return;
  }
  if (root) {
    root.__GC_PARSE_EAMS_GRADES__ = parseGradeTableDoc;
  }

  (async function runInEams() {
    function send(obj) {
      if (window.EamsHost && window.EamsHost.onResult) {
        window.EamsHost.onResult(JSON.stringify(obj));
      }
    }
    function scanWindow(w) {
      try {
        var res = parseGradeTableDoc(w.document);
        if (res.length) return res;
        for (var i = 0; i < w.frames.length; i++) {
          try {
            var sub = parseGradeTableDoc(w.frames[i].document);
            if (sub.length) return sub;
          } catch (e) { }
        }
      } catch (e) { }
      return [];
    }

    try {
      var grades = scanWindow(window);
      if (!grades.length && typeof fetch === 'function') {
        var origin = location.origin;
        var candidates = [
          origin + '/eams/teach/grade/course/person!historyCourseGrade.action?projectType=MAJOR',
          origin + '/eams/teach/grade/course/person!search.action',
          origin + '/eams/teach/grade/course/person.action'
        ];
        Array.from(document.querySelectorAll('a[href]')).forEach(function (a) {
          if (/成绩/.test(a.textContent || '') && /grade|score|cj/i.test(a.getAttribute('href') || '')) {
            try { candidates.unshift(new URL(a.getAttribute('href'), location.href).href); } catch (e) { }
          }
        });
        var parser = new DOMParser();
        for (var ci = 0; ci < candidates.length; ci++) {
          try {
            var resp = await fetch(candidates[ci], { credentials: 'include' });
            if (!resp.ok) continue;
            var html = await resp.text();
            var doc = parser.parseFromString(html, 'text/html');
            var parsed = parseGradeTableDoc(doc);
            if (parsed.length) { grades = parsed; break; }
          } catch (e) { }
        }
      }
      if (!grades.length) {
        send({ kind: 'grades', error: '当前页面未识别到成绩单表格，请先在教务系统进入「我的成绩」页面后再点导入成绩' });
        return;
      }
      send({ kind: 'grades', title: document.title || '教务成绩单', grades: grades });
    } catch (err) {
      send({ kind: 'grades', error: '成绩提取失败：' + (err && err.message ? err.message : err) });
    }
  })();
})(typeof window !== 'undefined' ? window : null);
