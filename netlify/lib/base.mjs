// Base compartida de la API: almacenamiento, respuestas JSON, contraseñas y sesiones firmadas por rol.
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";

/** Datos de la app (locales, pedidos, repartidores, ajustes). Lectura consistente: lo guardado se ve al instante. */
export const db = () => getStore({ name: "app", consistency: "strong" });
/** Fotos y logos subidos desde los paneles. */
export const fotos = () => getStore({ name: "fotos" });

export const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const fail = (status, message) => { throw new HttpError(status, message); };

export function adminPassword() {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) fail(500, "Falta la variable ADMIN_PASSWORD en Netlify.");
  return pw;
}

const sha = (v) => crypto.createHash("sha256").update(String(v)).digest();
export const safeEqual = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
export const hashPw = (pw, salt = crypto.randomBytes(16).toString("hex")) => ({ salt, hash: crypto.scryptSync(String(pw), salt, 32).toString("hex") });
export const checkPw = (pw, rec) => Boolean(rec?.salt && rec?.hash) && safeEqual(hashPw(pw, rec.salt).hash, rec.hash);
export const randomId = (n = 8) => crypto.randomBytes(n).toString("hex");
/** Id ordenable por fecha: los pedidos más nuevos quedan al final al listar. */
export const timeId = () => Date.now().toString(36).padStart(9, "0") + crypto.randomBytes(3).toString("hex");

const SESSION_HOURS = 12;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const sign = (payload) => crypto.createHmac("sha256", adminPassword()).update(payload).digest("base64url");

/**
 * Sesión firmada: { r: "admin" | "local" | "rep", id, v }. `v` es la versión de la clave de ese usuario:
 * al cambiar su contraseña o código, las sesiones anteriores dejan de valer.
 */
export function makeToken(r, id = "", v = "", horas = SESSION_HOURS) {
  const p = b64({ r, id, v, exp: Date.now() + horas * 3600 * 1000 });
  return `${p}.${sign(p)}`;
}

export const readToken = (req) => verToken((req.headers.get("authorization") || "").replace(/^Bearer\s+/i, ""));

/** Datos de un token firmado y vigente, o null. */
export function verToken(raw) {
  const [p, s] = String(raw || "").split(".");
  if (!p || !s || !safeEqual(s, sign(p))) return null;
  try {
    const t = JSON.parse(Buffer.from(p, "base64url").toString());
    return t.exp > Date.now() ? t : null;
  } catch { return null; }
}

export async function body(req) {
  try { return await req.json(); } catch { return {}; }
}

export const str = (v, max = 200) => String(v ?? "").trim().slice(0, max);
export const pause = () => new Promise((r) => setTimeout(r, 600)); // frena intentos repetidos de contraseña
