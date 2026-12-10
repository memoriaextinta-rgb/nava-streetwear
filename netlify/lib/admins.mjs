// Cuentas de Google con permiso de administrador. Se guardan aparte de los ajustes, que son públicos.
import { db, fail, str } from "./base.mjs";

const KEY = "admins";
const MAX = 5;
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const leerAdmins = async () => (await db().get(KEY, { type: "json" })) || [];

export async function guardarAdmins(lista) {
  const l = [...new Set((Array.isArray(lista) ? lista : []).map((m) => str(m, 120).toLowerCase()).filter(Boolean))];
  const mal = l.find((m) => !MAIL.test(m));
  if (mal) fail(400, `«${mal}» no es un mail válido.`);
  if (l.length > MAX) fail(400, `Hasta ${MAX} cuentas de administrador.`);
  await db().setJSON(KEY, l);
  return l;
}

/** Admin solo si Google verificó ese mail y está en la lista. */
export const esAdmin = async (c) => Boolean(c?.emailOk && c.email) && (await leerAdmins()).includes(c.email.toLowerCase());
