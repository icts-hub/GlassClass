package com.glassclass.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

/**
 * 畅课免登录内嵌活动容器：
 * 用于直达随堂测验、在线考试、投票问卷与作业互评，自动注入当前畅课原生会话 Cookie。
 */
public class TronclassWebActivity extends Activity {
    private static final int REQ_PICK_FILE = 4201;

    private WebView web;
    private ProgressBar progressBar;
    private ValueCallback<Uri[]> fileCallback;
    private String currentUrl = "";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        final String url = getIntent().getStringExtra("url");
        final String title = getIntent().getStringExtra("title");
        final String baseUrl = getIntent().getStringExtra("baseUrl");
        final String cookies = getIntent().getStringExtra("cookies");
        final boolean dark = getIntent().hasExtra("dark")
                ? getIntent().getBooleanExtra("dark", false)
                : UiChrome.isDark(this);
        UiChrome.setupSystemBars(this, dark);
        currentUrl = url == null ? "" : url.trim();

        int bgColor = UiChrome.canvasColor(dark);
        int barColor = UiChrome.surfaceColor(dark);
        int inkColor = UiChrome.inkColor(dark);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(bgColor);

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(8), dp(10), dp(8), dp(10));
        bar.setBackgroundColor(barColor);
        UiChrome.applyTopInset(bar, 8);

        Button backBtn = new Button(this);
        backBtn.setText("← 返回");
        UiChrome.styleTextBtn(backBtn, true, dark);
        backBtn.setOnClickListener(v -> finish());
        bar.addView(backBtn);

        TextView titleView = new TextView(this);
        titleView.setText(title == null || title.isEmpty() ? "畅课活动" : title);
        titleView.setTextColor(inkColor);
        titleView.setTextSize(15);
        titleView.setTypeface(null, Typeface.BOLD);
        titleView.setSingleLine(true);
        titleView.setEllipsize(android.text.TextUtils.TruncateAt.END);
        titleView.setPadding(dp(4), 0, dp(6), 0);
        bar.addView(titleView, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));

        Button refreshBtn = new Button(this);
        refreshBtn.setText("刷新");
        UiChrome.styleTextBtn(refreshBtn, false, dark);
        refreshBtn.setOnClickListener(v -> { if (web != null) web.reload(); });
        bar.addView(refreshBtn);

        Button extBtn = new Button(this);
        extBtn.setText("浏览器");
        UiChrome.styleTextBtn(extBtn, false, dark);
        extBtn.setOnClickListener(v -> {
            String target = (web != null && web.getUrl() != null) ? web.getUrl() : currentUrl;
            if (target != null && !target.isEmpty()) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(target))); } catch (Exception ignored) { }
            }
        });
        bar.addView(extBtn);

        View divider = new View(this);
        divider.setBackgroundColor(UiChrome.hairlineColor(dark));

        progressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setMax(100);
        progressBar.setVisibility(View.VISIBLE);

        web = new WebView(this);
        web.setBackgroundColor(bgColor);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setSupportZoom(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setAllowFileAccess(false);

        syncCookies(baseUrl, cookies);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request == null ? null : request.getUrl();
                String scheme = u == null ? "" : u.getScheme();
                if ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)) {
                    return false;
                }
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                if (progressBar == null) return;
                progressBar.setProgress(newProgress);
                progressBar.setVisibility(newProgress >= 100 ? View.GONE : View.VISIBLE);
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                try {
                    Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("*/*");
                    startActivityForResult(Intent.createChooser(i, "选择文件"), REQ_PICK_FILE);
                    return true;
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
            }
        });

        root.addView(bar);
        root.addView(divider, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1));
        root.addView(progressBar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(2)));
        root.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(root);

        if (!currentUrl.isEmpty()) web.loadUrl(currentUrl);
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

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_PICK_FILE) {
            Uri[] res = (resultCode == RESULT_OK && data != null && data.getData() != null)
                    ? new Uri[]{ data.getData() } : null;
            if (fileCallback != null) {
                fileCallback.onReceiveValue(res);
                fileCallback = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
