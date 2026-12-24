// Función programada: cada minuto revisa los pedidos sin aceptar (ver lib/vigia.mjs).
import { revisar } from "../lib/vigia.mjs";
import { limpiar } from "../lib/intentos.mjs";

export default async () => {
  try { await revisar(); } catch (err) { console.error("vigia", err); }
  if (new Date().getUTCMinutes() === 0) try { await limpiar(); } catch (err) { console.error("intentos", err); }
  return new Response("ok");
};

export const config = { schedule: "* * * * *" };
