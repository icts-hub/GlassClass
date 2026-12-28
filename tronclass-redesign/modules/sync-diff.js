/* GlassClass Module: Pure Sync Change Diff Engine */
(function (GC) {
  'use strict';

  function normCourseKey(name) {
    return String(name || '').replace(/[（(][^）)]*[）)]|\s+/g, '').toLowerCase();
  }

  function diffDomainSnapshot(domain, list, prevMap, badgesIn) {
    var badges = {
      newAsg: Object.assign({}, (badgesIn && badgesIn.newAsg) || {}),
      changedAsg: Object.assign({}, (badgesIn && badgesIn.changedAsg) || {}),
      newGrades: Object.assign({}, (badgesIn && badgesIn.newGrades) || {}),
      changedRooms: Object.assign({}, (badgesIn && badgesIn.changedRooms) || {})
    };
    var nextMap = {};
    var hasPrev = !!(prevMap && typeof prevMap === 'object');

    if (domain === 'assignments') {
      (list || []).forEach(function (t) {
        if (!t || t.id == null) return;
        var k = String(t.id);
        nextMap[k] = { title: String(t.title || ''), dueAt: String(t.dueAt || '') };
        if (hasPrev) {
          if (!prevMap[k]) badges.newAsg[k] = '新';
          else if (prevMap[k].dueAt && nextMap[k].dueAt && prevMap[k].dueAt !== nextMap[k].dueAt) {
            badges.changedAsg[k] = '时间变更';
          }
        }
      });
    } else if (domain === 'grades') {
      (list || []).forEach(function (g) {
        if (!g || !g.name) return;
        var k = normCourseKey(g.name) + '@' + String(g.term || '');
        nextMap[k] = { score: String(g.score) };
        if (hasPrev) {
          if (!prevMap[k]) badges.newGrades[k] = '新出分';
          else if (prevMap[k].score !== nextMap[k].score) badges.newGrades[k] = '分数更新';
        }
      });
    } else if (domain === 'timetable') {
      (list || []).forEach(function (e) {
        if (!e || !e.name) return;
        var ck = normCourseKey(e.name);
        var k = ck + ':' + String(e.weekday || '') + ':' + String(e.start || '');
        nextMap[k] = { room: String(e.room || '') };
        if (hasPrev && prevMap[k] && prevMap[k].room && nextMap[k].room && prevMap[k].room !== nextMap[k].room) {
          badges.changedRooms[ck] = '教室变更';
        }
      });
    }

    return { nextMap: nextMap, badges: badges, hadBaseline: hasPrev };
  }

  GC.SyncDiff = {
    diffDomainSnapshot: diffDomainSnapshot
  };
})(window.GC = window.GC || {});
