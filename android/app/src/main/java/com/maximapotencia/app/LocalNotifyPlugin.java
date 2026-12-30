package com.maximapotencia.app;

import android.Manifest;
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
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "LocalNotify")
public class LocalNotifyPlugin extends Plugin {
    private static final String TAG = "LocalNotify";
    private static final String CHANNEL_ID = "maxima_potencia_alerts";
    private static final String CHANNEL_NAME = "Alertas, PRs y Sesiones";
    private static final int REQ_CODE_POST_NOTIF = 9102;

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
}
