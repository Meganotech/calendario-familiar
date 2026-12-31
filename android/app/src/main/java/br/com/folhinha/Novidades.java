package br.com.folhinha;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Avisos do que outras pessoas marcaram, mudaram ou escreveram. */
final class Novidades {
    private static final String CANAL = "novidades";

    private Novidades() { }

    static void mostrar(Context c, String json) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26)
            nm.createNotificationChannel(new NotificationChannel(CANAL, "Novidades nas agendas", NotificationManager.IMPORTANCE_DEFAULT));
        try {
            JSONArray l = new JSONArray(json);
            for (int i = 0; i < l.length(); i++) {
                JSONObject o = l.getJSONObject(i);
                // A mesma etiqueta troca o aviso anterior do mesmo evento ou conversa, sem se misturar com o despertador.
                nm.notify(o.getString("k"), 1, montar(c, o));
            }
        } catch (JSONException ignored) { }
    }

    @SuppressWarnings("deprecation") // o caminho antigo só vale para Android 7
    private static Notification montar(Context c, JSONObject o) throws JSONException {
        String texto = o.getString("b");
        Intent i = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                .setData(Uri.fromParts("novidade", o.getString("k"), null));
        if (o.has("dia")) i.putExtra("dia", o.getString("dia"));
        if (o.has("chat")) i.putExtra("conversa", o.getString("chat"));
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CANAL)
                : new Notification.Builder(c).setDefaults(Notification.DEFAULT_ALL);
        return b.setSmallIcon(R.drawable.ic_sino).setColor(0xFF8A1538).setContentTitle(o.getString("t")).setContentText(texto)
                .setStyle(new Notification.BigTextStyle().bigText(texto))
                .setCategory(o.has("chat") ? Notification.CATEGORY_MESSAGE : Notification.CATEGORY_EVENT)
                .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(c, 0, i, Widgets.FLAGS)).build();
    }
}
