// ============================================================
//  storage.js  —  Estado persistente del jugador (localStorage)
//  Gestiona: vidas (con regeneración), monedas, progreso de
//  niveles (estrellas), inventario de potenciadores.
// ============================================================

const KEY = 'candymatch.save.v1';

export const MAX_LIVES = 5;
export const LIFE_REGEN_MS = 20 * 60 * 1000; // 20 min por vida

const DEFAULT_STATE = {
  lives: MAX_LIVES,
  lastLifeTs: Date.now(), // momento de referencia para regenerar
  coins: 100,
  maxLevelUnlocked: 1,
  starsByLevel: {}, // { "1": 3, "2": 1, ... }
  boosters: { hammer: 1, shuffle: 1, swap: 1 }, // inventario inicial
  settings: { music: true, sfx: true },
};

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return { ...structuredClone(DEFAULT_STATE), ...parsed };
  } catch (e) {
    return structuredClone(DEFAULT_STATE);
  }
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    /* almacenamiento no disponible */
  }
}

export function getState() {
  return state;
}

export function resetState() {
  state = structuredClone(DEFAULT_STATE);
  state.lastLifeTs = Date.now();
  persist();
}

// ---------------- VIDAS ----------------
// Regenera vidas según el tiempo transcurrido desde lastLifeTs.
export function syncLives() {
  if (state.lives >= MAX_LIVES) {
    state.lastLifeTs = Date.now();
    persist();
    return;
  }
  const elapsed = Date.now() - state.lastLifeTs;
  const gained = Math.floor(elapsed / LIFE_REGEN_MS);
  if (gained > 0) {
    state.lives = Math.min(MAX_LIVES, state.lives + gained);
    if (state.lives >= MAX_LIVES) {
      state.lastLifeTs = Date.now();
    } else {
      // conserva el resto del tiempo para la siguiente vida
      state.lastLifeTs += gained * LIFE_REGEN_MS;
    }
    persist();
  }
}

// Milisegundos hasta la próxima vida (0 si están llenas)
export function msToNextLife() {
  syncLives();
  if (state.lives >= MAX_LIVES) return 0;
  const elapsed = Date.now() - state.lastLifeTs;
  return Math.max(0, LIFE_REGEN_MS - elapsed);
}

export function getLives() {
  syncLives();
  return state.lives;
}

export function spendLife() {
  syncLives();
  if (state.lives <= 0) return false;
  if (state.lives === MAX_LIVES) {
    // al bajar de máximo, arranca el contador de regeneración
    state.lastLifeTs = Date.now();
  }
  state.lives -= 1;
  persist();
  return true;
}

export function addLives(n) {
  syncLives();
  state.lives = Math.min(MAX_LIVES, state.lives + n);
  persist();
}

export function refillLives() {
  state.lives = MAX_LIVES;
  state.lastLifeTs = Date.now();
  persist();
}

// ---------------- MONEDAS ----------------
export function getCoins() {
  return state.coins;
}

export function addCoins(n) {
  state.coins += n;
  persist();
}

export function spendCoins(n) {
  if (state.coins < n) return false;
  state.coins -= n;
  persist();
  return true;
}

// ---------------- PROGRESO ----------------
export function getMaxLevel() {
  return state.maxLevelUnlocked;
}

export function getStars(levelId) {
  return state.starsByLevel[levelId] || 0;
}

export function getTotalStars() {
  return Object.values(state.starsByLevel).reduce((a, b) => a + b, 0);
}

// Registra la victoria de un nivel. Devuelve true si desbloquea uno nuevo.
export function completeLevel(levelId, stars) {
  const prev = state.starsByLevel[levelId] || 0;
  if (stars > prev) state.starsByLevel[levelId] = stars;
  let unlockedNew = false;
  if (levelId >= state.maxLevelUnlocked) {
    state.maxLevelUnlocked = levelId + 1;
    unlockedNew = true;
  }
  persist();
  return unlockedNew;
}

// ---------------- POTENCIADORES ----------------
export function getBoosters() {
  return state.boosters;
}

export function getBooster(id) {
  return state.boosters[id] || 0;
}

export function addBooster(id, n = 1) {
  state.boosters[id] = (state.boosters[id] || 0) + n;
  persist();
}

export function useBooster(id) {
  if ((state.boosters[id] || 0) <= 0) return false;
  state.boosters[id] -= 1;
  persist();
  return true;
}

// ---------------- AJUSTES ----------------
export function getSettings() {
  return state.settings;
}

export function setSetting(key, value) {
  state.settings[key] = value;
  persist();
}
