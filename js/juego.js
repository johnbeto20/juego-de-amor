'use strict';
/* =====================================================================
   JUEGO — personajes, física, poderes, objetos y dibujo del mundo
===================================================================== */
const PASO = 1000 / 60; // la lógica avanza a 60 pasos por segundo en cualquier monitor

// ---------- Cómo se mueve cada uno ----------
// Él: arranca rápido, corre más, frena en seco, cae pesado y puede barrerse.
// Ella: arranca suave (camina más tiempo antes de correr), se desliza al frenar,
//       salta más alto, cae más lento y puede planear.
const PJ = {
  he: {
    w: 40, h: 88, hAgachado: 54, hBarrida: 40,
    caminar: 2.1, correr: 4.4, rampaIni: 400, rampaDur: 380,
    accel: 0.6, aire: 0.45, fric: 0.74, grav: 0.58, salto: -12.2, corte: -4.6, caidaMax: 13,
    poderCD: 1800,
  },
  ella: {
    w: 38, h: 84,
    caminar: 1.9, correr: 3.9, rampaIni: 580, rampaDur: 500,
    accel: 0.38, aire: 0.36, fric: 0.87, grav: 0.5, salto: -12.0, corte: -4.6, caidaMax: 12,
    planeo: 1400, planeoVel: 1.5, poderCD: 2600,
  },
};

// ---------- Animaciones (fotogramas del atlas) ----------
// rebote: px que sube y baja al dar cada paso · vaiven: balanceo (rad) · inclina: inclinación al correr
const ANIM = {
  he: {
    idle: { f: ['he_idle', 'he_idle', 'he_idle2', 'he_idle'], ms: 480 },
    aburrido: { f: ['he_saxo', 'he_saxo_baile'], ms: 420 },
    caminar: { f: ['he_m_camina1', 'he_m_camina2', 'he_m_camina3', 'he_m_salto'], ms: 135, rebote: 2.6 },
    correr: { f: ['he_corre1', 'he_corre2', 'he_corre3', 'he_corre2'], ms: 85, rebote: 3, inclina: 0.06 },
    sprint: { f: ['he2_corre1', 'he2_corre2', 'he2_corre3', 'he2_corre2'], ms: 62, rebote: 3.4, inclina: 0.1 }, // con café
    dash: { f: ['he_deslizando'] }, // impulso del saxo en el aire
    pasear: { f: ['he_camina', 'he_paso'], ms: 300, rebote: 1.4 }, // paseo tranquilo en las escenas
    saltar: { f: ['he_salto'] }, caer: { f: ['he2_salto'] },
    aterrizar: { f: ['he_agachado'] },
    agachar: { f: ['he_agachado'] }, agacharMover: { f: ['he_agachado', 'he_agachado_b'], ms: 220 },
    barrida: { f: ['he_barrida'] },
    poder: { f: ['he_saxo', 'he_saxo_baile'], ms: 170 },
    herido: { f: ['he_mareado'] }, caido: { f: ['he_tendido'] },
    festejo: { f: ['he_festejo1', 'he_festejo2'], ms: 260 },
    tocar: { f: ['he_saxo', 'he_saxo_baile'], ms: 420 },
    hablar: { f: ['he_idle', 'he2_parado', 'he_idle', 'he2_paso'], ms: 420 },
    rodilla: { f: ['he_rodilla'] },
  },
  ella: {
    idle: { seq: [['ella_idle1', 1500], ['ella_parpadeo', 140], ['ella_idle1', 900], ['ella_idle2', 1200], ['ella_idle3', 1400], ['ella_parpadeo', 140], ['ella_idle3', 600]] },
    aburrido: { seq: [['ella_sentada2', 1800], ['ella_sentada1', 900], ['ella_sentada3', 1600], ['ella_sentada4', 1000], ['ella_cansada', 1200]] },
    caminar: { f: ['ella_camina1', 'ella_camina2', 'ella_camina3', 'ella_camina4'], ms: 170, rebote: 1.6, vaiven: 0.045 },
    correr: { f: ['ella2_corre1', 'ella2_corre2', 'ella2_corre3', 'ella2_corre2'], ms: 95, rebote: 2.4, inclina: 0.04 },
    saltar: { f: ['ella2_salto'] }, caer: { f: ['ella2_salto'] },
    planear: { f: ['ella_festejo1'], vaiven: 0.09, msVaiven: 260 },
    sprint: { f: ['ella2_corre1', 'ella2_corre2', 'ella2_corre3', 'ella2_corre2'], ms: 70, rebote: 2.8, inclina: 0.07 },
    pasear: { f: ['ella_m_camina', 'ella_camina2', 'ella_m_camina', 'ella_camina4'], ms: 300, rebote: 1.2, vaiven: 0.05 },
    sentarse: { f: ['ella_sentada2'] },
    poder: { f: ['ella_piano'] }, poderAire: { f: ['ella_micro'] },
    herido: { f: ['ella_mareada'] }, caido: { f: ['ella_mareada'] },
    festejo: { f: ['ella_festejo1', 'ella_festejo2'], ms: 260 },
    animo: { f: ['ella_animo', 'ella_sentada1'], ms: 320 },
    cantar: { f: ['ella_micro', 'ella_canta'], ms: 520 },
    piano: { f: ['ella_piano'] },
    hablar: { f: ['ella_idle1', 'ella_guino', 'ella_idle3', 'ella_idle2'], ms: 520 },
    timida: { f: ['ella_timida'] }, beso: { f: ['ella_beso'] },
  },
};
for (const t in ANIM) for (const k in ANIM[t]) { const a = ANIM[t][k]; if (a.seq) a.total = a.seq.reduce((s, x) => s + x[1], 0); }

const SOLIDOS = ['suelo', 'piso', 'ladrillo', 'bloque', 'bloqueL', 'barra', 'escenario', 'piedra', 'lava'];
// Coleccionables y recuerdo de cada capítulo (definidos en historia.js)
const colecSpr = (nv, i) => GUION[nv].colec.sprites[i];
const recuerdoSpr = nv => (GUION[nv].recuerdo ? GUION[nv].recuerdo.icono : null);

/* ---------- Monstruos ----------
   hw/hh: media caja de choque · vel: velocidad de patrulla · alto: alto del dibujo
   mira: hacia dónde mira el dibujo original (1 derecha, -1 izquierda)
   pincha: no se puede pisar (solo poder, barrida o estrella) · hp: golpes necesarios */
const ENEMIGOS = {
  suelo:      { hw: 14, hh: 16, vel: 0.9, alto: 34, mira: -1 },
  vuela:      { hw: 14, hh: 16, vel: 0.9, alto: 34, mira: -1, aire: true },
  abeja:      { hw: 16, hh: 15, vel: 1.2, alto: 40, mira: -1, aire: true },
  cangrejo:   { hw: 20, hh: 16, vel: 1.5, alto: 40, mira: 1 },
  vinilo:     { hw: 18, hh: 19, vel: 2.4, alto: 42, mira: 1 },
  golem:      { hw: 22, hh: 32, vel: 0.65, alto: 70, mira: 1, hp: 2 },
  acordeon:   { hw: 22, hh: 24, vel: 0.5, alto: 54, mira: -1 },
  metronomo:  { hw: 17, hh: 25, vel: 0.6, alto: 54, mira: 1, pincha: true },
  cactus:     { hw: 15, hh: 25, vel: 0, alto: 56, mira: 1 },
  sombra:     { hw: 15, hh: 20, vel: 0, alto: 48, mira: 1 },
  arana:      { hw: 18, hh: 17, vel: 0, alto: 44, mira: 1, aire: true },
  tuba:       { hw: 20, hh: 28, vel: 0, alto: 64, mira: 1 },
  murcielago: { hw: 18, hh: 13, vel: 0, alto: 40, mira: 1, aire: true },
  fantasma:   { hw: 20, hh: 21, vel: 0, alto: 52, mira: 1, aire: true },
};
// Hacia dónde está el jugador (-1 / 1) visto desde x
const haciaJugador = x => (G.player && G.player.x < x ? -1 : 1);
const enPantalla = x => x > G.camX - 80 && x < G.camX + W + 80;
// Alto del perrito en el juego y en las escenas: ~1/3 del alto de John y Yerly (~100 px)
const ALTO_PERRO = 32;

// ---------- Estado global ----------
const G = {
  estado: 'cargando', personaje: 'he', nivelIdx: 0, L: null,
  player: null, npc: null, perro: null,
  camX: 0, puntos: 0, vida: 6, tiempo: 0,
  colec: [false, false, false, false, false], recuerdo: false, llave: false,
  st: null, // estadísticas del capítulo
  teclas: [], ondas: [], anillos: [],
  seguro: { x: 0, y: 0 }, control: { x: 0, y: 0 },
  invulnT: 0, estrellaT: 0, cafeT: 0, shakeT: 0,
  aviso: null, tituloT: 0, cara: null, caraT: 0, avisoRejaT: 0,
};
const otroDe = t => (t === 'he' ? 'ella' : 'he');

function crearActor(tipo, x, y) {
  const F = PJ[tipo];
  return {
    tipo, x, y, yPrev: y, vx: 0, vy: 0, dir: 1, w: F.w, h: F.h, enSuelo: true, sueloObj: null,
    anim: 'idle', animT: 0, pose: null, holdT: 0, dirMov: 0,
    bufferSalto: 0, bufferPoder: 0, coyote: 0, cdPoder: 0, poderT: 0, lanzarT: 0,
    heridoT: 0, aterrizaT: 0, impulsoT: 0, barridaT: -1000, squashT: 0, quietoT: 0,
    planeoT: F.planeo || 0, planeando: false, rebotando: false, enViento: false,
  };
}
function setAnim(a, n) { if (a.anim !== n) { a.anim = n; a.animT = 0; } }
function spriteActor(a) {
  if (a.pose) return a.pose;
  const A = ANIM[a.tipo][a.anim] || ANIM[a.tipo].idle;
  if (A.seq) {
    let t = a.animT % A.total;
    for (const [n, d] of A.seq) { if (t < d) return n; t -= d; }
    return A.seq[0][0];
  }
  return A.f.length === 1 ? A.f[0] : A.f[Math.floor(a.animT / A.ms) % A.f.length];
}

/* =====================================================================
   CARGA DE NIVEL
===================================================================== */
function cargarNivel(i) {
  const D = NIVELES[i];
  const reja = (r, tipo, abierta) => ({ x: r.x, y: r.y - r.h, w: 30, h: r.h, abierta, abrirT: abierta ? 1 : 0, reja: true, tipo });
  const L = {
    def: D, ancho: D.ancho, meta: { ...D.meta }, decor: D.decor,
    // mov: { dx, dy, ms } plataforma que va y vuelve · 'teclas': se hunden poco después de pisarlas
    plataformas: D.plataformas.map(p => ({ ...p, x0: p.x, y0: p.y, ddx: 0, ddy: 0, pisadaT: -1, vy: 0, volverT: 0, oculta: false })),
    sorpresas: D.sorpresas.map(s => ({ x: s.x, y: s.y, w: 40, h: 40, c: s.c, usada: false, golpeT: 0, sorpresa: true })),
    rebotes: D.rebotes.map(r => {
      const w = r.t === 'hongo' ? 44 : r.t === 'tambor' ? 56 : 40, h = r.t === 'hongo' ? 38 : r.t === 'tambor' ? 34 : 56;
      return { x: r.x - w / 2, y: r.y - h, w, h, t: r.t, squashT: 0, rebote: true };
    }),
    cajas: (D.cajas || []).map(c => ({ x: c.x, y: c.y - 46, w: 46, h: 46, vx: 0, vy: 0, caja: true })),
    tubos: (D.tubos || []).map(t => { const w = t.w || (t.t === 'tubo_b' ? 40 : 52); return { x: t.x, y: t.y - t.h, w, h: t.h, t: t.t, vientoT: 0 }; }),
    trampas: (D.trampas || []).map(t => ({ x: t.x, w: t.w || 40, base: t.y, t: t.t, fase: t.fase || 0, dir: t.dir || -1, offT: 0, anilloT: 0 })),
    enemigos: D.enemigos.map(crearEnemigo),
    items: D.items.map(it => ({ t: it[0], x: it[1], y: it[2], i: it[3] || 0, tomado: false, fase: Math.random() * 6, sube: 0 })),
    banderas: D.banderas.map(b => ({ x: b.x, y: b.y, activa: false, t: 0 })),
    rejas: [],
    portales: (D.portales || []).map(pt => ({ x: pt.x, y: pt.y, dest: pt.dest, bloqueado: false })),
    balas: [],
    avisos: D.avisos.map(a => ({ ...a, visto: false })),
    jefe: null, jaula: null,
  };
  if (D.reja) L.rejas.push(reja(D.reja, 'llave', false));
  if (D.jefe) {
    const J = D.jefe;
    L.rejas.push(reja({ x: J.x0 - 30, y: J.suelo, h: 380 }, 'entrada', true), reja({ x: J.x1, y: J.suelo, h: 380 }, 'salida', false));
    L.jefe = crearJefe(J);
    if (J.jaula) L.jaula = { x: J.jaula.x, y: J.jaula.y, suelo: J.suelo, vy: 0, cae: false, abierta: false };
  }
  L.solidosFijos = [...L.plataformas.filter(p => SOLIDOS.includes(p.t)), ...L.tubos, ...L.sorpresas];
  L.unidir = L.plataformas.filter(p => !SOLIDOS.includes(p.t));
  L.moviles = L.plataformas.filter(p => p.mov || p.t === 'teclas');
  G.L = L;
  G.teclas = []; G.ondas = []; G.anillos = []; PART = [];
  G.vida = 6; G.invulnT = 0; G.estrellaT = 0; G.cafeT = 0; G.shakeT = 0; G.aviso = null; G.focos = false;
  G.colec = [false, false, false, false, false]; G.recuerdo = false; G.llave = false;
  G.st = { monedas: 0, armonizadas: 0, puntosIni: G.puntos };
  const p = crearActor(G.personaje, D.spawn.x, D.spawn.y);
  p.empuje = 0;
  G.player = p;
  G.seguro = { x: p.x, y: p.y }; G.control = { x: p.x, y: p.y };
  G.npc = crearActor(otroDe(G.personaje), L.meta.x, L.meta.y);
  G.npc.dir = -1;
  // en la cueva, Compás está atrapado en la jaula del Director hasta vencerlo
  G.perro = { x: p.x - 50, y: p.y, dir: 1, hist: [], mov: 0, t: 0, oculto: !!L.jaula, manual: false };
  G.camX = 0;
}

function crearEnemigo(e) {
  const D = ENEMIGOS[e.t] || ENEMIGOS.suelo;
  const vx = (Math.random() < 0.5 ? -1 : 1) * D.vel;
  return {
    clase: e.t, x: e.x, base: e.y, min: e.min !== undefined ? e.min : e.x, max: e.max !== undefined ? e.max : e.x,
    amp: e.amp || 0, top: e.top !== undefined ? e.top : 40, vx, dir: vx < 0 ? -1 : 1,
    fase: Math.random() * 6, estado: 'viva', tt: Math.random() * 2000, at: 0, cx: e.x, cy: e.y - D.hh,
    sp: e.t === 'vuela' ? 'nota_doble' : 'nota_negra',
    hp: D.hp || 1, golpeT: 0, aturdidoT: 0, t2: Math.random() * 1200, y: e.y, vy: 0, enSuelo: true, x0: e.x,
    modo: 'colgado', alpha: 1, delJefe: !!e.delJefe,
  };
}

/* =====================================================================
   COLISIONES
===================================================================== */
function solapa(p, s) {
  return p.x + p.w / 2 - 3 > s.x && p.x - p.w / 2 + 3 < s.x + s.w && p.y > s.y && p.y - p.h < s.y + s.h;
}
const cajasSolapan = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
function solidosActuales() {
  const L = G.L, arr = L.solidosFijos.slice();
  for (const r of L.rejas) if (!r.abierta) arr.push(r);
  for (const c of L.cajas) arr.push(c);
  return arr;
}
function unidirActuales() {
  const arr = G.L.unidir.filter(s => !s.oculta).concat(G.L.rebotes);
  for (const k of G.teclas) if (k.aparT <= 0) arr.push(k);
  return arr;
}

/* Plataformas que se mueven (pentagramas, islas) y teclas que se hunden.
   ddx/ddy: cuánto se movieron en este paso (para llevar encima al jugador) */
function actualizarPlataformas() {
  const p = G.player;
  for (const pl of G.L.moviles) {
    const ox = pl.x, oy = pl.y;
    if (pl.mov) {
      const k = (1 - Math.cos(((G.tiempo + (pl.mov.fase || 0)) / pl.mov.ms) * Math.PI * 2)) / 2;
      pl.x = pl.x0 + (pl.mov.dx || 0) * k; pl.y = pl.y0 + (pl.mov.dy || 0) * k;
    }
    if (pl.t === 'teclas') {
      if (pl.oculta) {
        pl.volverT -= PASO;
        if (pl.volverT <= 0) { pl.oculta = false; pl.x = pl.x0; pl.y = pl.y0; pl.vy = 0; pl.pisadaT = -1; pl.aparece = 1; }
      } else if (pl.pisadaT < 0) {
        if (p.enSuelo && p.sueloObj === pl) { pl.pisadaT = 520; AudioSys.sfxTeclaCruje(); }
      } else if (pl.pisadaT > 0) pl.pisadaT = Math.max(0, pl.pisadaT - PASO);
      else { // se hunde
        pl.vy = Math.min(pl.vy + 0.45, 11); pl.y += pl.vy;
        if (pl.y > H + 40) { pl.oculta = true; pl.volverT = 2600; }
      }
      if (pl.aparece > 0) pl.aparece = Math.max(0, pl.aparece - PASO / 400);
    }
    pl.ddx = pl.x - ox; pl.ddy = pl.y - oy;
  }
}
function cabe(p, h) {
  const prueba = { x: p.x, y: p.y, w: p.w, h };
  return !solidosActuales().some(s => solapa(prueba, s));
}
function moverActor(p) {
  const sol = solidosActuales();
  p.x += p.vx;
  for (const s of sol) if (solapa(p, s)) {
    if (p.x < s.x + s.w / 2) p.x = s.x - p.w / 2 + 3; else p.x = s.x + s.w + p.w / 2 - 3;
    p.vx = 0;
  }
  p.x = clamp(p.x, p.w / 2, G.L.ancho - p.w / 2);
  const yPrev = p.y;
  p.y += p.vy;
  p.enSuelo = false; p.sueloObj = null; p.golpeCabeza = null;
  for (const s of sol) if (solapa(p, s)) {
    if (p.vy >= 0 && yPrev <= s.y + 6) { p.y = s.y; p.vy = 0; p.enSuelo = true; p.sueloObj = s; }
    else if (p.vy < 0 && yPrev - p.h >= s.y + s.h - 10) { p.y = s.y + s.h + p.h; p.vy = 0; p.golpeCabeza = s; }
    else if (p.x < s.x + s.w / 2) p.x = s.x - p.w / 2 + 3; else p.x = s.x + s.w + p.w / 2 - 3;
  }
  if (p.vy >= 0) for (const s of unidirActuales()) {
    // se compara con dónde estaba la plataforma antes de moverse (si sube, no debe atravesar al jugador)
    if (p.x + p.w / 2 - 6 > s.x && p.x - p.w / 2 + 6 < s.x + s.w && yPrev <= s.y - Math.min(0, s.ddy || 0) + 0.5 && p.y >= s.y) {
      p.y = s.y; p.vy = 0; p.enSuelo = true; p.sueloObj = s;
    }
  }
}

