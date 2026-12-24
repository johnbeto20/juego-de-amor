'use strict';
/* =====================================================================
   MOTOR — canvas, sprites, audio, entrada, partículas y utilidades
===================================================================== */

// ---------- Canvas (lógico 960×540, dibujado al doble para pantallas nítidas) ----------
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const W = 960, H = 540, ESC = 2;
cv.width = W * ESC; cv.height = H * ESC;

// ---------- Pantalla: tamaño del canvas, teléfonos y aviso de girar ----------
const esTactil = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
// Teléfono = táctil y con el lado corto de pantalla pequeño (tabletas y portátiles táctiles no cuentan)
const esTelefono = () => esTactil && Math.min(window.innerWidth, window.innerHeight) < 600;

// Márgenes seguros (muesca / isla dinámica / barra de inicio) leídos de env() con un elemento sonda
const sondaSegura = document.createElement('div');
sondaSegura.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;' +
  'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
document.body.appendChild(sondaSegura);
function margenesSeguros() {
  const s = getComputedStyle(sondaSegura);
  return { t: parseFloat(s.paddingTop) || 0, r: parseFloat(s.paddingRight) || 0, b: parseFloat(s.paddingBottom) || 0, l: parseFloat(s.paddingLeft) || 0 };
}

function ajustarCanvas() {
  const ancho = window.innerWidth, alto = window.innerHeight;
  const vertical = alto > ancho, telefono = esTelefono();
  // teléfono en vertical: se pide girarlo; en horizontal: diseño compacto que aprovecha toda la altura
  document.body.classList.toggle('girar', telefono && vertical);
  document.body.classList.toggle('movil', telefono && !vertical);
  const m = margenesSeguros();
  let k;
  if (telefono && !vertical) k = Math.min((ancho - 2 * Math.max(m.l, m.r)) / W, alto / H);
  else {
    const maxH = vertical ? alto * 0.52 : alto * 0.98;
    k = Math.min(ancho / W, maxH / H) * 0.98;
  }
  cv.style.width = (W * k) + 'px';
  cv.style.height = (H * k) + 'px';
  colocarBotonesFijos(k, m, telefono && !vertical);
}

/* Botones de audio / pausa / saltar escena. En un teléfono horizontal van en columna en la franja
   libre a la derecha del canvas, para no tapar el HUD; si no hay franja, en la esquina y más pequeños. */
function colocarBotonesFijos(k, m, movil) {
  const botones = ['btnAudio', 'btnPausa', 'btnSaltar'].map(id => document.getElementById(id));
  if (!movil) { for (const b of botones) b.removeAttribute('style'); return; }
  const ancho = window.innerWidth, s = 38, sep = 8;
  const franja = (ancho - W * k) / 2;
  const arriba = Math.max(6, (window.innerHeight - H * k) / 2 + 6);
  let pos;
  if (franja >= s + 10) {
    // centrado en la franja, pero lejos de la esquina redondeada de la pantalla
    const x = Math.min(ancho - franja / 2 - s / 2, ancho - Math.max(10, m.r - 22) - s);
    pos = [[x, arriba], [x, arriba + s + sep]];
  } else {
    const x = ancho - Math.max(10, m.r) - s;
    pos = [[x, arriba], [x - s - sep, arriba]];
  }
  botones.forEach((b, i) => {
    const [x, y] = pos[Math.min(i, 1)];
    b.style.cssText = `left:${Math.round(x)}px;top:${Math.round(y)}px;right:auto;width:${s}px;height:${s}px;font-size:18px`;
  });
}

// Al girar, iOS informa el tamaño nuevo con retraso: se vuelve a medir un instante después
function ajustarPantalla() {
  ajustarCanvas();
  if (typeof pantallaCambiada === 'function') pantallaCambiada();
}
window.addEventListener('resize', ajustarPantalla);
window.addEventListener('orientationchange', () => { ajustarPantalla(); setTimeout(ajustarPantalla, 350); });
if (window.visualViewport) window.visualViewport.addEventListener('resize', ajustarPantalla);
ajustarCanvas();

// ---------- Utilidades ----------
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const azar = (a, b) => a + Math.random() * (b - a);
const acercar = (v, obj, paso) => v < obj ? Math.min(obj, v + paso) : Math.max(obj, v - paso);
function mezclaColor(c1, c2, t) {
  const a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16);
  const r = Math.round(lerp(a >> 16, b >> 16, t)), g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t)), bl = Math.round(lerp(a & 255, b & 255, t));
  return `rgb(${r},${g},${bl})`;
}
function rrect(c, x, y, w, h, r) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r);
  else { c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
}
/* Parte un texto en líneas que caben en maxW. Se recuerda el resultado por fuente y texto:
   los diálogos y avisos se dibujan 60 veces por segundo y medir cada palabra cada vez es caro. */
const _lineas = new Map();
function envolverTexto(c, txt, maxW) {
  const clave = c.font + '|' + maxW + '|' + txt;
  const hecho = _lineas.get(clave);
  if (hecho) return hecho;
  const palabras = txt.split(' '), lineas = [];
  let actual = '';
  for (const p of palabras) {
    const prueba = actual ? actual + ' ' + p : p;
    if (anchoIco(c, prueba) > maxW && actual) { lineas.push(actual); actual = p; }
    else actual = prueba;
  }
  if (actual) lineas.push(actual);
  if (_lineas.size > 400) _lineas.clear();
  _lineas.set(clave, lineas);
  return lineas;
}
// ancho de un texto con la fuente actual, también recordado
const _anchos = new Map();
function anchoTexto(c, txt) {
  const clave = c.font + '|' + txt;
  let w = _anchos.get(clave);
  if (w === undefined) { w = c.measureText(txt).width; if (_anchos.size > 600) _anchos.clear(); _anchos.set(clave, w); }
  return w;
}

/* ---------- Íconos del juego dentro de los textos ----------
   Los emoji genéricos de avisos, diálogos, marcadores y botones se pintan con sprites de los atlas
   (así se ven igual en cualquier teléfono). También vale escribir [[nombre]] para un sprite concreto;
   "n:" = atlas navideño y "carbon" = el carbón dibujado a mano. Los emoji de caritas se quedan como texto. */
