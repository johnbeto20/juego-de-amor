'use strict';
/* =====================================================================
   ESCENAS — historia, cinemáticas, pantallas y bucle principal
===================================================================== */

// ---------- Texto del guion con variables y condiciones ----------
function textoGuion(txt) {
  const n = G.colec.filter(Boolean).length;
  return txt.replace(/\{el\}/g, NOMBRES.he).replace(/\{ella\}/g, NOMBRES.ella).replace(/\{perro\}/g, PERRO)
    .replace(/\{n\}/g, n).replace(/\{N\}/g, 5).replace(/\{otro\}/g, NOMBRES[otroDe(G.personaje)]);
}
function filtrarLineas(lineas) {
  const n = G.colec.filter(Boolean).length;
  return lineas.filter(l => {
    switch (l[3]) {
      case 'todos': return n === 5;
      case 'algunos': return n > 0 && n < 5;
      case 'ninguno': return n === 0;
      case 'recuerdo': return G.recuerdo;
      case 'sinRecuerdo': return !G.recuerdo;
      default: return true;
    }
  });
}

/* =====================================================================
   SECUENCIADOR: una escena es una lista de pasos que se ejecutan en orden
===================================================================== */
const Escena = {
  pasos: [], actual: null,
  iniciar(pasos) { this.pasos = pasos.slice(); this.actual = null; this.siguiente(); },
  siguiente() { this.actual = this.pasos.shift() || null; if (this.actual && this.actual.inicio) this.actual.inicio(); },
  actualizar() { const a = this.actual; if (a && a.actualizar() && this.actual === a) { if (a.fin) a.fin(); if (this.actual === a) this.siguiente(); } },
  dibujar() { if (this.actual && this.actual.dibujar) this.actual.dibujar(); },
  saltar() { const a = this.actual; if (!a) return; if (a.fin) a.fin(); if (this.actual === a) this.siguiente(); },
};
const pasoAccion = fn => ({ hecho: false, actualizar() { this.hecho = true; fn(); return true; }, fin() { if (!this.hecho) { this.hecho = true; fn(); } } });
const pasoEspera = ms => ({ t: 0, actualizar() { this.t += PASO; return this.t >= ms; } });
function pasoAnim(o) {
  return {
    t: 0,
    inicio() { this.t = 0; if (o.inicio) o.inicio.call(this); },
    actualizar() { this.t += PASO; const r = o.paso ? o.paso.call(this, this.t) : false; return r === true || (o.dur && this.t >= o.dur); },
    dibujar() { if (o.dibujar) o.dibujar.call(this, this.t); },
    fin() { if (o.fin) o.fin.call(this); },
  };
}

// ---------- Diálogos: modo 'chat' (celular) o 'cara' (en persona, con retratos) ----------
function pasoDialogo(crudas, modo) {
  return {
    modo, lineas: [], i: 0, chars: 0, espera: 0, t: 0,
    inicio() {
      this.lineas = filtrarLineas(crudas).map(l => ({ quien: l[0], emo: l[1], txt: textoGuion(l[2]) }));
      this.i = 0; this.chars = 0; this.t = 0;
      this.espera = this.esperaPara(this.lineas[0]);
      AudioSys.atenuar(0.55);
    },
    esperaPara(l) { return (modo === 'chat' && l && l.quien !== G.personaje) ? 750 : modo === 'chat' ? 200 : 0; },
    actualizar() {
      if (!this.lineas.length) { AudioSys.atenuar(1); return true; }
      this.t += PASO;
      const l = this.lineas[this.i];
      if (this.espera > 0) {
        this.espera -= PASO;
        if (this.espera <= 0) { AudioSys.sfxPop(); if (modo === 'chat') this.chars = l.txt.length; }
        tomar('avanzar');
        return false;
      }
      const antes = Math.floor(this.chars);
      this.chars = Math.min(l.txt.length, this.chars + 0.9);
      if (Math.floor(this.chars) !== antes && antes % 3 === 0) AudioSys.sfxBlip(l.quien);
      if (modo === 'cara' && G.L) { // quien habla gesticula
        for (const a of [G.player, G.npc]) {
          if (a.pose || a.anim === 'festejo' || a.anim === 'tocar') continue;
          setAnim(a, a.tipo === l.quien && this.chars < l.txt.length ? 'hablar' : 'idle');
        }
      }
      if (tomar('avanzar')) {
        if (this.chars < l.txt.length) this.chars = l.txt.length;
        else {
          this.i++; this.chars = 0;
          if (this.i >= this.lineas.length) { AudioSys.atenuar(1); return true; }
          this.espera = this.esperaPara(this.lineas[this.i]);
        }
      }
      return false;
    },
    fin() {
      AudioSys.atenuar(1);
      if (modo === 'cara' && G.L) for (const a of [G.player, G.npc]) if (!a.pose && a.anim === 'hablar') setAnim(a, 'idle');
    },
    dibujar() { if (modo === 'chat') dibujarChat(this); else dibujarCajaDialogo(this); },
  };
}

function modoTactil() { return esTactil || window.innerWidth <= 900; }
function textoAyudaEscena() { return modoTactil() ? 'Toca para continuar · ⏭ para saltar' : 'Espacio / toque: continuar · Esc: saltar'; }

function dibujarRetrato(quien, emo, cx, cy, r, mirarIzq) {
  ctx.save();
  const g = ctx.createRadialGradient(cx, cy - 10, 4, cx, cy, r);
  g.addColorStop(0, quien === 'he' ? '#6a8ad8' : '#e07aa8'); g.addColorStop(1, quien === 'he' ? '#2b3a6e' : '#6e2a52');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.clip();
  spr((CARAS[quien] && CARAS[quien][emo]) || CARAS[quien].normal, cx, cy + r * 0.12, { h: r * 2.05, medio: true, flip: mirarIzq });
  ctx.restore();
  ctx.strokeStyle = '#ffd36e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); ctx.lineWidth = 1;
}

function dibujarCajaDialogo(s) {
  const l = s.lineas[s.i]; if (!l) return;
  const narr = l.quien === 'narr', izq = !narr && l.quien === G.personaje;
  // la caja va arriba para no tapar a la pareja; si la escena ocurre en lo alto (mirador), va abajo
  const arriba = !G.L || !G.player || Math.min(G.player.y, G.npc.y) > 330;
  const BY = arriba ? 20 : 386, BH = 136;
  ctx.save();
  ctx.fillStyle = 'rgba(22,10,38,.93)'; rrect(ctx, 30, BY, 900, BH, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,158,203,.7)'; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
  let tx = W / 2, tw = 800;
  if (!narr) {
    const cx = izq ? 104 : 856;
    dibujarRetrato(l.quien, l.emo, cx, BY + BH / 2, 52, !izq);
    ctx.font = `bold 17px ${FUENTE}`;
    const nombre = NOMBRES[l.quien], nw = anchoTexto(ctx, nombre) + 30;
    const nx = izq ? 60 : 900 - nw, ny = arriba ? BY + BH - 12 : BY - 18;
    ctx.fillStyle = l.quien === 'he' ? '#5b7bd5' : '#e0609a'; rrect(ctx, nx, ny, nw, 30, 12); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(nombre, nx + 15, ny + 21);
    tx = izq ? 182 : 62; tw = 700;
  }
  ctx.font = narr ? `italic 20px ${FUENTE}` : `19px ${FUENTE}`;
  ctx.fillStyle = narr ? '#ffe3f0' : '#fff';
  ctx.textAlign = narr ? 'center' : 'left';
  const lineas = envolverTexto(ctx, l.txt, tw);
  let resto = Math.floor(s.chars);
  const y0 = BY + 62 - (lineas.length - 1) * 13;
  lineas.forEach((ln, i) => {
    if (resto <= 0) return;
    textoIco(ctx, ln.slice(0, resto), tx, y0 + i * 27);
    resto -= ln.length + 1;
  });
  if (s.chars >= l.txt.length && Math.floor(G.tiempo / 350) % 2 === 0) {
    ctx.fillStyle = '#ffd36e'; ctx.font = `bold 18px ${FUENTE}`; ctx.textAlign = 'center';
    textoIco(ctx, '▶', izq || narr ? 900 : 780, BY + BH - 14);
  }
  ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.font = `12px ${FUENTE}`; ctx.textAlign = 'center';
  textoIco(ctx, textoAyudaEscena(), W / 2, BY + BH - 8);
  ctx.restore();
}

