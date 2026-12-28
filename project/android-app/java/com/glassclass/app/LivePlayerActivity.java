package com.glassclass.app;

import android.app.Activity;
import android.app.PendingIntent;
import android.app.PictureInPictureParams;
import android.app.RemoteAction;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.Icon;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.PlaybackParams;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Message;
import android.util.Rational;
import android.view.GestureDetector;
import android.view.Gravity;
import android.view.MotionEvent;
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
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.TextView;
import android.widget.Toast;
import android.widget.VideoView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * GlassClass Cinema v2 原生课堂直播与回放剧场（A + B + C 一体化方案）：
 * A. 0 毫秒进入 100% 统一深色原生影院壳，桌面畅课 WebView 隐藏在后台静默抓流，彻底告别白底网页闪烁与 130px 截断；
 *    自研苹果风半透手势播控层（双击 ±15s、左右滑动拖进度、左亮度/右音量手势、倍速、画中画 PiP、PPT/教师双机位同屏小窗互换）。
 * B. 无直连流需切入网页互动时，支持视频节点 Portal 满宽抽离 + 整页等比缩放切换，不再出现残废桌面栅格。
 * C. 竖屏下半屏内置 3 标签原生课堂工作台（课堂详情 · 带 [mm:ss] 跳转的时间戳随记 · 本课离线课件直开）。
 */
public class LivePlayerActivity extends Activity {
    private static final String DESKTOP_CHROME_UA =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";
    private static final String ACTION_PIP_CONTROL = "com.glassclass.app.ACTION_LIVE_PIP_CONTROL";
    private static final String EXTRA_PIP_CMD = "cmd";
    private static final String PREF_LIVE_NOTES = "glassclass_live_notes";
    private static final String KEY_PENDING_NOTES = "pending_notes_json";

    private BroadcastReceiver pipControlReceiver;
    private boolean inPipMode = false;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private LinearLayout topBar;
    private FrameLayout stageArea;
    private LinearLayout nativeShell;
    private FrameLayout nativeVideoBox;

    // 原生海报占位层（抓流中 / 未开播排期倒计时，替代丑陋白底网页）
    private LinearLayout stagePoster;
    private ProgressBar posterSpinner;
    private TextView posterBadge;
    private TextView posterTitle;
    private TextView posterSub;
    private LinearLayout posterActions;

    // 自研苹果风播控浮层与手势 HUD
    private FrameLayout cinemaOverlay;
    private TextView gestureHud;
    private Button ovPlayBtn;
    private TextView ovTimeCur;
    private TextView ovTimeDur;
    private SeekBar ovSeekBar;
    private Button ovSpeedBtn;
    private Button ovFullBtn;
    private boolean overlayVisible = true;
    private boolean userSeeking = false;
    private Runnable hideOverlayRunnable;
    private Runnable progressTickRunnable;

    // 双机位画中画小窗（PPT + 教师同屏，轻点互换大小屏）
    private FrameLayout dualCamBox;
    private VideoView dualCamVideo;
    private TextView dualCamLabel;
    private boolean dualCamEnabled = false;
    private int secondaryStreamIdx = 1;

    // 下半屏 3 标签原生课堂工作台
    private LinearLayout workbenchSegBar;
    private Button tabInfoBtn;
    private Button tabNotesBtn;
    private Button tabCwBtn;
    private FrameLayout workbenchBody;
    private ScrollView tabInfoScroll;
    private LinearLayout tabNotesPanel;
    private ScrollView tabCwScroll;
    private LinearLayout streamSwitchRow;
    private TextView metaTextView;
    private Button playPauseBtn;
    private Button speedBtn;
    private Button dualCamBtn;
    private LinearLayout nativeCtrlRow;
    private EditText noteInput;
    private LinearLayout notesListBox;
    private LinearLayout cwListBox;
    private int activeWorkbenchTab = 0;

    private VideoView videoView;
    private MediaPlayer activeMediaPlayer;
    private Button switchModeBarBtn;
    private LinearLayout webStatusBar;
    private TextView webStatusText;
    private Button webRetryBtn;
    private Button webScaleBtn;
    private WebView web;
    private FrameLayout fullscreenContainer;
    private View customView;
    private WebChromeClient.CustomViewCallback customViewCallback;

    private String primaryUrl = "";
    private String fallbackWebUrl = "";
    private String titleText = "";
    private String baseUrl = "";
    private String cookieHeader = "";
    private String sessionId = "";
    private String courseId = "";
    private String courseName = "";
    private String metaHost = "";
    private String metaTime = "";
    private String metaRoom = "";
    private String metaType = "";
    private String metaStartIso = "";
    private boolean webHasActiveVideo = false;
    private boolean webOverviewMode = false;
    private Runnable noStreamHintRunnable;

    private final List<String[]> detectedStreams = new ArrayList<>(); // [url, label]
    private final Set<String> detectedUrlSet = new LinkedHashSet<>();
    private final List<JSONObject> coursewareItems = new ArrayList<>();
    private final List<JSONObject> liveNotesList = new ArrayList<>();
    private int currentStreamIdx = 0;
    private final float[] SPEEDS = {1.0f, 1.25f, 1.5f, 2.0f, 0.75f};
    private int speedIdx = 0;
    private boolean showingWebFallback = false;
    private boolean showingNativeVideo = false;
    private boolean userForcedWeb = false;
    private boolean autoSwitchPending = false;
    private boolean isNativeFullscreen = false;