const ICONOS = {
  '🔑': 'llave', '🔓': 'llave', '🔒': 'cerca', '🚩': 'bandera', '🎭': 'director1', '⭐': 'estrella_cara', '✨': 'k_estrellitas',
  '☕': 'cafe', '🍹': 'coctel', '🎉': 'k_confeti', '🐶': 'perro', '❤': 'corazon', '♥': 'corazon', '💕': 'k_corazones', '💞': 'k_corazones',
  '💎': 'diamante', '🌼': 'margarita', '🎁': 'regalo', '🎷': 'saxo_mini', '🎹': 'piano', '🔊': 'parlante1', '💿': 'vinilo', '🎤': 'microfono',
  '🎪': 'reflector', '🎼': 'clave1', '🦀': 'cangrejo1', '🥁': 'tambor1', '⏱': 'metronomo3', '〰': 'onda', '🎺': 'tuba1', '🪗': 'acordeon1',
  '🦇': 'murcielago1', '👻': 'fantasma1', '🔥': 'b_lava', '🕷': 'arana1', '🌑': 'sombra1', '🪨': 'golem1', '🌀': 'portal',
  '📷': 'camara', '🎬': 'claqueta', '🎧': 'audifonos', '🎵': 'nota_rosa', '🏁': 'k_bandera', '🏆': 'k_pos1',
  '★': 'estrella_b', '▶': 'boton_play2', '⏭': 'flecha_der', '⏮': 'flecha_izq', '⏸': 'boton_pausa', '❄': 'n:hielo', '⚫': 'carbon', '🎄': 'n:arbol',
};
const _reIco = new RegExp('\\[\\[([\\w:]+)\\]\\]|(' + Object.keys(ICONOS).join('|') + ')\\uFE0F?', 'gu');
const ICO_CAJA = 1.3, ICO_ALTO = 1.22; // cada ícono mide 1.22 em de alto (y ~1.3 em de ancho si es cuadrado)
// Parte el texto en trozos de texto y de ícono (recordado: se dibuja 60 veces por segundo)
const _trozos = new Map();
function trozosIco(txt) {
  txt = String(txt);
  let t = _trozos.get(txt);
  if (t) return t;
  // la máquina de escribir corta el texto letra a letra: sin medio emoji ni medio [[nombre]]
  const limpio = txt.replace(/[\uD800-\uDBFF]$/, '').replace(/\[\[[\w:]*\]?$/, '');
  t = []; let i = 0;
  for (const m of limpio.matchAll(_reIco)) {
    if (m.index > i) t.push(limpio.slice(i, m.index));
    t.push(m[1] ? { n: m[1] } : { k: m[2] });
    i = m.index + m[0].length;
  }
  if (i < limpio.length) t.push(limpio.slice(i));
  if (!t.length) t.push('');
  if (_trozos.size > 500) _trozos.clear();
  _trozos.set(txt, t);
  return t;
}
const sinIconos = t => t.length === 1 && typeof t[0] === 'string';
const _pxFuente = new Map();
function pxFuente(c) {
  let p = _pxFuente.get(c.font);
  if (p === undefined) { const m = /(\d+(?:\.\d+)?)px/.exec(c.font); p = m ? +m[1] : 16; _pxFuente.set(c.font, p); }
  return p;
}
// sprite de un ícono: { img, f } (o null si su atlas aún no cargó)
function infoIco(n) {
  if (!n) return null;
  if (n === 'carbon') { if (typeof navCarbon !== 'function') return null; const img = navCarbon(); return { img, f: { x: 0, y: 0, w: img.width, h: img.height } }; }
  if (n.startsWith('n:')) { if (typeof NAV_IMG === 'undefined' || !NAV_IMG) return null; const f = NAV_FR[n.slice(2)]; return f ? { img: NAV_IMG, f } : null; }
  const f = FR[n]; return f && ATLAS ? { img: ATLAS, f } : null;
}
const nombreIco = (p, mapa) => p.n || (mapa && mapa[p.k]) || ICONOS[p.k];
// ancho que ocupa un ícono: alto fijo (1.22 em) y ancho según el sprite (los anchos, como el cangrejo, ocupan más)
function cajaIco(px, n) {
  const r = infoIco(n), h = px * ICO_ALTO;
  return (r ? clamp(h * r.f.w / r.f.h, px * 0.9, px * 1.9) : px * (ICO_CAJA - 0.14)) + px * 0.14;
}
// ancho de un texto contando sus íconos
function anchoIco(c, txt, mapa) {
  const t = trozosIco(txt);
  if (sinIconos(t)) return anchoTexto(c, t[0]);
  const px = pxFuente(c);
  let w = 0;
  for (const p of t) w += typeof p === 'string' ? anchoTexto(c, p) : cajaIco(px, nombreIco(p, mapa));
  return w;
}
// dibuja un ícono centrado en (cx, cy) dentro de un cuadro de bw × h
function dibujarIcono(c, n, cx, cy, bw, h) {
  const r = infoIco(n); if (!r) return;
  const f = r.f, k = Math.min(bw / f.w, h / f.h), w = f.w * k, hh = f.h * k;
  c.drawImage(r.img, f.x, f.y, f.w, f.h, cx - w / 2, cy - hh / 2, w, hh);
}
/* fillText con íconos. Respeta textAlign/textBaseline del contexto.
   o.borde: también strokeText (con el strokeStyle/lineWidth ya puestos) · o.mapa: emoji → sprite propios del modo */
function textoIco(c, txt, x, y, o) {
  const t = trozosIco(txt);
  if (sinIconos(t)) { if (o && o.borde) c.strokeText(t[0], x, y); c.fillText(t[0], x, y); return; }
  const mapa = o && o.mapa, px = pxFuente(c), al = c.textAlign, w = anchoIco(c, txt, mapa), bl = c.textBaseline;
  const x0 = al === 'center' ? x - w / 2 : al === 'right' || al === 'end' ? x - w : x;
  const cy = bl === 'middle' ? y : bl === 'top' || bl === 'hanging' ? y + px * 0.5 : bl === 'bottom' || bl === 'ideographic' ? y - px * 0.5 : y - px * 0.34;
  c.textAlign = 'left';
  for (let pasada = o && o.borde ? 0 : 1; pasada < 2; pasada++) { // primero todos los bordes, luego el relleno
    let cx = x0;
    for (const p of t) {
      if (typeof p === 'string') { if (pasada) c.fillText(p, cx, y); else c.strokeText(p, cx, y); cx += anchoTexto(c, p); continue; }
      const n = nombreIco(p, mapa), bw = cajaIco(px, n);
      if (pasada) dibujarIcono(c, n, cx + bw / 2, cy, bw - px * 0.14, px * ICO_ALTO);
      cx += bw;
    }
  }
  c.textAlign = al;
}
// Lo mismo para el HTML: imágenes (data URL) de los íconos, recordadas por nombre y alto
const _icoURL = new Map();
function icoURL(n, alto) {
  alto = alto || 48;
  const clave = n + '|' + alto;
  let u = _icoURL.get(clave);
  if (u) return u;
  if (n === 'carbon') { if (typeof navCarbon !== 'function') return ''; const c = document.createElement('canvas'), img = navCarbon(); c.width = Math.round(alto * img.width / img.height); c.height = alto; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); u = c.toDataURL(); }
  else if (n.startsWith('n:')) u = typeof navURL === 'function' ? navURL(n.slice(2), alto) : '';
  else u = spriteURL(n, alto);
  if (u) _icoURL.set(clave, u);
  return u || '';
}
const imgIco = (n, cls) => { const u = icoURL(n); return u ? `<img class="ico${cls ? ' ' + cls : ''}" src="${u}" alt="">` : ''; };
const escHTML = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// texto (con emoji o [[nombre]]) → HTML con <img class="ico">
function htmlIco(txt, mapa) {
  return trozosIco(txt).map(p => typeof p === 'string' ? escHTML(p) : imgIco(p.n || (mapa && mapa[p.k]) || ICONOS[p.k])).join('');
}
// pone el texto en un elemento solo si cambió (las etiquetas de la vista previa se piden cada cuadro)
function ponerTextoIco(el, txt, mapa) {
  if (!el || el._txt === txt) return;
  el._txt = txt; el.innerHTML = htmlIco(txt, mapa);
}
const FUENTE = '"Segoe UI", "Trebuchet MS", system-ui, sans-serif';

