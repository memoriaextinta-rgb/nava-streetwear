// Service worker de Seven: muestra los avisos de pedidos nuevos al local y atiende sus botones
// (Aceptar / Cancelar) sin abrir la app. No guarda nada en caché.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

const ICONO = "/img/icon-192.png";

// Las páginas siempre salen de la red (no se guarda nada); sin conexión se muestra un aviso simple.
// Tener este manejador también hace que Android ofrezca «Instalar app».
const SIN_RED = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Seven</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0d0d0d;color:#f1f1f1;font:16px system-ui;text-align:center;padding:24px">
<div><img src="/img/icon-192.png" width="72" style="border-radius:18px"><h2>Sin conexión</h2><p>Revisá tu internet y volvé a intentar.</p>
<button onclick="location.reload()" style="font:600 16px system-ui;padding:12px 20px;border-radius:12px;border:0">Reintentar</button></div>`;
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(() => new Response(SIN_RED, { headers: { "content-type": "text/html; charset=utf-8" } })));
});
const $m = (n) => "$" + Math.round(n).toLocaleString("es-AR");

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data.json(); } catch { d = { title: "Seven", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Seven", {
    body: d.body || "", icon: ICONO, badge: ICONO, tag: d.id || d.tag || "seven", renotify: true,
    requireInteraction: Boolean(d.id || d.fijo), vibrate: [300, 120, 300, 120, 300], data: d,
    actions: d.cancelacion ? [{ action: "cancelar", title: "↩️ Aceptar y devolver" }] : d.id ? [{ action: "aceptar", title: "✅ Aceptar" }, { action: "cancelar", title: d.pagado ? "❌ Cancelar y devolver" : "❌ Cancelar" }] : [],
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
