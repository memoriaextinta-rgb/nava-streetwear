// Pedidos: creación con precios del servidor, vistas según quién mira (cliente, local, repartidor) y cambios de estado.
import { db, fail, randomId, str, timeId } from "./base.mjs";
import { abierto, ajustes, linea, locales, repartidoresPara, tarifaDe, ubicacion, visible } from "./datos.mjs";
import { avisarPedido } from "./avisos.mjs";
import { cuenta, devolver, pagoAprobado, verDevolucion } from "./mp.mjs";

const key = (id) => `pedidos/${id}`;
/** Pedidos que esperan repartidor; los revisa vigia.mjs cada minuto. */
export const VIGIA_REP = "vigiarep/";
export const ESTADOS = {
  pago_pendiente: "Esperando el pago", nuevo: "Pedido recibido", preparando: "En preparación",
  buscando: "Buscando repartidor", asignado: "Repartidor asignado", listo: "Listo para retirar",
  en_camino: "En camino", entregado: "Entregado", cancelado: "Cancelado",
};

export const leer = (id) => (/^[0-9a-z]{15}$/.test(id) ? db().getWithMetadata(key(id), { type: "json" }) : null);

/**
 * Guarda solo si nadie lo cambió desde que se leyó (dos repartidores no pueden tomar el mismo pedido).
 * `etag` null = pedido nuevo. Sin etag de lectura (el emulador local no lo da) se guarda sin condición.
 */
export async function guardar(p, etag) {
  const r = await db().setJSON(key(p.id), p, etag === null ? { onlyIfNew: true } : etag ? { onlyIfMatch: etag } : {});
  if (r && r.modified === false) fail(409, "El pedido cambió recién. Actualizá y volvé a intentar.");
}

/** Arma el pedido con la carta guardada: el navegador solo manda qué productos, cuántos y la opción. */
export async function crear(b) {
  const [locs, aj] = await Promise.all([locales(), ajustes()]);
  const l = locs.find((x) => x.slug === str(b.slug, 40) && visible(x));
  if (!l) fail(404, "Ese local ya no está en la app.");
  // Todo pedido se paga antes con Mercado Pago: sin cuenta conectada el local no vende (salvo desde la mesa).
  const mp = await cuenta(l.slug);
  if (!mp && (l.dueno || b.mesa == null)) fail(409, `${l.nombre} no está tomando pedidos en este momento.`);
  if (!abierto(l)) fail(409, l.pausado ? `${l.nombre} no está tomando pedidos en este momento.` : `${l.nombre} está cerrado ahora.`);
  const lines = Array.isArray(b.items) ? b.items.slice(0, 40) : [];
  if (!lines.length) fail(400, "Agregá al menos un producto.");
  const items = lines.map((x) => linea(l, x || {}));
  if (items.some((x) => !x)) fail(400, "Un producto del pedido ya no está disponible. Actualizá la página.");
  const aConfirmar = items.some((x) => !(x.precio > 0));
  const subtotal = items.reduce((a, x) => a + x.precio * x.q, 0);
  if (b.mesa != null) return crearMesa(b, l, items, aConfirmar, subtotal);
  if (aConfirmar) fail(400, `«${items.find((x) => !(x.precio > 0)).nombre}» todavía no tiene precio, así que no se puede pagar ni pedir. Sacalo del pedido para seguir.`);
  if (l.pedidoMinimo && subtotal < l.pedidoMinimo) fail(400, `El pedido mínimo en ${l.nombre} es de $${l.pedidoMinimo.toLocaleString("es-AR")}.`);
  const c = b.cliente || {};
  const nombre = str(c.nombre, 60), wa = str(c.wa, 20).replace(/\D/g, "");
  if (nombre.length < 2) fail(400, "Escribí tu nombre.");
  if (wa.length < 8) fail(400, "Escribí tu WhatsApp con característica, sin 0 ni 15.");
  const retiro = b.entrega === "retiro";
  if (retiro && !l.retiro) fail(400, "Este local no tiene retiro: elegí envío a domicilio.");
  let zona = null, direccion = "";
  if (!retiro) {
    zona = aj.zonas.find((z) => z.id === b.zona);
    if (!zona) fail(400, "Elegí tu zona para calcular el envío.");
    direccion = str(b.direccion, 140);
    if (direccion.length < 4) fail(400, "Escribí la dirección de entrega.");
  }
  // Pedido grande: van 2 repartidores y cada uno cobra el envío de la zona.
  const cupos = zona ? repartidoresPara(aj, subtotal) : 1;
  const p = {
    id: timeId(), k: randomId(10), slug: l.slug,
    local: { nombre: l.nombre, direccion: l.direccion, whatsapp: l.whatsapp, ubic: l.ubic || null, kiosco: l.kiosco === true },
    creado: new Date().toISOString(), items, subtotal, aConfirmar,
    entrega: retiro ? "retiro" : "envio", zona, envio: zona ? zona.envio * cupos : 0, envioRep: zona ? zona.envio : 0, cupos,
    cliente: { nombre, wa }, direccion, ubic: retiro ? null : ubicacion(b.ubic), referencia: str(b.referencia, 140), nota: str(b.nota, 300),
    // La comida se paga siempre antes, con Mercado Pago; el envío, por transferencia al alias del repartidor.
    pagoEnvio: "transferencia",
    pago: "mp", pagado: false, mpFee: 0, tarifa: tarifaDe(aj, subtotal),
    estado: "pago_pendiente", reparto: null, rep: null, rep2: null,
    historial: [{ e: "pago_pendiente", t: Date.now() }],
  };
  // Al local se le avisa recién cuando el pago está aprobado (verificarPago).
  await guardar(p, null);
  return { p, mp };
}

