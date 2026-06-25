// ============================================================
//  main.js  —  Arranque de la aplicación
// ============================================================
import { UI } from './ui.js';
import { syncLives } from './storage.js';
import { audio } from './sound.js';

function boot() {
  // Regenera vidas según el tiempo transcurrido al abrir la app
  syncLives();

  const root = document.getElementById('app');
  const ui = new UI(root);
  ui.showMenu();

  // El audio necesita un gesto del usuario para arrancar (política de los
  // navegadores). Lo desbloqueamos en la primera interacción.
  const unlock = () => {
    audio.unlock();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('touchstart', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('touchstart', unlock);
  window.addEventListener('keydown', unlock);

  // Reanuda vidas y música al volver a la app (Android/visibilidad)
  document.addEventListener('visibilitychange', () => {
    audio.handleVisibility(document.hidden);
    if (!document.hidden) syncLives();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
