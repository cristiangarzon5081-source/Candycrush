// ============================================================
//  candies.js  —  Definiciones y diseños SVG de los caramelos
//  Diseños con degradados, brillos especulares y profundidad.
// ============================================================
import { SPECIAL, cellType, cellSpecial } from './engine.js';

// 6 tipos de caramelos. Cada uno con color base, sombra, brillo y forma.
export const CANDIES = [
  { id: 0, name: 'Rojo',     light: '#ff8fa3', color: '#ff4d6d', color2: '#b3072f', shape: 'gota' },
  { id: 1, name: 'Naranja',  light: '#ffc078', color: '#ff9e3d', color2: '#c25e00', shape: 'rombo' },
  { id: 2, name: 'Amarillo', light: '#ffe680', color: '#ffd23f', color2: '#c79100', shape: 'estrella' },
  { id: 3, name: 'Verde',    light: '#a8e6a3', color: '#5fd35f', color2: '#1b7d27', shape: 'circulo' },
  { id: 4, name: 'Azul',     light: '#93c5fd', color: '#4d9aff', color2: '#0d47a1', shape: 'cuadrado' },
  { id: 5, name: 'Morado',   light: '#d6b3ff', color: '#b06dff', color2: '#6a1b9a', shape: 'hexagono' },
];

export const NUM_TYPES_MAX = CANDIES.length;

// Definiciones de degradados: cuerpo (lineal) + brillo (radial).
function defs(id, light, mid, dark) {
  return `<defs>
    <linearGradient id="lin${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${light}"/>
      <stop offset="48%" stop-color="${mid}"/>
      <stop offset="100%" stop-color="${dark}"/>
    </linearGradient>
    <radialGradient id="glo${id}" cx="36%" cy="26%" r="55%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/>
      <stop offset="55%" stop-color="#ffffff" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>`;
}

// Forma base (relleno = degradado de cuerpo) + borde interior sutil.
function shapePath(shape, id) {
  const fill = `url(#lin${id})`;
  const stroke = `stroke="rgba(0,0,0,0.18)" stroke-width="2"`;
  switch (shape) {
    case 'gota':
      return `<path d="M50 10 C72 34 82 50 82 63 a32 32 0 1 1 -64 0 C18 50 28 34 50 10 Z" fill="${fill}" ${stroke}/>`;
    case 'rombo':
      return `<path d="M50 9 L89 50 L50 91 L11 50 Z" fill="${fill}" ${stroke} stroke-linejoin="round"/>`;
    case 'estrella':
      return `<path d="M50 8 L61 37 L92 38 L67 57 L76 88 L50 70 L24 88 L33 57 L8 38 L39 37 Z" fill="${fill}" ${stroke} stroke-linejoin="round"/>`;
    case 'circulo':
      return `<circle cx="50" cy="50" r="40" fill="${fill}" ${stroke}/>`;
    case 'cuadrado':
      return `<rect x="13" y="13" width="74" height="74" rx="20" fill="${fill}" ${stroke}/>`;
    case 'hexagono':
      return `<path d="M50 10 L85 30 L85 70 L50 90 L15 70 L15 30 Z" fill="${fill}" ${stroke} stroke-linejoin="round"/>`;
    default:
      return `<circle cx="50" cy="50" r="40" fill="${fill}" ${stroke}/>`;
  }
}

// Capa de brillo glossy + reflejo especular pequeño.
function gloss(id) {
  return `
    <ellipse cx="42" cy="36" rx="30" ry="24" fill="url(#glo${id})"/>
    <ellipse cx="37" cy="30" rx="11" ry="6.5" fill="#ffffff" opacity="0.85" transform="rotate(-22 37 30)"/>
    <circle cx="62" cy="26" r="3" fill="#ffffff" opacity="0.7"/>`;
}

// Overlays de caramelos especiales -------------------------------
function stripedOverlay(dir) {
  const lines = [];
  if (dir === 'h') {
    for (let y = 24; y <= 76; y += 11)
      lines.push(`<rect x="12" y="${y}" width="76" height="5" rx="2.5" fill="#ffffff" opacity="0.9"/>`);
  } else {
    for (let x = 24; x <= 76; x += 11)
      lines.push(`<rect x="${x}" y="12" width="5" height="76" rx="2.5" fill="#ffffff" opacity="0.9"/>`);
  }
  return `<g class="stripe-shimmer">${lines.join('')}</g>`;
}

function wrappedOverlay() {
  return `
    <path d="M50 4 L61 22 L82 14 L74 35 L94 46 L74 57 L82 78 L61 70 L50 88 L39 70 L18 78 L26 57 L6 46 L26 35 L18 14 L39 22 Z"
      fill="none" stroke="#ffffff" stroke-width="3.5" opacity="0.8" stroke-linejoin="round"/>
    <circle cx="50" cy="46" r="12" fill="#ffffff" opacity="0.25"/>`;
}

function bombSvg() {
  // Caramelo de color (bomba): esfera multicolor glossy y brillante.
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" class="candy-svg candy-bomb">
    <defs>
      <radialGradient id="bombg" cx="40%" cy="32%" r="72%">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="18%" stop-color="#ff4d6d"/>
        <stop offset="38%" stop-color="#ffd23f"/>
        <stop offset="56%" stop-color="#5fd35f"/>
        <stop offset="74%" stop-color="#4d9aff"/>
        <stop offset="100%" stop-color="#b06dff"/>
      </radialGradient>
      <radialGradient id="bombglo" cx="36%" cy="26%" r="55%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/>
        <stop offset="60%" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="50" cy="50" r="41" fill="url(#bombg)" stroke="rgba(0,0,0,0.2)" stroke-width="2"/>
    <ellipse cx="42" cy="36" rx="28" ry="22" fill="url(#bombglo)"/>
    <ellipse cx="37" cy="30" rx="10" ry="6" fill="#ffffff" opacity="0.85" transform="rotate(-22 37 30)"/>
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
  if (special === SPECIAL.STRIPED_H) overlay = stripedOverlay('h');
  else if (special === SPECIAL.STRIPED_V) overlay = stripedOverlay('v');
  else if (special === SPECIAL.WRAPPED) overlay = wrappedOverlay();

  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" class="candy-svg">
    ${defs(type, c.light, c.color, c.color2)}
    ${shapePath(c.shape, type)}
    ${gloss(type)}
    ${overlay}
  </svg>`;
}

export function candyColor(type) {
  return CANDIES[type] ? CANDIES[type].color : '#999';
}

// ¿La celda es un caramelo especial? (para aplicar glow en la ficha)
export function isSpecial(cell) {
  return !!cellSpecial(cell);
}
