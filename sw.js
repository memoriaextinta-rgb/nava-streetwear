// Service worker de Seven: muestra los avisos de pedidos nuevos al local y atiende sus botones
// (Aceptar / Cancelar) sin abrir la app. No guarda nada en caché.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

const ICONO = "/img/icon-192.png";
const $m = (n) => "$" + Math.round(n).toLocaleString("es-AR");

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data.json(); } catch { d = { title: "Seven", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Seven", {
    body: d.body || "", icon: ICONO, badge: ICONO, tag: d.id || d.tag || "seven", renotify: true,
    requireInteraction: Boolean(d.id || d.fijo), vibrate: [300, 120, 300, 120, 300], data: d,
    actions: d.id ? [{ action: "aceptar", title: "✅ Aceptar" }, { action: "cancelar", title: d.pagado ? "❌ Cancelar y devolver" : "❌ Cancelar" }] : [],
  }));
});

// Avisa a las pantallas abiertas del panel para que se actualicen.
const refrescar = () => self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => cs.forEach((c) => c.postMessage("seven:recargar")));

async function responder(accion, d) {
  let titulo, cuerpo;
  try {
    const r = await fetch("/api/notif", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + d.token }, body: JSON.stringify({ accion }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { titulo = `#${d.corto} · No se pudo`; cuerpo = j.error || "Abrí el panel para ver el pedido."; }
    else if (accion === "aceptar") { titulo = `#${d.corto} · Pedido aceptado ✅`; cuerpo = "Ya figura «En preparación». Abrí el panel para pedir repartidor."; }
    else {
      titulo = `#${d.corto} · Pedido cancelado`;
      const dv = j.devolucion;
      cuerpo = dv?.estado === "ok" ? `Le devolvimos ${$m(dv.monto)} al cliente por Mercado Pago.`
        : dv?.estado === "error" ? `No se pudo devolver el pago (${dv.motivo}) Entrá al panel para reintentar.`
        : "Avisale al cliente por WhatsApp.";
    }
  } catch { titulo = `#${d.corto} · Sin conexión`; cuerpo = "No se pudo hacer. Abrí el panel para ver el pedido."; }
  await self.registration.showNotification(titulo, { body: cuerpo, icon: ICONO, badge: ICONO, tag: d.id, renotify: true, data: {} });
  await refrescar();
}

self.addEventListener("notificationclick", (e) => {
  const n = e.notification, d = n.data || {};
  n.close();
  if ((e.action === "aceptar" || e.action === "cancelar") && d.token) return e.waitUntil(responder(e.action, d));
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    const destino = ["/admin", "/reparto"].includes(d.url) ? d.url : "/local";
    const c = cs.find((x) => new URL(x.url).pathname === destino);
    return c ? c.focus() : self.clients.openWindow(destino);
  }));
});