/* =====================================================================
   JUGADOR
===================================================================== */
function actualizarJugador() {
  const p = G.player, F = PJ[p.tipo], L = G.L;
  // encima de una plataforma que se mueve: viaja con ella
  const base = p.enSuelo ? p.sueloObj : null;
  if (base && (base.ddx || base.ddy)) { p.x += base.ddx; p.y += base.ddy; }
  const control = p.heridoT <= 0;
  const dirIn = control ? (tecla('der') ? 1 : 0) - (tecla('izq') ? 1 : 0) : 0;
  const abajo = control && tecla('abajo');
  const abajoPulso = tomar('abajo') && control;
  if (tomar('salto')) p.bufferSalto = 150;
  if (tomar('poder')) p.bufferPoder = 140;
  for (const k of ['bufferSalto', 'bufferPoder', 'coyote', 'cdPoder', 'poderT', 'lanzarT', 'heridoT', 'aterrizaT', 'impulsoT', 'barridaT', 'squashT']) p[k] -= PASO;

  // ---- Él: barrida y agacharse ----
  let agachado = false;
  if (p.tipo === 'he') {
    if (p.barridaT <= -250 && abajoPulso && p.enSuelo && Math.abs(p.vx) > 3) {
      p.barridaT = 480; p.vx = p.dir * 6.6;
      AudioSys.ruido(0.3, 0.08, 900, 'bandpass');
      emitir(p.x - p.dir * 10, p.y - 6, 'humo', 3, { h: 14, disp: 2, subir: 0.6, g: 0, dec: 0.035 });
    } else if (abajo && p.enSuelo && p.barridaT <= 0) agachado = true;
    let hDeseada = p.barridaT > 0 ? F.hBarrida : agachado ? F.hAgachado : F.h;
    if (hDeseada > p.h && !cabe(p, hDeseada)) { hDeseada = cabe(p, F.hAgachado) ? F.hAgachado : p.h; agachado = true; }
    p.h = hDeseada;
  }

  // ---- velocidad horizontal con rampa caminar → correr ----
  if (dirIn !== 0 && p.barridaT <= 0) {
    if (dirIn !== p.dirMov) p.holdT = 0;
    p.dirMov = dirIn; p.dir = dirIn; p.holdT += PASO;
  } else { p.dirMov = 0; p.holdT = Math.max(0, p.holdT - PASO * 2); }
  const rampa = clamp((p.holdT - F.rampaIni) / F.rampaDur, 0, 1);
  let vmax = lerp(F.caminar, F.correr, rampa);
  if (G.cafeT > 0) vmax *= 1.4;
  if (!p.enSuelo && dirIn) vmax = Math.max(vmax, F.correr * 0.9); // en el aire se puede ganar impulso: saltos más indulgentes
  if (agachado) vmax = 1.1;
  if (p.lanzarT > 0 && p.enSuelo) vmax *= 0.2; // Ella se detiene un instante a tocar
  if (p.barridaT > 0) p.vx *= 0.985;
  else if (dirIn) {
    const acc = (p.enSuelo ? F.accel : F.aire) * (G.cafeT > 0 ? 1.3 : 1);
    if (p.impulsoT <= 0) {
      const antes = p.vx;
      if (Math.sign(antes) === dirIn && Math.abs(antes) > vmax) p.vx = acercar(antes, dirIn * vmax, 0.3); // venía más rápido (barrida, café…): frena suave
      else {
        p.vx += dirIn * acc * (Math.sign(antes) === -dirIn ? 1.7 : 1);
        if (Math.abs(p.vx) > vmax) p.vx = dirIn * vmax;
      }
    }
  } else if (p.impulsoT <= 0) {
    p.vx *= p.enSuelo ? F.fric : 0.95;
    if (Math.abs(p.vx) < 0.05) p.vx = 0;
  }

  // ---- salto (con margen "coyote" y búfer) ----
  if (p.enSuelo) p.coyote = 120;
  if (p.bufferSalto > 0 && (p.enSuelo || p.coyote > 0) && p.barridaT <= 0 && p.h >= (F.hAgachado || F.h)) {
    p.vy = F.salto * (p.h < F.h ? 0.85 : 1);
    p.enSuelo = false; p.coyote = 0; p.bufferSalto = 0; p.rebotando = false;
    AudioSys.sfxSalto(p.tipo);
    if (p.tipo === 'he') emitir(p.x, p.y - 4, 'humo', 2, { h: 12, disp: 2, subir: 0.5, g: 0, dec: 0.04 });
    else emitir(p.x, p.y - 8, 'chispa2', 2, { h: 9, disp: 1.5, subir: 0.6, g: 0, dec: 0.03 });
  }
  if (!tecla('salto') && p.vy < F.corte && !p.rebotando && !p.enViento) p.vy = F.corte;
  if (p.vy >= 0) p.rebotando = false;

  // ---- gravedad, planeo de Ella y viento ----
  let g = F.grav;
  p.planeando = false;
  if (p.tipo === 'ella' && !p.enSuelo && p.vy > 0 && tecla('salto') && p.planeoT > 0 && control) {
    p.planeando = true; p.planeoT -= PASO; g = 0.16;
    if (p.vy > F.planeoVel) p.vy = acercar(p.vy, F.planeoVel, 0.7);
    if (Math.random() < 0.25) emitir(p.x + azar(-14, 14), p.y - azar(40, 80), Math.random() < 0.5 ? 'chispa2' : 'nota_rosa', 1, { h: 9, disp: 0.8, vy: 0.6, subir: 0, g: 0, dec: 0.03 });
  }
  p.vy += g;
  p.enViento = false;
  for (const t of L.tubos) {
    if (t.vientoT > 0 && p.x > t.x - 10 && p.x < t.x + t.w + 10 && p.y <= t.y + 8 && p.y > t.y - 300) { p.vy -= 1.3; p.enViento = true; }
  }
  if (p.enViento && p.vy < -7.5) p.vy = -7.5;
  if (p.vy > F.caidaMax) p.vy = F.caidaMax;

  // ---- mover y resolver colisiones ----
  const estabaEnSuelo = p.enSuelo, vyAntes = p.vy;
  p.yPrev = p.y;
  // el viento de parlantes y acordeones desplaza sin cambiar la velocidad propia
  const vxPropia = p.vx;
  p.vx += p.empuje || 0;
  moverActor(p);
  if (p.vx !== 0) p.vx = vxPropia;
  if (p.barridaT > 0 && p.vx === 0) p.barridaT = 0;

  if (p.enSuelo) {
    const s = p.sueloObj;
    if (s && s.t === 'lava') { // ¡quema! salto hacia arriba para salir
      herir(1, p.x + p.dir * 10);
      p.vy = -11.5; p.enSuelo = false; p.rebotando = true;
      AudioSys.sfxLava();
      emitir(p.x, p.y - 6, 'brillo1', 5, { h: 14, disp: 3, subir: 2.5 });
    } else if (s && s.rebote) { // hongo / bafle / tambor
      p.vy = tecla('salto') ? -18.6 : -17.4; p.enSuelo = false; p.rebotando = true; s.squashT = 220;
      s.t === 'bafle' ? AudioSys.sfxBafle() : s.t === 'tambor' ? AudioSys.sfxTambor() : AudioSys.sfxRebote();
      emitir(s.x + s.w / 2, s.y, s.t === 'hongo' ? 'chispa' : 'notita1', 4, { h: 14, disp: 4, subir: 2 });
      if (s.t !== 'hongo') G.anillos.push({ x: s.x + s.w / 2, y: s.y + 10, r: 10, max: 70, t: 0, decor: true });
    } else if (!estabaEnSuelo) { // aterrizaje
      p.planeoT = F.planeo || 0;
      if (p.tipo === 'he' && vyAntes > 9) {
        p.aterrizaT = 110; p.squashT = 140; G.shakeT = Math.max(G.shakeT, 80);
        AudioSys.sfxAterrizaPesado();
        emitir(p.x - 12, p.y - 4, 'humo', 2, { h: 16, vx: -1.2, disp: 1, subir: 0.4, g: 0, dec: 0.03 });
        emitir(p.x + 12, p.y - 4, 'humo', 2, { h: 16, vx: 1.2, disp: 1, subir: 0.4, g: 0, dec: 0.03 });
      } else if (vyAntes > 5) {
        p.squashT = p.tipo === 'ella' ? 90 : 120;
        if (p.tipo === 'ella') emitir(p.x, p.y - 6, 'chispa2', 2, { h: 8, disp: 2, subir: 0.5, g: 0, dec: 0.04 });
      }
      if (s && s.tecla) { AudioSys.sfxTecla(s.i); s.brillo = 1; }
    }
    // última posición segura (para reaparecer tras caer)
    if (s && !s.tecla && !s.caja && !s.rebote && !s.mov && s.t !== 'teclas' && s.t !== 'lava' && p.x - s.x > 26 && s.x + s.w - p.x > 26) { G.seguro.x = p.x; G.seguro.y = p.y; }
  }
  if (p.golpeCabeza && p.golpeCabeza.sorpresa) golpearSorpresa(p.golpeCabeza);
  if (p.y > H + 120) caerAlVacio();

  // ---- poder musical ----
  if (p.bufferPoder > 0 && p.cdPoder <= 0 && control) { p.bufferPoder = 0; usarPoder(p); }

  // ---- animación según el estado ----
  let anim;
  const moviendo = Math.abs(p.vx) > 0.25;
  if (p.heridoT > 0) anim = 'herido';
  else if (p.impulsoT > 0 && !p.enSuelo) anim = 'dash'; // Él sale disparado en el aire por el viento del saxo
  else if (p.poderT > 0) anim = (p.tipo === 'ella' && !p.enSuelo) ? 'poderAire' : 'poder';
  else if (p.barridaT > 0) anim = 'barrida';
  else if (!p.enSuelo) anim = p.planeando ? 'planear' : (p.vy < 0 ? 'saltar' : 'caer');
  else if (p.aterrizaT > 0) anim = 'aterrizar';
  else if (agachado) anim = moviendo ? 'agacharMover' : 'agachar';
  else if (moviendo) anim = Math.abs(p.vx) > (F.caminar + F.correr) / 2 ? (G.cafeT > 0 ? 'sprint' : 'correr') : 'caminar';
  else if (p.tipo === 'ella' && abajo) anim = 'sentarse';
  else anim = p.quietoT > 7000 ? 'aburrido' : 'idle';
  if (anim === 'aburrido' && p.anim !== 'aburrido' && p.tipo === 'he') [67, 70, 74].forEach((m, i) => AudioSys.saxo(nf(m), 0.3, i * 0.2, 0.05));
  setAnim(p, anim);
  // los pies se sincronizan con la velocidad real
  let ritmo = 1;
  if (anim === 'caminar') ritmo = clamp(Math.abs(p.vx) / F.caminar, 0.6, 1.4);
  else if (anim === 'correr' || anim === 'sprint') ritmo = clamp(Math.abs(p.vx) / F.correr, 0.7, 1.4);
  p.animT += PASO * ritmo;
  p.quietoT = (p.enSuelo && !moviendo && dirIn === 0 && p.poderT <= 0) ? p.quietoT + PASO : 0;

  // ---- temporizadores globales ----
  if (G.cafeT > 0) { G.cafeT -= PASO; if (Math.random() < 0.3) emitir(p.x - p.dir * 18, p.y - azar(20, 70), 'circulo', 1, { h: 10, color: '#ffd27a', disp: 0.5, vx: -p.dir, subir: 0, g: 0, dec: 0.05 }); }
  if (G.estrellaT > 0) { G.estrellaT -= PASO; if (Math.random() < 0.4) emitir(p.x + azar(-20, 20), p.y - azar(10, 90), 'chispa', 1, { h: 12, disp: 1, subir: 1, g: 0, dec: 0.04 }); }
  if (G.invulnT > 0) G.invulnT -= PASO;
}

/* ---------- Poderes musicales ---------- */
function usarPoder(p) {
  const F = PJ[p.tipo];
  p.cdPoder = F.poderCD;
  if (p.tipo === 'he') {
    // SAXOFÓN: onda dorada que avanza y, en el aire, un impulso de viento
    p.poderT = 520;
    AudioSys.sfxSaxo();
    G.ondas.push({ x: p.x + p.dir * 34, y: p.y - p.h * 0.55, dir: p.dir, d: 0, golpeados: new Set() });
    ['notita1', 'notita2', 'notita3'].forEach((n, i) => emitir(p.x + p.dir * 30, p.y - 60 - i * 8, n, 1, { h: 16, vx: p.dir * 1.5, disp: 1, subir: 1.5, g: -0.01, dec: 0.02 }));
    if (!p.enSuelo) {
      p.vx = p.dir * 6.8; p.impulsoT = 320; p.vy = Math.min(p.vy, -3.8);
      emitir(p.x - p.dir * 20, p.y - 40, 'humo', 3, { h: 16, vx: -p.dir * 2, disp: 1, subir: 0.5, g: 0, dec: 0.04 });
    }
  } else {
    // PIANO Y VOZ: escalera de teclas (o tecla salvavidas en el aire) + acorde que armoniza
    p.poderT = 480; p.lanzarT = 300;
    AudioSys.sfxPiano();
    G.anillos.push({ x: p.x, y: p.y - 44, r: 16, max: 175, t: 0 });
    const n = p.enSuelo ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const kx = p.enSuelo ? p.x + p.dir * (66 + i * 60) : p.x + p.dir * (i * 58);
      const ky = p.enSuelo ? p.y - 30 - i * 34 : p.y + 2 - i * 4;
      G.teclas.push({ x: kx - 29, y: ky, w: 58, h: 14, i, vida: 5600, aparT: p.enSuelo ? i * 90 : 0, brillo: 0.6, tecla: true });
    }
    if (G.teclas.length > 11) G.teclas.splice(0, G.teclas.length - 11);
    emitir(p.x, p.y - 70, 'nota_rosa', 2, { h: 16, disp: 2, subir: 1.5, g: -0.01 });
  }
}

function actualizarPoderes() {
  const L = G.L;
  const J = L.jefe;
  for (const o of G.ondas) {
    o.x += o.dir * 8; o.d += 8;
    for (const e of L.enemigos) {
      const D = ENEMIGOS[e.clase];
      if (enemigoTangible(e) && !o.golpeados.has(e) && Math.abs(e.cx - o.x) < 24 + D.hw && Math.abs(e.cy - o.y) < 50 + D.hh) { o.golpeados.add(e); golpear(e, 1); }
    }
    for (const b of L.balas) if (Math.abs(b.x - o.x) < 34 && Math.abs(b.y - o.y) < 60) deshacerBala(b);
    if (J && !o.golpeados.has(J) && Math.abs(J.x - o.x) < 50 && Math.abs(J.y - J.hh - o.y) < J.hh + 40) { o.golpeados.add(J); golpearJefe(); }
    for (const c of L.cajas) {
      if (!o.golpeados.has(c) && o.x > c.x - 30 && o.x < c.x + c.w + 30 && o.y > c.y - 60 && o.y < c.y + c.h + 60) {
        o.golpeados.add(c); c.vx = o.dir * 7;
        emitir(c.x + c.w / 2, c.y + c.h - 4, 'humo', 2, { h: 14, disp: 2, subir: 0.5, g: 0, dec: 0.04 });
      }
    }
    for (const t of L.trampas) {
      if (t.offT <= 0 && o.x > t.x - 30 && o.x < t.x + t.w + 30 && Math.abs(o.y - t.base) < 100) {
        t.offT = 5500; textoFlotante(t.x + t.w / 2, t.base - 40, 'shhh…', '#bfe3ff');
        emitir(t.x + t.w / 2, t.base - 20, 'nota_azul', 3, { h: 14, subir: 2 });
      }
    }
    for (const t of L.tubos) {
      if (o.x > t.x - 36 && o.x < t.x + t.w + 36 && o.y > t.y - 150 && o.y < t.y + t.h && t.vientoT < 4000) {
        t.vientoT = 4800; AudioSys.sfxViento();
        textoFlotante(t.x + t.w / 2, t.y - 30, '¡Viento!', '#c9f3ff');
      }
    }
  }
  G.ondas = G.ondas.filter(o => o.d < 330);

  for (const a of G.anillos) {
    a.r += (a.max - a.r) * 0.12 + 1; a.t += PASO;
    if (a.decor) continue;
    a.golpeados = a.golpeados || new Set();
    for (const e of L.enemigos) {
      if (enemigoTangible(e) && !a.golpeados.has(e) && Math.hypot(e.cx - a.x, e.cy - a.y) < a.r + ENEMIGOS[e.clase].hw) { a.golpeados.add(e); golpear(e, 1); }
    }
    for (const b of L.balas) if (Math.hypot(b.x - a.x, b.y - a.y) < a.r + 10) deshacerBala(b);
    if (J && !a.golpeados.has(J) && Math.hypot(J.x - a.x, J.y - J.hh - a.y) < a.r + 34) { a.golpeados.add(J); golpearJefe(); }
  }
  G.anillos = G.anillos.filter(a => a.t < 650);

  for (const k of G.teclas) { k.vida -= PASO; k.aparT -= PASO; k.brillo *= 0.93; }
  G.teclas = G.teclas.filter(k => k.vida > 0);
  for (const t of L.tubos) if (t.vientoT > 0) {
    t.vientoT -= PASO;
    if (Math.random() < 0.35) emitir(t.x + azar(4, t.w - 4), t.y - 4, Math.random() < 0.3 ? 'notita2' : 'circulo', 1, { h: 10, color: 'rgba(210,245,255,.8)', disp: 0.6, vy: -4, subir: 2, g: -0.02, dec: 0.025 });
  }
  for (const t of L.trampas) if (t.offT > 0) t.offT -= PASO;
}

function armonizar(e) {
  if (e.estado !== 'viva') return;
  e.estado = 'armonizada'; e.at = 0;
  const pts = e.clase === 'golem' ? 120 : ENEMIGOS[e.clase].pincha ? 80 : 50;
  G.puntos += pts; G.st.armonizadas++;
  AudioSys.sfxArmonizar();
  emitir(e.cx, e.cy, 'chispa', 4, { h: 14 });
  textoFlotante(e.cx, e.cy - 26, `+${pts} ♪`);
}
// Un fantasma transparente no se puede tocar (ni hace daño)
const enemigoTangible = e => e.estado === 'viva' && (e.clase !== 'fantasma' || e.alpha > 0.6);
// Golpe a un monstruo: los que tienen más vida quedan aturdidos un momento
function golpear(e, n) {
  if (!enemigoTangible(e) || e.golpeT > 0) return false;
  e.hp -= n;
  if (e.hp <= 0) { armonizar(e); return true; }
  e.golpeT = 650; e.aturdidoT = 1500;
  AudioSys.sfxGolpeDuro(); G.shakeT = Math.max(G.shakeT, 120);
  emitir(e.cx, e.cy - 10, 'humo', 4, { h: 16, disp: 3, subir: 1 });
  textoFlotante(e.cx, e.cy - ENEMIGOS[e.clase].hh - 12, '¡Otra vez!', '#ffd36e');
  return true;
}

