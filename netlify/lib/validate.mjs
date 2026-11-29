// Validación y limpieza de los datos de la tienda antes de guardarlos.
const str = (v, max) => String(v ?? "").trim().slice(0, max);
const list = (v, maxItems, maxLen) => (Array.isArray(v) ? v : []).map((x) => str(x, maxLen)).filter(Boolean).slice(0, maxItems);
const IMG = /^(img\/[0-9a-f]{32}\.(?:jpg|png)|\/api\/foto\/[0-9a-f]{32})$/;
const ID = /^[a-z0-9-]{1,60}$/;

/** Devuelve { state } limpio o { error } con un mensaje para mostrar en el panel. */
export function cleanState(input) {
  if (!input || typeof input !== "object") return { error: "Datos inválidos." };
  const s = input.store || {};
  const t = s.theme || {};
  const theme = {
    preset: /^[a-z]{3,20}$/.test(t.preset || "") ? t.preset : "",
    accent: /^#[0-9a-f]{6}$/i.test(t.accent || "") ? t.accent : "",
    logo: typeof t.logo === "string" && IMG.test(t.logo) ? t.logo : "",
    font: /^[a-z]{3,20}$/.test(t.font || "") ? t.font : "",
  };
  const ig = str(s.instagram, 31).replace(/^@/, "");
  const store = { name: str(s.name, 80), whatsapp: str(s.whatsapp, 20).replace(/[^\d]/g, ""), instagram: /^[A-Za-z0-9._]{1,30}$/.test(ig) ? ig : "", waName: str(s.waName, 80), theme };
  if (!store.name) return { error: "Falta el nombre de la tienda." };
  if (store.whatsapp && (store.whatsapp.length < 10 || store.whatsapp.length > 15)) return { error: "El WhatsApp debe tener entre 10 y 15 dígitos." };
  if (!Array.isArray(input.products) || input.products.length > 300) return { error: "Lista de prendas inválida." };
  const ids = new Set();
  const products = [];
  for (const p of input.products) {
    const id = str(p?.id, 60);
    if (!ID.test(id) || ids.has(id)) return { error: `Identificador de prenda inválido o repetido: «${id}».` };
    ids.add(id);
    const price = Math.round(Number(p.price));
    if (!Number.isFinite(price) || price <= 0 || price > 1e9) return { error: `Precio inválido en «${str(p.name, 60) || id}».` };
    const name = str(p.name, 120);
    if (!name) return { error: "Hay una prenda sin nombre." };
    const images = (Array.isArray(p.images) ? p.images : []).filter((u) => typeof u === "string" && IMG.test(u)).slice(0, 12);
    const status = ["ok", "out", "hidden"].includes(p.status) ? p.status : "ok";
    if (!images.length && status !== "hidden") return { error: `«${name}» necesita al menos una foto, o marcala como oculta.` };
    products.push({
      id, name, price, status, images,
      category: str(p.category, 60),
      desc: str(p.desc, 2000),
      optLabel: p.optLabel === "Modelo" ? "Modelo" : "Color",
      options: list(p.options, 30, 40),
      sizes: list(p.sizes, 30, 20),
      note: str(p.note, 60),
    });
  }
  return { state: { store, products } };
}
