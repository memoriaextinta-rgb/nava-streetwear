// Repartidores: inscripción con cupo y lista de espera, aprobación desde el panel y código de ingreso.
import crypto from "node:crypto";
import { db, fail, hashPw, randomId, str } from "./base.mjs";
import { ajustes } from "./datos.mjs";

const key = (id) => `rep/${id}`;
const VEHICULOS = new Set(["Moto", "Bici"]);

/** Alias (6 a 20 letras, números, puntos o guiones) o CVU/CBU de 22 números. "" si no es válido. */
export function alias(v) {
  const a = str(v, 40).replace(/\s+/g, "");
  if (/^\d{22}$/.test(a)) return a;
  return /^[a-zA-Z0-9.-]{6,20}$/.test(a) ? a.toLowerCase() : "";
}
const ALIAS_MAL = "Escribí tu alias de Mercado Pago (6 a 20 letras, números o puntos) o tu CVU de 22 números.";

export async function todos() {
  const { blobs } = await db().list({ prefix: "rep/" });
  const rs = await Promise.all(blobs.map((b) => db().get(b.key, { type: "json" })));
  return rs.filter(Boolean).sort((a, b) => a.creado.localeCompare(b.creado));
}
export const leer = async (id) => (/^[0-9a-f]{16}$/.test(id) ? db().get(key(id), { type: "json" }) : null);
export const guardar = (r) => db().setJSON(key(r.id), r);

/** Sin datos privados: para el panel y para el propio repartidor. */
export const vista = ({ codigo, google, ...r }) => ({ ...r, tieneCodigo: Boolean(codigo), conGoogle: Boolean(google) });

/** Inscripción pública. Si el cupo de activos está lleno queda en lista de espera (igual que siempre, hasta que lo apruebes). */
export async function inscribir(b) {
  const nombre = str(b.nombre, 60), wa = str(b.wa, 20).replace(/\D/g, "");
  if (nombre.length < 3) fail(400, "Escribí tu nombre y apellido.");
  if (wa.length < 8) fail(400, "Escribí tu WhatsApp con característica, sin 0 ni 15.");
  if (!VEHICULOS.has(b.vehiculo)) fail(400, "Elegí en qué vas a repartir.");
  const al = alias(b.alias); if (!al) fail(400, ALIAS_MAL);
  if (b.mayor !== true) fail(400, "Para repartir tenés que ser mayor de 18 años.");
  if (b.acepta !== true) fail(400, "Tenés que aceptar las condiciones.");
  const lista = await todos();
  if (lista.some((r) => r.wa === wa && r.estado !== "rechazado")) fail(409, "Ese WhatsApp ya está anotado. Te vamos a escribir.");
  const activos = lista.filter((r) => r.estado === "activo").length;
  const r = {
    id: randomId(8), nombre, wa, alias: al, vehiculo: b.vehiculo, zonas: str(b.zonas, 120), horarios: str(b.horarios, 160),
    carnet: b.carnet === true, seguro: b.seguro === true, estado: "espera", creado: new Date().toISOString(),
    entregas: 0, codigo: null,
  };
  await guardar(r);
  return { cupoLleno: activos >= (await ajustes()).cupo };
}

/** Acciones del panel. Al aprobar se genera un código de 6 números que el repartidor usa para entrar. */
export async function cambiar(id, acc) {
  const r = await leer(id); if (!r) fail(404, "No encontramos ese repartidor.");
  let codigo = null;
  if (acc === "aprobar" || acc === "codigo") {
    if (acc === "aprobar") {
      const activos = (await todos()).filter((x) => x.estado === "activo" && x.id !== id).length;
      if (activos >= (await ajustes()).cupo) fail(409, "El cupo de repartidores activos está lleno. Subilo en Ajustes o da de baja a alguien.");
    } else if (r.estado !== "activo") fail(400, "Primero aprobalo.");
    codigo = String(crypto.randomInt(0, 1e6)).padStart(6, "0");
    r.codigo = hashPw(codigo); r.estado = "activo"; r.v = randomId(4);
  } else if (acc === "rechazar" || acc === "baja" || acc === "espera") {
    r.estado = acc === "rechazar" ? "rechazado" : acc === "baja" ? "baja" : "espera"; r.v = randomId(4);
  } else fail(400, "Acción desconocida.");
  await guardar(r);
  return { rep: vista(r), codigo };
}

/** Repartidor activo que vinculó esta cuenta de Google (entra sin código). */
export async function buscarPorGoogle(sub) {
  return sub ? (await todos()).find((r) => r.google === sub && r.estado === "activo") || null : null;
}

/** Vincula la cuenta de Google del repartidor: después entra con un toque, en cualquier celular o navegador. */
export async function vincularGoogle(id, sub) {
  if (!sub) fail(400, "Entrá con Google primero.");
  const otro = (await todos()).find((x) => x.google === sub && x.id !== id);
  if (otro) fail(409, "Esa cuenta de Google ya está vinculada a otro repartidor.");
  const r = await leer(id); if (!r) fail(404, "No encontramos tu inscripción.");
  r.google = sub; await guardar(r); return vista(r);
}

export async function buscarPorWa(wa) {
  const n = String(wa || "").replace(/\D/g, "");
  return (await todos()).find((r) => r.wa === n && r.estado === "activo") || null;
}

/** El repartidor carga o cambia su alias desde su pantalla. */
export async function cambiarAlias(id, v) {
  const al = alias(v); if (!al) fail(400, ALIAS_MAL);
  const r = await leer(id); if (!r) fail(404, "No encontramos tu inscripción.");
  r.alias = al; await guardar(r); return vista(r);
}

export async function sumarEntrega(id) {
  const r = await leer(id); if (!r) return;
  r.entregas = (r.entregas || 0) + 1; await guardar(r);
}
