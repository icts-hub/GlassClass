package com.glassclass.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.ColorMatrix;
import android.graphics.ColorMatrixColorFilter;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.pdf.PdfRenderer;
import android.net.Uri;
import android.os.Bundle;
import android.os.ParcelFileDescriptor;
import android.util.Base64;
import android.view.GestureDetector;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.ScaleGestureDetector;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;
import org.xmlpull.v1.XmlPullParser;
import org.xmlpull.v1.XmlPullParserFactory;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/**
 * 应用内全格式文件预览器（100% 应用内打开，不依赖外网公共预览服务）：
 * 1. 视频/音频：硬件加速 HTML5 内置播放器
 * 2. 图片：暗色画廊支持双指缩放
 * 3. 在线预览页（WPS/阿里云/畅课 HTML 查看器）：内置 WebView 直接渲染
 * 4. PDF（含畅课把 Word/PPT 服务端转出的 PDF）：Android 原生 PdfRenderer 高清逐页渲染
 * 5. 原始 DOCX / PPTX：内置 Zip+XML+嵌入图片解析渲染为高清排版页面，校园内网 100% 可用
 */
public class FilePreviewActivity extends Activity {

    private static final String PREF_READER = "glassclass_reader_progress";
    private static final String KEY_PROGRESS_MAP = "progress_map";
    private static final String KEY_PENDING_EXCERPT = "pending_excerpt";

    private static final int PDF_WINDOW_RADIUS = 3;
    private static final int PDF_EVICT_RADIUS = 4;

    private FrameLayout contentArea;
    private ProgressBar loadingBar;
    private TextView statusText;
    private TextView pageIndicator;
    private Button bookmarkBtn;
    private Button excerptBtn;
    private Button nightBtn;
    private Button shareBtn;
    private WebView web;
    private ScrollView pdfScrollView;
    private LinearLayout pdfCol;
    private final List<ImageView> pdfImageViews = new ArrayList<>();
    private final Map<Integer, Bitmap> pdfPageCache = new HashMap<>();
    private final Set<Integer> pdfRenderingPages = new HashSet<>();
    private final Object pdfLock = new Object();
    private ExecutorService pdfExecutor;
    private ParcelFileDescriptor pdfPfd;
    private PdfRenderer pdfRenderer;
    private int pdfTargetW = 1080;
    private int[] pdfPageHeights = new int[0];
    private float pdfZoom = 1.0f;
    private float pdfPanX = 0f;
    private float lastTouchX = 0f;
    private boolean nightInvert = false;
    private ColorMatrixColorFilter nightColorFilter;
    private final List<Integer> bookmarks = new ArrayList<>();
    private File tempPreviewFile;
    private File activeSourceFile;
    private String readerFileKey = "";
    private String readerFileName = "";
    private String readerCourseId = "";
    private String readerCourseName = "";
    private int currentPage = 1;
    private int totalPages = 0;
    private boolean isPdfMode = false;
    private boolean isPptxMode = false;
    private volatile boolean destroyed = false;

    public static String getAllProgressJson(Context ctx) {
        if (ctx == null) return "{}";
        try {
            SharedPreferences sp = ctx.getSharedPreferences(PREF_READER, Context.MODE_PRIVATE);
            return sp.getString(KEY_PROGRESS_MAP, "{}");
        } catch (Throwable t) {
            return "{}";
        }
    }

    public static String consumePendingExcerpt(Context ctx) {
        if (ctx == null) return "";
        try {
            SharedPreferences sp = ctx.getSharedPreferences(PREF_READER, Context.MODE_PRIVATE);
            String val = sp.getString(KEY_PENDING_EXCERPT, "");
            if (val != null && !val.isEmpty()) {
                sp.edit().remove(KEY_PENDING_EXCERPT).apply();
                return val;
            }
        } catch (Throwable ignored) { }
        return "";
    }

    private class ReaderJsBridge {
        @JavascriptInterface
        public void onSlideChanged(final int page, final int total) {
            runOnUiThread(() -> {
                if (total > 0) {
                    currentPage = Math.max(1, Math.min(total, page));
                    totalPages = total;
                    saveReaderProgress();
                    updatePageHud();
                }
            });
        }

        @JavascriptInterface
        public void onSlideExcerpt(final int page, final String text) {
            runOnUiThread(() -> {
                savePendingExcerptAndFinish(page, text, "");
            });
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        final String fileName = getIntent().getStringExtra("fileName");
        final String localFilePath = getIntent().getStringExtra("localFilePath");
        final String baseUrl = getIntent().getStringExtra("baseUrl");
        final String cookies = getIntent().getStringExtra("cookies");
        final String sessionId = getIntent().getStringExtra("sessionId");
        final String previewJson = getIntent().getStringExtra("previewJson");
        final String extraKey = getIntent().getStringExtra("fileKey");
        readerCourseId = getIntent().getStringExtra("courseId") == null ? "" : getIntent().getStringExtra("courseId");
        readerCourseName = getIntent().getStringExtra("courseName") == null ? "" : getIntent().getStringExtra("courseName");
        readerFileName = (fileName == null || fileName.isEmpty()) ? "文件预览" : fileName;
        readerFileKey = (extraKey != null && !extraKey.trim().isEmpty() && !":".equals(extraKey.trim()))
                ? extraKey.trim()
                : readerFileName;
        loadSavedProgress();

        final boolean dark = UiChrome.isDark(this);
        UiChrome.setupSystemBars(this, dark);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(UiChrome.canvasColor(dark));

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(8), dp(10), dp(10), dp(10));
        bar.setBackgroundColor(UiChrome.surfaceColor(dark));
        UiChrome.applyTopInset(bar, 8);

        Button backBtn = new Button(this);
        backBtn.setText("← 返回");
        UiChrome.styleTextBtn(backBtn, true, dark);
        backBtn.setOnClickListener(v -> finish());
        bar.addView(backBtn);

        TextView titleView = new TextView(this);
        titleView.setText(readerFileName);
        titleView.setTextColor(UiChrome.inkColor(dark));
        titleView.setTextSize(15);
        titleView.setTypeface(null, Typeface.BOLD);
        titleView.setSingleLine(true);
        titleView.setEllipsize(android.text.TextUtils.TruncateAt.MIDDLE);
        titleView.setPadding(dp(6), 0, dp(6), 0);
        bar.addView(titleView, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));

        nightBtn = new Button(this);
        nightBtn.setText("护眼");
        UiChrome.styleTextBtn(nightBtn, false, dark);
        nightBtn.setVisibility(View.GONE);
        nightBtn.setOnClickListener(v -> toggleNightReading());
        bar.addView(nightBtn);

        shareBtn = new Button(this);
        shareBtn.setText("分享");
        UiChrome.styleTextBtn(shareBtn, false, dark);
        shareBtn.setVisibility(View.GONE);
        shareBtn.setOnClickListener(v -> shareActiveFile());
        bar.addView(shareBtn);

        bookmarkBtn = new Button(this);
        bookmarkBtn.setText("书签");
        UiChrome.styleTextBtn(bookmarkBtn, false, dark);
        bookmarkBtn.setVisibility(View.GONE);
        bookmarkBtn.setOnClickListener(v -> toggleCurrentBookmark());
        bar.addView(bookmarkBtn);

        excerptBtn = new Button(this);
        excerptBtn.setText("摘录");
        UiChrome.styleTextBtn(excerptBtn, true, dark);
        excerptBtn.setVisibility(View.GONE);
        excerptBtn.setOnClickListener(v -> triggerExcerptToNote());
        bar.addView(excerptBtn);

