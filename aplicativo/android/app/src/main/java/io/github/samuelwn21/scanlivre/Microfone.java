package io.github.samuelwn21.scanlivre;

import android.annotation.SuppressLint;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.AudioRecordingConfiguration;
import android.media.MediaRecorder;
import android.os.Build;
import java.util.function.BooleanSupplier;

/** Le o microfone a 16000 por segundo e entrega 4000 por segundo, ja filtrado, para a nota do motor. Usado na gravacao e no painel ao vivo. */
final class Microfone {

    interface Saida {
        /** o: 4000 por segundo, 16 bits. inteiro: o audio completo, so quando pedido. */
        void som(byte[] o, byte[] inteiro);

        /** O Android entrega silencio quando outro aplicativo tem a vez no microfone. */
        void mudo(boolean m);
    }

    /** UNPROCESSED entrega o mesmo som uns 18 dB mais baixo que os outros (regra do Android). Isto iguala, para medir o silencio. */
    static volatile int ganho = 1;

    private Microfone() {}

    /** Fica lendo enquanto vivo disser que sim. Lanca RuntimeException se o microfone nao abrir ou parar. */
    @SuppressLint("MissingPermission")
    static void le(BooleanSupplier vivo, boolean comAudio, Saida s) {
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
                    ganho = x == MediaRecorder.AudioSource.UNPROCESSED ? 8 : 1;
                    break;
                }
                c.release();
            }
            if (r == null) throw new IllegalStateException();
            r.startRecording();
            short[] b = new short[1600];
            double a1 = 0, a2 = 0, a3 = 0;
            final double k = 1 - Math.exp(-2 * Math.PI * 1300 / fa);
            int zeros = 0;
            boolean mudo = false;
            while (vivo.getAsBoolean()) {
                int n = r.read(b, 0, b.length);
                if (n <= 0) {
                    if (n < 0) throw new IllegalStateException();
                    continue;
                }
                byte[] o = new byte[n / 4 * 2];
                byte[] w = comAudio ? new byte[n * 2] : null;
                boolean nada = true;
                for (int i = 0; i < n; i++) {
                    if (b[i] != 0) nada = false;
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
                s.som(o, w);
                // silencio perfeito por uns 2 segundos nao existe num microfone de verdade
                zeros = nada ? zeros + 1 : 0;
                boolean m = zeros > 20 || (Build.VERSION.SDK_INT >= 29 && calado(r));
                if (m != mudo) {
                    mudo = m;
                    s.mudo(m);
                }
            }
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

    private static boolean calado(AudioRecord r) {
        if (Build.VERSION.SDK_INT < 29) return false;
        AudioRecordingConfiguration c = r.getActiveRecordingConfiguration();
        return c != null && c.isClientSilenced();
    }
}
