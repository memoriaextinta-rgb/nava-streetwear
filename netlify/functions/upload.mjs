// POST (con sesión) con el archivo de imagen como cuerpo → { url } para usar en la prenda.
import crypto from "node:crypto";
import { handle, isAuthorized, json, photoStore } from "../lib/common.mjs";

const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 4 * 1024 * 1024;

export default handle(async (req) => {
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);
  if (!(await isAuthorized(req))) return json({ error: "La sesión venció. Volvé a entrar al panel." }, 401);
  const type = (req.headers.get("content-type") || "").split(";")[0].trim();
  if (!TYPES.has(type)) return json({ error: "Subí una foto en JPG, PNG o WEBP." }, 415);
  const buf = await req.arrayBuffer();
  if (!buf.byteLength) return json({ error: "La foto está vacía." }, 400);
  if (buf.byteLength > MAX_BYTES) return json({ error: "La foto pesa más de 4 MB." }, 413);
  const key = crypto.randomBytes(16).toString("hex");
  await photoStore().set(key, buf, { metadata: { type } });
  return json({ url: `/api/foto/${key}` });
});

export const config = { path: "/api/foto" };
