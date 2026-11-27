# Nava streetwear

Tienda online de ropa: catálogo, ficha de producto con colores y talles, y pedido por WhatsApp.

Sitio estático: no necesita build. Se publica en Netlify con:

- Branch: `main`
- Build command: (vacío)
- Publish directory: `.`

## Estructura

- `index.html`: la tienda completa (productos, precios y número de WhatsApp están en el bloque `<script id="state">`).
- `img/`: fotos de los productos.
