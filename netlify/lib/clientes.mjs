// Cuentas de clientes (opcionales) con Google: guardan sus datos de entrega y la lista de sus pedidos.
// El navegador manda el ID token de Google; acá se verifica la firma con las claves públicas de Google.
import crypto from "node:crypto";
import { db, fail, makeToken, str } from "./base.mjs";
import { ubicacion } from "./datos.mjs";

const JWKS = process.env.GOOGLE_JWKS_URL || "https://www.googleapis.com/oauth2/v3/certs";
const EMISORES = new Set(["accounts.google.com", "https://accounts.google.com"]);
const DIAS_SESION = 60;
const MAX_PEDIDOS = 50;
const MAX_DIRS = 5;
const MAX_FAVS = 60;
const key = (sub) => `cli/${sub}`;

let claves = { t: 0, keys: [] };
async function claveGoogle(kid) {
  if (Date.now() - claves.t > 3600e3 || !claves.keys.some((k) => k.kid === kid)) {
    const r = await fetch(JWKS);
    if (!r.ok) fail(502, "Google no respondió. Probá de nuevo en un momento.");
    claves = { t: Date.now(), keys: (await r.json()).keys || [] };
  }
  const jwk = claves.keys.find((k) => k.kid === kid);
  return jwk ? crypto.createPublicKey({ key: jwk, format: "jwk" }) : null;
}

/** Valida el ID token de Google (firma RS256, emisor, destinatario, vencimiento) y devuelve sus datos. */
async function verificar(credential, clientId) {
  const partes = str(credential, 4000).split(".");
  if (partes.length !== 3) fail(400, "No pudimos verificar tu cuenta de Google.");
  let h, d;
  try { h = JSON.parse(Buffer.from(partes[0], "base64url")); d = JSON.parse(Buffer.from(partes[1], "base64url")); }
  catch { fail(400, "No pudimos verificar tu cuenta de Google."); }
  const k = h.alg === "RS256" ? await claveGoogle(h.kid) : null;
  const ok = k && crypto.verify("RSA-SHA256", Buffer.from(`${partes[0]}.${partes[1]}`), k, Buffer.from(partes[2], "base64url"));
  if (!ok || !EMISORES.has(d.iss) || d.aud !== clientId || !(d.exp * 1000 > Date.now()) || !d.sub) fail(401, "No pudimos verificar tu cuenta de Google. Probá de nuevo.");
  return d;
}

const perfil = (c) => ({ nombre: c.nombre, email: c.email, foto: c.foto, datos: c.datos || {}, direcciones: c.direcciones || [], favs: c.favs || [] });

/** Entra (o crea la cuenta) con Google. Devuelve la sesión y el perfil. */
export async function entrar(credential, clientId) {
  if (!clientId) fail(503, "El ingreso con Google todavía no está habilitado.");
  const g = await verificar(credential, clientId);
  const prev = await db().get(key(g.sub), { type: "json" });
  const c = {
    sub: String(g.sub), email: str(g.email, 120), emailOk: g.email_verified === true || g.email_verified === "true", nombre: str(g.name || g.given_name, 80), foto: /^https:\/\//.test(g.picture || "") ? str(g.picture, 500) : "",
    creado: prev?.creado || new Date().toISOString(), datos: prev?.datos || { nombre: str(g.name, 60) }, pedidos: prev?.pedidos || [],
    direcciones: prev?.direcciones || [], favs: prev?.favs || [],
  };
  await db().setJSON(key(c.sub), c);
  return { token: makeToken("cli", c.sub, "", DIAS_SESION * 24), perfil: perfil(c) };
}

export async function leer(sub) {
  const c = await db().get(key(sub), { type: "json" });
  if (!c) fail(401, "Tu sesión venció. Volvé a entrar con Google.");
  return c;
}

/** Datos de entrega que se completan solos en el próximo pedido. */
export function limpiarDatos(d) {
  return {
    nombre: str(d?.nombre, 60), wa: str(d?.wa, 20).replace(/\D/g, ""), entrega: d?.entrega === "retiro" ? "retiro" : "envio",
    zona: str(d?.zona, 30), direccion: str(d?.direccion, 140), referencia: str(d?.referencia, 140), ubic: ubicacion(d?.ubic),
  };
}

/** Anota un pedido nuevo en la cuenta y guarda los datos usados. Si falla, el pedido sigue igual. */
export async function anotarPedido(sub, p, datos) {
  try {
    const c = await db().get(key(sub), { type: "json" }); if (!c) return;
    c.pedidos = [{ id: p.id, k: p.k }, ...(c.pedidos || []).filter((x) => x.id !== p.id)].slice(0, MAX_PEDIDOS);
    c.datos = limpiarDatos(datos);
    // La primera dirección de envío queda guardada sola como «Mi casa».
    const d = limpiarDireccion({ ...datos, nombre: "Mi casa" });
    if (datos?.entrega !== "retiro" && d && !(c.direcciones || []).length) c.direcciones = [d];
    await db().setJSON(key(sub), c);
  } catch (err) { console.error("cuenta del cliente", err); }
}

export async function guardarDatos(sub, datos) {
  const c = await leer(sub); c.datos = limpiarDatos(datos); await db().setJSON(key(sub), c); return perfil(c);
}
/** Una dirección guardada (Casa, Trabajo…). Sin calle no vale. */
export function limpiarDireccion(d) {
  const direccion = str(d?.direccion, 140);
  if (!direccion) return null;
  return {
    id: /^[a-z0-9]{1,12}$/.test(d?.id || "") ? d.id : Math.random().toString(36).slice(2, 10),
    nombre: str(d?.nombre, 30) || "Dirección", zona: str(d?.zona, 30), direccion, referencia: str(d?.referencia, 140), ubic: ubicacion(d?.ubic),
  };
}
export async function guardarDirecciones(sub, lista) {
  const c = await leer(sub);
  c.direcciones = (Array.isArray(lista) ? lista : []).map(limpiarDireccion).filter(Boolean).slice(0, MAX_DIRS);
  await db().setJSON(key(sub), c); return perfil(c);
}
export async function guardarFavs(sub, lista) {
  const c = await leer(sub);
  c.favs = [...new Set((Array.isArray(lista) ? lista : []).map((s) => str(s, 40).toLowerCase()).filter((s) => /^[a-z0-9-]+$/.test(s)))].slice(0, MAX_FAVS);
  await db().setJSON(key(sub), c); return perfil(c);
}
export const borrar = (sub) => db().delete(key(sub));
export { perfil };
