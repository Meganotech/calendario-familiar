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
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import org.json.JSONObject;

/** Abre a pasta "web", que vai dentro do APK, em tela cheia. */
public class MainActivity extends Activity {
    // Domínio reservado pelo Android para arquivos do próprio app.
    private static final String HOST = "appassets.androidplatform.net";
    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                String p = u.getPath() == null ? "" : u.getPath().replaceFirst("^/", "");
                try {
                    return new WebResourceResponse(mime(p), "utf-8", getAssets().open(p));
                } catch (IOException e) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null,
                            new ByteArrayInputStream(new byte[0]));
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (HOST.equals(r.getUrl().getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl()));
                } catch (ActivityNotFoundException ignored) { }
                return true;
            }
        });
        web.loadUrl("https://" + HOST + "/index.html");
    }

    private static String mime(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".webmanifest")) return "application/manifest+json";
        return "application/octet-stream";
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.voltar && window.voltar()", r -> {
            if (!"true".equals(r)) moveTaskToBack(true);
        });
    }

    private class Bridge {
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
