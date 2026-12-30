# SPEC 01 — Cuatro fantasmas con comportamiento propio

> **Estado:** Aprobado
> **Depende de:** Ninguna
> **Fecha:** 2026-12-30
> **Objetivo:** Añadir cuatro fantasmas al juego, cada uno con un comportamiento distinto y uno de ellos persiguiendo agresivamente a Pac-Man.

## Alcance

**Dentro:**

- Ampliar `GHOST_STARTS` en `src/js/maze.js` de dos a cuatro fantasmas.
- Implementar cuatro comportamientos distintos en `decideGhost` (`src/js/game.js`): `chaser`, `ambusher`, `flanker` y `wanderer`.
- Reutilizar los cuatro colores ya definidos en `GHOST_COLORS` (`src/js/render.js`): rojo, cian, rosa y naranja.
- Mantener la velocidad común de los fantasmas (`0.1`) y el resto de reglas actuales.

**Fuera de alcance (para futuras specs):**

- Fases alternas de persecución y dispersión (scatter).
- Modo asustado, power pellets y fantasmas comestibles.
- Temporizadores de liberación de la pen y reentrada de fantasmas en ella.
- Colisiones entre fantasmas.
- Nombres clásicos (Blinky, Pinky, Inky, Clyde) y sprites propios.
- Archivos nuevos, bundler o tooling.

## Modelo de datos

No se añaden estructuras nuevas al estado de la partida. Cada fantasma conserva la forma actual `{ x, y, dir, speed, kind }` y solo cambian los valores de `kind` y las posiciones iniciales.

```js
// src/js/maze.js
const GHOST_STARTS = [
  { x: 13, y: 14, kind: 'chaser' },   // rojo (índice 0)
  { x: 14, y: 14, kind: 'flanker' },  // cian (índice 1)
  { x: 13, y: 13, kind: 'ambusher' }, // rosa (índice 2)
  { x: 14, y: 13, kind: 'wanderer' }, // naranja (índice 3)
];
```

El orden de `GHOST_STARTS` se alinea con `GHOST_COLORS` de `src/js/render.js` para que el color corresponda al arquetipo.

## Comportamientos

Todos los fantasmas deciden en cada celda alineada entre las direcciones permitidas (`ghostChoices`), que excluyen el giro de 180° salvo en callejón sin salida.

- **`chaser` (perseguidor agresivo):** calcula con BFS la ruta más corta desde su celda hasta la celda redondeada de Pac-Man y elige el primer paso. Trata el túnel de `TUNNEL_ROW` como conexión entre ambos bordes. Sin aleatoriedad. Velocidad `0.1`.
- **`ambusher`:** elige la dirección que minimiza la distancia Manhattan a la celda situada 4 posiciones por delante de Pac-Man según `pacman.dir`. Desempate: primer orden de `DIRS`.
- **`flanker`:** toma la celda situada 2 posiciones por delante de Pac-Man, calcula el vector desde el `chaser` hasta esa celda y duplica el vector para obtener su objetivo. Elige la dirección que minimiza la distancia Manhattan a ese objetivo.
- **`wanderer`:** con distancia Manhattan a Pac-Man mayor que 8, elige la dirección que más acerca (persigue); con distancia menor que 4, la que más aleja; en el resto de casos, elige al azar entre las direcciones permitidas.

## Plan de implementación

1. Ampliar `GHOST_STARTS` en `src/js/maze.js` con los cuatro fantasmas y sus `kind`. Los `kind` nuevos caen en la rama aleatoria actual de `decideGhost`, así que el juego sigue funcionando. Prueba manual: abrir `src/index.html` y ver cuatro fantasmas con cuatro colores moviéndose desde la pen.
2. En `src/js/game.js`, extraer `ghostChoices(game, g)` y un helper `greedyDir(game, g, choices, target)` (mínima distancia Manhattan). Implementar `ambusher` con objetivo 4 celdas por delante de Pac-Man. Prueba manual: el fantasma rosa tiende a cortar el paso delante de Pac-Man.
3. Implementar `chaser` con un helper BFS `shortestPathDir(grid, from, target)` que recorra celdas transitables para fantasmas e incluya el wrap del túnel. Prueba manual: el fantasma rojo sale de la pen y sigue a Pac-Man por el camino más corto sin quedarse atascado.
4. Implementar `flanker` usando la posición del `chaser` y la dirección de Pac-Man para calcular su objetivo. Prueba manual: el fantasma cian rodea por un flanco distinto al del `chaser`.
5. Implementar `wanderer` con los umbrales 8 y 4, y retirar las ramas obsoletas `hunter` y `random` de `decideGhost`. Prueba manual: el fantasma naranja merodea de lejos, persigue cuando Pac-Man está lejos y se aleja cuando está cerca.

