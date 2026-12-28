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

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 2×2 黑曜钛金 DDL & 考试倒计时桌面微件：
 * - 展示最近一场考试倒计时或待交作业总数 + 最紧急 2 条截止任务
 * - 点击直达作业与待办页
 */
public class DeadlineWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int id : appWidgetIds) {
            updateOne(context, appWidgetManager, id);
        }
    }

    public static void updateAll(Context context) {
        if (context == null) return;
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        ComponentName cn = new ComponentName(context, DeadlineWidgetProvider.class);
        int[] ids = mgr.getAppWidgetIds(cn);
        if (ids != null) {
            for (int id : ids) updateOne(context, mgr, id);
        }
    }

    private static void updateOne(Context context, AppWidgetManager mgr, int widgetId) {
        RemoteViews rv = new RemoteViews(context.getPackageName(), R.layout.widget_deadline);
        Intent intent = new Intent(context, MainActivity.class);
        intent.putExtra("open_tab", "assignments");
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(
                context, 201, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        rv.setOnClickPendingIntent(R.id.widget_deadline_root, pi);

        SharedPreferences sp = context.getSharedPreferences(TimetableWidgetProvider.PREF_NAME, Context.MODE_PRIVATE);
        String raw = sp.getString(TimetableWidgetProvider.KEY_DATA, "");

        try {
            Bitmap bmp = renderBitmap(raw);
            rv.setImageViewBitmap(R.id.widget_deadline_img, bmp);
            mgr.updateAppWidget(widgetId, rv);
        } catch (Throwable ignored) { }
    }

    private static Bitmap renderBitmap(String rawJson) {
        final int W = 440;
        final int H = 440;
        Bitmap bmp = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        c.drawColor(Color.TRANSPARENT);

        // Obsidian Titanium surface gradient
        Paint bg = new Paint(Paint.ANTI_ALIAS_FLAG);
        bg.setShader(new LinearGradient(0, 0, W, H,
                new int[]{0xF2151A26, 0xF50B0E16}, null, Shader.TileMode.CLAMP));
        c.drawRoundRect(new RectF(0, 0, W, H), 48f, 48f, bg);

        Paint border = new Paint(Paint.ANTI_ALIAS_FLAG);
        border.setStyle(Paint.Style.STROKE);
        border.setColor(0x28FFFFFF);
        border.setStrokeWidth(2.2f);
        c.drawRoundRect(new RectF(1.5f, 1.5f, W - 1.5f, H - 1.5f), 48f, 48f, border);

        int todoTotal = 0;
        JSONArray todos = new JSONArray();
        JSONObject nextExam = null;
        try {
            if (rawJson != null && !rawJson.isEmpty()) {
                JSONObject o = new JSONObject(rawJson);
                todoTotal = o.optInt("todoTotal", 0);
                JSONArray t = o.optJSONArray("todos");
                if (t != null) todos = t;
                nextExam = o.optJSONObject("nextExam");
            }
        } catch (Throwable ignored) { }

        // Top eyebrow
        Paint eye = new Paint(Paint.ANTI_ALIAS_FLAG);
        eye.setColor(0xFF94A3B8);
        eye.setTextSize(20f);
        eye.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        c.drawText("DDL · 倒计时", 32f, 52f, eye);

        // Pending pill
        String badge = todoTotal > 0 ? (todoTotal + " 项待交") : "已清空";
        Paint badgeTx = new Paint(Paint.ANTI_ALIAS_FLAG);
        badgeTx.setTextSize(17f);
        badgeTx.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        badgeTx.setColor(todoTotal > 0 ? 0xFFFCA5A5 : 0xFF6EE7B7);
        float bw = badgeTx.measureText(badge) + 22f;
        Paint badgeBg = new Paint(Paint.ANTI_ALIAS_FLAG);
        badgeBg.setColor(todoTotal > 0 ? 0x26EF4444 : 0x2410B981);
        RectF br = new RectF(W - 30f - bw, 28f, W - 30f, 60f);
        c.drawRoundRect(br, 16f, 16f, badgeBg);
        badgeTx.setTextAlign(Paint.Align.CENTER);
        c.drawText(badge, br.centerX(), 50f, badgeTx);

        // Hero block: next exam or urgent DDL count
        Paint heroNum = new Paint(Paint.ANTI_ALIAS_FLAG);
        heroNum.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        heroNum.setColor(0xFFF8FAFC);

        Paint heroSub = new Paint(Paint.ANTI_ALIAS_FLAG);
        heroSub.setColor(0xFFCBD5E1);
        heroSub.setTextSize(22f);

        if (nextExam != null && !nextExam.optString("name", "").isEmpty()) {
            String cd = nextExam.optString("countdown", "临近");
            heroNum.setTextSize(54f);
            heroNum.setColor(0xFFFDA4AF);
            c.drawText(ellipsize(cd, heroNum, W - 64f), 32f, 146f, heroNum);
            String exSub = "考 · " + nextExam.optString("name", "") + " " + nextExam.optString("date", "");
            c.drawText(ellipsize(exSub.trim(), heroSub, W - 64f), 32f, 184f, heroSub);
        } else {
            heroNum.setTextSize(62f);
            c.drawText(String.valueOf(todoTotal), 32f, 148f, heroNum);
            float nw = heroNum.measureText(String.valueOf(todoTotal));
            Paint unit = new Paint(Paint.ANTI_ALIAS_FLAG);
            unit.setColor(0xFF94A3B8);
            unit.setTextSize(24f);
            c.drawText(" 项未完成", 32f + nw + 4f, 144f, unit);
            c.drawText(todoTotal > 0 ? "优先处理临近截止作业" : "当前无紧急截止任务", 32f, 184f, heroSub);
        }

        // Divider
        Paint div = new Paint(Paint.ANTI_ALIAS_FLAG);
        div.setColor(0x1EFFFFFF);
        div.setStrokeWidth(1.5f);
        c.drawLine(32f, 212f, W - 32f, 212f, div);

        // Bottom 2 urgent tasks
        Paint rowCard = new Paint(Paint.ANTI_ALIAS_FLAG);
        rowCard.setColor(0x14FFFFFF);
        Paint dot = new Paint(Paint.ANTI_ALIAS_FLAG);
        Paint rowTitle = new Paint(Paint.ANTI_ALIAS_FLAG);
        rowTitle.setColor(0xFFF1F5F9);
        rowTitle.setTextSize(22f);
        rowTitle.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        Paint rowDue = new Paint(Paint.ANTI_ALIAS_FLAG);
        rowDue.setTextSize(18f);
        rowDue.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        rowDue.setTextAlign(Paint.Align.RIGHT);

        int rows = Math.min(2, todos.length());
        if (rows == 0) {
            Paint empty = new Paint(Paint.ANTI_ALIAS_FLAG);
            empty.setColor(0xFF64748B);
            empty.setTextSize(21f);
            empty.setTextAlign(Paint.Align.CENTER);
            c.drawText("今日清零 · 保持节奏", W / 2f, 326f, empty);
        } else {
            for (int i = 0; i < rows; i++) {
                JSONObject it = todos.optJSONObject(i);
                if (it == null) continue;
                float top = 232f + i * 94f;
                RectF r = new RectF(28f, top, W - 28f, top + 78f);
                c.drawRoundRect(r, 20f, 20f, rowCard);

                boolean urgent = it.optBoolean("urgent", false);
                dot.setColor(urgent ? 0xFFF43F5E : 0xFF3B82F6);
                c.drawCircle(50f, r.centerY(), 6f, dot);

                String due = it.optString("due", "");
                float dueW = due.isEmpty() ? 0f : (rowDue.measureText(due) + 16f);
                if (!due.isEmpty()) {
                    rowDue.setColor(urgent ? 0xFFFCA5A5 : 0xFF93C5FD);
                    c.drawText(due, r.right - 16f, r.centerY() + 7f, rowDue);
                }

                String t = ellipsize(it.optString("title", "作业"), rowTitle, r.width() - 60f - dueW);
                c.drawText(t, 68f, r.centerY() + 8f, rowTitle);
            }
        }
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