/** Pedido desde una mesa del local: sin envío ni datos obligatorios; se paga al final, con toda la cuenta. */
async function crearMesa(b, l, items, aConfirmar, subtotal) {
  const n = Number(b.mesa);
  if (!(Number.isInteger(n) && n >= 1 && n <= (l.mesas || 0))) fail(400, `${l.nombre} no tiene esa mesa en la app. Pedile al mozo.`);
  const c = b.cliente || {};
  const nombre = str(c.nombre, 60).length >= 2 ? str(c.nombre, 60) : `Mesa ${n}`;
  const p = {
    id: timeId(), k: randomId(10), slug: l.slug,
    local: { nombre: l.nombre, direccion: l.direccion, whatsapp: l.whatsapp, ubic: l.ubic || null, kiosco: l.kiosco === true },
    creado: new Date().toISOString(), items, subtotal, aConfirmar,
    entrega: "mesa", mesa: n, zona: null, envio: 0, envioRep: 0, cupos: 1,
    cliente: { nombre, wa: str(c.wa, 20).replace(/\D/g, "") }, direccion: "", ubic: null, referencia: "", nota: str(b.nota, 300),
    pagoEnvio: "efectivo", pago: "mesa", pagado: false, mpFee: 0, tarifa: 0,
    estado: "nuevo", reparto: null, rep: null, rep2: null,
    historial: [{ e: "nuevo", t: Date.now() }],
  };
  await guardar(p, null);
  await avisarPedido(p);
  return { p, mp: null };
}

export const conFee = async (p, fee) => { const r = await leer(p.id); r.data.mpFee = fee; await guardar(r.data, r.etag); };

/** Si el pedido espera el pago, consulta a Mercado Pago y lo pasa a «nuevo» cuando está aprobado. */
export async function verificarPago(id) {
  const r = await leer(id); if (!r) return null;
  let p = r.data;
  // Pagó después de que el local canceló: se le devuelve solo.
  const tarde = p.estado === "cancelado" && p.pago === "mp" && !p.pagado && Date.now() - new Date(p.creado) < 6 * 3600e3;
  if (p.estado !== "pago_pendiente" && !tarde) return p;
  const c = await cuenta(p.slug); if (!c) return p;
  const pago = await pagoAprobado(p, c);
  if (!pago) return p;
  p = tarde ? { ...p, pagado: true, pagoId: String(pago.id) }
    : { ...p, pagado: true, pagoId: String(pago.id), estado: "nuevo", historial: [...p.historial, { e: "nuevo", t: Date.now() }] };
  try { await guardar(p, r.etag); } catch { return (await leer(id)).data; }
  if (tarde) return devolverPago(id);
  await avisarPedido(p);
  return p;
}

