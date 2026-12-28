package com.glassclass.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/**
 * 原生实时相机扫码签到页：
 * 通过本地安全上下文（https://qr.glassclass.local）托管硬件加速后置摄像头流 +
 * WebView 原生 BarcodeDetector 实时识别二维码，支持手电筒与相册选图回退。
 */
public class QrScannerActivity extends Activity {
    private static final int REQ_CAM = 4101;
    private static final int REQ_ALBUM = 4102;
    private static final String SCANNER_ORIGIN = "https://qr.glassclass.local";
    private static final String SCANNER_URL = SCANNER_ORIGIN + "/scanner.html";

    private WebView web;
    private boolean finished = false;
    private boolean torchOn = false;
    private Button torchBtn;

    private class ScannerBridge {
        @JavascriptInterface
        public void onQrScanned(final String raw) {
            runOnUiThread(() -> {
                if (finished || raw == null || raw.trim().isEmpty()) return;
                finished = true;
                Intent out = new Intent();
                out.putExtra("qr_raw", raw.trim());
                setResult(RESULT_OK, out);
                finish();
            });
        }

        @JavascriptInterface
        public void onClose() {
            runOnUiThread(() -> finish());
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        UiChrome.setupSystemBars(this, true);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.BLACK);

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(8), dp(10), dp(8), dp(10));
        bar.setBackgroundColor(0xFF0A0A0C);
        UiChrome.applyTopInset(bar, 6);

        Button backBtn = new Button(this);
        backBtn.setText("← 返回");
        UiChrome.styleTextBtn(backBtn, true, true);
        backBtn.setOnClickListener(v -> finish());
        bar.addView(backBtn);

