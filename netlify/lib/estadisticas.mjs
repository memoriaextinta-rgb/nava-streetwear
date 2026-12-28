// Estadísticas del panel general: ventas, pedidos y comisión de un mes (hora de Argentina).
import { db, fail, str } from "./base.mjs";

const TZ = "America/Argentina/Buenos_Aires";
const fechaAR = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const horaAR = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hourCycle: "h23" });

/** Mes "YYYY-MM" pedido o el actual. Argentina es UTC-3 todo el año. */
function rango(mes) {
  const m = /^(\d{4})-(\d{2})$/.exec(str(mes, 7)) || /^(\d{4})-(\d{2})/.exec(fechaAR.format(new Date()));
  const y = +m[1], mm = +m[2];
  if (mm < 1 || mm > 12 || y < 2024 || y > 2100) fail(400, "Mes inválido.");
  return { mes: `${y}-${String(mm).padStart(2, "0")}`, desde: Date.UTC(y, mm - 1, 1, 3), hasta: Date.UTC(y, mm, 1, 3), dias: new Date(Date.UTC(y, mm, 0)).getUTCDate() };
}

/** El id del pedido empieza con la hora de creación en base 36: se filtra el mes sin leer todos. */
const msDeId = (id) => parseInt(id.slice(0, 9), 36);

export async function delMes(mesTxt, nombres = {}) {
  const r = rango(mesTxt);
  const { blobs } = await db().list({ prefix: "pedidos/" });
  const keys = blobs.map((b) => b.key).filter((k) => { const t = msDeId(k.slice(8)); return t >= r.desde && t < r.hasta; });
  const ps = [];
  for (let i = 0; i < keys.length; i += 25) {
    for (const p of await Promise.all(keys.slice(i, i + 25).map((k) => db().get(k, { type: "json" })))) if (p) ps.push(p);
  }
  const porDia = Array.from({ length: r.dias }, (_, i) => ({ dia: i + 1, pedidos: 0, ventas: 0 }));
  const porHora = Array.from({ length: 24 }, (_, h) => ({ hora: h, pedidos: 0 }));
  const locs = new Map(), prods = new Map();
  const t = { entregados: 0, cancelados: 0, enCurso: 0, ventas: 0, pagadoMp: 0, comision: 0, envios: 0, montoEnvios: 0, retiros: 0, mesas: 0, aConfirmar: 0, tarifas: 0, tarifasEfectivo: 0 };
  for (const p of ps) {
    if (p.estado === "pago_pendiente") continue; // nunca se pagó: no es un pedido real
    const L = locs.get(p.slug) || { slug: p.slug, nombre: nombres[p.slug] || p.local?.nombre || p.slug, pedidos: 0, ventas: 0, pagadoMp: 0, comision: 0, cancelados: 0 };
    locs.set(p.slug, L);
    // Mesa: la tarifa de la cuenta está anotada en uno de sus pedidos (mesas.mjs). Si la cobró el mozo, no hay tarifa.
    const tarifa = p.mesaCobro?.tarifa ?? (p.tarifa || 0), fee = p.mesaCobro?.fee ?? (p.mpFee || 0);
    if (p.estado === "cancelado") {
      t.cancelados++; L.cancelados++;
      // La tarifa no se devuelve: si el reembolso lo hizo el local, sigue siendo ganancia de Seven.
      if (p.devolucion?.via === "local") { t.tarifas += tarifa; t.comision += fee; L.comision += fee; }
      continue;
    }
    if (p.estado !== "entregado") { t.enCurso++; continue; }
    const comida = p.aConfirmar ? 0 : p.subtotal;
    t.entregados++; t.ventas += comida; L.pedidos++; L.ventas += comida;
    if (p.aConfirmar) t.aConfirmar++;
    if (p.pagado) {
      t.tarifas += tarifa; t.comision += fee; L.comision += fee;
      if (p.pagoVia !== "mozo") { t.pagadoMp += comida; L.pagadoMp += comida; }
    }
    else if (p.pago === "efectivo" || p.directo) t.tarifasEfectivo += tarifa;
    if (p.entrega === "envio") { t.envios++; t.montoEnvios += p.envio || 0; } else if (p.entrega === "mesa") t.mesas++; else t.retiros++;
    const f = new Date(p.creado), d = +fechaAR.format(f).slice(8, 10);
    porDia[d - 1].pedidos++; porDia[d - 1].ventas += comida;
    porHora[+horaAR.format(f) % 24].pedidos++;
    for (const x of p.items || []) {
      const k = `${p.slug}|${x.nombre}`;
      const P = prods.get(k) || { nombre: x.nombre, local: L.nombre, cantidad: 0 };
      P.cantidad += x.q; prods.set(k, P);
    }
  }
  const conPrecio = t.entregados - t.aConfirmar;
  return {
    mes: r.mes, totales: { ...t, ticket: conPrecio ? Math.round(t.ventas / conPrecio) : 0 },
    locales: [...locs.values()].sort((a, b) => b.ventas - a.ventas || b.pedidos - a.pedidos),
    porDia, porHora, productos: [...prods.values()].sort((a, b) => b.cantidad - a.cantidad).slice(0, 8),
  };
}
