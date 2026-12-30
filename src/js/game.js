// game.js
// Estado y reglas. Depende de globals de maze.js: MAZE, TUNNEL_ROW,
// PACMAN_START, GHOST_STARTS.

const DIRS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};
const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };

const PACMAN_SPEED = 0.125; // 1/8 celda/frame -> alinea cada 8 frames
const GHOST_SPEED = 0.1;    // 1/10 celda/frame

// Zona de la pen: rectangulo interior (coordenadas de MAZE).
const PEN_AREA = { minX: 11, maxX: 16, minY: 13, maxY: 15 };
// Celdas exteriores sobre la puerta por las que se sale de la pen.
const PEN_EXITS = [
  { x: 13, y: 11 },
  { x: 14, y: 11 },
];

// Crea una partida nueva. Copia MAZE (pristino) a game.grid para poder comer
// dots sin destruir el original, y reiniciar.
function createGame() {
  const grid = MAZE.map( ( row ) => row.slice() );
  // La celda de inicio de Pacman arranca sin dot.
  grid[ PACMAN_START.y ][ PACMAN_START.x ] = 0;

  let dots = 0;
  for ( const row of grid ) for ( const v of row ) if ( v === 2 ) dots++;

  return {
    state: 'start',
    score: 0,
    lives: 3,
    dotsRemaining: dots,
    grid,
    pacman: {
      x: PACMAN_START.x,
      y: PACMAN_START.y,
      dir: 'left',
      nextDir: null,
      speed: PACMAN_SPEED,
    },
    ghosts: GHOST_STARTS.map( ( g ) => ( {
      x: g.x,
      y: g.y,
      dir: 'up',
      speed: GHOST_SPEED,
      kind: g.kind,
      exiting: true,
    } ) ),
  };
}

function aligned( v ) {
  return Math.abs( v - Math.round( v ) ) < 1e-3;
}

// Una celda es muro para el actor dado?
//   pacman: bloqueado por pared (1) y puerta (3)
//   ghost:  bloqueado solo por pared (1)
function isWall( grid, x, y, actor ) {
  if ( y < 0 || y >= grid.length ) return true;
  if ( x < 0 || x >= grid[ 0 ].length ) return true;
  const v = grid[ y ][ x ];
  if ( v === 1 ) return true;
  if ( v === 3 && actor === 'pacman' ) return true;
  return false;
}

// Zona de la pen: rectangulo interior mas las celdas de puerta (3).
function isInPen( grid, x, y ) {
  if ( y < 0 || y >= grid.length || x < 0 || x >= grid[ 0 ].length ) return false;
  if ( grid[ y ][ x ] === 3 ) return true;
  return (
    x >= PEN_AREA.minX && x <= PEN_AREA.maxX &&
    y >= PEN_AREA.minY && y <= PEN_AREA.maxY
  );
}

// Puede el actor avanzar desde (x,y) en la direccion dir?
function canMove( grid, x, y, dir, actor ) {
  const d = DIRS[ dir ];
  if ( !d ) return false;
  const tx = x + d.x;
  const ty = y + d.y;
  // Tunel: salir por un borde en la fila del tunel siempre es valido.
  if ( ty === TUNNEL_ROW && ( tx < 0 || tx >= grid[ 0 ].length ) ) return true;
  if ( isWall( grid, tx, ty, actor ) ) return false;
  // Puerta de un solo sentido: un fantasma fuera de la pen no puede entrar.
  if ( actor === 'ghost' && grid[ ty ][ tx ] === 3 && !isInPen( grid, x, y ) ) return false;
  return true;
}

function wrapTunnel( a, width ) {
  if ( Math.round( a.y ) === TUNNEL_ROW ) {
    if ( a.x < 0 ) a.x += width;
    else if ( a.x >= width ) a.x -= width;
  }
}

