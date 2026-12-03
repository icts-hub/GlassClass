package com.glassclass.app;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.pdf.PdfRenderer;
import android.os.Bundle;
import android.os.ParcelFileDescriptor;
import android.util.Base64;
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
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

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
import java.util.List;
import java.util.Map;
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

    private FrameLayout contentArea;
    private ProgressBar loadingBar;
    private TextView statusText;
    private WebView web;
    private final List<Bitmap> pdfBitmaps = new ArrayList<>();
    private File tempPreviewFile;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        final String fileName = getIntent().getStringExtra("fileName");
        final String baseUrl = getIntent().getStringExtra("baseUrl");
        final String cookies = getIntent().getStringExtra("cookies");
        final String sessionId = getIntent().getStringExtra("sessionId");
        final String previewJson = getIntent().getStringExtra("previewJson");

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xFF0E0E0E);

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(10), dp(36), dp(10), dp(10));
        bar.setBackgroundColor(0xFF141414);

        Button backBtn = new Button(this);
        backBtn.setText("← 返回");
        backBtn.setAllCaps(false);
        backBtn.setTextColor(0xFFF6F6F3);
        backBtn.setBackgroundColor(Color.TRANSPARENT);
        backBtn.setOnClickListener(v -> finish());
        bar.addView(backBtn);

        TextView titleView = new TextView(this);
        titleView.setText(fileName == null || fileName.isEmpty() ? "文件预览" : fileName);
        titleView.setTextColor(0xFFF6F6F3);
        titleView.setTextSize(15);
        titleView.setTypeface(null, Typeface.BOLD);
        titleView.setSingleLine(true);
        titleView.setEllipsize(android.text.TextUtils.TruncateAt.MIDDLE);
        titleView.setPadding(dp(6), 0, dp(8), 0);
        bar.addView(titleView, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));

        contentArea = new FrameLayout(this);
        contentArea.setBackgroundColor(0xFF0E0E0E);

        loadingBar = new ProgressBar(this);
        contentArea.addView(loadingBar, new FrameLayout.LayoutParams(dp(40), dp(40), Gravity.CENTER));

        statusText = new TextView(this);
        statusText.setText("正在加载预览…");
        statusText.setTextColor(0xFFA0A09A);
        statusText.setTextSize(13);
        statusText.setGravity(Gravity.CENTER);
        FrameLayout.LayoutParams slp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER);
        slp.topMargin = dp(56);
        contentArea.addView(statusText, slp);

        root.addView(bar);
        root.addView(contentArea, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(root);

        syncCookies(baseUrl, cookies);
        renderFromResolved(previewJson, fileName == null ? "" : fileName, baseUrl, cookies, sessionId);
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

                if (isPdf) {
                    runOnUiThread(() -> statusText.setText("正在渲染文档页面…"));
                    renderPdfFile(tempPreviewFile);
                } else if (isZip) {
                    String lowName = fileName.toLowerCase();
                    runOnUiThread(() -> statusText.setText("正在排版 Office 文档…"));
                    String html = lowName.endsWith(".pptx")
                            ? renderPptxToHtml(tempPreviewFile, fileName)
                            : renderDocxToHtml(tempPreviewFile, fileName);
                    runOnUiThread(() -> showRichDocHtml(html));
                } else {
                    runOnUiThread(() -> showError("该文档为旧版二进制格式（如 .doc/.ppt），服务端未提供在线转码，请点下载查看"));
                }
            } catch (Exception e) {
                runOnUiThread(() -> showError("文档预览失败：" + e.getMessage()));
            }
        }).start();
    }

    private void renderPdfFile(File pdfFile) throws Exception {
        ParcelFileDescriptor pfd = ParcelFileDescriptor.open(pdfFile, ParcelFileDescriptor.MODE_READ_ONLY);
        PdfRenderer renderer = new PdfRenderer(pfd);
        int count = Math.min(renderer.getPageCount(), 50);
        int targetW = Math.min(1440, getResources().getDisplayMetrics().widthPixels);
        final List<Bitmap> pages = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            PdfRenderer.Page page = renderer.openPage(i);
            float scale = (float) targetW / Math.max(1, page.getWidth());
            int h = Math.round(page.getHeight() * scale);
            Bitmap bmp = Bitmap.createBitmap(targetW, h, Bitmap.Config.ARGB_8888);
            bmp.eraseColor(Color.WHITE);
            page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
            page.close();
            pages.add(bmp);
        }
        int totalPages = renderer.getPageCount();
        renderer.close();
        pfd.close();

        runOnUiThread(() -> {
            if (isFinishing()) return;
            pdfBitmaps.addAll(pages);
            hideLoading();
            ScrollView sv = new ScrollView(this);
            sv.setBackgroundColor(0xFF1A1A1A);
            LinearLayout col = new LinearLayout(this);
            col.setOrientation(LinearLayout.VERTICAL);
            col.setPadding(dp(8), dp(8), dp(8), dp(16));
            for (Bitmap b : pages) {
                ImageView iv = new ImageView(this);
                iv.setImageBitmap(b);
                iv.setAdjustViewBounds(true);
                LinearLayout.LayoutParams ilp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                ilp.bottomMargin = dp(8);
                col.addView(iv, ilp);
            }
            if (totalPages > pages.size()) {
                TextView more = new TextView(this);
                more.setText("已预览前 " + pages.size() + " / " + totalPages + " 页，完整文件请下载查看");
                more.setTextColor(0xFFA0A09A);
                more.setGravity(Gravity.CENTER);
                more.setPadding(0, dp(8), 0, dp(16));
                col.addView(more);
            }
            sv.addView(col);
            contentArea.addView(sv, 0, new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        });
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
                + "body{margin:0;padding:18px 16px 40px;background:#f6f6f3;color:#141414;font:400 15px/1.75 -apple-system,sans-serif;word-break:break-word;}"
                + ".doc-title{font:700 18px/1.4 -apple-system,sans-serif;padding-bottom:12px;margin:0 0 16px;border-bottom:1px solid #e2e2dc;}"
                + "p{margin:0 0 10px;}"
                + ".img-wrap{margin:12px 0;text-align:center;}"
                + "img{max-width:100%;height:auto;border-radius:8px;box-shadow:0 2px 10px rgba(0,0,0,.08);}"
                + ".slide{background:#fff;border:1px solid #e2e2dc;border-radius:14px;padding:16px;margin-bottom:14px;box-shadow:0 2px 8px rgba(0,0,0,.04);}"
                + ".slide-num{font:700 11px/1 monospace;color:#e53224;letter-spacing:.08em;margin-bottom:10px;}"
                + "</style></head><body><h1 class='doc-title'>" + escHtml(title) + "</h1>" + bodyHtml + "</body></html>";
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
        initWebView();
        web.setBackgroundColor(0xFFF6F6F3);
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
        if (web != null) {
            try { web.destroy(); } catch (Throwable ignored) { }
        }
        for (Bitmap b : pdfBitmaps) {
            try { if (!b.isRecycled()) b.recycle(); } catch (Throwable ignored) { }
        }
        pdfBitmaps.clear();
        if (tempPreviewFile != null && tempPreviewFile.exists()) {
            try { tempPreviewFile.delete(); } catch (Throwable ignored) { }
        }
        super.onDestroy();
    }
}
