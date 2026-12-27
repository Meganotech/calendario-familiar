package br.com.folhinha;

import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Monta as linhas do widget de próximos eventos. */
public class ListaService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent i) { return new Linhas(getApplicationContext()); }

    private static final class Linha {
        String dia, numero, semana, titulo, detalhe;
        int cor;
    }

    private static final class Linhas implements RemoteViewsFactory {
        private static final String[] DIAS = {"dom", "seg", "ter", "qua", "qui", "sex", "sáb"};
        private static final String[] MESES = {"jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"};
        private final Context c;
        private List<Linha> linhas = new ArrayList<>();
        private int tinta, suave, destaque;

        Linhas(Context c) { this.c = c; }

        @Override
        public void onDataSetChanged() {
            JSONObject dados = Widgets.dados(c), dias = dados.optJSONObject("dias");
            tinta = Widgets.cor(dados, "ink", 0xFF231A20);
            suave = Widgets.cor(dados, "soft", 0xFF6D6169);
            destaque = Widgets.cor(dados, "pri", 0xFF8A1538);
            List<Linha> novas = new ArrayList<>();
            Calendar d = Calendar.getInstance();
            int mesAtual = d.get(Calendar.MONTH);
            for (int k = 0; dias != null && k < 60 && novas.size() < 60; k++, d.add(Calendar.DATE, 1)) {
                String dia = Widgets.iso(d);
                JSONArray l = dias.optJSONArray(dia);
                for (int i = 0; l != null && i < l.length(); i++) {
                    JSONArray e = l.optJSONArray(i);
                    Linha x = new Linha();
                    x.dia = dia;
                    x.numero = i > 0 ? "" : String.valueOf(d.get(Calendar.DAY_OF_MONTH));
                    x.semana = i > 0 ? "" : k == 0 ? "hoje" : d.get(Calendar.MONTH) == mesAtual
                            ? DIAS[d.get(Calendar.DAY_OF_WEEK) - 1] : MESES[d.get(Calendar.MONTH)];
                    x.titulo = e.optString(0);
                    x.detalhe = (e.optString(1).isEmpty() ? "Dia todo" : e.optString(1)) + ", " + e.optString(3);
                    x.cor = Widgets.cor(e.optString(2), destaque);
                    novas.add(x);
                }
            }
            linhas = novas;
        }

        @Override
        public RemoteViews getViewAt(int i) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_linha);
            if (i >= linhas.size()) return v;
            Linha x = linhas.get(i);
            boolean hoje = "hoje".equals(x.semana);
            v.setTextViewText(R.id.numero, x.numero);
            v.setTextViewText(R.id.quando, x.semana);
            v.setTextViewText(R.id.nome, x.titulo);
            v.setTextViewText(R.id.detalhe, x.detalhe);
            v.setTextColor(R.id.numero, tinta);
            v.setTextColor(R.id.quando, hoje ? tinta : suave);
            v.setTextColor(R.id.nome, tinta);
            v.setTextColor(R.id.detalhe, suave);
            v.setInt(R.id.barra, "setColorFilter", x.cor);
            v.setViewVisibility(R.id.barra, View.VISIBLE);
            v.setOnClickFillInIntent(R.id.linha, new Intent().putExtra("dia", x.dia));
            return v;
        }

        @Override public void onCreate() { }
        @Override public void onDestroy() { }
        @Override public int getCount() { return linhas.size(); }
        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int i) { return i; }
        @Override public boolean hasStableIds() { return false; }
    }
}
