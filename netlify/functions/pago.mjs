// POST (público) { items: [{ id, q }] } → { url } de pago de Mercado Pago.
// Los precios se recalculan acá con el catálogo guardado: el navegador solo manda qué productos y cuántos.
// Requiere la variable MP_ACCESS_TOKEN en Netlify y Mercado Pago activado desde el panel.
import { dataStore, handle, json } from "../lib/common.mjs";
import { MP_API, comisionPct, cuentaConectada } from "../lib/mpcuenta.mjs";
const SIZES = ["Simple", "Doble", "Triple"];

function catalogo(state) {
  const all = {};
  const add = (i) => {
    if (!i || i.oculto) return;
    const ops = Array.isArray(i.opciones) ? i.opciones : null;
    all[i.id] = { nombre: ops ? `${i.nombre} ${ops[0]}` : i.nombre, precio: Number(i.precio) || 0, efectivo: i.efectivo === true };
    (i.tamanos || []).forEach((pr, k) => { all[`${i.id}~${k + 1}`] = { nombre: `${i.nombre} ${(ops || SIZES)[k + 1] || ""}`.trim(), precio: Number(pr) || 0, efectivo: i.efectivo === true }; });
  };
  (state.promos || []).forEach(add);
  (state.categorias || []).forEach((c) => (c.items || []).forEach(add));
  return all;
}

export default handle(async (req) => {
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);
  // Con la cuenta conectada por OAuth se cobra la comisión; si no, se usa la clave cargada a mano (sin comisión).
  const cuenta = await cuentaConectada();
  // Si la web cobra comisión, solo se aceptan pagos con la cuenta conectada (así la comisión no se saltea).
  const exigeCuenta = comisionPct() > 0 && Boolean(process.env.MP_CLIENT_ID && process.env.MP_CLIENT_SECRET);
  const token = cuenta?.access_token || (exigeCuenta ? "" : process.env.MP_ACCESS_TOKEN);
  const state = await dataStore().get("state", { type: "json" });
  const pg = state?.pagos;
  if (!token || !pg?.mp) return json({ error: "Esta tienda todavía no activó Mercado Pago. Elegí otra forma de pago." }, 503);
  let body = {};
  try { body = await req.json(); } catch {}
  const lines = Array.isArray(body.items) ? body.items.slice(0, 40) : [];
  if (!lines.length) return json({ error: "Agregá al menos un producto." }, 400);
  const rate = pg.moneda === "USD" ? Number(pg.cotizacion) : 1;
  if (!(rate > 0)) return json({ error: "La tienda no cargó la cotización del dólar. Pagá por transferencia o consultá por WhatsApp." }, 503);
  const all = catalogo(state);
  const items = [];
  for (const l of lines) {
    const x = all[String(l?.id || "")];
    const q = Math.max(1, Math.min(30, Math.round(Number(l?.q) || 1)));
    if (!x) return json({ error: "Un producto del pedido ya no está disponible. Actualizá la página." }, 400);
    if (x.efectivo) return json({ error: `«${x.nombre}» es una promo solo en efectivo: sacala del pedido para pagar online.` }, 400);
    if (!(x.precio > 0)) return json({ error: `«${x.nombre}» es a consultar: pedilo por WhatsApp para saber el precio.` }, 400);
    items.push({ title: x.nombre.slice(0, 250), quantity: q, unit_price: Math.round(x.precio * rate), currency_id: "ARS" });
  }
  const origin = process.env.URL || new URL(req.url).origin;
  const pref = {
    items,
    back_urls: { success: `${origin}/?pago=ok`, pending: `${origin}/?pago=pendiente`, failure: `${origin}/?pago=error` },
    auto_return: "approved",
  };
  const total = items.reduce((a, i) => a + i.unit_price * i.quantity, 0);
  if (cuenta && comisionPct()) pref.marketplace_fee = Math.round((total * comisionPct()) / 100);
  const r = await fetch(`${MP_API}/checkout/preferences`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(pref),
  });
  if (!r.ok) {
    console.error("Mercado Pago", r.status, (await r.text()).slice(0, 500));
    return json({ error: "Mercado Pago no respondió. Probá de nuevo o pagá por transferencia." }, 502);
  }
  const d = await r.json();
  const url = d.init_point || d.sandbox_init_point;
  if (!url) return json({ error: "Mercado Pago no devolvió el link de pago. Probá de nuevo." }, 502);
  return json({ url, total });
});

export const config = { path: "/api/pago" };