/* ---------- Proyectiles (notas de la tuba y del Director) ---------- */
function disparar(x, y, vx, vy, sp, o) {
  G.L.balas.push({ x, y, vx, vy, sp, g: (o && o.g) || 0, h: (o && o.h) || 22, vida: (o && o.vida) || 4200, rot: 0, onda: (o && o.onda) || 0, t: 0 });
}
function deshacerBala(b) {
  if (b.vida <= 0) return;
  b.vida = 0;
  emitir(b.x, b.y, 'chispa2', 3, { h: 10, disp: 2, subir: 1 });
}
function actualizarBalas() {
  const L = G.L, p = G.player;
  for (const b of L.balas) {
    b.t += PASO; b.vida -= PASO;
    b.vy += b.g; b.x += b.vx; b.y += b.vy + (b.onda ? Math.cos(b.t / 180) * b.onda : 0); b.rot += 0.08;
    if (L.jefe && b.y > L.jefe.suelo - 8) { deshacerBala(b); continue; }
    if (b.y > H + 40) { b.vida = 0; continue; }
    if (G.estado !== 'jugando' || b.vida <= 0) continue;
    if (Math.abs(p.x - b.x) < p.w / 2 + 8 && b.y > p.y - p.h - 6 && b.y < p.y + 4) {
      deshacerBala(b);
      if (G.estrellaT <= 0) herir(1, b.x);
    }
  }
  L.balas = L.balas.filter(b => b.vida > 0);
}

/* ---------- Daño, caídas y reaparición ---------- */
function ponerCara(emo, ms) { G.cara = emo; G.caraT = ms; }
function herir(mitades, desdeX) {
  if (G.invulnT > 0 || G.estrellaT > 0 || G.estado !== 'jugando') return;
  const p = G.player;
  G.vida -= mitades; G.invulnT = 1400; G.shakeT = 260;
  p.heridoT = 420; p.vx = (p.x < desdeX ? -1 : 1) * 4.2; p.vy = -5.5; p.barridaT = 0;
  ponerCara(p.tipo === 'he' ? 'triste' : 'enojo', 1200);
  AudioSys.sfxDanio();
  vibrar(70);
  emitir(p.x, p.y - 60, 'corazon', 3, { h: 14 });
  if (G.vida <= 0) perder();
}
function caerAlVacio() {
  AudioSys.sfxCaida();
  G.vida -= 2;
  ponerCara('triste', 1400);
  if (G.vida <= 0) { G.vida = 0; perder(); return; }
  reaparecer(G.seguro);
  G.invulnT = 1500;
}
function reaparecer(pos) {
  const p = G.player;
  p.x = pos.x; p.y = pos.y; p.vx = 0; p.vy = 0; p.heridoT = 0; p.barridaT = -1000; p.h = PJ[p.tipo].h; p.holdT = 0;
  G.perro.hist = []; G.perro.x = p.x - 46; G.perro.y = p.y;
  G.camX = clamp(p.x - W * 0.4, 0, G.L.ancho - W);
}
function perder() {
  G.estado = 'gameover';
  const p = G.player;
  p.heridoT = 99999; setAnim(p, 'herido');
  if (p.y > H) { p.y = G.seguro.y; p.x = G.seguro.x; }
  p.vx = 0; p.vy = 0;
  AudioSys.sfxGameOver();
  setTimeout(mostrarGameOver, 1000);
}

/* =====================================================================
   OBJETOS DEL NIVEL
===================================================================== */
function golpearSorpresa(s) {
  if (s.usada) { AudioSys.nota(140, 0.08, 'square', 0.06); return; }
  s.usada = true; s.golpeT = 160;
  AudioSys.sfxCaja();
  if (s.c === 'moneda') {
    G.puntos += 10; G.st.monedas++;
    AudioSys.sfxMoneda();
    emitir(s.x + 20, s.y - 6, 'moneda1', 1, { h: 24, disp: 0, vy: -6, subir: 0, g: 0.3, dec: 0.03, giro: 0 });
    textoFlotante(s.x + 20, s.y - 30, '+10');
  } else G.L.items.push({ t: s.c, x: s.x + 20, y: s.y - 4, i: 0, tomado: false, fase: 0, sube: 22 });
  for (const e of G.L.enemigos) if (Math.abs(e.cx - (s.x + 20)) < 34 && Math.abs(e.cy - s.y) < 40) golpear(e, 1);
}

function actualizarObjetos() {
  const L = G.L, p = G.player;
  const pcx = p.x, pcy = p.y - p.h / 2;

  // --- cajas pesadas (solo el saxo las mueve) ---
  for (const c of L.cajas) {
    c.vy = Math.min(c.vy + 0.6, 12);
    const otros = L.solidosFijos.concat(L.cajas.filter(o => o !== c));
    for (const r of L.rejas) if (!r.abierta) otros.push(r);
    c.x += c.vx;
    for (const s of otros) if (cajasSolapan(c, s)) { if (c.vx > 0) c.x = s.x - c.w; else if (c.vx < 0) c.x = s.x + s.w; c.vx = 0; }
    c.y += c.vy; c.enSuelo = false;
    for (const s of otros) if (cajasSolapan(c, s)) {
      if (c.vy > 0) { c.y = s.y - c.h; c.vy = 0; c.enSuelo = true; } else { c.y = s.y + s.h; c.vy = 0; }
    }
    if (c.enSuelo) c.vx *= 0.93;
    if (Math.abs(c.vx) < 0.05) c.vx = 0;
    if (Math.abs(c.vx) > 1) for (const e of L.enemigos) if (e.cx > c.x - 10 && e.cx < c.x + c.w + 10 && e.cy > c.y - 10 && e.cy < c.y + c.h + 10) golpear(e, 1);
  }
  L.cajas = L.cajas.filter(c => c.y < H + 100);

  for (const r of L.rebotes) if (r.squashT > 0) r.squashT -= PASO;
  for (const s of L.sorpresas) if (s.golpeT > 0) s.golpeT -= PASO;

  // --- monstruos: Notas Desafinadas y la banda del Director ---
  p.empuje = 0;
  for (const e of L.enemigos) {
    e.tt += PASO;
    if (e.estado === 'viva') {
      if (e.golpeT > 0) e.golpeT -= PASO;
      if (e.aturdidoT > 0) e.aturdidoT -= PASO;
      moverEnemigo(e, p);
      const D = ENEMIGOS[e.clase];
      if (enemigoTangible(e) && G.estado === 'jugando' && Math.abs(p.x - e.cx) < p.w / 2 + D.hw && p.y > e.cy - D.hh && p.y - p.h < e.cy + D.hh) {
        const pisa = p.vy > 0.5 && p.yPrev <= e.cy - D.hh + 12;
        if (G.estrellaT > 0) golpear(e, 99);
        else if (p.barridaT > 0) golpear(e, 1);
        else if (pisa && D.pincha) { herir(1, e.cx); p.vy = -9; p.rebotando = true; textoFlotante(e.cx, e.cy - 40, '¡Ay, pincha!', '#ff9e9e'); }
        else if (pisa) { if (e.golpeT <= 0) golpear(e, 1); p.vy = tecla('salto') ? -11.5 : -8; }
        else if (e.aturdidoT <= 0) herir(1, e.cx);
      }
    } else if (e.estado === 'armonizada') {
      e.at += PASO; e.cy -= 1.1;
      if (e.at > 900) e.estado = 'fin';
    }
  }
  L.enemigos = L.enemigos.filter(e => e.estado !== 'fin' || !e.delJefe);
  actualizarBalas();
  if (L.jefe) actualizarJefe();

  // --- trampas ---
  const CICLOS = { vapor: [2800, 1500], onda: [2600, 1400], parlante: [3400, 1400] };
  for (const t of L.trampas) {
    const c = CICLOS[t.t];
    t.ciclo = c ? (G.tiempo + t.fase) % c[0] : 0;
    t.activa = t.offT <= 0 && (!c || t.ciclo < c[1]);
    if (!t.activa || G.estado !== 'jugando') continue;
    if (t.t === 'parlante') {
      // empuja (sin hacer daño) a quien esté delante y a la misma altura
      const d = (p.x - (t.x + t.w / 2)) * t.dir;
      if (d > 0 && d < 330 && Math.abs(p.y - t.base) < 140) p.empuje += t.dir * (p.enSuelo ? 1.9 : 2.6) * (1 - d / 420);
      t.anilloT -= PASO;
      if (t.anilloT <= 0) { t.anilloT = 260; G.anillos.push({ x: t.x + t.w / 2 + t.dir * 18, y: t.base - 34, r: 8, max: 64, t: 0, decor: true }); }
      continue;
    }
    const alto = t.t === 'vapor' ? 90 : t.t === 'onda' ? 50 : 18;
    if (p.x + p.w / 2 - 8 > t.x + 4 && p.x - p.w / 2 + 8 < t.x + t.w - 4 && p.y > t.base - alto && p.y - p.h < t.base) herir(1, t.x + t.w / 2);
  }

  // --- portales: entrar en uno lleva al otro (hay que salir para volver a usarlo) ---
  for (const pt of L.portales) {
    const dentro = G.estado === 'jugando' && Math.abs(p.x - pt.x) < 24 && p.y > pt.y - 96 && p.y - p.h < pt.y;
    if (dentro && !pt.bloqueado) { teletransportar(L.portales[pt.dest]); break; }
    if (!dentro) pt.bloqueado = false;
  }

  // --- objetos recogibles ---
  for (const it of L.items) {
    if (it.tomado) continue;
    if (it.sube > 0) { it.y -= 1.6; it.sube -= 1.6; }
    if (Math.abs(pcx - it.x) < 30 && Math.abs(pcy - it.y) < p.h / 2 + 12) recoger(it);
  }

  // --- banderas de control ---
  for (const b of L.banderas) {
    b.t += PASO;
    if (!b.activa && Math.abs(p.x - b.x) < 44 && Math.abs(p.y - b.y) < 110) {
      b.activa = true; b.t = 0;
      G.control = { x: b.x, y: b.y }; G.seguro = { x: b.x, y: b.y };
      AudioSys.sfxBandera();
      emitir(b.x + 20, b.y - 70, 'chispa', 6, { h: 14 });
      if (!G.perro.oculto) { setTimeout(() => AudioSys.sfxLadrido(), 250); textoFlotante(G.perro.x, G.perro.y - ALTO_PERRO - 8, '¡Guau!', '#fff'); }
      mostrarAviso('🚩 ¡Punto de control! Si te caes, vuelves aquí.', 2200);
    }
  }

  // --- rejas: con candado (se abre con la llave) o del anfiteatro del Director ---
  for (const rj of L.rejas) {
    rj.abrirT = acercar(rj.abrirT, rj.abierta ? 1 : 0, PASO / (rj.abierta ? 900 : 350));
    if (rj.abierta || Math.abs(p.x - rj.x) > 70 || p.y < rj.y) continue;
    if (rj.tipo === 'llave') {
      if (G.llave) {
        rj.abierta = true; AudioSys.sfxReja(); G.shakeT = 200;
        emitir(rj.x + 15, rj.y + rj.h - 120, 'chispa', 10, { h: 16 });
        mostrarAviso('🔓 ¡La reja se abrió! La cima te espera.', 2600);
      } else if (G.avisoRejaT <= 0) {
        mostrarAviso('🔒 La reja tiene candado… necesitas la llave 🔑', 2600); G.avisoRejaT = 3500;
      }
    } else if (rj.tipo === 'salida' && G.avisoRejaT <= 0) {
      mostrarAviso('🎭 La reja no se abrirá mientras el Director siga dirigiendo…', 2600); G.avisoRejaT = 3500;
    }
  }
  if (G.avisoRejaT > 0) G.avisoRejaT -= PASO;
  actualizarJaula();

  // --- avisos del tutorial ---
  for (const a of L.avisos) {
    if (!a.visto && p.x > a.x) { a.visto = true; mostrarAviso(a.txt || a[G.personaje], 5200); }
  }
}

function recoger(it) {
  const p = G.player;
  it.tomado = true;
  switch (it.t) {
    case 'moneda':
      G.puntos += 10; G.st.monedas++; AudioSys.sfxMoneda();
      emitir(it.x, it.y, 'chispa2', 2, { h: 10 }); break;
    case 'corazon':
      G.vida = Math.min(6, G.vida + 1); G.puntos += 50; AudioSys.sfxCorazon();
      emitir(it.x, it.y, 'corazon', 5, { h: 14 }); ponerCara('amor', 1100); textoFlotante(it.x, it.y - 24, '+½ ❤', '#ff8fb5'); break;
    case 'colec': {
      G.colec[it.i] = true; G.puntos += 150; AudioSys.sfxColec(it.i);
      const n = G.colec.filter(Boolean).length, g = GUION[G.nivelIdx].colec;
      emitir(it.x, it.y, 'chispa', 8, { h: 14 }); ponerCara('feliz', 1200);
      mostrarAviso(`${n}/5 ${g.nombre}${n === 5 ? ' — ¡completo! 💕' : ''}`, 2000);
      if (Math.random() < 0.5 && !G.perro.oculto) setTimeout(() => AudioSys.sfxLadrido(), 300);
      break;
    }
    case 'recuerdo':
      G.recuerdo = true; G.puntos += 300; AudioSys.sfxRecuerdo();
      emitir(it.x, it.y, 'corazon_b', 6, { h: 16 }); ponerCara('amor', 1500);
      mostrarAviso(GUION[G.nivelIdx].recuerdo.hallazgo, 3200); break;
    case 'diamante':
      G.puntos += 100; AudioSys.sfxMoneda(); setTimeout(() => AudioSys.sfxMoneda(), 90);
      emitir(it.x, it.y, 'brillo2', 5, { h: 14 }); textoFlotante(it.x, it.y - 24, '+100 💎', '#9ee8ff'); break;
    case 'llave':
      G.llave = true; G.puntos += 200; AudioSys.sfxLlave();
      emitir(it.x, it.y, 'chispa', 10, { h: 16 }); ponerCara('decidido', 1500);
      mostrarAviso('🔑 ¡La llave de la reja! Ahora, a la cima.', 2800); break;
    case 'estrella':
      G.estrellaT = 7000; G.puntos += 100; AudioSys.sfxEstrella(); ponerCara('cool', 7000);
      mostrarAviso('⭐ ¡Estrella! Por unos segundos nada te detiene.', 2200); break;
    case 'cafe':
      G.cafeT = 4500; G.puntos += 30; AudioSys.sfxCafe(); ponerCara('picaro', 1200);
      mostrarAviso('☕ ¡Café! Velocidad extra.', 1600); break;
    case 'coctel':
      G.vida = Math.min(6, G.vida + 2); G.puntos += 50; AudioSys.sfxCorazon(); ponerCara('feliz', 1200);
      mostrarAviso('🍹 ¡Limonada de fresa! +1 ❤', 1800); break;
  }
  if (it.t === 'moneda') textoFlotante(it.x, it.y - 18, '+10');
  void p;
}

// En pantallas táctiles los avisos nombran los botones en pantalla (A salta, B toca el instrumento)
function textoControles(txt) {
  if (typeof modoTactil !== 'function' || !modoTactil()) return txt;
  return txt.replace(/\(E\)/g, '(B)').replace(/pulsa E\b/g, 'pulsa B').replace(/Espacio \/ ↑/g, 'A / ↑').replace(/← →/g, 'La cruceta');
}
function mostrarAviso(txt, ms) { G.aviso = { txt: textoControles(txt), t: ms || 3000, total: ms || 3000 }; }

/* ---------- Portales del eco ---------- */
function teletransportar(d) {
  const p = G.player;
  emitir(p.x, p.y - 44, 'brillo1', 6, { h: 14, disp: 4 });
  p.x = d.x; p.y = d.y; p.vx = 0; p.vy = 0; p.enSuelo = false;
  d.bloqueado = true;
  G.seguro = { x: d.x, y: d.y };
  G.perro.hist = []; G.perro.x = d.x - 40; G.perro.y = d.y;
  G.camX = clamp(p.x - W * 0.45, 0, G.L.ancho - W);
  AudioSys.sfxPortal();
  emitir(d.x, d.y - 44, 'brillo2', 8, { h: 14, disp: 5 });
}

/* =====================================================================
   COMPORTAMIENTO DE CADA MONSTRUO
   (cx, cy) = centro de su caja de choque · base = línea del suelo
===================================================================== */
function patrullar(e) {
  e.x += e.vx;
  if (e.x < e.min) { e.x = e.min; e.vx = Math.abs(e.vx); }
  if (e.x > e.max) { e.x = e.max; e.vx = -Math.abs(e.vx); }
  if (e.vx) e.dir = Math.sign(e.vx);
}
// Salto con gravedad sobre su línea de suelo; devuelve true al aterrizar
function saltarEnemigo(e) {
  e.vy += 0.5; e.y += e.vy; e.x = clamp(e.x + (e.vxs || 0), e.min, e.max);
  if (e.y >= e.base) { e.y = e.base; e.vy = 0; e.enSuelo = true; return true; }
  return false;
}

