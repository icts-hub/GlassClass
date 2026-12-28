package com.glassclass.app;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.widget.Button;

/**
 * 统一原生 Activity 的苹果式无彩色视觉与真实 WindowInsets 状态栏避让，
 * 彻底消除 WebView 主界面与各原生页之间的视觉断层与刘海遮挡。
 */
public final class UiChrome {
    private UiChrome() { }

    public static boolean isDark(Context ctx) {
        if (ctx == null) return false;
        try {
            SharedPreferences sp = ctx.getSharedPreferences("glassclass_ui", Context.MODE_PRIVATE);
            if (sp.contains("is_dark")) return sp.getBoolean("is_dark", false);
        } catch (Throwable ignored) { }
        int uiMode = ctx.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return uiMode == Configuration.UI_MODE_NIGHT_YES;
    }

    public static int canvasColor(boolean dark) { return dark ? 0xFF000000 : 0xFFF5F5F7; }
    public static int surfaceColor(boolean dark) { return dark ? 0xFF1C1C1E : 0xFFFFFFFF; }
    public static int inkColor(boolean dark) { return dark ? 0xFFF5F5F7 : 0xFF1D1D1F; }
    public static int mutedColor(boolean dark) { return dark ? 0xFF98989D : 0xFF6E6E73; }
    public static int tintColor(boolean dark) { return dark ? 0xFF2997FF : 0xFF0071E3; }
    public static int hairlineColor(boolean dark) { return dark ? 0x1AFFFFFF : 0x14000000; }

    public static int dp(Context ctx, int v) {
        return Math.round(v * ctx.getResources().getDisplayMetrics().density);
    }

    @SuppressWarnings("deprecation")
    public static void setupSystemBars(Activity act, boolean dark) {
        try {
            Window w = act.getWindow();
            w.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            w.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS | WindowManager.LayoutParams.FLAG_TRANSLUCENT_NAVIGATION);
            w.setStatusBarColor(Color.TRANSPARENT);
            w.setNavigationBarColor(Color.TRANSPARENT);
            boolean light = !dark;
            if (Build.VERSION.SDK_INT >= 30) {
                w.setDecorFitsSystemWindows(false);
                android.view.WindowInsetsController ctrl = w.getInsetsController();
                if (ctrl != null) {
                    int mask = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                            | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    ctrl.setSystemBarsAppearance(light ? mask : 0, mask);
                }
            } else {
                int flags = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN;
                if (light) flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                w.getDecorView().setSystemUiVisibility(flags);
            }
        } catch (Throwable ignored) { }
    }

    @SuppressWarnings("deprecation")
    public static void applyTopInset(final View bar, final int extraTopDp) {
        if (bar == null) return;
        final int padL = bar.getPaddingLeft();
        final int padR = bar.getPaddingRight();
        final int padB = bar.getPaddingBottom();
        final int extraPx = dp(bar.getContext(), extraTopDp);
        bar.setOnApplyWindowInsetsListener((v, insets) -> {
            int top = 0;
            if (insets != null) {
                if (Build.VERSION.SDK_INT >= 30) {
                    top = insets.getInsets(WindowInsets.Type.systemBars()).top;
                } else {
                    top = insets.getSystemWindowInsetTop();
                }
            }
            v.setPadding(padL, top + extraPx, padR, padB);
            return insets;
        });
        bar.requestApplyInsets();
    }

    @SuppressWarnings("deprecation")
    public static void applyBottomInset(final View bar, final int extraBottomDp) {
        if (bar == null) return;
        final int padL = bar.getPaddingLeft();
        final int padT = bar.getPaddingTop();
        final int padR = bar.getPaddingRight();
        final int extraPx = dp(bar.getContext(), extraBottomDp);
        bar.setOnApplyWindowInsetsListener((v, insets) -> {
            int bottom = 0;
            if (insets != null) {
                if (Build.VERSION.SDK_INT >= 30) {
                    bottom = insets.getInsets(WindowInsets.Type.systemBars()).bottom;
                } else {
                    bottom = insets.getSystemWindowInsetBottom();
                }
            }
            v.setPadding(padL, padT, padR, bottom + extraPx);
            return insets;
        });
        bar.requestApplyInsets();
    }

    public static void stylePill(Button btn, boolean primary, boolean dark) {
        Context ctx = btn.getContext();
        btn.setAllCaps(false);
        btn.setTextSize(13);
        btn.setMinHeight(0);
        btn.setMinimumHeight(0);
        btn.setMinWidth(0);
        btn.setMinimumWidth(0);
        btn.setStateListAnimator(null);
        btn.setPadding(dp(ctx, 13), dp(ctx, 7), dp(ctx, 13), dp(ctx, 7));
        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(dp(ctx, 999));
        if (primary) {
            bg.setColor(tintColor(dark));
            btn.setTextColor(Color.WHITE);
        } else {
            bg.setColor(dark ? 0xFF2C2C2E : 0xFFEBEBF0);
            btn.setTextColor(inkColor(dark));
        }
        btn.setBackground(bg);
    }

    public static void styleTextBtn(Button btn, boolean tint, boolean dark) {
        Context ctx = btn.getContext();
        btn.setAllCaps(false);
        btn.setTextSize(14);
        btn.setMinHeight(0);
        btn.setMinimumHeight(0);
        btn.setMinWidth(0);
        btn.setMinimumWidth(0);
        btn.setStateListAnimator(null);
        btn.setBackgroundColor(Color.TRANSPARENT);
        btn.setPadding(dp(ctx, 8), dp(ctx, 6), dp(ctx, 8), dp(ctx, 6));
        btn.setTextColor(tint ? tintColor(dark) : inkColor(dark));
    }
}
