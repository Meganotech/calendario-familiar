package br.com.folhinha;

import android.app.Activity;
import android.os.CancellationSignal;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

/** Abre a janela de contas Google do Android e devolve a confirmação do Google. */
final class LoginGoogle {
    interface Resposta { void pronta(String token, String erro); }

    private LoginGoogle() { }

    static void abrir(Activity a, String cliente, Resposta r) {
        GetCredentialRequest pedido = new GetCredentialRequest.Builder()
                .addCredentialOption(new GetSignInWithGoogleOption.Builder(cliente).build()).build();
        CredentialManager.create(a).getCredentialAsync(a, pedido, new CancellationSignal(), a::runOnUiThread,
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(GetCredentialResponse resposta) {
                        Credential c = resposta.getCredential();
                        if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType()))
                            r.pronta(GoogleIdTokenCredential.createFrom(c.getData()).getIdToken(), null);
                        else r.pronta(null, "O Google não confirmou o acesso. Tente de novo.");
                    }

                    @Override
                    public void onError(GetCredentialException e) {
                        r.pronta(null, e instanceof GetCredentialCancellationException ? "Login cancelado."
                                : "Não foi possível entrar com o Google (" + e.getType() + ").");
                    }
                });
    }
}
