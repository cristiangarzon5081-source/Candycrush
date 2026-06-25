// ============================================================
//  engine.js  —  Motor puro del match-3 (sin DOM, testeable)
// ============================================================
//
//  El tablero (grid) es un array 2D: grid[r][c] = tipo (entero >= 0)
//  o null cuando la celda está vacía.
//
//  Tipos especiales se codifican como objetos { type, special }:
//    special: 'stripedH' | 'stripedV' | 'wrapped' | 'bomb'
//  Para simplificar el núcleo, las celdas normales son enteros y
//  las especiales son objetos. Helpers normalizan el acceso.
// ============================================================

export const SPECIAL = {
  NONE: null,
  STRIPED_H: 'stripedH',
  STRIPED_V: 'stripedV',
  WRAPPED: 'wrapped',
  BOMB: 'bomb', // bomba de color (5 en línea)
};

// --- RNG con semilla (mulberry32) para partidas reproducibles en tests ---
export function makeRng(seed = Date.now()) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Helpers de celdas ---
export function cellType(cell) {
  if (cell === null || cell === undefined) return null;
  return typeof cell === 'object' ? cell.type : cell;
}

export function cellSpecial(cell) {
  return typeof cell === 'object' && cell ? cell.special || null : null;
}

export function makeCell(type, special = null) {
  return special ? { type, special } : type;
}

export function inBounds(grid, r, c) {
  return r >= 0 && r < grid.length && c >= 0 && c < grid[0].length;
}

export function cloneGrid(grid) {
  return grid.map((row) =>
    row.map((cell) => (typeof cell === 'object' && cell ? { ...cell } : cell))
  );
}

export function areAdjacent(a, b) {
  const dr = Math.abs(a.r - b.r);
  const dc = Math.abs(a.c - b.c);
  return dr + dc === 1;
}

// --- Generación de tablero inicial sin combinaciones previas ---
export function createBoard(rows, cols, numTypes, rng = Math.random) {
  let grid;
  let attempts = 0;
  do {
    grid = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        let t;
        let guard = 0;
        do {
          t = Math.floor(rng() * numTypes);
          guard++;
        } while (createsImmediateMatch(row, grid, r, c, t) && guard < 50);
        row.push(t);
      }
      grid.push(row);
    }
    attempts++;
  } while (!hasPossibleMove(grid) && attempts < 30);
  return grid;
}

function createsImmediateMatch(row, grid, r, c, t) {
  // Comprueba dos a la izquierda y dos arriba
  if (c >= 2 && cellType(row[c - 1]) === t && cellType(row[c - 2]) === t)
    return true;
  if (r >= 2 && cellType(grid[r - 1][c]) === t && cellType(grid[r - 2][c]) === t)
    return true;
  return false;
}

// --- Detección de combinaciones (runs horizontales y verticales >= 3) ---
export function findRuns(grid) {
  const rows = grid.length;
  const cols = grid[0].length;
  const runs = [];

  // Horizontales
  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      const t = cellType(grid[r][c]);
      if (t === null) {
        c++;
        continue;
      }
      let end = c + 1;
      while (end < cols && cellType(grid[r][end]) === t) end++;
      const len = end - c;
      if (len >= 3) {
        const cells = [];
        for (let k = c; k < end; k++) cells.push({ r, c: k });
        runs.push({ cells, length: len, dir: 'h', type: t });
      }
      c = end;
    }
  }

  // Verticales
  for (let c = 0; c < cols; c++) {
    let r = 0;
    while (r < rows) {
      const t = cellType(grid[r][c]);
      if (t === null) {
        r++;
        continue;
      }
      let end = r + 1;
      while (end < rows && cellType(grid[end][c]) === t) end++;
      const len = end - r;
      if (len >= 3) {
        const cells = [];
        for (let k = r; k < end; k++) cells.push({ r: k, c });
        runs.push({ cells, length: len, dir: 'v', type: t });
      }
      r = end;
    }
  }

  return runs;
}

export function findMatches(grid) {
  const runs = findRuns(grid);
  const set = new Set();
  for (const run of runs) for (const cell of run.cells) set.add(`${cell.r},${cell.c}`);
  return set;
}

export function hasMatches(grid) {
  return findRuns(grid).length > 0;
}

// --- ¿La celda forma parte de algún match tras un intercambio? ---
export function swapInPlace(grid, a, b) {
  const tmp = grid[a.r][a.c];
  grid[a.r][a.c] = grid[b.r][b.c];
  grid[b.r][b.c] = tmp;
}

