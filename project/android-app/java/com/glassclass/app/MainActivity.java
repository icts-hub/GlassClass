package com.glassclass.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private WebView web;
    private android.widget.FrameLayout rootContainer;
    private View splashOverlay;
    private long launchTimeMs = 0L;
    private String pendingOpenTab = null;
    private TronclassClient tronclass;
    private ValueCallback<Uri[]> filePathCallback;
    private String pendingExportJson = null;
    private String pendingUploadPurpose = "homework";
    private int pendingUploadParentId = 0;
    private static final int REQ_FILE = 1001;
    private static final int REQ_EAMS = 1002;
    private static final int REQ_EXPORT = 1003;
    private static final int REQ_LOC = 1004;
    private static final int REQ_UPLOAD = 1005;
    private int insetTopDp = 0;
    private int insetBottomDp = 0;
    private int insetImeDp = 0;
    private boolean pageLoaded = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        launchTimeMs = android.os.SystemClock.uptimeMillis();
        if (getIntent() != null) {
            pendingOpenTab = getIntent().getStringExtra("open_tab");
        }
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }

        rootContainer = new android.widget.FrameLayout(this);
        rootContainer.setBackgroundColor(0xFF0E0E0E);

        // 先挂载原生开屏动画层，t=0ms 即渲染，避免冷启动 WebView 初始化期间黑屏
        splashOverlay = createNativeSplashView();
        rootContainer.addView(splashOverlay, new android.widget.FrameLayout.LayoutParams(
                android.widget.FrameLayout.LayoutParams.MATCH_PARENT,
                android.widget.FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(rootContainer);
        setupEdgeToEdge();

        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        rootContainer.addView(web, 0, new android.widget.FrameLayout.LayoutParams(
                android.widget.FrameLayout.LayoutParams.MATCH_PARENT,
                android.widget.FrameLayout.LayoutParams.MATCH_PARENT));

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);

        // 原生网络层。页面只加载本地 assets；远端跳转交给系统浏览器，
        // 因此 bridge 不会暴露给第三方网页。
        tronclass = new TronclassClient(getApplicationContext());
        web.addJavascriptInterface(tronclass, "TronclassNative");
        // 只暴露 openEams / setLightBars / exportJson；教务 WebView 本身不注入任何 Bridge。
        web.addJavascriptInterface(this, "GlassClassHost");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                String scheme = u == null ? "" : u.getScheme();
                if ("file".equals(scheme)) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                pageLoaded = true;
                try {
                    WindowInsets root = getWindow().getDecorView().getRootWindowInsets();
                    if (root != null) readInsets(root);
                } catch (Throwable ignored) { }
                pushInsetsToWeb();
                if (pendingOpenTab != null && !pendingOpenTab.isEmpty()) {
                    String tab = pendingOpenTab;
                    pendingOpenTab = null;
                    web.evaluateJavascript("window.__GC_OPEN_TAB__ && window.__GC_OPEN_TAB__(" + JSONObject.quote(tab) + ")", null);
                }
                dismissNativeSplash();
            }
        });

        // 同时兼容图片（自定义封面 / 二维码相册识码）与 JSON 备份导入选择器。
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             WebChromeClient.FileChooserParams params) {
                if (filePathCallback != null) filePathCallback.onReceiveValue(null);
                filePathCallback = callback;
                try {
                    String[] accepts = params != null ? params.getAcceptTypes() : null;
                    boolean wantImage = false;
                    if (accepts != null) {
                        for (String a : accepts) {
                            if (a != null && a.toLowerCase().contains("image")) {
                                wantImage = true;
                                break;
                            }
                        }
                    }
                    Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    if (wantImage) {
                        intent.setType("image/*");
                        startActivityForResult(Intent.createChooser(intent, "选择图片"), REQ_FILE);
                    } else {
                        intent.setType("*/*");
                        intent.putExtra(Intent.EXTRA_MIME_TYPES,
                                new String[]{"application/json", "text/plain", "application/octet-stream"});
                        startActivityForResult(Intent.createChooser(intent, "选择备份文件"), REQ_FILE);
                    }
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
            }
        });

        web.loadUrl("file:///android_asset/www/index.html");
        web.requestFocus(View.FOCUS_DOWN);

        getWindow().getDecorView().setOnApplyWindowInsetsListener((v, insets) -> {
            readInsets(insets);
            pushInsetsToWeb();
            return v.onApplyWindowInsets(insets);
        });
        getWindow().getDecorView().requestApplyInsets();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent != null) {
            String tab = intent.getStringExtra("open_tab");
            if (tab != null && !tab.isEmpty()) {
                if (pageLoaded && web != null) {
                    web.evaluateJavascript("window.__GC_OPEN_TAB__ && window.__GC_OPEN_TAB__(" + JSONObject.quote(tab) + ")", null);
                } else {
                    pendingOpenTab = tab;
                }
            }
        }
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private View createNativeSplashView() {
        android.widget.LinearLayout box = new android.widget.LinearLayout(this);
        box.setOrientation(android.widget.LinearLayout.VERTICAL);
        box.setGravity(android.view.Gravity.CENTER);
        box.setBackgroundColor(0xFF0E0E0E);
        box.setClickable(true);

        android.widget.ImageView icon = new android.widget.ImageView(this);
        icon.setImageResource(R.mipmap.ic_launcher);
        icon.setScaleType(android.widget.ImageView.ScaleType.CENTER_CROP);
        icon.setClipToOutline(true);
        icon.setOutlineProvider(new android.view.ViewOutlineProvider() {
            @Override
            public void getOutline(View view, android.graphics.Outline outline) {
                outline.setRoundRect(0, 0, view.getWidth(), view.getHeight(), dp(18));
            }
        });
        android.widget.LinearLayout.LayoutParams iconLp = new android.widget.LinearLayout.LayoutParams(dp(72), dp(72));
        box.addView(icon, iconLp);

        android.widget.TextView title = new android.widget.TextView(this);
        title.setText("GlassClass");
        title.setTextColor(0xFFF6F6F3);
        title.setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 24);
        title.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        title.setLetterSpacing(0.05f);
        android.widget.LinearLayout.LayoutParams titleLp = new android.widget.LinearLayout.LayoutParams(
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT,
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT);
        titleLp.topMargin = dp(18);
        box.addView(title, titleLp);

        android.widget.TextView sub = new android.widget.TextView(this);
        sub.setText("课表 · 签到 · 作业");
        sub.setTextColor(0xFF8A8A85);
        sub.setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 12);
        sub.setLetterSpacing(0.14f);
        android.widget.LinearLayout.LayoutParams subLp = new android.widget.LinearLayout.LayoutParams(
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT,
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT);
        subLp.topMargin = dp(6);
        box.addView(sub, subLp);

        View bar = new View(this);
        bar.setBackgroundColor(0xFFFF453A);
        android.widget.LinearLayout.LayoutParams barLp = new android.widget.LinearLayout.LayoutParams(dp(76), dp(2));
        barLp.topMargin = dp(24);
        box.addView(bar, barLp);

        // 原生 60fps 入场动效：图标与标题轻抬渐显，朱红基准线从左向右展开
        icon.setAlpha(0f);
        icon.setScaleX(0.92f);
        icon.setScaleY(0.92f);
        icon.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(380)
                .setInterpolator(new android.view.animation.DecelerateInterpolator(2f)).start();

        title.setAlpha(0f);
        title.setTranslationY(dp(10));
        title.animate().alpha(1f).translationY(0f).setStartDelay(80).setDuration(360)
                .setInterpolator(new android.view.animation.DecelerateInterpolator(2f)).start();

        sub.setAlpha(0f);
        sub.animate().alpha(1f).setStartDelay(160).setDuration(340).start();

        bar.setPivotX(0f);
        bar.setScaleX(0f);
        bar.animate().scaleX(1f).setStartDelay(140).setDuration(520)
                .setInterpolator(new android.view.animation.DecelerateInterpolator(2.2f)).start();

        return box;
    }

    private void dismissNativeSplash() {
        if (splashOverlay == null) return;
        final View overlay = splashOverlay;
        splashOverlay = null;
        long elapsed = android.os.SystemClock.uptimeMillis() - launchTimeMs;
        long wait = Math.max(120L, 760L - elapsed);
        overlay.postDelayed(() -> {
            overlay.animate()
                    .alpha(0f)
                    .translationY(-dp(20))
                    .setDuration(340)
                    .setInterpolator(new android.view.animation.AccelerateDecelerateInterpolator())
                    .withEndAction(() -> {
                        if (rootContainer != null) rootContainer.removeView(overlay);
                    })
                    .start();
        }, wait);
    }

    @SuppressWarnings("deprecation")
    private void readInsets(WindowInsets insets) {
        if (insets == null) return;
        float density = getResources().getDisplayMetrics().density;
        if (density <= 0) density = 1f;
        int topPx;
        int bottomPx;
        int imePx = 0;
        if (Build.VERSION.SDK_INT >= 30) {
            android.graphics.Insets sys = insets.getInsets(WindowInsets.Type.systemBars());
            android.graphics.Insets sysStable = insets.getInsetsIgnoringVisibility(WindowInsets.Type.systemBars());
            android.graphics.Insets ime = insets.getInsets(WindowInsets.Type.ime());
            topPx = Math.max(sys.top, sysStable.top);
            bottomPx = Math.max(sys.bottom, sysStable.bottom);
            imePx = Math.max(0, ime.bottom - sys.bottom);
        } else {
            topPx = insets.getSystemWindowInsetTop();
            bottomPx = insets.getSystemWindowInsetBottom();
        }
        insetTopDp = Math.round(topPx / density);
        insetBottomDp = Math.round(bottomPx / density);
        insetImeDp = Math.round(imePx / density);
    }

    @SuppressWarnings("deprecation")
    private void setupEdgeToEdge() {
        try {
            Window w = getWindow();
            w.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            w.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS
                    | WindowManager.LayoutParams.FLAG_TRANSLUCENT_NAVIGATION);
            w.setStatusBarColor(Color.TRANSPARENT);
            w.setNavigationBarColor(Color.TRANSPARENT);
            if (Build.VERSION.SDK_INT >= 30) {
                w.setDecorFitsSystemWindows(false);
                android.view.WindowInsetsController ctrl = w.getInsetsController();
                if (ctrl != null) {
                    ctrl.setSystemBarsAppearance(
                            android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                                    | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS,
                            android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                                    | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
                }
            } else {
                w.getDecorView().setSystemUiVisibility(
                        View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                                | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
            }
        } catch (Throwable ignored) { }
    }

    private void pushInsetsToWeb() {
        if (!pageLoaded || web == null) return;
        String js = "window.__GC_SET_INSETS__ && window.__GC_SET_INSETS__("
                + insetTopDp + "," + insetBottomDp + "," + insetImeDp + ")";
        web.evaluateJavascript(js, null);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_EAMS) {
            if (resultCode == RESULT_OK && data != null) {
                String extract = data.getStringExtra("extract");
                if (extract != null && web != null) {
                    boolean isExams = extract.contains("\"kind\":\"exams\"") || extract.contains("\"kind\": \"exams\"");
                    String fn = isExams ? "window.__GC_EAMS_EXAMS_IMPORT__" : "window.__GC_EAMS_IMPORT__";
                    String js = fn + " && " + fn + "(" + JSONObject.quote(extract) + ")";
                    web.evaluateJavascript(js, null);
                }
            }
            return;
        }
        if (requestCode == REQ_EXPORT) {
            boolean saved = false;
            if (resultCode == RESULT_OK && data != null && data.getData() != null && pendingExportJson != null) {
                try (OutputStream os = getContentResolver().openOutputStream(data.getData())) {
                    if (os != null) {
                        os.write(pendingExportJson.getBytes(StandardCharsets.UTF_8));
                        os.flush();
                        saved = true;
                    }
                } catch (Exception ignored) { }
            }
            pendingExportJson = null;
            if (web != null) {
                web.evaluateJavascript("window.__GC_EXPORT_DONE__ && window.__GC_EXPORT_DONE__(" + saved + ")", null);
            }
            return;
        }
        if (requestCode == REQ_UPLOAD) {
            final String purpose = pendingUploadPurpose;
            final int parentId = pendingUploadParentId;
            if (resultCode != RESULT_OK || data == null || data.getData() == null) {
                emitUploadDone(purpose, "{\"ok\":false,\"cancelled\":true}");
                return;
            }
            final Uri uri = data.getData();
            new Thread(() -> {
                try {
                    String name = queryFileName(uri);
                    byte[] bytes;
                    try (java.io.InputStream is = getContentResolver().openInputStream(uri);
                         java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream()) {
                        if (is == null) throw new Exception("无法读取所选文件");
                        byte[] buf = new byte[16384];
                        int n;
                        long total = 0;
                        while ((n = is.read(buf)) > 0) {
                            total += n;
                            if (total > 64L * 1024 * 1024) throw new Exception("单文件超过 64MB 上限");
                            bos.write(buf, 0, n);
                        }
                        bytes = bos.toByteArray();
                    }
                    String resJson = tronclass.uploadFileBytes(name, bytes, parentId);
                    emitUploadDone(purpose, resJson);
                } catch (Exception e) {
                    try {
                        String errJson = new JSONObject().put("ok", false).put("error", "read_failed")
                                .put("message", e.getMessage() == null ? "读取文件失败" : e.getMessage()).toString();
                        emitUploadDone(purpose, errJson);
                    } catch (Exception ignored) { }
                }
            }).start();
            return;
        }
        if (requestCode == REQ_FILE) {
            Uri[] result = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int count = data.getClipData().getItemCount();
                    result = new Uri[count];
                    for (int i = 0; i < count; i++) result[i] = data.getClipData().getItemAt(i).getUri();
                } else if (data.getData() != null) {
                    result = new Uri[]{ data.getData() };
                }
            }
            if (filePathCallback != null) {
                filePathCallback.onReceiveValue(result);
                filePathCallback = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    private String queryFileName(Uri uri) {
        String fallback = "attachment_" + (System.currentTimeMillis() % 100000);
        try (android.database.Cursor c = getContentResolver().query(uri, null, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int idx = c.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME);
                if (idx >= 0) {
                    String n = c.getString(idx);
                    if (n != null && !n.trim().isEmpty()) return n.trim();
                }
            }
        } catch (Exception ignored) { }
        return fallback;
    }

    private void emitUploadDone(final String purpose, final String jsonResult) {
        runOnUiThread(() -> {
            if (web == null) return;
            String js = "window.__GC_UPLOAD_DONE__ && window.__GC_UPLOAD_DONE__("
                    + JSONObject.quote(purpose == null ? "" : purpose) + ","
                    + JSONObject.quote(jsonResult == null ? "{\"ok\":false}" : jsonResult) + ")";
            web.evaluateJavascript(js, null);
        });
    }

    private void emitDownloadDone(final boolean ok, final String message) {
        runOnUiThread(() -> {
            if (web == null) return;
            String js = "window.__GC_DOWNLOAD_DONE__ && window.__GC_DOWNLOAD_DONE__("
                    + ok + "," + JSONObject.quote(message == null ? "" : message) + ")";
            web.evaluateJavascript(js, null);
        });
    }

    @JavascriptInterface
    public void pickAndUploadFile(final String purpose, final int parentId) {
        runOnUiThread(() -> {
            pendingUploadPurpose = (purpose == null || purpose.isEmpty()) ? "homework" : purpose;
            pendingUploadParentId = Math.max(0, parentId);
            try {
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                startActivityForResult(Intent.createChooser(intent, "选择要上传的文件"), REQ_UPLOAD);
            } catch (Exception e) {
                emitUploadDone(pendingUploadPurpose, "{\"ok\":false,\"message\":\"无法打开系统文件选择器\"}");
            }
        });
    }

    private final java.util.concurrent.ExecutorService nativePool =
            java.util.concurrent.Executors.newFixedThreadPool(4);

    /**
     * 非阻塞异步桥接：所有网络 IO 都在后台线程池执行，彻底消除启动与切页时的 WebView 主线程卡顿。
     */
    @JavascriptInterface
    public void callTronclassAsync(final String reqId, final String method, final String argsJson) {
        nativePool.execute(() -> {
            String result;
            try {
                org.json.JSONArray args = (argsJson == null || argsJson.isEmpty())
                        ? new org.json.JSONArray() : new org.json.JSONArray(argsJson);
                if (tronclass == null) {
                    result = "{\"ok\":false,\"error\":\"no_client\",\"message\":\"原生网络层未就绪\"}";
                } else {
                    switch (method == null ? "" : method) {
                        case "authState": result = tronclass.authState(); break;
                        case "setBaseUrl": result = tronclass.setBaseUrl(args.optString(0, "")); break;
                        case "getBaseUrl": result = tronclass.getBaseUrl(); break;
                        case "login": result = tronclass.login(args.optString(0, ""), args.optString(1, ""), args.optString(2, "")); break;
                        case "logout": result = tronclass.logout(); break;
                        case "getProfile": result = tronclass.getProfile(); break;
                        case "getCourses": result = tronclass.getCourses(); break;
                        case "getTodos": result = tronclass.getTodos(); break;
                        case "getRollcalls": result = tronclass.getRollcalls(); break;
                        case "getNumberCode": result = tronclass.getNumberCode(args.optString(0, "")); break;
                        case "apiGet": result = tronclass.apiGet(args.optString(0, "")); break;
                        case "securityProbeRollcalls": result = tronclass.securityProbeRollcalls(); break;
                        case "answerNumberRollcall": result = tronclass.answerNumberRollcall(args.optString(0, ""), args.optString(1, "")); break;
                        case "answerQrRollcall": result = tronclass.answerQrRollcall(args.optString(0, ""), args.optString(1, "")); break;
                        case "answerSelfRegistration": result = tronclass.answerSelfRegistration(args.optString(0, "")); break;
                        case "answerRadarRollcall": result = tronclass.answerRadarRollcall(args.optString(0, ""), args.optDouble(1, 0), args.optDouble(2, 0), args.optDouble(3, 18)); break;
                        case "joinCourseByAccessCode": result = tronclass.joinCourseByAccessCode(args.optString(0, "")); break;
                        case "markAlertRead": result = tronclass.markAlertRead(); break;
                        case "submitHomework": result = tronclass.submitHomework(args.optString(0, ""), args.optString(1, "")); break;
                        case "submitHomeworkWithUploads": result = tronclass.submitHomeworkWithUploads(args.optString(0, ""), args.optString(1, ""), args.optString(2, "[]")); break;
                        case "createTopic": result = tronclass.createTopic(args.optString(0, ""), args.optString(1, ""), args.optString(2, "")); break;
                        case "replyTopic": result = tronclass.replyTopic(args.optString(0, ""), args.optString(1, "")); break;
                        case "likeTopic": result = tronclass.likeTopic(args.optString(0, "")); break;
                        case "markBulletinRead": result = tronclass.markBulletinRead(args.optString(0, "")); break;
                        default:
                            result = "{\"ok\":false,\"error\":\"unknown_method\",\"message\":\"未知原生方法：" + method + "\"}";
                    }
                }
            } catch (Throwable t) {
                try {
                    result = new JSONObject().put("ok", false).put("error", "native_exception")
                            .put("message", t.getMessage() == null ? t.getClass().getSimpleName() : t.getMessage()).toString();
                } catch (Exception ignored) {
                    result = "{\"ok\":false,\"error\":\"native_exception\"}";
                }
            }
            final String finalRes = result;
            runOnUiThread(() -> {
                if (web == null) return;
                String js = "window.__GC_NATIVE_CB__ && window.__GC_NATIVE_CB__("
                        + JSONObject.quote(reqId == null ? "" : reqId) + ","
                        + JSONObject.quote(finalRes == null ? "" : finalRes) + ")";
                web.evaluateJavascript(js, null);
            });
        });
    }

    @JavascriptInterface
    public void previewUpload(final String uploadId, final String fileName, final String refId) {
        new Thread(() -> {
            final String resolved = tronclass != null
                    ? tronclass.resolvePreviewJson(uploadId, refId, fileName)
                    : "{\"ok\":false,\"message\":\"未初始化网络层\"}";
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(this, FilePreviewActivity.class);
                    intent.putExtra("uploadId", uploadId == null ? "" : uploadId);
                    intent.putExtra("refId", refId == null ? "" : refId);
                    intent.putExtra("fileName", fileName == null ? "文件预览" : fileName);
                    intent.putExtra("baseUrl", tronclass != null ? tronclass.getBaseUrlRaw() : "");
                    intent.putExtra("cookies", tronclass != null ? tronclass.getCookieHeaderForBaseUrl() : "");
                    intent.putExtra("sessionId", tronclass != null ? tronclass.getSessionIdRaw() : "");
                    intent.putExtra("previewJson", resolved);
                    startActivity(intent);
                } catch (Exception e) {
                    emitDownloadDone(false, "无法打开预览：" + e.getMessage());
                }
            });
        }).start();
    }

    @JavascriptInterface
    public void downloadUpload(final String uploadId, final String fileName) {
        downloadUploadWithRef(uploadId, fileName, "");
    }

    @JavascriptInterface
    public void downloadUploadWithRef(final String uploadId, final String fileName, final String refId) {
        new Thread(() -> {
            String safeName = (fileName == null || fileName.trim().isEmpty())
                    ? ("glassclass_" + uploadId + ".bin")
                    : fileName.trim().replaceAll("[\\\\/:*?\"<>|]", "_");
            java.io.File tempFile = new java.io.File(getCacheDir(), "dl_" + System.currentTimeMillis() + ".tmp");
            try {
                // 先原子下载到应用缓存临时文件，确认成功且非空后再写入系统下载目录，杜绝空文件/损坏文件
                String err = tronclass.downloadUploadToFile(uploadId, refId, tempFile);
                if (err != null || !tempFile.exists() || tempFile.length() == 0) {
                    emitDownloadDone(false, err != null ? err : "下载内容为空");
                    return;
                }
                if (Build.VERSION.SDK_INT >= 29) {
                    android.content.ContentValues cv = new android.content.ContentValues();
                    cv.put(android.provider.MediaStore.Downloads.DISPLAY_NAME, safeName);
                    cv.put(android.provider.MediaStore.Downloads.RELATIVE_PATH,
                            android.os.Environment.DIRECTORY_DOWNLOADS + "/GlassClass");
                    Uri itemUri = getContentResolver().insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    if (itemUri == null) { emitDownloadDone(false, "无法创建下载文件"); return; }
                    try (java.io.FileInputStream fis = new java.io.FileInputStream(tempFile);
                         OutputStream os = getContentResolver().openOutputStream(itemUri)) {
                        if (os == null) {
                            getContentResolver().delete(itemUri, null, null);
                            emitDownloadDone(false, "无法写入下载目录");
                            return;
                        }
                        byte[] buf = new byte[16384];
                        int n;
                        while ((n = fis.read(buf)) > 0) os.write(buf, 0, n);
                        os.flush();
                    }
                    emitDownloadDone(true, "已保存到 下载/GlassClass/" + safeName);
                } else {
                    java.io.File dir = new java.io.File(
                            android.os.Environment.getExternalStoragePublicDirectory(android.os.Environment.DIRECTORY_DOWNLOADS),
                            "GlassClass");
                    if (!dir.exists()) dir.mkdirs();
                    java.io.File outFile = new java.io.File(dir, safeName);
                    try (java.io.FileInputStream fis = new java.io.FileInputStream(tempFile);
                         java.io.FileOutputStream fos = new java.io.FileOutputStream(outFile)) {
                        byte[] buf = new byte[16384];
                        int n;
                        while ((n = fis.read(buf)) > 0) fos.write(buf, 0, n);
                        fos.flush();
                    }
                    emitDownloadDone(true, "已保存到 下载/GlassClass/" + safeName);
                }
            } catch (Exception e) {
                emitDownloadDone(false, "下载失败：" + e.getMessage());
            } finally {
                try { if (tempFile.exists()) tempFile.delete(); } catch (Throwable ignored) { }
            }
        }).start();
    }

    @JavascriptInterface
    public void openLive(final String url, final String title) {
        runOnUiThread(() -> {
            if (url == null || url.trim().isEmpty()) return;
            try {
                Intent intent = new Intent(this, LivePlayerActivity.class);
                intent.putExtra("url", url.trim());
                intent.putExtra("title", title == null ? "课堂直播" : title);
                intent.putExtra("baseUrl", tronclass != null ? tronclass.getBaseUrlRaw() : "");
                intent.putExtra("cookies", tronclass != null ? tronclass.getCookieHeaderForBaseUrl() : "");
                startActivity(intent);
            } catch (Exception e) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url.trim()))); } catch (Exception ignored) { }
            }
        });
    }

    @JavascriptInterface
    public void syncWidget(final String payloadJson) {
        try {
            getSharedPreferences(TimetableWidgetProvider.PREF_NAME, MODE_PRIVATE)
                    .edit()
                    .putString(TimetableWidgetProvider.KEY_DATA, payloadJson == null ? "" : payloadJson)
                    .apply();
            TimetableWidgetProvider.updateAll(this);
        } catch (Throwable ignored) { }
    }

    @JavascriptInterface
    public boolean pinTimetableWidget() {
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                android.appwidget.AppWidgetManager mgr = android.appwidget.AppWidgetManager.getInstance(this);
                android.content.ComponentName provider = new android.content.ComponentName(this, TimetableWidgetProvider.class);
                if (mgr != null && mgr.isRequestPinAppWidgetSupported()) {
                    mgr.requestPinAppWidget(provider, null, null);
                    return true;
                }
            }
        } catch (Throwable ignored) { }
        return false;
    }

    @JavascriptInterface
    public void openEams() {
        startActivityForResult(new Intent(this, EamsActivity.class), REQ_EAMS);
    }

    private WebView silentEamsWeb = null;

    /**
     * 免登录后台静默刷新教务课表与考试：
     * 复用与 EamsActivity 共享的持久化 CookieManager；若会话有效则静默抓取课表+考试并回传主界面，
     * 若会话已过期则静默退出（手动点击刷新时给出轻提示）。
     */
    @JavascriptInterface
    public void syncEamsSilent(final boolean manual) {
        runOnUiThread(() -> {
            try {
                if (silentEamsWeb != null) {
                    silentEamsWeb.destroy();
                    silentEamsWeb = null;
                }
                final WebView bg = new WebView(this);
                silentEamsWeb = bg;
                WebSettings s = bg.getSettings();
                s.setJavaScriptEnabled(true);
                s.setDomStorageEnabled(true);
                s.setAllowFileAccess(false);
                android.webkit.CookieManager cm = android.webkit.CookieManager.getInstance();
                cm.setAcceptCookie(true);
                cm.setAcceptThirdPartyCookies(bg, true);

                final boolean[] done = {false, false}; // [timetable, exams]
                final android.os.Handler h = new android.os.Handler(android.os.Looper.getMainLooper());
                final Runnable cleanup = () -> {
                    if (silentEamsWeb == bg) {
                        try { bg.destroy(); } catch (Throwable ignored) { }
                        silentEamsWeb = null;
                    }
                };
                h.postDelayed(cleanup, 25000);

                bg.addJavascriptInterface(new Object() {
                    @JavascriptInterface
                    public void onResult(String json) {
                        runOnUiThread(() -> {
                            boolean isExams = json != null && (json.contains("\"kind\":\"exams\"") || json.contains("\"kind\": \"exams\""));
                            String kind = isExams ? "exams" : "timetable";
                            if (isExams) done[1] = true; else done[0] = true;
                            if (web != null) {
                                web.evaluateJavascript(
                                        "window.__GC_EAMS_SILENT_SYNC__ && window.__GC_EAMS_SILENT_SYNC__("
                                                + JSONObject.quote(kind) + "," + JSONObject.quote(json == null ? "{}" : json)
                                                + "," + manual + ")", null);
                            }
                            if (done[0] && done[1]) {
                                h.removeCallbacks(cleanup);
                                cleanup.run();
                            }
                        });
                    }
                }, "EamsHost");

                final boolean[] injected = {false};
                bg.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageFinished(WebView view, String url) {
                        if (url == null || injected[0]) return;
                        if (url.contains("ids.chd.edu.cn") || url.contains("/login")) {
                            injected[0] = true;
                            if (web != null) {
                                web.evaluateJavascript(
                                        "window.__GC_EAMS_SILENT_SYNC__ && window.__GC_EAMS_SILENT_SYNC__('expired','{}'," + manual + ")", null);
                            }
                            h.removeCallbacks(cleanup);
                            cleanup.run();
                            return;
                        }
                        if (url.contains("bkjw.chd.edu.cn/eams/")) {
                            injected[0] = true;
                            String qJs = readAssetText("eams-query.js");
                            String eJs = readAssetText("eams-exam-extract.js");
                            if (!qJs.isEmpty()) view.evaluateJavascript(qJs, null);
                            h.postDelayed(() -> {
                                if (silentEamsWeb == bg && !eJs.isEmpty()) {
                                    view.evaluateJavascript(eJs, null);
                                }
                            }, 800);
                        }
                    }
                });
                bg.loadUrl("http://bkjw.chd.edu.cn/eams/courseTableForStd.action");
            } catch (Throwable ignored) { }
        });
    }

    private String readAssetText(String name) {
        try (java.io.InputStream is = getAssets().open(name);
             java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
            return bo.toString("UTF-8");
        } catch (Exception e) {
            return "";
        }
    }

    @JavascriptInterface
    public void requestLocation() {
        runOnUiThread(() -> {
            try {
                boolean fine = checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION)
                        == android.content.pm.PackageManager.PERMISSION_GRANTED;
                boolean coarse = checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION)
                        == android.content.pm.PackageManager.PERMISSION_GRANTED;
                if (!fine && !coarse) {
                    requestPermissions(new String[]{
                            android.Manifest.permission.ACCESS_FINE_LOCATION,
                            android.Manifest.permission.ACCESS_COARSE_LOCATION
                    }, REQ_LOC);
                    return;
                }
                deliverLocationToWeb();
            } catch (Throwable e) {
                emitLocation(0, 0, 0, "定位初始化失败");
            }
        });
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (requestCode == REQ_LOC) {
            boolean granted = false;
            if (grantResults != null) {
                for (int r : grantResults) {
                    if (r == android.content.pm.PackageManager.PERMISSION_GRANTED) { granted = true; break; }
                }
            }
            if (granted) deliverLocationToWeb();
            else emitLocation(0, 0, 0, "未授予定位权限，可手动输入经纬度");
            return;
        }
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    }

    private void deliverLocationToWeb() {
        try {
            android.location.LocationManager lm = (android.location.LocationManager) getSystemService(LOCATION_SERVICE);
            if (lm == null) { emitLocation(0, 0, 0, "系统定位服务不可用"); return; }
            android.location.Location best = null;
            for (String p : new String[]{
                    android.location.LocationManager.GPS_PROVIDER,
                    android.location.LocationManager.NETWORK_PROVIDER,
                    android.location.LocationManager.PASSIVE_PROVIDER
            }) {
                try {
                    android.location.Location l = lm.getLastKnownLocation(p);
                    if (l != null && (best == null || l.getAccuracy() < best.getAccuracy())) best = l;
                } catch (SecurityException | IllegalArgumentException ignored) { }
            }
            if (best != null) {
                emitLocation(best.getLatitude(), best.getLongitude(), best.getAccuracy(), "");
            } else {
                emitLocation(0, 0, 0, "暂未获取到 GPS 定位，请打开定位或在下方手动填写");
            }
        } catch (Throwable e) {
            emitLocation(0, 0, 0, "定位读取失败");
        }
    }

    private void emitLocation(double lat, double lng, double acc, String errMsg) {
        if (web == null) return;
        String js = "window.__GC_LOCATION__ && window.__GC_LOCATION__("
                + lat + "," + lng + "," + acc + "," + JSONObject.quote(errMsg == null ? "" : errMsg) + ")";
        web.evaluateJavascript(js, null);
    }

    @JavascriptInterface
    public void requestKeyboard() {
        runOnUiThread(() -> {
            try {
                if (web == null) return;
                if (!web.hasFocus()) web.requestFocus();
                InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
                if (imm != null) imm.showSoftInput(web, InputMethodManager.SHOW_IMPLICIT);
            } catch (Throwable ignored) { }
        });
    }

    @JavascriptInterface
    public void exportJson(final String jsonText) {
        runOnUiThread(() -> {
            if (jsonText == null) return;
            pendingExportJson = jsonText;
            try {
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                intent.putExtra(Intent.EXTRA_TITLE, "glassclass-backup.json");
                startActivityForResult(intent, REQ_EXPORT);
            } catch (Exception e) {
                pendingExportJson = null;
                if (web != null) {
                    web.evaluateJavascript("window.__GC_EXPORT_DONE__ && window.__GC_EXPORT_DONE__(false)", null);
                }
            }
        });
    }

    @JavascriptInterface
    @SuppressWarnings("deprecation")
    public void setLightBars(final boolean light) {
        runOnUiThread(() -> {
            try {
                Window w = getWindow();
                if (Build.VERSION.SDK_INT >= 30) {
                    android.view.WindowInsetsController ctrl = w.getInsetsController();
                    if (ctrl != null) {
                        int mask = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                                | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                        ctrl.setSystemBarsAppearance(light ? mask : 0, mask);
                    }
                } else {
                    int flags = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
                    if (light) flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                    w.getDecorView().setSystemUiVisibility(flags);
                }
            } catch (Throwable ignored) { }
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web != null && pageLoaded) {
            web.evaluateJavascript("window.__GC_BACK__ ? window.__GC_BACK__() : false", val -> {
                if (!"true".equals(val)) {
                    if (web.canGoBack()) web.goBack();
                    else MainActivity.super.onBackPressed();
                }
            });
            return;
        }
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
