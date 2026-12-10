# Pasa el PDF "Directorio gastronómico La Costa (relevamiento multifuente)" a JSON para
# prisma/importar-directorio.js. Lee la tabla de cada localidad (nombre, estado, rubro,
# dirección, teléfono, WhatsApp, horario y los links de cada ficha).
#   pip install pdfplumber
#   python prisma/directorio/leer_pdf.py Directorio.pdf prisma/directorio/directorio-AAAA-MM-DD.json 2026-11-28
import json
import re
import sys

import pdfplumber

# Título de cada grupo del PDF → clave de la categoría. "Otros" son alfajores y regionales.
SECCIONES = {
    'Restaurantes': 'restaurantes', 'Cafeterías': 'cafeterias', 'Parrillas': 'parrillas',
    'Pizzerías': 'pizzerias', 'Bares y cervecerías': 'bares', 'Heladerías': 'heladerias',
    'Panaderías': 'panaderias', 'Pescados y mariscos': 'mariscos', 'Otros gastronómicos': 'otros',
}
COLUMNAS = ['Rubro', 'Dirección', 'Teléfono', 'WhatsApp', 'Horario', 'Mapas']


def leer(ruta):
    pdf = pdfplumber.open(ruta)
    fichas, localidad, seccion, actual = [], None, None, None

    def cerrar():
        nonlocal actual
        if actual:
            fichas.append(actual)
        actual = None

    for numero, pagina in enumerate(pdf.pages, start=1):
        palabras = pagina.extract_words(extra_attrs=['fontname', 'size'])
        titulo = [p for p in palabras if p['size'] > 15]
        if titulo:
            texto = ' '.join(p['text'] for p in titulo)
            if texto.startswith('Fuentes'):
                break
            cerrar()
            localidad = texto
        encabezado = [p for p in palabras if p['text'] == 'Comercio' and 'Bold' in p['fontname']]
        if not encabezado or not localidad:
            continue
        arriba = encabezado[0]['top']
        x = {p['text']: p['x0'] for p in palabras if abs(p['top'] - arriba) < 2}
        bordes = [x[c] for c in COLUMNAS]
        columna = lambda x0: sum(1 for b in bordes if x0 >= b - 2)
        links = pagina.hyperlinks

        lineas = {}
        for p in palabras:
            if arriba + 5 < p['top'] < 560:
                lineas.setdefault(round(p['top']), []).append(p)
        for top in sorted(lineas):
            linea = sorted(lineas[top], key=lambda p: p['x0'])
            primera = [p for p in linea if columna(p['x0']) == 0]
            texto0 = ' '.join(p['text'] for p in primera)
            negrita = primera and 'Bold' in primera[0]['fontname'] and primera[0]['size'] > 7.5
            resto = [p for p in linea if columna(p['x0']) > 0]
            if negrita and not resto and re.search(r'· \d+$', texto0):
                cerrar()
                seccion = re.sub(r' · \d+$', '', texto0)
                continue
            # Una ficha empieza en la línea del nombre, que es la que tiene el link a Maps.
            maps = any('google.com/maps' in h['uri'] and abs(h['top'] - top) < 6 for h in links)
            if negrita and maps:
                cerrar()
                actual = {'localidad': localidad, 'seccion': seccion, 'celdas': [[] for _ in range(7)],
                          'estado': [], 'links': [], 'pagina': numero}
            if actual is None:
                continue
            for p in linea:
                c = columna(p['x0'])
                if c == 0 and 'Bold' in p['fontname'] and p['size'] < 7.5:
                    actual['estado'].append(p['text'])
                else:
                    actual['celdas'][c].append(p['text'])
            for h in links:
                if abs(h['top'] - top) < 6 and h['uri'] not in actual['links']:
                    actual['links'].append(h['uri'])
    cerrar()

    def dato(s):
        return '' if s in ('NP', '') else s

    salida = []
    for f in fichas:
        c = [' '.join(x).strip() for x in f['celdas']]
        salida.append({
            'localidad': f['localidad'], 'categoria': SECCIONES.get(f['seccion'], f['seccion']),
            'nombre': c[0], 'estado': ' '.join(f['estado']), 'rubro': c[1], 'direccion': dato(c[2]),
            'telefono': dato(c[3]), 'whatsapp': dato(c[4]), 'horario': dato(c[5]), 'fuentes': c[6],
            'links': f['links'], 'pagina': f['pagina'],
        })
    return salida


if __name__ == '__main__':
    fichas = leer(sys.argv[1])
    fecha = sys.argv[3] if len(sys.argv) > 3 else ''
    with open(sys.argv[2], 'w', encoding='utf-8') as archivo:
        archivo.write('{"fecha": %s, "lugares": [\n' % json.dumps(fecha))
        archivo.write(',\n'.join(json.dumps(f, ensure_ascii=False) for f in fichas))
        archivo.write('\n]}\n')
    print(f'{len(fichas)} fichas')
