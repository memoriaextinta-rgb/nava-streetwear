// Pedidos: creación con precios del servidor, vistas según quién mira (cliente, local, repartidor) y cambios de estado.
import { db, fail, randomId, str, timeId } from "./base.mjs";
import { abierto, ajustes, linea, locales, pagosDe, repartidoresPara, tarifaDe, ubicacion, visible } from "./datos.mjs";
import { avisarCancelado, avisarCanceladoRep, avisarCliente, avisarNuevoDirecto, avisarPagado, avisarPedido, avisarTransferido, olvidarCliente } from "./avisos.mjs";
import { cuenta, pagoAprobado } from "./mp.mjs";
import { anotarDeuda } from "./deudas.mjs";
import { todos } from "./repartidores.mjs";

const key = (id) => `pedidos/${id}`;
/** Pedidos que esperan repartidor; los revisa vigia.mjs cada minuto. */
export const VIGIA_REP = "vigiarep/";
/** Pedidos aceptados que esperan el pago; también los revisa vigia.mjs. */
export const VIGIA_PAGO = "vigiapago/";
/** Cuánto tiene el cliente para pagar desde que el local acepta. */
export const PLAZO_PAGO = 10 * 60e3;
/** Pedidos directos en su primer minuto; vigia.mjs los pasa a los repartidores si nadie tiene la app abierta. */
export const VIGIA_ESPERA = "vigiaespera/";
/** Local directo: cuánto tiene el cliente para arrepentirse. Después pasa a los repartidores y ya no lo puede cancelar. */
const ESPERA = Number(process.env.ESPERA_CANCELAR_MS) || 60e3;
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
  if (aj.pausaTotal) fail(409, `${l.nombre} no está tomando pedidos en este momento.`);
  // Los pedidos se pagan antes con Mercado Pago: sin cuenta conectada el local no vende (salvo desde la mesa o si es solo efectivo).
  const mp = await cuenta(l.slug);
  if (!mp && !l.efectivo && !l.directo && (l.dueno || b.mesa == null)) fail(409, `${l.nombre} no está tomando pedidos en este momento.`);
  if (!abierto(l)) fail(409, l.pausado ? `${l.nombre} no está tomando pedidos en este momento.` : `${l.nombre} está cerrado ahora.`);
  const lines = Array.isArray(b.items) ? b.items.slice(0, 40) : [];
  if (!lines.length) fail(400, "Agregá al menos un producto.");
  const items = lines.map((x) => linea(l, x || {}));
  if (items.some((x) => !x)) fail(400, "Un producto del pedido ya no está disponible. Actualizá la página.");
  const aConfirmar = items.some((x) => !(x.precio > 0));
  const subtotal = items.reduce((a, x) => a + x.precio * x.q, 0);
  // El cliente manda el total que vio: si el local cambió un precio mientras tanto, se le avisa antes de pedir.
  if (b.visto != null && Number(b.visto) !== subtotal) fail(409, `${l.nombre} cambió un precio recién. Revisá el nuevo total y volvé a tocar el botón.`);
  if (b.mesa != null) return crearMesa(b, l, items, aConfirmar, subtotal);
  // Si el local cambió la forma de cobro mientras el cliente armaba el pedido, se le avisa antes de pedir.
  const pagos = pagosDe(l), pago = b.pago == null ? pagos[0] : pagos.includes(b.pago) ? b.pago : "";
  if (!pago) fail(409, `${l.nombre} cambió la forma de pago recién. Revisala y volvé a tocar el botón.`);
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
    // La comida se paga con Mercado Pago cuando el local acepta (nadie paga un pedido que no le van a hacer); el envío, por transferencia al alias del repartidor.
    // Local solo efectivo: se paga todo junto (comida, tarifa y envío) al recibirlo.
    pagoEnvio: pago === "efectivo" ? "efectivo" : "transferencia",
    ...(l.directo ? { directo: true, cobro: { alias: l.alias, titular: l.titular } } : {}),
    pago, pagado: false, mpFee: 0, tarifa: tarifaDe(aj, subtotal),
    // Local directo: no usa Seven, así que nadie lo tiene que aceptar: pasado el minuto para cancelar, va derecho a los repartidores (liberar).
    ...(l.directo ? { salta: Date.now() + ESPERA } : {}),
    estado: "nuevo", reparto: l.directo ? "app" : null, rep: null, rep2: null,
    historial: [{ e: "nuevo", t: Date.now() }],
  };
  await guardar(p, null);
  if (l.directo) await db().setJSON(VIGIA_ESPERA + p.id, { t: Date.now() });
  else await avisarPedido(p);
  return p;
}

