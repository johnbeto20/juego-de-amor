'use strict';
/* =====================================================================
   REGALOS DE NAVIDAD — atrapa todos los regalos que puedas antes de que
   se acabe el tiempo. El premio final: la compañía de quien te espera.
   (Todos los nombres globales de este archivo llevan "nav"/"Nav" para no
   chocar con los de la historia y la carrera: los scripts comparten ámbito.)
===================================================================== */

/* ---------- Atlas navideño (sprites/atlas_navidad_data.js, generado con cortar_navidad.js) ---------- */
let NAV_IMG = null;
const NAV_FR = window.NAV_FRAMES || {};
const navListo = new Promise(res => {
  if (!window.NAV_B64) { res(false); return; }
  const i = new Image();
  i.onload = () => { NAV_IMG = i; res(true); };
  i.onerror = () => res(false);
  i.src = window.NAV_B64;
});
/* Dibuja un sprite navideño con el pie en (x, y).
   o.h: alto · o.esc: escala sobre el tamaño original · o.flip · o.rot · o.alpha · o.medio: (x, y) es el centro */
function navSpr(g, n, x, y, o) {
  const f = NAV_FR[n]; if (!f || !NAV_IMG) return;
  o = o || {};
  const h = o.h || f.h * (o.esc || 1), w = h * f.w / f.h;
  g.save();
  g.translate(x, y);
  if (o.rot) g.rotate(o.rot);
  if (o.flip || o.sx || o.sy) g.scale((o.flip ? -1 : 1) * (o.sx || 1), o.sy || 1);
  if (o.alpha !== undefined) g.globalAlpha *= o.alpha;
  g.drawImage(NAV_IMG, f.x, f.y, f.w, f.h, -w / 2, o.medio ? -h / 2 : -h, w, h);
  g.restore();
}
function navURL(n, alto) {
  const f = NAV_FR[n]; if (!f || !NAV_IMG) return '';
  const h = alto || f.h, w = Math.round(h * f.w / f.h);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.drawImage(NAV_IMG, f.x, f.y, f.w, f.h, 0, 0, w, h);
  return c.toDataURL();
}
// en los textos de este modo los emoji se pintan con los sprites navideños (motor.js: textoIco)
const NAV_ICONOS = { '🎁': 'n:regalo_rojo', '⭐': 'n:estrella', '🎷': 'n:saxo', '🎹': 'n:piano', '♥': 'n:corazon', '❤': 'n:corazon', '🎵': 'n:nota_dorada' };
const navMod = (a, n) => ((a % n) + n) % n;
const navId = id => document.getElementById(id);

/* =====================================================================
   MÚSICA: los villancicos de audios/villancicos (se pueden cambiar en cualquier momento)
===================================================================== */
const VILLANCICOS = ['01 - Burrito sabanero.mp3', '02 - Zagalillos del valle.mp3', '03 - Antón tiruriruriru.mp3', '04 - Campana sobre campana.mp3',
  '05 - Los peces en el río.mp3', '06 - Pastores venid.mp3', '07 - A la nanita nana.mp3', '08 - Tutaina.mp3', '09 - A la nanita nana (versión 2).mp3',
  '10 - El tamborilero.mp3', '11 - Zagalillos del valle (versión 2).mp3', '12 - Arre borriquito.mp3', '13 - Campana sobre campana (versión 2).mp3',
  '14 - Antón tiruriruriru (versión 2).mp3', '15 - Vuelve a casa por Navidad.mp3', '16 - Luces en las calles.mp3', '17 - Jingle Bells.mp3',
  '18 - Feliz Navidad.mp3', '19 - Saludos traemos (We Wish You).mp3', '20 - Esta noche es Nochebuena.mp3', '21 - Más allá.mp3',
  '22 - Gloria in excelsis Deo.mp3', '23 - Los pastorcitos buenos.mp3', '24 - Acompáñame, vamos a Belén.mp3',
  '25 - Las antiguas melodías (Deck the Halls).mp3', '26 - Oh Navidad.mp3', '27 - La pandilla de los pillos.mp3', '28 - Venimos a adorarte.mp3',
  '29 - Te deseamos felicidad.mp3'];
const CARPETA_VILLANCICOS = 'audios/villancicos/';

const MusicaNav = {
  audio: null, i: 17, sonando: false, vol: 0.8, fallos: 0,
  nombre(i) { return VILLANCICOS[i].replace(/\.mp3$/i, '').replace(/^\d+\s*-\s*/, ''); },
  crear() {
    if (this.audio) return;
    const a = this.audio = new Audio();
    a.preload = 'auto';
    a.addEventListener('ended', () => this.siguiente());
    a.addEventListener('playing', () => { this.fallos = 0; });
    // si falta un archivo se salta al siguiente (sin dar vueltas para siempre si no hay ninguno)
    a.addEventListener('error', () => {
      if (!this.sonando) return;
      if (++this.fallos >= VILLANCICOS.length) { this.sonando = false; navPintarMusica('sin música'); return; }
      this.poner(this.i + 1);
    });
    try { const v = localStorage.getItem('juntos_navidad_cancion'), g = v === null ? NaN : +v; if (Number.isInteger(g) && g >= 0 && g < VILLANCICOS.length) this.i = g; } catch (e) { /* sin almacenamiento */ }
  },
  poner(i) {
    this.crear();
    this.i = navMod(i, VILLANCICOS.length);
    const a = this.audio;
    a.src = CARPETA_VILLANCICOS + encodeURIComponent(VILLANCICOS[this.i]);
    a.muted = AudioSys.muted; a.volume = this.vol;
    this.sonando = true;
    a.play().catch(() => { /* el navegador espera un toque: suena con el siguiente */ });
    navPintarMusica();
    try { localStorage.setItem('juntos_navidad_cancion', this.i); } catch (e) { /* sin almacenamiento */ }
  },
  empezar() { this.crear(); if (this.sonando && !this.audio.paused) return; this.poner(this.i); },
  siguiente() { this.poner(this.i + 1); },
  anterior() { this.poner(this.i - 1); },
  volumen(v) { this.vol = v; if (this.audio) this.audio.volume = v; },
  pausar(si) { if (!this.audio || !this.sonando) return; if (si) this.audio.pause(); else this.audio.play().catch(() => {}); },
  parar() { if (this.audio) this.audio.pause(); this.sonando = false; },
  silenciar(m) { if (this.audio) this.audio.muted = m; },
};

