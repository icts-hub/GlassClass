package com.glassclass.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONTokener;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;

/**
 * 教务课表导入：独立 WebView，不注入任何 JS Bridge。
 * 用户自己登录 EAMS，打开课表页后点“导入当前课表”；
 * 本 Activity 只把当前页表格读取成 JSON 返回，不写教务系统。
 */
public class EamsActivity extends Activity {
    public static final String DEFAULT_EAMS_URL = "http://bkjw.chd.edu.cn/eams/home.action";
    private WebView web;
    private TextView status;
    private Button importBtn;
    private Button findBtn;
    private String eamsBaseUrl = "http://bkjw.chd.edu.cn/eams";
    private String allowedRootDomain = "chd.edu.cn";
    private String allowedHost = "bkjw.chd.edu.cn";
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable importTimeout;

    private static String normalizeEamsHome(String raw) {
        String s = raw == null ? "" : raw.trim();
        if (s.isEmpty() || (!s.startsWith("http://") && !s.startsWith("https://"))) {
            return DEFAULT_EAMS_URL;
        }
        return s;
    }

    private static String extractEamsBase(String homeUrl) {
        try {
            Uri u = Uri.parse(homeUrl);
            String scheme = u.getScheme() == null ? "http" : u.getScheme();
            String authority = u.getAuthority() == null ? "bkjw.chd.edu.cn" : u.getAuthority();
            String path = u.getPath() == null ? "" : u.getPath();
            int idx = path.lastIndexOf('/');
            String dir = idx > 0 ? path.substring(0, idx) : "/eams";
            return scheme + "://" + authority + dir;
        } catch (Exception e) {
            return "http://bkjw.chd.edu.cn/eams";
        }
    }

    private static String extractRootDomain(String host) {
        if (host == null || host.isEmpty()) return "chd.edu.cn";
        String[] parts = host.toLowerCase().split("\\.");
        if (parts.length >= 3 && ("edu".equals(parts[parts.length - 2]) || "ac".equals(parts[parts.length - 2]) || "org".equals(parts[parts.length - 2]))) {
            return parts[parts.length - 3] + "." + parts[parts.length - 2] + "." + parts[parts.length - 1];
        }
        if (parts.length >= 2) {
            return parts[parts.length - 2] + "." + parts[parts.length - 1];
        }
        return host.toLowerCase();
    }

    /** 只接收课表 JSON，不暴露任何读取 App 数据的方法。 */
    private class EamsBridge {
        @JavascriptInterface
        public void onResult(String json) {
            runOnUiThread(() -> finishWith(json));
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        final boolean dark = UiChrome.isDark(this);
        UiChrome.setupSystemBars(this, dark);

        String configuredUrl = normalizeEamsHome(getIntent() != null ? getIntent().getStringExtra("eamsUrl") : null);
        eamsBaseUrl = extractEamsBase(configuredUrl);
        try {
            Uri u = Uri.parse(configuredUrl);
            if (u != null && u.getHost() != null && !u.getHost().isEmpty()) {
                allowedHost = u.getHost().toLowerCase();
                allowedRootDomain = extractRootDomain(allowedHost);
            }
        } catch (Exception ignored) { }

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(UiChrome.canvasColor(dark));

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(12), dp(10), dp(10), dp(10));
        bar.setBackgroundColor(UiChrome.surfaceColor(dark));
        UiChrome.applyTopInset(bar, 8);

        Button close = new Button(this);
        close.setText("← 返回");
        UiChrome.styleTextBtn(close, true, dark);
        bar.addView(close);

