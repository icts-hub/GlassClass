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
    private String pendingOpenCourse = null;
    private TronclassClient tronclass;
    private LanShareServer lanShare;
    private ValueCallback<Uri[]> filePathCallback;
    private String pendingExportJson = null;
    private String pendingUploadPurpose = "homework";
    private int pendingUploadParentId = 0;
    private String pendingUploadCustomBase = "";
    private String pendingNotifTitle = null;
    private String pendingNotifBody = null;
    private static final int REQ_FILE = 1001;
    private static final int REQ_EAMS = 1002;
    private static final int REQ_EXPORT = 1003;
    private static final int REQ_LOC = 1004;
    private static final int REQ_UPLOAD = 1005;
    private static final int REQ_NOTIF = 1006;
    private static final int REQ_QR_SCAN = 1007;
    private int insetTopDp = 0;
    private int insetBottomDp = 0;
    private int insetImeDp = 0;
    private boolean pageLoaded = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        CrashGuard.install(getApplicationContext());
        ClassLiveCapsuleReceiver.ensureAllFlymeChannels(getApplicationContext());
        launchTimeMs = android.os.SystemClock.uptimeMillis();
        if (getIntent() != null) {
            applyLaunchIntent(getIntent(), false);
        }
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }

        boolean startDark = isSplashDark();
        int launchBgColor = startDark ? 0xFF000000 : 0xFFF5F5F7;

        rootContainer = new android.widget.FrameLayout(this);
        rootContainer.setBackgroundColor(launchBgColor);

        // 先挂载与当前深浅主题完全一致的原生开屏层，消除冷启动黑白闪烁
        splashOverlay = createNativeSplashView(startDark);
        rootContainer.addView(splashOverlay, new android.widget.FrameLayout.LayoutParams(
                android.widget.FrameLayout.LayoutParams.MATCH_PARENT,
                android.widget.FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(rootContainer);
        setupEdgeToEdge(!startDark);

        // 原生网络层。页面只加载本地 assets；远端跳转交给系统浏览器，
        // 因此 bridge 不会暴露给第三方网页。
        tronclass = new TronclassClient(getApplicationContext());
        attachMainWebView(launchBgColor);
        registerPredictiveBackHandler();

        getWindow().getDecorView().setOnApplyWindowInsetsListener((v, insets) -> {
            readInsets(insets);
            pushInsetsToWeb();
            return v.onApplyWindowInsets(insets);
        });
        getWindow().getDecorView().requestApplyInsets();
    }

    private void attachMainWebView(int bgColor) {
        pageLoaded = false;
        web = new WebView(this);
        web.setBackgroundColor(bgColor);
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

        web.addJavascriptInterface(tronclass, "TronclassNative");
        // 只暴露安全受控宿主桥接；教务/第三方 WebView 不注入任何 Bridge。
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
                if (Build.VERSION.SDK_INT >= 24) {
                    web.evaluateJavascript("window.__GC_FREEFORM__ && window.__GC_FREEFORM__(" + isInMultiWindowMode() + ")", null);
                }
                if (pendingOpenTab != null && !pendingOpenTab.isEmpty()) {
                    String tab = pendingOpenTab;
                    String crs = pendingOpenCourse == null ? "" : pendingOpenCourse;
                    pendingOpenTab = null;
                    pendingOpenCourse = null;
                    web.evaluateJavascript("window.__GC_OPEN_TAB__ && window.__GC_OPEN_TAB__("
                            + JSONObject.quote(tab) + "," + JSONObject.quote(crs) + ")", null);
                }
                dismissNativeSplash();
            }

            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                if (view != web) return false;
                runOnUiThread(() -> {
                    try {
                        if (rootContainer != null && web != null) rootContainer.removeView(web);
                        if (web != null) web.destroy();
                    } catch (Throwable ignored) { }
                    web = null;
                    if (!isFinishing() && !isDestroyed()) {
                        int bg = isSplashDark() ? 0xFF000000 : 0xFFF5F5F7;
                        attachMainWebView(bg);
                        android.widget.Toast.makeText(MainActivity.this, "渲染进程已自动恢复", android.widget.Toast.LENGTH_SHORT).show();
                    }
                });
                return true;
            }
        });

        // 同时兼容图片（自定义封面 / 二维码相册识码）与 JSON/加密备份导入选择器。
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

        web.loadUrl(OtaUpdater.resolveStartUrl(getApplicationContext()));
        web.requestFocus(View.FOCUS_DOWN);
    }

    private void registerPredictiveBackHandler() {
        if (Build.VERSION.SDK_INT >= 33) {
            try {
                getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                        android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                        this::handleBackNavigation);
            } catch (Throwable ignored) { }
        }
    }

    private void handleBackNavigation() {
        if (web != null && pageLoaded) {
            web.evaluateJavascript("window.__GC_BACK__ ? window.__GC_BACK__() : false", val -> {
                if (!"true".equals(val)) {
                    if (web != null && web.canGoBack()) web.goBack();
                    else finish();
                }
            });
            return;
        }
        if (web != null && web.canGoBack()) web.goBack();
        else finish();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent != null) {
            applyLaunchIntent(intent, true);
        }
    }

    @Override
    public void onMultiWindowModeChanged(boolean isInMultiWindowMode, android.content.res.Configuration newConfig) {
        super.onMultiWindowModeChanged(isInMultiWindowMode, newConfig);
        if (pageLoaded && web != null) {
            web.evaluateJavascript("window.__GC_FREEFORM__ && window.__GC_FREEFORM__(" + isInMultiWindowMode + ")", null);
        }
    }

    /** 解析普通快捷入口与 F7 `glassclass://` 深度协议（直连 Flyme 场景智能 / Aicy / 背敲手势） */
    private void applyLaunchIntent(Intent intent, boolean dispatchImmediately) {
        String tab = intent.getStringExtra("open_tab");
        String crs = intent.getStringExtra("open_course");
        Uri data = intent.getData();
        if ((tab == null || tab.isEmpty()) && data != null && "glassclass".equalsIgnoreCase(data.getScheme())) {
            String host = data.getHost() == null ? "" : data.getHost().trim().toLowerCase();
            String qCourse = data.getQueryParameter("course");
            if (qCourse != null && !qCourse.trim().isEmpty()) crs = qCourse.trim();
            if ("quicknote".equals(host)) {
                try {
                    Intent qi = new Intent(this, QuickNoteActivity.class);
                    if (crs != null && !crs.isEmpty()) qi.putExtra("course_name", crs);
                    startActivity(qi);
                } catch (Throwable ignored) { }
                return;
            }
            if ("scan".equals(host) || "qr".equals(host)) tab = "qr_scan";
            else if ("next".equals(host) || "timetable".equals(host)) tab = "timetable";
            else if ("note".equals(host) || "notes".equals(host)) tab = "quick_note";
            else if ("exam".equals(host) || "exam_desk".equals(host)) tab = "exam_desk";
            else if ("ddl".equals(host) || "assignments".equals(host)) tab = "assignments";
            else if ("live".equals(host) || "course_live".equals(host)) tab = "course_live";
            else if ("courses".equals(host)) tab = "courses";
            else if ("settings".equals(host)) tab = "settings";
        }
        if (tab != null && !tab.isEmpty()) {
            if (dispatchImmediately && pageLoaded && web != null) {
                web.evaluateJavascript("window.__GC_OPEN_TAB__ && window.__GC_OPEN_TAB__("
                        + JSONObject.quote(tab) + "," + JSONObject.quote(crs == null ? "" : crs) + ")", null);
            } else {
                pendingOpenTab = tab;
                pendingOpenCourse = crs;
            }
        }
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private boolean isSplashDark() {
        try {
            android.content.SharedPreferences sp = getSharedPreferences("glassclass_ui", MODE_PRIVATE);
            if (sp.contains("is_dark")) return sp.getBoolean("is_dark", false);
        } catch (Throwable ignored) { }
        int uiMode = getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK;
        return uiMode == android.content.res.Configuration.UI_MODE_NIGHT_YES;
    }

    private View createNativeSplashView(boolean dark) {
        android.widget.LinearLayout box = new android.widget.LinearLayout(this);
        box.setOrientation(android.widget.LinearLayout.VERTICAL);
        box.setGravity(android.view.Gravity.CENTER);
        box.setBackgroundColor(dark ? 0xFF000000 : 0xFFF5F5F7);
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
        android.widget.LinearLayout.LayoutParams iconLp = new android.widget.LinearLayout.LayoutParams(dp(68), dp(68));
        box.addView(icon, iconLp);

        android.widget.TextView title = new android.widget.TextView(this);
        title.setText("GlassClass");
        title.setTextColor(dark ? 0xFFF5F5F7 : 0xFF1D1D1F);
        title.setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 22);
        title.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        title.setLetterSpacing(-0.02f);
        android.widget.LinearLayout.LayoutParams titleLp = new android.widget.LinearLayout.LayoutParams(
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT,
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT);
        titleLp.topMargin = dp(14);
        box.addView(title, titleLp);

        return box;
    }

    private void dismissNativeSplash() {
        if (splashOverlay == null) return;
        final View overlay = splashOverlay;
        splashOverlay = null;
        long elapsed = android.os.SystemClock.uptimeMillis() - launchTimeMs;
        long wait = Math.max(40L, 220L - elapsed);
        overlay.postDelayed(() -> {
            overlay.animate()
                    .alpha(0f)
                    .setDuration(180)
                    .setInterpolator(new android.view.animation.DecelerateInterpolator())
                    .withEndAction(() -> {
                        if (rootContainer != null) rootContainer.removeView(overlay);
                    })
                    .start();
        }, wait);
    }

    @JavascriptInterface
    public void notifyReady() {
        OtaUpdater.markWebOtaBootVerified(getApplicationContext());
        runOnUiThread(this::dismissNativeSplash);
    }

    @JavascriptInterface
    public String getAppVersionInfo() {
        return OtaUpdater.getVersionInfoJson(getApplicationContext());
    }

    @JavascriptInterface
    public void checkAppUpdate(final String feedUrl, final String mirrorPrefix) {
        nativePool.execute(() -> {
            final String res = OtaUpdater.checkForUpdate(getApplicationContext(), feedUrl, mirrorPrefix);
            runOnUiThread(() -> {
                if (web != null) {
                    web.evaluateJavascript(
                            "window.__GC_OTA_RESULT__ && window.__GC_OTA_RESULT__(" + JSONObject.quote(res) + ")", null);
                }
            });
        });
    }

    @JavascriptInterface
    public void downloadWebOta(final String url, final String sha256, final String webVersion,
                               final int minNativeCode, final String mirrorPrefix) {
        nativePool.execute(() -> {
            final int[] lastCapPct = {-10};
            OtaUpdater.ProgressListener pl = (stage, done, total, pct) -> {
                if (pct - lastCapPct[0] >= 8 || pct >= 100) {
                    lastCapPct[0] = pct;
                    ClassLiveCapsuleReceiver.postProgressCapsule(
                            getApplicationContext(),
                            "热更新 Web " + (webVersion == null ? "" : webVersion),
                            "downloading".equals(stage) ? ("正在下载热更包 · " + pct + "%") : ("校验与解压中 · " + pct + "%"),
                            pct, false);
                }
                runOnUiThread(() -> {
                    if (web == null) return;
                    try {
                        String p = new JSONObject().put("stage", stage).put("done", done)
                                .put("total", total).put("pct", pct).toString();
                        web.evaluateJavascript(
                                "window.__GC_OTA_PROGRESS__ && window.__GC_OTA_PROGRESS__(" + JSONObject.quote(p) + ")", null);
                    } catch (Throwable ignored) { }
                });
            };
            final String res = OtaUpdater.downloadAndApplyWebOta(
                    getApplicationContext(), url, sha256, webVersion, minNativeCode, mirrorPrefix, pl);
            boolean okDone = res != null && res.contains("\"ok\":true");
            if (okDone) {
                ClassLiveCapsuleReceiver.postProgressCapsule(
                        getApplicationContext(), "热更新已完成", "Web " + webVersion + " 已就绪，返回重载生效", 100, true);
            } else {
                ClassLiveCapsuleReceiver.dismissProgressCapsule(getApplicationContext());
            }
            runOnUiThread(() -> {
                if (web != null) {
                    web.evaluateJavascript(
                            "window.__GC_OTA_DONE__ && window.__GC_OTA_DONE__(" + JSONObject.quote(res) + ")", null);
                }
            });
        });
    }

    @JavascriptInterface
    public void downloadApkOta(final String url, final String sha256, final String versionName,
                               final String mirrorPrefix) {
        nativePool.execute(() -> {
            final int[] lastCapPct = {-10};
            OtaUpdater.ProgressListener pl = (stage, done, total, pct) -> {
                if (pct - lastCapPct[0] >= 8 || pct >= 100) {
                    lastCapPct[0] = pct;
                    ClassLiveCapsuleReceiver.postProgressCapsule(
                            getApplicationContext(),
                            "下载 GlassClass v" + (versionName == null ? "" : versionName),
                            "downloading".equals(stage) ? ("正在下载安装包 · " + pct + "%") : ("SHA-256 校验中 · " + pct + "%"),
                            pct, false);
                }
                runOnUiThread(() -> {
                    if (web == null) return;
                    try {
                        String p = new JSONObject().put("stage", stage).put("done", done)
                                .put("total", total).put("pct", pct).toString();
                        web.evaluateJavascript(
                                "window.__GC_OTA_PROGRESS__ && window.__GC_OTA_PROGRESS__(" + JSONObject.quote(p) + ")", null);
                    } catch (Throwable ignored) { }
                });
            };
            final String res = OtaUpdater.downloadAndInstallApk(
                    getApplicationContext(), url, sha256, versionName, mirrorPrefix, pl);
            boolean okDone = res != null && res.contains("\"ok\":true");
            if (okDone) {
                ClassLiveCapsuleReceiver.postProgressCapsule(
                        getApplicationContext(), "安装包校验通过", "GlassClass v" + versionName + " 准备安装", 100, true);
            } else {
                ClassLiveCapsuleReceiver.dismissProgressCapsule(getApplicationContext());
            }
            runOnUiThread(() -> {
                if (web != null) {
                    web.evaluateJavascript(
                            "window.__GC_OTA_DONE__ && window.__GC_OTA_DONE__(" + JSONObject.quote(res) + ")", null);
                }
            });
        });
    }

    @JavascriptInterface
    public void rollbackWebOta() {
        OtaUpdater.rollbackWebOta(getApplicationContext(), "manual");
        runOnUiThread(() -> {
            if (web != null) web.loadUrl("file:///android_asset/www/index.html");
        });
    }

    @JavascriptInterface
    public void reloadAppWeb() {
        runOnUiThread(() -> {
            if (web != null) web.loadUrl(OtaUpdater.resolveStartUrl(getApplicationContext()));
        });
    }

    @JavascriptInterface
    public void openInstallPermissionSettings() {
        runOnUiThread(() -> {
            try { OtaUpdater.openInstallPermissionSettings(this); } catch (Throwable ignored) { }
        });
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
    private void setupEdgeToEdge(boolean light) {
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
    }

    private void pushInsetsToWeb() {
        if (!pageLoaded || web == null) return;
        String js = "window.__GC_SET_INSETS__ && window.__GC_SET_INSETS__("
                + insetTopDp + "," + insetBottomDp + "," + insetImeDp + ")";
        web.evaluateJavascript(js, null);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_QR_SCAN) {
            String raw = (resultCode == RESULT_OK && data != null) ? data.getStringExtra("qr_raw") : "";
            String err = (data != null) ? data.getStringExtra("qr_error") : "";
            if (web != null && ((raw != null && !raw.isEmpty()) || (err != null && !err.isEmpty()))) {
                web.evaluateJavascript(
                        "window.__GC_QR_SCANNED__ && window.__GC_QR_SCANNED__("
                                + JSONObject.quote(raw == null ? "" : raw) + ","
                                + JSONObject.quote(err == null ? "" : err) + ")", null);
            }
            return;
        }
        if (requestCode == REQ_EAMS) {
            if (resultCode == RESULT_OK && data != null) {
                String extract = data.getStringExtra("extract");
                if (extract != null && web != null) {
                    boolean isFreeRooms = extract.contains("\"kind\":\"freerooms\"") || extract.contains("\"kind\": \"freerooms\"");
                    boolean isGrades = extract.contains("\"kind\":\"grades\"") || extract.contains("\"kind\": \"grades\"");
                    boolean isExams = extract.contains("\"kind\":\"exams\"") || extract.contains("\"kind\": \"exams\"");
                    String fn = isFreeRooms ? "window.__GC_EAMS_FREEROOMS_IMPORT__"
                            : (isGrades ? "window.__GC_EAMS_GRADES_IMPORT__"
                            : (isExams ? "window.__GC_EAMS_EXAMS_IMPORT__" : "window.__GC_EAMS_IMPORT__"));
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
            final String customBase = pendingUploadCustomBase;
            pendingUploadCustomBase = "";
            if (resultCode != RESULT_OK || data == null || data.getData() == null) {
                emitUploadDone(purpose, "{\"ok\":false,\"cancelled\":true}");
                return;
            }
            final Uri uri = data.getData();
            new Thread(() -> {
                try {
                    String origName = queryFileName(uri);
                    String name = origName;
                    if (customBase != null && !customBase.trim().isEmpty()) {
                        String ext = "";
                        int dot = origName.lastIndexOf('.');
                        if (dot > 0 && dot < origName.length() - 1 && (origName.length() - dot) <= 10) {
                            ext = origName.substring(dot);
                        }
                        String safeBase = customBase.trim().replaceAll("[\\\\/:*?\"<>|]", "_");
                        if (!safeBase.isEmpty()) name = safeBase + ext;
                    }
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
        pickAndUploadFileRenamed(purpose, parentId, "");
    }

    @JavascriptInterface
    public void pickAndUploadFileRenamed(final String purpose, final int parentId, final String customBaseName) {
        runOnUiThread(() -> {
            pendingUploadPurpose = (purpose == null || purpose.isEmpty()) ? "homework" : purpose;
            pendingUploadParentId = Math.max(0, parentId);
            pendingUploadCustomBase = customBaseName == null ? "" : customBaseName.trim();
            try {
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                startActivityForResult(Intent.createChooser(intent, "选择要上传的文件"), REQ_UPLOAD);
            } catch (Exception e) {
                pendingUploadCustomBase = "";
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
        previewUploadEx(uploadId, fileName, refId, "", "");
    }

    @JavascriptInterface
    public void previewUploadEx(final String uploadId, final String fileName, final String refId,
                                final String courseId, final String courseName) {
        new Thread(() -> {
            final String resolved = tronclass != null
                    ? tronclass.resolvePreviewJson(uploadId, refId, fileName)
                    : "{\"ok\":false,\"message\":\"未初始化网络层\"}";
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(this, FilePreviewActivity.class);
                    intent.putExtra("uploadId", uploadId == null ? "" : uploadId);
                    intent.putExtra("refId", refId == null ? "" : refId);
                    intent.putExtra("fileKey", (courseId == null ? "" : courseId) + ":" + (uploadId == null ? "" : uploadId));
                    intent.putExtra("courseId", courseId == null ? "" : courseId);
                    intent.putExtra("courseName", courseName == null ? "" : courseName);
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
        openLiveEx(url, "", title, "");
    }

    @JavascriptInterface
    public void openLiveEx(final String url, final String fallbackWebUrl, final String title) {
        openLiveEx(url, fallbackWebUrl, title, "");
    }

    @JavascriptInterface
    public void openLiveEx(final String url, final String fallbackWebUrl, final String title, final String extraJson) {
        runOnUiThread(() -> {
            String primary = url == null ? "" : url.trim();
            String fb = fallbackWebUrl == null ? "" : fallbackWebUrl.trim();
            if (primary.isEmpty() && fb.isEmpty()) return;
            try {
                Intent intent = new Intent(this, LivePlayerActivity.class);
                intent.putExtra("url", primary.isEmpty() ? fb : primary);
                intent.putExtra("fallbackWebUrl", fb);
                intent.putExtra("title", title == null ? "课堂直播" : title);
                intent.putExtra("extraJson", extraJson == null ? "" : extraJson);
                intent.putExtra("baseUrl", tronclass != null ? tronclass.getBaseUrlRaw() : "");
                intent.putExtra("cookies", tronclass != null ? tronclass.getCookieHeaderForBaseUrl() : "");
                intent.putExtra("sessionId", tronclass != null ? tronclass.getSessionIdRaw() : "");
                startActivity(intent);
            } catch (Exception e) {
                String target = !fb.isEmpty() ? fb : primary;
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(target))); } catch (Exception ignored) { }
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
            DeadlineWidgetProvider.updateAll(this);
            NextClassWidgetProvider.updateAll(this);
        } catch (Throwable ignored) { }
    }

    @JavascriptInterface
    public boolean pinTimetableWidget() {
        return pinWidget("timetable");
    }

    @JavascriptInterface
    public boolean pinWidget(final String kind) {
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                android.appwidget.AppWidgetManager mgr = android.appwidget.AppWidgetManager.getInstance(this);
                Class<?> cls = TimetableWidgetProvider.class;
                if ("deadline".equals(kind)) cls = DeadlineWidgetProvider.class;
                else if ("nextclass".equals(kind)) cls = NextClassWidgetProvider.class;
                android.content.ComponentName provider = new android.content.ComponentName(this, cls);
                if (mgr != null && mgr.isRequestPinAppWidgetSupported()) {
                    mgr.requestPinAppWidget(provider, null, null);
                    return true;
                }
            }
        } catch (Throwable ignored) { }
        return false;
    }

    @JavascriptInterface
    public void scheduleReminders(final String jsonArray) {
        try {
            ReminderReceiver.scheduleAll(getApplicationContext(), jsonArray);
        } catch (Throwable ignored) { }
    }

    @JavascriptInterface
    public boolean hasDndAccess() {
        return ClassSilenceReceiver.hasPolicyAccess(getApplicationContext());
    }

    @JavascriptInterface
    public void openDndSettings() {
        runOnUiThread(() -> {
            try {
                if (Build.VERSION.SDK_INT >= 23) {
                    Intent i = new Intent(android.provider.Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
                    startActivity(i);
                }
            } catch (Exception ignored) { }
        });
    }

    @JavascriptInterface
    public void scheduleClassSilence(final String jsonSlots) {
        try {
            ClassSilenceReceiver.scheduleAll(getApplicationContext(), jsonSlots);
        } catch (Throwable ignored) { }
    }

    @JavascriptInterface
    public void scheduleLiveCapsules(final String jsonSlots) {
        try {
            ClassLiveCapsuleReceiver.scheduleAll(getApplicationContext(), jsonSlots);
        } catch (Throwable ignored) { }
    }

    @JavascriptInterface
    public boolean previewLiveCapsule(final String phase, final String course, final String room) {
        try {
            if (Build.VERSION.SDK_INT >= 33
                    && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                    != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 9012);
                return false;
            }
            return ClassLiveCapsuleReceiver.previewNow(getApplicationContext(), phase, course, room);
        } catch (Throwable t) {
            return false;
        }
    }

    @JavascriptInterface
    public void dismissLiveCapsule() {
        try {
            ClassLiveCapsuleReceiver.dismissNow(getApplicationContext(), "preview");
        } catch (Throwable ignored) { }
    }

    @JavascriptInterface
    public String getLiveCapsuleStatus() {
        try {
            return ClassLiveCapsuleReceiver.getCapabilitiesJson(getApplicationContext());
        } catch (Throwable t) {
            return "{}";
        }
    }

    @JavascriptInterface
    public void openLiveNotificationSettings() {
        runOnUiThread(() -> {
            try {
                Intent i;
                if (Build.VERSION.SDK_INT >= 26) {
                    i = new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                    i.putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName());
                } else {
                    i = new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                            Uri.parse("package:" + getPackageName()));
                }
                startActivity(i);
            } catch (Throwable ignored) { }
        });
    }

    /** F7 跳转指定 Flyme 通知渠道设置（如 2h 临期 DDL 渠道，便于绑定魅族 21 Aicy 灵动环灯效） */
    @JavascriptInterface
    public void openFlymeChannelSettings(final String channelId) {
        runOnUiThread(() -> {
            try {
                ClassLiveCapsuleReceiver.ensureAllFlymeChannels(getApplicationContext());
                String cid = (channelId == null || channelId.trim().isEmpty())
                        ? ClassLiveCapsuleReceiver.CHANNEL_URGENT_DDL : channelId.trim();
                Intent i;
                if (Build.VERSION.SDK_INT >= 26) {
                    i = new Intent(android.provider.Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS);
                    i.putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName());
                    i.putExtra(android.provider.Settings.EXTRA_CHANNEL_ID, cid);
                } else {
                    i = new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                            Uri.parse("package:" + getPackageName()));
                }
                startActivity(i);
            } catch (Throwable t) {
                openLiveNotificationSettings();
            }
        });
    }

    /** F2 启动独立轻量化闪念随记窗（可挂起为 Flyme 自由小窗 5.0 贴边速记） */
    @JavascriptInterface
    public void openQuickNoteWindow(final String courseName, final String prefillBody) {
        runOnUiThread(() -> {
            try {
                Intent i = new Intent(this, QuickNoteActivity.class);
                if (courseName != null && !courseName.trim().isEmpty()) i.putExtra("course_name", courseName.trim());
                if (prefillBody != null && !prefillBody.trim().isEmpty()) i.putExtra("prefill_body", prefillBody.trim());
                startActivity(i);
            } catch (Throwable ignored) { }
        });
    }

    /** F1 实时传输进度实况胶囊（供批量缓存或下载任务直接推送顶部灵动胶囊百分比） */
    @JavascriptInterface
    public void updateProgressCapsule(final String title, final String sub, final int pct, final boolean done) {
        try {
            ClassLiveCapsuleReceiver.postProgressCapsule(getApplicationContext(), title, sub, pct, done);
        } catch (Throwable ignored) { }
    }

    @JavascriptInterface
    public boolean notifyActiveRollcallCapsule(final String course, final String kindLabel, final String openTab) {
        try {
            return ClassLiveCapsuleReceiver.postRollcallAlert(getApplicationContext(), course, kindLabel, openTab);
        } catch (Throwable t) {
            return false;
        }
    }

    @JavascriptInterface
    public boolean isIgnoringBatteryOptimizations() {
        try {
            if (Build.VERSION.SDK_INT < 23) return true;
            android.os.PowerManager pm = (android.os.PowerManager) getSystemService(POWER_SERVICE);
            return pm == null || pm.isIgnoringBatteryOptimizations(getPackageName());
        } catch (Throwable t) {
            return true;
        }
    }

    @JavascriptInterface
    public void openBatteryOptimizationSettings() {
        runOnUiThread(() -> {
            try {
                if (Build.VERSION.SDK_INT >= 23) {
                    Intent req = new Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                    req.setData(Uri.parse("package:" + getPackageName()));
                    startActivity(req);
                    return;
                }
            } catch (Throwable ignored) { }
            try {
                Intent list = new Intent(android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                startActivity(list);
                return;
            } catch (Throwable ignored) { }
            try {
                Intent det = new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:" + getPackageName()));
                startActivity(det);
            } catch (Throwable ignored) { }
        });
    }

    @JavascriptInterface
    public String getLastCrashReport() {
        return CrashGuard.readLastCrashJson(getApplicationContext());
    }

    @JavascriptInterface
    public boolean clearLastCrashReport() {
        return CrashGuard.clearLastCrash(getApplicationContext());
    }

    private synchronized LanShareServer getLanShare() {
        if (lanShare == null) {
            lanShare = new LanShareServer(getApplicationContext(), meta -> runOnUiThread(() -> {
                if (web != null) {
                    web.evaluateJavascript(
                            "window.__GC_LAN_FILE__ && window.__GC_LAN_FILE__(" + JSONObject.quote(meta.toString()) + ")",
                            null);
                }
            }));
        }
        return lanShare;
    }

    @JavascriptInterface
    public String startLanShare() {
        return getLanShare().start().toString();
    }

    @JavascriptInterface
    public void stopLanShare() {
        if (lanShare != null) lanShare.stop();
    }

    @JavascriptInterface
    public String getLanShareStatus() {
        return getLanShare().statusJson().toString();
    }

    @JavascriptInterface
    public boolean clearLanInbox() {
        return getLanShare().clearInbox();
    }

    @JavascriptInterface
    public void uploadLocalInboxFile(final String localPath, final String purpose, final int parentId) {
        nativePool.execute(() -> {
            try {
                if (localPath == null || localPath.trim().isEmpty()) {
                    emitUploadDone(purpose, "{\"ok\":false,\"message\":\"文件路径为空\"}");
                    return;
                }
                java.io.File inboxRoot = getLanShare().inboxDir();
                java.io.File target = new java.io.File(localPath);
                String rootCanon = inboxRoot.getCanonicalPath() + java.io.File.separator;
                String targetCanon = target.getCanonicalPath();
                if (!targetCanon.startsWith(rootCanon) || !target.isFile()) {
                    emitUploadDone(purpose, "{\"ok\":false,\"message\":\"仅允许直传局域网收件箱中的文件\"}");
                    return;
                }
                if (target.length() <= 0 || target.length() > 64L * 1024L * 1024L) {
                    emitUploadDone(purpose, "{\"ok\":false,\"message\":\"文件为空或超过 64MB 限制\"}");
                    return;
                }
                byte[] bytes;
                try (java.io.FileInputStream fis = new java.io.FileInputStream(target);
                     java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream()) {
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = fis.read(buf)) > 0) bos.write(buf, 0, n);
                    bytes = bos.toByteArray();
                }
                String resJson = tronclass.uploadFileBytes(target.getName(), bytes, parentId);
                emitUploadDone(purpose, resJson);
            } catch (Throwable e) {
                try {
                    emitUploadDone(purpose, new JSONObject()
                            .put("ok", false)
                            .put("message", "快传文件提交失败：" + e.getMessage()).toString());
                } catch (Throwable ignored) { }
            }
        });
    }

    private void emitBiometricResult(final String action, final boolean ok, final String extraJson, final String errMsg) {
        runOnUiThread(() -> {
            if (web == null) return;
            try {
                JSONObject o = new JSONObject();
                o.put("action", action);
                o.put("ok", ok);
                if (extraJson != null && !extraJson.isEmpty()) o.put("res", new JSONObject(extraJson));
                if (errMsg != null && !errMsg.isEmpty()) o.put("error", errMsg);
                web.evaluateJavascript(
                        "window.__GC_BIO_RESULT__ && window.__GC_BIO_RESULT__(" + JSONObject.quote(o.toString()) + ")",
                        null);
            } catch (Throwable ignored) { }
        });
    }

    @JavascriptInterface
    public String getBiometricStatus() {
        try {
            JSONObject o = new JSONObject();
            o.put("supported", BiometricVault.isSupported(getApplicationContext()));
            o.put("enrolled", BiometricVault.hasCredential(getApplicationContext()));
            return o.toString();
        } catch (Throwable t) {
            return "{\"supported\":false,\"enrolled\":false}";
        }
    }

    @JavascriptInterface
    public void saveBiometricCredential(final String url, final String user, final String pass) {
        runOnUiThread(() -> BiometricVault.saveWithBiometric(this, url, user, pass, new BiometricVault.ResultCallback() {
            @Override public void onSuccess(JSONObject payload) {
                emitBiometricResult("save", true, payload.toString(), "");
            }
            @Override public void onError(String message) {
                emitBiometricResult("save", false, "", message);
            }
        }));
    }

    @JavascriptInterface
    public void biometricRelogin() {
        runOnUiThread(() -> BiometricVault.unlockWithBiometric(this, new BiometricVault.ResultCallback() {
            @Override public void onSuccess(JSONObject payload) {
                final String url = payload.optString("url", "");
                final String user = payload.optString("user", "");
                final String pass = payload.optString("pass", "");
                nativePool.execute(() -> {
                    try {
                        tronclass.invalidateGetCache();
                        String loginRes = tronclass.login(url, user, pass);
                        JSONObject parsed = new JSONObject(loginRes);
                        emitBiometricResult("relogin", parsed.optBoolean("ok", false), loginRes,
                                parsed.optBoolean("ok", false) ? "" : parsed.optString("message", "登录失败"));
                    } catch (Throwable e) {
                        emitBiometricResult("relogin", false, "", "静默重登失败：" + e.getMessage());
                    }
                });
            }
            @Override public void onError(String message) {
                emitBiometricResult("relogin", false, "", message);
            }
        }));
    }

    @JavascriptInterface
    public boolean clearBiometricCredential() {
        BiometricVault.clear(getApplicationContext());
        return true;
    }

    @JavascriptInterface
    public void hapticKind(final String kind) {
        runOnUiThread(() -> {
            if (web == null) return;
            try {
                String k = kind == null ? "" : kind.trim().toLowerCase();
                // F5 优先调用魅族 21 mEngine Ultra 线性马达硬件 Composition 波形词典
                if (MEngineHaptics.play(MainActivity.this, k, null)) {
                    return;
                }
                int code;
                if ("tick".equals(k) || "crown".equals(k) || "wheel".equals(k)) {
                    code = android.view.HapticFeedbackConstants.CLOCK_TICK;
                } else if ("confirm".equals(k) || "success".equals(k)) {
                    code = Build.VERSION.SDK_INT >= 30
                            ? android.view.HapticFeedbackConstants.CONFIRM
                            : android.view.HapticFeedbackConstants.VIRTUAL_KEY;
                } else if ("reject".equals(k) || "error".equals(k)) {
                    code = Build.VERSION.SDK_INT >= 30
                            ? android.view.HapticFeedbackConstants.REJECT
                            : android.view.HapticFeedbackConstants.LONG_PRESS;
                } else {
                    code = Build.VERSION.SDK_INT >= 23
                            ? android.view.HapticFeedbackConstants.CONTEXT_CLICK
                            : android.view.HapticFeedbackConstants.KEYBOARD_TAP;
                }
                web.performHapticFeedback(code);
            } catch (Throwable ignored) { }
        });
    }

    @JavascriptInterface
    public String getReaderProgressAll() {
        return FilePreviewActivity.getAllProgressJson(getApplicationContext());
    }

    @JavascriptInterface
    public void testReminderNotification(final String title, final String body) {
        runOnUiThread(() -> {
            try {
                if (Build.VERSION.SDK_INT >= 33) {
                    if (checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                            != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                        pendingNotifTitle = title;
                        pendingNotifBody = body;
                        requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF);
                        return;
                    }
                }
                ReminderReceiver.showNow(this, title, body, "today", 9001);
            } catch (Throwable ignored) { }
        });
    }

    @JavascriptInterface
    public void openQrScanner() {
        runOnUiThread(() -> {
            try {
                startActivityForResult(new Intent(this, QrScannerActivity.class), REQ_QR_SCAN);
            } catch (Exception e) {
                if (web != null) {
                    web.evaluateJavascript(
                            "window.__GC_QR_SCANNED__ && window.__GC_QR_SCANNED__('','无法启动相机扫码器')", null);
                }
            }
        });
    }

    @JavascriptInterface
    public void openTronclassWeb(final String url, final String title) {
        runOnUiThread(() -> {
            String target = url == null ? "" : url.trim();
            if (target.isEmpty()) return;
            try {
                Intent intent = new Intent(this, TronclassWebActivity.class);
                intent.putExtra("url", target);
                intent.putExtra("title", title == null ? "畅课活动" : title);
                intent.putExtra("baseUrl", tronclass != null ? tronclass.getBaseUrlRaw() : "");
                intent.putExtra("cookies", tronclass != null ? tronclass.getCookieHeaderForBaseUrl() : "");
                intent.putExtra("dark", isSplashDark());
                startActivity(intent);
            } catch (Exception e) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(target))); } catch (Exception ignored) { }
            }
        });
    }

    private java.io.File offlineCoursewareDir() {
        java.io.File dir = new java.io.File(getFilesDir(), "offline_courseware");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    private synchronized org.json.JSONArray readOfflineIndexLocked() {
        java.io.File idx = new java.io.File(offlineCoursewareDir(), "index.json");
        org.json.JSONArray valid = new org.json.JSONArray();
        if (!idx.exists()) return valid;
        try (java.io.FileInputStream fis = new java.io.FileInputStream(idx);
             java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = fis.read(buf)) > 0) bos.write(buf, 0, n);
            org.json.JSONArray arr = new org.json.JSONArray(bos.toString("UTF-8"));
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                if (o == null) continue;
                String lp = o.optString("localPath", "");
                if (!lp.isEmpty() && new java.io.File(lp).exists()) valid.put(o);
            }
        } catch (Exception ignored) { }
        return valid;
    }

    private synchronized void writeOfflineIndexLocked(org.json.JSONArray arr) {
        try {
            java.io.File idx = new java.io.File(offlineCoursewareDir(), "index.json");
            try (java.io.FileOutputStream fos = new java.io.FileOutputStream(idx)) {
                fos.write((arr == null ? "[]" : arr.toString()).getBytes(StandardCharsets.UTF_8));
                fos.flush();
            }
        } catch (Exception ignored) { }
    }

    @JavascriptInterface
    public String listOfflineCourseware() {
        return readOfflineIndexLocked().toString();
    }

    @JavascriptInterface
    public void cacheCoursewareFile(final String courseId, final String courseName,
                                    final String uploadId, final String refId, final String fileName) {
        nativePool.execute(() -> {
            JSONObject res = new JSONObject();
            try {
                String cid = courseId == null ? "0" : courseId.trim();
                String uid = uploadId == null ? "" : uploadId.trim();
                String safeName = (fileName == null || fileName.trim().isEmpty())
                        ? ("courseware_" + uid + ".bin")
                        : fileName.trim().replaceAll("[\\\\/:*?\"<>|]", "_");
                String key = cid + ":" + uid;
                java.io.File outFile = new java.io.File(offlineCoursewareDir(), cid + "_" + uid + "_" + safeName);
                if (tronclass == null) throw new Exception("原生网络层未就绪");
                ClassLiveCapsuleReceiver.postProgressCapsule(
                        getApplicationContext(), "离线缓存课件", safeName, 35, false);
                String err = tronclass.downloadUploadToFile(uid, refId == null ? "" : refId, outFile);
                if (err != null || !outFile.exists() || outFile.length() == 0) {
                    if (outFile.exists()) outFile.delete();
                    ClassLiveCapsuleReceiver.dismissProgressCapsule(getApplicationContext());
                    throw new Exception(err != null ? err : "缓存内容为空");
                }
                JSONObject entry = new JSONObject();
                entry.put("key", key);
                entry.put("courseId", cid);
                entry.put("courseName", courseName == null ? "" : courseName);
                entry.put("uploadId", uid);
                entry.put("refId", refId == null ? "" : refId);
                entry.put("name", safeName);
                entry.put("localPath", outFile.getAbsolutePath());
                entry.put("size", outFile.length());
                entry.put("savedAt", System.currentTimeMillis());

                synchronized (MainActivity.this) {
                    org.json.JSONArray cur = readOfflineIndexLocked();
                    org.json.JSONArray next = new org.json.JSONArray();
                    next.put(entry);
                    for (int i = 0; i < cur.length(); i++) {
                        JSONObject o = cur.optJSONObject(i);
                        if (o != null && !key.equals(o.optString("key", ""))) next.put(o);
                    }
                    writeOfflineIndexLocked(next);
                }
                ClassLiveCapsuleReceiver.postProgressCapsule(
                        getApplicationContext(), "课件已离线就绪", safeName, 100, true);
                res.put("ok", true).put("entry", entry);
            } catch (Exception e) {
                try {
                    res.put("ok", false).put("uploadId", uploadId == null ? "" : uploadId)
                            .put("name", fileName == null ? "" : fileName)
                            .put("message", e.getMessage() == null ? "离线缓存失败" : e.getMessage());
                } catch (Exception ignored) { }
            }
            final String payload = res.toString();
            runOnUiThread(() -> {
                if (web == null) return;
                web.evaluateJavascript(
                        "window.__GC_OFFLINE_CACHE_DONE__ && window.__GC_OFFLINE_CACHE_DONE__("
                                + JSONObject.quote(payload) + ")", null);
            });
        });
    }

    @JavascriptInterface
    public void openOfflineFile(final String localPath, final String fileName) {
        openOfflineFileEx(localPath, fileName, "", "", "");
    }

    @JavascriptInterface
    public void openOfflineFileEx(final String localPath, final String fileName,
                                  final String fileKey, final String courseId, final String courseName) {
        runOnUiThread(() -> {
            if (localPath == null || localPath.trim().isEmpty()) return;
            try {
                Intent intent = new Intent(this, FilePreviewActivity.class);
                intent.putExtra("localFilePath", localPath.trim());
                intent.putExtra("fileName", fileName == null ? "离线课件" : fileName);
                intent.putExtra("fileKey", fileKey == null ? "" : fileKey);
                intent.putExtra("courseId", courseId == null ? "" : courseId);
                intent.putExtra("courseName", courseName == null ? "" : courseName);
                startActivity(intent);
            } catch (Exception e) {
                emitDownloadDone(false, "离线打开失败：" + e.getMessage());
            }
        });
    }

    @JavascriptInterface
    public String deleteOfflineCourseware(final String target) {
        synchronized (this) {
            org.json.JSONArray cur = readOfflineIndexLocked();
            org.json.JSONArray kept = new org.json.JSONArray();
            String t = target == null ? "" : target.trim();
            for (int i = 0; i < cur.length(); i++) {
                JSONObject o = cur.optJSONObject(i);
                if (o == null) continue;
                boolean drop = "ALL".equalsIgnoreCase(t)
                        || t.equals(o.optString("key", ""))
                        || t.equals(o.optString("courseId", ""));
                if (drop) {
                    try {
                        String lp = o.optString("localPath", "");
                        if (!lp.isEmpty()) new java.io.File(lp).delete();
                    } catch (Throwable ignored) { }
                } else {
                    kept.put(o);
                }
            }
            writeOfflineIndexLocked(kept);
            return kept.toString();
        }
    }

    @JavascriptInterface
    public void openEams() {
        openEamsUrl("", "");
    }

    @JavascriptInterface
    public void openEamsFreeRooms() {
        openEamsUrl("", "freerooms");
    }

    @JavascriptInterface
    public void openEamsUrl(final String eamsUrl, final String mode) {
        runOnUiThread(() -> {
            Intent intent = new Intent(this, EamsActivity.class);
            if (eamsUrl != null && !eamsUrl.trim().isEmpty()) {
                intent.putExtra("eamsUrl", eamsUrl.trim());
            }
            if (mode != null && !mode.trim().isEmpty()) {
                intent.putExtra("mode", mode.trim());
            }
            startActivityForResult(intent, REQ_EAMS);
        });
    }

    private WebView silentEamsWeb = null;

    /**
     * 免登录后台静默刷新教务课表与考试：
     * 复用与 EamsActivity 共享的持久化 CookieManager；若会话有效则静默抓取课表+考试并回传主界面，
     * 若会话已过期则静默退出（手动点击刷新时给出轻提示）。
     */
    @JavascriptInterface
    public void syncEamsSilent(final boolean manual) {
        syncEamsSilentUrl(manual, "");
    }

    @JavascriptInterface
    public void syncEamsSilentUrl(final boolean manual, final String configuredEamsUrl) {
        runOnUiThread(() -> {
            try {
                if (silentEamsWeb != null) {
                    silentEamsWeb.destroy();
                    silentEamsWeb = null;
                }
                final String targetBase = resolveEamsBase(configuredEamsUrl);
                final String targetHost = extractHost(targetBase);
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
                        if (url.contains("ids.") || url.contains("/login") || url.contains("cas/")) {
                            injected[0] = true;
                            if (web != null) {
                                web.evaluateJavascript(
                                        "window.__GC_EAMS_SILENT_SYNC__ && window.__GC_EAMS_SILENT_SYNC__('expired','{}'," + manual + ")", null);
                            }
                            h.removeCallbacks(cleanup);
                            cleanup.run();
                            return;
                        }
                        if (!targetHost.isEmpty() && url.toLowerCase().contains(targetHost)) {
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

                    @Override
                    public void onReceivedError(WebView view, WebResourceRequest request, android.webkit.WebResourceError error) {
                        if (request != null && request.isForMainFrame() && !injected[0]) {
                            injected[0] = true;
                            if (manual && web != null) {
                                web.evaluateJavascript(
                                        "window.__GC_EAMS_SILENT_SYNC__ && window.__GC_EAMS_SILENT_SYNC__('error','{\"error\":\"无法连接教务系统，请确认处于校园网或 VPN 环境\"}',true)", null);
                            }
                            h.removeCallbacks(cleanup);
                            cleanup.run();
                        }
                    }
                });
                bg.loadUrl(targetBase + "/courseTableForStd.action");
            } catch (Throwable ignored) { }
        });
    }

    private static String resolveEamsBase(String raw) {
        String s = raw == null ? "" : raw.trim();
        if (s.isEmpty() || (!s.startsWith("http://") && !s.startsWith("https://"))) {
            return "http://bkjw.chd.edu.cn/eams";
        }
        try {
            Uri u = Uri.parse(s);
            String scheme = u.getScheme() == null ? "http" : u.getScheme();
            String auth = u.getAuthority() == null ? "bkjw.chd.edu.cn" : u.getAuthority();
            String path = u.getPath() == null ? "" : u.getPath();
            int idx = path.lastIndexOf('/');
            String dir = idx > 0 ? path.substring(0, idx) : "/eams";
            return scheme + "://" + auth + dir;
        } catch (Exception e) {
            return "http://bkjw.chd.edu.cn/eams";
        }
    }

    private static String extractHost(String url) {
        try {
            Uri u = Uri.parse(url);
            return u != null && u.getHost() != null ? u.getHost().toLowerCase() : "";
        } catch (Exception e) {
            return "";
        }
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
        if (requestCode == REQ_NOTIF) {
            boolean granted = grantResults != null && grantResults.length > 0
                    && grantResults[0] == android.content.pm.PackageManager.PERMISSION_GRANTED;
            if (granted && pendingNotifTitle != null) {
                ReminderReceiver.showNow(this, pendingNotifTitle, pendingNotifBody == null ? "" : pendingNotifBody, "today", 9001);
            }
            pendingNotifTitle = null;
            pendingNotifBody = null;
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
        exportTextFile("glassclass-backup.json", "application/json", jsonText);
    }

    @JavascriptInterface
    public void savePngToGallery(final String filename, final String base64Png) {
        nativePool.execute(() -> {
            try {
                if (base64Png == null || base64Png.trim().isEmpty()) {
                    emitDownloadDone(false, "图片内容为空");
                    return;
                }
                String clean = base64Png.trim();
                int comma = clean.indexOf(',');
                if (comma >= 0) clean = clean.substring(comma + 1);
                byte[] bytes = android.util.Base64.decode(clean, android.util.Base64.DEFAULT);
                if (bytes == null || bytes.length == 0) {
                    emitDownloadDone(false, "图片解码失败");
                    return;
                }
                String safeName = (filename == null || filename.trim().isEmpty())
                        ? ("GlassClass_Timetable_" + System.currentTimeMillis() + ".png")
                        : filename.trim().replaceAll("[\\\\/:*?\"<>|]", "_");
                if (!safeName.toLowerCase().endsWith(".png")) safeName += ".png";

                if (Build.VERSION.SDK_INT >= 29) {
                    android.content.ContentValues cv = new android.content.ContentValues();
                    cv.put(android.provider.MediaStore.Images.Media.DISPLAY_NAME, safeName);
                    cv.put(android.provider.MediaStore.Images.Media.MIME_TYPE, "image/png");
                    cv.put(android.provider.MediaStore.Images.Media.RELATIVE_PATH,
                            android.os.Environment.DIRECTORY_PICTURES + "/GlassClass");
                    Uri uri = getContentResolver().insert(android.provider.MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv);
                    if (uri == null) { emitDownloadDone(false, "无法写入系统相册"); return; }
                    try (OutputStream os = getContentResolver().openOutputStream(uri)) {
                        if (os == null) { getContentResolver().delete(uri, null, null); emitDownloadDone(false, "无法打开相册流"); return; }
                        os.write(bytes);
                        os.flush();
                    }
                    emitDownloadDone(true, "高清课表图已保存到 相册/GlassClass/" + safeName);
                } else {
                    java.io.File dir = new java.io.File(
                            android.os.Environment.getExternalStoragePublicDirectory(android.os.Environment.DIRECTORY_PICTURES),
                            "GlassClass");
                    if (!dir.exists()) dir.mkdirs();
                    java.io.File out = new java.io.File(dir, safeName);
                    try (java.io.FileOutputStream fos = new java.io.FileOutputStream(out)) {
                        fos.write(bytes);
                        fos.flush();
                    }
                    emitDownloadDone(true, "高清课表图已保存到 Pictures/GlassClass/" + safeName);
                }
            } catch (Exception e) {
                emitDownloadDone(false, "保存图片失败：" + e.getMessage());
            }
        });
    }

    @JavascriptInterface
    public void exportTextFile(final String filename, final String mime, final String content) {
        runOnUiThread(() -> {
            if (content == null) return;
            pendingExportJson = content;
            String safeName = (filename == null || filename.trim().isEmpty()) ? "glassclass-export.txt" : filename.trim();
            String safeMime = (mime == null || mime.trim().isEmpty()) ? "text/plain" : mime.trim();
            try {
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType(safeMime);
                intent.putExtra(Intent.EXTRA_TITLE, safeName);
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
                getSharedPreferences("glassclass_ui", MODE_PRIVATE).edit().putBoolean("is_dark", !light).apply();
                int bgColor = light ? 0xFFF5F5F7 : 0xFF000000;
                if (rootContainer != null) rootContainer.setBackgroundColor(bgColor);
                if (web != null) web.setBackgroundColor(bgColor);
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
    protected void onResume() {
        super.onResume();
        OtaUpdater.launchPendingApkIfReady(this);
        if (pageLoaded && web != null) {
            try {
                String excerpt = FilePreviewActivity.consumePendingExcerpt(getApplicationContext());
                if (excerpt != null && !excerpt.isEmpty()) {
                    web.evaluateJavascript(
                            "window.__GC_READER_EXCERPT__ && window.__GC_READER_EXCERPT__(" + JSONObject.quote(excerpt) + ")", null);
                } else {
                    web.evaluateJavascript("window.__GC_READER_SYNC__ && window.__GC_READER_SYNC__()", null);
                }
                String liveNotes = LivePlayerActivity.consumePendingLiveNotes(getApplicationContext());
                if (liveNotes != null && !liveNotes.isEmpty()) {
                    web.evaluateJavascript(
                            "window.__GC_LIVE_NOTES__ && window.__GC_LIVE_NOTES__(" + JSONObject.quote(liveNotes) + ")", null);
                }
                String quickNotes = QuickNoteActivity.consumePendingQuickNotes(getApplicationContext());
                if (quickNotes != null && !quickNotes.isEmpty()) {
                    web.evaluateJavascript(
                            "window.__GC_QUICK_NOTES__ && window.__GC_QUICK_NOTES__(" + JSONObject.quote(quickNotes) + ")", null);
                }
                String widgetToggles = DeadlineWidgetProvider.consumePendingWidgetToggles(getApplicationContext());
                if (widgetToggles != null && !widgetToggles.isEmpty()) {
                    web.evaluateJavascript(
                            "window.__GC_WIDGET_TOGGLES__ && window.__GC_WIDGET_TOGGLES__(" + JSONObject.quote(widgetToggles) + ")", null);
                }
            } catch (Throwable ignored) { }
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        handleBackNavigation();
    }

    @Override
    protected void onDestroy() {
        try {
            if (lanShare != null) {
                lanShare.stop();
                lanShare = null;
            }
        } catch (Throwable ignored) { }
        try {
            if (silentEamsWeb != null) {
                silentEamsWeb.destroy();
                silentEamsWeb = null;
            }
        } catch (Throwable ignored) { }
        try { nativePool.shutdownNow(); } catch (Throwable ignored) { }
        try {
            if (web != null) {
                web.destroy();
                web = null;
            }
        } catch (Throwable ignored) { }
        super.onDestroy();
    }
}
