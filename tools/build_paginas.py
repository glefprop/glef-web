#!/usr/bin/env python3
"""Páginas propias para Google, generadas desde index.html:
  - mercado/                 noticias del mercado (última edición + archivo)
  - mercado/<AAAA-MM-DD>/    cada edición semanal, con sus notas
  - mercado/ediciones/*.json archivo de ediciones (no borrar: es el historial)
  - calculadora-alquiler/    calculadora de aumentos de alquiler
Se ejecuta sola desde build_fichas.py.
"""
import json, os, re, html, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://glefpropiedades.pages.dev"
WA = "5493513083830"
MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"]

def esc(s): return html.escape(str(s or ""), quote=True)

def leer_index():
    return open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()

def js_const(s, nombre):
    """Devuelve el valor JSON de `const NOMBRE = ...;` en index.html."""
    m = re.search(r"const %s = " % nombre, s)
    if not m: return None
    i = m.end()
    if s[i] == '"':
        j = s.index('";', i); return json.loads(s[i:j+1])
    abre = s[i]; cierra = "]" if abre == "[" else "}"
    prof = 0; enstr = False; k = i
    while k < len(s):
        c = s[k]
        if enstr:
            if c == "\\": k += 1
            elif c == '"': enstr = False
        elif c == '"': enstr = True
        elif c == abre: prof += 1
        elif c == cierra:
            prof -= 1
            if prof == 0: return json.loads(s[i:k+1])
        k += 1

def fecha_slug(txt):
    m = re.match(r"(\d{1,2}) de (\w+) de (\d{4})", txt.strip(), re.I)
    d, mes, y = int(m.group(1)), MESES.index(m.group(2).lower()) + 1, int(m.group(3))
    return f"{y:04d}-{mes:02d}-{d:02d}"

def fecha_txt(slug):
    y, m, d = map(int, slug.split("-")); return f"{d} de {MESES[m-1]} de {y}"

def wa(txt):
    from urllib.parse import quote
    return f"https://wa.me/{WA}?text={quote(txt)}"

# ------------------------------------------------------------- plantilla
def css_sitio(s):
    a = s.index("<style>") + 7; b = s.index("</style>")
    return s[a:b]

EXTRA_CSS = """
.pag-hero{background:var(--noche);color:#fff;padding-block:56px 64px}
.pag-hero .eyebrow{color:var(--ambar)}
.pag-hero h1{font-size:clamp(2.1rem,4.6vw,3.4rem);margin-top:10px;max-width:22ch}
.pag-hero p{max-width:44rem;color:rgba(255,255,255,.8);font-size:1.12rem;margin:18px 0 0}
.migas{font-size:.9rem;color:rgba(255,255,255,.65);margin-bottom:18px}
.migas a{color:rgba(255,255,255,.85);text-decoration:none}.migas a:hover{text-decoration:underline}
.pag section{padding-block:56px}
.notas{display:grid;gap:22px;max-width:820px}
.nota-l{background:#fff;border:1px solid var(--line);border-radius:var(--r-md);padding:26px 28px}
.nota-l .cat{font:600 .9rem var(--body);color:var(--brand)}
.nota-l .dato{font:700 2.4rem/1 var(--display);letter-spacing:-.03em;margin:10px 0 12px;font-variant-numeric:tabular-nums}
.nota-l h2{font-size:clamp(1.3rem,2.4vw,1.6rem);margin-bottom:10px}
.nota-l p{margin:0;color:#2B3650;max-width:68ch}
.nota-l .src{margin-top:14px;padding-top:12px;border-top:1px solid var(--line);font-size:.88rem;color:var(--muted)}
.nota-l .src a{color:var(--brand)}
.archivo{list-style:none;margin:0;padding:0;display:grid;gap:10px;max-width:820px}
.archivo a{display:block;padding:16px 20px;border:1.5px solid var(--line);border-radius:var(--r-md);text-decoration:none;background:#fff}
.archivo a:hover{border-color:var(--brand)}
.archivo b{display:block;font:600 1.08rem var(--display)}
.archivo small{color:var(--muted);font-size:.92rem}
.cta-box{max-width:820px;margin-top:36px;background:var(--cielo);border-radius:var(--r-lg);padding:26px 28px;display:flex;gap:18px;justify-content:space-between;align-items:center;flex-wrap:wrap}
.cta-box p{margin:0;max-width:34rem}
.cta-box b{display:block;font:600 1.2rem var(--display);margin-bottom:4px}
.faq{max-width:820px;display:grid;gap:10px}
.faq details{border:1.5px solid var(--line);border-radius:var(--r-md);background:#fff;padding:4px 20px}
.faq summary{cursor:pointer;font:600 1.08rem var(--display);padding:14px 0}
.faq p{margin:0 0 16px;color:#2B3650;max-width:68ch}
.pag-hero .eyebrow{color:var(--azul-claro);font-weight:700;font-size:.85rem;letter-spacing:.08em;text-transform:uppercase}
.pag-hero h1 em{color:var(--azul-claro)}
.nota-l .dato{color:var(--azul);font-weight:600}
@media(max-width:960px){.pag .top nav.links{display:none}.pag .top .cta{display:inline-flex}}
"""

