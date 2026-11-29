// Prepara esta copia de la tienda para una marca nueva, a partir de una ficha JSON.
//   node herramientas/nueva-marca.mjs marcas/<marca>.json
// Escribe marca.json y tienda.json, deja en img/ solo las fotos que usa la marca, y diseña su
// vista previa (img/og.jpg) e ícono (img/icono.png). Se corre en una rama propia: marca/<marca>.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { leerMarca } from "./build.mjs";
import { generarImagenes } from "./imagenes.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fichaPath = process.argv[2];
if (!fichaPath) { console.error("Uso: node herramientas/nueva-marca.mjs marcas/<marca>.json"); process.exit(1); }
const ficha = JSON.parse(fs.readFileSync(fichaPath, "utf8"));
const estilos = JSON.parse(fs.readFileSync(path.join(ROOT, "herramientas/estilos.json"), "utf8"));

const errores = [];
if (!ficha.nombre) errores.push("Falta «nombre».");
if (!estilos[ficha.estilo]) errores.push(`«estilo» tiene que ser uno de: ${Object.keys(estilos).join(", ")}.`);
const wa = String(ficha.whatsapp || "").replace(/\D/g, "");
if (wa && (wa.length < 10 || wa.length > 15)) errores.push("«whatsapp» debe tener entre 10 y 15 dígitos, con código de país (Argentina: 549 + área + número).");
const tipos = JSON.parse(fs.readFileSync(path.join(ROOT, "herramientas/tipografias.json"), "utf8"));
if (ficha.tipografia && !tipos[ficha.tipografia]) errores.push(`«tipografia» tiene que ser una de: ${Object.keys(tipos).join(", ")}.`);
if (ficha.color && !/^#[0-9a-f]{6}$/i.test(ficha.color)) errores.push("«color» tiene que ser un color tipo #1f6f5c.");
if (errores.length) { console.error("Revisá la ficha:\n- " + errores.join("\n- ")); process.exit(1); }

// Fotos: las rutas locales (jpg) se copian a img/ con un nombre único; las que ya están en img/ se dejan.
const fotoLocal = (ruta, png = false) => {
  if (/^img\/[0-9a-f]{32}\.(jpg|png)$/.test(ruta)) return ruta;
  const src = path.resolve(path.dirname(fichaPath), ruta);
  const ok = png ? /\.(jpe?g|png)$/i : /\.jpe?g$/i;
  if (!ok.test(src) || !fs.existsSync(src)) throw new Error(`Foto no encontrada o con formato no admitido: ${ruta}`);
  const ext = /\.png$/i.test(src) ? ".png" : ".jpg";
  const buf = fs.readFileSync(src), nombre = crypto.createHash("md5").update(buf).digest("hex") + ext;
  fs.writeFileSync(path.join(ROOT, "img", nombre), buf);
  return "img/" + nombre;
};
const slug = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "prenda";
const usados = new Set();
const productos = (ficha.productos || []).map((p) => {
  let id = slug(p.id || p.name), n = 2; const base = id; while (usados.has(id)) id = `${base}-${n++}`; usados.add(id);
  return {
    id, name: p.name, category: p.category || "", price: Math.round(Number(p.price) || 0), desc: p.desc || "",
    optLabel: p.optLabel === "Modelo" ? "Modelo" : "Color", options: p.options || [], sizes: p.sizes || [],
    note: p.note || "", status: p.status || "ok", images: (p.images || []).map((r) => fotoLocal(r)),
  };
});

const marca = { nombre: ficha.nombre, descripcion: ficha.descripcion || "Elegí tus prendas y hacé tu pedido por WhatsApp.", estilo: ficha.estilo, prototipo: !!ficha.prototipo };
const tienda = {
  store: { name: ficha.nombre, whatsapp: wa, instagram: String(ficha.instagram || "").replace(/^@/, ""), waName: ficha.saludo || ficha.nombre, theme: { preset: ficha.estilo, accent: ficha.color || "", logo: ficha.logo ? fotoLocal(ficha.logo, true) : "", font: ficha.tipografia || "" } },
  products: productos,
};
fs.writeFileSync(path.join(ROOT, "marca.json"), JSON.stringify(marca, null, 2) + "\n");
fs.writeFileSync(path.join(ROOT, "tienda.json"), JSON.stringify(tienda, null, 2) + "\n");

// Quita de img/ las fotos de otras marcas.
const enUso = new Set([...productos.flatMap((p) => p.images), tienda.store.theme.logo].filter(Boolean).map((u) => path.basename(u)));
let borradas = 0;
for (const f of fs.readdirSync(path.join(ROOT, "img"))) {
  if (f === "og.jpg" || f === "icono.png" || f === "portada.jpg" || enUso.has(f)) continue;
  fs.unlinkSync(path.join(ROOT, "img", f)); borradas++;
}

await generarImagenes(ROOT, leerMarca(ROOT));
console.log(`Listo: «${marca.nombre}» con estilo ${marca.estilo}, ${productos.length} prendas, ${borradas} fotos de otra marca quitadas, vista previa e ícono nuevos.`);