// ---------- Atlas de sprites ----------
let ATLAS = null, FR = {};

// Dos atlas: el de la historia (atlas) y el de la carrera (atlas_carrera). Se juntan en un solo
// lienzo (el segundo debajo del primero) para que todo el dibujo use la misma fuente.
async function cargarAtlas() {
  const imagen = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const parte = async (b64, frames, png, json) => {
    if (window[b64] && window[frames]) return { frames: window[frames], img: await imagen(window[b64]) };
    const m = await (await fetch(json)).json();
    return { frames: m.frames, img: await imagen(png) };
  };
  const a = await parte('ATLAS_B64', 'ATLAS_FRAMES', 'sprites/atlas.png', 'sprites/atlas.json');
  let b = null;
  try { b = await parte('ATLAS2_B64', 'ATLAS2_FRAMES', 'sprites/atlas_carrera.png', 'sprites/atlas_carrera.json'); } catch (e) { b = null; } // sin él, solo falla el modo carrera
  FR = { ...a.frames };
  if (!b) { ATLAS = a.img; return; }
  const c = document.createElement('canvas');
  c.width = Math.max(a.img.width, b.img.width); c.height = a.img.height + b.img.height;
  const g = c.getContext('2d');
  g.drawImage(a.img, 0, 0); g.drawImage(b.img, 0, a.img.height);
  for (const n in b.frames) FR[n] = { ...b.frames[n], y: b.frames[n].y + a.img.height };
  ATLAS = c;
}

/* Dibuja un sprite con el pie en (x, y).
   o.h: alto en px (por defecto el alto de juego del sprite) · o.k: factor de escala
   o.flip · o.rot · o.sx/o.sy (estirar/aplastar) · o.alpha
   o.centro: ancla horizontal centrada · o.medio: (x, y) es el centro del sprite */
function dibujarSprite(c, n, x, y, o) {
  const f = FR[n]; if (!f || !ATLAS) return;
  o = o || {};
  const h = (o.h || f.gh) * (o.k || 1);
  const w = h * f.w / f.h;
  c.save();
  c.translate(x, y);
  if (o.rot) c.rotate(o.rot);
  c.scale((o.flip ? -1 : 1) * (o.sx || 1), o.sy || 1);
  if (o.alpha !== undefined) c.globalAlpha *= o.alpha;
  const ax = (o.centro || o.medio) ? 0.5 : f.ax;
  c.drawImage(ATLAS, f.x, f.y, f.w, f.h, -ax * w, o.medio ? -h / 2 : -h, w, h);
  c.restore();
}
const spr = (n, x, y, o) => dibujarSprite(ctx, n, x, y, o);
const anchoDe = (n, h) => { const f = FR[n]; return f ? (h || f.gh) * f.w / f.h : 0; };

// Imagen (data URL) de un sprite para usar en el HTML
function spriteURL(n, alto) {
  const f = FR[n]; if (!f) return '';
  const h = alto || f.h, w = Math.round(h * f.w / f.h);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.drawImage(ATLAS, f.x, f.y, f.w, f.h, 0, 0, w, h);
  try { return c.toDataURL(); } catch (e) { return ''; }
}

/* =====================================================================
   AUDIO — Web Audio API: música por capítulo + efectos sintetizados
===================================================================== */
const nf = m => 440 * Math.pow(2, (m - 69) / 12); // MIDI → Hz

