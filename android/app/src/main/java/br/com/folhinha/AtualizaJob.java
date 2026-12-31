package br.com.folhinha;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

/** De tempos em tempos busca as mudanças feitas por outras pessoas, para widgets e despertadores. */
public class AtualizaJob extends JobService {
    private final Handler mao = new Handler(Looper.getMainLooper());
    private WebView web;
    private static final long CADA = 15 * 60000L; // o menor intervalo que o Android aceita

    static void agendar(Context c) {
        JobScheduler js = c.getSystemService(JobScheduler.class);
        JobInfo atual = js.getPendingJob(1);
        if (atual == null || atual.getIntervalMillis() != CADA)
            js.schedule(new JobInfo.Builder(1, new ComponentName(c, AtualizaJob.class))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(CADA).setPersisted(true).build());
    }

    @Override
    public boolean onStartJob(JobParameters p) {
        if (MainActivity.aberta) return false; // com o app aberto ele mesmo atualiza
        web = Pagina.criar(getApplicationContext(), new Ponte(p), new Pagina.Links() {
            @Override public void abrir(Uri u) { }
            @Override public void carregou() { }
        });
        mao.postDelayed(() -> terminar(p), 45000);
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        limpar();
        return false;
    }

    private void terminar(JobParameters p) {
        if (web == null) return;
        limpar();
        jobFinished(p, false);
    }

    private void limpar() {
        mao.removeCallbacksAndMessages(null);
        if (web != null) web.destroy();
        web = null;
    }

    private class Ponte {
        private final JobParameters p;

        Ponte(JobParameters p) { this.p = p; }

        @JavascriptInterface
        public void alarmes(String json) { Despertador.guardar(getApplicationContext(), json); }

        @JavascriptInterface
        public void widget(String json) { Widgets.guardar(getApplicationContext(), json); }

        @JavascriptInterface
        public void novidades(String json) { Novidades.mostrar(getApplicationContext(), json); }

        @JavascriptInterface
        public boolean podeAvisar() { return true; }

        @JavascriptInterface
        public void pronto() { mao.postDelayed(() -> terminar(p), 1500); }
    }
}
