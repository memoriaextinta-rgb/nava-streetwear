// POST (público): suma una visita, juegos vistos, agregados o un pedido iniciado. Solo guarda cuentas por día, nada personal.
// GET (con sesión): resumen de los últimos 30 días para el panel.
import { getStore } from "@netlify/blobs";
import { handle, isAuthorized, json } from "../lib/common.mjs";

const store = () => getStore({ name: "estadisticas", consistency: "strong" });
const ID = /^[a-z0-9-]{1,40}$/;
const FUENTES = new Set(["instagram", "whatsapp", "facebook", "google", "directo", "otro"]);
const MAX_KEYS = 300;

/** Fecha del día en Argentina (UTC-3), para que el día cambie a la medianoche del dueño. */
const day = (offsetDays = 0) => new Date(Date.now() - 3 * 3600 * 1000 - offsetDays * 86400 * 1000).toISOString().slice(0, 10);

const bump = (map, key, n = 1) => {
  if (!(key in map) && Object.keys(map).length >= MAX_KEYS) return;
  map[key] = (map[key] || 0) + n;
};

export default handle(async (req) => {
  if (req.method === "GET") {
    if (!(await isAuthorized(req))) return json({ error: "La sesión venció. Volvé a entrar al panel." }, 401);
    const days = [];
    for (let i = 29; i >= 0; i--) {
      const d = day(i);
      days.push({ fecha: d, ...((await store().get("dia-" + d, { type: "json" })) || {}) });
    }
    return json({ days });
  }
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);
  const text = await req.text();
  if (text.length > 4000) return json({ ok: false }, 413);
  let b = {};
  try { b = JSON.parse(text); } catch { return json({ ok: false }, 400); }
  const key = "dia-" + day();
  const s = (await store().get(key, { type: "json" })) || {};
  s.fuentes ||= {}; s.vistos ||= {}; s.agregados ||= {};
  if (b.t === "visita") {
    s.visitas = (s.visitas || 0) + 1;
    if (b.nuevo === true) s.personas = (s.personas || 0) + 1;
    if (b.nuevo === true) bump(s.fuentes, FUENTES.has(b.fuente) ? b.fuente : "otro");
  } else if (b.t === "vistos" && Array.isArray(b.ids)) {
    for (const id of b.ids.slice(0, 80)) if (ID.test(id)) bump(s.vistos, id);
  } else if (b.t === "agregado" && ID.test(b.id || "")) {
    bump(s.agregados, b.id);
  } else if (b.t === "pedido") {
    s.pedidos = (s.pedidos || 0) + 1;
  } else return json({ ok: false }, 400);
  await store().setJSON(key, s);
  return json({ ok: true });
});

export const config = { path: "/api/stats" };