/* Barra de música (HTML, sobre el lienzo): ⏮  ♪ canción ▾  ⏭ — y la lista para elegir */
function navPintarMusica(txt) {
  const t = navId('musTxt'); if (!t) return;
  t.textContent = txt || MusicaNav.nombre(MusicaNav.i);
  const l = navId('musLista');
  if (l && !l.classList.contains('hidden')) for (const b of l.children) b.classList.toggle('sel', +b.dataset.i === MusicaNav.i);
}
function navAbrirLista(abrir) {
  const l = navId('musLista');
  if (abrir === undefined) abrir = l.classList.contains('hidden');
  if (abrir) {
    l.innerHTML = VILLANCICOS.map((_, i) => `<button data-i="${i}" class="${i === MusicaNav.i ? 'sel' : ''}">${i + 1}. ${MusicaNav.nombre(i)}</button>`).join('');
    l.classList.remove('hidden');
    const sel = l.querySelector('.sel'); if (sel) sel.scrollIntoView({ block: 'center' });
  } else l.classList.add('hidden');
  if (N) N.listaAbierta = abrir; // mientras se elige canción, el juego espera
}
function navColocarUI() {
  const r = cv.getBoundingClientRect(), k = r.width / W;
  const bar = navId('musicaNav'), bt = navId('navBotones');
  bar.style.left = (r.left + r.width / 2) + 'px';
  bar.style.top = (r.top + Math.max(4, 7 * k)) + 'px';
  bar.style.fontSize = clamp(14 * k, 11, 16) + 'px';
  bt.style.left = (r.left + r.width / 2) + 'px';
  bt.style.top = (r.top + 232 * k) + 'px';
}
function navMostrarUI() {
  const en = G.modo === 'navidad' && N && (G.estado === 'navidad' || G.estado === 'pausa');
  navId('musicaNav').classList.toggle('hidden', !en);
  navId('navBotones').classList.toggle('hidden', !(en && G.estado === 'navidad' && N.fase === 'final' && N.fin.listo));
  if (!en) navAbrirLista(false);
  if (en) navColocarUI();
}
(function () {
  navId('musAnt').addEventListener('click', e => { e.stopPropagation(); MusicaNav.anterior(); });
  navId('musSig').addEventListener('click', e => { e.stopPropagation(); MusicaNav.siguiente(); });
  navId('musNombre').addEventListener('click', e => { e.stopPropagation(); navAbrirLista(); });
  navId('musLista').addEventListener('click', e => {
    e.stopPropagation();
    const b = e.target.closest('button'); if (!b) return;
    MusicaNav.poner(+b.dataset.i); navAbrirLista(false);
  });
  for (const id of ['musicaNav', 'navBotones']) navId(id).addEventListener('pointerdown', e => e.stopPropagation());
  window.addEventListener('resize', () => { if (G.modo === 'navidad') navColocarUI(); });
  // N: siguiente villancico · B: anterior
  window.addEventListener('keydown', e => {
    if (G.modo !== 'navidad' || !N || e.repeat) return;
    if (e.code === 'KeyN') MusicaNav.siguiente();
    else if (e.code === 'KeyB') MusicaNav.anterior();
  });
  // control táctil: el personaje va hacia donde está el dedo
  const xDe = e => { const r = cv.getBoundingClientRect(); return (e.clientX - r.left) / r.width * W; };
  cv.addEventListener('pointerdown', e => {
    if (!N || G.modo !== 'navidad') return;
    if (N.listaAbierta) { navAbrirLista(false); return; } // tocar fuera de la lista la cierra
    N.dedoX = xDe(e); N.dedo = true;
  });
  cv.addEventListener('pointermove', e => { if (N && N.dedo) N.dedoX = xDe(e); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) cv.addEventListener(ev, () => { if (N) N.dedo = false; });
})();

/* =====================================================================
   PERSONAJES Y OBJETOS
===================================================================== */
const PERFILES_NAV = {
  he: { poder: 'Saxo dorado', icono: 'saxo', detalle: 'John corre más rápido de un lado a otro. Si atrapa su saxo dorado, la música atrae los regalos.', estilo: 'Velocidad ●●●●● · Alcance ●●●○○' },
  ella: { poder: 'Piano dorado', icono: 'piano', detalle: 'Yerly tiene brazos de pianista: atrapa en un área más amplia. Su piano dorado atrae los regalos.', estilo: 'Velocidad ●●●●○ · Alcance ●●●●●' },
};
const PJ_NAV = {
  he: { vel: 8.6, alcance: 54, idle: 'he_idle', paso: ['he_paso', 'he_corre'], msPaso: 150, festeja: 'he_festeja', salta: 'he_salta', instrumento: 'saxo', cara: 'cara_he', cara2: 'cara_he_guino' },
  ella: { vel: 7.8, alcance: 68, idle: 'ella_guino', paso: ['ella_paso1', 'ella_paso2', 'ella_paso3', 'ella_paso4', 'ella_paso5'], msPaso: 115, festeja: 'ella_festeja', salta: 'ella_festeja', regalo: 'ella_regalo2', instrumento: 'piano', cara: 'cara_ella', cara2: 'cara_ella_feliz' },
};
const NAV_ALTO = 132;        // alto en pantalla del personaje (sprite de pie)
const NAV_REF = { he: 'he_idle', ella: 'ella_guino' };
const NAV_SUELO = 486;
const NAV_DUR = 60000;

// cuenta: regalos que suma al marcador · pts: puntos · peso: probabilidad
const TIPOS_NAV = {
  regalo_rojo:  { cuenta: 1, pts: 10, h: 46, peso: 26 },
  regalo_verde: { cuenta: 1, pts: 10, h: 46, peso: 26 },
  regalos:      { cuenta: 2, pts: 25, h: 54, peso: 11 },
  saco:         { cuenta: 5, pts: 60, h: 62, peso: 3, rapido: 1.25 },
  galleta:      { pts: 5, h: 42, peso: 5, dulce: true },
  baston:       { pts: 5, h: 44, peso: 5, dulce: true },
  media_roja:   { pts: 5, h: 42, peso: 4, dulce: true },
  media_verde:  { pts: 5, h: 42, peso: 4, dulce: true },
  estrella:     { poder: 'doble', h: 40, peso: 2.4 },
  corazon:      { tiempo: 3000, h: 36, peso: 2.4 },
  instrumento:  { poder: 'iman', h: 50, peso: 1.8 },
  carbon:       { malo: true, pts: -20, h: 34, peso: 9 },
  hielo:        { malo: true, congela: 1300, h: 44, peso: 4 },
};
const LLUVIA_REGALOS = ['regalo_rojo', 'regalo_verde', 'regalos', 'regalo_rojo', 'regalo_verde'];

// carbón dibujado a mano (no viene en la hoja): se pinta una vez al doble de resolución
let _navCarbon = null;
function navCarbon() {
  if (_navCarbon) return _navCarbon;
  const c = document.createElement('canvas'); c.width = 84; c.height = 76;
  const g = c.getContext('2d'); g.scale(2, 2);
  const pts = [[8, 22], [4, 13], [11, 5], [22, 3], [33, 8], [38, 18], [34, 30], [21, 35], [10, 32]];
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  const gr = g.createRadialGradient(15, 12, 2, 20, 19, 22); gr.addColorStop(0, '#5a5560'); gr.addColorStop(0.5, '#2a2730'); gr.addColorStop(1, '#100e14');
  g.fillStyle = gr; g.fill(); g.lineWidth = 2; g.strokeStyle = '#08070a'; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(12, 9, 3, 2); g.fillRect(25, 7, 2, 2); g.fillRect(30, 21, 2, 2);
  g.fillStyle = 'rgba(255,120,60,.55)'; g.beginPath(); g.arc(19, 25, 3, 0, 7); g.fill(); // brasa
  return (_navCarbon = c);
}
function navDibujarObjeto(g, tipo, x, y, h, rot, alpha) {
  if (tipo === 'carbon') {
    const c = navCarbon(), w = h * c.width / c.height;
    g.save(); g.translate(x, y); g.rotate(rot || 0); if (alpha !== undefined) g.globalAlpha *= alpha;
    g.drawImage(c, -w / 2, -h / 2, w, h); g.restore();
    return;
  }
  navSpr(g, tipo === 'instrumento' ? PJ_NAV[N ? N.pj : 'he'].instrumento : tipo, x, y, { h, medio: true, rot, alpha });
}

/* =====================================================================
   ESCENARIO (lo fijo se pinta una vez)
===================================================================== */
const NAV_ESTRELLAS = (() => { let s = 13; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({ length: 90 }, () => ({ x: r() * W, y: r() * 300, s: r() < 0.2 ? 2 : 1.2, f: r() * 6.28 })); })();
let _navFondo = null;
function navFondo() {
  if (_navFondo) return _navFondo;
  const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2;
  const g = c.getContext('2d'); g.scale(2, 2); g.imageSmoothingQuality = 'high';
  const cielo = g.createLinearGradient(0, 0, 0, H);
  cielo.addColorStop(0, '#0b0d2e'); cielo.addColorStop(0.45, '#232058'); cielo.addColorStop(0.75, '#4a2d6e'); cielo.addColorStop(1, '#7a4a7e');
  g.fillStyle = cielo; g.fillRect(0, 0, W, H);
  for (const e of NAV_ESTRELLAS) { g.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(e.f)); g.fillStyle = '#fffbe8'; g.fillRect(e.x, e.y, e.s, e.s); }
  g.globalAlpha = 1;
  // luna
  const lx = 345, ly = 118;
  const halo = g.createRadialGradient(lx, ly, 30, lx, ly, 130); halo.addColorStop(0, 'rgba(255,248,214,.35)'); halo.addColorStop(1, 'rgba(255,248,214,0)');
  g.fillStyle = halo; g.beginPath(); g.arc(lx, ly, 130, 0, 7); g.fill();
  g.fillStyle = '#fdf6d8'; g.beginPath(); g.arc(lx, ly, 44, 0, 7); g.fill();
  g.fillStyle = '#ebdfb8'; g.beginPath(); g.arc(lx - 13, ly - 9, 8, 0, 7); g.fill(); g.beginPath(); g.arc(lx + 14, ly + 12, 6, 0, 7); g.fill();
  // colinas nevadas lejanas y cercanas
  const colina = (base, alto, paso, col, fase) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) g.lineTo(x, base - alto * (0.55 + 0.45 * Math.sin(x / paso + fase)));
    g.lineTo(W, H); g.fill();
  };
  colina(400, 70, 130, '#5d5a9a', 0.5);
  colina(430, 50, 90, '#8a8ac4', 2.1);
  // casa, árboles, farolas y muñeco de nieve
  navSpr(g, 'casa', 760, 452, { h: 176 });
  navSpr(g, 'arbol2', 590, 462, { h: 118 });
  navSpr(g, 'arbol2', 905, 470, { h: 92 });
  navSpr(g, 'arbol2', 300, 476, { h: 158 });
  navSpr(g, 'arbol2', 60, 470, { h: 104 });
  navSpr(g, 'farol', 440, 486, { h: 110 });
  navSpr(g, 'farol', 650, 486, { h: 96 });
  navSpr(g, 'munieco_entero', 190, 490, { h: 84 });
  // suelo de nieve
  const nieve = g.createLinearGradient(0, NAV_SUELO - 14, 0, H);
  nieve.addColorStop(0, '#f4f7ff'); nieve.addColorStop(0.4, '#dfe6fb'); nieve.addColorStop(1, '#b8c2ec');
  g.fillStyle = nieve; g.beginPath(); g.moveTo(0, H);
  for (let x = 0; x <= W; x += 10) g.lineTo(x, NAV_SUELO - 8 + 5 * Math.sin(x / 47) + 3 * Math.sin(x / 13));
  g.lineTo(W, H); g.fill();
  g.fillStyle = 'rgba(255,255,255,.7)';
  for (let i = 0; i < 40; i++) { const x = (i * 97) % W, y = NAV_SUELO + 8 + (i * 37) % 44; g.fillRect(x, y, 2, 2); }
  // guirnalda de luces arriba
  const fl = NAV_FR.luces;
  if (fl) { const ancho = 64 * fl.w / fl.h * 0.62; for (let x = -10; x < W; x += ancho - 6) navSpr(g, 'luces', x + ancho / 2, 40, { h: 40 }); }
  if (NAV_IMG) _navFondo = c; // sin el atlas todavía no se guarda (le faltarían la casa y los árboles)
  return c;
}

