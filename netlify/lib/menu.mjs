// Validación y limpieza del menú antes de guardarlo desde el panel.
const str = (v, max) => String(v ?? "").trim().slice(0, max);
const IMG = /^(img\/[a-z0-9-]{1,40}\.(?:jpg|png)|\/api\/foto\/[0-9a-f]{32})$/;
const ID = /^[a-z0-9-]{1,40}$/;

function cleanItem(i, ids) {
  const id = ID.test(i?.id || "") && !ids.has(i.id) ? i.id : "i" + Math.random().toString(36).slice(2, 10);
  ids.add(id);
  const nombre = str(i?.nombre, 80);
  const precio = Math.round(Number(i?.precio));
  if (!nombre) return { error: "Hay un producto sin nombre." };
  if (!Number.isFinite(precio) || precio < 0 || precio > 10000000) return { error: `Revisá el precio de «${nombre}».` };
  const foto = IMG.test(i?.foto || "") ? i.foto : "";
  return { item: { id, nombre, detalle: str(i?.detalle, 240), precio, foto, ref: !!(foto && i?.ref), oculto: !!i?.oculto, ...(i?.efectivo === true ? { efectivo: true } : {}), badge: str(i?.badge, 20), emoji: str(i?.emoji, 4), ...(Array.isArray(i?.opciones) ? { opciones: i.opciones.slice(0, 8).map((o) => str(o, 30)) } : {}), ...(Array.isArray(i?.tamanos) ? { tamanos: i.tamanos.slice(0, 7).map((x) => Math.max(0, Math.min(10000000, Math.round(Number(x) || 0)))) } : {}) } };
}

const HEX = /^#[0-9a-f]{6}$/i;
const FONT = /^[A-Za-z0-9 ]{0,30}$/;
function cleanTema(t) {
  if (!t || typeof t !== "object") return null;
  const c = {};
  for (const k of ["fondo", "tarjeta", "texto", "acento"]) { if (!HEX.test(t[k] || "")) return null; c[k] = t[k].toLowerCase(); }
  c.titulos = FONT.test(t.titulos || "") ? str(t.titulos, 30) : "";
  c.textos = FONT.test(t.textos || "") ? str(t.textos, 30) : "";
  return c;
}

const FOTO = /^\/api\/foto\/[0-9a-f]{32}$/;
function cleanImagenes(im) {
  if (!im || typeof im !== "object") return null;
  const c = {};
  for (const k of ["logo", "banner", "portada"]) if (FOTO.test(im[k] || "")) c[k] = im[k];
  return Object.keys(c).length ? c : null;
}

function cleanPagos(p) {
  if (!p || typeof p !== "object") return null;
  const cbu = str(p.cbu, 30).replace(/\D/g, "");
  const cot = Math.round(Number(p.cotizacion) || 0);
  return { alias: str(p.alias, 40), cbu: cbu.length === 22 ? cbu : "", titular: str(p.titular, 60), mp: !!p.mp, moneda: p.moneda === "ARS" ? "ARS" : "USD", cotizacion: cot > 0 && cot < 1000000 ? cot : 0 };
}

/** Devuelve { state } limpio o { error } con un mensaje para mostrar en el panel. */
export function cleanMenu(input) {
  if (!input || typeof input !== "object") return { error: "Datos inválidos." };
  const whatsapp = str(input.whatsapp, 20).replace(/\D/g, "");
  if (whatsapp.length < 10 || whatsapp.length > 15) return { error: "El WhatsApp debe tener entre 10 y 15 dígitos, con código de país." };
  const zonas = (Array.isArray(input.zonas) ? input.zonas : []).map((z) => str(z, 40)).filter(Boolean).slice(0, 20);
  const ids = new Set();
  const promos = [];
  for (const p of (Array.isArray(input.promos) ? input.promos : []).slice(0, 20)) {
    const r = cleanItem(p, ids); if (r.error) return r; promos.push(r.item);
  }
  const categorias = [];
  for (const c of (Array.isArray(input.categorias) ? input.categorias : []).slice(0, 20)) {
    const nombre = str(c?.nombre, 40); if (!nombre) return { error: "Hay una categoría sin nombre." };
    const items = [];
    for (const i of (Array.isArray(c.items) ? c.items : []).slice(0, 80)) { const r = cleanItem(i, ids); if (r.error) return r; items.push(r.item); }
    const cid = ID.test(c?.id || "") ? c.id : "c" + Math.random().toString(36).slice(2, 8);
    categorias.push({ id: cid, nombre, items });
  }
  return { state: { whatsapp, zonas, promos, categorias, tema: cleanTema(input.tema), imagenes: cleanImagenes(input.imagenes), pagos: cleanPagos(input.pagos) } };
}
