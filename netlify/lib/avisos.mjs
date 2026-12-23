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

async function enviar(slug, datos) {
  const { blobs } = await db().list({ prefix: `push/${slug}/` });
  if (!blobs.length) return 0;
  const v = await claves();
  const opts = { vapidDetails: { subject: process.env.URL || "https://seven-curuzu.netlify.app", publicKey: v.publicKey, privateKey: v.privateKey }, TTL: 3600, urgency: "high", timeout: 8000 };
  const res = await Promise.all(blobs.map(async (b) => {
    const s = await db().get(b.key, { type: "json" }); if (!s) return 0;
    try { await webpush.sendNotification(s, JSON.stringify(datos), opts); return 1; }
    catch (err) {
      // 404/410: el celular ya no acepta avisos (se desinstaló o se quitó el permiso).
      if (err.statusCode === 404 || err.statusCode === 410) await db().delete(b.key);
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
      body: `${p.cliente.nombre} · ${cant} producto${cant === 1 ? "" : "s"} · ${p.aConfirmar ? "precio a confirmar" : $m(p.subtotal)}${p.pagado ? " · pagado con MP" : ""}\n${p.entrega === "envio" ? `Envío a ${p.direccion}` : p.entrega === "mesa" ? `🍽️ Mesa ${p.mesa}` : "Retira en el local"}`,
      id: p.id, corto: p.id.slice(-4).toUpperCase(), pagado: Boolean(p.pagado),
      token: makeToken("notif", p.id, p.slug),
    });
  } catch (err) { console.error("aviso de pedido", err); }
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

/** Avisa al local que el cliente pidió cancelar un pedido pagado, con el botón para aceptar y devolver. */
export async function avisarSolicitud(p, recordatorio = false) {
  try {
    await enviar(p.slug, {
      title: `${recordatorio ? "⏰ Sin responder: cancelación" : "↩️ Piden cancelar el pedido"} #${p.id.slice(-4).toUpperCase()}`,
      body: `${p.cliente.nombre} quiere cancelar.${p.cancelacion?.motivo ? ` «${p.cancelacion.motivo}».` : ""} Si aceptás, le devolvemos ${$m(p.subtotal + (p.tarifa || 0))}.`,
      id: p.id, corto: p.id.slice(-4).toUpperCase(), pagado: true, cancelacion: true,
      token: makeToken("notif", p.id, p.slug),
    });
  } catch (err) { console.error("aviso de solicitud de cancelación", err); }
}

/** Avisa al admin que un local no responde una cancelación. */
export async function avisarSolicitudDemorada(p, min) {
  try {
    await enviar(ADMIN_PUSH, {
      title: `⚠️ ${p.local?.nombre || p.slug} no responde una cancelación`,
      body: `${p.cliente.nombre} pidió cancelar el pedido #${p.id.slice(-4).toUpperCase()} hace ${min} minutos. Llamá al local o cancelalo desde el panel.`,
      tag: "canc-" + p.id, url: "/admin", fijo: true,
    });
  } catch (err) { console.error("aviso de cancelación demorada", err); }
}

/** Avisa al local que se canceló un pedido (sin botones): lo canceló el cliente o, con `auto`, se canceló solo. */
export async function avisarCancelado(p, auto = false) {
  try {
    const dev = p.devolucion?.estado === "ok" ? ` Le devolvimos ${$m(p.devolucion.monto)} por Mercado Pago.` : "";
    await enviar(p.slug, {
      title: `❌ Pedido #${p.id.slice(-4).toUpperCase()} cancelado`,
      body: auto ? `Se canceló solo porque no lo aceptaste en 15 minutos.${dev} No lo prepares.` : `${p.cliente.nombre} canceló su pedido.${dev} No lo prepares.`,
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
      body: `El pedido #${p.id.slice(-4).toUpperCase()} no fue aceptado en 15 minutos.${p.devolucion?.estado === "ok" ? " La plata se devolvió sola." : p.pagado ? " Revisá la devolución en el panel." : ""}`,
      tag: "auto-" + p.id, url: "/admin",
    });
  } catch (err) { console.error("aviso de cancelación automática", err); }
}

/** Aviso de prueba para que el dueño vea que le llegan. */
export const probar = (slug) => enviar(slug, slug.startsWith("_rep_")
  ? { title: "Seven · aviso de prueba", body: "¡Listo! Te vamos a avisar cuando te ofrezcamos un pedido.", url: "/reparto" }
  : slug === ADMIN_PUSH
  ? { title: "Seven · aviso de prueba", body: "¡Listo! Te vamos a avisar si un local tarda más de 5 minutos en aceptar un pedido.", url: "/admin" }
  : { title: "Seven · aviso de prueba", body: "¡Listo! Así te van a llegar los pedidos nuevos." });