/* =====================================================================
   PARTIDA
===================================================================== */
let N = null;
function navLeerMejor() { try { return +(localStorage.getItem('juntos_navidad_mejor') || 0) || 0; } catch (e) { return 0; } }

function iniciarNavidad() {
  ocultarPantallas();
  const pj = G.personaje, P = PJ_NAV[pj];
  G.modo = 'navidad'; G.estado = 'navidad';
  N = {
    pj, otro: otroDe(pj), P,
    fase: 'cuenta', t: 0, reloj: 0, restante: NAV_DUR, ultimaCuenta: -1, ultimoTic: 99,
    x: W / 2, vx: 0, dir: 1, animT: 0, festejaT: 0, congeladoT: 0, mareoT: 0,
    dedo: false, dedoX: null, listaAbierta: false,
    items: [], part: [], textos: [], spawnT: 700, lluviaT: 0, lluviaHecha: false,
    regalos: 0, puntos: 0, racha: 0, mejorRacha: 0, dobleT: 0, imanT: 0, shake: 0,
    aviso: null, avisoT: 0, mejor: navLeerMejor(),
    copos: Array.from({ length: 110 }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, r: i % 3 === 0 ? 2.6 : 1.5, v: i % 3 === 0 ? 1.1 : 0.6, f: Math.random() * 6.28, frente: i % 3 === 0 })),
    fin: null,
  };
  navFondo(); navCarbon();
  AudioSys.musicaTema('navidad'); // sin tema: la música la ponen los villancicos
  MusicaNav.volumen(0.8);
  MusicaNav.empezar();
  refrescarTactil(); navMostrarUI();
  limpiarPulsos();
}
function salirDeNavidad() {
  MusicaNav.parar();
  N = null;
  navMostrarUI();
}
function navAvisar(txt, ms) { N.aviso = txt; N.avisoT = ms || 1600; }
function navTexto(x, y, txt, col) { N.textos.push({ x, y, txt, col: col || '#ffe37a', vida: 1 }); }
function navChispas(x, y, n, col, o) {
  o = o || {};
  for (let i = 0; i < n; i++) {
    const an = Math.random() * Math.PI * 2, v = (o.v || 3) * (0.4 + Math.random() * 0.8);
    N.part.push({ x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v - (o.subir || 1.5), g: o.g === undefined ? 0.12 : o.g, vida: 1, dec: o.dec || 0.03, col, r: o.r || 2.5, spr: o.spr, h: o.h });
  }
}

