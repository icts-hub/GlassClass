package com.glassclass.app;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.Enumeration;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * 零依赖局域网快传服务端（电脑浏览器 -> GlassClass 手机收件箱）：
 * - 仅在用户主动打开快传面板时启动，关闭或退出 App 时立即释放端口
 * - 每次启动生成独立 4 位随机一次性 PIN，仅接受本地私有网段直传，不经任何公网服务器
 * - 文件落盘至 filesDir/lan_inbox/（单文件上限 64MB），实时回调主界面用于直交作业或一键预览
 */
public final class LanShareServer {

    public interface Listener {
        void onFileReceived(JSONObject fileMeta);
    }

    private static final long MAX_UPLOAD_BYTES = 64L * 1024L * 1024L;

    private final Context appCtx;
    private final Listener listener;
    private volatile ServerSocket serverSocket;
    private volatile boolean running = false;
    private volatile int port = 0;
    private volatile String pin = "";
    private volatile String localIp = "";
    private ExecutorService pool;

    public LanShareServer(Context ctx, Listener listener) {
        this.appCtx = ctx.getApplicationContext();
        this.listener = listener;
    }

    public File inboxDir() {
        File d = new File(appCtx.getFilesDir(), "lan_inbox");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    public synchronized JSONObject start() {
        JSONObject out = new JSONObject();
        try {
            if (running && serverSocket != null && !serverSocket.isClosed()) {
                return statusJson();
            }
            String ip = detectLocalLanIp();
            if (ip.isEmpty()) {
                return out.put("ok", false).put("error", "未检测到局域网 Wi-Fi IP，请确保手机与电脑连入同一校园网或手机热点");
            }
            ServerSocket ss;
            try {
                ss = new ServerSocket(8848);
            } catch (IOException busy) {
                ss = new ServerSocket(0);
            }
            serverSocket = ss;
            port = ss.getLocalPort();
            localIp = ip;
            pin = String.format(Locale.US, "%04d", new SecureRandom().nextInt(10000));
            running = true;
            pool = Executors.newCachedThreadPool();
            final ServerSocket activeSock = ss;
            pool.execute(() -> acceptLoop(activeSock));
            return statusJson();
        } catch (Throwable t) {
            stop();
            try { return out.put("ok", false).put("error", "快传服务启动失败：" + t.getMessage()); }
            catch (Throwable ignored) { return out; }
        }
    }

    public synchronized void stop() {
        running = false;
        if (serverSocket != null) {
            try { serverSocket.close(); } catch (Throwable ignored) { }
            serverSocket = null;
        }
        if (pool != null) {
            try { pool.shutdownNow(); } catch (Throwable ignored) { }
            pool = null;
        }
        port = 0;
        pin = "";
    }

    public synchronized JSONObject statusJson() {
        JSONObject out = new JSONObject();
        try {
            out.put("ok", true);
            out.put("running", running);
            out.put("ip", localIp);
            out.put("port", port);
            out.put("pin", pin);
            out.put("url", running ? ("http://" + localIp + ":" + port + "/") : "");
            out.put("files", listInboxFiles());
        } catch (Throwable ignored) { }
        return out;
    }

    public JSONArray listInboxFiles() {
        JSONArray arr = new JSONArray();
        try {
            File[] files = inboxDir().listFiles();
            if (files == null) return arr;
            List<File> list = new ArrayList<>();
            for (File f : files) {
                if (f != null && f.isFile()) list.add(f);
            }
            Collections.sort(list, Comparator.comparingLong(File::lastModified).reversed());
            for (File f : list) {
                JSONObject o = new JSONObject();
                o.put("name", f.getName());
                o.put("localPath", f.getAbsolutePath());
                o.put("size", f.length());
                o.put("receivedAt", f.lastModified());
                arr.put(o);
            }
        } catch (Throwable ignored) { }
        return arr;
    }

    public boolean clearInbox() {
        try {
            File[] files = inboxDir().listFiles();
            if (files != null) {
                for (File f : files) {
                    if (f != null && f.isFile()) f.delete();
                }
            }
            return true;
        } catch (Throwable ignored) {
            return false;
        }
    }

    private void acceptLoop(ServerSocket ss) {
        while (running && !ss.isClosed()) {
            try {
                final Socket client = ss.accept();
                if (pool != null && !pool.isShutdown()) {
                    pool.execute(() -> handleClient(client));
                } else {
                    client.close();
                }
            } catch (IOException ignored) {
                if (!running) break;
            }
        }
    }

    private void handleClient(Socket sock) {
        try (Socket s = sock) {
            s.setSoTimeout(30000);
            BufferedInputStream in = new BufferedInputStream(s.getInputStream(), 16384);
            OutputStream out = s.getOutputStream();

            String reqLine = readLine(in);
            if (reqLine == null || reqLine.isEmpty()) return;
            String[] parts = reqLine.split(" ");
            if (parts.length < 2) return;
            String method = parts[0].toUpperCase(Locale.US);
            String fullPath = parts[1];

            long contentLength = 0L;
            String headerLine;
            while ((headerLine = readLine(in)) != null && !headerLine.isEmpty()) {
                int idx = headerLine.indexOf(':');
                if (idx > 0) {
                    String k = headerLine.substring(0, idx).trim().toLowerCase(Locale.US);
                    String v = headerLine.substring(idx + 1).trim();
                    if ("content-length".equals(k)) {
                        try { contentLength = Long.parseLong(v); } catch (Throwable ignored) { }
                    }
                }
            }

            if ("GET".equals(method) && (fullPath.equals("/") || fullPath.startsWith("/?"))) {
                byte[] html = buildUploadPageHtml().getBytes(StandardCharsets.UTF_8);
                writeResponse(out, 200, "OK", "text/html; charset=utf-8", html);
                return;
            }

            if ("POST".equals(method) && fullPath.startsWith("/upload")) {
                String qPin = queryParam(fullPath, "pin");
                String qName = queryParam(fullPath, "name");
                if (!pin.equals(qPin)) {
                    writeJson(out, 403, "{\"ok\":false,\"error\":\"PIN 校验失败，请核对手机屏幕上的 4 位口令\"}");
                    return;
                }
                if (contentLength <= 0 || contentLength > MAX_UPLOAD_BYTES) {
                    writeJson(out, 413, "{\"ok\":false,\"error\":\"文件为空或超过 64MB 上限\"}");
                    return;
                }
                String safeName = sanitizeFileName(qName);
                File dst = uniqueInboxFile(safeName);
                long remaining = contentLength;
                byte[] buf = new byte[16384];
                try (FileOutputStream fos = new FileOutputStream(dst)) {
                    while (remaining > 0) {
                        int want = (int) Math.min(buf.length, remaining);
                        int n = in.read(buf, 0, want);
                        if (n <= 0) break;
                        fos.write(buf, 0, n);
                        remaining -= n;
                    }
                    fos.flush();
                }
                if (remaining > 0) {
                    dst.delete();
                    writeJson(out, 400, "{\"ok\":false,\"error\":\"传输意外中断\"}");
                    return;
                }
                JSONObject meta = new JSONObject();
                meta.put("ok", true);
                meta.put("name", dst.getName());
                meta.put("localPath", dst.getAbsolutePath());
                meta.put("size", dst.length());
                meta.put("receivedAt", System.currentTimeMillis());
                writeJson(out, 200, meta.toString());
                if (listener != null) listener.onFileReceived(meta);
                return;
            }

            writeJson(out, 404, "{\"ok\":false,\"error\":\"Not found\"}");
        } catch (Throwable ignored) { }
    }

    private File uniqueInboxFile(String safeName) {
        File dir = inboxDir();
        File f = new File(dir, safeName);
        if (!f.exists()) return f;
        int dot = safeName.lastIndexOf('.');
        String stem = dot > 0 ? safeName.substring(0, dot) : safeName;
        String ext = dot > 0 ? safeName.substring(dot) : "";
        for (int i = 1; i < 100; i++) {
            File alt = new File(dir, stem + "_" + i + ext);
            if (!alt.exists()) return alt;
        }
        return new File(dir, stem + "_" + System.currentTimeMillis() + ext);
    }

    private static String sanitizeFileName(String raw) {
        String s = raw == null ? "" : raw.trim();
        s = s.replaceAll("[\\\\/:*?\"<>|\\r\\n]", "_");
        while (s.startsWith(".")) s = s.substring(1);
        if (s.isEmpty()) s = "pc_upload_" + System.currentTimeMillis() + ".bin";
        if (s.length() > 120) s = s.substring(s.length() - 120);
        return s;
    }

    private static String queryParam(String path, String key) {
        int q = path.indexOf('?');
        if (q < 0) return "";
        String qs = path.substring(q + 1);
        for (String pair : qs.split("&")) {
            int eq = pair.indexOf('=');
            if (eq > 0) {
                String k = pair.substring(0, eq);
                if (key.equals(k)) {
                    try { return URLDecoder.decode(pair.substring(eq + 1), "UTF-8"); }
                    catch (Throwable ignored) { return pair.substring(eq + 1); }
                }
            }
        }
        return "";
    }

    private static String readLine(InputStream in) throws IOException {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        int b;
        while ((b = in.read()) != -1) {
            if (b == '\n') break;
            if (b != '\r') bos.write(b);
            if (bos.size() > 8192) break;
        }
        if (b == -1 && bos.size() == 0) return null;
        return bos.toString("UTF-8");
    }

    private static void writeJson(OutputStream out, int code, String json) throws IOException {
        String msg = code == 200 ? "OK" : (code == 403 ? "Forbidden" : "Error");
        writeResponse(out, code, msg, "application/json; charset=utf-8", json.getBytes(StandardCharsets.UTF_8));
    }

    private static void writeResponse(OutputStream out, int code, String msg, String ct, byte[] body) throws IOException {
        String hdr = "HTTP/1.1 " + code + " " + msg + "\r\n"
                + "Content-Type: " + ct + "\r\n"
                + "Content-Length: " + body.length + "\r\n"
                + "Cache-Control: no-store\r\n"
                + "Connection: close\r\n\r\n";
        out.write(hdr.getBytes(StandardCharsets.US_ASCII));
        out.write(body);
        out.flush();
    }

    public static String detectLocalLanIp() {
        String fallback = "";
        try {
            Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
            while (ifaces != null && ifaces.hasMoreElements()) {
                NetworkInterface nif = ifaces.nextElement();
                if (!nif.isUp() || nif.isLoopback() || nif.isVirtual()) continue;
                String name = nif.getName() == null ? "" : nif.getName().toLowerCase(Locale.US);
                if (name.startsWith("tun") || name.startsWith("rmnet") || name.startsWith("ccmni")) continue;
                Enumeration<InetAddress> addrs = nif.getInetAddresses();
                while (addrs.hasMoreElements()) {
                    InetAddress addr = addrs.nextElement();
                    if (addr instanceof Inet4Address && !addr.isLoopbackAddress()) {
                        String host = addr.getHostAddress();
                        if (host != null && (host.startsWith("192.168.") || host.startsWith("10.") || host.startsWith("172."))) {
                            if (name.startsWith("wlan") || name.startsWith("ap") || name.startsWith("swlan")) {
                                return host;
                            }
                            if (fallback.isEmpty()) fallback = host;
                        }
                    }
                }
            }
        } catch (Throwable ignored) { }
        return fallback;
    }

    private static String buildUploadPageHtml() {
        return "<!doctype html><html lang='zh-CN'><head><meta charset='utf-8'>"
                + "<meta name='viewport' content='width=device-width,initial-scale=1'>"
                + "<title>GlassClass 局域网快传</title>"
                + "<style>"
                + "body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f5f5f7;color:#1d1d1f;font:400 15px/1.6 -apple-system,BlinkMacSystemFont,'SF Pro Text',sans-serif;padding:20px;box-sizing:border-box}"
                + ".card{width:100%;max-width:440px;background:#fff;border-radius:22px;padding:28px;box-shadow:0 12px 36px rgba(0,0,0,.08)}"
                + "h1{margin:0 0 6px;font-size:21px;letter-spacing:-.02em}p{margin:0 0 18px;color:#6e6e73;font-size:13.5px}"
                + "label{display:block;font-size:12.5px;font-weight:600;color:#6e6e73;margin-bottom:6px}"
                + "input[type=text]{width:100%;box-sizing:border-box;border:1px solid #d2d2d7;border-radius:12px;padding:11px 14px;font-size:18px;letter-spacing:.28em;text-align:center;font-weight:700;outline:none;margin-bottom:16px}"
                + "input[type=text]:focus{border-color:#0071e3}"
                + ".drop{border:2px dashed #d2d2d7;border-radius:16px;padding:30px 16px;text-align:center;cursor:pointer;transition:.15s;background:#fafafa}"
                + ".drop.over{border-color:#0071e3;background:#f0f7ff}"
                + ".btn{display:inline-block;margin-top:10px;background:#0071e3;color:#fff;border:none;border-radius:999px;padding:9px 20px;font-size:14px;font-weight:600;cursor:pointer}"
                + "#log{margin-top:16px;font-size:13px;color:#1d1d1f}"
                + ".ok{color:#1d8348}.err{color:#c9342b}"
                + "</style></head><body><div class='card'>"
                + "<h1>GlassClass 局域网快传</h1>"
                + "<p>电脑端直传作业 PDF / Word / PPT / 图片到手机，零云端中转（单文件上限 64MB）。</p>"
                + "<label>4 位安全口令（见手机屏幕）</label>"
                + "<input id='pin' type='text' maxlength='4' inputmode='numeric' placeholder='0000' autocomplete='off'>"
                + "<div id='drop' class='drop'><div>将文件拖拽到此处，或点击选择</div><button class='btn' type='button' id='pick'>选择文件</button><input id='file' type='file' multiple style='display:none'></div>"
                + "<div id='log'></div></div>"
                + "<script>"
                + "var pinEl=document.getElementById('pin'),drop=document.getElementById('drop'),fi=document.getElementById('file'),log=document.getElementById('log');"
                + "var qp=new URLSearchParams(location.search).get('pin');if(qp)pinEl.value=qp;"
                + "document.getElementById('pick').onclick=function(){fi.click();};"
                + "drop.onclick=function(e){if(e.target===drop)fi.click();};"
                + "drop.ondragover=function(e){e.preventDefault();drop.classList.add('over');};"
                + "drop.ondragleave=function(){drop.classList.remove('over');};"
                + "drop.ondrop=function(e){e.preventDefault();drop.classList.remove('over');sendFiles(e.dataTransfer.files);};"
                + "fi.onchange=function(){sendFiles(fi.files);fi.value='';};"
                + "async function sendFiles(list){"
                + "var pin=pinEl.value.trim();if(!/^\\d{4}$/.test(pin)){log.innerHTML='<span class=err>请先输入 4 位数字口令</span>';return;}"
                + "for(var i=0;i<list.length;i++){var f=list[i];log.textContent='正在发送 '+f.name+' ('+Math.round(f.size/1024)+' KB)…';"
                + "try{var r=await fetch('/upload?pin='+encodeURIComponent(pin)+'&name='+encodeURIComponent(f.name),{method:'POST',body:f});"
                + "var j=await r.json();if(j.ok)log.innerHTML='<span class=ok>已送达手机：'+j.name+'（可直接用于作业提交或预览）</span>';"
                + "else log.innerHTML='<span class=err>'+(j.error||'发送失败')+'</span>';}"
                + "catch(e){log.innerHTML='<span class=err>连接失败：'+e.message+'</span>';}}}"
                + "</script></body></html>";
    }
}
