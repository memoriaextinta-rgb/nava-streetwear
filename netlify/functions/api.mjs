// API de la app: una sola función con rutas bajo /api/. Público (carta, pedidos, inscripción),
// panel general (admin), panel de cada local y pantalla de repartidores.
import crypto from "node:crypto";
import {
  HttpError, adminPassword, body, checkPw, db, fail, fotos, hashPw, json, makeToken, pause, readToken, safeEqual, str, verToken,
} from "../lib/base.mjs";
import { abierto, ajustes, cambiarLocales, cuitValido, limpiarAjustes, limpiarLocal, locales, mezclarLocales, publico, SOLO_DIRECTO, visible } from "../lib/datos.mjs";
import * as altas from "../lib/altas.mjs";
import { deRep, deudas, saldar } from "../lib/deudas.mjs";
import { callback, comisionPct, cuenta, desconectar, linkConectar, oauthListo, preferencia } from "../lib/mp.mjs";
import { accion, conFee, crear, esDelRep, leer, listar, reembolsado, verificarPago, vistaCliente, vistaRep, transferido, volvio, liberar, vencido } from "../lib/pedidos.mjs";
import * as avisos from "../lib/avisos.mjs";
import * as clientes from "../lib/clientes.mjs";
import { esAdmin, guardarAdmins, leerAdmins } from "../lib/admins.mjs";
import { rangoDe } from "../lib/rangos.mjs";
import { delMes } from "../lib/estadisticas.mjs";
import * as visitas from "../lib/visitas.mjs";
import * as quejas from "../lib/quejas.mjs";
import * as reps from "../lib/repartidores.mjs";
import * as mesas from "../lib/mesas.mjs";

const origen = (req) => process.env.URL || new URL(req.url).origin;
const FOTO_TIPOS = new Set(["image/jpeg", "image/png", "image/webp"]);
const ACTIVOS = new Set(["pago_pendiente", "nuevo", "preparando", "buscando", "asignado", "listo", "en_camino"]);

/** Los repartidores quedan con la sesión abierta 30 días (se corta al darles un código nuevo o la baja). */
const REP_DIAS = 90;

async function sesion(req, rol) {
  const t = readToken(req);
  if (!t || t.r !== rol) fail(401, "La sesión venció. Volvé a entrar.");
  if (rol === "local") {
    const l = (await locales()).find((x) => x.slug === t.id);
    if (!l?.pw || l.pw.hash.slice(0, 12) !== t.v) fail(401, "La sesión venció. Volvé a entrar.");
    return l;
  }
  if (rol === "rep") {
    const r = await reps.leer(t.id);
    if (!r || r.estado !== "activo" || r.v !== t.v) fail(401, "Tu acceso cambió. Volvé a entrar con tu código.");
    return r;
  }
  return t;
}

const mpEstado = async (slug) => Boolean(await cuenta(slug));
/** Versión del acceso del local: cambia al ponerle otra contraseña, y con eso vencen sus links. */
const versionLocal = (l) => l.pw?.hash.slice(0, 12) || "sin-clave";
/** Los links para conectar Mercado Pago valen 7 días. */
const MP_LINK_HORAS = 7 * 24;

