#!/usr/bin/env python3
"""Genera, a partir de los datos de index.html:
  - p/<id>/index.html   pagina propia de cada propiedad (link para compartir)
  - fichas/<id>.pdf     ficha en PDF de cada propiedad
  - catalogo.pdf        catalogo con todas las propiedades disponibles
Uso: python3 tools/build_fichas.py   (desde la raiz del repo)
"""
import json, os, re, html, base64, io, datetime, shutil, asyncio, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://glefpropiedades.pages.dev"
WA = "5493513083830"
WA_VIS = "351 308-3830"
FONTS = os.path.join(ROOT, "tools", "fonts")
MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"]

# Fotos locales para el PDF cuando la publicacion usa fotos externas
PDF_FOTOS_EXTRA = {
    "duplex-manantiales": ["obras/duplex-manantiales-1-portada.jpg"],
}

def esc(s): return html.escape(str(s or ""), quote=True)

def cargar():
    s = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    a = s.index("const PROPIEDADES = ") + len("const PROPIEDADES = ")
    b = s.index("];", a) + 1
    return json.loads(s[a:b])

def vendido(p): return bool(re.search(r"vendid", p.get("estado", ""), re.I))

def abs_url(u):
    return u if re.match(r"https?://", u) else f"{SITE}/{u}"

def fotos_locales(p):
    loc = [f for f in p.get("fotos", []) if not re.match(r"https?://", f) and os.path.exists(os.path.join(ROOT, f))]
    return loc or [f for f in PDF_FOTOS_EXTRA.get(p["id"], []) if os.path.exists(os.path.join(ROOT, f))]

def wa_link(txt):
    from urllib.parse import quote
    return f"https://wa.me/{WA}?text={quote(txt)}"

def qr_data_uri(url):
    import qrcode, qrcode.image.svg
    img = qrcode.make(url, image_factory=qrcode.image.svg.SvgPathImage, box_size=10, border=1)
    buf = io.BytesIO(); img.save(buf)
    return "data:image/svg+xml;base64," + base64.b64encode(buf.getvalue()).decode()

def img_data_uri(rel):
    path = os.path.join(ROOT, rel)
    ext = "png" if rel.lower().endswith(".png") else "jpeg"
    return f"data:image/{ext};base64," + base64.b64encode(open(path, "rb").read()).decode()

def ficha_url(p): return f"{SITE}/p/{p['id']}/"

def resumen(p):
    d = (p.get("descripcion") or [""])[0]
    return (d[:155] + "…") if len(d) > 158 else d

