// Función programada: cada minuto revisa los pedidos sin aceptar (ver lib/vigia.mjs).
import { revisar } from "../lib/vigia.mjs";

export default async () => {
  try { await revisar(); } catch (err) { console.error("vigia", err); }
  return new Response("ok");
};

export const config = { schedule: "* * * * *" };
