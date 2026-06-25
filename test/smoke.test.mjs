// Prueba de integración headless con jsdom.
// Monta la UI, inicia un nivel y ejecuta intercambios reales para
// detectar errores de tiempo de ejecución en board/game/ui.
import { JSDOM } from 'jsdom';

const dom = new JSDOM(
  `<!DOCTYPE html><html><body><div id="app"></div></body></html>`,
  { url: 'http://localhost/', pretendToBeVisual: true }
);

// Exponer globals del DOM para los módulos
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.localStorage = window.localStorage;
globalThis.HTMLElement = window.HTMLElement;
globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window);
globalThis.cancelAnimationFrame = window.cancelAnimationFrame.bind(window);
window.confirm = () => true;
window.alert = () => {};
globalThis.confirm = window.confirm;
globalThis.alert = window.alert;

let passed = 0;
let failed = 0;
const errors = [];
function assert(cond, msg) {
  if (cond) { passed++; console.log('  ✓ ' + msg); }
  else { failed++; console.error('  ✗ ' + msg); }
}

// Captura errores globales no controlados
window.addEventListener('error', (e) => errors.push('window error: ' + e.message));
process.on('unhandledRejection', (r) => errors.push('unhandledRejection: ' + r));

const { UI } = await import('../www/js/ui.js');
const engine = await import('../www/js/engine.js');
const store = await import('../www/js/storage.js');

const root = document.getElementById('app');
const ui = new UI(root);

console.log('\n== Menú principal ==');
ui.showMenu();
assert(root.querySelector('.game-title'), 'renderiza el título del juego');
assert(root.querySelector('#btn-play'), 'muestra el botón JUGAR');

console.log('\n== Selector de niveles ==');
ui.showLevelSelect();
assert(root.querySelectorAll('.level-card').length === 30, 'muestra 30 niveles');
assert(root.querySelector('.level-card:not(.locked)'), 'al menos el nivel 1 desbloqueado');

console.log('\n== Tienda ==');
store.addCoins(500);
ui.showShop();
assert(root.querySelectorAll('.shop-item').length >= 5, 'lista artículos de la tienda');
assert(!root.querySelector('[data-pack]'), 'ya NO se venden packs de monedas con dinero real');
const coinsBefore = store.getCoins();
root.querySelector('[data-item="life_1"]').click();
assert(store.getCoins() === coinsBefore - 25, 'comprar una vida descuenta monedas ganadas');

console.log('\n== Iniciar nivel y jugar ==');
store.refillLives();
ui.startLevel(1);
assert(root.querySelector('.intro-screen, #btn-start'), 'muestra la intro del nivel');
root.querySelector('#btn-start').click();
// Esperar a que monte el juego
await sleep(50);
const game = ui.game;
assert(game && game.board, 'el juego y el tablero se han montado');
assert(root.querySelector('#board .tile'), 'el tablero renderiza fichas');
assert(root.querySelectorAll('#board .tile').length === game.level.rows * game.level.cols, 'número correcto de fichas');

// Buscar un intercambio válido y ejecutarlo
const grid = game.board.grid;
let move = null;
outer: for (let r = 0; r < game.level.rows; r++) {
  for (let c = 0; c < game.level.cols; c++) {
    if (c + 1 < game.level.cols && engine.isValidSwap(grid, { r, c }, { r, c: c + 1 })) {
      move = [{ r, c }, { r, c: c + 1 }]; break outer;
    }
    if (r + 1 < game.level.rows && engine.isValidSwap(grid, { r, c }, { r: r + 1, c })) {
      move = [{ r, c }, { r: r + 1, c }]; break outer;
    }
  }
}
assert(move, 'existe al menos un intercambio válido en el tablero');

const movesBefore = game.movesLeft;
const scoreBefore = game.score;
await game.board.trySwap(move[0], move[1]);
await sleep(1500); // esperar animaciones/cascadas
assert(game.movesLeft === movesBefore - 1, 'el intercambio válido consume un movimiento');
assert(game.score > scoreBefore, 'el intercambio válido suma puntos (' + game.score + ')');
assert(!engine.hasMatches(game.board.grid), 'tras resolver no quedan combinaciones');
assert(root.querySelectorAll('#board .tile').length === game.level.rows * game.level.cols, 'el tablero sigue completo tras la cascada');

console.log('\n== Combo de dos caramelos especiales ==');
game.finished = false;
const R = game.level.rows, C = game.level.cols;
game.board.grid[0][0] = { type: 0, special: 'stripedH' };
game.board.grid[0][1] = { type: 1, special: 'wrapped' };
await game.board.trySwap({ r: 0, c: 0 }, { r: 0, c: 1 });
await sleep(1800);
assert(!engine.hasMatches(game.board.grid), 'tras el combo no quedan combinaciones pendientes');
assert(root.querySelectorAll('#board .tile').length === R * C, 'el tablero sigue completo tras el combo especial');

console.log('\n== Potenciador: barajar ==');
store.addBooster('shuffle', 1);
game._activateBooster('shuffle');
await sleep(400);
assert(engine.hasPossibleMove(game.board.grid), 'tras barajar hay movimientos posibles');

console.log('\n== Errores de ejecución ==');
assert(errors.length === 0, 'sin errores no controlados' + (errors.length ? ': ' + errors.join('; ') : ''));

console.log(`\n==============================`);
console.log(`Resultado: ${passed} OK, ${failed} fallidos`);
console.log(`==============================\n`);

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

process.exit(failed === 0 ? 0 : 1);
