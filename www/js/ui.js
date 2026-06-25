// ============================================================
//  ui.js  —  Gestor de pantallas y navegación
// ============================================================
import { Game } from './game.js';
import { getLevel, TOTAL_LEVELS, objectiveText, starsForScore } from './levels.js';
import * as store from './storage.js';
import {
  SHOP_ITEMS,
  COIN_PACKS,
  buyItem,
  buyCoinPack,
} from './shop.js';

export class UI {
  constructor(root) {
    this.root = root;
    this.current = null;
    this.game = null;
    this._lifeTimer = null;
  }

  _clear() {
    if (this.game) {
      this.game.destroy();
      this.game = null;
    }
    this.root.innerHTML = '';
    if (this._lifeTimer) {
      clearInterval(this._lifeTimer);
      this._lifeTimer = null;
    }
  }

  _screen(html, cls = '') {
    this._clear();
    const el = document.createElement('div');
    el.className = 'screen ' + cls;
    el.innerHTML = html;
    this.root.appendChild(el);
    return el;
  }

  // Cabecera con vidas y monedas (común a menús)
  _topBar() {
    const lives = store.getLives();
    const coins = store.getCoins();
    return `
      <div class="topbar">
        <button class="resource lives-res" id="res-lives">
          <span>❤️</span><b>${lives}</b><span class="next-life" id="next-life"></span>
        </button>
        <button class="resource coins-res" id="res-coins">
          <span>🪙</span><b>${coins.toLocaleString('es-ES')}</b><span class="plus">＋</span>
        </button>
      </div>`;
  }

  _wireTopBar(el) {
    const lifeBtn = el.querySelector('#res-lives');
    const coinBtn = el.querySelector('#res-coins');
    if (lifeBtn) lifeBtn.addEventListener('click', () => this.showLives());
    if (coinBtn) coinBtn.addEventListener('click', () => this.showShop());
    this._startLifeTimer(el);
  }

  _startLifeTimer(el) {
    const update = () => {
      const ms = store.msToNextLife();
      const node = el.querySelector('#next-life');
      const livesNode = el.querySelector('.lives-res b');
      if (livesNode) livesNode.textContent = store.getLives();
      if (node) {
        if (ms <= 0) node.textContent = '';
        else {
          const m = Math.floor(ms / 60000);
          const s = Math.floor((ms % 60000) / 1000);
          node.textContent = `${m}:${s.toString().padStart(2, '0')}`;
        }
      }
    };
    update();
    if (this._lifeTimer) clearInterval(this._lifeTimer);
    this._lifeTimer = setInterval(update, 1000);
  }

  // ------------------ MENÚ PRINCIPAL ------------------
  showMenu() {
    const totalStars = store.getTotalStars();
    const el = this._screen(
      `
      ${this._topBar()}
      <div class="menu-hero">
        <h1 class="game-title">Candy <span>Match</span></h1>
        <div class="title-candies">🍬🍭🍫🍬🍭</div>
        <p class="subtitle">${TOTAL_LEVELS} niveles · ⭐ ${totalStars} estrellas</p>
      </div>
      <div class="menu-actions">
        <button class="btn btn-primary btn-big" id="btn-play">JUGAR</button>
        <button class="btn btn-secondary" id="btn-levels">Niveles</button>
        <button class="btn btn-secondary" id="btn-shop">🛒 Tienda</button>
        <button class="btn btn-ghost" id="btn-reset">Reiniciar progreso</button>
      </div>
      <footer class="menu-foot">Hecho con Kiro · Match-3</footer>
    `,
      'menu-screen'
    );

    this._wireTopBar(el);
    el.querySelector('#btn-play').addEventListener('click', () => {
      this.startLevel(store.getMaxLevel());
    });
    el.querySelector('#btn-levels').addEventListener('click', () => this.showLevelSelect());
    el.querySelector('#btn-shop').addEventListener('click', () => this.showShop());
    el.querySelector('#btn-reset').addEventListener('click', () => {
      if (confirm('¿Seguro que quieres borrar todo el progreso?')) {
        store.resetState();
        this.showMenu();
      }
    });
  }

  // ------------------ SELECTOR DE NIVELES ------------------
  showLevelSelect() {
    const maxLevel = store.getMaxLevel();
    let cards = '';
    for (let i = 1; i <= TOTAL_LEVELS; i++) {
      const unlocked = i <= maxLevel;
      const stars = store.getStars(i);
      const starHtml = [0, 1, 2]
        .map((s) => `<span class="star ${s < stars ? 'on' : ''}">★</span>`)
        .join('');
      cards += `
        <button class="level-card ${unlocked ? '' : 'locked'}" data-level="${i}" ${unlocked ? '' : 'disabled'}>
          <span class="level-num">${unlocked ? i : '🔒'}</span>
          <span class="level-stars">${unlocked ? starHtml : ''}</span>
        </button>`;
    }
    const el = this._screen(
      `
      ${this._topBar()}
      <header class="sub-header">
        <button class="icon-btn" id="btn-back">‹</button>
        <h2>Niveles</h2>
        <span></span>
      </header>
      <div class="level-grid">${cards}</div>
    `,
      'levels-screen'
    );
    this._wireTopBar(el);
    el.querySelector('#btn-back').addEventListener('click', () => this.showMenu());
    el.querySelectorAll('.level-card:not(.locked)').forEach((c) =>
      c.addEventListener('click', () => this.startLevel(Number(c.dataset.level)))
    );
  }

