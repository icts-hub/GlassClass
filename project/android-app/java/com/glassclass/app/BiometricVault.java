package com.glassclass.app;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * 硬件级生物识别凭据保险库（严格可选关闭，默认不启用）：
 * - 适配魅族 21 超声波指纹等 Android BiometricPrompt 强生物识别（API 28+，零 AndroidX 依赖）
 * - 使用 AndroidKeyStore AES-256-GCM + setUserAuthenticationRequired(true)，未通过指纹认证
 *   操作系统硬件安全模块拒绝解锁密钥；明文密码绝不回传给 WebView 或写入 localStorage
 */
public final class BiometricVault {

    public interface ResultCallback {
        void onSuccess(JSONObject payload);
        void onError(String message);
    }

    private static final String KEY_ALIAS = "glassclass_bio_vault_v1";
    private static final String PREF_NAME = "glassclass_bio_vault";
    private static final String KEY_CT = "ct";
    private static final String KEY_IV = "iv";
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";

    private BiometricVault() { }

    public static boolean isSupported(Context ctx) {
        if (ctx == null || Build.VERSION.SDK_INT < 28) return false;
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                BiometricManager bm = ctx.getSystemService(BiometricManager.class);
                if (bm == null) return false;
                int can = Build.VERSION.SDK_INT >= 30
                        ? bm.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                        : bm.canAuthenticate();
                return can == BiometricManager.BIOMETRIC_SUCCESS;
            }
            return true;
        } catch (Throwable t) {
            return false;
        }
    }

    public static boolean hasCredential(Context ctx) {
        if (ctx == null) return false;
        try {
            SharedPreferences sp = ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
            String ct = sp.getString(KEY_CT, "");
            String iv = sp.getString(KEY_IV, "");
            if (ct == null || ct.isEmpty() || iv == null || iv.isEmpty()) return false;
            KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            return ks.containsAlias(KEY_ALIAS);
        } catch (Throwable t) {
            return false;
        }
    }

    public static void clear(Context ctx) {
        if (ctx == null) return;
        try {
            ctx.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE).edit().clear().apply();
        } catch (Throwable ignored) { }
        try {
            KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            if (ks.containsAlias(KEY_ALIAS)) ks.deleteEntry(KEY_ALIAS);
        } catch (Throwable ignored) { }
    }

    private static SecretKey getOrCreateKey(boolean recreate) throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (recreate && ks.containsAlias(KEY_ALIAS)) {
            ks.deleteEntry(KEY_ALIAS);
        }
        if (ks.containsAlias(KEY_ALIAS)) {
            return (SecretKey) ks.getKey(KEY_ALIAS, null);
        }
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        KeyGenParameterSpec.Builder b = new KeyGenParameterSpec.Builder(
                KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setUserAuthenticationRequired(true);
        if (Build.VERSION.SDK_INT >= 30) {
            b.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG);
        } else {
            b.setUserAuthenticationValidityDurationSeconds(-1);
        }
        if (Build.VERSION.SDK_INT >= 24) {
            b.setInvalidatedByBiometricEnrollment(true);
        }
        kg.init(b.build());
        return kg.generateKey();
    }

    public static void saveWithBiometric(final Activity act, final String url, final String user,
                                         final String pass, final ResultCallback cb) {
        if (act == null || Build.VERSION.SDK_INT < 28) {
            cb.onError("当前系统版本不支持强生物识别密钥");
            return;
        }
        if (user == null || user.trim().isEmpty() || pass == null || pass.isEmpty()) {
            cb.onError("请先填写账号与密码后再绑定指纹续期");
            return;
        }
        try {
            SecretKey key = getOrCreateKey(true);
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.ENCRYPT_MODE, key);
            BiometricPrompt prompt = new BiometricPrompt.Builder(act)
                    .setTitle("启用指纹快捷续期")
                    .setSubtitle("验证指纹以通过硬件密钥加密托管畅课登录态")
                    .setNegativeButton("取消", act.getMainExecutor(), (d, w) -> cb.onError("已取消指纹绑定"))
                    .build();
            prompt.authenticate(
                    new BiometricPrompt.CryptoObject(cipher),
                    new CancellationSignal(),
                    act.getMainExecutor(),
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                            try {
                                Cipher authCipher = result.getCryptoObject().getCipher();
                                JSONObject payload = new JSONObject();
                                payload.put("url", url == null ? "" : url);
                                payload.put("user", user);
                                payload.put("pass", pass);
                                byte[] ct = authCipher.doFinal(payload.toString().getBytes(StandardCharsets.UTF_8));
                                byte[] iv = authCipher.getIV();
                                act.getApplicationContext().getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
                                        .edit()
                                        .putString(KEY_CT, Base64.encodeToString(ct, Base64.NO_WRAP))
                                        .putString(KEY_IV, Base64.encodeToString(iv, Base64.NO_WRAP))
                                        .apply();
                                cb.onSuccess(new JSONObject().put("enrolled", true));
                            } catch (Throwable e) {
                                cb.onError("硬件加密写入失败：" + e.getMessage());
                            }
                        }

                        @Override
                        public void onAuthenticationError(int errorCode, CharSequence errString) {
                            cb.onError(errString == null ? "指纹验证取消" : errString.toString());
                        }
                    });
        } catch (Throwable t) {
            cb.onError("指纹模块初始化失败：" + t.getMessage());
        }
    }

    public static void unlockWithBiometric(final Activity act, final ResultCallback cb) {
        if (act == null || Build.VERSION.SDK_INT < 28) {
            cb.onError("当前设备不支持指纹快捷续期");
            return;
        }
        if (!hasCredential(act.getApplicationContext())) {
            cb.onError("尚未绑定指纹快捷续期");
            return;
        }
        try {
            SharedPreferences sp = act.getApplicationContext().getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
            final byte[] ct = Base64.decode(sp.getString(KEY_CT, ""), Base64.DEFAULT);
            final byte[] iv = Base64.decode(sp.getString(KEY_IV, ""), Base64.DEFAULT);
            SecretKey key = getOrCreateKey(false);
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, iv));
            BiometricPrompt prompt = new BiometricPrompt.Builder(act)
                    .setTitle("指纹快捷续期")
                    .setSubtitle("验证指纹以自动恢复畅课登录状态")
                    .setNegativeButton("改用密码", act.getMainExecutor(), (d, w) -> cb.onError("已取消指纹续期"))
                    .build();
            prompt.authenticate(
                    new BiometricPrompt.CryptoObject(cipher),
                    new CancellationSignal(),
                    act.getMainExecutor(),
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                            try {
                                Cipher authCipher = result.getCryptoObject().getCipher();
                                byte[] plain = authCipher.doFinal(ct);
                                JSONObject obj = new JSONObject(new String(plain, StandardCharsets.UTF_8));
                                cb.onSuccess(obj);
                            } catch (Throwable e) {
                                cb.onError("凭据解密失败，请重新登录并重新绑定");
                            }
                        }

                        @Override
                        public void onAuthenticationError(int errorCode, CharSequence errString) {
                            cb.onError(errString == null ? "指纹验证失败" : errString.toString());
                        }
                    });
        } catch (Throwable t) {
            clear(act.getApplicationContext());
            cb.onError("系统生物识别信息已变更，安全起见已清除托管凭据，请重新绑定");
        }
    }
}
