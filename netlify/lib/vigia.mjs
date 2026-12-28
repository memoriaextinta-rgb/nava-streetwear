// Revisor de cada minuto.
// Pedidos sin aceptar: le repite el aviso al local cada 2 minutos, avisa al admin a los 5 y a los 15 lo
// cancela solo (si estaba pagado, el local le debe el reembolso).
// Pedidos aceptados sin pagar: a los 12 minutos (2 más que el plazo del cliente) los cancela.
// Pedidos sin repartidor: a los 3 minutos se lo ofrece al repartidor activo con menos viajes del día, y
// cada 2 minutos al siguiente, hasta que alguien lo tome. Si a los 10 minutos sigue sin nadie, avisa al local y al
// admin; repite a los 30, a los 60 y después cada hora, hasta las 6 horas.
// Locales directos: cumplido el minuto para cancelar, el pedido pasa a los repartidores (si no lo pasó antes la app). Si en 45 minutos nadie lo toma, se cancela solo (el cliente todavía no pagó nada).
import { db } from "./base.mjs";
import { avisarAutoCancel, avisarCancelado, avisarDemora, avisarPedido, avisarSinRepartidor, ofrecerPedido, olvidarCliente, VIGIA } from "./avisos.mjs";
import { accion, guardar, leer, liberar, listar, PLAZO_PAGO, verificarPago, VIGIA_ESPERA, VIGIA_PAGO, VIGIA_REP } from "./pedidos.mjs";
import { todos } from "./repartidores.mjs";

const MIN = 60e3;
const CADA = 2 * MIN, DEMORA = 5 * MIN, CANCELAR = 15 * MIN, SIN_NADIE = 45 * MIN;
const OFRECER = 3 * MIN, SIGUIENTE = 2 * MIN, OLVIDAR = 60 * MIN;
const SIN_REP = [10, 30, 60, 120, 180, 240, 300, 360].map((m) => m * MIN);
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
    if (tocan > (v.avisos || 0)) { await avisarPedido(p, true); v.avisos = tocan; n++; }
    if (edad >= DEMORA && !v.admin) { await avisarDemora(p, Math.floor(edad / MIN)); v.admin = true; n++; }
    await db().setJSON(b.key, v);
  }
  return n;
}

async function sinPagar(ahora) {
  const { blobs } = await db().list({ prefix: VIGIA_PAGO });
  let n = 0;
  for (const b of blobs) {
    const id = b.key.slice(VIGIA_PAGO.length);
    try {
      const v = await db().get(b.key, { type: "json" });
      // Por si pagó y el aviso de Mercado Pago no llegó.
      const p = await verificarPago(id);
      if (p?.estado === "pago_pendiente") {
        if (ahora - (v?.t || 0) < PLAZO_PAGO + 2 * MIN) continue;
        await avisarCancelado(await accion(id, "pago", "cancelar"), "pago"); n++;
      }
      await db().delete(b.key);
      await olvidarCliente(id);
    } catch (err) { console.error("pedido sin pagar", id, err.message); }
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
    if (!v || !r?.data || r.data.estado !== "buscando") { await db().delete(b.key); continue; }
    if (r.data.directo && !r.data.rep && edad >= SIN_NADIE) {
      await db().delete(b.key);
      try { await avisarAutoCancel(await accion(id, "auto", "cancelar")); n++; } catch (err) { console.error("cancelación sin repartidor", id, err.message); }
      continue;
    }
    const avisosRep = SIN_REP.filter((t) => edad >= t).length;
    if (avisosRep > (v.avisos || 0)) {
      const ultimo = avisosRep === SIN_REP.length;
      await avisarSinRepartidor(r.data, Math.floor(edad / MIN), ultimo); n++;
      if (ultimo) { await db().delete(b.key); continue; }
      v.avisos = avisosRep; await db().setJSON(b.key, v);
    }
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

async function enEspera(ahora) {
  const { blobs } = await db().list({ prefix: VIGIA_ESPERA });
  let n = 0;
  for (const b of blobs) {
    const id = b.key.slice(VIGIA_ESPERA.length);
    try {
      const p = await liberar(id, ahora);
      if (p?.estado === "nuevo") continue; // todavía en su minuto
      await db().delete(b.key); n++;
    } catch (err) { console.error("pedido en espera", id, err.message); }
  }
  return n;
}

/** Una pasada (corre cada minuto). Devuelve cuántos avisos o acciones hizo. */
export async function revisar(ahora = Date.now()) {
  return (await enEspera(ahora)) + (await sinAceptar(ahora)) + (await sinPagar(ahora)) + (await sinRepartidor(ahora));
}