const TEMAS = {
  menu:    { bpm: 70, estilo: 'suave',   acordes: [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]] },
  parque:  { bpm: 88, estilo: 'arpegio', acordes: [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]] },
  cafe:    { bpm: 96, estilo: 'jazz', swing: true, acordes: [[62, 65, 69, 72], [55, 59, 62, 65], [60, 64, 67, 71], [57, 61, 64, 67]] },
  festival: { bpm: 116, estilo: 'arpegio', acordes: [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]] },
  cueva:   { bpm: 58, estilo: 'celesta', acordes: [[57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67], [52, 56, 59, 64]] },
  jefe:    { bpm: 138, estilo: 'jefe', acordes: [[45, 48, 52], [41, 45, 48], [43, 47, 50], [40, 44, 47]] },
  carrera: { bpm: 134, estilo: 'carrera', acordes: [[57, 60, 64, 69], [53, 57, 60, 65], [48, 52, 55, 60], [55, 59, 62, 67]] },
  mirador: { bpm: 64, estilo: 'celesta', acordes: [[53, 57, 60, 64], [57, 60, 64, 67], [50, 53, 57, 60], [58, 62, 65, 69]] },
  final:   { bpm: 74, estilo: 'arpegio', acordes: [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]] },
};

// "Nuestra canción": 5 frases, una por cada nota recuperada en el capítulo 2
const CANCION = [
  [76, 79, 81, 79], [76, 74, 72, 74], [76, 79, 84, 83], [81, 79, 76, 79], [77, 76, 74, 72],
];
const ACORDES_CANCION = [[48, 60, 64, 67], [45, 57, 60, 64], [41, 53, 57, 60], [43, 55, 59, 62], [48, 60, 64, 67]];

