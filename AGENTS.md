# AGENTS.md

Juego Pac-Man en JS vanilla, HTML y CSS. Sin build, sin dependencias, sin tests.

## Ejecutar y verificar

- Abre `src/index.html` directamente en el navegador (no hay servidor ni `package.json`).
- No existe lint/typecheck/test: la verificación es manual jugando en el navegador y revisando la consola.
- No inventes tooling (npm, bundler, ESM); el proyecto no lo usa.

## Arquitectura

- Los scripts se cargan con `<script>` clásicos en `src/index.html` y se comunican por globals de `window`. No uses `import`/`export`.
- Orden de carga obligatorio: `maze.js` → `game.js` → `render.js` → `main.js`. Si añades un script, insértalo en `index.html` respetando las dependencias.
- Responsabilidades:
  - `src/js/maze.js`: datos del laberinto y constantes; expone `MAZE`, `TUNNEL_ROW`, `PACMAN_START`, `GHOST_STARTS`.
  - `src/js/game.js`: estado y reglas; expone `createGame`, `update`, `DIRS`. Depende de los globals de `maze.js`.
  - `src/js/render.js`: dibujo en canvas; expone `draw`. Usa `game.grid`, no `MAZE`.
  - `src/js/main.js`: bucle `requestAnimationFrame`, teclado y pantallas; no exporta nada.
- `MAZE` es inmutable; `createGame()` lo clona en `game.grid` para poder comer dots sin destruir el original.

## Laberinto y coordenadas

- Mapa 28×31; `TILE = 20` → canvas 560×620 (`width`/`height` en `index.html` deben cuadrar si cambias el tamaño).
- Códigos de celda: `0` vacío transitable, `1` pared, `2` dot, `3` puerta (bloquea a Pac-Man, no a los fantasmas).
- Túnel en `TUNNEL_ROW = 14`; los extremos de esa fila son transitables y hacen wrap.
- Actores con posición fraccionaria en celdas; solo giran/deciden en celdas alineadas (`aligned()`). Velocidades pensadas para alinear: Pac-Man `0.125` (1/8) y fantasmas `0.1` (1/10); no las cambies a valores arbitrarios.
- Todo se escribe como 31 strings de 28 caracteres en `maze.js`; mantén la simetría y la longitud de cada fila.

## Flujo spec-driven

- El repo sigue el método spec-driven con las skills en `.agents/skills/spec` y `.agents/skills/spec-impl` (se invocan manualmente como `/spec` y `/spec-impl`, no se auto-activan).
- Los specs viven en `specs/NN-slug.md` (aún no existe la carpeta; se crea con el primer `/spec`). Config en `specs/.spec-config.yml`: `AutoCreateBranch: true`, `AutoCommitSteps: false` por defecto.
- `/spec-impl` exige estado `Approved`/`Aprobado`, crea la rama `spec-NN-slug` y trabaja paso a paso; `AutoCommitSteps: false` implica no commitear automáticamente.
- Estado en specs: `Draft`/`Borrador` → `Approved`/`Aprobado` → `Implemented`/`Implementado`.

## Convenciones del repo

- Interfaz y comentarios en español; identificadores en inglés.
- Estilo existente: paréntesis con espacios internos (`if ( aligned( p.x ) )`). Mantenlo al editar código existente.
