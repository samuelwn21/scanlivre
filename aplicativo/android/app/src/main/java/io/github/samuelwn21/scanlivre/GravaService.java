package io.github.samuelwn21.scanlivre;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import java.io.ByteArrayOutputStream;
import java.util.Locale;

/**
 * Gravacao em primeiro plano: GPS, acelerometro, giroscopio e microfone continuam com a tela apagada, com aviso na barra.
 * Os dados ficam numa fila ate a pagina buscar. Se a pagina dormir, nada se perde: ela pega tudo quando acordar.
 */
public class GravaService extends Service implements SensorEventListener, LocationListener {

    interface Ouvinte {
        void temDados();
        void pediuParar();
        void falhou(String m, boolean grave);
    }

    static volatile Ouvinte ouvinte;

    private static final String CANAL = "gravacao";
    private static final String PARAR = "io.github.samuelwn21.scanlivre.PARAR";
    private static final int LIMITE = 24 * 1024 * 1024; // sem a pagina buscar: uns 10 minutos com o audio inteiro, 40 so com a nota do motor, horas sem som

    // fila de texto pronta, em lotes numerados
    private static final Object TRAVA = new Object();
    private static StringBuilder gps = new StringBuilder(), mov = new StringBuilder();
    private static ByteArrayOutputStream som = new ByteArrayOutputStream(), audio = new ByteArrayOutputStream();
    private static double somT = 0;
    private static JSObject pendente;
    private static int numero = 0;
    private static boolean cheio = false;

    static void limpa() {
        synchronized (TRAVA) {
            zera();
            pendente = null;
            numero = 0;
            cheio = false;
        }
    }

    private static void zera() {
        gps = new StringBuilder();
        mov = new StringBuilder();
        som = new ByteArrayOutputStream();
        audio = new ByteArrayOutputStream();
    }

    static JSObject pega(int recebi) {
        synchronized (TRAVA) {
            if (pendente != null && recebi < numero) return pendente;
            JSObject o = new JSObject();
            boolean tem = gps.length() + mov.length() + som.size() + audio.size() > 0;
            if (tem) numero++;
            o.put("n", numero);
            o.put("tem", tem);
            o.put("gps", gps.toString());
            o.put("mov", mov.toString());
            o.put("som", Base64.encodeToString(som.toByteArray(), Base64.NO_WRAP));
            o.put("somT", somT);
            o.put("audio", Base64.encodeToString(audio.toByteArray(), Base64.NO_WRAP));
            o.put("cheio", cheio);
            zera();
            pendente = tem ? o : null;
            return o;
        }
    }

    private static boolean cabe() {
        boolean ok = gps.length() + mov.length() + som.size() + audio.size() < LIMITE;
        if (!ok) cheio = true;
        return ok;
    }

    private SensorManager sm;
    private float pressao = 0;
    private LocationManager lm;
    private PowerManager.WakeLock acordado;
    private HandlerThread linha;
    private Handler mao;
    private volatile boolean vivo = false;
    private final float[] giro = new float[3];
    private boolean temGiro = false, comAudio = false;

    @Override
    public IBinder onBind(Intent i) {
        return null;
    }

