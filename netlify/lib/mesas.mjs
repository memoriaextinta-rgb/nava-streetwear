// Modo mesa: el cliente escanea el QR de su mesa, pide (puede pedir varias veces), llama al mozo y paga
// la cuenta al final. Cada mesa guarda su cuenta abierta: los pedidos que se sumaron, los llamados al mozo
// y los links de pago que se generaron. Al pagar (por Mercado Pago o al mozo) se cierra y empieza una nueva.
import { db, fail, randomId } from "./base.mjs";
import { ajustes, locales, tarifaDe, visible } from "./datos.mjs";
import { avisarMesa } from "./avisos.mjs";
import { cuenta as cuentaMp, pagoAprobado, preferencia } from "./mp.mjs";
import { ESTADOS, guardar as guardarPedido, leer as leerPedido } from "./pedidos.mjs";

const key = (slug, n) => `mesas/${slug}/${n}`;
/** Tras pagar, la mesa muestra «cuenta pagada» unos minutos y después queda limpia para los próximos. */
const MOSTRAR_PAGADA = 15 * 60e3;
const LLAMADO_ESPERA = 20e3;
const nuevaCuenta = () => ({ id: randomId(6), abierta: Date.now(), pedidos: [], cobros: [] });

/** Valida que el local tenga esa mesa. Devuelve el local. */
export async function localConMesa(slug, n) {
  const l = (await locales()).find((x) => x.slug === slug && visible(x));
  if (!l) fail(404, "Ese local ya no está en la app.");
  if (!(Number.isInteger(n) && n >= 1 && n <= (l.mesas || 0))) fail(404, `${l.nombre} no tiene esa mesa en la app. Pedile al mozo.`);
  return l;
}

const leer = (slug, n) => db().getWithMetadata(key(slug, n), { type: "json" });

/** Lee, cambia y guarda la mesa sin pisar cambios de otro celular de la misma mesa. */
async function cambiar(slug, n, fn) {
  for (let i = 0; i < 5; i++) {
    const r = await leer(slug, n);
    const m = r?.data || { slug, n, cuenta: nuevaCuenta(), llamado: null, ultima: null };
    const out = await fn(m);
    const res = await db().setJSON(key(slug, n), m, r ? (r.etag ? { onlyIfMatch: r.etag } : {}) : { onlyIfNew: true });
    if (!res || res.modified !== false) return out ?? m;
  }
  fail(409, "La mesa cambió recién. Probá de nuevo.");
}

/** Suma un pedido recién creado a la cuenta abierta de su mesa. */
export const agregar = (p) => cambiar(p.slug, p.mesa, (m) => { if (!m.cuenta.pedidos.includes(p.id)) m.cuenta.pedidos.push(p.id); });

async function pedidosDe(c) {
  return (await Promise.all(c.pedidos.map((id) => leerPedido(id)))).filter(Boolean).map((r) => r.data);
}
const cuentan = (ps) => ps.filter((p) => p.estado !== "cancelado");
const sumar = (ps) => cuentan(ps).reduce((a, p) => a + p.subtotal, 0);

/**
 * Cierra la cuenta: anota cómo se pagó, marca sus pedidos como pagados y pasa a una cuenta nueva
 * los pedidos que se sumaron después del link de pago (esos todavía se deben).
 */
async function cerrar(slug, n, pagados, ultima, cobro = null) {
  await cambiar(slug, n, (m) => {
    const resto = m.cuenta.pedidos.filter((id) => !pagados.includes(id));
    m.ultima = ultima; m.llamado = null;
    m.cuenta = { ...nuevaCuenta(), pedidos: resto };
  });
  // Sin pagoId: si el local cancela después un pedido de una cuenta pagada, no se devuelve la cuenta entera.
  // La tarifa se cobra una vez por cuenta: queda anotada en uno solo de sus pedidos, para las estadísticas.
  let mesaCobro = cobro ? { tarifa: cobro.tarifa || 0, fee: cobro.fee ?? cobro.tarifa ?? 0 } : null;
  for (const id of pagados) {
    const r = await leerPedido(id);
    if (r && !r.data.pagado && r.data.estado !== "cancelado") { try { await guardarPedido({ ...r.data, pagado: true, pagoVia: ultima.via, ...(mesaCobro ? { mesaCobro } : {}) }, r.etag); mesaCobro = null; } catch { /* lo cambió el local recién */ } }
  }
}

/** Si la mesa generó links de pago, consulta a Mercado Pago y cierra la cuenta si alguno está aprobado. */
export async function verificar(slug, n) {
  const r = await leer(slug, n); const m = r?.data;
  if (!m?.cuenta.cobros.length) return m || null;
  const c = await cuentaMp(slug); if (!c) return m;
  for (const cb of [...m.cuenta.cobros].reverse()) {
    const pago = await pagoAprobado({ id: cb.ref, subtotal: cb.subtotal, tarifa: cb.tarifa }, c);
    if (!pago) continue;
    // Otro celular de la misma mesa ya la cerró con este mismo pago.
    if (m.ultima?.pagoId === String(pago.id)) return m;
    await cerrar(slug, n, cb.pedidos, { t: Date.now(), via: "mp", total: cb.subtotal + cb.tarifa, pagoId: String(pago.id) }, cb);
    return (await leer(slug, n)).data;
  }
  return m;
}

