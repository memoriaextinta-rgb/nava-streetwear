// Rangos especiales por cuenta de Google (en broma). Se guardan aparte, en privado; solo los ve el dueño de la cuenta.
import { db, str } from "./base.mjs";

const EMBLEMAS = new Set(["hoja"]);

/** Rango de la cuenta, o null. */
export async function rangoDe(c) {
  if (!c?.email) return null;
  const x = ((await db().get("rangos", { type: "json" })) || {})[c.email.toLowerCase()];
  return x?.texto ? { texto: str(x.texto, 40), emblema: EMBLEMAS.has(x.emblema) ? x.emblema : "" } : null;
}