function movePacman( game ) {
  const p = game.pacman;
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( p.x ) && aligned( p.y ) ) {
    p.x = Math.round( p.x );
    p.y = Math.round( p.y );

    // Aplicar giro pendiente si es posible.
    if ( p.nextDir && canMove( grid, p.x, p.y, p.nextDir, 'pacman' ) ) {
      p.dir = p.nextDir;
      p.nextDir = null;
    }
    // Comer dot.
    if ( grid[ p.y ][ p.x ] === 2 ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += 10;
      game.dotsRemaining--;
    }
    // Si no puede seguir, se detiene en la celda.
    if ( !canMove( grid, p.x, p.y, p.dir, 'pacman' ) ) return;
  }

  const d = DIRS[ p.dir ];
  p.x += d.x * p.speed;
  p.y += d.y * p.speed;
  wrapTunnel( p, width );
}

// Direcciones permitidas para el fantasma: todas menos el giro de 180.
function ghostChoices( game, g ) {
  const options = Object.keys( DIRS ).filter(
    ( dir ) => dir !== OPPOSITE[ g.dir ] && canMove( game.grid, g.x, g.y, dir, 'ghost' )
  );
  // Sin salida (callejon): permitir el giro de 180.
  return options.length ? options : [ OPPOSITE[ g.dir ] ];
}

// Direccion que minimiza (o maximiza si farthest) la distancia Manhattan a target.
// Desempate: orden de DIRS.
function greedyDir( game, g, choices, target, farthest ) {
  let best = choices[ 0 ];
  let bestDist = farthest ? -Infinity : Infinity;
  for ( const dir of choices ) {
    const d = DIRS[ dir ];
    const nx = g.x + d.x;
    const ny = g.y + d.y;
    const dist = Math.abs( nx - target.x ) + Math.abs( ny - target.y );
    const better = farthest ? dist > bestDist : dist < bestDist;
    if ( better ) {
      bestDist = dist;
      best = dir;
    }
  }
  return best;
}

// Celda vecina transitable para un fantasma (con wrap del tunel) o null.
function ghostNeighbor( grid, x, y, dir ) {
  const width = grid[ 0 ].length;
  const d = DIRS[ dir ];
  let nx = x + d.x;
  const ny = y + d.y;
  if ( ny === TUNNEL_ROW ) {
    if ( nx < 0 ) nx += width;
    else if ( nx >= width ) nx -= width;
  }
  if ( isWall( grid, nx, ny, 'ghost' ) ) return null;
  if ( grid[ ny ][ nx ] === 3 && !isInPen( grid, x, y ) ) return null;
  return { x: nx, y: ny };
}

// BFS desde target: devuelve el primer paso de la ruta mas corta desde from.
function shortestPathDir( grid, from, target ) {
  const width = grid[ 0 ].length;
  const height = grid.length;
  if ( target.x < 0 || target.x >= width || target.y < 0 || target.y >= height ) return null;

  const dist = grid.map( ( row ) => row.map( () => -1 ) );
  dist[ target.y ][ target.x ] = 0;
  const queue = [ target ];
  for ( let head = 0; head < queue.length; head++ ) {
    const cur = queue[ head ];
    for ( const dir of Object.keys( DIRS ) ) {
      const next = ghostNeighbor( grid, cur.x, cur.y, dir );
      if ( !next || dist[ next.y ][ next.x ] !== -1 ) continue;
      dist[ next.y ][ next.x ] = dist[ cur.y ][ cur.x ] + 1;
      queue.push( next );
    }
  }

  const startDist = dist[ from.y ][ from.x ];
  if ( startDist <= 0 ) return null;
  for ( const dir of Object.keys( DIRS ) ) {
    const next = ghostNeighbor( grid, from.x, from.y, dir );
    if ( next && dist[ next.y ][ next.x ] === startDist - 1 ) return dir;
  }
  return null;
}

// Primer paso de la ruta mas corta desde la pen hasta una celda de salida.
// BFS hacia delante para respetar la puerta de un solo sentido.
function exitDir( grid, from ) {
  const visited = grid.map( ( row ) => row.map( () => false ) );
  const queue = [ { x: from.x, y: from.y, first: null } ];
  visited[ from.y ][ from.x ] = true;
  for ( let head = 0; head < queue.length; head++ ) {
    const cur = queue[ head ];
    if ( PEN_EXITS.some( ( e ) => e.x === cur.x && e.y === cur.y ) ) return cur.first;
    for ( const dir of Object.keys( DIRS ) ) {
      const next = ghostNeighbor( grid, cur.x, cur.y, dir );
      if ( !next || visited[ next.y ][ next.x ] ) continue;
      visited[ next.y ][ next.x ] = true;
      queue.push( { x: next.x, y: next.y, first: cur.first || dir } );
    }
  }
  return null;
}

