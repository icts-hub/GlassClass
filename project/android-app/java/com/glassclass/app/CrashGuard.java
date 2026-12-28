package com.glassclass.app;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.os.Build;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * 原生崩溃留痕守护器：
 * - 捕获未处理 Java 异常并脱敏（自动抹去密码、Cookie、Session、API Key 及学号数字串）
 * - 写入应用私有目录 last_crash.json，供设置页「导出脱敏诊断报告」一键附带排查
 * - 严格串联系统默认异常处理器，不吞异常也不干扰系统崩溃回收
 */
public final class CrashGuard {

    private static final String CRASH_FILE = "last_crash.json";
    private static volatile boolean installed = false;

    private static final Pattern SECRET_KV = Pattern.compile(
            "(?i)(password|passwd|pwd|cookie|session|token|authorization|api[_-]?key|secret)\\s*[:=]\\s*[^\\s,;\"'}]+");
    private static final Pattern SK_KEY = Pattern.compile("sk-[A-Za-z0-9_-]{8,}");
    private static final Pattern LONG_ID = Pattern.compile("\\b\\d{8,14}\\b");

    private CrashGuard() { }

    public static synchronized void install(final Context ctx) {
        if (installed || ctx == null) return;
        installed = true;
        final Context appCtx = ctx.getApplicationContext();
        final Thread.UncaughtExceptionHandler prev = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((thread, throwable) -> {
            try {
                writeCrash(appCtx, thread, throwable);
            } catch (Throwable ignored) { }
            if (prev != null) {
                prev.uncaughtException(thread, throwable);
            }
        });
    }

    public static String redact(String raw) {
        if (raw == null) return "";
        String s = SECRET_KV.matcher(raw).replaceAll("$1=[REDACTED]");
        s = SK_KEY.matcher(s).replaceAll("sk-[REDACTED]");
        s = LONG_ID.matcher(s).replaceAll("[ID]");
        return s;
    }

    private static void writeCrash(Context ctx, Thread thread, Throwable throwable) {
        if (ctx == null || throwable == null) return;
        try {
            StringWriter sw = new StringWriter();
            PrintWriter pw = new PrintWriter(sw);
            throwable.printStackTrace(pw);
            pw.flush();
            String trace = redact(sw.toString());
            if (trace.length() > 7200) {
                trace = trace.substring(0, 7200) + "\n... [truncated]";
            }

            String verName = "";
            long verCode = 0;
            try {
                PackageInfo pi = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
                if (pi != null) {
                    verName = pi.versionName == null ? "" : pi.versionName;
                    verCode = Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
                }
            } catch (Throwable ignored) { }

            JSONObject o = new JSONObject();
            o.put("at", new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssZ", Locale.US).format(new Date()));
            o.put("versionName", verName);
            o.put("versionCode", verCode);
            o.put("device", (Build.MANUFACTURER == null ? "" : Build.MANUFACTURER) + " " + (Build.MODEL == null ? "" : Build.MODEL));
            o.put("android", Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + ")");
            o.put("thread", thread == null ? "unknown" : thread.getName());
            o.put("exception", throwable.getClass().getName());
            o.put("message", redact(throwable.getMessage()));
            o.put("stack", trace);

            File f = new File(ctx.getFilesDir(), CRASH_FILE);
            File tmp = new File(ctx.getFilesDir(), CRASH_FILE + ".tmp");
            try (FileOutputStream fos = new FileOutputStream(tmp)) {
                fos.write(o.toString().getBytes(StandardCharsets.UTF_8));
                fos.getFD().sync();
            }
            if (f.exists()) f.delete();
            tmp.renameTo(f);
        } catch (Throwable ignored) { }
    }

    public static String readLastCrashJson(Context ctx) {
        if (ctx == null) return "";
        try {
            File f = new File(ctx.getFilesDir(), CRASH_FILE);
            if (!f.exists() || f.length() <= 0 || f.length() > 32768) return "";
            byte[] buf = new byte[(int) f.length()];
            int off = 0;
            try (FileInputStream fis = new FileInputStream(f)) {
                int n;
                while (off < buf.length && (n = fis.read(buf, off, buf.length - off)) > 0) {
                    off += n;
                }
            }
            return new String(buf, 0, off, StandardCharsets.UTF_8);
        } catch (Throwable t) {
            return "";
        }
    }

    public static boolean clearLastCrash(Context ctx) {
        if (ctx == null) return false;
        try {
            File f = new File(ctx.getFilesDir(), CRASH_FILE);
            return !f.exists() || f.delete();
        } catch (Throwable t) {
            return false;
        }
    }
}
