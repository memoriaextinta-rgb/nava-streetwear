// Cuenta de Mercado Pago del dueño conectada por OAuth a la aplicación de quien administra la web.
// Con esa conexión, cada pago puede llevar una comisión (marketplace_fee) que Mercado Pago acredita
// directo en la cuenta de la aplicación. Variables en Netlify: MP_CLIENT_ID, MP_CLIENT_SECRET y COMISION_PCT.
import { dataStore } from "./common.mjs";

export const MP_API = process.env.MP_API_URL || "https://api.mercadopago.com";
export const MP_AUTH = process.env.MP_AUTH_URL || "https://auth.mercadopago.com.ar/authorization";
const KEY = "mp-cuenta";
const RENOVAR_DIAS = 15;

/** Porcentaje de comisión (0 a 50). 0 si no está configurado. */
export function comisionPct() {
  const n = Number(String(process.env.COMISION_PCT || "").replace(",", "."));
  return n > 0 && n <= 50 ? n : 0;
}

export const oauthListo = () => Boolean(process.env.MP_CLIENT_ID && process.env.MP_CLIENT_SECRET);

async function pedirToken(body) {
  const r = await fetch(`${MP_API}/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ client_id: process.env.MP_CLIENT_ID, client_secret: process.env.MP_CLIENT_SECRET, ...body }),
  });
  if (!r.ok) throw new Error(`Mercado Pago OAuth ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const d = await r.json();
  if (!d.access_token) throw new Error("Mercado Pago OAuth sin access_token");
  const cuenta = {
    access_token: d.access_token,
    refresh_token: d.refresh_token || "",
    user_id: d.user_id || null,
    vence: Date.now() + (Number(d.expires_in) || 15552000) * 1000,
    conectada: new Date().toISOString(),
  };
  await dataStore().setJSON(KEY, cuenta);
  return cuenta;
}

/** Cambia el código que devuelve Mercado Pago por la clave del dueño y la guarda. */
export const conectar = (code, redirect_uri) => pedirToken({ grant_type: "authorization_code", code, redirect_uri });

/** Clave de la cuenta conectada, renovada si está por vencer. null si no hay cuenta conectada. */
export async function cuentaConectada() {
  const c = await dataStore().get(KEY, { type: "json" });
  if (!c?.access_token) return null;
  if (c.vence - Date.now() < RENOVAR_DIAS * 86400 * 1000 && c.refresh_token && oauthListo()) {
    try { return await pedirToken({ grant_type: "refresh_token", refresh_token: c.refresh_token }); }
    catch (err) { console.error(err); if (c.vence <= Date.now()) return null; }
  }
  return c.vence > Date.now() ? c : null;
}

export const desconectar = () => dataStore().delete(KEY);