function decideGhost( game, g ) {
  const p = game.pacman;
  const choices = ghostChoices( game, g );

  if ( g.kind === 'chaser' ) {
    const target = { x: Math.round( p.x ), y: Math.round( p.y ) };
    const dir = shortestPathDir( game.grid, { x: g.x, y: g.y }, target );
    g.dir = choices.includes( dir ) ? dir : greedyDir( game, g, choices, target );
  } else if ( g.kind === 'ambusher' ) {
    const d = DIRS[ p.dir ];
    const target = {
      x: Math.round( p.x ) + d.x * 4,
      y: Math.round( p.y ) + d.y * 4,
    };
    g.dir = greedyDir( game, g, choices, target );
  } else if ( g.kind === 'flanker' ) {
    const d = DIRS[ p.dir ];
    const ahead = {
      x: Math.round( p.x ) + d.x * 2,
      y: Math.round( p.y ) + d.y * 2,
    };
    const chaser = game.ghosts.find( ( ghost ) => ghost.kind === 'chaser' );
    const cx = Math.round( chaser.x );
    const cy = Math.round( chaser.y );
    const target = {
      x: cx + ( ahead.x - cx ) * 2,
      y: cy + ( ahead.y - cy ) * 2,
    };
    g.dir = greedyDir( game, g, choices, target );
  } else if ( g.kind === 'wanderer' ) {
    const target = { x: Math.round( p.x ), y: Math.round( p.y ) };
    const dist =
      Math.abs( Math.round( g.x ) - target.x ) + Math.abs( Math.round( g.y ) - target.y );
    if ( dist > 8 ) {
      g.dir = greedyDir( game, g, choices, target );
    } else if ( dist < 4 ) {
      g.dir = greedyDir( game, g, choices, target, true );
    } else {
      g.dir = choices[ Math.floor( Math.random() * choices.length ) ];
    }
  }
}

function moveGhost( game, g ) {
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( g.x ) && aligned( g.y ) ) {
    g.x = Math.round( g.x );
    g.y = Math.round( g.y );

    if ( g.exiting && !isInPen( grid, g.x, g.y ) ) g.exiting = false;

    if ( g.exiting ) {
      g.dir = exitDir( grid, { x: g.x, y: g.y } ) || g.dir;
    } else {
      decideGhost( game, g );
    }

    if ( !canMove( grid, g.x, g.y, g.dir, 'ghost' ) ) return;
  }

  const d = DIRS[ g.dir ];
  g.x += d.x * g.speed;
  g.y += d.y * g.speed;
  wrapTunnel( g, width );
}

function resetPositions( game ) {
  const p = game.pacman;
  p.x = PACMAN_START.x;
  p.y = PACMAN_START.y;
  p.dir = 'left';
  p.nextDir = null;
  game.ghosts.forEach( ( g, i ) => {
    g.x = GHOST_STARTS[ i ].x;
    g.y = GHOST_STARTS[ i ].y;
    g.dir = 'up';
    g.exiting = true;
  } );
}

function collides( a, b ) {
  return Math.abs( a.x - b.x ) < 0.5 && Math.abs( a.y - b.y ) < 0.5;
}

function update( game ) {
  movePacman( game );
  game.ghosts.forEach( ( g ) => moveGhost( game, g ) );

  for ( const g of game.ghosts ) {
    if ( collides( game.pacman, g ) ) {
      game.lives--;
      if ( game.lives <= 0 ) {
        game.state = 'lost';
        return;
      }
      resetPositions( game );
      break;
    }
  }

  if ( game.dotsRemaining <= 0 ) game.state = 'won';
}

window.createGame = createGame;
window.update = update;
window.DIRS = DIRS;
