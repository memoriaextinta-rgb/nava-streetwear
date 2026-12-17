// Datos del local: configuración (nombre, dirección, link de reseña) y la carta. Todo se edita desde /panel.
import { db, str } from "./base.mjs";

const N = (v) => Math.max(0, Math.round(Number(v) || 0));

/** Carta de ejemplo hasta que el local cargue la suya (se avisa en pantalla). */
const EJEMPLO = [
  { id: "libre", nombre: "Tenedor libre", items: [
    { id: "adulto", nombre: "Adulto", detalle: "Espeto corrido de carnes, buffet de ensaladas y guarniciones", precio: 28000, destacado: true },
    { id: "menor", nombre: "Menor", detalle: "De 6 a 12 años", precio: 14000 },
  ] },
  { id: "espeto", nombre: "Del espeto", items: [
    { id: "picanha", nombre: "Picanha", detalle: "", precio: 0, destacado: true },
    { id: "costilla", nombre: "Costilla", detalle: "", precio: 0 },
    { id: "vacio", nombre: "Vacío", detalle: "", precio: 0 },
    { id: "chorizo", nombre: "Chorizo", detalle: "", precio: 0 },
    { id: "pollo", nombre: "Pollo", detalle: "", precio: 0 },
    { id: "anana", nombre: "Ananá grillado con canela", detalle: "", precio: 0 },
  ] },
  { id: "bebidas", nombre: "Bebidas", items: [
    { id: "agua", nombre: "Agua 500 ml", detalle: "Con o sin gas", precio: 3000 },
    { id: "gaseosa", nombre: "Gaseosa 1,5 L", detalle: "", precio: 5500 },
    { id: "jugo", nombre: "Jarra de jugo", detalle: "Naranja o limonada", precio: 4500 },
  ] },
  { id: "postres", nombre: "Postres", items: [
    { id: "flan", nombre: "Flan casero", detalle: "Con dulce de leche o crema", precio: 5500 },
    { id: "helado", nombre: "Copa helada", detalle: "", precio: 5000 },
  ] },
];

// Sin link propio, el botón de reseña abre el local en Google Maps (ahí está «Escribir una reseña»).
const MAPS = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Churrasquería Brasaleña, Curuzú Cuatiá, Corrientes");
const CONFIG = { nombre: "Brasaleña", lema: "Churrasquería", direccion: "Ruta Nacional 119, acceso oeste", instagram: "churrasqueria_brasalena_ar", resena: "", ejemplo: true };

/** Link de reseña de Google: solo direcciones https de Google (g.page, maps, search). */
export const linkGoogle = (u) => { try { const x = new URL(str(u, 400)); return x.protocol === "https:" && /(^|\.)(google\.com|google\.com\.ar|g\.page|goo\.gl|maps\.app\.goo\.gl)$/.test(x.hostname) ? x.toString() : ""; } catch { return ""; } };

export function limpiarConfig(c, prev = CONFIG) {
  return {
    nombre: str(c?.nombre ?? prev.nombre, 50) || "Brasaleña",
    lema: str(c?.lema ?? prev.lema, 60),
    direccion: str(c?.direccion ?? prev.direccion, 120),
    instagram: str(c?.instagram ?? prev.instagram, 40).replace(/^@/, ""),
    resena: c?.resena === undefined ? prev.resena : linkGoogle(c.resena),
    ejemplo: prev.ejemplo === true,
  };
}

/** Link al que lleva el botón «Dejanos tu reseña». */
export const linkResena = (c) => c.resena || MAPS;

function limpiarItem(x, i) {
  return {
    id: str(x?.id, 40).replace(/[^\w-]/g, "") || `i${i}-${Date.now().toString(36)}`,
    nombre: str(x?.nombre, 80), detalle: str(x?.detalle, 200), precio: N(x?.precio),
    agotado: x?.agotado === true, destacado: x?.destacado === true,
  };
}
export const limpiarCarta = (cats) => (Array.isArray(cats) ? cats : []).slice(0, 30).map((c, i) => ({
  id: str(c?.id, 40).replace(/[^\w-]/g, "") || `c${i}`, nombre: str(c?.nombre, 50),
  items: (Array.isArray(c?.items) ? c.items : []).slice(0, 80).map(limpiarItem).filter((x) => x.nombre),
})).filter((c) => c.nombre);

export const config = async () => ({ ...CONFIG, ...((await db().get("config", { type: "json" })) || {}) });
export const guardarConfig = async (c) => { const v = limpiarConfig(c, await config()); await db().setJSON("config", v); return v; };
export const carta = async () => (await db().get("carta", { type: "json" })) || EJEMPLO;
/** Guarda la carta del local: deja de ser la de ejemplo. */
export async function guardarCarta(cats) {
  const v = limpiarCarta(cats);
  await db().setJSON("carta", v);
  const c = await config(); if (c.ejemplo) await db().setJSON("config", { ...c, ejemplo: false });
  return v;
}
