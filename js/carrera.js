'use strict';
/* =====================================================================
   CARRERA — "Gran Premio del Distrito Musical"
   Carrera de karts en pseudo-3D, como los arcades clásicos: la pista es una lista de
   tramos que se proyectan en perspectiva. Todo se dibuja en un lienzo pequeño (640×360)
   que luego se amplía sin suavizar, para darle aspecto retro (y que corra bien en el móvil).

   Controles:  ← → girar · ↓ frenar · Espacio / A saltar (con una dirección = DERRAPE) · E / B usar objeto
   El kart acelera solo. Al soltar el derrape se obtiene un turbo.
===================================================================== */

const RW = 640, RH = 360;
const HZ = RH / 2 - 16; // línea del horizonte
const KR = {
  ancho: 2000,      // semiancho de la pista (unidades de mundo)
  seg: 200,         // largo de cada tramo
  carriles: 3,
  fov: 100,
  camAltura: 1000,
  dibujar: 190,     // tramos visibles
  vueltas: 3,
  vmax: 12000,      // unidades por segundo
  linea: 14,        // tramo donde está la meta
};
KR.prof = 1 / Math.tan((KR.fov / 2) * Math.PI / 180);
KR.jugZ = KR.camAltura * KR.prof; // distancia de la cámara al kart

const rc = document.createElement('canvas'); rc.width = RW; rc.height = RH;
const rg = rc.getContext('2d');
let C = null; // estado de la carrera (null si no hay carrera en curso)

const mod = (a, n) => ((a % n) + n) % n;
const NIEBLA = [28, 14, 62];
const PAL = {
  suelo: [[40, 26, 88], [34, 21, 78]],
  rumble: [[238, 58, 84], [246, 242, 255]],
  asfalto: [[92, 86, 128], [82, 76, 116]],
  carril: [228, 224, 255],
};
const mezcla = (c, f) => `rgb(${(NIEBLA[0] + (c[0] - NIEBLA[0]) * f) | 0},${(NIEBLA[1] + (c[1] - NIEBLA[1]) * f) | 0},${(NIEBLA[2] + (c[2] - NIEBLA[2]) * f) | 0})`;

// Cómo se maneja cada kart (agarre = giro en curvas, derrape = rapidez con que carga el turbo)
const KART = {
  he:   { nombre: 'Saxo-kart',  vmax: 1.0,   acel: 1.0,  agarre: 1.0,  derrape: 1.0 },
  ella: { nombre: 'Piano-kart', vmax: 0.975, acel: 1.05, agarre: 1.14, derrape: 1.35 },
};
const PERFILES_KART = {
  he: {
    poder: 'Saxo-kart', icono: 'k_saxo',
    detalle: 'El kart dorado de John: arranca con ganas y alcanza más velocidad en las rectas.',
    estilo: 'Velocidad ●●●●● · Agarre ●●●○○ · Derrape ●●○○○',
  },
  ella: {
    poder: 'Piano-kart', icono: 'k_piano',
    detalle: 'El kart rosa de Yerly: abraza las curvas y carga el turbo del derrape más rápido.',
    estilo: 'Velocidad ●●●●○ · Agarre ●●●●● · Derrape ●●●●○',
  },
};
const ITEMS = {
  turbo: { spr: 'k_turbo', nombre: 'Turbo' }, escudo: { spr: 'k_escudo', nombre: 'Escudo' },
  estrella: { spr: 'k_estrella', nombre: 'Estrella' }, mic: { spr: 'k_mic', nombre: 'Micrófono' }, disco: { spr: 'k_disco', nombre: 'Vinilo' },
};
// peso de cada objeto según el puesto (1.º … 6.º): al ir atrás tocan mejores objetos
const PESOS_ITEM = {
  turbo: [30, 30, 30, 28, 25, 22], escudo: [30, 25, 20, 15, 12, 10], disco: [30, 25, 20, 15, 10, 8],
  mic: [3, 12, 20, 25, 30, 32], estrella: [2, 6, 10, 17, 23, 28],
};

/* ---------- fuentes de imagen (sprites del atlas o lienzos propios) ---------- */
const _src = {};
function fuente(n) {
  if (_src[n]) return _src[n];
  const f = FR[n]; if (!f) return null;
  return (_src[n] = { img: ATLAS, sx: f.x, sy: f.y, sw: f.w, sh: f.h });
}
const deLienzo = c => ({ img: c, sx: 0, sy: 0, sw: c.width, sh: c.height });

/* ---------- Edificios de la ciudad (se dibujan una vez al empezar) ---------- */
function crearEdificio(w, h, semilla) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  let s = semilla; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const tonos = [['#2c1a5c', '#170f36'], ['#36195f', '#1b0f3a'], ['#1f2162', '#120f36'], ['#3d1a56', '#1c0f33']];
  const [t1, t2] = tonos[Math.floor(r() * tonos.length)];
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, t1); gr.addColorStop(1, t2);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 0, 3, h);
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(w - 5, 0, 5, h);
  const neon = ['#ff5fa8', '#5fe4ff', '#ffd36e', '#b88bff'][Math.floor(r() * 4)];
  g.fillStyle = neon; g.fillRect(0, 0, w, 3); g.globalAlpha = 0.45; g.fillRect(0, 3, w, 3); g.globalAlpha = 1;
  const cw = 9, ch = 12;
  for (let y = 16; y < h - 12; y += ch + 6) for (let x = 7; x < w - cw - 4; x += cw + 4) {
    const v = r();
    if (v < 0.5) { g.fillStyle = v < 0.2 ? '#ffd36e' : v < 0.34 ? '#ff8fc4' : v < 0.44 ? '#7fe9ff' : '#c9a3ff'; g.globalAlpha = 0.9; }
    else { g.fillStyle = '#0c0820'; g.globalAlpha = 0.75; }
    g.fillRect(x, y, cw, ch);
  }
  g.globalAlpha = 1;
  const rot = Math.floor(h * (0.55 + r() * 0.3)); // franja de neón a media altura
  g.fillStyle = neon; g.globalAlpha = 0.8; g.fillRect(0, rot, w, 2); g.globalAlpha = 1;
  return deLienzo(c);
}
let _edif = null;
const edificios = () => _edif || (_edif = [[90, 210, 3], [110, 270, 17], [80, 320, 29], [120, 230, 41], [100, 350, 53], [130, 290, 67], [95, 250, 79]].map(a => crearEdificio(a[0], a[1], a[2])));

