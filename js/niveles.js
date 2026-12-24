'use strict';
/* =====================================================================
   NIVELES — coordenadas en px del juego (pantalla de 960 × 540).
   El suelo normal está en y = 480. "y" de plataformas = borde superior.

   Cada obstáculo debe poder resolverse con los dos personajes:
     Él   → saxo (empuja cajas, apaga trampas, activa tubos de viento, impulso aéreo) y barrida (↓)
     Ella → escalera de teclas, tecla salvavidas en el aire, acorde que armoniza y planeo
===================================================================== */

// Filas de monedas: n monedas desde (x, y) separadas dx/dy
function filaMonedas(x, y, n, dx = 34, dy = 0) {
  const r = [];
  for (let i = 0; i < n; i++) r.push(['moneda', x + i * dx, y + i * dy]);
  return r;
}
// Arco de monedas (para guiar saltos)
function arcoMonedas(x, y, n, ancho, alto) {
  const r = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    r.push(['moneda', x + t * ancho, y - Math.sin(t * Math.PI) * alto]);
  }
  return r;
}

const NIVELES = [
  // =====================================================================
  // CAPÍTULO 1 — EL PARQUE AL ATARDECER (tutorial)
  // =====================================================================
  {
    id: 'parque', tema: 'parque', ancho: 4500,
    spawn: { x: 110, y: 480 },
    meta: { x: 4300, y: 480 },
    plataformas: [
      { x: 0, y: 480, w: 900, h: 60, t: 'suelo' },
      { x: 1030, y: 480, w: 690, h: 60, t: 'suelo' },
      { x: 1150, y: 395, w: 170, h: 22, t: 'pasto' },
      { x: 1590, y: 235, w: 160, h: 22, t: 'pasto' },
      { x: 1810, y: 405, w: 90, h: 22, t: 'pasto' }, // escalón para cruzar el hueco ancho
      { x: 1990, y: 480, w: 960, h: 60, t: 'suelo' },
      { x: 2200, y: 392, w: 170, h: 36, t: 'ladrillo' }, // túnel bajo: solo la barrida de Él pasa por debajo
      { x: 2790, y: 232, w: 170, h: 22, t: 'pasto' },
      { x: 2990, y: 425, w: 70, h: 22, t: 'pasto' },
      { x: 3090, y: 480, w: 1410, h: 60, t: 'suelo' },
      { x: 3470, y: 420, w: 60, h: 60, t: 'bloque' },
      { x: 3720, y: 300, w: 150, h: 22, t: 'pasto' },
    ],
    sorpresas: [
      { x: 1335, y: 340, c: 'moneda' },
      { x: 3300, y: 350, c: 'moneda' }, // lejos del bloque: si no, tapan el salto para subirlo
      { x: 3340, y: 350, c: 'corazon' },
    ],
    rebotes: [
      { x: 1520, y: 480, t: 'hongo' },
      { x: 3650, y: 480, t: 'hongo' },
    ],
    cajas: [{ x: 2480, y: 480 }, { x: 2480, y: 434 }],
    tubos: [{ x: 2700, y: 480, h: 110, t: 'tubo' }],
    trampas: [{ x: 3170, y: 480, w: 64, t: 'estatica' }],
    enemigos: [
      { t: 'suelo', x: 780, y: 480, min: 720, max: 880 },
      { t: 'suelo', x: 1250, y: 480, min: 1180, max: 1460 },
      { t: 'suelo', x: 2620, y: 480, min: 2560, max: 2680 },
      { t: 'vuela', x: 2870, y: 186, min: 2820, max: 2930, amp: 12 },
      { t: 'vuela', x: 3300, y: 390, min: 3240, max: 3360, amp: 30 },
      { t: 'suelo', x: 3950, y: 480, min: 3900, max: 4060 },
    ],
    items: [
      ...filaMonedas(300, 445, 5),
      ['colec', 640, 450, 0],
      ...arcoMonedas(915, 430, 4, 100, 40),
      ['corazon', 1235, 360],
      ['moneda', 1520, 400], ['moneda', 1520, 350], ['moneda', 1520, 300],
      ['colec', 1670, 200, 1], ['moneda', 1620, 205], ['moneda', 1720, 205],
      ...arcoMonedas(1740, 420, 6, 230, 110),
      ['colec', 2285, 360, 2],
      ...filaMonedas(2228, 458, 4, 36), // bajo los ladrillos (bonificación de la barrida)
      ['corazon', 2560, 448],
      ['recuerdo', 2880, 198],
      ...filaMonedas(2470, 380, 2, 40),
      ['corazon', 3202, 400],
      ['colec', 3500, 386, 3],
      ['moneda', 3650, 390], ['moneda', 3650, 340],
      ['estrella', 3795, 262], ['moneda', 3745, 270], ['moneda', 3845, 270],
      ['colec', 3880, 450, 4],
      ...filaMonedas(4010, 445, 4),
    ],
    banderas: [{ x: 1430, y: 480 }, { x: 2060, y: 480 }, { x: 3140, y: 480 }],
    reja: null,
    avisos: [
      { x: 140, txt: '← → para moverte: primero caminas y, si mantienes la dirección, corres.' },
      { x: 420, txt: 'Espacio / ↑ para saltar. Recoge las 5 flores 🌼 para el ramo.' },
      { x: 640, txt: '¡Cuidado! Salta sobre las Notas Desafinadas para armonizarlas ♪' },
      { x: 1180, txt: 'Golpea la caja musical desde abajo [[caja_sorpresa]]' },
      { x: 1440, txt: '¡Hongo saltarín! Cae sobre él para rebotar muy alto.' },
      { x: 1640, he: 'Abismo ancho: salta y pulsa E en el aire — ¡el saxo te impulsa! 🎷', ella: 'Abismo ancho: pulsa E en el borde para crear teclas 🎹, o mantén el salto para planear.' },
      { x: 2110, he: '↓ mientras corres: ¡barrida! Pasa por debajo de los ladrillos.', ella: 'Mantén el salto en el aire para planear con tu melodía.' },
      { x: 2400, he: 'Las cajas pesan… pero tu saxo (E) puede empujarlas.', ella: 'Las cajas pesan: súbete a ellas o sáltalas.' },
      { x: 2600, he: 'Toca el saxo (E) junto al tubo de viento: su corriente te elevará.', ella: 'Usa el tubo como escalón y tus teclas (E) para llegar arriba.' },
      { x: 3080, he: 'La estática duele: apágala con el saxo (E) o sáltala.', ella: 'La estática duele: sáltala o pásala por encima con tus teclas (E).' },
      { x: 3990, txt: '¡Ya casi! Alguien te espera en el kiosco 💕' },
    ],
    decor: [
      ['bandera', 42, 480, 66], ['arbol', 230, 480, 170], ['margarita', 380, 480, 22], ['banca', 520, 480], ['arbusto', 610, 480, 40],
      ['farol', 860, 480], ['cerca', 1080, 480, 34], ['cerca', 1170, 480, 34], ['arbol', 1290, 480, 158],
      ['brote', 1465, 480, 26], ['farol', 1700, 480], ['arbol', 2050, 480, 175], ['cerca_arbustos', 2120, 480, 32],
      ['maceta', 2420, 480, 28], ['hongo', 2585, 480, 24], ['arbusto', 2890, 480, 40], ['arbol', 3300, 480, 165],
      ['farol', 3560, 480], ['banca', 3600, 480], ['margarita', 3700, 480, 22], ['cerca', 3960, 480, 34],
      ['arbusto', 4060, 480, 40], ['maceta', 4130, 480, 28], ['kiosco', 4300, 480], ['bloque_arbolito', 4470, 480, 80],
    ],
  },

  // =====================================================================
  // CAPÍTULO 2 — LA CAFETERÍA BOHEMIOS (tarde de lluvia)
  // =====================================================================
  {
    id: 'cafe', tema: 'cafe', ancho: 4700,
    spawn: { x: 100, y: 480 },
    meta: { x: 4560, y: 400 },
    plataformas: [
      { x: 0, y: 480, w: 1100, h: 60, t: 'piso' },
      { x: 420, y: 405, w: 150, h: 14, t: 'mesa' },
      { x: 950, y: 390, w: 150, h: 90, t: 'barra' },
      { x: 1230, y: 480, w: 2070, h: 60, t: 'piso' }, // sin hueco tras las cajas: al saltar desde la mesa se caía en él
      { x: 1380, y: 255, w: 170, h: 12, t: 'estante' },
      { x: 1600, y: 410, w: 140, h: 14, t: 'mesa' },
      { x: 1790, y: 370, w: 130, h: 14, t: 'mesa' },
      { x: 2480, y: 385, w: 170, h: 14, t: 'mesa' },
      { x: 2740, y: 320, w: 120, h: 12, t: 'estante' },
      { x: 2900, y: 245, w: 120, h: 12, t: 'estante' },
      { x: 3060, y: 170, w: 150, h: 12, t: 'estante' },
      { x: 3420, y: 480, w: 1280, h: 60, t: 'piso' },
      { x: 3940, y: 400, w: 130, h: 14, t: 'mesa' },
      { x: 4260, y: 400, w: 440, h: 80, t: 'escenario' },
    ],
    sorpresas: [
      { x: 640, y: 340, c: 'moneda' },
      { x: 3700, y: 345, c: 'corazon' },
      { x: 3740, y: 345, c: 'moneda' },
    ],
    rebotes: [
      { x: 1320, y: 480, t: 'bafle' },
      { x: 3255, y: 480, t: 'bafle' },
    ],
    cajas: [{ x: 1950, y: 480 }, { x: 1950, y: 434 }, { x: 1950, y: 388 }],
    tubos: [],
    trampas: [
      { x: 850, y: 480, w: 56, t: 'vapor', fase: 0 },
      { x: 2420, y: 480, w: 56, t: 'vapor', fase: 0 },
      { x: 2680, y: 480, w: 56, t: 'vapor', fase: 1400 },
      { x: 4120, y: 480, w: 64, t: 'estatica' },
    ],
    enemigos: [
      { t: 'vuela', x: 700, y: 370, min: 620, max: 820, amp: 35 },
      { t: 'suelo', x: 1480, y: 480, min: 1400, max: 1560 },
      { t: 'suelo', x: 2040, y: 480, min: 2005, max: 2090 },
      { t: 'vuela', x: 2790, y: 250, min: 2700, max: 2880, amp: 22 },
      { t: 'vuela', x: 2960, y: 185, min: 2900, max: 3040, amp: 18 },
      { t: 'vinilo', x: 3650, y: 480, min: 3560, max: 3820 }, // un disco rodante: ¡estamos en un café con vinilos!
      { t: 'vuela', x: 3950, y: 330, min: 3860, max: 4080, amp: 30 },
      { t: 'suelo', x: 4370, y: 400, min: 4300, max: 4450 },
    ],
    items: [
      ['cafe', 300, 450], ...filaMonedas(150, 445, 4),
      ['colec', 495, 360, 0],
      ['coctel', 1060, 356], ['moneda', 985, 360], ['moneda', 1020, 360],
      ...arcoMonedas(1120, 420, 3, 90, 30),
      ['colec', 1465, 220, 1], ['moneda', 1405, 225], ['moneda', 1525, 225],
      ...filaMonedas(1625, 380, 3, 40),
      ['corazon', 1855, 335],
      ['colec', 2045, 445, 2],
      ...arcoMonedas(2120, 420, 4, 120, 50),
      ['colec', 2600, 300, 3], ...filaMonedas(2500, 355, 4, 42),
      ...filaMonedas(2765, 290, 3, 35), ...filaMonedas(2925, 215, 3, 35),
      ['recuerdo', 3135, 135],
      ['cafe', 3500, 450],
      ['estrella', 3720, 300],
      ['colec', 4005, 360, 4],
      ...filaMonedas(3460, 445, 3, 40), ...filaMonedas(4300, 370, 4, 36),
    ],
    banderas: [{ x: 1270, y: 480 }, { x: 2320, y: 480 }, { x: 3470, y: 480 }],
    reja: null,
    avisos: [
      { x: 140, txt: '☕ El café te da velocidad por unos segundos. Recupera las 5 notas ♪' },
      { x: 700, he: '¡Vapor de la cafetera! Espera a que se apague… o apágalo con el saxo (E).', ella: '¡Vapor de la cafetera! Espera a que se apague… o pásalo con tus teclas (E).' },
      { x: 1250, txt: 'Los bafles retumban: cae sobre ellos para salir disparado [[bafle]]' },
      { x: 1840, he: 'Tres cajas de café: empújalas con el saxo o súbete a la mesa.', ella: 'Tres cajas de café: súbete a la mesa o crea una escalera de teclas.' },
      { x: 2700, txt: 'Los estantes llevan a lo más alto del café… ¿qué habrá arriba? 💿' },
      { x: 4080, txt: '¡El escenario! Ya casi empieza el show 🎤' },
    ],
    decor: [
      ['maceta', 40, 480, 36], ['cuadro', 260, 170], ['lampara', 495, 0], ['violin', 760, 250, 64],
      ['cafetera', 1010, 390], ['cuadro', 1300, 140], ['audifonos', 1430, 255, 24], ['lampara', 1670, 0],
      ['maceta', 1760, 370, 26], ['cuadro', 2200, 160], ['lampara', 2565, 0], ['armonica', 2780, 320, 12],
      ['claqueta', 3000, 245, 26], ['cuadro', 3330, 120], ['maceta', 3540, 480, 36], ['lampara', 4005, 0],
      ['cartel', 4480, 90], ['telon', 4480, 400], ['camara_tripode', 4190, 480], ['claqueta', 4225, 480, 30],
      ['bafle', 4290, 400, 70], ['atril', 4400, 400, 62], ['microfono', 4500, 400, 64], ['piano', 4640, 400, 62],
      ['bafle', 4690, 400, 70],
    ],
  },

  // =====================================================================
  // CAPÍTULO 3 — EL FESTIVAL DE LA CIUDAD (del atardecer a la noche)
  // Nuevos: cangrejos, metrónomo, tuba, acordeón, vinilo, cactus y abejas;
  // tambores, teclas que se hunden, pentagramas móviles, ondas y parlantes.
  // =====================================================================
  {
    id: 'festival', tema: 'festival', ancho: 5200,
    spawn: { x: 100, y: 480 },
    meta: { x: 5000, y: 400 },
    plataformas: [
      { x: 0, y: 480, w: 980, h: 60, t: 'suelo' },
      { x: 430, y: 395, w: 160, h: 22, t: 'pasto' },
      { x: 1100, y: 480, w: 800, h: 60, t: 'suelo' },
      { x: 1330, y: 215, w: 160, h: 22, t: 'pasto' }, // se llega con el tambor
      // teclas que se hunden sobre el hueco 1900–2420
      { x: 1975, y: 440, w: 100, h: 16, t: 'teclas' },
      { x: 2130, y: 415, w: 100, h: 16, t: 'teclas' },
      { x: 2285, y: 440, w: 100, h: 16, t: 'teclas' },
      { x: 2420, y: 480, w: 880, h: 60, t: 'suelo' },
      { x: 2990, y: 420, w: 110, h: 18, t: 'pentagrama', mov: { dx: 0, dy: -170, ms: 3600 } }, // elevador
      { x: 3130, y: 240, w: 150, h: 22, t: 'pasto' },
      // hueco 3300–3700: un pentagrama lleva de un lado al otro
      { x: 3330, y: 440, w: 110, h: 18, t: 'pentagrama', mov: { dx: 240, dy: 0, ms: 3800 } },
      { x: 3700, y: 480, w: 1500, h: 60, t: 'suelo' },
      { x: 4420, y: 215, w: 150, h: 22, t: 'pasto' }, // se llega con el segundo tambor
      { x: 4760, y: 400, w: 440, h: 80, t: 'escenario' },
    ],
    sorpresas: [
      { x: 2680, y: 340, c: 'corazon' },
      { x: 2720, y: 340, c: 'moneda' },
    ],
    rebotes: [
      { x: 1270, y: 480, t: 'tambor' },
      { x: 4370, y: 480, t: 'tambor' },
    ],
    trampas: [
      { x: 2590, y: 480, w: 64, t: 'onda', fase: 0 },
      { x: 3240, y: 480, w: 40, t: 'parlante', dir: -1, fase: 0 }, // empuja hacia la izquierda, lejos del hueco
      { x: 3950, y: 480, w: 64, t: 'onda', fase: 1300 },
    ],
    enemigos: [
      { t: 'cangrejo', x: 760, y: 480, min: 640, max: 940 },
      { t: 'metronomo', x: 1650, y: 480, min: 1560, max: 1800 },
      { t: 'tuba', x: 2880, y: 480 },
      { t: 'vinilo', x: 3850, y: 480, min: 3760, max: 3920 },
      { t: 'acordeon', x: 4120, y: 480, min: 4060, max: 4180 },
      { t: 'cactus', x: 4260, y: 480, min: 4210, max: 4300 },
      { t: 'abeja', x: 4620, y: 350, min: 4580, max: 4720, amp: 18 },
      { t: 'cangrejo', x: 4650, y: 480, min: 4590, max: 4740 },
    ],
    items: [
      ...filaMonedas(200, 445, 5),
      ['colec', 510, 360, 0],
      ...arcoMonedas(960, 430, 4, 160, 50),
      ['moneda', 1270, 380], ['moneda', 1270, 330], ['moneda', 1270, 280],
      ['colec', 1410, 180, 1], ['moneda', 1360, 185], ['moneda', 1460, 185],
      ['corazon', 1680, 380],
      ['moneda', 2025, 405], ['moneda', 2180, 380], ['moneda', 2335, 405],
      ...filaMonedas(2460, 445, 3, 36),
      ...filaMonedas(3000, 380, 2, 45),
      ['colec', 3205, 205, 2], ['moneda', 3160, 210], ['moneda', 3250, 210],
      ...arcoMonedas(3330, 400, 5, 340, 50),
      ['estrella', 3520, 340],
      ['colec', 4000, 380, 3],
      ['recuerdo', 4495, 180],
      ['colec', 4700, 430, 4],
      ...filaMonedas(4800, 370, 4, 36),
    ],
    banderas: [{ x: 1150, y: 480 }, { x: 2470, y: 480 }, { x: 3750, y: 480 }, { x: 4560, y: 480 }],
    reja: null,
    avisos: [
      { x: 140, txt: '🎪 ¡El Festival de la Ciudad! Recupera las 5 claves de sol 🎼 del escenario.' },
      { x: 560, txt: '🦀 Los Cangrejos de Platillos corren rápido: salta sobre ellos.' },
      { x: 1160, txt: '🥁 ¡Un tambor! Cae sobre él para salir volando.' },
      { x: 1470, he: '[[metronomo1]] ¡Un Metrónomo! Su aguja pincha: no lo pises. Armonízalo con el saxo (E) o barriéndote (↓).', ella: '[[metronomo1]] ¡Un Metrónomo! Su aguja pincha: no lo pises. Armonízalo con tu acorde (E) o sáltalo.' },
      { x: 1860, txt: '🎹 Teclas que se hunden: ¡no te quedes quieto sobre ellas!' },
      { x: 2480, he: '〰 Ondas de sonido: espera a que se apaguen… o silencíalas con el saxo (E).', ella: '〰 Ondas de sonido: espera a que se apaguen o pásalas por encima con tus teclas (E).' },
      { x: 2760, txt: '🎺 La Tuba Babosa dispara notas: esquívalas, o deshazlas con tu poder (E).' },
      { x: 2950, txt: '[[pentagrama]] ¡Un pentagrama flotante! Súbete: te lleva a lo alto.' },
      { x: 3140, he: '🔊 El parlante empuja fuerte. Silencíalo con el saxo (E) o espera a que pare para saltar.', ella: '🔊 El parlante empuja fuerte: espera a que pare para saltar al pentagrama.' },
      { x: 4040, txt: '🪗 El Acordeón Gruñón sopla ráfagas. ¡Salta sobre él entre soplido y soplido!' },
      { x: 4600, txt: '¡La tarima principal! El público ya está esperando 🎤' },
    ],
    decor: [
      ['banderines', 0, 150, 960], ['puesto', 300, 480, 'cafe'], ['globos', 620, 480], ['farol', 880, 480],
      ['arbol', 1160, 480, 150], ['reflector', 1520, 480, 80], ['banderines', 1100, 130, 800], ['farol', 1860, 480],
      ['campanas', 2200, 130, 52], ['banderines', 2420, 150, 880], ['puesto', 2520, 480, 'coctel'], ['globos', 2790, 480],
      ['arbol', 3050, 480, 140], ['globos', 3290, 480], ['banderines', 3700, 140, 900], ['farol', 3720, 480], ['puesto', 4170, 480, 'cafe'],
      ['reflector', 4560, 480, 80], ['banderines', 4600, 130, 600], ['pantalla', 4980, 400], ['reflector', 4790, 400, 70],
      ['bafle', 4800, 400, 64], ['atril', 4930, 400, 60], ['microfono', 5080, 400, 62], ['piano', 5160, 400, 60], ['reflector', 5180, 400, 70],
    ],
  },

  // =====================================================================
  // CAPÍTULO 4 — LA CUEVA DEL ECO (rescate de Compás y el Director Desafinado)
  // Nuevos: fantasmas, murciélagos, arañas, sombras y el gólem; lava, islas,
  // una isla que se mueve, portales y la pelea con el jefe.
  // =====================================================================
  {
    id: 'cueva', tema: 'cueva', ancho: 5600,
    spawn: { x: 100, y: 480 },
    meta: { x: 5400, y: 480 },
    plataformas: [
      { x: 0, y: 480, w: 900, h: 60, t: 'piedra' },
      { x: 380, y: 420, w: 80, h: 60, t: 'piedra' },
      { x: 900, y: 500, w: 140, h: 40, t: 'lava' },
      { x: 1040, y: 480, w: 760, h: 60, t: 'piedra' },
      { x: 1180, y: 385, w: 130, h: 30, t: 'isla' }, // 95 px sobre el suelo: alcanzable por los dos
      { x: 1460, y: 400, w: 120, h: 80, t: 'piedra' },
      // lago de lava con islas (una se mueve)
      { x: 1800, y: 505, w: 900, h: 35, t: 'lava' },
      { x: 1870, y: 420, w: 110, h: 30, t: 'isla' },
      { x: 2040, y: 360, w: 110, h: 30, t: 'isla' },
      { x: 2210, y: 400, w: 110, h: 30, t: 'isla', mov: { dx: 190, dy: 0, ms: 3800 } },
      { x: 2560, y: 420, w: 110, h: 30, t: 'isla' },
      { x: 2700, y: 480, w: 1250, h: 60, t: 'piedra' },
      { x: 3420, y: 170, w: 220, h: 30, t: 'piedra' }, // cornisa secreta: se llega por el portal
      { x: 3950, y: 492, w: 80, h: 48, t: 'lava' },
      { x: 4030, y: 480, w: 1570, h: 60, t: 'piedra' },
      // anfiteatro del Director
      { x: 4590, y: 360, w: 100, h: 30, t: 'isla' },
      { x: 4900, y: 360, w: 100, h: 30, t: 'isla' },
    ],
    sorpresas: [
      { x: 1100, y: 340, c: 'moneda' },
      { x: 2900, y: 340, c: 'corazon' },
    ],
    rebotes: [],
    trampas: [],
    enemigos: [
      { t: 'fantasma', x: 680, y: 385, min: 520, max: 860, amp: 22 },
      { t: 'arana', x: 1400, y: 480, top: 60 },
      { t: 'sombra', x: 1680, y: 480, min: 1600, max: 1780 },
      { t: 'murcielago', x: 2790, y: 480, top: 110 },
      { t: 'golem', x: 3000, y: 480, min: 2850, max: 3250 },
      { t: 'murcielago', x: 3560, y: 480, top: 96 },
      { t: 'arana', x: 3780, y: 480, top: 60 },
      { t: 'fantasma', x: 4150, y: 390, min: 4060, max: 4300, amp: 22 },
      { t: 'sombra', x: 4250, y: 480, min: 4100, max: 4340 },
    ],
    items: [
      ...filaMonedas(180, 445, 4),
      ['colec', 420, 380, 0],
      ...arcoMonedas(880, 430, 4, 180, 60),
      ['corazon', 1130, 440],
      ['colec', 1245, 345, 1], ['moneda', 1200, 350], ['moneda', 1290, 350],
      ['diamante', 1520, 360],
      ...filaMonedas(1890, 385, 3, 35), ['colec', 2095, 320, 2], ...filaMonedas(2230, 365, 3, 35), ...filaMonedas(2580, 385, 3, 35),
      ['corazon', 2760, 440], ['estrella', 2800, 400],
      ['diamante', 3100, 310],
      ['recuerdo', 3470, 135], ['colec', 3545, 135, 3], ['diamante', 3500, 100],
      ...filaMonedas(3640, 445, 3, 40),
      ['colec', 3990, 400, 4],
      ['corazon', 4380, 440],
    ],
    banderas: [{ x: 1080, y: 480 }, { x: 2740, y: 480 }, { x: 3640, y: 480 }, { x: 4340, y: 480 }],
    portales: [
      { x: 3330, y: 480, dest: 1 },
      { x: 3600, y: 170, dest: 0 },
    ],
    // anfiteatro: entre x0 y x1; la reja de salida se abre al vencerlo
    jefe: { x0: 4440, x1: 5150, suelo: 480, jaula: { x: 5040, y: 150 } },
    reja: null,
    avisos: [
      { x: 140, txt: '🦇 La Cueva del Eco… ¡Compás debe estar aquí! Recoge los 5 cristales del eco [[gema1]]' },
      { x: 470, txt: '👻 Los fantasmas se desvanecen: mientras son transparentes no hacen daño… ni se pueden pisar.' },
      { x: 820, txt: '🔥 ¡Lava! Si caes en ella te quemas y sales disparado hacia arriba.' },
      { x: 1300, txt: '🕷 Las Arañas Violinistas bajan del techo: pasa cuando estén arriba.' },
      { x: 1600, txt: '🌑 Las Sombras saltan hacia ti. ¡Písalas!' },
      { x: 1770, txt: 'Un lago de lava: salta de isla en isla. Una de ellas se mueve…' },
      { x: 2790, txt: '🪨 El Gólem de Xilófono es duro: necesita dos golpes.' },
      { x: 3230, txt: '🌀 ¡Un portal del eco! Entra para aparecer en otro lugar… ¿qué habrá allá arriba?' },
      { x: 4230, txt: 'Se oye una risa desafinada al fondo… ¡prepárate! 🎭' },
    ],
    decor: [
      ['antorcha', 60, 480], ['estalagmita', 250, 480, 60], ['cristal', 560, 480, 30], ['estalagmita', 800, 480, 44],
      ['antorcha', 1100, 480], ['cristal', 1350, 480, 26], ['estalagmita', 1700, 480, 70], ['cristal', 2740, 480, 34],
      ['antorcha', 2790, 480], ['estalagmita', 3260, 480, 52], ['cristal', 3440, 170, 26], ['antorcha', 3680, 480],
      ['cristal', 3900, 480, 28], ['estalagmita', 4120, 480, 64], ['antorcha', 4380, 480],
      ['antorcha', 4470, 480], ['antorcha', 5120, 480], ['cristal', 5260, 480, 34],
      ['antorcha', 5480, 480], ['estalagmita', 5560, 480, 70],
    ],
  },

  // =====================================================================
  // CAPÍTULO 5 — MIRADOR ESTRELLADO (noche romántica, subida a la cima)
  // =====================================================================
  {
    id: 'mirador', tema: 'mirador', ancho: 4800,
    spawn: { x: 100, y: 480 },
    meta: { x: 4600, y: 240 },
    plataformas: [
      { x: 0, y: 480, w: 620, h: 60, t: 'suelo' },
      { x: 420, y: 405, w: 60, h: 40, t: 'bloqueL' },
      { x: 690, y: 425, w: 90, h: 18, t: 'estrella' },
      { x: 850, y: 365, w: 90, h: 18, t: 'estrella' },
      { x: 1000, y: 420, w: 500, h: 120, t: 'suelo' },
      { x: 1230, y: 170, w: 160, h: 30, t: 'nube' },
      { x: 1610, y: 380, w: 90, h: 30, t: 'nube' },
      { x: 1800, y: 380, w: 600, h: 160, t: 'suelo' },
      { x: 2010, y: 140, w: 110, h: 18, t: 'estrella' },
      { x: 2440, y: 330, w: 150, h: 18, t: 'estrella' },
      { x: 2700, y: 300, w: 600, h: 240, t: 'suelo' },
      { x: 2980, y: 200, w: 44, h: 100, t: 'ladrillo' }, // con pista detrás: saltar desde arriba no debe caer al abismo
      { x: 3700, y: 240, w: 1100, h: 300, t: 'suelo' },
      { x: 3850, y: 160, w: 90, h: 18, t: 'estrella' },
    ],
    sorpresas: [
      { x: 1420, y: 285, c: 'moneda' },
      { x: 2200, y: 245, c: 'corazon' },
    ],
    rebotes: [{ x: 1950, y: 380, t: 'hongo' }],
    cajas: [],
    tubos: [
      { x: 1150, y: 420, h: 110, t: 'tubo' },  // órgano de viento
      { x: 3380, y: 540, h: 220, w: 76, t: 'tubo' },  // pilares anchos sobre el abismo
      { x: 3530, y: 540, h: 260, w: 76, t: 'tubo' },
      { x: 2130, y: 380, h: 52, t: 'tubo_b' }, // lejos del borde: si no, el salto para pasarlo caía en el abismo
    ],
    trampas: [
      { x: 2850, y: 300, w: 56, t: 'estatica' },
      { x: 3130, y: 300, w: 56, t: 'estatica' },
      { x: 3980, y: 240, w: 60, t: 'estatica' },
    ],
    enemigos: [
      { t: 'abeja', x: 530, y: 370, min: 470, max: 600, amp: 28 },
      { t: 'vuela', x: 900, y: 285, min: 820, max: 960, amp: 22 },
      { t: 'suelo', x: 1350, y: 420, min: 1260, max: 1480 },
      { t: 'vuela', x: 1690, y: 300, min: 1620, max: 1760, amp: 28 },
      { t: 'vuela', x: 2150, y: 250, min: 2080, max: 2250, amp: 28 },
      { t: 'suelo', x: 2260, y: 380, min: 2200, max: 2360 },
      { t: 'vuela', x: 2560, y: 220, min: 2500, max: 2650, amp: 22 },
      { t: 'suelo', x: 3220, y: 300, min: 3160, max: 3290 },
      { t: 'vuela', x: 3500, y: 200, min: 3440, max: 3620, amp: 28 },
      { t: 'suelo', x: 3880, y: 240, min: 3780, max: 3960 },
      { t: 'murcielago', x: 4110, y: 240, top: 30 }, // sobre tierra firme: se lanza en picada al pasar
    ],
    items: [
      ...filaMonedas(180, 445, 4),
      ['colec', 450, 340, 0],
      ...arcoMonedas(630, 400, 5, 300, 60),
      ['corazon', 1300, 380],
      ['colec', 1310, 135, 1], ['moneda', 1255, 140], ['moneda', 1365, 140],
      ['moneda', 1175, 270], ['moneda', 1175, 230], ['moneda', 1175, 190],
      ...arcoMonedas(1520, 360, 5, 270, 60),
      ['moneda', 1950, 300], ['moneda', 1950, 250], ['moneda', 1950, 200],
      ['llave', 2065, 104],
      ['colec', 2255, 300, 2],
      ...arcoMonedas(2420, 300, 5, 270, 60),
      ['corazon', 2640, 245],
      ['estrella', 2900, 226],
      ['colec', 3002, 168, 3],
      ['moneda', 3340, 280], ['moneda', 3418, 280], ['moneda', 3568, 240], ['moneda', 3652, 215],
      ['corazon', 3760, 200],
      ['colec', 3895, 122, 4],
      ...filaMonedas(4320, 210, 5, 40),
    ],
    banderas: [{ x: 1060, y: 420 }, { x: 1860, y: 380 }, { x: 2760, y: 300 }, { x: 3760, y: 240 }],
    reja: { x: 4250, y: 240, h: 360 },
    avisos: [
      { x: 140, txt: 'Las estrellas brillantes son plataformas. ¡Sube hacia la cima! ✨' },
      { x: 1080, he: 'Un órgano de viento: toca el saxo (E) a su lado para volar hasta la nube.', ella: 'Un órgano de viento: úsalo de escalón y salta alto hasta la nube.' },
      { x: 1880, txt: '¿Ves la llave 🔑 brillando allá arriba? El hongo puede ayudarte.' },
      { x: 3330, txt: 'Tubos sobre el abismo: salta de uno a otro con cuidado.' },
      { x: 4100, txt: 'La reja de la cima… se abre con la llave 🔑' },
    ],
    decor: [
      ['bandera', 42, 480, 66], ['arbusto', 150, 480, 40], ['farol', 300, 480], ['brote', 600, 480, 26], ['ladrillos_arbusto', 1460, 420, 28],
      ['farol', 1040, 420], ['arbol', 1880, 380, 150], ['ladrillo_pasto', 2380, 380, 28], ['brote', 2780, 300, 26],
      ['farol', 3260, 300], ['arbusto', 3740, 240, 40], ['bloque_arbolito', 4180, 240, 78], ['baranda', 4300, 240],
      ['farol', 4380, 240], ['telescopio', 4480, 240], ['banca', 4700, 240], ['maceta', 4770, 240, 30],
    ],
  },
];
