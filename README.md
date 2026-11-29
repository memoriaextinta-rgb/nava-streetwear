# Tienda de ropa con pedidos por WhatsApp

Tienda online para marcas de ropa: catálogo, ficha de producto con colores y talles, pedido por WhatsApp
y panel de administración para cargar prendas, precios, fotos, estilo, color y logo.

El mismo código sirve para muchas marcas: cada una tiene su rama `marca/<nombre>` (la rama `main` es
Nava streetwear). **Para sumar una marca, seguí [NUEVA-MARCA.md](NUEVA-MARCA.md).**

## Qué hay en cada parte

| Archivo o carpeta | Qué es |
| --- | --- |
| `index.html` | La tienda y el panel (`/#admin`). Igual para todas las marcas. |
| `marca.json` | Nombre, descripción y estilo de la marca (título, Google y vista previa del link). |
| `tienda.json` | Datos iniciales: WhatsApp, estilo, color y prendas. El panel los reemplaza al guardar. |
| `img/` | Fotos de la marca, `og.jpg` (vista previa del link) e `icono.png`. |
| `herramientas/estilos.json` | Los estilos de diseño: urbano, minimal, boutique, deportivo, pastel, azul y oro y neón (con movimiento). |
| `herramientas/tipografias.json` | Las 10 tipografías que se pueden elegir en el panel (o «La del estilo»). |
| `herramientas/build.mjs` | Paso de publicación: arma `index.html` con los datos de la marca. |
| `herramientas/nueva-marca.mjs` | Prepara una rama para una marca nueva a partir de una ficha (`marcas/*.json`). |
| `herramientas/imagenes.mjs` | Diseña la vista previa y el ícono de la marca (necesita Playwright). |
| `netlify/functions/` | El servidor del panel: login, datos de la tienda, fotos y contraseña. |

## Servidor del panel (Netlify Functions + Netlify Blobs)

- `POST /api/login`: inicia sesión con la contraseña y devuelve una sesión de 12 horas.
- `GET /api/store`: datos guardados desde el panel. `PUT` (con sesión) los guarda.
- `POST /api/foto` (con sesión): sube una foto. `GET /api/foto/<id>` la muestra.
- `POST /api/password` (con sesión): cambia la contraseña del panel.

Los datos y las fotos se guardan en Netlify Blobs, por separado en cada proyecto de Netlify.

## Publicar en Netlify

Branch: la de la marca. Build command y publish directory: los define `netlify.toml`.
**Obligatorio:** variable `ADMIN_PASSWORD` (scope *Functions*) y volver a publicar después de crearla.

**Si el dueño olvida la contraseña:** cambiá `ADMIN_PASSWORD` en Netlify por una nueva y volvé a publicar
(**Trigger deploy**). La contraseña que había puesto en el panel deja de valer y entra con la nueva.
