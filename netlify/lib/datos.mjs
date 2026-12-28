// Lectura y validación de los datos de la app: ajustes (zonas, cupos), locales con su carta, y precios del lado del servidor.
import { db, fail, str } from "./base.mjs";
import { SEMILLA } from "./semilla.mjs";

const N = (v) => Math.max(0, Math.round(Number(v) || 0));

/** Ajustes generales. Si todavía no se guardó nada, usa los de la semilla. */
export async function ajustes() {
  const a = (await db().get("ajustes", { type: "json" })) || SEMILLA.ajustes;
  return limpiarAjustes(a);
}

/** Tarifa de servicio para una comida de `sub` pesos: % redondeado a $50, entre el mínimo y el máximo. */
export function tarifaDe(aj, sub) {
  if (!(sub > 0)) return 0;
  const min = aj.tarifaMin || 0, max = Math.max(min, aj.tarifaMax || 0);
  if (!aj.tarifaPct) return min;
  return Math.min(max, Math.max(min, Math.round((sub * aj.tarifaPct) / 100 / 50) * 50));
}

/** Repartidores que lleva un envío: 2 si la comida llega al monto de «pedido grande» (0 = apagado). */
export const repartidoresPara = (aj, sub) => (aj.pedidoGrande > 0 && sub >= aj.pedidoGrande ? 2 : 1);

/** CUIT/CUIL válido: 11 dígitos con dígito verificador (módulo 11). */
export function cuitValido(c) {
  if (!/^\d{11}$/.test(c)) return false;
  const r = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((s, p, i) => s + p * Number(c[i]), 0) % 11;
  const dv = r === 0 ? 0 : 11 - r;
  return dv !== 10 && dv === Number(c[10]);
}

/** Responsable del servicio (lo pide Defensa del Consumidor). Se muestra en términos, privacidad y el pie. */
export function limpiarResponsable(r) {
  const cuit = String(r?.cuit || "").replace(/\D/g, "");
  return { nombre: str(r?.nombre, 80), cuit: cuitValido(cuit) ? cuit : "", contacto: str(r?.contacto, 80), domicilio: str(r?.domicilio, 120) };
}

export function limpiarAjustes(a) {
  return {
    responsable: limpiarResponsable(a?.responsable),
    nombre: str(a?.nombre, 60) || "Seven",
    ciudad: str(a?.ciudad, 60) || "Curuzú Cuatiá",
    whatsapp: str(a?.whatsapp, 20).replace(/\D/g, ""),
    cupo: Math.min(500, Math.max(1, N(a?.cupo) || 25)),
    // Mientras sea true la app muestra un aviso de vista previa y no se indexa en buscadores.
    muestra: a?.muestra !== false,
    // Pausa general: ningún local toma pedidos hasta que el admin la saca (pestaña Locales). Arranca puesta.
    pausaTotal: a?.pausaTotal !== false,
    // Seven no acepta efectivo: un texto viejo que todavía lo ofrezca se reemplaza.
    pagoEnvio: /efectivo/i.test(str(a?.pagoEnvio, 200)) || !str(a?.pagoEnvio, 200) ? "El envío se paga aparte, por transferencia al alias del repartidor." : str(a.pagoEnvio, 200),
    // Tarifa de servicio: la paga el cliente junto con la comida (solo con Mercado Pago) y es la ganancia de la app.
    // Porcentaje de la comida, con mínimo y máximo. Porcentaje 0 = tarifa fija igual al mínimo.
    // ID de cliente OAuth de Google (público): habilita «Entrar con Google» para los clientes. Vacío = apagado.
    googleClientId: /^[0-9a-z-]+\.apps\.googleusercontent\.com$/.test(str(a?.googleClientId, 200)) ? str(a.googleClientId, 200) : "",
    tarifaPct: Math.min(30, Math.max(0, Math.round((a?.tarifaPct == null ? 6 : Number(a.tarifaPct) || 0) * 10) / 10)),
    tarifaMin: Math.min(20000, a?.tarifaMin == null ? 800 : N(a.tarifaMin)),
    tarifaMax: Math.min(50000, a?.tarifaMax == null ? 3000 : N(a.tarifaMax)),
    // Pedido grande: desde este monto de comida lo llevan 2 repartidores (cada uno cobra su envío). 0 = apagado.
    pedidoGrande: Math.min(5000000, a?.pedidoGrande == null ? 70000 : N(a.pedidoGrande)),
    zonas: (Array.isArray(a?.zonas) ? a.zonas : []).slice(0, 40).map((z, i) => ({
      id: str(z?.id, 30) || `z${i + 1}`, nombre: str(z?.nombre, 60), envio: N(z?.envio),
    })).filter((z) => z.nombre),
  };
}

/** Locales guardados (con datos privados). Si todavía no se guardó nada, usa los de la semilla. */
export async function locales() {
  const l = (await db().get("locales", { type: "json" })) || SEMILLA.locales;
  return l.map(limpiarLocal);
}

/**
 * Lee los locales, los cambia con `fn` y los guarda solo si nadie los tocó en el medio (si no, vuelve a empezar
 * con lo último). Así dos locales que guardan a la vez no se borran los cambios. `fn` recibe la lista y devuelve
 * la lista nueva (o nada, si la cambió ahí mismo).
 */
