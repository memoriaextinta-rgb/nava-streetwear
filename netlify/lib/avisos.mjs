// Notificaciones al celular del local (Web Push). Las claves VAPID se crean solas la primera vez y quedan
// guardadas: no hace falta cargar nada en Netlify. Cada aviso lleva un pase firmado para aceptar o cancelar
// ese pedido desde los botones de la notificación, sin abrir el panel.
import crypto from "node:crypto";
import webpush from "web-push";
import { db, fail, makeToken, str } from "./base.mjs";

const VAPID = "cfg/vapid";
const subKey = (slug, endpoint) => `push/${slug}/${crypto.createHash("sha256").update(endpoint).digest("hex").slice(0, 24)}`;
const $m = (n) => "$" + Math.round(n).toLocaleString("es-AR");

async function claves() {
  const v = await db().get(VAPID, { type: "json" });
  if (v?.publicKey) return v;
  await db().setJSON(VAPID, webpush.generateVAPIDKeys(), { onlyIfNew: true });
  return db().get(VAPID, { type: "json" });
}
export const clavePublica = async () => (await claves()).publicKey;

/** Suscripción del navegador ({endpoint, keys}) validada, o null. */
function limpia(s) {
  const endpoint = str(s?.endpoint, 1000), p256dh = str(s?.keys?.p256dh, 200), auth = str(s?.keys?.auth, 100);
  if (!/^https:\/\//.test(endpoint) || !p256dh || !auth) return null;
  return { endpoint, keys: { p256dh, auth } };
}

export async function suscribir(slug, s) {
  const sub = limpia(s); if (!sub) fail(400, "Este navegador no dio una suscripción válida.");
  await db().setJSON(subKey(slug, sub.endpoint), { ...sub, t: Date.now() });
}
export const desuscribir = (slug, endpoint) => db().delete(subKey(slug, str(endpoint, 1000)));

/** Manda `datos` a los celulares de `slug` (con `endpoint`, solo a ese). Devuelve cuántos servicios de avisos lo aceptaron. */
async function enviar(slug, datos, endpoint = "") {
  const { blobs } = await db().list({ prefix: endpoint ? subKey(slug, endpoint) : `push/${slug}/` });
  if (!blobs.length) return 0;
  const v = await claves();
  const opts = { vapidDetails: { subject: process.env.URL || "https://seven-curuzu.netlify.app", publicKey: v.publicKey, privateKey: v.privateKey }, TTL: 3600, urgency: "high", timeout: 8000 };
  const res = await Promise.all(blobs.map(async (b) => {
    const s = await db().get(b.key, { type: "json" }); if (!s) return 0;
    try { await webpush.sendNotification(s, JSON.stringify(datos), opts); return 1; }
    catch (err) {
      // 404/410: el celular ya no acepta avisos (se desinstaló o se quitó el permiso). 403: se registró con otra clave.
      if ([403, 404, 410].includes(err.statusCode)) await db().delete(b.key);
      else console.error("push", err.statusCode || err.message);
      return 0;
    }
  }));
  return res.reduce((a, x) => a + x, 0);
}

/** Admin: sus celulares se guardan como un «local» con un nombre que ningún local puede tener. */
export const ADMIN_PUSH = "_admin";
/** Pedidos que esperan que el local los acepte; los revisa vigia.mjs cada minuto. */
export const VIGIA = "vigia/";

/**
 * Avisa al local que entró un pedido (o, con `recordatorio`, que sigue sin aceptarlo) y lo deja
 * anotado para el revisor. Nunca corta el flujo del pedido si el aviso falla.
 */
export async function avisarPedido(p, recordatorio = false) {
  try {
    if (!recordatorio) await db().setJSON(VIGIA + p.id, { t: Date.now() });
    const cant = p.items.reduce((a, x) => a + x.q, 0);
    await enviar(p.slug, {
      title: `${recordatorio ? "⏰ Sigue sin aceptar: pedido" : "🔔 Pedido nuevo"} #${p.id.slice(-4).toUpperCase()}`,
      body: `${p.cliente.nombre} · ${cant} producto${cant === 1 ? "" : "s"} · ${p.aConfirmar ? "precio a confirmar" : $m(p.subtotal)}${p.pagado ? " · pagado con MP" : p.pago === "efectivo" ? " · paga en efectivo" : ""}\n${p.entrega === "envio" ? `Envío a ${p.direccion}` : p.entrega === "mesa" ? `🍽️ Mesa ${p.mesa}` : "Retira en el local"}`,
      id: p.id, corto: p.id.slice(-4).toUpperCase(), pagado: Boolean(p.pagado),
      token: makeToken("notif", p.id, p.slug),
    });
  } catch (err) { console.error("aviso de pedido", err); }
}

/** Avisos de un pedido al cliente que los activó en el seguimiento: se guardan como un «local» propio. */
export const pedPush = (id) => "_ped_" + id;
export async function avisarCliente(p) {
  try {
    const n = `#${p.id.slice(-4).toUpperCase()}`, url = `/pedido/${p.id}?k=${p.k}`, tag = "mipedido-" + p.id;
    await enviar(pedPush(p.id), p.estado === "pago_pendiente"
      ? { title: `✅ ${p.local.nombre} aceptó tu pedido`, body: `Pagá ${$m(p.subtotal + (p.tarifa || 0))} ahora para que lo empiecen a preparar. Tenés 10 minutos.`, tag, url, fijo: true }
      : p.directo && p.estado !== "cancelado" ? p.pago === "transferencia"
        ? { title: `📲 Tu pedido ${n} ya tiene repartidor: transferí ahora`, body: `${$m(p.subtotal)} al local y ${$m((p.tarifa || 0) + (p.envio || 0))} por el envío y la tarifa. Tocá para ver los alias.`, tag, url, fijo: true }
        : { title: `🛵 ${p.rep?.nombre.split(" ")[0] || "Un repartidor"} va a buscar tu pedido ${n}`, body: `Pagás ${$m(p.subtotal + (p.tarifa || 0) + (p.envio || 0))} en efectivo cuando te llegue.`, tag, url }
      : p.estado !== "cancelado" ? { title: `✅ ${p.local.nombre} aceptó tu pedido`, body: `Ya lo están preparando. Pagás ${$m(p.subtotal + (p.tarifa || 0) + (p.envio || 0))} en efectivo ${p.entrega === "envio" ? "cuando te llegue" : "al retirarlo"}.`, tag, url }
      : { title: `❌ Tu pedido ${n} se canceló`, body: p.canceladoPor === "rep" ? `${p.local.nombre} estaba cerrado o no tenía lo que pediste. No pagás nada.` : "Tocá para ver el detalle.", tag, url });
  } catch (err) { console.error("aviso al cliente", err); }
}
/** Borra los avisos de un pedido que ya no los necesita. */
export async function olvidarCliente(id) {
  for (const b of (await db().list({ prefix: `push/${pedPush(id)}/` })).blobs) await db().delete(b.key);
}

/** Avisa al local que el cliente pagó: recién ahí se prepara. */
export async function avisarPagado(p) {
  try {
    await enviar(p.slug, {
      title: `💳 Pagado: prepará el pedido #${p.id.slice(-4).toUpperCase()}`,
      body: `${p.cliente.nombre} ya pagó ${$m(p.subtotal)}. ${p.entrega === "envio" ? "Estamos buscando un repartidor." : "Lo retira en el local."}`,
      tag: "pagado-" + p.id, url: "/local", fijo: true,
    });
  } catch (err) { console.error("aviso de pago", err); }
}

/** Avisa al local que una mesa llama al mozo o pide la cuenta. */
export async function avisarMesa(slug, n, motivo) {
  try {
    await enviar(slug, {
      title: motivo === "cuenta" ? `🧾 La mesa ${n} pide la cuenta` : `🙋 La mesa ${n} llama al mozo`,
      body: "Abrí el panel para marcarlo como atendido.", tag: `mesa-${n}`, url: "/local",
    });
  } catch (err) { console.error("aviso de mesa", err); }
}

/** Avisa al local que se canceló un pedido (sin botones): lo canceló el cliente, se canceló solo (`auto`), el cliente no pagó (`auto` = "pago"), lo canceló el admin (`auto` = "admin") o lo pagaron ya cancelado (`auto` = "tarde"). */
export async function avisarCancelado(p, auto = false) {
  try {
    const dev = p.devolucion ? ` Ya estaba pagado: transferile ${$m(p.devolucion.monto)} al cliente (entrá al panel).` : "";
    if (p.directo) {
      // Al admin ya le llega un aviso aparte cuando se cancela solo, y no hace falta si lo canceló él.
      if (!auto) await enviar(ADMIN_PUSH, { title: `❌ Pedido #${p.id.slice(-4).toUpperCase()} de ${p.local.nombre} cancelado`, body: `${p.cliente.nombre} lo canceló.`, tag: "cancelado-" + p.id, url: "/admin" });
      return;
    }
    await enviar(p.slug, {
      title: `❌ Pedido #${p.id.slice(-4).toUpperCase()} cancelado`,
      body: auto === "tarde" ? `${p.cliente.nombre} pagó un pedido que ya estaba cancelado.${dev} No lo prepares.` : auto === "pago" ? `${p.cliente.nombre} no pagó en 10 minutos. No lo prepares.` : auto === "admin" ? `Lo canceló Seven.${dev} No lo prepares.` : auto ? `Se canceló solo porque no lo aceptaste en 15 minutos.${dev} No lo prepares.` : `${p.cliente.nombre} canceló su pedido.${dev} No lo prepares.`,
    });
  } catch (err) { console.error("aviso de cancelación", err); }
}

/** Celulares de un repartidor: se guardan como un «local» propio. */
export const repPush = (id) => "_rep_" + id;

/** Le ofrece a un repartidor un pedido que nadie tomó. */
export async function ofrecerPedido(p, repId) {
  try {
    return await enviar(repPush(repId), {
      title: `🛵 Te ofrecemos un pedido de ${p.local?.nombre || "un local"}`,
      body: `Zona ${p.zona?.nombre || "—"} · ganás ${$m(p.envioRep ?? p.envio ?? 0)}.${p.cupos === 2 ? " Pedido grande: van 2 repartidores." : ""} Nadie lo tomó todavía: abrí Seven y tomalo.`,
      tag: "oferta-" + p.id, url: "/reparto", fijo: true,
    });
  } catch (err) { console.error("oferta a repartidor", err); return 0; }
}

/** Pedido nuevo de un local que no usa Seven: les avisa a todos los repartidores activos a la vez. */
export async function avisarNuevoDirecto(p, repIds) {
  try {
    await Promise.all(repIds.map((id) => enviar(repPush(id), {
      title: `🛵 Pedido nuevo de ${p.local.nombre}`,
      body: `Zona ${p.zona?.nombre || "—"} · ganás ${$m(p.envioRep ?? p.envio ?? 0)}.${p.pago === "efectivo" ? " Retirás, cobrás y volvés a pagarle al local." : ""} Abrí Seven y tomalo.`,
      tag: "oferta-" + p.id, url: "/reparto", fijo: true,
    })));
  } catch (err) { console.error("aviso a repartidores", err); }
}

/** Avisa a los repartidores que el cliente dice que ya transfirió. */
export async function avisarTransferido(p) {
  try {
    await Promise.all([p.rep, p.rep2].filter(Boolean).map((r) => enviar(repPush(r.id), { title: `📲 Pedido #${p.id.slice(-4).toUpperCase()}: el cliente ya transfirió`, body: `Fijate que te haya llegado lo tuyo y que ${p.local.nombre} vea la plata en su cuenta.`, tag: "transf-" + p.id, url: "/reparto", fijo: true })));
  } catch (err) { console.error("aviso de transferencia", err); }
}

/** Avisa a los repartidores que tenían el pedido que se canceló. */
export async function avisarCanceladoRep(p) {
  try {
    await Promise.all((["rep", "norecibe"].includes(p.canceladoPor) ? [p.rep2] : [p.rep, p.rep2]).filter(Boolean).map((r) => enviar(repPush(r.id), {
      title: `❌ Pedido #${p.id.slice(-4).toUpperCase()} cancelado`,
      body: `${p.canceladoPor === "local" ? `Lo canceló ${p.local?.nombre || "el local"}` : p.canceladoPor === "rep" ? "El local no lo pudo hacer" : p.canceladoPor === "norecibe" ? "El cliente no lo recibió" : "Lo canceló Seven"}. No lo lleves; si ya lo retiraste, devolvelo al local.`,
      tag: "cancelado-" + p.id, url: "/reparto", fijo: true,
    })));
  } catch (err) { console.error("aviso de cancelación al repartidor", err); }
}

/** Avisa al local y al admin que un pedido pagado sigue sin repartidor (`ultimo`: no se avisa más). */
export async function avisarSinRepartidor(p, min, ultimo = false) {
  const n = `#${p.id.slice(-4).toUpperCase()}`, hace = min < 60 ? `${min} minutos` : min < 120 ? "1 hora" : `${Math.floor(min / 60)} horas`;
  const falta = p.rep ? "le falta el segundo repartidor" : "no tiene repartidor", fin = ultimo ? " Es el último aviso." : "";
  try {
    await Promise.all([
      p.directo ? 0 : enviar(p.slug, { title: `🛵 El pedido ${n} ${falta}`, body: `Hace ${hace} que está pagado. Podés llevarlo vos («Lo llevo yo igual») o cancelarlo desde el panel.${fin}`, tag: "sinrep-" + p.id, url: "/local", fijo: true }),
      enviar(ADMIN_PUSH, { title: `⚠️ Pedido ${n} de ${p.local?.nombre || p.slug}: ${falta}`, body: `Hace ${hace} que espera. Conseguí un repartidor o ${p.directo ? "cancelalo y avisale al cliente" : "hablá con el local"}.${fin}`, tag: "sinrep-" + p.id, url: "/admin", fijo: true }),
    ]);
  } catch (err) { console.error("aviso sin repartidor", err); }
}

/** Mensaje escrito por el admin para un repartidor. Devuelve a cuántos celulares llegó. */
export const avisarRep = (repId, texto) => enviar(repPush(repId), { title: "🐈‍⬛ Mensaje de Seven", body: texto, tag: "mensaje-" + Date.now(), url: "/reparto", fijo: true });

/** Avisa al admin que un local lleva `min` minutos sin aceptar un pedido. */
export async function avisarDemora(p, min) {
  try {
    await enviar(ADMIN_PUSH, {
      title: `⚠️ ${p.local?.nombre || p.slug} no aceptó un pedido`,
      body: `El pedido #${p.id.slice(-4).toUpperCase()} lleva ${min} minutos sin aceptar. Llamá al local o cancelalo desde el panel.`,
      tag: "demora-" + p.id, url: "/admin", fijo: true,
    });
  } catch (err) { console.error("aviso de demora", err); }
}

/** Avisa al admin que un local se sumó desde la app y espera aprobación. */
export async function avisarNuevoLocal(l) {
  try {
    await enviar(ADMIN_PUSH, {
      title: `🏪 Nuevo local: ${l.nombre}`,
      body: `${l.tipo} · ${l.direccion}. Revisalo y aprobalo desde el panel (Locales).`,
      tag: "alta-" + l.slug, url: "/admin",
    });
  } catch (err) { console.error("aviso de alta", err); }
}

/** Avisa al admin que un pedido se canceló solo. */
export async function avisarAutoCancel(p) {
  try {
    await enviar(ADMIN_PUSH, {
      title: `❌ Se canceló solo un pedido de ${p.local?.nombre || p.slug}`,
      body: `El pedido #${p.id.slice(-4).toUpperCase()} ${p.directo ? "no consiguió repartidor en 45 minutos" : "no fue aceptado en 15 minutos"}.${p.devolucion ? ` El local le tiene que transferir ${$m(p.devolucion.monto)} al cliente.` : ""}`,
      tag: "auto-" + p.id, url: "/admin",
    });
  } catch (err) { console.error("aviso de cancelación automática", err); }
}

/** Aviso de prueba para que el dueño vea que le llegan. */
export const probar = (slug, endpoint = "") => enviar(slug, slug.startsWith("_rep_")
  ? { tag: "prueba-" + Date.now(), title: "Seven · aviso de prueba", body: "¡Listo! Te vamos a avisar cuando te ofrezcamos un pedido.", url: "/reparto" }
  : slug === ADMIN_PUSH
  ? { title: "Seven · aviso de prueba", body: "¡Listo! Te vamos a avisar si un local tarda más de 5 minutos en aceptar un pedido.", url: "/admin" }
  : { title: "Seven · aviso de prueba", body: "¡Listo! Así te van a llegar los pedidos nuevos." }, endpoint);