        TextView title = new TextView(this);
        title.setText("扫一扫签到");
        title.setTextColor(0xFFF5F5F7);
        title.setTextSize(16);
        title.setTypeface(null, Typeface.BOLD);
        title.setGravity(Gravity.CENTER);
        bar.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));

        torchBtn = new Button(this);
        torchBtn.setText("手电筒");
        UiChrome.styleTextBtn(torchBtn, false, true);
        torchBtn.setOnClickListener(v -> {
            torchOn = !torchOn;
            torchBtn.setText(torchOn ? "关灯" : "手电筒");
            if (web != null) {
                web.evaluateJavascript("window.__setTorch && window.__setTorch(" + torchOn + ")", null);
            }
        });
        bar.addView(torchBtn);

        Button albumBtn = new Button(this);
        albumBtn.setText("相册");
        UiChrome.styleTextBtn(albumBtn, true, true);
        albumBtn.setOnClickListener(v -> {
            try {
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                pick.setType("image/*");
                startActivityForResult(Intent.createChooser(pick, "选择二维码图片"), REQ_ALBUM);
            } catch (Exception ignored) { }
        });
        bar.addView(albumBtn);

        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setDomStorageEnabled(false);
        s.setAllowFileAccess(false);
        web.addJavascriptInterface(new ScannerBridge(), "ScannerHost");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request == null ? null : request.getUrl();
                if (u != null && "qr.glassclass.local".equals(u.getHost())) {
                    String path = u.getPath() == null ? "" : u.getPath();
                    if ("/qr-decoder.js".equals(path)) {
                        try {
                            return new WebResourceResponse("application/javascript", "utf-8", getAssets().open("qr-decoder.js"));
                        } catch (Exception e) {
                            return new WebResourceResponse("application/javascript", "utf-8",
                                    new ByteArrayInputStream("window.GlassQrDecoder=null;".getBytes(StandardCharsets.UTF_8)));
                        }
                    }
                    byte[] htmlBytes = buildScannerHtml().getBytes(StandardCharsets.UTF_8);
                    return new WebResourceResponse("text/html", "utf-8", new ByteArrayInputStream(htmlBytes));
                }
                return super.shouldInterceptRequest(view, request);
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    try {
                        Uri origin = request.getOrigin();
                        if (origin != null && "qr.glassclass.local".equals(origin.getHost())) {
                            request.grant(request.getResources());
                        } else {
                            request.deny();
                        }
                    } catch (Throwable ignored) { }
                });
            }
        });

        root.addView(bar);
        root.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(root);

        if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAM);
        } else {
            web.loadUrl(SCANNER_URL);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (requestCode == REQ_CAM) {
            boolean ok = grantResults != null && grantResults.length > 0
                    && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            if (ok && web != null) {
                web.loadUrl(SCANNER_URL);
            } else {
                Intent out = new Intent();
                out.putExtra("qr_error", "未授予相机权限，可使用相册识别或手动粘贴签到码");
                setResult(RESULT_CANCELED, out);
                finish();
            }
            return;
        }
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_ALBUM && resultCode == RESULT_OK && data != null && data.getData() != null) {
            final Uri uri = data.getData();
            new Thread(() -> {
                try (InputStream is = getContentResolver().openInputStream(uri);
                     ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
                    if (is == null) return;
                    byte[] buf = new byte[16384];
                    int n;
                    long total = 0;
                    while ((n = is.read(buf)) > 0) {
                        total += n;
                        if (total > 12L * 1024 * 1024) break;
                        bos.write(buf, 0, n);
                    }
                    String mime = getContentResolver().getType(uri);
                    if (mime == null || !mime.startsWith("image/")) mime = "image/jpeg";
                    String dataUrl = "data:" + mime + ";base64," + Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
                    runOnUiThread(() -> {
                        if (web != null) {
                            web.evaluateJavascript("window.__decodeImage && window.__decodeImage(" + JSONObject.quote(dataUrl) + ")", null);
                        }
                    });
                } catch (Exception ignored) { }
            }).start();
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    private String buildScannerHtml() {
        return "<!doctype html><html><head><meta charset='utf-8'>" +
                "<meta name='viewport' content='width=device-width,initial-scale=1,user-scalable=no'>" +
                "<style>*{box-sizing:border-box;margin:0;padding:0}" +
                "html,body{width:100%;height:100%;background:#000;color:#f5f5f7;overflow:hidden;font-family:-apple-system,sans-serif}" +
                "video{position:fixed;inset:0;width:100%;height:100%;object-fit:cover}" +
                ".mask{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;background:radial-gradient(circle at center,transparent 30%,rgba(0,0,0,.55) 75%)}" +
                ".frame{position:relative;width:248px;height:248px;border-radius:22px;box-shadow:0 0 0 1px rgba(255,255,255,.18)}" +
                ".c{position:absolute;width:28px;height:28px;border:3px solid #2997FF}" +
                ".tl{top:-2px;left:-2px;border-right:0;border-bottom:0;border-radius:14px 0 0 0}" +
                ".tr{top:-2px;right:-2px;border-left:0;border-bottom:0;border-radius:0 14px 0 0}" +
                ".bl{bottom:-2px;left:-2px;border-right:0;border-top:0;border-radius:0 0 0 14px}" +
                ".br{bottom:-2px;right:-2px;border-left:0;border-top:0;border-radius:0 0 14px 0}" +
                ".beam{position:absolute;left:16px;right:16px;top:18px;height:2px;background:linear-gradient(90deg,transparent,#2997FF,transparent);border-radius:2px;animation:scan 2.2s ease-in-out infinite}" +
                "@keyframes scan{0%,100%{transform:translateY(0);opacity:.45}50%{transform:translateY(210px);opacity:1}}" +
                ".tip{margin-top:26px;font-size:14px;color:rgba(245,245,247,.88);padding:8px 16px;border-radius:999px;background:rgba(28,28,30,.72);backdrop-filter:blur(12px)}" +
                "</style></head><body>" +
                "<video id='v' autoplay playsinline muted></video>" +
                "<div class='mask'><div class='frame'><i class='c tl'></i><i class='c tr'></i><i class='c bl'></i><i class='c br'></i><div class='beam'></div></div>" +
                "<div class='tip' id='tip'>将畅课签到二维码对准取景框</div></div>" +
                "<script src='https://qr.glassclass.local/qr-decoder.js'></script>" +
                "<script>" +
                "var stream=null,track=null,detector=null,timer=0,done=false;" +
                "var workCanvas=document.createElement('canvas');var workCtx=workCanvas.getContext('2d',{willReadFrequently:true});" +
                "function setTip(t){var el=document.getElementById('tip');if(el)el.textContent=t;}" +
                "function decodeViaJs(srcEl,srcW,srcH){" +
                "  if(!window.GlassQrDecoder||!workCtx||!srcW||!srcH)return null;" +
                "  var maxSide=560;var scale=Math.min(1,maxSide/Math.max(srcW,srcH));" +
                "  var w=Math.max(64,Math.round(srcW*scale)),h=Math.max(64,Math.round(srcH*scale));" +
                "  workCanvas.width=w;workCanvas.height=h;workCtx.drawImage(srcEl,0,0,w,h);" +
                "  var imgData=workCtx.getImageData(0,0,w,h);" +
                "  return window.GlassQrDecoder.decodeImageData(imgData);" +
                "}" +
                "window.__stopStream=function(){clearInterval(timer);if(stream){stream.getTracks().forEach(function(t){try{t.stop();}catch(e){}});stream=null;track=null;}};" +
                "window.__setTorch=async function(on){if(!track)return;try{await track.applyConstraints({advanced:[{torch:!!on}]});}catch(e){setTip('当前设备不支持闪光灯切换');}};" +
                "window.__decodeImage=async function(dataUrl){try{" +
                "var img=new Image();img.src=dataUrl;await img.decode();" +
                "var raw='';" +
                "if('BarcodeDetector' in window){try{var det=detector||new BarcodeDetector({formats:['qr_code']});var codes=await det.detect(img);if(codes&&codes.length&&codes[0].rawValue)raw=codes[0].rawValue;}catch(e){}}" +
                "if(!raw){raw=decodeViaJs(img,img.naturalWidth||img.width,img.naturalHeight||img.height)||'';}" +
                "if(raw){done=true;window.__stopStream();ScannerHost.onQrScanned(raw);}" +
                "else{setTip('图片中未识别到二维码');}" +
                "}catch(e){setTip('图片识码失败：'+(e.message||e));}};" +
                "(async function start(){try{" +
                "if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){setTip('无法访问摄像头，请点右上角相册识码');return;}" +
                "stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});" +
                "track=stream.getVideoTracks()[0]||null;" +
                "var v=document.getElementById('v');v.srcObject=stream;await v.play();" +
                "var hasNative='BarcodeDetector' in window;" +
                "if(hasNative){try{detector=new BarcodeDetector({formats:['qr_code']});}catch(e){hasNative=false;}}" +
                "if(!hasNative){setTip('离线识码引擎已就绪 · 对准二维码');}" +
                "var busy=false;" +
                "timer=setInterval(async function(){if(done||busy||v.readyState<2)return;busy=true;try{" +
                "var raw='';" +
                "if(detector){try{var res=await detector.detect(v);if(res&&res.length&&res[0].rawValue)raw=res[0].rawValue;}catch(e){}}" +
                "if(!raw&&window.GlassQrDecoder){raw=decodeViaJs(v,v.videoWidth,v.videoHeight)||'';}" +
                "if(raw){done=true;window.__stopStream();ScannerHost.onQrScanned(raw);}" +
                "}catch(e){}finally{busy=false;}},hasNative?180:260);" +
                "}catch(e){setTip('摄像头打开失败，请确认权限或使用相册识码');}})();" +
                "</script></body></html>";
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            try { web.evaluateJavascript("window.__stopStream && window.__stopStream()", null); } catch (Throwable ignored) { }
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
