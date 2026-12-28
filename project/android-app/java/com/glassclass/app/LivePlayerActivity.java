package com.glassclass.app;

import android.app.Activity;
import android.app.PendingIntent;
import android.app.PictureInPictureParams;
import android.app.RemoteAction;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.Icon;
import android.media.MediaPlayer;
import android.media.PlaybackParams;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Message;
import android.util.Rational;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.MediaController;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.VideoView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 原生级畅课课堂直播与教室直录播播放器：
 * 1. 自动捕获真实直播/录播流（.m3u8 / .mp4）后自动切换至 100% 满宽 16:9 原生硬件解码播放器，
 *    支持快退/快进 15 秒、倍速播放（0.75x–2.0x）、多机位切换（教师 / PPT）与横屏沉浸全屏。
 * 2. 网页模式（未开播或手动切网页互动室）：采用 1:1 真实设备分辨率（setLoadWithOverviewMode(false)），
 *    沿播放器 DOM 祖先链强制展开至 100vw 满宽，彻底消除窄条截断与左侧电脑版空白侧栏。
 */
public class LivePlayerActivity extends Activity {
    private static final String DESKTOP_CHROME_UA =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";
    private static final String ACTION_PIP_CONTROL = "com.glassclass.app.ACTION_LIVE_PIP_CONTROL";
    private static final String EXTRA_PIP_CMD = "cmd";

    private BroadcastReceiver pipControlReceiver;
    private boolean inPipMode = false;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private LinearLayout topBar;
    private FrameLayout stageArea;
    private LinearLayout nativeShell;
    private FrameLayout nativeVideoBox;
    private android.widget.HorizontalScrollView nativeCtrlScroll;
    private ScrollView nativeInfoScroll;
    private Button nativeExitFullBtn;
    private VideoView videoView;
    private MediaController mediaController;
    private MediaPlayer activeMediaPlayer;
    private LinearLayout streamSwitchRow;
    private TextView metaTextView;
    private Button speedBtn;
    private Button playPauseBtn;
    private Button switchModeBarBtn;
    private LinearLayout webStatusBar;
    private TextView webStatusText;
    private Button webRetryBtn;
    private WebView web;
    private ProgressBar loadingBar;
    private FrameLayout fullscreenContainer;
    private View customView;
    private WebChromeClient.CustomViewCallback customViewCallback;

    private String primaryUrl = "";
    private String fallbackWebUrl = "";
    private String titleText = "";
    private String baseUrl = "";
    private String cookieHeader = "";
    private String sessionId = "";
    private String metaHost = "";
    private String metaTime = "";
    private String metaRoom = "";
    private String metaType = "";
    private String metaStartIso = "";
    private boolean webHasActiveVideo = false;
    private Runnable noStreamHintRunnable;

    private final List<String[]> detectedStreams = new ArrayList<>(); // [url, label]
    private final Set<String> detectedUrlSet = new LinkedHashSet<>();
    private int currentStreamIdx = 0;
    private final float[] SPEEDS = {1.0f, 1.25f, 1.5f, 2.0f, 0.75f};
    private int speedIdx = 0;
    private boolean showingNativeVideo = false;
    private boolean userForcedWeb = false;
    private boolean autoSwitchPending = false;
    private boolean isNativeFullscreen = false;

    private class StreamBridge {
        @JavascriptInterface
        public void onStreamFound(String url, String label) {
            registerSniffedStream(url, label);
        }

        @JavascriptInterface
        public void onMetaFound(String host, String time, String room, String type) {
            runOnUiThread(() -> {
                if (host != null && !host.trim().isEmpty()) metaHost = host.trim();
                if (time != null && !time.trim().isEmpty()) metaTime = time.trim();
                if (room != null && !room.trim().isEmpty()) metaRoom = room.trim();
                if (type != null && !type.trim().isEmpty()) metaType = type.trim();
                refreshMetaText();
                updateWebStatusText();
            });
        }

        @JavascriptInterface
        public void onPageState(boolean hasVideo, boolean playing) {
            runOnUiThread(() -> {
                webHasActiveVideo = hasVideo || playing;
                if (webHasActiveVideo && !showingNativeVideo) {
                    updateWebStatusText();
                }
            });
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        UiChrome.setupSystemBars(this, true);

        primaryUrl = safeStr(getIntent().getStringExtra("url"));
        fallbackWebUrl = safeStr(getIntent().getStringExtra("fallbackWebUrl"));
        titleText = safeStr(getIntent().getStringExtra("title"));
        baseUrl = safeStr(getIntent().getStringExtra("baseUrl"));
        cookieHeader = safeStr(getIntent().getStringExtra("cookies"));
        sessionId = safeStr(getIntent().getStringExtra("sessionId"));
        parseExtraJson(safeStr(getIntent().getStringExtra("extraJson")));

        FrameLayout outer = new FrameLayout(this);
        outer.setBackgroundColor(0xFF000000);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xFF000000);

        topBar = new LinearLayout(this);
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setPadding(dp(8), dp(10), dp(8), dp(10));
        topBar.setBackgroundColor(0xFF1C1C1E);
        UiChrome.applyTopInset(topBar, 6);

        Button backBtn = makeBarBtn("← 返回");
        backBtn.setTextColor(0xFF2997FF);
        backBtn.setOnClickListener(v -> finish());
        topBar.addView(backBtn);

