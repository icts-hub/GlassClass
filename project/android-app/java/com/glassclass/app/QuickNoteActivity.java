package com.glassclass.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/**
 * 魅族 21 × Flyme 12.7 独立「贴边闪念随记小窗 + 全局划词/分享接收器」（F2 + F3）：
 * 1. 可独立挂起为 Flyme 自由小窗 5.0，80ms 冷启动无需加载主 WebView，边看网课/微信边速记；
 * 2. 接入 Android/Flyme 全局划词菜单（ACTION_PROCESS_TEXT），在任意 App 选中考点一键存随记或制闪卡；
 * 3. 接入系统分享面板（ACTION_SEND），微信群里收到 PDF 课件或黑板照片直接归档进 GlassClass；
 * 4. 自动读取当前正在上的课名（glassclass_widget）预填关联课程，零手动选课成本。
 */
public class QuickNoteActivity extends Activity {

    private static final String PREF_QUICK_NOTES = "glassclass_quick_notes";
    private static final String KEY_PENDING_JSON = "pending_quick_notes_json";

    private EditText titleInput;
    private EditText bodyInput;
    private TextView courseBadge;
    private TextView attachBadge;
    private Button flashcardChip;
    private LinearLayout rootBox;

    private String autoCourseName = "";
    private String selectedTag = "#考点";
    private boolean makeFlashcard = false;
    private String attachedImageDataUrl = "";
    private String sharedFileName = "";
    private Uri sharedFileUri = null;
    private boolean isDark = false;

    public static String consumePendingQuickNotes(Context ctx) {
        if (ctx == null) return "";
        try {
            SharedPreferences sp = ctx.getSharedPreferences(PREF_QUICK_NOTES, Context.MODE_PRIVATE);
            String val = sp.getString(KEY_PENDING_JSON, "");
            if (val != null && !val.isEmpty()) {
                sp.edit().remove(KEY_PENDING_JSON).apply();
                return val;
            }
        } catch (Throwable ignored) { }
        return "";
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        isDark = UiChrome.isDark(this);
        UiChrome.setupSystemBars(this, isDark);

        autoCourseName = detectCurrentCourseName();
        Intent in = getIntent();
        String prefillText = "";
        String prefillTitle = "";
        if (in != null) {
            String act = in.getAction();
            if (Intent.ACTION_PROCESS_TEXT.equals(act)) {
                CharSequence cs = in.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT);
                if (cs != null) prefillText = cs.toString().trim();
                prefillTitle = autoCourseName.isEmpty() ? "划词摘录" : (autoCourseName + " · 划词摘录");
            } else if (Intent.ACTION_SEND.equals(act)) {
                String mime = in.getType() == null ? "" : in.getType().toLowerCase();
                String txt = in.getStringExtra(Intent.EXTRA_TEXT);
                String subj = in.getStringExtra(Intent.EXTRA_SUBJECT);
                if (txt != null && !txt.trim().isEmpty()) prefillText = txt.trim();
                if (subj != null && !subj.trim().isEmpty()) prefillTitle = subj.trim();
                @SuppressWarnings("deprecation")
                Uri stream = in.getParcelableExtra(Intent.EXTRA_STREAM);
                if (stream != null) {
                    if (mime.startsWith("image/")) {
                        attachedImageDataUrl = readImageAsDataUrl(stream);
                        sharedFileName = queryFileName(stream, "黑板照片.jpg");
                        if (prefillTitle.isEmpty()) {
                            prefillTitle = autoCourseName.isEmpty() ? "板书照片随记" : (autoCourseName + " · 板书照片");
                        }
                    } else {
                        sharedFileUri = stream;
                        sharedFileName = queryFileName(stream, "群共享课件.pdf");
                        if (prefillTitle.isEmpty()) prefillTitle = sharedFileName;
                    }
                }
            } else {
                String t = in.getStringExtra("prefill_title");
                String b = in.getStringExtra("prefill_body");
                String c = in.getStringExtra("course_name");
                if (c != null && !c.trim().isEmpty()) autoCourseName = c.trim();
                if (t != null) prefillTitle = t;
                if (b != null) prefillText = b;
            }
        }
        if (prefillTitle.isEmpty() && !autoCourseName.isEmpty()) {
            prefillTitle = autoCourseName + " · 闪念随记";
        }