/**
 * Devuelve el pago de un pedido cancelado y deja anotado el resultado en `devolucion`
 * ({estado: "ok" | "error", monto, motivo}). Si ya se devolvió, no hace nada.
 */
export async function devolverPago(id) {
  for (let i = 0; i < 3; i++) {
    const r = await leer(id); if (!r) fail(404, "No encontramos ese pedido.");
    const p = r.data;
    if (p.estado !== "cancelado" || !p.pagado || !p.pagoId || p.devolucion?.estado === "ok") return p;
    const c = await cuenta(p.slug);
    const d = c ? await devolver(p, c) : null;
    p.devolucion = d ? { estado: "ok", monto: d.monto, id: d.id, t: Date.now(), rechazos: p.devolucion?.rechazos || 0 }
      : { estado: "error", rechazos: p.devolucion?.rechazos || 0, t: Date.now(), motivo: c ? "Mercado Pago no aceptó la devolución." : "El local desconectó Mercado Pago." };
    try { await guardar(p, r.etag); return p; } catch (err) { if (err.status !== 409) throw err; }
  }
  return (await leer(id)).data;
}

/** Consulta cómo quedó la devolución en Mercado Pago (hasta que figure aprobada) y lo anota en el pedido. */
export async function revisarDevolucion(p) {
  const d = p?.devolucion;
  if (p?.estado !== "cancelado" || d?.estado !== "ok" || !p.pagoId || d.real === "aprobada" || Date.now() - (d.visto || 0) < 10e3) return p;
  try {
    const c = await cuenta(p.slug), v = c && await verDevolucion(p, c); if (!v) return p;
    const r = await leer(p.id), q = r.data; if (q.devolucion?.estado !== "ok") return q;
    q.devolucion = v.estado === "rechazada"
      ? { estado: "error", t: Date.now(), rechazos: (q.devolucion.rechazos || 0) + 1, motivo: "Mercado Pago rechazó la devolución." }
      : { ...q.devolucion, real: v.estado, medio: v.medio, tarjeta: v.tarjeta, visto: Date.now() };
    await guardar(q, r.etag);
    return q;
  } catch (err) { console.error("consulta de devolución", err.message); return p; }
}

// Con transferencia, el cliente ve el alias del repartidor y su nombre completo para confirmar a quién le transfiere.
const repCliente = (p, r) => r ? { nombre: r.nombre.split(" ")[0], ...(p.pagoEnvio === "transferencia" && r.alias ? { alias: r.alias, titular: r.nombre } : {}) } : null;
/** El repartidor está en el pedido (el primero o, en un pedido grande, el segundo). */
export const esDelRep = (p, repId) => Boolean(repId) && (p.rep?.id === repId || p.rep2?.id === repId);

/** Lo que ve el cliente en el seguimiento. */
export const vistaCliente = (p) => ({
  id: p.id, estado: p.estado, estadoTxt: ESTADOS[p.estado], local: p.local, items: p.items, subtotal: p.subtotal,
  aConfirmar: p.aConfirmar, entrega: p.entrega, envio: p.envio, zona: p.zona?.nombre || "", pago: p.pago, pagado: p.pagado, tarifa: p.tarifa || 0,
  mesa: p.mesa || null, pagoEnvio: p.pagoEnvio || "efectivo", canceladoPor: p.canceladoPor || "", eta: p.eta || null, etaFalta: p.eta ? Math.round((p.eta - Date.now()) / 60000) : null, etaMin: p.etaMin || null, reparto: p.reparto || null,
  rep: repCliente(p, p.rep), rep2: repCliente(p, p.rep2), cupos: p.cupos || 1, envioRep: p.envioRep ?? p.envio,
  creado: p.creado, historial: p.historial,
  cancelacion: p.cancelacion ? { estado: p.cancelacion.estado, motivo: p.cancelacion.motivo, t: p.cancelacion.t } : null,
  devolucion: p.devolucion ? { estado: p.devolucion.estado, monto: p.devolucion.monto || 0, motivo: p.devolucion.motivo || "", real: p.devolucion.real || "", medio: p.devolucion.medio || "", tarjeta: p.devolucion.tarjeta || "", id: p.devolucion.id || "" } : null,
});