export async function cambiarLocales(fn) {
  for (let i = 0; i < 6; i++) {
    const r = await db().getWithMetadata("locales", { type: "json" });
    const ls = (r?.data || SEMILLA.locales).map(limpiarLocal);
    const nuevos = ((await fn(ls)) || ls).map(limpiarLocal);
    const res = await db().setJSON("locales", nuevos, r ? (r.etag ? { onlyIfMatch: r.etag } : {}) : { onlyIfNew: true });
    if (!res || res.modified !== false) return nuevos;
  }
  fail(409, "Otra persona está guardando cambios. Probá de nuevo en un momento.");
}

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/**
 * Junta lo que guarda el admin con lo que cambió mientras tenía el panel abierto. `base` es lo que el admin vio al
 * abrirlo: lo que no tocó queda como está ahora guardado, y los locales que se sumaron en el medio no se pierden.
 * Si los dos cambiaron lo mismo, avisa en vez de elegir uno.
 */
export function mezclarLocales(actuales, base, enviados) {
  const de = (l) => new Map(l.map((x) => { const y = limpiarLocal(x); return [y.slug, y]; }));
  const act = de(actuales), ant = de(base), env = enviados.map(limpiarLocal);
  const out = [];
  for (const e of env) {
    const a = act.get(e.slug), b = ant.get(e.slug);
    if (!a && b) { if (igual({ ...e, pw: null, dueno: "" }, { ...b, pw: null, dueno: "" })) continue; fail(409, `${e.nombre} ya no está en la app. Actualizá la página.`); }
    if (a && !b) fail(409, `Ya hay un local con la dirección web «${e.slug}». Actualizá la página.`);
    // La clave y el dueño nunca vienen del navegador: se conservan los guardados.
    if (!a) { out.push({ ...e, pw: null, dueno: "" }); continue; }
    const m = { ...a };
    for (const k of Object.keys(e)) {
      if (k === "pw" || k === "dueno" || igual(e[k], b[k]) || igual(e[k], a[k])) continue;
      if (!igual(a[k], b[k])) fail(409, `${a.nombre} cambió ${k === "categorias" ? "su carta" : "sus datos"} mientras tenías el panel abierto. Actualizá la página y hacé tu cambio de nuevo.`);
      m[k] = e[k];
    }
    out.push(m);
  }
  const mandados = new Set(env.map((e) => e.slug));
  return [...out, ...actuales.filter((a) => !ant.has(a.slug) && !mandados.has(a.slug))];
}

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
function limpiarItem(x, i) {
  const ops = (Array.isArray(x?.opciones) ? x.opciones : []).slice(0, 12)
    .map((o) => ({ n: str(o?.n, 60), p: N(o?.p) })).filter((o) => o.n);
  return {
    id: str(x?.id, 40) || `i${i}`, nombre: str(x?.nombre, 90), detalle: str(x?.detalle, 300),
    precio: N(x?.precio), opciones: ops, nota: str(x?.nota, 80),
    foto: str(x?.foto, 300), ref: x?.ref === true, emoji: str(x?.emoji, 8), oculto: x?.oculto === true,
  };
}

/** Normaliza un local: recorta textos, fuerza tipos y descarta campos desconocidos. */
/** Punto del mapa {lat, lng} dentro de la zona de Curuzú Cuatiá, o null. */
export function ubicacion(u) {
  const lat = Number(u?.lat), lng = Number(u?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -30.05 || lat > -29.55 || lng < -58.35 || lng > -57.75) return null;
  return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
}