function dibujarChat(s) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,5,20,.66)'; ctx.fillRect(0, 0, W, H);
  const otro = otroDe(G.personaje);
  // retratos grandes a los lados del celular
  spr(otro === 'he' ? 'he_grande' : 'ella_grande', 150, 500, { h: 330, centro: true, alpha: 0.95 });
  spr(G.personaje === 'he' ? 'he_grande' : 'ella_grande', 810, 500, { h: 330, centro: true, flip: true, alpha: 0.95 });
  const gu = GUION[G.nivelIdx];
  ctx.fillStyle = '#ffd36e'; ctx.font = `bold 15px ${FUENTE}`; ctx.textAlign = 'center';
  ctx.fillText(`${gu.titulo} · ${gu.lema}`, 150, 40);
  ctx.fillStyle = '#fff'; ctx.font = `bold 22px ${FUENTE}`; ctx.fillText(gu.subtitulo, 150, 68);

  const px = 300, py = 16, pw = 360, ph = 508;
  ctx.fillStyle = '#16101f'; rrect(ctx, px, py, pw, ph, 38); ctx.fill();
  ctx.strokeStyle = '#4a3a66'; ctx.lineWidth = 3; ctx.stroke(); ctx.lineWidth = 1;
  const g = ctx.createLinearGradient(0, py, 0, py + ph);
  g.addColorStop(0, '#2d1f44'); g.addColorStop(1, '#1b1330');
  ctx.fillStyle = g; rrect(ctx, px + 12, py + 14, pw - 24, ph - 28, 28); ctx.fill();
  ctx.fillStyle = '#16101f'; rrect(ctx, px + pw / 2 - 40, py + 14, 80, 16, 8); ctx.fill();
  // cabecera
  ctx.save(); ctx.beginPath(); ctx.arc(px + 50, py + 62, 21, 0, 7); ctx.fillStyle = '#5a3a7a'; ctx.fill(); ctx.clip();
  spr(otro === 'he' ? 'cara_el_icono' : 'cara_ella_icono', px + 50, py + 64, { h: 46, medio: true }); ctx.restore();
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = `bold 16px ${FUENTE}`; textoIco(ctx, NOMBRES[otro] + ' 💕', px + 80, py + 58);
  ctx.fillStyle = '#8dff9d'; ctx.beginPath(); ctx.arc(px + 85, py + 72, 4, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = `12px ${FUENTE}`; ctx.fillText('en línea', px + 94, py + 76);
  ctx.textAlign = 'right'; ctx.fillText(gu.hora || '', px + pw - 30, py + 40);
  ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.beginPath(); ctx.moveTo(px + 20, py + 92); ctx.lineTo(px + pw - 20, py + 92); ctx.stroke();

  // mensajes (de abajo hacia arriba)
  const top = py + 98, bottom = py + ph - 70;
  ctx.save(); ctx.beginPath(); ctx.rect(px + 12, top, pw - 24, bottom - top); ctx.clip();
  ctx.font = `15px ${FUENTE}`;
  const visibles = s.lineas.slice(0, s.espera > 0 ? s.i : s.i + 1);
  const burbujas = visibles.map(l => ({ l, lineas: envolverTexto(ctx, l.txt, 220) }));
  let y = bottom - 8;
  const siguiente = s.lineas[s.i];
  if (s.espera > 0 && siguiente && siguiente.quien !== G.personaje) { // "escribiendo..."
    ctx.fillStyle = '#f4ecf8'; rrect(ctx, px + 26, y - 34, 64, 30, 15); ctx.fill();
    for (let i = 0; i < 3; i++) { ctx.fillStyle = `rgba(90,60,120,${0.4 + 0.6 * (Math.floor(G.tiempo / 200) % 3 === i ? 1 : 0)})`; ctx.beginPath(); ctx.arc(px + 44 + i * 14, y - 19, 4, 0, 7); ctx.fill(); }
    y -= 44;
  }
  for (let k = burbujas.length - 1; k >= 0 && y > top - 100; k--) {
    const b = burbujas[k], mio = b.l.quien === G.personaje;
    const bw = Math.max(...b.lineas.map(t => anchoIco(ctx, t))) + 24, bh = b.lineas.length * 20 + 16;
    const bx = mio ? px + pw - 26 - bw : px + 26;
    y -= bh;
    ctx.fillStyle = mio ? '#ff8fbf' : '#f4ecf8'; rrect(ctx, bx, y, bw, bh, 14); ctx.fill();
    ctx.fillStyle = mio ? '#3a0a22' : '#2a1030'; ctx.textAlign = 'left';
    b.lineas.forEach((t, i) => textoIco(ctx, t, bx + 12, y + 22 + i * 20));
    y -= 10;
  }
  ctx.restore();
  // barra inferior
  ctx.fillStyle = 'rgba(255,255,255,.08)'; rrect(ctx, px + 24, py + ph - 60, pw - 90, 34, 17); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.font = `13px ${FUENTE}`; ctx.textAlign = 'left'; ctx.fillText('Escribe un mensaje…', px + 40, py + ph - 38);
  spr('corazon', px + pw - 44, py + ph - 43, { h: 26, medio: true });
  // indicación
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = `13px ${FUENTE}`; ctx.textAlign = 'center';
  const ultimo = s.i >= s.lineas.length - 1 && s.espera <= 0;
  textoIco(ctx, ultimo ? (modoTactil() ? '▶ ¡En marcha! (toca)' : '▶ ¡En marcha! (Espacio / toque)') : textoAyudaEscena(), W / 2, H - 4);
  ctx.restore();
}

