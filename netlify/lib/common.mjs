// Utilidades compartidas por las funciones del panel: almacenamiento, sesión y respuestas JSON.
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";

/** Datos de la tienda (prendas, ajustes y contraseña). Lectura consistente: lo guardado se ve al instante. */
export const dataStore = () => getStore({ name: "tienda", consistency: "strong" });
/** Fotos subidas desde el panel. */
export const photoStore = () => getStore({ name: "fotos" });

export const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

export class ConfigError extends Error {}

/** Clave inicial del panel; también firma las sesiones. Se configura en Netlify como variable de entorno. */
function envPassword() {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) throw new ConfigError("Falta la variable ADMIN_PASSWORD en Netlify.");
  return pw;
}

const sha = (v) => crypto.createHash("sha256").update(v).digest();
const safeEqual = (a, b) => crypto.timingSafeEqual(sha(String(a)), sha(String(b)));

/** Contraseña vigente: la cambiada desde el panel (guardada con scrypt) o, si nunca se cambió, ADMIN_PASSWORD. */
export async function checkPassword(candidate) {
  const env = envPassword();
  const auth = await dataStore().get("auth", { type: "json" });
  if (auth && auth.salt && auth.hash) {
    const h = crypto.scryptSync(String(candidate), auth.salt, 32).toString("hex");
    return safeEqual(h, auth.hash);
  }
  return safeEqual(candidate, env);
}

export async function setPassword(next) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(next), salt, 32).toString("hex");
  await dataStore().setJSON("auth", { salt, hash });
}

/** La firma incluye el hash de la contraseña vigente: al cambiarla, las sesiones anteriores dejan de valer. */
async function signingKey() {
  const auth = await dataStore().get("auth", { type: "json" });
  return envPassword() + "|" + (auth?.hash || "");
}

const SESSION_HOURS = 12;

export async function makeToken() {
  const exp = String(Date.now() + SESSION_HOURS * 3600 * 1000);
  const sig = crypto.createHmac("sha256", await signingKey()).update(exp).digest("hex");
  return `${exp}.${sig}`;
}

/** Devuelve true si el pedido trae una sesión válida y vigente en "Authorization: Bearer <token>". */
export async function isAuthorized(req) {
  const raw = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const [exp, sig] = raw.split(".");
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  const expected = crypto.createHmac("sha256", await signingKey()).update(exp).digest("hex");
  return safeEqual(sig, expected);
}

/** Envuelve un handler: errores de configuración y fallas inesperadas salen como mensajes claros, sin detalles internos. */
export const handle = (fn) => async (req, context) => {
  try {
    return await fn(req, context);
  } catch (err) {
    if (err instanceof ConfigError) return json({ error: err.message }, 500);
    console.error(err);
    return json({ error: "Error del servidor. Probá de nuevo en un momento." }, 500);
  }
};
