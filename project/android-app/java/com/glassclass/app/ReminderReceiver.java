package com.glassclass.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 原生课前、DDL 阶梯与考试日程提醒接收器：
 * - 通过 AlarmManager.setAndAllowWhileIdle 排期未来提醒（无需敏感精确闹钟特殊权限）
 * - 点击通知直达对应标签页（timetable / assignments）
 */
public class ReminderReceiver extends BroadcastReceiver {

    public static final String CHANNEL_ID = "glassclass_reminders";
    private static final String PREF_NAME = "glassclass_reminders_store";
    private static final String KEY_CODES = "req_codes";
    private static final String KEY_PAYLOAD = "scheduled_json";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");
        String tab = intent.getStringExtra("tab");
        int notifId = intent.getIntExtra("notif_id", (int) (System.currentTimeMillis() & 0xFFFF));
        showNow(context, title == null ? "GlassClass 提醒" : title, body == null ? "" : body, tab, notifId);
    }

    public static void ensureChannel(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel existing = nm.getNotificationChannel(CHANNEL_ID);
        if (existing != null) return;
        NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "课前与截止提醒",
                NotificationManager.IMPORTANCE_HIGH
        );
        ch.setDescription("上课前提前提醒、作业 DDL 阶梯提醒及考试提醒");
        nm.createNotificationChannel(ch);
    }

    public static void showNow(Context ctx, String title, String body, String tab, int notifId) {
        if (ctx == null) return;
        try {
            if (Build.VERSION.SDK_INT >= 33) {
                if (ctx.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED) {
                    return;
                }
            }
            ensureChannel(ctx);
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;

            Intent openIntent = new Intent(ctx, MainActivity.class);
            if (tab != null && !tab.isEmpty()) {
                openIntent.putExtra("open_tab", tab);
            }
            openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent pi = PendingIntent.getActivity(
                    ctx,
                    3000 + Math.abs(notifId % 5000),
                    openIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            Notification.Builder b = Build.VERSION.SDK_INT >= 26
                    ? new Notification.Builder(ctx, CHANNEL_ID)
                    : new Notification.Builder(ctx);
            b.setSmallIcon(R.mipmap.ic_launcher)
                    .setContentTitle(title == null || title.isEmpty() ? "GlassClass 提醒" : title)
                    .setContentText(body == null ? "" : body)
                    .setStyle(new Notification.BigTextStyle().bigText(body == null ? "" : body))
                    .setAutoCancel(true)
                    .setContentIntent(pi);
            if (Build.VERSION.SDK_INT < 26) {
                b.setPriority(Notification.PRIORITY_HIGH);
            }
            nm.notify(notifId, b.build());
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
                        Intent ci = new Intent(ctx, ReminderReceiver.class);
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
            long now = System.currentTimeMillis();
            StringBuilder codes = new StringBuilder();
            JSONArray persisted = new JSONArray();
            int count = Math.min(32, arr.length());
            for (int i = 0; i < count; i++) {
                JSONObject it = arr.optJSONObject(i);
                if (it == null) continue;
                long fireAt = it.optLong("at", 0L);
                if (fireAt <= now + 5000L) continue;
                persisted.put(it);
                String idStr = it.optString("id", "rem_" + i);
                int reqCode = 2000 + (Math.abs(idStr.hashCode()) % 50000);
                Intent ri = new Intent(ctx, ReminderReceiver.class);
                ri.putExtra("title", it.optString("title", "GlassClass 提醒"));
                ri.putExtra("body", it.optString("body", ""));
                ri.putExtra("tab", it.optString("tab", "today"));
                ri.putExtra("notif_id", reqCode);
                PendingIntent pi = PendingIntent.getBroadcast(
                        ctx, reqCode, ri,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                if (Build.VERSION.SDK_INT >= 23) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fireAt, pi);
                } else {
                    am.set(AlarmManager.RTC_WAKEUP, fireAt, pi);
                }
                if (codes.length() > 0) codes.append(',');
                codes.append(reqCode);
            }
            sp.edit()
                    .putString(KEY_CODES, codes.toString())
                    .putString(KEY_PAYLOAD, persisted.toString())
                    .apply();
        } catch (Throwable ignored) { }
    }

    /** 开机、时间修改或覆盖更新后从持久化队列重新注册尚未过期的本地提醒 */
    public static void rescheduleFromStore(Context ctx) {
        if (ctx == null) return;
        try {
            SharedPreferences sp = ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
            String saved = sp.getString(KEY_PAYLOAD, "");
            if (saved != null && !saved.trim().isEmpty()) {
                scheduleAll(ctx, saved);
            }
        } catch (Throwable ignored) { }
    }
}
