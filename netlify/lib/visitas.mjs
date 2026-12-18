// Contador de visitas anónimo: por día y por local, sin guardar quién entró (ni IP ni nombre).
import { db, str } from "./base.mjs";

const fechaAR = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit" });
const key = (mes) => `visitas/${mes}`;
const BOT = /bot|crawl|spider|preview|facebookexternalhit|whatsapp|telegram|slurp|lighthouse|headless/i;

/**
 * Suma una visita (`visita`: entró a la app en esta sesión). `nuevo`: primera vez en el día desde ese celular (personas). `local`: slug de la carta que abrió.
 * Lee y guarda con etag para no perder visitas que llegan a la vez.
 */
export async function sumar(req, d) {
  if (BOT.test(req.headers.get("user-agent") || "")) return;
  const [y, m, dia] = fechaAR.format(new Date()).split("-");
  const mes = `${y}-${m}`, local = str(d?.local, 40).toLowerCase().replace(/[^a-z0-9-]/g, "");
  for (let i = 0; i < 6; i++) {
    const r = await db().getWithMetadata(key(mes), { type: "json" });
    const v = r?.data || { mes, dias: {}, locales: {} };
    const D = (v.dias[dia] ||= { visitas: 0, personas: 0 });
    if (d?.visita) { D.visitas++; if (d.nuevo) D.personas++; }
    if (local) v.locales[local] = (v.locales[local] || 0) + 1;
    const res = await db().setJSON(key(mes), v, r ? (r.etag ? { onlyIfMatch: r.etag } : {}) : { onlyIfNew: true });
    if (!res || res.modified !== false) return;
  }
}

/** Visitas de un mes "YYYY-MM", listas para el panel. */
export async function delMes(mes, dias, nombres = {}) {
  const v = (await db().get(key(mes), { type: "json" })) || { dias: {}, locales: {} };
  const porDia = Array.from({ length: dias }, (_, i) => ({ dia: i + 1, visitas: 0, personas: 0, ...(v.dias[String(i + 1).padStart(2, "0")] || {}) }));
  const total = porDia.reduce((t, d) => ({ visitas: t.visitas + d.visitas, personas: t.personas + d.personas }), { visitas: 0, personas: 0 });
  // Solo locales que existen: el contador es público y alguien podría mandar nombres inventados.
  const locales = Object.entries(v.locales).filter(([slug]) => nombres[slug]).map(([slug, n]) => ({ slug, nombre: nombres[slug] || slug, vistas: n })).sort((a, b) => b.vistas - a.vistas);
  return { ...total, porDia, locales };
}
