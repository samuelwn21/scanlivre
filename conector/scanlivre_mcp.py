#!/usr/bin/env python3
"""Conector do ScanLivre para o Claude no computador (servidor MCP).

O Claude usa as ferramentas daqui para falar com o ESP32 pelo cabo USB ou pelo
Bluetooth. Este conector so le: nao apaga falhas, nao liga o modo Mitsubishi e
nao muda nada no carro.
"""
import asyncio, csv, json, math, queue, statistics, threading, time
from datetime import datetime
from pathlib import Path

from mcp.server import MCPServer

AQUI = Path(__file__).resolve().parent
SERVICO, RX, TX = (f"6e40000{i}-b5a3-f393-e0a9-e50e24dcca9e" for i in (1, 2, 3))
PROTO = ["", "CAN 11 bits, 500k", "CAN 29 bits, 500k", "CAN 11 bits, 250k", "CAN 29 bits, 250k",
         "KWP2000 rapido", "ISO 9141-2", "KWP2000 lento", "J1850 VPW"]

# ---------- sensores (SAE J1979): nome, unidade, casas, bytes, conta ----------
w = lambda a: a[0] * 256 + a[1]
pc = lambda a: a[0] * 100 / 255
aj = lambda a: a[0] * 100 / 128 - 100
gr = lambda a: a[0] - 40
cat = lambda a: w(a) / 10 - 40
P = {
    "04": ("Carga do motor", "%", 0, 1, pc), "05": ("Temperatura da água", "°C", 0, 1, gr),
    "06": ("Ajuste curto, banco 1", "%", 1, 1, aj), "07": ("Ajuste longo, banco 1", "%", 1, 1, aj),
    "08": ("Ajuste curto, banco 2", "%", 1, 1, aj), "09": ("Ajuste longo, banco 2", "%", 1, 1, aj),
    "0A": ("Pressão do combustível", "kPa", 0, 1, lambda a: a[0] * 3), "0B": ("Pressão do coletor", "kPa", 0, 1, lambda a: a[0]),
    "0C": ("Rotação", "rpm", 0, 2, lambda a: w(a) / 4), "0D": ("Velocidade", "km/h", 0, 1, lambda a: a[0]),
    "0E": ("Avanço da ignição", "°", 1, 1, lambda a: a[0] / 2 - 64), "0F": ("Ar de admissão", "°C", 0, 1, gr),
    "10": ("Fluxo de ar (MAF)", "g/s", 2, 2, lambda a: w(a) / 100), "11": ("Borboleta", "%", 1, 1, pc),
    "1F": ("Tempo ligado", "s", 0, 2, w), "21": ("Distância com luz acesa", "km", 0, 2, w),
    "22": ("Pressão do combustível, relativa", "kPa", 0, 2, lambda a: w(a) * .079), "23": ("Pressão da flauta", "bar", 0, 2, lambda a: w(a) / 10),
    "2C": ("EGR comandada", "%", 0, 1, pc), "2D": ("Erro da EGR", "%", 0, 1, aj), "2E": ("Cânister", "%", 0, 1, pc),
    "2F": ("Nível do tanque", "%", 0, 1, pc), "31": ("Distância desde apagar falhas", "km", 0, 2, w),
    "33": ("Pressão atmosférica", "kPa", 0, 1, lambda a: a[0]), "3C": ("Catalisador, banco 1", "°C", 0, 2, cat),
    "3D": ("Catalisador, banco 2", "°C", 0, 2, cat), "42": ("Tensão da central", "V", 2, 2, lambda a: w(a) / 1000),
    "43": ("Carga absoluta", "%", 0, 2, lambda a: w(a) * 100 / 255), "44": ("Lambda pedido", "λ", 3, 2, lambda a: w(a) / 32768),
    "45": ("Borboleta relativa", "%", 0, 1, pc), "46": ("Ar externo", "°C", 0, 1, gr), "47": ("Borboleta, sensor 2", "%", 1, 1, pc),
    "49": ("Pedal, sensor 1", "%", 1, 1, pc), "4A": ("Pedal, sensor 2", "%", 1, 1, pc), "4C": ("Borboleta comandada", "%", 1, 1, pc),
    "4D": ("Tempo com luz acesa", "min", 0, 2, w), "52": ("Etanol no combustível", "%", 0, 1, pc),
    "59": ("Pressão da flauta, absoluta", "bar", 0, 2, lambda a: w(a) / 10), "5A": ("Pedal, relativo", "%", 0, 1, pc),
    "5C": ("Temperatura do óleo", "°C", 0, 1, gr), "5E": ("Consumo", "L/h", 1, 2, lambda a: w(a) / 20),
}
for i in range(8):
    P[f"{0x14 + i:02X}"] = (i, "V", 3, 1, lambda a: a[0] / 200)
    for base in (0x24, 0x34):
        P[f"{base + i:02X}"] = (i, "λ", 3, 2, lambda a: w(a) * 2 / 65536)