/** Lo que ve un repartidor: los datos del cliente solo cuando el pedido es suyo. */
export function vistaRep(p, repId) {
  const mio = esDelRep(p, repId), otro = p.rep?.id === repId ? p.rep2 : p.rep;
  return {
    id: p.id, estado: p.estado, estadoTxt: ESTADOS[p.estado], local: p.local, zona: p.zona?.nombre || "", envio: p.envioRep ?? p.envio, canceladoPor: p.canceladoPor || "",
    cantidad: p.items.reduce((a, x) => a + x.q, 0), creado: p.creado, mio, ofrecido: p.oferta === repId,
    // Pedido grande: van 2. El primero que lo toma es el principal (cobra la comida si no está pagada).
    dos: p.cupos === 2, faltaUno: p.cupos === 2 && !p.rep2, yaVa: p.cupos === 2 && p.rep ? p.rep.nombre.split(" ")[0] : "",
    principal: p.rep?.id === repId, companero: mio && otro ? { nombre: otro.nombre, wa: otro.wa } : null,
    ...(mio ? { cliente: p.cliente, direccion: p.direccion, ubic: p.ubic || null, referencia: p.referencia, nota: p.nota, items: p.items, pago: p.pago, pagado: p.pagado, subtotal: p.subtotal, aConfirmar: p.aConfirmar, pagoEnvio: p.pagoEnvio || "efectivo" } : {}),
  };
}

/** Últimos pedidos (los más nuevos primero). Con `filtro`, solo los que cumplen. */
export async function listar(filtro = () => true, max = 120) {
  const { blobs } = await db().list({ prefix: "pedidos/" });
  const keys = blobs.map((b) => b.key).sort().reverse().slice(0, 400);
  const out = [];
  for (let i = 0; i < keys.length && out.length < max; i += 20) {
    const ps = await Promise.all(keys.slice(i, i + 20).map((k) => db().get(k, { type: "json" })));
    for (const p of ps) if (p && filtro(p)) out.push(p);
  }
  return out.slice(0, max);
}

// Qué puede hacer cada uno según el estado. Cada entrada: estados de origen → estado nuevo.
const LOCAL = {
  // Con envío, al aceptarlo ya se buscan repartidores (van al local mientras se prepara).
  aceptar: [["nuevo"], "preparando", (p) => { if (p.entrega === "envio") { p.estado = "buscando"; p.reparto = "app"; } }],
  propio: [["nuevo", "preparando", "buscando"], "en_camino", (p) => { p.reparto = "propio"; p.rep = null; p.rep2 = null; unSolo(p); }],
  buscar: [["nuevo", "preparando"], "buscando", (p) => { p.reparto = "app"; }],
  listo: [["nuevo", "preparando"], "listo"],
  // Mesa: el mozo lo llevó a la mesa.
  servido: [["nuevo", "preparando"], "entregado"],
  entregado: [["en_camino", "listo", "asignado"], "entregado"],
  // El local puede cancelar hasta la entrega, también con el repartidor asignado o en camino.
  cancelar: [["pago_pendiente", "nuevo", "preparando", "buscando", "asignado", "en_camino", "listo"], "cancelado"],
};
// El cliente solo mientras el local no lo aceptó (después ya lo están preparando). El admin, siempre antes de la entrega.
const CLIENTE = { cancelar: [["pago_pendiente", "nuevo"], "cancelado"] };
const ADMIN = { cancelar: [["pago_pendiente", "nuevo", "preparando", "buscando", "asignado", "en_camino", "listo"], "cancelado"] };
const REP = {
  tomar: [["buscando"], "asignado"],
  en_camino: [["asignado"], "en_camino"],
  entregado: [["en_camino", "asignado"], "entregado"],
  soltar: [["asignado", "buscando"], "buscando"],
  // Pedido grande sin segundo repartidor: el que ya lo tomó lo lleva solo (el cliente paga un envío).
  solo: [["buscando"], "asignado"],
};
/** El cliente pidió cancelar un pedido pagado y el local todavía no respondió. */
export const cancelacionPendiente = (p) => p.cancelacion?.estado === "pendiente";
/** Solicitudes de cancelación sin responder; las revisa vigia.mjs cada minuto. */
export const VIGIA_CANC = "vigiacanc/";
const PUEDE_PEDIR = ["nuevo", "preparando", "buscando", "asignado", "listo"];