        TextView title = new TextView(this);
        title.setText(titleText.isEmpty() ? "课堂直播" : titleText);
        title.setTextColor(0xFFF5F5F7);
        title.setTextSize(15);
        title.setTypeface(null, Typeface.BOLD);
        title.setSingleLine(true);
        title.setEllipsize(android.text.TextUtils.TruncateAt.END);
        title.setPadding(dp(4), 0, dp(6), 0);
        topBar.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));

        switchModeBarBtn = makeBarBtn("网页版");
        switchModeBarBtn.setTextColor(0xFF6EE7B7);
        switchModeBarBtn.setVisibility(View.GONE);
        switchModeBarBtn.setOnClickListener(v -> {
            if (showingNativeVideo) {
                userForcedWeb = true;
                String target = !fallbackWebUrl.isEmpty() ? fallbackWebUrl : primaryUrl;
                openInWebView(target);
            } else if (!detectedStreams.isEmpty()) {
                userForcedWeb = false;
                openNativeVideo(currentStreamIdx);
            }
        });
        topBar.addView(switchModeBarBtn);

        Button pipBtn = makeBarBtn("小窗");
        pipBtn.setTextColor(0xFF93C5FD);
        if (Build.VERSION.SDK_INT < 26) pipBtn.setVisibility(View.GONE);
        pipBtn.setOnClickListener(v -> enterPipMode());
        topBar.addView(pipBtn);

        Button reloadBtn = makeBarBtn("刷新");
        reloadBtn.setOnClickListener(v -> {
            if (showingNativeVideo && !detectedStreams.isEmpty()) {
                openNativeVideo(currentStreamIdx);
            } else if (web != null) {
                web.reload();
            }
        });
        topBar.addView(reloadBtn);

        Button extBtn = makeBarBtn("外链");
        extBtn.setOnClickListener(v -> {
            String target = !fallbackWebUrl.isEmpty() ? fallbackWebUrl : primaryUrl;
            if (!target.isEmpty()) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(target))); } catch (Exception ignored) { }
            }
        });
        topBar.addView(extBtn);

        stageArea = new FrameLayout(this);
        stageArea.setBackgroundColor(0xFF0A0B0E);

        loadingBar = new ProgressBar(this);
        stageArea.addView(loadingBar, new FrameLayout.LayoutParams(dp(36), dp(36), Gravity.CENTER));

        fullscreenContainer = new FrameLayout(this);
        fullscreenContainer.setBackgroundColor(Color.BLACK);
        fullscreenContainer.setVisibility(View.GONE);

        root.addView(topBar);
        root.addView(stageArea, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));

        webStatusBar = new LinearLayout(this);
        webStatusBar.setOrientation(LinearLayout.HORIZONTAL);
        webStatusBar.setGravity(Gravity.CENTER_VERTICAL);
        webStatusBar.setBackgroundColor(0xFF1C1C1E);
        webStatusBar.setPadding(dp(14), dp(8), dp(12), dp(8));
        UiChrome.applyBottomInset(webStatusBar, 8);
        webStatusBar.setVisibility(View.GONE);

        webStatusText = new TextView(this);
        webStatusText.setTextColor(0xFFD1D5DB);
        webStatusText.setTextSize(12.5f);
        webStatusText.setMaxLines(2);
        webStatusText.setLineSpacing(dp(2), 1f);
        webStatusBar.addView(webStatusText, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));

        webRetryBtn = makePillBtn("重排版");
        webRetryBtn.setTextSize(12f);
        LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rlp.leftMargin = dp(8);
        webRetryBtn.setOnClickListener(v -> {
            if (!detectedStreams.isEmpty()) {
                userForcedWeb = false;
                openNativeVideo(currentStreamIdx);
            } else if (web != null) {
                injectStreamSniffer(web);
                injectCinemaReflow(web);
                if (webStatusText != null) webStatusText.setText("已重新适配满宽并扫描视频流…");
                scheduleNoStreamHint();
            }
        });
        webStatusBar.addView(webRetryBtn, rlp);
        root.addView(webStatusBar, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        outer.addView(root, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        outer.addView(fullscreenContainer, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(outer);

        syncCookiesToHost(baseUrl);
        syncCookiesToHost(primaryUrl);
        syncCookiesToHost(fallbackWebUrl);

        if (isDirectNativeStream(primaryUrl)) {
            addStreamItem(primaryUrl, "主画面");
            openNativeVideo(0);
        } else {
            openInWebView(!primaryUrl.isEmpty() ? primaryUrl : fallbackWebUrl);
        }
    }

    private void parseExtraJson(String raw) {
        if (raw == null || raw.isEmpty()) return;
        try {
            JSONObject o = new JSONObject(raw);
            JSONObject meta = o.optJSONObject("meta");
            if (meta != null) {
                metaHost = meta.optString("host", "");
                metaTime = meta.optString("time", "");
                metaRoom = meta.optString("room", "");
                metaStartIso = meta.optString("startIso", "");
            }
            JSONArray arr = o.optJSONArray("streams");
            if (arr != null) {
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject s = arr.optJSONObject(i);
                    if (s == null) continue;
                    String u = s.optString("url", "");
                    String lb = s.optString("label", "");
                    if (isDirectNativeStream(u)) addStreamItem(u, lb.isEmpty() ? ("机位 " + (i + 1)) : lb);
                }
            }
        } catch (Throwable ignored) { }
    }

    private boolean isDirectNativeStream(String u) {
        if (u == null || u.isEmpty()) return false;
        String low = u.toLowerCase();
        boolean isHttp = low.startsWith("http://") || low.startsWith("https://");
        if (!isHttp) return false;
        boolean hasMedia = low.contains(".m3u8") || low.contains(".mp4")
                || low.contains("format=m3u8") || low.contains("format=hls");
        if (!hasMedia) return false;
        return !low.contains(".ts")
                && !low.contains(".m4s")
                && !low.contains(".vtt")
                && !low.contains(".jpg")
                && !low.contains(".png")
                && !low.contains("/thumb");
    }

    private String detectFutureScheduleDate() {
        String[] sources = {metaStartIso, metaTime, titleText};
        Pattern p = Pattern.compile("(20\\d{2})[-/](\\d{1,2})[-/](\\d{1,2})");
        Calendar today = Calendar.getInstance();
        int ty = today.get(Calendar.YEAR), tm = today.get(Calendar.MONTH) + 1, td = today.get(Calendar.DAY_OF_MONTH);
        int todayCode = ty * 10000 + tm * 100 + td;
        for (String src : sources) {
            if (src == null || src.isEmpty()) continue;
            Matcher m = p.matcher(src);
            if (m.find()) {
                try {
                    int y = Integer.parseInt(m.group(1));
                    int mo = Integer.parseInt(m.group(2));
                    int d = Integer.parseInt(m.group(3));
                    if (y * 10000 + mo * 100 + d > todayCode) {
                        return String.format("%04d-%02d-%02d", y, mo, d);
                    }
                } catch (Throwable ignored) { }
            }
        }
        return "";
    }

    private void updateWebStatusText() {
        if (webStatusBar == null || webStatusText == null) return;
        if (showingNativeVideo) {
            webStatusBar.setVisibility(View.GONE);
            return;
        }
        webStatusBar.setVisibility(View.VISIBLE);
        if (!detectedStreams.isEmpty()) {
            webStatusText.setText("已捕获 " + detectedStreams.size() + " 路高清视频流 · 点右侧切换原生全屏播放");
            if (webRetryBtn != null) {
                webRetryBtn.setText("原生播放");
                UiChrome.stylePill(webRetryBtn, true, true);
            }
            return;
        }
        if (webRetryBtn != null) {
            webRetryBtn.setText("重排版");
            UiChrome.stylePill(webRetryBtn, false, true);
        }
        String futureDate = detectFutureScheduleDate();
        if (!futureDate.isEmpty() && !webHasActiveVideo) {
            webStatusText.setText("场次排期为 " + futureDate + "（尚未开播）· 开播后将自动捕获高清视频流");
        } else if (webHasActiveVideo) {
            webStatusText.setText("网页视频已就绪 · 可点击画面播放或点右上角「外链」");
        } else {
            webStatusText.setText("正在适配手机满宽画幅并检测高清视频流…");
        }
    }

    private void scheduleNoStreamHint() {
        if (noStreamHintRunnable != null) mainHandler.removeCallbacks(noStreamHintRunnable);
        noStreamHintRunnable = () -> {
            if (isFinishing() || showingNativeVideo || !detectedStreams.isEmpty()) return;
            if (webStatusText == null) return;
            String futureDate = detectFutureScheduleDate();
            if (!futureDate.isEmpty() && !webHasActiveVideo) {
                webStatusText.setText("场次排期为 " + futureDate + "（尚未开播），当前暂无视频流");
            } else if (!webHasActiveVideo) {
                webStatusText.setText("暂未检测到直连视频流（若尚未开播请到点重试，或点右上角「外链」）");
            }
        };
        mainHandler.postDelayed(noStreamHintRunnable, 5200);
    }

    private synchronized void addStreamItem(String url, String label) {
        if (!isDirectNativeStream(url) || detectedUrlSet.contains(url)) return;
        detectedUrlSet.add(url);
        String name = (label == null || label.trim().isEmpty())
                ? (detectedStreams.isEmpty() ? "教师 / 主画面" : ("机位 " + (detectedStreams.size() + 1)))
                : label.trim();
        detectedStreams.add(new String[]{url, name});
    }

    private void registerSniffedStream(final String url, final String label) {
        if (!isDirectNativeStream(url)) return;
        addStreamItem(url, label);
        runOnUiThread(() -> {
            if (showingNativeVideo) {
                rebuildStreamButtons();
                return;
            }
            updateModeBarBtn();
            updateWebStatusText();
            // 自动切入 16:9 满宽原生硬件播放器（稍等 450ms 以便同时收集第二机位流和页面元信息）
            if (!userForcedWeb && !autoSwitchPending) {
                autoSwitchPending = true;
                mainHandler.postDelayed(() -> {
                    autoSwitchPending = false;
                    if (!isFinishing() && !userForcedWeb && !showingNativeVideo && !detectedStreams.isEmpty()) {
                        openNativeVideo(0);
                    }
                }, 450);
            }
        });
    }

    private void updateModeBarBtn() {
        if (switchModeBarBtn == null) return;
        if (showingNativeVideo) {
            if (!fallbackWebUrl.isEmpty() || !primaryUrl.isEmpty()) {
                switchModeBarBtn.setText("网页版");
                switchModeBarBtn.setTextColor(0xFF93C5FD);
                switchModeBarBtn.setVisibility(View.VISIBLE);
            } else {
                switchModeBarBtn.setVisibility(View.GONE);
            }
        } else {
            if (!detectedStreams.isEmpty()) {
                switchModeBarBtn.setText("● 原生高清");
                switchModeBarBtn.setTextColor(0xFF6EE7B7);
                switchModeBarBtn.setVisibility(View.VISIBLE);
            } else {
                switchModeBarBtn.setVisibility(View.GONE);
            }
        }
    }

    private void ensureNativeShell() {
        if (nativeShell != null) return;
        nativeShell = new LinearLayout(this);
        nativeShell.setOrientation(LinearLayout.VERTICAL);
        nativeShell.setBackgroundColor(0xFF0A0B0E);

        // 16:9 精准满宽视频画布（始终持有 VideoView，全屏时原位展开避免 SurfaceView 重建中断）
        nativeVideoBox = new FrameLayout(this);
        nativeVideoBox.setBackgroundColor(Color.BLACK);
        nativeShell.addView(nativeVideoBox, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, calc169Height()));

        nativeExitFullBtn = makePillBtn("退出全屏");
        nativeExitFullBtn.setBackgroundColor(0xAA111827);
        nativeExitFullBtn.setVisibility(View.GONE);
        FrameLayout.LayoutParams exitLp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.END);
        exitLp.topMargin = dp(14);
        exitLp.rightMargin = dp(18);
        nativeExitFullBtn.setOnClickListener(v -> toggleNativeFullscreen());
        nativeVideoBox.addView(nativeExitFullBtn, exitLp);

        // 原生控制栏：播放/暂停 · -15s · +15s · 倍速 · 横屏全屏
        nativeCtrlScroll = new android.widget.HorizontalScrollView(this);
        nativeCtrlScroll.setHorizontalScrollBarEnabled(false);
        nativeCtrlScroll.setBackgroundColor(0xFF14161D);

        LinearLayout ctrlRow = new LinearLayout(this);
        ctrlRow.setOrientation(LinearLayout.HORIZONTAL);
        ctrlRow.setGravity(Gravity.CENTER_VERTICAL);
        ctrlRow.setPadding(dp(12), dp(10), dp(12), dp(10));

        playPauseBtn = makePillBtn("暂停");
        playPauseBtn.setOnClickListener(v -> {
            if (videoView == null) return;
            if (videoView.isPlaying()) {
                videoView.pause();
                playPauseBtn.setText("播放");
            } else {
                videoView.start();
                playPauseBtn.setText("暂停");
            }
        });
        ctrlRow.addView(playPauseBtn);

        Button back15 = makePillBtn("-15s");
        addWithGap(ctrlRow, back15);
        back15.setOnClickListener(v -> seekRelative(-15000));

        Button fwd15 = makePillBtn("+15s");
        addWithGap(ctrlRow, fwd15);
        fwd15.setOnClickListener(v -> seekRelative(15000));

        speedBtn = makePillBtn("1.0x");
        addWithGap(ctrlRow, speedBtn);
        speedBtn.setOnClickListener(v -> {
            speedIdx = (speedIdx + 1) % SPEEDS.length;
            applyPlaybackSpeed();
        });

        Button fullBtn = makePillBtn("横屏全屏");
        UiChrome.stylePill(fullBtn, true, true);
        addWithGap(ctrlRow, fullBtn);
        fullBtn.setOnClickListener(v -> toggleNativeFullscreen());

        nativeCtrlScroll.addView(ctrlRow);
        nativeShell.addView(nativeCtrlScroll);

        // 多机位切换行
        streamSwitchRow = new LinearLayout(this);
        streamSwitchRow.setOrientation(LinearLayout.HORIZONTAL);
        streamSwitchRow.setPadding(dp(12), dp(10), dp(12), dp(4));
        streamSwitchRow.setVisibility(View.GONE);
        nativeShell.addView(streamSwitchRow);

        // 课堂详情区（干净无干扰）
        nativeInfoScroll = new ScrollView(this);
        LinearLayout infoBox = new LinearLayout(this);
        infoBox.setOrientation(LinearLayout.VERTICAL);
        infoBox.setPadding(dp(16), dp(14), dp(16), dp(24));

        TextView tView = new TextView(this);
        tView.setText(titleText.isEmpty() ? "课堂直播与录播" : titleText);
        tView.setTextColor(0xFFF5F5F7);
        tView.setTextSize(17);
        tView.setTypeface(null, Typeface.BOLD);
        infoBox.addView(tView);

        metaTextView = new TextView(this);
        metaTextView.setTextColor(0xFF9CA3AF);
        metaTextView.setTextSize(13.5f);
        metaTextView.setLineSpacing(dp(5), 1f);
        metaTextView.setPadding(0, dp(10), 0, 0);
        infoBox.addView(metaTextView);
        refreshMetaText();

        nativeInfoScroll.addView(infoBox);
        nativeShell.addView(nativeInfoScroll, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        stageArea.addView(nativeShell, 0, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    private int calc169Height() {
        int screenW = Math.min(getResources().getDisplayMetrics().widthPixels,
                getResources().getDisplayMetrics().heightPixels);
        return Math.max(dp(210), Math.round(screenW * 9f / 16f));
    }

    private void addWithGap(LinearLayout row, View v) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.leftMargin = dp(8);
        row.addView(v, lp);
    }

    private void refreshMetaText() {
        if (metaTextView == null) return;
        StringBuilder sb = new StringBuilder();
        if (!metaHost.isEmpty()) sb.append("主讲人：").append(metaHost).append("\n");
        if (!metaTime.isEmpty()) sb.append("活动时间：").append(metaTime).append("\n");
        if (!metaRoom.isEmpty()) sb.append("地点：").append(metaRoom).append("\n");
        if (!metaType.isEmpty()) sb.append("类型：").append(metaType).append("\n");
        sb.append("点击画面可呼出进度条 · 支持倍速与横屏全屏");
        metaTextView.setText(sb.toString());
    }

    private void seekRelative(int deltaMs) {
        if (videoView == null) return;
        try {
            int pos = videoView.getCurrentPosition();
            int dur = videoView.getDuration();
            int next = Math.max(0, pos + deltaMs);
            if (dur > 0) next = Math.min(dur - 500, next);
            videoView.seekTo(next);
        } catch (Throwable ignored) { }
    }

    private void rebuildStreamButtons() {
        if (streamSwitchRow == null) return;
        streamSwitchRow.removeAllViews();
        if (detectedStreams.size() <= 1) {
            streamSwitchRow.setVisibility(View.GONE);
            return;
        }
        streamSwitchRow.setVisibility(View.VISIBLE);
        for (int i = 0; i < detectedStreams.size(); i++) {
            final int idx = i;
            Button b = makePillBtn(detectedStreams.get(i)[1]);
            if (i == currentStreamIdx) {
                UiChrome.stylePill(b, true, true);
            }
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            if (i > 0) lp.leftMargin = dp(8);
            b.setOnClickListener(v -> openNativeVideo(idx));
            streamSwitchRow.addView(b, lp);
        }
    }

    private void openNativeVideo(final int index) {
        if (detectedStreams.isEmpty()) {
            openInWebView(!fallbackWebUrl.isEmpty() ? fallbackWebUrl : primaryUrl);
            return;
        }
        currentStreamIdx = Math.max(0, Math.min(detectedStreams.size() - 1, index));
        final String streamUrl = detectedStreams.get(currentStreamIdx)[0];

        showingNativeVideo = true;
        updateModeBarBtn();
        updateWebStatusText();
        if (noStreamHintRunnable != null) mainHandler.removeCallbacks(noStreamHintRunnable);
        if (web != null) {
            try {
                // 停止网页内嵌播放器音轨，避免双声道重叠
                web.evaluateJavascript("document.querySelectorAll('video,audio').forEach(function(m){try{m.pause();m.muted=true;}catch(e){}})", null);
            } catch (Throwable ignored) { }
            web.onPause();
            web.setVisibility(View.GONE);
        }
        ensureNativeShell();
        nativeShell.setVisibility(View.VISIBLE);
        rebuildStreamButtons();

        if (videoView != null) {
            try { videoView.stopPlayback(); } catch (Throwable ignored) { }
            nativeVideoBox.removeView(videoView);
            videoView = null;
            activeMediaPlayer = null;
        }
        loadingBar.setVisibility(View.VISIBLE);

        videoView = new VideoView(this);
        nativeVideoBox.addView(videoView, 0, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT, Gravity.CENTER));
        if (nativeExitFullBtn != null) nativeExitFullBtn.bringToFront();

        mediaController = new MediaController(this);
        mediaController.setAnchorView(nativeVideoBox);
        videoView.setMediaController(mediaController);

        videoView.setOnPreparedListener(mp -> {
            activeMediaPlayer = mp;
            loadingBar.setVisibility(View.GONE);
            applyPlaybackSpeed();
            if (playPauseBtn != null) playPauseBtn.setText("暂停");
            try { mp.start(); } catch (Throwable ignored) { }
        });

        videoView.setOnErrorListener((mp, what, extra) -> {
            loadingBar.setVisibility(View.GONE);
            userForcedWeb = true;
            if (!fallbackWebUrl.isEmpty()) openInWebView(fallbackWebUrl);
            return true;
        });

        try {
            videoView.setVideoURI(Uri.parse(streamUrl), buildAuthHeaders());
            videoView.requestFocus();
            videoView.start();
        } catch (Throwable t) {
            userForcedWeb = true;
            if (!fallbackWebUrl.isEmpty()) openInWebView(fallbackWebUrl);
        }
    }

    private void applyPlaybackSpeed() {
        float sp = SPEEDS[speedIdx];
        if (speedBtn != null) speedBtn.setText(sp + "x");
        if (activeMediaPlayer != null && Build.VERSION.SDK_INT >= 23) {
            try {
                PlaybackParams params = activeMediaPlayer.getPlaybackParams();
                params.setSpeed(sp);
                activeMediaPlayer.setPlaybackParams(params);
            } catch (Throwable ignored) { }
        }
    }

    private void toggleNativeFullscreen() {
        if (videoView == null || nativeVideoBox == null) return;
        isNativeFullscreen = !isNativeFullscreen;
        if (isNativeFullscreen) {
            if (topBar != null) topBar.setVisibility(View.GONE);
            if (nativeCtrlScroll != null) nativeCtrlScroll.setVisibility(View.GONE);
            if (streamSwitchRow != null) streamSwitchRow.setVisibility(View.GONE);
            if (nativeInfoScroll != null) nativeInfoScroll.setVisibility(View.GONE);
            nativeVideoBox.setLayoutParams(new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            if (nativeExitFullBtn != null) {
                nativeExitFullBtn.setVisibility(View.VISIBLE);
                nativeExitFullBtn.bringToFront();
            }
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
            setImmersiveFullscreen(true);
        } else {
            if (topBar != null) topBar.setVisibility(View.VISIBLE);
            if (nativeCtrlScroll != null) nativeCtrlScroll.setVisibility(View.VISIBLE);
            if (streamSwitchRow != null && detectedStreams.size() > 1) streamSwitchRow.setVisibility(View.VISIBLE);
            if (nativeInfoScroll != null) nativeInfoScroll.setVisibility(View.VISIBLE);
            nativeVideoBox.setLayoutParams(new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, calc169Height()));
            if (nativeExitFullBtn != null) nativeExitFullBtn.setVisibility(View.GONE);
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
            setImmersiveFullscreen(false);
        }
    }

    private void ensureWebView() {
        if (web != null) return;
        web = new WebView(this);
        web.setBackgroundColor(0xFF0A0B0E);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        // 严格 1:1 设备 CSS 分辨率，禁用桌面概览缩放，彻底消除窄条问题
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(false);
        s.setSupportZoom(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setSupportMultipleWindows(true);
        s.setAllowFileAccess(false);
        s.setUserAgentString(DESKTOP_CHROME_UA);

        web.addJavascriptInterface(new StreamBridge(), "GlassLiveBridge");

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(web, true);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                try {
                    if (req != null && req.getUrl() != null) {
                        String u = req.getUrl().toString();
                        if (isDirectNativeStream(u)) {
                            String low = u.toLowerCase();
                            String lb = (low.contains("screen") || low.contains("ppt") || low.contains("vga")) ? "PPT 画面" : "教师 / 主画面";
                            registerSniffedStream(u, lb);
                        }
                    }
                } catch (Throwable ignored) { }
                return super.shouldInterceptRequest(view, req);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                String scheme = u == null ? "" : u.getScheme();
                if ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                injectStreamSniffer(view);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                loadingBar.setVisibility(View.GONE);
                injectStreamSniffer(view);
                injectCinemaReflow(view);
                updateWebStatusText();
                scheduleNoStreamHint();
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
                WebView.HitTestResult hr = view.getHitTestResult();
                if (hr != null && hr.getExtra() != null && hr.getExtra().startsWith("http")) {
                    view.loadUrl(hr.getExtra(), buildAuthHeaders());
                    return false;
                }
                WebView tmp = new WebView(LivePlayerActivity.this);
                tmp.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                        if (req != null && req.getUrl() != null) {
                            String target = req.getUrl().toString();
                            if (target.startsWith("http")) web.loadUrl(target, buildAuthHeaders());
                            else {
                                try { startActivity(new Intent(Intent.ACTION_VIEW, req.getUrl())); } catch (Exception ignored) { }
                            }
                        }
                        v.destroy();
                        return true;
                    }
                });
                WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
                transport.setWebView(tmp);
                resultMsg.sendToTarget();
                return true;
            }

            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    try { request.grant(request.getResources()); } catch (Throwable ignored) { }
                });
            }

            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                if (customView != null) { callback.onCustomViewHidden(); return; }
                customView = view;
                customViewCallback = callback;
                fullscreenContainer.removeAllViews();
                fullscreenContainer.addView(view, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
                fullscreenContainer.setVisibility(View.VISIBLE);
                setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                setImmersiveFullscreen(true);
            }

            @Override
            public void onHideCustomView() {
                exitCustomFullscreen();
            }
        });

        stageArea.addView(web, 0, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    /**
     * 早期注入 fetch / XMLHttpRequest 响应监听器：
     * 在 Angular 拉取直播/录播元数据时即时捕获 .m3u8 / .mp4 真实流地址，无需等待页面内点播。
     */
    private void injectStreamSniffer(WebView view) {
        String js = "(function(){"
                + "if(window.__GC_LIVE_SNIFF__)return;window.__GC_LIVE_SNIFF__=1;"
                + "function scan(txt){"
                + "  if(!txt||typeof txt!=='string'||txt.length>524288)return;"
                + "  var norm=txt.replace(/\\\\\\//g,'/');"
                + "  var re=/https?:\\/\\/[^\"'\\\\\\s<>)]+(?:\\.(?:m3u8|mp4)(?:\\?[^\"'\\\\\\s<>)]*)?|[?&](?:format|type)=(?:hls|m3u8|mp4)[^\"'\\\\\\s<>)]*)/ig;"
                + "  var m;var seen={};"
                + "  while((m=re.exec(norm))!==null){"
                + "    var u=m[0].replace(/[,;]+$/,'');"
                + "    if(seen[u]||/\\.(ts|m4s|vtt|jpg|jpeg|png|webp)(\\?|$)/i.test(u))continue;"
                + "    seen[u]=1;"
                + "    var low=u.toLowerCase();"
                + "    var lb=(low.indexOf('screen')>-1||low.indexOf('ppt')>-1||low.indexOf('vga')>-1)?'PPT 画面':((low.indexOf('teacher')>-1||low.indexOf('cam')>-1)?'教师画面':'课堂高清流');"
                + "    if(window.GlassLiveBridge){try{window.GlassLiveBridge.onStreamFound(u,lb);}catch(e){}}"
                + "  }"
                + "}"
                + "if(window.fetch){"
                + "  var origFetch=window.fetch;"
                + "  window.fetch=function(){"
                + "    return origFetch.apply(this,arguments).then(function(resp){"
                + "      try{"
                + "        if(resp&&resp.url)scan(resp.url);"
                + "        var ct=(resp&&resp.headers&&resp.headers.get('content-type'))||'';"
                + "        if(!ct||/json|text|mpegurl|javascript/i.test(ct)){"
                + "          resp.clone().text().then(scan).catch(function(){});"
                + "        }"
                + "      }catch(e){}"
                + "      return resp;"
                + "    });"
                + "  };"
                + "}"
                + "if(window.XMLHttpRequest){"
                + "  var oOpen=XMLHttpRequest.prototype.open;"
                + "  var oSend=XMLHttpRequest.prototype.send;"
                + "  XMLHttpRequest.prototype.open=function(m,u){this.__gcUrl=String(u||'');return oOpen.apply(this,arguments);};"
                + "  XMLHttpRequest.prototype.send=function(){"
                + "    var self=this;"
                + "    self.addEventListener('load',function(){"
                + "      try{"
                + "        if(self.__gcUrl)scan(self.__gcUrl);"
                + "        if(!self.responseType||self.responseType==='text'){scan(self.responseText||'');}"
                + "      }catch(e){}"
                + "    });"
                + "    return oSend.apply(this,arguments);"
                + "  };"
                + "}"
                + "})();";
        try { view.evaluateJavascript(js, null); } catch (Throwable ignored) { }
    }

    /**
     * 沿播放器、黑框占位与中文元信息（主讲人/活动时间/地点）完整祖先链（最多 60 层）展开至 100vw 满宽，
     * 彻底消除 calc(100% - 260px) 导致的 130px 窄条截断与竖向黑柱，并清除桌面侧栏与右下角 AI 机器人浮球。
     */
    private void injectCinemaReflow(WebView view) {
        String js = "(function(){"
                + "var vp=document.querySelector('meta[name=viewport]');"
                + "if(!vp){vp=document.createElement('meta');vp.name='viewport';if(document.head)document.head.appendChild(vp);}"
                + "if(vp)vp.content='width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no';"
                + "var st=document.getElementById('gc-live-cinema');"
                + "if(!st && document.head){st=document.createElement('style');st.id='gc-live-cinema';document.head.appendChild(st);}"
                + "if(st){st.textContent='html,body{margin:0!important;padding:0!important;width:100vw!important;min-width:0!important;max-width:100vw!important;overflow-x:hidden!important;background:#0e1015!important;box-sizing:border-box!important}"
                + ".fullscreen-left,.full-screen-left,.activity-sidebar,.left-sidebar,.left-panel,.sidebar-container,.course-sidebar,.mobile-tip,.browser-tip,.browser-warning,.unsupported-browser,.not-support-tip,[class*=ai-assistant],[class*=chatbot],[class*=robot-float],[class*=ai-robot],[class*=float-robot],[id*=ai-chat],[id*=robot]{display:none!important;width:0!important;visibility:hidden!important;pointer-events:none!important}"
                + ".fullscreen-right,.full-screen-right,.activity-right,.full-screen-mode-main,.full-screen-mode-content,.learning-activity-content,.activity-content,.activity-body,.live-activity-body,.classroom-live,.live-detail,.live-container{width:100%!important;max-width:100vw!important;min-width:0!important;margin-left:0!important;margin-right:0!important;left:0!important;right:0!important;flex:none!important;box-sizing:border-box!important}"
                + "video{width:100%!important;max-width:100vw!important;height:auto!important;min-height:205px!important;max-height:60vw!important;aspect-ratio:16/9!important;object-fit:contain!important;background:#000!important}';}"
                + "function isDarkBg(bg){"
                + "  var m=String(bg||'').match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);"
                + "  if(!m)return false;"
                + "  var a=m[4]===undefined?1:parseFloat(m[4]);"
                + "  return a>0.7 && (+m[1])<34 && (+m[2])<34 && (+m[3])<34;"
                + "}"
                + "function hideEl(el){"
                + "  el.style.setProperty('display','none','important');"
                + "  el.style.setProperty('visibility','hidden','important');"
                + "  el.style.setProperty('width','0','important');"
                + "  el.style.setProperty('pointer-events','none','important');"
                + "}"
                + "function expandChain(anchor){"
                + "  var vw=window.innerWidth||390;"
                + "  var cur=anchor,guard=0;"
                + "  while(cur && cur!==document.documentElement && guard++<60){"
                + "    cur.setAttribute('data-gc-keep','1');"
                + "    if(cur!==document.body){"
                + "      var r=cur.getBoundingClientRect();"
                + "      var cs=getComputedStyle(cur);"
                + "      var isTinyRow=(r.height>0 && r.height<68 && /主讲人|活动时间|地点|活动类型|Host|Time|Location/.test(cur.innerText||''));"
                + "      if(!isTinyRow){"
                + "        cur.style.setProperty('width','100%','important');"
                + "        cur.style.setProperty('max-width','100vw','important');"
                + "        cur.style.setProperty('min-width','0','important');"
                + "        cur.style.setProperty('margin-left','0','important');"
                + "        cur.style.setProperty('margin-right','0','important');"
                + "        cur.style.setProperty('left','0','important');"
                + "        cur.style.setProperty('right','0','important');"
                + "        cur.style.setProperty('float','none','important');"
                + "        cur.style.setProperty('flex','none','important');"
                + "        cur.style.setProperty('flex-basis','auto','important');"
                + "        cur.style.setProperty('grid-column','1 / -1','important');"
                + "        cur.style.setProperty('transform','none','important');"
                + "        cur.style.setProperty('box-sizing','border-box','important');"
                + "        var pl=parseFloat(cs.paddingLeft)||0,pr=parseFloat(cs.paddingRight)||0;"
                + "        if(pl>20||pr>20){cur.style.setProperty('padding-left','0','important');cur.style.setProperty('padding-right','0','important');}"
                + "        if((cs.display==='grid'||cs.display==='flex'||cs.display==='inline-flex'||cs.display==='table'||cs.display==='table-row'||cs.display==='table-cell') && r.height>78){"
                + "          if(!/control|bar|toolbar|btn|progress/i.test(String(cur.className||''))){"
                + "            cur.style.setProperty('display','block','important');"
                + "            cur.style.setProperty('grid-template-columns','1fr','important');"
                + "          }"
                + "        }"
                + "      }"
                + "      var parent=cur.parentElement;"
                + "      if(parent && parent!==document.body){"
                + "        var sibs=parent.children;"
                + "        for(var s=0;s<sibs.length;s++){"
                + "          var sb=sibs[s];"
                + "          if(sb===cur||sb.getAttribute('data-gc-keep')==='1'||sb.querySelector('[data-gc-keep=\"1\"],video,iframe'))continue;"
                + "          var sr=sb.getBoundingClientRect();"
                + "          var stxt=(sb.innerText||'').trim();"
                + "          if(sb.tagName==='ASIDE'||sb.tagName==='NAV'||(sr.height>200 && sr.width>40 && sr.width<360 && (sr.left<=24 || sr.right>=vw-24))||/Back to content|返回课程|返回目录|课程目录/.test(stxt)){"
                + "            hideEl(sb);"
                + "          }"
                + "        }"
                + "      }"
                + "    }"
                + "    cur=cur.parentElement;"
                + "  }"
                + "}"
                + "function cleanDom(){"
                + "  var vw=window.innerWidth||390,vh=window.innerHeight||800;"
                + "  var h169=Math.max(205,Math.round(vw*9/16));"
                + "  var els=document.querySelectorAll('div,aside,nav,section');"
                + "  for(var i=0;i<els.length;i++){"
                + "    var el=els[i];"
                + "    if(el.querySelector('video,iframe,.video-js,.prism-player'))continue;"
                + "    var t=(el.innerText||'').trim();"
                + "    if(!t||t.length>380)continue;"
                + "    var r=el.getBoundingClientRect();"
                + "    if(r.height>0 && r.height<150 && (t.indexOf('Please use computer browser')>-1||t.indexOf('请使用电脑浏览器')>-1)){hideEl(el);continue;}"
                + "    if(r.left<=24 && r.width>80 && r.width<350 && r.height>220 && (t.indexOf('Back to content')>-1||t.indexOf('返回课程')>-1||t.indexOf('返回目录')>-1)){hideEl(el);}"
                + "  }"
                + "  var allFix=document.querySelectorAll('div,button,a,span,img,section,aside,figure,iframe');"
                + "  for(var k=0;k<allFix.length;k++){"
                + "    var fx=allFix[k];if(fx.querySelector && fx.querySelector('video'))continue;"
                + "    var metaStr=String(fx.className||'')+' '+String(fx.id||'')+' '+String(fx.getAttribute('alt')||'')+' '+String(fx.getAttribute('title')||'');"
                + "    if(/robot|ai-?assist|chatbot|xiaochang|smart-?qa|float-?ai/i.test(metaStr)){hideEl(fx);continue;}"
                + "    var fcs=getComputedStyle(fx);"
                + "    if(fcs.position==='fixed'){"
                + "      var fr=fx.getBoundingClientRect();"
                + "      if(fr.width>=16 && fr.width<=170 && fr.height>=16 && fr.height<=170 && fr.bottom>=(vh-260) && fr.right>=(vw-160)){hideEl(fx);}"
                + "    }"
                + "  }"
                + "  var anchors=[];"
                + "  var mediaNodes=document.querySelectorAll('video,iframe,canvas,.video-js,.prism-player,.dplayer,.xgplayer,.player-container,[class*=live-player],[class*=video-box],[class*=live-video]');"
                + "  for(var m=0;m<mediaNodes.length;m++){"
                + "    var mn=mediaNodes[m];anchors.push(mn);"
                + "    mn.style.setProperty('width','100%','important');"
                + "    mn.style.setProperty('max-width','100vw','important');"
                + "    mn.style.setProperty('height',h169+'px','important');"
                + "    mn.style.setProperty('max-height',Math.round(vw*0.64)+'px','important');"
                + "    mn.style.setProperty('min-height','200px','important');"
                + "  }"
                + "  var allBlocks=document.querySelectorAll('div,section,table,ul,dl');"
                + "  for(var b=0;b<allBlocks.length;b++){"
                + "    var blk=allBlocks[b];"
                + "    var br=blk.getBoundingClientRect();"
                + "    if(br.height>=160 && br.width>=40 && br.width<vw*0.86 && isDarkBg(getComputedStyle(blk).backgroundColor)){"
                + "      blk.style.setProperty('width','100%','important');"
                + "      blk.style.setProperty('height',h169+'px','important');"
                + "      blk.style.setProperty('max-height',Math.round(vw*0.64)+'px','important');"
                + "      anchors.push(blk);"
                + "    }"
                + "    var bt=(blk.innerText||'').trim();"
                + "    if(bt.length>4 && bt.length<900 && (bt.indexOf('主讲人')>-1||bt.indexOf('活动时间')>-1||bt.indexOf('活动类型')>-1||bt.indexOf('Host')>-1)){"
                + "      anchors.push(blk);"
                + "      blk.style.setProperty('overflow','visible','important');"
                + "      blk.style.setProperty('white-space','normal','important');"
                + "      blk.style.setProperty('word-break','break-word','important');"
                + "    }"
                + "  }"
                + "  for(var a=0;a<anchors.length;a++){expandChain(anchors[a]);}"
                + "  var vids=document.querySelectorAll('video,source');"
                + "  var hasV=false,playing=false;"
                + "  for(var j=0;j<vids.length;j++){"
                + "    if(vids[j].tagName==='VIDEO'){hasV=true;if(!vids[j].paused && vids[j].readyState>=2)playing=true;}"
                + "    var src=vids[j].currentSrc||vids[j].src||'';"
                + "    if(src && /^https?:\\/\\//i.test(src) && window.GlassLiveBridge){window.GlassLiveBridge.onStreamFound(src,'课堂视频');}"
                + "  }"
                + "  if(window.GlassLiveBridge&&window.GlassLiveBridge.onPageState){try{window.GlassLiveBridge.onPageState(hasV,playing);}catch(e){}}"
                + "  try{"
                + "    var txt=document.body.innerText||'';"
                + "    var mh=(txt.match(/主讲人[：:\\s]+([^\\n]{1,24})/)||[])[1]||'';"
                + "    var mt=(txt.match(/活动时间[：:\\s]+([^\\n]{4,48})/)||[])[1]||'';"
                + "    var mr=(txt.match(/地点[：:\\s]+([^\\n]{1,36})/)||[])[1]||'';"
                + "    var mk=(txt.match(/活动类型[：:\\s]+([^\\n]{1,24})/)||[])[1]||'';"
                + "    if((mh||mt||mr||mk) && window.GlassLiveBridge){window.GlassLiveBridge.onMetaFound(mh,mt,mr,mk);}"
                + "  }catch(e){}"
                + "}"
                + "window.__GC_LIVE_RUN__=cleanDom;"
                + "cleanDom();"
                + "if(!window.__GC_LIVE_OBS__){"
                + "  window.__GC_LIVE_OBS__=1;"
                + "  var raf=0;"
                + "  var sched=function(){if(raf)return;raf=requestAnimationFrame(function(){raf=0;try{window.__GC_LIVE_RUN__();}catch(e){}});};"
                + "  var obs=new MutationObserver(sched);"
                + "  obs.observe(document.documentElement,{childList:true,subtree:true});"
                + "  window.addEventListener('hashchange',sched);"
                + "  window.addEventListener('resize',sched);"
                + "  var ticks=0;var iv=setInterval(function(){try{window.__GC_LIVE_RUN__();}catch(e){}if(++ticks>=24)clearInterval(iv);},650);"
                + "}"
                + "})();";
        try { view.evaluateJavascript(js, null); } catch (Throwable ignored) { }
    }

    private void openInWebView(final String targetUrl) {
        if (isNativeFullscreen) toggleNativeFullscreen();
        showingNativeVideo = false;
        if (nativeShell != null) nativeShell.setVisibility(View.GONE);
        if (videoView != null) {
            try { videoView.stopPlayback(); } catch (Throwable ignored) { }
        }
        ensureWebView();
        web.onResume();
        web.setVisibility(View.VISIBLE);
        updateModeBarBtn();
        updateWebStatusText();
        scheduleNoStreamHint();
        String existing = web.getUrl();
        boolean alreadyLoaded = existing != null && !existing.isEmpty() && !"about:blank".equals(existing);
        if (alreadyLoaded) {
            loadingBar.setVisibility(View.GONE);
            try {
                web.evaluateJavascript("document.querySelectorAll('video,audio').forEach(function(m){try{m.muted=false;}catch(e){}})", null);
            } catch (Throwable ignored) { }
            injectStreamSniffer(web);
            injectCinemaReflow(web);
        } else if (targetUrl != null && !targetUrl.isEmpty()) {
            loadingBar.setVisibility(View.VISIBLE);
            syncCookiesToHost(targetUrl);
            web.loadUrl(targetUrl, buildAuthHeaders());
        }
    }

    private void exitCustomFullscreen() {
        if (customView == null) return;
        fullscreenContainer.removeView(customView);
        fullscreenContainer.setVisibility(View.GONE);
        customView = null;
        if (customViewCallback != null) {
            try { customViewCallback.onCustomViewHidden(); } catch (Throwable ignored) { }
            customViewCallback = null;
        }
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        setImmersiveFullscreen(false);
    }

    @SuppressWarnings("deprecation")
    private void setImmersiveFullscreen(boolean enable) {
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                android.view.WindowInsetsController ctrl = getWindow().getInsetsController();
                if (ctrl != null) {
                    if (enable) {
                        ctrl.hide(android.view.WindowInsets.Type.statusBars() | android.view.WindowInsets.Type.navigationBars());
                        ctrl.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                    } else {
                        ctrl.show(android.view.WindowInsets.Type.statusBars() | android.view.WindowInsets.Type.navigationBars());
                    }
                }
            } else {
                int flags = enable
                        ? (View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY)
                        : View.SYSTEM_UI_FLAG_VISIBLE;
                getWindow().getDecorView().setSystemUiVisibility(flags);
            }
        } catch (Throwable ignored) { }
    }

    private void syncCookiesToHost(String targetUrl) {
        if (targetUrl == null || targetUrl.isEmpty() || !targetUrl.startsWith("http")) return;
        try {
            Uri u = Uri.parse(targetUrl);
            String origin = u.getScheme() + "://" + u.getHost() + (u.getPort() > 0 ? (":" + u.getPort()) : "");
            CookieManager cm = CookieManager.getInstance();
            cm.setAcceptCookie(true);
            if (!cookieHeader.isEmpty()) {
                for (String part : cookieHeader.split(";")) {
                    String trimmed = part.trim();
                    if (!trimmed.isEmpty()) cm.setCookie(origin, trimmed + "; Path=/");
                }
            }
            if (!sessionId.isEmpty()) {
                cm.setCookie(origin, "session=" + sessionId + "; Path=/");
            }
            cm.setCookie(origin, "lang=zh-CN; Path=/");
            cm.flush();
        } catch (Throwable ignored) { }
    }

    private Map<String, String> buildAuthHeaders() {
        Map<String, String> h = new HashMap<>();
        if (!cookieHeader.isEmpty()) h.put("Cookie", cookieHeader);
        if (!sessionId.isEmpty()) h.put("X-SESSION-ID", sessionId);
        if (!baseUrl.isEmpty()) h.put("Referer", baseUrl.endsWith("/") ? baseUrl : (baseUrl + "/"));
        h.put("Accept-Language", "zh-CN,zh;q=0.9");
        h.put("User-Agent", DESKTOP_CHROME_UA);
        return h;
    }

    private Button makeBarBtn(String text) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setTextColor(0xFFE5E7EB);
        b.setTextSize(13);
        b.setBackgroundColor(Color.TRANSPARENT);
        b.setMinimumWidth(0);
        b.setMinWidth(0);
        b.setPadding(dp(9), dp(4), dp(9), dp(4));
        return b;
    }

    private Button makePillBtn(String text) {
        Button b = new Button(this);
        b.setText(text);
        UiChrome.stylePill(b, false, true);
        return b;
    }

    private int getStatusBarHeight() {
        try {
            int resId = getResources().getIdentifier("status_bar_height", "dimen", "android");
            if (resId > 0) return getResources().getDimensionPixelSize(resId);
        } catch (Throwable ignored) { }
        return dp(28);
    }

    private static String safeStr(String s) { return s == null ? "" : s.trim(); }

    private int dp(int v) {
        return (int) (v * getResources().getDisplayMetrics().density + 0.5f);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (isNativeFullscreen) {
            toggleNativeFullscreen();
            return;
        }
        if (customView != null) {
            exitCustomFullscreen();
            return;
        }
        if (!showingNativeVideo && web != null && web.canGoBack()) {
            web.goBack();
            return;
        }
        super.onBackPressed();
    }

    private PictureInPictureParams buildPipParams() {
        if (Build.VERSION.SDK_INT < 26) return null;
        PictureInPictureParams.Builder b = new PictureInPictureParams.Builder()
                .setAspectRatio(new Rational(16, 9));
        List<RemoteAction> actions = new ArrayList<>();
        boolean playing = showingNativeVideo && videoView != null && videoView.isPlaying();
        Intent rewIntent = new Intent(ACTION_PIP_CONTROL).setPackage(getPackageName()).putExtra(EXTRA_PIP_CMD, "rew");
        PendingIntent rewPi = PendingIntent.getBroadcast(this, 6101, rewIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        actions.add(new RemoteAction(
                Icon.createWithResource(this, android.R.drawable.ic_media_rew),
                "快退15秒", "快退15秒", rewPi));
        Intent togIntent = new Intent(ACTION_PIP_CONTROL).setPackage(getPackageName()).putExtra(EXTRA_PIP_CMD, "toggle");
        PendingIntent togPi = PendingIntent.getBroadcast(this, 6102, togIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        actions.add(new RemoteAction(
                Icon.createWithResource(this, playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play),
                playing ? "暂停" : "播放", playing ? "暂停" : "播放", togPi));
        b.setActions(actions);
        return b.build();
    }

    public boolean enterPipMode() {
        if (Build.VERSION.SDK_INT < 26) return false;
        try {
            if (!getPackageManager().hasSystemFeature(android.content.pm.PackageManager.FEATURE_PICTURE_IN_PICTURE)) {
                return false;
            }
            PictureInPictureParams params = buildPipParams();
            return params != null && enterPictureInPictureMode(params);
        } catch (Throwable ignored) {
            return false;
        }
    }

    @Override
    protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (Build.VERSION.SDK_INT >= 26 && !inPipMode && !isFinishing()) {
            boolean active = (showingNativeVideo && videoView != null && videoView.isPlaying()) || webHasActiveVideo;
            if (active) enterPipMode();
        }
    }

    @Override
    public void onPictureInPictureModeChanged(boolean isInPictureInPictureMode, Configuration newConfig) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig);
        inPipMode = isInPictureInPictureMode;
        if (topBar != null) topBar.setVisibility(isInPictureInPictureMode ? View.GONE : View.VISIBLE);
        if (nativeCtrlScroll != null) nativeCtrlScroll.setVisibility(isInPictureInPictureMode ? View.GONE : View.VISIBLE);
        if (nativeInfoScroll != null) nativeInfoScroll.setVisibility(isInPictureInPictureMode ? View.GONE : View.VISIBLE);
        if (webStatusBar != null) {
            webStatusBar.setVisibility(isInPictureInPictureMode ? View.GONE : (showingNativeVideo ? View.GONE : View.VISIBLE));
        }
        if (isInPictureInPictureMode) {
            registerPipReceiver();
        } else {
            unregisterPipReceiver();
        }
    }

    private void registerPipReceiver() {
        if (pipControlReceiver != null) return;
        pipControlReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null) return;
                String cmd = intent.getStringExtra(EXTRA_PIP_CMD);
                if ("rew".equals(cmd)) {
                    if (showingNativeVideo && videoView != null) {
                        int pos = Math.max(0, videoView.getCurrentPosition() - 15000);
                        videoView.seekTo(pos);
                    } else if (web != null) {
                        web.evaluateJavascript("var v=document.querySelector('video');if(v)v.currentTime=Math.max(0,v.currentTime-15);", null);
                    }
                } else if ("toggle".equals(cmd)) {
                    if (showingNativeVideo && videoView != null) {
                        if (videoView.isPlaying()) videoView.pause();
                        else videoView.start();
                        if (Build.VERSION.SDK_INT >= 26 && inPipMode) {
                            try { setPictureInPictureParams(buildPipParams()); } catch (Throwable ignored) { }
                        }
                    } else if (web != null) {
                        web.evaluateJavascript("var v=document.querySelector('video');if(v){if(v.paused)v.play();else v.pause();}", null);
                    }
                }
            }
        };
        IntentFilter f = new IntentFilter(ACTION_PIP_CONTROL);
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(pipControlReceiver, f, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(pipControlReceiver, f);
        }
    }

    private void unregisterPipReceiver() {
        if (pipControlReceiver != null) {
            try { unregisterReceiver(pipControlReceiver); } catch (Throwable ignored) { }
            pipControlReceiver = null;
        }
    }

    @Override
    protected void onDestroy() {
        unregisterPipReceiver();
        mainHandler.removeCallbacksAndMessages(null);
        if (videoView != null) {
            try { videoView.stopPlayback(); } catch (Throwable ignored) { }
        }
        if (web != null) {
            web.loadUrl("about:blank");
            web.destroy();
        }
        super.onDestroy();
    }
}