/** Pedido directo al que ya se le pasó el minuto para cancelar y todavía no salió a los repartidores. */
export const vencido = (p, ahora = Date.now()) => p.directo === true && p.estado === "nuevo" && (p.salta || 0) <= ahora;
/**
 * Pasa a los repartidores un pedido directo con el minuto cumplido. Lo llaman la pantalla del cliente, la de los
 * repartidores y el revisor: el primero que guarda es el único que avisa.
 */
export async function liberar(id, ahora = Date.now()) {
  const r = await leer(id); if (!r) return null;
  const p = r.data;
  if (!vencido(p, ahora)) return p;
  p.estado = "buscando"; p.historial.push({ e: "buscando", t: Date.now() });
  try { await guardar(p, r.etag); } catch { return (await leer(id)).data; }
  await vigilarRep(p);
  await avisarNuevoDirecto(p, (await todos()).filter((x) => x.estado === "activo" && x.alias).map((x) => x.id));
  return p;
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
  return p;
}

export const conFee = async (p, fee) => { const r = await leer(p.id); if (r.data.mpFee === fee) return; r.data.mpFee = fee; await guardar(r.data, r.etag); };

/** Si el pedido (ya aceptado) espera el pago, consulta a Mercado Pago y lo pasa a preparación cuando está aprobado. */
export async function verificarPago(id) {
  const r = await leer(id); if (!r) return null;
  let p = r.data;
  if (vencido(p)) return liberar(id);
  // Pagó después de que el pedido se canceló: el local le debe el reembolso.
  const tarde = p.estado === "cancelado" && p.pago === "mp" && !p.pagado && Date.now() - new Date(p.creado) < 6 * 3600e3;
  if (p.estado !== "pago_pendiente" && !tarde) return p;
  const c = await cuenta(p.slug); if (!c) return p;
  const pago = await pagoAprobado(p, c);
  if (!pago) return p;
  const estado = p.entrega === "envio" ? "buscando" : "preparando";
  p = tarde ? { ...p, pagado: true, pagoId: String(pago.id), devolucion: reembolso(p) }
    : { ...p, pagado: true, pagoId: String(pago.id), estado, reparto: p.entrega === "envio" ? "app" : null, historial: [...p.historial, { e: estado, t: Date.now() }] };
  try { await guardar(p, r.etag); } catch { return (await leer(id)).data; }
  if (tarde) { await avisarCancelado(p, "tarde"); return p; }
  if (estado === "buscando") await vigilarRep(p);
  await avisarPagado(p);
  return p;
}

/**
 * Un pedido pagado que se cancela lo reembolsa el local, por transferencia y hablándolo por WhatsApp: solo la
 * comida. La tarifa de Seven no se devuelve (se avisa antes de pagar). Acá queda anotado cuánto debe el local.
 */
const reembolso = (p) => ({ estado: "pendiente", via: "local", monto: p.subtotal, t: Date.now() });

/** El cliente avisa que ya transfirió (local directo). Es solo un aviso: el local tiene que ver la plata en su cuenta. */
export async function transferido(id) {
  const r = await leer(id), p = r.data;
  if (!p.directo || p.pago !== "transferencia" || !["asignado", "en_camino"].includes(p.estado)) fail(409, "Este pedido no espera una transferencia. Actualizá la pantalla.");
  if (p.transferido) return p;
  p.transferido = Date.now();
  await guardar(p, r.etag);
  await avisarTransferido(p);
  return p;
}

/** El repartidor ya volvió al local con la plata (o con la comida) de un pedido directo. */
export async function volvio(id, repId) {
  const r = await leer(id); if (!r) fail(404, "No encontramos ese pedido.");
  const p = r.data;
  if (p.rep?.id !== repId) fail(403, "Ese pedido lo tiene otro repartidor.");
  if (!p.vuelta) fail(409, "Eso ya estaba marcado. Actualizá la pantalla.");
  p.vuelta = ""; p.volvio = Date.now();
  await guardar(p, r.etag);
  return p;
}

/** El local marca que ya le transfirió el reembolso al cliente. */
export async function reembolsado(id, slug) {
  const r = await leer(id); if (!r || r.data.slug !== slug) fail(404, "No encontramos ese pedido.");
  const p = r.data;
  if (p.devolucion?.via !== "local" || p.devolucion.estado !== "pendiente") fail(409, "Este pedido no tiene un reembolso pendiente. Actualizá la pantalla.");
  p.devolucion = { ...p.devolucion, estado: "ok", hecho: Date.now() };
  await guardar(p, r.etag);
  return p;
}

// Con transferencia, el cliente ve el alias del repartidor y su nombre completo para confirmar a quién le transfiere.
const repCliente = (p, r) => r ? { nombre: r.nombre.split(" ")[0], ...(p.pagoEnvio === "transferencia" && r.alias ? { alias: r.alias, titular: r.nombre } : {}) } : null;
/** El repartidor está en el pedido (el primero o, en un pedido grande, el segundo). */
export const esDelRep = (p, repId) => Boolean(repId) && (p.rep?.id === repId || p.rep2?.id === repId);

