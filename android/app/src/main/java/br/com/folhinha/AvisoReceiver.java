package br.com.folhinha;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Recebe a hora do despertador, os botões do aviso e o reinício do celular. */
public class AvisoReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String acao = i.getAction() == null ? "" : i.getAction(), t = i.getStringExtra("t"), b = i.getStringExtra("b");
        int id = i.getIntExtra("id", 0);
        switch (acao) {
            case Despertador.TOCAR: Despertador.tocar(c, id, t, b); break;
            case Despertador.CALAR: Despertador.calar(c, id, t, b); break;
            case Despertador.PARAR: Despertador.parar(c, id); break;
            case Despertador.SONECA:
                Despertador.parar(c, id);
                // Número próprio, para a soneca não ser apagada quando a lista for refeita.
                Despertador.marcar(c, 10000 + id % 10000, System.currentTimeMillis() + 600000, t, b);
                break;
            default: Despertador.reagendar(c);
        }
    }
}
