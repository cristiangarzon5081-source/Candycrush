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

// Catálogo: pagos con monedas del juego. (Las compras con dinero real
// se integrarían con Google Play Billing en la app nativa.)
export const SHOP_ITEMS = [
  { id: 'life_refill', name: 'Rellenar vidas', icon: '❤️', desc: 'Recupera las 5 vidas', cost: 90, kind: 'lives_full' },
  { id: 'life_1', name: '1 Vida extra', icon: '💗', desc: 'Suma una vida', cost: 25, kind: 'lives', amount: 1 },
  { id: 'hammer_pack', name: 'Pack Martillo x3', icon: '🔨', desc: '3 martillos', cost: 120, kind: 'booster', booster: 'hammer', amount: 3 },
  { id: 'shuffle_pack', name: 'Pack Barajar x3', icon: '🔀', desc: '3 barajadas', cost: 100, kind: 'booster', booster: 'shuffle', amount: 3 },
  { id: 'swap_pack', name: 'Pack Cambio x3', icon: '↔️', desc: '3 cambios libres', cost: 150, kind: 'booster', booster: 'swap', amount: 3 },
];

// Paquetes de monedas (en la app real se pagarían con dinero real)
export const COIN_PACKS = [
  { id: 'coins_small', name: 'Puñado de monedas', icon: '🪙', amount: 200, price: '0,99 €' },
  { id: 'coins_medium', name: 'Bolsa de monedas', icon: '💰', amount: 600, price: '2,99 €' },
  { id: 'coins_large', name: 'Cofre de monedas', icon: '🧰', amount: 1500, price: '5,99 €' },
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

// "Compra" de un pack de monedas (simulada; en Android -> Google Play Billing)
export function buyCoinPack(pack) {
  store.addCoins(pack.amount);
  return { ok: true };
}