const AudioSys = {
  ctx: null, muted: false, master: null, musica: null, sfx: null, timer: null, cancion: null,
  tema: null, temaNombre: '', paso: 0, nextT: 0, lluviaNodo: null, volMusica: 0.42,

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 1;
    this.musica = this.ctx.createGain(); this.musica.gain.value = this.volMusica;
    this.sfx = this.ctx.createGain(); this.sfx.gain.value = 0.85;
    this.musica.connect(this.master); this.sfx.connect(this.master);
    this.master.connect(this.ctx.destination);
    // eco suave para la música
    const eco = this.ctx.createDelay(); eco.delayTime.value = 0.28;
    const fb = this.ctx.createGain(); fb.gain.value = 0.22;
    const ecoVol = this.ctx.createGain(); ecoVol.gain.value = 0.3;
    this.musica.connect(eco); eco.connect(fb); fb.connect(eco); eco.connect(ecoVol); ecoVol.connect(this.master);
    this.timer = setInterval(() => this.programar(), 40);
    if (this.temaNombre) this.musicaTema(this.temaNombre, true);
  },
  alternarSilencio() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 1;
    return this.muted;
  },
  atenuar(f) { // baja la música durante diálogos
    if (!this.ctx) return;
    this.musica.gain.setTargetAtTime(this.volMusica * f, this.ctx.currentTime, 0.25);
  },

  // ---- instrumentos ----
  nota(f, dur, tipo, vol, dest, cuando, glide) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + (cuando || 0);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = tipo || 'sine'; o.frequency.setValueAtTime(f, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfx);
    o.start(t); o.stop(t + dur + 0.05);
  },
  ruido(dur, vol, frec, tipoFiltro, cuando, dest) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + (cuando || 0);
    const n = this.ctx.createBufferSource();
    const buf = this.ctx.createBuffer(1, Math.max(1, Math.floor(this.ctx.sampleRate * dur)), this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    n.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = tipoFiltro || 'lowpass'; f.frequency.value = frec || 800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f); f.connect(g); g.connect(dest || this.sfx);
    n.start(t);
  },
  // saxofón: diente de sierra filtrado con vibrato
  saxo(f, dur, cuando, vol, dest) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + (cuando || 0);
    const o = this.ctx.createOscillator(), lfo = this.ctx.createOscillator(), lg = this.ctx.createGain();
    const fil = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.97, t); o.frequency.linearRampToValueAtTime(f, t + 0.06);
    lfo.frequency.value = 5.2; lg.gain.value = f * 0.012; lfo.connect(lg); lg.connect(o.frequency);
    fil.type = 'lowpass'; fil.frequency.setValueAtTime(900, t); fil.frequency.linearRampToValueAtTime(1900, t + 0.08); fil.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.1, t + 0.05);
    g.gain.setValueAtTime(vol || 0.1, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fil); fil.connect(g); g.connect(dest || this.sfx);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  },
  // piano: triángulo + armónico con caída rápida
  piano(f, dur, cuando, vol, dest) {
    this.nota(f, dur, 'triangle', vol || 0.14, dest, cuando);
    this.nota(f * 2, dur * 0.6, 'sine', (vol || 0.14) * 0.35, dest, cuando);
  },

  // ---- efectos ----
  sfxSalto(tipo) { tipo === 'ella' ? this.nota(440, 0.2, 'triangle', 0.12, null, 0, 880) : this.nota(260, 0.16, 'square', 0.08, null, 0, 520); },
  sfxAterrizaPesado() { this.ruido(0.12, 0.18, 260); this.nota(90, 0.1, 'sine', 0.2, null, 0, 50); },
  sfxMoneda() { this.nota(988, 0.08, 'square', 0.06); this.nota(1319, 0.14, 'square', 0.06, null, 0.06); },
  sfxCorazon() { this.nota(880, 0.12, 'sine', 0.2); this.nota(1320, 0.18, 'sine', 0.16, null, 0.07); },
  sfxColec(i) { const p = [72, 74, 76, 79, 81][i % 5]; this.piano(nf(p + 12), 0.6, 0, 0.16); this.nota(nf(p + 24), 0.5, 'sine', 0.08, null, 0.08); },
  sfxRecuerdo() { [72, 76, 79, 84, 88].forEach((m, i) => this.nota(nf(m), 0.5, 'sine', 0.12, null, i * 0.07)); },
  sfxDanio() { this.nota(220, 0.25, 'sawtooth', 0.14, null, 0, 90); this.ruido(0.2, 0.08, 500); },
  sfxCaida() { this.nota(800, 0.6, 'sine', 0.12, null, 0, 160); },
  sfxSaxo() { [67, 70, 72].forEach((m, i) => this.saxo(nf(m), 0.26, i * 0.08, 0.09)); },
  sfxTecla(i) { const m = [72, 76, 79, 84, 88][clamp(i, 0, 4)]; this.piano(nf(m), 0.7, 0, 0.15); },
  sfxPiano() { [60, 64, 67, 72].forEach((m, i) => this.piano(nf(m), 0.9, i * 0.09, 0.12)); },
  sfxArmonizar() { this.nota(1046, 0.3, 'sine', 0.12); this.nota(1568, 0.4, 'sine', 0.08, null, 0.05); this.nota(784, 0.3, 'triangle', 0.08); },
  sfxRebote() { this.nota(180, 0.3, 'sine', 0.2, null, 0, 620); },
  sfxBafle() { this.nota(55, 0.35, 'sine', 0.45, null, 0, 40); this.ruido(0.15, 0.12, 180); this.nota(330, 0.3, 'square', 0.04, null, 0.02, 660); },
  sfxCaja() { this.nota(330, 0.08, 'square', 0.08); this.nota(660, 0.1, 'square', 0.06, null, 0.05); },
  sfxViento() { this.ruido(0.9, 0.1, 900, 'bandpass'); this.ruido(0.6, 0.06, 1800, 'bandpass', 0.2); },
  sfxBandera() { [72, 76, 79, 84].forEach((m, i) => this.nota(nf(m), 0.25, 'triangle', 0.12, null, i * 0.07)); },
  sfxLadrido() { [0, 0.16].forEach(w => { this.nota(520, 0.09, 'square', 0.05, null, w, 300); this.ruido(0.07, 0.08, 1200, 'bandpass', w); }); },
  sfxLlave() { [84, 88, 91, 96].forEach((m, i) => this.nota(nf(m), 0.3, 'sine', 0.1, null, i * 0.06)); },
  sfxReja() { this.ruido(0.8, 0.1, 300); this.nota(120, 0.8, 'sawtooth', 0.04, null, 0, 70); },
  sfxEstrella() { [72, 76, 79, 84, 88, 91].forEach((m, i) => this.nota(nf(m), 0.18, 'square', 0.05, null, i * 0.04)); },
  sfxCafe() { this.nota(300, 0.25, 'sine', 0.1, null, 0, 700); this.ruido(0.2, 0.04, 2000, 'highpass'); },
  sfxBlip(tipo) { tipo === 'he' ? this.nota(300, 0.04, 'square', 0.02) : tipo === 'ella' ? this.nota(560, 0.04, 'triangle', 0.035) : this.nota(440, 0.03, 'sine', 0.02); },
  sfxPop() { this.nota(660, 0.12, 'sine', 0.12, null, 0, 990); },
  sfxVictoria() {
    [72, 76, 79, 84].forEach((m, i) => this.nota(nf(m), 0.4, 'triangle', 0.16, null, i * 0.14));
    [72, 76, 79].forEach(m => this.nota(nf(m), 1.2, 'sine', 0.08, null, 0.62));
  },
  sfxGameOver() { [67, 64, 60, 55].forEach((m, i) => this.nota(nf(m), 0.4, 'triangle', 0.14, null, i * 0.22)); },
  sfxAplausos() { for (let i = 0; i < 40; i++) this.ruido(0.05, azar(0.03, 0.08), azar(1500, 4000), 'bandpass', azar(0, 2.2)); },
  sfxFuego() { this.ruido(0.5, 0.12, 600); this.nota(azar(600, 1200), 0.4, 'sine', 0.05, null, 0.05, 300); },
  // ---- monstruos y obstáculos nuevos ----
  sfxTambor() { this.nota(110, 0.3, 'sine', 0.4, null, 0, 55); this.ruido(0.18, 0.14, 300); this.nota(660, 0.12, 'square', 0.03, null, 0.02, 990); },
  sfxPlatillo() { this.ruido(0.45, 0.05, 7000, 'highpass'); this.ruido(0.3, 0.04, 4000, 'bandpass', 0.04); },
  sfxTic(fuerte) { this.nota(fuerte ? 1760 : 1320, 0.04, 'square', 0.025); },
  sfxAcordeon() { [57, 60, 64].forEach(m => { this.nota(nf(m), 0.7, 'sawtooth', 0.025); this.nota(nf(m) * 1.01, 0.7, 'sawtooth', 0.02); }); this.ruido(0.6, 0.04, 900, 'bandpass'); },
  sfxMaracas() { [0, 0.12, 0.24].forEach(w => this.ruido(0.06, 0.06, 6000, 'highpass', w)); },
  sfxTuba() { this.saxo(nf(36), 0.45, 0, 0.12); this.nota(nf(36), 0.4, 'square', 0.04); },
  sfxMurcielago() { this.nota(2400, 0.08, 'sine', 0.04, null, 0, 1800); this.nota(2600, 0.08, 'sine', 0.03, null, 0.1, 2000); },
  sfxGolpeDuro() { this.nota(160, 0.18, 'square', 0.08, null, 0, 80); [72, 76].forEach((m, i) => this.nota(nf(m), 0.12, 'triangle', 0.06, null, i * 0.05)); },
  sfxTeclaCruje() { this.nota(nf(84), 0.15, 'triangle', 0.08); this.nota(nf(83), 0.25, 'triangle', 0.06, null, 0.08); },
  sfxLava() { this.ruido(0.35, 0.14, 500); this.nota(300, 0.3, 'sawtooth', 0.05, null, 0, 900); },
  sfxPortal() { [60, 67, 72, 79, 84].forEach((m, i) => this.nota(nf(m), 0.3, 'sine', 0.08, null, i * 0.04, nf(m) * 1.5)); },
  sfxRisa() { [0, 0.15, 0.3, 0.45].forEach((w, i) => this.nota(nf(62 - i), 0.12, 'sawtooth', 0.06, null, w, nf(58 - i))); },
  sfxBatuta() { this.nota(1600, 0.18, 'sine', 0.06, null, 0, 400); this.ruido(0.15, 0.05, 3000, 'bandpass'); },
  sfxGolpeJefe() { this.nota(90, 0.4, 'sine', 0.35, null, 0, 45); [76, 72, 67].forEach((m, i) => this.nota(nf(m), 0.18, 'square', 0.05, null, i * 0.07)); },
  // Toca "nuestra canción": las frases con nota recuperada suenan completas (saxo + piano)
  tocarCancion(recuperadas) {
    if (!this.ctx) return 7;
    this.pararCancion();
    const sal = this.cancion = this.ctx.createGain(); sal.connect(this.sfx); // salida propia: se puede cortar al saltar la escena
    const d = 0.36;
    CANCION.forEach((frase, fi) => {
      const base = fi * d * 4;
      ACORDES_CANCION[fi].forEach(m => this.piano(nf(m), d * 4, base, 0.06, sal));
      frase.forEach((m, ni) => {
        const w = base + ni * d;
        if (recuperadas[fi]) { this.saxo(nf(m - 12), d * 0.95, w, 0.07, sal); this.piano(nf(m), d * 1.2, w, 0.12, sal); }
        else this.piano(nf(m), d * 0.9, w, 0.06, sal);
      });
    });
    return CANCION.length * d * 4;
  },
  // ---- carrera de karts ----
  sfxCuenta(ya) { if (ya) { this.nota(880, 0.55, 'square', 0.09); this.nota(1320, 0.65, 'sine', 0.07, null, 0.02); } else this.nota(440, 0.18, 'square', 0.08); },
  sfxHop() { this.nota(320, 0.13, 'triangle', 0.08, null, 0, 700); },
  sfxCajaItem() { [76, 80, 84, 88, 91].forEach((m, i) => this.nota(nf(m), 0.13, 'square', 0.045, null, i * 0.05)); },
  sfxRuleta() { this.nota(azar(800, 1300), 0.04, 'square', 0.022); },
  sfxTurboKart() { this.ruido(0.8, 0.09, 2400, 'bandpass'); this.nota(180, 0.7, 'sawtooth', 0.05, null, 0, 900); },
  sfxChoqueKart() { this.nota(130, 0.25, 'square', 0.12, null, 0, 50); this.ruido(0.25, 0.12, 700); },
  sfxGiroKart() { this.nota(760, 0.75, 'sawtooth', 0.06, null, 0, 140); this.ruido(0.55, 0.06, 1800, 'bandpass'); },
  sfxChispa(n) { this.nota(nf(80 + n * 5), 0.1, 'square', 0.04); },
  sfxVuelta(ultima) { (ultima ? [72, 76, 79, 84, 88, 91] : [72, 76, 79, 84]).forEach((m, i) => this.nota(nf(m), 0.16, 'triangle', 0.1, null, i * 0.07)); },
  sfxMeta() { [72, 72, 79, 76, 79, 84, 88].forEach((m, i) => this.nota(nf(m), i === 6 ? 0.9 : 0.2, 'triangle', 0.12, null, i * 0.14)); [60, 64, 67].forEach(m => this.nota(nf(m), 1.2, 'sine', 0.06, null, 0.9)); },
  sfxEscudoKart() { this.nota(560, 0.35, 'sine', 0.1, null, 0, 1400); this.nota(840, 0.3, 'triangle', 0.06, null, 0.06, 1680); },
  sfxOnda() { this.nota(1300, 0.35, 'sine', 0.08, null, 0, 260); this.ruido(0.2, 0.05, 3000, 'bandpass'); },
  // motor del kart: dos osciladores filtrados cuyo tono sube con la velocidad
  motorKart(on) {
    if (!this.ctx) return;
    if (on && !this.motorNodo) {
      const o1 = this.ctx.createOscillator(), o2 = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0;
      o1.connect(f); o2.connect(f); f.connect(g); g.connect(this.sfx); o1.start(); o2.start();
      this.motorNodo = { o1, o2, f, g };
    } else if (!on && this.motorNodo) {
      const n = this.motorNodo; this.motorNodo = null;
      n.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      setTimeout(() => { try { n.o1.stop(); n.o2.stop(); } catch (e) { /* ya detenido */ } }, 400);
    }
  },
  motorKartVel(v, extra) {
    const n = this.motorNodo; if (!n) return;
    const t = this.ctx.currentTime, f0 = 52 + v * 125 + (extra || 0) * 40;
    n.o1.frequency.setTargetAtTime(f0, t, 0.05); n.o2.frequency.setTargetAtTime(f0 * 1.007, t, 0.05);
    n.f.frequency.setTargetAtTime(330 + v * 950, t, 0.05); n.g.gain.setTargetAtTime(0.022 + v * 0.026, t, 0.08);
  },
  // Serenata del capítulo 1: el saxo toca el comienzo de "nuestra canción"
  serenata() {
    if (!this.ctx) return 3;
    this.pararCancion();
    const sal = this.cancion = this.ctx.createGain(); sal.connect(this.sfx);
    const d = 0.4;
    [0, 1].forEach(fi => {
      const base = fi * d * 4;
      ACORDES_CANCION[fi].forEach(m => this.piano(nf(m), d * 4, base, 0.045, sal));
      CANCION[fi].forEach((m, ni) => this.saxo(nf(m - 12), d * (ni === 3 && fi === 1 ? 1.6 : 0.95), base + ni * d, 0.11, sal));
    });
    return 2 * d * 4 + 0.3;
  },
  pararCancion() {
    const g = this.cancion; if (!g) return;
    this.cancion = null;
    g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    setTimeout(() => g.disconnect(), 500);
  },

  // ---- música ----
  musicaTema(nombre, forzar) {
    if (this.temaNombre === nombre && !forzar) return;
    this.temaNombre = nombre;
    this.tema = TEMAS[nombre] || null;
    this.paso = 0;
    if (this.ctx) this.nextT = this.ctx.currentTime + 0.15;
    this.lluvia(nombre === 'cafe');
  },
  programar() {
    if (!this.ctx || !this.tema) return;
    const tm = this.tema, corchea = 60 / tm.bpm / 2;
    if (this.nextT < this.ctx.currentTime - 0.05) this.nextT = this.ctx.currentTime + 0.05;
    while (this.nextT < this.ctx.currentTime + 0.2) {
      const s = this.paso, b = s % 8, ch = tm.acordes[Math.floor(s / 8) % tm.acordes.length];
      const w = this.nextT - this.ctx.currentTime, M = this.musica;
      if (tm.estilo === 'arpegio' || tm.estilo === 'suave') {
        if (b === 0) { this.nota(nf(ch[0] - 12), corchea * 7, 'sine', 0.22, M, w); ch.forEach(m => this.nota(nf(m), corchea * 8, 'sine', 0.035, M, w)); }
        if (tm.estilo === 'arpegio' || b % 2 === 0) this.nota(nf(ch[s % ch.length] + 12), corchea * 0.9, 'triangle', 0.055, M, w);
        if (tm.estilo === 'arpegio' && (b === 2 || b === 6)) this.ruido(0.03, 0.015, 6000, 'highpass', w, M);
      } else if (tm.estilo === 'jazz') {
        if (b % 2 === 0) this.nota(nf(ch[[0, 2, 1, 3][b / 2] % ch.length] - 12), corchea * 1.8, 'triangle', 0.17, M, w);
        if (b === 3 || b === 6) ch.forEach(m => this.piano(nf(m), corchea * 1.3, w, 0.035, M));
        if (b % 2 === 0) this.ruido(0.06, 0.012, 4500, 'highpass', w, M);
        if (s % 32 === 28) [0, 1, 2].forEach(i => this.saxo(nf(ch[i] + 12), corchea * 0.9, w + i * corchea, 0.035, M));
      } else if (tm.estilo === 'jefe') { // bajo insistente, acordes cortados y la "risa" del Director
        this.nota(nf(ch[0] - 12 + (b % 2 ? 12 : 0)), corchea * 0.8, 'square', 0.07, M, w);
        if (b === 0 || b === 3 || b === 6) ch.forEach(m => this.nota(nf(m + 12), corchea * 0.5, 'sawtooth', 0.025, M, w));
        if (b % 2 === 0) this.ruido(0.05, b % 4 === 0 ? 0.08 : 0.03, b % 4 === 0 ? 180 : 5000, b % 4 === 0 ? 'lowpass' : 'highpass', w, M);
        if (s % 32 === 24) [0, 1, 2, 1].forEach((k, i) => this.nota(nf(ch[k] + 24), corchea * 0.7, 'triangle', 0.04, M, w + i * corchea * 0.5));
      } else if (tm.estilo === 'carrera') { // bombo, bajo corrido, arpegio y el saxo tocando "nuestra canción"
        if (b % 2 === 0) this.nota(150, 0.13, 'sine', 0.2, M, w, 46);
        if (b === 2 || b === 6) { this.ruido(0.1, 0.07, 1900, 'bandpass', w, M); this.nota(200, 0.07, 'triangle', 0.05, M, w, 120); }
        if (b % 2 === 1) this.ruido(0.03, 0.03, 7500, 'highpass', w, M);
        this.nota(nf(ch[0] - 12 + (b === 3 || b === 7 ? 12 : 0)), corchea * 0.8, 'sawtooth', 0.07, M, w);
        this.nota(nf(ch[(s * 3) % ch.length] + 12), corchea * 0.55, 'square', 0.022, M, w);
        if (s % 4 === 0 && Math.floor(s / 16) % 8 < 5) this.saxo(nf(CANCION[Math.floor(s / 16) % 8][(s % 16) / 4]), corchea * 3.4, w, 0.05, M);
      } else if (tm.estilo === 'celesta') {
        if (b === 0) ch.forEach(m => this.nota(nf(m), corchea * 8.5, 'sine', 0.03, M, w));
        if (b === 0 || b === 3 || b === 5) {
          const m = ch[(s * 3) % ch.length] + 24;
          this.nota(nf(m), 1.3, 'sine', 0.045, M, w); this.nota(nf(m), 1.0, 'sine', 0.018, M, w + 0.36);
        }
      }
      this.paso++;
      this.nextT += tm.swing ? (s % 2 === 0 ? corchea * 1.3 : corchea * 0.7) : corchea;
    }
  },
  lluvia(on) {
    if (!this.ctx) return;
    if (on && !this.lluviaNodo) {
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const n = this.ctx.createBufferSource(); n.buffer = buf; n.loop = true;
      const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.6;
      const g = this.ctx.createGain(); g.gain.value = 0.035;
      n.connect(f); f.connect(g); g.connect(this.master); n.start();
      this.lluviaNodo = { n, g };
    } else if (!on && this.lluviaNodo) {
      try { this.lluviaNodo.n.stop(); } catch (e) { /* ya detenido */ }
      this.lluviaNodo = null;
    }
  },
};

