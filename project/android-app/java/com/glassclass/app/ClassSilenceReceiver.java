package com.glassclass.app;

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioManager;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 上课自动静音 / 下课自动恢复接收器：
 * - 严格依赖用户主动授予的 ACCESS_NOTIFICATION_POLICY（勿扰权限）
 * - 上课铃响时记录原有响铃模式并切换震动，下课精准恢复原模式
 * - 持久化未来排期队列，配合 BootReceiver 在手机重启后自动恢复
 */
public class ClassSilenceReceiver extends BroadcastReceiver {

    private static final String PREF_NAME = "glassclass_silence_store";
    private static final String KEY_CODES = "req_codes";
    private static final String KEY_SCHEDULE = "slots_json";
    private static final String KEY_PREV_MODE = "prev_ringer_mode";
    private static final String KEY_ACTIVE = "is_silenced";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String actionType = intent.getStringExtra("action_type");
        if ("start".equals(actionType)) {
            enterClassSilence(context.getApplicationContext());
        } else if ("end".equals(actionType)) {
            exitClassSilence(context.getApplicationContext());
        }
    }

    public static boolean hasPolicyAccess(Context ctx) {
        if (ctx == null) return false;
        if (Build.VERSION.SDK_INT < 23) return true;
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            return nm != null && nm.isNotificationPolicyAccessGranted();
        } catch (Throwable t) {
            return false;
        }
    }

    private static void enterClassSilence(Context ctx) {
        if (!hasPolicyAccess(ctx)) return;
        try {
            AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            SharedPreferences sp = ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
            int cur = am.getRingerMode();
            if (!sp.getBoolean(KEY_ACTIVE, false)) {
                sp.edit().putInt(KEY_PREV_MODE, cur).putBoolean(KEY_ACTIVE, true).apply();
            }
            if (cur == AudioManager.RINGER_MODE_NORMAL) {
                am.setRingerMode(AudioManager.RINGER_MODE_VIBRATE);
            }
        } catch (Throwable ignored) { }
    }

    private static void exitClassSilence(Context ctx) {
        if (!hasPolicyAccess(ctx)) return;
        try {
            AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            SharedPreferences sp = ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
            if (!sp.getBoolean(KEY_ACTIVE, false)) return;
            int prev = sp.getInt(KEY_PREV_MODE, AudioManager.RINGER_MODE_NORMAL);
            sp.edit().putBoolean(KEY_ACTIVE, false).apply();
            if (prev == AudioManager.RINGER_MODE_NORMAL || prev == AudioManager.RINGER_MODE_VIBRATE) {
                am.setRingerMode(prev);
            }
        } catch (Throwable ignored) { }
    }

    public static void scheduleAll(Context ctx, String jsonArrayStr) {
        if (ctx == null) return;
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            SharedPreferences sp = ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
            String oldCsv = sp.getString(KEY_CODES, "");
            if (!oldCsv.isEmpty()) {
                for (String s : oldCsv.split(",")) {
                    try {
                        int oldCode = Integer.parseInt(s.trim());
                        Intent ci = new Intent(ctx, ClassSilenceReceiver.class);
                        PendingIntent oldPi = PendingIntent.getBroadcast(
                                ctx, oldCode, ci,
                                PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
                        if (oldPi != null) {
                            am.cancel(oldPi);
                            oldPi.cancel();
                        }
                    } catch (Throwable ignored) { }
                }
            }

            JSONArray arr = (jsonArrayStr == null || jsonArrayStr.trim().isEmpty())
                    ? new JSONArray() : new JSONArray(jsonArrayStr);
            if (arr.length() == 0) {
                exitClassSilence(ctx);
                sp.edit().putString(KEY_CODES, "").putString(KEY_SCHEDULE, "[]").apply();
                return;
            }

            long now = System.currentTimeMillis();
            StringBuilder codes = new StringBuilder();
            JSONArray persisted = new JSONArray();
            int count = Math.min(24, arr.length());
            for (int i = 0; i < count; i++) {
                JSONObject slot = arr.optJSONObject(i);
                if (slot == null) continue;
                long startAt = slot.optLong("startAt", 0L);
                long endAt = slot.optLong("endAt", 0L);
                if (endAt <= now + 5000L || endAt <= startAt) continue;
                persisted.put(slot);
                String idStr = slot.optString("id", "slot_" + i);
                int baseCode = 70000 + (Math.abs(idStr.hashCode()) % 12000) * 2;

                if (startAt > now + 3000L) {
                    scheduleOne(ctx, am, baseCode, startAt, "start");
                    if (codes.length() > 0) codes.append(',');
                    codes.append(baseCode);
                } else if (startAt <= now && endAt > now + 10000L) {
                    enterClassSilence(ctx);
                }

                scheduleOne(ctx, am, baseCode + 1, endAt, "end");
                if (codes.length() > 0) codes.append(',');
                codes.append(baseCode + 1);
            }
            sp.edit()
                    .putString(KEY_CODES, codes.toString())
                    .putString(KEY_SCHEDULE, persisted.toString())
                    .apply();
        } catch (Throwable ignored) { }
    }

    private static void scheduleOne(Context ctx, AlarmManager am, int reqCode, long atMs, String actionType) {
        Intent ri = new Intent(ctx, ClassSilenceReceiver.class);
        ri.putExtra("action_type", actionType);
        PendingIntent pi = PendingIntent.getBroadcast(
                ctx, reqCode, ri,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (Build.VERSION.SDK_INT >= 23) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, pi);
        } else {
            am.set(AlarmManager.RTC_WAKEUP, atMs, pi);
        }
    }

    public static void rescheduleFromStore(Context ctx) {
        if (ctx == null) return;
        try {
            SharedPreferences sp = ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
            String saved = sp.getString(KEY_SCHEDULE, "");
            if (saved != null && !saved.trim().isEmpty()) {
                scheduleAll(ctx, saved);
            }
        } catch (Throwable ignored) { }
    }
}
