package com.glassclass.app;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.net.CookieStore;
import java.net.HttpCookie;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * 加密的 CookieStore。
 *
 * 目的：让用户自己的登录会话在 App 进程重启后仍然可用，而不是每次启动都要求重新登录。
 * 边界：
 *  - 只保存服务端下发的 Cookie；不保存账号、密码或任何请求体
 *  - 文件位于应用私有目录，AES-256-GCM 加密，密钥由 AndroidKeyStore 生成且不可导出
 *  - 不写日志；解密失败或文件损坏时丢弃会话，绝不放宽校验
 *  - 是否允许客户端保留会话取决于用户所在学校的服务条款，本类只提供本机会话管理能力
 */
final class PersistentCookieStore implements CookieStore {

    private static final String KEY_ALIAS = "glassclass.session.v1";
    private static final String FILE_NAME = "session.bin";
    private static final int MAGIC = 0x47435331; // "GCS1"
    private static final byte FORMAT = 1;
    private static final int MAX_FILE_BYTES = 2 * 1024 * 1024;
    private static final int MAX_COOKIES = 512;
    private static final int MAX_FIELD_CHARS = 8192;

    private final File file;
    private final Map<String, HttpCookie> jar = new LinkedHashMap<>();

    PersistentCookieStore(Context context) {
        File dir = (context == null) ? null : context.getFilesDir();
        this.file = (dir == null) ? null : new File(dir, FILE_NAME);
        load();
    }

    /* ---------- CookieStore ---------- */

    @Override
    public synchronized void add(URI uri, HttpCookie cookie) {
        if (cookie == null || cookie.getName() == null) return;
        try {
            normalize(uri, cookie);
        } catch (IllegalArgumentException ignored) {
            return; // 域/路径非法时丢弃该 Cookie，不猜测修复
        }
        if (jar.size() >= MAX_COOKIES && !jar.containsKey(key(cookie))) {
            Iterator<String> it = jar.keySet().iterator();
            if (it.hasNext()) { it.next(); it.remove(); }
        }
        jar.put(key(cookie), cookie);
        save();
    }

    @Override
    public synchronized List<HttpCookie> get(URI uri) {
        List<HttpCookie> out = new ArrayList<>();
        boolean changed = evictExpired();
        for (HttpCookie c : jar.values()) {
            if (uri == null || matches(c, uri)) out.add(c);
        }
        if (changed) save();
        return out;
    }

    @Override
    public synchronized List<HttpCookie> getCookies() {
        boolean changed = evictExpired();
        List<HttpCookie> out = new ArrayList<>(jar.values());
        if (changed) save();
        return out;
    }

    @Override
    public synchronized List<URI> getURIs() {
        List<URI> out = new ArrayList<>();
        for (HttpCookie c : jar.values()) {
            String domain = c.getDomain();
            if (domain == null) continue;
            try {
                String path = (c.getPath() == null) ? "/" : c.getPath();
                out.add(new URI(c.getSecure() ? "https" : "http", domain, path, null));
            } catch (Exception ignored) { /* 无法表达的 URI 不返回 */ }
        }
        return out;
    }

    @Override
    public synchronized boolean remove(URI uri, HttpCookie cookie) {
        if (cookie == null) return false;
        try {
            normalize(uri, cookie);
        } catch (IllegalArgumentException ignored) {
            return false;
        }
        boolean removed = jar.remove(key(cookie)) != null;
        if (removed) save();
        return removed;
    }

    @Override
    public synchronized boolean removeAll() {
        boolean had = !jar.isEmpty();
        jar.clear();
        if (file != null && file.exists()) file.delete();
        return had;
    }

    /* ---------- 序列化 ---------- */

    private static String key(HttpCookie c) {
        String domain = c.getDomain() == null ? "" : c.getDomain().toLowerCase();
        String path = c.getPath() == null ? "/" : c.getPath();
        return domain + "|" + path + "|" + c.getName();
    }

