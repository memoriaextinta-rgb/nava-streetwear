// Pruebas de ingreso y sesiones con la API real, datos en memoria y un Google de mentira. Correr: npm test
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { registerHooks } from "node:module";
import { beforeEach, test } from "node:test";

registerHooks({ resolve: (s, c, next) => (s === "@netlify/blobs" ? { url: new URL("./blobs-memoria.mjs", import.meta.url).href, shortCircuit: true } : next(s, c)) });
process.env.ADMIN_PASSWORD = "clave-de-prueba";
const par = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwks = { keys: [{ ...par.publicKey.export({ format: "jwk" }), kid: "k1" }] };
globalThis.fetch = async () => Response.json(jwks);

const { vaciar } = await import("./blobs-memoria.mjs");
const base = await import("../lib/base.mjs");
const { limpiar } = await import("../lib/intentos.mjs");
const { default: api } = await import("../functions/api.mjs");
const CLIENTE = "prueba.apps.googleusercontent.com";

async function llamar(ruta, { m = "GET", d, token, ip = "1.1.1.1" } = {}) {
  const r = await api(new Request(`https://x.test/api/${ruta}`, { method: m, headers: token ? { authorization: `Bearer ${token}` } : {}, body: d ? JSON.stringify(d) : undefined }), { ip });
  return { s: r.status, d: await r.json() };
}
const post = (ruta, d, o = {}) => llamar(ruta, { m: "POST", d, ...o });
function google(sub) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const p = `${b({ alg: "RS256", kid: "k1" })}.${b({ iss: "accounts.google.com", aud: CLIENTE, exp: Date.now() / 1000 + 600, sub, name: "Dueña", email: `${sub}@x.test`, email_verified: true })}`;
  return post("cliente/google", { credential: `${p}.${crypto.sign("RSA-SHA256", Buffer.from(p), par.privateKey).toString("base64url")}` });
}
const admin = async (ip = "9.9.9.9") => (await post("login", { tipo: "admin", password: process.env.ADMIN_PASSWORD }, { ip })).d.token;
async function repartidor() {
  await post("repartidores", { nombre: "Repa Uno", wa: "3774111222", vehiculo: "Moto", alias: "repa.uno", mayor: true, acepta: true });
  const t = await admin(), id = (await llamar("admin", { token: t })).d.repartidores[0].id;
  return { t, id, codigo: (await post("admin/repartidor", { id, accion: "aprobar" }, { token: t })).d.codigo };
}
const mal = (c) => (c === "000000" ? "000001" : "000000");
const entrarRep = (codigo, ip) => post("login", { tipo: "rep", wa: "3774111222", codigo }, { ip });

beforeEach(async () => {
  vaciar(); process.env.ADMIN_PASSWORD = "clave-de-prueba"; process.env.SESSION_SECRET = "s".repeat(40);
  await base.db().setJSON("ajustes", { googleClientId: CLIENTE, zonas: [{ id: "z", nombre: "Centro", envio: 1000 }] });
  await base.db().setJSON("locales", []);
});

test("el código correcto entra; tras 5 fallos esa conexión queda bloqueada aunque acierte", async () => {
  const { codigo } = await repartidor();
  assert.equal((await entrarRep(codigo)).s, 200);
  for (let i = 0; i < 5; i++) assert.equal((await entrarRep(mal(codigo))).s, 401);
  assert.equal((await entrarRep(codigo)).s, 429);
  assert.equal((await entrarRep(codigo, "2.2.2.2")).s, 200, "otra conexión sigue entrando");
});

test("muchos intentos a la vez no saltean el límite", async () => {
  const { codigo } = await repartidor();
  const rs = await Promise.all(Array.from({ length: 40 }, () => entrarRep(mal(codigo))));
  assert.ok(rs.filter((r) => r.s === 401).length <= 5);
  assert.ok(rs.every((r) => r.s === 401 || r.s === 429));
});

