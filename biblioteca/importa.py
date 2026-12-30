#!/usr/bin/env python3
"""Monta biblioteca.json e carros.json a partir da base aberta OBDb (https://github.com/OBDb, CC BY-SA 4.0).
Uso: python3 -I importa.py PASTA_COM_OS_REPOSITORIOS PASTA_DE_SAIDA
So entra pedido de leitura (servicos 21 e 22), com nome que sabemos traduzir, resposta gravada de carro real e valor que faz sentido."""
import json, os, re, glob, sys, collections, unicodedata
SUG = {'odometer': ('Quilometragem', 'km', 90), 'engineOilTemperature': ('Temperatura do óleo do motor', '°C', 1), 'transmissionFluidTemperature': ('Temperatura do óleo do câmbio', '°C', 2),
 'starterBatteryVoltage': ('Tensão da bateria', 'V', 6), 'engineCoolantTemperature': ('Temperatura da água', '°C', 5), 'absoluteBoostPressure': ('Pressão do turbo, absoluta', 'kPa', 8), 'boostPressure': ('Pressão do turbo', 'kPa', 8),
 'intakeAirTemperature': ('Ar da admissão', '°C', 14), 'fuelTankLevel': ('Nível do tanque', '%L', 20), 'stateOfCharge': ('Carga da bateria de tração', '%', 3), 'stateOfHealth': ('Saúde da bateria de tração', '%', 4),
 'frontLeftTirePressure': ('Pneu dianteiro esquerdo', 'psi', 30), 'frontRightTirePressure': ('Pneu dianteiro direito', 'psi', 31), 'rearLeftTirePressure': ('Pneu traseiro esquerdo', 'psi', 32), 'rearRightTirePressure': ('Pneu traseiro direito', 'psi', 33),
 'frontLeftTireTemperature': ('Temperatura do pneu dianteiro esquerdo', '°C', 34), 'frontRightTireTemperature': ('Temperatura do pneu dianteiro direito', '°C', 35), 'rearLeftTireTemperature': ('Temperatura do pneu traseiro esquerdo', '°C', 36), 'rearRightTireTemperature': ('Temperatura do pneu traseiro direito', '°C', 37),
 'starterBatteryStateOfCharge': ('Carga da bateria', '%', 7), 'tractionBatteryCurrent': ('Corrente da bateria de tração', 'A', 5), 'tractionBatteryVoltage': ('Tensão da bateria de tração', 'V', 5), 'fuelRange': ('Autonomia', 'km', 40), 'electricRange': ('Autonomia elétrica', 'km', 9),
 'massAirFlow': ('Fluxo de ar', 'g/s', 45), 'gear': ('Marcha', '', 12), 'lateralAcceleration': ('Aceleração lateral', 'g', 50), 'longitudinalAcceleration': ('Aceleração para a frente', 'g', 51)}
