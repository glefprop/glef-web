var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// .wrangler/tmp/bundle-KsG7pW/strip-cf-connecting-ip-header.js
function stripCfConnectingIPHeader(input, init) {
  const request = new Request(input, init);
  request.headers.delete("CF-Connecting-IP");
  return request;
}
__name(stripCfConnectingIPHeader, "stripCfConnectingIPHeader");
globalThis.fetch = new Proxy(globalThis.fetch, {
  apply(target, thisArg, argArray) {
    return Reflect.apply(target, thisArg, [
      stripCfConnectingIPHeader.apply(null, argArray)
    ]);
  }
});

// .wrangler/tmp/pages-pnR6yb/functionsWorker-0.276224822938832.mjs
var __defProp2 = Object.defineProperty;
var __name2 = /* @__PURE__ */ __name((target, value) => __defProp2(target, "name", { value, configurable: true }), "__name");
function stripCfConnectingIPHeader2(input, init) {
  const request = new Request(input, init);
  request.headers.delete("CF-Connecting-IP");
  return request;
}
__name(stripCfConnectingIPHeader2, "stripCfConnectingIPHeader");
__name2(stripCfConnectingIPHeader2, "stripCfConnectingIPHeader");
globalThis.fetch = new Proxy(globalThis.fetch, {
  apply(target, thisArg, argArray) {
    return Reflect.apply(target, thisArg, [
      stripCfConnectingIPHeader2.apply(null, argArray)
    ]);
  }
});
var COLS = ["props", "contratos", "cobros", "clientes", "agenda", "movs", "cargos", "liquidaciones", "reclamos", "portales", "obras", "obmovs", "proveedores", "obpres"];
var PARTE = 18e5;
var DOC_MAX = 25 * 1024 * 1024;
var PUBLICOS = ["titulo", "operacion", "tipo", "estado", "zona", "precio", "precioNota", "specs", "descripcion", "idweb", "orden", "fotos", "videos"];
var FOTO_MAX = 19e5;
var VIDEO_MAX = 95 * 1024 * 1024;
var SESION_DIAS = 30;
var ITER = 1e5;
var json = /* @__PURE__ */ __name2((data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra } }), "json");
var error = /* @__PURE__ */ __name2((msg, status = 400) => json({ error: msg }, status), "error");
var enc = new TextEncoder();
var hex = /* @__PURE__ */ __name2((buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join(""), "hex");
var azar = /* @__PURE__ */ __name2((n = 32) => hex(crypto.getRandomValues(new Uint8Array(n))), "azar");
var sha = /* @__PURE__ */ __name2(async (s) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s))), "sha");
async function hashPass(pass, salt) {
  const key = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: ITER }, key, 256);
  return hex(bits);
}
__name(hashPass, "hashPass");
__name2(hashPass, "hashPass");
function igual(a, b) {
  if (a.length !== b.length)
    return false;
  let r = 0;
  for (let i = 0; i < a.length; i++)
    r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
__name(igual, "igual");
__name2(igual, "igual");
var mailOk = /* @__PURE__ */ __name2((m) => typeof m === "string" && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m) && m.length < 200, "mailOk");
var passOk = /* @__PURE__ */ __name2((p) => typeof p === "string" && p.length >= 8 && p.length < 200, "passOk");
var listo = false;
async function preparar(db) {
  if (listo)
    return;
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS docs (col TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, actualizado TEXT NOT NULL, por TEXT, PRIMARY KEY (col, id))"),
    db.prepare("CREATE TABLE IF NOT EXISTS usuarios (email TEXT PRIMARY KEY, nombre TEXT, rol TEXT NOT NULL, hash TEXT NOT NULL, salt TEXT NOT NULL, creado TEXT NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS sesiones (token TEXT PRIMARY KEY, email TEXT NOT NULL, expira INTEGER NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS invitaciones (token TEXT PRIMARY KEY, email TEXT NOT NULL, nombre TEXT, rol TEXT NOT NULL, expira INTEGER NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS intentos (clave TEXT NOT NULL, ts INTEGER NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, prop TEXT, tipo TEXT NOT NULL, mime TEXT NOT NULL, data BLOB, r2 TEXT, bytes INTEGER, creado TEXT NOT NULL, por TEXT)"),
    db.prepare("CREATE TABLE IF NOT EXISTS archivos (id TEXT PRIMARY KEY, nombre TEXT, mime TEXT NOT NULL, bytes INTEGER, partes INTEGER NOT NULL, contrato TEXT, creado TEXT NOT NULL, por TEXT)"),
    db.prepare("CREATE TABLE IF NOT EXISTS archivo_partes (id TEXT NOT NULL, n INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY (id, n))"),
    db.prepare("CREATE TABLE IF NOT EXISTS sync_tokens (token TEXT PRIMARY KEY, nombre TEXT, creado TEXT NOT NULL, por TEXT)"),
    db.prepare("CREATE TABLE IF NOT EXISTS cache (k TEXT PRIMARY KEY, v TEXT, ts INTEGER)")
  ]);
  listo = true;
}
__name(preparar, "preparar");
__name2(preparar, "preparar");
function cookieToken(req) {
  const m = (req.headers.get("cookie") || "").match(/(?:^|;\s*)glef_s=([a-f0-9]{64})/);
  return m ? m[1] : null;
}
__name(cookieToken, "cookieToken");
__name2(cookieToken, "cookieToken");
var cookie = /* @__PURE__ */ __name2((token, maxAge) => `glef_s=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`, "cookie");
async function usuarioActual(db, req) {
  const t = cookieToken(req);
  if (!t)
    return null;
  const row = await db.prepare("SELECT u.email, u.nombre, u.rol FROM sesiones s JOIN usuarios u ON u.email = s.email WHERE s.token = ? AND s.expira > ?").bind(await sha(t), Date.now()).first();
  return row || null;
}
__name(usuarioActual, "usuarioActual");
__name2(usuarioActual, "usuarioActual");
async function abrirSesion(db, email) {
  const t = azar();
  const dur = SESION_DIAS * 864e5;
  await db.prepare("INSERT INTO sesiones (token, email, expira) VALUES (?, ?, ?)").bind(await sha(t), email, Date.now() + dur).run();
  return cookie(t, Math.floor(dur / 1e3));
}
__name(abrirSesion, "abrirSesion");
__name2(abrirSesion, "abrirSesion");
async function frenado(db, clave) {
  const desde = Date.now() - 15 * 6e4;
  await db.prepare("DELETE FROM intentos WHERE ts < ?").bind(desde).run();
  const r = await db.prepare("SELECT COUNT(*) AS n FROM intentos WHERE clave = ?").bind(clave).first();
  return (r?.n || 0) >= 10;
}
__name(frenado, "frenado");
__name2(frenado, "frenado");
var anotarIntento = /* @__PURE__ */ __name2((db, clave) => db.prepare("INSERT INTO intentos (clave, ts) VALUES (?, ?)").bind(clave, Date.now()).run(), "anotarIntento");
var aBytes = /* @__PURE__ */ __name2((d) => d instanceof ArrayBuffer ? new Uint8Array(d) : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(d), "aBytes");
async function leerDoc(db, col, id) {
  const r = await db.prepare("SELECT data FROM docs WHERE col = ? AND id = ?").bind(col, id).first();
  return r ? JSON.parse(r.data) : null;
}
__name(leerDoc, "leerDoc");
__name2(leerDoc, "leerDoc");
async function docsDe(db, col) {
  const { results } = await db.prepare("SELECT id, data FROM docs WHERE col = ?").bind(col).all();
  return results.map((r) => Object.assign(JSON.parse(r.data), { id: r.id }));
}
__name(docsDe, "docsDe");
__name2(docsDe, "docsDe");
function avanceObra(o) {
  const rs = (o.rubros || []).filter((r) => +r.presup > 0);
  const tot = rs.reduce((s, r) => s + +r.presup, 0);
  if (tot)
    return Math.round(rs.reduce((s, r) => s + +r.presup * (Math.min(100, +r.avance || 0) / 100), 0) / tot * 100);
  return +o.avance || 0;
}
__name(avanceObra, "avanceObra");
__name2(avanceObra, "avanceObra");
var normal = /* @__PURE__ */ __name2((t) => String(t || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), "normal");
async function guardarFotoPublica(db, buf, mime, prop, por) {
  const id = azar(12) + (mime === "image/png" ? ".png" : mime === "image/webp" ? ".webp" : ".jpg");
  await db.prepare("INSERT INTO media (id, prop, tipo, mime, data, bytes, creado, por) VALUES (?, ?, 'foto', ?, ?, ?, ?, ?)").bind(id, prop, mime, buf, buf.byteLength, (/* @__PURE__ */ new Date()).toISOString(), por).run();
  return id;
}
__name(guardarFotoPublica, "guardarFotoPublica");
__name2(guardarFotoPublica, "guardarFotoPublica");
async function cuerpo(req) {
  try {
    return await req.json();
  } catch {
    return null;
  }
}
__name(cuerpo, "cuerpo");
__name2(cuerpo, "cuerpo");
async function onRequest(ctx) {
  const { request: req, env, params } = ctx;
  const db = env.DB;
  if (!db)
    return error("Falta conectar la base de datos (binding DB) en Cloudflare.", 503);
  await preparar(db);
  const partes = (Array.isArray(params.path) ? params.path : [params.path]).filter(Boolean);
  const ruta = partes.join("/");
  const m = req.method;
  const ip = req.headers.get("cf-connecting-ip") || "x";
  if (m !== "GET" && req.headers.get("x-glef") !== "1")
    return error("Pedido no permitido.", 403);
  if (ruta === "public/props" && m === "GET") {
    const { results } = await db.prepare("SELECT id, data, actualizado FROM docs WHERE col = 'props'").all();
    const out = [], ocultas = [];
    for (const r of results) {
      const d = JSON.parse(r.data);
      if (d.borrado) {
        if (d.idweb)
          ocultas.push(d.idweb);
        continue;
      }
      if (!d.idweb)
        continue;
      if (d.nueva && !(Array.isArray(d.fotos) && d.fotos.length))
        continue;
      if (d.enWeb === false || d.estado === "Alquilado") {
        ocultas.push(d.idweb);
        continue;
      }
      const p = {};
      for (const k of PUBLICOS)
        if (d[k] !== void 0)
          p[k] = d[k];
      p.actualizado = r.actualizado;
      out.push(p);
    }
    return json({ props: out, ocultas }, 200, { "cache-control": "no-cache", "access-control-allow-origin": "*" });
  }
  if (partes[0] === "public" && partes[1] === "media" && partes[2] && m === "GET") {
    const row = await db.prepare("SELECT tipo, mime, data, r2 FROM media WHERE id = ?").bind(partes[2]).first();
    if (!row)
      return new Response("No encontrado", { status: 404 });
    const cache = { "cache-control": "public, max-age=31536000, immutable", "access-control-allow-origin": "*" };
    if (row.r2) {
      if (!env.MEDIA)
        return new Response("No disponible", { status: 503 });
      const rango = req.headers.get("range");
      let opts = {};
      const mm = rango && rango.match(/bytes=(\d*)-(\d*)/);
      if (mm) {
        const ini = mm[1] ? +mm[1] : void 0, fin = mm[2] ? +mm[2] : void 0;
        opts.range = ini !== void 0 ? fin !== void 0 ? { offset: ini, length: fin - ini + 1 } : { offset: ini } : { suffix: fin };
      }
      const obj = await env.MEDIA.get(row.r2, opts);
      if (!obj)
        return new Response("No encontrado", { status: 404 });
      const h = new Headers({ ...cache, "content-type": row.mime, "accept-ranges": "bytes" });
      if (mm && obj.range) {
        const off = obj.range.offset ?? obj.size - obj.range.suffix, len = obj.range.length ?? obj.size - off;
        h.set("content-range", `bytes ${off}-${off + len - 1}/${obj.size}`);
        h.set("content-length", String(len));
        return new Response(obj.body, { status: 206, headers: h });
      }
      h.set("content-length", String(obj.size));
      return new Response(obj.body, { headers: h });
    }
    const bytes = row.data instanceof ArrayBuffer ? row.data : ArrayBuffer.isView(row.data) ? row.data : new Uint8Array(row.data);
    return new Response(bytes, { headers: { ...cache, "content-type": row.mime } });
  }
  if (ruta === "public/dolar" && m === "GET") {
    const c = await db.prepare("SELECT v, ts FROM cache WHERE k = 'blue'").first();
    if (c && Date.now() - c.ts < 30 * 6e4)
      return json(JSON.parse(c.v));
    try {
      const r = await fetch("https://dolarapi.com/v1/dolares/blue", { headers: { accept: "application/json" } });
      const d = await r.json();
      const v = { compra: d.compra, venta: d.venta, fecha: d.fechaActualizacion };
      await db.prepare("INSERT OR REPLACE INTO cache (k, v, ts) VALUES ('blue', ?, ?)").bind(JSON.stringify(v), Date.now()).run();
      return json(v);
    } catch {
      return c ? json(JSON.parse(c.v)) : error("No se pudo consultar el d\xF3lar blue.", 502);
    }
  }
  if (ruta === "public/obras" && m === "GET") {
    const out = (await docsDe(db, "obras")).filter((o) => o.idweb).map((o) => ({ idweb: o.idweb, estadoWeb: o.estadoWeb || "", fotos: (o.bitacora || []).filter((b) => b.web).sort((a, b) => (b.fecha || "").localeCompare(a.fecha || "")).flatMap((b) => b.fotos || []).slice(0, 12) }));
    return json(out, 200, { "cache-control": "no-cache", "access-control-allow-origin": "*" });
  }
  if (partes[0] === "public" && partes[1] === "obra" && /^[a-f0-9]{40}$/.test(partes[2] || "") && m === "GET") {
    for (const o of await docsDe(db, "obras")) {
      const v = (o.ventas || []).find((x) => x.token === partes[2]);
      if (!v)
        continue;
      return json({
        obra: { nombre: o.nombre, direccion: o.direccion, estado: o.estado, entrega: o.entrega, avance: avanceObra(o) },
        unidad: { unidad: v.unidad, comprador: String(v.comprador || "").split(" ")[0], precio: v.precio, moneda: v.moneda || "USD", anticipo: v.anticipo, cuotas: (v.cuotas || []).map((c) => ({ n: c.n, vence: c.vence, monto: c.monto, pagada: !!c.pagada, fecha: c.fecha || "" })) },
        bitacora: (o.bitacora || []).filter((b) => b.compradores !== false).sort((a, b) => (b.fecha || "").localeCompare(a.fecha || "")).slice(0, 30).map((b) => ({ fecha: b.fecha, texto: b.texto, fotos: b.fotos || [] }))
      }, 200, { "cache-control": "no-store", "x-robots-tag": "noindex" });
    }
    return error("Este link no est\xE1 activo. Pedile uno nuevo a GLEF.", 404);
  }
  if (partes[0] === "sync") {
    const tk = req.headers.get("x-sync-token") || "";
    const ok = /^[a-f0-9]{48}$/.test(tk) && await db.prepare("SELECT token FROM sync_tokens WHERE token = ?").bind(await sha(tk)).first();
    if (!ok) {
      await anotarIntento(db, "ip:" + ip);
      return error("Token de sincronizaci\xF3n inv\xE1lido.", 401);
    }
    if (ruta === "sync/obras" && m === "GET") {
      const obras = (await docsDe(db, "obras")).map((o) => ({ id: o.id, nombre: o.nombre, estado: o.estado }));
      const movs = (await docsDe(db, "obmovs")).map((x) => ({ id: x.id, obra: x.obra, fecha: x.fecha, tipo: x.tipo, descripcion: x.descripcion, rubro: x.rubro, categoria: x.categoria, ars: x.ars, blue: x.blue, usd: x.usd, proveedor: x.proveedor, estado: x.estado, fondos: x.fondos }));
      return json({ obras, movs });
    }
    if (ruta === "sync/movs" && m === "POST") {
      const b = await cuerpo(req);
      const lista = Array.isArray(b?.movs) ? b.movs.slice(0, 500) : [];
      const obras = new Set((await docsDe(db, "obras")).map((o) => o.id));
      const ahora = (/* @__PURE__ */ new Date()).toISOString(), creados = [];
      const st = [];
      for (const x of lista) {
        if (!obras.has(x.obra) || !x.fecha)
          continue;
        const ars = +x.ars || 0, blue = +x.blue || 0, usd = +x.usd || (ars && blue ? Math.round(ars / blue * 100) / 100 : 0);
        if (!ars && !usd)
          continue;
        const id = "om-" + azar(8);
        const data = { obra: x.obra, fecha: String(x.fecha).slice(0, 10), tipo: String(x.tipo || "Gasto").slice(0, 30), descripcion: String(x.descripcion || "").slice(0, 300), rubro: String(x.rubro || "").slice(0, 60), categoria: String(x.categoria || "").slice(0, 60), ars, blue, usd, proveedor: String(x.proveedor || "").slice(0, 80), estado: x.estado === "Pendiente" ? "Pendiente" : "Pagado", fondos: String(x.fondos || "").slice(0, 80), origen: "sheets" };
        st.push(db.prepare("INSERT INTO docs (col, id, data, actualizado, por) VALUES ('obmovs', ?, ?, ?, 'sheets')").bind(id, JSON.stringify(data), ahora));
        creados.push({ ref: x.ref, id });
      }
      for (let i = 0; i < st.length; i += 50)
        await db.batch(st.slice(i, i + 50));
      return json({ ok: true, creados });
    }
    return error("No encontrado.", 404);
  }
  if (partes[0] === "public" && partes[1] === "portal" && /^[a-f0-9]{40}$/.test(partes[2] || "") && m === "GET") {
    const portal = await leerDoc(db, "portales", partes[2]);
    if (!portal || portal.activo === false)
      return error("Este link ya no est\xE1 activo. Pedile uno nuevo a GLEF.", 404);
    const dueno = normal(portal.propietario);
    const contratos = (await docsDe(db, "contratos")).filter((c) => normal(c.propietario) === dueno && c.estado !== "Borrado");
    const ids = new Set(contratos.map((c) => c.id));
    const cobros = (await docsDe(db, "cobros")).filter((c) => ids.has(c.contrato));
    const liqs = (await docsDe(db, "liquidaciones")).filter((l) => normal(l.propietario) === dueno);
    const recl = (await docsDe(db, "reclamos")).filter((r) => ids.has(r.contrato));
    const pick = /* @__PURE__ */ __name2((o, ks) => Object.fromEntries(ks.filter((k) => o[k] !== void 0).map((k) => [k, o[k]])), "pick");
    return json({
      propietario: portal.propietario,
      contratos: contratos.map((c) => Object.assign(pick(c, ["id", "propiedad", "moneda", "monto", "inicio", "fin", "indice", "frecuencia", "comision", "diaVto", "estado"]), { inquilino: String(c.inquilino || "").split(" ")[0], aumentos: (c.aumentos || []).map((a) => pick(a, ["fecha", "anterior", "nuevo", "factor", "indice"])) })),
      cobros: cobros.map((c) => pick(c, ["contrato", "mes", "estado", "fecha", "monto", "punitorio", "total", "moneda"])),
      liquidaciones: liqs.map((l) => pick(l, ["id", "mes", "moneda", "cobrado", "comision", "gastos", "neto", "detalle", "transferido", "fechaTransferencia"])),
      reclamos: recl.map((r) => pick(r, ["contrato", "titulo", "descripcion", "estado", "costo", "aCargo", "fotos", "creado", "resuelto"]))
    }, 200, { "cache-control": "no-store", "x-robots-tag": "noindex" });
  }
  if (partes[0] === "public" && partes[1] === "reclamo" && /^[a-f0-9]{40}$/.test(partes[2] || "")) {
    const { results } = await db.prepare("SELECT id, data FROM docs WHERE col = 'contratos'").all();
    const fila = results.find((r) => JSON.parse(r.data).tokenInq === partes[2]);
    if (!fila)
      return error("Este link no es v\xE1lido. Pedile uno nuevo a GLEF.", 404);
    const c = JSON.parse(fila.data);
    if (m === "GET")
      return json({ propiedad: c.propiedad });
    if (await frenado(db, "rec:" + ip))
      return error("Demasiados env\xEDos. Prob\xE1 de nuevo en un rato.", 429);
    if (partes[3] === "foto" && m === "POST") {
      const mime = (req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
      if (!/^image\/(jpeg|png|webp)$/.test(mime))
        return error("Solo fotos JPG, PNG o WEBP.");
      const buf = await req.arrayBuffer();
      if (!buf.byteLength || buf.byteLength > FOTO_MAX)
        return error("La foto es demasiado pesada.");
      await anotarIntento(db, "recf:" + ip);
      const id = await guardarFotoPublica(db, buf, mime, "reclamo:" + fila.id, "inquilino");
      return json({ ok: true, url: new URL(req.url).origin + "/api/public/media/" + id });
    }
    if (!partes[3] && m === "POST") {
      const b = await cuerpo(req);
      const titulo = String(b?.titulo || "").trim().slice(0, 120);
      if (!titulo)
        return error("Contanos en pocas palabras qu\xE9 pasa.");
      const fotos = (Array.isArray(b.fotos) ? b.fotos : []).filter((u) => /\/api\/public\/media\/[a-f0-9]{24}\.(jpg|png|webp)$/.test(u)).slice(0, 8);
      const ahora = (/* @__PURE__ */ new Date()).toISOString();
      const data = { contrato: fila.id, titulo, descripcion: String(b.descripcion || "").slice(0, 2e3), nombre: String(b.nombre || "").slice(0, 80), tel: String(b.tel || "").slice(0, 40), fotos, estado: "Nuevo", origen: "inquilino", creado: ahora.slice(0, 10) };
      await anotarIntento(db, "rec:" + ip);
      await db.prepare("INSERT INTO docs (col, id, data, actualizado, por) VALUES ('reclamos', ?, ?, ?, 'inquilino')").bind("rec-" + azar(8), JSON.stringify(data), ahora).run();
      return json({ ok: true });
    }
    return error("No encontrado.", 404);
  }
  if (ruta === "estado" && m === "GET") {
    const n = await db.prepare("SELECT COUNT(*) AS n FROM usuarios").first();
    return json({ configurado: (n?.n || 0) > 0, usuario: await usuarioActual(db, req) });
  }
  if (ruta === "setup" && m === "POST") {
    const n = await db.prepare("SELECT COUNT(*) AS n FROM usuarios").first();
    if ((n?.n || 0) > 0)
      return error("El panel ya tiene usuarios.", 403);
    const b = await cuerpo(req);
    const email = String(b?.email || "").trim().toLowerCase();
    if (!mailOk(email))
      return error("Revis\xE1 el mail.");
    if (!passOk(b?.password))
      return error("La contrase\xF1a tiene que tener al menos 8 caracteres.");
    const salt = azar(16);
    await db.prepare("INSERT INTO usuarios (email, nombre, rol, hash, salt, creado) VALUES (?, ?, 'admin', ?, ?, ?)").bind(email, String(b.nombre || "").slice(0, 80), await hashPass(b.password, salt), salt, (/* @__PURE__ */ new Date()).toISOString()).run();
    return json({ ok: true }, 200, { "set-cookie": await abrirSesion(db, email) });
  }
  if (ruta === "login" && m === "POST") {
    if (await frenado(db, "ip:" + ip))
      return error("Demasiados intentos. Prob\xE1 de nuevo en 15 minutos.", 429);
    const b = await cuerpo(req);
    const email = String(b?.email || "").trim().toLowerCase();
    const u = await db.prepare("SELECT email, hash, salt FROM usuarios WHERE email = ?").bind(email).first();
    const h = await hashPass(String(b?.password || ""), u ? u.salt : "x");
    if (!u || !igual(h, u.hash)) {
      await anotarIntento(db, "ip:" + ip);
      return error("Mail o contrase\xF1a incorrectos.", 401);
    }
    await db.prepare("DELETE FROM sesiones WHERE expira < ?").bind(Date.now()).run();
    return json({ ok: true }, 200, { "set-cookie": await abrirSesion(db, email) });
  }
  if (ruta === "logout" && m === "POST") {
    const t = cookieToken(req);
    if (t)
      await db.prepare("DELETE FROM sesiones WHERE token = ?").bind(await sha(t)).run();
    return json({ ok: true }, 200, { "set-cookie": cookie("", 0) });
  }
  if (partes[0] === "invitacion" && partes[1]) {
    const th = await sha(partes[1]);
    const inv = await db.prepare("SELECT email, nombre, rol FROM invitaciones WHERE token = ? AND expira > ?").bind(th, Date.now()).first();
    if (!inv)
      return error("El link venci\xF3 o ya se us\xF3. Ped\xED uno nuevo.", 404);
    if (m === "GET")
      return json({ email: inv.email, nombre: inv.nombre });
    if (m === "POST") {
      const b = await cuerpo(req);
      if (!passOk(b?.password))
        return error("La contrase\xF1a tiene que tener al menos 8 caracteres.");
      const salt = azar(16);
      await db.batch([
        db.prepare("INSERT OR REPLACE INTO usuarios (email, nombre, rol, hash, salt, creado) VALUES (?, ?, ?, ?, ?, ?)").bind(inv.email, inv.nombre, inv.rol, await hashPass(b.password, salt), salt, (/* @__PURE__ */ new Date()).toISOString()),
        db.prepare("DELETE FROM invitaciones WHERE token = ?").bind(th),
        db.prepare("DELETE FROM sesiones WHERE email = ?").bind(inv.email)
      ]);
      return json({ ok: true }, 200, { "set-cookie": await abrirSesion(db, inv.email) });
    }
  }
  const yo = await usuarioActual(db, req);
  if (!yo)
    return error("Tu sesi\xF3n venci\xF3. Volv\xE9 a ingresar.", 401);
  const admin = yo.rol === "admin";
  if (ruta === "datos" && m === "GET") {
    const { results } = await db.prepare("SELECT col, id, data, actualizado, por FROM docs").all();
    const out = Object.fromEntries(COLS.map((c) => [c, []]));
    for (const r of results)
      if (out[r.col] && !(r.col === "props" && JSON.parse(r.data).borrado))
        out[r.col].push(Object.assign(JSON.parse(r.data), { id: r.id, actualizado: r.actualizado, por: r.por }));
    return json(out);
  }
  if (partes[0] === "doc" && COLS.includes(partes[1]) && partes[2]) {
    const col = partes[1], id = partes[2].slice(0, 120);
    if (m === "PUT") {
      const b = await cuerpo(req);
      if (!b || typeof b.data !== "object" || Array.isArray(b.data))
        return error("Datos inv\xE1lidos.");
      const data = Object.assign({}, b.data);
      delete data.id;
      delete data.actualizado;
      delete data.por;
      const txt = JSON.stringify(data);
      if (txt.length > 2e5)
        return error("Demasiado grande.");
      const ahora = (/* @__PURE__ */ new Date()).toISOString();
      await db.prepare("INSERT INTO docs (col, id, data, actualizado, por) VALUES (?, ?, ?, ?, ?) ON CONFLICT(col, id) DO UPDATE SET data = excluded.data, actualizado = excluded.actualizado, por = excluded.por").bind(col, id, txt, ahora, yo.email).run();
      return json({ ok: true, actualizado: ahora });
    }
    if (m === "DELETE") {
      if (col === "props") {
        const r = await db.prepare("SELECT data FROM docs WHERE col = 'props' AND id = ?").bind(id).first();
        const d = r ? JSON.parse(r.data) : null;
        if (d && d.idweb) {
          d.borrado = true;
          d.enWeb = false;
          await db.prepare("UPDATE docs SET data = ?, actualizado = ?, por = ? WHERE col = 'props' AND id = ?").bind(JSON.stringify(d), (/* @__PURE__ */ new Date()).toISOString(), yo.email, id).run();
          return json({ ok: true, oculta: true });
        }
      }
      await db.prepare("DELETE FROM docs WHERE col = ? AND id = ?").bind(col, id).run();
      return json({ ok: true });
    }
  }
  if (ruta === "media" && m === "POST") {
    const url = new URL(req.url);
    const prop = (url.searchParams.get("prop") || "").slice(0, 120);
    const mime = (req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const esFoto = /^image\/(jpeg|png|webp)$/.test(mime), esVideo = /^video\/(mp4|quicktime|webm)$/.test(mime);
    if (!esFoto && !esVideo)
      return error("Formato no admitido. Fotos: JPG, PNG o WEBP. Videos: MP4, MOV o WEBM.");
    const largo = +(req.headers.get("content-length") || 0);
    if (esVideo) {
      if (!env.MEDIA)
        return error("Para subir videos falta activar el almacenamiento de archivos en Cloudflare (R2). Mientras tanto, peg\xE1 el link de YouTube, Instagram o TikTok.", 501);
      if (largo > VIDEO_MAX)
        return error("El video pesa m\xE1s de 95 MB. Recortalo o subilo a YouTube y peg\xE1 el link.");
    }
    const buf = await req.arrayBuffer();
    if (!buf.byteLength)
      return error("El archivo lleg\xF3 vac\xEDo.");
    if (esFoto && buf.byteLength > FOTO_MAX)
      return error("La foto es demasiado pesada.");
    if (esVideo && buf.byteLength > VIDEO_MAX)
      return error("El video pesa m\xE1s de 95 MB.");
    const id = azar(12) + (esFoto ? mime === "image/png" ? ".png" : mime === "image/webp" ? ".webp" : ".jpg" : mime === "video/webm" ? ".webm" : mime === "video/quicktime" ? ".mov" : ".mp4");
    const ahora = (/* @__PURE__ */ new Date()).toISOString();
    if (esVideo) {
      const key = "videos/" + id;
      await env.MEDIA.put(key, buf, { httpMetadata: { contentType: mime } });
      await db.prepare("INSERT INTO media (id, prop, tipo, mime, r2, bytes, creado, por) VALUES (?, ?, 'video', ?, ?, ?, ?, ?)").bind(id, prop, mime, key, buf.byteLength, ahora, yo.email).run();
    } else {
      await db.prepare("INSERT INTO media (id, prop, tipo, mime, data, bytes, creado, por) VALUES (?, ?, 'foto', ?, ?, ?, ?, ?)").bind(id, prop, mime, buf, buf.byteLength, ahora, yo.email).run();
    }
    return json({ ok: true, id, url: url.origin + "/api/public/media/" + id, tipo: esFoto ? "foto" : "video" });
  }
  if (partes[0] === "media" && partes[1] && m === "DELETE") {
    const row = await db.prepare("SELECT r2 FROM media WHERE id = ?").bind(partes[1]).first();
    if (row?.r2 && env.MEDIA)
      await env.MEDIA.delete(row.r2);
    await db.prepare("DELETE FROM media WHERE id = ?").bind(partes[1]).run();
    return json({ ok: true });
  }
  if (ruta === "media/estado" && m === "GET")
    return json({ videos: !!env.MEDIA });
  if (ruta === "archivo" && m === "POST") {
    const url = new URL(req.url);
    const mime = (req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!/^(application\/pdf|image\/(jpeg|png|webp))$/.test(mime))
      return error("Formato no admitido. Sub\xED PDF o fotos.");
    const buf = await req.arrayBuffer();
    if (!buf.byteLength)
      return error("El archivo lleg\xF3 vac\xEDo.");
    if (buf.byteLength > DOC_MAX)
      return error("El archivo pesa m\xE1s de 25 MB.");
    const id = azar(14), u8 = new Uint8Array(buf), n = Math.ceil(u8.length / PARTE);
    const st = [db.prepare("INSERT INTO archivos (id, nombre, mime, bytes, partes, contrato, creado, por) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(id, (url.searchParams.get("nombre") || "archivo").slice(0, 120), mime, u8.length, n, (url.searchParams.get("contrato") || "").slice(0, 120), (/* @__PURE__ */ new Date()).toISOString(), yo.email)];
    for (let i = 0; i < n; i++)
      st.push(db.prepare("INSERT INTO archivo_partes (id, n, data) VALUES (?, ?, ?)").bind(id, i, u8.slice(i * PARTE, (i + 1) * PARTE)));
    for (let i = 0; i < st.length; i += 10)
      await db.batch(st.slice(i, i + 10));
    return json({ ok: true, id });
  }
  if (partes[0] === "archivo" && /^[a-f0-9]{28}$/.test(partes[1] || "")) {
    if (m === "GET") {
      const a = await db.prepare("SELECT nombre, mime, bytes FROM archivos WHERE id = ?").bind(partes[1]).first();
      if (!a)
        return error("No encontrado.", 404);
      const { results } = await db.prepare("SELECT data FROM archivo_partes WHERE id = ? ORDER BY n").bind(partes[1]).all();
      const out = new Uint8Array(a.bytes);
      let off = 0;
      for (const r of results) {
        const b = aBytes(r.data);
        out.set(b, off);
        off += b.length;
      }
      return new Response(out, { headers: { "content-type": a.mime, "cache-control": "private, no-store", "content-disposition": `inline; filename="${encodeURIComponent(a.nombre)}"` } });
    }
    if (m === "DELETE") {
      await db.batch([db.prepare("DELETE FROM archivos WHERE id = ?").bind(partes[1]), db.prepare("DELETE FROM archivo_partes WHERE id = ?").bind(partes[1])]);
      return json({ ok: true });
    }
  }
  if (ruta === "password" && m === "POST") {
    const b = await cuerpo(req);
    const u = await db.prepare("SELECT hash, salt FROM usuarios WHERE email = ?").bind(yo.email).first();
    if (!igual(await hashPass(String(b?.actual || ""), u.salt), u.hash))
      return error("La contrase\xF1a actual no es correcta.", 401);
    if (!passOk(b?.nueva))
      return error("La nueva tiene que tener al menos 8 caracteres.");
    const salt = azar(16);
    await db.prepare("UPDATE usuarios SET hash = ?, salt = ? WHERE email = ?").bind(await hashPass(b.nueva, salt), salt, yo.email).run();
    return json({ ok: true });
  }
  if (!admin)
    return error("Solo el administrador puede hacer esto.", 403);
  if (ruta === "usuarios" && m === "GET") {
    const { results } = await db.prepare("SELECT email, nombre, rol, creado FROM usuarios ORDER BY creado").all();
    const inv = await db.prepare("SELECT email, nombre, rol, expira FROM invitaciones WHERE expira > ?").bind(Date.now()).all();
    return json({ usuarios: results, invitaciones: inv.results });
  }
  if (ruta === "invitar" && m === "POST") {
    const b = await cuerpo(req);
    const email = String(b?.email || "").trim().toLowerCase();
    if (!mailOk(email))
      return error("Revis\xE1 el mail.");
    const rol = b?.rol === "admin" ? "admin" : "equipo";
    const t = azar();
    await db.prepare("DELETE FROM invitaciones WHERE email = ?").bind(email).run();
    await db.prepare("INSERT INTO invitaciones (token, email, nombre, rol, expira) VALUES (?, ?, ?, ?, ?)").bind(await sha(t), email, String(b.nombre || "").slice(0, 80), rol, Date.now() + 7 * 864e5).run();
    return json({ ok: true, token: t });
  }
  if (partes[0] === "usuarios" && partes[1] && m === "DELETE") {
    const email = decodeURIComponent(partes[1]).toLowerCase();
    if (email === yo.email)
      return error("No pod\xE9s borrarte a vos mismo.");
    await db.batch([
      db.prepare("DELETE FROM usuarios WHERE email = ?").bind(email),
      db.prepare("DELETE FROM sesiones WHERE email = ?").bind(email),
      db.prepare("DELETE FROM invitaciones WHERE email = ?").bind(email)
    ]);
    return json({ ok: true });
  }
  if (ruta === "sync-token" && m === "POST") {
    const t = azar(24);
    await db.prepare("DELETE FROM sync_tokens").run();
    await db.prepare("INSERT INTO sync_tokens (token, nombre, creado, por) VALUES (?, 'Google Sheets', ?, ?)").bind(await sha(t), (/* @__PURE__ */ new Date()).toISOString(), yo.email).run();
    return json({ ok: true, token: t });
  }
  if (ruta === "sync-token" && m === "DELETE") {
    await db.prepare("DELETE FROM sync_tokens").run();
    return json({ ok: true });
  }
  if (ruta === "sync-token" && m === "GET") {
    const r = await db.prepare("SELECT creado FROM sync_tokens LIMIT 1").first();
    return json({ activo: !!r, creado: r?.creado || null });
  }
  if (ruta === "importar" && m === "POST") {
    const b = await cuerpo(req);
    const docs = Array.isArray(b?.docs) ? b.docs : [];
    const ahora = (/* @__PURE__ */ new Date()).toISOString();
    const st = [];
    for (const d of docs) {
      if (!COLS.includes(d?.col) || !d.id || typeof d.data !== "object")
        continue;
      st.push(db.prepare("INSERT OR REPLACE INTO docs (col, id, data, actualizado, por) VALUES (?, ?, ?, ?, ?)").bind(d.col, String(d.id).slice(0, 120), JSON.stringify(d.data), ahora, yo.email));
    }
    for (let i = 0; i < st.length; i += 50)
      await db.batch(st.slice(i, i + 50));
    return json({ ok: true, importados: st.length });
  }
  return error("No encontrado.", 404);
}
__name(onRequest, "onRequest");
__name2(onRequest, "onRequest");
var routes = [
  {
    routePath: "/api/:path*",
    mountPath: "/api",
    method: "",
    middlewares: [],
    modules: [onRequest]
  }
];
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count--;
          if (count === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
__name(lexer, "lexer");
__name2(lexer, "lexer");
function parse(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path = "";
  var tryConsume = /* @__PURE__ */ __name2(function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  }, "tryConsume");
  var mustConsume = /* @__PURE__ */ __name2(function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  }, "mustConsume");
  var consumeText = /* @__PURE__ */ __name2(function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  }, "consumeText");
  var isSafe = /* @__PURE__ */ __name2(function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  }, "isSafe");
  var safePattern = /* @__PURE__ */ __name2(function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  }, "safePattern");
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path += prefix;
        prefix = "";
      }
      if (path) {
        result.push(path);
        path = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path += value;
      continue;
    }
    if (path) {
      result.push(path);
      path = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
__name(parse, "parse");
__name2(parse, "parse");
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
__name(match, "match");
__name2(match, "match");
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = /* @__PURE__ */ __name2(function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode(value, key);
        });
      } else {
        params[key.name] = decode(m[i2], key);
      }
    }, "_loop_1");
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path, index, params };
  };
}
__name(regexpToFunction, "regexpToFunction");
__name2(regexpToFunction, "regexpToFunction");
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
__name(escapeString, "escapeString");
__name2(escapeString, "escapeString");
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
__name(flags, "flags");
__name2(flags, "flags");
function regexpToRegexp(path, keys) {
  if (!keys)
    return path;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path.source);
  }
  return path;
}
__name(regexpToRegexp, "regexpToRegexp");
__name2(regexpToRegexp, "regexpToRegexp");
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path) {
    return pathToRegexp(path, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
__name(arrayToRegexp, "arrayToRegexp");
__name2(arrayToRegexp, "arrayToRegexp");
function stringToRegexp(path, keys, options) {
  return tokensToRegexp(parse(path, options), keys, options);
}
__name(stringToRegexp, "stringToRegexp");
__name2(stringToRegexp, "stringToRegexp");
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode(token));
    } else {
      var prefix = escapeString(encode(token.prefix));
      var suffix = escapeString(encode(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
__name(tokensToRegexp, "tokensToRegexp");
__name2(tokensToRegexp, "tokensToRegexp");
function pathToRegexp(path, keys, options) {
  if (path instanceof RegExp)
    return regexpToRegexp(path, keys);
  if (Array.isArray(path))
    return arrayToRegexp(path, keys, options);
  return stringToRegexp(path, keys, options);
}
__name(pathToRegexp, "pathToRegexp");
__name2(pathToRegexp, "pathToRegexp");
var escapeRegex = /[.+?^${}()|[\]\\]/g;
function* executeRequest(request) {
  const requestPath = new URL(request.url).pathname;
  for (const route of [...routes].reverse()) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult) {
      for (const handler of route.middlewares.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: mountMatchResult.path
        };
      }
    }
  }
  for (const route of routes) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: true
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult && route.modules.length) {
      for (const handler of route.modules.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: matchResult.path
        };
      }
      break;
    }
  }
}
__name(executeRequest, "executeRequest");
__name2(executeRequest, "executeRequest");
var pages_template_worker_default = {
  async fetch(originalRequest, env, workerContext) {
    let request = originalRequest;
    const handlerIterator = executeRequest(request);
    let data = {};
    let isFailOpen = false;
    const next = /* @__PURE__ */ __name2(async (input, init) => {
      if (input !== void 0) {
        let url = input;
        if (typeof input === "string") {
          url = new URL(input, request.url).toString();
        }
        request = new Request(url, init);
      }
      const result = handlerIterator.next();
      if (result.done === false) {
        const { handler, params, path } = result.value;
        const context = {
          request: new Request(request.clone()),
          functionPath: path,
          next,
          params,
          get data() {
            return data;
          },
          set data(value) {
            if (typeof value !== "object" || value === null) {
              throw new Error("context.data must be an object");
            }
            data = value;
          },
          env,
          waitUntil: workerContext.waitUntil.bind(workerContext),
          passThroughOnException: () => {
            isFailOpen = true;
          }
        };
        const response = await handler(context);
        if (!(response instanceof Response)) {
          throw new Error("Your Pages function should return a Response");
        }
        return cloneResponse(response);
      } else if ("ASSETS") {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      } else {
        const response = await fetch(request);
        return cloneResponse(response);
      }
    }, "next");
    try {
      return await next();
    } catch (error2) {
      if (isFailOpen) {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      }
      throw error2;
    }
  }
};
var cloneResponse = /* @__PURE__ */ __name2((response) => (
  // https://fetch.spec.whatwg.org/#null-body-status
  new Response(
    [101, 204, 205, 304].includes(response.status) ? null : response.body,
    response
  )
), "cloneResponse");
var drainBody = /* @__PURE__ */ __name2(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
__name2(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name2(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error2 = reduceError(e);
    return Response.json(error2, {
      status: 500,
      headers: { "MF-Experimental-Error-Stack": "true" }
    });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = pages_template_worker_default;
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
__name2(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
__name2(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");
__name2(__facade_invoke__, "__facade_invoke__");
var __Facade_ScheduledController__ = /* @__PURE__ */ __name(class {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof __Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
}, "__Facade_ScheduledController__");
__name2(__Facade_ScheduledController__, "__Facade_ScheduledController__");
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name2(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name2(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
__name2(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = (request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    };
    #dispatcher = (type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    };
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
__name2(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;

// ../../../tmp/wr/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody2 = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default2 = drainBody2;

// ../../../tmp/wr/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError2(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError2(e.cause)
  };
}
__name(reduceError2, "reduceError");
var jsonError2 = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error2 = reduceError2(e);
    return Response.json(error2, {
      status: 500,
      headers: { "MF-Experimental-Error-Stack": "true" }
    });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default2 = jsonError2;

// .wrangler/tmp/bundle-KsG7pW/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__2 = [
  middleware_ensure_req_body_drained_default2,
  middleware_miniflare3_json_error_default2
];
var middleware_insertion_facade_default2 = middleware_loader_entry_default;

// ../../../tmp/wr/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__2 = [];
function __facade_register__2(...args) {
  __facade_middleware__2.push(...args.flat());
}
__name(__facade_register__2, "__facade_register__");
function __facade_invokeChain__2(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__2(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__2, "__facade_invokeChain__");
function __facade_invoke__2(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__2(request, env, ctx, dispatch, [
    ...__facade_middleware__2,
    finalMiddleware
  ]);
}
__name(__facade_invoke__2, "__facade_invoke__");

// .wrangler/tmp/bundle-KsG7pW/middleware-loader.entry.ts
var __Facade_ScheduledController__2 = class {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof __Facade_ScheduledController__2)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
__name(__Facade_ScheduledController__2, "__Facade_ScheduledController__");
function wrapExportedHandler2(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__2(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__2(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler2, "wrapExportedHandler");
function wrapWorkerEntrypoint2(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  return class extends klass {
    #fetchDispatcher = (request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    };
    #dispatcher = (type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__2(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    };
    fetch(request) {
      return __facade_invoke__2(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint2, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY2;
if (typeof middleware_insertion_facade_default2 === "object") {
  WRAPPED_ENTRY2 = wrapExportedHandler2(middleware_insertion_facade_default2);
} else if (typeof middleware_insertion_facade_default2 === "function") {
  WRAPPED_ENTRY2 = wrapWorkerEntrypoint2(middleware_insertion_facade_default2);
}
var middleware_loader_entry_default2 = WRAPPED_ENTRY2;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__2 as __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default2 as default
};
//# sourceMappingURL=functionsWorker-0.276224822938832.js.map
