package com.glassclass.app;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;

/**
 * 零依赖只读 APK ContentProvider：
 * 严格限定仅暴露 cacheDir/ota_apk/ 下的单层 .apk 文件，供 Android 7+ 系统包安装器安全读取。
 */
public class ApkFileProvider extends ContentProvider {

    public static final String AUTHORITY = "com.glassclass.app.apkprovider";

    public static Uri uriForApk(String fileName) {
        return new Uri.Builder()
                .scheme("content")
                .authority(AUTHORITY)
                .appendPath(fileName)
                .build();
    }

    public static Uri uriForSharedDoc(String fileName) {
        return new Uri.Builder()
                .scheme("content")
                .authority(AUTHORITY)
                .appendPath("doc")
                .appendPath(fileName)
                .build();
    }

    private File resolveSafeFile(Uri uri) throws FileNotFoundException {
        Context ctx = getContext();
        if (ctx == null || uri == null) throw new FileNotFoundException("Invalid context or URI");
        java.util.List<String> segs = uri.getPathSegments();
        if (segs == null || segs.isEmpty()) throw new FileNotFoundException("Empty URI");
        boolean isDoc = segs.size() == 2 && "doc".equals(segs.get(0));
        String seg = isDoc ? segs.get(1) : uri.getLastPathSegment();
        if (seg == null || seg.isEmpty() || seg.contains("..") || seg.contains("/") || seg.contains("\\")) {
            throw new SecurityException("Disallowed path");
        }
        if (!isDoc && !seg.toLowerCase().endsWith(".apk")) {
            throw new SecurityException("Disallowed APK path");
        }
        try {
            File baseDir = new File(ctx.getCacheDir(), isDoc ? "shared_docs" : "ota_apk");
            String baseCanon = baseDir.getCanonicalPath() + File.separator;
            File target = new File(baseDir, seg);
            String targetCanon = target.getCanonicalPath();
            if (!targetCanon.startsWith(baseCanon) || !target.isFile()) {
                throw new FileNotFoundException("File not found");
            }
            return target;
        } catch (IOException e) {
            throw new FileNotFoundException("Failed to resolve file");
        }
    }

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (mode == null || !"r".equals(mode)) {
            throw new SecurityException("Read-only provider");
        }
        return ParcelFileDescriptor.open(resolveSafeFile(uri), ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection, String[] selectionArgs, String sortOrder) {
        try {
            File f = resolveSafeFile(uri);
            String[] cols = (projection != null && projection.length > 0)
                    ? projection
                    : new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
            MatrixCursor c = new MatrixCursor(cols, 1);
            Object[] row = new Object[cols.length];
            for (int i = 0; i < cols.length; i++) {
                if (OpenableColumns.DISPLAY_NAME.equals(cols[i])) row[i] = f.getName();
                else if (OpenableColumns.SIZE.equals(cols[i])) row[i] = f.length();
                else row[i] = null;
            }
            c.addRow(row);
            return c;
        } catch (Throwable t) {
            return new MatrixCursor(new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE}, 0);
        }
    }

    @Override
    public String getType(Uri uri) {
        String seg = uri == null ? "" : String.valueOf(uri.getLastPathSegment()).toLowerCase();
        if (seg.endsWith(".apk")) return "application/vnd.android.package-archive";
        if (seg.endsWith(".pdf")) return "application/pdf";
        if (seg.endsWith(".pptx")) return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
        if (seg.endsWith(".docx")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        if (seg.endsWith(".xlsx")) return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        if (seg.endsWith(".png")) return "image/png";
        if (seg.endsWith(".jpg") || seg.endsWith(".jpeg")) return "image/jpeg";
        return "application/octet-stream";
    }

    @Override
    public Uri insert(Uri uri, ContentValues values) {
        throw new UnsupportedOperationException("Read-only provider");
    }

    @Override
    public int delete(Uri uri, String selection, String[] selectionArgs) {
        throw new UnsupportedOperationException("Read-only provider");
    }

    @Override
    public int update(Uri uri, ContentValues values, String selection, String[] selectionArgs) {
        throw new UnsupportedOperationException("Read-only provider");
    }
}
