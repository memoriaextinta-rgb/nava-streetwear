// GET /portada.jpg: la imagen que se ve al compartir el link. Usa la portada subida desde el panel o, si no hay, img/og.jpg.
import { dataStore, handle, photoStore } from "../lib/common.mjs";

export default handle(async (req) => {
  const state = await dataStore().get("state", { type: "json" });
  const key = (state?.imagenes?.portada || "").match(/^\/api\/foto\/([0-9a-f]{32})$/)?.[1];
  const entry = key ? await photoStore().getWithMetadata(key, { type: "arrayBuffer" }) : null;
  const body = entry ? entry.data : await (await fetch(new URL("/img/og.jpg", process.env.URL || req.url))).arrayBuffer();
  return new Response(body, {
    headers: { "content-type": entry?.metadata?.type || "image/jpeg", "cache-control": "public, max-age=600" },
  });
});

export const config = { path: "/portada.jpg", method: ["GET", "HEAD"] };
