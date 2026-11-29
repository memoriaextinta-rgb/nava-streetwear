# Cómo sumar una marca nueva

Todas las tiendas usan el mismo código. Cada marca tiene:

- **Una rama** en este repositorio: `marca/<nombre>` (por ejemplo `marca/luna-atelier`). La rama `main` es Nava.
- **Un proyecto en Netlify** que publica esa rama.
- **Sus propios datos**, que viven solo en tres lugares de su rama: `marca.json` (nombre, descripción, estilo),
  `tienda.json` (WhatsApp y prendas iniciales) e `img/` (fotos, vista previa del link e ícono).

Una vez publicada, el dueño cambia todo lo demás (prendas, precios, fotos, estilo, color, logo) desde el panel.

## 1. Pedile a Claude la marca nueva (2 minutos)

Pasale estos datos. Solo el nombre, el estilo y el WhatsApp son obligatorios:

| Dato | Ejemplo |
| --- | --- |
| Nombre | Luna Atelier |
| Descripción corta (para Google y la vista previa) | Vestidos, blusas y básicos de autor. Elegí tu talle y pedí por WhatsApp. |
| Estilo | `urbano`, `minimal`, `boutique`, `deportivo` o `pastel` |
| Color de la marca (opcional) | #7b4a2e |
| Logo (opcional) | PNG con fondo transparente (`"logo": "ruta/logo.png"`). Se ve arriba en la tienda y en la vista previa del link. |
| Tipografía (opcional) | una de `herramientas/tipografias.json`, por ejemplo `montserrat` |
| WhatsApp para pedidos | 5491112345678 (549 + área + número, sin 0 ni 15) |
| Instagram para pedidos (opcional) | `tumarca.ropa`. Se usa solo si no hay WhatsApp: el pedido se copia y se abre el chat de Instagram. |
| Prendas con fotos (opcional) | Si no las pasás, se cargan después desde el panel |

Por ejemplo: *"Sumá una marca nueva: Luna Atelier, estilo boutique, WhatsApp 5491112345678."*

Claude crea la rama, corre `node herramientas/nueva-marca.mjs marcas/<nombre>.json` (que arma los datos,
quita las fotos de otras marcas y diseña la vista previa y el ícono), lo prueba y lo sube.

### Modo prototipo

Para presentarle la tienda a una marca antes de que la compre, la ficha lleva `"prototipo": true`. Así la tienda:
muestra un cartel chico de «Demostración», Google no la indexa (con `"indexar": true` en `marca.json` sí la lee, por si Instagram no muestra la vista previa del link) y, si todavía no tiene WhatsApp, el pedido abre
WhatsApp para elegir a quién mandarlo (sirve para mostrar cómo llega). **Cuando la compra:** en `marca.json`
de su rama poné `"prototipo": false`, cargá su WhatsApp desde el panel y publicá de nuevo.

### Portada del link a medida

La vista previa del link (`img/og.jpg`) se genera sola con el logo y las fotos. Si una marca tiene una portada
diseñada a mano, guardala como `img/portada.jpg` (1200 × 630) en su rama: se usa esa y no se pisa al sumar prendas.

## 2. Creá el proyecto en Netlify (5 minutos)

1. **Add new project → Import an existing project → GitHub** y elegí el repositorio `nava-streetwear`.
2. En **Branch to deploy** elegí la rama de la marca: `marca/<nombre>`.
3. No cambies nada más: la configuración la toma de `netlify.toml`. Tocá **Deploy**.
4. **Manage → Keys and secrets → Add a variable**: `ADMIN_PASSWORD`, la misma contraseña en todas las
   casillas, con el scope *Functions* marcado.
5. **Activity → Trigger deploy** (la contraseña solo llega con una publicación nueva).
6. **Manage → Name and address → Rename**: ponele el nombre de la marca.
7. Después de renombrar, publicá otra vez (**Trigger deploy**) para que la vista previa del link use la
   dirección nueva.

## 3. Cargá las prendas y revisá el diseño

1. Entrá a `https://<tu-link>.netlify.app/#admin` con la contraseña.
2. **Diseño**: estilo, color principal y logo. Los cambios se ven al instante.
3. **Prendas**: agregá cada una con fotos, precio, talles y colores. Tocá **Guardar cambios**.
4. Probá un pedido de punta a punta desde el celular.

## 4. Mandásela al dueño

Mandá el link de la tienda (en un mensaje aparte, para que se vea la tarjeta con la foto). Si te la compra,
pasale el link del panel y la contraseña, y pedile que la cambie en *Ajustes de la tienda*.

Si después la olvida: en Netlify cambiá `ADMIN_PASSWORD` por una nueva, tocá **Trigger deploy** y pasale esa.

## Mejoras para todas las marcas

Las mejoras al código se hacen en `main` y Claude las pasa a cada rama `marca/*`. Como los datos de cada
marca están en sus propios archivos, esos traspasos no pisan nada.

No edites `index.html` para una marca puntual: todo lo propio de una marca va en `marca.json`,
`tienda.json`, `img/` o el panel.

## Cuentas y límites

Todas las tiendas viven en tu cuenta gratuita de Netlify, y el plan gratuito tiene un límite mensual de uso
que comparten todos tus proyectos. Con muchas marcas, revisá el uso en Netlify cada tanto; si se acerca al
límite, pasá a un plan pago o mové alguna marca a una cuenta propia del dueño.

Si una marca no compra, borrá su proyecto en Netlify para no dejar online su nombre y su WhatsApp.