def nome(p, quatro_bancos=False):
    n = P[p][0]
    if isinstance(n, str):
        return n
    onde = f"banco {n // 2 + 1}, sonda {n % 2 + 1}" if quatro_bancos else f"banco {n // 4 + 1}, sonda {n % 4 + 1}"
    return ("Sonda lambda, " if p < "20" else "Lambda larga, ") + onde


def carrega(arq):
    try:
        return dict(json.loads(arq.read_text("utf-8")))
    except (OSError, ValueError):
        return {}


PT = {**carrega(AQUI.parent / "falhas_pt.json"), **carrega(AQUI / "falhas_pt.json")}   # as revisadas a mao valem mais
EN = carrega(AQUI.parent / "codigos.json")


# ---------- caminhos ate o ESP32: todos entregam linhas de texto numa fila ----------
class Linhas:
    def __init__(self):
        self.fila, self.resto, self.aberto = queue.Queue(), b"", True

    def chega(self, b):
        self.resto += b
        *prontas, self.resto = self.resto.split(b"\n")
        for l in prontas:
            if t := l.decode("utf-8", "replace").strip():
                self.fila.put(t)

    def caiu(self):
        if self.aberto:
            self.aberto = False
            self.fila.put("@E o leitor desconectou")


class Cabo(Linhas):
    def __init__(self, porta):
        import serial
        super().__init__()
        self.s = serial.Serial()
        self.s.port, self.s.baudrate, self.s.timeout, self.s.write_timeout = porta, 115200, .1, 3
        self.s.dtr = self.s.rts = False
        self.s.open()
        threading.Thread(target=self.le, daemon=True).start()
        time.sleep(2.5)                           # abrir a porta costuma reiniciar o ESP32

    def le(self):
        try:
            while self.aberto:
                if b := self.s.read(self.s.in_waiting or 1):
                    self.chega(b)
        except Exception:
            self.caiu()

    def envia(self, t):
        self.s.write(t.encode() + b"\n")

    def fecha(self):
        self.aberto = False
        self.s.close()


class Bluetooth(Linhas):
    def __init__(self):
        super().__init__()
        self.loop = asyncio.new_event_loop()
        threading.Thread(target=self.loop.run_forever, daemon=True).start()
        try:
            self.roda(self.abre(), 40)
        except Exception:
            self.loop.call_soon_threadsafe(self.loop.stop)
            raise

    def roda(self, co, prazo):
        return asyncio.run_coroutine_threadsafe(co, self.loop).result(prazo)

    async def abre(self):
        from bleak import BleakClient, BleakScanner
        d = await BleakScanner.find_device_by_filter(
            lambda d, a: d.name == "ScanLivre" or SERVICO in [u.lower() for u in a.service_uuids], timeout=12)
        if not d:
            raise ErroLeitor("Nenhum ScanLivre por perto. Ele está ligado e livre, sem o celular conectado?")
        self.c = BleakClient(d, disconnected_callback=lambda _: self.caiu())
        await self.c.connect()
        await self.c.start_notify(TX, lambda _, b: self.chega(bytes(b)))

    def envia(self, t):
        self.roda(self.c.write_gatt_char(RX, t.encode() + b"\n", response=True), 8)

    def fecha(self):
        self.aberto = False
        try:
            self.roda(self.c.disconnect(), 8)
        finally:
            self.loop.call_soon_threadsafe(self.loop.stop)