        buildUi(prefillTitle, prefillText);
    }

    private void buildUi(String prefillTitle, String prefillText) {
        int bgColor = UiChrome.canvasColor(isDark);
        int cardColor = UiChrome.surfaceColor(isDark);
        int ink = UiChrome.inkColor(isDark);
        int muted = UiChrome.mutedColor(isDark);

        LinearLayout outer = new LinearLayout(this);
        outer.setOrientation(LinearLayout.VERTICAL);
        outer.setBackgroundColor(bgColor);

        // Top Bar
        LinearLayout topBar = new LinearLayout(this);
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setPadding(dp(12), dp(10), dp(12), dp(8));
        UiChrome.applyTopInset(topBar, 6);

        Button cancelBtn = new Button(this);
        cancelBtn.setText("关闭");
        UiChrome.styleTextBtn(cancelBtn, false, isDark);
        cancelBtn.setOnClickListener(v -> finish());
        topBar.addView(cancelBtn);

        TextView header = new TextView(this);
        header.setText(sharedFileUri != null ? "归档群文件" : "闪念随记小窗");
        header.setTextColor(ink);
        header.setTextSize(16);
        header.setTypeface(null, Typeface.BOLD);
        header.setGravity(Gravity.CENTER);
        topBar.addView(header, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));

        Button saveBtn = new Button(this);
        saveBtn.setText(sharedFileUri != null ? "存入课件" : "存入随记");
        UiChrome.stylePill(saveBtn, true, isDark);
        saveBtn.setOnClickListener(v -> handleSave());
        topBar.addView(saveBtn);
        outer.addView(topBar);

        ScrollView scroll = new ScrollView(this);
        rootBox = new LinearLayout(this);
        rootBox.setOrientation(LinearLayout.VERTICAL);
        rootBox.setPadding(dp(16), dp(8), dp(16), dp(24));
        UiChrome.applyBottomInset(rootBox, 12);

        // Auto-detected course context pill
        courseBadge = new TextView(this);
        courseBadge.setText(autoCourseName.isEmpty()
                ? "未匹配正在上的课 · 将归入通用随记"
                : ("已自动关联当前课程：" + autoCourseName));
        courseBadge.setTextColor(UiChrome.tintColor(isDark));
        courseBadge.setTextSize(12.5f);
        courseBadge.setTypeface(null, Typeface.BOLD);
        courseBadge.setPadding(dp(10), dp(6), dp(10), dp(6));
        GradientDrawable cbBg = new GradientDrawable();
        cbBg.setColor(isDark ? 0x242997FF : 0x180071E3);
        cbBg.setCornerRadius(dp(10));
        courseBadge.setBackground(cbBg);
        LinearLayout.LayoutParams cblp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        cblp.bottomMargin = dp(10);
        rootBox.addView(courseBadge, cblp);

        // Attachment notice for shared PDF or photo
        if (sharedFileUri != null || !attachedImageDataUrl.isEmpty()) {
            attachBadge = new TextView(this);
            attachBadge.setText(sharedFileUri != null
                    ? ("📄 待归档离线课件：" + sharedFileName)
                    : ("📷 已附带共享图片：" + sharedFileName));
            attachBadge.setTextColor(ink);
            attachBadge.setTextSize(13);
            attachBadge.setPadding(dp(12), dp(10), dp(12), dp(10));
            GradientDrawable abBg = new GradientDrawable();
            abBg.setColor(cardColor);
            abBg.setCornerRadius(dp(12));
            attachBadge.setBackground(abBg);
            LinearLayout.LayoutParams ablp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            ablp.bottomMargin = dp(10);
            rootBox.addView(attachBadge, ablp);
        }

        // Tag chips + Flashcard toggle
        LinearLayout chipRow = new LinearLayout(this);
        chipRow.setOrientation(LinearLayout.HORIZONTAL);
        String[] tags = {"#考点", "#课堂重点", "#错题"};
        final Button[] tagBtns = new Button[tags.length];
        for (int i = 0; i < tags.length; i++) {
            final int idx = i;
            Button b = new Button(this);
            b.setText(tags[i]);
            UiChrome.stylePill(b, i == 0, isDark);
            b.setTextSize(12);
            b.setOnClickListener(v -> {
                selectedTag = tags[idx];
                MEngineHaptics.play(this, "tick", v);
                for (int j = 0; j < tagBtns.length; j++) {
                    UiChrome.stylePill(tagBtns[j], j == idx, isDark);
                }
            });
            tagBtns[i] = b;
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            if (i > 0) lp.leftMargin = dp(6);
            chipRow.addView(b, lp);
        }
        flashcardChip = new Button(this);
        flashcardChip.setText("+ 制闪卡");
        UiChrome.stylePill(flashcardChip, false, isDark);
        flashcardChip.setTextSize(12);
        flashcardChip.setOnClickListener(v -> {
            makeFlashcard = !makeFlashcard;
            MEngineHaptics.play(this, "tick", v);
            UiChrome.stylePill(flashcardChip, makeFlashcard, isDark);
            flashcardChip.setText(makeFlashcard ? "✓ 同步制闪卡" : "+ 制闪卡");
        });
        LinearLayout.LayoutParams flp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        flp.leftMargin = dp(6);
        chipRow.addView(flashcardChip, flp);

        LinearLayout.LayoutParams crlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        crlp.bottomMargin = dp(10);
        rootBox.addView(chipRow, crlp);

        // Title EditText
        titleInput = new EditText(this);
        titleInput.setHint("标题（可选）");
        titleInput.setHintTextColor(muted);
        titleInput.setTextColor(ink);
        titleInput.setTextSize(15);
        titleInput.setTypeface(null, Typeface.BOLD);
        titleInput.setText(prefillTitle);
        titleInput.setPadding(dp(12), dp(10), dp(12), dp(10));
        GradientDrawable tBg = new GradientDrawable();
        tBg.setColor(cardColor);
        tBg.setCornerRadius(dp(12));
        titleInput.setBackground(tBg);
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        tlp.bottomMargin = dp(10);
        rootBox.addView(titleInput, tlp);

        // Body EditText
        bodyInput = new EditText(this);
        bodyInput.setHint("记下公式、老师原话或复习重点…（支持 Flyme 自由小窗边看边记）");
        bodyInput.setHintTextColor(muted);
        bodyInput.setTextColor(ink);
        bodyInput.setTextSize(14.5f);
        bodyInput.setMinLines(5);
        bodyInput.setGravity(Gravity.TOP | Gravity.START);
        bodyInput.setText(prefillText);
        bodyInput.setPadding(dp(12), dp(12), dp(12), dp(12));
        GradientDrawable bBg = new GradientDrawable();
        bBg.setColor(cardColor);
        bBg.setCornerRadius(dp(14));
        bodyInput.setBackground(bBg);
        rootBox.addView(bodyInput, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        scroll.addView(rootBox);
        outer.addView(scroll, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(outer);
    }

    private void handleSave() {
        String title = titleInput == null ? "" : titleInput.getText().toString().trim();
        String body = bodyInput == null ? "" : bodyInput.getText().toString().trim();

        // 1. 若收到共享 PDF/文档，直接归档至 GlassClass 离线课件库
        if (sharedFileUri != null) {
            boolean savedFile = importSharedCourseware(sharedFileUri, sharedFileName, autoCourseName);
            if (!savedFile) {
                MEngineHaptics.play(this, "reject");
                Toast.makeText(this, "文件读取失败，请确认分享权限", Toast.LENGTH_SHORT).show();
                return;
            }
            if (body.isEmpty()) {
                MEngineHaptics.play(this, "confirm");
                Toast.makeText(this, "已归档至 GlassClass 离线课件：" + sharedFileName, Toast.LENGTH_SHORT).show();
                finish();
                return;
            }
        }

        if (body.isEmpty() && attachedImageDataUrl.isEmpty()) {
            MEngineHaptics.play(this, "reject");
            Toast.makeText(this, "请先输入随记内容", Toast.LENGTH_SHORT).show();
            return;
        }

        try {
            JSONObject item = new JSONObject();
            item.put("courseName", autoCourseName);
            item.put("title", title.isEmpty() ? (body.length() > 18 ? body.substring(0, 18) : body) : title);
            item.put("body", (selectedTag.isEmpty() ? "" : (selectedTag + " ")) + body);
            item.put("makeFlashcard", makeFlashcard);
            if (!attachedImageDataUrl.isEmpty()) {
                item.put("photoDataUrl", attachedImageDataUrl);
            }
            item.put("createdAt", System.currentTimeMillis());

            SharedPreferences sp = getSharedPreferences(PREF_QUICK_NOTES, MODE_PRIVATE);
            String cur = sp.getString(KEY_PENDING_JSON, "[]");
            JSONArray arr = new JSONArray(cur.isEmpty() ? "[]" : cur);
            arr.put(item);
            sp.edit().putString(KEY_PENDING_JSON, arr.toString()).apply();

            MEngineHaptics.play(this, "confirm");
            Toast.makeText(this, makeFlashcard ? "已存入随记并生成闪卡" : "已存入 GlassClass 随记", Toast.LENGTH_SHORT).show();
            finish();
        } catch (Throwable t) {
            MEngineHaptics.play(this, "reject");
            Toast.makeText(this, "保存失败", Toast.LENGTH_SHORT).show();
        }
    }

    private boolean importSharedCourseware(Uri uri, String fileName, String courseName) {
        try {
            File dir = new File(getFilesDir(), "offline_courseware");
            if (!dir.exists()) dir.mkdirs();
            String safeName = fileName.replaceAll("[\\\\/:*?\"<>|]", "_");
            String uid = "sh" + (System.currentTimeMillis() % 1000000L);
            File out = new File(dir, "shared_" + uid + "_" + safeName);
            try (InputStream is = getContentResolver().openInputStream(uri);
                 FileOutputStream fos = new FileOutputStream(out)) {
                if (is == null) return false;
                byte[] buf = new byte[16384];
                int n;
                while ((n = is.read(buf)) > 0) fos.write(buf, 0, n);
            }
            if (out.length() <= 0) return false;

            File idxFile = new File(dir, "index.json");
            JSONArray idx = new JSONArray();
            if (idxFile.isFile()) {
                try (InputStream fis = new java.io.FileInputStream(idxFile)) {
                    byte[] raw = new byte[(int) Math.min(idxFile.length(), 1024 * 1024)];
                    int read = fis.read(raw);
                    if (read > 0) idx = new JSONArray(new String(raw, 0, read, StandardCharsets.UTF_8));
                } catch (Throwable ignored) { }
            }
            JSONObject entry = new JSONObject();
            entry.put("key", "shared:" + uid);
            entry.put("courseId", "");
            entry.put("courseName", courseName == null ? "群共享课件" : courseName);
            entry.put("uploadId", uid);
            entry.put("refId", "");
            entry.put("name", safeName);
            entry.put("localPath", out.getAbsolutePath());
            entry.put("size", out.length());
            entry.put("savedAt", System.currentTimeMillis());

            JSONArray next = new JSONArray();
            next.put(entry);
            for (int i = 0; i < idx.length() && next.length() < 120; i++) {
                JSONObject old = idx.optJSONObject(i);
                if (old != null) next.put(old);
            }
            try (FileOutputStream fos = new FileOutputStream(idxFile)) {
                fos.write(next.toString().getBytes(StandardCharsets.UTF_8));
            }
            return true;
        } catch (Throwable ignored) {
            return false;
        }
    }

    private String readImageAsDataUrl(Uri uri) {
        try (InputStream is = getContentResolver().openInputStream(uri)) {
            if (is == null) return "";
            Bitmap bmp = BitmapFactory.decodeStream(is);
            if (bmp == null) return "";
            int w = bmp.getWidth(), h = bmp.getHeight();
            int maxDim = 1080;
            if (w > maxDim || h > maxDim) {
                float ratio = Math.min((float) maxDim / w, (float) maxDim / h);
                Bitmap scaled = Bitmap.createScaledBitmap(bmp, Math.max(1, Math.round(w * ratio)), Math.max(1, Math.round(h * ratio)), true);
                bmp.recycle();
                bmp = scaled;
            }
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            bmp.compress(Bitmap.CompressFormat.JPEG, 78, baos);
            bmp.recycle();
            return "data:image/jpeg;base64," + Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
        } catch (Throwable ignored) {
            return "";
        }
    }

    private String queryFileName(Uri uri, String fallback) {
        try (Cursor c = getContentResolver().query(uri, null, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (idx >= 0) {
                    String n = c.getString(idx);
                    if (n != null && !n.trim().isEmpty()) return n.trim();
                }
            }
        } catch (Throwable ignored) { }
        return fallback;
    }

    private String detectCurrentCourseName() {
        try {
            SharedPreferences sp = getSharedPreferences(TimetableWidgetProvider.PREF_NAME, MODE_PRIVATE);
            String raw = sp.getString(TimetableWidgetProvider.KEY_DATA, "");
            if (raw == null || raw.isEmpty()) return "";
            JSONObject o = new JSONObject(raw);
            JSONObject live = o.optJSONObject("liveClass");
            if (live != null && !live.optString("name", "").isEmpty()) return live.optString("name", "");
            JSONObject next = o.optJSONObject("nextClass");
            if (next != null && !next.optString("name", "").isEmpty()) return next.optString("name", "");
        } catch (Throwable ignored) { }
        return "";
    }

    @Override
    public void onMultiWindowModeChanged(boolean isInMultiWindowMode, Configuration newConfig) {
        super.onMultiWindowModeChanged(isInMultiWindowMode, newConfig);
        if (rootBox != null) {
            int p = dp(isInMultiWindowMode ? 10 : 16);
            rootBox.setPadding(p, dp(6), p, dp(16));
        }
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}
