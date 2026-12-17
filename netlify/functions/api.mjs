// API de la carta digital: la carta pública y el panel del local para editarla.
import { HttpError, adminPassword, body, fail, json, makeToken, pause, readToken, safeEqual, str } from "../lib/base.mjs";
import { carta, config as leerConfig, guardarCarta, guardarConfig, linkGoogle, linkResena } from "../lib/datos.mjs";

const PANEL_HORAS = 24 * 30;

async function rutas(req, [a, b]) {
  const m = req.method;
  if (a === "carta" && m === "GET") {
    const [c, cats] = await Promise.all([leerConfig(), carta()]);
    return json({ config: { ...c, resena: linkResena(c) }, carta: cats });
  }
  if (a === "login" && m === "POST") {
    if (!safeEqual(str((await body(req)).password, 200), adminPassword())) { await pause(); fail(401, "Contraseña incorrecta."); }
    return json({ token: makeToken("panel", "", "", PANEL_HORAS) });
  }
  if (a === "panel") {
    if (readToken(req)?.r !== "panel") fail(401, "La sesión venció. Volvé a entrar.");
    if (!b && m === "GET") { const [c, cats] = await Promise.all([leerConfig(), carta()]); return json({ config: c, carta: cats }); }
    if (b === "carta" && m === "PUT") {
      const cats = (await body(req)).carta;
      if (!Array.isArray(cats) || !cats.length) fail(400, "La carta necesita al menos una categoría con platos.");
      return json({ carta: await guardarCarta(cats) });
    }
    if (b === "config" && m === "PUT") {
      const d = await body(req);
      if (str(d.resena, 400) && !linkGoogle(d.resena)) fail(400, "El link de reseñas tiene que ser de Google (empieza con https://g.page/… o https://www.google.com/…).");
      return json({ config: await guardarConfig(d) });
    }
  }
  fail(404, "No encontrado.");
}

export default async (req) => {
  try {
    return await rutas(req, new URL(req.url).pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean));
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    console.error(err);
    return json({ error: "Error del servidor. Probá de nuevo en un momento." }, 500);
  }
};

export const config = { path: "/api/*" };