# ---------------------------------------------------------------- pagina web
WEB_TPL = """<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{titulo} · GLEF Propiedades</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="GLEF Desarrollos y Propiedades">
<meta property="og:title" content="{titulo} · {precio}">
<meta property="og:description" content="{zona}. {desc}">
<meta property="og:url" content="{url}">
{og_image}
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="../../logo-glef-azul.png">
<style>
@font-face{{font-family:"Fraunces";font-style:normal;font-weight:500;font-display:swap;src:url(/fonts/fraunces-latin-500-normal.woff2) format("woff2")}}
@font-face{{font-family:"Fraunces";font-style:italic;font-weight:500;font-display:swap;src:url(/fonts/fraunces-latin-500-italic.woff2) format("woff2")}}
@font-face{{font-family:"Fraunces";font-style:normal;font-weight:600;font-display:swap;src:url(/fonts/fraunces-latin-600-normal.woff2) format("woff2")}}
@font-face{{font-family:"Fraunces";font-style:italic;font-weight:600;font-display:swap;src:url(/fonts/fraunces-latin-600-italic.woff2) format("woff2")}}
@font-face{{font-family:"Hanken Grotesk";font-style:normal;font-weight:400;font-display:swap;src:url(/fonts/hanken-grotesk-latin-400-normal.woff2) format("woff2")}}
@font-face{{font-family:"Hanken Grotesk";font-style:normal;font-weight:500;font-display:swap;src:url(/fonts/hanken-grotesk-latin-500-normal.woff2) format("woff2")}}
@font-face{{font-family:"Hanken Grotesk";font-style:normal;font-weight:600;font-display:swap;src:url(/fonts/hanken-grotesk-latin-600-normal.woff2) format("woff2")}}
@font-face{{font-family:"Hanken Grotesk";font-style:normal;font-weight:700;font-display:swap;src:url(/fonts/hanken-grotesk-latin-700-normal.woff2) format("woff2")}}
:root{{--bg:#FFFFFF;--surface:#FFFFFF;--ink:#12203A;--muted:#5A6780;--line:#E1E7F0;--blue:#024AAB;--chip:#EEF3FA;--wa:#1FA855;
--display:"Fraunces",Georgia,serif;--serif:"Fraunces",Georgia,serif;--body:"Hanken Grotesk",system-ui,-apple-system,"Segoe UI",sans-serif;--mono:"Hanken Grotesk",system-ui,sans-serif}}
*{{box-sizing:border-box}}
body{{margin:0;background:var(--bg);color:var(--ink);font:17px/1.55 var(--body)}}
img{{max-width:100%}}
.wrap{{max-width:1080px;margin:0 auto;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}}
header{{background:#fff;color:var(--ink);box-shadow:0 1px 0 var(--line);position:sticky;top:0;z-index:5}}
header .wrap{{display:flex;justify-content:space-between;align-items:center;gap:12px;padding-block:14px}}
header img{{height:40px;width:auto;display:block}}
header a.volver{{color:var(--blue);text-decoration:none;font-weight:600;font-size:.95rem;opacity:.9}}
main .wrap{{display:grid;grid-template-columns:1.15fr 1fr;gap:32px;padding-block:28px 56px}}
.gal-main{{aspect-ratio:4/3;background:var(--chip);border-radius:16px;overflow:hidden}}
.gal-main img{{width:100%;height:100%;object-fit:cover;display:block}}
.thumbs{{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-top:8px}}
.thumbs button{{aspect-ratio:4/3;padding:0;border:2px solid transparent;border-radius:8px;overflow:hidden;background:var(--chip);cursor:pointer}}
.thumbs button[aria-pressed="true"]{{border-color:var(--blue)}}
.thumbs img{{width:100%;height:100%;object-fit:cover;display:block}}
.ph{{display:grid;place-items:center;height:100%;color:var(--muted);font:500 .8rem var(--mono);letter-spacing:.1em;text-transform:uppercase}}
.info{{display:flex;flex-direction:column;gap:14px;min-width:0}}
.eyebrow{{font:700 .78rem var(--body);letter-spacing:.08em;text-transform:uppercase;color:var(--blue)}}
h1{{font-family:var(--display);font-weight:600;letter-spacing:-.015em;font-size:clamp(1.9rem,4vw,2.7rem);line-height:1.1;margin:0;text-wrap:balance}}
.zona{{color:var(--muted);margin-top:-6px}}
.precio{{font-family:var(--serif);font-weight:600;font-size:2.1rem;line-height:1.1;color:var(--blue)}}
.precio small{{display:block;font:400 .92rem var(--body);color:var(--muted)}}
.chips{{display:flex;flex-wrap:wrap;gap:8px;list-style:none;margin:0;padding:0}}
.chips li{{background:var(--chip);border-radius:999px;padding:6px 12px;font-size:.92rem;font-weight:600}}
.info p{{margin:0}}
.unid{{overflow-x:auto;border:1px solid var(--line);border-radius:6px}}
.unid table{{width:100%;border-collapse:collapse;font-size:.92rem}}
.unid th{{background:var(--chip);text-align:left;font:700 .75rem var(--body);text-transform:uppercase;color:var(--muted);padding:8px 10px}}
.unid td{{padding:8px 10px;border-top:1px solid var(--line)}}
.unid .num{{text-align:right;white-space:nowrap}}
.extras{{margin:0;padding-left:20px;color:var(--muted)}}
.nota{{background:var(--chip);border-left:4px solid var(--blue);padding:12px 16px;border-radius:0 12px 12px 0;color:var(--blue);font-weight:600}}
.videos{{display:grid;gap:10px}}
.vid{{position:relative;aspect-ratio:16/9;border-radius:14px;overflow:hidden;background:#000}}
.vid iframe,.vid video{{position:absolute;inset:0;width:100%;height:100%;border:0;object-fit:contain}}
.ctas{{display:flex;flex-wrap:wrap;gap:10px;margin-top:6px}}
.btn{{display:inline-flex;align-items:center;justify-content:center;gap:8px;border-radius:999px;padding:13px 22px;min-height:48px;font:600 .98rem var(--body);text-decoration:none;cursor:pointer;border:0}}
.btn-wa{{background:var(--wa);color:#fff}}
.btn-line{{background:transparent;color:var(--blue);border:1.5px solid var(--blue)}}
.msg{{font-size:.9rem;color:var(--muted);min-height:1.3em}}
.estado{{display:inline-block;font:700 .74rem var(--body);letter-spacing:.06em;text-transform:uppercase;padding:6px 12px;border-radius:999px;background:var(--blue);color:#fff;align-self:flex-start}}
.estado.vend{{background:#B23A2E}}
.banda{{background:#024AAB;color:#fff;text-align:center;padding:40px 16px}}
.banda .k{{font-size:.82rem;font-weight:700;letter-spacing:.22em}}
.banda a{{display:block;color:#fff;font-family:var(--serif);font-weight:600;font-size:clamp(2rem,5vw,3rem);text-decoration:none;margin:6px 0}}
.banda small{{opacity:.8}}
footer{{background:#0A1F44;color:rgba(255,255,255,.75);font-size:.9rem}}
footer .wrap{{display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;padding-block:22px}}
:focus-visible{{outline:2px solid var(--blue);outline-offset:3px}}
@media (max-width:820px){{main .wrap{{grid-template-columns:1fr;gap:20px;padding-block:16px 40px}}}}
</style>
</head>
<body>
<header><div class="wrap"><a href="../../"><img src="../../logo-glef-azul.png" alt="GLEF Desarrollos y Propiedades" width="900" height="263"></a><a class="volver" href="../../#propiedades">Ver todas las propiedades</a></div></header>
<main><div class="wrap">
  <div class="gal">
    <div class="gal-main" id="main">{main_img}</div>
    {thumbs}
  </div>
  <div class="info">
    <span class="estado{vend_cls}">{operacion} · {estado}</span>
    <h1>{titulo}</h1>
    <div class="zona">{zona}</div>
    {precio_html}
    <ul class="chips">{chips}</ul>
    {desc_html}
    {unid_html}
    {extras_html}
    {nota_html}
    {videos_html}
    <div class="ctas">
      <a class="btn btn-wa" href="{wa}" target="_blank" rel="noopener">Consultar por WhatsApp</a>
      <a class="btn btn-line" href="../../fichas/{id}.pdf" download>Descargar ficha PDF</a>
      <button type="button" class="btn btn-line" id="share">Compartir</button>
    </div>
    <p class="msg" id="msg" role="status"></p>
  </div>
</div></main>
<div class="banda"><div class="k">CONSULTAS POR WHATSAPP</div><a href="{wa}" target="_blank" rel="noopener">351 308-3830</a><small>@glef.propiedades · Mat. CPI 8518</small></div>
<footer><div class="wrap"><span>GLEF Desarrollos y Propiedades · Córdoba, Argentina</span><span>WhatsApp {wa_vis} · Mat. CPI N° 8518</span></div></footer>
<script>
const fotos = {fotos_json};
document.querySelectorAll(".thumbs button").forEach(b => b.addEventListener("click", () => {{
  document.getElementById("main").innerHTML = '<img src="' + fotos[+b.dataset.i] + '" alt="{titulo_js}, foto ' + (+b.dataset.i + 1) + '">';
  document.querySelectorAll(".thumbs button").forEach(x => x.setAttribute("aria-pressed", x === b));
}}));
document.getElementById("share").addEventListener("click", async () => {{
  const url = "{url}", msg = document.getElementById("msg");
  try {{ if (navigator.share) {{ await navigator.share({{ title: "{titulo_js}", text: "{titulo_js} · {precio_js}", url }}); return; }} }} catch (e) {{ return; }}
  try {{ await navigator.clipboard.writeText(url); msg.textContent = "Link copiado: " + url; }}
  catch (e) {{ msg.textContent = url; }}
}});
</script>
</body>
</html>
"""

