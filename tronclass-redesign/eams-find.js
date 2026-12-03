(function () {
  function txt(el) {
    var t = el && (el.innerText || el.textContent || el.title || '') || '';
    return t.replace(/\s+/g, ' ').trim();
  }
  function abs(href) {
    try { return new URL(href, location.href).href; } catch (e) { return ''; }
  }
  var urls = [];
  var seen = {};
  var docs = [document];
  var frames = document.querySelectorAll('iframe');
  for (var i = 0; i < frames.length; i++) {
    try { if (frames[i].contentDocument) docs.push(frames[i].contentDocument); } catch (e) { }
  }
  for (var di = 0; di < docs.length; di++) {
    var doc = docs[di];
    var nodes;
    try { nodes = doc.querySelectorAll('a[href], area[href], form[action]'); } catch (e) { continue; }
    for (var j = 0; j < nodes.length; j++) {
      var el = nodes[j];
      var href = abs(el.getAttribute('href') || el.getAttribute('action') || '');
      var label = txt(el);
      var hay = (label + ' ' + href).toLowerCase();
      if (!href || seen[href]) continue;
      if (/(课表|课程表|排课|schedule|coursetable|course_table|wdkb|kbapp)/i.test(hay) &&
          !/(退出|登录|logout|我的账户)/i.test(label)) {
        seen[href] = 1;
        urls.push({ text: label || href, href: href });
      }
    }
  }
  return JSON.stringify({ page: location.href, urls: urls.slice(0, 30) });
})()
