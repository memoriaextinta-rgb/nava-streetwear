# Nava streetwear

Tienda online de ropa: catálogo, ficha de producto con colores y talles, pedido por WhatsApp
y panel de administración para cargar prendas, precios, talles y fotos.

## Cómo funciona

- `index.html`: la tienda y el panel (`/#admin`). Trae una copia de los productos para que la
  tienda se vea aunque el servidor no responda.
- `netlify/functions/`: el servidor del panel (Netlify Functions).
  - `POST /api/login`: inicia sesión con la contraseña y devuelve una sesión de 12 horas.
  - `GET /api/store`: productos y ajustes guardados. `PUT` (con sesión) los guarda.
  - `POST /api/foto` (con sesión): sube una foto. `GET /api/foto/<id>` la muestra.
  - `POST /api/password` (con sesión): cambia la contraseña del panel.
- Los datos y las fotos se guardan en **Netlify Blobs** (incluido en el plan gratis).
- `img/`: fotos originales de los productos.

## Publicar en Netlify

| Campo | Valor |
| --- | --- |
| Branch | `main` |
| Build command | (vacío) |
| Publish directory | `.` |

**Obligatorio para el panel:** en Netlify → *Project configuration* → *Environment variables*
agregar `ADMIN_PASSWORD` con la contraseña inicial del panel (mínimo 6 caracteres). Después,
*Deploys* → *Trigger deploy* para que las funciones la lean. Desde el panel se puede cambiar
la contraseña; `ADMIN_PASSWORD` también firma las sesiones, así que no hay que borrarla.

## Usar el panel

1. Entrar a `https://<tu-sitio>.netlify.app/#admin` (o al enlace *Administrar tienda* del pie).
2. Escribir la contraseña.
3. Editar prendas, precios, talles, colores, estado (disponible, agotada u oculta) y fotos.
4. Tocar **Guardar cambios**: la tienda se actualiza al instante, sin volver a publicar.