def video_html(u):
    yt = re.search(r"(?:youtube\.com/(?:watch\?v=|shorts/|embed/)|youtu\.be/)([\w-]{6,})", u)
    if yt:
        return f'<div class="vid"><iframe src="https://www.youtube-nocookie.com/embed/{esc(yt.group(1))}" title="Video de la propiedad" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>'
    if re.search(r"/api/public/media/|\.(mp4|mov|webm)(\?|$)", u, re.I):
        return f'<div class="vid"><video src="{esc(u)}" controls playsinline preload="metadata"></video></div>'
    red = "Instagram" if "instagram" in u.lower() else "TikTok" if "tiktok" in u.lower() else "el video"
    return f'<a class="btn btn-line" href="{esc(u)}" target="_blank" rel="noopener">Ver video en {red}</a>'

def web_page(p):
    fotos = p.get("fotos") or []
    def src(f): return f if re.match(r"https?://", f) else "../../" + f
    srcs = [src(f) for f in fotos]
    main = (f'<img src="{esc(srcs[0])}" alt="{esc(p["titulo"])}" referrerpolicy="no-referrer">' if srcs
            else '<div class="ph">Fotos a consultar</div>')
    thumbs = ""
    if len(srcs) > 1:
        thumbs = '<div class="thumbs">' + "".join(
            f'<button type="button" data-i="{i}" aria-label="Foto {i+1}" aria-pressed="{str(i==0).lower()}"><img src="{esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>'
            for i, u in enumerate(srcs)) + "</div>"
    precio = p.get("precio") or ("" if vendido(p) else "Consultar")
    precio_html = f'<div class="precio">{esc(precio)}<small>{esc(p.get("precioNota"))}</small></div>' if precio else (f'<div class="zona">{esc(p.get("precioNota"))}</div>' if p.get("precioNota") else "")
    unid = p.get("unidades") or []
    unid_html = ""
    if unid:
        unid_html = '<div class="unid"><table><thead><tr><th>Unidad</th><th class="num">Superficie</th><th class="num">Precio</th></tr></thead><tbody>' + "".join(
            f'<tr><td>{esc(a)}</td><td class="num">{esc(b or "–")}</td><td class="num">{esc(c or "Consultar")}</td></tr>' for a, b, c in unid) + "</tbody></table></div>"
    og = ""
    if fotos:
        og = f'<meta property="og:image" content="{esc(abs_url(fotos[0]))}">'
    return WEB_TPL.format(
        titulo=esc(p["titulo"]), titulo_js=esc(p["titulo"]).replace('"', "&quot;"),
        precio=esc(precio or "Vendido"), precio_js=esc(precio or "Vendido"),
        desc=esc(resumen(p)), zona=esc(p.get("zona")), url=ficha_url(p), og_image=og,
        main_img=main, thumbs=thumbs, vend_cls=" vend" if vendido(p) else "",
        operacion=esc(p.get("operacion")), estado=esc(p.get("estado")),
        precio_html=precio_html, chips="".join(f"<li>{esc(c)}</li>" for c in p.get("specs") or []),
        desc_html="".join(f"<p>{esc(t)}</p>" for t in p.get("descripcion") or []),
        unid_html=unid_html,
        extras_html=('<ul class="extras">' + "".join(f"<li>{esc(e)}</li>" for e in p.get("extras") or []) + "</ul>") if p.get("extras") else "",
        nota_html=f'<div class="nota">★ {esc(p["nota"])}</div>' if p.get("nota") else "",
        wa=esc(wa_link("Hola, quiero consultar por: " + p["titulo"] + " " + ficha_url(p))), wa_vis=WA_VIS,
        videos_html=('<div class="videos">' + "".join(video_html(v) for v in p.get("videos") or []) + "</div>") if p.get("videos") else "",
        id=esc(p["id"]), fotos_json=json.dumps(srcs, ensure_ascii=False))