    public static String consumePendingLiveNotes(Context ctx) {
        if (ctx == null) return "";
        try {
            SharedPreferences sp = ctx.getSharedPreferences(PREF_LIVE_NOTES, Context.MODE_PRIVATE);
            String val = sp.getString(KEY_PENDING_NOTES, "");
            if (val != null && !val.isEmpty()) {
                sp.edit().remove(KEY_PENDING_NOTES).apply();
                return val;
            }
        } catch (Throwable ignored) { }
        return "";
    }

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
                updatePosterState();
                updateWebStatusText();
            });
        }

        @JavascriptInterface
        public void onPageState(boolean hasVideo, boolean playing) {
            runOnUiThread(() -> {
                webHasActiveVideo = hasVideo || playing;
                if (webHasActiveVideo && !showingNativeVideo) {
                    updatePosterState();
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
        outer.setBackgroundColor(0xFF0A0B0E);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xFF0A0B0E);

        topBar = new LinearLayout(this);
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setPadding(dp(8), dp(10), dp(8), dp(10));
        topBar.setBackgroundColor(0xFF14161D);
        UiChrome.applyTopInset(topBar, 6);

        Button backBtn = makeBarBtn("← 返回");
        backBtn.setTextColor(0xFF409CFF);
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

        switchModeBarBtn = makeBarBtn("网页互动");
        switchModeBarBtn.setTextColor(0xFF93C5FD);
        switchModeBarBtn.setOnClickListener(v -> {
            if (showingWebFallback) {
                userForcedWeb = false;
                showNativeStage();
                if (!detectedStreams.isEmpty()) openNativeVideo(currentStreamIdx);
            } else {
                userForcedWeb = true;
                openWebFallback(!fallbackWebUrl.isEmpty() ? fallbackWebUrl : primaryUrl);
            }
        });
        topBar.addView(switchModeBarBtn);

        Button pipBtn = makeBarBtn("小窗");
        pipBtn.setTextColor(0xFF93C5FD);
        if (Build.VERSION.SDK_INT < 26) pipBtn.setVisibility(View.GONE);
        pipBtn.setOnClickListener(v -> enterPipMode());
        topBar.addView(pipBtn);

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

        fullscreenContainer = new FrameLayout(this);
        fullscreenContainer.setBackgroundColor(Color.BLACK);
        fullscreenContainer.setVisibility(View.GONE);

        root.addView(topBar);
        root.addView(stageArea, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));

        // 网页模式底部控制条（仅用户切入网页互动时展示）
        webStatusBar = new LinearLayout(this);
        webStatusBar.setOrientation(LinearLayout.HORIZONTAL);
        webStatusBar.setGravity(Gravity.CENTER_VERTICAL);
        webStatusBar.setBackgroundColor(0xFF14161D);
        webStatusBar.setPadding(dp(12), dp(8), dp(12), dp(8));
        UiChrome.applyBottomInset(webStatusBar, 8);
        webStatusBar.setVisibility(View.GONE);

        webStatusText = new TextView(this);
        webStatusText.setTextColor(0xFFD1D5DB);
        webStatusText.setTextSize(12f);
        webStatusText.setMaxLines(2);
        webStatusBar.addView(webStatusText, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));

        webScaleBtn = makePillBtn("等比缩放");
        webScaleBtn.setTextSize(11.5f);
        addWithGap(webStatusBar, webScaleBtn);
        webScaleBtn.setOnClickListener(v -> toggleWebOverviewScale());

        webRetryBtn = makePillBtn("回原生");
        webRetryBtn.setTextSize(11.5f);
        addWithGap(webStatusBar, webRetryBtn);
        webRetryBtn.setOnClickListener(v -> {
            if (!detectedStreams.isEmpty()) {
                userForcedWeb = false;
                openNativeVideo(currentStreamIdx);
            } else if (web != null) {
                injectStreamSniffer(web);
                injectCinemaReflow(web);
                if (webStatusText != null) webStatusText.setText("已执行视频节点抽离与满宽重排…");
            }
        });
        root.addView(webStatusBar, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        outer.addView(root, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        outer.addView(fullscreenContainer, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(outer);

        syncCookiesToHost(baseUrl);
        syncCookiesToHost(primaryUrl);
        syncCookiesToHost(fallbackWebUrl);

        // 方案 A 核心：0 毫秒直接挂载 100% 原生影院剧场，绝不先闪白底桌面网页
        ensureNativeShell();
        showNativeStage();

        if (isDirectNativeStream(primaryUrl)) {
            addStreamItem(primaryUrl, "教师 / 主画面");
        }

        if (!detectedStreams.isEmpty()) {
            openNativeVideo(0);
        } else {
            // 启动后台隐身 WebView 静默嗅探流地址 + 元信息，用户看到的是精致原生剧场加载/排期海报
            String sniffUrl = !primaryUrl.isEmpty() ? primaryUrl : fallbackWebUrl;
            if (!sniffUrl.isEmpty()) {
                startHeadlessSniff(sniffUrl);
            }
        }
    }

    private void parseExtraJson(String raw) {
        if (raw == null || raw.isEmpty()) return;
        try {
            JSONObject obj = new JSONObject(raw);
            courseId = safeStr(obj.optString("courseId", ""));
            courseName = safeStr(obj.optString("courseName", ""));
            JSONArray streams = obj.optJSONArray("streams");
            if (streams != null) {
                for (int i = 0; i < streams.length(); i++) {
                    JSONObject item = streams.optJSONObject(i);
                    if (item == null) continue;
                    addStreamItem(item.optString("url", ""), item.optString("label", ""));
                }
            }
            JSONObject meta = obj.optJSONObject("meta");
            if (meta != null) {
                if (metaHost.isEmpty()) metaHost = safeStr(meta.optString("host", ""));
                if (metaTime.isEmpty()) metaTime = safeStr(meta.optString("time", ""));
                if (metaRoom.isEmpty()) metaRoom = safeStr(meta.optString("room", ""));
                if (metaType.isEmpty()) metaType = safeStr(meta.optString("type", ""));
                if (metaStartIso.isEmpty()) metaStartIso = safeStr(meta.optString("startIso", ""));
            }
            JSONArray cw = obj.optJSONArray("courseware");
            if (cw != null) {
                for (int i = 0; i < cw.length(); i++) {
                    JSONObject f = cw.optJSONObject(i);
                    if (f != null) coursewareItems.add(f);
                }
            }
            JSONArray notes = obj.optJSONArray("notes");
            if (notes != null) {
                for (int i = 0; i < notes.length(); i++) {
                    JSONObject n = notes.optJSONObject(i);
                    if (n != null) liveNotesList.add(n);
                }
            }
        } catch (Throwable ignored) { }
    }

    private boolean isDirectNativeStream(String url) {
        if (url == null) return false;
        String low = url.trim().toLowerCase();
        if (!(low.startsWith("http://") || low.startsWith("https://"))) return false;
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
                        return String.format(Locale.US, "%04d-%02d-%02d", y, mo, d);
                    }
                } catch (Throwable ignored) { }
            }
        }
        return "";
    }

    private void updatePosterState() {
        if (stagePoster == null || showingNativeVideo) return;
        stagePoster.setVisibility(View.VISIBLE);
        String futureDate = detectFutureScheduleDate();
        if (!futureDate.isEmpty() && !webHasActiveVideo) {
            posterSpinner.setVisibility(View.GONE);
            posterBadge.setText("未开播 · 排期 " + futureDate);
            posterTitle.setText(titleText.isEmpty() ? "课堂直播排期中" : titleText);
            posterSub.setText("该场次尚未开始，到点后将自动捕获高清流；下方可提前翻看本课课件或记预习随记。");
            posterActions.setVisibility(View.VISIBLE);
        } else if (webHasActiveVideo) {
            posterSpinner.setVisibility(View.GONE);
            posterBadge.setText("检测到网页内嵌视频");
            posterTitle.setText("当前场次需通过网页播放器播放");
            posterSub.setText("可点下方直接以无干扰 16:9 抽离模式播放，避免桌面端窄条排版。");
            posterActions.setVisibility(View.VISIBLE);
        } else {
            posterBadge.setText("正在后台静默获取高清视频流…");
            posterTitle.setText(titleText.isEmpty() ? "课堂影院准备中" : titleText);
            posterSub.setText("已屏蔽电脑版网页杂乱布局，拿到高清流后自动起播");
        }
    }

    private void updateWebStatusText() {
        if (webStatusBar == null || webStatusText == null) return;
        if (!showingWebFallback) {
            webStatusBar.setVisibility(View.GONE);
            return;
        }
        webStatusBar.setVisibility(View.VISIBLE);
        if (!detectedStreams.isEmpty()) {
            webStatusText.setText("已捕获 " + detectedStreams.size() + " 路高清流 · 点右侧切回原生影院");
            if (webRetryBtn != null) {
                webRetryBtn.setText("原生播放");
                UiChrome.stylePill(webRetryBtn, true, true);
            }
            return;
        }
        if (webRetryBtn != null) {
            webRetryBtn.setText("重抽离");
            UiChrome.stylePill(webRetryBtn, false, true);
        }
        String futureDate = detectFutureScheduleDate();
        if (!futureDate.isEmpty() && !webHasActiveVideo) {
            webStatusText.setText("场次排期为 " + futureDate + "（尚未开播）");
        } else {
            webStatusText.setText(webOverviewMode ? "当前：整页等比缩放视图（适合互动答题）" : "当前：16:9 播放器抽离模式");
        }
    }

    private void scheduleNoStreamHint() {
        if (noStreamHintRunnable != null) mainHandler.removeCallbacks(noStreamHintRunnable);
        noStreamHintRunnable = () -> {
            if (isFinishing() || showingNativeVideo || !detectedStreams.isEmpty()) return;
            if (posterSpinner != null) posterSpinner.setVisibility(View.GONE);
            if (posterActions != null) posterActions.setVisibility(View.VISIBLE);
            String futureDate = detectFutureScheduleDate();
            if (!futureDate.isEmpty() && !webHasActiveVideo) {
                if (posterBadge != null) posterBadge.setText("未开播 · 排期 " + futureDate);
                if (posterSub != null) posterSub.setText("该场次尚未开始，暂无可用视频流；可点击「网页互动」核对原始页面。");
            } else if (webHasActiveVideo) {
                if (posterBadge != null) posterBadge.setText("网页加密流 · 建议切网页播放");
                if (posterSub != null) posterSub.setText("本场次使用网页内嵌加密播放器，点「切入网页播放」将以满宽抽离视口打开。");
            } else {
                if (posterBadge != null) posterBadge.setText("暂未检测到直连视频流");
                if (posterSub != null) posterSub.setText("可能尚未开播或需页面内点播，可点下方重试抓流或切入网页互动室。");
            }
            updateWebStatusText();
        };
        mainHandler.postDelayed(noStreamHintRunnable, 5500);
    }

    private synchronized void addStreamItem(String url, String label) {
        if (!isDirectNativeStream(url) || detectedUrlSet.contains(url)) return;
        detectedUrlSet.add(url);
        String name = (label == null || label.trim().isEmpty())
                ? (detectedStreams.isEmpty() ? "教师 / 主画面" : ("PPT / 机位 " + (detectedStreams.size() + 1)))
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
            if (!userForcedWeb && !autoSwitchPending) {
                autoSwitchPending = true;
                mainHandler.postDelayed(() -> {
                    autoSwitchPending = false;
                    if (!isFinishing() && !userForcedWeb && !showingNativeVideo && !detectedStreams.isEmpty()) {
                        openNativeVideo(0);
                    }
                }, 400);
            }
        });
    }

    private void updateModeBarBtn() {
        if (switchModeBarBtn == null) return;
        if (showingWebFallback) {
            switchModeBarBtn.setText(detectedStreams.isEmpty() ? "原生剧场" : "● 原生高清");
            switchModeBarBtn.setTextColor(0xFF6EE7B7);
        } else {
            switchModeBarBtn.setText("网页互动");
            switchModeBarBtn.setTextColor(0xFF93C5FD);
        }
        switchModeBarBtn.setVisibility(View.VISIBLE);
    }

    private void showNativeStage() {
        showingWebFallback = false;
        if (web != null) web.setVisibility(View.INVISIBLE);
        if (nativeShell != null) {
            nativeShell.setVisibility(View.VISIBLE);
            nativeShell.bringToFront();
        }
        updateModeBarBtn();
        updatePosterState();
        updateWebStatusText();
    }

    private void ensureNativeShell() {
        if (nativeShell != null) return;
        nativeShell = new LinearLayout(this);
        nativeShell.setOrientation(LinearLayout.VERTICAL);
        nativeShell.setBackgroundColor(0xFF0A0B0E);

        // 1. 顶部 16:9 纯黑电影级视频舞台
        nativeVideoBox = new FrameLayout(this);
        nativeVideoBox.setBackgroundColor(Color.BLACK);
        nativeShell.addView(nativeVideoBox, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, calc169Height()));

        buildStagePosterOverlay();
        buildDualCamSubWindow();
        buildCustomCinemaOverlay();

        // 2. 下半屏 3 标签原生课堂工作台（方案 C）
        buildWorkbenchTabs();

        stageArea.addView(nativeShell, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    private void buildStagePosterOverlay() {
        stagePoster = new LinearLayout(this);
        stagePoster.setOrientation(LinearLayout.VERTICAL);
        stagePoster.setGravity(Gravity.CENTER);
        stagePoster.setBackgroundColor(0xFF0C0E14);
        stagePoster.setPadding(dp(22), dp(16), dp(22), dp(16));

        posterSpinner = new ProgressBar(this);
        stagePoster.addView(posterSpinner, new LinearLayout.LayoutParams(dp(30), dp(30)));

        posterBadge = new TextView(this);
        posterBadge.setText("正在后台静默获取高清视频流…");
        posterBadge.setTextColor(0xFF60A5FA);
        posterBadge.setTextSize(12);
        posterBadge.setTypeface(null, Typeface.BOLD);
        posterBadge.setPadding(0, dp(8), 0, dp(4));
        stagePoster.addView(posterBadge);

        posterTitle = new TextView(this);
        posterTitle.setText(titleText.isEmpty() ? "课堂影院准备中" : titleText);
        posterTitle.setTextColor(0xFFF5F5F7);
        posterTitle.setTextSize(15.5f);
        posterTitle.setTypeface(null, Typeface.BOLD);
        posterTitle.setGravity(Gravity.CENTER);
        posterTitle.setMaxLines(2);
        stagePoster.addView(posterTitle);

        posterSub = new TextView(this);
        posterSub.setText("已屏蔽电脑版网页杂乱布局，拿到高清流后自动起播");
        posterSub.setTextColor(0xFF9CA3AF);
        posterSub.setTextSize(12);
        posterSub.setGravity(Gravity.CENTER);
        posterSub.setPadding(0, dp(4), 0, dp(10));
        stagePoster.addView(posterSub);

        posterActions = new LinearLayout(this);
        posterActions.setOrientation(LinearLayout.HORIZONTAL);
        posterActions.setGravity(Gravity.CENTER);
        posterActions.setVisibility(View.GONE);

        Button retryBtn = makePillBtn("重试抓流");
        retryBtn.setOnClickListener(v -> {
            posterSpinner.setVisibility(View.VISIBLE);
            posterActions.setVisibility(View.GONE);
            posterBadge.setText("正在重新探测高清视频流…");
            String sniffUrl = !primaryUrl.isEmpty() ? primaryUrl : fallbackWebUrl;
            if (!sniffUrl.isEmpty()) startHeadlessSniff(sniffUrl);
        });
        posterActions.addView(retryBtn);

        Button goWebBtn = makePillBtn("切入网页播放");
        UiChrome.stylePill(goWebBtn, true, true);
        goWebBtn.setOnClickListener(v -> {
            userForcedWeb = true;
            openWebFallback(!fallbackWebUrl.isEmpty() ? fallbackWebUrl : primaryUrl);
        });
        addWithGap(posterActions, goWebBtn);

        stagePoster.addView(posterActions);
        nativeVideoBox.addView(stagePoster, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    /** 双机位同屏小窗（主画面看 PPT，角落小窗看老师，点一下立即互换大小屏） */
    private void buildDualCamSubWindow() {
        dualCamBox = new FrameLayout(this);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(0xFF000000);
        bg.setCornerRadius(dp(10));
        bg.setStroke(dp(1), 0x55FFFFFF);
        dualCamBox.setBackground(bg);
        dualCamBox.setClipToOutline(true);
        dualCamBox.setVisibility(View.GONE);

        dualCamLabel = new TextView(this);
        dualCamLabel.setText("机位 2 · 点此互换");
        dualCamLabel.setTextColor(Color.WHITE);
        dualCamLabel.setTextSize(10);
        dualCamLabel.setBackgroundColor(0x88000000);
        dualCamLabel.setPadding(dp(6), dp(2), dp(6), dp(2));
        dualCamBox.addView(dualCamLabel, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM));

        dualCamBox.setOnClickListener(v -> swapDualCamera());
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(dp(132), dp(76), Gravity.TOP | Gravity.END);
        lp.topMargin = dp(10);
        lp.rightMargin = dp(10);
        nativeVideoBox.addView(dualCamBox, lp);
    }

    /** 自研苹果风半透原生播控层 + 手势识别（彻底替代上古 Android MediaController） */
    private void buildCustomCinemaOverlay() {
        cinemaOverlay = new FrameLayout(this);
        cinemaOverlay.setVisibility(View.GONE);

        // 手势 HUD 浮标（居中显示亮度 / 音量 / 进度 / ±15s）
        gestureHud = new TextView(this);
        gestureHud.setTextColor(Color.WHITE);
        gestureHud.setTextSize(14);
        gestureHud.setTypeface(null, Typeface.BOLD);
        gestureHud.setPadding(dp(16), dp(8), dp(16), dp(8));
        GradientDrawable hudBg = new GradientDrawable();
        hudBg.setColor(0xCC1C1C1E);
        hudBg.setCornerRadius(dp(999));
        gestureHud.setBackground(hudBg);
        gestureHud.setVisibility(View.GONE);
        nativeVideoBox.addView(gestureHud, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER));

        // 底部半透渐隐播控条
        LinearLayout bottomBar = new LinearLayout(this);
        bottomBar.setOrientation(LinearLayout.HORIZONTAL);
        bottomBar.setGravity(Gravity.CENTER_VERTICAL);
        bottomBar.setPadding(dp(10), dp(10), dp(10), dp(10));
        GradientDrawable scrim = new GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{0x00000000, 0xCC0A0B0E});
        bottomBar.setBackground(scrim);

        ovPlayBtn = makeBarBtn("⏸");
        ovPlayBtn.setTextSize(15);
        ovPlayBtn.setOnClickListener(v -> toggleNativePlayPause());
        bottomBar.addView(ovPlayBtn);

        ovTimeCur = new TextView(this);
        ovTimeCur.setText("00:00");
        ovTimeCur.setTextColor(0xFFE5E7EB);
        ovTimeCur.setTextSize(11.5f);
        bottomBar.addView(ovTimeCur);

        ovSeekBar = new SeekBar(this);
        ovSeekBar.setMax(1000);
        ovSeekBar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override public void onStartTrackingTouch(SeekBar seekBar) {
                userSeeking = true;
                cancelAutoHideOverlay();
            }
            @Override public void onProgressChanged(SeekBar seekBar, int progress, boolean fromUser) {
                if (fromUser && videoView != null) {
                    int dur = videoView.getDuration();
                    if (dur > 0) {
                        int targetMs = (int) ((long) dur * progress / 1000L);
                        ovTimeCur.setText(formatMs(targetMs));
                    }
                }
            }
            @Override public void onStopTrackingTouch(SeekBar seekBar) {
                userSeeking = false;
                if (videoView != null) {
                    int dur = videoView.getDuration();
                    if (dur > 0) {
                        int targetMs = (int) ((long) dur * seekBar.getProgress() / 1000L);
                        videoView.seekTo(targetMs);
                        syncDualCamPosition(targetMs);
                    }
                }
                scheduleAutoHideOverlay();
            }
        });
        LinearLayout.LayoutParams skLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        skLp.leftMargin = dp(4);
        skLp.rightMargin = dp(4);
        bottomBar.addView(ovSeekBar, skLp);

        ovTimeDur = new TextView(this);
        ovTimeDur.setText("00:00");
        ovTimeDur.setTextColor(0xFF9CA3AF);
        ovTimeDur.setTextSize(11.5f);
        bottomBar.addView(ovTimeDur);

        ovSpeedBtn = makeBarBtn("1.0x");
        ovSpeedBtn.setTextSize(12);
        ovSpeedBtn.setTextColor(0xFF93C5FD);
        ovSpeedBtn.setOnClickListener(v -> {
            speedIdx = (speedIdx + 1) % SPEEDS.length;
            applyPlaybackSpeed();
            scheduleAutoHideOverlay();
        });
        bottomBar.addView(ovSpeedBtn);

        ovFullBtn = makeBarBtn("全屏");
        ovFullBtn.setTextSize(12);
        ovFullBtn.setOnClickListener(v -> toggleNativeFullscreen());
        bottomBar.addView(ovFullBtn);

        cinemaOverlay.addView(bottomBar, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM));

        nativeVideoBox.addView(cinemaOverlay, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        installCinemaGestures();
    }

    private void installCinemaGestures() {
        final GestureDetector detector = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
            @Override
            public boolean onSingleTapConfirmed(MotionEvent e) {
                if (!showingNativeVideo) return false;
                setOverlayVisible(!overlayVisible);
                return true;
            }

            @Override
            public boolean onDoubleTap(MotionEvent e) {
                if (!showingNativeVideo || videoView == null) return false;
                int w = Math.max(1, nativeVideoBox.getWidth());
                float rx = e.getX() / w;
                if (rx < 0.35f) {
                    seekRelative(-15000);
                    MEngineHaptics.play(LivePlayerActivity.this, "tick");
                    flashHud("⏪ 快退 15 秒");
                } else if (rx > 0.65f) {
                    seekRelative(15000);
                    MEngineHaptics.play(LivePlayerActivity.this, "tick");
                    flashHud("快进 15 秒 ⏩");
                } else {
                    toggleNativePlayPause();
                    MEngineHaptics.play(LivePlayerActivity.this, "confirm");
                    boolean nowPlaying = false;
                    try { nowPlaying = videoView.isPlaying(); } catch (Throwable ignored) { }
                    flashHud(nowPlaying ? "▶ 继续播放" : "⏸ 已暂停");
                }
                return true;
            }
        });

        final float[] downX = {0f}, downY = {0f};
        final int[] dragMode = {0}; // 0=none, 1=seek, 2=bright, 3=volume
        final int[] startPosMs = {0};
        final float[] startBright = {0.5f};
        final int[] startVol = {5};
        final int[] maxVol = {15};
        final int[] pendingSeekMs = {-1};
        final int[] lastDetent = {-1};

        nativeVideoBox.setOnTouchListener((v, ev) -> {
            if (!showingNativeVideo || inPipMode) return false;
            detector.onTouchEvent(ev);
            int act = ev.getActionMasked();
            if (act == MotionEvent.ACTION_DOWN) {
                downX[0] = ev.getX();
                downY[0] = ev.getY();
                dragMode[0] = 0;
                pendingSeekMs[0] = -1;
                if (videoView != null) {
                    try { startPosMs[0] = Math.max(0, videoView.getCurrentPosition()); } catch (Throwable ignored) { startPosMs[0] = 0; }
                }
                WindowManager.LayoutParams lp = getWindow().getAttributes();
                startBright[0] = lp.screenBrightness < 0 ? 0.5f : lp.screenBrightness;
                try {
                    AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
                    if (am != null) {
                        startVol[0] = am.getStreamVolume(AudioManager.STREAM_MUSIC);
                        maxVol[0] = Math.max(1, am.getStreamMaxVolume(AudioManager.STREAM_MUSIC));
                    }
                } catch (Throwable ignored) { }
            } else if (act == MotionEvent.ACTION_MOVE) {
                float dx = ev.getX() - downX[0];
                float dy = ev.getY() - downY[0];
                if (dragMode[0] == 0 && (Math.abs(dx) > dp(16) || Math.abs(dy) > dp(16))) {
                    if (Math.abs(dx) > Math.abs(dy)) {
                        dragMode[0] = 1;
                    } else {
                        dragMode[0] = (downX[0] < nativeVideoBox.getWidth() * 0.5f) ? 2 : 3;
                    }
                }
                if (dragMode[0] == 1 && videoView != null) {
                    int dur = 0;
                    try { dur = videoView.getDuration(); } catch (Throwable ignored) { }
                    if (dur > 0) {
                        int delta = Math.round((dx / Math.max(1, nativeVideoBox.getWidth())) * 90000f);
                        int next = Math.max(0, Math.min(dur, startPosMs[0] + delta));
                        pendingSeekMs[0] = next;
                        showHud(formatMs(next) + " / " + formatMs(dur));
                    }
                } else if (dragMode[0] == 2) {
                    float nextB = Math.max(0.05f, Math.min(1.0f, startBright[0] - dy / Math.max(1, nativeVideoBox.getHeight())));
                    WindowManager.LayoutParams lp = getWindow().getAttributes();
                    lp.screenBrightness = nextB;
                    getWindow().setAttributes(lp);
                    int bPct = Math.round(nextB * 100);
                    int detent = bPct / 5;
                    if (detent != lastDetent[0]) {
                        lastDetent[0] = detent;
                        MEngineHaptics.play(LivePlayerActivity.this, "crown");
                    }
                    showHud("☀ 亮度 " + bPct + "%");
                } else if (dragMode[0] == 3) {
                    try {
                        AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
                        if (am != null) {
                            float frac = -dy / Math.max(1, nativeVideoBox.getHeight());
                            int nextV = Math.max(0, Math.min(maxVol[0], Math.round(startVol[0] + frac * maxVol[0])));
                            am.setStreamVolume(AudioManager.STREAM_MUSIC, nextV, 0);
                            int vPct = Math.round(nextV * 100f / maxVol[0]);
                            int detent = vPct / 5;
                            if (detent != lastDetent[0]) {
                                lastDetent[0] = detent;
                                MEngineHaptics.play(LivePlayerActivity.this, "crown");
                            }
                            showHud("🔊 音量 " + vPct + "%");
                        }
                    } catch (Throwable ignored) { }
                }
            } else if (act == MotionEvent.ACTION_UP || act == MotionEvent.ACTION_CANCEL) {
                if (dragMode[0] == 1 && pendingSeekMs[0] >= 0 && videoView != null) {
                    videoView.seekTo(pendingSeekMs[0]);
                    syncDualCamPosition(pendingSeekMs[0]);
                }
                if (dragMode[0] != 0) hideHudDelayed(450);
                dragMode[0] = 0;
            }
            return true;
        });
    }

    private void showHud(String txt) {
        if (gestureHud == null) return;
        gestureHud.setText(txt);
        gestureHud.setVisibility(View.VISIBLE);
        gestureHud.bringToFront();
    }

    private void flashHud(String txt) {
        showHud(txt);
        hideHudDelayed(750);
    }

    private void hideHudDelayed(long ms) {
        mainHandler.postDelayed(() -> {
            if (gestureHud != null) gestureHud.setVisibility(View.GONE);
        }, ms);
    }

    private void setOverlayVisible(boolean show) {
        overlayVisible = show;
        if (cinemaOverlay != null) {
            cinemaOverlay.setVisibility(show ? View.VISIBLE : View.GONE);
            if (show) cinemaOverlay.bringToFront();
        }
        if (dualCamBox != null && dualCamEnabled) dualCamBox.bringToFront();
        if (show) scheduleAutoHideOverlay();
        else cancelAutoHideOverlay();
    }

    private void scheduleAutoHideOverlay() {
        cancelAutoHideOverlay();
        hideOverlayRunnable = () -> {
            if (!userSeeking && showingNativeVideo && videoView != null && videoView.isPlaying()) {
                setOverlayVisible(false);
            }
        };
        mainHandler.postDelayed(hideOverlayRunnable, 3600);
    }

    private void cancelAutoHideOverlay() {
        if (hideOverlayRunnable != null) mainHandler.removeCallbacks(hideOverlayRunnable);
    }

    private void startProgressTicker() {
        stopProgressTicker();
        progressTickRunnable = new Runnable() {
            @Override public void run() {
                if (!isFinishing() && showingNativeVideo && videoView != null && !userSeeking) {
                    try {
                        int pos = Math.max(0, videoView.getCurrentPosition());
                        int dur = Math.max(0, videoView.getDuration());
                        if (ovTimeCur != null) ovTimeCur.setText(formatMs(pos));
                        if (ovTimeDur != null) ovTimeDur.setText(dur > 0 ? formatMs(dur) : "直播中");
                        if (ovSeekBar != null && dur > 0) {
                            ovSeekBar.setProgress((int) ((long) pos * 1000L / dur));
                        }
                    } catch (Throwable ignored) { }
                }
                mainHandler.postDelayed(this, 500);
            }
        };
        mainHandler.post(progressTickRunnable);
    }

    private void stopProgressTicker() {
        if (progressTickRunnable != null) mainHandler.removeCallbacks(progressTickRunnable);
    }

    /** 方案 C：下半屏 3 标签原生课堂工作台（课堂详情 · 时间戳随记 · 本课课件） */
    private void buildWorkbenchTabs() {
        workbenchSegBar = new LinearLayout(this);
        workbenchSegBar.setOrientation(LinearLayout.HORIZONTAL);
        workbenchSegBar.setBackgroundColor(0xFF14161D);
        workbenchSegBar.setPadding(dp(12), dp(8), dp(12), dp(8));

        tabInfoBtn = makeTabPill("课堂详情");
        tabNotesBtn = makeTabPill("时间戳随记");
        tabCwBtn = makeTabPill("本课课件" + (coursewareItems.isEmpty() ? "" : (" (" + coursewareItems.size() + ")")));
        tabInfoBtn.setOnClickListener(v -> selectWorkbenchTab(0));
        tabNotesBtn.setOnClickListener(v -> selectWorkbenchTab(1));
        tabCwBtn.setOnClickListener(v -> selectWorkbenchTab(2));

        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        workbenchSegBar.addView(tabInfoBtn, tlp);
        LinearLayout.LayoutParams tlp2 = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        tlp2.leftMargin = dp(6);
        workbenchSegBar.addView(tabNotesBtn, tlp2);
        LinearLayout.LayoutParams tlp3 = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        tlp3.leftMargin = dp(6);
        workbenchSegBar.addView(tabCwBtn, tlp3);
        nativeShell.addView(workbenchSegBar);

        workbenchBody = new FrameLayout(this);
        workbenchBody.setBackgroundColor(0xFF0A0B0E);
        UiChrome.applyBottomInset(workbenchBody, 8);

        // Tab 0: 课堂详情 + 快捷播控 + 机位切换
        tabInfoScroll = new ScrollView(this);
        LinearLayout infoBox = new LinearLayout(this);
        infoBox.setOrientation(LinearLayout.VERTICAL);
        infoBox.setPadding(dp(16), dp(14), dp(16), dp(24));

        android.widget.HorizontalScrollView ctrlScroll = new android.widget.HorizontalScrollView(this);
        ctrlScroll.setHorizontalScrollBarEnabled(false);
        nativeCtrlRow = new LinearLayout(this);
        nativeCtrlRow.setOrientation(LinearLayout.HORIZONTAL);
        nativeCtrlRow.setPadding(0, 0, 0, dp(12));

        playPauseBtn = makePillBtn("暂停");
        playPauseBtn.setOnClickListener(v -> toggleNativePlayPause());
        nativeCtrlRow.addView(playPauseBtn);

        Button b15 = makePillBtn("-15s");
        addWithGap(nativeCtrlRow, b15);
        b15.setOnClickListener(v -> seekRelative(-15000));

        Button f15 = makePillBtn("+15s");
        addWithGap(nativeCtrlRow, f15);
        f15.setOnClickListener(v -> seekRelative(15000));

        speedBtn = makePillBtn("1.0x");
        addWithGap(nativeCtrlRow, speedBtn);
        speedBtn.setOnClickListener(v -> {
            speedIdx = (speedIdx + 1) % SPEEDS.length;
            applyPlaybackSpeed();
        });

        dualCamBtn = makePillBtn("双机位同屏");
        dualCamBtn.setVisibility(View.GONE);
        addWithGap(nativeCtrlRow, dualCamBtn);
        dualCamBtn.setOnClickListener(v -> toggleDualCamera());

        Button fullBtn = makePillBtn("横屏全屏");
        UiChrome.stylePill(fullBtn, true, true);
        addWithGap(nativeCtrlRow, fullBtn);
        fullBtn.setOnClickListener(v -> toggleNativeFullscreen());

        ctrlScroll.addView(nativeCtrlRow);
        infoBox.addView(ctrlScroll);

        streamSwitchRow = new LinearLayout(this);
        streamSwitchRow.setOrientation(LinearLayout.HORIZONTAL);
        streamSwitchRow.setPadding(0, 0, 0, dp(12));
        streamSwitchRow.setVisibility(View.GONE);
        infoBox.addView(streamSwitchRow);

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
        tabInfoScroll.addView(infoBox);
        workbenchBody.addView(tabInfoScroll);

        // Tab 1: 时间戳随记工作台（边看边记 [mm:ss]，点击时间跳回对应秒数）
        tabNotesPanel = new LinearLayout(this);
        tabNotesPanel.setOrientation(LinearLayout.VERTICAL);
        tabNotesPanel.setPadding(dp(14), dp(12), dp(14), dp(16));
        tabNotesPanel.setVisibility(View.GONE);

        LinearLayout noteCompose = new LinearLayout(this);
        noteCompose.setOrientation(LinearLayout.HORIZONTAL);
        noteCompose.setGravity(Gravity.CENTER_VERTICAL);

        noteInput = new EditText(this);
        noteInput.setHint("记一条带当前时间点的课堂笔记…");
        noteInput.setHintTextColor(0xFF6B7280);
        noteInput.setTextColor(0xFFF5F5F7);
        noteInput.setTextSize(13.5f);
        noteInput.setPadding(dp(12), dp(9), dp(12), dp(9));
        GradientDrawable inpBg = new GradientDrawable();
        inpBg.setColor(0xFF1C1E26);
        inpBg.setCornerRadius(dp(12));
        noteInput.setBackground(inpBg);
        noteCompose.addView(noteInput, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));

        Button saveNoteBtn = makePillBtn("记时间戳");
        UiChrome.stylePill(saveNoteBtn, true, true);
        addWithGap(noteCompose, saveNoteBtn);
        saveNoteBtn.setOnClickListener(v -> addTimestampedNote());
        tabNotesPanel.addView(noteCompose);

        ScrollView notesScroll = new ScrollView(this);
        notesListBox = new LinearLayout(this);
        notesListBox.setOrientation(LinearLayout.VERTICAL);
        notesListBox.setPadding(0, dp(10), 0, dp(16));
        notesScroll.addView(notesListBox);
        tabNotesPanel.addView(notesScroll, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        rebuildNotesList();
        workbenchBody.addView(tabNotesPanel);

        // Tab 2: 本课课件伴读列表
        tabCwScroll = new ScrollView(this);
        tabCwScroll.setVisibility(View.GONE);
        cwListBox = new LinearLayout(this);
        cwListBox.setOrientation(LinearLayout.VERTICAL);
        cwListBox.setPadding(dp(14), dp(12), dp(14), dp(20));
        tabCwScroll.addView(cwListBox);
        rebuildCoursewareList();
        workbenchBody.addView(tabCwScroll);

        nativeShell.addView(workbenchBody, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        selectWorkbenchTab(0);
    }

    private void selectWorkbenchTab(int idx) {
        activeWorkbenchTab = idx;
        UiChrome.stylePill(tabInfoBtn, idx == 0, true);
        UiChrome.stylePill(tabNotesBtn, idx == 1, true);
        UiChrome.stylePill(tabCwBtn, idx == 2, true);
        if (tabInfoScroll != null) tabInfoScroll.setVisibility(idx == 0 ? View.VISIBLE : View.GONE);
        if (tabNotesPanel != null) tabNotesPanel.setVisibility(idx == 1 ? View.VISIBLE : View.GONE);
        if (tabCwScroll != null) tabCwScroll.setVisibility(idx == 2 ? View.VISIBLE : View.GONE);
    }

    private void addTimestampedNote() {
        String txt = noteInput == null ? "" : noteInput.getText().toString().trim();
        if (txt.isEmpty()) {
            Toast.makeText(this, "先输入一句课堂重点再记录", Toast.LENGTH_SHORT).show();
            return;
        }
        int sec = (videoView != null && showingNativeVideo) ? Math.max(0, videoView.getCurrentPosition() / 1000) : 0;
        String stamp = formatMs(sec * 1000);
        try {
            JSONObject item = new JSONObject();
            item.put("courseId", courseId);
            item.put("courseName", courseName.isEmpty() ? titleText : courseName);
            item.put("lectureTitle", titleText);
            item.put("timeSec", sec);
            item.put("stamp", stamp);
            item.put("text", txt);
            item.put("createdAt", System.currentTimeMillis());
            liveNotesList.add(0, item);
            persistPendingLiveNote(item);
            if (noteInput != null) noteInput.setText("");
            rebuildNotesList();
            Toast.makeText(this, "已记录 [" + stamp + "] 并同步至随记本", Toast.LENGTH_SHORT).show();
        } catch (Throwable ignored) { }
    }

    private void persistPendingLiveNote(JSONObject note) {
        try {
            SharedPreferences sp = getSharedPreferences(PREF_LIVE_NOTES, MODE_PRIVATE);
            String cur = sp.getString(KEY_PENDING_NOTES, "[]");
            JSONArray arr = new JSONArray(cur.isEmpty() ? "[]" : cur);
            arr.put(note);
            sp.edit().putString(KEY_PENDING_NOTES, arr.toString()).apply();
        } catch (Throwable ignored) { }
    }

    private void rebuildNotesList() {
        if (notesListBox == null) return;
        notesListBox.removeAllViews();
        if (liveNotesList.isEmpty()) {
            TextView empty = new TextView(this);
            empty.setText("还没有课堂时间戳随记 · 输入重点点「记时间戳」自动带入当前秒数，后续轻点时间点即可回跳对应画面。");
            empty.setTextColor(0xFF6B7280);
            empty.setTextSize(13);
            empty.setPadding(dp(4), dp(14), dp(4), dp(10));
            notesListBox.addView(empty);
            return;
        }
        for (JSONObject n : liveNotesList) {
            final int sec = n.optInt("timeSec", -1);
            String stamp = n.optString("stamp", sec >= 0 ? formatMs(sec * 1000) : "");
            String body = n.optString("text", n.optString("body", n.optString("title", "")));

            LinearLayout card = new LinearLayout(this);
            card.setOrientation(LinearLayout.HORIZONTAL);
            card.setGravity(Gravity.CENTER_VERTICAL);
            card.setPadding(dp(12), dp(10), dp(12), dp(10));
            GradientDrawable cbg = new GradientDrawable();
            cbg.setColor(0xFF161820);
            cbg.setCornerRadius(dp(12));
            card.setBackground(cbg);

            if (!stamp.isEmpty() && sec >= 0) {
                TextView pill = new TextView(this);
                pill.setText(stamp);
                pill.setTextColor(0xFF60A5FA);
                pill.setTextSize(12);
                pill.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
                pill.setPadding(dp(8), dp(4), dp(8), dp(4));
                GradientDrawable pbg = new GradientDrawable();
                pbg.setColor(0x26409CFF);
                pbg.setCornerRadius(dp(8));
                pill.setBackground(pbg);
                pill.setOnClickListener(v -> {
                    if (videoView != null && showingNativeVideo) {
                        videoView.seekTo(sec * 1000);
                        syncDualCamPosition(sec * 1000);
                        flashHud("跳转至 " + stamp);
                    }
                });
                card.addView(pill);
            }

            TextView tv = new TextView(this);
            tv.setText(body);
            tv.setTextColor(0xFFE5E7EB);
            tv.setTextSize(13.5f);
            tv.setPadding(dp(10), 0, 0, 0);
            card.addView(tv, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));

            LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            clp.bottomMargin = dp(8);
            notesListBox.addView(card, clp);
        }
    }

    private void rebuildCoursewareList() {
        if (cwListBox == null) return;
        cwListBox.removeAllViews();
        if (coursewareItems.isEmpty()) {
            TextView empty = new TextView(this);
            empty.setText("暂无本课已缓存课件 · 在课程详情页点「离线缓存」后，看回放时即可在这里直接伴读 PPT / PDF。");
            empty.setTextColor(0xFF6B7280);
            empty.setTextSize(13);
            empty.setPadding(dp(4), dp(14), dp(4), dp(10));
            cwListBox.addView(empty);
            return;
        }
        for (final JSONObject f : coursewareItems) {
            final String name = f.optString("name", "课件");
            final String path = f.optString("localPath", "");
            final String key = f.optString("key", name);
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setPadding(dp(12), dp(11), dp(12), dp(11));
            GradientDrawable rbg = new GradientDrawable();
            rbg.setColor(0xFF161820);
            rbg.setCornerRadius(dp(12));
            row.setBackground(rbg);

            TextView nv = new TextView(this);
            nv.setText(name);
            nv.setTextColor(0xFFF5F5F7);
            nv.setTextSize(13.5f);
            nv.setSingleLine(true);
            nv.setEllipsize(android.text.TextUtils.TruncateAt.MIDDLE);
            row.addView(nv, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));

            Button openBtn = makePillBtn("打开");
            UiChrome.stylePill(openBtn, true, true);
            addWithGap(row, openBtn);
            openBtn.setOnClickListener(v -> {
                if (path.isEmpty()) return;
                Intent pi = new Intent(this, FilePreviewActivity.class);
                pi.putExtra("localFilePath", path);
                pi.putExtra("fileName", name);
                pi.putExtra("fileKey", key);
                pi.putExtra("courseId", courseId);
                pi.putExtra("courseName", courseName.isEmpty() ? titleText : courseName);
                startActivity(pi);
            });

            LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            rlp.bottomMargin = dp(8);
            cwListBox.addView(row, rlp);
        }
    }

    private int calc169Height() {
        int screenW = Math.min(getResources().getDisplayMetrics().widthPixels,
                getResources().getDisplayMetrics().heightPixels);
        return Math.max(dp(210), Math.round(screenW * 9f / 16f));
    }

    private void addWithGap(LinearLayout row, View v) {
        if (row == null || v == null) return;
        if (v.getParent() instanceof ViewGroup) {
            ((ViewGroup) v.getParent()).removeView(v);
        }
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
        sb.append("手势提示：双击左右 ±15s · 横滑拖进度 · 左滑调亮度 · 右滑调音量");
        metaTextView.setText(sb.toString());
    }

    private void toggleNativePlayPause() {
        if (videoView == null) return;
        try {
            if (videoView.isPlaying()) {
                videoView.pause();
                if (dualCamEnabled && dualCamVideo != null) {
                    try { dualCamVideo.pause(); } catch (Throwable ignored) { }
                }
                if (playPauseBtn != null) playPauseBtn.setText("播放");
                if (ovPlayBtn != null) ovPlayBtn.setText("▶");
            } else {
                videoView.start();
                if (dualCamEnabled && dualCamVideo != null) {
                    try { dualCamVideo.start(); } catch (Throwable ignored) { }
                }
                if (playPauseBtn != null) playPauseBtn.setText("暂停");
                if (ovPlayBtn != null) ovPlayBtn.setText("⏸");
            }
        } catch (Throwable ignored) { }
    }

    private void seekRelative(int deltaMs) {
        if (videoView == null) return;
        try {
            int pos = videoView.getCurrentPosition();
            int dur = videoView.getDuration();
            int next = Math.max(0, pos + deltaMs);
            if (dur > 0) next = Math.min(dur - 500, next);
            videoView.seekTo(next);
            syncDualCamPosition(next);
        } catch (Throwable ignored) { }
    }

    private void rebuildStreamButtons() {
        if (streamSwitchRow == null) return;
        streamSwitchRow.removeAllViews();
        if (dualCamBtn != null) {
            dualCamBtn.setVisibility(detectedStreams.size() >= 2 ? View.VISIBLE : View.GONE);
            UiChrome.stylePill(dualCamBtn, dualCamEnabled, true);
        }
        if (detectedStreams.size() <= 1) {
            streamSwitchRow.setVisibility(View.GONE);
            return;
        }
        streamSwitchRow.setVisibility(View.VISIBLE);
        for (int i = 0; i < detectedStreams.size(); i++) {
            final int idx = i;
            Button b = makePillBtn(detectedStreams.get(i)[1]);
            if (i == currentStreamIdx) UiChrome.stylePill(b, true, true);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            if (i > 0) lp.leftMargin = dp(8);
            b.setOnClickListener(v -> openNativeVideo(idx));
            streamSwitchRow.addView(b, lp);
        }
    }

    private void toggleDualCamera() {
        if (detectedStreams.size() < 2) return;
        dualCamEnabled = !dualCamEnabled;
        if (dualCamBtn != null) UiChrome.stylePill(dualCamBtn, dualCamEnabled, true);
        if (!dualCamEnabled) {
            stopDualCam();
            return;
        }
        secondaryStreamIdx = (currentStreamIdx == 0) ? 1 : 0;
        startDualCam(secondaryStreamIdx);
    }

    private void startDualCam(int idx) {
        if (dualCamBox == null || idx < 0 || idx >= detectedStreams.size()) return;
        String url = detectedStreams.get(idx)[0];
        String lbl = detectedStreams.get(idx)[1];
        dualCamLabel.setText(lbl + " · 点此互换");
        dualCamBox.setVisibility(View.VISIBLE);
        dualCamBox.bringToFront();
        try {
            if (dualCamVideo != null) {
                try { dualCamVideo.stopPlayback(); } catch (Throwable ignored) { }
                dualCamBox.removeView(dualCamVideo);
                dualCamVideo = null;
            }
            dualCamVideo = new VideoView(this);
            dualCamVideo.setZOrderMediaOverlay(true);
            dualCamBox.addView(dualCamVideo, 0, new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            dualCamVideo.setOnPreparedListener(mp -> {
                try {
                    mp.setVolume(0f, 0f); // 小窗静音，主屏发声，绝不回音
                    if (videoView != null && videoView.getCurrentPosition() > 0) {
                        mp.seekTo(videoView.getCurrentPosition());
                    }
                    mp.start();
                } catch (Throwable ignored) { }
            });
            dualCamVideo.setVideoURI(Uri.parse(url), buildAuthHeaders());
            dualCamVideo.start();
        } catch (Throwable ignored) { }
    }

    private void stopDualCam() {
        if (dualCamVideo != null) {
            try { dualCamVideo.stopPlayback(); } catch (Throwable ignored) { }
            if (dualCamBox != null) dualCamBox.removeView(dualCamVideo);
            dualCamVideo = null;
        }
        if (dualCamBox != null) dualCamBox.setVisibility(View.GONE);
    }

    private void swapDualCamera() {
        if (detectedStreams.size() < 2) return;
        int oldMain = currentStreamIdx;
        int nextMain = secondaryStreamIdx;
        secondaryStreamIdx = oldMain;
        openNativeVideo(nextMain);
        if (dualCamEnabled) startDualCam(secondaryStreamIdx);
        flashHud("已切换主画面：" + detectedStreams.get(nextMain)[1]);
    }

    private void syncDualCamPosition(int posMs) {
        if (dualCamEnabled && dualCamVideo != null) {
            try { dualCamVideo.seekTo(posMs); } catch (Throwable ignored) { }
        }
    }

    private void openNativeVideo(final int index) {
        if (detectedStreams.isEmpty()) {
            updatePosterState();
            return;
        }
        currentStreamIdx = Math.max(0, Math.min(detectedStreams.size() - 1, index));
        final String streamUrl = detectedStreams.get(currentStreamIdx)[0];

        showingNativeVideo = true;
        showingWebFallback = false;
        if (noStreamHintRunnable != null) mainHandler.removeCallbacks(noStreamHintRunnable);
        if (web != null) {
            try {
                web.evaluateJavascript("document.querySelectorAll('video,audio').forEach(function(m){try{m.pause();m.muted=true;}catch(e){}})", null);
            } catch (Throwable ignored) { }
            web.onPause();
            web.setVisibility(View.INVISIBLE);
        }
        ensureNativeShell();
        nativeShell.setVisibility(View.VISIBLE);
        nativeShell.bringToFront();
        if (stagePoster != null) stagePoster.setVisibility(View.GONE);
        updateModeBarBtn();
        updateWebStatusText();
        rebuildStreamButtons();

        if (videoView != null) {
            try { videoView.stopPlayback(); } catch (Throwable ignored) { }
            nativeVideoBox.removeView(videoView);
            videoView = null;
            activeMediaPlayer = null;
        }

        videoView = new VideoView(this);
        nativeVideoBox.addView(videoView, 0, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT, Gravity.CENTER));
        setOverlayVisible(true);

        videoView.setOnPreparedListener(mp -> {
            activeMediaPlayer = mp;
            applyPlaybackSpeed();
            if (playPauseBtn != null) playPauseBtn.setText("暂停");
            if (ovPlayBtn != null) ovPlayBtn.setText("⏸");
            try { mp.start(); } catch (Throwable ignored) { }
            startProgressTicker();
            scheduleAutoHideOverlay();
            if (dualCamEnabled && detectedStreams.size() >= 2) {
                secondaryStreamIdx = (currentStreamIdx == 0) ? 1 : 0;
                startDualCam(secondaryStreamIdx);
            }
        });

        videoView.setOnErrorListener((mp, what, extra) -> {
            showingNativeVideo = false;
            stopProgressTicker();
            stopDualCam();
            if (stagePoster != null) {
                stagePoster.setVisibility(View.VISIBLE);
                posterSpinner.setVisibility(View.GONE);
                posterActions.setVisibility(View.VISIBLE);
                posterBadge.setText("该线路解码受限");
                posterSub.setText("可尝试切换其他机位，或点「切入网页播放」使用满宽抽离视口。");
            }
            return true;
        });

        try {
            videoView.setVideoURI(Uri.parse(streamUrl), buildAuthHeaders());
            videoView.requestFocus();
            videoView.start();
        } catch (Throwable t) {
            showingNativeVideo = false;
            updatePosterState();
        }
    }

    private void applyPlaybackSpeed() {
        float sp = SPEEDS[speedIdx];
        String label = sp + "x";
        if (speedBtn != null) speedBtn.setText(label);
        if (ovSpeedBtn != null) ovSpeedBtn.setText(label);
        if (activeMediaPlayer != null && Build.VERSION.SDK_INT >= 23) {
            try {
                PlaybackParams params = activeMediaPlayer.getPlaybackParams();
                params.setSpeed(sp);
                activeMediaPlayer.setPlaybackParams(params);
            } catch (Throwable ignored) { }
        }
    }

    private void toggleNativeFullscreen() {
        if (nativeVideoBox == null) return;
        isNativeFullscreen = !isNativeFullscreen;
        if (isNativeFullscreen) {
            if (topBar != null) topBar.setVisibility(View.GONE);
            if (workbenchSegBar != null) workbenchSegBar.setVisibility(View.GONE);
            if (workbenchBody != null) workbenchBody.setVisibility(View.GONE);
            nativeVideoBox.setLayoutParams(new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            if (ovFullBtn != null) ovFullBtn.setText("退出");
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
            setImmersiveFullscreen(true);
        } else {
            if (topBar != null) topBar.setVisibility(View.VISIBLE);
            if (workbenchSegBar != null) workbenchSegBar.setVisibility(View.VISIBLE);
            if (workbenchBody != null) workbenchBody.setVisibility(View.VISIBLE);
            nativeVideoBox.setLayoutParams(new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, calc169Height()));
            if (ovFullBtn != null) ovFullBtn.setText("全屏");
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
            setImmersiveFullscreen(false);
        }
    }

    private void toggleWebOverviewScale() {
        if (web == null) return;
        webOverviewMode = !webOverviewMode;
        web.getSettings().setLoadWithOverviewMode(webOverviewMode);
        if (webScaleBtn != null) UiChrome.stylePill(webScaleBtn, webOverviewMode, true);
        web.reload();
        updateWebStatusText();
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
                injectStreamSniffer(view);
                if (!webOverviewMode) injectCinemaReflow(view);
                updatePosterState();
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

        web.setVisibility(View.INVISIBLE);
        stageArea.addView(web, 0, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    /** 方案 A 后台静默抓流：在用户无感知的情况下通过隐藏 WebView 捕获直连流与元数据 */
    private void startHeadlessSniff(String targetUrl) {
        ensureWebView();
        web.setVisibility(View.INVISIBLE);
        web.onResume();
        syncCookiesToHost(targetUrl);
        web.loadUrl(targetUrl, buildAuthHeaders());
        scheduleNoStreamHint();
    }

    /** 方案 B 网页互动兜底：切出隐藏 WebView 并执行视频 Portal 满宽抽离或等比缩放 */
    private void openWebFallback(final String targetUrl) {
        if (isNativeFullscreen) toggleNativeFullscreen();
        showingNativeVideo = false;
        showingWebFallback = true;
        stopProgressTicker();
        stopDualCam();
        if (videoView != null) {
            try { videoView.stopPlayback(); } catch (Throwable ignored) { }
        }
        if (nativeShell != null) nativeShell.setVisibility(View.GONE);
        ensureWebView();
        web.onResume();
        web.setVisibility(View.VISIBLE);
        web.bringToFront();
        updateModeBarBtn();
        updateWebStatusText();

        String existing = web.getUrl();
        boolean alreadyLoaded = existing != null && !existing.isEmpty() && !"about:blank".equals(existing);
        if (alreadyLoaded) {
            try {
                web.evaluateJavascript("document.querySelectorAll('video,audio').forEach(function(m){try{m.muted=false;}catch(e){}})", null);
            } catch (Throwable ignored) { }
            injectStreamSniffer(web);
            if (!webOverviewMode) injectCinemaReflow(web);
        } else if (targetUrl != null && !targetUrl.isEmpty()) {
            syncCookiesToHost(targetUrl);
            web.loadUrl(targetUrl, buildAuthHeaders());
        }
    }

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
     * 方案 B 播放器节点 Portal 满宽抽离 + 60 层祖先链展开 + AI 浮球屏蔽：
     * 当处于网页播放兜底模式时，将视频节点/播放器容器直接提升至 100vw × 16:9 顶层黑底舞台，彻底消灭 130px 窄白条。
     */
    private void injectCinemaReflow(WebView view) {
        String js = "(function(){"
                + "var vp=document.querySelector('meta[name=viewport]');"
                + "if(!vp){vp=document.createElement('meta');vp.name='viewport';if(document.head)document.head.appendChild(vp);}"
                + "if(vp)vp.content='width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no';"
                + "var st=document.getElementById('gc-live-cinema');"
                + "if(!st && document.head){st=document.createElement('style');st.id='gc-live-cinema';document.head.appendChild(st);}"
                + "if(st){st.textContent='html,body{margin:0!important;padding:0!important;width:100vw!important;min-width:0!important;max-width:100vw!important;overflow-x:hidden!important;background:#0a0b0e!important;color:#f5f5f7!important;box-sizing:border-box!important}"
                + ".fullscreen-left,.full-screen-left,.activity-sidebar,.left-sidebar,.left-panel,.sidebar-container,.course-sidebar,.mobile-tip,.browser-tip,.browser-warning,.unsupported-browser,.not-support-tip,[class*=ai-assistant],[class*=chatbot],[class*=robot-float],[class*=ai-robot],[class*=float-robot],[id*=ai-chat],[id*=robot]{display:none!important;width:0!important;visibility:hidden!important;pointer-events:none!important}"
                + ".fullscreen-right,.full-screen-right,.activity-right,.full-screen-mode-main,.full-screen-mode-content,.learning-activity-content,.activity-content,.activity-body,.live-activity-body,.classroom-live,.live-detail,.live-container{width:100%!important;max-width:100vw!important;min-width:0!important;margin-left:0!important;margin-right:0!important;left:0!important;right:0!important;flex:none!important;background:#0a0b0e!important;box-sizing:border-box!important}"
                + "#gc-video-portal{position:fixed!important;top:0!important;left:0!important;width:100vw!important;height:56.25vw!important;min-height:205px!important;background:#000!important;z-index:2147483000!important;display:flex!important;align-items:center!important;justify-content:center!important}"
                + "#gc-video-portal video,#gc-video-portal iframe{width:100%!important;height:100%!important;max-width:100%!important;max-height:100%!important;border:0!important;object-fit:contain!important;background:#000!important}"
                + "video{width:100%!important;max-width:100vw!important;height:auto!important;min-height:205px!important;max-height:60vw!important;aspect-ratio:16/9!important;object-fit:contain!important;background:#000!important}';}"
                + "function isDarkBg(bg){"
                + "  var m=String(bg||'').match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);"
                + "  if(!m)return false;var a=m[4]===undefined?1:parseFloat(m[4]);"
                + "  return a>0.7 && (+m[1])<34 && (+m[2])<34 && (+m[3])<34;"
                + "}"
                + "function hideEl(el){"
                + "  el.style.setProperty('display','none','important');"
                + "  el.style.setProperty('visibility','hidden','important');"
                + "  el.style.setProperty('width','0','important');"
                + "  el.style.setProperty('pointer-events','none','important');"
                + "}"
                + "function expandChain(anchor){"
                + "  var vw=window.innerWidth||390;var cur=anchor,guard=0;"
                + "  while(cur && cur!==document.documentElement && guard++<60){"
                + "    cur.setAttribute('data-gc-keep','1');"
                + "    if(cur!==document.body){"
                + "      var r=cur.getBoundingClientRect();var cs=getComputedStyle(cur);"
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
                + "        cur.style.setProperty('box-sizing','border-box','important');"
                + "      }"
                + "    }"
                + "    cur=cur.parentElement;"
                + "  }"
                + "}"
                + "function portalExtract(media){"
                + "  if(!media||media.closest('#gc-video-portal'))return;"
                + "  var r=media.getBoundingClientRect();"
                + "  var vw=window.innerWidth||390;"
                + "  if(r.width>10 && r.width<vw*0.86){"
                + "    var p=document.getElementById('gc-video-portal');"
                + "    if(!p){p=document.createElement('div');p.id='gc-video-portal';document.body.appendChild(p);}"
                + "    p.innerHTML='';p.appendChild(media);"
                + "    if(media.tagName==='VIDEO'){media.controls=true;media.playsInline=true;}"
                + "    document.body.style.setProperty('padding-top','calc(56.25vw + 12px)','important');"
                + "  }"
                + "}"
                + "function cleanDom(){"
                + "  var vw=window.innerWidth||390,vh=window.innerHeight||800;"
                + "  var h169=Math.max(205,Math.round(vw*9/16));"
                + "  var allFix=document.querySelectorAll('div,button,a,span,img,section,aside,figure,iframe');"
                + "  for(var k=0;k<allFix.length;k++){"
                + "    var fx=allFix[k];if(fx.querySelector && fx.querySelector('video'))continue;"
                + "    var metaStr=String(fx.className||'')+' '+String(fx.id||'')+' '+String(fx.getAttribute('alt')||'')+' '+String(fx.getAttribute('title')||'');"
                + "    if(/robot|ai-?assist|chatbot|xiaochang|smart-?qa|float-?ai/i.test(metaStr)){hideEl(fx);continue;}"
                + "    var fcs=getComputedStyle(fx);"
                + "    if(fcs.position==='fixed' && fx.id!=='gc-video-portal'){"
                + "      var fr=fx.getBoundingClientRect();"
                + "      if(fr.width>=16 && fr.width<=170 && fr.height>=16 && fr.height<=170 && fr.bottom>=(vh-260) && fr.right>=(vw-160)){hideEl(fx);}"
                + "    }"
                + "  }"
                + "  var mediaNodes=document.querySelectorAll('video,iframe,.video-js,.prism-player,.dplayer,.xgplayer,.player-container,[class*=live-player]');"
                + "  for(var m=0;m<mediaNodes.length;m++){"
                + "    var mn=mediaNodes[m];"
                + "    if(mn.tagName==='VIDEO'||(mn.tagName==='IFRAME'&&/live|player|video|stream|play/i.test(mn.src||''))){portalExtract(mn);}"
                + "    mn.style.setProperty('width','100%','important');"
                + "    mn.style.setProperty('max-width','100vw','important');"
                + "    mn.style.setProperty('height',h169+'px','important');"
                + "    expandChain(mn);"
                + "  }"
                + "  var allBlocks=document.querySelectorAll('div,section,table,ul,dl');"
                + "  for(var b=0;b<allBlocks.length;b++){"
                + "    var blk=allBlocks[b];var br=blk.getBoundingClientRect();"
                + "    if(br.height>=160 && br.width>=40 && br.width<vw*0.86 && isDarkBg(getComputedStyle(blk).backgroundColor)){"
                + "      blk.style.setProperty('width','100%','important');blk.style.setProperty('height',h169+'px','important');expandChain(blk);"
                + "    }"
                + "    var bt=(blk.innerText||'').trim();"
                + "    if(bt.length>4 && bt.length<900 && (bt.indexOf('主讲人')>-1||bt.indexOf('活动时间')>-1||bt.indexOf('活动类型')>-1||bt.indexOf('Host')>-1)){"
                + "      expandChain(blk);blk.style.setProperty('overflow','visible','important');blk.style.setProperty('white-space','normal','important');"
                + "    }"
                + "  }"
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
                + "window.__GC_LIVE_RUN__=cleanDom;cleanDom();"
                + "if(!window.__GC_LIVE_OBS__){"
                + "  window.__GC_LIVE_OBS__=1;var raf=0;"
                + "  var sched=function(){if(raf)return;raf=requestAnimationFrame(function(){raf=0;try{window.__GC_LIVE_RUN__();}catch(e){}});};"
                + "  var obs=new MutationObserver(sched);obs.observe(document.documentElement,{childList:true,subtree:true});"
                + "  window.addEventListener('hashchange',sched);window.addEventListener('resize',sched);"
                + "  var ticks=0;var iv=setInterval(function(){try{window.__GC_LIVE_RUN__();}catch(e){}if(++ticks>=24)clearInterval(iv);},650);"
                + "}"
                + "})();";
        try { view.evaluateJavascript(js, null); } catch (Throwable ignored) { }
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
            if (!sessionId.isEmpty()) cm.setCookie(origin, "session=" + sessionId + "; Path=/");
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
        b.setPadding(dp(8), dp(4), dp(8), dp(4));
        return b;
    }

    private Button makePillBtn(String text) {
        Button b = new Button(this);
        b.setText(text);
        UiChrome.stylePill(b, false, true);
        return b;
    }

    private Button makeTabPill(String text) {
        Button b = new Button(this);
        b.setText(text);
        b.setTextSize(12.5f);
        UiChrome.stylePill(b, false, true);
        return b;
    }

    private static String formatMs(int ms) {
        int totalSec = Math.max(0, ms / 1000);
        int h = totalSec / 3600;
        int m = (totalSec % 3600) / 60;
        int s = totalSec % 60;
        if (h > 0) return String.format(Locale.US, "%d:%02d:%02d", h, m, s);
        return String.format(Locale.US, "%02d:%02d", m, s);
    }

    private static String safeStr(String s) { return s == null ? "" : s.trim(); }

    private int dp(int v) {
        return (int) (v * getResources().getDisplayMetrics().density + 0.5f);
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
    public void onMultiWindowModeChanged(boolean isInMultiWindowMode, Configuration newConfig) {
        super.onMultiWindowModeChanged(isInMultiWindowMode, newConfig);
        if (inPipMode) return;
        // Flyme 自由小窗 5.0 紧凑适配：小窗时压紧顶栏并动态校准 16:9 高度
        if (topBar != null) topBar.setPadding(dp(6), dp(isInMultiWindowMode ? 4 : 10), dp(6), dp(isInMultiWindowMode ? 4 : 10));
        if (nativeVideoBox != null && !isNativeFullscreen) {
            nativeVideoBox.setLayoutParams(new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, calc169Height()));
        }
    }

    @Override
    public void onPictureInPictureModeChanged(boolean isInPictureInPictureMode, Configuration newConfig) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig);
        inPipMode = isInPictureInPictureMode;
        if (topBar != null) topBar.setVisibility(isInPictureInPictureMode ? View.GONE : (isNativeFullscreen ? View.GONE : View.VISIBLE));
        if (workbenchSegBar != null) workbenchSegBar.setVisibility(isInPictureInPictureMode ? View.GONE : (isNativeFullscreen ? View.GONE : View.VISIBLE));
        if (workbenchBody != null) workbenchBody.setVisibility(isInPictureInPictureMode ? View.GONE : (isNativeFullscreen ? View.GONE : View.VISIBLE));
        if (nativeVideoBox != null) {
            nativeVideoBox.setLayoutParams(new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    (isInPictureInPictureMode || isNativeFullscreen) ? ViewGroup.LayoutParams.MATCH_PARENT : calc169Height()));
        }
        if (cinemaOverlay != null) cinemaOverlay.setVisibility(isInPictureInPictureMode ? View.GONE : (overlayVisible ? View.VISIBLE : View.GONE));
        if (dualCamBox != null && dualCamEnabled) dualCamBox.setVisibility(isInPictureInPictureMode ? View.GONE : View.VISIBLE);
        if (webStatusBar != null) {
            webStatusBar.setVisibility(isInPictureInPictureMode ? View.GONE : (showingWebFallback ? View.VISIBLE : View.GONE));
        }
        if (isInPictureInPictureMode) registerPipReceiver();
        else unregisterPipReceiver();
    }

    private void registerPipReceiver() {
        if (pipControlReceiver != null) return;
        pipControlReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null) return;
                String cmd = intent.getStringExtra(EXTRA_PIP_CMD);
                if ("rew".equals(cmd)) {
                    if (showingNativeVideo && videoView != null) seekRelative(-15000);
                    else if (web != null) web.evaluateJavascript("var v=document.querySelector('video');if(v)v.currentTime=Math.max(0,v.currentTime-15);", null);
                } else if ("toggle".equals(cmd)) {
                    if (showingNativeVideo && videoView != null) {
                        toggleNativePlayPause();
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
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(pipControlReceiver, f, Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(pipControlReceiver, f);
    }

    private void unregisterPipReceiver() {
        if (pipControlReceiver != null) {
            try { unregisterReceiver(pipControlReceiver); } catch (Throwable ignored) { }
            pipControlReceiver = null;
        }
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
        if (showingWebFallback && web != null && web.canGoBack()) {
            web.goBack();
            return;
        }
        if (showingWebFallback) {
            userForcedWeb = false;
            showNativeStage();
            if (!detectedStreams.isEmpty()) openNativeVideo(currentStreamIdx);
            return;
        }
        super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        unregisterPipReceiver();
        stopProgressTicker();
        stopDualCam();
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