function moverEnemigo(e, p) {
  const D = ENEMIGOS[e.clase], quieto = e.aturdidoT > 0;
  switch (e.clase) {
    case 'suelo':
      patrullar(e); e.cx = e.x; e.cy = e.base - 20 - Math.abs(Math.sin(e.tt * 0.008)) * 8; break;
    case 'vuela': case 'abeja':
      patrullar(e); e.cx = e.x; e.cy = e.base + Math.sin(e.tt * 0.003 + e.fase) * e.amp; break;
    case 'cangrejo': { // corre de lado y de vez en cuando se detiene a chocar los platillos
      e.t2 += PASO;
      e.platillo = e.t2 % 3000 > 2450;
      if (!quieto && !e.platillo) patrullar(e);
      if (e.platillo && !e.sono && enPantalla(e.x)) { AudioSys.sfxPlatillo(); e.sono = true; }
      if (!e.platillo) e.sono = false;
      e.cx = e.x; e.cy = e.base - D.hh; break;
    }
    case 'vinilo': case 'golem': case 'metronomo':
      if (!quieto) patrullar(e);
      if (e.clase === 'metronomo') { // tic… tac…
        const f = Math.floor(e.tt / 320) % 4;
        if (f !== e.ftic) { e.ftic = f; if (f % 2 === 0 && enPantalla(e.x) && Math.abs(p.x - e.x) < 420) AudioSys.sfxTic(f === 0); }
      }
      e.cx = e.x; e.cy = e.base - D.hh; break;
    case 'acordeon': { // camina, se infla y sopla una ráfaga hacia el jugador
      e.t2 += PASO;
      const c = e.t2 % 3600;
      e.fasea = c < 2000 ? 'camina' : c < 2600 ? 'infla' : 'sopla';
      if (e.fasea === 'camina') { if (!quieto) patrullar(e); } else e.dir = haciaJugador(e.x);
      if (e.fasea === 'sopla' && !quieto) {
        if (!e.sono && enPantalla(e.x)) { AudioSys.sfxAcordeon(); e.sono = true; }
        const d = (p.x - e.x) * e.dir;
        if (d > 0 && d < 300 && Math.abs(p.y - e.base) < 130) p.empuje += e.dir * 2.3 * (1 - d / 380);
        if (Math.random() < 0.3) emitir(e.x + e.dir * 30, e.base - 30 + azar(-10, 10), Math.random() < 0.5 ? 'notita1' : 'circulo', 1, { h: 12, color: 'rgba(255,255,255,.7)', vx: e.dir * 4, disp: 1, vy: 0, subir: 0.5, g: 0, dec: 0.03 });
      } else e.sono = false;
      e.cx = e.x; e.cy = e.base - D.hh; break;
    }
    case 'cactus': { // espera agitando las maracas y salta hacia el jugador
      if (e.enSuelo) {
        e.t2 += PASO;
        e.aplastaT = Math.max(0, (e.aplastaT || 0) - PASO);
        if (e.t2 > 1500 && !quieto) {
          e.t2 = 0; e.enSuelo = false; e.vy = -10.5; e.dir = haciaJugador(e.x); e.vxs = e.dir * 1.3;
          if (enPantalla(e.x)) AudioSys.sfxMaracas();
        }
      } else if (saltarEnemigo(e)) e.aplastaT = 220;
      e.cx = e.x; e.cy = e.y - D.hh; break;
    }
    case 'sombra': { // da saltitos hacia el jugador cuando lo ve cerca
      if (e.enSuelo) {
        e.t2 += PASO; e.dir = haciaJugador(e.x);
        if (e.t2 > 750 && !quieto && Math.abs(p.x - e.x) < 380 && Math.abs(p.y - e.base) < 200) {
          e.t2 = 0; e.enSuelo = false; e.vy = -8; e.vxs = e.dir * 2.4;
        }
      } else saltarEnemigo(e);
      e.cx = e.x; e.cy = e.y - D.hh; break;
    }
    case 'arana': { // baja y sube colgada de su hilo
      const k = (1 - Math.cos(e.tt * 0.0015 + e.fase)) / 2;
      e.cx = e.x; e.cy = e.top + (e.base - D.hh - e.top) * k; break;
    }
    case 'tuba': { // dispara notas hacia el jugador
      e.dir = haciaJugador(e.x);
      e.t2 += PASO;
      const dx = Math.abs(p.x - e.x);
      if (e.t2 > 2600 && dx < 560 && dx > 40 && Math.abs(p.y - e.base) < 220 && G.estado === 'jugando' && !quieto) {
        e.t2 = 0; e.soplaT = 420;
        disparar(e.x + e.dir * 28, e.base - 46, e.dir * 3.1, 0, 'nota_n4', { onda: 0.9, h: 22 });
        AudioSys.sfxTuba();
      }
      if (e.soplaT > 0) e.soplaT -= PASO;
      e.cx = e.x; e.cy = e.base - D.hh; break;
    }
    case 'murcielago': { // colgado del techo; se lanza en picada cuando pasas debajo
      const ax = e.x0, ay = e.top + 14;
      e.espera = Math.max(0, (e.espera || 0) - PASO);
      if (e.modo === 'colgado') {
        e.cx = ax; e.cy = ay;
        if (!quieto && e.espera <= 0 && G.estado === 'jugando' && Math.abs(p.x - ax) < 220 && p.y > ay + 40) {
          e.modo = 'picada'; e.t2 = 0; e.objX = p.x; e.objY = p.y - 40;
          if (enPantalla(ax)) AudioSys.sfxMurcielago();
        }
      } else if (e.modo === 'picada') {
        e.t2 += PASO;
        const dx = e.objX - e.cx, dy = e.objY - e.cy, d = Math.hypot(dx, dy) || 1;
        e.cx += dx / d * Math.min(5.2, d); e.cy += dy / d * Math.min(5.2, d); e.dir = Math.sign(dx) || e.dir;
        if (d < 6 || e.t2 > 1100) e.modo = 'sube';
      } else {
        const dx = ax - e.cx, dy = ay - e.cy, d = Math.hypot(dx, dy) || 1;
        e.cx += dx / d * Math.min(2.6, d); e.cy += dy / d * Math.min(2.6, d);
        if (d < 3) { e.modo = 'colgado'; e.espera = 1300; }
      }
      break;
    }
    case 'fantasma': { // flota, se acerca despacio y a ratos se vuelve transparente (sin daño)
      const c = (e.tt + e.fase * 500) % 4800;
      e.alpha = c < 2800 ? 1 : c < 3300 ? 1 - (c - 2800) / 500 * 0.8 : c < 4300 ? 0.2 : 0.2 + (c - 4300) / 500 * 0.8;
      if (Math.abs(p.x - e.x0) < 340 && !quieto) e.x0 = clamp(e.x0 + Math.sign(p.x - e.x0) * 0.55, e.min, e.max);
      e.dir = haciaJugador(e.x0);
      e.cx = e.x0 + Math.sin(e.tt * 0.0021) * 16; e.cy = e.base + Math.sin(e.tt * 0.003 + e.fase) * e.amp; break;
    }
  }
}

/* =====================================================================
   JEFE: EL DIRECTOR DESAFINADO (capítulo de la cueva)
   Flota sobre el anfiteatro y alterna ataques: lluvia de notas, invocar sombras
   y bajar a "descansar" — ese es el momento de saltarle encima.
===================================================================== */
const SEC_JEFE = ['lluvia', 'bajar', 'invocar', 'lluvia', 'bajar'];
function crearJefe(J) {
  const xc = (J.x0 + J.x1) / 2, yAire = J.suelo - 222; // flota justo por encima de quien esté en las islas
  return {
    x0: J.x0, x1: J.x1, suelo: J.suelo, xc, yAire, x: xc, y: yAire, hp: 3, hpMax: 3,
    estado: 'dormido', t: 0, tt: 0, golpeT: 0, sec: 0, lanzo: false, objX: xc, hh: 56, dir: -1, alpha: 1,
  };
}
const jefeActivo = J => J && !['dormido', 'entrada', 'vencido', 'fin'].includes(J.estado);
function cambiarJefe(J, estado) { J.estado = estado; J.t = 0; J.lanzo = false; }

function actualizarJefe() {
  const J = G.L.jefe, p = G.player;
  if (J.estado === 'fin') return;
  J.t += PASO; J.tt += PASO;
  if (J.golpeT > 0) J.golpeT -= PASO;
  const ira = J.hpMax - J.hp; // se vuelve más rápido con cada golpe
  const flotarY = () => J.yAire + Math.sin(J.tt / 420) * 10;
  J.hh = (J.estado === 'cansado' || (J.estado === 'herido' && J.y > J.suelo - 5)) ? 40 : 56;
  if (J.estado !== 'vencido') J.dir = haciaJugador(J.x);
  switch (J.estado) {
    case 'dormido':
      J.x = J.xc; J.y = flotarY();
      if (G.estado === 'jugando' && p.x > J.x0 + 90) {
        cambiarJefe(J, 'entrada');
        for (const r of G.L.rejas) if (r.tipo === 'entrada') r.abierta = false;
        AudioSys.musicaTema('jefe'); AudioSys.sfxRisa(); G.shakeT = 500;
        mostrarAviso('🎭 ¡El Director Desafinado! Cuando baje a descansar, salta sobre él… o usa tu poder (E).', 5200);
        emitir(J.x, J.y - 70, 'brillo1', 10, { h: 16, disp: 6 });
      }
      break;
    case 'entrada':
      J.y = flotarY();
      if (J.t > 1500) cambiarJefe(J, 'flotar');
      break;
    case 'flotar': {
      const obj = clamp(p.x, J.x0 + 90, J.x1 - 90);
      J.x += (obj - J.x) * (0.014 + ira * 0.006);
      J.y = flotarY();
      if (J.t > 2300 - ira * 450) {
        const sig = SEC_JEFE[J.sec % SEC_JEFE.length]; J.sec++;
        cambiarJefe(J, sig);
        if (sig === 'bajar') J.objX = clamp(p.x + azar(-50, 50), J.x0 + 70, J.x1 - 70);
      }
      break;
    }
    case 'lluvia': // levanta la batuta y llueven notas desafinadas
      J.y = flotarY();
      if (J.t > 380 && !J.lanzo) {
        J.lanzo = true; AudioSys.sfxBatuta();
        const n = 5 + ira * 2, sep = 118;
        for (let i = 0; i < n; i++) {
          const x = clamp(p.x + (i - (n - 1) / 2) * sep + azar(-18, 18), J.x0 + 20, J.x1 - 20);
          disparar(x, -24 - (i % 3) * 46, 0, 2.3 + ira * 0.45, ['nota_n2', 'nota_n1', 'nota_n5'][i % 3], { h: 24, vida: 7000 });
        }
      }
      if (J.t > 1300) cambiarJefe(J, 'flotar');
      break;
    case 'invocar': // llama a las sombras (máximo 3 a la vez)
      J.y = flotarY();
      if (J.t > 400 && !J.lanzo) {
        J.lanzo = true; AudioSys.sfxRisa();
        const vivas = G.L.enemigos.filter(e => e.delJefe && e.estado === 'viva').length;
        for (const x of [J.x0 + 60, J.x1 - 60].slice(0, Math.max(0, 3 - vivas))) {
          G.L.enemigos.push(crearEnemigo({ t: 'sombra', x, y: J.suelo, min: J.x0 + 20, max: J.x1 - 20, delJefe: true }));
          emitir(x, J.suelo - 30, 'espiral', 1, { h: 60, disp: 0, vy: 0, subir: 0, g: 0, dec: 0.025, giro: 0.3 });
          emitir(x, J.suelo - 20, 'humo', 4, { h: 16, disp: 3, subir: 1 });
        }
      }
      if (J.t > 1100) cambiarJefe(J, 'flotar');
      break;
    case 'bajar': // se lanza al suelo… y queda mareado
      J.x += (J.objX - J.x) * 0.08;
      J.y = Math.min(J.suelo, J.y + 2 + J.t * 0.012);
      if (J.y >= J.suelo) {
        cambiarJefe(J, 'cansado'); G.shakeT = 300; AudioSys.sfxAterrizaPesado();
        emitir(J.x - 30, J.suelo - 6, 'humo', 3, { h: 18, vx: -1.5, disp: 1, subir: 0.4, g: 0, dec: 0.03 });
        emitir(J.x + 30, J.suelo - 6, 'humo', 3, { h: 18, vx: 1.5, disp: 1, subir: 0.4, g: 0, dec: 0.03 });
      }
      break;
    case 'cansado':
      J.y = J.suelo;
      if (J.t > 2500 - ira * 350) cambiarJefe(J, 'subir');
      break;
    case 'herido':
      if (J.t > 650) cambiarJefe(J, 'subir');
      break;
    case 'subir':
      J.y -= 3.2;
      if (J.y <= J.yAire) { J.y = J.yAire; cambiarJefe(J, 'flotar'); }
      break;
    case 'vencido':
      J.y -= 0.6; J.alpha = Math.max(0, 1 - J.t / 2000);
      if (Math.random() < 0.35) emitir(J.x + azar(-40, 40), J.y - azar(20, 110), ['nota_dorada', 'brillo2', 'chispa'][Math.floor(Math.random() * 3)], 1, { h: 16, disp: 3, subir: 2 });
      if (J.t > 2000) jefeVencido(J);
      break;
  }
  // choque con el jugador: desde arriba es un golpe; de lado duele (salvo si está mareado)
  if (G.estado !== 'jugando' || !jefeActivo(J)) return;
  const cy = J.y - J.hh;
  if (Math.abs(p.x - J.x) < p.w / 2 + 34 && p.y > cy - J.hh && p.y - p.h < cy + J.hh) {
    const pisa = p.vy > 0.5 && p.yPrev <= cy - J.hh + 16;
    if (pisa) { golpearJefe(); p.vy = tecla('salto') ? -13 : -10.5; p.rebotando = true; }
    else if (G.estrellaT > 0) golpearJefe();
    else if (J.estado !== 'cansado' && J.estado !== 'herido' && !(J.estado === 'subir' && J.t < 400) && J.golpeT <= 0) herir(1, J.x);
  }
}

function golpearJefe() {
  const J = G.L.jefe;
  if (!jefeActivo(J) || J.golpeT > 0) return;
  J.hp--; J.golpeT = 1300;
  G.shakeT = 350; AudioSys.sfxGolpeJefe(); vibrar(90);
  emitir(J.x, J.y - J.hh, 'brillo2', 8, { h: 16, disp: 5 });
  G.puntos += 200; textoFlotante(J.x, J.y - J.hh * 2 - 20, '+200 ♪');
  if (J.hp <= 0) {
    cambiarJefe(J, 'vencido');
    G.L.balas.forEach(deshacerBala);
    for (const e of G.L.enemigos) if (e.delJefe) armonizar(e);
    AudioSys.sfxVictoria();
    return;
  }
  cambiarJefe(J, 'herido');
  if (G.vida < 6) G.L.items.push({ t: 'corazon', x: J.x, y: J.suelo - 40, i: 0, tomado: false, fase: 0, sube: 30 });
  mostrarAviso(J.hp === 2 ? '¡Bien! Al Director le quedan 2 compases…' : '¡Uno más y se acaba el concierto desafinado!', 2200);
}

function jefeVencido(J) {
  cambiarJefe(J, 'fin');
  G.puntos += 1000; G.st.armonizadas++;
  for (const r of G.L.rejas) if (r.tipo !== 'llave') r.abierta = true;
  AudioSys.sfxReja(); AudioSys.musicaTema(G.L.def.tema);
  if (G.L.jaula) G.L.jaula.cae = true;
  ponerCara('feliz', 2500);
  textoFlotante(J.x, J.y - 80, '+1000 ★', '#ffd36e');
  mostrarAviso(`🎉 ¡Venciste al Director Desafinado! ${PERRO} es libre 🐶`, 3600);
  for (const s of ['chispa', 'corazon', 'nota_dorada', 'brillo2']) emitir(J.x, J.y - 60, s, 6, { h: 16, disp: 7, vy: 0, subir: 3, g: 0.05, dec: 0.016 });
}

// Al reintentar durante la pelea, el Director vuelve a empezar (y la reja de entrada se abre)
function reiniciarJefe() {
  const J = G.L && G.L.jefe;
  if (!J || J.estado === 'fin' || J.estado === 'vencido') return;
  Object.assign(J, crearJefe(J));
  for (const r of G.L.rejas) if (r.tipo === 'entrada') r.abierta = true;
  G.L.balas = [];
  G.L.enemigos = G.L.enemigos.filter(e => !e.delJefe);
  AudioSys.musicaTema(G.L.def.tema);
}

// La jaula de Compás cae cuando el Director pierde
function actualizarJaula() {
  const j = G.L.jaula;
  if (!j || j.abierta || !j.cae) return;
  j.vy = Math.min(j.vy + 0.5, 12); j.y += j.vy;
  if (j.y + 58 >= j.suelo) {
    j.y = j.suelo - 58; j.abierta = true; G.shakeT = 200; AudioSys.sfxReja();
    emitir(j.x, j.suelo - 20, 'humo', 6, { h: 18, disp: 4, subir: 1 });
    emitir(j.x, j.suelo - 50, 'corazon', 6, { h: 14, disp: 3, subir: 2 });
    const d = G.perro; d.oculto = false; d.x = j.x; d.y = j.suelo; d.hist = [];
    setTimeout(() => AudioSys.sfxLadrido(), 200);
    textoFlotante(j.x, j.suelo - 70, '¡Guau guau!', '#fff');
  }
}

/* ---------- Pareja que espera y perrito ---------- */
function actualizarNPC() {
  const n = G.npc, p = G.player;
  const d = Math.abs(p.x - n.x);
  n.dir = p.x < n.x ? -1 : 1;
  if (n.tipo === 'ella') setAnim(n, d < 280 ? 'festejo' : d < 600 ? 'animo' : 'aburrido');
  else setAnim(n, d < 280 ? 'festejo' : d < 600 ? 'idle' : 'tocar');
  n.animT += PASO;
  if (n.tipo === 'he' && n.anim === 'tocar' && Math.random() < 0.02) emitir(n.x + n.dir * 24, n.y - 70, ['notita1', 'notita2', 'notita3'][Math.floor(Math.random() * 3)], 1, { h: 14, vx: n.dir, disp: 0.8, subir: 1, g: -0.01, dec: 0.012 });
}
function actualizarPerro(sigue) {
  const d = G.perro, p = sigue || G.player;
  if (d.manual) { d.t += PASO; return; } // una escena lo mueve a mano
  const ult = d.hist[d.hist.length - 1];
  if (!ult || Math.abs(ult.x - p.x) + Math.abs(ult.y - p.y) > 0.8) d.hist.push({ x: p.x, y: p.y });
  while (d.hist.length > 26) d.hist.shift();
  const obj = d.hist.length >= 20 ? d.hist[0] : { x: d.x, y: d.y };
  const ox = d.x;
  d.x = lerp(d.x, obj.x, 0.3); d.y = lerp(d.y, obj.y, 0.4);
  d.mov = Math.abs(d.x - ox);
  if (d.mov > 0.3) d.dir = d.x > ox ? 1 : -1; else d.dir = p.x > d.x ? 1 : -1;
  d.t += PASO;
}

/* =====================================================================
   CÁMARA
===================================================================== */
function actualizarCamara(objX, inmediato) {
  const p = G.player;
  const x = objX !== undefined ? objX : p.x - W * (p.dir > 0 ? 0.4 : 0.6);
  const obj = clamp(x, 0, G.L.ancho - W);
  G.camX = inmediato ? obj : G.camX + (obj - G.camX) * 0.08;
}

/* =====================================================================
   DIBUJO DEL MUNDO
===================================================================== */
let patronTierra = null;
function crearPatronTierra() {
  const c = document.createElement('canvas'); c.width = 28; c.height = 28;
  const g = c.getContext('2d');
  g.fillStyle = '#a95f2b'; g.fillRect(0, 0, 28, 28);
  g.fillStyle = '#93501f';
  g.beginPath(); g.moveTo(14, 4); g.lineTo(22, 14); g.lineTo(14, 24); g.lineTo(6, 14); g.fill();
  g.fillStyle = '#b8703a'; g.fillRect(2, 2, 3, 3); g.fillRect(20, 22, 3, 3);
  patronTierra = ctx.createPattern(c, 'repeat');
}