P = [ # nome em ingles (inteiro), traducao, unidade, ordem
 (r'(rear left|left rear) wheel speed', 'Roda traseira esquerda', 'km/h', 27), (r'(rear right|right rear) wheel speed', 'Roda traseira direita', 'km/h', 28), (r'(front left|left front) wheel speed', 'Roda dianteira esquerda', 'km/h', 25), (r'(front right|right front) wheel speed', 'Roda dianteira direita', 'km/h', 26),
 (r'(ambient( air)?|outside( air)?) temperature', 'Temperatura do lado de fora', '°C', 24), (r'steering( wheel)? angle', 'Ângulo do volante', '°', 55), (r'(current )?brake (fluid )?pressure', 'Pressão do freio', 'bar', 48),
 (r'accelerator( pedal)? position', 'Pedal do acelerador', '%', 47), (r'fuel temperature', 'Temperatura do combustível', '°C', 44), (r'(actual )?engine torque', 'Torque do motor', 'N·m', 13), (r'(absolute )?(engine )?oil pressure', 'Pressão do óleo do motor', 'bar', 1),
 (r'(12v )?battery current', 'Corrente da bateria', 'A', 8), (r'(12v )?battery temperature', 'Temperatura da bateria', '°C', 9), (r'(cabin|interior|in-car) temperature', 'Temperatura dentro do carro', '°C', 41),
 (r'(air conditioning|a/c refrigerant|refrigerant|air conditioning high side|a/c compressor) pressure', 'Pressão do gás do ar-condicionado', 'bar', 42), (r'(temperature after evaporator|evaporator temperature)', 'Ar na saída do evaporador', '°C', 43),
 (r'catalyst temperature(, calculated)?', 'Temperatura do catalisador', '°C', 22), (r'exhaust gas temperature', 'Temperatura do escape', '°C', 23), (r'turbine speed', 'Rotação da turbina do câmbio', 'rpm', 17), (r'(actual )?torque converter slip', 'Patinação do conversor', 'rpm', 18),
 (r'cylinder head temperature', 'Temperatura do cabeçote', '°C', 4), (r'(transmission|gearbox) input( shaft)? speed', 'Rotação de entrada do câmbio', 'rpm', 15), (r'(transmission )?output( shaft)? speed', 'Rotação de saída do câmbio', 'rpm', 16),
 (r'clutch #?1 temperature', 'Temperatura da embreagem 1', '°C', 10), (r'clutch #?2 temperature', 'Temperatura da embreagem 2', '°C', 11), (r'transmission temperature', 'Temperatura do câmbio', '°C', 2),
 (r'engine oil temperature', 'Temperatura do óleo do motor', '°C', 1), (r'engine coolant temperature', 'Temperatura da água', '°C', 5), (r'(engine radiator outlet coolant temperature|coolant temperature at radiator outlet)', 'Água na saída do radiador', '°C', 21),
 (r'boost pressure', 'Pressão do turbo', 'bar', 8), (r'boost pressure, set point', 'Pressão do turbo, pedida', 'bar', 9), (r'(waste ?gate) (duty( cycle)?)', 'Válvula de alívio do turbo', '%', 46), (r'waste gate position', 'Posição da válvula de alívio do turbo', '%', 46),
 (r'(charge air temperature|intercooler air output temperature)', 'Ar depois do intercooler', '°C', 14), (r'fuel rail pressure', 'Pressão do combustível na flauta', 'bar', 12), (r'low side fuel pressure', 'Pressão do combustível, linha de baixa', 'bar', 13), (r'fuel pressure, low actual', 'Pressão do combustível, linha de baixa', 'bar', 13),
 (r'(radiator fan (commanded|actual) duty|coolant fan( 1)? (pwm|duty cycle)|radiator fan)', 'Ventoinha do radiador', '%', 21), (r'generator load( signal)?', 'Carga do alternador', '%', 45), (r'generator current', 'Corrente do alternador', 'A', 45), (r'engine oil level', 'Nível do óleo do motor', 'mm', 19),
 (r'oil life remaining', 'Vida do óleo do motor', '%', 19), (r'distance since last oil change', 'Rodado desde a troca de óleo', 'km', 19), (r'fuel consumption', 'Consumo de combustível', 'L/h', 38), (r'ethanol content.*', 'Etanol no combustível', '%', 3),
 (r'(target idle speed|specified idle rpm|commanded engine idle rpm)', 'Marcha lenta desejada', 'rpm', 39), (r'ignition timing( advance)?', 'Avanço da ignição', '°', 39), (r'knock retard,? cylinder #?1', 'Ponto atrasado por batida de pino, cilindro 1', '°', 39), (r'knock retard,? cylinder #?2', 'Ponto atrasado por batida de pino, cilindro 2', '°', 39), (r'knock retard,? cylinder #?3', 'Ponto atrasado por batida de pino, cilindro 3', '°', 39), (r'knock retard,? cylinder #?4', 'Ponto atrasado por batida de pino, cilindro 4', '°', 39),
 (r'(intake camshaft position|camshaft position, intake actual)', 'Comando de admissão', '°', 52), (r'(exhaust camshaft position|camshaft position, exhaust actual)', 'Comando de escape', '°', 53), (r'(commanded )?evaporative purge', 'Válvula de purga do tanque', '%', 54), (r'yaw rate', 'Giro do carro', '°/s', 52),
 (r'diesel particulate filter inlet temperature', 'Entrada do filtro de partículas', '°C', 22), (r'diesel particulate filter outlet temperature', 'Saída do filtro de partículas', '°C', 22), (r'distance since last (dpf )?regeneration', 'Rodado desde a limpeza do filtro de partículas', 'km', 23), (r'(diesel particulate filter )?soot (mass|load)', 'Fuligem no filtro de partículas', 'g', 22),
 (r'engine control module temperature|control module temperature', 'Temperatura da central', '°C', 56), (r'(battery|control module) voltage', 'Tensão da bateria', 'V', 6), (r'spare tire pressure', 'Estepe', 'psi', 38), (r'(transmission|line) pressure', 'Pressão de linha do câmbio', 'bar', 18),
 (r'steering torque', 'Torque no volante', 'N·m', 57), (r'(drive )?motor (speed|rpm)', 'Rotação do motor elétrico', 'rpm', 13), (r'(drive )?motor temperature', 'Temperatura do motor elétrico', '°C', 10), (r'inverter temperature', 'Temperatura do inversor', '°C', 11),
 (r'(hybrid|hv|high voltage|traction) battery (maximum |max )temperature', 'Bateria de tração, parte mais quente', '°C', 6), (r'(hybrid|hv|high voltage|traction) battery (minimum |min )temperature', 'Bateria de tração, parte mais fria', '°C', 7), (r'distance (with mil|traveled while mil was activated)', 'Rodado com a luz da injeção acesa', 'km', 58)]
