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
import android.widget.RemoteViews;

import org.json.JSONObject;

/**
 * 4×1 黑曜钛金「下节课去哪」胶囊桌面微件：
 * - 上课中自动切换翠绿态显示「上课中 · 剩余 X 分钟」与教室
 * - 课前显示下一节课时间、节次与教室，点击直达课程表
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
        Intent intent = new Intent(context, MainActivity.class);
        intent.putExtra("open_tab", "timetable");
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(
                context, 202, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        rv.setOnClickPendingIntent(R.id.widget_nextclass_root, pi);

        SharedPreferences sp = context.getSharedPreferences(TimetableWidgetProvider.PREF_NAME, Context.MODE_PRIVATE);
        String raw = sp.getString(TimetableWidgetProvider.KEY_DATA, "");

        try {
            Bitmap bmp = renderBitmap(raw);
            rv.setImageViewBitmap(R.id.widget_nextclass_img, bmp);
            mgr.updateAppWidget(widgetId, rv);
        } catch (Throwable ignored) { }
    }

    private static Bitmap renderBitmap(String rawJson) {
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
        int cStart = isLive ? 0xF40B2922 : 0xF4141824;
        int cEnd = isLive ? 0xF6071815 : 0xF60A0D15;
        bg.setShader(new LinearGradient(0, 0, W, H, new int[]{cStart, cEnd}, null, Shader.TileMode.CLAMP));
        c.drawRoundRect(new RectF(0, 0, W, H), 52f, 52f, bg);

        Paint border = new Paint(Paint.ANTI_ALIAS_FLAG);
        border.setStyle(Paint.Style.STROKE);
        border.setColor(isLive ? 0x5534D399 : 0x26FFFFFF);
        border.setStrokeWidth(2.4f);
        c.drawRoundRect(new RectF(1.5f, 1.5f, W - 1.5f, H - 1.5f), 52f, 52f, border);

        // Left status accent bar + dot
        Paint accent = new Paint(Paint.ANTI_ALIAS_FLAG);
        accent.setColor(isLive ? 0xFF34D399 : (hasNext ? 0xFF3B82F6 : 0xFF64748B));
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
            sub = room.isEmpty() ? ("第 " + week + " 周 · 点击进入课程表") : room;
            pill = "上课中";
        } else if (hasNext) {
            String start = next.optString("start", "");
            String period = next.optString("period", "");
            eyebrow = "NEXT · 下一节" + (start.isEmpty() ? "" : (" · " + start)) + (period.isEmpty() ? "" : (" (" + period + ")"));
            title = next.optString("name", "下一节课");
            String room = next.optString("room", "");
            sub = room.isEmpty() ? "教室待定" : room;
            pill = start.isEmpty() ? ("W" + week) : start;
        } else {
            eyebrow = "GLASSCLASS · 第 " + week + " 周" + (dateLabel.isEmpty() ? "" : (" · " + dateLabel));
            title = "今日课程已全部结束";
            sub = "轻触查看完整周课表与学习笔记";
            pill = "W" + week;
        }

        // Right pill
        Paint pillTx = new Paint(Paint.ANTI_ALIAS_FLAG);
        pillTx.setTextSize(23f);
        pillTx.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        pillTx.setColor(isLive ? 0xFF6EE7B7 : (hasNext ? 0xFF93C5FD : 0xFFCBD5E1));
        float pw = Math.max(108f, pillTx.measureText(pill) + 36f);
        RectF pr = new RectF(W - 30f - pw, (H - 58f) / 2f, W - 30f, (H + 58f) / 2f);
        Paint pillBg = new Paint(Paint.ANTI_ALIAS_FLAG);
        pillBg.setColor(isLive ? 0x2A10B981 : (hasNext ? 0x263B82F6 : 0x1EFFFFFF));
        c.drawRoundRect(pr, 29f, 29f, pillBg);
        pillTx.setTextAlign(Paint.Align.CENTER);
        c.drawText(pill, pr.centerX(), pr.centerY() + 8f, pillTx);

        float textLeft = 56f;
        float maxW = pr.left - textLeft - 22f;

        Paint eyePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        eyePaint.setColor(isLive ? 0xFF6EE7B7 : (hasNext ? 0xFF93C5FD : 0xFF94A3B8));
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