    /** 补齐 Set-Cookie 未显式给出的 domain/path（与浏览器默认行为一致）。 */
    private static void normalize(URI uri, HttpCookie cookie) {
        if (cookie.getDomain() == null && uri != null && uri.getHost() != null) {
            cookie.setDomain(uri.getHost());
        }
        if (cookie.getPath() == null) {
            String path = defaultPath(uri);
            if (path != null) cookie.setPath(path);
        }
    }

    private static String defaultPath(URI uri) {
        if (uri == null) return null;
        String p = uri.getPath();
        if (p == null || p.isEmpty() || p.charAt(0) != '/') return null;
        int i = p.lastIndexOf('/');
        if (i <= 0) return null;
        return p.substring(0, i);
    }

    /** RFC 6265 的 domain/path/secure 匹配；Android 的 HttpCookie 未公开 matches(URI)。 */
    private static boolean matches(HttpCookie c, URI uri) {
        if (c.hasExpired()) return false;
        String host = uri.getHost();
        String domain = c.getDomain();
        if (host == null || domain == null || domain.isEmpty()) return false;
        String d = domain.startsWith(".") ? domain.substring(1) : domain;
        String h = host.toLowerCase();
        if (!h.equals(d.toLowerCase()) && !h.endsWith("." + d.toLowerCase())) return false;

        String path = uri.getPath();
        if (path == null || path.isEmpty()) path = "/";
        String cp = c.getPath();
        if (cp == null || cp.isEmpty()) cp = "/";
        if (!path.equals(cp)) {
            if (!path.startsWith(cp)) return false;
            if (!cp.endsWith("/") && path.charAt(cp.length()) != '/') return false;
        }
        return !c.getSecure() || "https".equalsIgnoreCase(uri.getScheme());
    }

    private boolean evictExpired() {
        boolean changed = false;
        Iterator<Map.Entry<String, HttpCookie>> it = jar.entrySet().iterator();
        while (it.hasNext()) {
            if (it.next().getValue().hasExpired()) { it.remove(); changed = true; }
        }
        return changed;
    }

    private void load() {
        if (file == null || !file.exists()) return;
        long len = file.length();
        if (len <= 0 || len > MAX_FILE_BYTES) { file.delete(); return; }
        byte[] raw = readFile();
        if (raw == null) { file.delete(); return; }
        byte[] plain = decrypt(raw);
        if (plain == null) { file.delete(); return; }
        try {
            JSONArray arr = new JSONArray(new String(plain, StandardCharsets.UTF_8));
            for (int i = 0; i < arr.length() && jar.size() < MAX_COOKIES; i++) {
                HttpCookie c = fromJson(arr.optJSONObject(i));
                if (c != null && !c.hasExpired()) jar.put(key(c), c);
            }
        } catch (Exception e) {
            jar.clear();
            file.delete();
        }
    }

    private synchronized void save() {
        if (file == null) return;
        if (jar.isEmpty()) {
            if (file.exists()) file.delete();
            return;
        }
        try {
            JSONArray arr = new JSONArray();
            for (HttpCookie c : jar.values()) {
                if (c.hasExpired()) continue;
                JSONObject o = toJson(c);
                if (o != null) arr.put(o);
            }
            byte[] plain = arr.toString().getBytes(StandardCharsets.UTF_8);
            if (plain.length > MAX_FILE_BYTES) return; // 超限时保留旧文件，不写半截数据
            byte[] sealed = encrypt(plain);
            if (sealed == null) return;
            writeAtomic(sealed);
        } catch (Exception ignored) {
            // 持久化失败不应影响当前会话；下一次写入会再尝试
        }
    }

    private static JSONObject toJson(HttpCookie c) {
        try {
            JSONObject o = new JSONObject();
            o.put("name", limit(c.getName()));
            o.put("value", limit(c.getValue()));
            if (c.getDomain() != null) o.put("domain", limit(c.getDomain()));
            if (c.getPath() != null) o.put("path", limit(c.getPath()));
            o.put("secure", c.getSecure());
            o.put("httpOnly", c.isHttpOnly());
            o.put("maxAge", c.getMaxAge());
            o.put("version", c.getVersion());
            return o;
        } catch (Exception e) {
            return null;
        }
    }