/* =====================================================================
   ENTRADA — teclado, táctil y clic
===================================================================== */
const ACCIONES = {
  izq: ['ArrowLeft', 'KeyA'], der: ['ArrowRight', 'KeyD'], abajo: ['ArrowDown', 'KeyS'],
  salto: ['Space', 'KeyW', 'ArrowUp'], poder: ['KeyE', 'KeyZ', 'KeyX'],
  avanzar: ['Space', 'Enter', 'NumpadEnter', 'KeyE', 'KeyZ'], pausa: ['KeyP', 'Escape'], saltarEscena: ['Escape'],
};
const teclas = {}, pulsos = {};
function marcarPulso(code) { for (const a in ACCIONES) if (ACCIONES[a].includes(code)) pulsos[a] = true; }
window.addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (!e.repeat) marcarPulso(e.code);
  teclas[e.code] = true;
});
window.addEventListener('keyup', e => { teclas[e.code] = false; });
window.addEventListener('blur', () => { for (const k in teclas) teclas[k] = false; });
const tecla = a => ACCIONES[a].some(k => teclas[k]);
const tomar = a => { if (pulsos[a]) { pulsos[a] = false; return true; } return false; };
const limpiarPulsos = () => { for (const k in pulsos) pulsos[k] = false; };

// Controles táctiles (botones HTML con sprites; esTactil está arriba, con el ajuste de pantalla)
function enlazarBoton(id, code) {
  const el = document.getElementById(id);
  const on = e => { e.preventDefault(); if (!teclas[code]) marcarPulso(code); teclas[code] = true; el.classList.add('pressed'); };
  const off = e => { e.preventDefault(); teclas[code] = false; el.classList.remove('pressed'); };
  el.addEventListener('touchstart', on, { passive: false });
  el.addEventListener('touchend', off, { passive: false });
  el.addEventListener('touchcancel', off, { passive: false });
  el.addEventListener('mousedown', on);
  el.addEventListener('mouseup', off);
  el.addEventListener('mouseleave', off);
}
// Cruceta táctil: la tecla activa depende de dónde está el dedo (↑ también salta)
(function () {
  const pad = document.getElementById('tPad');
  const zonas = [...pad.querySelectorAll('i')];
  const dedos = new Map(); // pointerId -> códigos de tecla
  const codigoEn = (x, y) => {
    const r = pad.getBoundingClientRect();
    const u = (x - r.left) / r.width - 0.5, v = (y - r.top) / r.height - 0.5;
    if (Math.abs(u) < 0.1 && Math.abs(v) < 0.1) return []; // centro muerto
    // 8 direcciones: en las diagonales de arriba se corre y se salta a la vez
    const sector = (Math.round(Math.atan2(v, u) / (Math.PI / 4)) + 8) % 8; // 0 der, 2 abajo, 4 izq, 6 arriba
    return [['ArrowRight'], ['ArrowRight'], ['ArrowDown'], ['ArrowLeft'], ['ArrowLeft'], ['ArrowLeft', 'ArrowUp'], ['ArrowUp'], ['ArrowRight', 'ArrowUp']][sector];
  };
  const aplicar = () => {
    const activos = new Set([...dedos.values()].flat());
    for (const z of zonas) {
      const k = z.dataset.k, on = activos.has(k);
      if (on && !teclas[k]) marcarPulso(k);
      teclas[k] = on; z.classList.toggle('on', on);
    }
  };
  pad.addEventListener('pointerdown', e => { e.preventDefault(); pad.setPointerCapture(e.pointerId); dedos.set(e.pointerId, codigoEn(e.clientX, e.clientY)); aplicar(); });
  pad.addEventListener('pointermove', e => { if (!dedos.has(e.pointerId)) return; dedos.set(e.pointerId, codigoEn(e.clientX, e.clientY)); aplicar(); });
  const soltar = e => { dedos.delete(e.pointerId); aplicar(); };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(ev, soltar);
})();
enlazarBoton('tJump', 'Space');
enlazarBoton('tPower', 'KeyE');
// tocar / hacer clic en el canvas avanza diálogos
cv.addEventListener('pointerdown', () => { pulsos.avanzar = true; });
// evita que el navegador desplace o haga zoom mientras se juega; las pantallas (menú, pausa…) sí se pueden desplazar
document.getElementById('wrap').addEventListener('touchmove', e => { if (!e.target.closest('.screen')) e.preventDefault(); }, { passive: false });

