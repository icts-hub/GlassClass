/* GlassClass Module: OTA SemVer, Mirror & Dual-Layer Manifest Evaluator */
(function (GC) {
  'use strict';

  function compareSemVer(a, b) {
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
    var u = String(rawUrl || '').trim();
    var m = String(mirrorPrefix || '').trim();
    if (!m || !/^https:\/\//i.test(m)) return u;
    if (/^https:\/\/(github\.com|raw\.githubusercontent\.com|objects\.githubusercontent\.com)\//i.test(u)) {
      if (m.charAt(m.length - 1) !== '/') m += '/';
      return m + u;
    }
    return u;
  }

  function parseGitHubReleaseToManifest(rel, defaultRepo) {
    if (!rel || typeof rel !== 'object') return null;
    var tag = String(rel.tag_name || '').trim().replace(/^v/i, '');
    var out = {
      schema: 1,
      repo: defaultRepo || 'icts-hub/GlassClass',
      versionName: tag,
      versionCode: 0,
      webVersion: tag ? (tag + '.1') : '',
      minNativeCode: 1,
      publishedAt: String(rel.published_at || ''),
      changelog: String(rel.body || ''),
      apk: null,
      web: null
    };
    (rel.assets || []).forEach(function (a) {
      if (!a || !a.name || !a.browser_download_url) return;
      var low = String(a.name).toLowerCase();
      var sha = String(a.digest || '').replace(/^sha256:/i, '');
      if (low.endsWith('.apk') && !out.apk) {
        out.apk = { name: a.name, url: a.browser_download_url, sha256: sha, size: Number(a.size || 0) };
      } else if (low.endsWith('.zip') && low.indexOf('web') > -1 && !out.web) {
        out.web = { name: a.name, url: a.browser_download_url, sha256: sha, size: Number(a.size || 0) };
      }
    });
    return out;
  }

  function evaluateOtaManifest(rawManifest, localVer, defaultRepo) {
    var cur = localVer || { versionCode: 1, versionName: '0.17.0', activeWebVersion: '0.17.0.1' };
    var m = (rawManifest && rawManifest.tag_name && Array.isArray(rawManifest.assets))
      ? parseGitHubReleaseToManifest(rawManifest, defaultRepo)
      : rawManifest;
    if (!m || typeof m !== 'object') return { ok: false, updateKind: 'none', apkAvailable: false, webAvailable: false };
    var curCode = Number(cur.versionCode || 1);
    var curName = String(cur.versionName || '0.17.0');
    var curWeb = String(cur.activeWebVersion || (curName + '.1'));
    var remCode = Number(m.versionCode || 0);
    var remName = String(m.versionName || '').replace(/^v/i, '');
    var remWeb = String(m.webVersion || '').replace(/^v/i, '');
    var remMinNative = Number(m.minNativeCode || 1);
    var apkObj = m.apk || (m.apkUrl ? { url: m.apkUrl, sha256: m.apkSha256 || '', size: Number(m.apkSize || 0) } : null);
    var webObj = m.web || (m.webBundleUrl ? { url: m.webBundleUrl, sha256: m.webSha256 || '', size: Number(m.webSize || 0) } : null);

    var apkAvailable = !!(apkObj && apkObj.url && (
      (remCode > 0 && remCode > curCode) || (remName && compareSemVer(remName, curName) > 0)
    ));
    var webAvailable = !apkAvailable && !!(webObj && webObj.url && remMinNative <= curCode && remWeb && compareSemVer(remWeb, curWeb) > 0);
    var updateKind = apkAvailable ? 'apk' : (webAvailable ? 'web' : 'none');
    return {
      ok: true,
      updateKind: updateKind,
      apkAvailable: apkAvailable,
      webAvailable: webAvailable,
      current: cur,
      remote: m,
      changelog: String(m.changelog || ''),
      publishedAt: String(m.publishedAt || ''),
      apk: apkObj,
      web: webObj
    };
  }

  GC.OtaSemver = {
    compareSemVer: compareSemVer,
    normalizeMirrorUrl: normalizeMirrorUrl,
    parseGitHubReleaseToManifest: parseGitHubReleaseToManifest,
    evaluateOtaManifest: evaluateOtaManifest
  };
})(window.GC = window.GC || {});
