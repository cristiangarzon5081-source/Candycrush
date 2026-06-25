// Pruebas básicas del motor match-3 (ejecutar con: node test/engine.test.mjs)
import {
  makeRng,
  createBoard,
  findRuns,
  hasMatches,
  isValidSwap,
  swapInPlace,
  applyGravity,
  refill,
  resolve,
  hasPossibleMove,
  reshuffle,
  cellType,
  cellSpecial,
} from '../www/js/engine.js';

let passed = 0;
let failed = 0;
function assert(cond, msg) {
  if (cond) {
    passed++;
    console.log('  ✓ ' + msg);
  } else {
    failed++;
    console.error('  ✗ ' + msg);
  }
}

console.log('\n== createBoard ==');
const rng = makeRng(12345);
const board = createBoard(8, 8, 6, rng);
assert(board.length === 8 && board[0].length === 8, 'tablero 8x8');
assert(!hasMatches(board), 'tablero inicial sin combinaciones');
assert(hasPossibleMove(board), 'tablero inicial con al menos un movimiento');

console.log('\n== findRuns (horizontal) ==');
const g1 = [
  [0, 0, 0, 1],
  [2, 3, 4, 5],
  [1, 2, 3, 4],
  [5, 4, 3, 2],
];
const runs1 = findRuns(g1);
assert(runs1.length === 1 && runs1[0].length === 3 && runs1[0].dir === 'h', 'detecta run horizontal de 3');

console.log('\n== findRuns (vertical, 4) ==');
const g2 = [
  [1, 0, 2, 3],
  [1, 4, 5, 0],
  [1, 2, 3, 4],
  [1, 5, 0, 2],
];
const runs2 = findRuns(g2);
const v = runs2.find((r) => r.dir === 'v');
assert(v && v.length === 4, 'detecta run vertical de 4');

console.log('\n== isValidSwap ==');
const g3 = [
  [0, 1, 0, 2],
  [3, 0, 4, 5],
  [1, 2, 3, 4],
  [5, 4, 3, 2],
];
// swap (0,1)<->(1,1): coloca 0 en (1,1) creando columna 0,0,? -> revisemos: col1 -> (0,1)=0 luego (1,1)=1
// Construimos un caso claro:
const g4 = [
  [0, 9, 0, 2],
  [9, 0, 4, 5],
  [0, 2, 3, 4],
];
// swap (0,1)<->(1,1): (0,1) pasa a 0 -> columna c1: (0,1)=0,(1,1)=9 ... no.
// Caso garantizado: fila con 0,1,0 y debajo 0 -> swap medio
const g5 = [
  [0, 1, 0],
  [7, 0, 8],
];
assert(isValidSwap(g5, { r: 0, c: 1 }, { r: 1, c: 1 }), 'swap que forma 0,0,0 es válido');
assert(!isValidSwap(g5, { r: 0, c: 0 }, { r: 0, c: 1 }), 'swap sin match es inválido');
assert(!isValidSwap(g5, { r: 0, c: 0 }, { r: 1, c: 1 }), 'swap no adyacente es inválido');

console.log('\n== applyGravity ==');
const g6 = [
  [1, 2, 3],
  [null, null, 4],
  [5, null, null],
];
const moves = applyGravity(g6);
assert(g6[2][0] === 5 && g6[1][0] === 1 && g6[0][0] === null, 'gravedad columna 0 correcta');
assert(moves.length > 0, 'genera movimientos de caída');

console.log('\n== refill ==');
const g7 = [
  [null, 1],
  [null, 2],
  [3, 4],
];
const spawns = refill(g7, 5, makeRng(1));
assert(g7[0][0] !== null && g7[1][0] !== null, 'rellena huecos superiores');
assert(spawns.length === 2, 'genera 2 spawns');

console.log('\n== resolve (cascada completa) ==');
const g8 = [
  [0, 1, 2, 3, 4],
  [5, 1, 2, 3, 0],
  [0, 0, 0, 1, 2],
  [3, 4, 5, 0, 1],
  [2, 3, 4, 5, 0],
];
const res = resolve(g8, 6, makeRng(99));
assert(res.steps.length >= 1, 'resuelve al menos un paso');
assert(res.score > 0, 'otorga puntuación (' + res.score + ')');
assert(!hasMatches(res.grid), 'tablero final sin combinaciones pendientes');
const totalCleared = Object.values(res.clearedByType).reduce((a, b) => a + b, 0);
assert(totalCleared >= 3, 'limpia al menos 3 caramelos (' + totalCleared + ')');

console.log('\n== especiales: 4 en línea crea rayado ==');
const g9 = [
  [0, 0, 0, 0, 5],
  [1, 2, 3, 4, 5],
  [2, 3, 4, 1, 2],
  [3, 4, 1, 2, 3],
  [4, 1, 2, 3, 4],
];
const res2 = resolve(g9, 6, makeRng(7));
const createdSpecials = res2.steps.flatMap((s) => s.created);
assert(createdSpecials.length >= 1, 'crea un caramelo especial con 4 en línea');

console.log('\n== reshuffle produce tablero jugable ==');
const g10 = createBoard(8, 8, 6, makeRng(555));
reshuffle(g10, 6, makeRng(556));
assert(!hasMatches(g10) && hasPossibleMove(g10), 'tras reshuffle: sin matches y jugable');

console.log(`\n==============================`);
console.log(`Resultado: ${passed} OK, ${failed} fallidos`);
console.log(`==============================\n`);
process.exit(failed === 0 ? 0 : 1);
