// Reemplazo en memoria de @netlify/blobs para las pruebas, con etags como el real.
const tiendas = new Map();
let n = 0;
export const vaciar = () => tiendas.clear();
export function getStore({ name }) {
  if (!tiendas.has(name)) tiendas.set(name, new Map());
  const s = tiendas.get(name), red = () => new Promise((r) => setTimeout(r, Math.random() * 3));
  const val = (e, o) => (o?.type === "json" ? JSON.parse(e.data) : e.data);
  const set = async (k, data, o = {}) => {
    await red(); const e = s.get(k);
    if ((o.onlyIfNew && e) || (o.onlyIfMatch && e?.etag !== o.onlyIfMatch)) return { modified: false };
    s.set(k, { data, etag: String(++n), metadata: o.metadata || {} }); return { modified: true, etag: String(n) };
  };
  return {
    get: async (k, o) => { await red(); const e = s.get(k); return e ? val(e, o) : null; },
    getWithMetadata: async (k, o) => { await red(); const e = s.get(k); return e ? { data: val(e, o), etag: e.etag, metadata: e.metadata } : null; },
    set, setJSON: (k, v, o) => set(k, JSON.stringify(v), o),
    delete: async (k) => { s.delete(k); },
    list: async ({ prefix = "" } = {}) => ({ blobs: [...s.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }),
  };
}