export function isValidSwap(grid, a, b) {
  if (!areAdjacent(a, b)) return false;
  const aSpecial = cellSpecial(grid[a.r][a.c]);
  const bSpecial = cellSpecial(grid[b.r][b.c]);
  // Intercambiar con/entre bombas siempre es válido
  if (aSpecial === SPECIAL.BOMB || bSpecial === SPECIAL.BOMB) return true;
  const test = cloneGrid(grid);
  swapInPlace(test, a, b);
  return hasMatches(test);
}

// --- Gravedad: las celdas caen hacia abajo ocupando huecos ---
export function applyGravity(grid) {
  const rows = grid.length;
  const cols = grid[0].length;
  const moves = [];
  for (let c = 0; c < cols; c++) {
    let write = rows - 1;
    for (let r = rows - 1; r >= 0; r--) {
      if (grid[r][c] !== null) {
        if (write !== r) {
          grid[write][c] = grid[r][c];
          grid[r][c] = null;
          moves.push({ c, fromR: r, toR: write });
        }
        write--;
      }
    }
  }
  return moves;
}

// --- Rellenado: nuevas celdas caen desde arriba ---
export function refill(grid, numTypes, rng = Math.random) {
  const rows = grid.length;
  const cols = grid[0].length;
  const spawns = [];
  for (let c = 0; c < cols; c++) {
    let emptyCount = 0;
    for (let r = 0; r < rows; r++) if (grid[r][c] === null) emptyCount++;
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      if (grid[r][c] === null) {
        const t = Math.floor(rng() * numTypes);
        grid[r][c] = t;
        // spawnRow negativo: posición de aparición por encima del tablero (para animar)
        spawns.push({ r, c, type: t, spawnRow: -(emptyCount - idx) });
        idx++;
      }
    }
  }
  return spawns;
}

// ============================================================
//  Creación de caramelos especiales según la longitud/forma
// ============================================================
//  - 4 en línea horizontal -> rayado vertical (limpia columna)
//  - 4 en línea vertical   -> rayado horizontal (limpia fila)
//  - 5 en línea            -> bomba de color
//  - forma en L/T (cruce)  -> envuelto (wrapped)
// ============================================================
function detectSpecials(runs) {
  // Agrupa celdas por intersección para detectar L/T
  const cellKey = (cell) => `${cell.r},${cell.c}`;
  const specials = []; // { r, c, type, special }

  // Indexa pertenencia a runs por celda
  const cellRuns = new Map();
  runs.forEach((run, i) => {
    for (const cell of run.cells) {
      const k = cellKey(cell);
      if (!cellRuns.has(k)) cellRuns.set(k, []);
      cellRuns.get(k).push(i);
    }
  });

  const usedRuns = new Set();

  // Intersecciones (L/T) -> wrapped
  for (const [k, idxs] of cellRuns) {
    if (idxs.length >= 2) {
      const [r, c] = k.split(',').map(Number);
      specials.push({ r, c, type: runs[idxs[0]].type, special: SPECIAL.WRAPPED });
      idxs.forEach((i) => usedRuns.add(i));
    }
  }

  // Runs sueltos -> rayados o bomba
  runs.forEach((run, i) => {
    if (usedRuns.has(i)) return;
    if (run.length >= 5) {
      const mid = run.cells[Math.floor(run.cells.length / 2)];
      specials.push({ r: mid.r, c: mid.c, type: run.type, special: SPECIAL.BOMB });
    } else if (run.length === 4) {
      const mid = run.cells[1];
      specials.push({
        r: mid.r,
        c: mid.c,
        type: run.type,
        special: run.dir === 'h' ? SPECIAL.STRIPED_V : SPECIAL.STRIPED_H,
      });
    }
  });

  return specials;
}

// --- Expande el efecto de un caramelo especial al activarse ---
export function specialEffectCells(grid, r, c) {
  const special = cellSpecial(grid[r][c]);
  const type = cellType(grid[r][c]);
  const rows = grid.length;
  const cols = grid[0].length;
  const cells = new Set();
  const add = (rr, cc) => {
    if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) cells.add(`${rr},${cc}`);
  };

  if (special === SPECIAL.STRIPED_H) {
    for (let cc = 0; cc < cols; cc++) add(r, cc);
  } else if (special === SPECIAL.STRIPED_V) {
    for (let rr = 0; rr < rows; rr++) add(rr, c);
  } else if (special === SPECIAL.WRAPPED) {
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) add(r + dr, c + dc);
  } else if (special === SPECIAL.BOMB) {
    // Limpia todas las celdas del tipo objetivo (se decide al activar)
    for (let rr = 0; rr < rows; rr++)
      for (let cc = 0; cc < cols; cc++)
        if (cellType(grid[rr][cc]) === type) add(rr, cc);
  }
  return cells;
}