// Dibuja un sprite estirado en 3 partes (bordes intactos, centro repetido)
function tresCortes(n, x, y, w, h, cap) {
  const f = FR[n]; if (!f) return;
  const k = h / f.h, capD = Math.min(cap * k, w / 2), capS = capD / k;
  ctx.drawImage(ATLAS, f.x, f.y, capS, f.h, x, y, capD, h);
  ctx.drawImage(ATLAS, f.x + f.w - capS, f.y, capS, f.h, x + w - capD, y, capD, h);
  const midS = f.w - capS * 2, midD = midS * k;
  for (let tx = x + capD; tx < x + w - capD - 0.5; tx += midD) {
    const dw = Math.min(midD, x + w - capD - tx);
    ctx.drawImage(ATLAS, f.x + capS, f.y, midS * (dw / midD), f.h, tx, y, dw + 0.5, h);
  }
}
function spriteEstirado(n, x, y, w, h) { const f = FR[n]; if (f) ctx.drawImage(ATLAS, f.x, f.y, f.w, f.h, x, y, w, h); }
/* Resplandores ya pintados. shadowBlur es de lo más caro del canvas (en teléfonos la GPU tiene que
   dibujar aparte y desenfocar en cada fotograma), así que las formas fijas con brillo se pintan una
   vez, al doble de resolución como el lienzo principal, y luego solo se copian. */
const _brillos = new Map();
function lienzoBrillo(clave, w, h, pad, pintar) {
  let c = _brillos.get(clave);
  if (!c) {
    c = document.createElement('canvas');
    c.width = Math.ceil((w + pad * 2) * 2); c.height = Math.ceil((h + pad * 2) * 2);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.setTransform(2, 0, 0, 2, pad * 2, pad * 2);
    pintar(g);
    _brillos.set(clave, c);
  }
  return c;
}
// dibuja un lienzo de lienzoBrillo con su esquina de contenido (sin el margen del brillo) en (x, y)
function dibujarBrillo(c, x, y, pad) { ctx.drawImage(c, x - pad, y - pad, c.width / 2, c.height / 2); }
const spriteEn = (g, n, x, y, w, h) => { const f = FR[n]; if (f) g.drawImage(ATLAS, f.x, f.y, f.w, f.h, x, y, w, h); };
// Rellena un rectángulo con baldosas de t px; la primera fila lleva el borde superior de la baldosa
function mosaico(n, x, y, w, h, t) {
  const f = FR[n]; if (!f) return;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const i0 = Math.max(0, Math.floor(-x / t) - 1), i1 = Math.ceil(Math.min(w, W - x + t) / t);
  const cortarY = f.h * 0.32;
  for (let j = 0; j * t < h; j++) {
    for (let i = i0; i < i1; i++) {
      if (j === 0) ctx.drawImage(ATLAS, f.x, f.y, f.w, f.h, x + i * t, y, t + 0.5, t + 0.5);
      else ctx.drawImage(ATLAS, f.x, f.y + cortarY, f.w, f.h - cortarY, x + i * t, y + j * t, t + 0.5, t + 0.5);
    }
  }
  if (h > t * 1.5) { // más oscuro hacia el fondo
    const g = ctx.createLinearGradient(0, y + t, 0, y + h);
    g.addColorStop(0, 'rgba(10,4,24,0)'); g.addColorStop(1, 'rgba(10,4,24,.6)');
    ctx.fillStyle = g; ctx.fillRect(x, y + t, w, h - t);
  }
  ctx.restore();
}

function dibujarPlataforma(pl, camX) {
  const x = Math.round(pl.x - camX), y = pl.y, w = pl.w, h = pl.h;
  if (x + w < -20 || x > W + 20) return;
  switch (pl.t) {
    case 'suelo': {
      const banda = 62;
      if (h > banda) {
        if (!patronTierra) crearPatronTierra();
        ctx.save();
        if (patronTierra.setTransform) patronTierra.setTransform(new DOMMatrix().translateSelf(x % 28, 0));
        ctx.fillStyle = patronTierra; ctx.fillRect(x + 4, y + banda - 12, w - 8, h - banda + 12);
        ctx.restore();
      }
      tresCortes('suelo_grande', x, y - 4, w, Math.min(h, banda) + 4, 26);
      break;
    }
    case 'pasto': tresCortes(w > 110 ? 'pasto_largo' : 'pasto_corto', x, y - 5, w, h + 9, 18); break;
    case 'ladrillo': {
      const cols = Math.max(1, Math.round(w / 34)), filas = Math.max(1, Math.round(h / 34));
      const bw = w / cols, bh = h / filas;
      for (let i = 0; i < cols; i++) for (let j = 0; j < filas; j++) spriteEstirado('bloque_ladrillo', x + i * bw, y + j * bh, bw + 0.5, bh + 0.5);
      break;
    }
    case 'bloque': spriteEstirado('bloque_pasto', x, y - 4, w, h + 4); break;
    case 'bloqueL': spriteEstirado('bloque_ladrillo_pasto', x, y - 4, w, h + 4); break;
    case 'piso': {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, '#8a5a36'); g.addColorStop(1, '#4e2f1c');
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#b07a4c'; ctx.fillRect(x, y, w, 5);
      ctx.strokeStyle = 'rgba(40,20,10,.45)'; ctx.lineWidth = 2;
      for (let i = (-pl.x % 64 + 64) % 64; i < w; i += 64) { ctx.beginPath(); ctx.moveTo(x + i, y + 5); ctx.lineTo(x + i, y + h); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(x, y + 30); ctx.lineTo(x + w, y + 30); ctx.stroke();
      ctx.lineWidth = 1;
      break;
    }
    case 'mesa': {
      ctx.fillStyle = '#5a3820';
      ctx.fillRect(x + 10, y + 12, 9, 480 - y - 12); ctx.fillRect(x + w - 19, y + 12, 9, 480 - y - 12);
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, '#c58a52'); g.addColorStop(1, '#8a5a30');
      ctx.fillStyle = g; rrect(ctx, x, y, w, h, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,220,.85)'; ctx.fillRect(x + 6, y + h - 2, w - 12, 8); // mantel
      ctx.fillStyle = '#e05a7a'; for (let i = x + 10; i < x + w - 12; i += 16) ctx.fillRect(i, y + h - 2, 8, 8);
      // vela
      ctx.fillStyle = '#f1e6c8'; ctx.fillRect(x + w / 2 - 3, y - 14, 6, 14);
      ctx.fillStyle = '#ffcf5e'; ctx.beginPath(); ctx.ellipse(x + w / 2, y - 18 + Math.sin(G.tiempo / 120) * 0.8, 3, 6, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,200,90,.12)'; ctx.beginPath(); ctx.arc(x + w / 2, y - 18, 22, 0, 7); ctx.fill();
      break;
    }
    case 'estante':
      ctx.fillStyle = '#3d2616';
      ctx.beginPath(); ctx.moveTo(x + 12, y + h); ctx.lineTo(x + 12, y + h + 22); ctx.lineTo(x + 34, y + h); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + w - 12, y + h); ctx.lineTo(x + w - 12, y + h + 22); ctx.lineTo(x + w - 34, y + h); ctx.fill();
      ctx.fillStyle = '#9b6a3f'; rrect(ctx, x, y, w, h, 3); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(x + 2, y + 1, w - 4, 3);
      break;
    case 'barra': {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, '#6b3f25'); g.addColorStop(1, '#3a2216');
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#d9a46a'; rrect(ctx, x - 6, y - 4, w + 12, 12, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(255,220,170,.18)';
      for (let i = 14; i < w; i += 28) { ctx.strokeRect(x + i - 10, y + 18, 20, h - 30); }
      break;
    }
    case 'escenario': {
      ctx.fillStyle = '#3a1830'; ctx.fillRect(x, y, w, h);
      const g = ctx.createLinearGradient(0, y, 0, y + 12);
      g.addColorStop(0, '#c8875a'); g.addColorStop(1, '#8a5530');
      ctx.fillStyle = g; ctx.fillRect(x, y, w, 12);
      for (let i = 20; i < w; i += 60) {
        const on = Math.floor(G.tiempo / 400 + i) % 3;
        ctx.fillStyle = ['#ff7fb0', '#ffd36e', '#9ecbff'][on];
        ctx.beginPath(); ctx.arc(x + i, y + 30, 5, 0, 7); ctx.fill();
      }
      break;
    }
    case 'estrella': {
      dibujarBrillo(lienzoBrillo('estrella|' + w, w, 10, 14, g => {
        g.shadowColor = 'rgba(255,230,120,.9)'; g.shadowBlur = 16;
        const gr = g.createLinearGradient(0, 0, w, 0);
        gr.addColorStop(0, '#ffd76e'); gr.addColorStop(0.5, '#fff3c0'); gr.addColorStop(1, '#ffd76e');
        g.fillStyle = gr; rrect(g, 0, 0, w, 10, 5); g.fill();
      }), x, y, 14);
      spr('estrella', x + 2, y + 12, { h: 20, medio: true, rot: G.tiempo / 900 });
      spr('estrella', x + w - 2, y + 12, { h: 20, medio: true, rot: -G.tiempo / 900 });
      break;
    }
    case 'nube': {
      dibujarBrillo(lienzoBrillo('nube|' + w, w, 40, 30, g => {
        g.fillStyle = 'rgba(225,225,255,.92)'; g.shadowColor = 'rgba(180,180,255,.7)'; g.shadowBlur = 12;
        const n = Math.max(2, Math.round(w / 34));
        for (let i = 0; i <= n; i++) { g.beginPath(); g.arc((i / n) * w, 12 + (i % 2) * 4, 16 + (i % 2) * 4, 0, 7); g.fill(); }
        g.fillRect(0, 10, w, 14);
      }), x, y, 30);
      break;
    }
    case 'piedra': mosaico('b_piedra', x, y - 3, w, h + 3, 40); break;
    case 'lava': {
      mosaico('b_lava', x, y, w, h, 40);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, y - 60, 0, y + 8);
      g.addColorStop(0, 'rgba(255,90,20,0)'); g.addColorStop(1, `rgba(255,110,30,${0.3 + Math.sin(G.tiempo / 300) * 0.07})`);
      ctx.fillStyle = g; ctx.fillRect(x, y - 60, w, 68);
      ctx.restore();
      for (let i = 0; i < w / 50; i++) { // burbujas
        const ph = (G.tiempo / 1100 + i * 0.37) % 1, bx = x + ((i * 53 + 17) % Math.max(1, w - 8)) + 4;
        ctx.fillStyle = `rgba(255,210,90,${0.9 * (1 - ph)})`;
        ctx.beginPath(); ctx.arc(bx, y + 6 - ph * 22, 2 + ph * 3, 0, 7); ctx.fill();
      }
      break;
    }
    case 'isla': { const f = FR.isla, hd = w * f.h / f.w; spriteEstirado('isla', x, y - hd * 0.2, w, hd); break; }
    case 'teclas': {
      if (pl.oculta) break;
      ctx.save();
      ctx.globalAlpha = 1 - (pl.aparece || 0);
      const off = pl.pisadaT > 0 ? (Math.random() - 0.5) * 3 : 0;
      if (pl.pisadaT > 0 || pl.pisadaT === 0) {
        dibujarBrillo(lienzoBrillo('teclas|' + w, w, 30, 12, g => { g.shadowColor = 'rgba(255,120,120,.9)'; g.shadowBlur = 10; spriteEn(g, 'teclas', 0, 0, w, 30); }), x + off, y - 4, 12);
      } else spriteEstirado('teclas', x + off, y - 4, w, 30);
      ctx.restore();
      break;
    }
    case 'pentagrama': {
      dibujarBrillo(lienzoBrillo('pentagrama|' + w, w + 12, 38, 12, g => { g.shadowColor = 'rgba(190,220,255,.8)'; g.shadowBlur = 12; spriteEn(g, 'pentagrama', 0, 0, w + 12, 38); }), x - 6, y - 10, 12);
      break;
    }
  }
}

function dibujarTubo(t, camX) {
  const x = t.x - camX; if (x + t.w < -40 || x > W + 40) return;
  const n = t.t === 'tubo_b' ? 'tubo_b' : 'tubo', f = FR[n];
  const k = t.w / f.w, top = f.h * 0.3, bot = f.h * 0.1;
  const topD = top * k, botD = bot * k;
  if (t.vientoT > 0) { // columna de viento
    const a = Math.min(1, t.vientoT / 600) * 0.22;
    const g = ctx.createLinearGradient(0, t.y - 300, 0, t.y);
    g.addColorStop(0, 'rgba(200,240,255,0)'); g.addColorStop(1, `rgba(200,240,255,${a})`);
    ctx.fillStyle = g; ctx.fillRect(x - 6, t.y - 300, t.w + 12, 300);
    ctx.strokeStyle = `rgba(235,250,255,${a * 2.5})`; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const yy = t.y - ((G.tiempo / 3 + i * 75) % 300);
      ctx.beginPath(); ctx.moveTo(x + 8 + i * 11, yy); ctx.quadraticCurveTo(x + 14 + i * 11, yy - 18, x + 6 + i * 11, yy - 36); ctx.stroke();
    }
    ctx.lineWidth = 1;
  }
  ctx.drawImage(ATLAS, f.x, f.y, f.w, top, x, t.y, t.w, topD);
  const cuerpo = t.h - topD - botD;
  if (cuerpo > 0) ctx.drawImage(ATLAS, f.x, f.y + top, f.w, f.h - top - bot, x, t.y + topD - 0.5, t.w, cuerpo + 1);
  ctx.drawImage(ATLAS, f.x, f.y + f.h - bot, f.w, bot, x, t.y + t.h - botD, t.w, botD);
}

function dibujarTrampa(t, camX) {
  const x = t.x - camX; if (x + t.w < -20 || x > W + 20) return;
  if (t.t === 'onda') { // ecualizador que se enciende y se apaga
    ctx.fillStyle = '#1d1430'; rrect(ctx, x - 3, t.base - 7, t.w + 6, 9, 3); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (t.activa) {
      const k = 0.78 + Math.sin(G.tiempo / 60) * 0.22, hh = 52 * k;
      spriteEstirado('onda', x, t.base - hh, t.w, hh);
    } else {
      const avisa = t.offT <= 0 && t.ciclo > 2100; // está por encenderse
      ctx.globalAlpha = avisa ? 0.45 + Math.random() * 0.3 : 0.28;
      spriteEstirado('onda', x, t.base - (avisa ? 16 : 7), t.w, avisa ? 16 : 7);
    }
    ctx.restore();
    return;
  }
  if (t.t === 'parlante') { // empuja con su retumbe
    const pulso = t.activa ? Math.sin(G.tiempo / 45) * 0.05 : 0;
    const avisa = !t.activa && t.offT <= 0 && t.ciclo > 2900;
    spr(t.activa ? 'parlante2' : 'parlante1', x + t.w / 2 + (avisa ? (Math.random() - 0.5) * 2 : 0), t.base, { h: 60 * (1 + pulso), sx: 1 + pulso, centro: true, alpha: t.offT > 0 ? 0.6 : 1 });
    if (t.offT > 0) { ctx.fillStyle = 'rgba(190,225,255,.9)'; ctx.font = `bold 14px ${FUENTE}`; ctx.textAlign = 'center'; ctx.fillText('zZ', x + t.w / 2 + 16, t.base - 66 - Math.sin(G.tiempo / 300) * 3); }
    return;
  }
  if (t.t === 'estatica') {
    if (!t.activa) {
      ctx.fillStyle = 'rgba(120,120,150,.55)';
      for (let i = 0; i < t.w; i += 12) { ctx.beginPath(); ctx.moveTo(x + i, t.base); ctx.lineTo(x + i + 6, t.base - 8); ctx.lineTo(x + i + 12, t.base); ctx.fill(); }
      return;
    }
    const fl = 0.6 + Math.random() * 0.4;
    ctx.save();
    ctx.shadowColor = '#b77bff'; ctx.shadowBlur = 12;
    ctx.fillStyle = `rgba(170,110,255,${fl})`;
    ctx.beginPath();
    for (let i = 0; i < t.w; i += 12) { ctx.moveTo(x + i, t.base); ctx.lineTo(x + i + 6, t.base - 18 - Math.random() * 3); ctx.lineTo(x + i + 12, t.base); }
    ctx.fill();
    ctx.strokeStyle = `rgba(230,210,255,${fl})`; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= t.w; i += 8) ctx.lineTo(x + i, t.base - 10 - Math.random() * 12);
    ctx.stroke();
    ctx.restore();
  } else { // vapor de cafetera
    ctx.fillStyle = '#2a2a30'; rrect(ctx, x, t.base - 8, t.w, 10, 3); ctx.fill();
    ctx.fillStyle = '#555'; for (let i = 6; i < t.w - 4; i += 9) ctx.fillRect(x + i, t.base - 6, 4, 6);
    const ciclo = (G.tiempo + t.fase) % 2800;
    if (t.activa) {
      for (let i = 0; i < 7; i++) {
        const yy = t.base - ((G.tiempo / 4 + i * 14) % 92);
        const a = 0.55 * (1 - (t.base - yy) / 92);
        ctx.fillStyle = `rgba(245,245,255,${a})`;
        ctx.beginPath(); ctx.arc(x + t.w / 2 + Math.sin(yy / 9 + i) * 8, yy, 10 + (t.base - yy) / 10, 0, 7); ctx.fill();
      }
    } else if (t.offT <= 0 && ciclo > 2300) { // aviso antes de salir
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.beginPath(); ctx.arc(x + t.w / 2, t.base - 12, 6 + Math.random() * 3, 0, 7); ctx.fill();
    }
  }
}

function dibujarReja(r, camX) {
  const x = r.x - camX; if (x < -60 || x > W + 60) return;
  const off = r.abrirT * (r.h - 10);
  ctx.save();
  ctx.beginPath(); ctx.rect(x - 30, -200, 90, r.y + r.h + 200); ctx.clip();
  const y = r.y - off;
  ctx.strokeStyle = '#2b2540'; ctx.lineWidth = 6;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x + 4 + i * 11, y); ctx.lineTo(x + 4 + i * 11, y + r.h); ctx.stroke(); }
  ctx.strokeStyle = '#4a4070'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x + 3 + i * 11, y); ctx.lineTo(x + 3 + i * 11, y + r.h); ctx.stroke(); }
  ctx.fillStyle = '#2b2540';
  for (let yy = y + r.h - 40; yy > y; yy -= 80) ctx.fillRect(x - 4, yy, 38, 6);
  ctx.restore();
  if (!r.abierta && r.tipo === 'llave') { // candado en forma de corazón
    const cy = r.y + r.h - 70 + Math.sin(G.tiempo / 300) * 2;
    ctx.save(); ctx.shadowColor = '#ffd36e'; ctx.shadowBlur = 10;
    ctx.strokeStyle = '#d9a640'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x + 15, cy - 12, 9, Math.PI, 0); ctx.stroke();
    spr('corazon', x + 15, cy + 12, { h: 26, medio: true });
    ctx.restore();
  }
}