/**
 * El cliente cancela. Si no pagó, se cancela en el momento. Si pagó, queda una solicitud que el local
 * responde: al aceptarla (acción «cancelar») se devuelve todo, con la tarifa incluida.
 */
export async function cancelarCliente(id, motivo) {
  // Por si pagó recién y el aviso de Mercado Pago todavía no llegó.
  const visto = await verificarPago(id); if (!visto) fail(404, "No encontramos ese pedido.");
  if (!visto.pagado) return accion(id, "cliente", "cancelar");
  const r = await leer(id), p = r.data;
  if (cancelacionPendiente(p)) return p;
  if (p.entrega === "mesa") fail(409, "Los pedidos de la mesa se cancelan con el mozo.");
  if (p.cancelacion) fail(409, "El local ya respondió tu pedido de cancelación. Escribile por WhatsApp.");
  if (!PUEDE_PEDIR.includes(p.estado)) fail(409, p.estado === "en_camino" ? "Tu pedido ya está en camino: no se puede cancelar desde la app. Escribile al local por WhatsApp." : `El pedido está «${ESTADOS[p.estado]}» y ya no se puede cancelar.`);
  p.cancelacion = { estado: "pendiente", motivo: str(motivo, 200), t: Date.now() };
  p.oferta = null;
  await guardar(p, r.etag);
  await db().setJSON(VIGIA_CANC + id, { t: Date.now() });
  return p;
}

/** El local no acepta la cancelación: el pedido sigue. Si todavía no lo había aceptado, no puede negarse. */
export async function rechazarCancelacion(id, slug) {
  const r = await leer(id); if (!r || r.data.slug !== slug) fail(404, "No encontramos ese pedido.");
  const p = r.data;
  if (!cancelacionPendiente(p)) fail(409, "Este pedido no tiene una cancelación para responder. Actualizá la pantalla.");
  if (p.estado === "nuevo") fail(409, "Todavía no aceptaste este pedido: tenés que aceptar la cancelación.");
  p.cancelacion = { ...p.cancelacion, estado: "rechazada", respondida: Date.now() };
  await guardar(p, r.etag);
  // Vuelve a la búsqueda de repartidor con el reloj en cero.
  if (p.estado === "buscando") await db().setJSON(VIGIA_REP + p.id, { t: Date.now(), ofrecidos: [p.rep?.id].filter(Boolean) });
  return p;
}

/** Pasa un pedido grande a uno de un solo repartidor: un solo envío. */
function unSolo(p) { if (p.cupos === 2) { p.cupos = 1; p.envio = p.envioRep ?? p.envio; } }
// «auto»: el revisor de cada minuto (vigia.mjs), con los mismos permisos que el admin.
const TABLAS = { local: LOCAL, rep: REP, cliente: CLIENTE, admin: ADMIN, auto: ADMIN };

const MINUTOS = new Set([15, 20, 30, 45]);

/**
 * Aplica una acción validando estado y dueño. `extra.min`: al tomar un pedido, en cuántos minutos
 * el repartidor estima entregarlo (se le muestra al cliente).
 */
