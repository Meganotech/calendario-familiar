package br.com.folhinha;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.Manifest;
import android.app.NotificationManager;
import android.content.pm.PackageManager;
import android.os.Build;
import android.provider.Settings;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import org.json.JSONObject;

/** Abre a pasta "web", que vai dentro do APK, em tela cheia. */
public class MainActivity extends Activity {
    static volatile boolean aberta;
    private WebView web;
    private boolean pronta;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = Pagina.criar(this, new Bridge(), new Pagina.Links() {
            @Override
            public void abrir(Uri u) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (ActivityNotFoundException ignored) { }
            }

            @Override
            public void carregou() {
                pronta = true;
                atender(getIntent());
            }
        });
        setContentView(web);
        AtualizaJob.agendar(this);
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        if (pronta) atender(i);
    }

    /** Toque em um dia ou no "+" de um widget, ou em um aviso de novidade. */
    private void atender(Intent i) {
        String dia = i.getStringExtra("dia"), conversa = i.getStringExtra("conversa");
        if (dia != null) web.evaluateJavascript("window.abrirDia(" + JSONObject.quote(dia) + ")", null);
        else if (conversa != null) web.evaluateJavascript("window.abrirConversa(" + JSONObject.quote(conversa) + ")", null);
        else if (i.getBooleanExtra("novo", false)) web.evaluateJavascript("window.novoEvento()", null);
        i.removeExtra("dia");
        i.removeExtra("novo");
        i.removeExtra("conversa");
    }

    @Override
    protected void onStart() {
        super.onStart();
        aberta = true;
    }

    @Override
    protected void onStop() {
        aberta = false;
        super.onStop();
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.voltar && window.voltar()", r -> {
            if (!"true".equals(r)) moveTaskToBack(true);
        });
    }

    private class Bridge {
        @JavascriptInterface
        public void widget(String json) { Widgets.guardar(MainActivity.this, json); }

        /** Pede ao Android para colocar o widget; devolve false se a tela inicial não aceitar. */
        @JavascriptInterface
        public boolean fixar(String qual) { return Widgets.fixar(MainActivity.this, qual); }

        /** Recebe os próximos toques, já calculados pelo app, e agenda no Android. */
        @JavascriptInterface
        public void alarmes(String json) {
            Despertador.guardar(MainActivity.this, json);
            if (json.length() > 2) pedirPermissao();
        }

        @JavascriptInterface
        public void testar() {
            pedirPermissao();
            Despertador.marcar(MainActivity.this, 9999, System.currentTimeMillis() + 10000,
                    "Teste do despertador", "É assim que um evento vai avisar você.");
        }

        @JavascriptInterface
        public boolean podeAvisar() {
            return getSystemService(NotificationManager.class).areNotificationsEnabled();
        }

        @JavascriptInterface
        public void abrirAjustes() {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()));
            runOnUiThread(() -> startActivity(i));
        }

        @JavascriptInterface
        public void google(String cliente) {
            runOnUiThread(() -> LoginGoogle.abrir(MainActivity.this, cliente, (token, erro) ->
                    web.evaluateJavascript("window.googleToken(" + (token == null ? "null" : JSONObject.quote(token)) + ","
                            + (erro == null ? "null" : JSONObject.quote(erro)) + ")", null)));
        }

        @JavascriptInterface
        public void pedirAvisos() { pedirPermissao(); }

        private void pedirPermissao() {
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1));
        }

        /** Deixa a barra de status da cor da paleta escolhida. */
        @JavascriptInterface
        public void barra(String cor, boolean escuro) {
            final int c;
            try { c = Color.parseColor(cor); } catch (IllegalArgumentException e) { return; }
            runOnUiThread(() -> {
                getWindow().setStatusBarColor(c);
                getWindow().getDecorView().setSystemUiVisibility(escuro ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
            });
        }

        @JavascriptInterface
        public void share(String text) {
            Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
            runOnUiThread(() -> startActivity(Intent.createChooser(i, "Enviar convite")));
        }
    }
}