# ---------------------------------------------------------------- SEO (Google)
INSTAGRAM = "https://www.instagram.com/glef.propiedades/"

def agencia_ld():
    return {"@type": "RealEstateAgent", "@id": SITE + "/#glef", "name": "GLEF Desarrollos y Propiedades",
            "url": SITE + "/", "logo": SITE + "/logo-glef.png", "image": SITE + "/logo-glef.png",
            "telephone": "+54 9 351 308-3830", "priceRange": "$$",
            "address": {"@type": "PostalAddress", "addressLocality": "Córdoba", "addressRegion": "Córdoba", "addressCountry": "AR"},
            "areaServed": [{"@type": "City", "name": "Córdoba"}, {"@type": "AdministrativeArea", "name": "Provincia de Córdoba"}],
            "founder": {"@type": "Person", "name": "Lorenzo Ghione", "jobTitle": "Martillero Público y Corredor Inmobiliario (CPI 8518)"},
            "sameAs": [INSTAGRAM]}

def precio_num(p):
    t = p.get("precio") or ""
    m = re.search(r"(\d[\d.]*)", t.replace(".", ""))
    if not m: return None, None
    return float(m.group(1)), ("USD" if re.search(r"USD|U\$S", t) else "ARS")

def listing_ld(p):
    d = {"@type": "Offer", "name": p["titulo"], "url": ficha_url(p),
         "description": " ".join(p.get("descripcion") or [])[:500],
         "availability": "https://schema.org/SoldOut" if vendido(p) else "https://schema.org/InStock",
         "businessFunction": "http://purl.org/goodrelations/v1#" + ("LeaseOut" if p.get("operacion") == "Alquiler" else "Sell"),
         "seller": {"@id": SITE + "/#glef"},
         "itemOffered": {"@type": "Place", "name": p["titulo"], "address": {"@type": "PostalAddress", "streetAddress": p.get("zona", ""), "addressRegion": "Córdoba", "addressCountry": "AR"}}}
    fotos = [abs_url(f) for f in fotos_locales(p)][:6]
    if fotos: d["image"] = fotos
    val, mon = precio_num(p)
    if val and not vendido(p): d["price"] = val; d["priceCurrency"] = mon
    return d

