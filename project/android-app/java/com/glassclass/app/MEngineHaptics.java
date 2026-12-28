package com.glassclass.app;

import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.view.HapticFeedbackConstants;
import android.view.View;

/**
 * 魅族 21（mEngine Ultra 602mm³ X 轴线性马达）精细物理触感词典：
 * - Android 11+ (API 30+) 通过 VibrationEffect.Composition 精准编排波形基元与振幅曲线，
 *   实现接近机械表冠与 Apple Taptic Engine 的分级触觉反馈：
 *     crown   : 机械表冠极轻刻度（课表切周、直播 5% 亮度/音量刻度、滑块微调）
 *     tick    : 轻快滴答（切 Tab、胶囊按钮）
 *     confirm : 两段解压确认（勾选作业、签到成功、随记保存、微件打勾）
 *     reject  : 低频双段阻尼（删除警示、表单校验失败）
 *     heavy   : 扎实单振（底栏长按快捷指令、双机位互换）
 *     capsule : 柔顺收尾微振（Flyme 实况胶囊更新 / 离线下载完成）
 * - 低版本或无 Composition 硬件时自动降级到 Predefined / View HapticFeedback，零异常。
 */
public final class MEngineHaptics {

    private MEngineHaptics() { }

    private static Vibrator getVibrator(Context ctx) {
        if (ctx == null) return null;
        try {
            if (Build.VERSION.SDK_INT >= 31) {
                VibratorManager vm = (VibratorManager) ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                if (vm != null) return vm.getDefaultVibrator();
            }
            @SuppressWarnings("deprecation")
            Vibrator v = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
            return v;
        } catch (Throwable ignored) {
            return null;
        }
    }

    public static boolean supportsRichComposition(Context ctx) {
        if (Build.VERSION.SDK_INT < 30) return false;
        try {
            Vibrator v = getVibrator(ctx);
            if (v == null || !v.hasVibrator()) return false;
            boolean[] sup = v.arePrimitivesSupported(
                    VibrationEffect.Composition.PRIMITIVE_CLICK,
                    VibrationEffect.Composition.PRIMITIVE_TICK);
            return sup != null && sup.length >= 2 && (sup[0] || sup[1]);
        } catch (Throwable ignored) {
            return false;
        }
    }

    /** 触发指定语义的 mEngine 线性马达触感，返回是否由硬件 Composition 执行 */
    public static boolean play(Context ctx, String kind) {
        return play(ctx, kind, null);
    }

    public static boolean play(Context ctx, String kind, View fallbackView) {
        String k = kind == null ? "tap" : kind.trim().toLowerCase();
        try {
            Vibrator v = getVibrator(ctx);
            if (v != null && v.hasVibrator() && Build.VERSION.SDK_INT >= 30) {
                VibrationEffect effect = buildComposition(v, k);
                if (effect != null) {
                    v.vibrate(effect);
                    return true;
                }
            }
            if (v != null && v.hasVibrator() && Build.VERSION.SDK_INT >= 29) {
                int pred = VibrationEffect.EFFECT_TICK;
                if ("confirm".equals(k) || "success".equals(k)) pred = VibrationEffect.EFFECT_CLICK;
                else if ("heavy".equals(k) || "long_press".equals(k)) pred = VibrationEffect.EFFECT_HEAVY_CLICK;
                else if ("reject".equals(k) || "error".equals(k)) pred = VibrationEffect.EFFECT_DOUBLE_CLICK;
                v.vibrate(VibrationEffect.createPredefined(pred));
                return true;
            }
        } catch (Throwable ignored) { }

        if (fallbackView != null) {
            try {
                int code = HapticFeedbackConstants.CLOCK_TICK;
                if ("confirm".equals(k) || "success".equals(k)) {
                    code = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.VIRTUAL_KEY;
                } else if ("reject".equals(k) || "error".equals(k)) {
                    code = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.LONG_PRESS;
                } else if ("heavy".equals(k) || "long_press".equals(k)) {
                    code = HapticFeedbackConstants.LONG_PRESS;
                } else if (!"crown".equals(k) && !"tick".equals(k) && !"wheel".equals(k)) {
                    code = Build.VERSION.SDK_INT >= 23 ? HapticFeedbackConstants.CONTEXT_CLICK : HapticFeedbackConstants.KEYBOARD_TAP;
                }
                fallbackView.performHapticFeedback(code);
            } catch (Throwable ignored) { }
        }
        return false;
    }

    private static VibrationEffect buildComposition(Vibrator v, String k) {
        if (Build.VERSION.SDK_INT < 30) return null;
        try {
            boolean hasLowTick = Build.VERSION.SDK_INT >= 31
                    && v.arePrimitivesSupported(VibrationEffect.Composition.PRIMITIVE_LOW_TICK)[0];
            boolean hasQuickRise = v.arePrimitivesSupported(VibrationEffect.Composition.PRIMITIVE_QUICK_RISE)[0];
            boolean hasThud = Build.VERSION.SDK_INT >= 31
                    && v.arePrimitivesSupported(VibrationEffect.Composition.PRIMITIVE_THUD)[0];
            boolean hasClick = v.arePrimitivesSupported(VibrationEffect.Composition.PRIMITIVE_CLICK)[0];
            boolean hasTick = v.arePrimitivesSupported(VibrationEffect.Composition.PRIMITIVE_TICK)[0];

            if (!hasClick && !hasTick && !hasLowTick) return null;

            VibrationEffect.Composition comp = VibrationEffect.startComposition();
            switch (k) {
                case "crown":
                case "wheel":
                    if (hasLowTick) {
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_LOW_TICK, 0.42f);
                    } else if (hasTick) {
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_TICK, 0.28f);
                    } else {
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_CLICK, 0.22f);
                    }
                    return comp.compose();

                case "tick":
                case "light":
                    if (hasTick) {
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_TICK, 0.42f);
                    } else {
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_CLICK, 0.32f);
                    }
                    return comp.compose();

                case "confirm":
                case "success":
                    if (hasQuickRise && hasClick) {
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_QUICK_RISE, 0.55f);
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_CLICK, 0.92f, 36);
                    } else if (hasTick && hasClick) {
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_TICK, 0.45f);
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_CLICK, 0.88f, 40);
                    } else {
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_CLICK, 0.85f);
                    }
                    return comp.compose();

                case "reject":
                case "error":
                    if (hasThud) {
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_THUD, 0.78f);
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_THUD, 0.58f, 55);
                    } else if (hasClick) {
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_CLICK, 0.70f);
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_CLICK, 0.55f, 65);
                    } else {
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_TICK, 0.65f);
                    }
                    return comp.compose();

                case "heavy":
                case "long_press":
                    if (hasClick) {
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_CLICK, 0.94f);
                    } else {
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_TICK, 0.80f);
                    }
                    return comp.compose();

                case "capsule":
                    if (hasTick && hasLowTick) {
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_TICK, 0.46f);
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_LOW_TICK, 0.32f, 32);
                    } else if (hasTick) {
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_TICK, 0.45f);
                    } else {
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_CLICK, 0.40f);
                    }
                    return comp.compose();

                default:
                    if (hasTick) {
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_TICK, 0.36f);
                    } else {
                        comp.addPrimitive(VibrationEffect.Composition.PRIMITIVE_CLICK, 0.30f);
                    }
                    return comp.compose();
            }
        } catch (Throwable ignored) {
            return null;
        }
    }
}
