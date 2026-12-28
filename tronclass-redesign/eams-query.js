(function () {
  function done(obj) {
    try { if (window.EamsHost) window.EamsHost.onResult(JSON.stringify(obj)); } catch (e) { }
  }
  function text(v) { return v == null ? '' : String(v); }

  (async function () {
    try {
      var formHtml;
      if (document.forms && document.forms.courseTableForm) {
        formHtml = document.documentElement.outerHTML;
      } else {
        var formResp = await fetch('/eams/courseTableForStd.action', { credentials: 'include' });
        formHtml = await formResp.text();
      }

      var idsMatch = formHtml.match(/ids"\s*,\s*"(\d+)"/);
      var domSemEl = (document.forms && document.forms.courseTableForm)
        ? document.querySelector('input[name="semester.id"], select[name="semester.id"]')
        : null;
      var sem = (domSemEl && domSemEl.value && /^\d+$/.test(String(domSemEl.value).trim()))
        ? String(domSemEl.value).trim()
        : '';
      if (!sem) {
        var semMatch = formHtml.match(/semesterCalendar\([^)]*value\s*:\s*["'](\d+)["']/);
        if (semMatch) sem = semMatch[1];
      }
      if (!sem) {
        var hidden = formHtml.match(/name=["']semester\.id["'][^>]*value=["'](\d+)["']/);
        if (hidden) sem = hidden[1];
      }
      var ids = idsMatch ? idsMatch[1] : '';

      var params = new URLSearchParams();
      params.set('ignoreHead', '1');
      params.set('setting.kind', 'std');
      params.set('startWeek', '');
      if (sem) params.set('semester.id', sem);
      if (ids) params.set('ids', ids);

      var resp = await fetch('/eams/courseTableForStd!courseTable.action', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
        body: params.toString()
      });
      var html = await resp.text();
      if (!/new TaskActivity|manualArrangeCourseTable/.test(html)) {
        done({ error: '未拿到课表数据，请确认已登录且有课表权限' });
        return;
      }

      var unit = Number((html.match(/var unitCount = (\d+)/) || [])[1] || 11);
      var entries = [];
      var re = /var courseName = "([\s\S]*?)";([\s\S]*?)(?=var courseName =|<\/script>)/g;
      var m;
      while ((m = re.exec(html))) {
        var rawName = m[1];
        var block = m[2];
        var roomWeeks = block.match(/"([^"]*)"\s*,\s*"([01]{20,})"/);
        if (!roomWeeks) continue;
        var room = roomWeeks[1].replace(/^\*/, '');
        var bitStr = roomWeeks[2];
        // 树维 EAMS validWeeks 第 0 位是占位 '0'，index 1 对应第 1 周（如第 9-16 周为 index 9..16 为 '1'）
        var weekBase = bitStr.charAt(0) === '1' ? 1 : 0;
        var weeks = [];
        for (var wi = 0; wi < bitStr.length; wi++) {
          var wNum = wi + weekBase;
          if (bitStr.charAt(wi) === '1' && wNum >= 1 && wNum <= 60) weeks.push(wNum);
        }
        var pre = html.slice(Math.max(0, m.index - 1800), m.index);
        var tblock = pre.slice(pre.lastIndexOf('var teachers ='));
        var names = [];
        var tmatches = tblock.matchAll(/name:\s*"([^"]+)"/g);
        var tm;
        while ((tm = tmatches.next()) && !tm.done) {
          if (names.indexOf(tm.value[1]) === -1) names.push(tm.value[1]);
        }
        var indexes = [];
        var im;
        var ire = /index\s*=\s*(\d+)\s*\*\s*unitCount\s*\+\s*(\d+)/g;
        while ((im = ire.exec(block))) indexes.push(Number(im[1]) * unit + Number(im[2]));
        if (!indexes.length) continue;

        var byDay = {};
        indexes.forEach(function (idx) {
          var day = Math.floor(idx / unit);
          var period = idx % unit + 1;
          if (!byDay[day]) byDay[day] = [];
          byDay[day].push(period);
        });

        var name = rawName.replace(/\s*\([A-Z0-9.\-]+\)\s*$/, '').trim();
        Object.keys(byDay).forEach(function (day) {
          var ps = byDay[day].filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, b) { return a - b; });
          var start = ps[0], end = ps[0];
          for (var pi = 1; pi <= ps.length; pi++) {
            if (pi < ps.length && ps[pi] === end + 1) { end = ps[pi]; continue; }
            entries.push({
              name: name, room: room, teacher: names.join(','),
              weekday: Number(day) + 1, start: start, end: end,
              weeks: weeks.slice()
            });
            if (pi < ps.length) { start = ps[pi]; end = ps[pi]; }
          }
        });
      }

      var dedup = {};
      entries = entries.filter(function (e) {
        var key = [e.name, e.room, e.weekday, e.start, e.end, e.weeks.join(',')].join('|');
        if (dedup[key]) return false;
        dedup[key] = 1;
        return true;
      });

      var total = 20;
      entries.forEach(function (e) {
        e.weeks.forEach(function (w) { if (w > total) total = w; });
      });

      function parseTeachingWeek(rawHtml) {
        if (!rawHtml) return 0;
        // 剥离脚本、样式与下拉框，绝不误把周次选择器里的“第1周”或通知公告当成当前教学周
        var plain = String(rawHtml)
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
          .replace(/<select[\s\S]*?<\/select>/gi, ' ')
          .replace(/<option[\s\S]*?<\/option>/gi, ' ')
          .replace(/<[^>]+>/g, ' ')
          .replace(/&nbsp;/gi, ' ')
          .replace(/\s+/g, ' ');
        var cm = plain.match(/第\s*(\d{1,2})\s*教学周/)
          || plain.match(/(?:当前|本)\s*(?:为|是)?\s*第?\s*(\d{1,2})\s*教学周/)
          || plain.match(/教学周\s*[:：]?\s*第?\s*(\d{1,2})\s*周?/);
        if (cm) {
          var num = Number(cm[1]);
          if (num >= 1 && num <= 30) return num;
        }
        return 0;
      }

      var detectedWeek = 0;
      var welcomePaths = ['/eams/home!welcome.action', '/eams/homeExt.action'];
      for (var wi2 = 0; wi2 < welcomePaths.length && !detectedWeek; wi2++) {
        try {
          var wResp = await fetch(welcomePaths[wi2], { credentials: 'include' });
          if (wResp && wResp.ok) {
            var wHtml = await wResp.text();
            if (!/ids\.chd\.edu\.cn|pwdEncryptSalt|用户登录/.test(wHtml)) {
              detectedWeek = parseTeachingWeek(wHtml);
            }
          }
        } catch (e) { }
      }
      if (!detectedWeek && document.body) {
        detectedWeek = parseTeachingWeek(document.body.innerHTML || '');
      }
      var weekDetected = detectedWeek >= 1;
      var current = weekDetected ? detectedWeek : 1;
      if (total < current) total = current;

      if (!entries.length) {
        done({ error: '课表里没有识别到课程，请确认本学期有课' });
        return;
      }
      done({
        entries: entries,
        currentWeek: current,
        weekDetected: weekDetected,
        semesterId: sem || '',
        totalWeeks: total,
        weekSchema: 2,
        title: '教务课表',
        url: location.href
      });
    } catch (e) {
      done({ error: '课表读取失败：' + (e && e.message ? e.message : e) });
    }
  })();
})();
