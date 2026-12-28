/* GlassClass Module: Storage Manager, Quota Guard, LRU Cache & IndexedDB Media Offload */
(function (GC) {
  'use strict';

  var ALL_STORAGE_KEYS = [
    'glassclass.db.v1',
    'glassclass.wallpaper.v1',
    'glassclass.palette.v1',
    'glassclass.timetable.v1',
    'glassclass.exams.v1',
    'glassclass.reminders.v1',
    'glassclass.grades.v1',
    'glassclass.receipts.v1',
    'glassclass.hwprefs.v1',
    'glassclass.flashcards.v1',
    'glassclass.ai.v1',
    'glassclass.notephotos.v1',
    'glassclass.swr.v1',
    'glassclass.offline_cw.v1',
    'glassclass.freerooms.v1',
    'glassclass.schedule.v1',
    'glassclass.onboard.v1',
    'glassclass.reader.v1',
    'glassclass.sprint.v1',
    'glassclass.term_archives.v1',
    'glassclass.course_cache.v1',
    'glassclass.diff_snap.v1',
    'glassclass.diff_badges.v1',
    'glassclass.course_prefs.v1',
    'glassclass.school_adapter.v1',
    'glassclass.draft.note.v1',
    'glassclass.draft.hw.v1',
    'glassclass.ota.lastCheck',
    'glassclass.ota.dismissed',
    'glassclass.sandbox.v1'
  ];

  var CACHE_ONLY_KEYS = [
    'glassclass.swr.v1',
    'glassclass.course_cache.v1',
    'glassclass.freerooms.v1',
    'glassclass.diff_snap.v1',
    'glassclass.diff_badges.v1'
  ];

  var MEDIA_KEYS = [
    'glassclass.wallpaper.v1',
    'glassclass.notephotos.v1'
  ];

  var QUOTA_ESTIMATE_BYTES = 5 * 1024 * 1024;
  var COURSE_CACHE_KEY = 'glassclass.course_cache.v1';
  var COURSE_CACHE_MAX = 12;

  function byteLen(str) {
    if (!str) return 0;
    return String(str).length * 2;
  }

  function pruneCourseCache(storage, maxEntries) {
    if (!storage) return 0;
    var limit = typeof maxEntries === 'number' ? maxEntries : COURSE_CACHE_MAX;
    try {
      var raw = storage.getItem(COURSE_CACHE_KEY);
      if (!raw) return 0;
      var map = JSON.parse(raw);
      if (!map || typeof map !== 'object') return 0;
      var keys = Object.keys(map);
      if (keys.length <= limit) return 0;
      keys.sort(function (a, b) {
        return Number((map[b] && map[b].at) || 0) - Number((map[a] && map[a].at) || 0);
      });
      var next = {};
      for (var i = 0; i < Math.min(limit, keys.length); i++) next[keys[i]] = map[keys[i]];
      var removed = keys.length - Object.keys(next).length;
      if (limit <= 0) storage.removeItem(COURSE_CACHE_KEY);
      else storage.setItem(COURSE_CACHE_KEY, JSON.stringify(next));
      return removed;
    } catch (e) {
      try { storage.removeItem(COURSE_CACHE_KEY); } catch (e2) { }
      return 1;
    }
  }

  function safeSetItem(storage, key, value) {
    if (!storage) return false;
    try {
      storage.setItem(key, value);
      return true;
    } catch (err) {
      // QuotaExceededError recovery: progressively evict caches
      try {
        pruneCourseCache(storage, 4);
        storage.setItem(key, value);
        return true;
      } catch (err2) {
        try {
          storage.removeItem(COURSE_CACHE_KEY);
          storage.removeItem('glassclass.swr.v1');
          storage.removeItem('glassclass.freerooms.v1');
          storage.setItem(key, value);
          return true;
        } catch (err3) {
          return false;
        }
      }
    }
  }

  function getUsageStats(storage) {
    var total = 0, media = 0, cache = 0, core = 0;
    var breakdown = [];
    if (storage) {
      var seen = {};
      var keys = ALL_STORAGE_KEYS.slice();
      try {
        for (var i = 0; i < storage.length; i++) {
          var k = storage.key(i);
          if (k && k.indexOf('glassclass.') === 0 && keys.indexOf(k) < 0) keys.push(k);
        }
      } catch (e) { }
      keys.forEach(function (k) {
        if (seen[k]) return;
        seen[k] = true;
        var val = '';
        try { val = storage.getItem(k) || ''; } catch (e) { }
        if (!val) return;
        var bytes = byteLen(k) + byteLen(val);
        total += bytes;
        if (MEDIA_KEYS.indexOf(k) >= 0) media += bytes;
        else if (CACHE_ONLY_KEYS.indexOf(k) >= 0) cache += bytes;
        else core += bytes;
        breakdown.push({ key: k, bytes: bytes });
      });
    }
    breakdown.sort(function (a, b) { return b.bytes - a.bytes; });
    return {
      totalBytes: total,
      mediaBytes: media,
      cacheBytes: cache,
      coreBytes: core,
      quotaBytes: QUOTA_ESTIMATE_BYTES,
      pct: Math.min(100, Math.round((total / QUOTA_ESTIMATE_BYTES) * 100)),
      topKeys: breakdown.slice(0, 5)
    };
  }

  function clearCachesOnly(storage) {
    var before = getUsageStats(storage).totalBytes;
    if (storage) {
      CACHE_ONLY_KEYS.forEach(function (k) {
        try { storage.removeItem(k); } catch (e) { }
      });
    }
    var after = getUsageStats(storage).totalBytes;
    return Math.max(0, before - after);
  }

  /* IndexedDB Media Offload (frees localStorage 5MB quota from base64 covers & note photos) */
  var IDB_NAME = 'glassclass_media_v1';
  var IDB_STORE = 'blobs';
  var idbDb = null;
  var idbReady = false;
  var memBlobs = {};

  function openMediaDb(cb) {
    if (idbDb) { if (cb) cb(idbDb); return; }
    if (typeof indexedDB === 'undefined') { if (cb) cb(null); return; }
    try {
      var req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = function (ev) {
        var db = ev.target.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      };
      req.onsuccess = function (ev) {
        idbDb = ev.target.result;
        idbReady = true;
        if (cb) cb(idbDb);
      };
      req.onerror = function () { if (cb) cb(null); };
    } catch (e) {
      if (cb) cb(null);
    }
  }

  function putMediaBlob(key, value, onDone) {
    if (value == null || value === '') {
      delete memBlobs[key];
    } else {
      memBlobs[key] = value;
    }
    openMediaDb(function (db) {
      if (!db) { if (onDone) onDone(false); return; }
      try {
        var tx = db.transaction(IDB_STORE, 'readwrite');
        var st = tx.objectStore(IDB_STORE);
        if (value == null || value === '') st.delete(key);
        else st.put(value, key);
        tx.oncomplete = function () { if (onDone) onDone(true); };
        tx.onerror = function () { if (onDone) onDone(false); };
      } catch (e) {
        if (onDone) onDone(false);
      }
    });
  }

  function getMediaBlobSync(key, fallbackStorage, legacyKey) {
    if (Object.prototype.hasOwnProperty.call(memBlobs, key)) return memBlobs[key];
    if (fallbackStorage && legacyKey) {
      try {
        var raw = fallbackStorage.getItem(legacyKey);
        if (raw) {
          memBlobs[key] = raw;
          return raw;
        }
      } catch (e) { }
    }
    return '';
  }

  function hydrateMediaFromIdb(storage, onHydrated) {
    openMediaDb(function (db) {
      if (!db) { if (onHydrated) onHydrated(false); return; }
      try {
        var tx = db.transaction(IDB_STORE, 'readonly');
        var st = tx.objectStore(IDB_STORE);
        var loaded = 0;
        var checkDone = function () {
          loaded++;
          if (loaded === 2) {
            // Lazy-migrate legacy localStorage media into IndexedDB to free quota
            try {
              var legWp = storage && storage.getItem('glassclass.wallpaper.v1');
              if (legWp && !memBlobs.wallpaper) {
                memBlobs.wallpaper = legWp;
                putMediaBlob('wallpaper', legWp, function (ok) {
                  if (ok && storage) { try { storage.removeItem('glassclass.wallpaper.v1'); } catch (e) { } }
                });
              }
              var legNp = storage && storage.getItem('glassclass.notephotos.v1');
              if (legNp && !memBlobs.notephotos) {
                memBlobs.notephotos = legNp;
                putMediaBlob('notephotos', legNp, function (ok) {
                  if (ok && storage) { try { storage.removeItem('glassclass.notephotos.v1'); } catch (e) { } }
                });
              }
            } catch (e) { }
            if (onHydrated) onHydrated(true);
          }
        };
        var r1 = st.get('wallpaper');
        r1.onsuccess = function () { if (r1.result) memBlobs.wallpaper = r1.result; checkDone(); };
        r1.onerror = checkDone;
        var r2 = st.get('notephotos');
        r2.onsuccess = function () { if (r2.result) memBlobs.notephotos = r2.result; checkDone(); };
        r2.onerror = checkDone;
      } catch (e) {
        if (onHydrated) onHydrated(false);
      }
    });
  }

  function wipeAll(storage) {
    if (storage) {
      ALL_STORAGE_KEYS.forEach(function (k) {
        try { storage.removeItem(k); } catch (e) { }
      });
      try {
        var extra = [];
        for (var i = 0; i < storage.length; i++) {
          var k = storage.key(i);
          if (k && k.indexOf('glassclass.') === 0) extra.push(k);
        }
        extra.forEach(function (k) { try { storage.removeItem(k); } catch (e) { } });
      } catch (e) { }
    }
    memBlobs = {};
    openMediaDb(function (db) {
      if (!db) return;
      try {
        var tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).clear();
      } catch (e) { }
    });
  }

  GC.StorageManager = {
    ALL_STORAGE_KEYS: ALL_STORAGE_KEYS,
    CACHE_ONLY_KEYS: CACHE_ONLY_KEYS,
    COURSE_CACHE_MAX: COURSE_CACHE_MAX,
    pruneCourseCache: pruneCourseCache,
    safeSetItem: safeSetItem,
    getUsageStats: getUsageStats,
    clearCachesOnly: clearCachesOnly,
    putMediaBlob: putMediaBlob,
    getMediaBlobSync: getMediaBlobSync,
    hydrateMediaFromIdb: hydrateMediaFromIdb,
    wipeAll: wipeAll,
    isIdbReady: function () { return idbReady; }
  };
})(window.GC = window.GC || {});