// ---------- Prólogo narrado ----------
function pasoNarracion(slides) {
  return {
    i: 0, chars: 0, t: 0,
    inicio() { this.i = 0; this.chars = 0; this.t = 0; },
    actualizar() {
      this.t += PASO;
      const txt = textoGuion(slides[this.i].txt);
      const antes = Math.floor(this.chars);
      this.chars = Math.min(txt.length, this.chars + 0.8);
      if (Math.floor(this.chars) !== antes && antes % 4 === 0) AudioSys.sfxBlip('narr');
      if (tomar('avanzar')) {
        if (this.chars < txt.length) this.chars = txt.length;
        else { this.i++; this.chars = 0; this.t = 0; if (this.i >= slides.length) return true; }
      }
      return false;
    },
    dibujar() {
      const sl = slides[Math.min(this.i, slides.length - 1)], tt = G.tiempo;
      const g = ctx.createLinearGradient(0, 0, 0, H);
      if (sl.oscuro) { g.addColorStop(0, '#120818'); g.addColorStop(1, '#3a1030'); }
      else { g.addColorStop(0, '#2a1650'); g.addColorStop(0.6, '#5b2a6e'); g.addColorStop(1, '#a04a70'); }
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (const e of ESTRELLAS_FONDO) { ctx.fillStyle = `rgba(255,255,230,${0.2 + 0.5 * Math.abs(Math.sin(tt / 800 + e.f))})`; ctx.fillRect(e.x, e.y * 0.8, 2, 2); }
      const aparece = clamp(this.t / 500, 0, 1);
      const n = sl.imgs.length;
      sl.imgs.forEach((im, k) => {
        const grande = im.endsWith('grande');
        // los personajes van a 170 px (≈1,75× su alto de juego); el perrito, a la misma escala
        const monstruo = /^(cangrejo|director|tuba)/.test(im);
        const h = grande ? 290 : im.startsWith('nota') ? 90 : im === 'corazon' ? 120 : im === 'perro' ? ALTO_PERRO * 1.75
          : monstruo ? FR[im].gh * (im.startsWith('director') ? 1.6 : 2.2) : 170;
        const x = W / 2 + (k - (n - 1) / 2) * (n > 2 ? 230 : 260);
        let y = 340, rot = 0;
        if (sl.oscuro) { y -= 40 + Math.sin(tt / 200 + k) * 6; rot = Math.sin(tt / 150 + k) * 0.2; }
        if (im === 'corazon') { const kk = 1 + Math.sin(tt / 220) * 0.08; spr(im, x, 250, { h: h * kk, medio: true, alpha: aparece }); return; }
        if (sl.oscuro) {
          const gg = ctx.createRadialGradient(x, y - h / 2, 4, x, y - h / 2, h); gg.addColorStop(0, 'rgba(150,40,150,.5)'); gg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y - h / 2, h, 0, 7); ctx.fill();
        }
        spr(im, x + (sl.oscuro ? (Math.random() - 0.5) * 2 : 0), y, { h, centro: true, rot, alpha: aparece, flip: im === 'perro' });
      });
      ctx.fillStyle = 'rgba(20,8,35,.82)'; rrect(ctx, 80, 370, 800, 130, 18); ctx.fill();
      ctx.strokeStyle = 'rgba(255,211,110,.5)'; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
      ctx.font = `20px ${FUENTE}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
      const txt = textoGuion(sl.txt);
      const lineas = envolverTexto(ctx, txt, 740);
      let resto = Math.floor(this.chars);
      lineas.forEach((ln, i) => { if (resto > 0) textoIco(ctx, ln.slice(0, resto), W / 2, 418 + i * 30 - (lineas.length - 2) * 12); resto -= ln.length + 1; });
      for (let i = 0; i < slides.length; i++) { ctx.fillStyle = i === this.i ? '#ffd36e' : 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.arc(W / 2 - (slides.length - 1) * 10 + i * 20, 520, 4, 0, 7); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.font = `12px ${FUENTE}`; ctx.textAlign = 'right';
      textoIco(ctx, textoAyudaEscena(), W - 20, 528);
    },
    fin() {},
  };
}

/* =====================================================================
   FLUJO DE CAPÍTULOS
===================================================================== */
function empezarJuego(capitulo) {
  ocultarPantallas();
  G.puntos = 0;
  if (capitulo > 0) {
    try { if (+localStorage.getItem('juntos_capitulo') === capitulo) G.puntos = +(localStorage.getItem('juntos_puntos') || 0); } catch (e) { /* sin almacenamiento */ }
    iniciarCapitulo(capitulo); return;
  }
  G.L = null; G.estado = 'escena';
  AudioSys.musicaTema('menu');
  Escena.iniciar([pasoNarracion(PROLOGO), pasoAccion(() => iniciarCapitulo(0))]);
}

function iniciarCapitulo(i) {
  G.nivelIdx = i;
  cargarNivel(i);
  G.props = [];
  G.estado = 'escena';
  AudioSys.musicaTema(NIVELES[i].tema);
  actualizarCamara(undefined, true);
  try {
    const guardado = +(localStorage.getItem('juntos_capitulo') || 0);
    if (i >= guardado) { localStorage.setItem('juntos_capitulo', i); localStorage.setItem('juntos_puntos', G.puntos); } // puntos al empezar el capítulo
  } catch (e) { /* sin almacenamiento */ }
  Escena.iniciar([
    pasoEspera(250),
    pasoDialogo(GUION[i].intro[G.personaje], 'chat'),
    pasoAccion(() => { G.estado = 'jugando'; G.tituloT = 2800; AudioSys.sfxLadrido(); refrescarTactil(); }),
  ]);
  refrescarTactil();
}

// Caminar (con física) hasta un punto; devuelve true al llegar
function caminarHacia(a, x, vel) {
  const d = x - a.x;
  a.vy += PJ[a.tipo].grav;
  if (Math.abs(d) > 3) { a.vx = Math.sign(d) * Math.min(Math.abs(d), vel); a.dir = Math.sign(d); setAnim(a, 'caminar'); }
  else { a.vx = 0; }
  moverActor(a);
  if (!a.enSuelo) setAnim(a, a.vy < 0 ? 'saltar' : 'caer');
  return Math.abs(d) <= 3 && a.enSuelo;
}

function iniciarLlegada() {
  if (G.estado !== 'jugando') return;
  G.estado = 'escena';
  refrescarTactil();
  const p = G.player, n = G.npc, i = G.nivelIdx, gu = GUION[i];
  const lado = p.x < n.x ? -1 : 1;
  G.ondas = []; G.L.balas = []; G.estrellaT = 0; G.cafeT = 0; G.aviso = null; p.empuje = 0;
  p.h = PJ[p.tipo].h; p.barridaT = -1000; p.poderT = 0; p.heridoT = 0; p.planeando = false;
  AudioSys.sfxVictoria();
  emitir(n.x, n.y - 100, 'corazon', 10, { h: 18 });
  Escena.iniciar([
    pasoAnim({
      dur: 5000,
      paso(t) {
        const listo = caminarHacia(p, n.x + lado * 80, PJ[p.tipo].caminar * 1.1);
        n.dir = lado; setAnim(n, 'festejo');
        if (Math.random() < 0.05) emitir(lerp(p.x, n.x, 0.5), n.y - 110, 'corazon', 1, { h: 14, subir: 1.5 });
        actualizarCamara((p.x + n.x) / 2 - W / 2);
        if (listo) { p.dir = -lado; setAnim(p, 'idle'); }
        return listo && t > 700;
      },
      fin() { p.x = n.x + lado * 80; p.y = n.y; p.vx = p.vy = 0; p.enSuelo = true; p.dir = -lado; setAnim(p, 'idle'); actualizarCamara((p.x + n.x) / 2 - W / 2, true); },
    }),
    pasoAccion(() => { setAnim(p, 'idle'); setAnim(n, 'idle'); n.dir = lado; p.dir = -lado; }),
    pasoDialogo(gu.reencuentro[G.personaje], 'cara'),
    ...eventoCapitulo(i),
  ]);
}

function eventoCapitulo(i) {
  const p = G.player, n = G.npc, gu = GUION[i], id = NIVELES[i].id;
  const el = p.tipo === 'he' ? p : n, ella = p.tipo === 'ella' ? p : n;
  const notas = ['notita1', 'notita2', 'notita3', 'nota_rosa', 'nota_dorada', 'nota_azul'];
  const cierre = (sig) => [
    pasoDialogo(gu.despues, 'cara'),
    pasoResumen(),
    pasoAccion(sig),
  ];
  const siguiente = () => iniciarCapitulo(i + 1);
  if (id === 'festival') {
    // ---- Festival: tocan juntos en la tarima y toda la plaza baila ----
    const colores = ['#ff7fb0', '#ffd36e', '#9ecbff', '#a8ff9e', '#d9a0ff'];
    return [
      pasoAnim({
        dur: 11000,
        inicio() {
          AudioSys.atenuar(0); AudioSys.sfxAplausos();
          this.dur = AudioSys.tocarCancion(G.colec) * 1000;
          G.focos = true;
          el.dir = el.x < ella.x ? 1 : -1; ella.dir = -el.dir;
          this.base = { p: p.y, n: n.y };
        },
        paso(t) {
          // a mitad de la canción dejan los instrumentos y bailan dando saltitos
          const baila = t > this.dur * 0.55;
          if (!baila) { setAnim(el, 'tocar'); setAnim(ella, 'cantar'); }
          else {
            for (const [a, k] of [[p, 'p'], [n, 'n']]) { setAnim(a, 'festejo'); a.y = this.base[k] - Math.abs(Math.sin(t / 260 + (a === p ? 0 : 1.2))) * 14; }
          }
          if (Math.random() < 0.35) emitir(G.camX + azar(0, W), -10, 'circulo', 1, { h: 12, color: colores[Math.floor(Math.random() * 5)], disp: 1.5, vy: 1.5, subir: 0, g: 0.03, dec: 0.006, giro: 0.3 });
          if (Math.random() < 0.08) emitir((p.x + n.x) / 2 + azar(-60, 60), n.y - 100, ['nota_n1', 'nota_n2', 'nota_n3', 'nota_n5'][Math.floor(Math.random() * 4)], 1, { h: 18, disp: 2, subir: 1.5, g: -0.01, dec: 0.01 });
          if (t % 900 < PASO) { const x = G.camX + azar(150, W - 150), y = azar(60, 170); ['chispa', 'corazon', 'brillo2'].forEach(s => emitir(x, y, s, 4, { h: 14, disp: 6, vy: 0, subir: 3, g: 0.05, dec: 0.018 })); AudioSys.sfxFuego(); }
          return t > this.dur + 600;
        },
        fin() { p.y = this.base.p; n.y = this.base.n; AudioSys.pararCancion(); AudioSys.atenuar(1); G.focos = false; setAnim(p, 'idle'); setAnim(n, 'idle'); },
      }),
      pasoAnim({ dur: 1800, inicio() { AudioSys.sfxAplausos(); setAnim(el, 'festejo'); setAnim(ella, 'festejo'); }, fin() { setAnim(el, 'idle'); setAnim(ella, 'idle'); } }),
      ...cierre(siguiente),
    ];
  }
  if (id === 'cueva') {
    // ---- Cueva: Compás da vueltas de alegría alrededor de los dos ----
    const d = G.perro;
    return [
      pasoAnim({
        dur: 3400,
        inicio() { d.manual = true; d.oculto = false; this.cx = (p.x + n.x) / 2; this.y = n.y; setAnim(p, 'festejo'); setAnim(n, 'festejo'); AudioSys.sfxLadrido(); },
        paso(t) {
          const an = t / 330, ox = d.x;
          d.x = this.cx + Math.cos(an) * 110; d.y = this.y - Math.abs(Math.sin(t / 110)) * 6;
          d.mov = Math.abs(d.x - ox); d.dir = d.x > ox ? 1 : -1;
          if (t % 1100 < PASO) AudioSys.sfxLadrido();
          if (Math.random() < 0.08) emitir(this.cx + azar(-60, 60), this.y - 110, 'corazon', 1, { h: 14, subir: 1.5 });
        },
        fin() { d.manual = false; d.x = this.cx; d.y = this.y; d.hist = []; d.mov = 0; setAnim(p, 'idle'); setAnim(n, 'idle'); },
      }),
      pasoAnim({ // un beso al aire, con Compás en medio
        dur: 1800,
        inicio() { ella.pose = 'ella_beso'; setAnim(el, 'festejo'); emitir(ella.x, ella.y - 80, 'corazon', 5, { h: 16, vx: ella.dir * 2, subir: 1 }); AudioSys.sfxCorazon(); },
        fin() { ella.pose = null; setAnim(el, 'idle'); },
      }),
      ...cierre(siguiente),
    ];
  }
  if (id === 'parque') {
    // ---- Capítulo 1: serenata, beso al aire y paseo al atardecer ----
    return [
      pasoAnim({
        dur: 6000,
        inicio() {
          setAnim(el, 'tocar'); setAnim(ella, 'cantar');
          AudioSys.atenuar(0.15); // baja la música para que se oiga el saxo
          this.dur = AudioSys.serenata() * 1000;
        },
        paso(t) {
          if (Math.random() < 0.1) emitir(el.x + el.dir * 26, el.y - 70, notas[Math.floor(Math.random() * 3)], 1, { h: 14, vx: el.dir, disp: 1, subir: 1, g: -0.01, dec: 0.012 });
          if (t > this.dur && !ella.pose) { ella.pose = 'ella_beso'; setAnim(el, 'festejo'); el.pose = null; emitir(ella.x, ella.y - 80, 'corazon', 4, { h: 16, vx: ella.dir * 2, subir: 1 }); AudioSys.sfxCorazon(); AudioSys.atenuar(1); }
          return t > this.dur + 1100;
        },
        fin() { ella.pose = null; AudioSys.pararCancion(); AudioSys.atenuar(1); },
      }),
      pasoAnim({
        dur: 3200,
        inicio() { p.pose = n.pose = null; this.base = Math.min(p.x, n.x); },
        paso(t) {
          const izqA = p.x < n.x ? p : n, derA = izqA === p ? n : p;
          for (const a of [izqA, derA]) { a.dir = 1; setAnim(a, 'pasear'); a.x += 1.3; }
          actualizarCamara((p.x + n.x) / 2 - W / 2);
          if (t % 600 < PASO) emitir((p.x + n.x) / 2, p.y - 120, 'corazon', 1, { h: 14, subir: 1 });
        },
        dibujar(t) { if (t > 2200) { ctx.fillStyle = `rgba(20,8,35,${(t - 2200) / 1000})`; ctx.fillRect(0, 0, W, H); } },
        fin() { setAnim(p, 'idle'); setAnim(n, 'idle'); },
      }),
      ...cierre(siguiente),
    ];
  }
  if (id === 'cafe') {
    // ---- Capítulo 2: el concierto con "nuestra canción" ----
    return [
      pasoAnim({ // cada uno a su sitio en el escenario: uno junto al atril, el otro junto al piano
        dur: 3000,
        inicio() { const m = G.L.meta.x; this.izq = p.x < n.x ? p : n; this.der = this.izq === p ? n : p; this.xi = m - 110; this.xd = m + 30; },
        paso() {
          const a = caminarHacia(this.izq, this.xi, 2), b = caminarHacia(this.der, this.xd, 2);
          if (a) { setAnim(this.izq, 'idle'); this.izq.dir = 1; }
          if (b) { setAnim(this.der, 'idle'); this.der.dir = -1; }
          actualizarCamara((p.x + n.x) / 2 - W / 2);
          return a && b;
        },
        fin() { for (const [a, x, d] of [[this.izq, this.xi, 1], [this.der, this.xd, -1]]) { a.x = x; a.y = G.L.meta.y; a.dir = d; a.vx = a.vy = 0; a.enSuelo = true; if (a.anim === 'caminar') setAnim(a, 'idle'); } },
      }),
      pasoAnim({
        dur: 12000,
        inicio() {
          AudioSys.atenuar(0);
          this.dur = AudioSys.tocarCancion(G.colec) * 1000;
          G.focos = true;
          el.dir = el.x < ella.x ? 1 : -1; ella.dir = -el.dir;
        },
        paso(t) {
          setAnim(el, 'tocar');
          if (t < this.dur * 0.5) ella.pose = 'ella_piano'; else { ella.pose = null; setAnim(ella, 'cantar'); }
          if (Math.random() < 0.12) {
            const de = Math.random() < 0.5 ? el : ella;
            emitir(de.x, de.y - 80, notas[3 + Math.floor(Math.random() * 3)], 1, { h: 16, disp: 2, subir: 1.5, g: -0.01, dec: 0.01 });
          }
          return t > this.dur + 500;
        },
        fin() { ella.pose = null; AudioSys.pararCancion(); AudioSys.atenuar(1); G.focos = false; },
      }),
      pasoAnim({
        dur: 2200,
        inicio() { AudioSys.sfxAplausos(); setAnim(el, 'festejo'); setAnim(ella, 'festejo'); AudioSys.atenuar(1); },
        paso() { if (Math.random() < 0.15) emitir(G.camX + azar(100, W - 100), azar(80, 300), Math.random() < 0.5 ? 'corazon' : 'chispa', 1, { h: 16 }); },
        fin() { setAnim(el, 'idle'); setAnim(ella, 'idle'); },
      }),
      ...cierre(siguiente),
    ];
  }
  // ---- Capítulo 3: el regalo, la propuesta y el beso ----
  const medio = () => (p.x + n.x) / 2;
  return [
    pasoAnim({
      dur: 2600,
      inicio() { G.props = [{ t: 'regalo', x: medio(), y: n.y - 30, k: 0 }]; AudioSys.sfxRecuerdo(); },
      paso(t) {
        const r = G.props[0];
        r.k = Math.min(1, t / 600);
        if (t > 1500 && r.t === 'regalo') {
          r.t = 'casa'; r.k = 0; AudioSys.sfxLlave();
          emitir(r.x, r.y - 30, 'chispa', 14, { h: 16, disp: 5 });
          emitir(r.x, r.y - 30, 'corazon', 6, { h: 14, disp: 4 });
        }
        if (r.t === 'casa') r.k = Math.min(1, r.k + 0.04);
      },
      fin() { G.props = [{ t: 'casa', x: medio(), y: n.y - 30, k: 1 }]; },
    }),
    pasoAccion(() => { if (p.tipo === 'ella') { n.pose = 'he_rodilla'; n.dir = p.x < n.x ? -1 : 1; } else { setAnim(n, 'idle'); } }),
    pasoDialogo(gu.propuesta[G.personaje], 'cara'),
    pasoAnim({ // si juegas con Él, se lanza de rodillas con notas; si juegas con Ella, ella festeja
      dur: 1500,
      inicio() { if (p.tipo === 'he') { p.pose = 'he_rodilla'; } else { n.pose = 'he_rodilla'; p.pose = null; setAnim(p, 'festejo'); } AudioSys.sfxEstrella(); },
      paso() {
        if (p.tipo === 'he') p.x = lerp(p.x, n.x + (p.x < n.x ? -52 : 52), 0.06);
        if (Math.random() < 0.15) emitir(el.x, el.y - 70, notas[Math.floor(Math.random() * 3)], 1, { h: 14, subir: 1.5, g: -0.01 });
      },
    }),
    pasoAnim({
      dur: 5200,
      inicio() {
        G.props = [{ t: 'beso', x: medio(), y: n.y, k: 0 }, { t: 'casa', x: medio() + 100, y: n.y - 70, k: 1 }];
        p.oculto = n.oculto = true; p.pose = n.pose = null;
        AudioSys.musicaTema('final'); AudioSys.sfxVictoria();
      },
      paso(t) {
        G.props[0].k = Math.min(1, t / 500);
        actualizarCamara(medio() - W / 2);
        if (t % 650 < PASO) { // fuegos artificiales
          const x = G.camX + azar(120, W - 120), y = azar(60, 200);
          ['chispa', 'corazon', 'estrella', 'chispa2'].forEach(s => emitir(x, y, s, 5, { h: 14, disp: 7, vy: 0, subir: 3, g: 0.05, dec: 0.016 }));
          AudioSys.sfxFuego();
        }
        if (Math.random() < 0.08) emitir(medio() + azar(-40, 40), n.y - 110, 'corazon', 1, { h: 14, subir: 1.5 });
      },
    }),
    pasoDialogo(gu.despues, 'cara'),
    pasoAccion(() => victoriaFinal()),
  ];
}

// Focos del escenario durante el concierto
function dibujarFocos(t) {
  const n = G.npc, cx = (G.player.x + n.x) / 2 - G.camX;
  ctx.save();
  ctx.fillStyle = 'rgba(10,0,20,.45)'; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  for (const [dx, col] of [[-70, '255,150,210'], [70, '150,200,255']]) {
    const sway = Math.sin(t / 700 + dx) * 20;
    const g = ctx.createLinearGradient(0, 0, 0, 420);
    g.addColorStop(0, `rgba(${col},.05)`); g.addColorStop(1, `rgba(${col},.32)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(cx + dx * 2, 0); ctx.lineTo(cx + dx * 2 + 30, 0); ctx.lineTo(cx + dx + sway + 60, 405); ctx.lineTo(cx + dx + sway - 60, 405); ctx.fill();
  }
  ctx.restore();
}