/** Lo que ve el cliente en el seguimiento. */
export const vistaCliente = (p) => ({
  id: p.id, estado: p.estado, estadoTxt: ESTADOS[p.estado], local: p.local, items: p.items, subtotal: p.subtotal,
  aConfirmar: p.aConfirmar, entrega: p.entrega, envio: p.envio, zona: p.zona?.nombre || "", pago: p.pago, pagado: p.pagado, tarifa: p.tarifa || 0,
  mesa: p.mesa || null, pagoEnvio: p.pagoEnvio || "efectivo", canceladoPor: p.canceladoPor || "", pagoFalta: p.estado === "pago_pendiente" && p.pagarAntes ? Math.max(0, Math.ceil((p.pagarAntes - Date.now()) / 60e3)) : null, eta: p.eta || null, etaFalta: p.eta ? Math.round((p.eta - Date.now()) / 60000) : null, etaMin: p.etaMin || null, reparto: p.reparto || null,
  // El alias del local se muestra recién cuando un repartidor tomó el pedido: antes no hay que transferir nada.
  directo: p.directo === true, cancelaFalta: p.directo && p.estado === "nuevo" ? Math.max(0, Math.ceil(((p.salta || 0) - Date.now()) / 1000)) : null, transferido: p.transferido || 0, cobro: p.directo && p.pago === "transferencia" && p.rep && ["asignado", "en_camino"].includes(p.estado) ? p.cobro : null,
  rep: repCliente(p, p.rep), rep2: repCliente(p, p.rep2), cupos: p.cupos || 1, envioRep: p.envioRep ?? p.envio,
  creado: p.creado, historial: p.historial,
  devolucion: p.devolucion ? { estado: p.devolucion.estado, via: p.devolucion.via || "mp", monto: p.devolucion.monto || 0, id: p.devolucion.id || "" } : null,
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
    directo: p.directo === true, vuelta: p.rep?.id === repId ? p.vuelta || "" : "",
    ...(mio ? { cobro: p.directo ? p.cobro : null, transferido: p.transferido || 0, repNombre: p.rep?.nombre || "", cliente: p.cliente, direccion: p.direccion, ubic: p.ubic || null, referencia: p.referencia, nota: p.nota, items: p.items, pago: p.pago, pagado: p.pagado, subtotal: p.subtotal, tarifa: p.tarifa || 0, aConfirmar: p.aConfirmar, pagoEnvio: p.pagoEnvio || "efectivo" } : {}),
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

/** Pedido esperando repartidor: lo anota para que el revisor se lo ofrezca a alguien si nadie lo toma. */
const vigilarRep = (p) => db().setJSON(VIGIA_REP + p.id, { t: Date.now(), ofrecidos: [p.rep?.id].filter(Boolean) });

// Qué puede hacer cada uno según el estado. Cada entrada: estados de origen → estado nuevo.
const LOCAL = {
  // Al aceptarlo se le pide el pago al cliente; recién pagado se prepara y se buscan repartidores (verificarPago).
  // Las mesas pagan al final: pasan derecho a preparación.
  aceptar: [["nuevo"], "preparando", (p) => { if (p.pago === "mp") { p.estado = "pago_pendiente"; p.pagarAntes = Date.now() + PLAZO_PAGO; }
    // En efectivo no hay pago que esperar: si es con envío, ya se le busca repartidor.
    else if (p.pago === "efectivo" && p.entrega === "envio") { p.estado = "buscando"; p.reparto = "app"; } }],
  propio: [["preparando", "buscando"], "en_camino", (p) => { p.reparto = "propio"; p.rep = null; p.rep2 = null; unSolo(p); }],
  buscar: [["preparando"], "buscando", (p) => { p.reparto = "app"; }],
  listo: [["preparando"], "listo"],
  // Mesa: el mozo lo llevó a la mesa.
  servido: [["nuevo", "preparando"], "entregado"],
  entregado: [["en_camino", "listo", "asignado"], "entregado"],
  // El local puede cancelar hasta la entrega, también con el repartidor asignado o en camino.
  cancelar: [["pago_pendiente", "nuevo", "preparando", "buscando", "asignado", "en_camino", "listo"], "cancelado"],
};
// El cliente solo antes de pagar: un pedido pagado no se cancela ni se devuelve por arrepentimiento. El admin, siempre antes de la entrega.
const CLIENTE = { cancelar: [["nuevo"], "cancelado"] };
const ADMIN = { cancelar: [["pago_pendiente", "nuevo", "preparando", "buscando", "asignado", "en_camino", "listo"], "cancelado"] };
const REP = {
  tomar: [["buscando"], "asignado"],
  en_camino: [["asignado"], "en_camino"],
  entregado: [["en_camino", "asignado"], "entregado"],
  soltar: [["asignado", "buscando"], "buscando"],
  // Local directo: el repartidor llegó y está cerrado o no tiene lo que pidieron.
  nohay: [["asignado"], "cancelado"],
  // El cliente no aparece o no paga: la comida vuelve al local.
  norecibe: [["en_camino"], "cancelado"],
  // Pedido grande sin segundo repartidor: el que ya lo tomó lo lleva solo (el cliente paga un envío).
  solo: [["buscando"], "asignado"],
};
/** Pasa un pedido grande a uno de un solo repartidor: un solo envío. */
function unSolo(p) { if (p.cupos === 2) { p.cupos = 1; p.envio = p.envioRep ?? p.envio; } }
// «auto»: el revisor de cada minuto (vigia.mjs), con los mismos permisos que el admin. «pago»: el revisor, cuando el cliente no pagó a tiempo.
const TABLAS = { local: LOCAL, rep: REP, cliente: CLIENTE, admin: ADMIN, auto: ADMIN, pago: { cancelar: [["pago_pendiente"], "cancelado"] } };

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
  // Ya cobró su envío y la tarifa: si lo suelta, el próximo repartidor no cobraría.
  if (quien === "rep" && acc === "soltar" && p.transferido) fail(409, "El cliente ya te transfirió: para dejar este pedido, hablá con Seven.");
  if (quien === "rep" && (acc === "nohay" || acc === "norecibe") && (!p.directo || p.rep?.id !== actor.id)) fail(403, "Este pedido no lo podés cancelar vos.");
  if (quien === "rep" && acc === "solo" && (p.cupos !== 2 || p.rep?.id !== actor.id || p.rep2)) fail(409, "Este pedido ya no espera a otro repartidor. Actualizá la pantalla.");
  if (quien === "local" && acc === "aceptar" && p.directo) fail(409, "Este pedido va directo a los repartidores: no hace falta aceptarlo.");
  if (quien === "local" && acc === "servido" && p.entrega !== "mesa") fail(400, "Este pedido no es de una mesa.");
  if (quien === "local" && acc === "listo" && p.entrega !== "retiro") fail(400, "Este pedido es con envío.");
  if (quien === "local" && (acc === "buscar" || acc === "propio") && p.entrega !== "envio") fail(400, "Este pedido es para retirar en el local.");
  if (quien === "cliente" && acc === "cancelar" && p.pagado) fail(409, "Este pedido ya está pagado, así que no se puede cancelar. Si tenés un problema, escribile al local por WhatsApp.");
  // Local directo: el cliente cancela solo durante el primer minuto, antes de que les llegue a los repartidores.
  if (!t[0].includes(p.estado) || (quien === "cliente" && vencido(p))) fail(409, p.directo && quien === "cliente" ? p.estado === "cancelado" ? "Este pedido ya está cancelado." : "Ya pasó el minuto para cancelar: tu pedido ya está con los repartidores." : quien === "cliente" && acc === "cancelar"
    ? p.estado === "pago_pendiente" ? "El local ya aceptó tu pedido, así que no se puede cancelar desde acá. Si no lo vas a querer, no lo pagues: se cancela solo."
    : "El local ya aceptó tu pedido y lo está preparando: para cancelarlo, escribile por WhatsApp."
    : `El pedido está «${ESTADOS[p.estado]}». Actualizá la pantalla.`);
  p.estado = t[1]; t[2]?.(p);
  if (p.estado === "cancelado") p.canceladoPor = acc === "norecibe" ? "norecibe" : quien;
  // Local directo en efectivo: entrega la comida sin cobrar. Al repartidor le queda volver con la plata (o con la comida, si no se entregó).
  if (p.directo && p.pago === "efectivo" && p.rep && r.data.estado === "en_camino" && p.estado !== "en_camino") p.vuelta = p.estado === "entregado" ? "plata" : "comida";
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
  if (p.estado === "cancelado" && p.pagado) p.devolucion = reembolso(p);
  p.historial.push({ e: p.estado, t: Date.now() });
  await guardar(p, r.etag);
  if (p.estado === "buscando") await vigilarRep(p);
  if (p.estado === "pago_pendiente") { await db().setJSON(VIGIA_PAGO + p.id, { t: Date.now() }); await avisarCliente(p); }
  if (p.pago === "efectivo" || p.directo) {
    // Local directo: se le avisa cuando ya hay repartidor.
    if (acc === "aceptar" || (p.directo && p.estado === "asignado" && r.data.estado === "buscando")) await avisarCliente(p);
    if (p.estado === "entregado") { await anotarDeuda(p); await olvidarCliente(p.id).catch((err) => console.error(err)); }
  }
  if (p.estado === "cancelado" && quien !== "cliente") { await avisarCliente(p); await avisarCanceladoRep(p); }
  return p;
}