/* ---------- Fondo: cielo, sol de neón y dos capas de horizonte ---------- */
function crearSkyline(alto, base, ventana, semilla) {
  const w = RW * 2, c = document.createElement('canvas'); c.width = w; c.height = alto;
  const g = c.getContext('2d');
  let s = semilla; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let x = 0; x < w;) {
    const bw = 18 + Math.floor(r() * 30), bh = Math.floor(alto * (0.3 + r() * 0.7));
    g.fillStyle = base; g.fillRect(x, alto - bh, bw, bh);
    g.fillStyle = ventana;
    for (let y = alto - bh + 5; y < alto - 4; y += 7) for (let xx = x + 3; xx < x + bw - 3; xx += 6) if (r() < 0.3) g.fillRect(xx, y, 2, 3);
    if (r() < 0.25) { g.fillStyle = ['#ff5fa8', '#5fe4ff', '#ffd36e'][Math.floor(r() * 3)]; g.fillRect(x, alto - bh, bw, 1); }
    x += bw + Math.floor(r() * 4);
  }
  return c;
}
let _fondo = null;
function fondoCarrera() {
  if (_fondo) return _fondo;
  const cielo = document.createElement('canvas'); cielo.width = RW; cielo.height = HZ + 30;
  const g = cielo.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, cielo.height);
  gr.addColorStop(0, '#0a0524'); gr.addColorStop(0.55, '#3a1a6e'); gr.addColorStop(0.85, '#a8387e'); gr.addColorStop(1, '#ff8a6e');
  g.fillStyle = gr; g.fillRect(0, 0, RW, cielo.height);
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,235,${0.25 + r() * 0.6})`; g.fillRect(r() * RW, r() * 100, r() < 0.15 ? 2 : 1, r() < 0.15 ? 2 : 1); }
  // sol de neón con rendijas
  const cx = RW * 0.68, cy = 152, rad = 58;
  const sg = g.createLinearGradient(0, cy - rad, 0, cy + rad); sg.addColorStop(0, '#ffe36e'); sg.addColorStop(0.55, '#ff7fb0'); sg.addColorStop(1, '#b04bd8');
  g.fillStyle = sg; g.beginPath(); g.arc(cx, cy, rad, 0, 7); g.fill();
  g.fillStyle = '#7a2a86';
  for (let i = 0; i < 6; i++) g.fillRect(cx - rad, cy + 4 + i * 9, rad * 2, 1 + i * 0.9);
  _fondo = { cielo, lejos: crearSkyline(86, '#2c1658', '#ffd68a', 11), cerca: crearSkyline(120, '#22104a', '#ff9ccc', 23) };
  return _fondo;
}

/* ---------- Kart de colores distintos para los rivales (cambia el tono del dorado / rosa) ---------- */
const _tintes = {};
function tintar(nombre, t) {
  const clave = nombre + '|' + t.delta + '|' + t.rango[0];
  if (_tintes[clave]) return _tintes[clave];
  const f = FR[nombre]; if (!f) return null;
  const c = document.createElement('canvas'); c.width = f.w; c.height = f.h;
  const g = c.getContext('2d'); g.drawImage(ATLAS, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
  const im = g.getImageData(0, 0, f.w, f.h), d = im.data;
  const [h0, h1] = t.rango, sMin = t.sMin, giro = t.delta;
  // giro de tono en HSV sin crear objetos por píxel: la saturación y el brillo no cambian,
  // así que el croma (máx − mín) y el mínimo de cada píxel se conservan
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue;
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    const mx = r > gg ? (r > b ? r : b) : (gg > b ? gg : b), mn = r < gg ? (r < b ? r : b) : (gg < b ? gg : b), cr = mx - mn;
    if (!cr || mx <= 76.5 || cr < sMin * mx) continue; // gris, oscuro o poco saturado
    let h = mx === r ? ((gg - b) / cr) % 6 : mx === gg ? (b - r) / cr + 2 : (r - gg) / cr + 4;
    h *= 60; if (h < 0) h += 360;
    if (h < h0 || h > h1) continue;
    h = mod(h + giro, 360);
    const x = cr * (1 - Math.abs(((h / 60) % 2) - 1));
    let R, V, A;
    if (h < 60) { R = cr; V = x; A = 0; } else if (h < 120) { R = x; V = cr; A = 0; } else if (h < 180) { R = 0; V = cr; A = x; }
    else if (h < 240) { R = 0; V = x; A = cr; } else if (h < 300) { R = x; V = 0; A = cr; } else { R = cr; V = 0; A = x; }
    d[i] = R + mn; d[i + 1] = V + mn; d[i + 2] = A + mn;
  }
  g.putImageData(im, 0, 0);
  return (_tintes[clave] = deLienzo(c));
}
// la secuencia de un giro completo: espalda → de lado → de frente → de lado → espalda
const GIRO_KART = [['atras'], ['atras3'], ['perfil1'], ['perfil4'], ['frente'], ['3q'], ['lado'], ['atras3', true], ['atras']];
/* Los colores de los rivales se preparan durante la cuenta atrás, unos pocos por fotograma.
   Antes se calculaban la primera vez que un rival giraba o trompeaba, y ese fotograma se trababa. */
let _colaTintes = [];
function prepararTintes(corredores) {
  const vistas = [...new Set(GIRO_KART.map(v => v[0]))];
  _colaTintes = [];
  for (const v of vistas) for (const r of corredores) if (r.tinte) _colaTintes.push(['k_' + r.pj + '_' + v, r.tinte]);
}
function avanzarTintes() {
  const t0 = performance.now();
  while (_colaTintes.length && performance.now() - t0 < 4) { const [n, t] = _colaTintes.shift(); tintar(n, t); }
}
function kartFuente(pj, vista, tinte) {
  const n = 'k_' + pj + '_' + vista;
  return tinte ? (tintar(n, tinte) || fuente(n)) : fuente(n);
}

/* =====================================================================
   PISTA
===================================================================== */
// [entra, mantiene, sale, curva (+ = derecha), altura en tramos]
const TRAMOS = [
  [10, 20, 10, 0, 0],    // 0 salida
  [25, 40, 25, 3, 0],    // 1 curva a la derecha
  [20, 30, 20, 0, 20],   // 2 subida
  [20, 30, 20, 0, -20],  // 3 bajada
  [15, 30, 15, -2, 0],   // 4 curva suave a la izquierda
  [20, 40, 20, 4, 0],    // 5 curva a la derecha
  [40, 60, 40, 0, 0],    // 6 recta larga (turbo)
  [25, 45, 25, 6, 0],    // 7 horquilla: pide derrape
  [15, 20, 15, -3, 10],  // 8 ese
  [15, 20, 15, 3, -10],  // 9
  [30, 50, 30, 0, 30],   // 10 subida larga
  [20, 40, 20, -4, 0],   // 11 izquierda en lo alto
  [30, 50, 30, 0, -30],  // 12 bajada larga
  [20, 60, 20, 5, 0],    // 13 curva cerrada a la derecha
  [30, 40, 30, 0, 0],    // 14 recta
  [20, 40, 20, 4, 0],    // 15
  [20, 30, 20, -3, 0],   // 16
  [15, 25, 15, 5, 0],    // 17 chicane
  [15, 25, 15, -5, 0],   // 18
  [20, 60, 20, 4, 0],    // 19
  [20, 40, 20, -5, 0],   // 20 izquierda fuerte: derrape a la izquierda
  [25, 40, 25, 0, 25],   // 21 subida
  [15, 25, 15, 4, 0],    // 22 derecha en lo alto
  [15, 25, 15, -4, 0],   // 23
  [25, 40, 25, 0, -25],  // 24 bajada
  [20, 40, 20, -6, 0],   // 25 horquilla a la izquierda
  [30, 40, 30, 0, 0],    // 26 recta
  [20, 60, 20, 3, 0],    // 27 curva larga
  [30, 60, 30, 0, 0],    // 28 recta final
];
// [tramo, tramos desde el inicio, tipo, posición lateral]
const OBJETOS = [
  [1, 20, 'nota', 0.55], [1, 26, 'nota', 0.55], [1, 32, 'nota', 0.55], [1, 38, 'nota', 0.55], [1, 62, 'cono', -0.55],
  [2, 35, 'caja', -0.5], [2, 35, 'caja', 0], [2, 35, 'caja', 0.5],
  [3, 30, 'cono', 0.2], [3, 40, 'nota', -0.5], [3, 46, 'nota', -0.5], [3, 52, 'nota', -0.5],
  [4, 30, 'derrame', -0.2], [4, 14, 'nota', 0.4], [4, 20, 'nota', 0.4],
  [5, 20, 'nota', -0.5], [5, 26, 'nota', -0.5], [5, 32, 'nota', -0.5],
  [6, 62, 'caja', -0.5], [6, 62, 'caja', 0], [6, 62, 'caja', 0.5], [6, 85, 'cono', -0.55], [6, 112, 'nota', 0.3], [6, 118, 'nota', 0.3], [6, 124, 'nota', 0.3],
  [7, 28, 'nota', 0.75], [7, 36, 'nota', 0.8], [7, 44, 'nota', 0.8], [7, 52, 'nota', 0.75],
  [8, 10, 'nota', -0.5], [8, 40, 'derrame', 0.3],
  [9, 25, 'cono', 0], [9, 12, 'nota', 0.4], [9, 18, 'nota', 0.4],
  [10, 30, 'caja', -0.5], [10, 30, 'caja', 0], [10, 30, 'caja', 0.5], [10, 90, 'nota', 0.5], [10, 96, 'nota', 0.5],
  [11, 40, 'derrame', 0.3],
  [12, 30, 'nota', 0], [12, 38, 'nota', 0], [12, 46, 'nota', 0], [12, 54, 'nota', 0], [12, 62, 'nota', 0],
  [13, 12, 'nota', 0.6], [13, 18, 'nota', 0.6],
  [14, 20, 'caja', -0.5], [14, 20, 'caja', 0], [14, 20, 'caja', 0.5], [14, 80, 'tambor', -0.6],
  [15, 15, 'nota', -0.5], [15, 22, 'nota', -0.5], [15, 29, 'nota', -0.5],
  [16, 55, 'bafles', 0.6],
  [17, 10, 'nota', 0.4], [18, 10, 'nota', -0.4], [17, 40, 'nota', 0.5], [18, 40, 'nota', -0.5],
  [19, 25, 'cono', -0.3], [19, 70, 'nota', 0.4], [19, 76, 'nota', 0.4],
  [20, 15, 'nota', -0.6], [20, 22, 'nota', -0.65], [20, 29, 'nota', -0.65], [20, 36, 'nota', -0.6],
  [21, 40, 'caja', -0.5], [21, 40, 'caja', 0], [21, 40, 'caja', 0.5], [21, 70, 'cono', 0.5],
  [22, 22, 'derrame', 0], [22, 12, 'nota', 0.5], [22, 18, 'nota', 0.5],
  [23, 20, 'cono', 0.3],
  [24, 25, 'nota', 0.3], [24, 32, 'nota', 0.3], [24, 39, 'nota', 0.3], [24, 46, 'nota', 0.3], [24, 70, 'valla', -0.35],
  [25, 20, 'nota', -0.7], [25, 28, 'nota', -0.75], [25, 36, 'nota', -0.75], [25, 44, 'nota', -0.7],
  [26, 25, 'caja', -0.5], [26, 25, 'caja', 0], [26, 25, 'caja', 0.5], [26, 70, 'tambor', 0.5],
  [27, 30, 'nota', 0], [27, 38, 'nota', 0], [27, 46, 'nota', 0], [27, 70, 'cono', -0.5],
  [28, 40, 'caja', -0.5], [28, 40, 'caja', 0], [28, 40, 'caja', 0.5], [28, 75, 'nota', 0], [28, 82, 'nota', 0], [28, 89, 'nota', 0], [28, 96, 'nota', 0],
];
// plataformas de turbo: [tramo, tramos desde el inicio, posición]
const PADS = [[6, 22, 0], [10, 70, -0.5], [14, 60, 0.5], [3, 35, 0], [12, 20, 0.4], [28, 14, 0], [21, 60, 0], [24, 50, -0.4], [26, 55, 0.3]];
// monstruos que estorban: [tramo, tramos desde el inicio, tipo, posición]
// (las curvas más cerradas —tramos 5, 7, 8, 13, 20 y 25— quedan libres de obstáculos)
const MONSTRUOS = [[6, 40, 'fantasma', 0], [11, 62, 'vinilo', 0], [12, 80, 'bafle', -0.35], [15, 60, 'metro', 0], [16, 38, 'fantasma', 0], [19, 48, 'vinilo', 0], [2, 55, 'fantasma', 0.4]];

const OBJ = {
  cono:    { spr: 'k_cono', ww: 340, rx: 0.075, bajo: true },
  valla:   { spr: 'k_valla', ww: 900, rx: 0.2, bajo: true, giro: true },
  bafles:  { spr: 'k_bafles', ww: 760, rx: 0.17 },
  tambor:  { spr: 'k_tambor', ww: 620, rx: 0.14 },
  derrame: { spr: 'k_derrame', ww: 520, rx: 0.12, bajo: true, giro: true },
  nota:    { spr: 'k_nota_r', ww: 250, rx: 0.1, nota: true, lift: 70 },
  caja:    { spr: 'k_caja1', ww: 430, rx: 0.14, caja: true, lift: 190 },
};
const MON = {
  tambor:   { spr: 'k_m_tambor', ww: 640, rx: 0.14 },
  fantasma: { spr: 'k_m_fantasma', ww: 560, rx: 0.12, lift: 90 },
  metro:    { spr: 'k_m_metro', ww: 560, rx: 0.12 },
  vinilo:   { spr: 'k_m_vinilo', ww: 560, rx: 0.12 },
  bafle:    { spr: 'k_m_bafle', ww: 660, rx: 0.15 },
};

const easeIn = (a, b, p) => a + (b - a) * p * p;
const easeInOut = (a, b, p) => a + (b - a) * ((-Math.cos(p * Math.PI) / 2) + 0.5);

function crearPista() {
  const segs = [], inicios = [];
  let yUlt = 0;
  const sg = (curva, y) => {
    const n = segs.length;
    segs.push({ i: n, p1: { y: yUlt, z: n * KR.seg }, p2: { y, z: (n + 1) * KR.seg }, curva, decor: [], obj: [], dyn: [], c: Math.floor(n / 3) % 2, fog: 1, clip: 0, looped: false, pad: null, meta: false });
    yUlt = y;
  };
  for (const [e, h, l, c, yy] of TRAMOS) {
    inicios.push(segs.length);
    const y0 = yUlt, y1 = y0 + yy * KR.seg, tot = e + h + l;
    let k = 0;
    for (let i = 0; i < e; i++, k++) sg(easeIn(0, c, i / e), easeInOut(y0, y1, (k + 1) / tot));
    for (let i = 0; i < h; i++, k++) sg(c, easeInOut(y0, y1, (k + 1) / tot));
    for (let i = 0; i < l; i++, k++) sg(easeInOut(c, 0, i / l), easeInOut(y0, y1, (k + 1) / tot));
  }
  const N = segs.length, L = N * KR.seg;

  // mapa: se integra la curvatura para dibujar el circuito (se cierra repartiendo el error)
  let S = 0; for (const s of segs) S += s.curva;
  const kk = S > 50 ? (2 * Math.PI) / S : 0.01;
  let ang = 0, px = 0, py = 0; const pts = [];
  for (let i = 0; i < N; i++) {
    ang += segs[i].curva * kk; px += Math.sin(ang); py -= Math.cos(ang);
    if (i % 6 === 0) pts.push({ x: px, y: py, f: i / N });
  }
  const ex = px, ey = py;
  for (const p of pts) { p.x -= ex * p.f; p.y -= ey * p.f; }
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  const esc = 1 / Math.max(x1 - x0, y1 - y0);
  const mapa = pts.map(p => ({ x: (p.x - x0) * esc, y: (p.y - y0) * esc, f: p.f })); mapa.ancho = (x1 - x0) * esc; mapa.alto = (y1 - y0) * esc;

  // decoración a los lados (con semilla fija: la ciudad es siempre la misma)
  let rs = 11; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  const ED = edificios();
  const lados = [['k_arbusto', 800], ['k_macetero', 520], ['k_banco', 680], ['k_cartel_eq', 860], ['k_cartel_notas', 680], ['k_muro', 760]];
  for (let i = 0; i < N; i++) {
    const s = segs[i];
    if (i % 5 === 0) s.decor.push({ n: 'k_baranda', o: -1.26, ww: 1000 }, { n: 'k_baranda', o: 1.26, ww: 1000 });
    if (i % 8 === 2) s.decor.push({ n: 'k_farolas', o: ((i / 8) | 0) % 2 ? 1.5 : -1.5, ww: 780 });
    if (i % 6 === 0) s.decor.push({ src: ED[Math.floor(rnd() * ED.length)], o: -(1.9 + rnd() * 1.1), ww: 2300 + rnd() * 1300 }, { src: ED[Math.floor(rnd() * ED.length)], o: 1.9 + rnd() * 1.1, ww: 2300 + rnd() * 1300 });
    if (i % 6 === 3) s.decor.push({ src: ED[Math.floor(rnd() * ED.length)], o: -(3.4 + rnd() * 1.6), ww: 2600 + rnd() * 1200 }, { src: ED[Math.floor(rnd() * ED.length)], o: 3.4 + rnd() * 1.6, ww: 2600 + rnd() * 1200 });
    if (i % 17 === 9) { const [n, ww] = lados[Math.floor(rnd() * lados.length)]; s.decor.push({ n, o: (rnd() < 0.5 ? -1 : 1) * (1.5 + rnd() * 0.25), ww }); }
  }
  const meta = segs[KR.linea]; meta.meta = true;
  meta.decor.push({ n: 'k_meta_arco', o: 0, centro: true, ww: 4700 });

  // objetos de juego
  const poner = (tramo, off, tipo, x) => {
    const i = inicios[tramo] + off, s = segs[i % N], d = OBJ[tipo];
    s.obj.push({ t: tipo, x, z: (i + 0.5) * KR.seg, spr: d.spr, ww: d.ww, rx: d.rx, lift: d.lift || 0, bajo: !!d.bajo, giro: !!d.giro, nota: !!d.nota, caja: !!d.caja, activo: true, reapT: 0, fase: rnd() * 6, k: s.obj.length });
  };
  for (const [t, o, tipo, x] of OBJETOS) poner(t, o, tipo, x);
  for (const [t, o, x] of PADS) { const s = segs[inicios[t] + o]; for (let k = 0; k < 3; k++) segs[(s.i + k) % N].pad = x; }
  const animados = [];
  for (const [t, o, tipo, x] of MONSTRUOS) {
    const i = inicios[t] + o, s = segs[i % N], d = MON[tipo];
    const m = { t: tipo, x0: x, x, z: (i + 0.5) * KR.seg, spr: d.spr, ww: d.ww, rx: d.rx, lift: d.lift || 0, monstruo: true, activo: true, reapT: 0, fase: rnd() * 6, esc: 1 };
    s.obj.push(m); animados.push(m);
  }
  return { segs, N, L, inicios, mapa, animados };
}

/* =====================================================================
   COMIENZO DE LA CARRERA
===================================================================== */
const RIVALES = [
  { id: 'do', nombre: 'Do', pj: 'he', tinte: { rango: [34, 66], delta: 165, sMin: 0.5 }, hab: 1.045 },
  { id: 'pareja', nombre: null, pj: null, tinte: null, hab: 1.025 },
  { id: 're', nombre: 'Re', pj: 'ella', tinte: { rango: [300, 350], delta: -100, sMin: 0.35 }, hab: 1.0 },
  { id: 'mi', nombre: 'Mi', pj: 'he', tinte: { rango: [34, 66], delta: -42, sMin: 0.5 }, hab: 0.98 },
  { id: 'fa', nombre: 'Fa', pj: 'ella', tinte: { rango: [300, 350], delta: 150, sMin: 0.35 }, hab: 0.96 },
];
function nuevoCorredor(o) {
  return Object.assign({
    dist: 0, x: 0, xObj: 0, vel: 0, steer: 0, giroT: 0, choqueT: 0, turboT: 0, estrellaT: 0, escudo: false, invT: 0,
    fin: false, tFin: 0, pos: 1, hopY: 0, hopV: 0, derrape: 0, derrapeT: 0, derrapeNivel: 0, hopPrev: false,
    notas: 0, item: null, ruletaT: 0, tVuelta: [], vuelta: 1, ultimaVuelta: 0, turboCd: azar(8000, 18000), carril: 0, spin: 0,
  }, o);
}

let _pista = null;
function iniciarCarrera() {
  ocultarPantallas();
  G.modo = 'carrera'; G.estado = 'carrera';
  const pj = G.personaje, otro = otroDe(pj);
  const pista = _pista || (_pista = crearPista());
  // la pista conserva sus objetos recogidos entre carreras: se reactivan
  for (const s of pista.segs) for (const o of s.obj) { o.activo = true; o.reapT = 0; }
  fondoCarrera(); edificios();
  const grid = [[-0.42, 0], [0.42, 0], [-0.42, 1], [0.42, 1], [-0.42, 2], [0.42, 2]]; // [columna, fila]
  const slots = [0, 1, 2, 4, 5]; // el puesto 3 (4.º) es del jugador
  const corredores = [];
  const yo = nuevoCorredor({ id: 'yo', nombre: NOMBRES[pj], pj, esYo: true, x: grid[3][0], dist: -(900 + grid[3][1] * 620) });
  corredores.push(yo);
  RIVALES.forEach((r, i) => {
    const g = grid[slots[i]], pjr = r.pj || otro;
    corredores.push(nuevoCorredor({ id: r.id, nombre: r.nombre || NOMBRES[otro], pj: pjr, tinte: r.tinte, hab: r.hab, x: g[0], xObj: g[0], carril: azar(-0.4, 0.4), dist: -(900 + g[1] * 620), esPareja: r.id === 'pareja' }));
  });
  C = {
    pista, L: pista.L, pj, otro, perfil: KART[pj], corredores, yo,
    fase: 'cuenta', t: 0, reloj: 0, frame: 0, pos: 0, bgX: 0, shake: 0, flash: 0, flashCol: '255,60,80',
    part: [], proyectiles: [], discos: [], aviso: null, avisoT: 0, tituloT: 0, resultados: false, mejorTiempo: null,
    pasoRuleta: 0, ultimaCuenta: -1, vientoT: 0,
  };
  C.mejorTiempo = leerMejor();
  C.pos = mod(KR.linea * KR.seg + yo.dist - KR.jugZ, C.L);
  prepararTintes(corredores);
  AudioSys.musicaTema('carrera');
  AudioSys.motorKart(true);
  refrescarTactil();
  limpiarPulsos();
}
function leerMejor() { try { return +(localStorage.getItem('juntos_carrera_mejor') || 0) || null; } catch (e) { return null; } }
function guardarMejor(ms) { try { localStorage.setItem('juntos_carrera_mejor', ms); } catch (e) { /* sin almacenamiento */ } }

function salirDeCarrera() {
  AudioSys.motorKart(false);
  if (C) { C.part = []; }
  G.modo = null;
}

/* =====================================================================
   LÓGICA
===================================================================== */
const zDe = d => mod(KR.linea * KR.seg + d, C.L);
const segEn = z => C.pista.segs[Math.floor(mod(z, C.L) / KR.seg) % C.pista.N];
const delta = d => mod(d + C.L / 2, C.L) - C.L / 2; // distancia con signo en una pista circular

function avisar(txt, ms) { C.aviso = txt; C.avisoT = ms || 1800; }
function chispa(x, y, col, n, o) {
  o = o || {};
  for (let i = 0; i < n; i++) C.part.push({ x, y, vx: (o.vx || 0) + (Math.random() - 0.5) * (o.disp || 3), vy: (o.vy || 0) - Math.random() * (o.subir || 2), g: o.g === undefined ? 0.12 : o.g, vida: 1, dec: o.dec || 0.04, col, tam: o.tam || 2, spr: o.spr, h: o.h });
}

function actualizarCarrera() {
  const c = C; if (!c) return;
  c.frame++;
  if (_colaTintes.length) avanzarTintes();
  if (c.avisoT > 0) c.avisoT -= PASO;
  if (c.flash > 0) c.flash -= PASO;
  if (c.shake > 0) c.shake -= PASO;
  if (c.tituloT > 0) c.tituloT -= PASO;
  c.t += PASO;
  if (c.fase === 'cuenta') {
    const n = c.t < 800 ? -1 : c.t < 1800 ? 3 : c.t < 2800 ? 2 : c.t < 3800 ? 1 : 0;
    if (n !== c.ultimaCuenta) { c.ultimaCuenta = n; if (n >= 0) AudioSys.sfxCuenta(n === 0); }
    if (c.t >= 3800) { c.fase = 'carrera'; c.reloj = 0; avisar('¡A correr!', 1100); }
  } else c.reloj += PASO;

  // objetos recogidos que vuelven a aparecer
  for (const s of c.pista.segs) if (s.obj.length) for (const o of s.obj) if (!o.activo && o.reapT && c.reloj >= o.reapT) { o.activo = true; o.reapT = 0; }
  // monstruos que se mueven
  const tm = c.reloj;
  for (const m of c.pista.animados) {
    if (m.t === 'fantasma') { m.x = clamp(m.x0 + 0.8 * Math.sin(tm / 760 + m.fase), -0.95, 0.95); m.lift = 80 + 28 * Math.sin(tm / 430 + m.fase); }
    else if (m.t === 'metro') m.x = 0.72 * Math.sin(tm / 640 + m.fase);
    else if (m.t === 'vinilo') m.x = 1.0 * Math.sin(tm / 1050 + m.fase);
    else m.esc = 1 + 0.05 * Math.sin(tm / 260 + m.fase);
  }

  actualizarYo();
  for (const r of c.corredores) if (!r.esYo) actualizarIA(r);
  actualizarProyectiles();
  choquesEntreKarts();
  // posiciones
  const orden = c.corredores.slice().sort((a, b) => (b.fin - a.fin) || (a.fin && b.fin ? a.tFin - b.tFin : b.dist - a.dist));
  orden.forEach((r, i) => { r.pos = i + 1; });
  // partículas
  for (const p of c.part) { p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vida -= p.dec; }
  c.part = c.part.filter(p => p.vida > 0);
  if (c.part.length > 260) c.part.splice(0, c.part.length - 260);

  // cámara
  c.pos = mod(zDe(c.yo.dist) - KR.jugZ, c.L);
  const seg = segEn(zDe(c.yo.dist));
  c.bgX = mod(c.bgX + seg.curva * (c.yo.vel / KR.vmax) * 1.6, RW * 2);

  // fin de la carrera: se muestran los resultados poco después de cruzar la meta
  if (c.yo.fin && c.fase !== 'resultados') {
    c.finT = (c.finT || 0) + PASO;
    if (c.finT > 3600) terminarCarrera();
  }
  if (c.frame % 3 === 0) AudioSys.motorKartVel(clamp(c.yo.vel / (KR.vmax * 1.3), 0, 1), c.yo.turboT > 0 ? 1 : 0);
}

function actualizarYo() {
  const c = C, r = c.yo, dt = 1 / 60, P = c.perfil;
  for (const k of ['giroT', 'choqueT', 'turboT', 'estrellaT', 'invT']) if (r[k] > 0) r[k] = Math.max(0, r[k] - PASO);
  const corriendo = c.fase === 'carrera' && !r.fin;
  const libre = corriendo && r.giroT <= 0;
  let giro = 0, freno = false, hopKey = false;
  if (libre) { giro = (tecla('izq') ? 1 : 0) * -1 + (tecla('der') ? 1 : 0); freno = tecla('abajo'); hopKey = !!teclas.Space; }
  if (r.fin) { // al cruzar la meta el kart sigue solo, despacio y por el centro
    r.xObj = 0; giro = clamp((r.xObj - r.x) * 3, -0.6, 0.6);
  }
  if (tomar('poder') && corriendo) usarItem(r);

  // salto y derrape
  const pulsoHop = hopKey && !r.hopPrev; r.hopPrev = hopKey;
  if (pulsoHop && r.hopY <= 0 && libre) {
    r.hopV = 5.4; r.hopY = 0.1; AudioSys.sfxHop();
    if (giro !== 0 && r.vel > KR.vmax * 0.35) { r.derrape = giro; r.derrapeT = 0; r.derrapeNivel = 0; }
  }
  if (r.derrape && (!hopKey || r.vel < KR.vmax * 0.25 || !libre)) { // al soltar, el derrape se convierte en turbo
    const n = r.derrapeNivel;
    if (n > 0) { r.turboT = Math.max(r.turboT, [0, 750, 1300, 2000][n]); AudioSys.sfxTurboKart(); c.shake = 220; chispa(RW / 2, RH - 70, '#9fe8ff', 14, { disp: 6, subir: 3 }); }
    r.derrape = 0; r.derrapeT = 0; r.derrapeNivel = 0;
  }
  if (r.hopY > 0 || r.hopV > 0) {
    r.hopY += r.hopV; r.hopV -= 0.62;
    if (r.hopY <= 0) { r.hopY = 0; r.hopV = 0; chispa(RW / 2, RH - 66, '#d8d0ff', 6, { disp: 4, subir: 1 }); }
  }
  if (r.derrape) {
    r.derrapeT += PASO * (Math.abs(giro + r.derrape) > 1.5 ? 1.0 : 0.8) * P.derrape;
    const n = r.derrapeT > 2300 ? 3 : r.derrapeT > 1450 ? 2 : r.derrapeT > 650 ? 1 : 0;
    if (n > r.derrapeNivel) { r.derrapeNivel = n; AudioSys.sfxChispa(n); }
  }

  // dirección
  let g = giro;
  if (r.derrape) g = r.derrape * (0.9 + 0.5 * giro * r.derrape);
  r.steer += (g - r.steer) * 0.2;
  const sp = r.vel / KR.vmax, z = zDe(r.dist), seg = segEn(z);
  if (r.giroT <= 0) r.x += dt * 2 * sp * r.steer * P.agarre;
  r.x -= dt * 2 * sp * sp * seg.curva * (r.derrape ? 0.13 : 0.3) * (r.estrellaT > 0 ? 0.6 : 1);
  if (Math.abs(r.x) > 1.34) { // la barandilla: roza, frena y echa chispas
    r.x = Math.sign(r.x) * 1.34; r.vel *= 0.982;
    if (c.fase === 'carrera' && c.frame % 5 === 0) { chispa(RW / 2 + Math.sign(r.x) * 40, RH - 70, '#ffd36e', 3, { disp: 3, subir: 2, vx: -Math.sign(r.x) * 1.5 }); if (c.frame % 15 === 0) AudioSys.sfxGolpeDuro(); }
  }

  // velocidad
  let tope = KR.vmax * P.vmax * (1 + r.notas * 0.007);
  if (r.turboT > 0) tope *= 1.42;
  if (r.estrellaT > 0) tope *= 1.16;
  if (r.derrape) tope *= 0.96;
  const fuera = Math.abs(r.x) > 1.18 && r.estrellaT <= 0 && r.hopY <= 0;
  if (fuera) tope = Math.min(tope, KR.vmax * 0.34);
  if (c.fase !== 'carrera') r.vel = 0;
  else if (r.fin) r.vel += (KR.vmax * 0.55 - r.vel) * 0.02;
  else if (r.giroT > 0) r.vel = Math.max(KR.vmax * 0.12, r.vel - KR.vmax * 0.9 * dt);
  else if (freno) r.vel = Math.max(0, r.vel - KR.vmax * 1.15 * dt);
  else if (fuera && r.vel > tope) r.vel = Math.max(tope, r.vel - KR.vmax * 0.9 * dt);
  else if (r.vel < tope) r.vel = Math.min(tope, r.vel + KR.vmax * (r.turboT > 0 ? 1.3 : 0.36) * dt * P.acel);
  else r.vel = Math.max(tope, r.vel - KR.vmax * 0.4 * dt);

  // avance y recogida de objetos entre la posición anterior y la nueva
  const z0 = z;
  r.dist += r.vel * dt;
  const z1 = zDe(r.dist);
  recorrerObjetos(r, z0, z1);
  const sNuevo = segEn(z1);
  if (sNuevo.pad !== null && Math.abs(r.x - sNuevo.pad) < 0.5 && r.hopY <= 6 && r.turboT < 500) { r.turboT = 1250; AudioSys.sfxTurboKart(); c.shake = 200; avisar('¡Turbo!', 700); }

  // vueltas
  const vNueva = Math.floor(r.dist / c.L) + 1;
  if (vNueva > r.vuelta && !r.fin) {
    r.tVuelta.push(c.reloj - r.ultimaVuelta); r.ultimaVuelta = c.reloj; r.vuelta = vNueva;
    if (r.vuelta > KR.vueltas) { terminarYo(); }
    else { AudioSys.sfxVuelta(r.vuelta === KR.vueltas); avisar(r.vuelta === KR.vueltas ? '¡Última vuelta!' : `Vuelta ${r.vuelta} de ${KR.vueltas}`, 2000); }
  }

  // ruleta del objeto
  if (r.ruletaT > 0) {
    r.ruletaT -= PASO; if (c.frame % 4 === 0) AudioSys.sfxRuleta();
    if (r.ruletaT <= 0) { r.item = elegirItem(r.pos); AudioSys.sfxCajaItem(); }
  }

  // chispas del derrape / humo del turbo
  const px = RW / 2, py = RH - 66 - r.hopY;
  if (r.derrape) {
    const col = ['#ffffff', '#6fd8ff', '#ffb04a', '#ff6fd0'][r.derrapeNivel];
    for (const lado of [-1, 1]) chispa(px - r.derrape * 24 + lado * 18 + r.derrape * -12, py, col, 1, { vx: -r.derrape * 1.6, disp: 2.2, subir: 2.6, dec: 0.07 });
    if (c.frame % 8 === 0) AudioSys.ruido(0.1, 0.035, 3000, 'bandpass');
  }
  if (r.turboT > 0 && c.frame % 2 === 0) chispa(px + azar(-16, 16), py + 4, '#ffb04a', 1, { disp: 2, subir: -1.5, vy: 1.5, g: 0, dec: 0.08, tam: 3 });
  if (r.estrellaT > 0 && c.frame % 3 === 0) chispa(px + azar(-40, 40), py - azar(0, 70), ['#ffe36e', '#ff7fb0', '#7fe9ff'][c.frame % 3], 1, { disp: 1, subir: 1, g: 0, dec: 0.06, tam: 3 });
}

function terminarYo() {
  const c = C, r = c.yo;
  r.fin = true; r.tFin = c.reloj; r.vuelta = KR.vueltas;
  AudioSys.sfxMeta(); AudioSys.atenuar(0.35);
  const pos = c.corredores.filter(k => k.fin).length;
  avisar(pos === 1 ? '¡META! ¡Primer lugar!' : '¡META!', 3600);
  c.shake = 300;
}

/* ---------- Objetos de la pista ---------- */
function recorrerObjetos(r, z0, z1) {
  const c = C, S = c.pista.segs, N = c.pista.N;
  const i0 = Math.floor(z0 / KR.seg), pasos = Math.ceil(mod(z1 - z0, c.L) / KR.seg) + 2;
  for (let k = -1; k <= pasos; k++) {
    for (const o of S[mod(i0 + k, N)].obj) {
      if (!o.activo) continue;
      const dP = delta(o.z - z0), dN = delta(o.z - z1);
      if (!(dP > -90 && dN < 90)) continue;
      if (Math.abs(o.x - r.x) > 0.11 + o.rx * 0.9) continue;
      tocarObjeto(r, o);
    }
  }
}
function tocarObjeto(r, o) {
  const c = C;
  if (o.nota) {
    if (r.esYo) { o.activo = false; o.reapT = c.reloj + 22000; if (r.notas < 10) r.notas++; AudioSys.sfxMoneda(); chispa(RW / 2, RH - 120, '#ffe36e', 3, { disp: 4, subir: 3 }); }
    return;
  }
  if (o.caja) {
    o.activo = false; o.reapT = c.reloj + 7000;
    if (r.esYo) {
      AudioSys.sfxCajaItem(); chispa(RW / 2, RH - 130, '#ff9ff0', 8, { disp: 6, subir: 3 });
      if (!r.item && r.ruletaT <= 0) r.ruletaT = 1150;
    }
    return;
  }
  // obstáculos
  if (o.bajo && r.hopY > 7) return; // se pueden saltar
  if (r.estrellaT > 0) { o.activo = false; o.reapT = c.reloj + 9000; if (r.esYo) { chispa(RW / 2 + azar(-40, 40), RH - 100, '#ffe36e', 8, { disp: 7, subir: 4 }); AudioSys.sfxGolpeDuro(); } return; }
  if (r.invT > 0) return;
  o.activo = false; o.reapT = c.reloj + 6500;
  golpearKart(r, o.giro || o.monstruo ? 'giro' : 'choque');
}
function golpearKart(r, tipo) {
  const c = C;
  if (r.escudo) { r.escudo = false; r.invT = 700; if (r.esYo) { AudioSys.sfxEscudoKart(); avisar('¡El escudo te salvó!', 1400); c.flash = 300; c.flashCol = '120,200,255'; } return; }
  if (r.invT > 0 || r.estrellaT > 0) return;
  if (tipo === 'giro') { r.giroT = 1150; r.vel *= 0.35; r.invT = 2300; r.spin = 0; r.derrape = 0; if (r.esYo) { AudioSys.sfxGiroKart(); c.flash = 380; c.flashCol = '255,60,80'; c.shake = 400; vibrar(120); } }
  else { r.vel *= 0.45; r.choqueT = 450; r.invT = 1100; if (r.esYo) { AudioSys.sfxChoqueKart(); c.flash = 260; c.flashCol = '255,150,60'; c.shake = 300; vibrar(70); } }
  if (r.esYo) { r.turboT = 0; chispa(RW / 2, RH - 80, '#ffe36e', 10, { disp: 8, subir: 4 }); }
}

/* ---------- Objetos del jugador (caja misteriosa) ---------- */
function elegirItem(pos) {
  const k = clamp(pos - 1, 0, 5), ks = Object.keys(PESOS_ITEM);
  const total = ks.reduce((s, n) => s + PESOS_ITEM[n][k], 0);
  let v = Math.random() * total;
  for (const n of ks) { v -= PESOS_ITEM[n][k]; if (v <= 0) return n; }
  return 'turbo';
}
function usarItem(r) {
  const c = C, it = r.item; if (!it || r.ruletaT > 0) return;
  r.item = null;
  if (it === 'turbo') { r.turboT = Math.max(r.turboT, 1900); AudioSys.sfxTurboKart(); c.shake = 250; }
  else if (it === 'escudo') { r.escudo = true; AudioSys.sfxEscudoKart(); }
  else if (it === 'estrella') { r.estrellaT = 6000; AudioSys.sfxEstrella(); r.invT = 0; avisar('¡Estrella! Eres imparable', 1600); }
  else if (it === 'mic') {
    // la onda busca al corredor que va justo delante
    let blanco = null, mejor = 1e9;
    for (const k of c.corredores) { if (k === r) continue; const d = k.dist - r.dist; if (d > 0 && d < 14000 && d < mejor) { mejor = d; blanco = k; } }
    c.proyectiles.push({ dist: r.dist + 300, x: r.x, vel: KR.vmax * 1.7, vida: 2600, blanco, dueno: r });
    AudioSys.sfxOnda();
  } else if (it === 'disco') { c.discos.push({ dist: r.dist - 650, x: r.x, vida: 30000, edad: 0 }); AudioSys.sfxPop(); }
}
function actualizarProyectiles() {
  const c = C, dt = 1 / 60;
  for (const p of c.proyectiles) {
    p.vida -= PASO; p.dist += p.vel * dt;
    if (p.blanco) p.x += clamp((p.blanco.x - p.x) * 0.08, -0.04, 0.04);
    for (const k of c.corredores) {
      if (k === p.dueno || p.vida <= 0) continue;
      if (Math.abs(k.dist - p.dist) < 420 && Math.abs(k.x - p.x) < 0.32) { p.vida = 0; golpearKart(k, 'giro'); if (k.esYo) avisar('¡Te dieron con un micrófono!', 1400); }
    }
  }
  c.proyectiles = c.proyectiles.filter(p => p.vida > 0);
  for (const d of c.discos) {
    d.vida -= PASO; d.edad += PASO;
    for (const k of c.corredores) {
      if (d.vida <= 0 || (k.esYo && d.edad < 1500) || k.hopY > 7) continue;
      if (Math.abs(delta(k.dist - d.dist)) < 260 && Math.abs(k.x - d.x) < 0.24) { d.vida = 0; golpearKart(k, 'giro'); }
    }
  }
  c.discos = c.discos.filter(d => d.vida > 0);
}

/* ---------- Choques entre karts ---------- */
function choquesEntreKarts() {
  const c = C, ks = c.corredores;
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const a = ks[i], b = ks[j], dz = a.dist - b.dist, dx = a.x - b.x;
    if (Math.abs(dz) > 300 || Math.abs(dx) > 0.27 || a.hopY > 8 || b.hopY > 8) continue;
    const empuje = (dx >= 0 ? 1 : -1) * 0.012;
    if (a.estrellaT > 0 && b.estrellaT <= 0) { golpearKart(b, 'giro'); continue; }
    if (b.estrellaT > 0 && a.estrellaT <= 0) { golpearKart(a, 'giro'); continue; }
    a.x += empuje; b.x -= empuje;
    if (Math.abs(dz) > 90) { // uno choca por detrás: el de atrás pierde velocidad
      const atras = dz < 0 ? a : b, delante = dz < 0 ? b : a;
      atras.vel = Math.min(atras.vel, delante.vel * 0.97);
      if (atras.esYo && c.frame % 20 === 0) { AudioSys.sfxChoqueKart(); c.shake = 120; }
    }
  }
}

/* ---------- Rivales ---------- */
function actualizarIA(r) {
  const c = C, dt = 1 / 60;
  for (const k of ['giroT', 'choqueT', 'turboT', 'estrellaT', 'invT']) if (r[k] > 0) r[k] = Math.max(0, r[k] - PASO);
  if (c.fase === 'cuenta') return;
  const z = zDe(r.dist), seg = segEn(z);
  if (r.giroT > 0) { r.vel = Math.max(KR.vmax * 0.1, r.vel - KR.vmax * 0.9 * dt); r.dist += r.vel * dt; return; }
  const gap = c.yo.dist - r.dist; // positivo: el jugador va por delante
  let tope = KR.vmax * r.hab * (1 + clamp(gap / (c.L * 0.3) * 0.12, -0.12, 0.12));
  tope *= 1 - Math.min(0.1, Math.abs(seg.curva) * 0.012);
  if (r.turboT > 0) tope *= 1.3;
  if (r.fin) tope = KR.vmax * 0.5;
  else { r.turboCd -= PASO; if (r.turboCd <= 0) { if (gap > -c.L * 0.12) { r.turboT = 1500; if (r.vel < tope) r.vel += 400; } r.turboCd = azar(12000, 24000); } }
  if (r.vel < tope) r.vel = Math.min(tope, r.vel + KR.vmax * 0.3 * dt); else r.vel = Math.max(tope, r.vel - KR.vmax * 0.35 * dt);
  if (r.choqueT > 0) r.vel *= 0.985;

  // esquivar lo que hay adelante
  let obj = r.carril + Math.sin(c.reloj / (2400 + r.carril * 900)) * 0.22;
  const S = c.pista.segs, N = c.pista.N, i0 = Math.floor(z / KR.seg);
  let visto = false;
  for (let k = 2; k <= 22 && !visto; k++) {
    for (const o of S[(i0 + k) % N].obj) {
      if (!o.activo || o.nota || o.caja) continue;
      const ox = o.x, anch = o.rx + 0.22;
      if (Math.abs(ox - r.x) < anch || Math.abs(ox - obj) < anch) { obj = ox + (r.x >= ox ? 1 : -1) * (o.rx + 0.3); visto = true; break; }
    }
  }
  for (const d of c.discos) { const dd = delta(d.dist - r.dist); if (dd > 0 && dd < 4500 && Math.abs(d.x - r.x) < 0.4) obj = d.x + (r.x >= d.x ? 1 : -1) * 0.42; }
  for (const k of c.corredores) {
    if (k === r) continue;
    const dd = delta(k.dist - r.dist);
    if (dd > 0 && dd < 1500 && Math.abs(k.x - r.x) < 0.3) obj = k.x + (r.x >= k.x ? 1 : -1) * 0.34;
  }
  obj = clamp(obj, -0.88, 0.88);
  r.xObj = obj;
  r.steer = clamp((obj - r.x) * 8, -1, 1);
  r.x += clamp(obj - r.x, -0.022, 0.022);
  r.dist += r.vel * dt;
  // ¿tocó algo? (los rivales casi siempre lo esquivan, pero no siempre)
  const z1 = zDe(r.dist), i1 = Math.floor(z1 / KR.seg);
  for (let k = -1; k <= 1; k++) for (const o of S[mod(i1 + k, N)].obj) {
    if (!o.activo || o.nota || o.caja) continue;
    if (Math.abs(delta(o.z - z1)) < 130 && Math.abs(o.x - r.x) < 0.1 + o.rx * 0.9) { o.activo = false; o.reapT = c.reloj + 6500; golpearKart(r, o.giro || o.monstruo ? 'giro' : 'choque'); }
  }
  // vueltas y meta
  const v = Math.floor(r.dist / c.L) + 1;
  if (v > r.vuelta) { r.vuelta = v; if (v > KR.vueltas && !r.fin) { r.fin = true; r.tFin = c.reloj; } }
}

/* =====================================================================
   FIN DE LA CARRERA — resultados
===================================================================== */
function ordenFinal() {
  return C.corredores.slice().sort((a, b) => (b.fin - a.fin) || (a.fin && b.fin ? a.tFin - b.tFin : b.dist - a.dist));
}
function fmtTiempo(ms) {
  const m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60, cs = Math.floor(ms / 10) % 100;
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}
function terminarCarrera() {
  const c = C; if (c.fase === 'resultados') return;
  c.fase = 'resultados';
  AudioSys.motorKart(false); AudioSys.atenuar(1);
  const orden = ordenFinal(), yo = c.yo, lugar = orden.indexOf(yo) + 1;
  let rec = false;
  if (!c.mejorTiempo || yo.tFin < c.mejorTiempo) { if (c.mejorTiempo) rec = true; guardarMejor(Math.round(yo.tFin)); c.mejorTiempo = yo.tFin; }
  const otro = NOMBRES[c.otro];
  const TIT = ['', '¡Primer lugar!', '¡Segundo lugar!', '¡Tercer lugar!', `¡${lugar}.º lugar!`, `¡${lugar}.º lugar!`, `¡${lugar}.º lugar!`];
  const MSG = [
    '',
    `¡Campeón${c.pj === 'ella' ? 'a' : ''} del Distrito Musical! ${otro} te espera en el podio con una sonrisa enorme.`,
    `Casi… pero ${otro} sigue ahí atrás, aprendiendo tus trucos de derrape.`,
    `¡Al podio! Con otra vuelta más rápida, el primer lugar es tuyo.`,
    `${otro} dice que lo importante es correr juntos. (Pero la próxima vez frena menos en las curvas.)`,
    `Los derrapes cargan turbo: salta con A / Espacio mientras giras y suéltalo en la recta.`,
    `Todos empezamos así. ¡Otra carrera y verás cómo mejora!`,
  ];
  $('carImg').src = spriteURL(lugar === 1 ? `k_${c.pj}_copa` : lugar <= 3 ? `k_${c.pj}_festeja` : `k_${c.pj}_nota`, 150);
  $('carTit').textContent = TIT[lugar];
  $('carMsg').textContent = MSG[lugar];
  const mejorVuelta = Math.min(...yo.tVuelta);
  $('carStats').innerHTML = `<span>${imgIco('metronomo3')}Tiempo <b>${fmtTiempo(yo.tFin)}</b></span><span>${imgIco('k_bandera')}Mejor vuelta <b>${fmtTiempo(mejorVuelta)}</b></span><span>${imgIco('k_nota_r')}Notas <b>${yo.notas}</b></span>` +
    (rec ? `<span class="rec">${imgIco('k_pos1')}¡Nuevo récord!</span>` : (c.mejorTiempo ? `<span>${imgIco('k_pos1')}Récord <b>${fmtTiempo(c.mejorTiempo)}</b></span>` : ''));
  $('carTabla').innerHTML = orden.map((k, i) => {
    const est = k.fin ? k.tFin : yo.tFin + Math.max(0, (KR.vueltas * c.L - k.dist) / Math.max(KR.vmax * 0.7, k.vel) * 1000);
    const t = (k.fin ? '' : '~') + fmtTiempo(est);
    const ico = spriteURL('k_ico_' + k.pj, 40);
    return `<div class="fila${k.esYo ? ' yo' : ''}"><span class="pu">${i + 1}.º</span><img src="${ico}" alt=""><span class="nm2">${k.nombre}</span><span class="tm">${t}</span></div>`;
  }).join('');
  mostrar('screenCarrera');
  refrescarTactil();
}

/* =====================================================================
   DIBUJO — pista en perspectiva
===================================================================== */
function proy(p, camX, camY, camZ) {
  p.cx = -camX; p.cy = p.y - camY; p.cz = p.z - camZ;
  p.sc = KR.prof / p.cz;
  p.sx = Math.round(RW / 2 + p.sc * p.cx * RW / 2);
  p.sy = Math.round(HZ - p.sc * p.cy * RH / 2);
  p.sw = Math.round(p.sc * KR.ancho * RW / 2);
}
function poli(x1, y1, x2, y2, x3, y3, x4, y4, col) {
  rg.fillStyle = col; rg.beginPath(); rg.moveTo(x1, y1); rg.lineTo(x2, y2); rg.lineTo(x3, y3); rg.lineTo(x4, y4); rg.closePath(); rg.fill();
}
function dibujarTramo(s, f) {
  const p1 = s.p1, p2 = s.p2, x1 = p1.sx, w1 = p1.sw, x2 = p2.sx, y2 = p2.sy, w2 = p2.sw;
  const y1 = p1.sy + 1; // 1 px de solape para que no se vea la costura entre tramos
  const r1 = w1 / Math.max(6, 2 * KR.carriles), r2 = w2 / Math.max(6, 2 * KR.carriles);
  const l1 = w1 / Math.max(32, 8 * KR.carriles), l2 = w2 / Math.max(32, 8 * KR.carriles);
  const alt = s.c;
  rg.fillStyle = mezcla(PAL.suelo[alt], f); rg.fillRect(0, y2, RW, y1 - y2 + 1);
  const rum = mezcla(PAL.rumble[alt], f);
  poli(x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, rum);
  poli(x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, rum);
  poli(x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, mezcla(PAL.asfalto[alt], f));
  if (alt) {
    const lw1 = w1 * 2 / KR.carriles, lw2 = w2 * 2 / KR.carriles;
    let lx1 = x1 - w1 + lw1, lx2 = x2 - w2 + lw2;
    const col = mezcla(PAL.carril, f);
    for (let i = 1; i < KR.carriles; i++, lx1 += lw1, lx2 += lw2) poli(lx1 - l1 / 2, y1, lx1 + l1 / 2, y1, lx2 + l2 / 2, y2, lx2 - l2 / 2, y2, col);
  }
  // punto de la pista: u = profundidad dentro del tramo (0 cerca, 1 lejos), v = posición a lo ancho (-1 izquierda … 1 derecha)
  const P = (u, v) => [x1 + (x2 - x1) * u + v * (w1 + (w2 - w1) * u), y1 + (y2 - y1) * u];
  if (s.meta || s.i === KR.linea + 1) { // línea de meta a cuadros
    const n = 10;
    for (let i = 0; i < n; i++) if ((i + s.i) % 2) { const a = P(0, -1 + i * 2 / n), b = P(0, -1 + (i + 1) * 2 / n), d = P(1, -1 + (i + 1) * 2 / n), e = P(1, -1 + i * 2 / n); poli(a[0], a[1], b[0], b[1], d[0], d[1], e[0], e[1], mezcla([250, 248, 255], f)); }
  }
  if (s.pad !== null) { // plataforma de turbo: base ámbar con una flecha «^» por tramo que parpadea hacia delante
    const c0 = s.pad, ancho = 0.42, V = v => c0 + v * ancho;
    const q = [P(0, V(-1)), P(0, V(1)), P(1, V(1)), P(1, V(-1))];
    poli(q[0][0], q[0][1], q[1][0], q[1][1], q[2][0], q[2][1], q[3][0], q[3][1], mezcla([232, 150, 30], f));
    const viva = (Math.floor(C.frame / 6) + s.i) % 3 === 0;
    const A = P(0.06, V(-0.95)), B = P(0.52, V(0)), Cc = P(0.06, V(0.95)), Cd = P(0.34, V(0.95)), Bd = P(0.8, V(0)), Ad = P(0.34, V(-0.95));
    rg.fillStyle = mezcla(viva ? [255, 255, 235] : [255, 214, 100], f);
    rg.beginPath(); rg.moveTo(A[0], A[1]); rg.lineTo(B[0], B[1]); rg.lineTo(Cc[0], Cc[1]); rg.lineTo(Cd[0], Cd[1]); rg.lineTo(Bd[0], Bd[1]); rg.lineTo(Ad[0], Ad[1]); rg.closePath(); rg.fill();
  }
}
// dibuja una imagen en perspectiva; (x, y) es el punto de apoyo en la pista; recorta lo que tapa una colina
function imagenR(src, x, y, escala, ww, ox, clipY, alfa, flip, lift) {
  if (!src) return;
  const dw = ww * escala * RW / 2;
  if (dw < 1.5) return;
  const dh = dw * src.sh / src.sw;
  const dx = x + dw * ox, dy = y - dh - (lift || 0) * escala * RH / 2;
  const recorte = clipY !== undefined ? Math.max(0, dy + dh - clipY) : 0;
  if (recorte >= dh) return;
  if (alfa < 1) rg.globalAlpha = alfa;
  if (flip) {
    rg.save(); rg.translate(dx + dw / 2, 0); rg.scale(-1, 1);
    rg.drawImage(src.img, src.sx, src.sy, src.sw, src.sh - src.sh * recorte / dh, -dw / 2, dy, dw, dh - recorte);
    rg.restore();
  } else rg.drawImage(src.img, src.sx, src.sy, src.sw, src.sh - src.sh * recorte / dh, dx, dy, dw, dh - recorte);
  if (alfa < 1) rg.globalAlpha = 1;
}
function vistaKart(r) {
  // devuelve [fuente, voltear] según hacia dónde gira (los karts miran hacia delante: se ve la espalda)
  const base = (v, flip) => [kartFuente(r.pj, v, r.tinte), !!flip];
  if (r.giroT > 0) {
    const fase = r.spin = (r.spin || 0) + 0.2;
    const i = Math.floor(fase) % GIRO_KART.length, [v, f] = GIRO_KART[i];
    return base(v, f);
  }
  const s = r.derrape ? r.derrape * 1.2 : r.steer;
  if (Math.abs(s) < 0.28) return base('atras');
  return base('atras3', s < 0); // hacia la derecha: sin voltear
}

function renderPista() {
  const c = C, S = c.pista.segs, N = c.pista.N, yo = c.yo;
  const pos = c.pos, base = S[Math.floor(pos / KR.seg) % N], basePct = (pos % KR.seg) / KR.seg;
  const zJ = mod(pos + KR.jugZ, c.L), jSeg = S[Math.floor(zJ / KR.seg) % N], jPct = (zJ % KR.seg) / KR.seg;
  const jY = jSeg.p1.y + (jSeg.p2.y - jSeg.p1.y) * jPct;
  const fb = fondoCarrera();

  // cielo y horizonte
  rg.imageSmoothingEnabled = true;
  rg.drawImage(fb.cielo, 0, 0);
  const o1 = mod(c.bgX * 0.35, RW * 2), o2 = mod(c.bgX * 0.8, RW * 2), hz = HZ + 4;
  rg.drawImage(fb.lejos, -o1, hz - 86 + 2); rg.drawImage(fb.lejos, -o1 + RW * 2, hz - 86 + 2);
  rg.drawImage(fb.cerca, -o2, hz - 120 + 6); rg.drawImage(fb.cerca, -o2 + RW * 2, hz - 120 + 6);
  rg.fillStyle = mezcla(PAL.suelo[0], 0.0); rg.fillRect(0, hz + 2, RW, RH - hz);

  // tramos de la pista, de cerca a lejos
  let maxy = RH, x = 0, dx = -(base.curva * basePct);
  for (let n = 0; n < KR.dibujar; n++) {
    const s = S[(base.i + n) % N];
    s.looped = s.i < base.i;
    const q = n / KR.dibujar; s.fog = Math.exp(-(q * q) * 4.2);
    s.clip = maxy;
    const camZ = pos - (s.looped ? c.L : 0);
    proy(s.p1, yo.x * KR.ancho - x, jY + KR.camAltura, camZ);
    proy(s.p2, yo.x * KR.ancho - x - dx, jY + KR.camAltura, camZ);
    x += dx; dx += s.curva;
    if (s.p1.cz <= KR.prof || s.p2.sy >= s.p1.sy || s.p2.sy >= maxy) continue;
    dibujarTramo(s, s.fog);
    maxy = s.p1.sy;
  }
  // elementos de lejos a cerca
  for (let n = KR.dibujar - 1; n >= 0; n--) {
    const s = S[(base.i + n) % N];
    if (s.p1.cz <= KR.prof) continue;
    const a = clamp(s.fog * 1.5, 0, 1);
    if (a <= 0.03) continue;
    for (const d of s.decor) {
      const sc = s.p1.sc, sx = s.p1.sx + sc * d.o * KR.ancho * RW / 2, sy = s.p1.sy;
      imagenR(d.src || fuente(d.n), sx, sy, sc, d.ww, d.centro ? -0.5 : d.o < 0 ? -1 : 0, s.clip, a);
    }
    for (const o of s.obj) {
      if (!o.activo) continue;
      const pct = (o.z - s.i * KR.seg) / KR.seg, sc = s.p1.sc + (s.p2.sc - s.p1.sc) * pct;
      const sx = s.p1.sx + (s.p2.sx - s.p1.sx) * pct + sc * o.x * KR.ancho * RW / 2, sy = s.p1.sy + (s.p2.sy - s.p1.sy) * pct;
      let spr = o.spr, lift = o.lift, ww = o.ww;
      if (o.caja) { spr = ['k_caja1', 'k_caja2', 'k_caja3', 'k_caja4'][(Math.floor(c.frame / 14) + (o.k || 0)) % 4]; lift += Math.sin(c.frame / 14 + o.fase) * 16; }
      else if (o.nota) { spr = ['k_nota_r', 'k_nota_a', 'k_moneda'][(Math.floor(c.frame / 9) + (o.k || 0)) % 3]; lift += Math.sin(c.frame / 12 + o.fase) * 14; }
      else if (o.monstruo) { ww = o.ww * (o.esc || 1); }
      imagenR(fuente(spr), sx, sy, sc, ww, -0.5, s.clip, a, false, lift);
    }
  }
  // karts, ondas y discos (se colocan en el tramo que les toca)
  const dyn = [];
  for (const k of c.corredores) if (!k.esYo) dyn.push({ t: 'kart', o: k, z: zDe(k.dist), x: k.x });
  for (const p of c.proyectiles) dyn.push({ t: 'onda', o: p, z: zDe(p.dist), x: p.x });
  for (const d of c.discos) dyn.push({ t: 'disco', o: d, z: zDe(d.dist), x: d.x });
  for (const d of dyn) {
    const rel = mod(d.z - c.pos, c.L); // distancia delante de la cámara
    if (rel < KR.jugZ * 0.4 || rel > KR.dibujar * KR.seg) continue;
    const s = S[Math.floor(d.z / KR.seg) % N];
    if (s.p1.cz <= KR.prof) continue;
    const pct = (d.z % KR.seg) / KR.seg, sc = s.p1.sc + (s.p2.sc - s.p1.sc) * pct;
    const sx = s.p1.sx + (s.p2.sx - s.p1.sx) * pct + sc * d.x * KR.ancho * RW / 2, sy = s.p1.sy + (s.p2.sy - s.p1.sy) * pct;
    const a = clamp(s.fog * 1.5, 0, 1);
    if (d.t === 'kart') {
      const k = d.o, [src, flip] = vistaKart(k);
      if (k.invT > 0 && !k.giroT && Math.floor(c.frame / 4) % 2) continue;
      const ww = 410;
      imagenR(src, sx, sy, sc, ww, -0.5, s.clip, a, flip);
      if (k.turboT > 0) imagenR(fuente('k_llama'), sx, sy, sc, 300, -0.5, s.clip, a, true, -40);
    } else if (d.t === 'onda') imagenR(fuente('k_anillo'), sx, sy, sc, 520, -0.5, s.clip, a, false, 150);
    else imagenR(fuente('k_disco'), sx, sy, sc, 440, -0.5, s.clip, a, false, 0);
  }
  // los karts rivales que van detrás del jugador no se ven (están detrás de la cámara)
  dibujarJugador(c, jSeg, jPct);
}

function dibujarJugador(c, jSeg, jPct) {
  const r = c.yo;
  const sy0 = HZ - (KR.prof / KR.jugZ) * (jSeg.p1.cy + (jSeg.p2.cy - jSeg.p1.cy) * jPct) * RH / 2;
  const escala = KR.prof / KR.jugZ;
  const rebote = (Math.random() - 0.5) * 1.4 * (r.vel / KR.vmax) + (r.turboT > 0 ? (Math.random() - 0.5) * 1.5 : 0);
  const py = sy0 + rebote - r.hopY;
  const [src, flip] = vistaKart(r);
  const ww = 440;
  if (r.invT > 0 && !r.giroT && r.estrellaT <= 0 && Math.floor(c.frame / 4) % 2) { /* parpadeo tras un golpe */ }
  else {
    // sombra
    rg.fillStyle = 'rgba(10,5,30,.38)'; rg.beginPath(); rg.ellipse(RW / 2, sy0 + 2, 50 - r.hopY * 0.5, 8, 0, 0, 7); rg.fill();
    if (r.turboT > 0) imagenR(fuente('k_llama'), RW / 2, py + 4, escala, 300, -0.5, undefined, 0.95, true, -50);
    if (r.estrellaT > 0) { rg.globalCompositeOperation = 'lighter'; rg.globalAlpha = 0.35; rg.fillStyle = ['#ffe36e', '#ff7fb0', '#7fe9ff'][Math.floor(c.frame / 3) % 3]; rg.beginPath(); rg.arc(RW / 2, py - 36, 62, 0, 7); rg.fill(); rg.globalAlpha = 1; rg.globalCompositeOperation = 'source-over'; }
    imagenR(src, RW / 2, py, escala, ww, -0.5, undefined, 1, flip);
    if (r.escudo) { rg.globalAlpha = 0.5 + Math.sin(c.frame / 6) * 0.15; imagenR(fuente('k_anillo'), RW / 2, py + 10, escala, 640, -0.5, undefined, 0.9); rg.globalAlpha = 1; }
  }
  // partículas (chispas, polvo)
  for (const p of c.part) {
    rg.globalAlpha = clamp(p.vida, 0, 1);
    rg.fillStyle = p.col; rg.fillRect(Math.round(p.x), Math.round(p.y), p.tam, p.tam);
  }
  rg.globalAlpha = 1;
  // líneas de velocidad con el turbo
  if (r.turboT > 0 || r.estrellaT > 0) {
    rg.globalAlpha = 0.5; rg.fillStyle = '#e8f6ff';
    for (let i = 0; i < 10; i++) {
      const a = (c.frame * 0.13 + i * 0.7) % 1, side = i % 2 ? 1 : -1, ang = (i * 1.7) % 1;
      const x0 = RW / 2 + side * (110 + a * 230), y0 = RH / 2 + 10 + ang * 90 + a * 60;
      rg.fillRect(x0, y0, side * (6 + a * 22), 1.5);
    }
    rg.globalAlpha = 1;
  }
}

function dibujarCarrera() {
  const c = C;
  renderPista();
  // del lienzo pequeño al grande, sin suavizar
  ctx.imageSmoothingEnabled = false;
  const sx = c.shake > 0 ? (Math.random() - 0.5) * 8 : 0, sy = c.shake > 0 ? (Math.random() - 0.5) * 8 : 0;
  ctx.drawImage(rc, 0, 0, RW, RH, sx, sy, W, H);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  if (c.flash > 0) { ctx.fillStyle = `rgba(${c.flashCol},${Math.min(0.4, c.flash / 900)})`; ctx.fillRect(0, 0, W, H); }
  dibujarHUDCarrera();
}

/* =====================================================================
   HUD de la carrera
===================================================================== */
function rectRedondo(g, x, y, w, h, r) { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function panelR(x, y, w, h, rad) {
  ctx.fillStyle = 'rgba(22,10,50,.62)'; ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 2;
  ctx.beginPath(); rectRedondo(ctx, x, y, w, h, rad || 12); ctx.fill(); ctx.stroke();
}
function textoR(t, x, y, px, col, al) {
  ctx.font = `800 ${px}px ${FUENTE}`; ctx.textAlign = al || 'left'; ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = Math.max(3, px / 5); ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(25,8,45,.9)'; ctx.strokeText(t, x, y);
  ctx.fillStyle = col || '#fff'; ctx.fillText(t, x, y);
}
function dibujarHUDCarrera() {
  const c = C, yo = c.yo, tactil = modoTactil();
  // objeto
  panelR(14, 12, 76, 76, 16);
  if (yo.ruletaT > 0) { const ks = Object.keys(ITEMS); spr(ITEMS[ks[Math.floor(c.frame / 3) % ks.length]].spr, 52, 50, { h: 46, medio: true, alpha: 0.9 }); }
  else if (yo.item) { spr(ITEMS[yo.item].spr, 52, 50 + Math.sin(c.frame / 8) * 2, { h: 50, medio: true }); textoR(tactil ? 'B' : 'E', 82, 84, 16, '#ffd36e', 'right'); }
  else { ctx.globalAlpha = 0.25; spr('k_caja1', 52, 50, { h: 44, medio: true }); ctx.globalAlpha = 1; }
  // puesto
  const lugar = clamp(yo.pos, 1, 6);
  spr('k_pos' + lugar, 52, 156, { h: lugar === 1 ? 62 : 56 });
  textoR('/ 6', 100, 150, 18, '#ffd9ec');
  // vuelta y tiempo
  const vuelta = Math.min(yo.vuelta, KR.vueltas);
  panelR(W / 2 - 112, 10, 224, 46, 16);
  spr('k_bandera', W / 2 - 80, 50, { h: 36, centro: true });
  textoR(`VUELTA ${vuelta}/${KR.vueltas}`, W / 2 - 52, 42, 22, '#fff');
  textoR(c.fase === 'cuenta' ? '0:00.00' : fmtTiempo(yo.fin ? yo.tFin : c.reloj), W / 2, 82, 20, '#ffd36e', 'center');
  // mapa
  const mp = c.pista.mapa, mx = W - 168, my = 12, mw = 156, mh = 116;
  panelR(mx, my, mw, mh, 14);
  const esc = Math.min((mw - 36) / Math.max(mp.ancho, 0.05), (mh - 30) / Math.max(mp.alto, 0.05));
  const ox = mx + (mw - mp.ancho * esc) / 2, oy = my + (mh - mp.alto * esc) / 2;
  const pt = p => [ox + p.x * esc, oy + p.y * esc];
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath(); mp.forEach((p, i) => { const [x, y] = pt(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 8; ctx.stroke(); ctx.strokeStyle = '#5a4a8a'; ctx.lineWidth = 4.5; ctx.stroke();
  const enMapa = z => { const f = mod(z, c.L) / c.L; let i = 0; while (i < mp.length - 1 && mp[i + 1].f <= f) i++; const a = mp[i], b = mp[(i + 1) % mp.length], bf = i + 1 < mp.length ? b.f : 1; const t = (f - a.f) / Math.max(1e-6, bf - a.f); return pt({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); };
  const [lx, ly] = enMapa(KR.linea * KR.seg); ctx.fillStyle = '#fff'; ctx.fillRect(lx - 2, ly - 6, 4, 12);
  for (const k of c.corredores) {
    if (k.esYo) continue;
    const [x, y] = enMapa(zDe(k.dist));
    if (k.esPareja) spr('k_ico_' + k.pj, x, y + 9, { h: 18, centro: true });
    else { ctx.fillStyle = k.tinte ? `hsl(${(k.tinte.rango[0] + k.tinte.delta + 360) % 360},80%,62%)` : '#fff'; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill(); }
  }
  { const [x, y] = enMapa(zDe(yo.dist)); ctx.strokeStyle = '#ffd36e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.stroke(); spr('k_ico_' + yo.pj, x, y + 10, { h: 20, centro: true }); }
  spr('k_moneda', mx + 24, my + mh + 30, { h: 26, medio: true });
  textoR('×' + yo.notas, mx + 42, my + mh + 38, 22, '#ffe36e');
  // velocidad y turbo
  const bx = 24, by = 202, bw = 112;
  panelR(bx - 10, by - 18, bw + 78, 62, 14);
  textoR('VEL', bx, by + 3, 13, '#bfe3ff');
  const v = clamp(yo.vel / (KR.vmax * 1.45), 0, 1), gr = ctx.createLinearGradient(bx + 42, 0, bx + 42 + bw + 20, 0);
  gr.addColorStop(0, '#5fe48a'); gr.addColorStop(0.55, '#ffd36e'); gr.addColorStop(1, '#ff5f7a');
  ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(bx + 42, by - 9, bw + 20, 13); ctx.fillStyle = gr; ctx.fillRect(bx + 42, by - 9, (bw + 20) * v, 13);
  textoR('TURBO', bx, by + 31, 13, '#bfe3ff');
  const carga = yo.turboT > 0 ? clamp(yo.turboT / 1900, 0, 1) : yo.derrape ? clamp(yo.derrapeT / 2300, 0, 1) : 0;
  ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(bx + 56, by + 20, bw + 6, 12);
  ctx.fillStyle = yo.turboT > 0 ? '#ffb04a' : ['#d9d4ff', '#6fd8ff', '#ffb04a', '#ff6fd0'][yo.derrapeNivel]; ctx.fillRect(bx + 56, by + 20, (bw + 6) * carga, 12);
  for (const t of [650 / 2300, 1450 / 2300]) { ctx.fillStyle = 'rgba(25,8,45,.8)'; ctx.fillRect(bx + 56 + (bw + 6) * t - 1, by + 20, 2, 12); }

  // cuenta atrás
  if (c.fase === 'cuenta') {
    const n = c.ultimaCuenta, lights = n === 3 ? 1 : n === 2 ? 2 : n === 1 ? 3 : n === 0 ? 4 : 0;
    panelR(W / 2 - 80, 96, 160, 54, 27);
    for (let i = 0; i < 3; i++) {
      const on = lights === 4 ? true : i < lights, col = lights === 4 ? '#4cff7a' : ['#ff4a4a', '#ff4a4a', '#ff4a4a'][i];
      ctx.fillStyle = on ? col : '#2a1840'; ctx.beginPath(); ctx.arc(W / 2 - 44 + i * 44, 123, 17, 0, 7); ctx.fill();
      if (on) { ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(W / 2 - 44 + i * 44, 123, 26, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    }
    if (n >= 1) { const k = 1 + (1 - ((c.t - 800) % 1000) / 1000) * 0.25; spr('k_n' + n, W / 2, 330, { h: 150 * k, centro: true }); }
    else if (n === 0) textoR('¡YA!', W / 2, 310, 96, '#6bff9a', 'center');
    else textoR('¿Listo?', W / 2, 310, 56, '#fff', 'center');
    const ayuda = tactil ? 'Cruceta: girar · A: saltar y derrapar · B: objeto' : '← → girar · Espacio: saltar y derrapar · E: objeto · ↓: frenar';
    textoR(ayuda, W / 2, H - 16, 17, '#ffd9ec', 'center');
  }
  // avisos
  if (c.avisoT > 0 && c.aviso) {
    const a = clamp(c.avisoT / 300, 0, 1), k = 1 + (1 - clamp((c.avisoT - 1500) / 300, 0, 1)) * 0;
    ctx.globalAlpha = a; textoR(c.aviso, W / 2, 218, 40 * k, '#ffe36e', 'center'); ctx.globalAlpha = 1;
  }
  if (yo.fin && c.fase !== 'resultados') {
    const lugar2 = ordenFinal().indexOf(yo) + 1;
    spr('k_pos' + clamp(lugar2, 1, 6), W / 2, 330, { h: 120, centro: true });
  }
  if (yo.derrape && yo.derrapeNivel >= 1) textoR(['', '¡Suelta!', '¡Suelta!', '¡TURBO MÁXIMO!'][yo.derrapeNivel], W / 2, 175, 24, ['', '#6fd8ff', '#ffb04a', '#ff6fd0'][yo.derrapeNivel], 'center');
}

/* ---------- Vista previa de los karts en la selección ---------- */
function dibujarPreviaKart(g, tipo, t) {
  const fases = [['lado', 1900, 'en marcha'], ['humo', 1500, 'arrancando'], ['turbo', 1500, '¡turbo!'], ['festeja', 1700, '¡victoria!'], ['amor', 1500, 'juntos']];
  const total = fases.reduce((s, f) => s + f[1], 0);
  let tt = t % total, fase = fases[0];
  for (const f of fases) { if (tt < f[1]) { fase = f; break; } tt -= f[1]; }
  g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(0, 118, 150, 2);
  for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(((i * 34 - t * (fase[0] === 'turbo' ? 0.3 : 0.12)) % 170 + 170) % 170 - 10, 124, 14, 2); }
  const f = FR[`k_${tipo}_${fase[0]}`]; if (!f) return fase[2];
  const h = 98, w = h * f.w / f.h, bote = Math.abs(Math.sin(t / 110)) * (fase[0] === 'lado' ? 2.5 : 1.2);
  g.drawImage(ATLAS, f.x, f.y, f.w, f.h, 75 - w / 2, 120 - h - bote, w, h);
  return fase[2];
}

/* ---------- Imagen del modo en la pantalla de inicio ---------- */
function miniaturaCarrera() {
  const w = 420, h = 190, cv2 = document.createElement('canvas'); cv2.width = w; cv2.height = h;
  const g = cv2.getContext('2d'); g.imageSmoothingQuality = 'high';
  const f = FR.k_mundo_ciudad;
  if (f) g.drawImage(ATLAS, f.x, f.y, f.w, f.h, 0, 0, w, 104);
  const gr = g.createLinearGradient(0, 100, 0, h); gr.addColorStop(0, '#3a2670'); gr.addColorStop(1, '#241450');
  g.fillStyle = gr; g.fillRect(0, 100, w, h - 100);
  // pista en perspectiva con bordes rojos y blancos
  const hz = 100, cx = w / 2;
  g.fillStyle = '#4b4170'; g.beginPath(); g.moveTo(cx - 26, hz); g.lineTo(cx + 26, hz); g.lineTo(cx + 190, h); g.lineTo(cx - 190, h); g.fill();
  for (let i = 0; i < 6; i++) {
    const t0 = Math.pow(i / 6, 1.8), t1 = Math.pow((i + 0.5) / 6, 1.8);
    const y0 = hz + (h - hz) * t0, y1 = hz + (h - hz) * t1, w0 = 26 + 164 * t0, w1 = 26 + 164 * t1;
    g.fillStyle = i % 2 ? '#f6f2ff' : '#ee3a54';
    g.beginPath(); g.moveTo(cx - w0 - 10 * t0 - 2, y0); g.lineTo(cx - w0, y0); g.lineTo(cx - w1, y1); g.lineTo(cx - w1 - 10 * t1 - 2, y1); g.fill();
    g.beginPath(); g.moveTo(cx + w0 + 10 * t0 + 2, y0); g.lineTo(cx + w0, y0); g.lineTo(cx + w1, y1); g.lineTo(cx + w1 + 10 * t1 + 2, y1); g.fill();
    g.fillStyle = '#e4e0ff'; g.fillRect(cx - 1.5 - 2 * t0, y0, 3 + 4 * t0, Math.max(2, y1 - y0));
  }
  const dib = (n, x, y, alto) => { const q = FR[n]; if (!q) return; const an = alto * q.w / q.h; g.drawImage(ATLAS, q.x, q.y, q.w, q.h, x - an / 2, y - alto, an, alto); };
  dib('k_meta_arco', cx, hz + 8, 34);
  dib('k_he_atras', cx - 64, h - 6, 82); dib('k_ella_atras', cx + 64, h - 6, 82);
  dib('k_bandera', w - 38, 98, 46);
  return cv2.toDataURL();
}