P = [(re.compile('(?:' + a + ')$'), *r) for a, *r in P]
# faixa em que o valor faz sentido, por unidade mostrada
FX = {'°C': (-35, 1100), 'V': (0, 850), '%': (0, 101), 'kPa': (0, 450), 'bar': (-1.1, 2600), 'psi': (5, 90), 'km': (0, 1500000), 'km/h': (0, 300), 'rpm': (0, 9000), 'A': (-600, 600), 'g/s': (0, 700), 'N·m': (-600, 1500), '°': (-900, 900), 'g': (-2.5, 2.5), 'L': (0, 160), 'mm': (0, 200), 'L/h': (0, 80), '°/s': (-150, 150), '': (0, 12)}
ESTREITA = [(r'óleo|câmbio|água|embreagem|cabeçote|bateria|central|combustível$', '°C', (-35, 190)), (r'fora|dentro|evaporador|pneu', '°C', (-35, 90)), (r'admissão|intercooler', '°C', (-35, 160)), (r'^Tensão da bateria$', 'V', (6, 18)), (r'óleo do motor$', 'bar', (0, 12)), (r'turbo', 'bar', (-1.1, 4)), (r'ar-condicionado', 'bar', (0, 40)), (r'câmbio', 'bar', (0, 80)), (r'baixa', 'bar', (0, 12)), (r'freio', 'bar', (-2, 220))]
CONV = {('fahrenheit', '°C'): (5 / 9, -160 / 9), ('celsius', '°C'): (1, 0), ('miles', 'km'): (1.609344, 0), ('kilometers', 'km'): (1, 0), ('milesPerHour', 'km/h'): (1.609344, 0), ('kilometersPerHour', 'km/h'): (1, 0), ('volts', 'V'): (1, 0), ('millivolts', 'V'): (.001, 0), ('percent', '%'): (1, 0),
 ('kilopascal', 'kPa'): (1, 0), ('psi', 'kPa'): (6.894757, 0), ('bars', 'kPa'): (100, 0), ('kilopascal', 'bar'): (.01, 0), ('psi', 'bar'): (.06894757, 0), ('bars', 'bar'): (1, 0), ('psi', 'psi'): (1, 0), ('bars', 'psi'): (14.503774, 0), ('kilopascal', 'psi'): (.14503774, 0),
 ('rpm', 'rpm'): (1, 0), ('amps', 'A'): (1, 0), ('milliamps', 'A'): (.001, 0), ('gramsPerSecond', 'g/s'): (1, 0), ('kilogramsPerHour', 'g/s'): (1 / 3.6, 0), ('newtonMeters', 'N·m'): (1, 0), ('degrees', '°'): (1, 0), ('degrees', '°/s'): (1, 0), ('gravity', 'g'): (1, 0), ('metersPerSecondSquared', 'g'): (1 / 9.80665, 0), ('scalar', ''): (1, 0), ('millimeters', 'mm'): (1, 0), ('centimeters', 'mm'): (10, 0), ('litersPerHour', 'L/h'): (1, 0)}
