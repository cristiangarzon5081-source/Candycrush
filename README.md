# 🍬 Candy Match

Un juego **match-3** tipo *Candy Crush* hecho en HTML5 + JavaScript (sin frameworks),
listo para empaquetarse como app **Android** con [Capacitor](https://capacitorjs.com/).

## ✨ Características

- **Mecánica match-3 completa**: intercambios, combinaciones de 3+, cascadas, gravedad y rellenado.
- **Caramelos especiales**:
  - 4 en línea → caramelo **rayado** (limpia fila/columna).
  - 5 en línea → **bomba de color** (elimina todos los de un color).
  - Cruces en L/T → caramelo **envuelto** (explosión 3×3).
- **30 niveles** con dificultad progresiva (más colores, tableros mayores, menos movimientos).
- **Objetivos variados**: alcanzar puntuación o recolectar caramelos concretos.
- **Sistema de estrellas** (1–3) por nivel según la puntuación.
- **Vidas** (máx. 5) con **regeneración temporal** (20 min/vida) y persistencia.
- **Monedas** y **tienda**: rellenar vidas, comprar potenciadores y packs de monedas.
- **Potenciadores en partida**: 🔨 martillo, 🔀 barajar, ↔️ cambio libre.
- **Persistencia local** del progreso, estrellas, vidas y monedas (localStorage).
- **6 diseños de caramelos** distintos dibujados en SVG.
- Interfaz **táctil** y responsive, pensada para móvil.

## 📁 Estructura

```
candy-match/
├── www/                  # Assets web (webDir de Capacitor)
│   ├── index.html
│   ├── css/styles.css
│   └── js/
│       ├── engine.js     # Motor puro del match-3 (sin DOM, testeable)
│       ├── candies.js    # Diseños SVG de los caramelos
│       ├── levels.js     # Definición de niveles y dificultad
│       ├── storage.js    # Persistencia: vidas, monedas, progreso
│       ├── shop.js       # Catálogo y lógica de la tienda
│       ├── board.js      # Render, animación y entrada del tablero
│       ├── game.js       # Controlador de una partida
│       ├── ui.js         # Pantallas y navegación
│       └── main.js       # Arranque
├── test/
│   ├── engine.test.mjs   # Pruebas unitarias del motor
│   └── smoke.test.mjs    # Prueba de integración (jsdom)
├── server.mjs            # Servidor estático para previsualizar
├── capacitor.config.json # Configuración de Capacitor
└── package.json
```

## ▶️ Previsualizar en el navegador

```bash
npm start
# Abre http://localhost:8080
```

(Usa otro puerto con `PORT=8137 npm start` si el 8080 está ocupado.)

## ✅ Pruebas

```bash
npm test            # motor + integración
npm run test:engine # solo el motor
npm run test:smoke  # solo integración (jsdom)
```

## 📱 Generar la app de Android (Capacitor)

Requisitos: Node.js, **Android Studio** (con SDK) y un JDK 17.

```bash
# 1. Instalar dependencias (incluye Capacitor)
npm install

# 2. Inicializar Capacitor (si no existe android/)
npx cap init "Candy Match" com.kiro.candymatch --web-dir=www

# 3. Añadir la plataforma Android
npx cap add android

# 4. Copiar los assets web a la app nativa
npx cap sync

# 5. Abrir en Android Studio y ejecutar/compilar el APK/AAB
npx cap open android
```

En Android Studio: **Build > Build Bundle(s)/APK(s) > Build APK(s)** para obtener el `.apk`,
o **Generate Signed Bundle/APK** para publicar en Google Play.

### Notas de monetización

Los *packs de monedas* de la tienda están simulados. Para cobrar de verdad en Android,
integra **Google Play Billing** (p. ej. el plugin `@capacitor-community/in-app-purchases`)
y conecta el callback de compra con `buyCoinPack()` en `www/js/shop.js`.

## 🎮 Cómo se juega

Desliza (o toca dos caramelos adyacentes) para intercambiarlos y formar líneas de 3 o más
del mismo color. Cumple el objetivo del nivel antes de quedarte sin movimientos.
