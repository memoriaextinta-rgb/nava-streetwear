// Revisa los pedidos que el local todavía no aceptó: le repite el aviso al local cada 2 minutos y,
// a los 5, avisa una vez al admin. Después de 30 minutos deja de insistir.
import { db } from "./base.mjs";
import { avisarDemora, avisarPedido, VIGIA } from "./avisos.mjs";

const CADA = 2 * 60e3, DEMORA = 5 * 60e3, OLVIDAR = 30 * 60e3;

/** Una pasada (corre cada minuto). Devuelve cuántos avisos mandó. */
export async function revisar(ahora = Date.now()) {
  const { blobs } = await db().list({ prefix: VIGIA });
  let n = 0;
  for (const b of blobs) {
    const id = b.key.slice(VIGIA.length);
    const [v, p] = await Promise.all([db().get(b.key, { type: "json" }), db().get("pedidos/" + id, { type: "json" })]);
    const edad = ahora - (v?.t || 0);
    if (!v || !p || p.estado !== "nuevo" || edad > OLVIDAR) { await db().delete(b.key); continue; }
    const tocan = Math.floor(edad / CADA);
    if (tocan > (v.avisos || 0)) { await avisarPedido(p, true); v.avisos = tocan; n++; }
    if (edad >= DEMORA && !v.admin) { await avisarDemora(p, Math.floor(edad / 60e3)); v.admin = true; n++; }
    await db().setJSON(b.key, v);
  }
  return n;
}
