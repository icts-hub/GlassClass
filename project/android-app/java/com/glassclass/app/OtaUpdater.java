package com.glassclass.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * GlassClass 双层安全 OTA 引擎：
 * 1. Web 秒级热更新（下载 zip → SHA-256 校验 → 防 Zip Slip 解压 → 原子切换 → 启动防变砖自动回滚）
 * 2. APK 整包更新（流式下载带实时进度 → SHA-256 完整性校验 → ApkFileProvider 拉起系统包安装器）
 * 3. 默认对接 icts-hub/GlassClass GitHub Releases（ota-manifest.json 优先，自动降级 GitHub Releases API），
 *    同时支持自定义源地址与国内镜像加速前缀。
 */
public final class OtaUpdater {

    public static final String DEFAULT_REPO = "icts-hub/GlassClass";
    public static final String DEFAULT_FEED_URL =
            "https://github.com/icts-hub/GlassClass/releases/latest/download/ota-manifest.json";
    public static final String DEFAULT_GITHUB_API =
            "https://api.github.com/repos/icts-hub/GlassClass/releases/latest";

    private static final String PREF_NAME = "glassclass_ota";
    private static final String KEY_VERIFIED = "web_ota_verified";
    private static final String KEY_BOOT_TRIES = "web_ota_boot_tries";
    private static final String KEY_LAST_ROLLBACK = "web_ota_last_rollback";
    private static final String KEY_LAST_CHECK = "ota_last_check";
    private static final String KEY_PENDING_APK = "pending_apk_file";
    private static final String BUNDLED_URL = "file:///android_asset/www/index.html";

    public interface ProgressListener {
        void onProgress(String stage, long downloaded, long total, int pct);
    }

    private OtaUpdater() { }

    @SuppressWarnings("deprecation")
    public static int getNativeVersionCode(Context ctx) {
        try {
            PackageInfo pi = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            if (Build.VERSION.SDK_INT >= 28) return (int) pi.getLongVersionCode();
            return pi.versionCode;
        } catch (Throwable t) {
            return 1;
        }
    }

    public static String getNativeVersionName(Context ctx) {
        try {
            PackageInfo pi = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            return pi.versionName == null ? "0.17.0" : pi.versionName;
        } catch (Throwable t) {
            return "0.17.0";
        }
    }

    private static JSONObject readBundledVersionJson(Context ctx) {
        try (InputStream is = ctx.getAssets().open("www/version.json")) {
            return new JSONObject(readStreamUtf8(is));
        } catch (Throwable t) {
            return new JSONObject();
        }
    }

    private static File webActiveDir(Context ctx) {
        return new File(new File(ctx.getFilesDir(), "ota_web"), "active");
    }

    private static JSONObject readActiveWebMeta(Context ctx) {
        File meta = new File(webActiveDir(ctx), "meta.json");
        if (!meta.isFile()) return null;
        try (FileInputStream fis = new FileInputStream(meta)) {
            return new JSONObject(readStreamUtf8(fis));
        } catch (Throwable t) {
            return null;
        }
    }

    public static String getVersionInfoJson(Context ctx) {
        JSONObject out = new JSONObject();
        try {
            int nativeCode = getNativeVersionCode(ctx);
            String nativeName = getNativeVersionName(ctx);
            JSONObject bundled = readBundledVersionJson(ctx);
            String bundledWeb = bundled.optString("webVersion", nativeName + ".1");
            String repo = bundled.optString("repo", DEFAULT_REPO);
            String feedUrl = bundled.optString("updateFeedUrl", DEFAULT_FEED_URL);
            String channel = bundled.optString("channel", "stable");
            String notes = bundled.optString("releaseNotes", "");

            JSONObject activeMeta = readActiveWebMeta(ctx);
            boolean usingWebOta = false;
            String activeWeb = bundledWeb;
            if (activeMeta != null && new File(webActiveDir(ctx), "index.html").isFile()) {
                int reqNative = activeMeta.optInt("minNativeCode", 1);
                String wv = activeMeta.optString("webVersion", "");
                if (reqNative <= nativeCode && compareSemVer(wv, bundledWeb) > 0) {
                    usingWebOta = true;
                    activeWeb = wv;
                }
            }

            SharedPreferences sp = ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
            out.put("versionName", nativeName);
            out.put("versionCode", nativeCode);
            out.put("bundledWebVersion", bundledWeb);
            out.put("activeWebVersion", activeWeb);
            out.put("usingWebOta", usingWebOta);
            out.put("webOtaVerified", sp.getBoolean(KEY_VERIFIED, false));
            out.put("lastRollbackReason", sp.getString(KEY_LAST_ROLLBACK, ""));
            out.put("repo", repo);
            out.put("defaultFeedUrl", feedUrl);
            out.put("channel", channel);
            out.put("releaseNotes", notes);
            out.put("lastCheckedAt", sp.getLong(KEY_LAST_CHECK, 0L));
        } catch (Throwable ignored) { }
        return out.toString();
    }

