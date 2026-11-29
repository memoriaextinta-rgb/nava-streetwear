// GET: menú guardado desde el panel. PUT (con sesión): guarda el menú.
import { dataStore, handle, isAuthorized, json } from "../lib/common.mjs";
import { cleanMenu } from "../lib/menu.mjs";

const MAX_BYTES = 512 * 1024;

export default handle(async (req) => {
  if (req.method === "GET") return json({ state: await dataStore().get("state", { type: "json" }) });
  if (req.method !== "PUT") return json({ error: "Método no permitido." }, 405);
  if (!(await isAuthorized(req))) return json({ error: "La sesión venció. Volvé a entrar al panel." }, 401);
  const text = await req.text();
  if (text.length > MAX_BYTES) return json({ error: "El menú es demasiado grande." }, 413);
  let body;
  try { body = JSON.parse(text); } catch { return json({ error: "Datos inválidos." }, 400); }
  const { state, error } = cleanMenu(body);
  if (error) return json({ error }, 400);
  await dataStore().setJSON("state", state);
  return json({ state });
});

export const config = { path: "/api/store" };
