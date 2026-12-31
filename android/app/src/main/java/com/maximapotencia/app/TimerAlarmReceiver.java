package com.maximapotencia.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.Log;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

public class TimerAlarmReceiver extends BroadcastReceiver {
    private static final String TAG = "TimerAlarmReceiver";

    public static final String CHANNEL_ALARM_SOUND = "maxima_potencia_timer_alarm_v1";
    public static final String CHANNEL_ALARM_SILENT = "maxima_potencia_timer_alarm_silent_v1";
    public static final int NOTIF_ID_RUNNING = 7701;
    public static final int NOTIF_ID_ALARM = 7702;

    public static final String EXTRA_TITLE = "alarmTitle";
    public static final String EXTRA_BODY = "alarmBody";
    public static final String EXTRA_SOUND_ENABLED = "soundEnabled";

    private static final long[] VIBRATION_PATTERN = new long[]{0, 450, 180, 450, 180, 700};

    public static void ensureAlarmChannels(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        if (nm.getNotificationChannel(CHANNEL_ALARM_SOUND) == null) {
            Uri alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
            if (alarmUri == null) {
                alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
            }
            AudioAttributes audioAttrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();

            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ALARM_SOUND,
                "Alarma del Cronómetro",
                NotificationManager.IMPORTANCE_HIGH
            );
            ch.setDescription("Alarma sonora cuando finaliza el tiempo del cronómetro incluso con la pantalla apagada.");
            ch.enableLights(true);
            ch.enableVibration(true);
            ch.setVibrationPattern(VIBRATION_PATTERN);
            ch.setSound(alarmUri, audioAttrs);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            ch.setBypassDnd(true);
            nm.createNotificationChannel(ch);
        }

        if (nm.getNotificationChannel(CHANNEL_ALARM_SILENT) == null) {
            NotificationChannel chSilent = new NotificationChannel(
                CHANNEL_ALARM_SILENT,
                "Aviso de Cronómetro (Silencioso)",
                NotificationManager.IMPORTANCE_HIGH
            );
            chSilent.setDescription("Aviso visual y por vibración cuando el cronómetro está silenciado.");
            chSilent.enableLights(true);
            chSilent.enableVibration(true);
            chSilent.setVibrationPattern(VIBRATION_PATTERN);
            chSilent.setSound(null, null);
            chSilent.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(chSilent);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        PowerManager.WakeLock wakeLock = null;
        try {
            if (pm != null) {
                wakeLock = pm.newWakeLock(
                    PowerManager.PARTIAL_WAKE_LOCK,
                    "MaximaPotencia:TimerAlarmWakeLock"
                );
                wakeLock.acquire(6000L);
            }

            ensureAlarmChannels(context);

            // Cancelar la notificación de conteo en curso
            NotificationManagerCompat nmCompat = NotificationManagerCompat.from(context);
            nmCompat.cancel(NOTIF_ID_RUNNING);

            String title = intent != null ? intent.getStringExtra(EXTRA_TITLE) : null;
            String body = intent != null ? intent.getStringExtra(EXTRA_BODY) : null;
            boolean soundEnabled = intent == null || intent.getBooleanExtra(EXTRA_SOUND_ENABLED, true);

            if (title == null || title.trim().isEmpty()) {
                title = "¡Tiempo cumplido!";
            }
            if (body == null || body.trim().isEmpty()) {
                body = "Descanso finalizado. Toca para volver a Máxima Potencia.";
            }

            Intent launchIntent = new Intent(context, MainActivity.class);
            launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                flags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pendingIntent = PendingIntent.getActivity(context, NOTIF_ID_ALARM, launchIntent, flags);

            String channelId = soundEnabled ? CHANNEL_ALARM_SOUND : CHANNEL_ALARM_SILENT;
            Uri alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
            if (alarmUri == null) {
                alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
            }

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelId)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setVibrate(VIBRATION_PATTERN)
                .setContentIntent(pendingIntent)
                .setAutoCancel(true)
                .setOngoing(false);

            if (soundEnabled && Build.VERSION.SDK_INT < Build.VERSION_CODES.O && alarmUri != null) {
                builder.setSound(alarmUri);
            }

            try {
                nmCompat.notify(NOTIF_ID_ALARM, builder.build());
            } catch (SecurityException se) {
                Log.w(TAG, "Sin permiso POST_NOTIFICATIONS al disparar alarma", se);
            }

            // Refuerzo de vibración directa para asegurar percepción con teléfono bloqueado
            try {
                Vibrator vibrator = (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
                if (vibrator != null && vibrator.hasVibrator()) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        vibrator.vibrate(VibrationEffect.createWaveform(VIBRATION_PATTERN, -1));
                    } else {
                        vibrator.vibrate(VIBRATION_PATTERN, -1);
                    }
                }
            } catch (Exception ve) {
                Log.w(TAG, "No se pudo vibrar en alarma", ve);
            }

            Log.d(TAG, "Alarma nativa de cronometro disparada: " + title);
        } catch (Exception e) {
            Log.e(TAG, "Error en TimerAlarmReceiver", e);
        } finally {
            if (wakeLock != null && wakeLock.isHeld()) {
                try {
                    wakeLock.release();
                } catch (Exception ignored) {}
            }
        }
    }
}