// Decoración de cada nivel (sprites y figuras dibujadas)
function dibujarDecor(camX) {
  const t = G.tiempo, prog = G.L.def.id === 'parque' ? progresoAtardecer() : 1;
  for (const d of G.L.decor) {
    const [tipo, dx, dy, dh] = d;
    const x = dx - camX;
    if (tipo === 'banderines') { if (x + dh > -20 && x < W + 20) dibujarBanderines(x, dy, dh); continue; }
    if (x < -260 || x > W + 260) continue;
    switch (tipo) {
      case 'puesto': { // puesto de comida del festival
        ctx.fillStyle = '#5a3a2a'; ctx.fillRect(x - 46, dy - 60, 6, 60); ctx.fillRect(x + 40, dy - 60, 6, 60);
        ctx.fillStyle = '#7a4a30'; ctx.fillRect(x - 50, dy - 34, 100, 34);
        ctx.fillStyle = '#f3e2c4'; ctx.fillRect(x - 50, dy - 38, 100, 6);
        for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#fff4e0' : '#e8507a'; ctx.beginPath(); ctx.moveTo(x - 58 + i * 20, dy - 66); ctx.lineTo(x - 38 + i * 20, dy - 66); ctx.lineTo(x - 38 + i * 20, dy - 56); ctx.quadraticCurveTo(x - 48 + i * 20, dy - 48, x - 58 + i * 20, dy - 56); ctx.fill(); }
        ctx.fillStyle = '#c23c62'; ctx.fillRect(x - 58, dy - 72, 120, 7);
        spr(dh || 'cafe', x - 20, dy - 38, { h: 18 }); spr('coctel', x + 16, dy - 38, { h: 22 });
        break;
      }
      case 'globos': // racimo de globos que se mecen
        for (let i = 0; i < 4; i++) {
          const gx = x + (i - 1.5) * 13 + Math.sin(t / 700 + i) * 4, gy = dy - 70 - (i % 2) * 14;
          ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.moveTo(x, dy); ctx.lineTo(gx, gy + 12); ctx.stroke();
          ctx.fillStyle = ['#ff7fb0', '#ffd36e', '#9ecbff', '#a8ff9e'][i]; ctx.beginPath(); ctx.ellipse(gx, gy, 10, 13, 0, 0, 7); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.arc(gx - 3, gy - 5, 3, 0, 7); ctx.fill();
        }
        break;
      case 'pantalla': { // gran escenario: estructura y pantalla con ecualizador
        ctx.strokeStyle = '#3a3050'; ctx.lineWidth = 5;
        ctx.strokeRect(x - 210, dy - 300, 420, 300);
        ctx.lineWidth = 2; for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.moveTo(x - 210 + i * 30, dy - 300); ctx.lineTo(x - 180 + i * 30, dy - 285); ctx.stroke(); }
        ctx.lineWidth = 1;
        ctx.fillStyle = '#120c24'; ctx.fillRect(x - 120, dy - 270, 240, 120);
        ctx.save(); ctx.beginPath(); ctx.rect(x - 116, dy - 266, 232, 112); ctx.clip();
        ctx.globalCompositeOperation = 'lighter';
        spriteEstirado('onda', x - 116, dy - 250 + Math.sin(t / 200) * 6, 232, 90 + Math.sin(t / 130) * 14);
        ctx.restore();
        break;
      }
      case 'cristal': { // cúmulo de cristales de la pared (decoración, no se recoge)
        const hc = dh || 30, col = ['150,120,255', '110,200,255', '255,130,210'][Math.abs(Math.round(dx / 97)) % 3];
        const brillo = 0.3 + Math.sin(t / 500 + dx) * 0.12;
        const g = ctx.createRadialGradient(x, dy - hc / 2, 2, x, dy - hc / 2, hc * 1.6);
        g.addColorStop(0, `rgba(${col},${brillo})`); g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, dy - hc / 2, hc * 1.6, 0, 7); ctx.fill();
        for (const [ox, k, r] of [[-hc * 0.42, 0.6, -0.4], [hc * 0.4, 0.7, 0.35], [0, 1, 0]]) {
          ctx.save(); ctx.translate(x + ox, dy); ctx.rotate(r);
          const w = hc * 0.22 * k + 3, hh = hc * k;
          ctx.fillStyle = `rgba(${col},.55)`; ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(-w, -hh * 0.75); ctx.lineTo(0, -hh); ctx.lineTo(w, -hh * 0.75); ctx.lineTo(w, 0); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-w * 0.5, -hh * 0.7, w * 0.35, hh * 0.6);
          ctx.restore();
        }
        break;
      }
      case 'estalagmita':
        ctx.fillStyle = '#2b2142'; ctx.beginPath(); ctx.moveTo(x - (dh || 60) * 0.32, dy); ctx.lineTo(x, dy - (dh || 60)); ctx.lineTo(x + (dh || 60) * 0.32, dy); ctx.fill();
        ctx.fillStyle = 'rgba(160,140,220,.25)'; ctx.beginPath(); ctx.moveTo(x - 3, dy - (dh || 60) * 0.85); ctx.lineTo(x, dy - (dh || 60)); ctx.lineTo(x + (dh || 60) * 0.12, dy); ctx.lineTo(x + 2, dy); ctx.fill();
        break;
      case 'antorcha': {
        ctx.fillStyle = '#3a2a22'; ctx.fillRect(x - 3, dy - 70, 6, 70);
        ctx.fillStyle = '#6a4a32'; ctx.fillRect(x - 8, dy - 78, 16, 10);
        const fl = Math.sin(t / 70) * 2 + Math.random() * 1.5;
        const g = ctx.createRadialGradient(x, dy - 88, 2, x, dy - 88, 70);
        g.addColorStop(0, 'rgba(255,180,90,.45)'); g.addColorStop(1, 'rgba(255,140,60,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, dy - 88, 70, 0, 7); ctx.fill();
        ctx.fillStyle = '#ff9a3c'; ctx.beginPath(); ctx.ellipse(x, dy - 88 - fl / 2, 7, 12 + fl, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.ellipse(x, dy - 85, 3.5, 6, 0, 0, 7); ctx.fill();
        break;
      }
      case 'espiral':
        spr('espiral', x, dy, { h: dh || 64, medio: true, rot: t / 900, alpha: 0.7 });
        break;
      case 'banca':
        // banca de madera con patas de hierro
        ctx.fillStyle = '#2b2230'; ctx.fillRect(x - 36, dy - 24, 6, 24); ctx.fillRect(x + 30, dy - 24, 6, 24); ctx.fillRect(x - 36, dy - 62, 5, 40); ctx.fillRect(x + 31, dy - 62, 5, 40);
        for (const [yy, hh] of [[-30, 7], [-52, 6], [-62, 6]]) {
          ctx.fillStyle = '#9a5b32'; rrect(ctx, x - 42, dy + yy, 84, hh, 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,214,160,.35)'; ctx.fillRect(x - 40, dy + yy, 80, 2);
        }
        ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x - 40, dy - 2, 80, 2);
        break;
      case 'farol': {
        ctx.fillStyle = '#2d2438'; ctx.fillRect(x - 3, dy - 112, 6, 112); ctx.fillRect(x - 9, dy - 6, 18, 6);
        const on = G.L.def.id === 'parque' ? clamp((prog - 0.35) * 2.2, 0.15, 1) : 1;
        ctx.fillStyle = `rgba(255,217,138,${0.4 + on * 0.6})`; ctx.beginPath(); ctx.arc(x, dy - 118, 11, 0, 7); ctx.fill();
        const g = ctx.createRadialGradient(x, dy - 118, 4, x, dy - 118, 60);
        g.addColorStop(0, `rgba(255,217,138,${0.35 * on})`); g.addColorStop(1, 'rgba(255,217,138,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, dy - 118, 60, 0, 7); ctx.fill();
        break;
      }
      case 'kiosco': {
        ctx.fillStyle = '#efe2d0'; for (const cx of [-120, -40, 40, 120]) ctx.fillRect(x + cx - 5, dy - 150, 10, 150);
        ctx.fillStyle = '#b5486e'; ctx.beginPath(); ctx.moveTo(x - 150, dy - 148); ctx.lineTo(x, dy - 225); ctx.lineTo(x + 150, dy - 148); ctx.fill();
        ctx.fillStyle = '#d96a8e'; ctx.fillRect(x - 150, dy - 152, 300, 10);
        ctx.fillStyle = '#e8d6c0'; ctx.fillRect(x - 140, dy - 8, 280, 8);
        for (let i = 0; i < 9; i++) { // guirnalda de luces
          const lx = x - 130 + i * 32.5, ly = dy - 138 + Math.sin(i / 8 * Math.PI) * 14;
          ctx.fillStyle = ['#ffd36e', '#ff9ecb', '#9ecbff'][i % 3]; ctx.beginPath(); ctx.arc(lx, ly, 4, 0, 7); ctx.fill();
        }
        spr('corazon', x, dy - 200, { h: 24, medio: true });
        break;
      }
      case 'cuadro':
        ctx.fillStyle = '#7a5532'; ctx.fillRect(x - 34, dy - 26, 68, 52);
        ctx.fillStyle = '#e9d8b9'; ctx.fillRect(x - 28, dy - 20, 56, 40);
        spr(['nota_morada', 'saxo_mini', 'teclado', 'corazon_b'][Math.abs(Math.round(dx / 100)) % 4], x, dy, { h: 30, medio: true });
        break;
      case 'lampara': {
        ctx.strokeStyle = '#2a1a22'; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 70); ctx.stroke();
        ctx.fillStyle = '#c0884a'; ctx.beginPath(); ctx.moveTo(x - 22, 92); ctx.lineTo(x - 10, 70); ctx.lineTo(x + 10, 70); ctx.lineTo(x + 22, 92); ctx.fill();
        const g = ctx.createRadialGradient(x, 95, 4, x, 140, 140);
        g.addColorStop(0, 'rgba(255,210,140,.35)'); g.addColorStop(1, 'rgba(255,210,140,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 20, 92); ctx.lineTo(x - 120, 470); ctx.lineTo(x + 120, 470); ctx.lineTo(x + 20, 92); ctx.fill();
        break;
      }
      case 'cafetera':
        ctx.fillStyle = '#c9c9d4'; rrect(ctx, x - 24, dy - 46, 48, 44, 6); ctx.fill();
        ctx.fillStyle = '#5d5d6a'; ctx.fillRect(x - 18, dy - 40, 36, 10);
        ctx.fillStyle = '#e05a7a'; ctx.beginPath(); ctx.arc(x + 12, dy - 22, 4, 0, 7); ctx.fill();
        spr('cafe', x - 8, dy - 2, { h: 18 });
        break;
      case 'cartel': {
        const on = 0.75 + Math.sin(t / 200) * 0.15 + (Math.random() < 0.02 ? -0.4 : 0);
        ctx.save(); ctx.shadowColor = '#ff6fae'; ctx.shadowBlur = 18 * on;
        ctx.strokeStyle = `rgba(255,120,180,${on})`; ctx.lineWidth = 3; rrect(ctx, x - 110, dy - 26, 220, 52, 12); ctx.stroke();
        ctx.fillStyle = `rgba(255,190,220,${on})`; ctx.font = `bold 30px ${FUENTE}`; ctx.textAlign = 'center';
        ctx.fillText('♪ Bohemios ♪', x, dy + 10);
        ctx.restore();
        break;
      }
      case 'telon':
        for (const s of [-1, 1]) {
          const g = ctx.createLinearGradient(x + s * 240, 0, x + s * 180, 0);
          g.addColorStop(0, '#7a1838'); g.addColorStop(1, '#b02a55');
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + s * 260, 0); ctx.lineTo(x + s * 170, 0); ctx.quadraticCurveTo(x + s * 200, 200, x + s * 250, dy); ctx.lineTo(x + s * 260, dy); ctx.fill();
        }
        ctx.fillStyle = '#5a1028'; ctx.fillRect(x - 260, 0, 520, 26);
        break;
      case 'camara_tripode':
        ctx.strokeStyle = '#222'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x, dy - 60); ctx.lineTo(x - 18, dy); ctx.moveTo(x, dy - 60); ctx.lineTo(x + 18, dy); ctx.moveTo(x, dy - 60); ctx.lineTo(x, dy); ctx.stroke();
        ctx.lineWidth = 1;
        spr('camara', x, dy - 58, { h: 28, flip: true });
        break;
      case 'baranda':
        ctx.fillStyle = '#3b3358';
        ctx.fillRect(x, dy - 44, G.L.ancho - dx, 6); ctx.fillRect(x, dy - 22, G.L.ancho - dx, 4);
        for (let i = 0; i < G.L.ancho - dx; i += 40) ctx.fillRect(x + i, dy - 44, 5, 44);
        break;
      case 'telescopio':
        ctx.strokeStyle = '#2f2a44'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x, dy - 50); ctx.lineTo(x - 16, dy); ctx.moveTo(x, dy - 50); ctx.lineTo(x + 16, dy); ctx.stroke();
        ctx.lineWidth = 1;
        ctx.save(); ctx.translate(x, dy - 54); ctx.rotate(-0.5);
        ctx.fillStyle = '#c9b48a'; rrect(ctx, -26, -7, 56, 14, 5); ctx.fill(); ctx.fillStyle = '#8a7a5a'; ctx.fillRect(22, -9, 8, 18);
        ctx.restore();
        break;
      default:
        if (FR[tipo]) spr(tipo, x, dy, { h: dh, centro: true });
    }
  }
}

// Guirnalda de banderines de colores entre dos postes
function dibujarBanderines(x, y, ancho) {
  const tramos = Math.max(1, Math.round(ancho / 240));
  const colores = ['#ff7fb0', '#ffd36e', '#9ecbff', '#a8ff9e', '#d9a0ff'];
  for (let k = 0; k < tramos; k++) {
    const x0 = x + (k * ancho) / tramos, x1 = x + ((k + 1) * ancho) / tramos, caida = 34;
    ctx.strokeStyle = 'rgba(255,240,220,.55)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo((x0 + x1) / 2, y + caida * 2, x1, y); ctx.stroke(); ctx.lineWidth = 1;
    for (let i = 1; i < 10; i++) {
      const u = i / 10, bx = lerp(x0, x1, u), by = y + 4 * caida * u * (1 - u) + Math.sin(G.tiempo / 400 + i + k) * 1.2;
      ctx.fillStyle = colores[(i + k) % colores.length];
      ctx.beginPath(); ctx.moveTo(bx - 7, by); ctx.lineTo(bx + 7, by); ctx.lineTo(bx, by + 15); ctx.fill();
    }
  }
}