function dibujarProps(camX) {
  for (const pr of (G.props || [])) {
    const x = pr.x - camX;
    if (pr.t === 'regalo') {
      const y = pr.y - pr.k * 50 + Math.sin(G.tiempo / 200) * 3;
      const g = ctx.createRadialGradient(x, y - 20, 4, x, y - 20, 60); g.addColorStop(0, 'rgba(255,220,150,.6)'); g.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 20, 60, 0, 7); ctx.fill();
      spr('regalo', x, y, { h: 48 * pr.k, centro: true, rot: Math.sin(G.tiempo / 90) * 0.06 });
    } else if (pr.t === 'casa') {
      const y = pr.y - 50 + Math.sin(G.tiempo / 300) * 4;
      const g = ctx.createRadialGradient(x, y - 30, 4, x, y - 30, 80); g.addColorStop(0, 'rgba(255,230,150,.7)'); g.addColorStop(1, 'rgba(255,230,150,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 30, 80, 0, 7); ctx.fill();
      spr('casa', x, y, { h: 58 * pr.k, centro: true });
      spr('llave', x + 34, y - 46, { h: 24 * pr.k, medio: true, rot: Math.sin(G.tiempo / 250) * 0.3 });
    } else if (pr.t === 'beso') {
      const k = 1 + Math.sin(G.tiempo / 300) * 0.02;
      ctx.save(); ctx.shadowColor = 'rgba(255,150,200,.9)'; ctx.shadowBlur = 24;
      spr('beso', x, pr.y, { h: 112 * k, centro: true, alpha: pr.k });
      ctx.restore();
      spr('corazon', x, pr.y - 140 + Math.sin(G.tiempo / 250) * 6, { h: 40 * (1 + Math.sin(G.tiempo / 180) * 0.1), medio: true, alpha: pr.k });
    }
  }
}