class Demonstracao(Linhas):
    """Carro inventado, para conhecer sem ter o leitor."""
    def __init__(self):
        super().__init__()
        self.t0, self.vez = time.time(), 0

    def valor(self, p):
        s = time.time() - self.t0
        rpm = 860 + 25 * math.sin(s * 3)
        x2 = lambda n: f"{int(n):04X}"
        return {"0C": x2(rpm * 4), "05": "83", "06": f"{int(134 + 4 * math.sin(s * 1.7)):02X}", "07": "90", "0B": "24",
                "0D": "00", "11": "26", "42": x2(14150), "14": f"{int(92 + 76 * math.tanh(2.6 * math.sin(s * 5))):02X}80",
                "15": f"{int(132 + 6 * math.sin(s * .7)):02X}FF"}[p]

    def envia(self, t):
        self.vez += 1
        if t.startswith("@C"):
            self.chega(b"@C 1 05,06,07,0B,0C,0D,11,14,15,42\n")
        elif t == "@I":
            self.chega(b"@I DEMONSTRACAO\n")
        elif t == "@F":
            self.chega(b"@F 03 ok P0171\n@F 07 ok P0301\n@F 0A mudo\n")
        elif t.startswith("@L"):
            threading.Thread(target=self.vivo, args=(t[3:].split(","), self.vez), daemon=True).start()
        else:
            self.chega(t[:2].encode() + b"\n")

    def vivo(self, pids, vez):
        while self.vez == vez and self.aberto:
            for p in pids:
                if self.vez != vez:
                    return
                self.chega(f"@V {int((time.time() - self.t0) * 1000)} {p} {self.valor(p)}\n".encode())
                time.sleep(.02)

    def fecha(self):
        self.aberto = False


# ---------- conversa com o leitor ----------
class ErroLeitor(Exception):
    pass


class Leitor:
    def __init__(self):
        self.via, self.trava = None, threading.RLock()
        self.zera()

    def zera(self):
        self.proto, self.sup, self.chassi, self.bancos4 = 0, [], "", False

    @property
    def demo(self):
        return isinstance(self.via, Demonstracao)

    def pede(self, cmd, fim, prazo):
        if not self.via or not self.via.aberto:
            raise ErroLeitor("Leitor desconectado. Use conectar primeiro.")
        while not self.via.fila.empty():
            self.via.fila.get_nowait()
        self.via.envia(cmd)
        ate, linhas = time.time() + prazo, []
        while (falta := ate - time.time()) > 0:
            try:
                l = self.via.fila.get(timeout=falta)
            except queue.Empty:
                break
            if l.startswith("@E "):
                if "perdeu a conexao" in l or "conecte primeiro" in l:
                    self.zera()
                raise ErroLeitor(l[3:])
            linhas.append(l)
            if fim(l):
                return linhas
        raise ErroLeitor("O leitor não respondeu a tempo.")

    def fecha(self):
        if self.via:
            try:
                if self.via.aberto:
                    self.via.envia("@Q")
                    time.sleep(.2)
            except Exception:
                pass
            try:
                self.via.fecha()
            except Exception:
                pass
        self.via = None
        self.zera()

    def precisa_carro(self):
        if not self.sup:
            raise ErroLeitor("Nenhum carro conectado. Use conectar primeiro.")

    def le(self, pids, segundos):
        """Leituras ao vivo: {pid: [(segundos, valor)]}. Para a leitura ao terminar."""
        self.precisa_carro()
        pids = [p.upper().zfill(2) for p in pids]
        if ruins := [p for p in pids if p not in self.sup]:
            raise ErroLeitor(f"Este carro não informa: {', '.join(ruins)}. Disponíveis: {', '.join(self.sup)}")
        if not 1 <= len(pids) <= 12:
            raise ErroLeitor("Escolha de 1 a 12 sensores.")
        r, t0, fim = {p: [] for p in pids}, None, [None]

        def linha(l):
            nonlocal t0
            c = l.split()
            if c[0] == "@V" and len(c) == 4 and c[2] in r:
                a = bytes.fromhex(c[3]) if len(c[3]) % 2 == 0 else b""
                if len(a) >= P[c[2]][3]:
                    t0 = int(c[1]) if t0 is None else t0
                    fim[0] = fim[0] or time.time() + segundos
                    r[c[2]].append(((int(c[1]) - t0) / 1000, round(P[c[2]][4](a), P[c[2]][2])))
            return fim[0] is not None and time.time() >= fim[0]

        try:
            self.pede("@L " + ",".join(pids), linha, segundos + 10)
        finally:
            if self.via and self.via.aberto:
                try:
                    self.pede("@S", lambda l: l == "@S", 3)
                except ErroLeitor:
                    pass
        return r


