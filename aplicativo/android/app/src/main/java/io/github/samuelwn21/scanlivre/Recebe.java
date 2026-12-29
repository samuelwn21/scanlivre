package io.github.samuelwn21.scanlivre;

import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.OpenableColumns;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;

/** Arquivo de log, gravacao, arrancada ou roteiro aberto ou compartilhado de outro aplicativo, como o WhatsApp. So le o que a pessoa mandou abrir e entrega para a pagina. */
@CapacitorPlugin(name = "Recebe")
public class Recebe extends Plugin {

    private static final int LIMITE = 40 * 1024 * 1024;
    private Uri espera;

    @Override
    public void load() {
        Intent i = getActivity().getIntent();
        // reaberto pela lista de recentes: o arquivo ja foi recebido antes
        if (i != null && (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) guarda(i);
    }

    @Override
    protected void handleOnNewIntent(Intent i) {
        super.handleOnNewIntent(i);
        if (guarda(i)) notifyListeners("chegou", new JSObject());
    }

    private synchronized boolean guarda(Intent i) {
        Uri u = null;
        if (Intent.ACTION_VIEW.equals(i.getAction())) u = i.getData();
        else if (Intent.ACTION_SEND.equals(i.getAction())) u = anexo(i);
        // so arquivo entregue por outro aplicativo: nada de caminho direto nem dos nossos proprios arquivos
        if (u == null || !ContentResolver.SCHEME_CONTENT.equals(u.getScheme())) return false;
        String dono = u.getAuthority();
        if (dono == null || dono.contains(getContext().getPackageName())) return false;
        espera = u;
        return true;
    }

    @SuppressWarnings("deprecation")
    private static Uri anexo(Intent i) {
        if (Build.VERSION.SDK_INT >= 33) return i.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class);
        Object o = i.getParcelableExtra(Intent.EXTRA_STREAM);
        return o instanceof Uri ? (Uri) o : null;
    }

    private synchronized Uri tira() {
        Uri u = espera;
        espera = null;
        return u;
    }

    /** Entrega o arquivo que chegou, uma vez so. Sem arquivo, responde tem = false. */
    @PluginMethod
    public void pega(PluginCall call) {
        Uri u = tira();
        if (u == null) {
            call.resolve(new JSObject().put("tem", false));
            return;
        }
        new Thread(() -> {
            try (InputStream e = getContext().getContentResolver().openInputStream(u)) {
                if (e == null) throw new IllegalStateException();
                ByteArrayOutputStream s = new ByteArrayOutputStream();
                byte[] b = new byte[65536];
                int n;
                while ((n = e.read(b)) > 0) {
                    s.write(b, 0, n);
                    if (s.size() > LIMITE) {
                        call.reject("Arquivo grande demais.");
                        return;
                    }
                }
                call.resolve(new JSObject().put("tem", true).put("nome", nome(u)).put("b64", Base64.encodeToString(s.toByteArray(), Base64.NO_WRAP)));
            } catch (Exception e) {
                call.reject("Não consegui ler o arquivo. Tente abrir de novo.");
            }
        }, "recebe").start();
    }

    private String nome(Uri u) {
        try (Cursor c = getContext().getContentResolver().query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (RuntimeException e) {
            // sem nome: usa o padrao
        }
        return "Roteiro";
    }
}
