# Flujo de trabajo: de una rama a producción

`main` es producción: cada merge a `main` se despliega solo en Vercel. Por eso a `main`
**solo se llega con un pull request y con todos los checks del CI en verde**. No hace falta
que nadie apruebe el PR: quien lo abrió lo puede mergear cuando el CI pasa.

Esto vale para todos, incluidas Luciana (`lucianaPirruccio`) y cualquier sesión de Claude.

## Paso a paso

1. **Rama nueva desde `main` actualizado**, una por tema:
   ```bash
   git fetch origin
   git switch -c lulita/descripcion-corta origin/main
   ```
   No reutilices una rama vieja ya mergeada: como los PRs se mergean con _squash_, la rama
   vieja queda desfasada y el próximo PR arrastra cambios repetidos y conflictos.
2. **Commits chicos** con mensajes que digan qué cambia y por qué. Al commitear, `lint-staged`
   corre ESLint y Prettier sobre lo que tocaste.
3. **Antes de subir**, correr local lo mismo que corre el CI:
   ```bash
   pnpm run check    # lint, formato, tipos, tests e higiene del repo
   pnpm run build    # build de producción
   ```
4. **Subir la rama y abrir el PR contra `main`** completando la plantilla.
5. **Esperar el CI.** Si algo falla, abrir el check, leer el error, arreglarlo en la misma rama
   y volver a subir. Vercel además deja un _preview_ del PR para probarlo en el celular.
6. **Mergear con "Squash and merge"** cuando todo esté en verde. Si GitHub pide
   _Update branch_ (porque `main` avanzó), apretarlo y esperar el CI de nuevo.
   Atajo: **"Enable auto-merge"** mergea solo apenas el CI termina bien.
7. Vercel despliega solo. Revisar que el sitio funcione.

Si el cambio necesita algo nuevo del backend (un endpoint, un campo), **primero se mergea y
despliega el PR del backend** y después el del frontend.

### Si trabajás con Claude

Pedile que trabaje en una rama `lulita/...` desde `main`, que corra `pnpm run check` y
`pnpm run build` antes de subir y que abra el PR contra `main` con la plantilla completa.
Claude no mergea: el botón lo apretás vos cuando ves los checks en verde.

## Qué revisa el CI

| Check                                       | Qué detecta                                                                                                                                                |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Higiene del repo**                        | Archivos que no van (`patch_*.py`, `scratch*`, `*.backup`, `.DS_Store`, `.env`), marcas de conflicto sin resolver, credenciales pegadas en el código.      |
| **Lint, formato y tipos**                   | ESLint con 0 avisos, Prettier, TypeScript y que `prisma/schema.prisma` sea válido.                                                                         |
| **Tests**                                   | `pnpm test` (reglas de negocio del carrito, gastos, blog, etc.).                                                                                           |
| **Build de producción**                     | Que `next build` funcione **sin backend y sin variables de entorno**: si una página rompe el build cuando el backend no responde, Vercel también fallaría. |
| **Dependencias (seguridad)**                | Que un PR no agregue dependencias con vulnerabilidades altas y que no haya vulnerabilidades críticas en las de producción.                                 |
| **Cambios de base aplicados en producción** | Si el PR cambia `prisma/schema.prisma`, que esté tildada la casilla correspondiente.                                                                       |

## Linter

Las reglas están en `eslint.config.mjs` y todas son error: promesas sin `await`/`.catch`,
`any`, `!` (non-null), `console.log`, variables sin usar, dependencias de hooks, etc.

El código viejo que no cumplía quedó congelado en `eslint-suppressions.json`. Ese archivo
**solo puede achicarse**:

- Código nuevo o que tocás tiene que cumplir todas las reglas.
- Si arreglás violaciones viejas, corré `pnpm run lint:prune` para sacarlas del archivo.
- Nunca regeneres el archivo con `--suppress-all` ni saques reglas para que pase un PR.
- Un falso positivo real se apaga en esa línea con
  `// eslint-disable-next-line regla -- motivo`.

## Base de datos

El frontend usa Prisma **solo** para sus tablas de notificaciones (`admin_fcm_tokens`,
`notification_log`). Todo lo demás (productos, pedidos, usuarios) es del backend y se maneja
por la API. Si cambiás `prisma/schema.prisma`:

1. Hacé el cambio en la base de producción a mano (Railway).
2. Tildá la casilla en el PR. El check no deja mergear sin ella.

El CI del backend compara todos los días este `schema.prisma` contra la base real que crea
el backend, y falla si una tabla o columna no coincide.

## Emergencias

El dueño del repo (rol _admin_) puede saltear la regla en una emergencia (por ejemplo, revertir
un deploy roto). Para todo lo demás, PR.

## Configuración en GitHub (la hace una vez el dueño del repo)

1. **Acceso de Luciana**: Settings → Collaborators → agregar `lucianaPirruccio` con rol **Write**.
   Con _Write_ puede abrir y mergear PRs pero no cambiar la configuración ni las reglas.
2. **Regla de `main`**: Settings → Rules → Rulesets → **New ruleset → Import a ruleset** y elegir
   `.github/rulesets/main.json`. Exige PR, prohíbe push directo y force-push, exige los 6 checks
   en verde y la rama al día con `main`, y solo permite _squash_. No exige aprobaciones.
3. **Settings → General → Pull Requests**: activar **Allow auto-merge** y
   **Automatically delete head branches**.
4. Si cambia el nombre de un job del CI, actualizar `required_status_checks` en la regla.
