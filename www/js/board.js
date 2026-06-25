// ============================================================
//  board.js  —  Renderizado, animación y entrada del tablero
// ============================================================
import {
  makeRng,
  createBoard,
  resolve,
  isValidSwap,
  swapInPlace,
  hasMatches,
  hasPossibleMove,
  reshuffle,
  cloneGrid,
  cellType,
  cellSpecial,
  SPECIAL,
} from './engine.js';
import { candySvg } from './candies.js';
import { audio } from './sound.js';

const CLEAR_MS = 240;
const FALL_MS = 320;
const SWAP_MS = 180;

export class Board {
  constructor(container, level, callbacks = {}) {
    this.container = container;
    this.level = level;
    this.rows = level.rows;
    this.cols = level.cols;
    this.numTypes = level.numTypes;
    this.rng = makeRng(Date.now() ^ (level.id * 2654435761));
    this.cb = callbacks; // { onScore, onCleared, onMoveUsed, onBusyChange }
    this.tiles = []; // tiles[r][c] = HTMLElement | null
    this.grid = null;
    this.busy = false;
    this.selected = null; // {r,c}
    this.boosterMode = null; // 'hammer' | 'shuffle' | 'swap' | null
    this.swapPick = null; // para booster 'swap'
    this._bound = false;

    this._init();
  }

  _setBusy(v) {
    this.busy = v;
    if (this.cb.onBusyChange) this.cb.onBusyChange(v);
  }

  _init() {
    this.container.innerHTML = '';
    this.container.classList.add('board');
    this.container.style.setProperty('--cols', this.cols);
    this.container.style.setProperty('--rows', this.rows);

    // Genera tablero inicial jugable
    this.grid = createBoard(this.rows, this.cols, this.numTypes, this.rng);

    // Crea elementos
    this.tiles = [];
    for (let r = 0; r < this.rows; r++) {
      const row = [];
      for (let c = 0; c < this.cols; c++) {
        const el = this._makeTile(this.grid[r][c], r, c);
        this.container.appendChild(el);
        row.push(el);
      }
      this.tiles.push(row);
    }

    if (!this._bound) {
      this._bindInput();
      this._bound = true;
    }
  }

  _makeTile(cell, r, c) {
    const el = document.createElement('div');
    el.className = 'tile';
    el.dataset.r = r;
    el.dataset.c = c;
    el.innerHTML = candySvg(cell);
    this._place(el, r, c);
    return el;
  }

  _place(el, r, c, instant = true) {
    el.style.setProperty('--r', r);
    el.style.setProperty('--c', c);
    el.dataset.r = r;
    el.dataset.c = c;
    if (instant) {
      el.classList.add('no-anim');
      // forzar reflow para aplicar sin transición
      void el.offsetWidth;
      el.classList.remove('no-anim');
    }
  }

