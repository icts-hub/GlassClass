/* 从高校教务系统（树维 EAMS / 正方 / 强智）提取空闲教室列表 */
(function (root) {
  function clean(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  function inferBuilding(roomName, rawBuilding) {
    var b = clean(rawBuilding);
    if (b) return b;
    var r = clean(roomName);
    var m = r.match(/^([A-Za-z]{1,4}|[\u4e00-\u9fa5]{2,8}(?:楼|馆|区|院))/);
    return m ? m[1].toUpperCase() : '综合教学楼';
  }

  function parseFreeRoomTableDoc(doc) {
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
        if (cand.some(function (h) { return /教室|场地|房号/.test(h); }) &&
            cand.some(function (h) { return /教学楼|楼宇|校区|容量|座位|类型|状态|空闲/.test(h); })) {
          headerRowIdx = hr;
          headers = cand;
          break;
        }
      }
      if (!headers.length) headers = Array.from(rows[0].querySelectorAll('th,td')).map(function (c) { return clean(c.textContent); });
      var idxRoom = headers.findIndex(function (h) { return /教室名称|教室号|教室|场地/.test(h) && !/类型|容量|编号/.test(h); });
      if (idxRoom < 0) idxRoom = headers.findIndex(function (h) { return /教室|场地/.test(h); });
      var idxBuilding = headers.findIndex(function (h) { return /教学楼|楼宇|楼栋|所在楼/.test(h); });
      var idxCampus = headers.findIndex(function (h) { return /校区/.test(h); });
      var idxSeats = headers.findIndex(function (h) { return /容量|座位|人数/.test(h); });
      var idxType = headers.findIndex(function (h) { return /类型|类别|用途/.test(h); });
      var idxSlot = headers.findIndex(function (h) { return /空闲|节次|时段|状态/.test(h); });
      if (idxRoom < 0) continue;

      var out = [];
      var seen = {};
      for (var r = headerRowIdx + 1; r < rows.length; r++) {
        var cells = Array.from(rows[r].querySelectorAll('td')).map(function (c) { return clean(c.textContent); });
        if (cells.length < 2) continue;
        var name = clean(cells[idxRoom]).replace(/^\*/, '');
        if (!name || /没有|暂无|合计|总计|共\d+条/.test(name)) continue;
        var building = inferBuilding(name, idxBuilding >= 0 ? cells[idxBuilding] : '');
        var campus = idxCampus >= 0 ? clean(cells[idxCampus]) : '';
        var seatsNum = idxSeats >= 0 ? parseInt(String(cells[idxSeats] || '').replace(/[^\d]/g, ''), 10) : 0;
        var type = idxType >= 0 ? clean(cells[idxType]) : '多媒体教室';
        var slot = idxSlot >= 0 ? clean(cells[idxSlot]) : '当前时段空闲';
        var key = building + '|' + name;
        if (seen[key]) continue;
        seen[key] = true;
        out.push({
          room: name,
          building: building,
          campus: campus,
          seats: isNaN(seatsNum) ? 0 : seatsNum,
          type: type || '多媒体教室',
          slot: slot || '空闲'
        });
      }
      if (out.length > best.length) best = out;
    }
    return best;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { parseFreeRoomTableDoc: parseFreeRoomTableDoc };
    return;
  }
  if (root) root.__GC_PARSE_EAMS_FREEROOMS__ = parseFreeRoomTableDoc;

  (async function runInEams() {
    function send(obj) {
      if (window.EamsHost && window.EamsHost.onResult) {
        window.EamsHost.onResult(JSON.stringify(obj));
      }
    }
    function scanWindow(w) {
      try {
        var res = parseFreeRoomTableDoc(w.document);
        if (res.length) return res;
        for (var i = 0; i < w.frames.length; i++) {
          try {
            var sub = parseFreeRoomTableDoc(w.frames[i].document);
            if (sub.length) return sub;
          } catch (e) { }
        }
      } catch (e) { }
      return [];
    }

    try {
      var rooms = scanWindow(window);
      if (!rooms.length) {
        var origin = location.origin || '';
        var candidates = [
          origin + '/eams/classroom/apply/free.action',
          origin + '/eams/classroom/apply/free!search.action',
          origin + '/eams/freeClassroom.action'
        ];
        // Also inspect menu links on current page for 空教室 / 教室查询
        try {
          var links = Array.from(document.querySelectorAll('a[href]'));
          links.forEach(function (a) {
            var t = clean(a.textContent);
            if (/空教室|空闲教室|教室借用|教室查询/.test(t) && a.href && candidates.indexOf(a.href) < 0) {
              candidates.unshift(a.href);
            }
          });
        } catch (e) { }
        for (var i = 0; i < candidates.length; i++) {
          try {
            var resp = await fetch(candidates[i], { credentials: 'include' });
            if (!resp.ok) continue;
            var html = await resp.text();
            var doc = new DOMParser().parseFromString(html, 'text/html');
            var found = parseFreeRoomTableDoc(doc);
            if (found.length) { rooms = found; break; }
          } catch (e) { }
        }
      }
      if (!rooms.length) {
        send({ error: '当前页未识别到空教室表格，请先在教务菜单打开「空教室查询」并点查询后再试' });
        return;
      }
      send({
        kind: 'freerooms',
        fetchedAt: new Date().toISOString(),
        rooms: rooms
      });
    } catch (e) {
      send({ error: '空教室提取异常：' + (e && e.message ? e.message : '未知错误') });
    }
  })();
})(typeof window !== 'undefined' ? window : null);
