// Paso de publicación (Netlify lo corre en cada deploy, ver netlify.toml).
// Arma index.html para la marca de esta rama: completa nombre, descripción, estilo, fuentes,
// la dirección del sitio (para la vista previa del link) y los datos iniciales de la tienda.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const escHtml = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/** Lee los archivos propios de la marca (marca.json, tienda.json) y los estilos compartidos. */
export function leerMarca(root = ROOT) {
  const marca = JSON.parse(fs.readFileSync(path.join(root, "marca.json"), "utf8"));
  const tienda = JSON.parse(fs.readFileSync(path.join(root, "tienda.json"), "utf8"));
  const estilos = JSON.parse(fs.readFileSync(path.join(root, "herramientas/estilos.json"), "utf8"));
  const tipografias = JSON.parse(fs.readFileSync(path.join(root, "herramientas/tipografias.json"), "utf8"));
  return { marca, tienda, estilos, tipografias };
}

/** Devuelve el HTML con los marcadores __X__ reemplazados. url = dirección pública del sitio (puede ir vacía). */
export function armarPagina(html, { marca, tienda, estilos, tipografias = {} }, url = "") {
  const clave = estilos[marca.estilo] ? marca.estilo : "urbano";
  const e = estilos[clave];
  const tiendaJson = JSON.stringify(tienda).replace(/</g, "\\u003c");
  const estilosJson = JSON.stringify(estilos).replace(/</g, "\\u003c");
  const valores = {
    __SITE_URL__: String(url || "").replace(/\/$/, ""),
    __NOMBRE__: escHtml(marca.nombre || tienda?.store?.name || "Tienda online"),
    __DESCRIPCION__: escHtml(marca.descripcion || "Elegí tus prendas y hacé tu pedido por WhatsApp."),
    __ESTILO__: clave,
    __PROTOTIPO__: marca.prototipo ? "si" : "no",
    __ROBOTS__: marca.prototipo && !marca.indexar ? "noindex, nofollow" : "index, follow",
    __FUENTES__: escHtml(e.fuentes.url),
    __COLOR_FONDO__: e.vars["--bg"],
    __ESTILOS__: estilosJson,
    __TIPOGRAFIAS__: JSON.stringify(tipografias).replace(/</g, "\\u003c"),
    __TIENDA__: tiendaJson,
  };
  let out = html;
  for (const [k, v] of Object.entries(valores)) out = out.split(k).join(v);
  const resto = out.match(/__[A-Z_]{4,}__/);
  if (resto) throw new Error(`Quedó un marcador sin completar en index.html: ${resto[0]}`);
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = path.join(ROOT, "index.html");
  const html = armarPagina(fs.readFileSync(file, "utf8"), leerMarca(), process.env.URL);
  fs.writeFileSync(file, html);
  console.log(`index.html listo para «${leerMarca().marca.nombre}» (${process.env.URL || "sin URL"})`);
}