// ---------- Resumen del capítulo ----------
function pasoResumen() {
  return {
    t: 0,
    inicio() {
      this.t = 0;
      this.bonus = 500 + G.vida * 100;
      G.puntos += this.bonus;
      this.datos = {
        monedas: G.st.monedas, armon: G.st.armonizadas, colec: G.colec.filter(Boolean).length,
        recuerdo: G.recuerdo, puntos: G.puntos - G.st.puntosIni, vida: G.vida,
      };
      this.he = crearActor('he', 0, 0); this.ella = crearActor('ella', 0, 0);
      setAnim(this.he, 'pasear'); setAnim(this.ella, 'pasear');
      this.he.y = this.ella.y = 486;
      AudioSys.sfxVictoria();
    },
    actualizar() { this.t += PASO; this.he.animT += PASO; this.ella.animT += PASO; return this.t > 700 && tomar('avanzar'); },
    dibujar() {
      const d = this.datos, gu = GUION[G.nivelIdx], a = clamp(this.t / 400, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a1650'); g.addColorStop(1, '#6a2a5e');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd36e'; ctx.font = `bold 18px ${FUENTE}`; ctx.fillText(`${gu.titulo} completado`, W / 2, 56);
      ctx.fillStyle = '#fff'; ctx.font = `bold 36px ${FUENTE}`; ctx.fillText(gu.subtitulo, W / 2, 98);
      ctx.fillStyle = '#ffd9ec'; ctx.font = `italic 17px ${FUENTE}`; ctx.fillText('«' + gu.lema + '»', W / 2, 126);
      spr('fila_corazones', W / 2, 146, { h: 14, medio: true, alpha: 0.9 });
      const filas = [
        ['corazon', `Corazones al llegar: ${(d.vida / 2).toString().replace('.', ',')} / 3`],
        ['moneda_b', `Monedas: ${d.monedas}`],
        ['notitas', `Notas Desafinadas armonizadas: ${d.armon}`],
        [colecSpr(G.nivelIdx, 0), `${gu.colec.nombre[0].toUpperCase() + gu.colec.nombre.slice(1)}: ${d.colec} / 5`],
      ];
      if (gu.recuerdo) filas.push([gu.recuerdo.icono, d.recuerdo ? 'Recuerdo encontrado ✓' : 'Recuerdo escondido sin encontrar…']);
      filas.push(['estrella_b', `Bono de reencuentro: +${this.bonus}   ·   Puntos del capítulo: ${d.puntos}`]);
      ctx.font = `18px ${FUENTE}`; ctx.textAlign = 'left';
      filas.forEach(([ic, txt], i) => {
        const y = 180 + i * 37, ap = clamp((this.t - 200 - i * 140) / 300, 0, 1);
        ctx.globalAlpha = a * ap;
        spr(ic, 300, y - 6, { h: 26, medio: true });
        ctx.fillStyle = '#fff'; textoIco(ctx, txt, 326, y);
      });
      ctx.globalAlpha = a;
      // la pareja camina junta (cada quien con su forma de andar)
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(0, 486, W, 2);
      for (let i = 0; i < 24; i++) { const x = ((i * 60 - this.t * 0.09) % W + W) % W; ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x, 494, 24, 3); }
      dibujarActor(this.he, -W / 2 + 40, { sombra: true });
      dibujarActor(this.ella, -W / 2 - 40, { sombra: true });
      spr('perro', W / 2 + 110, 486 - Math.abs(Math.sin(this.t / 90)) * 3, { h: ALTO_PERRO, centro: true, flip: true });
      if (this.t > 700 && Math.floor(this.t / 400) % 2 === 0) {
        ctx.fillStyle = '#ffd36e'; ctx.font = `bold 18px ${FUENTE}`; ctx.textAlign = 'center';
        textoIco(ctx, G.nivelIdx < GUION.length - 1 && !modoTactil() ? '▶ Continuar (Espacio / toque)' : '▶ Continuar (toca)', W / 2, 526);
      }
      ctx.restore();
    },
    fin() {},
  };
}

/* =====================================================================
   PANTALLAS HTML
===================================================================== */
const $ = id => document.getElementById(id);
const pantallas = ['screenModo', 'screenTitle', 'screenGameOver', 'screenVictory', 'screenPausa', 'screenCarrera'];
function ocultarPantallas() { pantallas.forEach(s => $(s).classList.add('hidden')); }
function mostrar(id) { ocultarPantallas(); $(id).classList.remove('hidden'); }
function refrescarTactil() {
  const tactil = modoTactil();
  const enJuego = G.estado === 'jugando' || (G.estado === 'carrera' && !(C && C.fase === 'resultados'));
  const enNavidad = G.estado === 'navidad' && N && N.fase !== 'final';
  $('touchControls').classList.toggle('visible', tactil && enJuego); // en Navidad se juega deslizando el dedo
  $('btnPausa').classList.toggle('hidden', !(enJuego || enNavidad));
  navMostrarUI();
  $('btnSaltar').classList.toggle('hidden', !(tactil && G.estado === 'escena'));
}
const pidiendoGirar = () => document.body.classList.contains('girar');
// motor.js la llama cada vez que cambia el tamaño u orientación de la pantalla
function pantallaCambiada() {
  redibujar = true;
  if (pidiendoGirar()) { // teléfono en vertical: la partida queda en pausa hasta volver a horizontal
    for (const k in teclas) teclas[k] = false;
    if (G.estado === 'jugando' || G.estado === 'carrera' || G.estado === 'navidad') pausar();
  }
  refrescarTactil();
}

// En Android, al empezar a jugar: pantalla completa y orientación horizontal fija.
// (Safari de iPhone no lo permite; ahí se usa el aviso de girar y el modo "Agregar a inicio")
function pantallaCompletaMovil() {
  const el = document.documentElement;
  if (!esTelefono() || document.fullscreenElement || !el.requestFullscreen) return;
  el.requestFullscreen({ navigationUI: 'hide' })
    .then(() => screen.orientation && screen.orientation.lock ? screen.orientation.lock('landscape') : null)
    .catch(() => { /* el navegador no lo permite: se sigue jugando normal */ });
}