  // ------------------ ENTRADA ------------------
  _bindInput() {
    let startCell = null;
    let startX = 0;
    let startY = 0;
    let pointerDown = false;

    const cellFromEvent = (e) => {
      const rect = this.container.getBoundingClientRect();
      const size = rect.width / this.cols;
      const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
      const y = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
      const c = Math.floor(x / size);
      const r = Math.floor(y / size);
      if (r < 0 || r >= this.rows || c < 0 || c >= this.cols) return null;
      return { r, c };
    };

    const onDown = (e) => {
      if (this.busy) return;
      const cell = cellFromEvent(e);
      if (!cell) return;
      pointerDown = true;
      startCell = cell;
      startX = e.touches ? e.touches[0].clientX : e.clientX;
      startY = e.touches ? e.touches[0].clientY : e.clientY;

      // Modo potenciador
      if (this.boosterMode === 'hammer') {
        this._useHammer(cell);
        return;
      }
      if (this.boosterMode === 'swap') {
        this._handleFreeSwapPick(cell);
        return;
      }
      this._select(cell);
    };

    const onMove = (e) => {
      if (this.busy || !pointerDown || !startCell || this.boosterMode) return;
      const x = e.touches ? e.touches[0].clientX : e.clientX;
      const y = e.touches ? e.touches[0].clientY : e.clientY;
      const dx = x - startX;
      const dy = y - startY;
      const rect = this.container.getBoundingClientRect();
      const threshold = (rect.width / this.cols) * 0.4;
      if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;
      // Determina dirección
      let target;
      if (Math.abs(dx) > Math.abs(dy)) {
        target = { r: startCell.r, c: startCell.c + (dx > 0 ? 1 : -1) };
      } else {
        target = { r: startCell.r + (dy > 0 ? 1 : -1), c: startCell.c };
      }
      pointerDown = false;
      this._clearSelection();
      if (target.r >= 0 && target.r < this.rows && target.c >= 0 && target.c < this.cols) {
        this.trySwap(startCell, target);
      }
      startCell = null;
    };

    const onUp = () => {
      pointerDown = false;
    };

    this.container.addEventListener('mousedown', onDown);
    this.container.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    this.container.addEventListener('touchstart', onDown, { passive: true });
    this.container.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);
  }

  _select(cell) {
    if (this.selected) {
      if (this.selected.r === cell.r && this.selected.c === cell.c) {
        this._clearSelection();
        return;
      }
      const a = this.selected;
      this._clearSelection();
      this.trySwap(a, cell);
    } else {
      this.selected = cell;
      this.tiles[cell.r][cell.c].classList.add('selected');
    }
  }

  _clearSelection() {
    if (this.selected) {
      const t = this.tiles[this.selected.r][this.selected.c];
      if (t) t.classList.remove('selected');
      this.selected = null;
    }
  }

  // ------------------ INTERCAMBIO ------------------
  async trySwap(a, b, free = false) {
    if (this.busy) return;
    const dr = Math.abs(a.r - b.r);
    const dc = Math.abs(a.c - b.c);
    if (dr + dc !== 1) return; // solo adyacentes

    this._setBusy(true);

    const aSpecial = cellSpecial(this.grid[a.r][a.c]);
    const bSpecial = cellSpecial(this.grid[b.r][b.c]);
    const bothSpecial = !!aSpecial && !!bSpecial;
    const bombInvolved = aSpecial === SPECIAL.BOMB || bSpecial === SPECIAL.BOMB;

    // Anima el intercambio visual
    audio.playSwap();
    await this._animateSwap(a, b);
    // Aplica en modelo
    swapInPlace(this.grid, a, b);
    this._swapTilesRef(a, b);

    let initialClear = null;
    let isCombo = false;
    if (bothSpecial) {
      // ¡Combinación de dos caramelos especiales!
      initialClear = this._specialComboClear(a, b);
      isCombo = true;
    } else if (bombInvolved) {
      initialClear = this._bombClearCells(a, b);
    }

    const valid = free || bothSpecial || bombInvolved || hasMatches(this.grid);
    if (!valid) {
      // Revertir
      audio.playInvalid();
      await this._animateSwap(a, b);
      swapInPlace(this.grid, a, b);
      this._swapTilesRef(a, b);
      this._setBusy(false);
      return;
    }

    // Movimiento consumido
    if (this.cb.onMoveUsed) this.cb.onMoveUsed();

    if (isCombo) {
      audio.playCombo();
      this._comboFlash();
    }

    await this._resolveAndAnimate({ initialClear });
    this._setBusy(false);
    this._postMoveChecks();
  }

  // Celdas a limpiar al combinar DOS caramelos especiales.
  _specialComboClear(a, b) {
    const sA = cellSpecial(this.grid[a.r][a.c]);
    const sB = cellSpecial(this.grid[b.r][b.c]);
    const set = new Set();
    const addRow = (r) => { if (r < 0 || r >= this.rows) return; for (let c = 0; c < this.cols; c++) set.add(`${r},${c}`); };
    const addCol = (c) => { if (c < 0 || c >= this.cols) return; for (let r = 0; r < this.rows; r++) set.add(`${r},${c}`); };
    const addBox = (cr, cc, rad) => {
      for (let r = cr - rad; r <= cr + rad; r++)
        for (let c = cc - rad; c <= cc + rad; c++)
          if (r >= 0 && r < this.rows && c >= 0 && c < this.cols) set.add(`${r},${c}`);
    };
    const addAll = () => { for (let r = 0; r < this.rows; r++) addRow(r); };
    const addColorOf = (pos) => {
      const t = cellType(this.grid[pos.r][pos.c]);
      for (let r = 0; r < this.rows; r++)
        for (let c = 0; c < this.cols; c++)
          if (cellType(this.grid[r][c]) === t) set.add(`${r},${c}`);
    };

    const isStriped = (s) => s === SPECIAL.STRIPED_H || s === SPECIAL.STRIPED_V;
    const bombs = [sA, sB].filter((s) => s === SPECIAL.BOMB).length;

    if (bombs === 2) {
      addAll(); // bomba + bomba = tablero entero
    } else if (bombs === 1) {
      // bomba + (rayado/envuelto): limpia todo el color del otro + zona amplia
      const other = sA === SPECIAL.BOMB ? b : a;
      const bomb = sA === SPECIAL.BOMB ? a : b;
      addColorOf(other);
      addRow(bomb.r); addCol(bomb.c);
      addBox(other.r, other.c, 1);
    } else if (isStriped(sA) && isStriped(sB)) {
      // rayado + rayado: cruz completa (fila + columna)
      addRow(a.r); addCol(a.c); addRow(b.r); addCol(b.c);
    } else if ((isStriped(sA) && sB === SPECIAL.WRAPPED) || (isStriped(sB) && sA === SPECIAL.WRAPPED)) {
      // rayado + envuelto: cruz gruesa (3 filas + 3 columnas)
      for (let d = -1; d <= 1; d++) { addRow(a.r + d); addCol(a.c + d); }
    } else {
      // envuelto + envuelto: gran explosión 5x5
      addBox(a.r, a.c, 2);
      addBox(b.r, b.c, 2);
    }

    set.add(`${a.r},${a.c}`);
    set.add(`${b.r},${b.c}`);
    return [...set].map((k) => {
      const [r, c] = k.split(',').map(Number);
      return { r, c };
    });
  }

  // Efecto visual de destello al combinar especiales.
  _comboFlash() {
    const flash = document.createElement('div');
    flash.className = 'combo-flash';
    this.container.appendChild(flash);
    this.container.classList.add('board-shake');
    setTimeout(() => flash.remove(), 600);
    setTimeout(() => this.container.classList.remove('board-shake'), 450);
  }

  // Calcula celdas a limpiar cuando se activa una bomba al intercambiar
  _bombClearCells(a, b) {
    const cells = [];
    const aIsBomb = cellSpecial(this.grid[a.r][a.c]) === SPECIAL.BOMB;
    const bombPos = aIsBomb ? a : b;
    const otherPos = aIsBomb ? b : a;
    const targetType = cellType(this.grid[otherPos.r][otherPos.c]);
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++)
        if (cellType(this.grid[r][c]) === targetType) cells.push({ r, c });
    cells.push({ r: bombPos.r, c: bombPos.c });
    return cells;
  }

  _swapTilesRef(a, b) {
    const t = this.tiles[a.r][a.c];
    this.tiles[a.r][a.c] = this.tiles[b.r][b.c];
    this.tiles[b.r][b.c] = t;
    if (this.tiles[a.r][a.c]) this._place(this.tiles[a.r][a.c], a.r, a.c, false);
    if (this.tiles[b.r][b.c]) this._place(this.tiles[b.r][b.c], b.r, b.c, false);
  }

  _animateSwap(a, b) {
    return new Promise((resolve) => {
      const ta = this.tiles[a.r][a.c];
      const tb = this.tiles[b.r][b.c];
      if (ta) this._place(ta, b.r, b.c, false);
      if (tb) this._place(tb, a.r, a.c, false);
      setTimeout(resolve, SWAP_MS);
    });
  }

  // ------------------ RESOLUCIÓN + ANIMACIÓN ------------------
  async _resolveAndAnimate(options = {}) {
    const result = resolve(this.grid, this.numTypes, this.rng, options);
    this.grid = result.grid;

    let cascade = 0;
    for (const step of result.steps) {
      await this._animateStep(step, cascade);
      cascade++;
    }

    if (result.score > 0 && this.cb.onScore) this.cb.onScore(result.score);
    if (Object.keys(result.clearedByType).length && this.cb.onCleared)
      this.cb.onCleared(result.clearedByType);

    return result;
  }

  _animateStep(step, cascade = 0) {
    return new Promise(async (done) => {
      const createdKeys = new Set(step.created.map((s) => `${s.r},${s.c}`));

      // --- Sonidos según lo ocurrido en este paso ---
      const createdBomb = step.created.some((s) => s.special === SPECIAL.BOMB);
      const createdOther = step.created.some((s) => s.special && s.special !== SPECIAL.BOMB);
      if (createdBomb) audio.playBomb();        // caramelo de 5 en línea: sonido distinto
      else if (createdOther) audio.playSpecialCreate();
      if (step.cleared.length) audio.playMatch(cascade);

      // 1) Transforma los caramelos que se convierten en especiales
      for (const s of step.created) {
        const el = this.tiles[s.r][s.c];
        if (el) {
          el.innerHTML = candySvg({ type: s.type, special: s.special });
          el.classList.add('is-special', 'born-special');
          this._fx(s.r, s.c, s.special === SPECIAL.BOMB ? 'fx-bomb' : 'fx-special');
          const node = el;
          setTimeout(() => node && node.classList.remove('born-special'), 500);
        }
      }

      // 2) Limpia (pop) los caramelos combinados que NO son especiales nuevos
      let popped = 0;
      for (const cell of step.cleared) {
        const key = `${cell.r},${cell.c}`;
        if (createdKeys.has(key)) continue;
        const el = this.tiles[cell.r][cell.c];
        if (el) {
          el.classList.add('clearing');
          const node = el;
          setTimeout(() => node.remove(), CLEAR_MS);
          this.tiles[cell.r][cell.c] = null;
          popped++;
        }
      }

      await wait(popped > 0 ? CLEAR_MS : 0);

      // 3) Caídas por gravedad (snapshot de origen para evitar colisiones)
      const picked = step.moves.map((m) => ({ m, el: this.tiles[m.fromR][m.c] }));
      for (const { m } of picked) this.tiles[m.fromR][m.c] = null;
      for (const { m, el } of picked) {
        if (!el) continue;
        this.tiles[m.toR][m.c] = el;
        this._place(el, m.toR, m.c, false);
      }

      // 4) Nuevos caramelos que entran desde arriba
      for (const s of step.spawns) {
        const el = this._makeTile(s.type, s.r, s.c);
        // posición inicial por encima del tablero
        this._place(el, s.spawnRow, s.c, true);
        this.container.appendChild(el);
        this.tiles[s.r][s.c] = el;
        // animar caída al frame siguiente
        requestAnimationFrame(() => this._place(el, s.r, s.c, false));
      }

      await wait(step.moves.length || step.spawns.length ? FALL_MS : 0);
      done();
    });
  }

  // Crea un efecto visual (anillo/destello) en una celda y lo elimina.
  _fx(r, c, className) {
    const fx = document.createElement('div');
    fx.className = 'fx ' + className;
    fx.style.setProperty('--r', r);
    fx.style.setProperty('--c', c);
    this.container.appendChild(fx);
    setTimeout(() => fx.remove(), 600);
  }

  // ------------------ COMPROBACIONES POST-MOVIMIENTO ------------------
  _postMoveChecks() {
    if (!hasPossibleMove(this.grid)) {
      this._reshuffleBoard();
    }
  }

  async _reshuffleBoard() {
    this._setBusy(true);
    if (this.cb.onInfo) this.cb.onInfo('¡Sin movimientos! Barajando...');
    reshuffle(this.grid, this.numTypes, this.rng);
    await this._rerenderAll();
    this._setBusy(false);
  }

  _rerenderAll() {
    return new Promise((done) => {
      // Quita elementos y recrea según grid actual
      this.container.innerHTML = '';
      for (let r = 0; r < this.rows; r++)
        for (let c = 0; c < this.cols; c++) {
          const el = this._makeTile(this.grid[r][c], r, c);
          this.container.appendChild(el);
          this.tiles[r][c] = el;
        }
      setTimeout(done, 200);
    });
  }

  // ------------------ POTENCIADORES ------------------
  setBoosterMode(mode) {
    this.boosterMode = mode;
    this.swapPick = null;
    this._clearSelection();
    this.container.classList.toggle('booster-active', !!mode);
  }

  async _useHammer(cell) {
    this.boosterMode = null;
    this.container.classList.remove('booster-active');
    if (this.busy) return;
    this._setBusy(true);
    audio.playMatch(0);
    const el = this.tiles[cell.r][cell.c];
    if (el) {
      el.classList.add('clearing');
      const node = el;
      setTimeout(() => node.remove(), CLEAR_MS);
      this.tiles[cell.r][cell.c] = null;
      this.grid[cell.r][cell.c] = null;
    }
    await wait(CLEAR_MS);
    await this._resolveAndAnimate({});
    this._setBusy(false);
    if (this.cb.onBoosterUsed) this.cb.onBoosterUsed('hammer');
    this._postMoveChecks();
  }

  _handleFreeSwapPick(cell) {
    if (!this.swapPick) {
      this.swapPick = cell;
      this.tiles[cell.r][cell.c].classList.add('selected');
      return;
    }
    const a = this.swapPick;
    const t = this.tiles[a.r][a.c];
    if (t) t.classList.remove('selected');
    this.swapPick = null;
    this.boosterMode = null;
    this.container.classList.remove('booster-active');
    const dr = Math.abs(a.r - cell.r);
    const dc = Math.abs(a.c - cell.c);
    if (dr + dc === 1) {
      this.trySwap(a, cell, true).then(() => {
        if (this.cb.onBoosterUsed) this.cb.onBoosterUsed('swap');
      });
    }
  }

  async useShuffle() {
    if (this.busy) return false;
    this._setBusy(true);
    reshuffle(this.grid, this.numTypes, this.rng);
    await this._rerenderAll();
    this._setBusy(false);
    if (this.cb.onBoosterUsed) this.cb.onBoosterUsed('shuffle');
    return true;
  }

  destroy() {
    this.container.innerHTML = '';
  }
}

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