        View divider = new View(this);
        divider.setBackgroundColor(UiChrome.hairlineColor(dark));

        contentArea = new FrameLayout(this);
        contentArea.setBackgroundColor(UiChrome.canvasColor(dark));

        loadingBar = new ProgressBar(this);
        contentArea.addView(loadingBar, new FrameLayout.LayoutParams(dp(40), dp(40), Gravity.CENTER));

        statusText = new TextView(this);
        statusText.setText("正在加载预览…");
        statusText.setTextColor(UiChrome.mutedColor(dark));
        statusText.setTextSize(13);
        statusText.setGravity(Gravity.CENTER);
        FrameLayout.LayoutParams slp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER);
        slp.topMargin = dp(56);
        contentArea.addView(statusText, slp);

        pageIndicator = new TextView(this);
        pageIndicator.setTextSize(12);
        pageIndicator.setTextColor(Color.WHITE);
        pageIndicator.setPadding(dp(14), dp(6), dp(14), dp(6));
        GradientDrawable pillBg = new GradientDrawable();
        pillBg.setCornerRadius(dp(999));
        pillBg.setColor(0xCC1C1C1E);
        pageIndicator.setBackground(pillBg);
        pageIndicator.setVisibility(View.GONE);
        pageIndicator.setOnClickListener(v -> openPageJumpDialog());
        FrameLayout.LayoutParams plp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        plp.bottomMargin = dp(24);
        contentArea.addView(pageIndicator, plp);

        root.addView(bar);
        root.addView(divider, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1));
        root.addView(contentArea, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(root);

        if (localFilePath != null && !localFilePath.trim().isEmpty()) {
            renderFromLocalFile(new File(localFilePath), fileName == null ? "" : fileName);
        } else {
            syncCookies(baseUrl, cookies);
            renderFromResolved(previewJson, fileName == null ? "" : fileName, baseUrl, cookies, sessionId);
        }
    }

    private void loadSavedProgress() {
        bookmarks.clear();
        try {
            JSONObject all = new JSONObject(getAllProgressJson(getApplicationContext()));
            JSONObject entry = all.optJSONObject(readerFileKey);
            if (entry != null) {
                currentPage = Math.max(1, entry.optInt("page", 1));
                totalPages = Math.max(0, entry.optInt("total", 0));
                JSONArray bms = entry.optJSONArray("bookmarks");
                if (bms != null) {
                    for (int i = 0; i < bms.length(); i++) {
                        int bp = bms.optInt(i, 0);
                        if (bp > 0 && !bookmarks.contains(bp)) bookmarks.add(bp);
                    }
                    Collections.sort(bookmarks);
                }
            }
        } catch (Throwable ignored) { }
    }

    private void saveReaderProgress() {
        if (readerFileKey.isEmpty() || totalPages <= 0) return;
        try {
            SharedPreferences sp = getSharedPreferences(PREF_READER, MODE_PRIVATE);
            JSONObject all = new JSONObject(sp.getString(KEY_PROGRESS_MAP, "{}"));
            JSONObject entry = new JSONObject();
            entry.put("page", currentPage);
            entry.put("total", totalPages);
            entry.put("name", readerFileName);
            entry.put("courseId", readerCourseId);
            entry.put("courseName", readerCourseName);
            entry.put("updatedAt", System.currentTimeMillis());
            JSONArray bmArr = new JSONArray();
            for (Integer bp : bookmarks) bmArr.put(bp);
            entry.put("bookmarks", bmArr);
            all.put(readerFileKey, entry);
            sp.edit().putString(KEY_PROGRESS_MAP, all.toString()).apply();
        } catch (Throwable ignored) { }
    }

    private void updatePageHud() {
        if (totalPages <= 0) return;
        if (nightBtn != null) {
            nightBtn.setVisibility(View.VISIBLE);
            nightBtn.setText(nightInvert ? "日间" : "护眼");
        }
        if (shareBtn != null && activeSourceFile != null && activeSourceFile.isFile()) {
            shareBtn.setVisibility(View.VISIBLE);
        }
        if (bookmarkBtn != null) {
            bookmarkBtn.setVisibility(View.VISIBLE);
            boolean marked = bookmarks.contains(currentPage);
            bookmarkBtn.setText(marked ? "★ 已标" : "书签");
        }
        if (excerptBtn != null) excerptBtn.setVisibility(View.VISIBLE);
        if (pageIndicator != null) {
            String bmNote = bookmarks.isEmpty() ? "" : (" · ★" + bookmarks.size());
            String zoomNote = (isPdfMode && pdfZoom > 1.05f) ? (" · " + String.format("%.1fx", pdfZoom)) : "";
            pageIndicator.setText("第 " + currentPage + " / " + totalPages + " 页" + bmNote + zoomNote);
            pageIndicator.setVisibility(View.VISIBLE);
            pageIndicator.bringToFront();
        }
    }

    private ColorMatrixColorFilter getNightColorFilter() {
        if (nightColorFilter == null) {
            // 暖炭黑护眼反色矩阵：白底转 #18181A，黑字转暖白 #E6E3DC
            float[] mat = new float[] {
                -0.86f, 0f, 0f, 0f, 232f,
                0f, -0.86f, 0f, 0f, 229f,
                0f, 0f, -0.84f, 0f, 220f,
                0f, 0f, 0f, 1f, 0f
            };
            nightColorFilter = new ColorMatrixColorFilter(new ColorMatrix(mat));
        }
        return nightColorFilter;
    }

    private void toggleNightReading() {
        nightInvert = !nightInvert;
        if (isPdfMode) {
            ColorMatrixColorFilter cf = nightInvert ? getNightColorFilter() : null;
            for (ImageView iv : pdfImageViews) {
                iv.setColorFilter(cf);
            }
            if (pdfScrollView != null) {
                pdfScrollView.setBackgroundColor(nightInvert ? 0xFF0A0A0C : (UiChrome.isDark(this) ? 0xFF000000 : 0xFFE5E5EA));
            }
        } else if (web != null) {
            String js = nightInvert
                    ? "document.documentElement.style.filter='invert(0.92) hue-rotate(180deg)';document.body.style.background='#fff';"
                    : "document.documentElement.style.filter='';document.body.style.background='#f5f5f7';";
            web.evaluateJavascript(js, null);
        }
        updatePageHud();
        Toast.makeText(this, nightInvert ? "已开启夜间护眼反色" : "已恢复原色显示", Toast.LENGTH_SHORT).show();
    }

    private void openPageJumpDialog() {
        if (totalPages <= 1) {
            if (!bookmarks.isEmpty()) jumpNextBookmark();
            return;
        }
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(20), dp(14), dp(20), dp(8));

        final TextView label = new TextView(this);
        label.setText("跳转到第 " + currentPage + " / " + totalPages + " 页");
        label.setTextSize(15);
        label.setTypeface(null, Typeface.BOLD);
        box.addView(label);

        final SeekBar bar = new SeekBar(this);
        bar.setMax(Math.max(1, totalPages - 1));
        bar.setProgress(Math.max(0, currentPage - 1));
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        blp.topMargin = dp(12);
        box.addView(bar, blp);

        final int[] picked = {currentPage};
        bar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override public void onProgressChanged(SeekBar seekBar, int progress, boolean fromUser) {
                picked[0] = progress + 1;
                label.setText("跳转到第 " + picked[0] + " / " + totalPages + " 页");
            }
            @Override public void onStartTrackingTouch(SeekBar seekBar) { }
            @Override public void onStopTrackingTouch(SeekBar seekBar) { }
        });

        AlertDialog.Builder db = new AlertDialog.Builder(this)
                .setTitle("快速跳页" + (bookmarks.isEmpty() ? "" : ("（★" + bookmarks.size() + " 书签）")))
                .setView(box)
                .setPositiveButton("跳转", (d, w) -> scrollToPage(picked[0]))
                .setNegativeButton("取消", null);
        if (!bookmarks.isEmpty()) {
            db.setNeutralButton("下个书签", (d, w) -> jumpNextBookmark());
        }
        db.show();
    }

    private void shareActiveFile() {
        if (activeSourceFile == null || !activeSourceFile.isFile()) {
            Toast.makeText(this, "当前为在线流式预览，请先下载后再分享", Toast.LENGTH_SHORT).show();
            return;
        }
        new Thread(() -> {
            try {
                File dir = new File(getCacheDir(), "shared_docs");
                if (!dir.exists()) dir.mkdirs();
                String safeName = readerFileName.replaceAll("[\\\\/:*?\"<>|]", "_");
                if (!safeName.contains(".")) {
                    safeName += isPdfMode ? ".pdf" : ".bin";
                }
                File dst = new File(dir, safeName);
                try (FileInputStream fis = new FileInputStream(activeSourceFile);
                     FileOutputStream fos = new FileOutputStream(dst)) {
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = fis.read(buf)) > 0) fos.write(buf, 0, n);
                    fos.flush();
                }
                Uri uri = ApkFileProvider.uriForSharedDoc(safeName);
                String mime = getContentResolver().getType(uri);
                if (mime == null) mime = "application/octet-stream";
                Intent share = new Intent(Intent.ACTION_SEND);
                share.setType(mime);
                share.putExtra(Intent.EXTRA_STREAM, uri);
                share.putExtra(Intent.EXTRA_SUBJECT, readerFileName);
                share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> {
                    try {
                        startActivity(Intent.createChooser(share, "通过其他应用打开或分享"));
                    } catch (Throwable e) {
                        Toast.makeText(this, "未找到可分享的目标应用", Toast.LENGTH_SHORT).show();
                    }
                });
            } catch (Throwable e) {
                runOnUiThread(() -> Toast.makeText(this, "分享准备失败：" + e.getMessage(), Toast.LENGTH_SHORT).show());
            }
        }).start();
    }

    private void toggleCurrentBookmark() {
        if (totalPages <= 0) return;
        if (bookmarks.contains(currentPage)) {
            bookmarks.remove(Integer.valueOf(currentPage));
            Toast.makeText(this, "已取消第 " + currentPage + " 页书签", Toast.LENGTH_SHORT).show();
        } else {
            bookmarks.add(currentPage);
            Collections.sort(bookmarks);
            Toast.makeText(this, "已收藏第 " + currentPage + " 页书签", Toast.LENGTH_SHORT).show();
        }
        saveReaderProgress();
        updatePageHud();
    }

    private void jumpNextBookmark() {
        if (bookmarks.isEmpty()) return;
        int next = bookmarks.get(0);
        for (Integer bp : bookmarks) {
            if (bp > currentPage) { next = bp; break; }
        }
        scrollToPage(next);
        Toast.makeText(this, "跳转至书签第 " + next + " 页", Toast.LENGTH_SHORT).show();
    }

    private void scrollToPage(int targetPage) {
        int clamped = Math.max(1, Math.min(Math.max(1, totalPages), targetPage));
        currentPage = clamped;
        if (isPdfMode && pdfScrollView != null && clamped - 1 < pdfImageViews.size()) {
            final int idx = clamped - 1;
            final View targetView = pdfImageViews.get(idx);
            updatePdfWindow(idx);
            pdfScrollView.post(() -> pdfScrollView.scrollTo(0, targetView.getTop()));
        } else if (isPptxMode && web != null) {
            web.evaluateJavascript("window.__gcScrollToSlide && window.__gcScrollToSlide(" + clamped + ")", null);
        }
        saveReaderProgress();
        updatePageHud();
    }

    private void triggerExcerptToNote() {
        if (isPdfMode && totalPages > 0) {
            final int p = Math.max(1, Math.min(totalPages, currentPage));
            final int idx = p - 1;
            ExecutorService ex = pdfExecutor;
            Runnable task = () -> {
                String dataUrl = "";
                try {
                    Bitmap src;
                    boolean owned = false;
                    synchronized (pdfLock) {
                        src = pdfPageCache.get(idx);
                        if ((src == null || src.isRecycled()) && pdfRenderer != null && idx < pdfRenderer.getPageCount()) {
                            src = rasterizePdfPageLocked(idx, 900);
                            owned = true;
                        }
                    }
                    if (src != null && !src.isRecycled()) {
                        int maxW = 900;
                        Bitmap out = src;
                        if (src.getWidth() > maxW) {
                            int nh = Math.round((float) src.getHeight() * maxW / src.getWidth());
                            out = Bitmap.createScaledBitmap(src, maxW, Math.max(1, nh), true);
                        }
                        ByteArrayOutputStream bos = new ByteArrayOutputStream();
                        out.compress(Bitmap.CompressFormat.JPEG, 78, bos);
                        if (out != src) out.recycle();
                        if (owned) src.recycle();
                        dataUrl = "data:image/jpeg;base64," + Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
                    }
                } catch (Throwable ignored) { }
                final String finalUrl = dataUrl;
                runOnUiThread(() -> savePendingExcerptAndFinish(p, "", finalUrl));
            };
            if (ex != null && !ex.isShutdown()) ex.execute(task);
            else new Thread(task).start();
        } else if (web != null) {
            web.evaluateJavascript(
                    "(function(){var slides=document.querySelectorAll('.slide');" +
                    "var idx=Math.max(0,Math.min(slides.length-1," + (currentPage - 1) + "));" +
                    "var txt=slides.length?slides[idx].innerText:(document.body.innerText||'').slice(0,500);" +
                    "if(window.ReaderHost)window.ReaderHost.onSlideExcerpt(" + currentPage + ",txt);})()", null);
        } else {
            savePendingExcerptAndFinish(currentPage, "", "");
        }
    }

    private void savePendingExcerptAndFinish(int page, String excerptText, String imageDataUrl) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("courseId", readerCourseId);
            obj.put("courseName", readerCourseName);
            obj.put("fileName", readerFileName);
            obj.put("fileKey", readerFileKey);
            obj.put("page", page);
            obj.put("total", totalPages);
            obj.put("text", excerptText == null ? "" : excerptText.trim());
            obj.put("imageDataUrl", imageDataUrl == null ? "" : imageDataUrl);
            getSharedPreferences(PREF_READER, MODE_PRIVATE)
                    .edit()
                    .putString(KEY_PENDING_EXCERPT, obj.toString())
                    .apply();
            Toast.makeText(this, "已摘录第 " + page + " 页到随记编辑器", Toast.LENGTH_SHORT).show();
            finish();
        } catch (Throwable ignored) { }
    }

    private void renderFromLocalFile(final File localFile, final String fileName) {
        new Thread(() -> {
            try {
                if (localFile == null || !localFile.exists() || localFile.length() == 0) {
                    runOnUiThread(() -> showError("离线缓存文件不存在或已损坏，请重新缓存"));
                    return;
                }
                String lowName = fileName.toLowerCase();
                if (lowName.endsWith(".png") || lowName.endsWith(".jpg") || lowName.endsWith(".jpeg")
                        || lowName.endsWith(".webp") || lowName.endsWith(".gif")) {
                    byte[] bytes;
                    try (FileInputStream fis = new FileInputStream(localFile);
                         ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
                        byte[] buf = new byte[16384];
                        int n;
                        while ((n = fis.read(buf)) > 0) bos.write(buf, 0, n);
                        bytes = bos.toByteArray();
                    }
                    String mime = lowName.endsWith(".png") ? "image/png" : (lowName.endsWith(".webp") ? "image/webp" : "image/jpeg");
                    final String dataUri = "data:" + mime + ";base64," + Base64.encodeToString(bytes, Base64.NO_WRAP);
                    runOnUiThread(() -> showHtmlMedia("<img style='max-width:100%;height:auto;display:block;margin:auto' src='" + dataUri + "' />"));
                    return;
                }
                byte[] magic = new byte[8];
                try (FileInputStream fis = new FileInputStream(localFile)) {
                    fis.read(magic);
                }
                boolean isPdf = (magic[0] == '%' && magic[1] == 'P' && magic[2] == 'D' && magic[3] == 'F')
                        || lowName.endsWith(".pdf");
                boolean isZip = (magic[0] == 'P' && magic[1] == 'K');
                activeSourceFile = localFile;
                if (isPdf) {
                    runOnUiThread(() -> statusText.setText("正在离线渲染 PDF…"));
                    renderPdfFile(localFile);
                } else if (isZip) {
                    runOnUiThread(() -> statusText.setText("正在离线排版文档…"));
                    String html = renderOfficeZipToHtml(localFile, fileName);
                    runOnUiThread(() -> showRichDocHtml(html));
                } else {
                    runOnUiThread(() -> showError("离线文件格式暂不支持直接渲染（支持 PDF / DOCX / PPTX / XLSX / 图片）"));
                }
            } catch (Exception e) {
                runOnUiThread(() -> showError("离线打开失败：" + e.getMessage()));
            }
        }).start();
    }

    private void syncCookies(String baseUrl, String cookieHeader) {
        if (baseUrl == null || baseUrl.isEmpty() || cookieHeader == null || cookieHeader.isEmpty()) return;
        try {
            CookieManager cm = CookieManager.getInstance();
            cm.setAcceptCookie(true);
            for (String part : cookieHeader.split(";")) {
                String trimmed = part.trim();
                if (!trimmed.isEmpty()) cm.setCookie(baseUrl, trimmed + "; Path=/");
            }
            cm.flush();
        } catch (Throwable ignored) { }
    }

    private void renderFromResolved(String previewJson, String fileName, String baseUrl, String cookies, String sessionId) {
        try {
            JSONObject obj = new JSONObject(previewJson == null ? "{}" : previewJson);
            if (!obj.optBoolean("ok", false)) {
                showError(obj.optString("message", "无法获取该文件的预览地址，请尝试下载"));
                return;
            }
            String kind = obj.optString("kind", "doc");
            String url = obj.optString("url", "");
            if (url.isEmpty()) {
                showError("预览地址为空");
                return;
            }
            if ("video".equals(kind)) {
                showHtmlMedia("<video controls playsinline autoplay preload='auto' style='width:100%;max-height:100vh;background:#000' src='" + escAttr(url) + "'></video>");
                return;
            }
            if ("audio".equals(kind)) {
                showHtmlMedia("<div style='padding:24px;text-align:center;color:#f6f6f3'><div style='margin-bottom:18px;font-size:15px'>"
                        + escHtml(fileName) + "</div><audio controls autoplay style='width:92%' src='" + escAttr(url) + "'></audio></div>");
                return;
            }
            if ("image".equals(kind)) {
                showHtmlMedia("<img style='max-width:100%;height:auto;display:block;margin:auto' src='" + escAttr(url) + "' />");
                return;
            }

            // 文档类（PPT / Word / Excel / PDF）：带鉴权探测真实响应类型（HTML 查看器 / 服务端转码 PDF / 原始 DOCX/PPTX）
            probeAndRenderDocument(url, fileName, baseUrl, cookies, sessionId);
        } catch (Exception e) {
            showError("预览初始化失败：" + e.getMessage());
        }
    }

    private void probeAndRenderDocument(final String docUrl, final String fileName,
                                        final String baseUrl, final String cookies, final String sessionId) {
        new Thread(() -> {
            try {
                String current = docUrl.replace(" ", "%20");
                HttpURLConnection finalConn = null;
                for (int hop = 0; hop <= 10; hop++) {
                    HttpURLConnection c = (HttpURLConnection) new URL(current).openConnection();
                    c.setInstanceFollowRedirects(false);
                    c.setConnectTimeout(15000);
                    c.setReadTimeout(60000);
                    c.setRequestProperty("Accept", "*/*");
                    if (baseUrl != null && !baseUrl.isEmpty() && current.startsWith(baseUrl)) {
                        c.setRequestProperty("Referer", baseUrl + "/");
                        if (cookies != null && !cookies.isEmpty()) c.setRequestProperty("Cookie", cookies);
                        if (sessionId != null && !sessionId.isEmpty()) c.setRequestProperty("X-SESSION-ID", sessionId);
                    }
                    int code = c.getResponseCode();
                    if (code >= 300 && code < 400) {
                        String loc = c.getHeaderField("Location");
                        c.disconnect();
                        if (loc == null || loc.isEmpty()) throw new Exception("文档重定向为空");
                        current = new URL(new URL(current), loc).toString().replace(" ", "%20");
                        continue;
                    }
                    if (code != 200) {
                        c.disconnect();
                        throw new Exception("文档读取失败（HTTP " + code + "）");
                    }
                    finalConn = c;
                    break;
                }
                if (finalConn == null) throw new Exception("文档重定向次数过多");

                String ct = finalConn.getContentType();
                String ctLow = ct == null ? "" : ct.toLowerCase();
                if (ctLow.contains("text/html")) {
                    finalConn.disconnect();
                    final String viewerUrl = current;
                    runOnUiThread(() -> showWebPreview(viewerUrl, baseUrl));
                    return;
                }

                // 下载到应用缓存，识别魔数（%PDF 或 PK.. Office OpenXML）
                tempPreviewFile = new File(getCacheDir(), "preview_" + System.currentTimeMillis() + ".bin");
                try (InputStream is = finalConn.getInputStream();
                     FileOutputStream fos = new FileOutputStream(tempPreviewFile)) {
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = is.read(buf)) > 0) fos.write(buf, 0, n);
                    fos.flush();
                } finally {
                    finalConn.disconnect();
                }

                byte[] magic = new byte[8];
                try (FileInputStream fis = new FileInputStream(tempPreviewFile)) {
                    fis.read(magic);
                }
                boolean isPdf = (magic[0] == '%' && magic[1] == 'P' && magic[2] == 'D' && magic[3] == 'F')
                        || ctLow.contains("application/pdf");
                boolean isZip = (magic[0] == 'P' && magic[1] == 'K');

                activeSourceFile = tempPreviewFile;
                if (isPdf) {
                    runOnUiThread(() -> statusText.setText("正在准备 PDF 分页视口…"));
                    renderPdfFile(tempPreviewFile);
                } else if (isZip) {
                    runOnUiThread(() -> statusText.setText("正在排版 Office 文档…"));
                    String html = renderOfficeZipToHtml(tempPreviewFile, fileName);
                    runOnUiThread(() -> showRichDocHtml(html));
                } else {
                    runOnUiThread(() -> showError("该文档为旧版二进制格式（如 .doc/.ppt/.xls），服务端未提供在线转码，请点下载查看"));
                }
            } catch (Exception e) {
                runOnUiThread(() -> showError("文档预览失败：" + e.getMessage()));
            }
        }).start();
    }

    private String renderOfficeZipToHtml(File file, String fileName) throws Exception {
        String lowName = fileName == null ? "" : fileName.toLowerCase();
        try (ZipFile zf = new ZipFile(file)) {
            if (lowName.endsWith(".xlsx") || zf.getEntry("xl/workbook.xml") != null) {
                return renderXlsxToHtml(file, fileName);
            }
            if (lowName.endsWith(".pptx") || zf.getEntry("ppt/presentation.xml") != null) {
                return renderPptxToHtml(file, fileName);
            }
        }
        return renderDocxToHtml(file, fileName);
    }

    /** 懒加载滑动窗口 PDF 引擎：仅保留可视页 ±3 页位图，无 50 页截断限制，支持双指缩放与夜间护眼反色 */
    private void renderPdfFile(File pdfFile) throws Exception {
        ParcelFileDescriptor pfd = ParcelFileDescriptor.open(pdfFile, ParcelFileDescriptor.MODE_READ_ONLY);
        PdfRenderer renderer = new PdfRenderer(pfd);
        final int docPageCount = renderer.getPageCount();
        if (docPageCount <= 0) {
            renderer.close();
            pfd.close();
            throw new Exception("PDF 文档为空（0 页）");
        }
        final int screenW = getResources().getDisplayMetrics().widthPixels;
        final int targetW = Math.min(1440, Math.max(720, screenW));
        final int displayW = Math.max(320, screenW - dp(16));
        final int[] heights = new int[docPageCount];
        for (int i = 0; i < docPageCount; i++) {
            PdfRenderer.Page page = renderer.openPage(i);
            float ratio = (float) page.getHeight() / Math.max(1, page.getWidth());
            heights[i] = Math.max(dp(120), Math.round(displayW * ratio));
            page.close();
        }
        synchronized (pdfLock) {
            closePdfLocked();
            pdfPfd = pfd;
            pdfRenderer = renderer;
            pdfTargetW = targetW;
            pdfPageHeights = heights;
            pdfExecutor = Executors.newSingleThreadExecutor();
        }

        runOnUiThread(() -> {
            if (isFinishing() || destroyed) return;
            isPdfMode = true;
            isPptxMode = false;
            this.totalPages = docPageCount;
            currentPage = Math.max(1, Math.min(docPageCount, currentPage));
            pdfImageViews.clear();
            hideLoading();

            ScrollView sv = new ScrollView(this);
            pdfScrollView = sv;
            sv.setBackgroundColor(UiChrome.isDark(this) ? 0xFF000000 : 0xFFE5E5EA);
            LinearLayout col = new LinearLayout(this);
            pdfCol = col;
            col.setOrientation(LinearLayout.VERTICAL);
            col.setPadding(dp(8), dp(8), dp(8), dp(72));

            int placeholderBg = UiChrome.isDark(this) ? 0xFF1C1C1E : 0xFFFFFFFF;
            for (int i = 0; i < docPageCount; i++) {
                ImageView iv = new ImageView(this);
                iv.setBackgroundColor(placeholderBg);
                iv.setScaleType(ImageView.ScaleType.FIT_CENTER);
                LinearLayout.LayoutParams ilp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, heights[i]);
                ilp.bottomMargin = dp(8);
                col.addView(iv, ilp);
                pdfImageViews.add(iv);
            }
            sv.addView(col);

            // 双指捏合缩放（1.0x–3.0x）+ 双击 1x/2x 切换 + 放大后水平拖动
            final ScaleGestureDetector scaleDet = new ScaleGestureDetector(this,
                    new ScaleGestureDetector.SimpleOnScaleGestureListener() {
                        @Override
                        public boolean onScale(ScaleGestureDetector d) {
                            float next = Math.max(1.0f, Math.min(3.0f, pdfZoom * d.getScaleFactor()));
                            applyPdfZoom(next, d.getFocusX());
                            return true;
                        }
                    });
            final GestureDetector tapDet = new GestureDetector(this,
                    new GestureDetector.SimpleOnGestureListener() {
                        @Override
                        public boolean onDoubleTap(MotionEvent e) {
                            applyPdfZoom(pdfZoom > 1.2f ? 1.0f : 2.0f, e.getX());
                            return true;
                        }
                    });
            sv.setOnTouchListener((v, ev) -> {
                scaleDet.onTouchEvent(ev);
                tapDet.onTouchEvent(ev);
                if (pdfZoom > 1.02f && ev.getPointerCount() == 1) {
                    int act = ev.getActionMasked();
                    if (act == MotionEvent.ACTION_DOWN) {
                        lastTouchX = ev.getX();
                    } else if (act == MotionEvent.ACTION_MOVE) {
                        float dx = ev.getX() - lastTouchX;
                        lastTouchX = ev.getX();
                        float maxPan = Math.max(0f, (col.getWidth() * (pdfZoom - 1.0f)) * 0.5f);
                        pdfPanX = Math.max(-maxPan, Math.min(maxPan, pdfPanX + dx));
                        col.setTranslationX(pdfPanX);
                    }
                }
                return scaleDet.isInProgress();
            });

            sv.setOnScrollChangeListener((v, scrollX, scrollY, oldX, oldY) -> {
                int anchor = scrollY + dp(80);
                int detected = 1;
                int lo = 0, hi = pdfImageViews.size() - 1;
                while (lo <= hi) {
                    int mid = (lo + hi) >>> 1;
                    if (pdfImageViews.get(mid).getTop() <= anchor) {
                        detected = mid + 1;
                        lo = mid + 1;
                    } else {
                        hi = mid - 1;
                    }
                }
                if (detected != currentPage) {
                    currentPage = detected;
                    saveReaderProgress();
                    updatePageHud();
                    updatePdfWindow(detected - 1);
                }
            });

            contentArea.addView(sv, 0, new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            saveReaderProgress();
            updatePageHud();
            final int initIdx = Math.max(0, Math.min(docPageCount - 1, currentPage - 1));
            updatePdfWindow(initIdx);
            if (initIdx > 0) {
                sv.post(() -> {
                    if (initIdx < pdfImageViews.size()) {
                        sv.scrollTo(0, pdfImageViews.get(initIdx).getTop());
                        Toast.makeText(this, "已恢复至上次阅读第 " + (initIdx + 1) + " 页", Toast.LENGTH_SHORT).show();
                    }
                });
            }
        });
    }

    private void applyPdfZoom(float nextZoom, float focusX) {
        pdfZoom = Math.max(1.0f, Math.min(3.0f, nextZoom));
        if (pdfCol == null) return;
        pdfCol.setPivotX(pdfCol.getWidth() * 0.5f);
        pdfCol.setPivotY(pdfScrollView != null ? pdfScrollView.getScrollY() + dp(180) : 0f);
        pdfCol.setScaleX(pdfZoom);
        pdfCol.setScaleY(pdfZoom);
        if (pdfZoom <= 1.02f) {
            pdfPanX = 0f;
            pdfCol.setTranslationX(0f);
        } else {
            float maxPan = Math.max(0f, (pdfCol.getWidth() * (pdfZoom - 1.0f)) * 0.5f);
            pdfPanX = Math.max(-maxPan, Math.min(maxPan, pdfPanX));
            pdfCol.setTranslationX(pdfPanX);
        }
        updatePageHud();
    }

    private Bitmap rasterizePdfPageLocked(int idx, int widthPx) {
        if (pdfRenderer == null || idx < 0 || idx >= pdfRenderer.getPageCount()) return null;
        PdfRenderer.Page page = pdfRenderer.openPage(idx);
        try {
            float scale = (float) widthPx / Math.max(1, page.getWidth());
            int h = Math.max(1, Math.round(page.getHeight() * scale));
            Bitmap bmp = Bitmap.createBitmap(widthPx, h, Bitmap.Config.ARGB_8888);
            bmp.eraseColor(Color.WHITE);
            page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
            return bmp;
        } finally {
            page.close();
        }
    }

    private void updatePdfWindow(final int centerIdx) {
        final ExecutorService ex;
        final List<Integer> toRender = new ArrayList<>();
        final List<Integer> toEvict = new ArrayList<>();
        synchronized (pdfLock) {
            ex = pdfExecutor;
            if (pdfRenderer == null || ex == null || ex.isShutdown() || destroyed) return;
            int total = pdfRenderer.getPageCount();
            int start = Math.max(0, centerIdx - PDF_WINDOW_RADIUS);
            int end = Math.min(total - 1, centerIdx + PDF_WINDOW_RADIUS);
            for (int i = start; i <= end; i++) {
                if (!pdfPageCache.containsKey(i) && !pdfRenderingPages.contains(i)) {
                    pdfRenderingPages.add(i);
                    toRender.add(i);
                }
            }
            for (Integer k : pdfPageCache.keySet()) {
                if (Math.abs(k - centerIdx) > PDF_EVICT_RADIUS) {
                    toEvict.add(k);
                }
            }
        }
        if (!toEvict.isEmpty()) {
            runOnUiThread(() -> {
                synchronized (pdfLock) {
                    for (Integer idx : toEvict) {
                        if (idx >= 0 && idx < pdfImageViews.size()) {
                            pdfImageViews.get(idx).setImageDrawable(null);
                        }
                        Bitmap old = pdfPageCache.remove(idx);
                        if (old != null && !old.isRecycled()) old.recycle();
                    }
                }
            });
        }
        for (final int idx : toRender) {
            ex.execute(() -> {
                if (destroyed) return;
                Bitmap bmp = null;
                synchronized (pdfLock) {
                    if (!destroyed && pdfRenderer != null) {
                        try { bmp = rasterizePdfPageLocked(idx, pdfTargetW); } catch (Throwable ignored) { }
                    }
                    pdfRenderingPages.remove(idx);
                    if (bmp != null) {
                        if (Math.abs(idx - (currentPage - 1)) > PDF_EVICT_RADIUS + 1) {
                            bmp.recycle();
                            bmp = null;
                        } else {
                            Bitmap prev = pdfPageCache.put(idx, bmp);
                            if (prev != null && prev != bmp && !prev.isRecycled()) prev.recycle();
                        }
                    }
                }
                final Bitmap ready = bmp;
                if (ready != null) {
                    runOnUiThread(() -> {
                        if (destroyed || idx < 0 || idx >= pdfImageViews.size()) return;
                        ImageView iv = pdfImageViews.get(idx);
                        synchronized (pdfLock) {
                            if (pdfPageCache.get(idx) == ready && !ready.isRecycled()) {
                                iv.setImageBitmap(ready);
                                iv.setColorFilter(nightInvert ? getNightColorFilter() : null);
                            }
                        }
                    });
                }
            });
        }
    }

    private void closePdfLocked() {
        for (Bitmap b : pdfPageCache.values()) {
            try { if (b != null && !b.isRecycled()) b.recycle(); } catch (Throwable ignored) { }
        }
        pdfPageCache.clear();
        pdfRenderingPages.clear();
        if (pdfRenderer != null) {
            try { pdfRenderer.close(); } catch (Throwable ignored) { }
            pdfRenderer = null;
        }
        if (pdfPfd != null) {
            try { pdfPfd.close(); } catch (Throwable ignored) { }
            pdfPfd = null;
        }
    }

    /** 原生解析 .xlsx 工作簿（sharedStrings + 多工作表），生成响应流畅的带标签页 HTML 表格 */
    private String renderXlsxToHtml(File file, String title) throws Exception {
        StringBuilder tabsHtml = new StringBuilder();
        StringBuilder panelsHtml = new StringBuilder();
        try (ZipFile zf = new ZipFile(file)) {
            List<String> shared = new ArrayList<>();
            ZipEntry ssEntry = zf.getEntry("xl/sharedStrings.xml");
            if (ssEntry != null) {
                XmlPullParser p = XmlPullParserFactory.newInstance().newPullParser();
                p.setInput(zf.getInputStream(ssEntry), "UTF-8");
                int ev = p.getEventType();
                StringBuilder cur = null;
                while (ev != XmlPullParser.END_DOCUMENT) {
                    if (ev == XmlPullParser.START_TAG && "si".equals(p.getName())) {
                        cur = new StringBuilder();
                    } else if (ev == XmlPullParser.START_TAG && "t".equals(p.getName()) && cur != null) {
                        cur.append(p.nextText());
                    } else if (ev == XmlPullParser.END_TAG && "si".equals(p.getName()) && cur != null) {
                        shared.add(cur.toString());
                        cur = null;
                    }
                    ev = p.next();
                }
            }

            List<String> sheetNames = new ArrayList<>();
            ZipEntry wbEntry = zf.getEntry("xl/workbook.xml");
            if (wbEntry != null) {
                XmlPullParser p = XmlPullParserFactory.newInstance().newPullParser();
                p.setInput(zf.getInputStream(wbEntry), "UTF-8");
                int ev = p.getEventType();
                while (ev != XmlPullParser.END_DOCUMENT) {
                    if (ev == XmlPullParser.START_TAG && "sheet".equals(p.getName())) {
                        String nm = p.getAttributeValue(null, "name");
                        if (nm != null && !nm.isEmpty()) sheetNames.add(nm);
                    }
                    ev = p.next();
                }
            }

            List<String> sheetPaths = new ArrayList<>();
            Enumeration<? extends ZipEntry> en = zf.entries();
            while (en.hasMoreElements()) {
                String nm = en.nextElement().getName();
                if (nm.matches("xl/worksheets/sheet\\d+\\.xml")) sheetPaths.add(nm);
            }
            Collections.sort(sheetPaths, (a, b) -> {
                int na = Integer.parseInt(a.replaceAll("\\D+", ""));
                int nb = Integer.parseInt(b.replaceAll("\\D+", ""));
                return Integer.compare(na, nb);
            });
            int maxSheets = Math.min(sheetPaths.size(), 8);
            for (int si = 0; si < maxSheets; si++) {
                String label = si < sheetNames.size() ? sheetNames.get(si) : ("Sheet " + (si + 1));
                tabsHtml.append("<button class='sheet-tab").append(si == 0 ? " active" : "")
                        .append("' onclick='showSheet(").append(si).append(")'>")
                        .append(escHtml(label)).append("</button>");
                StringBuilder tbl = new StringBuilder();
                tbl.append("<div class='slide sheet-panel' data-sheet='").append(si)
                        .append("' style='").append(si == 0 ? "" : "display:none;").append("overflow-x:auto;padding:10px'>")
                        .append("<div class='slide-num'>SHEET ").append(si + 1).append(" · ").append(escHtml(label)).append("</div>")
                        .append("<table style='border-collapse:collapse;width:100%;font-size:13px'>");
                ZipEntry se = zf.getEntry(sheetPaths.get(si));
                XmlPullParser p = XmlPullParserFactory.newInstance().newPullParser();
                p.setInput(zf.getInputStream(se), "UTF-8");
                int ev = p.getEventType();
                int rowCount = 0;
                String cellType = "";
                String cellVal = "";
                boolean inRow = false;
                StringBuilder rowHtml = new StringBuilder();
                while (ev != XmlPullParser.END_DOCUMENT && rowCount < 250) {
                    String tag = p.getName();
                    if (ev == XmlPullParser.START_TAG) {
                        if ("row".equals(tag)) {
                            inRow = true;
                            rowHtml.setLength(0);
                        } else if ("c".equals(tag) && inRow) {
                            cellType = p.getAttributeValue(null, "t");
                            if (cellType == null) cellType = "";
                            cellVal = "";
                        } else if ("v".equals(tag) && inRow) {
                            cellVal = p.nextText();
                        } else if ("t".equals(tag) && inRow && "inlineStr".equals(cellType)) {
                            cellVal += p.nextText();
                        }
                    } else if (ev == XmlPullParser.END_TAG) {
                        if ("c".equals(tag) && inRow) {
                            String txt = cellVal;
                            if ("s".equals(cellType)) {
                                try {
                                    int idx = Integer.parseInt(cellVal.trim());
                                    if (idx >= 0 && idx < shared.size()) txt = shared.get(idx);
                                } catch (Throwable ignored) { }
                            }
                            String cellTag = rowCount == 0 ? "th" : "td";
                            String bg = rowCount == 0 ? "background:#f2f2f7;font-weight:600;" : "";
                            rowHtml.append("<").append(cellTag)
                                    .append(" style='border:1px solid #e5e5ea;padding:6px 8px;white-space:nowrap;text-align:left;")
                                    .append(bg).append("'>").append(escHtml(txt)).append("</").append(cellTag).append(">");
                        } else if ("row".equals(tag) && inRow) {
                            inRow = false;
                            if (rowHtml.length() > 0) {
                                tbl.append("<tr>").append(rowHtml).append("</tr>");
                                rowCount++;
                            }
                        }
                    }
                    ev = p.next();
                }
                tbl.append("</table></div>");
                panelsHtml.append(tbl);
            }
        }
        String tabStrip = tabsHtml.length() > 0
                ? "<style>.sheet-tabs{display:flex;gap:6px;overflow-x:auto;margin-bottom:12px}.sheet-tab{border:1px solid rgba(0,0,0,.1);background:#fff;border-radius:999px;padding:6px 12px;font-size:13px;color:#1d1d1f}.sheet-tab.active{background:#0071e3;color:#fff;border-color:#0071e3}</style>"
                  + "<div class='sheet-tabs'>" + tabsHtml + "</div>"
                  + "<script>function showSheet(i){document.querySelectorAll('.sheet-panel').forEach(function(e,idx){e.style.display=idx===i?'block':'none';});document.querySelectorAll('.sheet-tab').forEach(function(e,idx){e.classList.toggle('active',idx===i);});}</script>"
                : "";
        return wrapDocHtml(title, tabStrip + (panelsHtml.length() > 0 ? panelsHtml.toString() : "<p>（工作簿暂无可读单元格）</p>"));
    }

    /** 解析 .docx 文本段落 + 内嵌图片（word/document.xml + word/_rels/document.xml.rels + word/media/*） */
    private String renderDocxToHtml(File file, String title) throws Exception {
        StringBuilder body = new StringBuilder();
        try (ZipFile zf = new ZipFile(file)) {
            Map<String, String> rels = parseRels(zf, "word/_rels/document.xml.rels");
            ZipEntry docEntry = zf.getEntry("word/document.xml");
            if (docEntry == null) throw new Exception("无效的 DOCX 文件");

            XmlPullParserFactory f = XmlPullParserFactory.newInstance();
            f.setNamespaceAware(true);
            XmlPullParser p = f.newPullParser();
            p.setInput(zf.getInputStream(docEntry), "UTF-8");

            StringBuilder para = new StringBuilder();
            int event = p.getEventType();
            while (event != XmlPullParser.END_DOCUMENT) {
                String tag = p.getName();
                if (event == XmlPullParser.START_TAG) {
                    if ("p".equals(tag)) {
                        para.setLength(0);
                    } else if ("t".equals(tag)) {
                        para.append(escHtml(p.nextText()));
                    } else if ("br".equals(tag)) {
                        para.append("<br/>");
                    } else if ("blip".equals(tag) || "imagedata".equals(tag)) {
                        for (int i = 0; i < p.getAttributeCount(); i++) {
                            String an = p.getAttributeName(i);
                            if ("embed".equals(an) || "id".equals(an)) {
                                String target = rels.get(p.getAttributeValue(i));
                                if (target != null) {
                                    String imgDataUri = readZipImageDataUri(zf, target.startsWith("word/") ? target : ("word/" + target));
                                    if (imgDataUri != null) {
                                        para.append("<div class='img-wrap'><img src='").append(imgDataUri).append("'/></div>");
                                    }
                                }
                            }
                        }
                    }
                } else if (event == XmlPullParser.END_TAG && "p".equals(tag)) {
                    String line = para.toString().trim();
                    if (!line.isEmpty()) body.append("<p>").append(line).append("</p>");
                }
                event = p.next();
            }
        }
        return wrapDocHtml(title, body.length() > 0 ? body.toString() : "<p>（文档暂无可提取文本内容）</p>");
    }

    /** 解析 .pptx 逐页幻灯片文本 + 嵌入图片 */
    private String renderPptxToHtml(File file, String title) throws Exception {
        StringBuilder body = new StringBuilder();
        try (ZipFile zf = new ZipFile(file)) {
            List<String> slides = new ArrayList<>();
            Enumeration<? extends ZipEntry> entries = zf.entries();
            Pattern pat = Pattern.compile("^ppt/slides/slide(\\d+)\\.xml$");
            while (entries.hasMoreElements()) {
                String name = entries.nextElement().getName();
                if (pat.matcher(name).matches()) slides.add(name);
            }
            Collections.sort(slides, (a, b) -> {
                Matcher ma = pat.matcher(a), mb = pat.matcher(b);
                int na = ma.matches() ? Integer.parseInt(ma.group(1)) : 0;
                int nb = mb.matches() ? Integer.parseInt(mb.group(1)) : 0;
                return Integer.compare(na, nb);
            });
            XmlPullParserFactory f = XmlPullParserFactory.newInstance();
            f.setNamespaceAware(true);
            for (int idx = 0; idx < slides.size(); idx++) {
                String slidePath = slides.get(idx);
                String relPath = slidePath.replace("ppt/slides/", "ppt/slides/_rels/") + ".rels";
                Map<String, String> rels = parseRels(zf, relPath);
                StringBuilder slideHtml = new StringBuilder();
                XmlPullParser p = f.newPullParser();
                p.setInput(zf.getInputStream(zf.getEntry(slidePath)), "UTF-8");
                StringBuilder para = new StringBuilder();
                int ev = p.getEventType();
                while (ev != XmlPullParser.END_DOCUMENT) {
                    String tag = p.getName();
                    if (ev == XmlPullParser.START_TAG) {
                        if ("p".equals(tag)) para.setLength(0);
                        else if ("t".equals(tag)) para.append(escHtml(p.nextText()));
                        else if ("blip".equals(tag)) {
                            for (int i = 0; i < p.getAttributeCount(); i++) {
                                if ("embed".equals(p.getAttributeName(i))) {
                                    String tgt = rels.get(p.getAttributeValue(i));
                                    if (tgt != null) {
                                        String norm = tgt.replace("../", "ppt/");
                                        String uri = readZipImageDataUri(zf, norm);
                                        if (uri != null) slideHtml.append("<div class='img-wrap'><img src='").append(uri).append("'/></div>");
                                    }
                                }
                            }
                        }
                    } else if (ev == XmlPullParser.END_TAG && "p".equals(tag)) {
                        String ln = para.toString().trim();
                        if (!ln.isEmpty()) slideHtml.append("<p>").append(ln).append("</p>");
                    }
                    ev = p.next();
                }
                body.append("<div class='slide'><div class='slide-num'>SLIDE ").append(idx + 1).append(" / ").append(slides.size()).append("</div>")
                        .append(slideHtml).append("</div>");
            }
        }
        return wrapDocHtml(title, body.length() > 0 ? body.toString() : "<p>（PPT 暂无可提取页面）</p>");
    }

    private Map<String, String> parseRels(ZipFile zf, String relsPath) {
        Map<String, String> map = new HashMap<>();
        try {
            ZipEntry e = zf.getEntry(relsPath);
            if (e == null) return map;
            XmlPullParserFactory f = XmlPullParserFactory.newInstance();
            XmlPullParser p = f.newPullParser();
            p.setInput(zf.getInputStream(e), "UTF-8");
            int ev = p.getEventType();
            while (ev != XmlPullParser.END_DOCUMENT) {
                if (ev == XmlPullParser.START_TAG && "Relationship".equals(p.getName())) {
                    String id = p.getAttributeValue(null, "Id");
                    String target = p.getAttributeValue(null, "Target");
                    if (id != null && target != null) map.put(id, target);
                }
                ev = p.next();
            }
        } catch (Exception ignored) { }
        return map;
    }

    private String readZipImageDataUri(ZipFile zf, String entryPath) {
        try {
            ZipEntry e = zf.getEntry(entryPath);
            if (e == null) return null;
            String low = entryPath.toLowerCase();
            String mime = low.endsWith(".png") ? "image/png"
                    : (low.endsWith(".gif") ? "image/gif"
                    : (low.endsWith(".webp") ? "image/webp" : "image/jpeg"));
            try (InputStream is = zf.getInputStream(e);
                 ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
                byte[] buf = new byte[8192];
                int n;
                long total = 0;
                while ((n = is.read(buf)) > 0) {
                    total += n;
                    if (total > 6L * 1024 * 1024) return null;
                    bos.write(buf, 0, n);
                }
                return "data:" + mime + ";base64," + Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
            }
        } catch (Exception ignored) {
            return null;
        }
    }

    private String wrapDocHtml(String title, String bodyHtml) {
        return "<!doctype html><html><head><meta charset='utf-8'>"
                + "<meta name='viewport' content='width=device-width,initial-scale=1,maximum-scale=5,user-scalable=yes'>"
                + "<style>"
                + "body{margin:0;padding:18px 16px 40px;background:#f5f5f7;color:#1d1d1f;font:400 15px/1.75 -apple-system,sans-serif;word-break:break-word;}"
                + ".doc-title{font:700 18px/1.4 -apple-system,sans-serif;padding-bottom:12px;margin:0 0 16px;border-bottom:1px solid rgba(0,0,0,.08);}"
                + "p{margin:0 0 10px;}"
                + ".img-wrap{margin:12px 0;text-align:center;}"
                + "img{max-width:100%;height:auto;border-radius:10px;box-shadow:0 2px 10px rgba(0,0,0,.08);}"
                + ".slide{background:#fff;border:1px solid rgba(0,0,0,.06);border-radius:14px;padding:16px;margin-bottom:14px;box-shadow:0 2px 8px rgba(0,0,0,.04);}"
                + ".slide-num{font:700 11px/1 -apple-system,monospace;color:#0071e3;letter-spacing:.08em;margin-bottom:10px;}"
                + "</style></head><body><h1 class='doc-title'>" + escHtml(title) + "</h1>" + bodyHtml
                + "<script>(function(){var slides=document.querySelectorAll('.slide');var total=slides.length||1;"
                + "window.__gcScrollToSlide=function(n){var el=slides[Math.max(0,Math.min(slides.length-1,n-1))];if(el)el.scrollIntoView({behavior:'smooth',block:'start'});};"
                + "function report(){var p=1;for(var i=0;i<slides.length;i++){if(slides[i].getBoundingClientRect().top<=120)p=i+1;}if(window.ReaderHost)window.ReaderHost.onSlideChanged(p,total);}"
                + "window.addEventListener('scroll',report,{passive:true});setTimeout(report,120);"
                + "var initP=" + Math.max(1, currentPage) + ";if(initP>1&&slides[initP-1]){setTimeout(function(){slides[initP-1].scrollIntoView({block:'start'});},180);}"
                + "})();</script></body></html>";
    }

    private void initWebView() {
        web = new WebView(this);
        web.setBackgroundColor(0xFF0E0E0E);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setSupportZoom(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return false;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                hideLoading();
            }
        });
        contentArea.addView(web, 0, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    private void showWebPreview(String url, String baseUrl) {
        initWebView();
        Map<String, String> headers = new HashMap<>();
        if (baseUrl != null && !baseUrl.isEmpty()) headers.put("Referer", baseUrl + "/");
        web.loadUrl(url, headers);
    }

    private void showRichDocHtml(String html) {
        isPptxMode = true;
        isPdfMode = false;
        initWebView();
        web.addJavascriptInterface(new ReaderJsBridge(), "ReaderHost");
        web.setBackgroundColor(0xFFF5F5F7);
        web.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
    }

    private void showHtmlMedia(String bodyHtml) {
        initWebView();
        String html = "<!doctype html><html><head><meta charset='utf-8'>"
                + "<meta name='viewport' content='width=device-width,initial-scale=1,maximum-scale=5,user-scalable=yes'>"
                + "<style>html,body{margin:0;padding:0;min-height:100vh;background:#0e0e0e;display:flex;align-items:center;justify-content:center;}</style>"
                + "</head><body>" + bodyHtml + "</body></html>";
        web.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
    }

    private void hideLoading() {
        loadingBar.setVisibility(View.GONE);
        statusText.setVisibility(View.GONE);
    }

    private void showError(String msg) {
        loadingBar.setVisibility(View.GONE);
        statusText.setVisibility(View.VISIBLE);
        statusText.setText(msg);
        Toast.makeText(this, msg, Toast.LENGTH_SHORT).show();
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private static String escAttr(String s) {
        return s == null ? "" : s.replace("&", "&amp;").replace("'", "&#39;").replace("\"", "&quot;");
    }

    private static String escHtml(String s) {
        return s == null ? "" : s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }

    @Override
    protected void onDestroy() {
        destroyed = true;
        if (web != null) {
            try { web.destroy(); } catch (Throwable ignored) { }
        }
        ExecutorService ex;
        synchronized (pdfLock) {
            ex = pdfExecutor;
            pdfExecutor = null;
            closePdfLocked();
        }
        if (ex != null) {
            try { ex.shutdownNow(); } catch (Throwable ignored) { }
        }
        if (tempPreviewFile != null && tempPreviewFile.exists()) {
            try { tempPreviewFile.delete(); } catch (Throwable ignored) { }
        }
        super.onDestroy();
    }
}
