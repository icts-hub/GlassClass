/* GlassClass Module: Page & Section Error Boundary */
(function (GC) {
  'use strict';

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function safeRenderHtml(sectionName, renderFn, onError) {
    try {
      return renderFn();
    } catch (err) {
      var msg = (err && (err.message || String(err))) || '未知渲染错误';
      var stack = (err && err.stack) ? String(err.stack).split('\n').slice(0, 4).join(' | ') : '';
      if (typeof onError === 'function') {
        try { onError(sectionName, msg, stack); } catch (e2) { }
      }
      return '<div class="ap-card err-boundary-card" role="alert" data-err-section="' + escHtml(sectionName) + '">' +
        '<div class="err-boundary-hd"><strong>模块异常已隔离 · ' + escHtml(sectionName) + '</strong>' +
        '<span class="pill-tag is-warn">安全兜底</span></div>' +
        '<p class="err-boundary-msg">' + escHtml(msg) + '</p>' +
        '<div class="err-boundary-actions">' +
          '<button type="button" class="mini is-solid" data-act="err-retry-render">重新渲染</button>' +
          '<button type="button" class="mini is-neutral" data-act="export-diagnostics">导出诊断</button>' +
        '</div>' +
      '</div>';
    }
  }

  GC.ErrorBoundary = {
    safeRenderHtml: safeRenderHtml
  };
})(window.GC = window.GC || {});