function irAlMenu() {
  if (G.modo === 'carrera') salirDeCarrera();
  if (G.modo === 'navidad') { G.modo = null; salirDeNavidad(); }
  G.estado = 'menu'; G.modo = null; G.L = null; PART = [];
  AudioSys.pararCancion(); AudioSys.atenuar(1); // por si se sale desde la pausa o a mitad del concierto
  mostrar('screenModo');
  AudioSys.musicaTema('menu');
  refrescarTactil();
}
// Segundo paso del inicio: elegir a quién se controla. Las tarjetas cambian según el modo.
function elegirModo(modo) {
  G.modo = modo;
  const carrera = modo === 'carrera', navidad = modo === 'navidad';
  $('textoElegir').textContent = navidad ? '¿Quién atrapa los regalos? (quien no elijas te espera al final con el mejor regalo)'
    : carrera ? '¿Quién conduce? (quien no elijas correrá contra ti… o a tu lado)' : '¿A quién vas a controlar? (quien no elijas te esperará al final de cada capítulo)';
  $('btnPlayTxt').textContent = navidad ? '¡A ATRAPAR!' : carrera ? '¡A CORRER!' : 'JUGAR';
  $('subtitulo').textContent = navidad ? 'Regalos de Navidad' : carrera ? 'Gran Premio del Distrito Musical' : 'Cinco reencuentros, una canción y un hogar';
  for (const t of ['he', 'ella']) {
    const P = navidad ? PERFILES_NAV[t] : carrera ? PERFILES_KART[t] : PERFILES[t], id = t === 'he' ? 'He' : 'Ella';
    $('pw' + id).textContent = P.poder; $('dt' + id).textContent = P.detalle; $('st' + id).textContent = P.estilo;
    $('ico' + id).src = navidad ? navURL(P.icono, 60) : spriteURL(carrera ? P.icono : (t === 'he' ? 'saxo_mini' : 'piano'), 60);
  }
  let cap = 0;
  try { cap = +(localStorage.getItem('juntos_capitulo') || 0); } catch (e) { cap = 0; }
  $('btnContinuar').classList.toggle('hidden', carrera || navidad || !(cap > 0));
  $('btnContinuarTxt').textContent = `Continuar: ${GUION[cap] ? GUION[cap].titulo : ''}`;
  $('btnContinuar').dataset.cap = cap;
  ponerAyuda(modo);
  mostrar('screenTitle');
}
function pausar() {
  if (G.estado !== 'jugando' && G.estado !== 'carrera' && G.estado !== 'navidad') return;
  G.estadoPausa = G.estado; G.estado = 'pausa'; refrescarTactil();
  const [icoR, txtR] = G.modo === 'carrera' ? ['k_bandera', 'Reiniciar carrera'] : G.modo === 'navidad' ? ['n:regalos', 'Empezar de nuevo'] : ['bandera', 'Reiniciar capítulo'];
  $('btnReiniciar').innerHTML = imgIco(icoR) + `<span>${txtR}</span>`;
  mostrar('screenPausa');
  AudioSys.atenuar(0.3);
  if (G.modo === 'carrera') AudioSys.motorKart(false);
  if (G.modo === 'navidad') MusicaNav.volumen(0.3);
}
function reanudar() {
  ocultarPantallas(); G.estado = G.estadoPausa || 'jugando'; refrescarTactil(); AudioSys.atenuar(1); limpiarPulsos();
  if (G.modo === 'carrera') AudioSys.motorKart(true);
  if (G.modo === 'navidad') MusicaNav.volumen(N && N.fase === 'final' ? 0.65 : 0.8);
}
// Al cambiar de app, de pestaña o bloquear el teléfono: la partida se pausa sola y el sonido se calla
document.addEventListener('visibilitychange', () => {
  const ac = AudioSys.ctx;
  if (document.hidden) {
    for (const k in teclas) teclas[k] = false;
    pausar();
    if (ac && ac.state === 'running') ac.suspend().catch(() => {});
  } else if (ac && ac.state !== 'running' && ac.state !== 'closed') ac.resume().catch(() => {});
  if (G.modo === 'navidad') MusicaNav.pausar(document.hidden); // los villancicos también se callan
});
function mostrarGameOver() {
  const otro = otroDe(G.personaje);
  $('goImg').src = spriteURL(G.personaje === 'he' ? 'he_mareado' : 'ella_mareada', 220);
  $('goMsg').textContent = FRASES_GAMEOVER[Math.floor(Math.random() * FRASES_GAMEOVER.length)].replace('{otro}', NOMBRES[otro]);
  mostrar('screenGameOver');
  refrescarTactil();
}
function reintentar() {
  ocultarPantallas();
  G.vida = 6; G.puntos = Math.max(0, G.puntos - 100);
  reaparecer(G.control);
  reiniciarJefe();
  setAnim(G.player, 'idle');
  G.invulnT = 1500; G.estado = 'jugando';
  AudioSys.atenuar(1); limpiarPulsos(); refrescarTactil();
}
function victoriaFinal() {
  G.estado = 'victoria';
  $('vicMsg').textContent = `Del parque a la cafetería, del festival a la cueva y hasta el mirador: cinco reencuentros, una canción y un hogar para ${NOMBRES.he}, ${NOMBRES.ella} y ${PERRO}.`;
  $('vicPuntos').innerHTML = `Puntuación final: ${G.puntos} ${imgIco('estrella_b')}`;
  mostrar('screenVictory');
  refrescarTactil();
  try { localStorage.setItem('juntos_capitulo', 0); } catch (e) { /* sin almacenamiento */ }
}

// Imagen de la tarjeta «Historia»: un escenario del juego (el parque al atardecer del capítulo 1)
// dibujado con los mismos sprites y colores del nivel.
function miniaturaHistoria() {
  const k = 2, w = 420, h = 190, S = 0.74; // lienzo al doble para que se vea nítida; S = escala del mundo del juego
  const cv2 = document.createElement('canvas'); cv2.width = w * k; cv2.height = h * k;
  const g = cv2.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.scale(k * S, k * S);
  const LW = w / S, LH = h / S, suelo = LH - 52; // medidas en unidades del juego
  const sp = (n, x, y, o) => dibujarSprite(g, n, x, y, o);
  // cielo de atardecer
  const cielo = g.createLinearGradient(0, 0, 0, LH);
  cielo.addColorStop(0, '#ff9a5a'); cielo.addColorStop(0.5, '#ec7096'); cielo.addColorStop(1, '#8a3f7e');
  g.fillStyle = cielo; g.fillRect(0, 0, LW, LH);
  // sol con halo
  g.fillStyle = 'rgba(255,224,138,.25)'; g.beginPath(); g.arc(LW - 120, 62, 60, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,224,138,.35)'; g.beginPath(); g.arc(LW - 120, 62, 46, 0, 7); g.fill();
  g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(LW - 120, 62, 34, 0, 7); g.fill();
  // nubes
  g.fillStyle = 'rgba(255,200,220,.5)';
  for (const [x, y, r] of [[90, 38, 56], [250, 22, 44], [470, 48, 60]]) { g.beginPath(); g.ellipse(x, y, r, r * 0.22, 0, 0, 7); g.fill(); }
  // colinas y árboles lejanos
  g.fillStyle = '#7a3d68';
  for (let i = -1; i < 3; i++) { const x = i * 330; g.beginPath(); g.moveTo(x, LH); g.quadraticCurveTo(x + 165, suelo - 120, x + 330, LH); g.fill(); }
  g.save(); g.globalAlpha = 0.3;
  for (const x of [30, 150, 330, 470, 580]) sp('arbol', x, suelo - 14, { h: 100, centro: true });
  g.restore();
  g.fillStyle = '#5e2d55';
  for (let i = -1; i < 3; i++) { const x = i * 300 + 120; g.beginPath(); g.moveTo(x, LH); g.quadraticCurveTo(x + 150, suelo - 62, x + 300, LH); g.fill(); }
  // farol al fondo
  g.fillStyle = '#2b1a3e'; g.fillRect(LW - 78, suelo - 96, 5, 96);
  g.fillStyle = 'rgba(255,214,150,.3)'; g.beginPath(); g.arc(LW - 75.5, suelo - 100, 20, 0, 7); g.fill();
  g.fillStyle = '#ffd8a0'; g.beginPath(); g.arc(LW - 75.5, suelo - 100, 9, 0, 7); g.fill();
  // suelo: tierra con borde de pasto (misma baldosa del nivel)
  if (!patronTierra) crearPatronTierra();
  g.fillStyle = patronTierra || '#a95f2b'; g.fillRect(0, suelo + 46, LW, LH - suelo);
  const f = FR.suelo_grande;
  if (f) {
    const alto = 62, kk = alto / f.h, an = (f.w - 52) * kk; // se repite el tramo central de la baldosa
    for (let x = 0; x < LW; x += an) g.drawImage(ATLAS, f.x + 26, f.y, f.w - 52, f.h, x, suelo - 4, an + 0.5, alto);
  }
  // escena: árbol grande, bandera, arbusto, flores
  sp('arbol', 92, suelo + 2, { h: 205, centro: true });
  sp('bandera', 24, suelo + 2, { h: 70, centro: true });
  sp('arbusto', LW - 120, suelo + 3, { h: 44, centro: true });
  for (const [x, c] of [[132, 0], [366, 1], [470, 0], [LW - 38, 1]]) sp('margarita', x, suelo + 3, { h: 24, centro: true, flip: !!c });
  // monedas en arco
  for (let i = 0; i < 4; i++) { const x = 158 + i * 28, y = suelo - 58 - Math.sin(i / 3 * Math.PI) * 30; sp('moneda1', x, y, { h: 26, medio: true }); }
  // la pareja, frente a frente, con corazones y notas
  sp('ella_idle1', 296, suelo + 2, { h: 112 });
  sp('he_saxo', 380, suelo + 2, { h: 112, flip: true });
  sp('corazon', 338, suelo - 138, { h: 34, medio: true });
  sp('corazon', 322, suelo - 166, { h: 20, medio: true, alpha: 0.8 });
  sp('corazon', 356, suelo - 160, { h: 16, medio: true, alpha: 0.7 });
  sp('nota_rosa', 418, suelo - 124, { h: 28, medio: true });
  sp('nota_dorada', 448, suelo - 82, { h: 26, medio: true });
  sp('perro', 232, suelo + 2, { h: 42, centro: true });
  // viñeta suave
  const vin = g.createRadialGradient(LW / 2, LH / 2, LH * 0.5, LW / 2, LH / 2, LW * 0.62);
  vin.addColorStop(0, 'rgba(20,6,40,0)'); vin.addColorStop(1, 'rgba(20,6,40,.35)');
  g.fillStyle = vin; g.fillRect(0, 0, LW, LH);
  try { return cv2.toDataURL(); } catch (e) { return spriteURL('beso', 300); }
}

