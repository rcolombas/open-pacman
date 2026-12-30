# SPEC 02 — Salida de los fantasmas de la pen

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-30
> **Objetivo:** Hacer que los cuatro fantasmas salgan de la pen al empezar a moverse, recorran el mapa y no puedan volver a quedar atrapados en ella.

## Alcance

**Dentro:**

- Añadir el estado `exiting` a cada fantasma en `src/js/game.js`.
- Sacar de la pen a los cuatro fantasmas desde el primer frame, ignorando su comportamiento mientras estén dentro.
- Convertir la puerta de la pen (celdas `3`) en paso de un solo sentido para fantasmas: solo se cruza de dentro hacia fuera.
- Mantener intactos `MAZE`, `GHOST_STARTS`, las velocidades y los cuatro comportamientos de SPEC 01 una vez el fantasma está fuera.
- Aplicar la misma salida tras `resetPositions` al perder una vida.

**Fuera de alcance (para futuras specs):**

- Liberación escalonada con temporizadores.
- Reentrada en la pen (por ejemplo, tras ser comido).
- Modo asustado, power pellets y fantasmas comestibles.
- Cambios en `src/js/maze.js`, `src/js/render.js`, `src/js/main.js` o `src/index.html`.
- Nombres clásicos, sprites propios o colisiones entre fantasmas.

## Modelo de datos

Se añade un único campo a cada fantasma en `createGame` (`src/js/game.js`):

```js
ghosts: GHOST_STARTS.map( ( g ) => ( {
  x: g.x,
  y: g.y,
  dir: 'up',
  speed: GHOST_SPEED,
  kind: g.kind,
  exiting: true,
} ) )
```

- `exiting: true` indica que el fantasma está en la pen y debe salir antes de aplicar su comportamiento.
- `resetPositions` vuelve a poner `exiting = true` en los cuatro fantasmas.
- Se considera zona de pen las celdas interiores `x ∈ [11, 16]`, `y ∈ [13, 15]` y las dos celdas de puerta `(13, 12)` y `(14, 12)`.
- Las celdas exteriores de salida son `(13, 11)` y `(14, 11)`.

## Plan de implementación

1. Añadir `exiting: true` en `createGame` y en `resetPositions` de `src/js/game.js`. El campo aún no se usa, así que el juego sigue funcionando igual. Prueba manual: abrir `src/index.html` y comprobar que no hay errores en consola.
2. Añadir en `src/js/game.js` un helper `isInPen(grid, x, y)` y hacer que `canMove` y `ghostNeighbor` bloqueen a los fantasmas entrar en una celda `3` si la celda actual no pertenece a la zona de pen. Así el BFS de `chaser` tampoco podrá atravesar la pen. Prueba manual: Pac-Man sigue sin poder cruzar la puerta y los fantasmas de dentro aún pueden cruzar hacia fuera.
3. En `moveGhost`, mientras `g.exiting` sea `true`, ignorar `decideGhost` y elegir el primer paso de la ruta más corta (BFS) a la celda exterior de salida más cercana entre `(13, 11)` y `(14, 11)`, permitiendo giro de 180° si la ruta lo necesita. Al llegar alineado a una celda fuera de la zona de pen, poner `g.exiting = false` y continuar con su comportamiento normal. Prueba manual: los cuatro fantasmas salen de la pen al empezar, recorren el mapa, no vuelven a entrar y, al perder una vida, repiten la salida.

## Criterios de aceptación

- [ ] Al abrir `src/index.html` no aparecen errores en consola.
- [ ] Los cuatro fantasmas salen de la pen en los primeros 40 frames de partida.
- [ ] Mientras `exiting` es `true`, el fantasma no aplica la lógica de su `kind` y sigue la ruta más corta a `(13, 11)` o `(14, 11)`.
- [ ] Al salir de la zona de pen, `exiting` pasa a `false` y el fantasma retoma su comportamiento de SPEC 01.
- [ ] Ningún fantasma entra en una celda de puerta desde fuera de la pen.
- [ ] Ningún fantasma vuelve a la pen después de salir.
- [ ] El BFS de `chaser` no usa la pen como atajo.
- [ ] La puerta sigue bloqueando a Pac-Man.
- [ ] Los fantasmas solo pueden girar 180° durante la salida o en callejón sin salida.
- [ ] Las velocidades siguen siendo `0.1` para fantasmas y `0.125` para Pac-Man.
- [ ] `MAZE` y `GHOST_STARTS` no cambian.
- [ ] Al perder una vida, `resetPositions` recoloca a los cuatro fantasmas con `exiting = true` y vuelven a salir.

## Decisiones tomadas y descartadas

- **Sí:** campo `exiting` por fantasma. Hace determinista la salida y separa claramente salir de decidir.
- **No:** waypoint de salida dentro de `decideGhost`. Depende de heurísticas Manhattan que ya demostraron quedarse atrapadas.
- **Sí:** puerta de un solo sentido para fantasmas. Evita que vuelvan a quedar atrapados sin añadir temporizadores ni estados de reentrada.
- **Sí:** los cuatro fantasmas salen a la vez. Mantiene SPEC 01 y evita temporizadores.
- **No:** liberación escalonada. Queda para otra spec si se busca ritmo arcade.
- **Sí:** BFS a la salida exterior más cercana. Es fiable dentro de la pen y reutiliza la idea de `shortestPathDir`.
- **Sí:** permitir 180° solo durante `exiting`. Un fantasma dentro de la pen puede necesitar invertir la marcha para alcanzar la puerta.
- **Sí:** mantener `MAZE` y la puerta actual. El laberinto ya conecta la pen con el pasillo de la fila 11.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El BFS de `chaser` sigue colándose por la pen | Aplicar la regla de puerta de un solo sentido también en `ghostNeighbor`. |
| Un fantasma no encuentra ruta de salida | Elegir como objetivos las dos celdas exteriores sobre la puerta, `(13, 11)` y `(14, 11)`, que siempre son alcanzables desde el interior. |
| Las coordenadas de la pen quedan acopladas al laberinto | Centralizar la detección en `isInPen` y documentar que provienen de `MAZE`. |
| Fantasmas solapados al salir a la vez | No hay colisiones entre fantasmas por diseño de SPEC 01; se permite el solape. |

## Lo que **no** está en esta spec

- Liberación escalonada.
- Reentrada en la pen.
- Modo asustado, power pellets y fantasmas comestibles.
- Cambios en el laberinto, render, teclado o HTML.
- Colisiones entre fantasmas.

Cada uno de esos puntos, si llega, va en su propia spec.
