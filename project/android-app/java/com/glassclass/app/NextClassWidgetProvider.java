package com.glassclass.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.os.Build;
import android.widget.RemoteViews;

import org.json.JSONObject;

/**
 * 4×1 Flyme 莫奈壁纸融合 + 桌面一键扫码「下节课去哪」胶囊微件（F6）：
 * - Android 12+ 自动汲取 Flyme 壁纸莫奈强调色（system_accent1_200）融合深色玻璃底板
 * - 左侧主区域轻点 1 步直达该课课件 / 课程表；右侧胶囊轻点直接拉起原生扫码签到
 */
public class NextClassWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int id : appWidgetIds) {
            updateOne(context, appWidgetManager, id);
        }
    }

    public static void updateAll(Context context) {
        if (context == null) return;
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        ComponentName cn = new ComponentName(context, NextClassWidgetProvider.class);
        int[] ids = mgr.getAppWidgetIds(cn);
        if (ids != null) {
            for (int id : ids) updateOne(context, mgr, id);
        }
    }

    private static void updateOne(Context context, AppWidgetManager mgr, int widgetId) {
        RemoteViews rv = new RemoteViews(context.getPackageName(), R.layout.widget_nextclass);

        SharedPreferences sp = context.getSharedPreferences(TimetableWidgetProvider.PREF_NAME, Context.MODE_PRIVATE);
        String raw = sp.getString(TimetableWidgetProvider.KEY_DATA, "");

        String activeCourse = "";
        try {
            if (raw != null && !raw.isEmpty()) {
                JSONObject o = new JSONObject(raw);
                JSONObject live = o.optJSONObject("liveClass");
                JSONObject next = o.optJSONObject("nextClass");
                if (live != null && !live.optString("name", "").isEmpty()) activeCourse = live.optString("name", "");
                else if (next != null && !next.optString("name", "").isEmpty()) activeCourse = next.optString("name", "");
            }
        } catch (Throwable ignored) { }

        Intent bodyIntent = new Intent(context, MainActivity.class);
        if (!activeCourse.isEmpty()) {
            bodyIntent.putExtra("open_tab", "course_live");
            bodyIntent.putExtra("open_course", activeCourse);
        } else {
            bodyIntent.putExtra("open_tab", "timetable");
        }
        bodyIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent bodyPi = PendingIntent.getActivity(
                context, 202, bodyIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        rv.setOnClickPendingIntent(R.id.widget_nextclass_root, bodyPi);
        rv.setOnClickPendingIntent(R.id.widget_nextclass_body, bodyPi);

        // 右侧胶囊直开扫码签到
        Intent qrIntent = new Intent(context, MainActivity.class);
        qrIntent.putExtra("open_tab", "qr_scan");
        qrIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent qrPi = PendingIntent.getActivity(
                context, 203, qrIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        rv.setOnClickPendingIntent(R.id.widget_nextclass_qr, qrPi);

        try {
            int monetAccent = resolveMonetAccent(context, 0xFF93C5FD);
            Bitmap bmp = renderBitmap(raw, monetAccent);
            rv.setImageViewBitmap(R.id.widget_nextclass_img, bmp);
            mgr.updateAppWidget(widgetId, rv);
        } catch (Throwable ignored) { }
    }

    private static int resolveMonetAccent(Context ctx, int fallback) {
        if (Build.VERSION.SDK_INT >= 31 && ctx != null) {
            try {
                return ctx.getColor(android.R.color.system_accent1_200);
            } catch (Throwable ignored) { }
        }
        return fallback;
    }

    private static int blendColor(int c1, int c2, float ratio) {
        float inv = 1f - ratio;
        int r = Math.round(Color.red(c1) * inv + Color.red(c2) * ratio);
        int g = Math.round(Color.green(c1) * inv + Color.green(c2) * ratio);
        int b = Math.round(Color.blue(c1) * inv + Color.blue(c2) * ratio);
        return Color.argb(Color.alpha(c1), r, g, b);
    }

    private static Bitmap renderBitmap(String rawJson, int monetAccent) {
        final int W = 840;
        final int H = 196;
        Bitmap bmp = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        c.drawColor(Color.TRANSPARENT);

        JSONObject live = null;
        JSONObject next = null;
        int week = 1;
        String dateLabel = "";
        try {
            if (rawJson != null && !rawJson.isEmpty()) {
                JSONObject o = new JSONObject(rawJson);
                live = o.optJSONObject("liveClass");
                next = o.optJSONObject("nextClass");
                week = o.optInt("week", 1);
                dateLabel = o.optString("dateLabel", "");
            }
        } catch (Throwable ignored) { }

        boolean isLive = live != null && !live.optString("name", "").isEmpty();
        boolean hasNext = !isLive && next != null && !next.optString("name", "").isEmpty();

        Paint bg = new Paint(Paint.ANTI_ALIAS_FLAG);
        int cStart = isLive ? 0xF40B2922 : blendColor(0xF4141824, monetAccent, 0.14f);
        int cEnd = isLive ? 0xF6071815 : blendColor(0xF60A0D15, monetAccent, 0.06f);
        bg.setShader(new LinearGradient(0, 0, W, H, new int[]{cStart, cEnd}, null, Shader.TileMode.CLAMP));
        c.drawRoundRect(new RectF(0, 0, W, H), 52f, 52f, bg);

        Paint border = new Paint(Paint.ANTI_ALIAS_FLAG);
        border.setStyle(Paint.Style.STROKE);
        int bCol = isLive ? 0x5534D399 : Color.argb(68, Color.red(monetAccent), Color.green(monetAccent), Color.blue(monetAccent));
        border.setColor(bCol);
        border.setStrokeWidth(2.4f);
        c.drawRoundRect(new RectF(1.5f, 1.5f, W - 1.5f, H - 1.5f), 52f, 52f, border);

        // Left status accent bar
        Paint accent = new Paint(Paint.ANTI_ALIAS_FLAG);
        accent.setColor(isLive ? 0xFF34D399 : (hasNext ? monetAccent : 0xFF64748B));
        c.drawRoundRect(new RectF(26f, 44f, 34f, H - 44f), 4f, 4f, accent);

        String eyebrow;
        String title;
        String sub;
        String pill;

        if (isLive) {
            int rem = Math.max(1, live.optInt("remainMin", 20));
            eyebrow = "LIVE · 上课中 · 剩余 " + rem + " 分钟";
            title = live.optString("name", "正在上课");
            String room = live.optString("room", "");
            sub = room.isEmpty() ? ("第 " + week + " 周 · 轻触直达课件") : room;
            pill = "扫码签到";
        } else if (hasNext) {
            String start = next.optString("start", "");
            String period = next.optString("period", "");
            eyebrow = "NEXT · 下一节" + (start.isEmpty() ? "" : (" · " + start)) + (period.isEmpty() ? "" : (" (" + period + ")"));
            title = next.optString("name", "下一节课");
            String room = next.optString("room", "");
            sub = room.isEmpty() ? "教室待定" : room;
            pill = "扫码 · " + (start.isEmpty() ? ("W" + week) : start);
        } else {
            eyebrow = "GLASSCLASS · 第 " + week + " 周" + (dateLabel.isEmpty() ? "" : (" · " + dateLabel));
            title = "今日课程已全部结束";
            sub = "轻触查看周课表 · 右侧快速扫码";
            pill = "扫码签到";
        }

        // Right interactive QR pill
        Paint pillTx = new Paint(Paint.ANTI_ALIAS_FLAG);
        pillTx.setTextSize(22f);
        pillTx.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        pillTx.setColor(isLive ? 0xFF6EE7B7 : monetAccent);
        float pw = Math.max(146f, pillTx.measureText(pill) + 40f);
        RectF pr = new RectF(W - 28f - pw, (H - 64f) / 2f, W - 28f, (H + 64f) / 2f);
        Paint pillBg = new Paint(Paint.ANTI_ALIAS_FLAG);
        pillBg.setColor(isLive ? 0x2E10B981 : Color.argb(42, Color.red(monetAccent), Color.green(monetAccent), Color.blue(monetAccent)));
        c.drawRoundRect(pr, 32f, 32f, pillBg);
        pillTx.setTextAlign(Paint.Align.CENTER);
        c.drawText(pill, pr.centerX(), pr.centerY() + 8f, pillTx);

        float textLeft = 56f;
        float maxW = pr.left - textLeft - 20f;

        Paint eyePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        eyePaint.setColor(isLive ? 0xFF6EE7B7 : monetAccent);
        eyePaint.setTextSize(21f);
        eyePaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        c.drawText(ellipsize(eyebrow, eyePaint, maxW), textLeft, 58f, eyePaint);

        Paint titlePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        titlePaint.setColor(0xFFF8FAFC);
        titlePaint.setTextSize(36f);
        titlePaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        c.drawText(ellipsize(title, titlePaint, maxW), textLeft, 114f, titlePaint);

        Paint subPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        subPaint.setColor(0xFF94A3B8);
        subPaint.setTextSize(23f);
        c.drawText(ellipsize(sub, subPaint, maxW), textLeft, 156f, subPaint);

        return bmp;
    }

    private static String ellipsize(String text, Paint paint, float maxW) {
        if (text == null || text.isEmpty() || maxW <= 10f) return "";
        int count = paint.breakText(text, true, maxW, null);
        if (count >= text.length()) return text;
        if (count <= 1) return text.substring(0, 1);
        return text.substring(0, count - 1) + "…";
    }
}