// ============================================================
//  resolve  —  resuelve cascadas completas tras un movimiento
//  Devuelve { steps, score, clearedByType, grid }
//  Cada step describe una iteración de cascada para animar:
//    { cleared:[{r,c,type,special}], created:[{r,c,type,special}],
//      moves:[{c,fromR,toR}], spawns:[{r,c,type,spawnRow}], score }
// ============================================================
export function resolve(grid, numTypes, rng = Math.random, options = {}) {
  const steps = [];
  let totalScore = 0;
  const clearedByType = {};
  const comboBaseScore = options.baseScore || 60;
  // Celdas a limpiar forzosamente en la primera iteración (p. ej. bomba activada)
  let initialClear = options.initialClear || null;

  let iteration = 0;
  while (true) {
    const runs = findRuns(grid);
    const hasInitial = initialClear && initialClear.length > 0;
    if (runs.length === 0 && !hasInitial) break;

    iteration++;
    // Multiplicador por cascada (cada cascada extra puntúa más)
    const cascadeMult = 1 + (iteration - 1) * 0.5;

    // Celdas a limpiar (incluye expansión de especiales que estén dentro de runs)
    const toClear = new Set();
    for (const run of runs)
      for (const cell of run.cells) toClear.add(`${cell.r},${cell.c}`);
    if (hasInitial) {
      for (const cell of initialClear) toClear.add(`${cell.r},${cell.c}`);
      initialClear = null; // solo la primera iteración
    }

    // Activa especiales que han quedado dentro de una combinación
    const queue = [...toClear];
    while (queue.length) {
      const key = queue.pop();
      const [r, c] = key.split(',').map(Number);
      if (cellSpecial(grid[r][c])) {
        for (const k of specialEffectCells(grid, r, c)) {
          if (!toClear.has(k)) {
            toClear.add(k);
            queue.push(k);
          }
        }
      }
    }

    // Determina nuevos especiales antes de limpiar
    const created = detectSpecials(runs);
    const createdKeys = new Set(created.map((s) => `${s.r},${s.c}`));

    // Registra limpiadas
    const cleared = [];
    for (const key of toClear) {
      const [r, c] = key.split(',').map(Number);
      const t = cellType(grid[r][c]);
      const sp = cellSpecial(grid[r][c]);
      if (t !== null) {
        cleared.push({ r, c, type: t, special: sp });
        clearedByType[t] = (clearedByType[t] || 0) + 1;
      }
    }

    const stepScore = Math.round(cleared.length * comboBaseScore * cascadeMult);
    totalScore += stepScore;

    // Limpia el grid
    for (const key of toClear) {
      const [r, c] = key.split(',').map(Number);
      grid[r][c] = null;
    }
    // Coloca los nuevos especiales (sobreviven a la limpieza)
    for (const s of created) {
      grid[s.r][s.c] = makeCell(s.type, s.special);
    }

    const moves = applyGravity(grid);
    const spawns = refill(grid, numTypes, rng);

    steps.push({ cleared, created, moves, spawns, score: stepScore });
  }

  return { steps, score: totalScore, clearedByType, grid };
}

// ============================================================
//  Detección de movimientos posibles (para reshuffle si no hay)
// ============================================================
export function hasPossibleMove(grid) {
  const rows = grid.length;
  const cols = grid[0].length;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Especiales siempre permiten jugada
      if (cellSpecial(grid[r][c])) return true;
      // Prueba intercambio derecha y abajo
      if (c + 1 < cols) {
        swapInPlace(grid, { r, c }, { r, c: c + 1 });
        const ok = hasMatches(grid);
        swapInPlace(grid, { r, c }, { r, c: c + 1 });
        if (ok) return true;
      }
      if (r + 1 < rows) {
        swapInPlace(grid, { r, c }, { r: r + 1, c });
        const ok = hasMatches(grid);
        swapInPlace(grid, { r, c }, { r: r + 1, c });
        if (ok) return true;
      }
    }
  }
  return false;
}

export function reshuffle(grid, numTypes, rng = Math.random) {
  const rows = grid.length;
  const cols = grid[0].length;
  let attempts = 0;
  do {
    // Recolecta tipos existentes y baraja
    const flat = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) flat.push(grid[r][c]);
    for (let i = flat.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [flat[i], flat[j]] = [flat[j], flat[i]];
    }
    let k = 0;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) grid[r][c] = flat[k++];
    attempts++;
  } while ((hasMatches(grid) || !hasPossibleMove(grid)) && attempts < 50);
  return grid;
}