// ---------- Fondos (parallax) ----------
function progresoAtardecer() { return G.player ? clamp(G.player.x / G.L.ancho, 0, 1) : 0; }
const ESTRELLAS_FONDO = (() => { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({ length: 110 }, (_, i) => ({ x: r() * W, y: r() * H * 0.8, s: i % 6 === 0 ? 3 : 2, f: r() * 6.28 })); })();
let fugaz = null, fuegosFondo = [];
function dibujarFondo() {
  const id = G.L.def.id, cam = G.camX, t = G.tiempo;
  if (id === 'parque') {
    const pr = progresoAtardecer();
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, mezclaColor('#ff9a5a', '#7d3f8f', pr)); g.addColorStop(0.45, mezclaColor('#ec7096', '#c4506e', pr)); g.addColorStop(1, mezclaColor('#5b2a6e', '#2a1a4a', pr));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const sy = 110 + pr * 230;
    ctx.fillStyle = 'rgba(255,224,138,.25)'; ctx.beginPath(); ctx.arc(W - 200, sy, 84, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(W - 200, sy, 54, 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(255,255,230,${pr * 0.7})`;
    for (let i = 0; i < 40 * pr; i++) { const e = ESTRELLAS_FONDO[i]; ctx.fillRect(e.x, e.y * 0.5, 2, 2); }
    ctx.fillStyle = 'rgba(255,200,220,.45)';
    for (let i = 0; i < 6; i++) {
      const x = ((i * 430 - cam * 0.15 + t * 0.01) % (W + 300) + W + 300) % (W + 300) - 150;
      ctx.beginPath(); ctx.ellipse(x, 80 + (i % 3) * 40, 74, 16, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = mezclaColor('#7a3d68', '#3d2450', pr);
    for (let i = -1; i < 5; i++) { const x = i * 460 - (cam * 0.25 % 460); ctx.beginPath(); ctx.moveTo(x, H); ctx.quadraticCurveTo(x + 230, 240, x + 460, H); ctx.fill(); }
    // árboles lejanos (sprite en silueta suave)
    ctx.save(); ctx.globalAlpha = 0.28;
    for (let i = -1; i < 7; i++) { const x = i * 190 - (cam * 0.4 % 190); spr('arbol', x, 430, { h: 110, centro: true }); }
    ctx.restore();
    ctx.fillStyle = mezclaColor('#5e2d55', '#2c1a3e', pr);
    for (let i = -1; i < 6; i++) { const x = i * 380 - (cam * 0.5 % 380); ctx.beginPath(); ctx.moveTo(x, H); ctx.quadraticCurveTo(x + 190, 330, x + 380, H); ctx.fill(); }
  } else if (id === 'cafe') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#4a3050'); g.addColorStop(1, '#2a1a35');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,.05)';
    for (let x = -(cam * 0.6) % 90; x < W; x += 90) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let i = -1; i < 4; i++) {
      const x = i * 560 - (cam * 0.5 % 560);
      ctx.fillStyle = '#1c2742'; ctx.fillRect(x, 70, 240, 200);
      // ciudad bajo la lluvia
      ctx.fillStyle = '#2b3a5c'; for (let b = 0; b < 6; b++) ctx.fillRect(x + b * 40, 200 - (b * 37 % 60), 34, 70 + (b * 37 % 60));
      ctx.fillStyle = 'rgba(255,220,130,.5)'; for (let b = 0; b < 10; b++) ctx.fillRect(x + 8 + (b * 53 % 220), 210 + (b * 29 % 50), 4, 5);
      ctx.strokeStyle = 'rgba(160,200,255,.55)';
      for (let r = 0; r < 16; r++) {
        const rx = x + 8 + ((r * 37) % 224), ry = 74 + ((r * 53 + t / 4 * (1 + (r % 3))) % 190);
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 3, ry + 11); ctx.stroke();
      }
      if (Math.sin(t / 2700 + i * 2) > 0.992) { ctx.fillStyle = 'rgba(200,220,255,.3)'; ctx.fillRect(x, 70, 240, 200); }
      ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 7; ctx.strokeRect(x, 70, 240, 200);
      ctx.beginPath(); ctx.moveTo(x + 120, 70); ctx.lineTo(x + 120, 270); ctx.moveTo(x, 170); ctx.lineTo(x + 240, 170); ctx.stroke(); ctx.lineWidth = 1;
    }
    ctx.fillStyle = '#3a2232'; ctx.fillRect(0, 330, W, 150); // zócalo
    ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(0, 330, W, 4);
    ctx.strokeStyle = 'rgba(255,220,150,.35)';
    ctx.beginPath(); ctx.moveTo(0, 30); ctx.quadraticCurveTo(W / 2, 80, W, 30); ctx.stroke();
    for (let x = 30; x < W; x += 70) {
      const y = 30 + Math.sin(x / W * Math.PI) * 46;
      ctx.fillStyle = `rgba(255,220,130,${0.6 + Math.sin(t / 300 + x) * 0.2})`; ctx.beginPath(); ctx.arc(x, y + 7, 5, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#120a12'; ctx.fillRect(0, 480, W, 60); // sótano bajo las escotillas
  } else if (id === 'festival') {
    const pr = progresoAtardecer();
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, mezclaColor('#4a3a8a', '#120c34', pr)); g.addColorStop(0.55, mezclaColor('#e0688e', '#5a2a72', pr)); g.addColorStop(1, mezclaColor('#ffb36a', '#8a3a6a', pr));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffe6'; // el brillo de cada estrella va en globalAlpha: no se crea un color por estrella
    for (let i = 0; i < 60 * pr; i++) { const e = ESTRELLAS_FONDO[i]; ctx.globalAlpha = pr * 0.8 * (0.5 + 0.5 * Math.sin(t / 600 + e.f)); ctx.fillRect(e.x, e.y * 0.45, 2, 2); }
    ctx.globalAlpha = 1;
    // fuegos artificiales a lo lejos
    if (pr > 0.3 && Math.random() < 0.012) fuegosFondo.push({ x: azar(80, W - 80), y: azar(40, 170), t: 0, c: ['255,140,200', '255,220,120', '150,200,255', '170,255,160'][Math.floor(Math.random() * 4)] });
    for (const f of fuegosFondo) {
      f.t += PASO; const k = f.t / 1300;
      ctx.fillStyle = `rgba(${f.c},${Math.max(0, 1 - k)})`;
      for (let i = 0; i < 14; i++) { const an = i / 14 * Math.PI * 2; ctx.fillRect(f.x + Math.cos(an) * k * 46, f.y + Math.sin(an) * k * 46 + k * k * 18, 2.5, 2.5); }
    }
    fuegosFondo = fuegosFondo.filter(f => f.t < 1300);
    // rueda de la fortuna
    const rx = 700 - (cam * 0.12 % 1800), ry = 210;
    if (rx > -220 && rx < W + 220) {
      ctx.strokeStyle = 'rgba(40,20,70,.75)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(rx - 70, 430); ctx.lineTo(rx, ry); ctx.lineTo(rx + 70, 430); ctx.stroke();
      ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(rx, ry, 130, 0, 7); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const an = t / 6000 + i / 12 * Math.PI * 2, cx = rx + Math.cos(an) * 130, cy = ry + Math.sin(an) * 130;
        ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(cx, cy); ctx.stroke();
        ctx.fillStyle = ['#ff7fb0', '#ffd36e', '#9ecbff'][i % 3]; ctx.globalAlpha = 0.55 + pr * 0.4;
        rrect(ctx, cx - 9, cy, 18, 14, 4); ctx.fill(); ctx.globalAlpha = 1;
      }
      ctx.lineWidth = 1;
    }
    // ciudad con ventanas encendidas
    for (let i = -1; i < 7; i++) {
      const x = i * 170 - (cam * 0.25 % 170), hb = 120 + (Math.abs(i * 7919 + Math.floor(cam * 0.25 / 170) * 31) % 90);
      ctx.fillStyle = mezclaColor('#5a3a7a', '#24163e', pr); ctx.fillRect(x, H - 60 - hb, 120, hb);
      ctx.fillStyle = `rgba(255,220,140,${0.25 + pr * 0.55})`;
      for (let wy = H - 50 - hb; wy < H - 80; wy += 22) for (let wx = x + 12; wx < x + 110; wx += 24) if ((wx * 7 + wy * 3) % 5 < 2) ctx.fillRect(wx, wy, 8, 10);
    }
    // reflectores que barren el cielo
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const bx = ((i * 420 - cam * 0.35) % 1260 + 1260) % 1260 - 150, an = Math.sin(t / 1600 + i * 2) * 0.5;
      const gg = ctx.createLinearGradient(bx, H, bx + Math.sin(an) * 400, H - 500);
      gg.addColorStop(0, `rgba(255,240,200,${0.12 + pr * 0.1})`); gg.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.moveTo(bx - 8, H - 60); ctx.lineTo(bx + Math.sin(an) * 480 - 40, H - 540); ctx.lineTo(bx + Math.sin(an) * 480 + 40, H - 540); ctx.lineTo(bx + 8, H - 60); ctx.fill();
    }
    ctx.restore();
    // público que salta al ritmo
    ctx.fillStyle = mezclaColor('#3a1f4f', '#180e2a', pr);
    for (let i = -1; i < 34; i++) {
      const x = i * 30 - (cam * 0.6 % 30), salto = Math.abs(Math.sin(t / 260 + i * 1.7)) * 5, hh = 22 + (Math.abs(i * 37 + Math.floor(cam * 0.6 / 30) * 13) % 12);
      ctx.beginPath(); ctx.arc(x + 15, H - 66 - hh - salto, 9, 0, 7); ctx.fill();
      rrect(ctx, x + 4, H - 60 - hh - salto, 22, hh + 30, 8); ctx.fill();
      if ((i + Math.floor(t / 500)) % 7 === 0) { ctx.fillRect(x + 22, H - 100 - hh - salto, 4, 26); }
    }
  } else if (id === 'cueva') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0d0820'); g.addColorStop(0.6, '#1f1238'); g.addColorStop(1, '#3a1428');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // cristales lejanos que titilan
    for (let i = 0; i < 26; i++) {
      const e = ESTRELLAS_FONDO[i * 4], x = ((e.x * 2 - cam * 0.15) % (W + 100) + W + 100) % (W + 100) - 50, y = 80 + e.y * 0.55;
      ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(t / 900 + e.f));
      ctx.fillStyle = ['#aa8cff', '#78dcff', '#ff96dc'][i % 3];
      ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 4, y); ctx.lineTo(x, y + 6); ctx.lineTo(x - 4, y); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // capas de roca
    ctx.fillStyle = '#1b1130';
    for (let i = -1; i < 6; i++) { const x = i * 300 - (cam * 0.25 % 300); ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + 60, 300); ctx.lineTo(x + 140, 340); ctx.lineTo(x + 210, 260); ctx.lineTo(x + 300, H); ctx.fill(); }
    ctx.fillStyle = '#140c26';
    for (let i = -1; i < 9; i++) { // estalactitas
      const x = i * 130 - (cam * 0.45 % 130), l = 50 + (Math.abs(i * 7 + Math.floor(cam * 0.45 / 130) * 3) % 5) * 18;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 34, l); ctx.lineTo(x + 70, 0); ctx.fill();
    }
    ctx.fillRect(0, 0, W, 14);
    // gotas
    if (Math.random() < 0.05) emitir(cam + azar(0, W), 20, 'circulo', 1, { h: 7, color: 'rgba(150,200,255,.7)', disp: 0, vy: 2, subir: 0, g: 0.25, dec: 0.02 });
    // resplandor de la lava al fondo
    const gl = ctx.createLinearGradient(0, H - 140, 0, H);
    gl.addColorStop(0, 'rgba(255,90,30,0)'); gl.addColorStop(1, `rgba(255,100,40,${0.28 + Math.sin(t / 700) * 0.05})`);
    ctx.fillStyle = gl; ctx.fillRect(0, H - 140, W, 140);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0b1030'); g.addColorStop(0.7, '#241a4d'); g.addColorStop(1, '#3a2260');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffe6';
    for (const e of ESTRELLAS_FONDO) {
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t / 700 + e.f));
      ctx.fillRect((e.x - cam * 0.03 + W) % W, e.y, e.s, e.s);
    }
    ctx.globalAlpha = 1;
    if (!fugaz && Math.random() < 0.006) fugaz = { x: azar(200, W), y: azar(20, 160), t: 0 };
    if (fugaz) {
      fugaz.t += PASO; const k = fugaz.t / 700;
      ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(fugaz.x - k * 220, fugaz.y + k * 90); ctx.lineTo(fugaz.x - k * 220 + 50, fugaz.y + k * 90 - 20); ctx.stroke(); ctx.lineWidth = 1;
      if (k >= 1) fugaz = null;
    }
    const mx = W - 160, my = 100;
    ctx.fillStyle = 'rgba(253,246,216,.12)'; ctx.beginPath(); ctx.arc(mx, my, 80, 0, 7); ctx.fill();
    ctx.fillStyle = '#fdf6d8'; ctx.beginPath(); ctx.arc(mx, my, 46, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8dcb5'; ctx.beginPath(); ctx.arc(mx - 14, my - 8, 8, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(mx + 12, my + 14, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#1a1440';
    for (let i = -1; i < 5; i++) { const x = i * 430 - (cam * 0.2 % 430); ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + 215, 250); ctx.lineTo(x + 430, H); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,210,120,.7)'; // luces de la ciudad abajo
    for (let i = 0; i < 40; i++) { const x = ((i * 97 - cam * 0.3) % W + W) % W; ctx.fillRect(x, 470 + (i * 13 % 50), 2, 2); }
    ctx.fillStyle = '#241a52';
    for (let i = -1; i < 6; i++) { const x = i * 340 - (cam * 0.4 % 340); ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + 170, 360); ctx.lineTo(x + 340, H); ctx.fill(); }
  }
}

// ---------- Personajes ----------
function dibujarActor(a, camX, opciones) {
  const o = opciones || {};
  const A = a.pose ? {} : (ANIM[a.tipo][a.anim] || ANIM[a.tipo].idle);
  const n = spriteActor(a);
  const x = a.x - camX;
  if (x < -120 || x > W + 120) return;
  let y = a.y, rot = 0, sx = 1, sy = 1;
  if (A.rebote && A.ms) y -= Math.abs(Math.sin(a.animT / (A.ms * 2) * Math.PI)) * A.rebote;
  if (A.vaiven) rot = Math.sin(a.animT / ((A.msVaiven || A.ms) * 2) * Math.PI) * A.vaiven;
  if (A.inclina) rot += A.inclina * a.dir;
  if (a.squashT > 0) { const k = a.squashT / 140; sy = 1 - 0.16 * k; sx = 1 + 0.14 * k; }
  else if (!a.enSuelo && a.vy < -6) { sy = 1.05; sx = 0.96; }
  if (a.enSuelo || o.sombra) { // sombra
    ctx.fillStyle = 'rgba(20,0,30,.25)'; ctx.beginPath(); ctx.ellipse(x, a.y, 20, 5, 0, 0, 7); ctx.fill();
  }
  let alpha = o.alpha !== undefined ? o.alpha : 1;
  if (a === G.player && G.invulnT > 0 && Math.floor(G.tiempo / 90) % 2 === 0) alpha *= 0.35;
  if (a === G.player && G.estrellaT > 0) {
    ctx.save(); ctx.shadowColor = `hsl(${(G.tiempo / 4) % 360},100%,70%)`; ctx.shadowBlur = 18;
    spr(n, x, y, { flip: a.dir < 0, rot, sx, sy, alpha });
    ctx.restore();
  } else spr(n, x, y, { flip: a.dir < 0, rot, sx, sy, alpha });
}

function dibujarPerro(camX) {
  const d = G.perro, x = d.x - camX;
  if (d.oculto || x < -60 || x > W + 60) return;
  const corre = d.mov > 0.4;
  const bob = corre ? Math.abs(Math.sin(d.t / 90)) * 3 : 0;
  ctx.fillStyle = 'rgba(20,0,30,.22)'; ctx.beginPath(); ctx.ellipse(x, d.y, 12, 3, 0, 0, 7); ctx.fill();
  spr('perro', x, d.y - bob, { h: ALTO_PERRO, flip: d.dir > 0, centro: true, rot: corre ? Math.sin(d.t / 90) * 0.06 : 0, sy: corre ? 1 : 0.94 });
}

function dibujarItems(camX) {
  const t = G.tiempo, nv = G.nivelIdx;
  for (const it of G.L.items) {
    if (it.tomado) continue;
    const x = it.x - camX; if (x < -40 || x > W + 40) continue;
    const bob = Math.sin(t / 300 + it.fase) * 5, y = it.y + bob;
    switch (it.t) {
      case 'moneda': spr(['moneda1', 'moneda2', 'moneda3', 'moneda2'][Math.floor(t / 130 + it.fase) % 4], x, y, { h: 24, medio: true }); break;
      case 'corazon': { const k = 1 + Math.sin(t / 180) * 0.08; spr('corazon', x, y, { h: 26 * k, medio: true }); break; }
      case 'colec': case 'recuerdo': case 'llave': case 'estrella': {
        const n = it.t === 'colec' ? colecSpr(nv, it.i) : it.t === 'recuerdo' ? recuerdoSpr(nv) : it.t === 'llave' ? 'llave' : 'estrella_cara';
        const halo = it.t === 'estrella' ? `hsla(${(t / 5) % 360},100%,75%,.45)` : it.t === 'colec' ? 'rgba(255,240,180,.35)' : 'rgba(255,215,120,.45)';
        const g = ctx.createRadialGradient(x, y, 2, x, y, 30);
        g.addColorStop(0, halo); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 30, 0, 7); ctx.fill();
        spr(n, x, y, { h: it.t === 'recuerdo' ? 32 : 28, medio: true, rot: it.t === 'recuerdo' && nv === 1 ? t / 400 : Math.sin(t / 400) * 0.12 });
        if (Math.random() < 0.04) emitir(it.x + azar(-14, 14), it.y + azar(-14, 14), 'chispa2', 1, { h: 8, disp: 0.5, subir: 0.6, g: 0, dec: 0.03 });
        break;
      }
      case 'cafe':
        spr('cafe', x, y + 14, { h: 30 });
        ctx.strokeStyle = 'rgba(255,255,255,.45)';
        ctx.beginPath(); ctx.moveTo(x - 4, y - 18); ctx.quadraticCurveTo(x - 9, y - 26, x - 3, y - 34); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 4, y - 18); ctx.quadraticCurveTo(x + 9, y - 25, x + 4, y - 32); ctx.stroke();
        break;
      case 'coctel': spr('coctel', x, y + 16, { h: 34 }); break;
      case 'diamante': {
        const g = ctx.createRadialGradient(x, y, 2, x, y, 24);
        g.addColorStop(0, 'rgba(140,220,255,.5)'); g.addColorStop(1, 'rgba(140,220,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 24, 0, 7); ctx.fill();
        spr('diamante', x, y, { h: 24, medio: true, sx: Math.cos(t / 260) });
        break;
      }
    }
  }
}

// Fotograma de cada monstruo según lo que esté haciendo
function spriteEnemigo(e) {
  const t = e.tt, alt = ms => Math.floor(t / ms) % 2;
  switch (e.clase) {
    case 'abeja': return alt(90) ? 'abeja2' : 'abeja1';
    case 'cangrejo': return e.platillo ? 'cangrejo3' : alt(150) ? 'cangrejo2' : 'cangrejo1';
    case 'vinilo': return ['vinilo1', 'vinilo2', 'vinilo3', 'vinilo2'][Math.floor(t / 110) % 4];
    case 'golem': return e.aturdidoT > 0 ? 'golem3' : alt(260) ? 'golem2' : 'golem1';
    case 'acordeon': return e.fasea === 'infla' ? 'acordeon2' : e.fasea === 'sopla' ? 'acordeon3' : 'acordeon1';
    case 'metronomo': return ['metronomo1', 'metronomo2', 'metronomo3', 'metronomo2'][Math.floor(t / 320) % 4];
    case 'cactus': return !e.enSuelo ? 'cactus2' : e.aplastaT > 0 ? 'cactus3' : (e.t2 > 1050 && alt(80)) ? 'cactus2' : 'cactus1';
    case 'sombra': return e.enSuelo ? 'sombra1' : 'sombra2';
    case 'arana': return ['arana1', 'arana2', 'arana3'][Math.floor(t / 280) % 3];
    case 'tuba': return e.soplaT > 0 ? 'tuba3' : alt(500) ? 'tuba2' : 'tuba1';
    case 'murcielago': return e.modo === 'colgado' ? 'murcielago3' : alt(110) ? 'murcielago2' : 'murcielago1';
    case 'fantasma': return Math.abs(G.player.x - e.cx) < 200 ? 'fantasma3' : alt(400) ? 'fantasma2' : 'fantasma1';
    default: return e.sp;
  }
}

function dibujarEnemigos(camX) {
  for (const e of G.L.enemigos) {
    if (e.estado === 'fin') continue;
    const x = e.cx - camX; if (x < -70 || x > W + 70) continue;
    const D = ENEMIGOS[e.clase];
    if (e.estado === 'viva' && (e.clase === 'suelo' || e.clase === 'vuela')) { // Notas Desafinadas originales
      const g = ctx.createRadialGradient(x, e.cy, 2, x, e.cy, 26);
      g.addColorStop(0, 'rgba(120,40,120,.45)'); g.addColorStop(1, 'rgba(60,0,60,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, e.cy, 26, 0, 7); ctx.fill();
      const tiembla = (Math.random() - 0.5) * 1.6;
      spr(e.sp, x + tiembla, e.cy, { h: 34, medio: true, rot: Math.sin(e.tt / 140) * 0.25, flip: e.vx > 0 });
      ctx.strokeStyle = 'rgba(200,120,255,.6)'; ctx.lineWidth = 1.5; // ruido desafinado
      ctx.beginPath(); const s = e.vx > 0 ? -1 : 1;
      for (let i = 0; i < 4; i++) ctx.lineTo(x + s * (18 + i * 5), e.cy - 14 + (i % 2 ? -5 : 5) + Math.random() * 3);
      ctx.stroke(); ctx.lineWidth = 1;
    } else if (e.estado === 'viva') {
      const n = spriteEnemigo(e), flip = e.dir !== D.mira;
      let alpha = e.clase === 'fantasma' ? e.alpha : 1;
      if (e.golpeT > 0 && Math.floor(e.tt / 70) % 2) alpha *= 0.4;
      if (e.clase === 'arana') { // hilo de seda
        ctx.strokeStyle = 'rgba(230,230,255,.55)'; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, e.cy - 8); ctx.stroke();
      }
      if (D.aire) spr(n, x, e.cy, { medio: true, flip, alpha, rot: e.clase === 'fantasma' ? Math.sin(e.tt / 500) * 0.08 : 0 });
      else {
        const pie = e.cy + D.hh;
        ctx.fillStyle = 'rgba(20,0,30,.25)'; ctx.beginPath(); ctx.ellipse(x, e.clase === 'cactus' || e.clase === 'sombra' ? e.base : pie, D.hw, 4, 0, 0, 7); ctx.fill();
        const sx = e.clase === 'acordeon' && e.fasea === 'infla' ? 1 + (e.t2 % 3600 - 2000) / 600 * 0.15 : 1;
        spr(n, x, pie + 2, { centro: true, flip, alpha, sx });
      }
      if (e.aturdidoT > 0) for (let i = 0; i < 3; i++) { // estrellitas de mareo
        const an = e.tt / 200 + i * 2.1;
        spr('estrella', x + Math.cos(an) * 20, e.cy - D.hh - 8 + Math.sin(an) * 5, { h: 10, medio: true });
      }
    } else {
      const a = 1 - e.at / 900;
      ctx.save(); ctx.shadowColor = '#ffd36e'; ctx.shadowBlur = 14;
      spr('nota_dorada', x, e.cy, { h: 30, medio: true, alpha: a, rot: Math.sin(e.at / 120) * 0.2 });
      ctx.restore();
    }
  }
}

function dibujarPoderes(camX) {
  const t = G.tiempo;
  for (const k of G.teclas) {
    if (k.aparT > 0) continue;
    const x = k.x - camX;
    const parp = k.vida < 1200 && Math.floor(t / 100) % 2 === 0;
    const a = parp ? 0.35 : Math.min(1, (k.vida) / 400);
    ctx.save(); ctx.globalAlpha = a;
    const tono = 280 + k.i * 22, tecla = blur => g => { g.shadowColor = `hsl(${tono},90%,75%)`; g.shadowBlur = blur; g.fillStyle = '#fdfbff'; rrect(g, 0, 0, k.w, k.h, 4); g.fill(); };
    dibujarBrillo(lienzoBrillo('piano10|' + k.i + '|' + k.w, k.w, k.h, 24, tecla(10)), x, k.y, 24);
    if (k.brillo > 0.02) { ctx.globalAlpha = a * Math.min(1, k.brillo); dibujarBrillo(lienzoBrillo('piano30|' + k.i + '|' + k.w, k.w, k.h, 24, tecla(30)), x, k.y, 24); ctx.globalAlpha = a; }
    ctx.fillStyle = `hsla(${280 + k.i * 22},80%,70%,${0.35 + k.brillo * 0.6})`; rrect(ctx, x, k.y + k.h - 4, k.w, 4, 2); ctx.fill();
    ctx.fillStyle = '#2a2040'; ctx.fillRect(x + 12, k.y, 9, 8); ctx.fillRect(x + 36, k.y, 9, 8);
    ctx.strokeStyle = 'rgba(80,60,120,.5)'; ctx.beginPath(); ctx.moveTo(x + 29, k.y + 8); ctx.lineTo(x + 29, k.y + k.h); ctx.stroke();
    ctx.restore();
  }
  for (const a of G.anillos) {
    const k = a.t / 650, x = a.x - camX;
    ctx.save();
    ctx.strokeStyle = a.decor ? `rgba(255,255,255,${0.5 * (1 - k)})` : `rgba(255,160,220,${0.8 * (1 - k)})`;
    ctx.lineWidth = a.decor ? 2 : 4; ctx.beginPath(); ctx.arc(x, a.y, a.r, 0, 7); ctx.stroke();
    if (!a.decor) for (let i = 0; i < 6; i++) {
      const an = i / 6 * Math.PI * 2 + a.t / 300;
      spr(i % 2 ? 'nota_rosa' : 'nota_violeta', x + Math.cos(an) * a.r, a.y + Math.sin(an) * a.r, { h: 16, medio: true, alpha: 1 - k });
    }
    ctx.restore();
  }
  for (const o of G.ondas) {
    const k = o.d / 330, x = o.x - camX;
    ctx.save();
    ctx.strokeStyle = `rgba(255,205,90,${1 - k})`; ctx.lineWidth = 4; ctx.shadowColor = '#ffcf5e'; ctx.shadowBlur = 10;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const r = 14 + i * 12 + k * 30, cx = x - o.dir * i * 14, a0 = o.dir > 0 ? -0.8 : Math.PI - 0.8;
      ctx.moveTo(cx + Math.cos(a0) * r, o.y + Math.sin(a0) * r); ctx.arc(cx, o.y, r, a0, a0 + 1.6);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function dibujarObjetosNivel(camX) {
  const L = G.L;
  for (const t of L.tubos) dibujarTubo(t, camX);
  for (const s of L.sorpresas) {
    const x = s.x - camX; if (x < -50 || x > W + 50) continue;
    const off = s.golpeT > 0 ? -Math.sin((1 - s.golpeT / 160) * Math.PI) * 8 : 0;
    spriteEstirado('caja_sorpresa', x, s.y + off, s.w, s.h);
    if (s.usada) { ctx.fillStyle = 'rgba(60,30,20,.55)'; rrect(ctx, x + 2, s.y + off + 2, s.w - 4, s.h - 4, 5); ctx.fill(); }
  }
  for (const c of L.cajas) { const x = c.x - camX; if (x > -60 && x < W + 60) spriteEstirado('caja', x, c.y, c.w, c.h); }
  for (const r of L.rebotes) {
    const x = r.x - camX; if (x < -60 || x > W + 60) continue;
    const k = r.squashT > 0 ? Math.sin((r.squashT / 220) * Math.PI) : 0;
    const n = r.t === 'hongo' ? 'hongo_b' : r.t === 'tambor' ? 'tambor2' : 'bafle', hd = r.t === 'tambor' ? 44 : r.h;
    spr(n, x + r.w / 2, r.y + r.h, { h: hd * (1 - k * 0.3), sx: 1 + k * 0.25, centro: true });
  }
  for (const t of L.trampas) dibujarTrampa(t, camX);
  for (const r of L.rejas) dibujarReja(r, camX);
  for (const pt of L.portales) { // portales del eco
    const x = pt.x - camX; if (x < -80 || x > W + 80) continue;
    const g = ctx.createRadialGradient(x, pt.y - 48, 4, x, pt.y - 48, 70);
    g.addColorStop(0, 'rgba(170,110,255,.45)'); g.addColorStop(1, 'rgba(120,80,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, pt.y - 48, 70, 0, 7); ctx.fill();
    spr('portal', x, pt.y + 2, { h: 96, centro: true, sx: 1 + Math.sin(G.tiempo / 260) * 0.05 });
    if (Math.random() < 0.08) emitir(pt.x + azar(-24, 24), pt.y - azar(10, 90), 'chispa2', 1, { h: 8, disp: 0.6, subir: 0.6, g: 0, dec: 0.03 });
  }
  if (L.jaula) dibujarJaula(L.jaula, camX);
  for (const b of L.banderas) {
    const x = b.x - camX; if (x < -60 || x > W + 60) continue;
    if (b.activa) spr('bandera_b', x, b.y, { h: 60, sx: 1 + Math.sin(G.tiempo / 160) * 0.05 });
    else spr('bandera_b', x, b.y, { h: 60, alpha: 0.45 });
  }
}

// Proyectiles: notas que lanzan la tuba y el Director
function dibujarBalas(camX) {
  for (const b of G.L.balas) {
    const x = b.x - camX; if (x < -30 || x > W + 30) continue;
    const g = ctx.createRadialGradient(x, b.y, 2, x, b.y, 20);
    g.addColorStop(0, 'rgba(255,80,160,.45)'); g.addColorStop(1, 'rgba(255,80,160,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, b.y, 20, 0, 7); ctx.fill();
    spr(b.sp, x, b.y, { h: b.h, medio: true, rot: Math.sin(b.t / 150) * 0.35, flip: b.vx > 0 });
  }
}

// Jaula colgante donde el Director encerró a Compás
function dibujarJaula(j, camX) {
  const x = j.x - camX; if (x < -80 || x > W + 80) return;
  const y = j.y, w = 64, h = 58;
  if (!j.abierta) {
    if (!j.cae) { // cadena
      ctx.strokeStyle = '#5a5070'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, y - 12); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
    }
    const balanceo = j.cae ? 0 : Math.sin(G.tiempo / 700) * 0.05;
    ctx.save(); ctx.translate(x, y); ctx.rotate(balanceo);
    spr('perro', 0, h - 4, { h: ALTO_PERRO, centro: true, flip: Math.floor(G.tiempo / 1400) % 2 === 0 });
    ctx.strokeStyle = '#3a3050'; ctx.lineWidth = 4;
    for (let i = 0; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(-w / 2 + i * w / 6, 0); ctx.lineTo(-w / 2 + i * w / 6, h); ctx.stroke(); }
    ctx.fillStyle = '#4a4070';
    ctx.beginPath(); ctx.ellipse(0, 0, w / 2 + 4, 8, 0, Math.PI, 0); ctx.fill();
    ctx.fillRect(-w / 2 - 4, h - 4, w + 8, 8);
    ctx.fillStyle = '#d9a640'; ctx.beginPath(); ctx.arc(0, -10, 7, 0, 7); ctx.fill();
    ctx.restore(); ctx.lineWidth = 1;
  } else { // jaula abierta en el suelo
    ctx.fillStyle = '#4a4070'; ctx.fillRect(x - w / 2 - 4, j.suelo - 6, w + 8, 6);
    ctx.strokeStyle = '#3a3050'; ctx.lineWidth = 4;
    for (let i = 0; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(x - w / 2 + i * 10, j.suelo - 4); ctx.lineTo(x - w / 2 + i * 10 - 6, j.suelo - 40); ctx.stroke(); }
    ctx.lineWidth = 1;
  }
}

function dibujarJefe(camX) {
  const J = G.L.jefe; if (!J || J.estado === 'fin') return;
  const x = J.x - camX; if (x < -160 || x > W + 160) return;
  const t = G.tiempo;
  // sombra en el suelo (más pequeña cuanto más alto flota)
  const alto = clamp((J.suelo - J.y) / 200, 0, 1);
  ctx.fillStyle = `rgba(20,0,30,${0.35 - alto * 0.2})`; ctx.beginPath(); ctx.ellipse(x, J.suelo, 46 - alto * 18, 7, 0, 0, 7); ctx.fill();
  // aura
  const g = ctx.createRadialGradient(x, J.y - 60, 6, x, J.y - 60, 110);
  g.addColorStop(0, J.estado === 'dormido' ? 'rgba(120,40,140,.25)' : 'rgba(170,40,120,.4)'); g.addColorStop(1, 'rgba(80,0,80,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, J.y - 60, 110, 0, 7); ctx.fill();
  let n = 'director2', sy = 1, rot = Math.sin(J.tt / 500) * 0.05;
  if (J.estado === 'lluvia' || J.estado === 'invocar' || J.estado === 'entrada') n = 'director1';
  else if (J.estado === 'cansado' || (J.estado === 'herido' && J.y > J.suelo - 5)) { n = 'director3'; sy = 0.8; rot = Math.sin(J.tt / 160) * 0.08; }
  else if (J.estado === 'bajar') { n = 'director3'; rot = 0; }
  else if (J.estado === 'vencido') { n = 'director3'; rot = J.t / 140; }
  let alpha = J.alpha * (J.estado === 'dormido' ? 0.85 : 1);
  if (J.golpeT > 0 && Math.floor(t / 70) % 2) alpha *= 0.35;
  if (J.estado === 'vencido') spr(n, x, J.y - 55, { medio: true, rot, alpha });
  else spr(n, x, J.y, { centro: true, sy, rot, alpha, flip: J.dir < 0 });
  if (J.estado === 'cansado' || (J.estado === 'herido' && J.y > J.suelo - 5)) for (let i = 0; i < 4; i++) {
    const an = t / 180 + i * 1.57;
    spr('estrella', x + Math.cos(an) * 32, J.y - 96 + Math.sin(an) * 7, { h: 14, medio: true });
  }
  if (J.estado === 'dormido') { ctx.fillStyle = 'rgba(255,200,240,.8)'; ctx.font = `bold 16px ${FUENTE}`; ctx.textAlign = 'center'; ctx.fillText('♪ ♫ ♪', x, J.y - 140 + Math.sin(t / 300) * 4); }
}

// ---------- HUD ----------
function dibujarHUD() {
  const p = G.player, t = G.tiempo;
  // panel izquierdo: cara + corazones + puntos
  ctx.fillStyle = 'rgba(20,10,35,.5)'; rrect(ctx, 10, 10, 262, 78, 14); ctx.fill();
  let emo = G.caraT > 0 ? G.cara : (G.vida <= 2 ? 'decidido' : 'normal');
  if (G.estrellaT > 0) emo = 'cool';
  ctx.save(); ctx.beginPath(); ctx.arc(49, 49, 32, 0, 7); ctx.fillStyle = 'rgba(255,200,230,.25)'; ctx.fill(); ctx.clip();
  spr(CARAS[p.tipo][emo], 49, 49, { h: 66, medio: true });
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,211,110,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(49, 49, 32, 0, 7); ctx.stroke(); ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    const x = 104 + i * 38, y = 36, h = 28;
    if (G.vida >= (i + 1) * 2) spr('corazon', x, y, { h, medio: true, k: G.vida <= 2 ? 1 + Math.sin(t / 120) * 0.06 : 1 });
    else {
      spr('corazon', x, y, { h, medio: true, alpha: 0.2 });
      if (G.vida === i * 2 + 1) { ctx.save(); ctx.beginPath(); ctx.rect(x - 20, y - 20, 20, 40); ctx.clip(); spr('corazon', x, y, { h, medio: true }); ctx.restore(); }
    }
  }
  spr('moneda_b', 98, 70, { h: 19, medio: true });
  ctx.fillStyle = '#ffd36e'; ctx.font = `bold 18px ${FUENTE}`; ctx.textAlign = 'left';
  ctx.fillText(G.puntos, 112, 77);
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = `13px ${FUENTE}`;
  ctx.fillText(NOMBRES[p.tipo], 198, 77);

  // centro: camino hacia el reencuentro + coleccionables
  const x0 = 340, x1 = 620, prog = clamp(p.x / G.L.meta.x, 0, 1);
  ctx.fillStyle = 'rgba(20,10,35,.5)'; rrect(ctx, x0 - 30, 10, x1 - x0 + 60, 78, 14); ctx.fill();
  // barra del camino (sprite barra2) que se llena de rosa a medida que te acercas
  const rbH = 16, rbY = 30 - rbH / 2, rbX = x0 - 8, rbW = x1 - x0 + 16;
  spriteEstirado('barra2', rbX, rbY, rbW, rbH);
  const ix = rbX + 4, iw = rbW - 8, iy = rbY + 4, ih = rbH - 8;
  ctx.fillStyle = 'rgba(25,15,40,.95)'; ctx.fillRect(ix, iy, iw, ih);
  const gp = ctx.createLinearGradient(ix, 0, ix + iw, 0); gp.addColorStop(0, '#ff9ecb'); gp.addColorStop(1, '#ffd36e');
  ctx.fillStyle = gp; ctx.fillRect(ix, iy, iw * prog, ih);
  spr(p.tipo === 'he' ? 'cara_el_mini' : 'cara_ella_mini', lerp(x0, x1, prog), 30, { h: 28, medio: true });
  spr(p.tipo === 'he' ? 'cara_ella_mini' : 'cara_el_mini', x1 + 8, 30, { h: 28, medio: true });
  spr('corazon', x1 + 8, 12 + Math.sin(t / 250) * 2, { h: 12, medio: true });
  const nv = G.nivelIdx;
  for (let i = 0; i < 5; i++) {
    const cx = x0 + 18 + i * 44;
    spr(colecSpr(nv, i), cx, 66, { h: 24, medio: true, alpha: G.colec[i] ? 1 : 0.22 });
  }
  const conLlave = !!G.L.def.reja;
  const extra = conLlave ? 'llave' : recuerdoSpr(nv);
  const tiene = conLlave ? G.llave : G.recuerdo;
  if (extra) {
    ctx.strokeStyle = 'rgba(255,211,110,.5)'; rrect(ctx, x1 - 8, 50, 34, 32, 8); ctx.stroke();
    spr(extra, x1 + 9, 66, { h: 24, medio: true, alpha: tiene ? 1 : 0.2 });
  }

  // barra de vida del Director (abajo al centro: los controles táctiles van en las esquinas)
  const J = G.L.jefe;
  if (J && J.estado !== 'dormido' && J.estado !== 'fin') {
    const bw = 300, bx = W / 2 - bw / 2, by = H - 50;
    ctx.fillStyle = 'rgba(20,10,35,.7)'; rrect(ctx, bx, by, bw, 40, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,120,200,.6)'; ctx.stroke();
    ctx.fillStyle = '#ffd9ec'; ctx.font = `bold 14px ${FUENTE}`; ctx.textAlign = 'left';
    textoIco(ctx, '🎭 Director Desafinado', bx + 14, by + 26);
    for (let i = 0; i < J.hpMax; i++) spr('nota_n2', bx + bw - 30 - i * 30, by + 20, { h: 24, medio: true, alpha: i < J.hp ? 1 : 0.18 });
  }

  // derecha: poder musical
  const px = W - 190;
  ctx.fillStyle = 'rgba(20,10,35,.5)'; rrect(ctx, px, 10, 140, 78, 14); ctx.fill();
  const F = PJ[p.tipo], listo = p.cdPoder <= 0;
  spr(p.tipo === 'he' ? 'saxo' : 'teclado', px + 30, 44, { h: p.tipo === 'he' ? 42 : 34, medio: true, alpha: listo ? 1 : 0.5, rot: listo ? Math.sin(t / 300) * 0.1 : 0 });
  ctx.fillStyle = '#fff'; ctx.font = `bold 13px ${FUENTE}`; ctx.textAlign = 'center';
  ctx.fillText(p.tipo === 'he' ? 'SAXO' : 'PIANO', px + 95, 32);
  const fb = FR.barra, bw = 80, bh = bw * fb.h / fb.w, bx = px + 55, by = 42;
  spriteEstirado(listo ? 'barra2' : 'barra', bx, by, bw, bh);
  const frac = listo ? 1 : 1 - p.cdPoder / F.poderCD;
  ctx.fillStyle = 'rgba(20,20,30,.9)';
  ctx.fillRect(bx + 5 + (bw - 10) * frac, by + 4, (bw - 10) * (1 - frac), bh - 8);
  ctx.fillStyle = listo ? '#8dff9d' : '#ffd36e'; ctx.font = `bold 12px ${FUENTE}`;
  ctx.fillText(listo ? (modoTactil() ? '¡LISTO! (B)' : '¡LISTO! (E)') : 'recargando…', px + 95, 76);

  // aviso / tutorial
  if (G.aviso && G.aviso.t > 0) {
    const a = Math.min(1, G.aviso.t / 400, (G.aviso.total - G.aviso.t) / 200 + 0.2);
    ctx.save(); ctx.globalAlpha = clamp(a, 0, 1);
    ctx.font = `bold 17px ${FUENTE}`; ctx.textAlign = 'center';
    const lineas = envolverTexto(ctx, G.aviso.txt, 640);
    const hh = lineas.length * 22 + 16, tw = Math.max(...lineas.map(l => anchoIco(ctx, l))) + 44;
    ctx.fillStyle = 'rgba(25,12,40,.85)'; rrect(ctx, W / 2 - tw / 2, 100, tw, hh, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,158,203,.6)'; ctx.stroke();
    ctx.fillStyle = '#ffe9f2';
    lineas.forEach((l, i) => textoIco(ctx, l, W / 2, 123 + i * 22));
    ctx.restore();
  }

  // título del capítulo al empezar
  if (G.tituloT > 0) {
    const a = Math.min(1, G.tituloT / 500);
    const gu = GUION[G.nivelIdx];
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,8,35,.55)'; ctx.fillRect(0, 200, W, 110);
    ctx.fillStyle = '#ffd36e'; ctx.font = `bold 18px ${FUENTE}`; ctx.fillText(gu.titulo + ' · ' + gu.lema, W / 2, 238);
    ctx.fillStyle = '#fff'; ctx.font = `bold 38px ${FUENTE}`; ctx.fillText(gu.subtitulo, W / 2, 284);
    ctx.restore();
  }
}
