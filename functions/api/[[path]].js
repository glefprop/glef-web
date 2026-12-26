// API del Panel GLEF (Cloudflare Pages Functions + D1).
// Necesita un binding D1 llamado DB. Las tablas se crean solas.
// Este repo es público: acá no hay datos ni claves, todo vive en la base.

const COLS = ["props", "contratos", "cobros", "clientes", "agenda", "movs"];
const PUBLICOS = ["titulo", "operacion", "tipo", "estado", "zona", "precio", "precioNota", "specs", "descripcion", "idweb", "orden"];
const SESION_DIAS = 30;
const ITER = 100000;

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra } });
const error = (msg, status = 400) => json({ error: msg }, status);

const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const azar = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
async function hashPass(pass, salt) {
  const key = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: ITER }, key, 256);
  return hex(bits);
}
function igual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
const mailOk = m => typeof m === "string" && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m) && m.length < 200;
const passOk = p => typeof p === "string" && p.length >= 8 && p.length < 200;

let listo = false;
async function preparar(db) {
  if (listo) return;
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS docs (col TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, actualizado TEXT NOT NULL, por TEXT, PRIMARY KEY (col, id))"),
    db.prepare("CREATE TABLE IF NOT EXISTS usuarios (email TEXT PRIMARY KEY, nombre TEXT, rol TEXT NOT NULL, hash TEXT NOT NULL, salt TEXT NOT NULL, creado TEXT NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS sesiones (token TEXT PRIMARY KEY, email TEXT NOT NULL, expira INTEGER NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS invitaciones (token TEXT PRIMARY KEY, email TEXT NOT NULL, nombre TEXT, rol TEXT NOT NULL, expira INTEGER NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS intentos (clave TEXT NOT NULL, ts INTEGER NOT NULL)")
  ]);
  listo = true;
}