    /**
     * 安全解析启动入口 URL：
     * - 若存在合法且版本高于内置包的 Web OTA，则优先加载热更目录
     * - 连续 2 次未成功回调 notifyReady() 自动回滚至 APK 内置版本，防止白屏变砖
     */
    public static String resolveStartUrl(Context ctx) {
        try {
            File activeDir = webActiveDir(ctx);
            File indexFile = new File(activeDir, "index.html");
            JSONObject meta = readActiveWebMeta(ctx);
            if (meta == null || !indexFile.isFile()) return BUNDLED_URL;

            int nativeCode = getNativeVersionCode(ctx);
            JSONObject bundled = readBundledVersionJson(ctx);
            String bundledWeb = bundled.optString("webVersion", getNativeVersionName(ctx) + ".1");
            int minNative = meta.optInt("minNativeCode", 1);
            String activeWeb = meta.optString("webVersion", "");

            // 原生 APK 已升级到更新版本时，自动清理旧的热更包并启用内置最新资源
            if (minNative > nativeCode || compareSemVer(activeWeb, bundledWeb) <= 0) {
                rollbackWebOta(ctx, "superseded_by_apk");
                return BUNDLED_URL;
            }

            SharedPreferences sp = ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
            boolean verified = sp.getBoolean(KEY_VERIFIED, false);
            int tries = sp.getInt(KEY_BOOT_TRIES, 0);
            if (!verified && tries >= 2) {
                rollbackWebOta(ctx, "boot_crash_guard");
                return BUNDLED_URL;
            }
            if (!verified) {
                sp.edit().putInt(KEY_BOOT_TRIES, tries + 1).apply();
            }
            return "file://" + indexFile.getAbsolutePath();
        } catch (Throwable t) {
            return BUNDLED_URL;
        }
    }

    public static void markWebOtaBootVerified(Context ctx) {
        try {
            SharedPreferences sp = ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
            sp.edit().putBoolean(KEY_VERIFIED, true).putInt(KEY_BOOT_TRIES, 0).apply();
        } catch (Throwable ignored) { }
    }

    public static void rollbackWebOta(Context ctx, String reason) {
        try {
            deleteRecursive(webActiveDir(ctx));
            SharedPreferences sp = ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
            sp.edit()
                    .putBoolean(KEY_VERIFIED, false)
                    .putInt(KEY_BOOT_TRIES, 0)
                    .putString(KEY_LAST_ROLLBACK, reason == null ? "manual" : reason)
                    .apply();
        } catch (Throwable ignored) { }
    }

    public static String applyMirror(String rawUrl, String mirrorPrefix) {
        String u = rawUrl == null ? "" : rawUrl.trim();
        String m = mirrorPrefix == null ? "" : mirrorPrefix.trim();
        if (m.isEmpty() || !m.startsWith("https://")) return u;
        if (u.startsWith("https://github.com/")
                || u.startsWith("https://raw.githubusercontent.com/")
                || u.startsWith("https://objects.githubusercontent.com/")) {
            if (!m.endsWith("/")) m += "/";
            return m + u;
        }
        return u;
    }

