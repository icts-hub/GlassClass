(function () {
  function txt(el) {
    var t = el && (el.innerText || el.textContent) || '';
    return t.replace(/\u00a0/g, ' ').replace(/\r/g, '').trim();
  }

  var docs = [document];
  var frames = document.querySelectorAll('iframe');
  for (var i = 0; i < frames.length; i++) {
    try {
      if (frames[i].contentDocument) docs.push(frames[i].contentDocument);
    } catch (e) { }
  }

  var dayRe = /(星期一|星期一|星期一|周一|周二|周三|周四|周五|周六|周日|星期天)/;
  var periodRe = /(第?\s*\d{1,2}\s*节|上午|下午|晚上)/;
  var best = null;
  var bestScore = -1;
  var bodyText = '';

  for (var di = 0; di < docs.length; di++) {
    var doc = docs[di];
    try {
      var body = doc.body;
      if (body) bodyText += '\n' + txt(body).slice(0, 5000);
    } catch (e) { }

    var tables;
    try { tables = doc.querySelectorAll('table'); } catch (e) { continue; }
    for (var ti = 0; ti < tables.length; ti++) {
      var table = tables[ti];
      var rows;
      try { rows = table.rows; } catch (e) { continue; }
      if (!rows || rows.length < 3) continue;

      var cells = [];
      var occ = {};
      var maxCols = 0;
      for (var r = 0; r < rows.length; r++) {
        var row = rows[r];
        var c = 0;
        for (var ci = 0; ci < row.cells.length; ci++) {
          while (occ[r + ',' + c]) c++;
          var cell = row.cells[ci];
          var rs = cell.rowSpan || 1;
          var cs = cell.colSpan || 1;
          var text = txt(cell);
          for (var dr = 0; dr < rs; dr++) {
            for (var dc = 0; dc < cs; dc++) occ[(r + dr) + ',' + (c + dc)] = 1;
          }
          cells.push({ r: r, c: c, rs: rs, cs: cs, text: text });
          c += cs;
        }
        if (c > maxCols) maxCols = c;
      }
      if (maxCols < 4 || cells.length < 8) continue;

      var all = '';
      for (var k = 0; k < cells.length; k++) all += cells[k].text + ' ';
      var score = cells.length;
      if (dayRe.test(all)) score += 1000;
      if (periodRe.test(all)) score += 300;
      if (maxCols >= 6) score += 100;

      if (score > bestScore) {
        bestScore = score;
        best = {
          title: doc.title || document.title,
          url: (doc.location && doc.location.href) || location.href,
          rows: rows.length,
          cols: maxCols,
          cells: cells,
          text: bodyText.slice(0, 6000)
        };
      }
    }
  }

  if (!best) {
    return JSON.stringify({
      error: 'no-table',
      title: document.title,
      url: location.href,
      text: bodyText.slice(0, 3000)
    });
  }
  return JSON.stringify(best);
})()