def meta_desc(p):
    partes = [p["titulo"], p.get("zona", ""), p.get("precio", "") if not vendido(p) else "Vendido", resumen(p)]
    t = ". ".join(x.strip().rstrip(".") for x in partes if x) + "."
    return (t[:157] + "…") if len(t) > 160 else t

def seo_index(props):
    path = os.path.join(ROOT, "index.html")
    s = open(path, encoding="utf-8").read()
    disp = [p for p in props if not vendido(p)]
    graph = {"@context": "https://schema.org", "@graph": [agencia_ld(),
             {"@type": "WebSite", "@id": SITE + "/#web", "url": SITE + "/", "name": "GLEF Desarrollos y Propiedades", "inLanguage": "es-AR", "publisher": {"@id": SITE + "/#glef"}},
             {"@type": "ItemList", "name": "Propiedades disponibles en Córdoba", "itemListElement": [
                 {"@type": "ListItem", "position": i + 1, "url": ficha_url(p), "name": p["titulo"]} for i, p in enumerate(disp)]}]}
    ld = '<script type="application/ld+json">' + json.dumps(graph, ensure_ascii=False).replace("</", "<\\/") + "</script>"
    s = re.sub(r"<!--LD:INICIO-->.*?<!--LD:FIN-->", lambda m: "<!--LD:INICIO-->" + ld + "<!--LD:FIN-->", s, flags=re.S)
    links = "".join(f'<a href="p/{esc(p["id"])}/">{esc(p["titulo"])}</a>' for p in disp)
    vend = "".join(f'<a href="p/{esc(p["id"])}/">{esc(p["titulo"])}</a>' for p in props if vendido(p))
    nav = ('<nav class="seo-list" aria-label="Todas las propiedades"><b>Herramientas y noticias:</b><a href="mercado/">Noticias del mercado inmobiliario de Córdoba</a><a href="calculadora-alquiler/">Calculadora de aumento de alquiler</a><b>Propiedades disponibles:</b>' + links +
           (('<br><b>Vendidas:</b>' + vend) if vend else "") + "</nav>")
    s = re.sub(r"<!--SEO:INICIO-->.*?<!--SEO:FIN-->", lambda m: "<!--SEO:INICIO-->" + nav + "<!--SEO:FIN-->", s, flags=re.S)
    open(path, "w", encoding="utf-8").write(s)

