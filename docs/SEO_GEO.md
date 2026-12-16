# SEO y GEO de Puros Mates

Cómo nos encuentran en Google y en las IAs (ChatGPT, Gemini, AI Overview, AI Mode), qué medimos
y qué hacer. Todo se mide gratis, a mano, desde **Admin → SEO e IA**.

## Dónde estamos (Search Console, 3 meses a mediados de diciembre 2026)

- **524 clics y 44.500 impresiones**, CTR 1,2 %, posición media 6,8. El salto empezó la primera
  semana de noviembre: pasamos de casi cero a 600-1.800 impresiones por día.
- **IA generativa (AI Overview / AI Mode): 176 clics y 7.910 impresiones, CTR 2,2 %.** Ya hay
  un tercio de los clics viniendo de respuestas de IA, y con mejor CTR que la búsqueda normal.
- Páginas que más citan las IAs: **/customize (70 clics)**, notas del blog (humedad, curado,
  egresados, docentes, mate o tereré) y **/playground**.
- Consultas con más clics: **"cebame un mate juego" (18)**, búsquedas de marca ("puros mates",
  "puro mate", "puro mates") y personalización de virola ("virola de mate para personalizar",
  "diseñar virola de mate", "diseñar grabado de mate").

### Qué nos dicen esos números

1. **El blog y las herramientas (personalizador, juego) son lo que trae gente que no nos conoce.**
   Es tráfico informativo: hay que convertirlo con llamados claros a comprar en esas páginas.
2. **"puro mate" tiene 246 impresiones y solo 7 clics** estando en posición ~3: gente que nos
   busca con el nombre mal escrito y no hace clic. Revisar qué sale en Google para esa búsqueda.
3. **Notas como "mate o tereré" (766 impresiones en IA) y "humedad" (719) tienen muchas
   impresiones y pocos clics**: la IA responde con nuestro texto y la persona no necesita entrar.
   Al final de cada nota tiene que haber un motivo concreto para entrar a la tienda.
4. **Casi no aparecemos en búsquedas de compra** ("dónde comprar un mate", "mates en Canning").
   Eso es lo que hay que medir semanalmente en el panel y atacar.

## Qué medimos (sin pagar APIs)

En la pestaña **Preguntas en IA** hay ~28 preguntas sugeridas agrupadas por intención (Compra,
Local, Personalizado, Regalos, Yerba, Guía, Marca). Una vez por semana se corren en incógnito
(ChatGPT en chat temporal) y se anota por motor: si nos nombra, en qué lugar, si enlaza la web,
qué tiendas recomienda y qué fuentes cita. El panel calcula:

- **Puntaje IA (0-100)**: aparecer 60, que nos enlacen 25, salir 1º/2º/3º suma 15/10/5.
- **Visibilidad por motor**, competidores más nombrados y **dominios más citados** (dónde
  conviene conseguir menciones).
- **Search Console**: se sube el export CSV/Excel; separa búsquedas de marca de genéricas y marca
  oportunidades (CTR bajo en página 1, consultas en posición 8-20).
- **Accionables sugeridos** a partir de todo eso, que se pueden agendar en el Calendario.

Para un análisis más profundo, **Resumen → Copiar informe para Claude** genera un Markdown con
todo lo cargado para pegar en Claude y pedir el plan de la semana.

## Plan

### Una sola vez (lo que más pesa)

1. **Perfil de Empresa de Google sin local** (somos de Canning / Monte Grande y no tenemos local a
   la calle). Google lo permite como _negocio con zona de servicio_: al crearlo se indica que los
   clientes no visitan una ubicación, se carga la zona que se atiende (Canning, Monte Grande,
   Esteban Echeverría, Ezeiza, San Vicente…) y la dirección que se usa para verificar queda oculta.
   Califica porque entregan en mano en la zona; un negocio que solo despacha por correo no
   calificaría. Con el perfil vienen las reseñas de Google. Es la base de "mates en Canning",
   "cerca de mí" y de las recomendaciones locales de AI Overview / AI Mode.
2. **Google Merchant Center** (gratis, no necesita local): los productos aparecen en Google
   Shopping e imágenes para búsquedas como "comprar mate imperial".
   El feed de productos está en `/feeds/google-merchant.xml` (solo productos con stock, con el
   precio público; se genera desde el backend, ver `lib/merchantFeed.ts`).
3. **Reseñas de Google**: pedirlas por WhatsApp a cada cliente 2-3 días después de la entrega,
   pidiendo que mencionen producto y zona.
4. **Caras reales**: /nosotros ya dice que no hay local a la calle y que la tienda la llevan Luciana y Tomás; falta sumar fotos
   de ustedes, la historia y cuántos pedidos/grabados llevan. Es la respuesta a "¿es confiable?".
5. **Reseñas visibles en la web** (home y productos), con nombre y ciudad.
6. **/customize**: arriba, precio del grabado, plazo, fotos de grabados reales y botón a comprar.

### Instagram → ventas

- Link en bio con UTM (`?utm_source=instagram&utm_medium=bio`) hacia /customize, /shop y
  /playground, para ver en Analytics qué ventas vienen de Instagram.
- En los reels que funcionan: cerrar con "link en la bio" y fijar un comentario con el producto.
- Reel del juego de cebar mate (ya trae búsquedas sin haberlo mostrado) con desafío de puntaje.
- Si después de un reel suben las búsquedas "puros mates" en Search Console, el reel funcionó.

### Todas las semanas

- Correr las preguntas de Compra y Local (y rotar las demás) y anotar resultados.
- Pasar 2-3 accionables de impacto ALTO al Calendario y terminarlos.
- Una nota nueva o mejorada en `content/blog/` que responda una pregunta donde no aparecemos,
  con la respuesta en las primeras 2 líneas (`answer`) y enlaces a productos.

## Datos técnicos ya resueltos

- `llms.txt` describe la tienda para las IAs. Corregido: el pago es por transferencia o efectivo
  (MercadoPago está desactivado), vendemos yerbas, y la llevan Luciana y Tomás.
- JSON-LD `Organization` con `founder`, `areaServed` y `knowsAbout`; `Store` en la home;
  `FAQPage` en /nosotros, /guia-del-mate y cada nota.
- Los datos del panel viven en el backend (`/api/v1/seo`, tablas `seo_*`, solo ADMIN).
