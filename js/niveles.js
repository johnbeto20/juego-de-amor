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
      { x: 1180, txt: 'Golpea la caja musical desde abajo 🎁' },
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
      { t: 'suelo', x: 3650, y: 480, min: 3560, max: 3820 },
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
      { x: 1250, txt: 'Los bafles retumban: cae sobre ellos para salir disparado 🔊' },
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
  // CAPÍTULO 3 — MIRADOR ESTRELLADO (noche romántica, subida a la cima)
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
      { t: 'vuela', x: 530, y: 370, min: 470, max: 600, amp: 28 },
      { t: 'vuela', x: 900, y: 285, min: 820, max: 960, amp: 22 },
      { t: 'suelo', x: 1350, y: 420, min: 1260, max: 1480 },
      { t: 'vuela', x: 1690, y: 300, min: 1620, max: 1760, amp: 28 },
      { t: 'vuela', x: 2150, y: 250, min: 2080, max: 2250, amp: 28 },
      { t: 'suelo', x: 2260, y: 380, min: 2200, max: 2360 },
      { t: 'vuela', x: 2560, y: 220, min: 2500, max: 2650, amp: 22 },
      { t: 'suelo', x: 3220, y: 300, min: 3160, max: 3290 },
      { t: 'vuela', x: 3500, y: 200, min: 3440, max: 3620, amp: 28 },
      { t: 'suelo', x: 3880, y: 240, min: 3780, max: 3960 },
      { t: 'vuela', x: 4100, y: 150, min: 4020, max: 4180, amp: 22 },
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
