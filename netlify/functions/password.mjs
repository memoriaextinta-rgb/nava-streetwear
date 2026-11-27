// POST (con sesión) { password } → cambia la contraseña del panel. Las sesiones anteriores se cierran.
import { handle, isAuthorized, json, makeToken, setPassword } from "../lib/common.mjs";

export default handle(async (req) => {
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);
  if (!(await isAuthorized(req))) return json({ error: "La sesión venció. Volvé a entrar al panel." }, 401);
  let body = {};
  try { body = await req.json(); } catch {}
  const next = String(body.password || "");
  if (next.length < 6 || next.length > 200) return json({ error: "La contraseña nueva necesita al menos 6 caracteres." }, 400);
  await setPassword(next);
  return json({ token: await makeToken() });
});

export const config = { path: "/api/password" };