MARCA = {'Dacia': 'Renault', 'Mercedes': 'Mercedes-Benz', 'Land': 'Land Rover', 'Citroen': 'Citroën', 'Opel': 'Chevrolet', 'Volkswagen': 'VW'}
NOME = {'Dacia-Duster': 'Duster (Dacia)', 'Dacia-Sandero': 'Sandero (Dacia)', 'Dacia-Spring': 'Kwid E-Tech (Dacia Spring)', 'Opel-Corsa': 'Corsa (Opel)', 'Nissan-Micra': 'March (Micra)', 'Nissan-Navara': 'Frontier (Navara)', 'Mitsubishi-Triton': 'L200 Triton', 'Toyota-Fortuner': 'SW4 (Fortuner)', 'Chevrolet-Trax': 'Tracker (Trax)', 'Honda-Jazz': 'Fit (Jazz)', 'Kia-Forte': 'Cerato (Forte)', 'Renault-Scenic': 'Scénic', 'Renault-Megane': 'Mégane', 'Hyundai-Santa-Fe': 'Santa Fe', 'BMW-1-Series': 'Série 1', 'BMW-2-Series': 'Série 2', 'BMW-3-Series': 'Série 3', 'BMW-4-Series': 'Série 4', 'BMW-5-Series': 'Série 5', 'Subaru-Crosstrek': 'XV (Crosstrek)', 'Mercedes-Benz-C-Class': 'Classe C', 'Mercedes-Benz-E-Class': 'Classe E'}
FORA = {'Renault-Clio', 'Mini-Cooper', 'Ram-1500', 'Mercedes-Benz'}
CENT = {'Engine': 'Motor', 'ECU': 'Motor', 'Transmission': 'Câmbio', 'Battery': 'Bateria', 'Climate': 'Ar-condicionado', 'HVAC': 'Ar-condicionado', 'Tires': 'Pneus', 'Fuel': 'Motor', 'Movement': 'Rodas', 'Trips': 'Painel', 'Brakes': 'Rodas', 'Control': 'Carroceria', 'Electrical': 'Bateria', 'DPF': 'Motor', 'Emissions': 'Motor'}

def quadros(r, ext):
    out = {}
    for l in r.split('\n'):
        l = re.sub(r'\s', '', l)
        n = 8 if re.match(r'1[0-9A-F]D[AB]', l) or re.match(r'1[0-9A-F]{7}', l) and len(l) % 2 == 0 else 3
        h, d = l[:n], l[n:]
        if not d or len(d) % 2: continue
        try: b = bytes.fromhex(d)
        except ValueError: continue
        if ext: b = b[1:]
        if not b: continue
        t = b[0] >> 4
        if t == 0: out.setdefault(h, []).append([b[0], bytearray(b[1:])])
        elif t == 1 and len(b) > 1: out.setdefault(h, []).append([((b[0] & 15) << 8) | b[1], bytearray(b[2:])])
        elif t == 2 and h in out: out[h][-1][1] += b[1:]
    return [bytes(x[1][:x[0]]) for v in out.values() for x in v if len(x[1]) >= x[0]]

