// Tarifas que no pasan por Mercado Pago. Local solo efectivo: las cobra el local. Local directo: las cobra el
// repartidor (se anotan como «rep_<id>»). Después se las pasan a Seven.
// Cada pedido entregado deja una anotación; cuando pagan, el admin la salda y queda el comprobante.
import { db, fail, timeId } from "./base.mjs";

const pre = (slug = "") => `deuda/${slug ? slug + "/" : ""}`;

/** Con qué nombre se anota lo que debe un repartidor (los locales no pueden tener «_»). */
export const deRep = (id) => "rep_" + id;

/** Anota la tarifa que hay que pasarle a Seven por un pedido entregado. Nunca corta la entrega. */
export async function anotarDeuda(p) {
  if (!(p.pago === "efectivo" || p.directo) || !(p.tarifa > 0)) return;
  const quien = p.directo && p.rep ? deRep(p.rep.id) : p.slug;
  for (let i = 0; i < 3; i++) {
    try { await db().setJSON(pre(quien) + p.id, { monto: p.tarifa, t: Date.now() }); return; }
    catch (err) { console.error("deuda", p.id, err); }
  }
}

/** Lo que debe cada local: { slug: { total, n, desde, ids } }. Con `slug`, solo ese. */
export async function deudas(slug = "") {
  const { blobs } = await db().list({ prefix: pre(slug) });
  const out = {};
  await Promise.all(blobs.map(async ({ key }) => {
    const d = await db().get(key, { type: "json" }); if (!d) return;
    const [, s, id] = key.split("/"), x = (out[s] ||= { total: 0, n: 0, desde: d.t, ids: [] });
    x.total += d.monto; x.n++; x.desde = Math.min(x.desde, d.t); x.ids.push(id);
  }));
  return out;
}

/** El local o el repartidor le pagó a Seven: salda solo los pedidos que el admin tenía en pantalla (los que entraron después siguen debiéndose). */
export async function saldar(slug, ids) {
  if (!/^[a-z0-9_-]{1,40}$/.test(slug)) fail(400, "Nombre inválido.");
  const pedidos = [...new Set(Array.isArray(ids) ? ids.map(String) : [])].filter((x) => /^[0-9a-z]{15}$/.test(x)).slice(0, 2000);
  const hay = (await Promise.all(pedidos.map(async (id) => [id, await db().get(pre(slug) + id, { type: "json" })]))).filter(([, d]) => d);
  if (!hay.length) fail(409, "Eso ya estaba cobrado. Actualizá la pantalla.");
  const total = hay.reduce((a, [, d]) => a + d.monto, 0);
  await db().setJSON(`cobrado/${slug}/${timeId()}`, { t: Date.now(), total, ids: hay.map(([id]) => id) });
  await Promise.all(hay.map(([id]) => db().delete(pre(slug) + id)));
  return { total, n: hay.length };
}