/** Lo que ve el cliente en la mesa: sus pedidos, el total y si ya se pagó. */
export async function vista(l, n, mp) {
  const m = await verificar(l.slug, n);
  const ps = m ? await pedidosDe(m.cuenta) : [];
  const subtotal = sumar(ps), aj = await ajustes();
  const pendientes = cuentan(ps).filter((p) => p.estado === "nuevo").length;
  return {
    n, local: { slug: l.slug, nombre: l.nombre },
    pedidos: ps.map((p) => ({ id: p.id, estado: p.estado, estadoTxt: p.estado === "entregado" ? "Servido" : ESTADOS[p.estado], items: p.items, subtotal: p.subtotal, creado: p.creado, nombre: p.cliente.nombre })),
    subtotal, tarifa: mp ? tarifaDe(aj, subtotal) : 0, mp, pendientes,
    llamado: m?.llamado && Date.now() - m.llamado.t < 15 * 60e3 ? m.llamado : null,
    pagada: m?.ultima && Date.now() - m.ultima.t < MOSTRAR_PAGADA && !cuentan(ps).length ? { via: m.ultima.via, total: m.ultima.total } : null,
  };
}

/** El cliente llama al mozo (`mozo`) o pide la cuenta (`cuenta`). Un llamado cada 20 segundos por mesa. */
export async function llamar(l, n, motivo) {
  const mot = motivo === "cuenta" ? "cuenta" : "mozo";
  const ok = await cambiar(l.slug, n, (m) => {
    if (m.llamado && Date.now() - m.llamado.t < LLAMADO_ESPERA) return false;
    m.llamado = { motivo: mot, t: Date.now() }; return true;
  });
  if (!ok) fail(429, "Ya le avisamos al mozo. Esperá un momento.");
  await avisarMesa(l.slug, n, mot);
}

/** Link de pago de la cuenta completa con la tarifa de servicio (va a la cuenta de Mercado Pago del local). */
export async function pagar(l, n, origin) {
  const c = await cuentaMp(l.slug);
  if (!c) fail(409, `${l.nombre} cobra en la mesa: pedile la cuenta al mozo.`);
  await verificar(l.slug, n);
  const r = await leer(l.slug, n); if (!r) fail(409, "Todavía no pediste nada en esta mesa.");
  const ps = cuentan(await pedidosDe(r.data.cuenta));
  if (!ps.length) fail(409, "Todavía no pediste nada en esta mesa.");
  if (ps.some((p) => p.estado === "nuevo")) fail(409, "Esperá a que el local confirme tu último pedido y después pagá.");
  if (ps.some((p) => p.aConfirmar)) fail(409, "Hay un producto con precio a confirmar: pedile la cuenta al mozo.");
  const subtotal = sumar(ps), tarifa = tarifaDe(await ajustes(), subtotal);
  const cb = { ref: `mesa-${r.data.cuenta.id}-${randomId(3)}`, pedidos: ps.map((p) => p.id), subtotal, tarifa };
  const items = ps.flatMap((p) => p.items);
  const pref = await preferencia({ id: cb.ref, items, subtotal, tarifa }, c, origin, {
    volver: `${origin}/m/${l.slug}/${n}`, aviso: `${origin}/api/mp/webhook?m=${l.slug}.${n}`,
  });
  if (!pref?.url) fail(502, "Mercado Pago no respondió. Probá de nuevo en un momento.");
  cb.fee = pref.fee;
  await cambiar(l.slug, n, (m) => { m.cuenta.cobros = [...(m.cuenta.cobros || []), cb].slice(-6); });
  return pref.url;
}

/** Mesas con algo abierto, para el panel del local. Revisa también los pagos pendientes. */
export async function delLocal(l) {
  const { blobs } = await db().list({ prefix: `mesas/${l.slug}/` });
  const out = [];
  for (const b of blobs) {
    const n = Number(b.key.split("/").pop()); if (!(n >= 1 && n <= (l.mesas || 0))) continue;
    const m = await verificar(l.slug, n); if (!m) continue;
    const ps = cuentan(await pedidosDe(m.cuenta));
    const llamado = m.llamado && Date.now() - m.llamado.t < 60 * 60e3 ? m.llamado : null;
    const pagada = m.ultima && Date.now() - m.ultima.t < MOSTRAR_PAGADA ? m.ultima : null;
    if (!ps.length && !llamado && !pagada) continue;
    out.push({ n, total: sumar(ps), pedidos: ps.length, llamado, pagada: pagada && !ps.length ? { via: pagada.via, total: pagada.total, t: pagada.t } : null });
  }
  return out.sort((a, b) => a.n - b.n);
}

/** El mozo ya fue a la mesa. */
export const atendido = (l, n) => cambiar(l.slug, n, (m) => { m.llamado = null; });

/** El mozo cobró la cuenta (efectivo, tarjeta o transferencia): se cierra la mesa. */
export async function cobrada(l, n) {
  const r = await leer(l.slug, n);
  const ps = r ? cuentan(await pedidosDe(r.data.cuenta)) : [];
  if (!ps.length) fail(409, "Esa mesa no tiene nada para cobrar.");
  await cerrar(l.slug, n, ps.map((p) => p.id), { t: Date.now(), via: "mozo", total: sumar(ps) });
}
