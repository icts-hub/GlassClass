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
import android.graphics.Color;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.lang.reflect.Method;
import java.util.regex.Pattern;

/**
 * 原生「上课灵动胶囊」双协议引擎：
 * 1. 魅族 Flyme 11 / 12（含魅族 21 Flyme 12.7）：写入原生实况通知 Bundle
 *    （is_live / notification.live.operation / notification.live.type / notification.live.capsule），
 *    直接点亮系统状态栏药丸胶囊、息屏与锁屏实况卡片。
 * 2. Android 16+（API 36）：反射启用官方 Live Updates（setRequestPromotedOngoing + setShortCriticalText），
 *    无需厂商企业白名单即可在状态栏与锁屏呈现原生胶囊与进度条。
 * 3. 全安卓兜底（API 24–35）：静默锁屏常驻 Ongoing + Chronometer 原生倒计时与实时进度条，
 *    卡片展开自带「扫码签到」「课程表」「收起」一键操作，下课准点自动销毁。
 */
public class ClassLiveCapsuleReceiver extends BroadcastReceiver {

    public static final String CHANNEL_ID = "glassclass_live_capsule";
    public static final String CHANNEL_URGENT_DDL = "glassclass_urgent_ddl";
    public static final String CHANNEL_CLASS_REMINDER = "glassclass_class_reminder";
    public static final String CHANNEL_GRADE_UPDATES = "glassclass_grade_updates";
    public static final int LIVE_NOTIF_ID = 42088;
    public static final int PROGRESS_NOTIF_ID = 42089;

    public static final String ACTION_SHOW_PHASE = "com.glassclass.app.ACTION_LIVE_CAPSULE_PHASE";
    public static final String ACTION_DISMISS = "com.glassclass.app.ACTION_LIVE_CAPSULE_DISMISS";
    public static final String ACTION_DISMISS_PROGRESS = "com.glassclass.app.ACTION_PROGRESS_CAPSULE_DISMISS";
    public static final String ACTION_WIDGET_TICK = "com.glassclass.app.ACTION_WIDGET_MIDNIGHT_TICK";
    private static final int REQ_WIDGET_MIDNIGHT = 89950;

    private static final String PREF_NAME = "glassclass_live_capsule_store";
    private static final String KEY_CODES = "req_codes";
    private static final String KEY_SLOTS = "slots_json";
    private static final String KEY_DISMISSED_ID = "dismissed_slot_id";
    private static final String KEY_ACTIVE_SLOT = "active_slot_id";

    private static final int COLOR_PRE_CLASS = 0xFF0071E3;  // Apple Blue — 即将上课
    private static final int COLOR_IN_CLASS  = 0xFF1C1C1E;  // Apple Obsidian — 正在上课
    private static final int COLOR_EXAM      = 0xFFC9342B;  // Semantic Crimson — 考试提醒
    private static final int COLOR_ROLLCALL  = 0xFF0A84FF;  // Active Rollcall — 签到中
    private static final int COLOR_DDL_URGENT = 0xFFD9480F; // Urgent <=2h DDL — 临期作业警示
    private static final int COLOR_PROGRESS   = 0xFF0071E3; // Download/Cache Progress — 实时进度胶囊
    private static final long MAX_NORMAL_CLASS_MS = 270L * 60000L; // >= 4.5h 视作全天课程设计/实习块
    private static final Pattern PRACTICAL_COURSE_PATTERN = Pattern.compile(
            "课程设计|毕业设计|毕业论文|专业实习|生产实习|认识实习|金工实习|冷加工实习|电工实习|电子工艺实习|综合实训|工程实训|专业实训|社会实践|军事训练|军训|集中实践|野外实习|测绘实习|顶岗实习");

    public static boolean isLongPracticalSlot(JSONObject slot) {
        if (slot == null) return false;
        if (slot.optBoolean("allowLongPractical", false)) return false;
        String id = slot.optString("id", "");
        if ("preview".equals(id)) return false;
        String kind = slot.optString("kind", "class");
        if (!"class".equals(kind)) return false;
        String course = slot.optString("course", "");
        if (PRACTICAL_COURSE_PATTERN.matcher(course).find()) return true;
        long startAt = slot.optLong("startAt", 0L);
        long endAt = slot.optLong("endAt", 0L);
        return startAt > 0L && endAt > startAt && (endAt - startAt) >= MAX_NORMAL_CLASS_MS;
    }

    public static String cleanRoomName(String raw) {
        if (raw == null) return "";
        String s = raw.trim()
                .replaceAll("[-_]?[（(]?(本科|研究生|多媒体|机房|教学楼)[）)]?", "")
                .replaceAll("\\s+", " ")
                .trim();
        return s.isEmpty() ? raw.trim() : s;
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        Context appCtx = context.getApplicationContext();
        String action = intent.getAction();
        if (ACTION_DISMISS.equals(action)) {
            String slotId = intent.getStringExtra("slot_id");
            dismissNow(appCtx, slotId);
            return;
        }
        if (ACTION_DISMISS_PROGRESS.equals(action)) {
            dismissProgressCapsule(appCtx);
            return;
        }
        if (ACTION_WIDGET_TICK.equals(action)) {
            refreshAllWidgets(appCtx);
            scheduleMidnightWidgetRefresh(appCtx);
            return;
        }
        String phase = intent.getStringExtra("phase");
        String slotJson = intent.getStringExtra("slot_json");
        // 每次课前/上课/下课节点同步静默刷新全部 3 个桌面微件，保持与实况胶囊一致
        refreshAllWidgets(appCtx);
        if ("end".equals(phase)) {
            String slotId = intent.getStringExtra("slot_id");
            SharedPreferences sp = appCtx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
            String curActive = sp.getString(KEY_ACTIVE_SLOT, "");
            if (slotId == null || slotId.isEmpty() || slotId.equals(curActive) || "preview".equals(slotId)) {
                // F1 课间无缝接力：若 20 分钟内还有下一节课，平滑切换到下节教室而不闪烁消失
                if (!"preview".equals(slotId) && trySeamlessHandoff(appCtx, sp, slotId)) {
                    return;
                }
                cancelNotification(appCtx);
                sp.edit().remove(KEY_ACTIVE_SLOT).apply();
            }
            return;
        }
        if (slotJson == null || slotJson.isEmpty()) return;
        try {
            JSONObject slot = new JSONObject(slotJson);
            String slotId = slot.optString("id", "");
            SharedPreferences sp = appCtx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
            if (!"preview".equals(slotId) && slotId.equals(sp.getString(KEY_DISMISSED_ID, ""))) {
                return;
            }
            if (isLongPracticalSlot(slot)) {
                cancelNotification(appCtx);
                return;
            }
            postSlotCapsule(appCtx, slot, phase);
            // 上课中每 2 分钟静默刷新一次进度条与剩余分钟（仅排下一拍，零后台常驻耗电）
            long now = System.currentTimeMillis();
            long endAt = slot.optLong("endAt", 0L);
            long stepMs = isFlymeDevice() ? (2 * 60000L) : (5 * 60000L);
            if ("live".equals(phase) && endAt > now + stepMs) {
                AlarmManager am = (AlarmManager) appCtx.getSystemService(Context.ALARM_SERVICE);
                if (am != null) {
                    scheduleTick(appCtx, am, 89901, now + stepMs, "live", slotId, slotJson);
                }
            }
        } catch (Throwable ignored) { }
    }

