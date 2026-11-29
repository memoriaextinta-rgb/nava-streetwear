// GET /api/foto/<id>: sirve una foto subida desde el panel (las fotos nunca cambian: caché larga).
import { handle, json, photoStore } from "../lib/common.mjs";

export default handle(async (req, context) => {
  const key = context.params?.key || "";
  if (!/^[0-9a-f]{32}$/.test(key)) return json({ error: "Foto no encontrada." }, 404);
  const entry = await photoStore().getWithMetadata(key, { type: "arrayBuffer" });
  if (!entry) return json({ error: "Foto no encontrada." }, 404);
  return new Response(entry.data, {
    headers: { "content-type": entry.metadata?.type || "image/jpeg", "cache-control": "public, max-age=31536000, immutable" },
  });
});

export const config = { path: "/api/foto/:key", method: "GET" };
