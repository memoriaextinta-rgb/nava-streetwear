// Alta de locales desde la app: el dueño entra con Google (sin contraseña), carga los datos y queda
// adentro de su panel al instante. Los clientes no lo ven hasta que el admin lo aprueba.
import { fail, hashPw, makeToken, randomId, str } from "./base.mjs";
import { cambiarLocales, locales } from "./datos.mjs";

/** Locales por cuenta de Google y locales esperando aprobación a la vez: frenan altas en masa. */
const POR_CUENTA = 3;
const PENDIENTES_MAX = 30;
/** El dueño entra con Google cuando quiere, así que la sesión del panel puede durar más que la de 12 h. */
const SESION_HORAS = 30 * 24;

const slugDe = (nombre) => nombre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 36) || "local";

/** Sesión del panel para ese local. Se corta sola si el admin le cambia la contraseña. */
const sesionLocal = (l) => makeToken("local", l.slug, l.pw.hash.slice(0, 12), SESION_HORAS);

/** Crea el local de la cuenta `sub` (oculto hasta que lo apruebe el admin) y devuelve la sesión del panel. */
export async function sumar(sub, d) {
  const nombre = str(d?.nombre, 60), tipo = str(d?.tipo, 40), direccion = str(d?.direccion, 120);
  const whatsapp = str(d?.whatsapp, 20).replace(/\D/g, "");
  if (nombre.length < 3) fail(400, "Escribí el nombre del local.");
  if (!tipo) fail(400, "Elegí qué tipo de local es.");
  if (direccion.length < 4) fail(400, "Escribí la dirección del local.");
  if (whatsapp.length < 8) fail(400, "Escribí el WhatsApp del local, con característica.");
  if (d?.acepta !== true) fail(400, "Tenés que confirmar que sos el dueño o encargado.");
  let slug = "";
  const guardados = await cambiarLocales((ls) => {
    if (ls.filter((l) => l.dueno === sub).length >= POR_CUENTA) fail(409, `Una cuenta puede sumar hasta ${POR_CUENTA} locales. Escribinos si tenés más.`);
    if (ls.filter((l) => l.pendiente).length >= PENDIENTES_MAX) fail(429, "Hay muchos locales esperando revisión. Probá de nuevo en un rato.");
    const base = slugDe(nombre), usados = new Set(ls.map((l) => l.slug));
    slug = base;
    for (let i = 2; usados.has(slug); i++) slug = `${base}-${i}`;
    const l = {
      slug, nombre, tipo, direccion, whatsapp: whatsapp.length <= 10 ? "549" + whatsapp : whatsapp,
      descripcion: str(d?.descripcion, 200), horarioTexto: str(d?.horarioTexto, 80), kiosco: d?.kiosco === true,
      // Nadie conoce esta clave: solo hace falta para que el panel funcione igual que con los demás locales.
      pw: hashPw(randomId(24)), dueno: sub, pendiente: true, oculto: false, retiro: true, categorias: [],
    };
    ls.push(l);
  });
  const guardado = guardados.find((x) => x.slug === slug);
  return { local: guardado, token: sesionLocal(guardado), slug };
}

/** Locales de la cuenta `sub`, con lo justo para elegir a cuál entrar. */
export async function deCuenta(sub) {
  return (await locales()).filter((l) => l.dueno === sub)
    .map((l) => ({ slug: l.slug, nombre: l.nombre, logo: l.logo, color: l.color, pendiente: l.pendiente, oculto: l.oculto }));
}

/** Sesión del panel si `slug` es de la cuenta `sub`. */
export async function entrar(sub, slug) {
  const l = (await locales()).find((x) => x.slug === str(slug, 40) && x.dueno === sub);
  if (!l?.pw) fail(403, "Ese local no está a nombre de esta cuenta de Google.");
  return { token: sesionLocal(l), slug: l.slug };
}
