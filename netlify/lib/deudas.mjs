// Tarifas de pedidos en efectivo: las cobra el local y se las debe a Seven hasta que el admin las marca como pagadas.
import { db } from "./base.mjs";

const DEBE = "deuda/", PAGO = "deudapaga/";
const VER_PAGADAS = 7 * 864e5;
const fechaAR = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit" });

/** Anota la tarifa de un pedido en efectivo recién entregado. Cada pedido se anota una sola vez. */
export async function anotar(p) {
  if (p.pago !== "efectivo" || p.estado !== "entregado" || !(p.tarifa > 0)) return;
  await db().setJSON(`${DEBE}${p.slug}/${p.id}`, { id: p.id, slug: p.slug, monto: p.tarifa, dia: fechaAR.format(new Date()) }, { onlyIfNew: true });
}

async function leerTodas(prefix) {
  const keys = (await db().list({ prefix })).blobs.map((b) => b.key), out = [];
  for (let i = 0; i < keys.length; i += 25) out.push(...await Promise.all(keys.slice(i, i + 25).map((k) => db().get(k, { type: "json" }))));
  return out.filter(Boolean);
}

/** Agrupa por local y día (el más nuevo primero). `ids` son los pedidos que entran en cada monto. */
function porDia(deudas) {
  const m = new Map();
  for (const d of deudas) {
    const k = `${d.slug}|${d.dia}`, x = m.get(k) || { slug: d.slug, dia: d.dia, monto: 0, ids: [] };
    x.monto += d.monto; x.ids.push(d.id); m.set(k, x);
  }
  return [...m.values()].sort((a, b) => b.dia.localeCompare(a.dia));
}

/** Lo que debe un local, por día. */
export const delLocal = async (slug) => porDia(await leerTodas(`${DEBE}${slug}/`));

/** Lo que deben todos y lo que se marcó como pagado en los últimos días (para poder deshacerlo). */
export async function todas(ahora = Date.now()) {
  const [debe, pago] = await Promise.all([leerTodas(DEBE), leerTodas(PAGO)]);
  // Si quedó en los dos lados por un corte a mitad de camino, vale que ya pagó.
  const ya = new Set(pago.map((d) => d.id));
  return { pendientes: porDia(debe.filter((d) => !ya.has(d.id))), pagadas: porDia(pago.filter((d) => ahora - d.pagada < VER_PAGADAS)) };
}

/** Marca (o desmarca) como pagados justo esos pedidos: los que entraron después siguen pendientes. */
export async function marcar(slug, ids, pagada) {
  const [de, a] = pagada ? [DEBE, PAGO] : [PAGO, DEBE];
  let n = 0;
  for (const id of ids) {
    const d = await db().get(`${de}${slug}/${id}`, { type: "json" }); if (!d) continue;
    const { pagada: _, ...base } = d;
    await db().setJSON(`${a}${slug}/${id}`, pagada ? { ...base, pagada: Date.now() } : base);
    await db().delete(`${de}${slug}/${id}`); n++;
  }
  return n;
}
