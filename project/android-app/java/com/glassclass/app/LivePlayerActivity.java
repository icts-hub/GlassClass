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
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * 课堂直播与录播播放器：
 *  - 同步原生 TronclassClient 的登录态 Cookie 到 WebView CookieManager
 *  - 支持直链视频（HLS .m3u8 / .mp4）原生 HTML5 播放，以及畅课网页直播间与第三方会议跳转
 *  - 启用硬件加速与 WebChromeClient 全屏视频回调
 */
public class LivePlayerActivity extends Activity {
    private WebView web;
    private FrameLayout fullscreenContainer;
    private View customView;
    private WebChromeClient.CustomViewCallback customViewCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        final String url = getIntent().getStringExtra("url");
        final String titleText = getIntent().getStringExtra("title");
        final String baseUrl = getIntent().getStringExtra("baseUrl");
        final String cookieHeader = getIntent().getStringExtra("cookies");

        FrameLayout outer = new FrameLayout(this);
        outer.setBackgroundColor(0xFF0E0E0E);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xFF0E0E0E);

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(12), dp(10), dp(10), dp(10));
        bar.setBackgroundColor(0xFF161616);

        TextView title = new TextView(this);
        title.setText(titleText != null && !titleText.isEmpty() ? titleText : "课堂直播");
        title.setTextColor(Color.WHITE);
        title.setTextSize(15);
        title.setTypeface(null, Typeface.BOLD);
        title.setSingleLine(true);
        bar.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));

        Button extBtn = new Button(this);
        extBtn.setText("浏览器打开");
        extBtn.setAllCaps(false);
        extBtn.setOnClickListener(v -> {
            if (url != null && !url.isEmpty()) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) { }
            }
        });
        bar.addView(extBtn);

        Button close = new Button(this);
        close.setText("关闭");
        close.setAllCaps(false);
        close.setOnClickListener(v -> finish());
        bar.addView(close);

        web = new WebView(this);
        web.setBackgroundColor(0xFF0E0E0E);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setAllowFileAccess(false);

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(web, true);
        if (baseUrl != null && cookieHeader != null && !cookieHeader.isEmpty()) {
            for (String part : cookieHeader.split(";")) {
                String trimmed = part.trim();
                if (!trimmed.isEmpty()) cm.setCookie(baseUrl, trimmed);
            }
            cm.flush();
        }

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                String scheme = u == null ? "" : u.getScheme();
                if ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }
        });

        fullscreenContainer = new FrameLayout(this);
        fullscreenContainer.setBackgroundColor(Color.BLACK);
        fullscreenContainer.setVisibility(View.GONE);

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                if (customView != null) { callback.onCustomViewHidden(); return; }
                customView = view;
                customViewCallback = callback;
                fullscreenContainer.addView(view, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
                fullscreenContainer.setVisibility(View.VISIBLE);
            }

            @Override
            public void onHideCustomView() {
                if (customView == null) return;
                fullscreenContainer.removeView(customView);
                fullscreenContainer.setVisibility(View.GONE);
                customView = null;
                if (customViewCallback != null) {
                    customViewCallback.onCustomViewHidden();
                    customViewCallback = null;
                }
            }
        });

        root.addView(bar);
        root.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        outer.addView(root, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        outer.addView(fullscreenContainer, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(outer);

        if (url != null && (url.contains(".m3u8") || url.contains(".mp4") || url.contains(".flv"))) {
            String safeUrl = url.replace("\"", "&quot;");
            String html = "<!doctype html><html><head><meta name='viewport' content='width=device-width,initial-scale=1'>"
                    + "<style>html,body{margin:0;height:100%;background:#0e0e0e;display:grid;place-items:center}"
                    + "video{width:100%;max-height:100vh;background:#000}</style></head>"
                    + "<body><video controls autoplay playsinline src=\"" + safeUrl + "\"></video></body></html>";
            web.loadDataWithBaseURL(baseUrl != null ? baseUrl : "https://localhost/", html, "text/html", "UTF-8", null);
        } else if (url != null && !url.isEmpty()) {
            web.loadUrl(url);
        }
    }

    private int dp(int v) {
        return (int) (v * getResources().getDisplayMetrics().density + 0.5f);
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.loadUrl("about:blank");
            web.destroy();
        }
        super.onDestroy();
    }
}