function prepararHTML() {
  $('imgHeCara').src = spriteURL('he_grande', 260);
  $('imgEllaCara').src = spriteURL('ella_grande', 260);
  $('icoHe').src = spriteURL('saxo_mini', 60);
  $('icoElla').src = spriteURL('piano', 60);
  for (const t of ['he', 'ella']) {
    const P = PERFILES[t], id = t === 'he' ? 'He' : 'Ella';
    $('nm' + id).textContent = NOMBRES[t];
    $('pw' + id).textContent = P.poder;
    $('dt' + id).textContent = P.detalle;
    $('st' + id).textContent = P.estilo;
  }
  $('vicBeso').src = spriteURL('beso', 220);
  $('vicCasa').src = spriteURL('casa', 90);
  $('vicPerro').src = spriteURL('perro', 90);
  $('girarImg').src = spriteURL('perro', 90);
  $('btnPlayIco').src = spriteURL('boton_play', 40);
  for (const id of ['btnReanudar', 'btnContinuar']) $(id).insertAdjacentHTML('afterbegin', `<img src="${spriteURL('boton_play2', 40)}" alt="">`);
  const fondo = (id, n) => { const u = spriteURL(n, 120); if (u) $(id).style.backgroundImage = `url(${u})`; };
  fondo('tPad', 'dpad');
  fondo('tJump', 'boton_a'); fondo('tPower', 'boton_b'); fondo('btnPausa', 'boton_pausa'); fondo('btnSaltar', 'flecha_der');
  pintarBotonAudio();
  ponerIconosHTML();
  $('imgHeCaraM').src = $('imgHeCara').src; $('imgEllaCaraM').src = $('imgEllaCara').src;
  $('imgModoHistoria').src = miniaturaHistoria();
  $('imgModoCarrera').src = miniaturaCarrera();
  ponerAyuda(false);
}
// Los <img class="ico" data-ico="nombre"> del HTML (en lugar de emoji) reciben su sprite; los navideños, cuando carga su atlas
function ponerIconosHTML() {
  for (const im of document.querySelectorAll('img[data-ico]')) {
    const n = im.dataset.ico;
    if (n.startsWith('n:')) navListo.then(() => { im.src = icoURL(n); });
    else im.src = icoURL(n);
  }
}
// Botón de sonido: el parlante del juego; silenciado, el mismo parlante en gris y tachado
let _audioMudo = '';
function pintarBotonAudio() {
  const b = $('btnAudio'); if (!b) return;
  if (AudioSys.muted && !_audioMudo) {
    const f = FR.parlante1;
    if (f) {
      const c = document.createElement('canvas'), h = 120, w = Math.round(h * f.w / f.h); c.width = w; c.height = h;
      const g = c.getContext('2d'); g.drawImage(ATLAS, f.x, f.y, f.w, f.h, 0, 0, w, h);
      try {
        const d = g.getImageData(0, 0, w, h), p = d.data;
        for (let i = 0; i < p.length; i += 4) { const y = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) * 0.75; p[i] = p[i + 1] = p[i + 2] = y; }
        g.putImageData(d, 0, 0);
      } catch (e) { /* sin acceso a los píxeles: queda en color, pero tachado */ }
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(30,15,50,.95)'; g.lineWidth = 20; g.beginPath(); g.moveTo(w * 0.1, h * 0.1); g.lineTo(w * 0.9, h * 0.9); g.stroke();
      g.strokeStyle = '#ff5a7a'; g.lineWidth = 11; g.stroke();
      try { _audioMudo = c.toDataURL(); } catch (e) { _audioMudo = ''; }
    }
  }
  const u = AudioSys.muted ? _audioMudo : icoURL('parlante1', 120);
  if (u) b.style.backgroundImage = `url(${u})`;
  b.classList.toggle('mute', AudioSys.muted);
}
function ponerAyuda(modo) {
  const carrera = modo === true || modo === 'carrera';
  const ayuda = modo === 'navidad'
    ? [[['flecha_izq', 'flecha_der'], 'Moverse (o desliza el dedo)'], [['n:nota_dorada'], 'N / B: cambiar villancico'], [['boton_pausa'], 'Pausa (P / Esc)']]
    : carrera
    ? [[['flecha_izq', 'flecha_der'], 'Girar'], [['flecha_aba'], 'Frenar'], [['boton_a2'], 'Saltar y derrapar (Espacio)'], [['boton_b2'], 'Usar objeto (E)'], [['boton_pausa'], 'Pausa (P / Esc)']]
    : [[['flecha_izq', 'flecha_der'], 'Moverse (camina… y corre)'], [['flecha_aba'], 'Agacharse · barrida de ' + NOMBRES.he], [['flecha_arr', 'boton_a2'], 'Saltar (Espacio)'], [['boton_b2'], 'Poder musical (E)'], [['boton_pausa'], 'Pausa (P / Esc)']];
  $('ayuda').innerHTML = ayuda.map(([ns, txt]) => `<span>${ns.map(n => `<img src="${icoURL(n, 44)}" alt="">`).join('')}${txt}</span>`).join('');
}

// Vista previa animada de cómo camina, corre y toca cada personaje (pantalla de inicio)
const PREVIA = { he: crearActor('he', 0, 0), ella: crearActor('ella', 0, 0) };
function dibujarPrevias() {
  for (const t of ['he', 'ella']) {
    const c = $(t === 'he' ? 'prevHe' : 'prevElla'); if (!c) continue;
    const g = c.getContext('2d'), a = PREVIA[t];
    g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 150, 150);
    if (G.modo === 'carrera') { ponerTextoIco($(t === 'he' ? 'lblHe' : 'lblElla'), dibujarPreviaKart(g, t, G.tiempo)); continue; }
    if (G.modo === 'navidad') { ponerTextoIco($(t === 'he' ? 'lblHe' : 'lblElla'), dibujarPreviaNavidad(g, t, G.tiempo), NAV_ICONOS); continue; }
    const fases = [['caminar', 2800, 'caminando'], ['correr', 1700, 'corriendo'], ['salto', 1300, t === 'he' ? 'salto firme' : 'salto alto y planeo'], ['poder', 1500, t === 'he' ? '🎷 saxofón' : '🎹 piano y voz'], ['idle', 1400, 'en reposo']];
    const total = fases.reduce((s, f) => s + f[1], 0);
    let tt = (G.tiempo + (t === 'ella' ? 0 : 0)) % total, fase = fases[0];
    for (const f of fases) { if (tt < f[1]) { fase = f; break; } tt -= f[1]; }
    let dy = 0;
    a.dir = 1; a.enSuelo = true; a.vy = 0; a.squashT = 0; a.pose = null;
    if (fase[0] === 'salto') {
      const k = tt / fase[1];
      if (t === 'he') { dy = Math.sin(k * Math.PI) * 42; a.anim = k < 0.5 ? 'saltar' : 'caer'; }
      else { dy = k < 0.4 ? Math.sin(k / 0.4 * Math.PI / 2) * 52 : 52 * (1 - (k - 0.4) / 0.6); a.anim = k < 0.4 ? 'saltar' : 'planear'; }
      a.enSuelo = false;
    } else a.anim = fase[0];
    a.animT = tt;
    // suelo en movimiento
    g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(0, 128, 150, 2);
    const vel = fase[0] === 'caminar' ? 0.04 : fase[0] === 'correr' ? 0.1 : 0;
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(((i * 34 - G.tiempo * vel) % 170 + 170) % 170 - 10, 133, 14, 2); }
    const A = ANIM[t][a.anim] || {};
    let y = 128 - dy, rot = 0;
    if (A.rebote && A.ms) y -= Math.abs(Math.sin(a.animT / (A.ms * 2) * Math.PI)) * A.rebote;
    if (A.vaiven) rot = Math.sin(a.animT / ((A.msVaiven || A.ms) * 2) * Math.PI) * A.vaiven;
    if (A.inclina) rot += A.inclina;
    if (fase[0] === 'poder' && t === 'he') { g.strokeStyle = 'rgba(255,205,90,.8)'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(100 + i * 12 + (tt / 30) % 20, 80, 10 + i * 8, -0.7, 0.7); g.stroke(); } }
    if (fase[0] === 'poder' && t === 'ella') for (let i = 0; i < 3; i++) { g.fillStyle = `hsla(${280 + i * 22},90%,85%,.95)`; g.fillRect(96 + i * 16, 112 - i * 18, 26, 7); }
    dibujarSprite(g, spriteActor(a), 58, y, { rot, h: (FR[spriteActor(a)] || {}).gh * 1.05 });
    ponerTextoIco($(t === 'he' ? 'lblHe' : 'lblElla'), fase[2]);
  }
}

function dibujarFondoMenu() {
  const t = G.tiempo;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2a1650'); g.addColorStop(0.6, '#5b2a6e'); g.addColorStop(1, '#a04a70');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (const e of ESTRELLAS_FONDO) { ctx.fillStyle = `rgba(255,255,230,${0.2 + 0.6 * Math.abs(Math.sin(t / 800 + e.f))})`; ctx.fillRect(e.x, e.y, 2, 2); }
  for (let i = 0; i < 9; i++) {
    const yy = H - ((t / 28 + i * 130) % (H + 80));
    const xx = (i * 220 + Math.sin(t / 900 + i) * 40) % W;
    spr(['corazon', 'nota_rosa', 'nota_dorada'][i % 3], xx, yy, { h: 22 + (i % 3) * 10, medio: true, alpha: 0.18 });
  }
  const px = ((t * 0.12) % (W + 200)) - 100;
  spr('perro', px, H - 8 - Math.abs(Math.sin(t / 90)) * 3, { h: ALTO_PERRO, centro: true, flip: true, alpha: 0.6 });
}

