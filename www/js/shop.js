// ============================================================
//  shop.js  —  Catálogo de la tienda y lógica de compra
// ============================================================
import * as store from './storage.js';

// Potenciadores disponibles en partida
export const BOOSTERS = {
  hammer: { id: 'hammer', name: 'Martillo', icon: '🔨', desc: 'Elimina un caramelo' },
  shuffle: { id: 'shuffle', name: 'Barajar', icon: '🔀', desc: 'Reorganiza el tablero' },
  swap: { id: 'swap', name: 'Cambio libre', icon: '↔️', desc: 'Intercambia 2 caramelos sin necesidad de combo' },
};

// Catálogo: todo se compra con las monedas que ganas al completar niveles.
export const SHOP_ITEMS = [
  { id: 'life_refill', name: 'Rellenar vidas', icon: '❤️', desc: 'Recupera las 5 vidas', cost: 90, kind: 'lives_full' },
  { id: 'life_1', name: '1 Vida extra', icon: '💗', desc: 'Suma una vida', cost: 25, kind: 'lives', amount: 1 },
  { id: 'hammer_pack', name: 'Pack Martillo x3', icon: '🔨', desc: '3 martillos', cost: 120, kind: 'booster', booster: 'hammer', amount: 3 },
  { id: 'shuffle_pack', name: 'Pack Barajar x3', icon: '🔀', desc: '3 barajadas', cost: 100, kind: 'booster', booster: 'shuffle', amount: 3 },
  { id: 'swap_pack', name: 'Pack Cambio x3', icon: '↔️', desc: '3 cambios libres', cost: 150, kind: 'booster', booster: 'swap', amount: 3 },
];

// Intenta comprar un artículo con monedas. Devuelve {ok, reason}
export function buyItem(item) {
  if (store.getCoins() < item.cost) {
    return { ok: false, reason: 'no_coins' };
  }
  store.spendCoins(item.cost);
  switch (item.kind) {
    case 'lives_full':
      store.refillLives();
      break;
    case 'lives':
      store.addLives(item.amount);
      break;
    case 'booster':
      store.addBooster(item.booster, item.amount);
      break;
  }
  return { ok: true };
}
