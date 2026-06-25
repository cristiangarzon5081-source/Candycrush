// ============================================================
//  candies.js  —  Definiciones y diseños SVG de los caramelos
// ============================================================
import { SPECIAL, cellType, cellSpecial } from './engine.js';

// 6 tipos de caramelos, cada uno con color, nombre y forma distinta.
export const CANDIES = [
  { id: 0, name: 'Rojo', color: '#ff4d6d', color2: '#c9184a', shape: 'gota' },
  { id: 1, name: 'Naranja', color: '#ff9e3d', color2: '#e07b00', shape: 'rombo' },
  { id: 2, name: 'Amarillo', color: '#ffd23f', color2: '#e6a700', shape: 'estrella' },
  { id: 3, name: 'Verde', color: '#5fd35f', color2: '#2e7d32', shape: 'circulo' },
  { id: 4, name: 'Azul', color: '#4d9aff', color2: '#1565c0', shape: 'cuadrado' },
  { id: 5, name: 'Morado', color: '#b06dff', color2: '#7b1fa2', shape: 'hexagono' },
];

export const NUM_TYPES_MAX = CANDIES.length;

function gradient(id, c1, c2) {
  return `<defs>
    <radialGradient id="g${id}" cx="35%" cy="30%" r="75%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.9"/>
      <stop offset="35%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </radialGradient>
  </defs>`;
}

function shapePath(shape, fill) {
  switch (shape) {
    case 'gota':
      return `<path d="M50 12 C70 35 80 50 80 62 a30 30 0 1 1 -60 0 C20 50 30 35 50 12 Z" fill="${fill}"/>`;
    case 'rombo':
      return `<path d="M50 10 L88 50 L50 90 L12 50 Z" rx="8" fill="${fill}"/>`;
    case 'estrella':
      return `<path d="M50 10 L61 38 L90 38 L66 57 L75 88 L50 68 L25 88 L34 57 L10 38 L39 38 Z" fill="${fill}"/>`;
    case 'circulo':
      return `<circle cx="50" cy="50" r="38" fill="${fill}"/>`;
    case 'cuadrado':
      return `<rect x="16" y="16" width="68" height="68" rx="16" fill="${fill}"/>`;
    case 'hexagono':
      return `<path d="M50 12 L84 31 L84 69 L50 88 L16 69 L16 31 Z" fill="${fill}"/>`;
    default:
      return `<circle cx="50" cy="50" r="38" fill="${fill}"/>`;
  }
}

function shine() {
  return `<ellipse cx="38" cy="34" rx="14" ry="9" fill="#ffffff" opacity="0.55" transform="rotate(-25 38 34)"/>`;
}

// Overlays para caramelos especiales
function stripedOverlay(dir, color2) {
  const lines = [];
  if (dir === 'h') {
    for (let y = 26; y <= 74; y += 12)
      lines.push(`<rect x="14" y="${y}" width="72" height="5" rx="2.5" fill="#ffffff" opacity="0.85"/>`);
  } else {
    for (let x = 26; x <= 74; x += 12)
      lines.push(`<rect x="${x}" y="14" width="5" height="72" rx="2.5" fill="#ffffff" opacity="0.85"/>`);
  }
  return lines.join('');
}

function wrappedOverlay() {
  return `<path d="M50 6 L60 24 L80 16 L72 36 L92 46 L72 56 L80 76 L60 68 L50 86 L40 68 L20 76 L28 56 L8 46 L28 36 L20 16 L40 24 Z"
    fill="none" stroke="#ffffff" stroke-width="3" opacity="0.7"/>`;
}

function bombSvg() {
  // Bomba multicolor (caramelo de color)
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" class="candy-svg">
    <defs>
      <radialGradient id="bombg" cx="40%" cy="35%" r="75%">
        <stop offset="0%" stop-color="#fff"/>
        <stop offset="20%" stop-color="#ff4d6d"/>
        <stop offset="40%" stop-color="#ffd23f"/>
        <stop offset="60%" stop-color="#5fd35f"/>
        <stop offset="80%" stop-color="#4d9aff"/>
        <stop offset="100%" stop-color="#b06dff"/>
      </radialGradient>
    </defs>
    <circle cx="50" cy="50" r="40" fill="url(#bombg)"/>
    <circle cx="50" cy="50" r="40" fill="none" stroke="#fff" stroke-width="2.5" opacity="0.6"/>
    ${shine()}
  </svg>`;
}

// Genera el SVG de una celda (entero o {type,special})
export function candySvg(cell) {
  const type = cellType(cell);
  if (type === null) return '';
  const special = cellSpecial(cell);
  if (special === SPECIAL.BOMB) return bombSvg();

  const c = CANDIES[type];
  let overlay = '';
  if (special === SPECIAL.STRIPED_H) overlay = stripedOverlay('h', c.color2);
  else if (special === SPECIAL.STRIPED_V) overlay = stripedOverlay('v', c.color2);
  else if (special === SPECIAL.WRAPPED) overlay = wrappedOverlay();

  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" class="candy-svg">
    ${gradient(type, c.color, c.color2)}
    ${shapePath(c.shape, `url(#g${type})`)}
    ${shine()}
    ${overlay}
  </svg>`;
}

export function candyColor(type) {
  return CANDIES[type] ? CANDIES[type].color : '#999';
}