/* =====================================================================
   BUCLE PRINCIPAL
===================================================================== */
let vineta = null;
function actualizar() {
  G.tiempo += PASO;
  if (G.shakeT > 0) G.shakeT -= PASO;
  switch (G.estado) {
    case 'jugando': {
      if (tomar('pausa')) { pausar(); break; }
      actualizarPlataformas();
      actualizarJugador();
      actualizarPoderes();
      actualizarObjetos();
      actualizarNPC();
      actualizarPerro();
      actualizarParticulas();
      actualizarCamara();
      const m = G.L.meta, p = G.player;
      if (G.estado === 'jugando' && p.enSuelo && p.x > m.x - 170 && Math.abs(p.y - m.y) < 140) iniciarLlegada(); // también si se pasó de largo
      break;
    }
    case 'carrera':
      if (tomar('pausa') && C.fase !== 'resultados') { pausar(); break; }
      actualizarCarrera();
      break;
    case 'navidad':
      if (tomar('pausa') && N.fase !== 'final') { pausar(); break; }
      actualizarNavidad();
      break;
    case 'escena':
      if (tomar('saltarEscena')) Escena.saltar();
      Escena.actualizar();
      if (G.L && G.player) {
        G.player.animT += PASO; G.npc.animT += PASO;
        actualizarPerro(); actualizarParticulas();
        for (const k of G.teclas) k.vida -= PASO;
        G.teclas = G.teclas.filter(k => k.vida > 0);
      }
      break;
    case 'gameover': case 'victoria':
      if (G.L) actualizarParticulas();
      break;
    case 'pausa':
      if (tomar('pausa')) reanudar();
      break;
  }
  if (G.aviso && G.estado === 'jugando') { G.aviso.t -= PASO; if (G.aviso.t <= 0) G.aviso = null; }
  if (G.caraT > 0 && G.estado === 'jugando') G.caraT -= PASO;
  if (G.tituloT > 0 && G.estado === 'jugando') G.tituloT -= PASO;
  limpiarPulsos();
}

function dibujar() {
  ctx.setTransform(ESC, 0, 0, ESC, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  if (G.modo === 'carrera' && C && (G.estado === 'carrera' || G.estado === 'pausa')) { dibujarCarrera(); return; }
  if (G.modo === 'navidad' && N && (G.estado === 'navidad' || G.estado === 'pausa')) { dibujarNavidad(); return; }
  if (!G.L) {
    dibujarFondoMenu();
    if (G.estado === 'escena') Escena.dibujar();
    if (G.estado === 'menu') dibujarPrevias();
    return;
  }
  const camX = Math.round(G.camX * 2) / 2;
  ctx.save();
  if (G.shakeT > 0) ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);
  dibujarFondo();
  dibujarDecor(camX);
  for (const pl of G.L.plataformas) dibujarPlataforma(pl, camX);
  dibujarObjetosNivel(camX);
  const id = G.L.def.id;
  if (id === 'mirador') { ctx.fillStyle = 'rgba(15,15,60,.22)'; ctx.fillRect(-10, -10, W + 20, H + 20); }
  else if (id === 'parque' || id === 'festival') { ctx.fillStyle = `rgba(60,10,70,${progresoAtardecer() * 0.16})`; ctx.fillRect(-10, -10, W + 20, H + 20); }
  dibujarItems(camX);
  dibujarPoderes(camX);
  dibujarJefe(camX);
  dibujarEnemigos(camX);
  dibujarBalas(camX);
  if (G.focos) dibujarFocos(G.tiempo); // el escenario se oscurece y los focos quedan detrás de la pareja
  const n = G.npc, p = G.player;
  if (!n.oculto) dibujarActor(n, camX);
  if (G.estado === 'jugando' && !n.oculto) { // globito de quien espera
    const d = Math.abs(p.x - n.x), cerca = d < 600;
    if (cerca || Math.floor(G.tiempo / 2200) % 2 === 0) spr(cerca ? 'globo_corazon' : 'globo_naranja', n.x - camX + 26, n.y - 108 + Math.sin(G.tiempo / 300) * 4, { h: cerca ? 34 + Math.sin(G.tiempo / 150) * 2 : 28, centro: true });
  }
  dibujarPerro(camX);
  if (!p.oculto) dibujarActor(p, camX);
  dibujarProps(camX);
  dibujarParticulas(camX);
  ctx.restore();
  if (id === 'cueva') { // penumbra: se ve mejor cerca de quien juega
    const lx = p.x - camX, ly = p.y - 50;
    const g = ctx.createRadialGradient(lx, ly, 90, lx, ly, 520);
    g.addColorStop(0, 'rgba(8,2,20,0)'); g.addColorStop(1, 'rgba(8,2,20,.5)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (!vineta) { vineta = ctx.createRadialGradient(W / 2, H / 2, H * 0.55, W / 2, H / 2, H); vineta.addColorStop(0, 'rgba(0,0,0,0)'); vineta.addColorStop(1, 'rgba(30,5,30,.35)'); }
  ctx.fillStyle = vineta; ctx.fillRect(0, 0, W, H);
  if (G.estado === 'jugando' || G.estado === 'gameover' || G.estado === 'pausa') dibujarHUD();
  if (G.estado === 'escena') Escena.dibujar();
}

let ultimoT = 0, acum = 0;
function bucle(t) {
  requestAnimationFrame(bucle);
  if (!ATLAS) return;
  let dt = t - ultimoT; ultimoT = t;
  if (pidiendoGirar()) return; // teléfono en vertical: todo espera tras el aviso de girar
  if (dt > 100) dt = 100;
  acum += dt;
  let n = 0;
  while (acum >= PASO && n++ < 6) { actualizar(); acum -= PASO; }
  // si la lógica no avanzó, la imagen sería idéntica: en pantallas de 90/120/144 Hz se ahorra la mitad del dibujo
  if (n || redibujar) { redibujar = false; dibujar(); }
}
// tras cambiar el tamaño del lienzo (se borra) hay que pintar aunque la lógica no haya avanzado
let redibujar = true;

/* =====================================================================
   ARRANQUE
===================================================================== */
$('cardHe').addEventListener('click', () => { G.personaje = 'he'; $('cardHe').classList.add('sel'); $('cardElla').classList.remove('sel'); });
$('cardElla').addEventListener('click', () => { G.personaje = 'ella'; $('cardElla').classList.add('sel'); $('cardHe').classList.remove('sel'); });
$('modoHistoria').addEventListener('click', () => elegirModo('historia'));
$('modoCarrera').addEventListener('click', () => elegirModo('carrera'));
$('modoNavidad').addEventListener('click', () => elegirModo('navidad'));
$('btnNavOtra').addEventListener('click', () => { AudioSys.init(); iniciarNavidad(); });
$('btnNavMenu').addEventListener('click', irAlMenu);
for (const id of ['modoHistoria', 'modoCarrera', 'modoNavidad']) $(id).addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $(id).click(); } });
$('btnVolver').addEventListener('click', () => { G.modo = null; mostrar('screenModo'); });
$('btnCarreraOtra').addEventListener('click', () => { AudioSys.init(); iniciarCarrera(); });
$('btnCarreraMenu').addEventListener('click', irAlMenu);
$('btnPlay').addEventListener('click', () => { AudioSys.init(); pantallaCompletaMovil(); if (G.modo === 'carrera') { iniciarCarrera(); return; } if (G.modo === 'navidad') { iniciarNavidad(); return; } const c = Math.trunc(+(new URLSearchParams(location.search).get('capitulo') || 1)) - 1; empezarJuego(Number.isFinite(c) ? clamp(c, 0, GUION.length - 1) : 0); });
$('btnContinuar').addEventListener('click', () => { AudioSys.init(); pantallaCompletaMovil(); empezarJuego(clamp(+$('btnContinuar').dataset.cap || 0, 0, GUION.length - 1)); });
$('btnRetry').addEventListener('click', reintentar);
$('btnMenu').addEventListener('click', irAlMenu);
$('btnAgain').addEventListener('click', irAlMenu);
$('btnReanudar').addEventListener('click', reanudar);
$('btnReiniciar').addEventListener('click', () => { if (G.modo === 'carrera') { AudioSys.atenuar(1); iniciarCarrera(); return; } if (G.modo === 'navidad') { AudioSys.atenuar(1); iniciarNavidad(); return; } ocultarPantallas(); AudioSys.atenuar(1); G.puntos = G.st.puntosIni; iniciarCapitulo(G.nivelIdx); });
$('btnSaltar').addEventListener('click', e => { e.stopPropagation(); if (G.estado === 'escena') Escena.saltar(); });
$('btnSalir').addEventListener('click', irAlMenu);
$('btnPausa').addEventListener('click', e => { e.stopPropagation(); pausar(); });
$('btnAudio').addEventListener('click', () => { AudioSys.init(); AudioSys.alternarSilencio(); pintarBotonAudio(); MusicaNav.silenciar(AudioSys.muted); });
document.addEventListener('pointerdown', () => AudioSys.init(), { once: true });

cargarAtlas().then(() => {
  prepararHTML();
  const q = new URLSearchParams(location.search);
  if (q.get('pj') === 'ella') $('cardElla').click();
  irAlMenu();
  if (['carrera', 'historia', 'navidad'].includes(q.get('modo'))) elegirModo(q.get('modo'));
  navListo.then(ok => { if (ok) $('imgModoNavidad').src = miniaturaNavidad(); });
  requestAnimationFrame(bucle);
}).catch(e => {
  $('subtitulo').textContent = '⚠ No se pudieron cargar los sprites — ejecuta "node cortar_sprites.js" en la carpeta del juego.';
  console.error(e);
});
