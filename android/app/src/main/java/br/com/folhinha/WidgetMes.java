package br.com.folhinha;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.SpannableStringBuilder;
import android.text.style.ForegroundColorSpan;
import android.view.View;
import android.widget.RemoteViews;
import java.util.Calendar;
import org.json.JSONArray;
import org.json.JSONObject;

/** Widget com o mês inteiro. */
public class WidgetMes extends AppWidgetProvider {
    private static final String MUDAR = "br.com.folhinha.MUDAR_MES";
    private static final String[] MESES = {"Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto",
            "Setembro", "Outubro", "Novembro", "Dezembro"};
    private static final int[] SEMANA = {R.id.s0, R.id.s1, R.id.s2, R.id.s3, R.id.s4, R.id.s5, R.id.s6};
    private static final int[] FAIXAS = {R.id.e0, R.id.e1, R.id.e2, R.id.e3};

    @Override
    public void onReceive(Context c, Intent i) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        if (MUDAR.equals(i.getAction())) {
            int id = i.getIntExtra("id", 0), passo = i.getIntExtra("passo", 0);
            SharedPreferences p = Widgets.prefs(c);
            // Os dados cobrem de dois meses atrás a cinco meses à frente.
            int novo = passo == 0 ? 0 : Math.max(-2, Math.min(5, p.getInt("mes" + id, 0) + passo));
            p.edit().putInt("mes" + id, novo).apply();
            desenhar(c, m, id);
        } else if ("br.com.folhinha.VIROU_O_DIA".equals(i.getAction())) {
            onUpdate(c, m, m.getAppWidgetIds(new android.content.ComponentName(c, WidgetMes.class)));
        } else {
            super.onReceive(c, i);
        }
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) desenhar(c, m, id);
        Widgets.marcarViradaDoDia(c, WidgetMes.class);
        AtualizaJob.agendar(c);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { desenhar(c, m, id); }

    @Override
    public void onDeleted(Context c, int[] ids) {
        SharedPreferences.Editor e = Widgets.prefs(c).edit();
        for (int id : ids) e.remove("mes" + id);
        e.apply();
    }

    private static PendingIntent mudar(Context c, int id, int passo) {
        Intent i = new Intent(c, WidgetMes.class).setAction(MUDAR).setData(Uri.parse("mes:" + id + "/" + passo))
                .putExtra("id", id).putExtra("passo", passo);
        return PendingIntent.getBroadcast(c, 0, i, Widgets.FLAGS);
    }

    private static void desenhar(Context c, AppWidgetManager m, int id) {
        JSONObject dados = Widgets.dados(c);
        JSONObject dias = dados.optJSONObject("dias");
        if (dias == null) dias = new JSONObject();
        String feriados = String.valueOf(dados.optJSONArray("fer"));
        int papel = Widgets.cor(dados, "paper", 0xFFFFFFFF), tinta = Widgets.cor(dados, "ink", 0xFF231A20),
                suave = Widgets.cor(dados, "soft", 0xFF6D6169), destaque = Widgets.cor(dados, "pri", 0xFF8A1538),
                vermelho = Widgets.cor(dados, "red", 0xFFB3132F);

        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_mes);
        v.setInt(R.id.fundo, "setColorFilter", papel);
        v.setInt(R.id.mais, "setColorFilter", destaque);
        v.setInt(R.id.antes, "setColorFilter", tinta);
        v.setInt(R.id.depois, "setColorFilter", tinta);
        for (int i = 0; i < 7; i++) v.setTextColor(SEMANA[i], i == 0 ? vermelho : suave);

        Calendar d = Calendar.getInstance();
        String hoje = Widgets.iso(d);
        d.set(Calendar.DAY_OF_MONTH, 1);
        d.add(Calendar.MONTH, Widgets.prefs(c).getInt("mes" + id, 0));
        int mes = d.get(Calendar.MONTH), vazios = d.get(Calendar.DAY_OF_WEEK) - 1;
        int semanas = (vazios + d.getActualMaximum(Calendar.DAY_OF_MONTH) + 6) / 7;
        v.setTextViewText(R.id.titulo, MESES[mes] + " " + d.get(Calendar.YEAR));
        v.setTextColor(R.id.titulo, tinta);
        v.setOnClickPendingIntent(R.id.titulo, mudar(c, id, 0));
        v.setOnClickPendingIntent(R.id.antes, mudar(c, id, -1));
        v.setOnClickPendingIntent(R.id.depois, mudar(c, id, 1));
        v.setOnClickPendingIntent(R.id.mais, Widgets.abrir(c, null, true));
        v.setOnClickPendingIntent(R.id.aviso, Widgets.abrir(c, null, false));

        boolean entrou = dados.optBoolean("logado");
        v.setViewVisibility(R.id.aviso, entrou ? View.GONE : View.VISIBLE);
        v.setTextColor(R.id.aviso, suave);

        // Quantas etiquetas cabem em cada dia, conforme o tamanho que a pessoa deu ao widget.
        Bundle o = m.getAppWidgetOptions(id);
        int altura = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 300), largura = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 300);
        int cabem = largura < 230 ? 0 : Math.max(0, Math.min(4, ((altura - 84) / semanas - 23) / 14));

        d.add(Calendar.DATE, -vazios);
        v.removeAllViews(R.id.semanas);
        for (int s = 0; s < semanas; s++) {
            RemoteViews linha = new RemoteViews(c.getPackageName(), R.layout.widget_semana);
            for (int k = 0; k < 7; k++, d.add(Calendar.DATE, 1)) {
                String dia = Widgets.iso(d);
                boolean fora = d.get(Calendar.MONTH) != mes, eHoje = dia.equals(hoje);
                RemoteViews q = new RemoteViews(c.getPackageName(), R.layout.widget_dia);
                q.setTextViewText(R.id.numero, String.valueOf(d.get(Calendar.DAY_OF_MONTH)));
                int cor = k == 0 || feriados.contains(dia) ? vermelho : tinta;
                q.setTextColor(R.id.numero, eHoje ? 0xFFFFFFFF : fora ? cor & 0x00FFFFFF | 0x66000000 : cor);
                q.setViewVisibility(R.id.hoje, eHoje ? View.VISIBLE : View.INVISIBLE);
                q.setInt(R.id.hoje, "setColorFilter", destaque);
                if (entrou) eventos(q, dias.optJSONArray(dia), cabem, suave);
                q.setOnClickPendingIntent(R.id.dia, Widgets.abrir(c, dia, false));
                linha.addView(R.id.semana, q);
            }
            v.addView(R.id.semanas, linha);
        }
        m.updateAppWidget(id, v);
    }

    private static void eventos(RemoteViews q, JSONArray l, int cabem, int suave) {
        if (l == null) return;
        if (cabem == 0) { // widget pequeno: só pontinhos coloridos
            SpannableStringBuilder b = new SpannableStringBuilder();
            for (int i = 0; i < Math.min(3, l.length()); i++) {
                b.append("•");
                b.setSpan(new ForegroundColorSpan(Widgets.cor(l.optJSONArray(i).optString(2), suave)), i, i + 1, 0);
            }
            q.setTextViewText(R.id.pontos, b);
            q.setViewVisibility(R.id.pontos, View.VISIBLE);
            return;
        }
        int mostra = l.length() > cabem ? cabem - 1 : l.length();
        for (int i = 0; i < mostra; i++) {
            JSONArray e = l.optJSONArray(i);
            int cor = Widgets.cor(e.optString(2), suave);
            q.setTextViewText(FAIXAS[i], e.optString(0));
            q.setTextColor(FAIXAS[i], 0xFFFFFFFF);
            if (Build.VERSION.SDK_INT >= 31) {
                q.setInt(FAIXAS[i], "setBackgroundResource", R.drawable.widget_faixa);
                q.setColorStateList(FAIXAS[i], "setBackgroundTintList", ColorStateList.valueOf(cor));
            } else {
                q.setInt(FAIXAS[i], "setBackgroundColor", cor);
            }
            q.setViewVisibility(FAIXAS[i], View.VISIBLE);
        }
        if (l.length() > cabem) {
            q.setTextViewText(FAIXAS[mostra], "+" + (l.length() - mostra));
            q.setTextColor(FAIXAS[mostra], suave);
            q.setViewVisibility(FAIXAS[mostra], View.VISIBLE);
        }
    }
}
