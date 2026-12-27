package io.github.samuelwn21.scanlivre;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.location.LocationManager;
import android.os.Build;
import android.os.SystemClock;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.List;

/** Liga e desliga a gravacao que continua com a tela apagada (GravaService) e entrega os dados para a pagina. */
@CapacitorPlugin(
    name = "Fundo",
    permissions = {
        @Permission(alias = "local", strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }),
        @Permission(alias = "som", strings = { Manifest.permission.RECORD_AUDIO }),
        @Permission(alias = "aviso", strings = { "android.permission.POST_NOTIFICATIONS" })
    }
)
public class Fundo extends Plugin {

    private GravaService.Ouvinte meu;

    @Override
    public void load() {
        meu = new GravaService.Ouvinte() {
            @Override
            public void temDados() {
                notifyListeners("lote", new JSObject());
            }

            @Override
            public void pediuParar() {
                notifyListeners("parar", new JSObject(), true);
            }

            @Override
            public void falhou(String m, boolean grave) {
                JSObject o = new JSObject();
                o.put("m", m);
                o.put("grave", grave);
                notifyListeners("falha", o);
            }
        };
        GravaService.ouvinte = meu;
    }

    @Override
    protected void handleOnDestroy() {
        if (GravaService.ouvinte != meu) return; // ja abriu outra tela
        GravaService.ouvinte = null;
        getContext().stopService(new Intent(getContext(), GravaService.class));
    }

    @PluginMethod
    public void comeca(PluginCall call) {
        List<String> pede = new ArrayList<>();
        if (call.getBoolean("gps", false) && getPermissionState("local") != PermissionState.GRANTED) pede.add("local");
        if (call.getBoolean("som", false) && getPermissionState("som") != PermissionState.GRANTED) pede.add("som");
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("aviso") == PermissionState.PROMPT) pede.add("aviso");
        if (pede.isEmpty()) liga(call);
        else requestPermissionForAliases(pede.toArray(new String[0]), call, "liga");
    }

    @PermissionCallback
    private void liga(PluginCall call) {
        Context c = getContext();
        boolean gps = call.getBoolean("gps", false) && getPermissionState("local") == PermissionState.GRANTED;
        boolean som = call.getBoolean("som", false) && getPermissionState("som") == PermissionState.GRANTED;
        LocationManager lm = (LocationManager) c.getSystemService(Context.LOCATION_SERVICE);
        JSObject r = new JSObject();
        r.put("gps", gps);
        r.put("som", som);
        r.put("gpsLigado", lm != null && lm.isProviderEnabled(LocationManager.GPS_PROVIDER));
        Intent i = new Intent(c, GravaService.class).putExtra("gps", gps).putExtra("som", som).putExtra("mov", call.getBoolean("mov", true)).putExtra("audio", som && call.getBoolean("audio", false));
        GravaService.limpa();
        try {
            c.startForegroundService(i);
        } catch (RuntimeException e) {
            call.reject("O Android não deixou começar.");
            return;
        }
        r.put("agora", SystemClock.elapsedRealtimeNanos() / 1e6);
        call.resolve(r);
    }

    /** Hora do relogio que nao para, em ms. Serve para acertar com o relogio da pagina. */
    @PluginMethod
    public void hora(PluginCall call) {
        JSObject r = new JSObject();
        r.put("agora", SystemClock.elapsedRealtimeNanos() / 1e6);
        call.resolve(r);
    }

    /** Entrega o que juntou. So esquece o lote anterior quando a pagina diz que ja recebeu. */
    @PluginMethod
    public void pega(PluginCall call) {
        call.resolve(GravaService.pega(call.getInt("recebi", 0)));
    }

    @PluginMethod
    public void para(PluginCall call) {
        getContext().stopService(new Intent(getContext(), GravaService.class));
        call.resolve();
    }
}
