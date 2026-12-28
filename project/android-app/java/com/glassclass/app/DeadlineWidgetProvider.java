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

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 2×2 Flyme 桌面莫奈自适应 + 可交互 DDL & 考试倒计时微件（F6）：
 * - Android 12+ 自动跟随 Flyme 桌面壁纸莫奈色（system_accent1）微调玻璃光晕与描边
 * - 底部两条最紧急待办左侧圆圈支持「直接在桌面一键打勾完成」（伴随 mEngine 确认振感），
 *   秒级刷新微件并在回到 App 时自动同步状态至主库
 */
public class DeadlineWidgetProvider extends AppWidgetProvider {

    public static final String ACTION_TOGGLE_TODO = "com.glassclass.app.ACTION_WIDGET_TOGGLE_TODO";
    private static final String PREF_WIDGET_ACTIONS = "glassclass_widget_actions";
    private static final String KEY_PENDING_TOGGLES = "pending_toggles_json";

    public static String consumePendingWidgetToggles(Context ctx) {
        if (ctx == null) return "";
        try {
            SharedPreferences sp = ctx.getSharedPreferences(PREF_WIDGET_ACTIONS, Context.MODE_PRIVATE);
            String val = sp.getString(KEY_PENDING_TOGGLES, "");
            if (val != null && !val.isEmpty()) {
                sp.edit().remove(KEY_PENDING_TOGGLES).apply();
                return val;
            }
        } catch (Throwable ignored) { }
        return "";
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (context == null || intent == null) return;
        if (ACTION_TOGGLE_TODO.equals(intent.getAction())) {
            String todoId = intent.getStringExtra("todo_id");
            String todoKind = intent.getStringExtra("todo_kind");
            String todoTitle = intent.getStringExtra("todo_title");
            handleQuickToggle(context.getApplicationContext(), todoId, todoKind, todoTitle);
        }
    }

    private static void handleQuickToggle(Context ctx, String todoId, String todoKind, String todoTitle) {
        if ((todoId == null || todoId.isEmpty()) && (todoTitle == null || todoTitle.isEmpty())) return;
        try {
            MEngineHaptics.play(ctx, "confirm");
            SharedPreferences sp = ctx.getSharedPreferences(TimetableWidgetProvider.PREF_NAME, Context.MODE_PRIVATE);
            String raw = sp.getString(TimetableWidgetProvider.KEY_DATA, "");
            if (raw != null && !raw.isEmpty()) {
                JSONObject o = new JSONObject(raw);
                JSONArray todos = o.optJSONArray("todos");
                if (todos != null) {
                    JSONArray kept = new JSONArray();
                    boolean removed = false;
                    for (int i = 0; i < todos.length(); i++) {
                        JSONObject it = todos.optJSONObject(i);
                        if (it == null) continue;
                        String id = it.optString("id", "");
                        String title = it.optString("title", "");
                        boolean match = (!removed) && ((todoId != null && !todoId.isEmpty() && todoId.equals(id))
                                || ((todoId == null || todoId.isEmpty()) && todoTitle != null && todoTitle.equals(title)));
                        if (match) {
                            removed = true;
                            continue;
                        }
                        kept.put(it);
                    }
                    if (removed) {
                        o.put("todos", kept);
                        o.put("todoTotal", Math.max(0, o.optInt("todoTotal", kept.length() + 1) - 1));
                        sp.edit().putString(TimetableWidgetProvider.KEY_DATA, o.toString()).apply();
                    }
                }
            }

            SharedPreferences actSp = ctx.getSharedPreferences(PREF_WIDGET_ACTIONS, Context.MODE_PRIVATE);
            String cur = actSp.getString(KEY_PENDING_TOGGLES, "[]");
            JSONArray arr = new JSONArray(cur.isEmpty() ? "[]" : cur);
            JSONObject rec = new JSONObject();
            rec.put("id", todoId == null ? "" : todoId);
            rec.put("kind", todoKind == null ? "todo" : todoKind);
            rec.put("title", todoTitle == null ? "" : todoTitle);
            rec.put("at", System.currentTimeMillis());
            arr.put(rec);
            actSp.edit().putString(KEY_PENDING_TOGGLES, arr.toString()).apply();

            ClassLiveCapsuleReceiver.refreshAllWidgets(ctx);
        } catch (Throwable ignored) { }
    }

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
        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.putExtra("open_tab", "assignments");
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent openPi = PendingIntent.getActivity(
                context, 201, openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        rv.setOnClickPendingIntent(R.id.widget_deadline_root, openPi);
        rv.setOnClickPendingIntent(R.id.widget_ddl_header_tap, openPi);
        rv.setOnClickPendingIntent(R.id.widget_ddl_open_0, openPi);
        rv.setOnClickPendingIntent(R.id.widget_ddl_open_1, openPi);

        SharedPreferences sp = context.getSharedPreferences(TimetableWidgetProvider.PREF_NAME, Context.MODE_PRIVATE);
        String raw = sp.getString(TimetableWidgetProvider.KEY_DATA, "");

        JSONArray todos = new JSONArray();
        try {
            if (raw != null && !raw.isEmpty()) {
                JSONArray t = new JSONObject(raw).optJSONArray("todos");
                if (t != null) todos = t;
            }
        } catch (Throwable ignored) { }

        bindQuickCheck(context, rv, R.id.widget_ddl_check_0, todos.optJSONObject(0), 210, openPi);
        bindQuickCheck(context, rv, R.id.widget_ddl_check_1, todos.optJSONObject(1), 211, openPi);

        try {
            int accent = resolveMonetAccent(context, 0xFF60A5FA);
            Bitmap bmp = renderBitmap(raw, accent);
            rv.setImageViewBitmap(R.id.widget_deadline_img, bmp);
            mgr.updateAppWidget(widgetId, rv);
        } catch (Throwable ignored) { }
    }

