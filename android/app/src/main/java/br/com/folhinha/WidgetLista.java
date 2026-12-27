package br.com.folhinha;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.widget.RemoteViews;
import org.json.JSONObject;

/** Widget com a lista dos próximos eventos. */
public class WidgetLista extends AppWidgetProvider {
    @Override
    public void onReceive(Context c, Intent i) {
        if ("br.com.folhinha.VIROU_O_DIA".equals(i.getAction())) {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            onUpdate(c, m, m.getAppWidgetIds(new ComponentName(c, WidgetLista.class)));
        } else {
            super.onReceive(c, i);
        }
    }

    @Override
    @SuppressWarnings("deprecation") // a forma nova só existe a partir do Android 12
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        JSONObject dados = Widgets.dados(c);
        for (int id : ids) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_lista);
            v.setInt(R.id.fundo, "setColorFilter", Widgets.cor(dados, "paper", 0xFFFFFFFF));
            v.setInt(R.id.mais, "setColorFilter", Widgets.cor(dados, "pri", 0xFF8A1538));
            v.setTextColor(R.id.titulo, Widgets.cor(dados, "ink", 0xFF231A20));
            v.setTextColor(R.id.vazio, Widgets.cor(dados, "soft", 0xFF6D6169));
            v.setTextViewText(R.id.vazio, dados.optBoolean("logado") ? "Nada marcado nos próximos 60 dias." : "Abra o app e entre na sua conta.");
            v.setOnClickPendingIntent(R.id.titulo, Widgets.abrir(c, null, false));
            v.setOnClickPendingIntent(R.id.vazio, Widgets.abrir(c, null, false));
            v.setOnClickPendingIntent(R.id.mais, Widgets.abrir(c, null, true));
            v.setRemoteAdapter(R.id.lista, new Intent(c, ListaService.class).setData(Uri.parse("lista:" + id)));
            v.setEmptyView(R.id.lista, R.id.vazio);
            // Cada linha completa este modelo com o seu dia, por isso ele precisa ser alterável.
            Intent modelo = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK).setAction("br.com.folhinha.LISTA");
            v.setPendingIntentTemplate(R.id.lista, PendingIntent.getActivity(c, 1, modelo,
                    PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)));
            m.updateAppWidget(id, v);
        }
        m.notifyAppWidgetViewDataChanged(ids, R.id.lista);
        Widgets.marcarViradaDoDia(c, WidgetLista.class);
        AtualizaJob.agendar(c);
    }
}
