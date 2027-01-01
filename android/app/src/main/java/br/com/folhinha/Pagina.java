package br.com.folhinha;

import android.annotation.SuppressLint;
import android.content.Context;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;

/** Carrega a pasta "web" de dentro do APK, na tela do app ou em segundo plano. */
final class Pagina {
    interface Links {
        void abrir(Uri u);
        void carregou();
    }

    // Domínio reservado pelo Android para arquivos do próprio app.
    private static final String HOST = "appassets.androidplatform.net";

    private Pagina() { }

    @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
    static WebView criar(Context c, Object ponte, Links links) {
        WebView web = new WebView(c);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.addJavascriptInterface(ponte, "AndroidApp");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                String p = u.getPath() == null ? "" : u.getPath().replaceFirst("^/", "");
                try {
                    return new WebResourceResponse(mime(p), "utf-8", c.getAssets().open(p));
                } catch (IOException e) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null,
                            new ByteArrayInputStream(new byte[0]));
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (HOST.equals(r.getUrl().getHost())) return false;
                if ("https".equals(r.getUrl().getScheme())) links.abrir(r.getUrl());
                return true;
            }

            @Override
            public void onPageFinished(WebView v, String url) { links.carregou(); }
        });
        web.loadUrl("https://" + HOST + "/index.html");
        return web;
    }

    private static String mime(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".wav")) return "audio/wav";
        if (p.endsWith(".webmanifest")) return "application/manifest+json";
        return "application/octet-stream";
    }
}