export function limpiarLocal(l) {
  const h = l?.horario || {};
  return {
    slug: str(l?.slug, 40).toLowerCase().replace(/[^a-z0-9-]/g, ""),
    nombre: str(l?.nombre, 60), tipo: str(l?.tipo, 40), descripcion: str(l?.descripcion, 200),
    logo: str(l?.logo, 300), color: /^#[0-9a-f]{6}$/i.test(l?.color || "") ? l.color : "#f2542d",
    whatsapp: str(l?.whatsapp, 20).replace(/\D/g, ""), instagram: str(l?.instagram, 40).replace(/^@/, ""),
    direccion: str(l?.direccion, 120), ubic: ubicacion(l?.ubic),
    horario: HORA.test(h.abre || "") && HORA.test(h.cierra || "")
      ? { dias: (Array.isArray(h.dias) ? h.dias : []).map(Number).filter((d) => d >= 0 && d <= 6), abre: h.abre, cierra: h.cierra }
      : null,
    // Franjas extra (por ejemplo, turno del mediodía además del de la noche).
    turnos: (Array.isArray(l?.turnos) ? l.turnos : []).slice(0, 6)
      .filter((t) => HORA.test(t?.abre || "") && HORA.test(t?.cierra || ""))
      .map((t) => ({ dias: (Array.isArray(t.dias) ? t.dias : []).map(Number).filter((d) => d >= 0 && d <= 6), abre: t.abre, cierra: t.cierra })),
    horarioTexto: str(l?.horarioTexto, 80),
    pausado: l?.pausado === true, oculto: l?.oculto === true, retiro: l?.retiro !== false && !esDirecto(l),
    // Kiosco o almacén: no cocina, así que al cliente se le dice «están preparando» en vez de «cocinando».
    kiosco: l?.kiosco === true,
    // Solo efectivo: no usa Mercado Pago; se cobra todo al entregar o al retirar. Lo activa el admin.
    efectivo: l?.efectivo === true && !esDirecto(l),
    // Directo: el local no usa Seven. El admin confirma, el repartidor retira y el local cobra en el momento:
    // en efectivo, cuando el repartidor vuelve de entregar (o por transferencia a su alias, si se activa TRANSFERENCIA).
    directo: esDirecto(l), alias: str(l?.alias, 30), titular: str(l?.titular, 60),
    pedidoMinimo: N(l?.pedidoMinimo),
    // Modo mesa: cuántas mesas con QR tiene el local (0 = apagado).
    mesas: !MESAS || esDirecto(l) ? 0 : Math.min(80, Math.max(0, Math.floor(Number(l?.mesas) || 0))),
    categorias: (Array.isArray(l?.categorias) ? l.categorias : []).slice(0, 40).map((c, i) => ({
      id: str(c?.id, 40) || `c${i}`, nombre: str(c?.nombre, 60),
      items: (Array.isArray(c?.items) ? c.items : []).slice(0, 120).map(limpiarItem).filter((x) => x.nombre),
    })).filter((c) => c.nombre),
    pw: l?.pw?.salt && l?.pw?.hash ? { salt: l.pw.salt, hash: l.pw.hash } : null,
    // Alta desde la app: cuenta de Google del dueño y si todavía espera que el admin lo apruebe.
    dueno: str(l?.dueno, 40), pendiente: l?.pendiente === true,
  };
}

/**
 * Todos los locales trabajan en modo directo: el dueño no usa la app, el repartidor retira, cobra en efectivo y
 * vuelve a pagarle. Con SOLO_DIRECTO=0 vuelve a elegirse la forma de cobro local por local.
 */
export const SOLO_DIRECTO = process.env.SOLO_DIRECTO !== "0";
const esDirecto = (l) => SOLO_DIRECTO || l?.directo === true;
/** Transferencia al alias del local en los locales directos. Apagada: por ahora se paga solo en efectivo. */
const TRANSFERENCIA = false;
/** Pedidos desde la mesa con QR: apagado para todos los locales. */
const MESAS = process.env.MESAS === "1";
/** Formas de pago que acepta el local para un pedido con envío o retiro. La primera es la de siempre. */
export const pagosDe = (l) => l.directo ? (TRANSFERENCIA && l.alias && l.titular ? ["efectivo", "transferencia"] : ["efectivo"]) : l.efectivo ? ["efectivo"] : ["mp"];
/** ¿Lo ven los clientes? Los ocultos y los que esperan aprobación, no. */
export const visible = (l) => !l.oculto && !l.pendiente;

/** Versión pública de un local: sin contraseña ni productos ocultos. */
export function publico(l, mp = false) {
  const { pw, dueno, alias, titular, ...rest } = l;
  return {
    ...rest, mp, transferencia: pagosDe(l).includes("transferencia"),
    categorias: l.categorias.map((c) => ({ ...c, items: c.items.filter((x) => !x.oculto) })).filter((c) => c.items.length),
  };
}

/** Precio de una línea del carrito calculado con la carta guardada. null si el producto ya no existe. */
export function linea(local, { id, op, q, nota }) {
  for (const c of local.categorias) for (const x of c.items) {
    if (x.id !== id || x.oculto) continue;
    const o = x.opciones.length ? x.opciones[Math.min(x.opciones.length - 1, Math.max(0, Number(op) || 0))] : null;
    const precio = o ? o.p : x.precio;
    return {
      id, op: o ? x.opciones.indexOf(o) : 0, nombre: o ? `${x.nombre} · ${o.n}` : x.nombre,
      precio, q: Math.max(1, Math.min(30, Math.round(Number(q) || 1))), nota: str(nota, 120),
    };
  }
  return null;
}

/** ¿Está abierto ahora? Hora de Argentina. Sin horario cargado se considera abierto. */
export function abierto(l, ahora = new Date()) {
  if (l.pausado) return false;
  if (!l.horario) return true;
  return [l.horario, ...(l.turnos || [])].some((h) => enFranja(h, ahora));
}

function enFranja(h, ahora) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: "America/Argentina/Buenos_Aires", weekday: "short", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(ahora);
  const g = (t) => p.find((x) => x.type === t).value;
  const d = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(g("weekday")), m = +g("hour") * 60 + +g("minute");
  const [a, c] = [h.abre, h.cierra].map((x) => +x.slice(0, 2) * 60 + +x.slice(3));
  const dias = h.dias.length ? h.dias : [0, 1, 2, 3, 4, 5, 6];
  if (c > a) return dias.includes(d) && m >= a && m < c;
  return (dias.includes(d) && m >= a) || (dias.includes((d + 6) % 7) && m < c); // pasa la medianoche
}