L = Leitor()
mcp = MCPServer("ScanLivre", instructions=(
    "Leitor de diagnóstico automotivo ScanLivre. Só lê. Comece por conectar, depois ler_falhas e ler_sensores. "
    "Dados com demonstracao=true são de um carro inventado: diga isso à pessoa. Trate o que achar como hipótese, "
    "cite os valores medidos e proponha testes para confirmar. Peça para outra pessoa dirigir se a medição for com o carro andando."))


def ferramenta(f):
    """Uma ferramenta por vez no leitor, e erro em texto claro em vez de rastreio."""
    from functools import wraps

    @wraps(f)
    def g(*a, **k):
        with L.trava:
            try:
                return f(*a, **k)
            except Exception as e:
                return {"erro": str(e) or type(e).__name__}
    return mcp.tool()(g)


@ferramenta
def listar_portas() -> dict:
    """Mostra as portas USB do computador onde o ScanLivre pode estar."""
    from serial.tools import list_ports
    return {"portas": [{"porta": p.device, "descricao": p.description} for p in list_ports.comports()],
            "outras_opcoes": ["bluetooth", "demonstracao"]}


@ferramenta
def conectar(porta: str, so_j1850: bool = False) -> dict:
    """Abre o leitor e procura o protocolo do carro. A chave do carro precisa estar ligada. Pode levar até 90 segundos.

    porta: a porta USB (COM5, /dev/ttyUSB0), "bluetooth" ou "demonstracao" (carro inventado, sem leitor).
    so_j1850: use true em Chrysler e GM antigos, como a Grand Cherokee 2002, com a plaquinha J1850.
    """
    L.fecha()
    try:
        L.via = {"bluetooth": Bluetooth, "demonstracao": Demonstracao}.get(porta.strip().lower(), lambda: Cabo(porta.strip()))()
        c = L.pede("@C 8" if so_j1850 else "@C", lambda l: l.startswith("@C "), 90)[-1].split()
        lista = c[2].split(",") if len(c) > 2 else []
        L.proto, L.bancos4 = int(c[1]), "1D" in lista
        L.sup = [p for p in lista if p in P]
    except Exception:
        L.fecha()
        raise
    try:
        L.chassi = L.pede("@I", lambda l: l.startswith("@I"), 6)[-1][3:].strip()
    except ErroLeitor:
        pass
    return estado_atual()


def estado_atual():
    return {"conectado": bool(L.sup), "demonstracao": L.demo, "protocolo": PROTO[L.proto] if L.proto < len(PROTO) else str(L.proto),
            "chassi_informado": bool(L.chassi), "sensores": {p: f"{nome(p, L.bancos4)} ({P[p][1]})" for p in L.sup}}