/* Dejar el dedo presionado NO debe seleccionar texto, abrir el menú de "guardar imagen"
   ni arrastrar los dibujos (pasa sobre todo en iPhone y Android al mantener un botón). */
for (const ev of ['contextmenu', 'selectstart', 'dragstart']) document.addEventListener(ev, e => e.preventDefault());
// en iOS, el pellizco y el doble toque hacen zoom aunque el viewport lo prohíba
for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
// los controles táctiles nunca dejan pasar el toque al navegador (lupa, selección, desplazamiento)
document.getElementById('touchControls').addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
// si algo quedó seleccionado (p. ej. tras un toque largo), se limpia
document.addEventListener('selectionchange', () => { const s = window.getSelection && window.getSelection(); if (s && s.rangeCount && !s.isCollapsed) s.removeAllRanges(); });

// Vibración corta al recibir daño (solo teléfonos que la permiten)
function vibrar(ms) {
  if (!esTactil || !navigator.vibrate) return;
  try { navigator.vibrate(ms); } catch (e) { /* sin vibración */ }
}

/* =====================================================================
   PARTÍCULAS (coordenadas de mundo; "pantalla: true" para fijas)
===================================================================== */
let PART = [];
function emitir(x, y, sp, n, o) {
  o = o || {};
  for (let i = 0; i < n; i++) {
    PART.push({
      x, y, sp, txt: o.txt, color: o.color, pantalla: !!o.pantalla,
      vx: (o.vx || 0) + (Math.random() - 0.5) * (o.disp !== undefined ? o.disp : 3.4),
      vy: (o.vy !== undefined ? o.vy : -1) - Math.random() * (o.subir !== undefined ? o.subir : 3),
      g: o.g !== undefined ? o.g : 0.05,
      vida: 1, dec: o.dec || (0.012 + Math.random() * 0.012),
      h: o.h || (12 + Math.random() * 10),
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * (o.giro !== undefined ? o.giro : 0.1),
    });
  }
}
function textoFlotante(x, y, txt, color) { emitir(x, y, 'texto', 1, { txt, color: color || '#ffe37a', disp: 0, vy: -1.4, subir: 0, g: 0, dec: 0.018 }); }
function actualizarParticulas() {
  for (const p of PART) { p.x += p.vx; p.y += p.vy; p.vy += p.g; p.rot += p.vr; p.vida -= p.dec; }
  PART = PART.filter(p => p.vida > 0);
  if (PART.length > 400) PART.splice(0, PART.length - 400);
}
function dibujarParticulas(camX) {
  for (const p of PART) {
    const x = p.pantalla ? p.x : p.x - camX;
    if (x < -60 || x > W + 60) continue;
    const a = clamp(p.vida, 0, 1);
    if (p.sp === 'texto') {
      ctx.save(); ctx.globalAlpha = a; ctx.font = `bold 16px ${FUENTE}`; ctx.textAlign = 'center';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(40,10,40,.8)'; ctx.fillStyle = p.color; textoIco(ctx, p.txt, x, p.y, { borde: true });
      ctx.restore();
    } else if (p.sp === 'circulo') {
      ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = p.color || '#fff';
      ctx.beginPath(); ctx.arc(x, p.y, p.h * 0.25, 0, 7); ctx.fill(); ctx.restore();
    } else spr(p.sp, x, p.y, { h: p.h, medio: true, rot: p.rot * 0.3, alpha: a });
  }
}