function navElegirTipo() {
  const prog = N.reloj / NAV_DUR;
  let total = 0; const pesos = [];
  for (const [t, d] of Object.entries(TIPOS_NAV)) {
    let p = d.peso;
    if (d.malo) p *= 0.6 + prog * 0.9;           // al final hay más carbón y hielo
    if (t === 'instrumento' && N.imanT > 0) p = 0;
    if (t === 'estrella' && N.dobleT > 0) p = 0;
    pesos.push([t, p]); total += p;
  }
  let r = Math.random() * total;
  for (const [t, p] of pesos) { if ((r -= p) <= 0) return t; }
  return 'regalo_rojo';
}
function navSoltar(tipo) {
  const d = TIPOS_NAV[tipo], prog = N.reloj / NAV_DUR;
  N.items.push({
    tipo, x: 40 + Math.random() * (W - 80), y: -40, h: d.h,
    vy: (2.1 + prog * 2.3) * (0.85 + Math.random() * 0.3) * (d.rapido || 1),
    fase: Math.random() * 6.28, rot: 0, vivo: true,
  });
}

function actualizarNavidad() {
  const n = N; if (!n) return;
  if (n.listaAbierta) return;
  n.t += PASO;
  if (n.avisoT > 0) n.avisoT -= PASO;
  if (n.shake > 0) n.shake -= PASO;
  // nieve
  for (const c of n.copos) { c.y += c.v; c.x += Math.sin(n.t / 900 + c.f) * 0.35; if (c.y > H + 4) { c.y = -4; c.x = Math.random() * W; } }
  // partículas y textos
  for (const p of n.part) { p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vida -= p.dec; }
  n.part = n.part.filter(p => p.vida > 0);
  for (const t of n.textos) { t.y -= 1.1; t.vida -= 0.018; }
  n.textos = n.textos.filter(t => t.vida > 0);

  if (n.fase === 'cuenta') {
    const c = n.t < 700 ? -1 : n.t < 1500 ? 3 : n.t < 2300 ? 2 : n.t < 3100 ? 1 : 0;
    if (c !== n.ultimaCuenta) { n.ultimaCuenta = c; if (c >= 0) AudioSys.sfxCuenta(c === 0); }
    if (n.t >= 3100) { n.fase = 'juego'; navAvisar('¡Atrapa los regalos!', 1300); }
    navMoverJugador(true);
    return;
  }
  if (n.fase === 'final') { navActualizarFinal(); return; }

  if (n.fase === 'juego') {
    n.reloj += PASO; n.restante -= PASO;
    const seg = Math.ceil(n.restante / 1000);
    if (seg <= 10 && seg !== n.ultimoTic && seg > 0) { n.ultimoTic = seg; AudioSys.sfxTic(seg <= 3); }
    if (n.dobleT > 0) n.dobleT -= PASO;
    if (n.imanT > 0) n.imanT -= PASO;
    // lluvia de regalos a mitad de partida
    if (!n.lluviaHecha && n.reloj > NAV_DUR * 0.55) { n.lluviaHecha = true; n.lluviaT = 4200; navAvisar('🎁 ¡Lluvia de regalos! 🎁', 2000); AudioSys.sfxEstrella(); }
    if (n.lluviaT > 0) n.lluviaT -= PASO;
    n.spawnT -= PASO;
    if (n.spawnT <= 0) {
      if (n.lluviaT > 0) { navSoltar(LLUVIA_REGALOS[Math.floor(Math.random() * LLUVIA_REGALOS.length)]); n.spawnT = 150; }
      else { navSoltar(navElegirTipo()); n.spawnT = lerp(880, 360, n.reloj / NAV_DUR) * (0.75 + Math.random() * 0.5); }
    }
    if (n.restante <= 0) {
      n.restante = 0; n.fase = 'tiempo'; n.t = 0;
      navAvisar('¡Tiempo!', 1800); AudioSys.sfxVictoria();
    }
  }
  navMoverJugador(n.fase === 'juego');
  navMoverObjetos();
  if (n.fase === 'tiempo' && n.t > 1900) navEmpezarFinal();
}

