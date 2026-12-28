package com.glassclass.app;

import android.app.PendingIntent;
import android.app.WallpaperColors;
import android.app.WallpaperManager;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

/**
 * 4×6 上下双层桌面小程序（桌面壁纸莫奈取色，独立于 App 内取色逻辑）：
 * - 上层 4×4（占 2/3 高度）：完整 7 日周课程表网格 + 朱红考试块，点击直达课程表页
 * - 下层 4×2（占 1/3 高度）：临近待办与作业清单（最多 4 项），点击直达作业与待办页
 * - Android 12+ 直接读取系统壁纸莫奈色板（system_accent1/2/3 & neutral）；
 *   Android 8.1–11 通过 WallpaperManager.getWallpaperColors 免权限提取壁纸主色并衍生柔和莫奈色板
 */
public class TimetableWidgetProvider extends AppWidgetProvider {

    public static final String PREF_NAME = "glassclass_widget";
    public static final String KEY_DATA = "payload";
    public static final String KEY_WEEK_OFFSET = "week_offset";
    public static final String ACTION_WEEK_STEP = "com.glassclass.app.ACTION_WIDGET_WEEK_STEP";

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (context == null || intent == null) return;
        if (ACTION_WEEK_STEP.equals(intent.getAction())) {
            int delta = intent.getIntExtra("delta", 0);
            SharedPreferences sp = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
            int cur = sp.getInt(KEY_WEEK_OFFSET, 0);
            int next = (delta == 0) ? 0 : Math.max(-10, Math.min(10, cur + delta));
            sp.edit().putInt(KEY_WEEK_OFFSET, next).apply();
            MEngineHaptics.play(context, "crown");
            updateAll(context);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateOne(context, appWidgetManager, appWidgetId);
        }
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager appWidgetManager, int appWidgetId, Bundle newOptions) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions);
        updateOne(context, appWidgetManager, appWidgetId);
    }

    public static void updateAll(Context context) {
        if (context == null) return;
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        ComponentName cn = new ComponentName(context, TimetableWidgetProvider.class);
        int[] ids = mgr.getAppWidgetIds(cn);
        if (ids != null) {
            for (int id : ids) updateOne(context, mgr, id);
        }
    }

    private static void updateOne(Context context, AppWidgetManager mgr, int widgetId) {
        RemoteViews rv = new RemoteViews(context.getPackageName(), R.layout.widget_timetable);

        // 顶部快捷切周按钮（上一周 / 回本周 / 下一周）
        rv.setOnClickPendingIntent(R.id.widget_week_prev, makeWeekStepPi(context, -1, 103));
        rv.setOnClickPendingIntent(R.id.widget_week_reset, makeWeekStepPi(context, 0, 104));
        rv.setOnClickPendingIntent(R.id.widget_week_next, makeWeekStepPi(context, 1, 105));

        // 上层 4×4 点击直达课程表
        Intent topIntent = new Intent(context, MainActivity.class);
        topIntent.putExtra("open_tab", "timetable");
        topIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent topPi = PendingIntent.getActivity(
                context, 101, topIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        rv.setOnClickPendingIntent(R.id.widget_tap_top, topPi);

        // 下层 4×2 点击直达作业与待办
        Intent botIntent = new Intent(context, MainActivity.class);
        botIntent.putExtra("open_tab", "assignments");
        botIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent botPi = PendingIntent.getActivity(
                context, 102, botIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        rv.setOnClickPendingIntent(R.id.widget_tap_bottom, botPi);

        SharedPreferences sp = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
        String raw = sp.getString(KEY_DATA, "");
        int weekOffset = sp.getInt(KEY_WEEK_OFFSET, 0);

        Bundle opts = mgr.getAppWidgetOptions(widgetId);
        // Android 竖屏 4×6 真实尺寸：(MIN_WIDTH, MAX_HEIGHT)
        int portW = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 340) : 340;
        int portH = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 520) : 520;
        if (portW < 220) portW = 340;
        if (portH < 300) portH = 520;

        // 严格控制 RemoteViews Bitmap 内存占用（<= 2.2MB），避免各厂商桌面报“无法加载微件”
        float aspect = Math.max(0.55f, Math.min(1.15f, (float) portW / (float) portH));
        int bmpW = 600;
        int bmpH = Math.round(bmpW / aspect);
        if (bmpH > 960) {
            bmpH = 960;
            bmpW = Math.round(bmpH * aspect);
        }

        try {
            MonetPalette pal = MonetPalette.fromWallpaper(context);
            Bitmap bmp = renderWidgetBitmap(raw, bmpW, bmpH, pal, weekOffset);
            rv.setImageViewBitmap(R.id.widget_grid_img, bmp);
            mgr.updateAppWidget(widgetId, rv);
        } catch (Throwable ignored) { }
    }

    private static PendingIntent makeWeekStepPi(Context ctx, int delta, int reqCode) {
        Intent i = new Intent(ctx, TimetableWidgetProvider.class);
        i.setAction(ACTION_WEEK_STEP);
        i.putExtra("delta", delta);
        return PendingIntent.getBroadcast(ctx, reqCode, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** 桌面壁纸莫奈取色色板（仅作用于桌面小组件） */
    private static final class MonetPalette {
        int surface;      // 半透明莫奈主底板
        int surfaceSub;   // 下层待办区柔和底板
        int border;       // 外描边
        int accent;       // 莫奈主强调色（周次/今日/圆点）
        int accentSoft;   // 莫奈主色淡底（胶囊/今日列）
        int ink;          // 主文字
        int inkSub;       // 次级文字
        int line;         // 极轻引导线
        int[] cardFills;  // 课程卡柔和底色（由壁纸 3 组色衍生）
        int[] cardInks;   // 课程卡高对比主色文字
        int[] cardSubs;   // 课程卡教室次级文字
        int[] cardStrokes;

        static MonetPalette fromWallpaper(Context ctx) {
            MonetPalette p = new MonetPalette();
            int a1 = 0xFF3E6352, a1Soft = 0xFFE6F0EA;
            int a2 = 0xFF3B5A78, a2Soft = 0xFFE7EFF7;
            int a3 = 0xFF6B538C, a3Soft = 0xFFEEEAF7;
            int nSurface = 0xFFF7F7F4;
            int nInk = 0xFF1A1C1B;
            int nSub = 0xFF5F6360;

            boolean extracted = false;
            // 1) Android 12+ 原生系统壁纸莫奈动态色（Material You）
            if (Build.VERSION.SDK_INT >= 31) {
                try {
                    a1 = ctx.getColor(android.R.color.system_accent1_600);
                    a1Soft = ctx.getColor(android.R.color.system_accent1_100);
                    a2 = ctx.getColor(android.R.color.system_accent2_600);
                    a2Soft = ctx.getColor(android.R.color.system_accent2_100);
                    a3 = ctx.getColor(android.R.color.system_accent3_600);
                    a3Soft = ctx.getColor(android.R.color.system_accent3_100);
                    nSurface = ctx.getColor(android.R.color.system_neutral1_50);
                    nInk = ctx.getColor(android.R.color.system_neutral1_900);
                    nSub = ctx.getColor(android.R.color.system_neutral2_600);
                    extracted = true;
                } catch (Throwable ignored) { }
            }

            // 2) Android 8.1–11 通过 WallpaperManager.getWallpaperColors 免权限提取壁纸色
            if (!extracted && Build.VERSION.SDK_INT >= 27) {
                try {
                    WallpaperManager wm = WallpaperManager.getInstance(ctx);
                    WallpaperColors wc = wm != null ? wm.getWallpaperColors(WallpaperManager.FLAG_SYSTEM) : null;
                    if (wc != null && wc.getPrimaryColor() != null) {
                        int c1 = wc.getPrimaryColor().toArgb();
                        int c2 = wc.getSecondaryColor() != null ? wc.getSecondaryColor().toArgb() : shiftHue(c1, 42f);
                        int c3 = wc.getTertiaryColor() != null ? wc.getTertiaryColor().toArgb() : shiftHue(c1, -48f);
                        a1 = ensureReadableAccent(c1);
                        a2 = ensureReadableAccent(c2);
                        a3 = ensureReadableAccent(c3);
                        a1Soft = blend(0xFFFFFFFF, a1, 0.13f);
                        a2Soft = blend(0xFFFFFFFF, a2, 0.13f);
                        a3Soft = blend(0xFFFFFFFF, a3, 0.13f);
                        nSurface = blend(0xFFFFFFFF, a1, 0.045f);
                        nInk = blend(0xFF141414, a1, 0.12f);
                        nSub = blend(0xFF606060, a1, 0.15f);
                        extracted = true;
                    }
                } catch (Throwable ignored) { }
            }

            // 生成和谐 6 组莫奈课程卡色板（基于壁纸 3 主色 + 3 邻近色）
            int a4 = ensureReadableAccent(shiftHue(a1, 28f));
            int a5 = ensureReadableAccent(shiftHue(a2, -28f));
            int a6 = ensureReadableAccent(shiftHue(a3, 35f));

            p.surface = withAlpha(blend(0xFFFFFFFF, nSurface, 0.65f), 238);
            p.surfaceSub = withAlpha(blend(0xFFFFFFFF, a1Soft, 0.32f), 224);
            p.border = withAlpha(a1, 34);
            p.accent = a1;
            p.accentSoft = withAlpha(a1, 24);
            p.ink = nInk;
            p.inkSub = nSub;
            p.line = withAlpha(nInk, 16);

            int[] bases = {a1, a2, a3, a4, a5, a6};
            int[] softs = {
                    blend(0xFFFFFFFF, a1Soft, 0.68f),
                    blend(0xFFFFFFFF, a2Soft, 0.68f),
                    blend(0xFFFFFFFF, a3Soft, 0.68f),
                    blend(0xFFFFFFFF, a4, 0.13f),
                    blend(0xFFFFFFFF, a5, 0.13f),
                    blend(0xFFFFFFFF, a6, 0.13f)
            };
            p.cardFills = new int[6];
            p.cardInks = new int[6];
            p.cardSubs = new int[6];
            p.cardStrokes = new int[6];
            for (int i = 0; i < 6; i++) {
                p.cardFills[i] = softs[i];
                p.cardInks[i] = darken(bases[i], 0.72f);
                p.cardSubs[i] = blend(p.cardInks[i], 0xFFFFFFFF, 0.34f);
                p.cardStrokes[i] = withAlpha(bases[i], 38);
            }
            return p;
        }

        private static int ensureReadableAccent(int c) {
            float[] hsv = new float[3];
            Color.colorToHSV(c, hsv);
            if (hsv[1] < 0.24f) hsv[1] = 0.28f;
            if (hsv[1] > 0.72f) hsv[1] = 0.65f;
            if (hsv[2] > 0.68f) hsv[2] = 0.56f;
            if (hsv[2] < 0.28f) hsv[2] = 0.42f;
            return Color.HSVToColor(hsv);
        }

        private static int shiftHue(int c, float deg) {
            float[] hsv = new float[3];
            Color.colorToHSV(c, hsv);
            hsv[0] = (hsv[0] + deg + 360f) % 360f;
            return Color.HSVToColor(hsv);
        }

        private static int darken(int c, float factor) {
            int r = Math.round(Color.red(c) * factor);
            int g = Math.round(Color.green(c) * factor);
            int b = Math.round(Color.blue(c) * factor);
            return Color.rgb(Math.max(0, Math.min(255, r)), Math.max(0, Math.min(255, g)), Math.max(0, Math.min(255, b)));
        }

        private static int blend(int c1, int c2, float ratio) {
            float inv = 1f - ratio;
            int r = Math.round(Color.red(c1) * inv + Color.red(c2) * ratio);
            int g = Math.round(Color.green(c1) * inv + Color.green(c2) * ratio);
            int b = Math.round(Color.blue(c1) * inv + Color.blue(c2) * ratio);
            return Color.rgb(r, g, b);
        }

        private static int withAlpha(int c, int alpha) {
            return Color.argb(Math.max(0, Math.min(255, alpha)), Color.red(c), Color.green(c), Color.blue(c));
        }
    }

    private static Bitmap renderWidgetBitmap(String rawJson, int outW, int outH, MonetPalette pal, int weekOffset) {
        Bitmap bmp = Bitmap.createBitmap(outW, outH, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        c.drawColor(Color.TRANSPARENT);

        // 在虚拟 1020px 宽坐标系内绘制，再按等比缩放输出到安全分辨率 Bitmap，排版清晰且不超内存
        final int W = 1020;
        final float scale = (float) outW / (float) W;
        final int H = Math.round(outH / scale);
        c.scale(scale, scale);

        // 整体莫奈半透明玻璃底板
        Paint rootBg = new Paint(Paint.ANTI_ALIAS_FLAG);
        rootBg.setColor(pal.surface);
        c.drawRoundRect(new RectF(0, 0, W, H), 42f, 42f, rootBg);

        Paint rootBorder = new Paint(Paint.ANTI_ALIAS_FLAG);
        rootBorder.setStyle(Paint.Style.STROKE);
        rootBorder.setColor(pal.border);
        rootBorder.setStrokeWidth(2.5f);
        c.drawRoundRect(new RectF(1.5f, 1.5f, W - 1.5f, H - 1.5f), 42f, 42f, rootBorder);

        int baseWeek = 1;
        int totalWeeks = 20;
        String dateLabel = "";
        int today = currentWeekday();
        JSONArray courses = new JSONArray();
        JSONArray exams = new JSONArray();
        JSONArray todos = new JSONArray();
        int todoTotal = 0;

        try {
            if (rawJson != null && !rawJson.isEmpty()) {
                JSONObject o = new JSONObject(rawJson);
                baseWeek = o.optInt("week", 1);
                totalWeeks = o.optInt("totalWeeks", 20);
                dateLabel = o.optString("dateLabel", "");
                int t = o.optInt("today", 0);
                if (t >= 1 && t <= 7) today = t;
                int targetWeek = Math.max(1, Math.min(totalWeeks, baseWeek + weekOffset));
                JSONArray allEntries = o.optJSONArray("allEntries");
                if (weekOffset != 0 && allEntries != null && allEntries.length() > 0) {
                    courses = filterEntriesForWeek(allEntries, targetWeek);
                    dateLabel = "预览第 " + targetWeek + " 周（点中间回本周）";
                } else {
                    JSONArray cArr = o.optJSONArray("courses");
                    if (cArr != null) courses = cArr;
                    JSONArray eArr = o.optJSONArray("exams");
                    if (eArr != null) exams = eArr;
                }
                baseWeek = targetWeek;
                JSONArray tArr = o.optJSONArray("todos");
                if (tArr != null) todos = tArr;
                todoTotal = o.optInt("todoTotal", todos.length());
            }
        } catch (Exception ignored) { }

        // ============================================================
        // 上下两层划分：上层 4×4（2/3 高度）放课程表，下层 4×2（1/3 高度）放待办
        // ============================================================
        final float splitY = H * (4f / 6f);
        final float padX = W * 0.030f;

        drawTopTimetableSection(c, W, splitY, padX, baseWeek, totalWeeks, dateLabel, weekOffset == 0 ? today : 0, courses, exams, pal);
        drawBottomTodoSection(c, W, splitY, H, padX, todos, todoTotal, pal);

        return bmp;
    }

    private static JSONArray filterEntriesForWeek(JSONArray allEntries, int week) {
        JSONArray out = new JSONArray();
        for (int i = 0; i < allEntries.length(); i++) {
            JSONObject e = allEntries.optJSONObject(i);
            if (e == null) continue;
            JSONArray wks = e.optJSONArray("weeks");
            if (wks == null || wks.length() == 0) {
                out.put(e);
                continue;
            }
            for (int j = 0; j < wks.length(); j++) {
                if (wks.optInt(j, -1) == week) {
                    out.put(e);
                    break;
                }
            }
        }
        return out;
    }

    private static void drawTopTimetableSection(Canvas c, int W, float sectionBottom, float padX,
                                                int week, int totalWeeks, String dateLabel, int today,
                                                JSONArray courses, JSONArray exams, MonetPalette pal) {
        final float padTop = 26f;
        final float headerH = 64f;
        final float dayHeaderH = 44f;
        final float gutterW = 38f;

        final float gridLeft = padX + gutterW;
        final float gridRight = W - padX;
        final float gridTop = padTop + headerH + dayHeaderH;
        final float gridBottom = sectionBottom - 16f;
        final float colW = (gridRight - gridLeft) / 7f;
        final float rowH = (gridBottom - gridTop) / 10f;

        // 顶部栏：莫奈主色 ‹ W13 课程表 ›
        Paint wkPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        wkPaint.setColor(pal.accent);
        wkPaint.setTextSize(32f);
        wkPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        String wkTag = "‹ W" + week;
        float headerBaseline = padTop + headerH * 0.64f;
        c.drawText(wkTag, padX, headerBaseline, wkPaint);

        float wkW = wkPaint.measureText(wkTag);
        Paint titlePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        titlePaint.setColor(pal.ink);
        titlePaint.setTextSize(32f);
        titlePaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        c.drawText(" 课程表", padX + wkW + 4f, headerBaseline, titlePaint);

        // 右侧胶囊（含 › 翻周指示）
        String rightText = (dateLabel.isEmpty() ? ("共 " + totalWeeks + " 周") : dateLabel)
                + (exams.length() > 0 ? (" · " + exams.length() + "场考") : "") + " ›";
        Paint subPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        subPaint.setTextSize(21f);
        subPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        subPaint.setColor(exams.length() > 0 ? 0xFFE53224 : pal.accent);
        float subW = subPaint.measureText(rightText);

        Paint pillBg = new Paint(Paint.ANTI_ALIAS_FLAG);
        pillBg.setColor(exams.length() > 0 ? 0x18E53224 : pal.accentSoft);
        RectF pillRect = new RectF(gridRight - subW - 26f, headerBaseline - 26f, gridRight, headerBaseline + 9f);
        c.drawRoundRect(pillRect, 18f, 18f, pillBg);
        subPaint.setTextAlign(Paint.Align.CENTER);
        c.drawText(rightText, pillRect.centerX(), headerBaseline - 2f, subPaint);

        // 今日列莫奈淡底高亮（预览其他周时不标今日列）
        if (today >= 1 && today <= 7) {
            Paint todayColPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            todayColPaint.setColor(MonetPalette.withAlpha(pal.accent, 14));
            float todayX = gridLeft + (today - 1) * colW;
            c.drawRoundRect(new RectF(todayX + 2f, padTop + headerH + 2f, todayX + colW - 2f, gridBottom), 14f, 14f, todayColPaint);
        }

        // 星期表头
        String[] dayLabels = {"一", "二", "三", "四", "五", "六", "日"};
        Paint dayPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        dayPaint.setTextSize(22f);
        dayPaint.setTextAlign(Paint.Align.CENTER);
        Paint todayCircle = new Paint(Paint.ANTI_ALIAS_FLAG);
        todayCircle.setColor(pal.accent);

        float dayCenterY = padTop + headerH + dayHeaderH * 0.56f;
        for (int d = 0; d < 7; d++) {
            float cx = gridLeft + d * colW + colW / 2f;
            boolean isToday = (d + 1 == today);
            if (isToday) {
                c.drawCircle(cx, dayCenterY - 5f, 18f, todayCircle);
                dayPaint.setColor(0xFFFFFFFF);
                dayPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            } else {
                dayPaint.setColor(pal.inkSub);
                dayPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.NORMAL));
            }
            c.drawText(dayLabels[d], cx, dayCenterY + 2f, dayPaint);
        }

        // 极轻引导线
        Paint hLine = new Paint(Paint.ANTI_ALIAS_FLAG);
        hLine.setColor(pal.line);
        hLine.setStrokeWidth(1.5f);
        Paint vLine = new Paint(Paint.ANTI_ALIAS_FLAG);
        vLine.setColor(MonetPalette.withAlpha(pal.ink, 10));
        vLine.setStrokeWidth(1f);

        Paint periodPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        periodPaint.setColor(MonetPalette.withAlpha(pal.inkSub, 150));
        periodPaint.setTextSize(17f);
        periodPaint.setTextAlign(Paint.Align.CENTER);

        for (int p = 0; p < 10; p++) {
            float y = gridTop + p * rowH;
            if (p == 0 || p == 2 || p == 4 || p == 6 || p == 8) {
                c.drawLine(gridLeft, y, gridRight, y, hLine);
            }
            c.drawText(String.valueOf(p + 1), padX + gutterW * 0.44f, y + rowH * 0.64f, periodPaint);
        }
        for (int d = 1; d < 7; d++) {
            float x = gridLeft + d * colW;
            c.drawLine(x, gridTop, x, gridBottom, vLine);
        }

        // 绘制莫奈柔和课程卡
        Paint cardBg = new Paint(Paint.ANTI_ALIAS_FLAG);
        Paint cardStroke = new Paint(Paint.ANTI_ALIAS_FLAG);
        cardStroke.setStyle(Paint.Style.STROKE);
        cardStroke.setStrokeWidth(1.5f);
        Paint namePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        namePaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        Paint roomPaint = new Paint(Paint.ANTI_ALIAS_FLAG);

        float padCell = 3.5f;
        float radius = 14f;
        int drawn = 0;

        for (int i = 0; i < courses.length(); i++) {
            JSONObject item = courses.optJSONObject(i);
            if (item == null) continue;
            int wd = item.optInt("weekday", 0);
            int st = Math.max(1, Math.min(10, item.optInt("start", 1)));
            int en = Math.max(st, Math.min(10, item.optInt("end", st)));
            if (wd < 1 || wd > 7) continue;

            float left = gridLeft + (wd - 1) * colW + padCell;
            float right = gridLeft + wd * colW - padCell;
            float top = gridTop + (st - 1) * rowH + padCell;
            float bottom = gridTop + en * rowH - padCell;

            String name = item.optString("name", "课程");
            String room = cleanRoom(item.optString("room", ""));
            int ci = Math.abs(name.hashCode()) % pal.cardFills.length;

            RectF r = new RectF(left, top, right, bottom);
            cardBg.setColor(pal.cardFills[ci]);
            c.drawRoundRect(r, radius, radius, cardBg);
            cardStroke.setColor(pal.cardStrokes[ci]);
            c.drawRoundRect(r, radius, radius, cardStroke);

            float ts = Math.min(20f, Math.max(16f, colW * 0.155f));
            namePaint.setColor(pal.cardInks[ci]);
            namePaint.setTextSize(ts);
            roomPaint.setColor(pal.cardSubs[ci]);
            roomPaint.setTextSize(ts * 0.78f);
            drawCellText(c, name, room, left + 8f, top + ts + 5f, right - left - 16f, bottom - top - 10f, namePaint, roomPaint);
            drawn++;
        }

        // 考试块：高对比朱红卡片
        for (int i = 0; i < exams.length(); i++) {
            JSONObject ex = exams.optJSONObject(i);
            if (ex == null) continue;
            int wd = ex.optInt("weekday", 0);
            int st = Math.max(1, Math.min(10, ex.optInt("start", 1)));
            int en = Math.max(st, Math.min(10, ex.optInt("end", Math.min(10, st + 1))));
            if (wd < 1 || wd > 7) continue;

            float left = gridLeft + (wd - 1) * colW + padCell;
            float right = gridLeft + wd * colW - padCell;
            float top = gridTop + (st - 1) * rowH + padCell;
            float bottom = gridTop + en * rowH - padCell;

            RectF r = new RectF(left, top, right, bottom);
            cardBg.setColor(0xFFE53224);
            c.drawRoundRect(r, radius, radius, cardBg);

            Paint tagBg = new Paint(Paint.ANTI_ALIAS_FLAG);
            tagBg.setColor(0x38FFFFFF);
            RectF tagRect = new RectF(left + 7f, top + 6f, left + 36f, top + 25f);
            c.drawRoundRect(tagRect, 6f, 6f, tagBg);
            Paint tagTx = new Paint(Paint.ANTI_ALIAS_FLAG);
            tagTx.setColor(0xFFFFFFFF);
            tagTx.setTextSize(14f);
            tagTx.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            tagTx.setTextAlign(Paint.Align.CENTER);
            c.drawText("考", tagRect.centerX(), tagRect.bottom - 4f, tagTx);

            String name = ex.optString("name", "考试");
            String room = cleanRoom(ex.optString("room", ""));
            String time = ex.optString("time", "");
            String sub = (!time.isEmpty() && !room.isEmpty()) ? (time + " " + room)
                    : (!time.isEmpty() ? time : room);

            float ts = Math.min(19.5f, Math.max(16f, colW * 0.15f));
            namePaint.setColor(0xFFFFFFFF);
            namePaint.setTextSize(ts);
            roomPaint.setColor(0xDCFFFFFF);
            roomPaint.setTextSize(ts * 0.76f);
            drawCellText(c, name, sub, left + 7f, top + 30f + ts, right - left - 14f, bottom - top - 34f, namePaint, roomPaint);
            drawn++;
        }

        if (drawn == 0) {
            Paint emptyTx = new Paint(Paint.ANTI_ALIAS_FLAG);
            emptyTx.setColor(pal.inkSub);
            emptyTx.setTextSize(24f);
            emptyTx.setTextAlign(Paint.Align.CENTER);
            c.drawText("本周暂无排课 · 点击打开课表", (gridLeft + gridRight) / 2f, (gridTop + gridBottom) / 2f, emptyTx);
        }
    }

    /** 下层 4×2 区域：待办与作业列表（最多 4 项） */
    private static void drawBottomTodoSection(Canvas c, int W, float topY, int H, float padX,
                                              JSONArray todos, int todoTotal, MonetPalette pal) {
        // 柔和莫奈内嵌卡片容器，清晰区分上下 4×4 与 4×2 两层
        RectF panel = new RectF(padX - 6f, topY + 4f, W - padX + 6f, H - 20f);
        Paint panelBg = new Paint(Paint.ANTI_ALIAS_FLAG);
        panelBg.setColor(pal.surfaceSub);
        c.drawRoundRect(panel, 28f, 28f, panelBg);

        Paint panelBorder = new Paint(Paint.ANTI_ALIAS_FLAG);
        panelBorder.setStyle(Paint.Style.STROKE);
        panelBorder.setColor(MonetPalette.withAlpha(pal.accent, 26));
        panelBorder.setStrokeWidth(1.5f);
        c.drawRoundRect(panel, 28f, 28f, panelBorder);

        float innerLeft = panel.left + 24f;
        float innerRight = panel.right - 24f;
        float headerY = panel.top + 44f;

        Paint hTitle = new Paint(Paint.ANTI_ALIAS_FLAG);
        hTitle.setColor(pal.ink);
        hTitle.setTextSize(27f);
        hTitle.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        c.drawText("待办事项", innerLeft, headerY, hTitle);

        String badgeTxt = todoTotal > 0 ? (todoTotal + " 项待完成 →") : "全部完成 →";
        Paint badgeTx = new Paint(Paint.ANTI_ALIAS_FLAG);
        badgeTx.setColor(pal.accent);
        badgeTx.setTextSize(20f);
        badgeTx.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        badgeTx.setTextAlign(Paint.Align.RIGHT);
        c.drawText(badgeTxt, innerRight, headerY - 2f, badgeTx);

        float listTop = headerY + 20f;
        float listBottom = panel.bottom - 18f;

        if (todos.length() == 0) {
            Paint emptyTx = new Paint(Paint.ANTI_ALIAS_FLAG);
            emptyTx.setColor(pal.inkSub);
            emptyTx.setTextSize(23f);
            emptyTx.setTextAlign(Paint.Align.CENTER);
            c.drawText("当前暂无未完成作业或待办", panel.centerX(), (listTop + listBottom) / 2f + 8f, emptyTx);
            return;
        }

        int showCount = Math.min(4, todos.length());
        float availH = Math.max(120f, listBottom - listTop);
        float rowH = availH / 4f;

        Paint dotPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        Paint titlePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        titlePaint.setColor(pal.ink);
        titlePaint.setTextSize(24f);
        titlePaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));

        Paint metaPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        metaPaint.setColor(pal.inkSub);
        metaPaint.setTextSize(19f);

        Paint dueBg = new Paint(Paint.ANTI_ALIAS_FLAG);
        Paint dueTx = new Paint(Paint.ANTI_ALIAS_FLAG);
        dueTx.setTextSize(18f);
        dueTx.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        dueTx.setTextAlign(Paint.Align.CENTER);

        Paint sep = new Paint(Paint.ANTI_ALIAS_FLAG);
        sep.setColor(pal.line);
        sep.setStrokeWidth(1.2f);

        for (int i = 0; i < showCount; i++) {
            JSONObject it = todos.optJSONObject(i);
            if (it == null) continue;
            float ry = listTop + i * rowH;
            float cy = ry + rowH * 0.50f;

            if (i > 0) {
                c.drawLine(innerLeft + 24f, ry, innerRight, ry, sep);
            }

            boolean urgent = it.optBoolean("urgent", false);
            dotPaint.setColor(urgent ? 0xFFE53224 : pal.accent);
            c.drawCircle(innerLeft + 8f, cy - 2f, 6.5f, dotPaint);

            String due = it.optString("due", "");
            float rightReserve = 0f;
            if (!due.isEmpty()) {
                float dw = dueTx.measureText(due) + 24f;
                rightReserve = dw + 14f;
                dueBg.setColor(urgent ? 0x1AE53224 : pal.accentSoft);
                dueTx.setColor(urgent ? 0xFFE53224 : pal.accent);
                RectF dr = new RectF(innerRight - dw, cy - 19f, innerRight, cy + 15f);
                c.drawRoundRect(dr, 14f, 14f, dueBg);
                c.drawText(due, dr.centerX(), cy + 5f, dueTx);
            }

            float textLeft = innerLeft + 28f;
            float maxTextW = Math.max(120f, innerRight - rightReserve - textLeft);
            String title = ellipsize(it.optString("title", "待办"), titlePaint, maxTextW);
            String meta = ellipsize(it.optString("meta", ""), metaPaint, maxTextW);

            if (!meta.isEmpty() && rowH >= 64f) {
                c.drawText(title, textLeft, cy - 4f, titlePaint);
                c.drawText(meta, textLeft, cy + 22f, metaPaint);
            } else {
                c.drawText(title, textLeft, cy + 8f, titlePaint);
            }
        }
    }

    private static String ellipsize(String text, Paint paint, float maxW) {
        if (text == null || text.isEmpty()) return "";
        int count = paint.breakText(text, true, maxW, null);
        if (count >= text.length()) return text;
        if (count <= 1) return text.substring(0, 1);
        return text.substring(0, count - 1) + "…";
    }

    private static String cleanRoom(String raw) {
        if (raw == null) return "";
        return raw.replace("（本科）", "").replace("(本科)", "")
                .replace("（本科设计两用）", "").replace("(本科设计两用)", "")
                .replaceAll("^\\*", "").trim();
    }

    private static void drawCellText(Canvas c, String title, String sub,
                                     float x, float startY, float maxW, float maxH,
                                     Paint titlePaint, Paint subPaint) {
        if (maxW <= 10f || maxH <= 14f) return;
        int maxTitleLines = (sub != null && !sub.isEmpty()) ? 3 : 4;
        List<String> lines = wrapText(title, titlePaint, maxW, maxTitleLines);
        float y = startY;
        float lineH = titlePaint.getTextSize() * 1.20f;
        for (String line : lines) {
            if (y > startY + maxH - 4f) return;
            c.drawText(line, x, y, titlePaint);
            y += lineH;
        }
        if (sub != null && !sub.isEmpty() && y <= startY + maxH + 4f) {
            y += 2f;
            List<String> subLines = wrapText(sub, subPaint, maxW, 2);
            float subH = subPaint.getTextSize() * 1.15f;
            for (String sl : subLines) {
                if (y > startY + maxH + 6f) break;
                c.drawText(sl, x, y, subPaint);
                y += subH;
            }
        }
    }

    private static List<String> wrapText(String text, Paint paint, float maxW, int maxLines) {
        List<String> out = new ArrayList<>();
        if (text == null || text.isEmpty()) return out;
        int start = 0;
        int len = text.length();
        while (start < len && out.size() < maxLines) {
            int count = paint.breakText(text, start, len, true, maxW, null);
            if (count <= 0) break;
            String chunk = text.substring(start, start + count);
            start += count;
            if (out.size() == maxLines - 1 && start < len && chunk.length() > 1) {
                chunk = chunk.substring(0, chunk.length() - 1) + "…";
            }
            out.add(chunk);
        }
        return out;
    }

    private static int currentWeekday() {
        int dow = Calendar.getInstance().get(Calendar.DAY_OF_WEEK);
        return dow == Calendar.SUNDAY ? 7 : (dow - 1);
    }
}