    @SuppressLint({ "MissingPermission", "WakelockTimeout" })
    @Override
    public int onStartCommand(Intent i, int f, int id) {
        if (i != null && PARAR.equals(i.getAction())) {
            Ouvinte o = ouvinte;
            if (o != null) o.pediuParar();
            else stopSelf();
            return START_NOT_STICKY;
        }
        if (i == null || vivo) return START_NOT_STICKY;
        boolean g = i.getBooleanExtra("gps", false), s = i.getBooleanExtra("som", false);
        comAudio = i.getBooleanExtra("audio", false);
        try {
            int tipo = g ? ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION : 0;
            if (s && Build.VERSION.SDK_INT >= 30) tipo |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
            if (tipo == 0 && Build.VERSION.SDK_INT >= 34) tipo = ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE;
            if (Build.VERSION.SDK_INT >= 29 && tipo != 0) startForeground(1, aviso(), tipo);
            else startForeground(1, aviso());
        } catch (RuntimeException e) {
            Ouvinte o = ouvinte;
            if (o != null) o.falhou("O Android não deixou.", true);
            stopSelf();
            return START_NOT_STICKY;
        }
        vivo = true;
        linha = new HandlerThread("gravacao");
        linha.start();
        mao = new Handler(linha.getLooper());
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        acordado = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ScanLivre:gravacao");
        acordado.acquire(10 * 60 * 60 * 1000L);
        sm = (SensorManager) getSystemService(SENSOR_SERVICE);
        Sensor a = sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER), w = sm.getDefaultSensor(Sensor.TYPE_GYROSCOPE);
        if (!i.getBooleanExtra("mov", true)) a = w = null; // log so do carro: nao precisa do movimento
        if (w != null) sm.registerListener(this, w, 20000, mao);
        if (a != null) sm.registerListener(this, a, 20000, mao);
        if (g) {
            // pressao do ar: poucos celulares tem, mas mede subida bem melhor que o GPS
            pressao = 0;
            Sensor b = sm.getDefaultSensor(Sensor.TYPE_PRESSURE);
            if (b != null) sm.registerListener(this, b, 200000, mao);
            lm = (LocationManager) getSystemService(LOCATION_SERVICE);
            try {
                lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 0, 0, this, linha.getLooper());
            } catch (RuntimeException e) {
                avisaFalha("Não consegui ligar o GPS.");
            }
        }
        if (s) new Thread(this::escuta, "microfone").start();
        mao.postDelayed(bate, 400);
        return START_NOT_STICKY;
    }

    private final Runnable bate = new Runnable() {
        @Override
        public void run() {
            if (!vivo) return;
            Ouvinte o = ouvinte;
            if (o != null) o.temDados();
            mao.postDelayed(this, 400);
        }
    };

    private static void avisaFalha(String m) {
        Ouvinte o = ouvinte;
        if (o != null) o.falhou(m, false);
    }

    private Notification aviso() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        nm.createNotificationChannel(new NotificationChannel(CANAL, "Gravação em andamento", NotificationManager.IMPORTANCE_LOW));
        PendingIntent abre = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE);
        PendingIntent para = PendingIntent.getService(this, 1, new Intent(this, GravaService.class).setAction(PARAR), PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this, CANAL)
            .setSmallIcon(R.drawable.ic_gravando)
            .setContentTitle("ScanLivre está gravando")
            .setContentText("Continua com a tela apagada. Toque para abrir.")
            .setContentIntent(abre)
            .setOngoing(true)
            .addAction(new Notification.Action.Builder(null, "Parar e salvar", para).build())
            .build();
    }

    @Override
    public void onSensorChanged(SensorEvent e) {
        if (e.sensor.getType() == Sensor.TYPE_GYROSCOPE) {
            System.arraycopy(e.values, 0, giro, 0, 3);
            temGiro = true;
            return;
        }
        if (e.sensor.getType() == Sensor.TYPE_PRESSURE) {
            pressao = pressao == 0 ? e.values[0] : pressao + (e.values[0] - pressao) * 0.2f;
            return;
        }
        // relogio do evento: o mesmo do elapsedRealtime na grande maioria dos aparelhos. Se nao for, usa a hora de agora
        double t = e.timestamp / 1e6, h = SystemClock.elapsedRealtimeNanos() / 1e6;
        if (Math.abs(h - t) > 3000) t = h;
        synchronized (TRAVA) {
            if (cabe()) mov.append(String.format(Locale.ROOT, temGiro ? "%.1f,%.3f,%.3f,%.3f,%.2f,%.2f,%.2f;" : "%.1f,%.3f,%.3f,%.3f;", t, e.values[0], e.values[1], e.values[2], Math.toDegrees(giro[0]), Math.toDegrees(giro[1]), Math.toDegrees(giro[2])));
        }
    }

    @Override
    public void onAccuracyChanged(Sensor s, int a) {}

    // altitude so quando o GPS confia nela
    private static String altura(Location l) {
        if (!l.hasAltitude()) return "";
        if (android.os.Build.VERSION.SDK_INT >= 26 && l.hasVerticalAccuracy() && l.getVerticalAccuracyMeters() > 40) return "";
        return String.format(Locale.ROOT, "%.1f", l.getAltitude());
    }

    @Override
    public void onLocationChanged(Location l) {
        synchronized (TRAVA) {
            if (cabe()) gps.append(String.format(Locale.ROOT, "%d,%.1f,%.7f,%.7f,%s,%s,%.1f,%s,%s;", l.getTime(), l.getElapsedRealtimeNanos() / 1e6, l.getLatitude(), l.getLongitude(), l.hasSpeed() ? String.format(Locale.ROOT, "%.3f", l.getSpeed()) : "", l.hasBearing() ? String.format(Locale.ROOT, "%.2f", l.getBearing()) : "", l.hasAccuracy() ? l.getAccuracy() : 99f, altura(l), pressao > 0 ? String.format(Locale.ROOT, "%.2f", pressao) : ""));
        }
    }

    @Override
    public void onProviderEnabled(String p) {}

    @Override
    public void onProviderDisabled(String p) {
        avisaFalha("A localização do celular está desligada.");
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onStatusChanged(String p, int s, Bundle b) {}

    // microfone a 16000 por segundo. Para a nota do motor, filtra e guarda 4000 por segundo
    @SuppressLint("MissingPermission")
    private void escuta() {
        final int fa = 16000;
        int min = AudioRecord.getMinBufferSize(fa, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        AudioRecord r = null;
        try {
            // UNPROCESSED evita os filtros de voz, que apagariam o motor; nem todo aparelho tem
            int[] fontes = { MediaRecorder.AudioSource.UNPROCESSED, MediaRecorder.AudioSource.VOICE_RECOGNITION, MediaRecorder.AudioSource.MIC };
            for (int x : fontes) {
                AudioRecord c = new AudioRecord(x, fa, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, fa * 2));
                if (c.getState() == AudioRecord.STATE_INITIALIZED) {
                    r = c;
                    break;
                }
                c.release();
            }
            if (r == null) throw new IllegalStateException();
            r.startRecording();
            short[] b = new short[1600];
            double a1 = 0, a2 = 0, a3 = 0;
            final double k = 1 - Math.exp(-2 * Math.PI * 1300 / fa);
            while (vivo) {
                int n = r.read(b, 0, b.length);
                if (n <= 0) {
                    if (n < 0) throw new IllegalStateException();
                    continue;
                }
                byte[] o = new byte[n / 4 * 2];
                byte[] w = comAudio ? new byte[n * 2] : null;
                for (int i = 0; i < n; i++) {
                    a1 += (b[i] - a1) * k;
                    a2 += (a1 - a2) * k;
                    a3 += (a2 - a3) * k;
                    if (i % 4 == 3) {
                        int v = (int) Math.round(a3), j = i / 4 * 2;
                        o[j] = (byte) v;
                        o[j + 1] = (byte) (v >> 8);
                    }
                    if (w != null) {
                        w[i * 2] = (byte) b[i];
                        w[i * 2 + 1] = (byte) (b[i] >> 8);
                    }
                }
                synchronized (TRAVA) {
                    if (cabe()) {
                        som.write(o, 0, o.length);
                        somT = SystemClock.elapsedRealtimeNanos() / 1e6;
                        if (w != null) audio.write(w, 0, w.length);
                    }
                }
            }
        } catch (RuntimeException e) {
            avisaFalha("O microfone parou.");
        } finally {
            if (r != null) {
                try {
                    r.stop();
                } catch (RuntimeException e) {
                    // nem chegou a comecar
                }
                r.release();
            }
        }
    }

    @Override
    public void onDestroy() {
        vivo = false;
        if (sm != null) sm.unregisterListener(this);
        if (lm != null) lm.removeUpdates(this);
        if (linha != null) linha.quitSafely();
        if (acordado != null && acordado.isHeld()) acordado.release();
        super.onDestroy();
    }
}
