// Mercado Pago por local: cada dueño conecta su cuenta (OAuth) a la aplicación de quien administra la app.
// La comida se cobra con la cuenta del local y la comisión (marketplace_fee) llega a la cuenta de la aplicación.
// Variables en Netlify: MP_CLIENT_ID, MP_CLIENT_SECRET y COMISION_PCT.
import crypto from "node:crypto";
import { db } from "./base.mjs";

export const MP_API = process.env.MP_API_URL || "https://api.mercadopago.com";
export const MP_AUTH = process.env.MP_AUTH_URL || "https://auth.mercadopago.com.ar/authorization";
const RENOVAR_DIAS = 15;

/** Porcentaje de comisión (0 a 50). 0 si no está configurado. */
export function comisionPct() {
  const n = Number(String(process.env.COMISION_PCT || "").replace(",", "."));
  return n > 0 && n <= 50 ? n : 0;
}
export const oauthListo = () => Boolean(process.env.MP_CLIENT_ID && process.env.MP_CLIENT_SECRET);
const key = (slug) => `mp/${slug}`;

async function pedirToken(slug, body) {
  const r = await fetch(`${MP_API}/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ client_id: process.env.MP_CLIENT_ID, client_secret: process.env.MP_CLIENT_SECRET, ...body }),
  });
  if (!r.ok) throw new Error(`Mercado Pago OAuth ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const d = await r.json();
  if (!d.access_token) throw new Error("Mercado Pago OAuth sin access_token");
  const c = {
    access_token: d.access_token, refresh_token: d.refresh_token || "", user_id: d.user_id || null,
    vence: Date.now() + (Number(d.expires_in) || 15552000) * 1000, conectada: new Date().toISOString(),
  };
  await db().setJSON(key(slug), c);
  return c;
}

/**
 * Link para que el dueño autorice su cuenta. El `state` guarda a qué local pertenece la vuelta y desde dónde
 * se pidió (`panel` o `link`, el link que manda el admin), para volver a la pantalla correcta.
 */
export async function linkConectar(slug, redirect_uri, desde = "panel") {
  const state = crypto.randomBytes(24).toString("hex");
  await db().setJSON(`mp-state/${state}`, { slug, desde, exp: Date.now() + 15 * 60 * 1000 });
  const u = new URL(MP_AUTH);
  u.search = new URLSearchParams({ client_id: process.env.MP_CLIENT_ID, response_type: "code", platform_id: "mp", state, redirect_uri }).toString();
  return u.toString();
}

/** Vuelta de Mercado Pago: valida el `state` y guarda la clave del local. Devuelve qué mostrar y dónde. */
export async function callback(q, redirect_uri) {
  const state = q.get("state") || "";
  if (!/^[0-9a-f]{48}$/.test(state)) return { est: "vencido", desde: "panel" };
  const st = await db().get(`mp-state/${state}`, { type: "json" });
  await db().delete(`mp-state/${state}`);
  const desde = st?.desde === "link" ? "link" : "panel";
  if (!st || st.exp < Date.now()) return { est: "vencido", desde };
  if (!q.get("code")) return { est: "cancelado", desde };
  try { await pedirToken(st.slug, { grant_type: "authorization_code", code: q.get("code"), redirect_uri }); }
  catch (err) { console.error(err); return { est: "error", desde }; }
  return { est: "ok", desde };
}

/** Cuenta conectada del local, renovada si está por vencer. null si no hay. */
export async function cuenta(slug) {
  const c = await db().get(key(slug), { type: "json" });
  if (!c?.access_token) return null;
  if (c.vence - Date.now() < RENOVAR_DIAS * 86400 * 1000 && c.refresh_token && oauthListo()) {
    try { return await pedirToken(slug, { grant_type: "refresh_token", refresh_token: c.refresh_token }); }
    catch (err) { console.error(err); if (c.vence <= Date.now()) return null; }
  }
  return c.vence > Date.now() ? c : null;
}
export const desconectar = (slug) => db().delete(key(slug));

/**
 * Crea el link de pago de la comida más la tarifa de servicio. El envío no va acá: se paga al repartidor.
 * La tarifa (y la comisión, si hay COMISION_PCT) va como marketplace_fee: el local recibe la comida completa.
 */
export async function preferencia(p, c, origin, urls = {}) {
  const tarifa = p.tarifa || 0;
  const pref = {
    items: [
      ...p.items.map((i) => ({ title: i.nombre.slice(0, 250), quantity: i.q, unit_price: i.precio, currency_id: "ARS" })),
      ...(tarifa ? [{ title: "Tarifa de servicio Seven", quantity: 1, unit_price: tarifa, currency_id: "ARS" }] : []),
    ],
    external_reference: p.id,
    notification_url: urls.aviso || `${origin}/api/mp/webhook?p=${p.id}`,
    back_urls: ["success", "pending", "failure"].reduce((o, k) => ({ ...o, [k]: urls.volver || `${origin}/pedido/${p.id}?k=${p.k}` }), {}),
    auto_return: "approved",
    statement_descriptor: "SEVEN",
    // Pago en dos toques: sin cuotas ni efectivo por ticket (tarda horas y la comida no puede esperar),
    // y aprobado o rechazado en el momento (sin quedar «pendiente»).
    payment_methods: { excluded_payment_types: [{ id: "ticket" }, { id: "atm" }], installments: 1 },
    binary_mode: true,
  };
  const fee = tarifa + Math.round((p.subtotal * comisionPct()) / 100);
  if (fee) pref.marketplace_fee = fee;
  const r = await fetch(`${MP_API}/checkout/preferences`, {
    method: "POST", headers: { authorization: `Bearer ${c.access_token}`, "content-type": "application/json" }, body: JSON.stringify(pref),
  });
  if (!r.ok) { console.error("Mercado Pago", r.status, (await r.text()).slice(0, 500)); return null; }
  const d = await r.json();
  return { url: d.init_point || d.sandbox_init_point || "", fee: pref.marketplace_fee || 0 };
}

/**
 * Devuelve el pago completo del pedido al cliente (con la cuenta del local; la comisión vuelve junto con el pago).
 * La clave de idempotencia evita devolver dos veces si se reintenta. null si Mercado Pago no la aceptó.
 */
export async function devolver(p, c) {
  const h = { authorization: `Bearer ${c.access_token}` };
  const url = `${MP_API}/v1/payments/${encodeURIComponent(p.pagoId)}`;
  const r = await fetch(`${url}/refunds`, {
    method: "POST", headers: { ...h, "content-type": "application/json", "x-idempotency-key": `seven-devolucion-${p.id}${p.devolucion?.rechazos ? `-${p.devolucion.rechazos}` : ""}` }, body: "{}",
  });
  if (r.ok) { const d = await r.json(); return { id: String(d.id || ""), monto: Number(d.amount) || p.subtotal + (p.tarifa || 0) }; }
  console.error("Mercado Pago devolución", r.status, (await r.text()).slice(0, 300));
  // Si ya estaba devuelto (por ejemplo, desde la app de Mercado Pago), cuenta como hecho.
  const g = await fetch(url, { headers: h });
  if (g.ok) { const x = await g.json(); if (x.status === "refunded") return { id: "", monto: Number(x.transaction_amount_refunded) || p.subtotal + (p.tarifa || 0) }; }
  return null;
}

/**
 * Cómo está de verdad la devolución en Mercado Pago: {estado: "aprobada" | "proceso" | "rechazada", medio, tarjeta}.
 * Que Mercado Pago reciba el pedido de devolución no alcanza: puede quedar en proceso o rechazarse. null si no respondió.
 */
export async function verDevolucion(p, c) {
  const r = await fetch(`${MP_API}/v1/payments/${encodeURIComponent(p.pagoId)}`, { headers: { authorization: `Bearer ${c.access_token}` } });
  if (!r.ok) { console.error("Mercado Pago consulta de devolución", r.status); return null; }
  const x = await r.json(), rs = x.refunds || [];
  const mia = rs.find((y) => String(y.id) === p.devolucion?.id) || rs.at(-1);
  // Manda el estado de la devolución; el del pago solo se usa si Mercado Pago no la detalla.
  const st = mia?.status || (x.status === "refunded" ? "approved" : "");
  const estado = st === "approved" ? "aprobada" : ["rejected", "cancelled"].includes(st) ? "rechazada" : "proceso";
  // Lo que informa Mercado Pago, sin interpretar: sirve para un reclamo si la plata no aparece.
  const detalle = {
    pago: String(x.status || ""), pagoDetalle: String(x.status_detail || ""), cobrado: x.transaction_amount ?? null, devuelto: x.transaction_amount_refunded ?? null,
    devolucion: String(mia?.status || ""), alPagador: mia?.amount_refunded_to_payer ?? null, ajuste: mia?.adjustment_amount ?? null,
    modo: String(mia?.refund_mode || ""), motivo: String(mia?.reason || ""), origen: String(mia?.source?.type || ""), fecha: String(mia?.date_created || ""), cantidad: rs.length,
  };
  return { estado, detalle, medio: String(x.payment_type_id || ""), tarjeta: String(x.card?.last_four_digits || "").slice(0, 4) };
}

/** ¿El pedido tiene un pago aprobado? Busca en la cuenta del local por la referencia del pedido. */
export async function pagoAprobado(p, c) {
  const r = await fetch(`${MP_API}/v1/payments/search?external_reference=${encodeURIComponent(p.id)}&sort=date_created&criteria=desc`, {
    headers: { authorization: `Bearer ${c.access_token}` },
  });
  if (!r.ok) { console.error("Mercado Pago búsqueda", r.status); return null; }
  const d = await r.json();
  return (d.results || []).find((x) => x.status === "approved" && Math.round(Number(x.transaction_amount)) >= p.subtotal + (p.tarifa || 0)) || null;
}
