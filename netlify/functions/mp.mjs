// Conexión de la cuenta de Mercado Pago del dueño (OAuth).
// POST /api/mp/conectar (con sesión) → { url } para autorizar · GET /api/mp/callback (vuelta de Mercado Pago)
// GET /api/mp/estado (con sesión) → { conectada, comision, oauth } · POST /api/mp/desconectar (con sesión)
import crypto from "node:crypto";
import { dataStore, handle, isAuthorized, json } from "../lib/common.mjs";
import { MP_AUTH, comisionPct, conectar, cuentaConectada, desconectar, oauthListo } from "../lib/mpcuenta.mjs";

const origen = (req) => process.env.URL || new URL(req.url).origin;
const volver = (req, estado) => new Response(null, { status: 302, headers: { location: `${origen(req)}/?mp=${estado}#admin`, "cache-control": "no-store" } });

export default handle(async (req, context) => {
  const accion = context?.params?.accion || new URL(req.url).pathname.split("/").pop();
  const redirect = `${origen(req)}/api/mp/callback`;
  if (accion === "callback") {
    const q = new URL(req.url).searchParams, est = await dataStore().get("mp-state", { type: "json" });
    if (!est || est.exp < Date.now() || !q.get("state") || q.get("state") !== est.state) return volver(req, "vencido");
    await dataStore().delete("mp-state");
    if (!q.get("code")) return volver(req, "cancelado");
    try { await conectar(q.get("code"), redirect); } catch (err) { console.error(err); return volver(req, "error"); }
    return volver(req, "ok");
  }
  if (!(await isAuthorized(req))) return json({ error: "La sesión venció. Volvé a entrar al panel." }, 401);
  if (accion === "estado" && req.method === "GET") {
    const c = await cuentaConectada();
    return json({ conectada: Boolean(c), desde: c?.conectada || null, comision: comisionPct(), oauth: oauthListo() });
  }
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);
  if (accion === "conectar") {
    if (!oauthListo()) return json({ error: "La conexión con Mercado Pago todavía no está habilitada en esta web." }, 503);
    const state = crypto.randomBytes(24).toString("hex");
    await dataStore().setJSON("mp-state", { state, exp: Date.now() + 15 * 60 * 1000 });
    const u = new URL(MP_AUTH);
    u.search = new URLSearchParams({ client_id: process.env.MP_CLIENT_ID, response_type: "code", platform_id: "mp", state, redirect_uri: redirect }).toString();
    return json({ url: u.toString() });
  }
  if (accion === "desconectar") { await desconectar(); return json({ ok: true }); }
  return json({ error: "No encontrado." }, 404);
});

export const config = { path: "/api/mp/:accion" };
