package io.github.samuelwn21.scanlivre;

import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/**
 * Pergunta os sensores ao leitor ELM327 sem parar, fora da pagina. Assim a leitura continua com outro aplicativo na frente
 * ou com a tela apagada, quando o Android poe a pagina para dormir. So repete os pedidos de leitura (modo 01) que recebeu.
 * As respostas ficam numa fila, com a hora, ate a pagina buscar.
 */
class Ciclo extends Thread {

    interface Porta {
        void envia(String t) throws IOException;

        double agora();

        void temDados();
    }

    static class Lote {
        int n;
        boolean tem;
        String texto = "";
    }

    private static final int LIMITE = 12 * 1024 * 1024;
    private final Porta porta;
    private final String[] lista;
    private final Object chegada = new Object();
    private final StringBuilder resposta = new StringBuilder();
    private StringBuilder fila = new StringBuilder();
    private Lote pendente;
    private int numero = 0;
    private double avisou = -1e9;
    private boolean buscou = true;
    private volatile boolean vai = true;

    Ciclo(Porta porta, String[] lista) {
        super("sensores");
        this.porta = porta;
        this.lista = lista;
    }

    static boolean serve(String c) {
        return c != null && c.matches("01[0-9A-F]{2}1?");
    }

    void recebe(String t) {
        synchronized (chegada) {
            if (resposta.length() < 16384) resposta.append(t);
            chegada.notifyAll();
        }
    }

    void encerra() {
        vai = false;
        synchronized (chegada) {
            chegada.notifyAll();
        }
    }

    // espera o sinal >, que o ELM manda quando termina. Devolve null se nao veio a tempo
    private String espera(int ms) throws InterruptedException {
        long fim = System.nanoTime() + ms * 1000000L;
        synchronized (chegada) {
            for (;;) {
                int i = resposta.indexOf(">");
                if (i >= 0) {
                    String r = resposta.substring(0, i);
                    resposta.delete(0, i + 1);
                    return r;
                }
                long falta = (fim - System.nanoTime()) / 1000000L;
                if (falta <= 0) return null;
                chegada.wait(falta);
            }
        }
    }

    private void limpa() {
        synchronized (chegada) {
            resposta.setLength(0);
        }
    }

    @Override
    public void run() {
        Map<String, Integer> falhas = new HashMap<>();
        Map<String, Double> volta = new HashMap<>();
        try {
            while (vai) {
                boolean fez = false;
                for (String c : lista) {
                    if (!vai) break;
                    int f = falhas.getOrDefault(c, 0);
                    // sensor mudo descansa 8 s e tenta de novo
                    if (f >= 5 && porta.agora() < volta.getOrDefault(c, 0.0)) continue;
                    fez = true;
                    limpa();
                    porta.envia(c + "\r");
                    String r = espera(1500);
                    double t = porta.agora();
                    if (r == null) {
                        // atrasou: interrompe e espera o leitor ficar livre, senao a resposta velha entra no lugar da nova
                        porta.envia("\r");
                        espera(1200);
                        r = "";
                    }
                    String x = r.replace("\0", "").replace('\r', '|').replace('\n', '|').replace(";", "");
                    if (x.replace(" ", "").contains("41" + c.substring(2, 4))) falhas.put(c, 0);
                    else {
                        falhas.put(c, f + 1);
                        volta.put(c, t + 8000);
                    }
                    guarda(Math.round(t * 10) / 10.0 + ";" + c + ";" + x + "\n", t);
                }
                if (!fez) Thread.sleep(300);
            }
        } catch (IOException | InterruptedException e) {
            // a conexao caiu ou foi fechada: quem avisa e a leitura da porta
        }
    }

    private void guarda(String l, double t) {
        boolean avisa;
        synchronized (this) {
            if (fila.length() < LIMITE) fila.append(l);
            // um aviso por vez: com a pagina dormindo, eles so se acumulariam
            avisa = t - avisou > (buscou ? 300 : 4000);
            if (avisa) {
                avisou = t;
                buscou = false;
            }
        }
        if (avisa) porta.temDados();
    }

    /** So esquece o lote anterior quando a pagina diz que ja recebeu. */
    synchronized Lote pega(int recebi) {
        buscou = true;
        if (pendente != null && recebi < numero) return pendente;
        Lote l = new Lote();
        l.tem = fila.length() > 0;
        if (l.tem) numero++;
        l.n = numero;
        l.texto = fila.toString();
        fila = new StringBuilder();
        pendente = l.tem ? l : null;
        return l;
    }
}