def valor(b, f):
    i, n = f.get('bix', 0), f['len']
    if i + n > len(b) * 8: return None, None
    v = int.from_bytes(b[i // 8:(i + n) // 8], 'little') if f.get('blsb') else (int.from_bytes(b, 'big') >> (len(b) * 8 - i - n)) & ((1 << n) - 1)
    cru = v
    if f.get('sign') and v >> (n - 1): v -= 1 << n
    return cru, v * f.get('mul', 1) / f.get('div', 1) + f.get('add', 0)

def traduz(s):
    f = s['fmt']; u = f.get('unit')
    if 'map' in f: return None
    if s.get('suggestedMetric') in SUG:
        n, un, o = SUG[s['suggestedMetric']]
        if un == '%L': un = '%' if u == 'percent' else 'L'; n = n if un == '%' else 'Combustível no tanque'
        if un == 'L': return (n, un, o, (1, 0)) if u == 'liters' else None
    elif s.get('suggestedMetric'): return None
    else:
        nm = re.sub(r'\s+', ' ', s['name']).strip().lower()
        a = next((p for p in P if p[0].match(nm)), None)
        if not a: return None
        n, un, o = a[1:]
    c = CONV.get((u, un))
    return (n, un, o, c) if c else None

def faixa(n, un):
    for r, u, f in ESTREITA:
        if u == un and re.search(r, n): return f
    return FX.get(un, (-1e9, 1e9))

def carro(pasta):
    j = json.load(open(pasta + '/signalsets/v3/default.json')); itens = {}; cent = collections.defaultdict(collections.Counter); motivos = collections.Counter()
    rec = collections.defaultdict(list)
    for p in glob.glob(pasta + '/tests/test_cases/*/commands/*.yaml'):
        ano = int(re.search(r'test_cases/(\d{4})', p).group(1)); k = os.path.basename(p)[:-5].split('|')[0].split('.')
        rec[(k[0], k[1] if len(k) > 2 else '', k[-1])].append((ano, p))
    for c in j['commands']:
        sv, pid = next(iter(c['cmd'].items())); h = c['hdr']
        if sv not in ('21', '22') or c.get('dbg') or c.get('din') or c.get('tst') not in (None, 'F1'): continue
        ext = c.get('eax'); L = [(s, traduz(s)) for s in c['signals']]; L = [x for x in L if x[1]]
        if not L: continue
        g = [x for k, v in rec.items() if k[0] == h and k[2] == sv + pid and (not k[1] or not c.get('rax') or k[1] == c['rax']) for x in v]
        if not g: motivos['sem gravacao'] += len(L); continue
        R = []
        for ano, p in g:
            for m in re.findall(r'response: *(?:\|-?\n)?((?:[ \t]*[0-9A-F]{5,}[ \t]*\n?)+)', open(p).read()):
                for b in quadros(m, ext):
                    n = len(sv + pid) // 2
                    if b and b[0] == int(sv, 16) + 64 and b[1:n].hex().upper() == pid.upper(): R.append((ano, b[n:]))
        for s, (nome, un, o, (k, a)) in L:
            f = s['fmt']; V = [(ano, *valor(b, f)) for ano, b in R]; V = [(x, c0, v * k + a) for x, c0, v in V if v is not None]
            mi, ma = faixa(nome, un)
            nulo = {0, (1 << f['len']) - 1} if f['len'] > 1 else set()
            bons = [(x, v) for x, c0, v in V if mi <= v <= ma and (c0 not in nulo or un in ('km/h', 'rpm', '%', 'A', 'N·m', '°', 'g', 'bar', '') and c0 == 0)]
            if not V or len(bons) < .8 * len(V): motivos['valor estranho'] += 1; continue
            if len({round(v, 3) for _, v in bons}) == 1 and bons[0][1] in (0, mi, ma) : motivos['sempre zero'] += 1; continue
            if len(h) == 3: tx = h + (':' + ext if ext else ''); rx = c.get('rax') or '%03X' % (int(h, 16) + 8)
            elif h[:2] == 'DA': tx = h + 'F1'; rx = 'DAF1' + h[2:]
            else: motivos['endereco'] += 1; continue
            if len(tx) == 3 and tx == '7DF': continue
            mul = f.get('mul', 1) / f.get('div', 1) * k; som = f.get('add', 0) * k + a
            fl = (1 if f.get('sign') else 0) | (2 if f.get('blsb') else 0) | 4
            q = [tx, rx, sv + pid, f.get('bix', 0), f['len'], fl, float('%.6g' % mul), float('%.6g' % som), mi, ma, nome, un, sorted({x for x, _ in bons})]
            ant = itens.get(nome)
            if not ant or len(q[12]) > len(ant[1][12]): itens[nome] = (o, q)
            cent[tx][CENT.get(s.get('path', '').split('.')[0], '')] += 1
    l = [q for o, q in sorted(itens.values(), key=lambda z: (z[0], z[1][10]))][:45]; tx = {q[0] for q in l}
    return l, {t: next((n for n, _ in cent[t].most_common() if n), '') for t in tx}, motivos

if __name__ == '__main__':
    base, saida = sys.argv[1:3]; B = {}; I = []; tot = collections.Counter()
    for pasta in sorted(glob.glob(base + '/*-*')):
        n = os.path.basename(pasta)
        if n in FORA or not os.path.exists(pasta + '/signalsets/v3/default.json'): continue
        l, cent, mot = carro(pasta); tot += mot
        if len(l) < 3: tot['carro com menos de 3'] += 1; continue
        partes = n.split('-'); m = MARCA.get(partes[0], partes[0]); mod = NOME.get(n) or ' '.join(partes[2 if partes[0] in ('Land', 'Mercedes') else 1:])
        i = 'b_' + re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', n.lower())); anos = sorted({a for q in l for a in q[12]})
        jeito = 'x' if any(':' in q[0] for q in l) else 'l' if any(len(q[0]) > 3 for q in l) else 'n'
        if m == 'Peugeot' and '6A9' in cent: cent['6A9'] = 'Câmbio e rodas'
        B[i] = {'origem': m + ' ' + mod, 'tipo': 'lib', 'centrais': {k: v for k, v in cent.items() if v}, 'itens': l}; I.append([i, m, mod, anos[0], anos[-1], len(l), jeito]); tot['carros'] += 1; tot['itens'] += len(l)
    d = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
    open(saida + '/biblioteca.json', 'w').write(d({'fonte': 'OBDb, https://github.com/OBDb', 'licenca': 'CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/', 'mudancas': 'Selecionado, traduzido e convertido por biblioteca/importa.py. Nada aqui foi testado pelo ScanLivre em carro.', 'carros': B}))
    I.sort(key=lambda x: (x[1].lower(), x[2].lower())); open(saida + '/carros.json', 'w').write(d(I)); print(dict(tot))
