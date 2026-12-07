// Buzón de quejas: cualquiera deja una desde la app y se revisan en el panel general.
import { db, fail, str, timeId } from "./base.mjs";

const key = (id) => `queja/${id}`;
export const MOTIVOS = ["Mi pedido", "Un local", "Un repartidor", "La app", "Otro"];
const MOTIVO = new Set(MOTIVOS);

/** Alta pública. `web` es un campo trampa: los bots lo completan y la queja se descarta sin avisar. */
export async function crear(b) {
  if (str(b.web, 100)) return { ok: true };
  const texto = str(b.texto, 1000);
  if (texto.length < 10) fail(400, "Contanos un poco más qué pasó (al menos 10 letras).");
  const motivo = MOTIVO.has(b.motivo) ? b.motivo : "Otro";
  const q = {
    id: timeId(), motivo, texto, local: str(b.local, 40), pedido: str(b.pedido, 40),
    nombre: str(b.nombre, 60), contacto: str(b.contacto, 20).replace(/\D/g, ""),
    estado: "nueva", creado: new Date().toISOString(),
  };
  await db().setJSON(key(q.id), q);
  return { ok: true };
}

export async function todas(max = 200) {
  const { blobs } = await db().list({ prefix: "queja/" });
  const ult = blobs.map((b) => b.key).sort().reverse().slice(0, max);
  return (await Promise.all(ult.map((k) => db().get(k, { type: "json" })))).filter(Boolean);
}

export async function cambiar(id, accion) {
  if (!/^[0-9a-z]{9}[0-9a-f]{6}$/.test(id)) fail(404, "No encontramos esa queja.");
  if (accion === "borrar") { await db().delete(key(id)); return { ok: true }; }
  const q = await db().get(key(id), { type: "json" }); if (!q) fail(404, "No encontramos esa queja.");
  if (accion === "resolver") q.estado = "resuelta"; else if (accion === "reabrir") q.estado = "nueva"; else fail(400, "Acción desconocida.");
  await db().setJSON(key(id), q);
  return { queja: q };
}