function navMoverJugador(control) {
  const n = N, P = n.P;
  if (n.festejaT > 0) n.festejaT -= PASO;
  if (n.mareoT > 0) n.mareoT -= PASO;
  let quiere = 0;
  if (control && n.congeladoT <= 0) {
    if (tecla('izq')) quiere -= 1;
    if (tecla('der')) quiere += 1;
    if (!quiere && n.dedo && n.dedoX !== null) { const d = n.dedoX - n.x; if (Math.abs(d) > 10) quiere = clamp(d / 60, -1, 1); }
  }
  if (n.congeladoT > 0) n.congeladoT -= PASO;
  const vmax = P.vel * (n.mareoT > 0 ? 0.55 : 1);
  n.vx = acercar(n.vx, quiere * vmax, quiere ? 1.4 : 1.1);
  n.x = clamp(n.x + n.vx, 40, W - 40);
  if (n.vx > 0.3) n.dir = 1; else if (n.vx < -0.3) n.dir = -1;
  n.animT += Math.abs(n.vx) > 0.5 ? PASO : 0;
}

function navMoverObjetos() {
  const n = N, P = n.P;
  const cabeza = NAV_SUELO - NAV_ALTO - 14, pecho = NAV_SUELO - NAV_ALTO * 0.42;
  for (const it of n.items) {
    if (!it.vivo) continue;
    it.y += it.vy;
    it.x += Math.sin(n.t / 420 + it.fase) * 0.6;
    it.rot = Math.sin(n.t / 300 + it.fase) * 0.22;
    const d = TIPOS_NAV[it.tipo];
    // imán musical: los regalos y dulces se acercan
    if (n.imanT > 0 && !d.malo && it.y > 60) { const dx = n.x - it.x; if (Math.abs(dx) < 330) it.x += dx * 0.07; }
    // ¿lo atrapó?
    if (n.fase === 'juego' && it.y > cabeza && it.y < pecho && Math.abs(it.x - n.x) < P.alcance + it.h * 0.3) { it.vivo = false; navAtrapar(it, d); continue; }
    // llegó al suelo
    if (it.y > NAV_SUELO - 4) {
      it.vivo = false;
      navChispas(it.x, NAV_SUELO - 4, 6, d.malo ? 'rgba(60,55,70,.8)' : 'rgba(255,255,255,.9)', { v: 2, subir: 1.2, dec: 0.045 });
      if (d.cuenta && n.fase === 'juego') { if (n.racha >= 5) navTexto(it.x, NAV_SUELO - 30, '¡Uy! se cayó', '#ffb0c8'); n.racha = 0; }
    }
  }
  n.items = n.items.filter(it => it.vivo);
}

function navAtrapar(it, d) {
  const n = N;
  if (d.malo) {
    n.racha = 0; n.shake = 260; vibrar(60);
    if (d.congela) { n.congeladoT = d.congela; n.vx = 0; navAvisar('❄ ¡Congelado!', 1100); AudioSys.sfxTeclaCruje(); navChispas(n.x, NAV_SUELO - 70, 14, '#bfe8ff', { v: 4 }); }
    else { n.puntos = Math.max(0, n.puntos + d.pts); n.mareoT = 700; navTexto(it.x, it.y - 10, `${d.pts} ⚫`, '#c9c0d8'); AudioSys.sfxDanio(); navChispas(it.x, it.y, 10, '#3a3540', { v: 3 }); }
    return;
  }
  if (d.poder === 'doble') { n.dobleT = 7000; navAvisar('⭐ ¡Puntos dobles!', 1400); AudioSys.sfxEstrella(); navChispas(it.x, it.y, 16, '#ffe37a', { v: 4 }); return; }
  if (d.poder === 'iman') {
    n.imanT = 6500; navAvisar(n.pj === 'he' ? '🎷 ¡El saxo atrae los regalos!' : '🎹 ¡El piano atrae los regalos!', 1600);
    if (n.pj === 'he') AudioSys.sfxSaxo(); else AudioSys.sfxPiano();
    navChispas(it.x, it.y, 18, '#ffd36e', { v: 4 }); return;
  }
  if (d.tiempo) { n.restante += d.tiempo; navTexto(it.x, it.y - 10, '+3 s ♥', '#ff9ec4'); AudioSys.sfxCorazon(); navChispas(it.x, it.y, 10, '#ff7fb0', { v: 3 }); return; }
  // regalo o dulce
  n.racha++; n.mejorRacha = Math.max(n.mejorRacha, n.racha);
  const mult = Math.min(5, 1 + Math.floor(n.racha / 6)) * (n.dobleT > 0 ? 2 : 1);
  const pts = d.pts * mult;
  n.puntos += pts;
  if (d.cuenta) n.regalos += d.cuenta;
  n.festejaT = 260;
  navTexto(it.x, it.y - 12, d.cuenta > 1 ? `+${pts}  🎁×${d.cuenta}` : `+${pts}`, mult > 1 ? '#ffd36e' : '#fff6c8');
  navChispas(it.x, it.y, d.cuenta >= 5 ? 22 : 8, ['#ffe37a', '#ff8fbf', '#9ee8ff'][n.racha % 3], { v: d.cuenta >= 5 ? 5 : 3 });
  if (d.cuenta >= 5) AudioSys.sfxCajaItem(); else AudioSys.sfxColec(n.racha);
  if (n.racha > 0 && n.racha % 6 === 0) navAvisar(`¡Racha de ${n.racha}! ×${Math.min(5, 1 + n.racha / 6)}`, 1100);
}