async function rutas(req, partes) {
  const [a, b, c] = partes, m = req.method;

  // ---------- público ----------
  if (a === "app" && m === "GET") {
    const [aj, ls] = await Promise.all([ajustes(), locales()]);
    const vis = ls.filter(visible);
    const mps = await Promise.all(vis.map((l) => mpEstado(l.slug)));
    // Un local sumado desde la app sin Mercado Pago conectado no aparece (por ejemplo, si lo desconectó).
    const lista = vis.map((l, i) => [l, mps[i]]).filter(([l, mp]) => !l.dueno || mp || l.efectivo || l.directo);
    return json({ ajustes: aj, locales: lista.map(([l, mp]) => ({ ...publico(l, mp), ...(aj.pausaTotal ? { pausado: true, abierto: false } : { abierto: abierto(l) }) })) });
  }
  if (a === "pedidos" && !b && m === "POST") {
    const d = await body(req);
    const p = await crear(d);
    if (p.entrega === "mesa") { await mesas.agregar(p); return json({ id: p.id, k: p.k, mesa: p.mesa }); }
    // Con la cuenta de Google abierta, el pedido queda en «Mis pedidos». Sin sesión válida, se pide igual.
    const tc = readToken(req);
    if (tc?.r === "cli") await clientes.anotarPedido(tc.id, p, { ...d.cliente, entrega: d.entrega, zona: d.zona, direccion: d.direccion, referencia: d.referencia, ubic: d.ubic });
    return json({ id: p.id, k: p.k });
  }
  if (a === "pedidos" && b && !c && m === "GET") {
    const r = await leer(b); const k = new URL(req.url).searchParams.get("k") || "";
    if (!r || !safeEqual(k, r.data.k)) fail(404, "No encontramos ese pedido.");
    const p = await verificarPago(b);
    return json(vistaCliente(p));
  }
  if (a === "pedidos" && b && c === "cancelar" && m === "POST") {
    const r = await leer(b); const k = (await body(req)).k || "";
    if (!r || !safeEqual(k, r.data.k)) fail(404, "No encontramos ese pedido.");
    // Por si pagó recién y el aviso de Mercado Pago todavía no llegó.
    await verificarPago(b);
    const p = await accion(b, "cliente", "cancelar");
    await avisos.avisarCancelado(p);
    return json(vistaCliente(p));
  }
  if (a === "pedidos" && b && c === "transferi" && m === "POST") {
    const r = await leer(b); const k = (await body(req)).k || "";
    if (!r || !safeEqual(k, r.data.k)) fail(404, "No encontramos ese pedido.");
    return json(vistaCliente(await transferido(b)));
  }
  if (a === "pedidos" && b && c === "push" && m === "POST") {
    const r = await leer(b); const k = new URL(req.url).searchParams.get("k") || "";
    if (!r || !safeEqual(k, r.data.k)) fail(404, "No encontramos ese pedido.");
    if (!["nuevo", "pago_pendiente"].includes(r.data.estado) && !(r.data.directo && r.data.estado === "buscando")) fail(409, "Este pedido ya no necesita avisos.");
    await avisos.suscribir(avisos.pedPush(b), (await body(req)).sub);
    return json({ ok: true });
  }
  if (a === "pedidos" && b && c === "pagar" && m === "POST") {
    const r = await leer(b); const k = (await body(req)).k || "";
    if (!r || !safeEqual(k, r.data.k)) fail(404, "No encontramos ese pedido.");
    // Primero mira si ya pagó: no se cobra dos veces.
    const p = await verificarPago(b);
    if (p.estado !== "pago_pendiente") fail(409, p.pagado ? "Este pedido ya está pagado." : p.estado === "nuevo" ? "Todavía no hay que pagar: esperá a que el local acepte." : "Este pedido ya no espera un pago.");
    if (p.pagarAntes <= Date.now()) fail(409, "Se pasó el tiempo para pagar este pedido. Hacelo de nuevo.");
    const mp = await cuenta(r.data.slug); if (!mp) fail(503, "El local desconectó Mercado Pago. Escribile por WhatsApp.");
    const pref = await preferencia(p, mp, origen(req));
    if (!pref?.url) fail(502, "Mercado Pago no respondió. Probá de nuevo en un momento.");
    await conFee(p, pref.fee);
    return json({ url: pref.url });
  }
  // Modo mesa: /api/mesa/{local}/{n}[/llamar|/pagar]
  if (a === "mesa" && b && c) {
    const n = Number(c), l = await mesas.localConMesa(str(b, 40), n), d = partes[3];
    if (!d && m === "GET") return json(await mesas.vista(l, n, await mpEstado(l.slug)));
    if (d === "llamar" && m === "POST") { await mesas.llamar(l, n, (await body(req)).motivo); return json({ ok: true }); }
    if (d === "pagar" && m === "POST") return json({ url: await mesas.pagar(l, n, origen(req)) });
    fail(404, "No encontrado.");
  }
  if (a === "mp" && b === "webhook") {
    const q = new URL(req.url).searchParams, id = q.get("p") || "";
    if (/^[0-9a-z]{15}$/.test(id)) await verificarPago(id);
    const mm = (q.get("m") || "").match(/^([a-z0-9-]{1,40})\.(\d{1,2})$/);
    if (mm) await mesas.verificar(mm[1], Number(mm[2]));
    return json({ ok: true });
  }
  if (a === "mp" && b === "callback" && m === "GET") {
    const { est, desde } = await callback(new URL(req.url).searchParams, `${origen(req)}/api/mp/callback`);
    const destino = desde === "link" ? `/conectar-mp?listo=${est}` : `/local?mp=${est}`;
    return new Response(null, { status: 302, headers: { location: `${origen(req)}${destino}`, "cache-control": "no-store" } });
  }
  // Link que el admin le manda al dueño para conectar Mercado Pago sin entrar al panel.
  if (a === "mp" && b === "link" && (m === "GET" || m === "POST")) {
    const raw = m === "GET" ? new URL(req.url).searchParams.get("t") : (await body(req)).t;
    const t = verToken(str(raw, 600)), l = t?.r === "mplink" ? (await locales()).find((x) => x.slug === t.id) : null;
    if (!l || versionLocal(l) !== t.v) fail(401, "Este link venció. Pedile uno nuevo a Seven.");
    if (m === "GET") return json({ nombre: l.nombre, logo: l.logo, color: l.color, conectado: await mpEstado(l.slug) });
    if (!oauthListo()) fail(503, "La conexión con Mercado Pago todavía no está habilitada.");
    return json({ url: await linkConectar(l.slug, `${origen(req)}/api/mp/callback`, "link") });
  }
  // ---------- cuenta del cliente (Google) ----------
  if (a === "cliente" && b === "google" && m === "POST") return json(await clientes.entrar((await body(req)).credential, (await ajustes()).googleClientId));
  if (a === "cliente") {
    const t = readToken(req); if (!t || t.r !== "cli") fail(401, "Tu sesión venció. Volvé a entrar con Google.");
    if (!b && m === "GET") {
      const c = await clientes.leer(t.id);
      const ps = (await Promise.all(c.pedidos.slice(0, 30).map((x) => leer(x.id)))).filter(Boolean).map((r) => r.data);
      return json({
        perfil: { ...clientes.perfil(c), admin: await esAdmin(c), rango: await rangoDe(c), repartidor: Boolean(await reps.buscarPorGoogle(t.id)) },
        pedidos: ps.map((p) => ({ ...vistaCliente(p), k: p.k, slug: p.slug, items: p.items.map(({ id, op, q, nota, nombre, precio }) => ({ id, op, q, nota, nombre, precio })) })),
      });
    }
    if (b === "datos" && m === "PUT") return json({ perfil: await clientes.guardarDatos(t.id, (await body(req)).datos) });
    // Dueños de locales: suman su local y entran a su panel con la misma cuenta de Google.
    if (b === "locales" && m === "GET") return json({ locales: await altas.deCuenta(t.id) });
    if (b === "local" && !c && m === "POST") {
      const r = await altas.sumar(t.id, await body(req));
      await avisos.avisarNuevoLocal(r.local);
      return json({ token: r.token, slug: r.slug });
    }
    if (b === "local" && c === "entrar" && m === "POST") return json(await altas.entrar(t.id, (await body(req)).slug));
    // Una cuenta de Google de la lista de administradores entra al panel sin contraseña.
    if (b === "admin" && m === "POST") {
      if (!(await esAdmin(await clientes.leer(t.id)))) fail(403, "Esta cuenta no es de administrador.");
      return json({ token: makeToken("admin") });
    }
    if (b === "direcciones" && m === "PUT") return json({ perfil: await clientes.guardarDirecciones(t.id, (await body(req)).direcciones) });
    if (b === "favs" && m === "PUT") return json({ perfil: await clientes.guardarFavs(t.id, (await body(req)).favs) });
    if (b === "borrar" && m === "POST") { await clientes.borrar(t.id); return json({ ok: true }); }
    fail(404, "No encontrado.");
  }
  if (a === "push" && b === "clave" && m === "GET") return json({ clave: await avisos.clavePublica() });
  // Botones de la notificación: el pase firmado dice qué pedido y de qué local.
  if (a === "notif" && m === "POST") {
    const t = readToken(req); if (!t || t.r !== "notif") fail(401, "El aviso venció. Abrí el panel para ver el pedido.");
    const acc = str((await body(req)).accion, 20);
    if (!["aceptar", "cancelar"].includes(acc)) fail(400, "Acción desconocida.");
    if (!(await locales()).some((l) => l.slug === t.v)) fail(404, "Ese local ya no está en la app.");
    const p = await accion(t.id, "local", acc, t.v);
    return json({ ok: true, estado: p.estado, devolucion: vistaCliente(p).devolucion });
  }
  if (a === "repartidores" && m === "POST") return json(await reps.inscribir(await body(req)));
  if (a === "quejas" && m === "POST") return json(await quejas.crear(await body(req)));
  if (a === "visita" && m === "POST") { await visitas.sumar(req, await body(req)); return json({ ok: true }); }
  if (a === "foto" && b && m === "GET") {
    if (!/^[0-9a-f]{32}$/.test(b)) fail(404, "Foto no encontrada.");
    const e = await fotos().getWithMetadata(b, { type: "arrayBuffer" }); if (!e) fail(404, "Foto no encontrada.");
    return new Response(e.data, { headers: { "content-type": e.metadata?.type || "image/jpeg", "cache-control": "public, max-age=31536000, immutable" } });
  }

  // ---------- ingreso ----------
  if (a === "login" && m === "POST") {
    const d = await body(req);
    if (d.tipo === "admin") {
      if (!safeEqual(str(d.password), adminPassword())) { await pause(); fail(401, "Contraseña incorrecta."); }
      return json({ token: makeToken("admin") });
    }
    if (d.tipo === "local") {
      const l = (await locales()).find((x) => x.slug === str(d.slug, 40));
      if (!l?.pw || !checkPw(str(d.password), l.pw)) { await pause(); fail(401, "Local o contraseña incorrectos."); }
      return json({ token: makeToken("local", l.slug, l.pw.hash.slice(0, 12)), slug: l.slug });
    }
    if (d.tipo === "rep") {
      const r = await reps.buscarPorWa(d.wa);
      if (!r?.codigo || !checkPw(str(d.codigo), r.codigo)) { await pause(); fail(401, "WhatsApp o código incorrectos. Si no tenés código, pedíselo al administrador."); }
      return json({ token: makeToken("rep", r.id, r.v, REP_DIAS * 24) });
    }
    // Con la cuenta de Google que el repartidor vinculó: entra sin código.
    if (d.tipo === "repgoogle") {
      const t = verToken(str(d.token, 600)), r = t?.r === "cli" ? await reps.buscarPorGoogle(t.id) : null;
      if (!r) fail(401, "Tu cuenta de Google no está vinculada a ningún repartidor. Entrá una vez con el link que te mandamos.");
      return json({ token: makeToken("rep", r.id, r.v, REP_DIAS * 24) });
    }
    // Link de acceso directo que manda el admin: vale 7 días y deja de valer si se le genera un código nuevo.
    if (d.tipo === "replink") {
      const t = verToken(str(d.token, 600)), r = t?.r === "replink" ? await reps.leer(t.id) : null;
      if (!r || r.estado !== "activo" || r.v !== t.v) { await pause(); fail(401, "Este link venció o ya no sirve. Pedile uno nuevo al administrador."); }
      return json({ token: makeToken("rep", r.id, r.v, REP_DIAS * 24) });
    }
    fail(400, "Elegí cómo entrar.");
  }

  // ---------- fotos (admin o local) ----------
  if (a === "foto" && !b && m === "POST") {
    const t = readToken(req); if (!t || !["admin", "local"].includes(t.r)) fail(401, "La sesión venció. Volvé a entrar.");
    if (t.r === "local") await sesion(req, "local");
    const type = (req.headers.get("content-type") || "").split(";")[0].trim();
    if (!FOTO_TIPOS.has(type)) fail(415, "Subí una foto en JPG, PNG o WEBP.");
    const buf = await req.arrayBuffer();
    if (!buf.byteLength || buf.byteLength > 4 * 1024 * 1024) fail(413, "La foto tiene que pesar menos de 4 MB.");
    const k = crypto.randomBytes(16).toString("hex");
    await fotos().set(k, buf, { metadata: { type } });
    return json({ url: `/api/foto/${k}` });
  }

  // ---------- panel general ----------
  if (a === "admin") {
    await sesion(req, "admin");
    if (!b && m === "GET") {
      const [aj, ls, rs] = await Promise.all([ajustes(), locales(), reps.todos()]);
      const mps = await Promise.all(ls.map((l) => mpEstado(l.slug)));
      return json({
        ajustes: aj, repartidores: rs.map(reps.vista), comision: comisionPct(), oauth: oauthListo(), soloDirecto: SOLO_DIRECTO, deudas: await deudas(),
        locales: ls.map(({ pw, ...l }, i) => ({ ...l, tieneClave: Boolean(pw), mp: mps[i] })),
      });
    }
    if (b === "pedidos" && m === "GET") {
      const ps = await listar(() => true, 150);
      return json({ pedidos: ps.map((p) => ({ ...vistaCliente(p), slug: p.slug, cliente: p.cliente, direccion: p.direccion, rep: p.rep, rep2: p.rep2 || null, vuelta: p.vuelta || "", mpFee: p.mesaCobro?.fee ?? p.mpFee, tarifa: p.mesaCobro?.tarifa ?? (p.tarifa || 0) })) });
    }
    if (b === "ajustes" && m === "PUT") {
      const crudo = await body(req), aj = limpiarAjustes(crudo), r = crudo?.responsable || {};
      if (!aj.zonas.length) fail(400, "Cargá al menos una zona de envío.");
      const algo = [r.nombre, r.cuit, r.contacto, r.domicilio].some((x) => String(x || "").trim());
      if (algo && !aj.responsable.nombre) fail(400, "Responsable: falta el nombre o la razón social.");
      if (algo && !cuitValido(String(r.cuit || "").replace(/\D/g, ""))) fail(400, "Responsable: el CUIT/CUIL no es válido (11 números).");
      if (algo && !aj.responsable.contacto) fail(400, "Responsable: falta un mail o teléfono de contacto.");
      aj.pausaTotal = (await ajustes()).pausaTotal; // se cambia solo con su botón
      await db().setJSON("ajustes", aj); return json({ ok: true });
    }
    if (b === "pausa" && m === "POST") {
      const aj = await ajustes(); aj.pausaTotal = (await body(req)).pausa !== false;
      await db().setJSON("ajustes", aj); return json({ pausaTotal: aj.pausaTotal });
    }
    if (b === "locales" && m === "PUT") {
      const d = await body(req);
      // `base` es la lista como estaba al abrir el panel. Sin ella (una pestaña vieja) no se puede saber qué cambió.
      if (!Array.isArray(d.locales) || !Array.isArray(d.base)) fail(409, "Hay una versión nueva del panel. Actualizá la página y volvé a guardar.");
      const enviados = d.locales.slice(0, 200).map(limpiarLocal), slugs = enviados.map((l) => l.slug);
      for (const l of enviados) if (l.directo && (l.alias || l.titular)) {
        l.alias = reps.alias(l.alias);
        if (!l.alias) fail(400, `${l.nombre}: el alias tiene que tener de 6 a 20 letras, números o puntos (o un CBU/CVU de 22 números).`);
        if (l.titular.length < 3) fail(400, `${l.nombre}: escribí a nombre de quién está el alias.`);
      }
      if (enviados.some((l) => !l.slug || !l.nombre)) fail(400, "Cada local necesita nombre y dirección web (slug).");
      if (new Set(slugs).size !== slugs.length) fail(400, "Hay dos locales con la misma dirección web.");
      await cambiarLocales(async (prev) => {
        const nuevos = mezclarLocales(prev, d.base.slice(0, 200), enviados);
        // Conectar Mercado Pago es obligatorio para publicar un local que se sumó desde la app.
        for (const l of nuevos) {
          if (!l.dueno || l.pendiente || !prev.find((x) => x.slug === l.slug)?.pendiente) continue;
          if (!l.efectivo && !l.directo && !(await mpEstado(l.slug))) fail(400, `${l.nombre} todavía no conectó su Mercado Pago: conectalo o elegí otra forma de cobro para publicarlo.`);
        }
        return nuevos;
      });
      return json({ ok: true });
    }
    if (b === "saldar" && m === "POST") { const d = await body(req); return json(await saldar(str(d.slug, 40), d.ids)); }
    if (b === "mp-link" && m === "POST") {
      const slug = str((await body(req)).slug, 40), l = (await locales()).find((x) => x.slug === slug);
      if (!l) fail(404, "Primero guardá el local.");
      if (!oauthListo()) fail(503, "La conexión con Mercado Pago todavía no está habilitada.");
      return json({ link: `${origen(req)}/conectar-mp?t=${makeToken("mplink", l.slug, versionLocal(l), MP_LINK_HORAS)}` });
    }
    if (b === "clave-local" && m === "POST") {
      const d = await body(req), pw = str(d.password, 100);
      if (pw.length < 6) fail(400, "La contraseña del local necesita al menos 6 caracteres.");
      const clave = hashPw(pw);
      await cambiarLocales((ls) => { const l = ls.find((x) => x.slug === d.slug); if (!l) fail(404, "No existe ese local."); l.pw = clave; });
      return json({ ok: true });
    }
    if (b === "quejas" && m === "GET") return json({ quejas: await quejas.todas() });
    if (b === "push" && !c && m === "POST") { await avisos.suscribir(avisos.ADMIN_PUSH, (await body(req)).sub); return json({ ok: true }); }
    if (b === "push" && c === "quitar" && m === "POST") { await avisos.desuscribir(avisos.ADMIN_PUSH, (await body(req)).endpoint); return json({ ok: true }); }
    if (b === "push" && c === "probar" && m === "POST") {
      const n = await avisos.probar(avisos.ADMIN_PUSH);
      if (!n) fail(409, "No hay ningún celular con avisos activados.");
      return json({ ok: true, enviados: n });
    }
    if (b === "admins" && m === "GET") return json({ admins: await leerAdmins() });
    if (b === "admins" && m === "PUT") return json({ admins: await guardarAdmins((await body(req)).admins) });
    if (b === "estadisticas" && m === "GET") {
      const nombres = Object.fromEntries((await locales()).map((l) => [l.slug, l.nombre]));
      const st = await delMes(new URL(req.url).searchParams.get("mes"), nombres);
      st.visitas = await visitas.delMes(st.mes, st.porDia.length, nombres);
      return json(st);
    }
    if (b === "queja" && m === "POST") {
      const d = await body(req); return json(await quejas.cambiar(str(d.id, 20), str(d.accion, 20)));
    }
    if (b === "repartidor" && m === "POST") {
      const d = await body(req);
      if (d.accion === "link") {
        const r = await reps.leer(str(d.id, 20));
        if (!r || r.estado !== "activo") fail(400, "Primero aprobalo.");
        return json({ rep: reps.vista(r), link: `${new URL(req.url).origin}/reparto?entrar=${makeToken("replink", r.id, r.v, 7 * 24)}` });
      }
      if (d.accion === "aviso") {
        const r = await reps.leer(str(d.id, 20)), texto = str(d.texto, 300);
        if (!r || r.estado !== "activo") fail(400, "Primero aprobalo.");
        if (!texto) fail(400, "Escribí el mensaje.");
        if (!(await avisos.avisarRep(r.id, texto))) fail(409, `No le llegó: ${r.nombre} no tiene las notificaciones activadas. Escribile por WhatsApp.`);
        return json({ ok: true });
      }
      return json(await reps.cambiar(str(d.id, 20), str(d.accion, 20)));
    }
    if (b === "cancelar" && m === "POST") {
      const p = await accion(str((await body(req)).id, 20), "admin", "cancelar");
      await avisos.avisarCancelado(p, "admin");
      return json({ ok: true, estado: p.estado, devolucion: vistaCliente(p).devolucion });
    }
    fail(404, "No encontrado.");
  }

  // ---------- panel del local ----------
  if (a === "local") {
    const l = await sesion(req, "local");
    if (!b && m === "GET") {
      let ps = await listar((p) => p.slug === l.slug, 80);
      // Si el webhook de Mercado Pago no llegó, confirma acá los pagos de la última hora.
      const pend = ps.filter((p) => p.estado === "pago_pendiente" && Date.now() - new Date(p.creado) < 3600e3).slice(0, 5);
      if (pend.length) {
        const ok = new Map((await Promise.all(pend.map((p) => verificarPago(p.id)))).filter(Boolean).map((p) => [p.id, p]));
        ps = ps.map((p) => ok.get(p.id) || p);
      }
      return json({
        local: { ...publico(l, await mpEstado(l.slug)), categorias: l.categorias, abierto: abierto(l), propio: Boolean(l.dueno) },
        oauth: oauthListo(), comision: comisionPct(), deuda: (await deudas(l.slug))[l.slug]?.total || 0, mesas: l.mesas ? await mesas.delLocal(l) : [],
        pedidos: ps.map((p) => ({ ...vistaCliente(p), cliente: p.cliente, direccion: p.direccion, referencia: p.referencia, nota: p.nota, zona: p.zona?.nombre || "", rep: p.rep, rep2: p.rep2 || null, reparto: p.reparto })),
      });
    }
    if (b === "pedido" && m === "POST") {
      const d = await body(req); const p = await accion(str(d.id, 20), "local", str(d.accion, 20), l.slug);
      if (p.estado === "entregado") for (const x of [p.rep, p.rep2]) if (x) await reps.sumarEntrega(x.id);
      return json({ ok: true, estado: p.estado, devolucion: vistaCliente(p).devolucion });
    }
    if (b === "reembolsado" && m === "POST") {
      const p = await reembolsado(str((await body(req)).id, 20), l.slug);
      return json({ ok: true, devolucion: vistaCliente(p).devolucion });
    }
    if (b === "push" && !c && m === "POST") { await avisos.suscribir(l.slug, (await body(req)).sub); return json({ ok: true }); }
    if (b === "push" && c === "quitar" && m === "POST") { await avisos.desuscribir(l.slug, (await body(req)).endpoint); return json({ ok: true }); }
    if (b === "push" && c === "probar" && m === "POST") {
      const n = await avisos.probar(l.slug);
      if (!n) fail(409, "No hay ningún celular con avisos activados. Tocá «Activar notificaciones».");
      return json({ ok: true, enviados: n });
    }
    // El dueño cambia su logo: solo una foto subida a la app (o vacío para quitarlo).
    if (b === "logo" && m === "PUT") {
      const logo = str((await body(req)).logo, 300);
      if (logo && !/^\/api\/foto\/[0-9a-f]{32}$/.test(logo)) fail(400, "Subí el logo de nuevo.");
      await cambiarLocales((ls) => { const x = ls.find((y) => y.slug === l.slug); if (!x) fail(404, "Ese local ya no está en la app."); x.logo = logo; });
      return json({ ok: true, logo });
    }
    if (b === "carta" && m === "PUT") {
      const d = await body(req);
      await cambiarLocales((ls) => {
        const x = ls.find((y) => y.slug === l.slug); if (!x) fail(404, "Ese local ya no está en la app.");
        for (const k of ["categorias", "pausado", "mesas"]) if (d[k] != null) x[k] = d[k];
      });
      return json({ ok: true });
    }
    if (b === "mesa" && m === "POST") {
      const d = await body(req), n = Number(d.n);
      if (!(Number.isInteger(n) && n >= 1 && n <= (l.mesas || 0))) fail(404, "Esa mesa no existe.");
      if (d.accion === "atendido") await mesas.atendido(l, n);
      else if (d.accion === "cobrada") await mesas.cobrada(l, n);
      else fail(400, "Acción desconocida.");
      return json({ ok: true });
    }
    if (b === "mp" && c === "conectar" && m === "POST") {
      if (!oauthListo()) fail(503, "La conexión con Mercado Pago todavía no está habilitada en la app.");
      return json({ url: await linkConectar(l.slug, `${origen(req)}/api/mp/callback`) });
    }
    if (b === "mp" && c === "desconectar" && m === "POST") { await desconectar(l.slug); return json({ ok: true }); }
    fail(404, "No encontrado.");
  }

  // ---------- repartidores ----------
  if (a === "rep") {
    const r = await sesion(req, "rep");
    if (!b && m === "GET") {
      let ps = await listar((p) => p.estado === "buscando" || vencido(p) || (p.vuelta && p.rep?.id === r.id) || (esDelRep(p, r.id) && (ACTIVOS.has(p.estado)
        || (p.estado === "cancelado" && Date.now() - (p.historial.at(-1)?.t || 0) < 3600e3))), 60);
      // Pedidos directos con el minuto para cancelar ya cumplido: pasan a los repartidores ahora.
      if (ps.some((p) => vencido(p))) ps = (await Promise.all(ps.map((p) => vencido(p) ? liberar(p.id) : p))).filter((p) => p?.estado !== "nuevo");
      // Sesión que se renueva sola: si ya pasó un día desde la última, le damos una nueva de 30 días.
      const t = readToken(req), renovar = t.exp - Date.now() < (REP_DIAS - 1) * 864e5 ? makeToken("rep", r.id, r.v, REP_DIAS * 24) : undefined;
      return json({ yo: reps.vista(r), deuda: (await deudas(deRep(r.id)))[deRep(r.id)]?.total || 0, pedidos: ps.map((p) => vistaRep(p, r.id)), renovar });
    }
    if (b === "pedido" && m === "POST") {
      const d = await body(req); const p = await accion(str(d.id, 20), "rep", str(d.accion, 20), r, { min: d.min });
      if (p.estado === "entregado") for (const x of [p.rep, p.rep2]) if (x) await reps.sumarEntrega(x.id);
      return json({ ok: true, estado: p.estado });
    }
    if (b === "volvi" && m === "POST") { await volvio(str((await body(req)).id, 20), r.id); return json({ ok: true }); }
    if (b === "alias" && m === "POST") return json({ yo: await reps.cambiarAlias(r.id, (await body(req)).alias) });
    if (b === "google" && m === "POST") {
      const t = verToken(str((await body(req)).token, 600));
      if (t?.r !== "cli") fail(401, "Entrá con Google de nuevo.");
      return json({ yo: await reps.vincularGoogle(r.id, t.id) });
    }
    if (b === "push" && !c && m === "POST") { await avisos.suscribir(avisos.repPush(r.id), (await body(req)).sub); return json({ ok: true }); }
    if (b === "push" && c === "quitar" && m === "POST") { await avisos.desuscribir(avisos.repPush(r.id), (await body(req)).endpoint); return json({ ok: true }); }
    if (b === "push" && c === "probar" && m === "POST") {
      if (!(await avisos.probar(avisos.repPush(r.id), str((await body(req)).endpoint, 1000)))) fail(409, "No hay ningún celular con avisos activados.");
      return json({ ok: true });
    }
    fail(404, "No encontrado.");
  }
  fail(404, "No encontrado.");
}

export default async (req) => {
  try {
    const partes = new URL(req.url).pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean);
    return await rutas(req, partes);
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    console.error(err);
    return json({ error: "Error del servidor. Probá de nuevo en un momento." }, 500);
  }
};

export const config = { path: "/api/*" };
