package com.maximapotencia.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;

import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "LocalNotify",
    permissions = {
        @Permission(alias = "camera", strings = { Manifest.permission.CAMERA })
    }
)
public class LocalNotifyPlugin extends Plugin {
    private static final String TAG = "LocalNotify";
    private static final String CHANNEL_ID = "maxima_potencia_alerts";
    private static final String CHANNEL_NAME = "Alertas, PRs y Sesiones";
    private static final String CHANNEL_TIMER_RUNNING = "maxima_potencia_timer_running_v1";
    private static final int REQ_CODE_POST_NOTIF = 9102;
    private static final int REQ_CODE_TIMER_ALARM = 7703;

    private void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && nm.getNotificationChannel(CHANNEL_ID) == null) {
                NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    CHANNEL_NAME,
                    NotificationManager.IMPORTANCE_HIGH
                );
                channel.setDescription("Notificaciones persistentes de récords, logros y sesiones de Máxima Potencia.");
                channel.enableLights(true);
                channel.enableVibration(true);
                nm.createNotificationChannel(channel);
            }
            if (nm != null && nm.getNotificationChannel(CHANNEL_TIMER_RUNNING) == null) {
                NotificationChannel runChannel = new NotificationChannel(
                    CHANNEL_TIMER_RUNNING,
                    "Cronómetro en Curso",
                    NotificationManager.IMPORTANCE_LOW
                );
                runChannel.setDescription("Muestra el cronómetro activo en la barra superior mientras corre el tiempo.");
                runChannel.setSound(null, null);
                runChannel.enableVibration(false);
                runChannel.setShowBadge(false);
                runChannel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(runChannel);
            }
            TimerAlarmReceiver.ensureAlarmChannels(context);
        }
    }

    private boolean hasNotifPermission(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED;
        }
        return NotificationManagerCompat.from(context).areNotificationsEnabled();
    }

    @PluginMethod
    public void requestCameraPermission(PluginCall call) {
        Context context = getContext();
        boolean granted = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA)
            == PackageManager.PERMISSION_GRANTED;
        if (granted) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("camera", call, "cameraPermsCallback");
    }

    @PermissionCallback
    private void cameraPermsCallback(PluginCall call) {
        boolean granted = getPermissionState("camera") == PermissionState.GRANTED
            || ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CAMERA)
                == PackageManager.PERMISSION_GRANTED;
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void checkPermission(PluginCall call) {
        Context context = getContext();
        JSObject ret = new JSObject();
        ret.put("granted", hasNotifPermission(context));
        call.resolve(ret);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        Context context = getContext();
        ensureChannel(context);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (!hasNotifPermission(context) && getActivity() != null) {
                ActivityCompat.requestPermissions(
                    getActivity(),
                    new String[]{ Manifest.permission.POST_NOTIFICATIONS },
                    REQ_CODE_POST_NOTIF
                );
            }
        }
        JSObject ret = new JSObject();
        ret.put("granted", hasNotifPermission(context));
        call.resolve(ret);
    }

    @PluginMethod
    public void show(PluginCall call) {
        String title = call.getString("title", "Máxima Potencia");
        String body = call.getString("body", "");
        int notifId = call.getInt("id", (int) (System.currentTimeMillis() % 100000));

        Context context = getContext();
        ensureChannel(context);

        if (!hasNotifPermission(context)) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && getActivity() != null) {
                ActivityCompat.requestPermissions(
                    getActivity(),
                    new String[]{ Manifest.permission.POST_NOTIFICATIONS },
                    REQ_CODE_POST_NOTIF
                );
            }
            JSObject ret = new JSObject();
            ret.put("shown", false);
            ret.put("reason", "permission_required");
            call.resolve(ret);
            return;
        }

        try {
            Intent launchIntent = new Intent(context, MainActivity.class);
            launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                flags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pendingIntent = PendingIntent.getActivity(context, notifId, launchIntent, flags);

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_EVENT)
                .setContentIntent(pendingIntent)
                .setAutoCancel(true)
                .setOngoing(false);

            NotificationManagerCompat.from(context).notify(notifId, builder.build());

            JSObject ret = new JSObject();
            ret.put("shown", true);
            ret.put("id", notifId);
            call.resolve(ret);
        } catch (Exception e) {
            Log.e(TAG, "Error mostrando notificacion local", e);
            call.reject("Error al mostrar notificación: " + e.getMessage());
        }
    }

    private PendingIntent buildTimerAlarmPendingIntent(Context context, String alarmTitle, String alarmBody, boolean soundEnabled) {
        Intent alarmIntent = new Intent(context, TimerAlarmReceiver.class);
        alarmIntent.putExtra(TimerAlarmReceiver.EXTRA_TITLE, alarmTitle);
        alarmIntent.putExtra(TimerAlarmReceiver.EXTRA_BODY, alarmBody);
        alarmIntent.putExtra(TimerAlarmReceiver.EXTRA_SOUND_ENABLED, soundEnabled);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getBroadcast(context, REQ_CODE_TIMER_ALARM, alarmIntent, flags);
    }

    private void cancelScheduledTimerAlarm(Context context) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            PendingIntent pi = buildTimerAlarmPendingIntent(context, "", "", true);
            am.cancel(pi);
            pi.cancel();
        } catch (Exception e) {
            Log.w(TAG, "Error cancelando alarma programada", e);
        }
    }

    @PluginMethod
    public void startTimerNotification(PluginCall call) {
        Context context = getContext();
        ensureChannel(context);

        long endTimeMs = call.getLong("endTimeMs", 0L);
        long startTimeMs = call.getLong("startTimeMs", 0L);
        String title = call.getString("title", "Cronómetro en curso");
        String body = call.getString("body", "Máxima Potencia");
        String alarmTitle = call.getString("alarmTitle", "¡Tiempo cumplido!");
        String alarmBody = call.getString("alarmBody", "Descanso finalizado. Toca para volver a Máxima Potencia.");
        boolean soundEnabled = Boolean.TRUE.equals(call.getBoolean("soundEnabled", true));

        if (!hasNotifPermission(context)) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && getActivity() != null) {
                ActivityCompat.requestPermissions(
                    getActivity(),
                    new String[]{ Manifest.permission.POST_NOTIFICATIONS },
                    REQ_CODE_POST_NOTIF
                );
            }
        }

        // Cancelar cualquier alarma previa antes de reprogramar
        cancelScheduledTimerAlarm(context);

        try {
            Intent launchIntent = new Intent(context, MainActivity.class);
            launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                flags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent contentPi = PendingIntent.getActivity(context, TimerAlarmReceiver.NOTIF_ID_RUNNING, launchIntent, flags);

            // Mostrar notificación persistente en barra superior con conteo en vivo
            if (hasNotifPermission(context)) {
                NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_TIMER_RUNNING)
                    .setSmallIcon(R.mipmap.ic_launcher)
                    .setContentTitle(title)
                    .setContentText(body)
                    .setPriority(NotificationCompat.PRIORITY_LOW)
                    .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
                    .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                    .setContentIntent(contentPi)
                    .setOngoing(true)
                    .setOnlyAlertOnce(true)
                    .setSilent(true)
                    .setUsesChronometer(true);

                if (endTimeMs > System.currentTimeMillis()) {
                    builder.setWhen(endTimeMs);
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                        builder.setChronometerCountDown(true);
                    }
                } else if (startTimeMs > 0L) {
                    builder.setWhen(startTimeMs);
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                        builder.setChronometerCountDown(false);
                    }
                }

                NotificationManagerCompat nmCompat = NotificationManagerCompat.from(context);
                nmCompat.cancel(TimerAlarmReceiver.NOTIF_ID_ALARM);
                nmCompat.notify(TimerAlarmReceiver.NOTIF_ID_RUNNING, builder.build());
            }

            // Programar alarma nativa exacta para sonar incluso con el teléfono suspendido / pantalla apagada
            boolean alarmScheduled = false;
            if (endTimeMs > System.currentTimeMillis()) {
                AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
                if (am != null) {
                    PendingIntent alarmPi = buildTimerAlarmPendingIntent(context, alarmTitle, alarmBody, soundEnabled);
                    try {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                            AlarmManager.AlarmClockInfo info = new AlarmManager.AlarmClockInfo(endTimeMs, contentPi);
                            am.setAlarmClock(info, alarmPi);
                            alarmScheduled = true;
                        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
                            am.setExact(AlarmManager.RTC_WAKEUP, endTimeMs, alarmPi);
                            alarmScheduled = true;
                        } else {
                            am.set(AlarmManager.RTC_WAKEUP, endTimeMs, alarmPi);
                            alarmScheduled = true;
                        }
                    } catch (SecurityException se) {
                        Log.w(TAG, "setAlarmClock restringido, usando setAndAllowWhileIdle", se);
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endTimeMs, alarmPi);
                        } else {
                            am.set(AlarmManager.RTC_WAKEUP, endTimeMs, alarmPi);
                        }
                        alarmScheduled = true;
                    }
                }
            }

            JSObject ret = new JSObject();
            ret.put("started", true);
            ret.put("alarmScheduled", alarmScheduled);
            call.resolve(ret);
        } catch (Exception e) {
            Log.e(TAG, "Error iniciando notificacion/alarma de cronometro", e);
            call.reject("Error en cronómetro nativo: " + e.getMessage());
        }
    }

    @PluginMethod
    public void stopTimerNotification(PluginCall call) {
        Context context = getContext();
        boolean clearAlarmNotification = Boolean.TRUE.equals(call.getBoolean("clearAlarmNotification", false));
        try {
            cancelScheduledTimerAlarm(context);
            NotificationManagerCompat nmCompat = NotificationManagerCompat.from(context);
            nmCompat.cancel(TimerAlarmReceiver.NOTIF_ID_RUNNING);
            if (clearAlarmNotification) {
                nmCompat.cancel(TimerAlarmReceiver.NOTIF_ID_ALARM);
            }
            JSObject ret = new JSObject();
            ret.put("stopped", true);
            call.resolve(ret);
        } catch (Exception e) {
            Log.e(TAG, "Error deteniendo notificacion/alarma de cronometro", e);
            call.reject("Error al detener cronómetro nativo: " + e.getMessage());
        }
    }
}