def seo_ficha(html_txt, p):
    ld = {"@context": "https://schema.org", "@graph": [agencia_ld(), listing_ld(p),
          {"@type": "BreadcrumbList", "itemListElement": [
              {"@type": "ListItem", "position": 1, "name": "Propiedades", "item": SITE + "/#propiedades"},
              {"@type": "ListItem", "position": 2, "name": p["titulo"], "item": ficha_url(p)}]}]}
    tag = '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False).replace("</", "<\\/") + "</script>\n"
    html_txt = html_txt.replace('<html lang="es">', '<html lang="es-AR">', 1)
    html_txt = re.sub(r'<meta name="description" content="[^"]*">', lambda m: f'<meta name="description" content="{esc(meta_desc(p))}">', html_txt, count=1)
    return html_txt.replace("</head>", tag + "</head>", 1)

def sitemap(props, extra=()):
    hoy = datetime.date.today().isoformat()
    urls = [(SITE + "/", "1.0")] + [(u, "0.9" if u.endswith(("/mercado/", "/calculadora-alquiler/")) else "0.6") for u in extra] + [(ficha_url(p), "0.5" if vendido(p) else "0.8") for p in props]
    xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(
        f"  <url><loc>{u}</loc><lastmod>{hoy}</lastmod><priority>{pr}</priority></url>\n" for u, pr in urls) + "</urlset>\n"
    open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8").write(xml)
    open(os.path.join(ROOT, "robots.txt"), "w", encoding="utf-8").write(f"User-agent: *\nAllow: /\nDisallow: /panel/\nDisallow: /portal/\nDisallow: /reclamo/\nDisallow: /obra/\nAllow: /api/public/\nDisallow: /api/\n\nSitemap: {SITE}/sitemap.xml\n")

# ---------------------------------------------------------------- PDF
def font_css():
    def ff(name, file, weight="100 900", style="normal"):
        return f'@font-face{{font-family:"{name}";src:url("file://{FONTS}/{file}");font-weight:{weight};font-style:{style}}}'
    return "\n".join([
        ff("Caslon", "LibreCaslonText.ttf"), ff("Caslon", "LibreCaslonText-Italic.ttf", style="italic"),
        ff("CaslonD", "LibreCaslonDisplay-Regular.ttf", "400"), ff("Sans", "SourceSans3.ttf"), ff("Mono", "IBMPlexMono-Medium.ttf", "500")])