  // ------------------ INICIAR NIVEL (con control de vidas) ------------------
  startLevel(n) {
    if (n > TOTAL_LEVELS) n = TOTAL_LEVELS;
    if (store.getLives() <= 0) {
      this.showLives(true);
      return;
    }
    const level = getLevel(n);
    // Mostrar diálogo de objetivo antes de empezar
    this._showLevelIntro(level);
  }

  _showLevelIntro(level) {
    const el = this._screen(
      `
      <div class="modal-backdrop">
        <div class="modal">
          <h2>Nivel ${level.id}</h2>
          <p class="modal-objective">${objectiveText(level)}</p>
          <div class="intro-stats">
            <div><span>🎯</span><b>${level.moves}</b><small>movimientos</small></div>
            <div><span>🍬</span><b>${level.numTypes}</b><small>colores</small></div>
            <div><span>❤️</span><b>1</b><small>vida</small></div>
          </div>
          <button class="btn btn-primary btn-big" id="btn-start">¡Empezar!</button>
          <button class="btn btn-ghost" id="btn-cancel">Volver</button>
        </div>
      </div>`,
      'intro-screen'
    );
    el.querySelector('#btn-cancel').addEventListener('click', () => this.showLevelSelect());
    el.querySelector('#btn-start').addEventListener('click', () => {
      if (!store.spendLife()) {
        this.showLives(true);
        return;
      }
      this._launchGame(level);
    });
  }

  _launchGame(level) {
    this._clear();
    this.game = new Game(level, {
      onWin: (res) => this.showWin(level, res),
      onLose: (res) => this.showLose(level, res),
      onExit: () => this._confirmExit(),
    });
    this.game.mount(this.root);
  }

  _confirmExit() {
    if (confirm('¿Salir del nivel? Perderás esta vida.')) {
      this.showLevelSelect();
    }
  }

  // ------------------ VICTORIA ------------------
  showWin(level, res) {
    const reward = 20 + level.id * 5 + res.stars * 15;
    store.addCoins(reward);
    const unlockedNew = store.completeLevel(level.id, res.stars);
    const isLast = level.id >= TOTAL_LEVELS;

    const starHtml = [0, 1, 2]
      .map((s) => `<span class="big-star ${s < res.stars ? 'on' : ''}" style="animation-delay:${s * 0.15}s">★</span>`)
      .join('');

    const el = this._screen(
      `
      <div class="modal-backdrop">
        <div class="modal result-win">
          <div class="confetti">🎉</div>
          <h2>¡Nivel superado!</h2>
          <div class="stars-row">${starHtml}</div>
          <p class="result-score">${res.score.toLocaleString('es-ES')} puntos</p>
          <p class="reward">Recompensa: <b>🪙 ${reward}</b></p>
          <div class="result-actions">
            ${isLast ? '' : `<button class="btn btn-primary btn-big" id="btn-next">Siguiente nivel</button>`}
            <button class="btn btn-secondary" id="btn-replay">Repetir</button>
            <button class="btn btn-ghost" id="btn-menu">Menú</button>
          </div>
          ${isLast ? '<p class="all-done">¡Has completado todos los niveles! 🏆</p>' : ''}
        </div>
      </div>`,
      'win-screen'
    );

    const next = el.querySelector('#btn-next');
    if (next) next.addEventListener('click', () => this.startLevel(level.id + 1));
    el.querySelector('#btn-replay').addEventListener('click', () => this.startLevel(level.id));
    el.querySelector('#btn-menu').addEventListener('click', () => this.showMenu());
  }

  // ------------------ DERROTA ------------------
  showLose(level, res) {
    const el = this._screen(
      `
      <div class="modal-backdrop">
        <div class="modal result-lose">
          <div class="sad">😢</div>
          <h2>¡Sin movimientos!</h2>
          <p class="result-score">${res.score.toLocaleString('es-ES')} puntos</p>
          <p class="lose-hint">No has alcanzado el objetivo. Perdiste una vida.</p>
          <div class="result-actions">
            <button class="btn btn-primary btn-big" id="btn-retry">Reintentar</button>
            <button class="btn btn-secondary" id="btn-shop">🛒 Tienda</button>
            <button class="btn btn-ghost" id="btn-menu">Menú</button>
          </div>
        </div>
      </div>`,
      'lose-screen'
    );
    el.querySelector('#btn-retry').addEventListener('click', () => this.startLevel(level.id));
    el.querySelector('#btn-shop').addEventListener('click', () => this.showShop());
    el.querySelector('#btn-menu').addEventListener('click', () => this.showMenu());
  }

