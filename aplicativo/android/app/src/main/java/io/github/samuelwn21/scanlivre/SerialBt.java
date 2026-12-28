package io.github.samuelwn21.scanlivre;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothSocket;
import android.content.Context;
import android.os.Build;
import android.os.SystemClock;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Bluetooth comum (porta serial), usado pelos leitores ELM327 mais baratos. So aparelhos ja pareados. */
@SuppressLint("MissingPermission")
@CapacitorPlugin(name = "SerialBt", permissions = @Permission(alias = "bt", strings = { Manifest.permission.BLUETOOTH_CONNECT }))
public class SerialBt extends Plugin {

    private static final UUID SERIAL = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private final ExecutorService escrita = Executors.newSingleThreadExecutor();
    private volatile BluetoothSocket ligado;
    private volatile BluetoothSocket abrindo;
    private volatile Ciclo ciclo;
    private volatile Ciclo ultimo;

    private boolean falta() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && getPermissionState("bt") != PermissionState.GRANTED;
    }

    private BluetoothAdapter adaptador() {
        BluetoothManager m = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        return m == null ? null : m.getAdapter();
    }

    @PluginMethod
    public void lista(PluginCall call) {
        if (falta()) {
            requestPermissionForAlias("bt", call, "depois");
            return;
        }
        BluetoothAdapter a = adaptador();
        if (a == null || !a.isEnabled()) {
            call.reject("Ligue o Bluetooth do celular e tente de novo.");
            return;
        }
        JSArray l = new JSArray();
        for (BluetoothDevice d : a.getBondedDevices()) {
            if (d.getType() == BluetoothDevice.DEVICE_TYPE_LE) continue;
            JSObject o = new JSObject();
            o.put("nome", d.getName() == null ? "" : d.getName());
            o.put("endereco", d.getAddress());
            l.put(o);
        }
        JSObject r = new JSObject();
        r.put("aparelhos", l);
        call.resolve(r);
    }

    @PermissionCallback
    private void depois(PluginCall call) {
        if (falta()) call.reject("Sem permissão de Bluetooth. Libere nas configurações do celular, em Aplicativos, ScanLivre, Permissões.");
        else lista(call);
    }

    @PluginMethod
    public void abre(PluginCall call) {
        String endereco = call.getString("endereco");
        BluetoothAdapter a = adaptador();
        if (falta() || a == null || !BluetoothAdapter.checkBluetoothAddress(endereco)) {
            call.reject("Não consegui usar o Bluetooth.");
            return;
        }
        fechaTudo();
        BluetoothDevice d = a.getRemoteDevice(endereco);
        new Thread(() -> {
            // alguns clones so aceitam a ligacao sem criptografia
            for (int i = 0; i < 2; i++) {
                BluetoothSocket s = null;
                try {
                    s = i == 0 ? d.createRfcommSocketToServiceRecord(SERIAL) : d.createInsecureRfcommSocketToServiceRecord(SERIAL);
                    abrindo = s;
                    s.connect();
                    if (abrindo != s) throw new IOException("cancelado");
                    abrindo = null;
                    ligado = s;
                    call.resolve();
                    le(s);
                    return;
                } catch (IOException e) {
                    fecha(s);
                    if (abrindo != s) break;
                }
            }
            call.reject("Não consegui ligar no leitor. Veja se ele está na tomada OBD e com a chave ligada.");
        }).start();
    }

    private void le(BluetoothSocket s) {
        byte[] b = new byte[512];
        try {
            InputStream e = s.getInputStream();
            int n;
            while ((n = e.read(b)) >= 0) {
                String t = new String(b, 0, n, StandardCharsets.ISO_8859_1);
                Ciclo c = ciclo;
                if (c != null) {
                    c.recebe(t);
                    continue;
                }
                JSObject o = new JSObject();
                o.put("t", t);
                notifyListeners("dados", o);
            }
        } catch (IOException e) {
            // caiu ou foi fechado
        }
        fecha(s);
        if (ligado == s) {
            Ciclo c = ciclo;
            if (c != null) c.encerra();
            ciclo = null;
            ligado = null;
            notifyListeners("caiu", new JSObject());
        }
    }

    @PluginMethod
    public void envia(PluginCall call) {
        String t = call.getString("t", "");
        BluetoothSocket s = ligado;
        if (s == null) {
            call.reject("Leitor desconectado.");
            return;
        }
        escrita.execute(() -> {
            try {
                s.getOutputStream().write(t.getBytes(StandardCharsets.ISO_8859_1));
                call.resolve();
            } catch (IOException e) {
                call.reject("Leitor desconectado.");
            }
        });
    }

    /** Le os sensores da lista sem parar, mesmo com a pagina dormindo. So aceita pedidos de leitura do modo 01. */
    @PluginMethod
    public void cicla(PluginCall call) {
        BluetoothSocket s = ligado;
        String l = call.getString("lista", "");
        String[] q = l.split(",");
        boolean ok = s != null && ciclo == null && q.length <= 120;
        for (String c : q) ok &= Ciclo.serve(c);
        if (!ok) {
            call.reject("Não consegui começar a leitura.");
            return;
        }
        Ciclo c = new Ciclo(
            new Ciclo.Porta() {
                @Override
                public void envia(String t) throws IOException {
                    s.getOutputStream().write(t.getBytes(StandardCharsets.ISO_8859_1));
                }

                @Override
                public double agora() {
                    return SystemClock.elapsedRealtimeNanos() / 1e6;
                }

                @Override
                public void temDados() {
                    notifyListeners("ciclo", new JSObject());
                }
            },
            q
        );
        ultimo = c;
        ciclo = c;
        c.start();
        call.resolve();
    }

    @PluginMethod
    public void pegaCiclo(PluginCall call) {
        JSObject r = new JSObject();
        Ciclo c = ultimo;
        Ciclo.Lote l = c == null ? new Ciclo.Lote() : c.pega(call.getInt("recebi", 0));
        r.put("n", l.n);
        r.put("tem", l.tem);
        r.put("texto", l.texto);
        r.put("agora", SystemClock.elapsedRealtimeNanos() / 1e6);
        call.resolve(r);
    }

    /** Para e so responde depois que o leitor terminou o pedido que estava no meio. */
    @PluginMethod
    public void paraCiclo(PluginCall call) {
        Ciclo c = ciclo;
        if (c == null) {
            call.resolve();
            return;
        }
        c.encerra();
        new Thread(() -> {
            try {
                c.join(4000);
            } catch (InterruptedException e) {
                // segue
            }
            if (ciclo == c) ciclo = null;
            call.resolve();
        }).start();
    }

    @PluginMethod
    public void fecha(PluginCall call) {
        fechaTudo();
        call.resolve();
    }

    private void fechaTudo() {
        Ciclo c = ciclo;
        if (c != null) c.encerra();
        ciclo = null;
        BluetoothSocket s = ligado, a = abrindo;
        ligado = null;
        abrindo = null;
        fecha(s);
        fecha(a);
    }

    private static void fecha(BluetoothSocket s) {
        if (s != null) try {
            s.close();
        } catch (IOException e) {
            // ja estava fechado
        }
    }

    @Override
    protected void handleOnDestroy() {
        fechaTudo();
        escrita.shutdown();
    }
}