PDF_CSS = """
@page{size:A4;margin:0}
*{box-sizing:border-box}
body{margin:0;padding:0 14mm;font:10.5pt/1.45 "Sans",sans-serif;color:#13213A;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.top{position:fixed;top:0;left:0;right:0;height:22mm;background:#024AAB;color:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 14mm}
.top img{height:12mm}
.top span{font:500 7.5pt "Mono";letter-spacing:.14em;text-transform:uppercase;opacity:.9}
.bot{position:fixed;bottom:0;left:0;right:0;height:20mm;background:#024AAB;color:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 14mm;gap:10mm}
.bot .wa small{display:block;font:500 6.8pt "Mono";letter-spacing:.16em;text-transform:uppercase;opacity:.85}
.bot .wa b{font:700 17pt "Caslon"}
.bot .dat{font-size:8pt;text-align:right;opacity:.92;line-height:1.5}
.eyebrow{font:500 7.6pt "Mono";letter-spacing:.14em;text-transform:uppercase;color:#024AAB}
h1{font:400 25pt/1.08 "CaslonD";margin:2mm 0 1mm}
.zona{color:#56637A}
.hero{width:100%;height:80mm;object-fit:cover;border-radius:2mm;display:block;margin-bottom:5mm}
.minis{display:flex;gap:3mm;margin:-2mm 0 5mm}
.minis img{flex:1;height:22mm;object-fit:cover;border-radius:1.5mm;min-width:0}
.sinfoto{height:30mm;border-radius:2mm;background:#E6ECF6;display:flex;align-items:center;justify-content:center;gap:6mm;margin-bottom:5mm;color:#024AAB;font-weight:600}
.row{display:flex;justify-content:space-between;align-items:flex-end;gap:8mm;margin:3mm 0}
.precio{font:700 21pt "Caslon";color:#024AAB;white-space:nowrap}
.precio small{display:block;font:400 9pt "Sans";color:#56637A;white-space:normal;text-align:right}
.estado{display:inline-block;font:500 7pt "Mono";letter-spacing:.12em;text-transform:uppercase;padding:1mm 3mm;border-radius:1mm;background:#024AAB;color:#fff}
.estado.vend{background:#B23A2E}
.chips{display:flex;flex-wrap:wrap;gap:2mm;margin:3mm 0 4mm;padding:0;list-style:none}
.chips li{background:#E6ECF6;border-radius:1mm;padding:1.2mm 2.6mm;font-size:9.5pt}
p{margin:0 0 2.5mm}
table{width:100%;border-collapse:collapse;font-size:9pt;margin:3mm 0 4mm;page-break-inside:auto}
tr{page-break-inside:avoid}
th{background:#E6ECF6;text-align:left;font:500 6.8pt "Mono";text-transform:uppercase;letter-spacing:.06em;color:#56637A;padding:1.8mm 2.4mm}
td{padding:1.8mm 2.4mm;border-bottom:.3mm solid #D6DDE9}
.num{text-align:right;white-space:nowrap}
td.num:last-child{font-weight:700;color:#024AAB}
ul.extras{margin:2mm 0 3mm;padding-left:5mm;color:#56637A}
.nota{background:#E6ECF6;border-left:1.2mm solid #024AAB;padding:2.5mm 4mm;border-radius:1mm;color:#024AAB;font-weight:600;margin:3mm 0}
.qrbox{display:flex;align-items:center;gap:5mm;border:.3mm solid #D6DDE9;border-radius:2mm;padding:3mm 4mm;margin-top:4mm;page-break-inside:avoid}
.qrbox img{width:24mm;height:24mm}
.qrbox b{font:700 11pt "Caslon"}
.qrbox span{display:block;font-size:8.5pt;color:#56637A;word-break:break-all}
table.lay{width:100%;border-collapse:collapse;margin:0}
table.lay>thead td{height:28mm;padding:0;border:0}
table.lay>tfoot td{height:25mm;padding:0;border:0}
table.lay>tbody>tr>td{padding:0;border:0}
table.lay>tbody>tr{page-break-inside:auto}
.page{page-break-after:always}
.page:last-child{page-break-after:auto}
.cover{height:235mm;display:flex;flex-direction:column;justify-content:center;gap:6mm}
.cover h1{font-size:44pt}
.cover h1 i{font-family:"Caslon";font-style:italic;color:#024AAB}
.cover .lead{font-size:13pt;color:#56637A;max-width:140mm}
.idx{margin-top:8mm;columns:2;column-gap:10mm;font-size:10pt}
.idx div{break-inside:avoid;padding:1.6mm 0;border-bottom:.3mm solid #D6DDE9;display:flex;justify-content:space-between;gap:4mm}
.idx b{font-weight:600}
.idx span{color:#024AAB;font-weight:700;white-space:nowrap}
.cat h1{font-size:21pt}
.cat .hero{height:70mm}
.cat table{font-size:8.3pt}
"""

def pdf_block(p, compact=False):
    locs = fotos_locales(p)
    if locs:
        hero = f'<img class="hero" src="{img_data_uri(locs[0])}" alt="">'
        minis = ""
        if len(locs) > 1 and not compact:
            minis = '<div class="minis">' + "".join(f'<img src="{img_data_uri(f)}" alt="">' for f in locs[1:4]) + "</div>"
    else:
        hero = f'<div class="sinfoto"><img src="{qr_data_uri(ficha_url(p))}" style="width:22mm;height:22mm" alt=""><span>Mirá todas las fotos en la web:<br>{esc(ficha_url(p))}</span></div>'
        minis = ""
    precio = p.get("precio") or ("" if vendido(p) else "Consultar")
    unid = p.get("unidades") or []
    tabla = ""
    if unid:
        tabla = '<table><thead><tr><th>Unidad</th><th class="num">Superficie</th><th class="num">Precio</th></tr></thead><tbody>' + "".join(
            f'<tr><td>{esc(a)}</td><td class="num">{esc(b or "–")}</td><td class="num">{esc(c or "Consultar")}</td></tr>' for a, b, c in unid) + "</tbody></table>"
    desc = p.get("descripcion") or []
    if compact: desc = desc[:2]
    return f"""
{hero}{minis}
<span class="estado{' vend' if vendido(p) else ''}">{esc(p.get('operacion'))} · {esc(p.get('estado'))}</span>
<div class="row"><div><h1>{esc(p['titulo'])}</h1><div class="zona">{esc(p.get('zona'))}</div></div>
<div class="precio">{esc(precio)}<small>{esc(p.get('precioNota'))}</small></div></div>
<ul class="chips">{''.join(f'<li>{esc(c)}</li>' for c in p.get('specs') or [])}</ul>
{''.join(f'<p>{esc(t)}</p>' for t in desc)}
{tabla}
{('<ul class="extras">' + ''.join(f'<li>{esc(e)}</li>' for e in p.get('extras') or []) + '</ul>') if p.get('extras') and not compact else ''}
{f'<div class="nota">★ {esc(p["nota"])}</div>' if p.get('nota') else ''}
<div class="qrbox"><img src="{qr_data_uri(ficha_url(p))}" alt=""><div><b>Ver fotos y ficha online</b><span>{esc(ficha_url(p))}</span></div></div>
"""