def pagina(s, titulo, desc, canon, cuerpo, ld=None, scripts=""):
    ld_tag = ('<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False).replace("</", "<\\/") + "</script>") if ld else ""
    m = re.search(r'<link rel="preconnect" href="https://fonts.googleapis.com">.*?display=swap">', s, re.S)
    fuentes = m.group(0) if m else ""
    return f"""<!doctype html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{esc(titulo)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{canon}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:type" content="website">
<meta property="og:locale" content="es_AR">
<meta property="og:site_name" content="GLEF Desarrollos y Propiedades">
<meta property="og:title" content="{esc(titulo)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{canon}">
<meta property="og:image" content="{SITE}/obras/duplex-manantiales-1-portada.jpg">
<link rel="icon" type="image/png" href="/logo-glef-azul.png">
{fuentes}
<style>{css_sitio(s)}{EXTRA_CSS}</style>
{ld_tag}
</head>
<body class="pag">
<header class="top solido"><div class="wrap">
  <a class="brand" href="/"><img class="bl" src="/logo-glef.png" alt="GLEF Desarrollos y Propiedades" width="900" height="263"><img class="az" src="/logo-glef-azul.png" alt="GLEF Desarrollos y Propiedades" width="900" height="263"></a>
  <nav class="links">
    <a href="/#propiedades">Propiedades</a>
    <a href="/#desarrollos">Desarrollos</a>
    <a href="/mercado/">Mercado</a>
    <a href="/calculadora-alquiler/">Calculadora</a>
    <a href="/#vender">Vendé tu propiedad</a>
  </nav>
  <a class="cta" href="/#contacto">Escribinos</a>
</div></header>
<main>
{cuerpo}
</main>
<a class="wa-float" href="{esc(wa('Hola, quiero hacer una consulta'))}" target="_blank" rel="noopener" aria-label="Escribinos por WhatsApp"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.7-1.2.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1.1 2.7.1.2 1.9 2.9 4.6 4 1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg><span>WhatsApp</span></a>
<div class="banda"><div class="k">CONSULTAS POR WHATSAPP</div><a href="https://wa.me/5493513083830" target="_blank" rel="noopener">351 308-3830</a><small>@glef.propiedades · Mat. CPI 8518</small></div>
<footer><div class="wrap"><img src="/logo-glef.png" alt="GLEF Desarrollos y Propiedades" width="900" height="263"><span>Lorenzo Ghione · Martillero Público y Corredor Inmobiliario · CPI N° 8518 · Córdoba, Argentina</span></div></footer>
{scripts}
</body>
</html>
"""

def agencia():
    return {"@type": "RealEstateAgent", "@id": SITE + "/#glef", "name": "GLEF Desarrollos y Propiedades", "url": SITE + "/",
            "logo": SITE + "/logo-glef.png", "telephone": "+54 9 351 308-3830",
            "address": {"@type": "PostalAddress", "addressLocality": "Córdoba", "addressRegion": "Córdoba", "addressCountry": "AR"}}

def migas(items):
    return {"@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(items)]}

CTA = f"""<div class="cta-box"><p><b>¿Querés vender, alquilar o tasar en Córdoba?</b>Te asesoramos con datos reales del mercado y un Martillero matriculado (CPI 8518).</p>
<a class="btn btn-solid" href="{esc(wa('Hola, leí las noticias del mercado y quiero hacer una consulta.'))}" target="_blank" rel="noopener">Consultar por WhatsApp</a></div>"""

# ------------------------------------------------------------- mercado
def notas_html(notas, h="h2"):
    out = []
    for n in notas:
        out.append(f"""<article class="nota-l">
  <div class="cat">{esc(n.get('cat'))}</div>
  <div class="dato">{esc(n.get('dato'))}</div>
  <{h}>{esc(n.get('titulo'))}</{h}>
  <p>{esc(n.get('texto'))}</p>
  <div class="src">Fuente: <a href="{esc(n.get('url'))}" target="_blank" rel="noopener nofollow">{esc(n.get('fuente'))}</a> · {esc(n.get('fecha'))}</div>
</article>""")
    return "\n".join(out)

def guardar_edicion(s):
    fecha = js_const(s, "MERCADO_ACTUALIZADO"); notas = js_const(s, "MERCADO")
    if not fecha or not notas: return
    d = os.path.join(ROOT, "mercado", "ediciones"); os.makedirs(d, exist_ok=True)
    slug = fecha_slug(fecha)
    json.dump({"fecha": slug, "notas": notas}, open(os.path.join(d, slug + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)

def ediciones():
    d = os.path.join(ROOT, "mercado", "ediciones")
    if not os.path.isdir(d): return []
    eds = [json.load(open(os.path.join(d, f), encoding="utf-8")) for f in os.listdir(d) if f.endswith(".json")]
    return sorted(eds, key=lambda e: e["fecha"], reverse=True)

def build_mercado(s):
    guardar_edicion(s)
    eds = ediciones()
    if not eds: return []
    urls = []
    for e in eds:
        slug, ft = e["fecha"], fecha_txt(e["fecha"])
        url = f"{SITE}/mercado/{slug}/"
        titulo = f"Mercado inmobiliario de Córdoba: novedades al {ft}"
        primeras = "; ".join(n["titulo"] for n in e["notas"][:2])
        desc = (f"Resumen semanal del mercado inmobiliario de Córdoba al {ft}: {primeras}.")[:158]
        ld = {"@context": "https://schema.org", "@graph": [agencia(),
              {"@type": "Article", "headline": titulo, "datePublished": slug, "dateModified": slug, "inLanguage": "es-AR",
               "author": {"@id": SITE + "/#glef"}, "publisher": {"@id": SITE + "/#glef"}, "mainEntityOfPage": url,
               "image": SITE + "/obras/duplex-manantiales-1-portada.jpg",
               "about": [n["titulo"] for n in e["notas"]]},
              migas([("Inicio", SITE + "/"), ("Mercado", SITE + "/mercado/"), (ft, url)])]}
        cuerpo = f"""<div class="pag-hero"><div class="wrap">
  <div class="migas"><a href="/">Inicio</a> › <a href="/mercado/">Mercado</a> › {esc(ft)}</div>
  <div class="eyebrow">Mercado inmobiliario · Córdoba y Argentina</div>
  <h1>{esc(titulo)}</h1>
  <p>Las noticias de la semana que mueven el mercado de propiedades en Córdoba: precios, escrituras, alquileres, construcción y créditos hipotecarios, con la fuente de cada dato.</p>
</div></div>
<section><div class="wrap">
<div class="notas">{notas_html(e['notas'])}</div>
{CTA}
<p style="margin-top:28px"><a href="/mercado/" style="color:var(--brand);font-weight:600">Ver todas las ediciones</a> · <a href="/calculadora-alquiler/" style="color:var(--brand);font-weight:600">Calculadora de aumento de alquiler</a></p>
</div></section>"""
        dp = os.path.join(ROOT, "mercado", slug); os.makedirs(dp, exist_ok=True)
        open(os.path.join(dp, "index.html"), "w", encoding="utf-8").write(pagina(s, titulo + " | GLEF", desc, url, cuerpo, ld))
        urls.append(url)
    # portada del mercado
    ult = eds[0]; ft = fecha_txt(ult["fecha"])
    archivo = "".join(f'<li><a href="/mercado/{e["fecha"]}/"><b>Novedades al {esc(fecha_txt(e["fecha"]))}</b><small>{esc("; ".join(n["titulo"] for n in e["notas"][:2]))}</small></a></li>' for e in eds)
    titulo = "Noticias del mercado inmobiliario de Córdoba"
    desc = f"Noticias y datos del mercado inmobiliario de Córdoba actualizados cada semana: precio del m², escrituras, alquileres y créditos hipotecarios. Última edición: {ft}."[:158]
    url = f"{SITE}/mercado/"
    ld = {"@context": "https://schema.org", "@graph": [agencia(),
          {"@type": "CollectionPage", "name": titulo, "url": url, "inLanguage": "es-AR", "dateModified": ult["fecha"]},
          migas([("Inicio", SITE + "/"), ("Mercado", url)])]}
    cuerpo = f"""<div class="pag-hero"><div class="wrap">
  <div class="migas"><a href="/">Inicio</a> › Mercado</div>
  <div class="eyebrow">Actualizado cada semana</div>
  <h1>{titulo}</h1>
  <p>Qué está pasando con los precios, las escrituras, los alquileres y el crédito hipotecario en Córdoba y en el país. Seleccionamos los datos más importantes de cada semana y citamos la fuente.</p>
</div></div>
<section><div class="wrap">
<h2 style="font-size:clamp(1.6rem,3vw,2.2rem);margin-bottom:22px">Esta semana: novedades al {esc(ft)}</h2>
<div class="notas">{notas_html(ult['notas'], 'h3')}</div>
{CTA}
</div></section>
<section style="background:var(--cielo)"><div class="wrap">
<h2 style="font-size:clamp(1.6rem,3vw,2.2rem);margin-bottom:22px">Ediciones anteriores</h2>
<ul class="archivo">{archivo}</ul>
</div></section>"""
    os.makedirs(os.path.join(ROOT, "mercado"), exist_ok=True)
    open(os.path.join(ROOT, "mercado", "index.html"), "w", encoding="utf-8").write(pagina(s, titulo + " | GLEF", desc, url, cuerpo, ld))
    return [url] + urls

# ------------------------------------------------------------- calculadora
FAQ = [
    ("¿Cómo se calcula el aumento de alquiler por IPC?",
     "Cada aumento aplica la inflación acumulada (IPC del INDEC) de los meses del período anterior. Por ejemplo, en un contrato que empezó en enero con ajuste trimestral, el aumento de abril usa el IPC de enero, febrero y marzo. La calculadora multiplica esos índices y te muestra el detalle mes por mes."),
    ("¿Qué índice de ajuste corresponde a mi contrato?",
     "Contratos de vivienda firmados entre el 1/7/2020 y el 17/10/2023: ajuste anual por ICL. Firmados entre el 18/10/2023 y el 28/12/2023: ajuste semestral por índice Casa Propia. Desde el 29/12/2023 (DNU 70/2023), y en contratos comerciales, las partes acuerdan libremente el índice y la frecuencia; lo más habitual hoy es IPC trimestral o cuatrimestral."),
    ("¿Cómo funciona el ajuste por ICL?",
     "Con ICL, el aumento es la variación del índice que publica el BCRA entre el inicio del período y la fecha del ajuste. En los contratos de la ley 27.551 el ajuste es anual."),
    ("¿Cómo funciona el ajuste por Casa Propia?",
     "Con Casa Propia, el aumento es el producto de los coeficientes mensuales del período, incluido el mes del ajuste. En los contratos de la ley 27.737 el ajuste es semestral."),
    ("¿Y si mi contrato tiene un porcentaje fijo?",
     "Elegí «Porcentaje fijo» e ingresá el porcentaje pactado: la calculadora lo aplica en cada ajuste."),
    ("¿El resultado es oficial?",
     "Es una estimación con los índices publicados (IPC del INDEC, ICL del BCRA y coeficiente Casa Propia). Para un cálculo exacto se toma lo que dice tu contrato. Si querés, revisamos tu caso o administramos tu alquiler."),
]

def build_calculadora(s):
    src = open(os.path.join(ROOT, "tools", "calculadora_src.html"), encoding="utf-8").read()
    a = src.index('<section id="calculadora">'); b = src.index("</section>", a) + len("</section>")
    sec = src[a:b]
    calc_css = re.search(r'<style id="calc-css">(.*?)</style>', src, re.S).group(1)
    sec = re.sub(r'\s*<a href="calculadora-alquiler/"[^>]*>.*?</a>', "", sec, count=1, flags=re.S)
    sec = re.sub(r'<div class="sec-head">\s*<div>.*?</div>\s*<p class="merc-act">.*?</p>\s*</div>', "", sec, count=1, flags=re.S)
    def bloque_js(nombre):
        m = re.search(r"const %s = .*?;\n" % nombre, s, re.S); return m.group(0)
    calc_js = re.search(r'<script id="calc-js">(.*?)</script>', src, re.S).group(1)
    cfg = re.search(r"const CONFIG = \{.*?\};", s, re.S).group(0)
    helpers = "\n".join(re.search(r"const %s = .*?;\n" % n, s).group(0) for n in ("esc", "waLink", "waAdmin"))
    scripts = "<style>" + calc_css + "</style>\n<script>\n" + cfg + "\n" + bloque_js("IPC") + bloque_js("ICL") + bloque_js("CASA") + helpers + calc_js + "\n</script>"
    faq_html = "".join(f"<details><summary>{esc(q)}</summary><p>{esc(r)}</p></details>" for q, r in FAQ)
    url = f"{SITE}/calculadora-alquiler/"
    titulo = "Calculadora de aumento de alquiler: IPC, ICL y Casa Propia"
    desc = "Calculá cuánto aumenta tu alquiler con IPC, ICL, Casa Propia o porcentaje fijo. Gratis, con índices actualizados y el detalle de cada ajuste. Córdoba y todo el país."
    ld = {"@context": "https://schema.org", "@graph": [agencia(),
          {"@type": "WebApplication", "name": "Calculadora de aumento de alquiler", "url": url, "applicationCategory": "FinanceApplication",
           "operatingSystem": "Web", "inLanguage": "es-AR", "offers": {"@type": "Offer", "price": "0", "priceCurrency": "ARS"},
           "provider": {"@id": SITE + "/#glef"}},
          {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": r}} for q, r in FAQ]},
          migas([("Inicio", SITE + "/"), ("Calculadora de alquiler", url)])]}
    cuerpo = f"""<div class="pag-hero"><div class="wrap">
  <div class="migas"><a href="/">Inicio</a> › Calculadora de alquiler</div>
  <div class="eyebrow">Herramienta gratuita</div>
  <h1>Calculadora de aumento de alquiler</h1>
  <p>Ingresá el monto inicial, el mes en que empezó el contrato y el índice de ajuste. Te mostramos cuánto pagás hoy, cuánto vas a pagar desde el próximo aumento y el cálculo de cada período con IPC, ICL, Casa Propia o porcentaje fijo.</p>
</div></div>
{sec}
<section style="background:var(--cielo)"><div class="wrap">
<h2 style="font-size:clamp(1.6rem,3vw,2.2rem);margin-bottom:22px">Preguntas frecuentes sobre los aumentos de alquiler</h2>
<div class="faq">{faq_html}</div>
<div class="cta-box" style="background:#fff"><p><b>¿Tenés una propiedad para alquilar en Córdoba?</b>La publicamos, buscamos inquilino, hacemos el contrato y administramos los cobros y los aumentos por vos.</p>
<a class="btn btn-solid" href="{esc(wa('Hola, quiero consultar por la administración de mi alquiler.'))}" target="_blank" rel="noopener">Consultar por WhatsApp</a></div>
<p style="margin-top:24px"><a href="/mercado/" style="color:var(--brand);font-weight:600">Noticias del mercado inmobiliario de Córdoba</a></p>
</div></section>"""
    dp = os.path.join(ROOT, "calculadora-alquiler"); os.makedirs(dp, exist_ok=True)
    open(os.path.join(dp, "index.html"), "w", encoding="utf-8").write(pagina(s, titulo + " | GLEF", desc, url, cuerpo, ld, scripts))
    return [url]

def build_todo():
    s = leer_index()
    return build_mercado(s) + build_calculadora(s)

if __name__ == "__main__":
    print(build_todo())