    public static boolean isFlymeDevice() {
        try {
            String brand = Build.BRAND == null ? "" : Build.BRAND.toLowerCase();
            String mfg = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.toLowerCase();
            String disp = Build.DISPLAY == null ? "" : Build.DISPLAY.toLowerCase();
            if (brand.contains("meizu") || mfg.contains("meizu") || disp.contains("flyme")) {
                return true;
            }
            String flymeVer = getSystemProp("ro.flyme.version.id");
            return flymeVer != null && !flymeVer.isEmpty();
        } catch (Throwable ignored) {
            return false;
        }
    }

    public static String getFlymeVersion() {
        String v = getSystemProp("ro.flyme.version.id");
        if (v != null && !v.isEmpty()) return v;
        if (Build.DISPLAY != null && Build.DISPLAY.toLowerCase().contains("flyme")) {
            return Build.DISPLAY;
        }
        return "";
    }

    private static String getSystemProp(String key) {
        try {
            Class<?> sp = Class.forName("android.os.SystemProperties");
            Method get = sp.getMethod("get", String.class, String.class);
            Object res = get.invoke(null, key, "");
            return res == null ? "" : String.valueOf(res).trim();
        } catch (Throwable ignored) {
            return "";
        }
    }

    public static boolean canPostAndroid16Promoted(Context ctx) {
        if (ctx == null || Build.VERSION.SDK_INT < 36) return false;
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return false;
            Method m = NotificationManager.class.getMethod("canPostPromotedNotifications");
            Object res = m.invoke(nm);
            return Boolean.TRUE.equals(res);
        } catch (Throwable ignored) {
            return false;
        }
    }

    public static boolean hasNotificationAccess(Context ctx) {
        if (ctx == null) return false;
        try {
            if (Build.VERSION.SDK_INT >= 33) {
                if (ctx.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED) {
                    return false;
                }
            }
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            return nm != null && nm.areNotificationsEnabled();
        } catch (Throwable ignored) {
            return true;
        }
    }

    public static String getCapabilitiesJson(Context ctx) {
        JSONObject o = new JSONObject();
        try {
            boolean flyme = isFlymeDevice();
            String flymeVer = getFlymeVersion();
            boolean a16 = Build.VERSION.SDK_INT >= 36;
            boolean promoted = canPostAndroid16Promoted(ctx);
            boolean notifOk = hasNotificationAccess(ctx);
            o.put("isFlyme", flyme);
            o.put("flymeVersion", flymeVer);
            o.put("deviceModel", Build.MODEL == null ? "" : Build.MODEL);
            o.put("supportsMengine", MEngineHaptics.supportsRichComposition(ctx));
            o.put("sdkInt", Build.VERSION.SDK_INT);
            o.put("isAndroid16", a16);
            o.put("canPostPromoted", promoted);
            o.put("notificationsEnabled", notifOk);
            String label;
            if (flyme) {
                label = "已识别魅族 Flyme" + (flymeVer.isEmpty() ? "" : (" " + flymeVer)) + " · 实况胶囊与 mEngine 协议就绪";
            } else if (a16) {
                label = promoted ? "Android 16 实时更新胶囊已就绪" : "Android 16 支持实时更新（需开启实时更新权限）";
            } else {
                label = "标准锁屏常驻进度模式（Android " + Build.VERSION.RELEASE + "）";
            }
            o.put("modeLabel", label);
        } catch (Throwable ignored) { }
        return o.toString();
    }

    public static void ensureChannel(Context ctx) {
        ensureAllFlymeChannels(ctx);
    }

    /**
     * F7 魅族 21 灵动环与分场景独立通知渠道：
     * 用户可在 Flyme 系统设置中将「2小时临期 DDL」单独绑定到背部 Aicy 灵动环灯效，
     * 互不干扰，手机扣在课桌上也能静默感知截止倒计时。
     */
    public static void ensureAllFlymeChannels(Context ctx) {
        if (ctx == null || Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (nm.getNotificationChannel(CHANNEL_ID) == null) {
            NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID,
                    "上课与下载实况胶囊（灵动岛）",
                    NotificationManager.IMPORTANCE_HIGH
            );
            ch.setDescription("课前倒计时、上课进度、下载进度与考试实况胶囊（静默无提示音，结束自动收起）");
            ch.setSound(null, null);
            ch.enableVibration(false);
            ch.enableLights(false);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        }
        if (nm.getNotificationChannel(CHANNEL_URGENT_DDL) == null) {
            NotificationChannel ddl = new NotificationChannel(
                    CHANNEL_URGENT_DDL,
                    "2小时临期 DDL 紧急提醒（推荐绑定灵动环）",
                    NotificationManager.IMPORTANCE_HIGH
            );
            ddl.setDescription("作业截止前 2 小时强提醒，推荐在魅族 21 灵动环设置中勾选此渠道");
            ddl.enableLights(true);
            ddl.setLightColor(0xFFFF453A);
            ddl.enableVibration(true);
            ddl.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ddl);
        }
        if (nm.getNotificationChannel(CHANNEL_CLASS_REMINDER) == null) {
            NotificationChannel rem = new NotificationChannel(
                    CHANNEL_CLASS_REMINDER,
                    "课前与考前提醒",
                    NotificationManager.IMPORTANCE_DEFAULT
            );
            rem.setDescription("普通课前与考前定时推送");
            rem.enableLights(true);
            rem.setLightColor(0xFF0071E3);
            rem.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(rem);
        }
        if (nm.getNotificationChannel(CHANNEL_GRADE_UPDATES) == null) {
            NotificationChannel gr = new NotificationChannel(
                    CHANNEL_GRADE_UPDATES,
                    "出分与新课件提醒",
                    NotificationManager.IMPORTANCE_DEFAULT
            );
            gr.setDescription("教务出分、新公告与新课件差量变动提醒");
            gr.enableLights(true);
            gr.setLightColor(0xFF30D158);
            gr.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
            nm.createNotificationChannel(gr);
        }
    }

    /** F1 课间无缝接力：检查 20 分钟内是否有下一场课/考试，直接衔接不闪烁 */
    private static boolean trySeamlessHandoff(Context ctx, SharedPreferences sp, String endedSlotId) {
        try {
            String raw = sp.getString(KEY_SLOTS, "");
            if (raw == null || raw.trim().isEmpty()) return false;
            JSONArray arr = new JSONArray(raw);
            long now = System.currentTimeMillis();
            String dismissedId = sp.getString(KEY_DISMISSED_ID, "");
            JSONObject best = null;
            long bestStart = Long.MAX_VALUE;
            for (int i = 0; i < arr.length(); i++) {
                JSONObject s = arr.optJSONObject(i);
                if (s == null || isLongPracticalSlot(s)) continue;
                String sid = s.optString("id", "");
                if (sid.equals(endedSlotId) || sid.equals(dismissedId)) continue;
                long st = s.optLong("startAt", 0L);
                long en = s.optLong("endAt", 0L);
                if (en <= now + 5000L) continue;
                if (st >= now - 60000L && st <= now + 20 * 60000L && st < bestStart) {
                    best = s;
                    bestStart = st;
                }
            }
            if (best != null) {
                postSlotCapsule(ctx, best, now >= bestStart ? "live" : "pre");
                return true;
            }
        } catch (Throwable ignored) { }
        return false;
    }

    /** F1 实时下载 / 离线整课缓存进度实况胶囊（独立通知 ID，不覆盖当前上课胶囊） */
    public static void postProgressCapsule(Context ctx, String title, String subText, int pct, boolean done) {
        if (ctx == null || !hasNotificationAccess(ctx)) return;
        try {
            Context appCtx = ctx.getApplicationContext();
            ensureAllFlymeChannels(appCtx);
            NotificationManager nm = (NotificationManager) appCtx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;

            int clamped = Math.max(0, Math.min(100, pct));
            String safeTitle = (title == null || title.trim().isEmpty()) ? "GlassClass 传输任务" : title.trim();
            String safeSub = (subText == null || subText.trim().isEmpty())
                    ? (done ? "已完成" : ("正在处理 · " + clamped + "%")) : subText.trim();
            String capText = done ? "完成 ✓" : ("⬇ " + clamped + "%");

            Intent openIntent = new Intent(appCtx, MainActivity.class);
            openIntent.putExtra("open_tab", "settings");
            openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent openPi = PendingIntent.getActivity(
                    appCtx, 42120, openIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

            Intent dismissIntent = new Intent(appCtx, ClassLiveCapsuleReceiver.class);
            dismissIntent.setAction(ACTION_DISMISS_PROGRESS);
            PendingIntent dismissPi = PendingIntent.getBroadcast(
                    appCtx, 42121, dismissIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

            Bundle capsuleBundle = new Bundle();
            capsuleBundle.putInt("notification.live.capsuleStatus", 1);
            capsuleBundle.putInt("notification.live.capsuleType", 5);
            capsuleBundle.putString("notification.live.capsuleContent", capText);
            if (Build.VERSION.SDK_INT >= 23) {
                capsuleBundle.putParcelable("notification.live.capsuleIcon",
                        Icon.createWithResource(appCtx, R.drawable.ic_capsule_class));
            }
            capsuleBundle.putInt("notification.live.capsuleBgColor", done ? 0xFF10B981 : COLOR_PROGRESS);
            capsuleBundle.putInt("notification.live.capsuleContentColor", Color.WHITE);
            capsuleBundle.putParcelable("notification.live.capsule.content.intent", openPi);

            Bundle liveExtras = new Bundle();
            liveExtras.putBoolean("is_live", true);
            liveExtras.putInt("notification.live.operation", 0);
            liveExtras.putInt("notification.live.type", 2);
            liveExtras.putBundle("notification.live.capsule", capsuleBundle);
            liveExtras.putBoolean("android.requestPromotedOngoing", true);

            Notification.Builder b = Build.VERSION.SDK_INT >= 26
                    ? new Notification.Builder(appCtx, CHANNEL_ID)
                    : new Notification.Builder(appCtx);
            b.setSmallIcon(R.drawable.ic_capsule_class)
                    .setContentTitle(safeTitle)
                    .setContentText(safeSub)
                    .setSubText(done ? "已完成" : (clamped + "%"))
                    .setColor(done ? 0xFF10B981 : COLOR_PROGRESS)
                    .setOngoing(!done)
                    .setOnlyAlertOnce(true)
                    .setAutoCancel(done)
                    .setVisibility(Notification.VISIBILITY_PUBLIC)
                    .setContentIntent(openPi)
                    .addExtras(liveExtras);

            if (isFlymeDevice()) {
                RemoteViews rv = buildExpandedCardRemoteViews(
                        appCtx,
                        R.drawable.ic_capsule_class,
                        done ? "任务已完成" : "正在同步与缓存",
                        done ? "100%" : (clamped + "%"),
                        safeTitle,
                        safeSub,
                        done ? "已通过校验，点击返回 GlassClass" : "退回桌面也能在实况胶囊查看进度",
                        true,
                        clamped,
                        true,
                        openPi,
                        openPi,
                        dismissPi,
                        "查看",
                        "打开应用"
                );
                b.setCustomContentView(rv)
                        .setCustomBigContentView(rv)
                        .setCustomHeadsUpContentView(rv);
            } else {
                b.setProgress(100, clamped, false);
            }

            nm.notify(PROGRESS_NOTIF_ID, b.build());
            if (done) {
                MEngineHaptics.play(appCtx, "capsule");
                new android.os.Handler(android.os.Looper.getMainLooper())
                        .postDelayed(() -> dismissProgressCapsule(appCtx), 3000L);
            }
        } catch (Throwable ignored) { }
    }

    public static void dismissProgressCapsule(Context ctx) {
        if (ctx == null) return;
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(PROGRESS_NOTIF_ID);
        } catch (Throwable ignored) { }
    }

    public static void dismissNow(Context ctx, String slotId) {
        if (ctx == null) return;
        cancelNotification(ctx);
        try {
            SharedPreferences sp = ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
            SharedPreferences.Editor ed = sp.edit().remove(KEY_ACTIVE_SLOT);
            if (slotId != null && !slotId.isEmpty() && !"preview".equals(slotId)) {
                ed.putString(KEY_DISMISSED_ID, slotId);
            }
            ed.apply();
        } catch (Throwable ignored) { }
    }

    private static void cancelNotification(Context ctx) {
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(LIVE_NOTIF_ID);
        } catch (Throwable ignored) { }
    }

    public static boolean previewNow(Context ctx, String phase, String sampleCourse, String sampleRoom) {
        if (ctx == null || !hasNotificationAccess(ctx)) return false;
        try {
            if ("progress".equals(phase)) {
                postProgressCapsule(ctx, "离线缓存 · 有限元分析课件包", "正在缓存 12 / 18 份 PPT · 24.6 MB", 68, false);
                return true;
            }
            long now = System.currentTimeMillis();
            boolean isLive = "live".equals(phase);
            boolean isExam = "exam".equals(phase);
            boolean isDdl = "ddl".equals(phase);
            JSONObject slot = new JSONObject();
            slot.put("id", "preview");
            slot.put("kind", isDdl ? "ddl" : (isExam ? "exam" : "class"));
            slot.put("course", (sampleCourse == null || sampleCourse.trim().isEmpty())
                    ? (isDdl ? "有限元实验三报告" : "有限元分析及应用") : sampleCourse.trim());
            slot.put("room", (sampleRoom == null || sampleRoom.trim().isEmpty())
                    ? (isDdl ? "畅课在线提交" : "WM3102") : sampleRoom.trim());
            slot.put("teacher", (isExam || isDdl) ? "" : "张教授");
            slot.put("seat", isExam ? "21号" : "");
            slot.put("sectionText", isDdl ? "临期作业" : (isExam ? "期末笔试" : "第 1–2 节"));
            slot.put("weeksText", isDdl ? "≤2小时警示" : (isExam ? "考试周" : "第 1–16 周"));
            slot.put("timeText", isDdl ? "今晚 23:59 截止" : (isLive ? "08:00–09:40" : (isExam ? "09:00–11:00" : "10:10–11:50")));
            if (isDdl) {
                slot.put("leadAt", now - 30 * 60000L);
                slot.put("startAt", now + 72 * 60000L);
                slot.put("endAt", now + 72 * 60000L);
            } else if (isLive) {
                slot.put("leadAt", now - 45 * 60000L);
                slot.put("startAt", now - 32 * 60000L);
                slot.put("endAt", now + 58 * 60000L);
            } else {
                slot.put("leadAt", now - 60000L);
                slot.put("startAt", now + 12 * 60000L);
                slot.put("endAt", now + 102 * 60000L);
            }
            postSlotCapsule(ctx.getApplicationContext(), slot, isLive ? "live" : "pre");
            // 90 秒后自动收起示例预览，避免忘记关闭
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am != null) {
                scheduleTick(ctx.getApplicationContext(), am, 89902, now + 90 * 1000L, "end", "preview", "");
            }
            return true;
        } catch (Throwable t) {
            return false;
        }
    }

    /**
     * 课中活跃签到即时升级胶囊：检测到老师发起签到时，直接把 Flyme 顶部胶囊切换为「签到中 · 立即签」。
     */
    public static boolean postRollcallAlert(Context ctx, String course, String kindLabel, String openTab) {
        if (ctx == null || !hasNotificationAccess(ctx)) return false;
        try {
            Context appCtx = ctx.getApplicationContext();
            ensureChannel(appCtx);
            NotificationManager nm = (NotificationManager) appCtx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return false;

            String cName = (course == null || course.trim().isEmpty()) ? "当前课程" : course.trim();
            String kLbl = (kindLabel == null || kindLabel.trim().isEmpty()) ? "课堂签到" : kindLabel.trim();
            String tab = (openTab == null || openTab.trim().isEmpty()) ? "qr_scan" : openTab.trim();
            String capsuleText = "签到中 · " + trimShort(cName, 5);

            Intent actIntent = new Intent(appCtx, MainActivity.class);
            actIntent.putExtra("open_tab", tab);
            actIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent actPi = PendingIntent.getActivity(
                    appCtx, 42110, actIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

            Intent dismissIntent = new Intent(appCtx, ClassLiveCapsuleReceiver.class);
            dismissIntent.setAction(ACTION_DISMISS);
            dismissIntent.putExtra("slot_id", "rollcall_live");
            PendingIntent dismissPi = PendingIntent.getBroadcast(
                    appCtx, 42111, dismissIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

            Bundle capsuleBundle = new Bundle();
            capsuleBundle.putInt("notification.live.capsuleStatus", 1);
            capsuleBundle.putInt("notification.live.capsuleType", 5);
            capsuleBundle.putString("notification.live.capsuleContent", capsuleText);
            if (Build.VERSION.SDK_INT >= 23) {
                capsuleBundle.putParcelable("notification.live.capsuleIcon",
                        Icon.createWithResource(appCtx, R.drawable.ic_shortcut_qr));
            }
            capsuleBundle.putInt("notification.live.capsuleBgColor", COLOR_ROLLCALL);
            capsuleBundle.putInt("notification.live.capsuleContentColor", Color.WHITE);
            capsuleBundle.putParcelable("notification.live.capsule.content.intent", actPi);

            Bundle liveExtras = new Bundle();
            liveExtras.putBoolean("is_live", true);
            liveExtras.putInt("notification.live.operation", 0);
            liveExtras.putInt("notification.live.type", 2);
            liveExtras.putBundle("notification.live.capsule", capsuleBundle);
            liveExtras.putBoolean("android.requestPromotedOngoing", true);

            Notification.Builder b = Build.VERSION.SDK_INT >= 26
                    ? new Notification.Builder(appCtx, CHANNEL_ID)
                    : new Notification.Builder(appCtx);
            b.setSmallIcon(R.drawable.ic_shortcut_qr)
                    .setContentTitle("检测到正在进行的签到 · " + cName)
                    .setContentText(kLbl + " · 点击立即完成签到")
                    .setSubText("签到中")
                    .setColor(COLOR_ROLLCALL)
                    .setOngoing(true)
                    .setOnlyAlertOnce(false)
                    .setAutoCancel(false)
                    .setVisibility(Notification.VISIBILITY_PUBLIC)
                    .setCategory(Notification.CATEGORY_EVENT)
                    .setContentIntent(actPi)
                    .addExtras(liveExtras);

            if (isFlymeDevice()) {
                RemoteViews rv = buildExpandedCardRemoteViews(
                        appCtx,
                        R.drawable.ic_shortcut_qr,
                        "课堂签到进行中",
                        "立即签到",
                        cName,
                        kLbl + " · 请尽快完成课堂签到",
                        "点下方按钮直接打开扫码 / 签到页",
                        false,
                        0,
                        false,
                        actPi,
                        actPi,
                        dismissPi,
                        "立即签到",
                        "打开畅课"
                );
                b.setCustomContentView(rv)
                        .setCustomBigContentView(rv)
                        .setCustomHeadsUpContentView(rv);
            } else if (Build.VERSION.SDK_INT >= 23) {
                b.addAction(new Notification.Action.Builder(
                        Icon.createWithResource(appCtx, R.drawable.ic_shortcut_qr), "立即签到", actPi).build());
                b.addAction(new Notification.Action.Builder(
                        Icon.createWithResource(appCtx, R.drawable.ic_capsule_class), "收起", dismissPi).build());
            }
            if (!isFlymeDevice() && Build.VERSION.SDK_INT >= 36) {
                applyAndroid16LiveUpdate(b, capsuleText, false, 0, 1);
            }
            nm.notify(LIVE_NOTIF_ID, b.build());
            appCtx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
                    .edit().putString(KEY_ACTIVE_SLOT, "rollcall_live").apply();
            return true;
        } catch (Throwable t) {
            return false;
        }
    }

    private static void postSlotCapsule(Context ctx, JSONObject slot, String phase) {
        if (!hasNotificationAccess(ctx)) return;
        ensureChannel(ctx);
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        long now = System.currentTimeMillis();
        String slotId = slot.optString("id", "class_live");
        String kind = slot.optString("kind", "class");
        boolean isExam = "exam".equals(kind);
        boolean isDdl = "ddl".equals(kind);
        String course = slot.optString("course", isDdl ? "临期作业" : (isExam ? "期末考试" : "课程"));
        String rawRoom = slot.optString("room", "");
        String room = cleanRoomName(rawRoom);
        String teacher = slot.optString("teacher", "");
        String seat = slot.optString("seat", "");
        String timeText = slot.optString("timeText", "");
        String sectionText = slot.optString("sectionText", "");
        String weeksText = slot.optString("weeksText", "");
        long startAt = slot.optLong("startAt", now + 10 * 60000L);
        long endAt = slot.optLong("endAt", startAt + 95 * 60000L);

        boolean inProgress = !isDdl && ("live".equals(phase) || (now >= startAt && now < endAt));
        long targetClockMs = isDdl ? endAt : (inProgress ? endAt : startAt);
        long remainMin = Math.max(1L, Math.round((targetClockMs - now) / 60000.0));

        String shortRoom = trimShort(room, 8);
        String shortCourse = trimShort(course, 6);
        String capsuleText;
        String statusBadge;
        String countdownBadge;
        String primaryMeta;
        String secondaryMeta;
        String title;
        String body;
        String subText;
        int bgColor;

        if (isDdl) {
            bgColor = COLOR_DDL_URGENT;
            String remTxt = remainMin >= 60 ? ((remainMin / 60) + "h" + (remainMin % 60) + "m") : (remainMin + "m");
            capsuleText = "DDL · " + remTxt;
            statusBadge = "作业即将截止";
            countdownBadge = "剩余 " + remTxt;
            primaryMeta = joinNonEmpty(" · ", room.isEmpty() ? "畅课作业" : room, timeText);
            secondaryMeta = "点下方立即检查并提交，避免逾期扣分";
            title = "临期 DDL · " + course;
            body = joinNonEmpty(" · ", primaryMeta, countdownBadge);
            subText = countdownBadge;
        } else if (isExam) {
            bgColor = COLOR_EXAM;
            capsuleText = !shortRoom.isEmpty()
                    ? (shortRoom + (seat.isEmpty() ? "" : (" " + trimShort(seat, 4))))
                    : ("考试 " + remainMin + "m");
            statusBadge = inProgress ? "期末考试进行中" : "即将开考";
            countdownBadge = inProgress ? ("距结束 " + remainMin + " 分钟") : (remainMin + " 分钟后开考");
            primaryMeta = joinNonEmpty(" · ",
                    room.isEmpty() ? "考场待定" : ("考场 " + room),
                    seat.isEmpty() ? "" : ("座号 " + seat));
            secondaryMeta = joinNonEmpty(" · ", timeText, sectionText, weeksText);
            title = (inProgress ? "考试进行中 · " : "即将开考 · ") + course;
            body = joinNonEmpty(" · ", primaryMeta, timeText);
            subText = countdownBadge;
        } else if (inProgress) {
            bgColor = COLOR_IN_CLASS;
            capsuleText = !shortRoom.isEmpty()
                    ? (shortRoom + " · " + remainMin + "m")
                    : (shortCourse + " · " + remainMin + "m");
            statusBadge = "正在上课";
            countdownBadge = "剩余 " + remainMin + " 分钟";
            primaryMeta = joinNonEmpty(" · ",
                    room.isEmpty() ? "教室待定" : ("教室 " + room),
                    teacher.isEmpty() ? "" : teacher);
            secondaryMeta = joinNonEmpty(" · ", timeText, sectionText, weeksText);
            title = "正在上课 · " + course;
            body = joinNonEmpty(" · ", primaryMeta, countdownBadge);
            subText = timeText.isEmpty() ? "上课中" : timeText;
        } else {
            bgColor = COLOR_PRE_CLASS;
            capsuleText = !shortRoom.isEmpty()
                    ? (remainMin + "m · " + shortRoom)
                    : (remainMin + "m · " + shortCourse);
            statusBadge = "即将上课";
            countdownBadge = remainMin + " 分钟后";
            primaryMeta = joinNonEmpty(" · ",
                    room.isEmpty() ? "教室待定" : ("教室 " + room),
                    teacher.isEmpty() ? "" : teacher);
            secondaryMeta = joinNonEmpty(" · ", timeText, sectionText, weeksText);
            title = remainMin + " 分钟后上课 · " + course;
            body = joinNonEmpty(" · ", primaryMeta, timeText);
            subText = "即将上课";
        }

        Intent openIntent = new Intent(ctx, MainActivity.class);
        openIntent.putExtra("open_tab", isDdl ? "assignments" : (isExam ? "exam_desk" : "course_live"));
        openIntent.putExtra("open_course", course);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent openPi = PendingIntent.getActivity(
                ctx, 42101, openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent qrIntent = new Intent(ctx, MainActivity.class);
        qrIntent.putExtra("open_tab", "qr_scan");
        qrIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent qrPi = PendingIntent.getActivity(
                ctx, 42102, qrIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent dismissIntent = new Intent(ctx, ClassLiveCapsuleReceiver.class);
        dismissIntent.setAction(ACTION_DISMISS);
        dismissIntent.putExtra("slot_id", slotId);
        PendingIntent dismissPi = PendingIntent.getBroadcast(
                ctx, 42103, dismissIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        // 1. 魅族 Flyme 11 / 12 实况通知原生胶囊协议 Bundle（verbatim from FlymeLive）
        Bundle capsuleBundle = new Bundle();
        capsuleBundle.putInt("notification.live.capsuleStatus", 1);
        capsuleBundle.putInt("notification.live.capsuleType", 5);
        capsuleBundle.putString("notification.live.capsuleContent", capsuleText);
        if (Build.VERSION.SDK_INT >= 23) {
            capsuleBundle.putParcelable("notification.live.capsuleIcon",
                    Icon.createWithResource(ctx, R.drawable.ic_capsule_class));
        }
        capsuleBundle.putInt("notification.live.capsuleBgColor", bgColor);
        capsuleBundle.putInt("notification.live.capsuleContentColor", Color.WHITE);
        capsuleBundle.putParcelable("notification.live.capsule.content.intent", openPi);

        Bundle liveExtras = new Bundle();
        liveExtras.putBoolean("is_live", true);
        liveExtras.putInt("notification.live.operation", 0);
        liveExtras.putInt("notification.live.type", 2);
        liveExtras.putBundle("notification.live.capsule", capsuleBundle);
        // Android 16 Promoted Ongoing Notification standard extra flag
        liveExtras.putBoolean("android.requestPromotedOngoing", true);

        String useChannel = isDdl ? CHANNEL_URGENT_DDL : CHANNEL_ID;
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(ctx, useChannel)
                : new Notification.Builder(ctx);

        int totalMin = (int) Math.max(1L, Math.round((endAt - startAt) / 60000.0));
        int elapsedMin = inProgress
                ? (int) Math.max(0L, Math.min(totalMin, Math.round((now - startAt) / 60000.0)))
                : 0;
        int progressPct = inProgress ? Math.max(2, Math.min(100, (elapsedMin * 100) / Math.max(1, totalMin))) : 0;

        b.setSmallIcon(R.drawable.ic_capsule_class)
                .setContentTitle(title)
                .setContentText(body)
                .setSubText(subText)
                .setColor(bgColor)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setAutoCancel(false)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setCategory(Notification.CATEGORY_EVENT)
                .setContentIntent(openPi)
                .addExtras(liveExtras);

        if (Build.VERSION.SDK_INT < 26) {
            b.setPriority(Notification.PRIORITY_HIGH);
        }

        if (isFlymeDevice()) {
            // 魅族 Flyme 11/12 实况展开卡片必须挂载自定义 RemoteViews（不能用默认 Chronometer 空白计时模板），
            // 点击状态栏药丸后立即展示课程名、教室/教师、时间节次、进度条与一键签到/详情/收起按钮。
            RemoteViews rv = buildExpandedCardRemoteViews(
                    ctx,
                    R.drawable.ic_capsule_class,
                    statusBadge,
                    countdownBadge,
                    course,
                    primaryMeta,
                    secondaryMeta.isEmpty() ? "点击查看完整课程表与课件" : secondaryMeta,
                    inProgress,
                    progressPct,
                    isExam || isDdl,
                    qrPi,
                    openPi,
                    dismissPi,
                    "扫码签到",
                    isDdl ? "立即提交" : (isExam ? "进入复习台" : "本课课件")
            );
            b.setCustomContentView(rv)
                    .setCustomBigContentView(rv)
                    .setCustomHeadsUpContentView(rv);
        } else {
            // 非魅族机型（含 Android 16 原生 Live Updates）：走标准模板 + 原生倒计时 + ProgressStyle
            b.setWhen(targetClockMs)
                    .setShowWhen(true)
                    .setUsesChronometer(true);
            if (Build.VERSION.SDK_INT >= 24) {
                b.setChronometerCountDown(true);
            }
            if (inProgress) {
                b.setProgress(totalMin, elapsedMin, false);
            }
            if (Build.VERSION.SDK_INT >= 23) {
                Icon qrIcon = Icon.createWithResource(ctx, R.drawable.ic_shortcut_qr);
                Icon ttIcon = Icon.createWithResource(ctx, R.drawable.ic_shortcut_timetable);
                Icon capIcon = Icon.createWithResource(ctx, R.drawable.ic_capsule_class);
                if (!isExam) {
                    b.addAction(new Notification.Action.Builder(qrIcon, "扫码签到", qrPi).build());
                }
                b.addAction(new Notification.Action.Builder(ttIcon, "课程表", openPi).build());
                b.addAction(new Notification.Action.Builder(capIcon, "收起", dismissPi).build());
            }
            if (Build.VERSION.SDK_INT >= 36) {
                applyAndroid16LiveUpdate(b, capsuleText, inProgress, elapsedMin, totalMin);
            }
        }

        nm.notify(LIVE_NOTIF_ID, b.build());
        ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_ACTIVE_SLOT, slotId)
                .apply();
    }

    /** 构造魅族 Flyme 11/12 实况通知展开详情卡片 RemoteViews */
    private static RemoteViews buildExpandedCardRemoteViews(
            Context ctx,
            int iconRes,
            String statusText,
            String countdownText,
            String courseTitle,
            String primaryMeta,
            String secondaryMeta,
            boolean showProgress,
            int progressPct,
            boolean hideQrButton,
            PendingIntent qrPi,
            PendingIntent openPi,
            PendingIntent dismissPi,
            String qrBtnLabel,
            String openBtnLabel) {
        RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.notif_live_class_card);
        rv.setImageViewResource(R.id.live_card_icon, iconRes);
        rv.setTextViewText(R.id.live_card_status, statusText == null ? "" : statusText);
        rv.setTextViewText(R.id.live_card_countdown, countdownText == null ? "" : countdownText);
        rv.setTextViewText(R.id.live_card_title, courseTitle == null ? "" : courseTitle);
        rv.setTextViewText(R.id.live_card_meta_primary, primaryMeta == null ? "" : primaryMeta);
        rv.setTextViewText(R.id.live_card_meta_secondary, secondaryMeta == null ? "" : secondaryMeta);
        rv.setViewVisibility(R.id.live_card_meta_secondary,
                (secondaryMeta == null || secondaryMeta.trim().isEmpty()) ? View.GONE : View.VISIBLE);
        if (showProgress) {
            rv.setViewVisibility(R.id.live_card_progress, View.VISIBLE);
            rv.setProgressBar(R.id.live_card_progress, 100, Math.max(0, Math.min(100, progressPct)), false);
        } else {
            rv.setViewVisibility(R.id.live_card_progress, View.GONE);
        }
        rv.setOnClickPendingIntent(R.id.live_card_root, openPi);
        rv.setTextViewText(R.id.live_btn_qr, qrBtnLabel);
        rv.setTextViewText(R.id.live_btn_open, openBtnLabel);
        rv.setViewVisibility(R.id.live_btn_qr, hideQrButton ? View.GONE : View.VISIBLE);
        rv.setOnClickPendingIntent(R.id.live_btn_qr, qrPi);
        rv.setOnClickPendingIntent(R.id.live_btn_open, openPi);
        rv.setOnClickPendingIntent(R.id.live_btn_dismiss, dismissPi);
        return rv;
    }

    private static void applyAndroid16LiveUpdate(
            Notification.Builder b,
            String shortText,
            boolean inProgress,
            int elapsed,
            int total) {
        try {
            Method req = Notification.Builder.class.getMethod("setRequestPromotedOngoing", boolean.class);
            req.invoke(b, true);
        } catch (Throwable ignored) { }
        try {
            Method chip = Notification.Builder.class.getMethod("setShortCriticalText", CharSequence.class);
            chip.invoke(b, trimShort(shortText, 12));
        } catch (Throwable ignored) { }
        if (inProgress) {
            try {
                Class<?> psClass = Class.forName("android.app.Notification$ProgressStyle");
                Object ps = psClass.getDeclaredConstructor().newInstance();
                Method setProg = psClass.getMethod("setProgress", int.class);
                int pct = total > 0 ? Math.max(1, Math.min(100, (elapsed * 100) / total)) : 0;
                setProg.invoke(ps, pct);
                if (ps instanceof Notification.Style) {
                    b.setStyle((Notification.Style) ps);
                }
            } catch (Throwable ignored) { }
        }
    }

    public static void scheduleAll(Context ctx, String jsonSlotsStr) {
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
                        Intent ci = new Intent(ctx, ClassLiveCapsuleReceiver.class);
                        ci.setAction(ACTION_SHOW_PHASE);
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

            JSONArray arr = (jsonSlotsStr == null || jsonSlotsStr.trim().isEmpty())
                    ? new JSONArray() : new JSONArray(jsonSlotsStr);
            if (arr.length() == 0) {
                cancelNotification(ctx);
                sp.edit().putString(KEY_CODES, "").putString(KEY_SLOTS, "[]").remove(KEY_ACTIVE_SLOT).apply();
                return;
            }

            long now = System.currentTimeMillis();
            StringBuilder codes = new StringBuilder();
            JSONArray persisted = new JSONArray();
            boolean anyActiveNow = false;
            String dismissedId = sp.getString(KEY_DISMISSED_ID, "");

            int count = Math.min(20, arr.length());
            for (int i = 0; i < count; i++) {
                JSONObject slot = arr.optJSONObject(i);
                if (slot == null) continue;
                if (isLongPracticalSlot(slot)) continue;
                long leadAt = slot.optLong("leadAt", 0L);
                long startAt = slot.optLong("startAt", 0L);
                long endAt = slot.optLong("endAt", 0L);
                if (endAt <= now + 5000L || endAt <= startAt) continue;
                if (leadAt <= 0L || leadAt > startAt) leadAt = startAt - 15 * 60000L;
                persisted.put(slot);

                String idStr = slot.optString("id", "live_" + i);
                String slotRaw = slot.toString();
                int baseCode = 80000 + (Math.abs(idStr.hashCode()) % 3000) * 3;

                if (now >= leadAt && now < endAt) {
                    anyActiveNow = true;
                    if (!idStr.equals(dismissedId)) {
                        postSlotCapsule(ctx, slot, now >= startAt ? "live" : "pre");
                    }
                    if (now < startAt) {
                        scheduleTick(ctx, am, baseCode + 1, startAt, "live", idStr, slotRaw);
                        appendCode(codes, baseCode + 1);
                    }
                } else if (leadAt > now + 3000L) {
                    scheduleTick(ctx, am, baseCode, leadAt, "pre", idStr, slotRaw);
                    appendCode(codes, baseCode);
                    scheduleTick(ctx, am, baseCode + 1, startAt, "live", idStr, slotRaw);
                    appendCode(codes, baseCode + 1);
                }

                scheduleTick(ctx, am, baseCode + 2, endAt, "end", idStr, "");
                appendCode(codes, baseCode + 2);
            }

            if (!anyActiveNow && !"preview".equals(sp.getString(KEY_ACTIVE_SLOT, ""))) {
                cancelNotification(ctx);
            }
            sp.edit()
                    .putString(KEY_CODES, codes.toString())
                    .putString(KEY_SLOTS, persisted.toString())
                    .apply();
            scheduleMidnightWidgetRefresh(ctx);
        } catch (Throwable ignored) { }
    }

    public static void refreshAllWidgets(Context ctx) {
        if (ctx == null) return;
        try { TimetableWidgetProvider.updateAll(ctx); } catch (Throwable ignored) { }
        try { DeadlineWidgetProvider.updateAll(ctx); } catch (Throwable ignored) { }
        try { NextClassWidgetProvider.updateAll(ctx); } catch (Throwable ignored) { }
    }

    /** 安排次日 00:01 自动静默刷新 3 个桌面微件，跨零点无需打开 App 也能推进课表和倒计时 */
    public static void scheduleMidnightWidgetRefresh(Context ctx) {
        if (ctx == null) return;
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            java.util.Calendar cal = java.util.Calendar.getInstance();
            cal.add(java.util.Calendar.DAY_OF_YEAR, 1);
            cal.set(java.util.Calendar.HOUR_OF_DAY, 0);
            cal.set(java.util.Calendar.MINUTE, 1);
            cal.set(java.util.Calendar.SECOND, 0);
            cal.set(java.util.Calendar.MILLISECOND, 0);
            Intent wi = new Intent(ctx, ClassLiveCapsuleReceiver.class);
            wi.setAction(ACTION_WIDGET_TICK);
            PendingIntent pi = PendingIntent.getBroadcast(
                    ctx, REQ_WIDGET_MIDNIGHT, wi,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            if (Build.VERSION.SDK_INT >= 23) {
                am.setAndAllowWhileIdle(AlarmManager.RTC, cal.getTimeInMillis(), pi);
            } else {
                am.set(AlarmManager.RTC, cal.getTimeInMillis(), pi);
            }
        } catch (Throwable ignored) { }
    }

    private static void appendCode(StringBuilder sb, int code) {
        if (sb.length() > 0) sb.append(',');
        sb.append(code);
    }

    private static void scheduleTick(
            Context ctx,
            AlarmManager am,
            int reqCode,
            long atMs,
            String phase,
            String slotId,
            String slotJson) {
        Intent ri = new Intent(ctx, ClassLiveCapsuleReceiver.class);
        ri.setAction(ACTION_SHOW_PHASE);
        ri.putExtra("phase", phase);
        ri.putExtra("slot_id", slotId == null ? "" : slotId);
        if (slotJson != null && !slotJson.isEmpty()) {
            ri.putExtra("slot_json", slotJson);
        }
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
            String saved = sp.getString(KEY_SLOTS, "");
            if (saved != null && !saved.trim().isEmpty()) {
                scheduleAll(ctx, saved);
            }
        } catch (Throwable ignored) { }
    }

    private static String trimShort(String s, int maxChars) {
        if (s == null) return "";
        String t = s.trim().replaceAll("\\s+", "");
        if (t.length() <= maxChars) return t;
        return t.substring(0, maxChars);
    }

    private static String joinNonEmpty(String sep, String... parts) {
        StringBuilder sb = new StringBuilder();
        for (String p : parts) {
            if (p == null) continue;
            String t = p.trim();
            if (t.isEmpty()) continue;
            if (sb.length() > 0) sb.append(sep);
            sb.append(t);
        }
        return sb.toString();
    }
}
