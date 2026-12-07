# Arma las versiones en inglés de los demos: python3 fuente/en/armar-en.py
# Usa las mismas plantillas de fuente/*.html, cambia los textos con fuente/en/textos.py
# y escribe <carpeta>/en.html (mismas fotos, mismas animaciones, mismo diseño).
import json, re, os, sys, glob
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/'
sys.path.insert(0, R + 'fuente/en')
from textos import T

dim = {f.replace('\\', '/').replace(R, ''): Image.open(f).size for f in glob.glob(R + '*/img/*.webp')}
LET = 'A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9'

_rx = {}
def sub_dict(s, d):
    # una sola pasada: lo ya traducido no se vuelve a traducir
    k = id(d)
    if k not in _rx or _rx[k][0] is not d:
        claves = sorted(d, key=len, reverse=True)
        _rx[k] = (d, re.compile('(?<![' + LET + '])(?:' + '|'.join(re.escape(c) for c in claves) + ')(?![' + LET + '])'))
    return _rx[k][1].sub(lambda m: d[m.group(0)], s)

def traduce_html(body, d):
    partes = re.split(r'(<[^>]+>)', body)
    for i, p in enumerate(partes):
        if p.startswith('<'):
            partes[i] = re.sub(r'((?:alt|placeholder|aria-label|title|content|data-t|data-v|data-d|data-lu)=")([^"]*)(")',
                               lambda m: m.group(1) + sub_dict(m.group(2), d) + m.group(3), p)
        else:
            imgs = []
            def guarda(m):
                x = m.group(1).split('|')
                if len(x) > 1: x[1] = sub_dict(x[1], d)
                imgs.append('{{img:' + '|'.join(x) + '}}'); return '\x00%d\x00' % (len(imgs) - 1)
            p = re.sub(r'\{\{img:(.+?)\}\}', guarda, p)
            p = sub_dict(p, d)
            partes[i] = re.sub(r'\x00(\d+)\x00', lambda m: imgs[int(m.group(1))], p)
    return ''.join(partes)

def traduce_js(js, d):
    # dentro de un texto entre comillas simples, el apóstrofo del inglés se cambia por el tipográfico
    dq = {k: v.replace("'", "\u2019") for k, v in d.items()}
    def lit(m):
        t = m.group(0)
        return sub_dict(t, dq) if t[0] == "'" else sub_dict(t, d)
    return re.sub(r"'(?:[^'\\\n]|\\.)*'|\"(?:[^\"\\\n]|\\.)*\"|`[^`]*`", lit, js)

for carpeta, t in T.items():
    s = open(R + 'fuente/' + carpeta + '.html', encoding='utf8').read()
    for a, b in t.get('crudo', []):
        assert a in s, (carpeta, a)
        s = s.replace(a, b)
    meta = json.loads(re.search(r'<!--meta(.*?)-->', s, re.S).group(1)); s = re.sub(r'<!--meta.*?-->\s*', '', s, flags=re.S)
    meta.update(t['meta'])
    d = t['textos']
    css, resto = s.split('<!--cuerpo-->'); cuerpo, js = resto.split('<!--js-->')
    cuerpo = traduce_html(cuerpo, d)
    js = traduce_js(js, d)
    def im(nom, alt='', sizes='100vw', attrs='loading="lazy"'):
        k = carpeta + '/img/' + nom + '.webp'
        if k not in dim: raise SystemExit('falta ' + k)
        w, h = dim[k]; wm = dim[carpeta + '/img/' + nom + '-m.webp'][0]
        return f'<img src="img/{nom}.webp" srcset="img/{nom}-m.webp {wm}w, img/{nom}.webp {w}w" sizes="{sizes}" width="{w}" height="{h}" alt="{alt}" decoding="async" {attrs}>'
    cuerpo = re.sub(r'\{\{img:(.+?)\}\}', lambda m: im(*m.group(1).split('|')), cuerpo)
    libs = '\n'.join(f'<script src="../lib/{x}"></script>' for x in ['gsap.min.js', 'ScrollTrigger.min.js', 'SplitText.min.js', *meta.get('libs', []), 'lenis.min.js', 'base.js'])
    pie = (f'<div class="vm"><span>{meta.get("pie_en", "Demo website: the business, prices and details are fictional.")}</span>'
           '<span><a href="creditos.html">Photo credits</a> &nbsp; <a href="../en.html">See all demos</a> &nbsp; '
           '<a href="https://vmprojects.site/en" target="_blank" rel="noopener">Design: V&amp;M Projects</a> &nbsp; <a href="./">Español</a></span></div>')
    out = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{meta["titulo"]}</title><meta name="description" content="{meta["desc"]}"><meta name="robots" content="noindex"><meta name="theme-color" content="{meta["color"]}">
