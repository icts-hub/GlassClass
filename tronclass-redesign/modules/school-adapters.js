/* GlassClass Module: Pluggable Multi-University School Adapter Registry */
(function (GC) {
  'use strict';

  var ADAPTER_KEY = 'glassclass.school_adapter.v1';

  var PRESETS = [
    {
      id: 'chd-eams',
      name: '长安大学（默认）',
      systemType: 'eams',
      systemLabel: '树维 EAMS + 畅课',
      tronclassUrl: 'https://course-online.chd.edu.cn',
      eamsUrl: 'https://bkjw.chd.edu.cn/eams/courseTableForStd.action',
      bellStarts: ['08:00', '08:55', '10:10', '11:05', '14:00', '14:55', '16:00', '16:55', '19:00', '19:55'],
      periodMinutes: 45,
      totalWeeks: 20
    },
    {
      id: 'generic-eams',
      name: '通用树维 EAMS 高校',
      systemType: 'eams',
      systemLabel: '树维 EAMS',
      tronclassUrl: '',
      eamsUrl: '',
      bellStarts: ['08:00', '08:55', '10:10', '11:05', '14:00', '14:55', '16:00', '16:55', '19:00', '19:55', '20:50', '21:40'],
      periodMinutes: 45,
      totalWeeks: 20
    },
    {
      id: 'generic-zfsoft',
      name: '通用正方教务（JWGLXT）',
      systemType: 'zfsoft',
      systemLabel: '正方新版教务',
      tronclassUrl: '',
      eamsUrl: '',
      bellStarts: ['08:00', '08:50', '10:00', '10:50', '14:00', '14:50', '16:00', '16:50', '19:00', '19:50', '20:40', '21:30'],
      periodMinutes: 45,
      totalWeeks: 20
    },
    {
      id: 'generic-qz',
      name: '通用强智教务（JSXSD）',
      systemType: 'qz',
      systemLabel: '强智教务',
      tronclassUrl: '',
      eamsUrl: '',
      bellStarts: ['08:00', '08:55', '10:10', '11:05', '14:30', '15:25', '16:30', '17:25', '19:30', '20:25', '21:15', '22:05'],
      periodMinutes: 45,
      totalWeeks: 20
    }
  ];

  function listPresets() {
    return PRESETS.map(function (p) { return Object.assign({}, p, { bellStarts: p.bellStarts.slice() }); });
  }

  function findPreset(id) {
    for (var i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].id === id) return Object.assign({}, PRESETS[i], { bellStarts: PRESETS[i].bellStarts.slice() });
    }
    return Object.assign({}, PRESETS[0], { bellStarts: PRESETS[0].bellStarts.slice() });
  }

  function validateAdapterJson(raw) {
    var obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!obj || typeof obj !== 'object') throw new Error('适配规则必须为 JSON 对象');
    var name = String(obj.name || '').trim();
    if (!name) throw new Error('缺少院校名称字段 name');
    var sys = String(obj.systemType || 'eams').trim().toLowerCase();
    if (['eams', 'zfsoft', 'qz', 'custom'].indexOf(sys) < 0) {
      throw new Error('systemType 仅支持 eams / zfsoft / qz / custom');
    }
    var bells = Array.isArray(obj.bellStarts) && obj.bellStarts.length >= 4
      ? obj.bellStarts.map(function (t) { return String(t || '').trim(); }).filter(function (t) { return /^\d{1,2}:\d{2}$/.test(t); })
      : PRESETS[0].bellStarts.slice();
    return {
      id: String(obj.id || ('custom-' + Date.now())),
      name: name,
      systemType: sys,
      systemLabel: String(obj.systemLabel || sys.toUpperCase()),
      tronclassUrl: String(obj.tronclassUrl || '').trim().replace(/\/+$/, ''),
      eamsUrl: String(obj.eamsUrl || '').trim(),
      bellStarts: bells,
      periodMinutes: Math.max(30, Math.min(90, Number(obj.periodMinutes) || 45)),
      totalWeeks: Math.max(12, Math.min(28, Number(obj.totalWeeks) || 20))
    };
  }

  function readActiveAdapter(storage) {
    try {
      var raw = storage && storage.getItem(ADAPTER_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.name) return validateAdapterJson(parsed);
      }
    } catch (e) { }
    return findPreset('chd-eams');
  }

  function saveActiveAdapter(storage, adapterOrId) {
    var cfg = typeof adapterOrId === 'string' ? findPreset(adapterOrId) : validateAdapterJson(adapterOrId);
    if (storage) {
      try { storage.setItem(ADAPTER_KEY, JSON.stringify(cfg)); } catch (e) { }
    }
    return cfg;
  }

  GC.SchoolAdapters = {
    ADAPTER_KEY: ADAPTER_KEY,
    listPresets: listPresets,
    findPreset: findPreset,
    validateAdapterJson: validateAdapterJson,
    readActiveAdapter: readActiveAdapter,
    saveActiveAdapter: saveActiveAdapter
  };
})(window.GC = window.GC || {});