    public static String checkForUpdate(Context ctx, String customFeedUrl, String mirrorPrefix) {
        JSONObject out = new JSONObject();
        try {
            String feed = (customFeedUrl == null || customFeedUrl.trim().isEmpty())
                    ? DEFAULT_FEED_URL : customFeedUrl.trim();
            if (!feed.startsWith("https://")) {
                return out.put("ok", false).put("error", "更新清单地址必须使用 HTTPS 协议").toString();
            }

            JSONObject cur = new JSONObject(getVersionInfoJson(ctx));
            int curCode = cur.optInt("versionCode", 1);
            String curName = cur.optString("versionName", "0.17.0");
            String curWeb = cur.optString("activeWebVersion", curName + ".1");

            JSONObject manifest = null;
            String usedSource = "manifest";
            String fetchErr = null;
            try {
                String body = httpGetString(applyMirror(feed, mirrorPrefix), curName);
                JSONObject parsed = new JSONObject(body);
                if (parsed.has("tag_name") && parsed.has("assets")) {
                    manifest = convertGitHubReleaseToManifest(parsed);
                    usedSource = "github_api";
                } else {
                    manifest = parsed;
                }
            } catch (Exception e) {
                fetchErr = e.getMessage();
            }

            // 若默认 GitHub Release 未上传 ota-manifest.json，自动降级读取 GitHub Releases REST API
            if (manifest == null && (feed.equals(DEFAULT_FEED_URL) || feed.contains("github.com/icts-hub/GlassClass"))) {
                try {
                    String apiBody = httpGetString(DEFAULT_GITHUB_API, curName);
                    manifest = convertGitHubReleaseToManifest(new JSONObject(apiBody));
                    usedSource = "github_api";
                    fetchErr = null;
                } catch (Exception e2) {
                    if (fetchErr == null) fetchErr = e2.getMessage();
                }
            }

            if (manifest == null) {
                return out.put("ok", false)
                        .put("error", "无法连接更新源：" + (fetchErr == null ? "网络异常，可尝试配置国内镜像加速" : fetchErr))
                        .toString();
            }

            ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
                    .edit().putLong(KEY_LAST_CHECK, System.currentTimeMillis()).apply();

            String sigStatus = verifyManifestSignature(ctx, manifest);
            if ("invalid".equals(sigStatus)) {
                return out.put("ok", false)
                        .put("signatureStatus", "invalid")
                        .put("error", "更新清单签名校验未通过（可能遭遇镜像源篡改），已拒绝应用此更新")
                        .toString();
            }

            int remCode = manifest.optInt("versionCode", 0);
            String remName = stripLeadingV(manifest.optString("versionName", ""));
            String remWeb = stripLeadingV(manifest.optString("webVersion", ""));
            int remMinNative = manifest.optInt("minNativeCode", 1);
            JSONObject apkObj = manifest.optJSONObject("apk");
            JSONObject webObj = manifest.optJSONObject("web");
            String apkUrl = apkObj != null ? apkObj.optString("url", "") : manifest.optString("apkUrl", "");
            String webUrl = webObj != null ? webObj.optString("url", "") : manifest.optString("webBundleUrl", "");

            boolean apkAvailable = !apkUrl.isEmpty() && (
                    (remCode > 0 && remCode > curCode)
                            || (!remName.isEmpty() && compareSemVer(remName, curName) > 0)
            );
            boolean webAvailable = !apkAvailable && !webUrl.isEmpty()
                    && remMinNative <= curCode
                    && !remWeb.isEmpty()
                    && compareSemVer(remWeb, curWeb) > 0;

            String updateKind = apkAvailable ? "apk" : (webAvailable ? "web" : "none");

            out.put("ok", true);
            out.put("source", usedSource);
            out.put("signatureStatus", sigStatus);
            out.put("checkedAt", System.currentTimeMillis());
            out.put("updateKind", updateKind);
            out.put("apkAvailable", apkAvailable);
            out.put("webAvailable", webAvailable);
            out.put("current", cur);
            out.put("remote", manifest);
            out.put("changelog", manifest.optString("changelog", ""));
            out.put("publishedAt", manifest.optString("publishedAt", ""));
            if (apkObj != null) out.put("apk", apkObj);
            if (webObj != null) out.put("web", webObj);
            return out.toString();
        } catch (Throwable t) {
            try { return out.put("ok", false).put("error", "检查更新失败：" + t.getMessage()).toString(); }
            catch (Throwable ignored) { return "{\"ok\":false}"; }
        }
    }