export async function accion(id, quien, acc, actor, extra = {}) {
  const r = await leer(id); if (!r) fail(404, "No encontramos ese pedido.");
  const p = structuredClone(r.data);
  const tabla = TABLAS[quien];
  const t = tabla[acc]; if (!t) fail(400, "Acción desconocida.");
  if (quien === "local" && p.slug !== actor) fail(403, "Ese pedido es de otro local.");
  if (quien === "rep" && acc !== "tomar" && !esDelRep(p, actor.id)) fail(403, "Ese pedido lo tiene otro repartidor.");
  if (quien === "rep" && acc === "tomar" && esDelRep(p, actor.id)) fail(409, "Ya tomaste este pedido: esperá al otro repartidor.");
  if (quien === "rep" && acc === "solo" && (p.cupos !== 2 || p.rep?.id !== actor.id || p.rep2)) fail(409, "Este pedido ya no espera a otro repartidor. Actualizá la pantalla.");
  if (quien === "local" && acc === "servido" && p.entrega !== "mesa") fail(400, "Este pedido no es de una mesa.");
  if (quien === "local" && acc === "listo" && p.entrega !== "retiro") fail(400, "Este pedido es con envío.");
  if (quien === "local" && (acc === "buscar" || acc === "propio") && p.entrega !== "envio") fail(400, "Este pedido es para retirar en el local.");
  if (!t[0].includes(p.estado)) fail(409, quien === "cliente" && acc === "cancelar"
    ? "El local ya aceptó tu pedido y lo está preparando: para cancelarlo, escribile por WhatsApp."
    : `El pedido está «${ESTADOS[p.estado]}». Actualizá la pantalla.`);
  const pide = cancelacionPendiente(p);
  if (pide && quien === "local" && acc !== "cancelar") fail(409, "El cliente pidió cancelar este pedido. Primero respondé la cancelación.");
  if (pide && quien === "rep" && acc === "tomar") fail(409, "El cliente pidió cancelar este pedido. Elegí otro.");
  p.estado = t[1]; t[2]?.(p);
  if (p.estado === "cancelado") p.canceladoPor = pide && quien === "local" ? "cliente" : quien;
  // Cancelado = solicitud aceptada; si el repartidor lo entregó igual, la solicitud queda cerrada.
  if (pide && p.estado === "cancelado") p.cancelacion = { ...p.cancelacion, estado: "aceptada", respondida: Date.now() };
  if (pide && p.estado === "entregado") p.cancelacion = { ...p.cancelacion, estado: "vencida", respondida: Date.now() };
  if (quien === "rep" && acc === "tomar" && !actor.alias) fail(400, "Antes de tomar pedidos cargá tu alias de Mercado Pago (arriba en tu pantalla).");
  if (quien === "rep" && acc === "tomar") {
    const yo = { id: actor.id, nombre: actor.nombre, wa: actor.wa, alias: actor.alias };
    const min = MINUTOS.has(Number(extra.min)) ? Number(extra.min) : 20, eta = Date.now() + min * 60e3;
    // Pedido grande: el primero lo toma y sigue buscando al segundo; con el segundo queda asignado.
    if (p.cupos === 2 && !p.rep) { p.rep = yo; p.estado = "buscando"; }
    else if (p.cupos === 2) p.rep2 = yo;
    else p.rep = yo;
    // Al cliente se le muestra cuándo llega el último de los dos.
    if (!p.eta || eta > p.eta) { p.eta = eta; p.etaMin = min; }
    p.oferta = null;
  }
  if (quien === "rep" && acc === "solo") unSolo(p);
  if (quien === "rep" && acc === "soltar") {
    // Si suelta uno de los dos, el otro queda como principal y se busca a alguien más.
    if (p.rep2?.id === actor.id) p.rep2 = null; else { p.rep = p.rep2 || null; p.rep2 = null; }
    if (!p.rep) { p.eta = null; p.etaMin = null; }
  }
  if (p.estado !== "buscando") p.oferta = null;
  p.historial.push({ e: p.estado, t: Date.now() });
  await guardar(p, r.etag);
  // Pedido esperando repartidor: lo anota para que el revisor se lo ofrezca a alguien si nadie lo toma.
  if (p.estado === "buscando") await db().setJSON(VIGIA_REP + p.id, { t: Date.now(), ofrecidos: [p.rep?.id].filter(Boolean) });
  return p.estado === "cancelado" && p.pagado ? devolverPago(p.id) : p;
}