/* ---------- Final: llega quien esperaba, con el mejor regalo ---------- */
function navEmpezarFinal() {
  const n = N;
  n.fase = 'final'; n.t = 0; n.items = []; n.dobleT = 0; n.imanT = 0; n.congeladoT = 0;
  const record = n.regalos > n.mejor;
  if (record) { try { localStorage.setItem('juntos_navidad_mejor', n.regalos); } catch (e) { /* sin almacenamiento */ } }
  const yo = NOMBRES[n.pj];
  n.fin = {
    t: 0, ox: W + 90, llegaron: false, tLlego: 0, linea: -1, chars: 0, listo: false, record, cartelY: -140, juntos: false,
    lineas: [
      `¡${yo}, atrapaste ${n.regalos} regalos${record ? ' y es un nuevo récord' : ''}! 🎁`,
      'Pero el mejor regalo de esta Navidad no cabe en ninguna caja…',
      'Tu premio es mi compañía, todo mi amor mi apoyo incondicional y un abrazo enorme. ♥',
      'Gracias por este año que ha sido maravilloso a tu lado. ¡Feliz Navidad! 🎄',
    ],
  };
  MusicaNav.volumen(0.65);
  refrescarTactil();
}
function navActualizarFinal() {
  const n = N, f = n.fin;
  f.t += PASO;
  const sep = f.juntos ? 44 : 78;
  const xa = W / 2 - sep, xb = W / 2 + sep;
  // quien juega va hacia el centro y quien esperaba entra caminando desde la derecha
  const dxA = xa - n.x;
  n.vx = Math.abs(dxA) > 3 ? Math.sign(dxA) * 4 : 0; n.x += n.vx; if (Math.abs(dxA) <= 3) n.x = xa;
  if (n.vx) { n.dir = Math.sign(n.vx); n.animT += PASO; } else n.dir = 1;
  const dxB = xb - f.ox;
  f.ovx = Math.abs(dxB) > 3 ? Math.sign(dxB) * 4.2 : 0; f.ox += f.ovx; if (Math.abs(dxB) <= 3) f.ox = xb;
  if (!f.llegaron && !n.vx && !f.ovx) {
    f.llegaron = true; f.tLlego = f.t; AudioSys.sfxCorazon();
    for (let i = 0; i < 12; i++) N.part.push({ x: W / 2, y: NAV_SUELO - 110, vx: (Math.random() - 0.5) * 5, vy: -2 - Math.random() * 3, g: 0.05, vida: 1, dec: 0.012, spr: Math.random() < 0.5 ? 'corazon' : 'corazon_rosa', h: 18 + Math.random() * 12 });
  }
  if (f.llegaron) {
    const k = clamp((f.t - f.tLlego) / 900, 0, 1);
    f.cartelY = lerp(-140, 18, 1 - Math.pow(1 - k, 3)) + (k >= 1 ? Math.sin(f.t / 500) * 3 : 0);
    if (f.linea < 0 && f.t - f.tLlego > 700) { f.linea = 0; f.chars = 0; }
    // corazones que suben entre los dos
    if (Math.random() < 0.06) N.part.push({ x: W / 2 + (Math.random() - 0.5) * 50, y: NAV_SUELO - 120, vx: (Math.random() - 0.5) * 0.8, vy: -1 - Math.random(), g: -0.005, vida: 1, dec: 0.008, spr: Math.random() < 0.5 ? 'corazon' : 'corazon_rosa', h: 14 + Math.random() * 10 });
  }
  if (f.linea >= 0) {
    const txt = f.lineas[f.linea];
    if (f.chars < txt.length) { const antes = Math.floor(f.chars); f.chars += 0.55; if (Math.floor(f.chars) !== antes && antes % 3 === 0) AudioSys.sfxBlip(n.otro); }
    if (f.linea >= 2) f.juntos = true;
    const ultima = f.linea === f.lineas.length - 1;
    if (tomar('avanzar')) {
      if (f.chars < txt.length) f.chars = txt.length;
      else if (!ultima) { f.linea++; f.chars = 0; }
    }
    if (ultima && f.chars >= txt.length && !f.listo) { f.listo = true; navMostrarUI(); AudioSys.sfxRecuerdo(); }
  } else limpiarPulsos();
}

/* =====================================================================
   DIBUJO
===================================================================== */
function navSpriteJugador() {
  const n = N, P = n.P;
  if (n.fase === 'final' && n.fin.llegaron) return Math.floor(n.fin.t / 900) % 3 === 2 ? P.idle : P.festeja;
  if (n.festejaT > 0) return P.festeja;
  if (Math.abs(n.vx) > 0.5) return P.paso[Math.floor(n.animT / P.msPaso) % P.paso.length];
  return P.idle;
}
// dibuja a un personaje a escala común (los fotogramas de distinto alto no cambian de tamaño)
function navDibujarPj(g, pj, n, x, flip, o) {
  const ref = NAV_FR[NAV_REF[pj]], f = NAV_FR[n]; if (!ref || !f) return;
  const esc = NAV_ALTO / ref.h;
  const bote = o && o.bote || 0;
  g.fillStyle = 'rgba(40,40,90,.25)'; g.beginPath(); g.ellipse(x, NAV_SUELO + 2, 34, 7, 0, 0, 7); g.fill();
  navSpr(g, n, x, NAV_SUELO + 4 - bote, { esc, flip, alpha: o && o.alpha });
}

function dibujarNavidad() {
  const n = N, g = ctx; if (!n) return;
  g.save();
  if (n.shake > 0) g.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6);
  g.drawImage(navFondo(), 0, 0, W, H);
  // estrellas que titilan y luces de la guirnalda
  g.fillStyle = '#fffbe8';
  for (let i = 0; i < NAV_ESTRELLAS.length; i += 3) { const e = NAV_ESTRELLAS[i]; g.globalAlpha = 0.5 * Math.abs(Math.sin(n.t / 600 + e.f)); g.fillRect(e.x - 0.5, e.y - 0.5, e.s + 1, e.s + 1); }
  g.globalAlpha = 1;
  // nieve de atrás
  g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath();
  for (const c of n.copos) if (!c.frente) { g.moveTo(c.x + c.r, c.y); g.arc(c.x, c.y, c.r, 0, 7); }
  g.fill();

  if (n.fase === 'final') navDibujarFinal(g);
  else {
    // objetos que caen
    for (const it of n.items) navDibujarObjeto(g, it.tipo, it.x, it.y, it.h, it.rot);
    // aura del imán
    if (n.imanT > 0) {
      const a = Math.min(1, n.imanT / 600);
      g.strokeStyle = `rgba(255,211,110,${0.45 * a})`; g.lineWidth = 3;
      for (let i = 0; i < 3; i++) { const r = 40 + ((n.t / 8 + i * 30) % 90); g.globalAlpha = a * (1 - (r - 40) / 90); g.beginPath(); g.arc(n.x, NAV_SUELO - 70, r, 0, 7); g.stroke(); }
      g.globalAlpha = 1;
    }
    const bote = Math.abs(n.vx) > 0.5 ? Math.abs(Math.sin(n.animT / n.P.msPaso * Math.PI / 2)) * 4 : 0;
    navDibujarPj(g, n.pj, navSpriteJugador(), n.x, n.dir < 0, { bote });
    if (n.congeladoT > 0) { // bloque de hielo encima
      const a = Math.min(1, n.congeladoT / 300);
      navSpr(g, 'hielo', n.x, NAV_SUELO + 8, { h: NAV_ALTO + 20, sx: 0.9, alpha: 0.72 * a });
    }
    if (n.mareoT > 0) for (let i = 0; i < 3; i++) { const an = n.t / 150 + i * 2.1; navSpr(g, 'estrella', n.x + Math.cos(an) * 26, NAV_SUELO - NAV_ALTO - 6 + Math.sin(an) * 6, { h: 14, medio: true }); }
  }
  // partículas
  for (const p of n.part) {
    g.globalAlpha = clamp(p.vida, 0, 1);
    if (p.spr) navSpr(g, p.spr, p.x, p.y, { h: p.h, medio: true });
    else { g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }
  }
  g.globalAlpha = 1;
  // nieve de adelante
  g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath();
  for (const c of n.copos) if (c.frente) { g.moveTo(c.x + c.r, c.y); g.arc(c.x, c.y, c.r, 0, 7); }
  g.fill();
  // textos flotantes
  g.textAlign = 'center'; g.font = `800 20px ${FUENTE}`; g.lineJoin = 'round';
  for (const t of n.textos) { g.globalAlpha = clamp(t.vida * 1.4, 0, 1); g.lineWidth = 4; g.strokeStyle = 'rgba(40,10,40,.85)'; g.fillStyle = t.col; textoIco(g, t.txt, t.x, t.y, { borde: true, mapa: NAV_ICONOS }); }
  g.globalAlpha = 1;
  g.restore();
  if (n.fase !== 'final') navDibujarHUD(g);
}