## Criterios de aceptación

- [ ] Al abrir `src/index.html` no aparecen errores en consola.
- [ ] Se dibujan exactamente 4 fantasmas con colores rojo, cian, rosa y naranja.
- [ ] Los 4 fantasmas se mueven desde el primer frame y salen de la pen sin quedarse bloqueados.
- [ ] `chaser` elige en cada celda alineada el primer paso de la ruta más corta (BFS) hasta la celda de Pac-Man, sin aleatoriedad.
- [ ] `ambusher` elige la dirección que minimiza la distancia Manhattan a la celda 4 posiciones por delante de Pac-Man.
- [ ] `flanker` elige la dirección que minimiza la distancia Manhattan al punto calculado a partir de 2 celdas por delante de Pac-Man y la posición del `chaser`.
- [ ] `wanderer` persigue con distancia mayor que 8, se aleja con distancia menor que 4 y elige al azar en el resto de casos.
- [ ] Ningún fantasma gira 180° salvo en callejón sin salida.
- [ ] La velocidad de todos los fantasmas sigue siendo `0.1` y la de Pac-Man `0.125`.
- [ ] Al perder una vida, `resetPositions` recoloca a los 4 fantasmas en sus 4 celdas iniciales.
- [ ] Reiniciar la partida restaura los dots (la spec no altera `MAZE`).

## Decisiones tomadas y descartadas

- **Sí:** BFS para `chaser`. Persigue de forma fiable por el camino más corto sin tocar la velocidad.
- **No:** subir la velocidad del `chaser`. Rompería el equilibrio y el ritmo de alineación (`0.1`).
- **No:** Manhattan codicioso para `chaser`. Se atasca con más facilidad en esquinas y no destaca como agresivo.
- **Sí:** Manhattan codicioso para `ambusher` y `flanker`. Es simple y suficiente para objetivos puntuales.
- **No:** BFS para todos. Duplicaría complejidad y reduciría la diferencia entre comportamientos.
- **Sí:** los 4 fantasmas activos desde el primer frame. Evita temporizadores y estado extra.
- **No:** liberación escalonada. Queda para una spec futura si se quiere ritmo arcade.
- **Sí:** identificadores en inglés (`chaser`, `ambusher`, `flanker`, `wanderer`) y spec/comentarios en español. Sigue las convenciones del repo.
- **No:** nombres clásicos como `kind`. Los arquetipos describen mejor la regla.
- **Sí:** umbrales 8 y 4 para `wanderer`. Valores legibles y fáciles de verificar manualmente.
- **Sí:** reutilizar `GHOST_COLORS` en el orden actual. Evita tocar `render.js`.
- **No:** fases scatter, modo asustado, colisiones entre fantasmas ni reentrada en la pen. Quedan fuera de esta spec.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| BFS ignorando el túnel elige rutas falsamente más largas | Tratar `TUNNEL_ROW` como conexión entre los bordes al explorar vecinos en el BFS. |
| Objetivos de `ambusher` y `flanker` fuera del mapa | La distancia Manhattan admite coordenadas fuera de rango; no hace falta recortar. |
| Fantasmas atascados en la pen | `canMove` permite a los fantasmas cruzar la puerta (celda `3`); comprobar la salida en el primer segundo de juego. |
| Coste del BFS en cada celda alineada | La rejilla es 28×31 y solo hay un `chaser` decidiendo cada 10 frames; el coste es despreciable. |

## Lo que **no** está en esta spec

- Fases de persecución y dispersión.
- Modo asustado, power pellets y fantasmas comestibles.
- Temporizadores de liberación y reentrada en la pen.
- Nombres clásicos y sprites propios.
- Colisiones entre fantasmas.

Cada uno de esos puntos, si llega, va en su propia spec.
