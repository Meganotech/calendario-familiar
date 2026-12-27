package br.com.folhinha;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Agenda e mostra os despertadores dos eventos. */
final class Despertador {
    static final String TOCAR = "br.com.folhinha.TOCAR", PARAR = "br.com.folhinha.PARAR",
            SONECA = "br.com.folhinha.SONECA", CALAR = "br.com.folhinha.CALAR";
    private static final String CANAL = "despertador", CANAL_MUDO = "perdidos";
    private static final long[] VIBRA = {0, 400, 250, 400, 1200};
    private static final int FLAGS = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;

    private Despertador() { }

    private static SharedPreferences dados(Context c) { return c.getSharedPreferences("despertador", Context.MODE_PRIVATE); }

    static synchronized void guardar(Context c, String json) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        int antes = dados(c).getInt("quantos", 0);
        for (int i = 0; i < antes; i++) am.cancel(aviso(c, TOCAR, i, "", ""));
        dados(c).edit().putString("lista", json).apply();
        reagendar(c);
    }

    /** Também usado depois de reiniciar o celular ou atualizar o app. */
    static synchronized void reagendar(Context c) {
        int n = 0;
        try {
            JSONArray l = new JSONArray(dados(c).getString("lista", "[]"));
            for (; n < l.length(); n++) {
                JSONObject o = l.getJSONObject(n);
                if (o.getLong("at") > System.currentTimeMillis()) marcar(c, n, o.getLong("at"), o.getString("t"), o.getString("b"));
            }
        } catch (JSONException ignored) { }
        dados(c).edit().putInt("quantos", n).apply();
    }

    static void marcar(Context c, int id, long quando, String titulo, String texto) {
        PendingIntent abrir = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), FLAGS);
        c.getSystemService(AlarmManager.class).setAlarmClock(new AlarmManager.AlarmClockInfo(quando, abrir), aviso(c, TOCAR, id, titulo, texto));
    }

    private static PendingIntent aviso(Context c, String acao, int id, String titulo, String texto) {
        Intent i = new Intent(c, AvisoReceiver.class).setAction(acao).putExtra("id", id).putExtra("t", titulo).putExtra("b", texto);
        return PendingIntent.getBroadcast(c, id, i, FLAGS);
    }

    static void tocar(Context c, int id, String titulo, String texto) {
        Notification n = montar(c, id, titulo, texto, true);
        n.flags |= Notification.FLAG_INSISTENT; // repete o toque até a pessoa responder
        c.getSystemService(NotificationManager.class).notify(id, n);
        // Depois de um minuto para de tocar, mas o aviso continua na tela.
        c.getSystemService(AlarmManager.class).setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,
                System.currentTimeMillis() + 60000, aviso(c, CALAR, id, titulo, texto));
    }

    static void calar(Context c, int id, String titulo, String texto) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.cancel(id);
        nm.notify(id, montar(c, id, titulo, texto, false));
    }

    static void parar(Context c, int id) {
        c.getSystemService(AlarmManager.class).cancel(aviso(c, CALAR, id, "", ""));
        c.getSystemService(NotificationManager.class).cancel(id);
    }

    @SuppressWarnings("deprecation") // o caminho antigo só vale para Android 7
    private static Notification montar(Context c, int id, String titulo, String texto, boolean som) {
        Uri toque = Uri.parse("android.resource://" + c.getPackageName() + "/" + R.raw.toque);
        AudioAttributes audio = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel canal = som
                    ? new NotificationChannel(CANAL, "Despertador dos eventos", NotificationManager.IMPORTANCE_HIGH)
                    : new NotificationChannel(CANAL_MUDO, "Despertadores não atendidos", NotificationManager.IMPORTANCE_LOW);
            if (som) {
                canal.setSound(toque, audio);
                canal.enableVibration(true);
                canal.setVibrationPattern(VIBRA);
                canal.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            }
            c.getSystemService(NotificationManager.class).createNotificationChannel(canal);
            b = new Notification.Builder(c, som ? CANAL : CANAL_MUDO);
        } else {
            b = new Notification.Builder(c);
            if (som) b.setPriority(Notification.PRIORITY_MAX).setSound(toque, audio).setVibrate(VIBRA);
        }
        Intent tela = new Intent(c, TocandoActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                .putExtra("id", id).putExtra("t", titulo).putExtra("b", texto);
        b.setSmallIcon(R.drawable.ic_sino).setColor(0xFF8A1538).setContentTitle(titulo).setContentText(texto)
                .setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PUBLIC).setAutoCancel(true)
                .setContentIntent(som ? PendingIntent.getActivity(c, id, tela, FLAGS)
                        : PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), FLAGS));
        if (som) {
            b.setFullScreenIntent(PendingIntent.getActivity(c, id, tela, FLAGS), true)
                    .setDeleteIntent(aviso(c, PARAR, id, "", ""))
                    .addAction(new Notification.Action.Builder(null, "Soneca de 10 min", aviso(c, SONECA, id, titulo, texto)).build())
                    .addAction(new Notification.Action.Builder(null, "Parar", aviso(c, PARAR, id, "", "")).build());
        }
        return b.build();
    }
}