    private static HttpCookie fromJson(JSONObject o) {
        if (o == null) return null;
        try {
            String name = o.optString("name", null);
            String value = o.optString("value", null);
            if (name == null || name.isEmpty() || value == null) return null;
            if (name.length() > MAX_FIELD_CHARS || value.length() > MAX_FIELD_CHARS) return null;
            HttpCookie c = new HttpCookie(name, value);
            String domain = o.optString("domain", null);
            if (domain != null && !domain.isEmpty()) c.setDomain(domain);
            String path = o.optString("path", null);
            if (path != null && !path.isEmpty()) c.setPath(path);
            c.setSecure(o.optBoolean("secure", false));
            c.setHttpOnly(o.optBoolean("httpOnly", false));
            c.setMaxAge(o.optLong("maxAge", -1L));
            c.setVersion(o.optInt("version", 0));
            return c;
        } catch (Exception e) {
            return null;
        }
    }

    private static String limit(String s) {
        if (s == null) return "";
        return s.length() <= MAX_FIELD_CHARS ? s : s.substring(0, MAX_FIELD_CHARS);
    }

    private byte[] readFile() {
        FileInputStream in = null;
        try {
            in = new FileInputStream(file);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n, total = 0;
            while ((n = in.read(buf)) > 0) {
                total += n;
                if (total > MAX_FILE_BYTES) return null;
                out.write(buf, 0, n);
            }
            return out.toByteArray();
        } catch (Exception e) {
            return null;
        } finally {
            if (in != null) try { in.close(); } catch (Exception ignored) { }
        }
    }

    private void writeAtomic(byte[] data) {
        File tmp = new File(file.getParentFile(), file.getName() + ".tmp");
        FileOutputStream out = null;
        try {
            out = new FileOutputStream(tmp);
            out.write(data);
            out.getFD().sync();
        } catch (Exception e) {
            if (tmp.exists()) tmp.delete();
            return;
        } finally {
            if (out != null) try { out.close(); } catch (Exception ignored) { }
        }
        if (!tmp.renameTo(file)) {
            file.delete();
            if (!tmp.renameTo(file)) tmp.delete();
        }
    }

    /* ---------- AndroidKeyStore + AES-GCM ---------- */

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        KeyStore.Entry entry = ks.getEntry(KEY_ALIAS, null);
        if (entry instanceof KeyStore.SecretKeyEntry) {
            return ((KeyStore.SecretKeyEntry) entry).getSecretKey();
        }
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        kg.init(new KeyGenParameterSpec.Builder(KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setRandomizedEncryptionRequired(true)
                .build());
        return kg.generateKey();
    }

    private static byte[] encrypt(byte[] plain) {
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key());
            byte[] iv = cipher.getIV();
            if (iv == null || iv.length == 0 || iv.length > 255) return null;
            byte[] cipherText = cipher.doFinal(plain);
            ByteArrayOutputStream buf = new ByteArrayOutputStream();
            DataOutputStream out = new DataOutputStream(buf);
            out.writeInt(MAGIC);
            out.writeByte(FORMAT);
            out.writeByte(iv.length);
            out.write(iv);
            out.writeInt(cipherText.length);
            out.write(cipherText);
            out.flush();
            return buf.toByteArray();
        } catch (Exception e) {
            return null;
        }
    }

    private static byte[] decrypt(byte[] sealed) {
        try {
            DataInputStream in = new DataInputStream(new ByteArrayInputStream(sealed));
            if (in.readInt() != MAGIC) return null;
            if (in.readUnsignedByte() != FORMAT) return null;
            int ivLen = in.readUnsignedByte();
            if (ivLen < 12 || ivLen > 16) return null;
            byte[] iv = new byte[ivLen];
            in.readFully(iv);
            int ctLen = in.readInt();
            if (ctLen <= 0 || ctLen > MAX_FILE_BYTES) return null;
            byte[] cipherText = new byte[ctLen];
            in.readFully(cipherText);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, iv));
            return cipher.doFinal(cipherText);
        } catch (Exception e) {
            return null;
        }
    }
}