    /** 构造与 build-apk.ps1 完全一致的规范化清单签名载荷，阻断镜像源同时篡改 URL 与 SHA-256 */
    public static String canonicalManifestPayload(JSONObject m) {
        if (m == null) return "";
        JSONObject apk = m.optJSONObject("apk");
        JSONObject web = m.optJSONObject("web");
        String apkSha = apk != null ? apk.optString("sha256", "") : m.optString("apkSha256", "");
        String webSha = web != null ? web.optString("sha256", "") : m.optString("webSha256", "");
        return "v1|"
                + m.optString("repo", DEFAULT_REPO).trim() + "|"
                + stripLeadingV(m.optString("versionName", "")) + "|"
                + m.optInt("versionCode", 0) + "|"
                + stripLeadingV(m.optString("webVersion", "")) + "|"
                + m.optInt("minNativeCode", 1) + "|"
                + apkSha.trim().toLowerCase() + "|"
                + webSha.trim().toLowerCase();
    }

    /**
     * 校验 ota-manifest.json 的 RSA-2048 (SHA256withRSA) 离线公钥签名：
     * - 若内置了 ota_public_key_spki：强制严格验签，缺少签名或验签失败返回 "invalid"
     * - 若本地开发未配置公钥：返回 "unconfigured"（若清单仍携带签名则返回 "signed_unpinned"）
     */
    public static String verifyManifestSignature(Context ctx, JSONObject manifest) {
        if (manifest == null) return "invalid";
        String pubSpki = "";
        try {
            if (ctx != null) {
                int resId = ctx.getResources().getIdentifier("ota_public_key_spki", "string", ctx.getPackageName());
                if (resId != 0) pubSpki = ctx.getString(resId);
            }
        } catch (Throwable ignored) { }
        pubSpki = pubSpki == null ? "" : pubSpki.replaceAll("\\s+", "");
        String sigB64 = manifest.optString("signature", "").replaceAll("\\s+", "");
        if (pubSpki.isEmpty()) {
            return sigB64.isEmpty() ? "unconfigured" : "signed_unpinned";
        }
        if (sigB64.isEmpty()) {
            return "invalid";
        }
        try {
            byte[] keyBytes = android.util.Base64.decode(pubSpki, android.util.Base64.DEFAULT);
            PublicKey pub = KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(keyBytes));
            Signature verifier = Signature.getInstance("SHA256withRSA");
            verifier.initVerify(pub);
            verifier.update(canonicalManifestPayload(manifest).getBytes(StandardCharsets.UTF_8));
            byte[] sigBytes = android.util.Base64.decode(sigB64, android.util.Base64.DEFAULT);
            return verifier.verify(sigBytes) ? "verified" : "invalid";
        } catch (Throwable t) {
            return "invalid";
        }
    }

    private static JSONObject convertGitHubReleaseToManifest(JSONObject rel) throws Exception {
        JSONObject m = new JSONObject();
        String tag = stripLeadingV(rel.optString("tag_name", ""));
        m.put("schema", 1);
        m.put("repo", DEFAULT_REPO);
        m.put("versionName", tag);
        m.put("versionCode", 0);
        m.put("webVersion", tag.isEmpty() ? "" : (tag + ".1"));
        m.put("minNativeCode", 1);
        m.put("publishedAt", rel.optString("published_at", ""));
        m.put("changelog", rel.optString("body", ""));
        JSONArray assets = rel.optJSONArray("assets");
        if (assets != null) {
            for (int i = 0; i < assets.length(); i++) {
                JSONObject a = assets.optJSONObject(i);
                if (a == null) continue;
                String name = a.optString("name", "");
                String dl = a.optString("browser_download_url", "");
                String digest = a.optString("digest", "");
                if (digest.startsWith("sha256:")) digest = digest.substring(7);
                long sz = a.optLong("size", 0L);
                if (name.toLowerCase().endsWith(".apk") && !m.has("apk")) {
                    m.put("apk", new JSONObject().put("name", name).put("url", dl).put("sha256", digest).put("size", sz));
                } else if (name.toLowerCase().endsWith(".zip") && name.toLowerCase().contains("web") && !m.has("web")) {
                    m.put("web", new JSONObject().put("name", name).put("url", dl).put("sha256", digest).put("size", sz));
                }
            }
        }
        return m;
    }

    public static String downloadAndApplyWebOta(Context ctx, String rawUrl, String expectedSha256,
                                                String webVersion, int minNativeCode, String mirrorPrefix,
                                                ProgressListener listener) {
        JSONObject out = new JSONObject();
        File dlZip = new File(ctx.getCacheDir(), "ota_web_dl.zip");
        File otaRoot = new File(ctx.getFilesDir(), "ota_web");
        File staging = new File(otaRoot, "staging");
        File active = new File(otaRoot, "active");
        File backup = new File(otaRoot, "prev");
        try {
            String url = applyMirror(rawUrl, mirrorPrefix);
            if (!url.startsWith("https://")) throw new Exception("热更包地址必须为 HTTPS");
            String actualSha = downloadFileWithSha256(url, dlZip, getNativeVersionName(ctx), "web", listener);
            String exp = expectedSha256 == null ? "" : expectedSha256.trim().toLowerCase();
            if (!exp.isEmpty() && !exp.equals(actualSha)) {
                throw new Exception("SHA-256 校验不通过，已中止热更新以保护安全");
            }

            deleteRecursive(staging);
            if (!staging.mkdirs()) throw new Exception("无法创建热更新暂存目录");
            String stagingCanon = staging.getCanonicalPath() + File.separator;

            try (ZipInputStream zis = new ZipInputStream(new FileInputStream(dlZip))) {
                ZipEntry ze;
                byte[] buf = new byte[16384];
                while ((ze = zis.getNextEntry()) != null) {
                    String name = ze.getName();
                    if (name == null || name.isEmpty() || name.contains("..")) {
                        throw new SecurityException("非法热更包路径：" + name);
                    }
                    File dest = new File(staging, name);
                    String destCanon = dest.getCanonicalPath();
                    if (!destCanon.startsWith(stagingCanon)) {
                        throw new SecurityException("检测到路径穿越，已拒绝解压");
                    }
                    if (ze.isDirectory()) {
                        dest.mkdirs();
                    } else {
                        File parent = dest.getParentFile();
                        if (parent != null && !parent.exists()) parent.mkdirs();
                        try (FileOutputStream fos = new FileOutputStream(dest)) {
                            int n;
                            while ((n = zis.read(buf)) > 0) fos.write(buf, 0, n);
                        }
                    }
                    zis.closeEntry();
                }
            }

            if (!new File(staging, "index.html").isFile() || !new File(staging, "app.js").isFile()) {
                throw new Exception("热更包缺少核心文件 index.html 或 app.js");
            }

            JSONObject meta = new JSONObject();
            meta.put("webVersion", webVersion == null ? "" : webVersion.trim());
            meta.put("minNativeCode", Math.max(1, minNativeCode));
            meta.put("sha256", actualSha);
            meta.put("installedAt", System.currentTimeMillis());
            try (FileOutputStream fos = new FileOutputStream(new File(staging, "meta.json"))) {
                fos.write(meta.toString().getBytes(StandardCharsets.UTF_8));
            }

            // 原子目录替换
            deleteRecursive(backup);
            if (active.exists() && !active.renameTo(backup)) {
                deleteRecursive(active);
            }
            if (!staging.renameTo(active)) {
                if (backup.exists()) backup.renameTo(active);
                throw new Exception("热更新目录切换失败");
            }
            deleteRecursive(backup);

            SharedPreferences sp = ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
            sp.edit()
                    .putBoolean(KEY_VERIFIED, false)
                    .putInt(KEY_BOOT_TRIES, 0)
                    .putString(KEY_LAST_ROLLBACK, "")
                    .apply();

            out.put("ok", true).put("kind", "web").put("webVersion", webVersion).put("sha256", actualSha);
            return out.toString();
        } catch (Throwable t) {
            deleteRecursive(staging);
            try { return out.put("ok", false).put("kind", "web").put("error", t.getMessage()).toString(); }
            catch (Throwable ignored) { return "{\"ok\":false,\"kind\":\"web\"}"; }
        } finally {
            try { if (dlZip.exists()) dlZip.delete(); } catch (Throwable ignored) { }
        }
    }

    public static String downloadAndInstallApk(Context ctx, String rawUrl, String expectedSha256,
                                               String versionName, String mirrorPrefix,
                                               ProgressListener listener) {
        JSONObject out = new JSONObject();
        try {
            String url = applyMirror(rawUrl, mirrorPrefix);
            if (!url.startsWith("https://")) throw new Exception("安装包地址必须为 HTTPS");

            File dir = new File(ctx.getCacheDir(), "ota_apk");
            if (!dir.exists()) dir.mkdirs();
            // 清理历史残余 APK
            File[] oldFiles = dir.listFiles();
            if (oldFiles != null) {
                for (File f : oldFiles) {
                    if (f.isFile() && f.getName().endsWith(".apk")) f.delete();
                }
            }
            String safeVer = (versionName == null || versionName.trim().isEmpty())
                    ? String.valueOf(System.currentTimeMillis())
                    : versionName.trim().replaceAll("[^0-9A-Za-z._-]", "_");
            String fileName = "GlassClass-" + safeVer + ".apk";
            File apkFile = new File(dir, fileName);

            String actualSha = downloadFileWithSha256(url, apkFile, getNativeVersionName(ctx), "apk", listener);
            String exp = expectedSha256 == null ? "" : expectedSha256.trim().toLowerCase();
            if (!exp.isEmpty() && !exp.equals(actualSha)) {
                apkFile.delete();
                throw new Exception("APK SHA-256 校验失败，已删除损坏文件");
            }

            ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
                    .edit().putString(KEY_PENDING_APK, fileName).apply();

            if (Build.VERSION.SDK_INT >= 26 && !ctx.getPackageManager().canRequestPackageInstalls()) {
                out.put("ok", true).put("kind", "apk").put("needInstallPermission", true)
                        .put("fileName", fileName).put("sha256", actualSha);
                return out.toString();
            }

            launchApkInstaller(ctx, fileName);
            out.put("ok", true).put("kind", "apk").put("launched", true)
                    .put("fileName", fileName).put("sha256", actualSha);
            return out.toString();
        } catch (Throwable t) {
            try { return out.put("ok", false).put("kind", "apk").put("error", t.getMessage()).toString(); }
            catch (Throwable ignored) { return "{\"ok\":false,\"kind\":\"apk\"}"; }
        }
    }

    public static boolean launchPendingApkIfReady(Context ctx) {
        try {
            if (Build.VERSION.SDK_INT >= 26 && !ctx.getPackageManager().canRequestPackageInstalls()) return false;
            SharedPreferences sp = ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
            String name = sp.getString(KEY_PENDING_APK, "");
            if (name == null || name.isEmpty()) return false;
            File f = new File(new File(ctx.getCacheDir(), "ota_apk"), name);
            if (!f.isFile()) {
                sp.edit().remove(KEY_PENDING_APK).apply();
                return false;
            }
            sp.edit().remove(KEY_PENDING_APK).apply();
            launchApkInstaller(ctx, name);
            return true;
        } catch (Throwable t) {
            return false;
        }
    }

    public static void launchApkInstaller(Context ctx, String fileName) {
        Uri uri = ApkFileProvider.uriForApk(fileName);
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(uri, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(i);
    }

    public static void openInstallPermissionSettings(Context ctx) {
        if (Build.VERSION.SDK_INT >= 26) {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + ctx.getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(i);
        }
    }

    private static HttpURLConnection openFollowingHttpsRedirects(String startUrl, String userVer) throws Exception {
        String current = startUrl;
        for (int hop = 0; hop <= 6; hop++) {
            if (!current.startsWith("https://")) throw new Exception("仅允许 HTTPS 下载地址");
            HttpURLConnection c = (HttpURLConnection) new URL(current).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            c.setRequestProperty("User-Agent", "GlassClass-Android/" + userVer);
            c.setRequestProperty("Accept", "*/*");
            int code = c.getResponseCode();
            if (code >= 300 && code < 400) {
                String loc = c.getHeaderField("Location");
                c.disconnect();
                if (loc == null || loc.isEmpty()) throw new Exception("重定向地址为空");
                current = new URL(new URL(current), loc).toString();
                continue;
            }
            if (code != 200) {
                c.disconnect();
                throw new Exception("HTTP " + code);
            }
            return c;
        }
        throw new Exception("重定向次数过多");
    }

    private static String httpGetString(String url, String userVer) throws Exception {
        HttpURLConnection c = openFollowingHttpsRedirects(url, userVer);
        try (InputStream is = c.getInputStream()) {
            return readStreamUtf8(is);
        } finally {
            c.disconnect();
        }
    }

    private static String downloadFileWithSha256(String url, File dest, String userVer,
                                                 String stage, ProgressListener listener) throws Exception {
        HttpURLConnection c = openFollowingHttpsRedirects(url, userVer);
        try (InputStream is = c.getInputStream();
             FileOutputStream fos = new FileOutputStream(dest)) {
            long total = c.getContentLengthLong();
            long done = 0L;
            long lastEmit = 0L;
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[16384];
            int n;
            while ((n = is.read(buf)) > 0) {
                fos.write(buf, 0, n);
                md.update(buf, 0, n);
                done += n;
                long now = System.currentTimeMillis();
                if (listener != null && (now - lastEmit >= 120 || (total > 0 && done >= total))) {
                    lastEmit = now;
                    int pct = total > 0 ? (int) Math.min(100, (done * 100L) / total) : -1;
                    listener.onProgress(stage, done, total, pct);
                }
            }
            fos.flush();
            if (listener != null) listener.onProgress(stage, done, total > 0 ? total : done, 100);
            byte[] digest = md.digest();
            StringBuilder hex = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                hex.append(String.format("%02x", b & 0xff));
            }
            return hex.toString();
        } finally {
            c.disconnect();
        }
    }

    private static String readStreamUtf8(InputStream is) throws IOException {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = is.read(buf)) > 0) bos.write(buf, 0, n);
        return bos.toString("UTF-8");
    }

    private static void deleteRecursive(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] children = f.listFiles();
            if (children != null) {
                for (File c : children) deleteRecursive(c);
            }
        }
        f.delete();
    }

    private static String stripLeadingV(String s) {
        if (s == null) return "";
        String t = s.trim();
        return (t.startsWith("v") || t.startsWith("V")) ? t.substring(1) : t;
    }

    public static int compareSemVer(String a, String b) {
        String[] pa = stripLeadingV(a).split("\\.");
        String[] pb = stripLeadingV(b).split("\\.");
        int len = Math.max(pa.length, pb.length);
        for (int i = 0; i < len; i++) {
            int va = parseNumPart(i < pa.length ? pa[i] : "0");
            int vb = parseNumPart(i < pb.length ? pb[i] : "0");
            if (va != vb) return Integer.compare(va, vb);
        }
        return 0;
    }

    private static int parseNumPart(String s) {
        if (s == null) return 0;
        String digits = s.replaceAll("[^0-9].*$", "");
        if (digits.isEmpty()) return 0;
        try { return Integer.parseInt(digits); } catch (Exception e) { return 0; }
    }
}
