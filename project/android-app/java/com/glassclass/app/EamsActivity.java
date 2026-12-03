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
    private WebView web;
    private TextView status;
    private Button importBtn;
    private Button findBtn;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable importTimeout;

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

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.WHITE);

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(12), dp(8), dp(8), dp(8));
        bar.setBackgroundColor(Color.WHITE);

        TextView title = new TextView(this);
        title.setText("教务课表");
        title.setTextColor(0xFF101828);
        title.setTextSize(18);
        title.setTypeface(null, Typeface.BOLD);
        bar.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));

        findBtn = new Button(this);
        findBtn.setText("找课表");
        findBtn.setAllCaps(false);
        bar.addView(findBtn);

        importBtn = new Button(this);
        importBtn.setText("导入课表");
        importBtn.setAllCaps(false);
        bar.addView(importBtn);

        Button examBtn = new Button(this);
        examBtn.setText("导入考试");
        examBtn.setAllCaps(false);
        bar.addView(examBtn);

        Button close = new Button(this);
        close.setText("关闭");
        close.setAllCaps(false);
        bar.addView(close);

        status = new TextView(this);
        status.setText("登录后可直接点「导入课表」或「导入考试」");
        status.setTextSize(12);
        status.setTextColor(0xFF475467);
        status.setPadding(dp(14), dp(6), dp(14), dp(6));
        status.setBackgroundColor(0xFFF5F7F8);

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
                String host = u == null ? "" : u.getHost();
                if (host != null && (host.equals("chd.edu.cn") || host.endsWith(".chd.edu.cn"))) return false;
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
        root.addView(status);
        root.addView(web, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(root);

        close.setOnClickListener(v -> finish());
        findBtn.setOnClickListener(v -> findTimetable());
        importBtn.setOnClickListener(v -> doImport());
        examBtn.setOnClickListener(v -> doImportExams());
        web.loadUrl("http://bkjw.chd.edu.cn/eams/home.action");
    }

    private void doImportExams() {
        status.setText("正在提取考试安排...");
        if (importTimeout != null) handler.removeCallbacks(importTimeout);
        importTimeout = () -> status.setText("提取超时，请先手动打开「我的考试」页面再点导入考试");
        handler.postDelayed(importTimeout, 15000);
        web.evaluateJavascript(readAsset("eams-exam-extract.js"), null);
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
            web.loadUrl("http://bkjw.chd.edu.cn/eams/courseTableForStd.action");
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
            status.setText("没有读到课表数据，请重新登录后再试");
            return;
        }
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
