// Revisor de cada minuto.
// Pedidos sin aceptar: le repite el aviso al local cada 2 minutos, avisa al admin a los 5 y a los 15 lo
// cancela solo (con devolución si estaba pagado).
// Cancelaciones sin responder: le repite el aviso al local cada 2 minutos y avisa al admin a los 5.
// Pedidos sin repartidor: a los 3 minutos se lo ofrece al repartidor activo con menos viajes del día, y
// cada 2 minutos al siguiente, hasta que alguien lo tome.
import { db } from "./base.mjs";
import { avisarAutoCancel, avisarCancelado, avisarDemora, avisarPedido, avisarSolicitud, avisarSolicitudDemorada, ofrecerPedido, VIGIA } from "./avisos.mjs";
import { accion, cancelacionPendiente, guardar, leer, listar, VIGIA_CANC, VIGIA_REP } from "./pedidos.mjs";
import { todos } from "./repartidores.mjs";

const MIN = 60e3;
const CADA = 2 * MIN, DEMORA = 5 * MIN, CANCELAR = 15 * MIN;
const OFRECER = 3 * MIN, SIGUIENTE = 2 * MIN, OLVIDAR = 60 * MIN;
const fechaAR = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });

async function sinAceptar(ahora) {
  const { blobs } = await db().list({ prefix: VIGIA });
  let n = 0;
  for (const b of blobs) {
    const id = b.key.slice(VIGIA.length);
    const [v, p] = await Promise.all([db().get(b.key, { type: "json" }), db().get("pedidos/" + id, { type: "json" })]);
    const edad = ahora - (v?.t || 0);
    if (!v || !p || p.estado !== "nuevo" || edad > OLVIDAR) { await db().delete(b.key); continue; }
    if (edad >= CANCELAR) {
      await db().delete(b.key);
      try {
        const c = await accion(id, "auto", "cancelar");
        await Promise.all([avisarCancelado(c, true), avisarAutoCancel(c)]); n++;
      } catch (err) { console.error("cancelación automática", id, err.message); }
      continue;
    }
    const tocan = Math.floor(edad / CADA);
    // Si el cliente pidió cancelar, los avisos los manda sinResponder.
    if (cancelacionPendiente(p)) continue;
    if (tocan > (v.avisos || 0)) { await avisarPedido(p, true); v.avisos = tocan; n++; }
    if (edad >= DEMORA && !v.admin) { await avisarDemora(p, Math.floor(edad / MIN)); v.admin = true; n++; }
    await db().setJSON(b.key, v);
  }
  return n;
}

async function sinResponder(ahora) {
  const { blobs } = await db().list({ prefix: VIGIA_CANC });
  let n = 0;
  for (const b of blobs) {
    const [v, r] = await Promise.all([db().get(b.key, { type: "json" }), leer(b.key.slice(VIGIA_CANC.length))]);
    const p = r?.data, edad = ahora - (v?.t || 0);
    if (!v || !p || !cancelacionPendiente(p) || edad > OLVIDAR) { await db().delete(b.key); continue; }
    const tocan = Math.floor(edad / CADA);
    if (tocan > (v.avisos || 0)) { await avisarSolicitud(p, true); v.avisos = tocan; n++; }
    if (edad >= DEMORA && !v.admin) { await avisarSolicitudDemorada(p, Math.floor(edad / MIN)); v.admin = true; n++; }
    await db().setJSON(b.key, v);
  }
  return n;
}

/** Viajes de hoy por repartidor (solo se calcula si hay algo que ofrecer). */
async function viajesDeHoy(ahora) {
  const hoy = fechaAR.format(ahora), cuenta = new Map();
  for (const p of await listar((x) => x.rep?.id && fechaAR.format(new Date(x.creado)) === hoy, 200))
    for (const r of [p.rep, p.rep2]) if (r) cuenta.set(r.id, (cuenta.get(r.id) || 0) + 1);
  return cuenta;
}

async function sinRepartidor(ahora) {
  const { blobs } = await db().list({ prefix: VIGIA_REP });
  let n = 0, viajes = null, activos = null;
  for (const b of blobs) {
    const id = b.key.slice(VIGIA_REP.length);
    const [v, r] = await Promise.all([db().get(b.key, { type: "json" }), leer(id)]);
    const edad = ahora - (v?.t || 0);
    if (!v || !r?.data || r.data.estado !== "buscando" || edad > OLVIDAR) { await db().delete(b.key); continue; }
    if (cancelacionPendiente(r.data)) continue;
    const tocan = edad < OFRECER ? 0 : 1 + Math.floor((edad - OFRECER) / SIGUIENTE);
    if (tocan <= (v.ofrecidos || []).length) continue;
    viajes ??= await viajesDeHoy(ahora);
    activos ??= (await todos()).filter((x) => x.estado === "activo" && x.alias);
    const ya = new Set(v.ofrecidos || []);
    const elegido = activos.filter((x) => !ya.has(x.id))
      .sort((a, c) => (viajes.get(a.id) || 0) - (viajes.get(c.id) || 0) || (a.entregas || 0) - (c.entregas || 0))[0];
    if (!elegido) continue; // ya se le ofreció a todos: lo siguen viendo en «Disponibles»
    const p = r.data; p.oferta = elegido.id;
    try { await guardar(p, r.etag); } catch { continue; } // alguien lo tomó justo ahora
    v.ofrecidos = [...ya, elegido.id];
    await db().setJSON(b.key, v);
    await ofrecerPedido(p, elegido.id); n++;
  }
  return n;
}

/** Una pasada (corre cada minuto). Devuelve cuántos avisos o acciones hizo. */
export async function revisar(ahora = Date.now()) {
  return (await sinAceptar(ahora)) + (await sinResponder(ahora)) + (await sinRepartidor(ahora));
}