function cookieToken(req) {
  const m = (req.headers.get("cookie") || "").match(/(?:^|;\s*)glef_s=([a-f0-9]{64})/);
  return m ? m[1] : null;
}
const cookie = (token, maxAge) => `glef_s=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;

async function usuarioActual(db, req) {
  const t = cookieToken(req);
  if (!t) return null;
  const row = await db.prepare("SELECT u.email, u.nombre, u.rol FROM sesiones s JOIN usuarios u ON u.email = s.email WHERE s.token = ? AND s.expira > ?").bind(await sha(t), Date.now()).first();
  return row || null;
}
async function abrirSesion(db, email) {
  const t = azar();
  const dur = SESION_DIAS * 864e5;
  await db.prepare("INSERT INTO sesiones (token, email, expira) VALUES (?, ?, ?)").bind(await sha(t), email, Date.now() + dur).run();
  return cookie(t, Math.floor(dur / 1000));
}

async function frenado(db, clave) {
  const desde = Date.now() - 15 * 60e3;
  await db.prepare("DELETE FROM intentos WHERE ts < ?").bind(desde).run();
  const r = await db.prepare("SELECT COUNT(*) AS n FROM intentos WHERE clave = ?").bind(clave).first();
  return (r?.n || 0) >= 10;
}
const anotarIntento = (db, clave) => db.prepare("INSERT INTO intentos (clave, ts) VALUES (?, ?)").bind(clave, Date.now()).run();

async function cuerpo(req) {
  try { return await req.json(); } catch { return null; }
}

export async function onRequest(ctx) {
  const { request: req, env, params } = ctx;
  const db = env.DB;
  if (!db) return error("Falta conectar la base de datos (binding DB) en Cloudflare.", 503);
  await preparar(db);

  const partes = (Array.isArray(params.path) ? params.path : [params.path]).filter(Boolean);
  const ruta = partes.join("/");
  const m = req.method;
  const ip = req.headers.get("cf-connecting-ip") || "x";

  // Pedidos que cambian algo: solo desde el propio panel (corta CSRF).
  if (m !== "GET" && req.headers.get("x-glef") !== "1") return error("Pedido no permitido.", 403);

  // ---- Público: propiedades para la web (sin datos internos) ----
  if (ruta === "public/props" && m === "GET") {
    const { results } = await db.prepare("SELECT id, data, actualizado FROM docs WHERE col = 'props'").all();
    const out = [], ocultas = [];
    for (const r of results) {
      const d = JSON.parse(r.data);
      if (!d.idweb || d.nueva) continue;
      if (d.enWeb === false || (d.estado === "Alquilado")) { ocultas.push(d.idweb); continue; }
      const p = {};
      for (const k of PUBLICOS) if (d[k] !== undefined) p[k] = d[k];
      p.actualizado = r.actualizado;
      out.push(p);
    }
    return json({ props: out, ocultas }, 200, { "cache-control": "public, max-age=60", "access-control-allow-origin": "*" });
  }

  // ---- Estado / primer usuario ----
  if (ruta === "estado" && m === "GET") {
    const n = await db.prepare("SELECT COUNT(*) AS n FROM usuarios").first();
    return json({ configurado: (n?.n || 0) > 0, usuario: await usuarioActual(db, req) });
  }
  if (ruta === "setup" && m === "POST") {
    const n = await db.prepare("SELECT COUNT(*) AS n FROM usuarios").first();
    if ((n?.n || 0) > 0) return error("El panel ya tiene usuarios.", 403);
    const b = await cuerpo(req);
    const email = String(b?.email || "").trim().toLowerCase();
    if (!mailOk(email)) return error("Revisá el mail.");
    if (!passOk(b?.password)) return error("La contraseña tiene que tener al menos 8 caracteres.");
    const salt = azar(16);
    await db.prepare("INSERT INTO usuarios (email, nombre, rol, hash, salt, creado) VALUES (?, ?, 'admin', ?, ?, ?)").bind(email, String(b.nombre || "").slice(0, 80), await hashPass(b.password, salt), salt, new Date().toISOString()).run();
    return json({ ok: true }, 200, { "set-cookie": await abrirSesion(db, email) });
  }

  // ---- Ingreso ----
  if (ruta === "login" && m === "POST") {
    if (await frenado(db, "ip:" + ip)) return error("Demasiados intentos. Probá de nuevo en 15 minutos.", 429);
    const b = await cuerpo(req);
    const email = String(b?.email || "").trim().toLowerCase();
    const u = await db.prepare("SELECT email, hash, salt FROM usuarios WHERE email = ?").bind(email).first();
    const h = await hashPass(String(b?.password || ""), u ? u.salt : "x");
    if (!u || !igual(h, u.hash)) { await anotarIntento(db, "ip:" + ip); return error("Mail o contraseña incorrectos.", 401); }
    await db.prepare("DELETE FROM sesiones WHERE expira < ?").bind(Date.now()).run();
    return json({ ok: true }, 200, { "set-cookie": await abrirSesion(db, email) });
  }
  if (ruta === "logout" && m === "POST") {
    const t = cookieToken(req);
    if (t) await db.prepare("DELETE FROM sesiones WHERE token = ?").bind(await sha(t)).run();
    return json({ ok: true }, 200, { "set-cookie": cookie("", 0) });
  }

  // ---- Invitaciones (sin sesión) ----
  if (partes[0] === "invitacion" && partes[1]) {
    const th = await sha(partes[1]);
    const inv = await db.prepare("SELECT email, nombre, rol FROM invitaciones WHERE token = ? AND expira > ?").bind(th, Date.now()).first();
    if (!inv) return error("El link venció o ya se usó. Pedí uno nuevo.", 404);
    if (m === "GET") return json({ email: inv.email, nombre: inv.nombre });
    if (m === "POST") {
      const b = await cuerpo(req);
      if (!passOk(b?.password)) return error("La contraseña tiene que tener al menos 8 caracteres.");
      const salt = azar(16);
      await db.batch([
        db.prepare("INSERT OR REPLACE INTO usuarios (email, nombre, rol, hash, salt, creado) VALUES (?, ?, ?, ?, ?, ?)").bind(inv.email, inv.nombre, inv.rol, await hashPass(b.password, salt), salt, new Date().toISOString()),
        db.prepare("DELETE FROM invitaciones WHERE token = ?").bind(th),
        db.prepare("DELETE FROM sesiones WHERE email = ?").bind(inv.email)
      ]);
      return json({ ok: true }, 200, { "set-cookie": await abrirSesion(db, inv.email) });
    }
  }

  // ---- De acá en adelante, con sesión ----
  const yo = await usuarioActual(db, req);
  if (!yo) return error("Tu sesión venció. Volvé a ingresar.", 401);
  const admin = yo.rol === "admin";

  if (ruta === "datos" && m === "GET") {
    const { results } = await db.prepare("SELECT col, id, data, actualizado, por FROM docs").all();
    const out = Object.fromEntries(COLS.map(c => [c, []]));
    for (const r of results) if (out[r.col] && !(r.col === "props" && JSON.parse(r.data).borrado)) out[r.col].push(Object.assign(JSON.parse(r.data), { id: r.id, actualizado: r.actualizado, por: r.por }));
    return json(out);
  }

  if (partes[0] === "doc" && COLS.includes(partes[1]) && partes[2]) {
    const col = partes[1], id = partes[2].slice(0, 120);
    if (m === "PUT") {
      const b = await cuerpo(req);
      if (!b || typeof b.data !== "object" || Array.isArray(b.data)) return error("Datos inválidos.");
      const data = Object.assign({}, b.data); delete data.id; delete data.actualizado; delete data.por;
      const txt = JSON.stringify(data);
      if (txt.length > 200000) return error("Demasiado grande.");
      const ahora = new Date().toISOString();
      await db.prepare("INSERT INTO docs (col, id, data, actualizado, por) VALUES (?, ?, ?, ?, ?) ON CONFLICT(col, id) DO UPDATE SET data = excluded.data, actualizado = excluded.actualizado, por = excluded.por").bind(col, id, txt, ahora, yo.email).run();
      return json({ ok: true, actualizado: ahora });
    }
    if (m === "DELETE") {
      // Una propiedad publicada no se borra del todo: queda marcada para que la web la saque.
      if (col === "props") {
        const r = await db.prepare("SELECT data FROM docs WHERE col = 'props' AND id = ?").bind(id).first();
        const d = r ? JSON.parse(r.data) : null;
        if (d && d.idweb) {
          d.borrado = true; d.enWeb = false;
          await db.prepare("UPDATE docs SET data = ?, actualizado = ?, por = ? WHERE col = 'props' AND id = ?").bind(JSON.stringify(d), new Date().toISOString(), yo.email, id).run();
          return json({ ok: true, oculta: true });
        }
      }
      await db.prepare("DELETE FROM docs WHERE col = ? AND id = ?").bind(col, id).run();
      return json({ ok: true });
    }
  }

  if (ruta === "password" && m === "POST") {
    const b = await cuerpo(req);
    const u = await db.prepare("SELECT hash, salt FROM usuarios WHERE email = ?").bind(yo.email).first();
    if (!igual(await hashPass(String(b?.actual || ""), u.salt), u.hash)) return error("La contraseña actual no es correcta.", 401);
    if (!passOk(b?.nueva)) return error("La nueva tiene que tener al menos 8 caracteres.");
    const salt = azar(16);
    await db.prepare("UPDATE usuarios SET hash = ?, salt = ? WHERE email = ?").bind(await hashPass(b.nueva, salt), salt, yo.email).run();
    return json({ ok: true });
  }

  // ---- Solo administrador ----
  if (!admin) return error("Solo el administrador puede hacer esto.", 403);

  if (ruta === "usuarios" && m === "GET") {
    const { results } = await db.prepare("SELECT email, nombre, rol, creado FROM usuarios ORDER BY creado").all();
    const inv = await db.prepare("SELECT email, nombre, rol, expira FROM invitaciones WHERE expira > ?").bind(Date.now()).all();
    return json({ usuarios: results, invitaciones: inv.results });
  }
  if (ruta === "invitar" && m === "POST") {
    const b = await cuerpo(req);
    const email = String(b?.email || "").trim().toLowerCase();
    if (!mailOk(email)) return error("Revisá el mail.");
    const rol = b?.rol === "admin" ? "admin" : "equipo";
    const t = azar();
    await db.prepare("DELETE FROM invitaciones WHERE email = ?").bind(email).run();
    await db.prepare("INSERT INTO invitaciones (token, email, nombre, rol, expira) VALUES (?, ?, ?, ?, ?)").bind(await sha(t), email, String(b.nombre || "").slice(0, 80), rol, Date.now() + 7 * 864e5).run();
    return json({ ok: true, token: t });
  }
  if (partes[0] === "usuarios" && partes[1] && m === "DELETE") {
    const email = decodeURIComponent(partes[1]).toLowerCase();
    if (email === yo.email) return error("No podés borrarte a vos mismo.");
    await db.batch([
      db.prepare("DELETE FROM usuarios WHERE email = ?").bind(email),
      db.prepare("DELETE FROM sesiones WHERE email = ?").bind(email),
      db.prepare("DELETE FROM invitaciones WHERE email = ?").bind(email)
    ]);
    return json({ ok: true });
  }
  if (ruta === "importar" && m === "POST") {
    const b = await cuerpo(req);
    const docs = Array.isArray(b?.docs) ? b.docs : [];
    const ahora = new Date().toISOString();
    const st = [];
    for (const d of docs) {
      if (!COLS.includes(d?.col) || !d.id || typeof d.data !== "object") continue;
      st.push(db.prepare("INSERT OR REPLACE INTO docs (col, id, data, actualizado, por) VALUES (?, ?, ?, ?, ?)").bind(d.col, String(d.id).slice(0, 120), JSON.stringify(d.data), ahora, yo.email));
    }
    for (let i = 0; i < st.length; i += 50) await db.batch(st.slice(i, i + 50));
    return json({ ok: true, importados: st.length });
  }

  return error("No encontrado.", 404);
}
