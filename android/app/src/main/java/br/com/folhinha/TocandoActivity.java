package br.com.folhinha;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Tela que aparece sobre o bloqueio quando o despertador toca. */
public class TocandoActivity extends Activity {
    @Override
    @SuppressWarnings("deprecation")
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setStatusBarColor(0xFF8A1538);
        desenhar();
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        desenhar();
    }

    private void desenhar() {
        int dp = Math.round(getResources().getDisplayMetrics().density);
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.CENTER);
        l.setPadding(28 * dp, 28 * dp, 28 * dp, 28 * dp);
        l.setBackgroundColor(0xFF8A1538);
        l.addView(texto(getIntent().getStringExtra("t"), 34, Typeface.SERIF));
        TextView b = texto(getIntent().getStringExtra("b"), 19, Typeface.SANS_SERIF);
        b.setPadding(0, 12 * dp, 0, 56 * dp);
        l.addView(b);
        l.addView(botao("Parar", Despertador.PARAR));
        l.addView(botao("Soneca de 10 min", Despertador.SONECA));
        setContentView(l);
    }

    private TextView texto(String s, int sp, Typeface f) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTypeface(f);
        t.setTextColor(Color.WHITE);
        t.setGravity(Gravity.CENTER);
        return t;
    }

    private Button botao(String s, String acao) {
        Button b = new Button(this);
        b.setText(s);
        b.setAllCaps(false);
        b.setTextSize(19);
        b.setLayoutParams(new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        b.setOnClickListener(v -> {
            sendBroadcast(new Intent(this, AvisoReceiver.class).setAction(acao).putExtras(getIntent()));
            finish();
        });
        return b;
    }
}
