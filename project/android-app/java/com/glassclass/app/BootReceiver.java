package com.glassclass.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * 开机、时间/时区变更及应用覆盖安装后自动恢复已排期的本地课前/DDL/考试提醒，并刷新桌面微件。
 */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
                || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            ReminderReceiver.rescheduleFromStore(context.getApplicationContext());
            ClassSilenceReceiver.rescheduleFromStore(context.getApplicationContext());
            ClassLiveCapsuleReceiver.rescheduleFromStore(context.getApplicationContext());
            ClassLiveCapsuleReceiver.scheduleMidnightWidgetRefresh(context.getApplicationContext());
            ClassLiveCapsuleReceiver.refreshAllWidgets(context.getApplicationContext());
        }
    }
}