test("cambiar de conexión tampoco: tope por usuario, y el link del admin sigue sirviendo", async () => {
  const { t, id, codigo } = await repartidor();
  for (let i = 0; i < 20; i++) assert.equal((await entrarRep(mal(codigo), `3.3.3.${i}`)).s, 401);
  assert.equal((await entrarRep(codigo, "4.4.4.4")).s, 429);
  const { link } = (await post("admin/repartidor", { id, accion: "link" }, { token: t })).d;
  assert.equal((await post("login", { tipo: "replink", token: new URL(link).searchParams.get("entrar") })).s, 200);
});

test("los ingresos correctos no gastan intentos", async () => {
  const { codigo } = await repartidor();
  for (let i = 0; i < 25; i++) assert.equal((await entrarRep(codigo)).s, 200);
});

test("admin: bloquea la conexión que falla, no a las demás", async () => {
  const malo = () => post("login", { tipo: "admin", password: "no" });
  for (let i = 0; i < 5; i++) assert.equal((await malo()).s, 401);
  assert.equal((await malo()).s, 429);
  assert.ok(await admin("5.5.5.5"));
});

test("una IPv6 no evita el límite cambiando dentro de su bloque", async () => {
  for (let i = 1; i <= 5; i++) await post("login", { tipo: "admin", password: "no" }, { ip: `2800:810:1:2::${i}` });
  assert.equal((await post("login", { tipo: "admin", password: "no" }, { ip: "2800:810:1:2:a:b:c:d" })).s, 429);
});

test("la sesión ya no se firma con la contraseña de admin", async () => {
  for (const s of ["s".repeat(40), ""]) {
    process.env.SESSION_SECRET = s;
    const [p, f] = base.makeToken("cli", "1").split(".");
    assert.notEqual(f, crypto.createHmac("sha256", process.env.ADMIN_PASSWORD).update(p).digest("base64url"));
    assert.ok(base.verToken(`${p}.${f}`));
  }
  const p = Buffer.from(JSON.stringify({ r: "admin", id: "", v: "", exp: Date.now() + 1e6 })).toString("base64url");
  const viejo = `${p}.${crypto.createHmac("sha256", process.env.ADMIN_PASSWORD).update(p).digest("base64url")}`;
  assert.equal((await llamar("admin", { token: viejo })).s, 401);
});

test("cambiar la contraseña de admin cierra sus sesiones, y las de los demás no", async () => {
  const t = await admin(), cli = (await google("77")).d.token;
  assert.equal((await llamar("admin", { token: t })).s, 200);
  process.env.ADMIN_PASSWORD = "otra-clave";
  assert.equal((await llamar("admin", { token: t })).s, 401);
  assert.equal((await post("foto", {}, { token: t })).s, 401);
  assert.equal((await llamar("cliente", { token: cli })).s, 200);
});

test("al cerrarse todas las sesiones, el dueño vuelve con Google y encuentra todo", async () => {
  const cli = (await google("55")).d.token;
  await llamar("cliente/favs", { m: "PUT", d: { favs: ["pizza"] }, token: cli });
  const loc = (await post("cliente/local", { nombre: "Lo de Ana", tipo: "Pizzería", direccion: "Belgrano 100", whatsapp: "3774000000", acepta: true }, { token: cli })).d;
  await llamar("local/carta", { m: "PUT", token: loc.token, d: { categorias: [{ id: "a", nombre: "Pizzas", items: [{ id: "m", nombre: "Muzza", precio: 9000 }] }] } });
  process.env.SESSION_SECRET = "n".repeat(40);
  assert.equal((await llamar("cliente", { token: cli })).s, 401);
  assert.equal((await llamar("local", { token: loc.token })).s, 401);
  const otra = await google("55");
  assert.deepEqual(otra.d.perfil.favs, ["pizza"]);
  const e = await post("cliente/local/entrar", { slug: loc.slug }, { token: otra.d.token });
  assert.equal((await llamar("local", { token: e.d.token })).d.local.categorias[0].items[0].precio, 9000);
});

test("los contadores vencidos se borran", async () => {
  await post("login", { tipo: "admin", password: "no" });
  await limpiar(); assert.ok((await base.db().list({ prefix: "intentos/" })).blobs.length);
  await limpiar(Date.now() + 2 * 3600e3); assert.equal((await base.db().list({ prefix: "intentos/" })).blobs.length, 0);
});