def pdf_doc(body, titulo_band):
    logo = img_data_uri("logo-glef.png")
    hoy = datetime.date.today()
    return f"""<!doctype html><html lang="es"><head><meta charset="utf-8"><style>{font_css()}{PDF_CSS}</style></head><body>
<div class="top"><img src="{logo}" alt="GLEF"><span>{esc(titulo_band)} · {MESES[hoy.month-1]} {hoy.year}</span></div>
<div class="bot"><div class="wa"><small>Consultas por WhatsApp</small><b>{WA_VIS}</b></div>
<div class="dat">GLEF Desarrollos y Propiedades · Córdoba, Argentina<br>@glef.propiedades · Lorenzo Ghione, Martillero y Corredor Inmobiliario · Mat. CPI N° 8518<br>glefpropiedades.pages.dev</div></div>
<table class="lay"><thead><tr><td></td></tr></thead><tfoot><tr><td></td></tr></tfoot><tbody><tr><td>
{body}
</td></tr></tbody></table>
</body></html>"""

def catalogo_html(props):
    hoy = datetime.date.today()
    idx = "".join(f'<div><b>{esc(p["titulo"])}</b><span>{esc(p.get("precio") or "Consultar")}</span></div>' for p in props)
    cover = f"""<section class="page"><div class="cover">
<div class="eyebrow">Catálogo de propiedades · {MESES[hoy.month-1]} {hoy.year}</div>
<h1>Propiedades <i>disponibles.</i></h1>
<div class="lead">Lotes, casas, departamentos, locales y oficinas en Córdoba. Cada ficha tiene un código QR para ver todas las fotos online.</div>
<div class="idx">{idx}</div></div></section>"""
    pages = "".join(f'<section class="page cat">{pdf_block(p, compact=True)}</section>' for p in props)
    return pdf_doc(cover + pages, "Catálogo")

async def render_pdfs(jobs):
    from playwright.async_api import async_playwright
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        pg = await b.new_page()
        for html_str, out in jobs:
            tmp = os.path.join(ROOT, "tools", "_tmp.html")
            open(tmp, "w", encoding="utf-8").write(html_str)
            await pg.goto("file://" + tmp); await pg.wait_for_timeout(250)
            await pg.pdf(path=out, format="A4", print_background=True, prefer_css_page_size=True)
        await b.close()
        os.remove(os.path.join(ROOT, "tools", "_tmp.html"))

def main():
    props = cargar()
    for d in ("p", "fichas"):
        dp = os.path.join(ROOT, d)
        if os.path.isdir(dp): shutil.rmtree(dp)
        os.makedirs(dp)
    jobs = []
    for p in props:
        os.makedirs(os.path.join(ROOT, "p", p["id"]))
        open(os.path.join(ROOT, "p", p["id"], "index.html"), "w", encoding="utf-8").write(seo_ficha(web_page(p), p))
        jobs.append((pdf_doc(pdf_block(p), "Ficha de propiedad"), os.path.join(ROOT, "fichas", p["id"] + ".pdf")))
    disponibles = [p for p in props if not vendido(p)]
    jobs.append((catalogo_html(disponibles), os.path.join(ROOT, "catalogo.pdf")))
    seo_index(props)
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import build_paginas
    sitemap(props, build_paginas.build_todo())
    asyncio.run(render_pdfs(jobs))
    print(f"{len(props)} fichas web y PDF, catálogo con {len(disponibles)} propiedades")

if __name__ == "__main__":
    main()
