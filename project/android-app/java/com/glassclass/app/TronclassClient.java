package com.glassclass.app;

import android.content.Context;
import android.util.Base64;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.CookieStore;
import java.net.HttpCookie;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import javax.crypto.Cipher;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * 原生 HTTP 客户端：CAS 表单登录 + Cookie 会话 + 只读接口。
 *
 * 约束：
 *  - 只用 Android 内置 API（HttpURLConnection / CookieManager / org.json），不引入第三方依赖
 *  - 账号与密码只在内存中使用，不落盘、不写日志
 *  - 会话 Cookie 用 AndroidKeyStore 的 AES-256-GCM 加密后保存在应用私有目录，
 *    仅用于本机重启后恢复同一会话；不导出、不共享
 *  - 只暴露白名单方法给 JS；不提供任意 URL 请求
 *  - 读取为主；作业提交与签到只在用户明确点击并确认后调用对应白名单接口
 */
public class TronclassClient {

    private static final String UA = "GlassClass/0.9.4 (Android)";
    private static final int CONNECT_TIMEOUT = 15000;
    private static final int READ_TIMEOUT = 20000;
    private static final long GET_CACHE_TTL_MS = 3000L;
    private static final int GET_CACHE_MAX = 24;

    private static final class CachedResp {
        final Resp resp;
        final long expiresAt;
        CachedResp(Resp r, long exp) { this.resp = r; this.expiresAt = exp; }
    }

    private final CookieManager cookies;
    private final String deviceId;
    private volatile String baseUrl = null;
    private volatile String sessionId = null;
    private volatile long lastSessionExpiredAt = 0L;
    private final ConcurrentHashMap<String, CompletableFuture<Resp>> inFlightGets = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, CachedResp> shortGetCache = new ConcurrentHashMap<>();

    public void invalidateGetCache() {
        shortGetCache.clear();
    }

    @JavascriptInterface
    public long getLastSessionExpiredAt() {
        return lastSessionExpiredAt;
    }

    public TronclassClient(Context context) {
        CookieStore store = (context == null) ? null : new PersistentCookieStore(context);
        this.cookies = new CookieManager(store, CookiePolicy.ACCEPT_ALL);
        String id = null;
        if (context != null) {
            try {
                id = context.getSharedPreferences("glassclass", Context.MODE_PRIVATE)
                        .getString("deviceId", null);
            } catch (Exception ignored) { }
        }
        if (id == null || id.isEmpty()) {
            id = java.util.UUID.randomUUID().toString();
            if (context != null) {
                try {
                    context.getSharedPreferences("glassclass", Context.MODE_PRIVATE)
                            .edit().putString("deviceId", id).apply();
                } catch (Exception ignored) { }
            }
        }
        this.deviceId = id;
    }

    /* ---------- 工具 ---------- */

    private static String trimSlash(String s) {
        if (s == null) return null;
        String t = s.trim();
        while (t.endsWith("/")) t = t.substring(0, t.length() - 1);
        return t;
    }

    /** URL → URI；查询串含未编码字符时退回多参构造，避免整段 Cookie 被跳过。 */
    private static URI toUri(URL url) {
        try {
            return url.toURI();
        } catch (Exception e) {
            try {
                return new URI(url.getProtocol(), url.getUserInfo(), url.getHost(),
                        url.getPort(), url.getPath(), url.getQuery(), url.getRef());
            } catch (Exception e2) {
                return null;
            }
        }
    }

    private void installCookies(HttpURLConnection c, URL url) {
        List<HttpCookie> list;
        try {
            URI uri = toUri(url);
            if (uri == null) return;
            list = cookies.getCookieStore().get(uri);
        } catch (Exception e) {
            return;
        }
        if (!list.isEmpty()) {
            StringBuilder sb = new StringBuilder();
            for (HttpCookie ck : list) {
                if (sb.length() > 0) sb.append("; ");
                sb.append(ck.getName()).append('=').append(ck.getValue());
            }
            c.setRequestProperty("Cookie", sb.toString());
        }
    }

    private void harvestCookies(HttpURLConnection c, URL url) {
        List<String> raw = c.getHeaderFields().get("Set-Cookie");
        if (raw == null) return;
        URI uri = toUri(url);
        for (String line : raw) {
            try {
                List<HttpCookie> parsed = HttpCookie.parse(line);
                for (HttpCookie ck : parsed) cookies.getCookieStore().add(uri, ck);
            } catch (IllegalArgumentException ignored) { /* 忽略无法解析的字段 */ }
        }
    }

    private static class Resp {
        int code;
        String body;
        String location;
        String finalUrl;
    }

    /**
     * 手动跟随重定向：CAS/SSO 登录会跨 course-online → identity → ids 多个域，
     * 每一跳的 Set-Cookie 都必须先落库再发下一跳，不能交给 HttpURLConnection 自动跳。
     */
    private Resp request(String method, String url, String body, boolean follow) {
        return request(method, url, body, follow, "application/x-www-form-urlencoded; charset=UTF-8");
    }

    private Resp request(String method, String url, String body, boolean follow, String contentType) {
        boolean retryableGet = "GET".equalsIgnoreCase(method) && body == null;
        if (!retryableGet) {
            shortGetCache.clear();
            return executeRequestWithRetry(method, url, body, follow, contentType, false);
        }
        // Single-Flight 请求去重 + 3 秒微缓存：并发刷新同一接口共享一次网络往返，消除校园网雪崩超时
        boolean cacheableApi = url != null && url.contains("/api/");
        String key = (follow ? "F:" : "N:") + url;
        if (cacheableApi) {
            CachedResp hit = shortGetCache.get(key);
            if (hit != null && hit.expiresAt > System.currentTimeMillis()) {
                return hit.resp;
            }
        }
        CompletableFuture<Resp> created = new CompletableFuture<>();
        CompletableFuture<Resp> existing = inFlightGets.putIfAbsent(key, created);
        if (existing != null) {
            try { return existing.get(); } catch (Exception ignored) { }
        }
        try {
            Resp res = executeRequestWithRetry(method, url, body, follow, contentType, true);
            if (res != null && (res.code == 401 || res.code == 403)) {
                lastSessionExpiredAt = System.currentTimeMillis();
            }
            if (cacheableApi && res != null && res.code >= 200 && res.code < 300) {
                if (shortGetCache.size() >= GET_CACHE_MAX) shortGetCache.clear();
                shortGetCache.put(key, new CachedResp(res, System.currentTimeMillis() + GET_CACHE_TTL_MS));
            }
            created.complete(res);
            return res;
        } catch (Throwable t) {
            Resp errResp = new Resp();
            errResp.code = -1;
            errResp.body = t.getMessage();
            created.complete(errResp);
            return errResp;
        } finally {
            inFlightGets.remove(key, created);
        }
    }

    private Resp executeRequestWithRetry(String method, String url, String body, boolean follow, String contentType, boolean retryableGet) {
        int maxAttempts = retryableGet ? 3 : 1;
        Resp r = null;
        for (int attempt = 0; attempt < maxAttempts; attempt++) {
            String currentUrl = url;
            String currentMethod = method;
            String currentBody = body;
            for (int hop = 0; hop <= 12; hop++) {
                r = requestOnce(currentMethod, currentUrl, currentBody, contentType);
                r.finalUrl = currentUrl;
                if (!follow || r.code < 300 || r.code >= 400
                        || r.location == null || r.location.isEmpty()) {
                    break;
                }
                String next = absolute(currentUrl, r.location);
                if (next == null || next.equals(currentUrl)) break;
                if (r.code != 307 && r.code != 308) {
                    currentMethod = "GET";
                    currentBody = null;
                }
                currentUrl = next;
            }
            boolean transientErr = r != null && (r.code == -1 || r.code == 502 || r.code == 503 || r.code == 504);
            if (!retryableGet || !transientErr || attempt + 1 >= maxAttempts) {
                return r;
            }
            try { Thread.sleep(350L * (attempt + 1)); } catch (InterruptedException ie) {
                Thread.currentThread().interrupt();
                return r;
            }
        }
        return r;
    }

    private Resp requestJson(String method, String url, String body) {
        return request(method, url, body, false, "application/json; charset=UTF-8");
    }

