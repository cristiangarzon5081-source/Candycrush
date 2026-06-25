// ============================================================
//  main.js  —  Arranque de la aplicación
// ============================================================
import { UI } from './ui.js';
import { syncLives } from './storage.js';

function boot() {
  // Regenera vidas según el tiempo transcurrido al abrir la app
  syncLives();

  const root = document.getElementById('app');
  const ui = new UI(root);
  ui.showMenu();

  // Reanuda al volver a la app (Android/visibilidad)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) syncLives();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
