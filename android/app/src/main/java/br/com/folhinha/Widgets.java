package br.com.folhinha;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import org.json.JSONException;
import org.json.JSONObject;

/** O que os dois widgets têm em comum: dados, cores, datas e atualização. */
final class Widgets {
    static final int FLAGS = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;

    private Widgets() { }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("widget", Context.MODE_PRIVATE); }

    static void guardar(Context c, String json) {
        prefs(c).edit().putString("dados", json).apply();
        atualizar(c);
    }

    static JSONObject dados(Context c) {
        try {
            return new JSONObject(prefs(c).getString("dados", "{}"));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    static int cor(JSONObject dados, String nome, int padrao) {
        JSONObject cores = dados.optJSONObject("cor");
        return cores == null ? padrao : cor(cores.optString(nome), padrao);
    }

    static int cor(String s, int padrao) {
        try {
            return Color.parseColor(s);
        } catch (RuntimeException e) {
            return padrao;
        }
    }

    static String iso(Calendar d) { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(d.getTime()); }

    static String iso(Date d) { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(d); }

    static void atualizar(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (Class<?> k : new Class<?>[]{WidgetMes.class, WidgetLista.class}) {
            int[] ids = m.getAppWidgetIds(new ComponentName(c, k));
            if (ids.length > 0) c.sendBroadcast(new Intent(c, k).setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
                    .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids));
        }
    }

    /** Na virada do dia o "hoje" muda de lugar. */
    static void marcarViradaDoDia(Context c, Class<?> k) {
        Calendar d = Calendar.getInstance();
        d.add(Calendar.DATE, 1);
        d.set(Calendar.HOUR_OF_DAY, 0);
        d.set(Calendar.MINUTE, 0);
        d.set(Calendar.SECOND, 5);
        Intent i = new Intent(c, k).setAction("br.com.folhinha.VIROU_O_DIA");
        c.getSystemService(AlarmManager.class).set(AlarmManager.RTC, d.getTimeInMillis(), PendingIntent.getBroadcast(c, 0, i, FLAGS));
    }

    /** Abre o app no dia tocado, no formulário de evento novo ou só na tela principal. */
    static PendingIntent abrir(Context c, String dia, boolean novo) {
        Intent i = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                .setData(Uri.parse("agenda:" + (novo ? "novo" : dia == null ? "inicio" : dia)));
        if (dia != null) i.putExtra("dia", dia);
        if (novo) i.putExtra("novo", true);
        return PendingIntent.getActivity(c, 0, i, FLAGS);
    }

    static boolean fixar(Context c, String qual) {
        if (Build.VERSION.SDK_INT < 26) return false;
        AppWidgetManager m = c.getSystemService(AppWidgetManager.class);
        return m.isRequestPinAppWidgetSupported()
                && m.requestPinAppWidget(new ComponentName(c, "mes".equals(qual) ? WidgetMes.class : WidgetLista.class), null, null);
    }
}
