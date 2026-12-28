package com.glassclass.app;

import android.app.PendingIntent;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

import org.json.JSONObject;

/**
 * 魅族 Flyme 12.7 控制中心第 2 颗实时状态磁贴（F4）：
 * 下拉控制中心不解锁即可一眼看到当前/下节课名、开课时间与教室（Tile.setSubtitle），
 * 点击一步直达本课课件或课程表。
 */
public class NextClassQuickTileService extends TileService {

    private String targetCourseName = "";

    @Override
    public void onStartListening() {
        super.onStartListening();
        Tile tile = getQsTile();
        if (tile == null) return;

        targetCourseName = "";
        String label = "今日无待上课";
        String sub = "点击打开课程表";
        int state = Tile.STATE_INACTIVE;

        try {
            SharedPreferences sp = getSharedPreferences(TimetableWidgetProvider.PREF_NAME, MODE_PRIVATE);
            String raw = sp.getString(TimetableWidgetProvider.KEY_DATA, "");
            if (raw != null && !raw.isEmpty()) {
                JSONObject o = new JSONObject(raw);
                int week = o.optInt("week", 1);
                JSONObject live = o.optJSONObject("liveClass");
                JSONObject next = o.optJSONObject("nextClass");
                if (live != null && !live.optString("name", "").isEmpty()) {
                    targetCourseName = live.optString("name", "");
                    String room = ClassLiveCapsuleReceiver.cleanRoomName(live.optString("room", ""));
                    int rem = Math.max(1, live.optInt("remainMin", 15));
                    state = Tile.STATE_ACTIVE;
                    label = shorten(targetCourseName, 6);
                    sub = (room.isEmpty() ? "上课中" : room) + " · 剩" + rem + "m";
                } else if (next != null && !next.optString("name", "").isEmpty()) {
                    targetCourseName = next.optString("name", "");
                    String room = ClassLiveCapsuleReceiver.cleanRoomName(next.optString("room", ""));
                    String start = next.optString("start", "");
                    state = Tile.STATE_INACTIVE;
                    label = shorten(targetCourseName, 6);
                    sub = (start.isEmpty() ? "下节" : start) + (room.isEmpty() ? "" : (" · " + room));
                } else {
                    label = "今日已结课";
                    sub = "第 " + week + " 周 · 课表";
                }
            }
        } catch (Throwable ignored) { }

        tile.setState(state);
        tile.setLabel(label);
        if (Build.VERSION.SDK_INT >= 29) {
            tile.setSubtitle(sub);
        }
        tile.updateTile();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onClick() {
        super.onClick();
        MEngineHaptics.play(this, "tick");
        Intent intent = new Intent(this, MainActivity.class);
        if (targetCourseName != null && !targetCourseName.isEmpty()) {
            intent.putExtra("open_tab", "course_live");
            intent.putExtra("open_course", targetCourseName);
        } else {
            intent.putExtra("open_tab", "timetable");
        }
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
                | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        try {
            if (Build.VERSION.SDK_INT >= 34) {
                PendingIntent pi = PendingIntent.getActivity(
                        this,
                        42202,
                        intent,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                startActivityAndCollapse(pi);
            } else {
                startActivityAndCollapse(intent);
            }
        } catch (Throwable t) {
            try { startActivity(intent); } catch (Throwable ignored) { }
        }
    }

    private static String shorten(String s, int max) {
        if (s == null) return "";
        String t = s.trim();
        return t.length() <= max ? t : (t.substring(0, max - 1) + "…");
    }
}