function navTextoBorde(g, txt, x, y, px, col, al) {
  g.font = `800 ${px}px ${FUENTE}`; g.textAlign = al || 'left'; g.lineJoin = 'round';
  g.lineWidth = Math.max(3, px / 5); g.strokeStyle = 'rgba(30,10,45,.9)'; g.fillStyle = col || '#fff';
  textoIco(g, txt, x, y, { borde: true, mapa: NAV_ICONOS });
}
function navDibujarHUD(g) {
  const n = N;
  // marcador: cara, regalos y puntos
  g.fillStyle = 'rgba(25,12,50,.62)'; rrect(g, 12, 58, 214, 70, 16); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2; g.stroke();
  navSpr(g, n.P.cara, 48, 93, { h: 58, medio: true });
  navSpr(g, 'regalo_rojo', 98, 82, { h: 26, medio: true });
  navTextoBorde(g, `${n.regalos}`, 116, 92, 26, '#ffe37a');
  navTextoBorde(g, `${n.puntos} pts`, 86, 119, 17, '#ffd9ec');
  if (n.mejor) navTextoBorde(g, `récord ${n.mejor} 🎁`, 222, 145, 13, 'rgba(255,255,255,.75)', 'right');
  // reloj
  const seg = Math.ceil(n.restante / 1000), poco = seg <= 10 && n.fase === 'juego';
  g.fillStyle = poco ? `rgba(160,20,50,${0.6 + 0.25 * Math.sin(n.t / 120)})` : 'rgba(25,12,50,.62)';
  rrect(g, W - 158, 58, 146, 54, 16); g.fill(); g.strokeStyle = 'rgba(255,255,255,.25)'; g.stroke();
  navTextoBorde(g, `⏱ ${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`, W - 85, 96, 28, poco ? '#fff' : '#bfe8ff', 'center');
  // racha y poderes
  let y = 132;
  if (n.racha >= 3) { navTextoBorde(g, `Racha ${n.racha}  ×${Math.min(5, 1 + Math.floor(n.racha / 6))}`, W - 85, y, 17, '#ffd36e', 'center'); y += 24; }
  const barra = (icono, t, total, col) => {
    navDibujarObjeto(g, icono, W - 140, y + 4, 24, 0);
    g.fillStyle = 'rgba(0,0,0,.4)'; rrect(g, W - 122, y - 3, 104, 12, 6); g.fill();
    g.fillStyle = col; rrect(g, W - 122, y - 3, 104 * clamp(t / total, 0, 1), 12, 6); g.fill();
    y += 26;
  };
  if (n.dobleT > 0) barra('estrella', n.dobleT, 7000, '#ffd36e');
  if (n.imanT > 0) barra('instrumento', n.imanT, 6500, '#ff9ecb');
  // cuenta regresiva
  if (n.fase === 'cuenta' && n.ultimaCuenta > 0) {
    const k = ((n.t - 700) % 800) / 800;
    g.save(); g.globalAlpha = 1 - k * 0.6;
    navTextoBorde(g, String(n.ultimaCuenta), W / 2, 290, 110 - k * 30, '#ffe37a', 'center');
    g.restore();
    navTextoBorde(g, `¡Atrapa todos los regalos que puedas en ${NAV_DUR / 1000} segundos!`, W / 2, 190, 20, '#fff', 'center');
    navTextoBorde(g, '⚫ carbón y ❄ hielo: ¡esquívalos!', W / 2, 218, 16, '#ffd9ec', 'center');
  }
  // avisos
  if (n.avisoT > 0 && n.aviso) {
    const a = clamp(n.avisoT / 300, 0, 1);
    g.save(); g.globalAlpha = a;
    navTextoBorde(g, n.aviso, W / 2, n.fase === 'tiempo' ? 260 : 175, n.fase === 'tiempo' ? 60 : 30, '#fff', 'center');
    g.restore();
  }
}

