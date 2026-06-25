// ============================================================
//  levels.js  —  Definición de niveles, objetivos y dificultad
// ============================================================
//
//  Cada nivel define:
//    rows, cols       -> tamaño del tablero
//    numTypes         -> número de colores distintos (más = más difícil)
//    moves            -> movimientos disponibles
//    objective        -> { type: 'score', target } | { type: 'collect', items:{candyType:cantidad} }
//    targetScore      -> puntuación mínima (para estrellas)
//    stars            -> umbrales de puntuación para 1/2/3 estrellas
// ============================================================

export const TOTAL_LEVELS = 30;

// Genera la configuración de un nivel de forma procedural con
// dificultad creciente, mezclando objetivos de puntuación y de recolección.
export function getLevel(n) {
  // n empieza en 1
  const idx = Math.max(1, Math.min(TOTAL_LEVELS, n));

  // Dificultad: colores 5->6, tablero crece, menos movimientos relativos
  const numTypes = idx < 4 ? 5 : 6;
  const cols = idx < 8 ? 7 : 8;
  const rows = idx < 8 ? 7 : 8;

  // Movimientos: empiezan generosos y bajan ligeramente
  const moves = Math.max(15, 30 - Math.floor(idx / 2));

  // Cada 3 niveles, objetivo de recolección; el resto, puntuación
  const isCollect = idx % 3 === 0;

  // Puntuación objetivo escala con el nivel
  const baseTarget = 1500 + idx * 900;

  let objective;
  if (isCollect) {
    // Recolectar 2-3 colores en cantidad creciente
    const count = 12 + idx * 2;
    const colorCount = idx > 15 ? 3 : 2;
    const items = {};
    for (let i = 0; i < colorCount; i++) {
      const colorType = (idx + i) % numTypes;
      items[colorType] = count;
    }
    objective = { type: 'collect', items };
  } else {
    objective = { type: 'score', target: baseTarget };
  }

  return {
    id: idx,
    rows,
    cols,
    numTypes,
    moves,
    objective,
    targetScore: baseTarget,
    stars: [baseTarget, Math.round(baseTarget * 1.6), Math.round(baseTarget * 2.4)],
  };
}

// Descripción legible del objetivo (para la UI)
export function objectiveText(level) {
  if (level.objective.type === 'score') {
    return `Consigue ${level.objective.target.toLocaleString('es-ES')} puntos`;
  }
  return 'Recolecta los caramelos indicados';
}

// Calcula estrellas obtenidas según la puntuación
export function starsForScore(level, score) {
  let s = 0;
  for (const threshold of level.stars) if (score >= threshold) s++;
  return s;
}
