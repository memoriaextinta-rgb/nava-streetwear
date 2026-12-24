// Freno a quien prueba contraseñas o códigos: cuenta los intentos fallidos y bloquea un rato.
// El intento se anota ANTES de mirar la clave (con etag), así mandar muchos a la vez no saltea el límite.
import { db, fail, firma } from "./base.mjs";

const PREFIJO = "intentos/";
const MIN = 60e3;
/** Fallos permitidos por ventana. `cuenta` suma los de todas las conexiones contra un mismo usuario. */
export const LIMITES = {
  par: { max: 5, ms: 15 * MIN },
  ip: { max: 30, ms: 15 * MIN },
  cuenta: { max: 20, ms: 60 * MIN },
};
const REINTENTOS = 8;

/** En IPv6 cada casa tiene un bloque /64 entero: se cuenta el bloque, no la dirección. */
function red(ip) {
  const s = String(ip || "").toLowerCase();
  if (!s.includes(":") || s.includes(".")) return s || "sin-ip";
  const [izq, der] = s.split("::"), a = izq ? izq.split(":") : [], b = der ? der.split(":") : [];
  const todo = der === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b];
  return todo.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":");
}
/** Clave sin datos a la vista: ni la IP ni el WhatsApp quedan guardados. */
const clave = (tipo, v) => `${PREFIJO}${tipo}/${firma(`intentos:${tipo}:${v}`).slice(0, 32)}`;

async function cambiar(k, fn) {
  for (let i = 0; i < REINTENTOS; i++) {
    const r = await db().getWithMetadata(k, { type: "json" });
    const v = fn(r?.data?.hasta > Date.now() ? r.data : null);
    if (!v) return null;
    const res = await db().setJSON(k, v, r ? (r.etag ? { onlyIfMatch: r.etag } : {}) : { onlyIfNew: true });
    if (!res || res.modified !== false) return v;
    await new Promise((ok) => setTimeout(ok, 20 + Math.random() * 60 * (i + 1)));
  }
  fail(429, "Hay demasiados intentos a la vez. Esperá un momento y probá de nuevo.");
}

const bloqueado = (hasta) => {
  const m = Math.max(1, Math.ceil((hasta - Date.now()) / MIN));
  fail(429, `Demasiados intentos fallidos. Probá de nuevo en ${m} minuto${m === 1 ? "" : "s"}.`);
};

/**
 * Anota un intento de ingreso y corta con 429 si ya se pasó. Devuelve la función que lo descuenta: llamarla
 * solo si entró bien. `porCuenta: false` (admin) no bloquea al usuario por fallos de otras conexiones.
 */
export async function intentar(ip, usuario, { porCuenta = true } = {}) {
  const r = red(ip);
  const ks = [["par", `${r}|${usuario}`], ["ip", r], ...(porCuenta ? [["cuenta", usuario]] : [])];
  const usados = [];
  for (const [tipo, v] of ks) {
    const k = clave(tipo, v), { max, ms } = LIMITES[tipo];
    let corte = 0;
    await cambiar(k, (x) => {
      corte = 0;
      if (x && x.n >= max) { corte = x.hasta; return null; }
      return x ? { ...x, n: x.n + 1 } : { n: 1, hasta: Date.now() + ms };
    });
    if (corte) bloqueado(corte);
    usados.push(k);
  }
  return async () => {
    // Si no se puede descontar, el ingreso vale igual.
    await Promise.all(usados.map((k) => cambiar(k, (x) => (x ? { ...x, n: Math.max(0, x.n - 1) } : null)).catch((err) => console.error("intentos", err.message))));
  };
}

/** Borra los contadores vencidos (lo llama el revisor una vez por hora). */
export async function limpiar(ahora = Date.now()) {
  const { blobs } = await db().list({ prefix: PREFIJO });
  for (const b of blobs) {
    const v = await db().get(b.key, { type: "json" });
    if (!(v?.hasta > ahora)) await db().delete(b.key);
  }
}