function navDibujarFinal(g) {
  const n = N, f = n.fin, P = n.P, O = PJ_NAV[n.otro];
  // brillo cálido detrás de la pareja
  if (f.llegaron) {
    const a = clamp((f.t - f.tLlego) / 800, 0, 1);
    const gr = g.createRadialGradient(W / 2, NAV_SUELO - 70, 10, W / 2, NAV_SUELO - 70, 220);
    gr.addColorStop(0, `rgba(255,190,220,${0.45 * a})`); gr.addColorStop(1, 'rgba(255,190,220,0)');
    g.fillStyle = gr; g.fillRect(W / 2 - 230, NAV_SUELO - 300, 460, 320);
  }
  // quien juega
  const caminaA = Math.abs(n.vx) > 0.5;
  const sprA = caminaA ? P.paso[Math.floor(n.animT / P.msPaso) % P.paso.length] : navSpriteJugador();
  navDibujarPj(g, n.pj, sprA, n.x, n.dir < 0, { bote: caminaA ? Math.abs(Math.sin(n.animT / P.msPaso * Math.PI / 2)) * 4 : 0 });
  // quien esperaba (mira hacia la izquierda), con un regalo
  const caminaB = Math.abs(f.ovx || 0) > 0.5;
  const tB = f.t;
  let sprB = caminaB ? O.paso[Math.floor(tB / O.msPaso) % O.paso.length] : (O.regalo && f.linea < 2 ? O.regalo : (f.linea >= 2 && Math.floor(tB / 1100) % 2 ? O.festeja : O.idle));
  navDibujarPj(g, n.otro, sprB, f.ox, !caminaB || f.ovx < 0, { bote: caminaB ? Math.abs(Math.sin(tB / O.msPaso * Math.PI / 2)) * 4 : 0 });
  if (!O.regalo && !caminaB && f.linea < 2) navSpr(g, 'regalos', f.ox - 28, NAV_SUELO - 42, { h: 40 }); // John trae los regalos en la mano
  // corazón grande cuando están juntos
  if (f.juntos) { const k = 1 + Math.sin(f.t / 220) * 0.08; navSpr(g, 'corazon', W / 2, NAV_SUELO - NAV_ALTO - 36, { h: 44 * k, medio: true }); }
  // cartel de Feliz Navidad
  if (f.llegaron) navSpr(g, 'feliz_navidad', W / 2, f.cartelY + 120, { h: 94 });
  // diálogo
  if (f.linea >= 0) {
    const px = 110, py = 140, pw = W - 220, ph = 84;
    g.fillStyle = 'rgba(28,12,46,.9)'; rrect(g, px, py, pw, ph, 18); g.fill();
    g.strokeStyle = 'rgba(255,158,203,.75)'; g.lineWidth = 2; g.stroke();
    const cara = f.linea === f.lineas.length - 1 ? O.cara2 : O.cara;
    navSpr(g, cara, px + 46, py + ph / 2, { h: 70, medio: true });
    g.font = `bold 15px ${FUENTE}`; g.textAlign = 'left'; g.fillStyle = n.otro === 'he' ? '#9ec0ff' : '#ff9ecb';
    g.fillText(NOMBRES[n.otro], px + 90, py + 22);
    g.font = `19px ${FUENTE}`; g.fillStyle = '#fff';
    const lineas = envolverTexto(g, f.lineas[f.linea], pw - 110);
    let resto = Math.floor(f.chars);
    lineas.forEach((ln, i) => { if (resto > 0) textoIco(g, ln.slice(0, resto), px + 90, py + 46 + i * 24, { mapa: NAV_ICONOS }); resto -= ln.length + 1; });
    const txt = f.lineas[f.linea];
    if (f.chars >= txt.length && f.linea < f.lineas.length - 1 && Math.floor(f.t / 400) % 2 === 0) {
      g.font = `bold 13px ${FUENTE}`; g.textAlign = 'right'; g.fillStyle = '#ffd36e';
      textoIco(g, modoTactil() ? 'toca para seguir ▶' : 'Espacio para seguir ▶', px + pw - 14, py + ph - 10);
    }
  }
  // resumen al terminar
  if (f.listo) {
    g.font = `bold 15px ${FUENTE}`; g.textAlign = 'center'; g.fillStyle = 'rgba(255,233,242,.92)';
    textoIco(g, `🎁 ${n.regalos} regalos · ${n.puntos} puntos · mejor racha ${n.mejorRacha}${f.record ? ' · ¡nuevo récord!' : n.mejor ? ` · récord ${n.mejor}` : ''}`, W / 2, 300, { mapa: NAV_ICONOS });
  }
}

/* =====================================================================
   MENÚ: miniatura del modo y vista previa de los personajes
===================================================================== */
function miniaturaNavidad() {
  const w = 420, h = 190, c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2;
  const g = c.getContext('2d'); g.scale(2, 2); g.imageSmoothingQuality = 'high';
  // se recorta la parte de abajo del escenario (con el suelo) al formato de la tarjeta, sin deformarlo
  const k = w / W, alto = h / k, y0 = H - alto;
  g.drawImage(navFondo(), 0, y0 * 2, W * 2, alto * 2, 0, 0, w, h);
  const suelo = (NAV_SUELO - y0) * k;
  navSpr(g, 'he_corre', 158, suelo + 4, { h: 92 });
  navSpr(g, 'ella_regalo2', 262, suelo + 4, { h: 92, flip: true });
  const caen = [['regalo_rojo', 120, 40], ['regalos', 205, 70], ['regalo_verde', 300, 30], ['estrella', 350, 92], ['baston', 70, 100], ['saco', 380, 40]];
  for (const [n, x, y] of caen) navSpr(g, n, x, y, { h: n === 'saco' ? 34 : 26, medio: true, rot: (x % 7 - 3) * 0.06 });
  navSpr(g, 'corazon', 210, suelo - 96, { h: 22, medio: true });
  g.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < 50; i++) { g.beginPath(); g.arc((i * 83) % w, (i * 47) % h, i % 4 ? 1 : 1.8, 0, 7); g.fill(); }
  return c.toDataURL();
}
function dibujarPreviaNavidad(g, pj, t) {
  const P = PJ_NAV[pj];
  g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 128, 150, 2);
  const fase = Math.floor(t / 2400) % 3;
  let n, etiqueta;
  if (fase === 0) { n = P.paso[Math.floor(t / P.msPaso) % P.paso.length]; etiqueta = 'corriendo'; }
  else if (fase === 1) { n = P.festeja; etiqueta = '¡atrapó un regalo!'; }
  else { n = P.idle; etiqueta = pj === 'he' ? '🎷 saxo dorado' : '🎹 piano dorado'; }
  const ref = NAV_FR[NAV_REF[pj]], f = NAV_FR[n];
  if (ref && f) navSpr(g, n, 75, 132, { esc: 112 / ref.h });
  // un regalo que cae y se atrapa
  const k = (t % 2400) / 2400;
  if (fase === 0) navSpr(g, 'regalo_rojo', 75 + Math.sin(t / 300) * 6, -10 + k * 70, { h: 24, medio: true, rot: Math.sin(t / 200) * 0.2 });
  else if (fase === 2) navSpr(g, P.instrumento, 118, 40 + Math.sin(t / 250) * 4, { h: 30, medio: true });
  return etiqueta;
}