<meta property="og:title" content="{meta["titulo"]}"><meta property="og:description" content="{meta["desc"]}"><meta property="og:type" content="website">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='{(meta.get("icono") or meta["color"]).replace("#", "%23")}'/%3E%3C/svg%3E">
<script>document.documentElement.classList.add('js');setTimeout(function(){{if(!window.VM||!VM.ok)document.documentElement.classList.remove('js')}},4000)</script>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?{meta["fuentes"]}&display=swap">
<link rel="stylesheet" href="../lib/base.css">
{css.strip()}
</head><body><a class="skip" href="#contenido">Skip to content</a>
{cuerpo.replace("{{vm}}", pie).strip()}
{libs}
{js.strip()}
</body></html>'''
    open(R + carpeta + '/en.html', 'w', encoding='utf8').write(out)
    print(carpeta, f'{len(out) / 1024:.0f}KB')

# ---------- galería en inglés: en.html en la raíz, solo con los demos que tienen versión en inglés ----------
s = open(R + 'fuente/index.html', encoding='utf8').read()
meta = json.loads(re.search(r'<!--meta(.*?)-->', s, re.S).group(1)); s = re.sub(r'<!--meta.*?-->\s*', '', s, flags=re.S)
css, resto = s.split('<!--cuerpo-->'); cuerpo, js = resto.split('<!--js-->')
NOMBRES = {'tienda': 'Online store', 'abogados': 'Law firm', 'restaurante': 'Restaurant', 'airbnb': 'Vacation rental', 'barberia': 'Barbershop',
           'viajes': 'Travel agency', 'clinica': 'Medical clinic', 'construccion': 'Construction', 'boutique': 'Boutique', 'taller': 'Auto repair'}
def tarjeta(m):
    c = m.group(1)
    if c not in T: return ''
    a = m.group(0).replace(f'href="{c}/index.html"', f'href="{c}/en.html"')
    a = re.sub(r'<h2>.*?</h2>', f'<h2>{NOMBRES[c]}</h2>', a)
    a = a.replace('{{img:tienda/portada|', '{{img:tienda/portada-en|')
    return a.replace('Clínica Serena', 'Serena Clinic')
cuerpo = re.sub(r'<a href="([a-z]+)/index\.html">.*?</a>\n?', tarjeta, cuerpo)
cuerpo = cuerpo.replace('<h1>Trece negocios,<br>trece sitios distintos</h1><p>Elija un demo y recórralo como lo haría un cliente.</p>',
                        '<h1>Ten businesses,<br>ten different websites</h1><p>Pick a demo and explore it the way a customer would.</p>')
cuerpo = re.sub(r'<footer>.*?</footer>', '<footer><span>Fictional businesses, built as demos. <a href="index.html">Ver en español</a></span><a href="https://vmprojects.site/en" target="_blank" rel="noopener">V&amp;M Projects. Bring your business goals to the web</a></footer>', cuerpo, flags=re.S)
cuerpo = cuerpo.replace('aria-label="Demos"', 'aria-label="Demos"')
def im2(nom, alt='', sizes='100vw', attrs='loading="lazy"'):
    c, b = nom.split('/'); k = f'{c}/img/{b}.webp'; w, h = dim[k]; wm = dim[f'{c}/img/{b}-m.webp'][0]
    return f'<img src="{c}/img/{b}.webp" srcset="{c}/img/{b}-m.webp {wm}w, {c}/img/{b}.webp {w}w" sizes="{sizes}" width="{w}" height="{h}" alt="{alt}" decoding="async" {attrs}>'
cuerpo = re.sub(r'\{\{img:(.+?)\}\}', lambda m: im2(*m.group(1).split('|')), cuerpo)
libs = '\n'.join(f'<script src="lib/{x}"></script>' for x in ['gsap.min.js', 'ScrollTrigger.min.js', 'SplitText.min.js', 'lenis.min.js', 'base.js'])
t = 'Website demos, V&amp;M Projects'; d = 'Ten website demos built by V&amp;M Projects for different businesses.'
out = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{t}</title><meta name="description" content="{d}"><meta name="robots" content="noindex"><meta name="theme-color" content="{meta["color"]}">
<meta property="og:title" content="{t}"><meta property="og:description" content="{d}"><meta property="og:type" content="website">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%233b6cff'/%3E%3C/svg%3E">
<script>document.documentElement.classList.add('js');setTimeout(function(){{if(!window.VM||!VM.ok)document.documentElement.classList.remove('js')}},4000)</script>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?{meta["fuentes"]}&display=swap">
<link rel="stylesheet" href="lib/base.css">
{css.strip()}
</head><body><a class="skip" href="#contenido">Skip to content</a>
{cuerpo.strip()}
{libs}
{js.strip()}
</body></html>'''
open(R + 'en.html', 'w', encoding='utf8').write(out)
print('galería en.html', f'{len(out) / 1024:.0f}KB')