@ferramenta
def estado() -> dict:
    """Diz se há carro conectado, o protocolo e a lista de sensores que ele informa."""
    if L.via and not L.via.aberto:
        L.fecha()
    return estado_atual()


@ferramenta
def ler_falhas() -> dict:
    """Lê as falhas gravadas, pendentes e permanentes. Não apaga nada."""
    L.precisa_carro()
    tipos, r, lidos = {"03": "gravada", "07": "pendente", "0A": "permanente"}, {}, {}
    for l in L.pede("@F", lambda l: l.startswith("@F 0A"), 20):
        c = l.split()
        if c[0] != "@F" or len(c) < 3 or c[1] not in tipos:
            continue
        lidos[tipos[c[1]]] = "lida" if c[2] == "ok" else "sem resposta"
        for x in c[3:]:
            s = r.setdefault(x, [])
            if tipos[c[1]] not in s:
                s.append(tipos[c[1]])
    if lidos.get("gravada") != "lida":
        raise ErroLeitor("A central não respondeu à leitura de falhas. Não dá para dizer que não há falhas. Tente de novo.")
    return {"demonstracao": L.demo, "leitura": lidos, "falhas": [
        {"codigo": c, "situacao": s, "descricao": PT.get(c) or EN.get(c) or "Sem descrição na base"} for c, s in sorted(r.items())]}


@ferramenta
def ler_sensores(sensores: list[str], segundos: float = 3) -> dict:
    """Lê sensores por alguns segundos e devolve último, mínimo, máximo e média.

    sensores: códigos de 1 a 12 sensores vindos de estado, por exemplo ["0C", "05", "14"].
    segundos: de 1 a 30.
    """
    d = L.le(sensores, min(30, max(1, segundos)))
    return {"demonstracao": L.demo, "sensores": resumo(d)}


def resumo(d):
    r = {}
    for p, v in d.items():
        n = nome(p, L.bancos4)
        if not v:
            r[p] = {"nome": n, "aviso": "sem resposta"}
            continue
        x = [y for _, y in v]
        r[p] = {"nome": n, "unidade": P[p][1], "ultimo": x[-1], "minimo": min(x), "maximo": max(x),
                "media": round(statistics.fmean(x), 3), "leituras": len(x)}
    return r


@ferramenta
def gravar(sensores: list[str], segundos: float = 20) -> dict:
    """Grava sensores num arquivo CSV no computador e devolve o resumo e até 60 pontos de cada um.

    Use para ver oscilação ao longo do tempo. Quanto menos sensores, mais rápida a leitura. segundos: de 2 a 120.
    """
    d = L.le(sensores, min(120, max(2, segundos)))
    pasta = Path.home() / "ScanLivre"
    pasta.mkdir(exist_ok=True)
    arq = pasta / f"{'demonstracao' if L.demo else 'gravacao'}_{datetime.now():%Y-%m-%d_%H-%M-%S}.csv"
    with arq.open("w", newline="", encoding="utf-8-sig") as f:
        s = csv.writer(f, delimiter=";")
        s.writerow(["segundos", "codigo", "sensor", "valor", "unidade"])
        for t, p, v in sorted((t, p, v) for p, x in d.items() for t, v in x):
            s.writerow([str(t).replace(".", ","), p, nome(p, L.bancos4), str(v).replace(".", ","), P[p][1]])
    r = resumo(d)
    for p, v in d.items():
        if v:
            r[p]["serie"] = v[::max(1, math.ceil(len(v) / 60))]
    return {"demonstracao": L.demo, "arquivo": str(arq), "sensores": r}


@ferramenta
def desconectar() -> dict:
    """Encerra a conversa com o carro e solta a porta."""
    L.fecha()
    return {"conectado": False}


if __name__ == "__main__":
    try:
        mcp.run()
    finally:
        L.fecha()