    private static void bindQuickCheck(Context ctx, RemoteViews rv, int viewId, JSONObject item, int reqCode, PendingIntent fallbackPi) {
        if (item == null || item.optString("title", "").isEmpty()) {
            rv.setOnClickPendingIntent(viewId, fallbackPi);
            return;
        }
        Intent bi = new Intent(ctx, DeadlineWidgetProvider.class);
        bi.setAction(ACTION_TOGGLE_TODO);
        bi.putExtra("todo_id", item.optString("id", ""));
        bi.putExtra("todo_kind", item.optString("kind", "todo"));
        bi.putExtra("todo_title", item.optString("title", ""));
        PendingIntent pi = PendingIntent.getBroadcast(
                ctx, reqCode, bi, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        rv.setOnClickPendingIntent(viewId, pi);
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
        final int W = 440;
        final int H = 440;
        Bitmap bmp = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        c.drawColor(Color.TRANSPARENT);

        // Monet-tinted Obsidian Glass surface
        Paint bg = new Paint(Paint.ANTI_ALIAS_FLAG);
        int topGrad = blendColor(0xF2151A26, monetAccent, 0.14f);
        int botGrad = blendColor(0xF50B0E16, monetAccent, 0.06f);
        bg.setShader(new LinearGradient(0, 0, W, H, new int[]{topGrad, botGrad}, null, Shader.TileMode.CLAMP));
        c.drawRoundRect(new RectF(0, 0, W, H), 48f, 48f, bg);

        Paint border = new Paint(Paint.ANTI_ALIAS_FLAG);
        border.setStyle(Paint.Style.STROKE);
        border.setColor(Color.argb(66, Color.red(monetAccent), Color.green(monetAccent), Color.blue(monetAccent)));
        border.setStrokeWidth(2.4f);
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
        eye.setColor(monetAccent);
        eye.setTextSize(20f);
        eye.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        c.drawText("DDL · 轻触圆圈打勾", 32f, 52f, eye);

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

        // Hero block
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
            c.drawText(todoTotal > 0 ? "桌面点圆圈即可直接划掉" : "当前无紧急截止任务", 32f, 184f, heroSub);
        }

        // Divider
        Paint div = new Paint(Paint.ANTI_ALIAS_FLAG);
        div.setColor(0x1EFFFFFF);
        div.setStrokeWidth(1.5f);
        c.drawLine(32f, 212f, W - 32f, 212f, div);

        // Bottom 2 interactive rows with check rings
        Paint rowCard = new Paint(Paint.ANTI_ALIAS_FLAG);
        rowCard.setColor(0x16FFFFFF);
        Paint ring = new Paint(Paint.ANTI_ALIAS_FLAG);
        ring.setStyle(Paint.Style.STROKE);
        ring.setStrokeWidth(2.6f);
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
                ring.setColor(urgent ? 0xFFF43F5E : monetAccent);
                c.drawCircle(56f, r.centerY(), 11f, ring);

                String due = it.optString("due", "");
                float dueW = due.isEmpty() ? 0f : (rowDue.measureText(due) + 16f);
                if (!due.isEmpty()) {
                    rowDue.setColor(urgent ? 0xFFFCA5A5 : monetAccent);
                    c.drawText(due, r.right - 16f, r.centerY() + 7f, rowDue);
                }

                String t = ellipsize(it.optString("title", "作业"), rowTitle, r.width() - 78f - dueW);
                c.drawText(t, 80f, r.centerY() + 8f, rowTitle);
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