    private Resp requestOnce(String method, String url, String body, String contentType) {
        Resp r = new Resp();
        HttpURLConnection c = null;
        try {
            URL target = new URL(url);
            c = (HttpURLConnection) target.openConnection();
            c.setRequestMethod(method);
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(CONNECT_TIMEOUT);
            c.setReadTimeout(READ_TIMEOUT);
            c.setRequestProperty("User-Agent", UA);
            c.setRequestProperty("Accept", "application/json, text/html;q=0.9,*/*;q=0.8");
            installCookies(c, target);
            if (sessionId == null) {
                try {
                    for (HttpCookie ck : cookies.getCookieStore().get(target.toURI())) {
                        if ("session".equalsIgnoreCase(ck.getName())) { sessionId = ck.getValue(); break; }
                    }
                } catch (Exception ignored) { }
            }
            if (sessionId != null) c.setRequestProperty("X-SESSION-ID", sessionId);
            if (body != null) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", contentType);
                byte[] out = body.getBytes(StandardCharsets.UTF_8);
                c.setFixedLengthStreamingMode(out.length);
                OutputStream os = c.getOutputStream();
                os.write(out);
                os.close();
            }
            r.code = c.getResponseCode();
            r.location = c.getHeaderField("Location");
            String sid = c.getHeaderField("X-SESSION-ID");
            if (sid != null && !sid.isEmpty()) sessionId = sid;
            harvestCookies(c, target);
            if (r.code >= 300 && r.code < 400) {
                r.body = "";
                return r;
            }
            InputStream is = (r.code >= 400) ? c.getErrorStream() : c.getInputStream();
            if (is != null) {
                ByteArrayOutputStream bo = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
                is.close();
                r.body = bo.toString("UTF-8");
            } else {
                r.body = "";
            }
        } catch (Exception e) {
            r.code = -1;
            r.body = e.getClass().getSimpleName() + ": " + e.getMessage();
        } finally {
            if (c != null) c.disconnect();
        }
        return r;
    }

    private static String fieldValue(String html, String name) {
        if (html == null) return null;
        Pattern p = Pattern.compile(
                "<input[^>]*name=[\"']" + Pattern.quote(name) + "[\"'][^>]*value=[\"']([^\"']*)[\"']",
                Pattern.CASE_INSENSITIVE);
        Matcher m = p.matcher(html);
        if (m.find()) return m.group(1);
        Pattern p2 = Pattern.compile(
                "<input[^>]*value=[\"']([^\"']*)[\"'][^>]*name=[\"']" + Pattern.quote(name) + "[\"']",
                Pattern.CASE_INSENSITIVE);
        Matcher m2 = p2.matcher(html);
        return m2.find() ? m2.group(1) : null;
    }

    private static String formAction(String html) {
        if (html == null) return null;
        Matcher m = Pattern.compile("<form[^>]*action=[\"']([^\"']+)[\"']", Pattern.CASE_INSENSITIVE).matcher(html);
        return m.find() ? m.group(1) : null;
    }

    private static String formActionById(String html, String id) {
        if (html == null) return null;
        Matcher m = Pattern.compile("<form[^>]*id=[\"']" + Pattern.quote(id) + "[\"'][^>]*>",
                Pattern.CASE_INSENSITIVE).matcher(html);
        if (!m.find()) return null;
        Matcher a = Pattern.compile("action=[\"']([^\"']+)[\"']", Pattern.CASE_INSENSITIVE).matcher(m.group());
        return a.find() ? a.group(1) : null;
    }

    private static String formHtmlById(String html, String id) {
        if (html == null) return null;
        Matcher m = Pattern.compile("<form[^>]*id=[\"']" + Pattern.quote(id) + "[\"'][^>]*>",
                Pattern.CASE_INSENSITIVE).matcher(html);
        if (!m.find()) return null;
        int start = m.end();
        int end = html.indexOf("</form>", start);
        return end > start ? html.substring(start, end) : null;
    }

    private static String valueById(String html, String id) {
        if (html == null) return null;
        Matcher m = Pattern.compile("<input[^>]*id=[\"']" + Pattern.quote(id) + "[\"'][^>]*>",
                Pattern.CASE_INSENSITIVE).matcher(html);
        if (!m.find()) return null;
        Matcher v = Pattern.compile("value=[\"']([^\"']*)[\"']", Pattern.CASE_INSENSITIVE).matcher(m.group());
        return v.find() ? v.group(1) : null;
    }

    private static boolean isWiseduPasswordPage(String html) {
        return html != null && html.contains("pwdEncryptSalt") && html.contains("pwdFromId");
    }

    private static boolean captchaRequired(String html) {
        return html != null && Pattern.compile("needCaptcha\\s*=\\s*[\"']?true", Pattern.CASE_INSENSITIVE)
                .matcher(html).find();
    }

    private static final String AES_CHARS = "ABCDEFGHJKMNPQRSTWXYZabcdefhijkmnprstwxyz2345678";
    private static final SecureRandom RNG = new SecureRandom();

    private static String randomString(int n) {
        StringBuilder sb = new StringBuilder(n);
        for (int i = 0; i < n; i++) sb.append(AES_CHARS.charAt(RNG.nextInt(AES_CHARS.length())));
        return sb.toString();
    }

    /**
     * 复现统一身份认证页面的 encryptPassword：
     * AES-CBC/PKCS7，key=pwdEncryptSalt，iv=16 位随机串，明文=64 位随机前缀+密码，输出 Base64。
     * 这不是绕过认证，而是浏览器在提交前本来就会做的客户端加密。
     */
    private static String encryptPassword(String password, String salt) {
        try {
            if (salt == null || salt.isEmpty()) return password;
            String iv = randomString(16);
            Cipher cipher = Cipher.getInstance("AES/CBC/PKCS5Padding");
            SecretKeySpec key = new SecretKeySpec(salt.getBytes(StandardCharsets.UTF_8), "AES");
            cipher.init(Cipher.ENCRYPT_MODE, key, new IvParameterSpec(iv.getBytes(StandardCharsets.UTF_8)));
            byte[] out = cipher.doFinal((randomString(64) + password).getBytes(StandardCharsets.UTF_8));
            return Base64.encodeToString(out, Base64.NO_WRAP);
        } catch (Exception e) {
            return null;
        }
    }

    private static String queryParam(String url, String name) {
        try {
            String q = new URL(url).getQuery();
            if (q == null) return null;
            for (String part : q.split("&")) {
                int i = part.indexOf('=');
                if (i < 0) continue;
                if (part.substring(0, i).equals(name)) {
                    return URLDecoder.decode(part.substring(i + 1), "UTF-8");
                }
            }
        } catch (Exception ignored) { }
        return null;
    }

    private static boolean hasCaptcha(String html) {
        if (html == null) return false;
        String h = html.toLowerCase();
        return h.contains("captcha") || h.contains("verifycode") || h.contains("验证码");
    }

    private static String absolute(String base, String ref) {
        try {
            if (ref == null || ref.isEmpty()) return base;
            if (ref.startsWith("http://") || ref.startsWith("https://")) return ref;
            return new URL(new URL(base), ref).toString();
        } catch (Exception e) { return ref; }
    }

    private static String err(String code, String msg) {
        try {
            return new JSONObject().put("ok", false).put("error", code).put("message", msg).toString();
        } catch (Exception e) { return "{\"ok\":false,\"error\":\"internal\"}"; }
    }

    /* ---------- 对 JS 暴露的接口 ---------- */

    @JavascriptInterface
    public String setBaseUrl(String url) {
        String t = trimSlash(url);
        if (t == null || !(t.startsWith("https://") || t.startsWith("http://"))) {
            return err("invalid_url", "入口地址必须是 http(s) URL");
        }
        baseUrl = t;
        return "{\"ok\":true,\"baseUrl\":" + JSONObject.quote(t) + "}";
    }

    @JavascriptInterface
    public String getBaseUrl() {
        return baseUrl == null ? "null" : JSONObject.quote(baseUrl);
    }

    /**
     * 正常登录：GET 登录页 → 解析学校实际的登录表单 → POST 凭据 → 跟随 SSO 重定向
     * → 用只读 /api/profile 验证会话。
     * 支持两种页面：
     *  1) 标准 HTML 表单（通用 CAS）
     *  2) 统一身份认证（Wisedu authserver，pwdFromId + pwdEncryptSalt + AES 密码）
     * 不识别/不绕过验证码；需要验证码时返回 need_captcha。
     */
    @JavascriptInterface
    public String login(String loginUrl, String username, String password) {
        if (baseUrl == null) return err("no_base_url", "请先设置学校入口地址");
        if (loginUrl == null || username == null || password == null || username.isEmpty()) {
            return err("missing_input", "缺少登录地址或账号");
        }
        String entry = loginUrl.startsWith("http") ? loginUrl : absolute(baseUrl + "/", loginUrl);
        Resp page = request("GET", entry, null, true);
        if (page.code < 200 || page.code >= 400) {
            return err("login_page_failed", page.code == -1
                    ? "网络错误：" + page.body
                    : "登录页返回 " + page.code);
        }
        if (page.finalUrl == null) page.finalUrl = entry;

        if (isWiseduPasswordPage(page.body)) {
            return loginWisedu(page, username, password);
        }
        if (hasCaptcha(page.body)) {
            return err("need_captcha", "该登录页需要验证码，请在官方页面完成登录");
        }

        String action = formAction(page.body);
        String target = (action == null) ? page.finalUrl : absolute(page.finalUrl, action);
        String exec = fieldValue(page.body, "execution");
        String eventId = fieldValue(page.body, "_eventId");

        StringBuilder form = new StringBuilder();
        form.append("username=").append(urlenc(username));
        form.append("password=").append(urlenc(password));
        if (exec != null) form.append("&execution=").append(urlenc(exec));
        if (eventId != null) form.append("&_eventId=").append(urlenc(eventId));

        Resp post = request("POST", target, form.toString(), true);
        if (post.code == -1) return err("login_failed", "网络错误：" + post.body);
        String checked = verifySession("login_rejected", "认证未建立");
        if (checked.startsWith("{\"ok\":true")) return checked;
        if (post.code < 200 || post.code >= 400) {
            return err("login_failed", "登录请求返回 " + post.code);
        }
        return checked;
    }

    private String loginWisedu(Resp page, String username, String password) {
        String formHtml = formHtmlById(page.body, "pwdFromId");
        if (formHtml == null) return err("login_page_failed", "未找到统一身份认证密码表单");
        String salt = valueById(formHtml, "pwdEncryptSalt");
        String execution = fieldValue(formHtml, "execution");
        String eventId = fieldValue(formHtml, "_eventId");
        String lt = fieldValue(formHtml, "lt");
        if (salt == null || salt.isEmpty() || execution == null || execution.isEmpty()) {
            return err("login_page_failed", "统一身份认证表单缺少必要参数");
        }
        if (captchaRequired(page.body)) {
            return err("need_captcha", "该账号需要验证码，请在官方页面完成登录");
        }
        String encrypted = encryptPassword(password, salt);
        if (encrypted == null) return err("login_failed", "密码加密失败");

        StringBuilder body = new StringBuilder();
        body.append("username=").append(urlenc(username));
        body.append("&password=").append(urlenc(encrypted));
        body.append("&_eventId=").append(urlenc(eventId == null ? "submit" : eventId));
        body.append("&execution=").append(urlenc(execution));
        body.append("&cllt=userNameLogin&dllt=generalLogin");
        if (lt != null) body.append("&lt=").append(urlenc(lt));

        String action = formActionById(page.body, "pwdFromId");
        String target = absolute(page.finalUrl, action == null ? page.finalUrl : action);
        String service = queryParam(page.finalUrl, "service");
        if (service != null && !service.isEmpty() && target.indexOf("service=") < 0) {
            target += (target.indexOf('?') >= 0 ? "&" : "?") + "service=" + urlenc(service);
        }

        Resp post = request("POST", target, body.toString(), true);
        if (post.code == -1) return err("login_failed", "网络错误：" + post.body);
        String checked = verifySession("login_rejected", "统一身份认证未建立会话");
        if (checked.startsWith("{\"ok\":true")) return checked;
        if (captchaRequired(post.body)) {
            return err("need_captcha", "该账号需要验证码，请在官方页面完成登录");
        }
        return checked;
    }

    private String verifySession(String failCode, String failMsg) {
        Resp check = request("GET", baseUrl + "/api/profile", null, false);
        if (check.code == 401 || check.code == 403 || (check.code >= 300 && check.code < 400)) {
            return err(failCode, failMsg + "（" + check.code + "）");
        }
        if (check.code != 200) {
            return err("session_unverified", "会话校验返回 " + check.code);
        }
        String body = check.body == null ? "" : check.body.trim();
        if (!body.startsWith("{")) {
            return err("session_unverified", "会话校验未返回 JSON");
        }
        return "{\"ok\":true,\"verified\":true}";
    }

    @JavascriptInterface
    public String logout() {
        sessionId = null;
        cookies.getCookieStore().removeAll();
        return "{\"ok\":true}";
    }

    @JavascriptInterface
    public String authState() {
        if (baseUrl == null) return "{\"state\":\"unconfigured\"}";
        Resp r = request("GET", baseUrl + "/api/profile", null, false);
        String bodyTrim = r.body == null ? "" : r.body.trim();
        String state;
        if (r.code >= 200 && r.code < 300) {
            state = bodyTrim.startsWith("{") ? "authenticated" : "unauthenticated";
        } else if (r.code == 401 || r.code == 403 || (r.code >= 300 && r.code < 400)) {
            state = "unauthenticated";
        } else {
            state = "unknown";
        }
        return "{\"state\":\"" + state + "\",\"code\":" + r.code + "}";
    }

    @JavascriptInterface
    public String getCourses() {
        return readJson("/api/my-courses", "courses");
    }

    @JavascriptInterface
    public String getTodos() {
        return readJson("/api/todos", "todos");
    }

    @JavascriptInterface
    public String getProfile() {
        return readJson("/api/profile", "profile");
    }

    /** 进行中的签到（雷达接口；服务端当前可能返回空列表）。 */
    @JavascriptInterface
    public String getRollcalls() {
        if (baseUrl == null) return err("no_base_url", "请先设置学校入口地址");
        Resp r = request("GET", baseUrl + "/api/radar/rollcalls", null, false);
        if (r.code == 401 || r.code == 403 || (r.code >= 300 && r.code < 400)) {
            return err("unauthenticated", "会话已失效，请重新登录");
        }
        if (r.code != 200) return err("http_" + r.code, "签到列表请求失败：" + r.code);
        try {
            String t = r.body == null ? "" : r.body.trim();
            JSONArray arr;
            if (t.startsWith("[")) {
                arr = new JSONArray(t);
            } else {
                JSONObject o = new JSONObject(t);
                arr = o.optJSONArray("rollcalls");
                if (arr == null) arr = new JSONArray();
            }
            return new JSONObject().put("ok", true).put("rollcalls", arr).toString();
        } catch (Exception e) {
            return err("invalid_json", "签到列表不是合法 JSON");
        }
    }

    /**
     * 数字码兜底读取：部分部署不在 /api/radar/rollcalls 下发 numberCode，
     * 但课表接口会返回与签到同 id 的 number_code（按签到时间的 UTC 日期过滤）。
     * 全程只 GET，不提交签到。
     */
    @JavascriptInterface
    public String getNumberCode(String rollcallId) {
        if (baseUrl == null) return err("no_base_url", "请先设置学校入口地址");
        if (rollcallId == null || !rollcallId.matches("\\d+")) return err("invalid_id", "签到 ID 无效");
        try {
            Resp detail = request("GET", baseUrl + "/api/rollcall/" + rollcallId, null, false);
            if (detail.code == 401 || detail.code == 403 || (detail.code >= 300 && detail.code < 400)) {
                return err("unauthenticated", "会话已失效，请重新登录");
            }
            if (detail.code != 200) return err("http_" + detail.code, "签到详情请求失败：" + detail.code);
            String body = detail.body == null ? "" : detail.body.trim();
            if (!body.startsWith("{")) return err("invalid_json", "签到详情不是合法 JSON");
            JSONObject info = new JSONObject(body);
            long courseId = info.optLong("course_id", 0L);
            String rollcallDate = toUtcDate(info.optString("rollcall_time", null));
            if (courseId <= 0 || rollcallDate == null) {
                return err("missing_course", "签到详情缺少 course_id 或 rollcall_time");
            }
            String url = baseUrl + "/api/timetable_rollcalls?course_ids=" + courseId
                    + "&rollcall_date=" + rollcallDate;
            Resp list = request("GET", url, null, false);
            if (list.code == 401 || list.code == 403 || (list.code >= 300 && list.code < 400)) {
                return err("unauthenticated", "会话已失效，请重新登录");
            }
            if (list.code != 200) return err("http_" + list.code, "课表签到列表请求失败：" + list.code);
            String listBody = list.body == null ? "" : list.body.trim();
            if (!listBody.startsWith("{")) return err("invalid_json", "课表签到列表不是合法 JSON");
            JSONArray rows = new JSONObject(listBody).optJSONArray("rollcalls");
            if (rows == null) return err("code_not_found", "课表接口未返回签到列表");
            for (int i = 0; i < rows.length(); i++) {
                JSONObject row = rows.optJSONObject(i);
                if (row == null) continue;
                if (!rollcallId.equals(String.valueOf(row.opt("id")))) continue;
                Object code = row.has("number_code") ? row.opt("number_code")
                        : (row.has("numberCode") ? row.opt("numberCode") : null);
                if (code == null) continue;
                String text = String.valueOf(code).trim();
                if (text.isEmpty()) continue;
                return new JSONObject().put("ok", true).put("code", text)
                        .put("source", "timetable").put("rollcallDate", rollcallDate).toString();
            }
            return err("code_not_found", "该签到没有可读数字码（可能未开始或不是数字签到）");
        } catch (Exception e) {
            return err("invalid_json", "取码失败：" + e.getClass().getSimpleName());
        }
    }

    /** "2026-10-10T01:57:40Z" / "2026-10-15T07:54:31+08:00" → UTC 日期 "2026-10-14"。 */
    private static String toUtcDate(String iso) {
        if (iso == null) return null;
        String s = iso.trim().replace(' ', 'T');
        if (s.length() < 16) return null;
        try {
            int year = Integer.parseInt(s.substring(0, 4));
            int month = Integer.parseInt(s.substring(5, 7));
            int day = Integer.parseInt(s.substring(8, 10));
            int hour = Integer.parseInt(s.substring(11, 13));
            int minute = Integer.parseInt(s.substring(14, 16));
            int offset = 8 * 60;                        // 无时区标记时按北京时间
            if (s.endsWith("Z")) {
                offset = 0;
            } else {
                int sign = Math.max(s.lastIndexOf('+'), s.lastIndexOf('-'));
                if (sign > 10 && s.length() >= sign + 3) {
                    String zone = s.substring(sign + 1).replace(":", "");
                    int hh = Integer.parseInt(zone.substring(0, 2));
                    int mm = zone.length() >= 4 ? Integer.parseInt(zone.substring(2, 4)) : 0;
                    offset = (s.charAt(sign) == '-' ? -1 : 1) * (hh * 60 + mm);
                }
            }
            int total = hour * 60 + minute - offset;
            int dayShift = Math.floorDiv(total, 24 * 60);
            java.util.GregorianCalendar cal =
                    new java.util.GregorianCalendar(java.util.TimeZone.getTimeZone("UTC"));
            cal.clear();
            cal.set(year, month - 1, day);
            cal.add(java.util.Calendar.DAY_OF_MONTH, dayShift);
            return String.format(java.util.Locale.US, "%04d-%02d-%02d",
                    cal.get(java.util.Calendar.YEAR),
                    cal.get(java.util.Calendar.MONTH) + 1,
                    cal.get(java.util.Calendar.DAY_OF_MONTH));
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * 只读接口白名单。新增功能只需在前缀里加一条，JS 侧即可直接 apiGet。
     * 加之前先确认该接口是 GET 且不会改服务器状态。
     */
    private static final String[] READ_PREFIXES = {
            "/api/profile", "/api/user", "/api/my-courses", "/api/courses", "/api/course/",
            "/api/activities", "/api/activity/", "/api/rollcall/", "/api/radar/rollcalls",
            "/api/timetable_rollcalls", "/api/homework/", "/api/bulletins", "/api/org-bulletin",
            "/api/todos", "/api/semesters", "/api/my-semesters", "/api/my-academic-years",
            "/api/calendar-events", "/api/classrooms", "/api/exams", "/api/exam/",
            "/api/questionnaire/", "/api/topics", "/api/replies", "/api/forum/",
            "/api/groups", "/api/group-sets", "/api/notifications", "/api/messages",
            "/api/alert/messages", "/api/shared-resources", "/api/resource-groups",
            "/api/uploads", "/api/public-lives", "/api/resource-file/",
            "/api/online-videos/", "/api/live-activities", "/api/live/", "/api/lives",
            "/api/extension-lives", "/api/lessons", "/api/lesson/", "/api/capture", "/api/replay",
            "/api/stat", "/api/statistic"
    };

    /**
     * 通用只读 GET：把 /api/ 下的接口原样返回给前端，避免每加一个页面就改一次 Java。
     * 三重限制：只允许 /api/ 前缀、禁止协议/路径穿越、必须命中 READ_PREFIXES 白名单。
     */
    @JavascriptInterface
    public String apiGet(String path) {
        if (baseUrl == null) return err("no_base_url", "请先设置学校入口地址");
        if (path == null) return err("invalid_path", "缺少接口路径");
        String p = path.trim();
        if (!p.startsWith("/api/") || p.contains("://") || p.contains("..")
                || p.indexOf('\n') >= 0 || p.indexOf('\r') >= 0) {
            return err("invalid_path", "只允许 /api/ 下的只读路径");
        }
        boolean allowed = false;
        for (String prefix : READ_PREFIXES) {
            if (p.startsWith(prefix)) { allowed = true; break; }
        }
        if (!allowed) return err("path_not_allowed", "该接口不在只读白名单内");
        Resp r = request("GET", baseUrl + p, null, false);
        if (r.code == 401) return err("unauthenticated", "会话已失效，请重新登录（401）");
        if (r.code >= 300 && r.code < 400) {
            return err("unauthenticated", "被重定向到登录页（" + r.code + "）");
        }
        if (r.code == 403) return err("http_403", "接口返回 403（无权限或该接口不面向学生）");
        if (r.code != 200) return err("http_" + r.code, "接口返回 " + r.code);
        String body = r.body == null ? "" : r.body.trim();
        if (!body.startsWith("{") && !body.startsWith("[")) {
            return err("invalid_json", "接口未返回 JSON");
        }
        return "{\"ok\":true,\"status\":200,\"path\":" + JSONObject.quote(p) + ",\"data\":" + body + "}";
    }

    /**
     * 安全测试：只读检查学生端签到 JSON 是否把 numberCode 以明文返回。
     * 不调用任何 answer_* 接口；返回值只含字段名、类型、长度、掩码和 SHA-256，
     * 不返回完整数字码，也不写入本地存储。
     */
    @JavascriptInterface
    public String securityProbeRollcalls() {
        if (baseUrl == null) return err("no_base_url", "请先设置学校入口地址");
        Resp r = request("GET", baseUrl + "/api/radar/rollcalls", null, false);
        if (r.code == 401 || r.code == 403 || (r.code >= 300 && r.code < 400)) {
            return err("unauthenticated", "会话已失效，请重新登录");
        }
        if (r.code != 200) return err("http_" + r.code, "签到列表请求失败：" + r.code);
        try {
            String t = r.body == null ? "" : r.body.trim();
            JSONArray arr;
            if (t.startsWith("[")) {
                arr = new JSONArray(t);
            } else {
                JSONObject o = new JSONObject(t);
                arr = o.optJSONArray("rollcalls");
                if (arr == null) arr = new JSONArray();
            }
            JSONArray out = new JSONArray();
            for (int i = 0; i < arr.length(); i++) {
                JSONObject raw = arr.optJSONObject(i);
                if (raw == null) continue;
                JSONObject s = new JSONObject();
                String[] safe = {"id", "type", "status", "course_id", "course_name",
                        "title", "start_time", "end_time", "created_at"};
                for (String k : safe) {
                    if (raw.has(k)) s.put(k, raw.opt(k));
                }
                JSONArray keys = new JSONArray();
                java.util.Iterator<String> it = raw.keys();
                while (it.hasNext()) keys.put(it.next());
                s.put("fieldNames", keys);

                String codeKey = null;
                Object code = null;
                if (raw.has("numberCode")) { codeKey = "numberCode"; code = raw.opt("numberCode"); }
                else if (raw.has("number_code")) { codeKey = "number_code"; code = raw.opt("number_code"); }
                if (code != null) {
                    String text = String.valueOf(code);
                    s.put("numberCodePresent", true);
                    s.put("numberCodeKey", codeKey);
                    s.put("numberCodeType", code instanceof Number ? "number" : "string");
                    s.put("numberCodeLength", text.length());
                    s.put("numberCodeMasked", "****");
                    s.put("numberCodeSha256", sha256(text));
                } else {
                    s.put("numberCodePresent", false);
                }
                out.put(s);
            }
            return new JSONObject().put("ok", true).put("rollcalls", out).toString();
        } catch (Exception e) {
            return err("invalid_json", "签到列表不是合法 JSON");
        }
    }

    /** 数字签到：用户输入老师当场给出的 4 位码，不做枚举/爆破。 */
    @JavascriptInterface
    public String answerNumberRollcall(String rollcallId, String code) {        if (baseUrl == null) return err("no_base_url", "请先设置学校入口地址");
        if (rollcallId == null || !rollcallId.matches("\\d+")) return err("invalid_id", "签到 ID 无效");
        if (code == null || !code.matches("\\d{4}")) return err("invalid_code", "签到码必须是 4 位数字");
        try {
            JSONObject body = new JSONObject().put("deviceId", deviceId).put("numberCode", code);
            Resp r = requestJson("PUT", baseUrl + "/api/rollcall/" + rollcallId
                    + "/answer_number_rollcall", body.toString());
            return writeResult(r, "rollcall_failed");
        } catch (Exception e) {
            return err("rollcall_failed", "请求构造失败");
        }
    }

    /**
     * 二维码签到：把扫到的内容按几种常见形态依次提交，第一个 2xx 即成功。
     * TronClass 各版本对字段名不一致（code / qr_code / qrCode / content），
     * 失败尝试不会产生副作用（服务端会拒绝无效字段或无效码）。
     */
    @JavascriptInterface
    public String answerQrRollcall(String rollcallId, String token) {
        if (baseUrl == null) return err("no_base_url", "请先设置学校入口地址");
        if (rollcallId == null || !rollcallId.matches("\\d+")) return err("invalid_id", "签到 ID 无效");
        if (token == null || token.isEmpty()) return err("invalid_code", "二维码内容为空");

        String[][] plan = {
                {"/answer_qr_rollcall", "code"},
                {"/answer_qr_rollcall", "qr_code"},
                {"/answer_qr_rollcall", "qrCode"},
                {"/answer", "qr_code"},
                {"/answer", "qrCode"},
                {"/answer_qr_rollcall", "content"}
        };
        String lastStatus = "";
        String lastMessage = "";
        for (int i = 0; i < plan.length; i++) {
            try {
                JSONObject body = new JSONObject().put("deviceId", deviceId).put(plan[i][1], token);
                Resp r = requestJson("PUT", baseUrl + "/api/rollcall/" + rollcallId + plan[i][0], body.toString());
                if (r.code == 200 || r.code == 201 || r.code == 204) {
                    return new JSONObject().put("ok", true)
                            .put("attempt", i + 1)
                            .put("endpoint", plan[i][0])
                            .put("field", plan[i][1]).toString();
                }
                if (r.code == 401 || r.code == 403) {
                    return err("unauthenticated", "会话已失效，请重新登录（" + r.code + "）");
                }
                lastStatus = String.valueOf(r.code);
                lastMessage = r.body == null ? "" : r.body.trim();
                if (lastMessage.length() > 160) lastMessage = lastMessage.substring(0, 160);
            } catch (Exception e) {
                lastStatus = "exception";
                lastMessage = e.getClass().getSimpleName();
            }
        }
        return err("qr_rejected", "服务端未接受该二维码（最后状态 " + lastStatus
                + (lastMessage.isEmpty() ? "" : "：" + lastMessage) + "）");
    }
    /** 自助签到（老师开启自助登记时）。 */
    @JavascriptInterface
    public String answerSelfRegistration(String rollcallId) {
        if (baseUrl == null) return err("no_base_url", "请先设置学校入口地址");
        if (rollcallId == null || !rollcallId.matches("\\d+")) return err("invalid_id", "签到 ID 无效");
        try {
            JSONObject body = new JSONObject().put("deviceId", deviceId);
            Resp r = requestJson("PUT", baseUrl + "/api/rollcall/" + rollcallId
                    + "/answer_self_registration_rollcall", body.toString());
            return writeResult(r, "rollcall_failed");
        } catch (Exception e) {
            return err("rollcall_failed", "请求构造失败");
        }
    }

    /** 雷达/定位签到：提交设备 ID 与当前定位坐标到 PUT /api/rollcall/{id}/answer。 */
    @JavascriptInterface
    public String answerRadarRollcall(String rollcallId, double latitude, double longitude, double accuracy) {
        if (baseUrl == null) return err("no_base_url", "请先设置学校入口地址");
        if (rollcallId == null || !rollcallId.matches("\\d+")) return err("invalid_id", "签到 ID 无效");
        if (Double.isNaN(latitude) || Double.isNaN(longitude) || (latitude == 0 && longitude == 0)) {
            return err("invalid_location", "未获取到有效定位坐标");
        }
        try {
            JSONObject body = new JSONObject()
                    .put("deviceId", deviceId)
                    .put("latitude", latitude)
                    .put("longitude", longitude)
                    .put("speed", 0)
                    .put("accuracy", accuracy > 0 ? accuracy : 18)
                    .put("altitude", 0)
                    .put("altitudeAccuracy", 0)
                    .put("heading", 0);
            Resp r = requestJson("PUT", baseUrl + "/api/rollcall/" + rollcallId + "/answer", body.toString());
            return writeResult(r, "rollcall_failed");
        } catch (Exception e) {
            return err("rollcall_failed", "雷达签到请求构造失败");
        }
    }

    /** 课程码加入课程：先查 /api/course/access-code/{code}，再 POST /api/course/{id}/join。 */
    @JavascriptInterface
    public String joinCourseByAccessCode(String accessCode) {
        if (baseUrl == null) return err("no_base_url", "请先设置学校入口地址");
        String code = accessCode == null ? "" : accessCode.trim();
        if (code.isEmpty() || !code.matches("[A-Za-z0-9_-]{3,32}")) {
            return err("invalid_code", "课程码格式不正确");
        }
        try {
            Resp lookup = request("GET", baseUrl + "/api/course/access-code/" + urlenc(code), null, false);
            if (lookup.code == 401 || lookup.code == 403) return err("unauthenticated", "会话已失效，请重新登录");
            if (lookup.code != 200 || lookup.body == null) {
                return err("join_failed", "未找到该课程码对应课程（HTTP " + lookup.code + "）");
            }
            JSONObject info = new JSONObject(lookup.body);
            String courseId = info.optString("id", info.optString("course_id", ""));
            if (courseId.isEmpty() && info.has("course")) {
                JSONObject c = info.optJSONObject("course");
                if (c != null) courseId = c.optString("id", "");
            }
            if (courseId.isEmpty()) return err("join_failed", "未解析到课程 ID");
            JSONObject body = new JSONObject().put("access_code", code);
            Resp join = requestJson("POST", baseUrl + "/api/course/" + courseId + "/join", body.toString());
            return writeResult(join, "join_failed");
        } catch (Exception e) {
            return err("join_failed", "加入课程失败：" + e.getMessage());
        }
    }

    /** 通知消息标记已读：POST /api/alert/messages/read。 */
    @JavascriptInterface
    public String markAlertRead() {
        if (baseUrl == null) return err("no_base_url", "请先设置学校入口地址");
        try {
            Resp r = requestJson("POST", baseUrl + "/api/alert/messages/read", "{}");
            return writeResult(r, "read_failed");
        } catch (Exception e) {
            return err("read_failed", "标记已读失败");
        }
    }

    /**
     * 作业提交（支持仅正文；兼容旧调用）。
     */
    @JavascriptInterface
    public String submitHomework(String activityId, String comment) {
        return submitHomeworkWithUploads(activityId, comment, "[]");
    }

    /**
     * 作业提交（支持正文 + 多个附件 uploadId）。
     * 公式：POST /api/course/activities/{id}/submissions，body {comment, uploads:[id,...]}。
     */
    @JavascriptInterface
    public String submitHomeworkWithUploads(String activityId, String comment, String uploadIdsJson) {
        if (baseUrl == null) return err("no_base_url", "请先设置学校入口地址");
        if (activityId == null || !activityId.matches("\\d+")) return err("invalid_id", "作业 ID 无效");
        String text = comment == null ? "" : comment.trim();
        JSONArray uploads = new JSONArray();
        try {
            if (uploadIdsJson != null && !uploadIdsJson.trim().isEmpty()) {
                JSONArray raw = new JSONArray(uploadIdsJson);
                for (int i = 0; i < raw.length(); i++) {
                    Object item = raw.opt(i);
                    if (item instanceof Number) uploads.put(((Number) item).longValue());
                    else if (item != null && String.valueOf(item).matches("\\d+")) uploads.put(Long.parseLong(String.valueOf(item)));
                }
            }
        } catch (Exception ignored) { }
        if (text.isEmpty() && uploads.length() == 0) return err("empty_comment", "请输入作业正文或至少添加一个附件");
        try {
            JSONObject body = new JSONObject()
                    .put("comment", text)
                    .put("uploads", uploads);
            Resp r = requestJson("POST", baseUrl + "/api/course/activities/" + activityId
                    + "/submissions", body.toString());
            return writeResult(r, "submit_failed");
        } catch (Exception e) {
            return err("submit_failed", "请求构造失败");
        }
    }

    /** 讨论区发表新主题：POST /api/topics。 */
    @JavascriptInterface
    public String createTopic(String categoryId, String title, String content) {
        if (baseUrl == null) return err("no_base_url", "请先设置学校入口地址");
        if (categoryId == null || !categoryId.matches("\\d+")) return err("invalid_id", "讨论区 ID 无效");
        String t = title == null ? "" : title.trim();
        String c = content == null ? "" : content.trim();
        if (t.isEmpty()) return err("empty_title", "标题不能为空");
        try {
            JSONObject body = new JSONObject()
                    .put("category_id", Long.parseLong(categoryId))
                    .put("title", t)
                    .put("content", c.isEmpty() ? t : c)
                    .put("uploads", new JSONArray());
            Resp r = requestJson("POST", baseUrl + "/api/topics", body.toString());
            return writeResult(r, "topic_failed");
        } catch (Exception e) {
            return err("topic_failed", "发帖失败");
        }
    }

    /** 讨论区回复主题：POST /api/topics/{id}/replies。 */
    @JavascriptInterface
    public String replyTopic(String topicId, String content) {
        if (baseUrl == null) return err("no_base_url", "请先设置学校入口地址");
        if (topicId == null || !topicId.matches("\\d+")) return err("invalid_id", "主题 ID 无效");
        String c = content == null ? "" : content.trim();
        if (c.isEmpty()) return err("empty_content", "回复内容不能为空");
        try {
            JSONObject body = new JSONObject()
                    .put("content", c)
                    .put("uploads", new JSONArray());
            Resp r = requestJson("POST", baseUrl + "/api/topics/" + topicId + "/replies", body.toString());
            return writeResult(r, "reply_failed");
        } catch (Exception e) {
            return err("reply_failed", "回复失败");
        }
    }

    /** 讨论区主题点赞：POST /api/topics/{id}/likes。 */
    @JavascriptInterface
    public String likeTopic(String topicId) {
        if (baseUrl == null) return err("no_base_url", "请先设置学校入口地址");
        if (topicId == null || !topicId.matches("\\d+")) return err("invalid_id", "主题 ID 无效");
        Resp r = requestJson("POST", baseUrl + "/api/topics/" + topicId + "/likes", "{}");
        return writeResult(r, "like_failed");
    }

    /** 课程公告标记已读：POST /api/bulletins/{id}/read。 */
    @JavascriptInterface
    public String markBulletinRead(String bulletinId) {
        if (baseUrl == null) return err("no_base_url", "请先设置学校入口地址");
        if (bulletinId == null || !bulletinId.matches("\\d+")) return err("invalid_id", "公告 ID 无效");
        Resp r = requestJson("POST", baseUrl + "/api/bulletins/" + bulletinId + "/read", "{}");
        return writeResult(r, "read_failed");
    }

    /**
     * 原生三段式附件上传（由 MainActivity 原生文件选择器后台线程调用，避免大文件 Base64 撑爆 WebView）。
     * 1) POST /api/uploads 拿上传凭据与 upload_url
     * 2) S3/OSS/OBS 预签名直传 PUT，或 TronClass 本地存储分片 multipart POST + Content-Range
     * 3) 回调 /api/uploads/{id}/callback 或 PUT /api/uploads/{id}/uploaded
     */
    public String uploadFileBytes(String fileName, byte[] bytes, int parentId) {
        if (baseUrl == null) return err("no_base_url", "请先登录畅课账号");
        if (bytes == null || bytes.length == 0) return err("empty_file", "文件为空");
        String safeName = (fileName == null || fileName.trim().isEmpty()) ? "attachment.bin" : fileName.trim();
        try {
            JSONObject meta = new JSONObject()
                    .put("name", safeName)
                    .put("size", bytes.length)
                    .put("parent_id", Math.max(0, parentId))
                    .put("parent_type", JSONObject.NULL)
                    .put("is_scorm", false)
                    .put("is_wmpkg", false)
                    .put("source", "")
                    .put("is_marked_attachment", false);
            Resp ticket = requestJson("POST", baseUrl + "/api/uploads", meta.toString());
            if (ticket.code == 401 || ticket.code == 403) return err("unauthenticated", "会话已失效，请重新登录");
            if (ticket.code < 200 || ticket.code >= 300 || ticket.body == null) {
                return err("upload_ticket_failed", "申请上传凭证失败（HTTP " + ticket.code + "）");
            }
            JSONObject obj = new JSONObject(ticket.body);
            long uploadId = obj.optLong("id", 0);
            String key = obj.optString("key", "");
            String storageType = obj.optString("storage_type", "").toLowerCase();
            String rawUrl = obj.optString("upload_url", obj.optString("url", ""));
            if (uploadId <= 0 || rawUrl.isEmpty()) {
                return err("upload_ticket_invalid", "服务端未返回上传地址");
            }
            String uploadUrl = rawUrl.startsWith("http") ? rawUrl : absolute(baseUrl + "/api/uploads", rawUrl);
            boolean isExternalPut = storageType.contains("s3") || storageType.contains("oss")
                    || storageType.contains("obs") || storageType.contains("cos")
                    || storageType.contains("minio")
                    || (uploadUrl.startsWith("http") && !uploadUrl.startsWith(baseUrl));

            if (isExternalPut) {
                int putCode = putRawBytes(uploadUrl, bytes);
                if (putCode < 200 || putCode >= 300) {
                    return err("upload_put_failed", "云存储上传失败（HTTP " + putCode + "）");
                }
                Resp cb = requestJson("POST", baseUrl + "/api/uploads/" + uploadId + "/callback", "{}");
                if ((cb.code < 200 || cb.code >= 300) && !key.isEmpty()) {
                    requestJson("POST", baseUrl + "/internal-api/upload/callback/" + urlenc(key),
                            new JSONObject().put("file_key", key).toString());
                }
            } else {
                int chunkSize = 4 * 1024 * 1024;
                int offset = 0;
                while (offset < bytes.length) {
                    int len = Math.min(chunkSize, bytes.length - offset);
                    int postCode = postMultipartChunk(uploadUrl, safeName, bytes, offset, len, bytes.length);
                    if (postCode < 200 || postCode >= 300) {
                        return err("upload_chunk_failed", "文件分片上传失败（HTTP " + postCode + "）");
                    }
                    offset += len;
                }
                requestJson("PUT", baseUrl + "/api/uploads/" + uploadId + "/uploaded", "{}");
            }
            return new JSONObject()
                    .put("ok", true)
                    .put("id", uploadId)
                    .put("name", safeName)
                    .put("size", bytes.length)
                    .put("type", obj.optString("type", "file"))
                    .toString();
        } catch (Exception e) {
            return err("upload_failed", "上传异常：" + e.getMessage());
        }
    }

    private int putRawBytes(String targetUrl, byte[] data) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(targetUrl).openConnection();
        c.setRequestMethod("PUT");
        c.setConnectTimeout(CONNECT_TIMEOUT);
        c.setReadTimeout(60000);
        c.setDoOutput(true);
        c.setRequestProperty("Content-Type", "application/octet-stream");
        c.setFixedLengthStreamingMode(data.length);
        try (OutputStream os = c.getOutputStream()) {
            os.write(data);
            os.flush();
        }
        int code = c.getResponseCode();
        c.disconnect();
        return code;
    }

    private int postMultipartChunk(String targetUrl, String fileName, byte[] all, int offset, int len, int total) throws Exception {
        String boundary = "----GlassClassBoundary" + System.currentTimeMillis();
        URL url = new URL(targetUrl);
        HttpURLConnection c = (HttpURLConnection) url.openConnection();
        c.setRequestMethod("POST");
        c.setConnectTimeout(CONNECT_TIMEOUT);
        c.setReadTimeout(60000);
        c.setDoOutput(true);
        c.setRequestProperty("User-Agent", UA);
        c.setRequestProperty("X-Requested-With", "XMLHttpRequest");
        if (sessionId != null && !sessionId.isEmpty()) c.setRequestProperty("X-SESSION-ID", sessionId);
        installCookies(c, url);
        c.setRequestProperty("Content-Range", "bytes " + offset + "-" + (offset + len - 1) + "/" + total);
        c.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + boundary);
        String header = "--" + boundary + "\r\n"
                + "Content-Disposition: form-data; name=\"file\"; filename=\"" + fileName.replace("\"", "_") + "\"\r\n"
                + "Content-Type: application/octet-stream\r\n\r\n";
        String footer = "\r\n--" + boundary + "--\r\n";
        byte[] hb = header.getBytes(StandardCharsets.UTF_8);
        byte[] fb = footer.getBytes(StandardCharsets.UTF_8);
        c.setFixedLengthStreamingMode(hb.length + len + fb.length);
        try (OutputStream os = c.getOutputStream()) {
            os.write(hb);
            os.write(all, offset, len);
            os.write(fb);
            os.flush();
        }
        int code = c.getResponseCode();
        harvestCookies(c, url);
        c.disconnect();
        return code;
    }

    public String getBaseUrlRaw() {
        return baseUrl;
    }

    public String getSessionIdRaw() {
        return sessionId == null ? "" : sessionId;
    }

    /**
     * 解析应用内在线预览地址（PPT/Word/Excel/PDF/图片/视频/音频）：
     * 按官方 APP 链路优先查私有 WPS / 阿里云预览 / Document URL / Video URL，返回可直接内嵌打开的地址。
     */
    public String resolvePreviewJson(String uploadId, String refId, String fileName) {
        if (baseUrl == null) return err("no_base_url", "请先登录畅课账号");
        String id = (uploadId != null && uploadId.matches("\\d+")) ? uploadId : "";
        String rid = (refId != null && refId.matches("\\d+")) ? refId : id;
        if (id.isEmpty() && rid.isEmpty()) return err("invalid_id", "文件 ID 无效");

        String low = fileName == null ? "" : fileName.toLowerCase();
        String kind = "doc";
        if (low.matches(".*\\.(mp4|m3u8|mov|webm|mkv|avi)$")) kind = "video";
        else if (low.matches(".*\\.(mp3|m4a|wav|ogg|aac)$")) kind = "audio";
        else if (low.matches(".*\\.(jpg|jpeg|png|gif|webp|bmp)$")) kind = "image";
        else if (low.endsWith(".pdf")) kind = "pdf";

        java.util.List<String> paths = new java.util.ArrayList<>();
        if ("video".equals(kind)) {
            if (!id.isEmpty()) {
                paths.add("/api/uploads/video/" + id + "/url");
                paths.add("/api/uploads/" + id + "/videos");
                paths.add("/api/uploads/" + id + "/url?preview=true");
            }
        } else if ("audio".equals(kind)) {
            if (!id.isEmpty()) {
                paths.add("/api/uploads/audio/" + id + "/url");
                paths.add("/api/uploads/" + id + "/url?preview=true");
            }
        } else if ("image".equals(kind)) {
            if (!id.isEmpty()) {
                paths.add("/api/uploads/" + id + "/url?preview=true");
                paths.add("/api/uploads/" + id + "/url");
            }
        } else {
            // PPT / Word / Excel / PDF：优先查畅课在线文档预览接口
            if (!id.isEmpty()) {
                paths.add("/api/uploads/" + id + "/preview/private-wps");
                paths.add("/api/uploads/" + id + "/preview/aliyun");
                paths.add("/api/uploads/document/" + id + "/url?preview=true");
            }
            if (!rid.isEmpty()) {
                paths.add("/api/uploads/reference/document/" + rid + "/url?preview=true");
                paths.add("/api/uploads/reference/document/" + rid + "/url");
            }
            if (!id.isEmpty()) {
                paths.add("/api/uploads/" + id + "/url?preview=true");
                paths.add("/api/uploads/" + id + "/url");
            }
        }

        for (String p : paths) {
            try {
                Resp r = request("GET", baseUrl + p, null, false);
                if (r.code == 200 && r.body != null && r.body.trim().startsWith("{")) {
                    JSONObject o = new JSONObject(r.body);
                    String resolved = firstNonEmpty(
                            o.optString("preview_url", ""),
                            o.optString("wps_url", ""),
                            o.optString("url", ""),
                            o.optString("read_url", ""),
                            o.optString("play_url", ""),
                            o.optString("file_url", ""),
                            o.optString("download_url", ""));
                    if (resolved.isEmpty() && o.has("videos") && o.optJSONArray("videos") != null && o.optJSONArray("videos").length() > 0) {
                        JSONObject v0 = o.optJSONArray("videos").optJSONObject(0);
                        if (v0 != null) resolved = firstNonEmpty(v0.optString("url", ""), v0.optString("play_url", ""));
                    }
                    if (!resolved.isEmpty()) {
                        String full = resolved.startsWith("http") ? resolved : absolute(baseUrl + p, resolved);
                        boolean directPdf = "pdf".equals(kind) && (full.toLowerCase().contains(".pdf") || p.endsWith("/url") || p.endsWith("/url?preview=true"))
                                && !p.contains("private-wps") && !p.contains("aliyun") && !full.toLowerCase().contains("preview");
                        return new JSONObject()
                                .put("ok", true)
                                .put("kind", kind)
                                .put("url", full)
                                .put("directPdf", directPdf)
                                .toString();
                    }
                }
            } catch (Exception ignored) { }
        }

        // 回退直链 blob
        String fallbackUrl = !id.isEmpty()
                ? (baseUrl + "/api/uploads/" + id + "/blob?preview=true")
                : (baseUrl + "/api/uploads/reference/" + rid + "/blob");
        try {
            return new JSONObject()
                    .put("ok", true)
                    .put("kind", kind)
                    .put("url", fallbackUrl)
                    .put("directPdf", "pdf".equals(kind))
                    .toString();
        } catch (Exception e) {
            return err("preview_failed", "构造预览地址失败");
        }
    }

    public String getCookieHeaderForBaseUrl() {
        if (baseUrl == null) return "";
        try {
            URI uri = toUri(new URL(baseUrl));
            if (uri == null) return "";
            List<HttpCookie> list = cookies.getCookieStore().get(uri);
            StringBuilder sb = new StringBuilder();
            for (HttpCookie ck : list) {
                if (sb.length() > 0) sb.append("; ");
                sb.append(ck.getName()).append('=').append(ck.getValue());
            }
            if (sessionId != null && !sessionId.isEmpty() && sb.indexOf("session=") < 0) {
                if (sb.length() > 0) sb.append("; ");
                sb.append("session=").append(sessionId);
            }
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }

    /** 原生鉴权下载课件/资源库附件到临时文件（每次重试自动清空目标文件，避免脏写与空文件）。 */
    public String downloadUploadToFile(String uploadId, String refId, java.io.File destFile) {
        if (baseUrl == null) return "请先登录畅课账号";
        if (destFile == null) return "目标文件路径无效";
        String id = (uploadId != null && uploadId.matches("\\d+")) ? uploadId : "";
        String rid = (refId != null && refId.matches("\\d+")) ? refId : id;
        if (id.isEmpty() && rid.isEmpty()) return "文件 ID 无效";

        // 1) 优先查签名直链接口（兼容阿里云 OSS / 华为 OBS / 腾讯云 COS / 本地存储，符合官方 APP 链路）
        String[] metaPaths = new String[]{
                id.isEmpty() ? null : ("/api/uploads/" + id + "/url?preview=true"),
                id.isEmpty() ? null : ("/api/uploads/" + id + "/url"),
                id.isEmpty() ? null : ("/api/uploads/document/" + id + "/url?preview=true"),
                rid.isEmpty() ? null : ("/api/uploads/reference/document/" + rid + "/url"),
                rid.isEmpty() ? null : ("/api/uploads/reference/" + rid + "/url"),
                id.isEmpty() ? null : ("/api/uploads/" + id + "?preview=true")
        };

        String lastErr = "下载失败";
        for (String mp : metaPaths) {
            if (mp == null) continue;
            try {
                Resp r = request("GET", baseUrl + mp, null, false);
                if (r.code == 200 && r.body != null && r.body.trim().startsWith("{")) {
                    JSONObject o = new JSONObject(r.body);
                    String resolved = firstNonEmpty(
                            o.optString("url", ""),
                            o.optString("download_url", ""),
                            o.optString("file_url", ""),
                            o.optString("read_url", ""));
                    if (!resolved.isEmpty()) {
                        String full = resolved.startsWith("http") ? resolved : absolute(baseUrl + mp, resolved);
                        String err = streamUrlFollowRedirectsToFile(full, destFile);
                        if (err == null) return null;
                        lastErr = err;
                    }
                } else if (r.code == 401 || r.code == 403) {
                    lastErr = "登录会话已过期（HTTP " + r.code + "），请重新登录畅课";
                }
            } catch (Exception ignored) { }
        }

        // 2) 回退到直链 blob 接口（带 ?preview=true 及不带参数）
        java.util.List<String> directUrls = new java.util.ArrayList<>();
        if (!id.isEmpty()) {
            directUrls.add(baseUrl + "/api/uploads/" + id + "/blob?preview=true");
            directUrls.add(baseUrl + "/api/uploads/" + id + "/blob");
        }
        if (!rid.isEmpty()) {
            directUrls.add(baseUrl + "/api/uploads/reference/" + rid + "/blob?preview=true");
            directUrls.add(baseUrl + "/api/uploads/reference/" + rid + "/blob");
        }
        if (!id.isEmpty()) {
            directUrls.add(baseUrl + "/api/shared-resources/" + id + "/blob");
        }
        for (String url : directUrls) {
            String err = streamUrlFollowRedirectsToFile(url, destFile);
            if (err == null) return null;
            lastErr = err;
        }
        return lastErr;
    }

    private static String firstNonEmpty(String... vals) {
        for (String v : vals) if (v != null && !v.trim().isEmpty()) return v.trim();
        return "";
    }

    private static String sanitizeRedirectUrl(String raw) {
        if (raw == null) return "";
        return raw.trim().replace(" ", "%20");
    }

    private static String readStreamUtf8(InputStream is) {
        if (is == null) return "";
        try (java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream()) {
            byte[] buf = new byte[4096];
            int n;
            while ((n = is.read(buf)) > 0) bos.write(buf, 0, n);
            return new String(bos.toByteArray(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return "";
        }
    }

    private String streamUrlFollowRedirectsToFile(String startUrl, java.io.File destFile) {
        String currentUrl = sanitizeRedirectUrl(startUrl);
        try {
            for (int hop = 0; hop <= 10; hop++) {
                URL u = new URL(currentUrl);
                HttpURLConnection c = (HttpURLConnection) u.openConnection();
                c.setInstanceFollowRedirects(false);
                c.setRequestMethod("GET");
                c.setConnectTimeout(CONNECT_TIMEOUT);
                c.setReadTimeout(60000);
                c.setRequestProperty("User-Agent", UA);
                c.setRequestProperty("Accept", "*/*");
                if (baseUrl != null && currentUrl.startsWith(baseUrl)) {
                    c.setRequestProperty("Referer", baseUrl + "/");
                    if (sessionId != null && !sessionId.isEmpty()) c.setRequestProperty("X-SESSION-ID", sessionId);
                    installCookies(c, u);
                }
                int code = c.getResponseCode();
                if (code >= 300 && code < 400) {
                    String loc = c.getHeaderField("Location");
                    c.disconnect();
                    if (loc == null || loc.isEmpty()) return "重定向地址为空";
                    currentUrl = sanitizeRedirectUrl(absolute(currentUrl, loc));
                    continue;
                }
                if (code == 401 || code == 403) {
                    c.disconnect();
                    return "无权下载或会话已过期（HTTP " + code + "）";
                }
                if (code != 200) {
                    c.disconnect();
                    return "下载失败（HTTP " + code + "）";
                }
                String ct = c.getContentType();
                String ctLow = ct == null ? "" : ct.toLowerCase();
                if (ctLow.contains("text/html")) {
                    c.disconnect();
                    return "服务端返回网页而非文件（可能需要重新登录）";
                }
                if (ctLow.contains("application/json")) {
                    String jsonBody = readStreamUtf8(c.getInputStream());
                    c.disconnect();
                    try {
                        JSONObject o = new JSONObject(jsonBody);
                        String nested = firstNonEmpty(
                                o.optString("url", ""),
                                o.optString("download_url", ""),
                                o.optString("file_url", ""),
                                o.optString("read_url", ""));
                        if (!nested.isEmpty()) {
                            currentUrl = sanitizeRedirectUrl(nested.startsWith("http") ? nested : absolute(currentUrl, nested));
                            continue;
                        }
                    } catch (Exception ignored) { }
                    return "服务端返回 JSON 而非文件内容";
                }
                long written = 0;
                try (InputStream is = c.getInputStream();
                     java.io.FileOutputStream fos = new java.io.FileOutputStream(destFile, false)) {
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = is.read(buf)) > 0) {
                        fos.write(buf, 0, n);
                        written += n;
                    }
                    fos.flush();
                } finally {
                    c.disconnect();
                }
                if (written <= 0) return "服务端返回空文件";
                return null;
            }
            return "下载重定向次数过多";
        } catch (Exception e) {
            return "下载失败：" + e.getMessage();
        }
    }

    private static String writeResult(Resp r, String failCode) {
        if (r.code == -1) return err(failCode, "网络错误：" + r.body);
        if (r.code == 200 || r.code == 201 || r.code == 204) return "{\"ok\":true}";
        String msg = r.body == null ? "" : r.body.trim();
        try {
            JSONObject o = new JSONObject(msg);
            String m = o.optString("message", o.optString("error", ""));
            if (!m.isEmpty()) msg = m;
        } catch (Exception ignored) { }
        if (msg.length() > 300) msg = msg.substring(0, 300);
        return err(failCode, "HTTP " + r.code + (msg.isEmpty() ? "" : "：" + msg));
    }

    private String readJson(String path, String field) {
        if (baseUrl == null) return err("no_base_url", "请先设置学校入口地址");
        Resp r = request("GET", baseUrl + path, null, false);
        if (r.code == 401 || r.code == 403 || (r.code >= 300 && r.code < 400)) {
            return err("unauthenticated", "会话已失效，请重新登录");
        }        if (r.code != 200) return err("http_" + r.code, "请求失败：" + r.code);
        if (r.body == null || r.body.trim().isEmpty()) return err("empty_body", "响应为空");
        try {
            if (r.body.trim().startsWith("[")) {
                JSONArray arr = new JSONArray(r.body);
                return new JSONObject().put("ok", true).put(field, arr).toString();
            }
            JSONObject obj = new JSONObject(r.body);
            String key = null;
            if (obj.has(field)) key = field;
            else if ("todos".equals(field) && obj.has("todo_list")) key = "todo_list";
            else if (obj.has("data")) key = "data";
            if (key != null) {
                return new JSONObject().put("ok", true).put(field, obj.get(key)).toString();
            }
            return new JSONObject().put("ok", true).put(field, obj).toString();
        } catch (Exception e) {
            return err("invalid_json", "响应不是合法 JSON");
        }
    }

    private static String sha256(String s) {
        try {
            java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
            byte[] d = md.digest(s.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(d.length * 2);
            for (byte b : d) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }

    private static String urlenc(String s) {
        try {
            return java.net.URLEncoder.encode(s, "UTF-8");
        } catch (Exception e) { return s; }
    }
}
