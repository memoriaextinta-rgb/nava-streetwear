// POST { password } → { token } de sesión por 12 horas.
import { checkPassword, handle, json, makeToken } from "../lib/common.mjs";

export default handle(async (req) => {
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);
  let body = {};
  try { body = await req.json(); } catch {}
  const pw = String(body.password || "");
  if (!pw || !(await checkPassword(pw))) {
    await new Promise((r) => setTimeout(r, 700)); // frena intentos repetidos
    return json({ error: "Contraseña incorrecta. Revisá mayúsculas y volvé a intentar." }, 401);
  }
  return json({ token: await makeToken() });
});

export const config = { path: "/api/login" };