  // ------------------ VIDAS ------------------
  showLives(noLives = false) {
    const lives = store.getLives();
    const ms = store.msToNextLife();
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    const timeStr = lives >= 5 ? 'Vidas llenas' : `Próxima vida en ${m}:${s.toString().padStart(2, '0')}`;
    const el = this._screen(
      `
      <div class="modal-backdrop">
        <div class="modal">
          <h2>Vidas</h2>
          <div class="lives-display">${'❤️'.repeat(lives)}${'🖤'.repeat(Math.max(0, 5 - lives))}</div>
          <p class="lives-timer" id="lives-timer">${timeStr}</p>
          ${noLives ? '<p class="lose-hint">¡Te has quedado sin vidas!</p>' : ''}
          <div class="result-actions">
            <button class="btn btn-primary" id="btn-buy-life">Rellenar vidas (🪙 90)</button>
            <button class="btn btn-secondary" id="btn-shop">🛒 Tienda</button>
            <button class="btn btn-ghost" id="btn-back">Volver</button>
          </div>
        </div>
      </div>`,
      'lives-screen'
    );
    const timer = setInterval(() => {
      const ms2 = store.msToNextLife();
      const node = el.querySelector('#lives-timer');
      if (!node) return clearInterval(timer);
      if (store.getLives() >= 5) {
        node.textContent = 'Vidas llenas';
      } else {
        const mm = Math.floor(ms2 / 60000);
        const ss = Math.floor((ms2 % 60000) / 1000);
        node.textContent = `Próxima vida en ${mm}:${ss.toString().padStart(2, '0')}`;
      }
    }, 1000);

    el.querySelector('#btn-buy-life').addEventListener('click', () => {
      const item = SHOP_ITEMS.find((i) => i.id === 'life_refill');
      const r = buyItem(item);
      if (!r.ok) alert('No tienes suficientes monedas. Visita la tienda.');
      clearInterval(timer);
      this.showLives();
    });
    el.querySelector('#btn-shop').addEventListener('click', () => {
      clearInterval(timer);
      this.showShop();
    });
    el.querySelector('#btn-back').addEventListener('click', () => {
      clearInterval(timer);
      this.showMenu();
    });
  }

  // ------------------ TIENDA ------------------
  showShop() {
    const itemsHtml = SHOP_ITEMS.map(
      (i) => `
      <div class="shop-item">
        <span class="shop-icon">${i.icon}</span>
        <div class="shop-info">
          <b>${i.name}</b>
          <small>${i.desc}</small>
        </div>
        <button class="btn btn-buy" data-item="${i.id}">🪙 ${i.cost}</button>
      </div>`
    ).join('');

    const packsHtml = COIN_PACKS.map(
      (p) => `
      <div class="shop-item coin-pack">
        <span class="shop-icon">${p.icon}</span>
        <div class="shop-info">
          <b>${p.name}</b>
          <small>${p.amount.toLocaleString('es-ES')} monedas</small>
        </div>
        <button class="btn btn-buy price" data-pack="${p.id}">${p.price}</button>
      </div>`
    ).join('');

    const el = this._screen(
      `
      ${this._topBar()}
      <header class="sub-header">
        <button class="icon-btn" id="btn-back">‹</button>
        <h2>🛒 Tienda</h2>
        <span></span>
      </header>
      <div class="shop-list">
        <h3 class="shop-section">Potenciadores y vidas</h3>
        ${itemsHtml}
        <h3 class="shop-section">Monedas</h3>
        ${packsHtml}
        <p class="shop-note">Los paquetes de monedas se cobrarían con Google Play en la app de Android.</p>
      </div>
    `,
      'shop-screen'
    );

    this._wireTopBar(el);
    el.querySelector('#btn-back').addEventListener('click', () => this.showMenu());

    el.querySelectorAll('[data-item]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const item = SHOP_ITEMS.find((i) => i.id === btn.dataset.item);
        const r = buyItem(item);
        if (!r.ok) {
          this._shopToast(el, 'Monedas insuficientes 🪙');
        } else {
          this._shopToast(el, '¡Comprado! ' + item.name);
          this._refreshShopResources(el);
        }
      })
    );

    el.querySelectorAll('[data-pack]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const pack = COIN_PACKS.find((p) => p.id === btn.dataset.pack);
        buyCoinPack(pack);
        this._shopToast(el, `+${pack.amount} monedas 🪙`);
        this._refreshShopResources(el);
      })
    );
  }

  _refreshShopResources(el) {
    const coinB = el.querySelector('.coins-res b');
    const lifeB = el.querySelector('.lives-res b');
    if (coinB) coinB.textContent = store.getCoins().toLocaleString('es-ES');
    if (lifeB) lifeB.textContent = store.getLives();
  }

  _shopToast(el, msg) {
    let t = el.querySelector('.shop-toast');
    if (!t) {
      t = document.createElement('div');
      t.className = 'shop-toast';
      el.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this._st);
    this._st = setTimeout(() => t.classList.remove('show'), 1600);
  }
}
