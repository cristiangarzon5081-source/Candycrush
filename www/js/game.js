// ============================================================
//  game.js  —  Controlador de una partida (nivel en curso)
// ============================================================
import { Board } from './board.js';
import { CANDIES, candySvg } from './candies.js';
import { starsForScore } from './levels.js';
import * as store from './storage.js';
import { BOOSTERS } from './shop.js';

export class Game {
  constructor(level, { onWin, onLose, onExit } = {}) {
    this.level = level;
    this.score = 0;
    this.movesLeft = level.moves;
    this.collected = {}; // {type: cantidad}
    this.onWin = onWin;
    this.onLose = onLose;
    this.onExit = onExit;
    this.finished = false;
    this.el = null;
    this.board = null;
  }

  mount(root) {
    this.el = document.createElement('div');
    this.el.className = 'screen game-screen';
    this.el.innerHTML = this._template();
    root.appendChild(this.el);

    this.$ = (sel) => this.el.querySelector(sel);
    this.boardEl = this.$('#board');

    this.board = new Board(this.boardEl, this.level, {
      onScore: (s) => this._addScore(s),
      onCleared: (byType) => this._addCleared(byType),
      onMoveUsed: () => this._useMove(),
      onBusyChange: (b) => this._setBusy(b),
      onBoosterUsed: (id) => this._afterBooster(id),
      onInfo: (msg) => this._toast(msg),
    });

    this._bindControls();
    this._renderHud();
  }

  _template() {
    return `
      <header class="game-top">
        <button class="icon-btn" id="btn-exit" title="Salir">✕</button>
        <div class="level-pill">Nivel ${this.level.id}</div>
        <div class="coins-pill"><span>🪙</span> <b id="coins">0</b></div>
      </header>

      <section class="objective-bar" id="objective"></section>

      <div class="hud">
        <div class="hud-box">
          <span class="hud-label">Movimientos</span>
          <span class="hud-value" id="moves">0</span>
        </div>
        <div class="hud-box">
          <span class="hud-label">Puntos</span>
          <span class="hud-value" id="score">0</span>
        </div>
      </div>

      <div class="board-wrap">
        <div id="board"></div>
        <div class="board-overlay" id="board-overlay"></div>
      </div>

      <footer class="boosters" id="boosters"></footer>
      <div class="toast" id="toast"></div>
    `;
  }

  _bindControls() {
    this.$('#btn-exit').addEventListener('click', () => {
      if (this.onExit) this.onExit();
    });
    this._renderBoosters();
  }

  _renderBoosters() {
    const wrap = this.$('#boosters');
    wrap.innerHTML = '';
    for (const id of ['hammer', 'shuffle', 'swap']) {
      const b = BOOSTERS[id];
      const count = store.getBooster(id);
      const btn = document.createElement('button');
      btn.className = 'booster-btn';
      btn.disabled = count <= 0;
      btn.innerHTML = `<span class="b-icon">${b.icon}</span><span class="b-count">${count}</span>`;
      btn.title = `${b.name}: ${b.desc}`;
      btn.addEventListener('click', () => this._activateBooster(id));
      wrap.appendChild(btn);
    }
  }

  _activateBooster(id) {
    if (this.finished) return;
    if (store.getBooster(id) <= 0) {
      this._toast('No te quedan ' + BOOSTERS[id].name);
      return;
    }
    if (id === 'shuffle') {
      store.useBooster(id);
      this.board.useShuffle();
      this._renderBoosters();
      return;
    }
    if (id === 'hammer') {
      this.board.setBoosterMode('hammer');
      this._toast('Toca un caramelo para destruirlo 🔨');
    } else if (id === 'swap') {
      this.board.setBoosterMode('swap');
      this._toast('Elige 2 caramelos adyacentes para intercambiar ↔️');
    }
  }

  _afterBooster(id) {
    // hammer/swap consumen al usarse de verdad
    if (id === 'hammer' || id === 'swap') {
      store.useBooster(id);
      this._renderBoosters();
    }
  }

  // ------------------ ESTADO ------------------
  _addScore(s) {
    this.score += s;
    this.$('#score').textContent = this.score.toLocaleString('es-ES');
    this._flash(this.$('#score'));
  }

  _addCleared(byType) {
    for (const [t, n] of Object.entries(byType)) {
      this.collected[t] = (this.collected[t] || 0) + n;
    }
    this._renderObjective();
  }

  _useMove() {
    this.movesLeft = Math.max(0, this.movesLeft - 1);
    this.$('#moves').textContent = this.movesLeft;
  }

  _setBusy(busy) {
    this.busy = busy;
    if (!busy) this._checkEnd();
  }

  _checkEnd() {
    if (this.finished) return;
    if (this._objectiveMet()) {
      this._finish(true);
    } else if (this.movesLeft <= 0) {
      this._finish(false);
    }
  }

  _objectiveMet() {
    const obj = this.level.objective;
    if (obj.type === 'score') return this.score >= obj.target;
    if (obj.type === 'collect') {
      return Object.entries(obj.items).every(
        ([t, need]) => (this.collected[t] || 0) >= need
      );
    }
    return false;
  }

  _finish(won) {
    this.finished = true;
    const stars = won ? Math.max(1, starsForScore(this.level, this.score)) : 0;
    setTimeout(() => {
      if (won && this.onWin) this.onWin({ score: this.score, stars });
      else if (!won && this.onLose) this.onLose({ score: this.score });
    }, 500);
  }

  // ------------------ HUD / OBJETIVO ------------------
  _renderHud() {
    this.$('#moves').textContent = this.movesLeft;
    this.$('#score').textContent = this.score.toLocaleString('es-ES');
    this.$('#coins').textContent = store.getCoins().toLocaleString('es-ES');
    this._renderObjective();
  }

  _renderObjective() {
    const el = this.$('#objective');
    const obj = this.level.objective;
    if (obj.type === 'score') {
      const pct = Math.min(100, Math.round((this.score / obj.target) * 100));
      el.innerHTML = `
        <div class="obj-score">
          <span>🎯 Objetivo: ${obj.target.toLocaleString('es-ES')} pts</span>
          <div class="progress"><div class="progress-fill" style="width:${pct}%"></div></div>
        </div>`;
    } else {
      const parts = Object.entries(obj.items)
        .map(([t, need]) => {
          const have = Math.min(need, this.collected[t] || 0);
          const done = have >= need;
          return `<div class="collect-item ${done ? 'done' : ''}">
            <span class="collect-candy">${candySvg(Number(t))}</span>
            <span class="collect-count">${have}/${need}</span>
          </div>`;
        })
        .join('');
      el.innerHTML = `<div class="obj-collect"><span>Recolecta:</span>${parts}</div>`;
    }
  }

  _flash(node) {
    node.classList.remove('flash');
    void node.offsetWidth;
    node.classList.add('flash');
  }

  _toast(msg) {
    const t = this.$('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
  }

  destroy() {
    if (this.board) this.board.destroy();
    if (this.el) this.el.remove();
  }
}
