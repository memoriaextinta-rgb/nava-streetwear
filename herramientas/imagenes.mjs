// Diseña la vista previa del link (img/og.jpg, 1200x630) y el ícono (img/icono.png) de la marca.
// Usa Playwright (Chromium) en la computadora donde se prepara la marca; Netlify no lo necesita.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const CACHE = path.join(path.dirname(new URL(import.meta.url).pathname), ".fuentes");

/** Descarga (una vez) el paquete @fontsource de la fuente y devuelve la ruta del archivo .woff2 pedido. */
function fuente([pkg, file]) {
  const dir = path.join(CACHE, pkg.replace(/[@/]/g, "_"));
  const out = path.join(dir, "package/files", file);
  if (!fs.existsSync(out)) {
    fs.mkdirSync(dir, { recursive: true });
    const tgz = execFileSync("npm", ["pack", pkg, "--silent", "--pack-destination", dir], { encoding: "utf8" }).trim().split("\n").pop();
    execFileSync("tar", ["xzf", path.join(dir, tgz), "-C", dir]);
  }
  return pathToFileURL(out).href;
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/** root = carpeta del repo; marca/tienda/estilos = como los lee herramientas/build.mjs. */
export async function generarImagenes(root, { marca, tienda, estilos }) {
  const e = estilos[marca.estilo] || estilos.urbano, v = { ...e.vars };
  const color = tienda.store?.theme?.accent;
  if (/^#[0-9a-f]{6}$/i.test(color || "")) v["--accent"] = color;
  const fd = fuente(e.imagen.display), fm = fuente(e.imagen.mono);
  const nombre = marca.nombre || tienda.store?.name || "Tienda";
  const cats = [...new Set((tienda.products || []).map((p) => p.category).filter(Boolean))].slice(0, 5);
  // Portadas de cada prenda primero; si hay menos de 5 prendas, se completa con sus otras fotos.
  const prods = tienda.products || [];
  const fotos = [...new Set([...prods.map((p) => p.images?.[0]), ...prods.flatMap((p) => (p.images || []).slice(1))])]
    .filter((u) => u && u.startsWith("img/")).slice(0, 5)
    .map((u) => pathToFileURL(path.join(root, u)).href);
  const slots = [[592, 92, 218, 272], [826, 52, 218, 272], [826, 342, 218, 240], [592, 380, 218, 202], [1060, 52, 180, 272]];
  const derecha = fotos.length
    ? fotos.map((src, i) => { const [x, y, w, h] = slots[i]; return `<div class="ph" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"><img src="${esc(src)}"></div>`; }).join("")
    : `<div class="mono-big">${esc(nombre.trim().charAt(0).toUpperCase())}</div>`;
  const logo = tienda.store?.theme?.logo;
  const logoUrl = /^img\/[0-9a-f]{32}\.(jpg|png)$/.test(logo || "") ? pathToFileURL(path.join(root, logo)).href : "";
  const css = `@font-face{font-family:D;src:url(${fd})}@font-face{font-family:M;src:url(${fm})}
    *{box-sizing:border-box;margin:0}body{width:1200px;height:630px;background:${v["--bg"]};color:${v["--fg"]};position:relative;overflow:hidden;font-family:D,sans-serif}
    .grid{position:absolute;inset:0;background-image:linear-gradient(${v["--line"]} 1px,transparent 1px),linear-gradient(90deg,${v["--line"]} 1px,transparent 1px);background-size:60px 60px;opacity:.35}
    .left{position:absolute;left:72px;top:0;bottom:0;width:480px;display:flex;flex-direction:column;justify-content:center;gap:26px}
    .kick,.cats,.cta{font-family:M;text-transform:uppercase}.kick{font-size:19px;letter-spacing:.26em;color:${v["--muted"]}}
    h1{font-weight:normal;line-height:.95;text-transform:uppercase;letter-spacing:.02em;font-size:120px;overflow-wrap:anywhere}
    .lg{display:block;max-width:480px;max-height:190px;width:auto;height:auto;align-self:flex-start}
    .cats{font-size:20px;letter-spacing:.12em;color:${v["--soft"]};line-height:1.6}
    .cta{display:inline-flex;align-items:center;gap:14px;align-self:flex-start;background:${v["--accent"]};color:${inkFor(v["--accent"])};font-size:21px;letter-spacing:.14em;padding:16px 22px}
    .cta i{width:12px;height:12px;border-radius:50%;background:currentColor}
    .ph{position:absolute;border:1px solid ${v["--line"]};background:${v["--surface"]};padding:7px}.ph img{width:100%;height:100%;object-fit:cover;display:block}
    .mono-big{position:absolute;left:640px;top:75px;width:480px;height:480px;display:grid;place-items:center;font-size:400px;line-height:1;color:${v["--accent"]};border:1px solid ${v["--line"]};background:${v["--surface"]}}`;
  const og = `<!doctype html><meta charset="utf-8"><style>${css}</style><div class="grid"></div>
    <div class="left"><div class="kick">Tienda online</div>${logoUrl ? `<img class="lg" src="${esc(logoUrl)}" alt="">` : `<h1 id="t">${esc(nombre)}</h1>`}
    <div class="cats">${esc(cats.length ? cats.join(" · ") : marca.descripcion || "")}</div><div class="cta"><i></i>Pedí por ${!tienda.store?.whatsapp && tienda.store?.instagram ? "Instagram" : "WhatsApp"}</div></div>${derecha}`;
  const icono = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:D;src:url(${fd})}body{margin:0;width:180px;height:180px;background:${v["--bg"]};display:grid;place-items:center}
    b{font:normal 128px/1 D;color:${v["--accent"]};text-transform:uppercase}</style><b>${esc(nombre.trim().charAt(0))}</b>`;

  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  try {
    const tmp = path.join(CACHE, "render.html");
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    fs.writeFileSync(tmp, og); await page.goto(pathToFileURL(tmp).href); await page.evaluate(() => document.fonts.ready);
    // achica el nombre hasta que entre en dos líneas y en el ancho de la columna
    await page.evaluate(() => { const t = document.getElementById("t"); if (!t) return; let s = 120; while (s > 40 && (t.scrollWidth > 480 || t.getBoundingClientRect().height > s * 2.05)) { s -= 4; t.style.fontSize = s + "px"; } });
    // Si la marca tiene una portada diseñada a mano (img/portada.jpg, 1200x630), se usa esa.
    const portada = path.join(root, "img/portada.jpg");
    if (fs.existsSync(portada)) fs.copyFileSync(portada, path.join(root, "img/og.jpg"));
    else await page.screenshot({ path: path.join(root, "img/og.jpg"), type: "jpeg", quality: 86 });
    const ip = await browser.newPage({ viewport: { width: 180, height: 180 } });
    fs.writeFileSync(tmp, icono); await ip.goto(pathToFileURL(tmp).href); await ip.evaluate(() => document.fonts.ready);
    await ip.screenshot({ path: path.join(root, "img/icono.png") });
  } finally { await browser.close(); }
}

function inkFor(hex) {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((x) => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; });
  return .2126 * c[0] + .7152 * c[1] + .0722 * c[2] > .45 ? "#0a0b0e" : "#ffffff";
}