        TextView title = new TextView(this);
        title.setText("教务导入");
        title.setTextColor(UiChrome.inkColor(dark));
        title.setTextSize(16);
        title.setTypeface(null, Typeface.BOLD);
        title.setPadding(dp(6), 0, dp(6), 0);
        bar.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));

        android.widget.HorizontalScrollView actionScroll = new android.widget.HorizontalScrollView(this);
        actionScroll.setHorizontalScrollBarEnabled(false);
        actionScroll.setBackgroundColor(UiChrome.surfaceColor(dark));
        LinearLayout actionBar = new LinearLayout(this);
        actionBar.setOrientation(LinearLayout.HORIZONTAL);
        actionBar.setPadding(dp(12), dp(2), dp(12), dp(10));

        LinearLayout.LayoutParams gapLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        gapLp.leftMargin = dp(8);

        findBtn = new Button(this);
        findBtn.setText("找课表");
        UiChrome.stylePill(findBtn, false, dark);
        actionBar.addView(findBtn);

        importBtn = new Button(this);
        importBtn.setText("导入课表");
        UiChrome.stylePill(importBtn, true, dark);
        actionBar.addView(importBtn, new LinearLayout.LayoutParams(gapLp));

        Button examBtn = new Button(this);
        examBtn.setText("导入考试");
        UiChrome.stylePill(examBtn, false, dark);
        actionBar.addView(examBtn, new LinearLayout.LayoutParams(gapLp));

        Button gradeBtn = new Button(this);
        gradeBtn.setText("导入成绩");
        UiChrome.stylePill(gradeBtn, false, dark);
        actionBar.addView(gradeBtn, new LinearLayout.LayoutParams(gapLp));

        Button freeRoomBtn = new Button(this);
        freeRoomBtn.setText("查空教室");
        UiChrome.stylePill(freeRoomBtn, false, dark);
        actionBar.addView(freeRoomBtn, new LinearLayout.LayoutParams(gapLp));

        actionScroll.addView(actionBar);

        android.view.View divider = new android.view.View(this);
        divider.setBackgroundColor(UiChrome.hairlineColor(dark));

        status = new TextView(this);
        status.setText("登录后可点「导入课表」「导入考试」「导入成绩」或「查空教室」");
        status.setTextSize(12);
        status.setTextColor(UiChrome.mutedColor(dark));
        status.setPadding(dp(14), dp(8), dp(14), dp(8));
        status.setBackgroundColor(UiChrome.canvasColor(dark));

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setSupportZoom(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        web.addJavascriptInterface(new EamsBridge(), "EamsHost");

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(web, true);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                String host = u == null || u.getHost() == null ? "" : u.getHost().toLowerCase();
                if (!host.isEmpty() && (host.equals(allowedHost)
                        || host.equals(allowedRootDomain)
                        || host.endsWith("." + allowedRootDomain))) {
                    return false;
                }
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                // 教务登录页的输入框在背景图上几乎透明；只改可读性，不碰表单逻辑。
                view.evaluateJavascript(
                    "(function(){if(document.getElementById('gc-eams-css'))return;" +
                    "var s=document.createElement('style');s.id='gc-eams-css';" +
                    "s.textContent='input[type=text],input[type=password]{background:#fff!important;" +
                    "color:#111!important;border:1px solid #b9c4d4!important;border-radius:6px!important;" +
                    "padding:10px!important;box-shadow:0 1px 3px rgba(0,0,0,.08)!important}" +
                    "input::placeholder{color:#667085!important}';" +
                    "document.head.appendChild(s);})()", null);
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse errorResponse) {
                if (request.isForMainFrame()) {
                    status.setText("页面返回 HTTP " + errorResponse.getStatusCode() + "，可能没有课表权限");
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient());

        root.addView(bar);
        root.addView(actionScroll);
        root.addView(divider, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1));
        root.addView(status);
        root.addView(web, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(root);

        close.setOnClickListener(v -> finish());
        findBtn.setOnClickListener(v -> findTimetable());
        importBtn.setOnClickListener(v -> doImport());
        examBtn.setOnClickListener(v -> doImportExams());
        gradeBtn.setOnClickListener(v -> doImportGrades());
        freeRoomBtn.setOnClickListener(v -> doImportFreeRooms());
        String mode = getIntent() != null ? getIntent().getStringExtra("mode") : null;
        if ("freerooms".equals(mode)) {
            title.setText("教务空教室");
            status.setText("登录后进入空教室查询页点「查空教室」即可导入");
            web.loadUrl(eamsBaseUrl + "/classroom/apply/free.action");
        } else {
            web.loadUrl(configuredUrl);
        }
    }

    private void doImportFreeRooms() {
        status.setText("正在提取空教室列表...");
        if (importTimeout != null) handler.removeCallbacks(importTimeout);
        importTimeout = () -> status.setText("提取超时，请先打开「空教室查询」点查询后再点查空教室");
        handler.postDelayed(importTimeout, 15000);
        web.evaluateJavascript(readAsset("eams-free-room-extract.js"), null);
    }

    private void doImportExams() {
        status.setText("正在提取考试安排...");
        if (importTimeout != null) handler.removeCallbacks(importTimeout);
        importTimeout = () -> status.setText("提取超时，请先手动打开「我的考试」页面再点导入考试");
        handler.postDelayed(importTimeout, 15000);
        web.evaluateJavascript(readAsset("eams-exam-extract.js"), null);
    }

    private void doImportGrades() {
        status.setText("正在提取成绩单...");
        if (importTimeout != null) handler.removeCallbacks(importTimeout);
        importTimeout = () -> status.setText("提取超时，请先手动打开「我的成绩」页面再点导入成绩");
        handler.postDelayed(importTimeout, 15000);
        web.evaluateJavascript(readAsset("eams-grade-extract.js"), null);
    }

    private int dp(int v) {
        return (int) (v * getResources().getDisplayMetrics().density + 0.5f);
    }

    private void findTimetable() {
        findBtn.setEnabled(false);
        status.setText("正在查找课表入口...");
        web.evaluateJavascript(readAsset("eams-find.js"), value -> {
            findBtn.setEnabled(true);
            String raw = value;
            try {
                Object o = new JSONTokener(value).nextValue();
                if (o instanceof String) raw = (String) o;
            } catch (Exception ignored) { }
            try {
                JSONObject result = new JSONObject(raw);
                JSONArray urls = result.optJSONArray("urls");
                if (urls != null && urls.length() > 0) {
                    JSONObject first = urls.optJSONObject(0);
                    String href = first == null ? "" : first.optString("href", "");
                    String text = first == null ? "" : first.optString("text", "");
                    if (!href.isEmpty()) {
                        status.setText("找到课表入口：" + text);
                        web.loadUrl(href);
                        return;
                    }
                }
            } catch (Exception ignored) { }
            status.setText("菜单里没有课表入口，尝试直接打开...");
            web.loadUrl(eamsBaseUrl + "/courseTableForStd.action");
        });
    }

    private void doImport() {
        importBtn.setEnabled(false);
        status.setText("正在读取课表...");
        if (importTimeout != null) handler.removeCallbacks(importTimeout);
        importTimeout = () -> {
            importBtn.setEnabled(true);
            status.setText("读取超时，请确认已登录后重试");
        };
        handler.postDelayed(importTimeout, 30000);
        web.evaluateJavascript(readAsset("eams-query.js"), null);
    }

    private void finishWith(String raw) {
        if (isFinishing()) return;
        if (importTimeout != null) handler.removeCallbacks(importTimeout);
        importBtn.setEnabled(true);
        if (raw == null || raw.isEmpty() || "{}".equals(raw)) {
            status.setText("没有读到数据，请先登录教务系统后再重试");
            return;
        }
        try {
            JSONObject obj = new JSONObject(raw);
            String err = obj.optString("error", "");
            if (!err.isEmpty()) {
                status.setText(err);
                return;
            }
        } catch (Exception ignored) { }
        CookieManager.getInstance().flush();
        Intent data = new Intent();
        data.putExtra("extract", raw);
        setResult(RESULT_OK, data);
        finish();
    }

    private String readAsset(String name) {
        try (InputStream is = getAssets().open(name);
             ByteArrayOutputStream bo = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
            return bo.toString("UTF-8");
        } catch (Exception e) {
            return "JSON.stringify({error:'asset'})";
        }
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (importTimeout != null) handler.removeCallbacks(importTimeout);
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
