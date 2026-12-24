/* Recorta "sprites/Feliz Navidad-sprite.png" y arma el atlas del modo Navidad.
   Uso: node cortar_navidad.js
   Salida: sprites/atlas_navidad.png, .json y _data.js (embebido: funciona abriendo index.html sin servidor) */
const sharp = require('sharp');
const fs = require('fs');

const HOJA = 'sprites/Feliz Navidad-sprite.png';
const UMBRAL = 60;   // alfa mínimo para contar un píxel como parte de un dibujo
const DILATA = 2;    // px: une las partes sueltas de un mismo dibujo (destellos, cintas)
const LIMPIAR_IZQ = { ella_regalo2: 20 }; // px del borde izquierdo donde se borran restos de dibujos vecinos

// nombre: [x0, y0, x1, y1] — rectángulo aproximado en la hoja; luego se recorta al contenido
const RECORTES = {
  // John
  he_idle: [22, 6, 163, 271], he_paso: [494, 5, 639, 264], he_corre: [660, 4, 846, 242],
  he_festeja: [852, 5, 1010, 260], he_salta: [914, 270, 1072, 512],
  // Yerly
  ella_paso1: [170, 18, 327, 274], ella_paso2: [330, 12, 486, 258], ella_regalo: [1008, 15, 1172, 266],
  ella_paso3: [175, 281, 338, 519], ella_paso4: [336, 271, 494, 519],
  ella_guino: [493, 265, 636, 525], ella_festeja: [636, 265, 777, 525], ella_paso5: [776, 265, 915, 525],
  ella_regalo2: [1167, 285, 1294, 521],
  // regalos y cosas que caen
  regalos: [985, 532, 1116, 646], regalo_rojo: [1128, 527, 1204, 626], regalo_verde: [766, 623, 867, 721],
  saco: [855, 523, 976, 655], estrella: [1178, 726, 1262, 808], corazon: [370, 820, 430, 871], corazon_rosa: [439, 820, 499, 871],
  baston: [1315, 536, 1407, 656], galleta: [496, 621, 607, 751], media_roja: [610, 639, 675, 738], media_verde: [689, 639, 754, 736],
  corona: [1406, 534, 1535, 656], munieco: [576, 529, 675, 637], acebo: [1211, 544, 1316, 658], gorro: [11, 525, 149, 607],
  saxo: [15, 690, 124, 803], piano: [104, 717, 258, 817], tambor: [412, 716, 510, 818], trompeta: [525, 734, 624, 812],
  hielo: [698, 819, 811, 914],
  nota_roja: [1094, 644, 1153, 710], nota_verde: [1164, 660, 1216, 718], nota_azul: [1241, 661, 1299, 717],
  nota_dorada: [1306, 661, 1351, 717], nota_rosa: [1360, 659, 1413, 711],
  // escenario
  arbol: [1062, 281, 1163, 463], arbol2: [803, 815, 920, 940], casa: [1228, 724, 1440, 909], munieco_entero: [1438, 820, 1528, 922],
  esfera: [1429, 719, 1524, 821], farol: [1015, 822, 1063, 937], luces: [877, 661, 1088, 726], chimenea: [931, 813, 997, 938],
  copo1: [12, 810, 72, 862], copo2: [82, 810, 142, 862], copo3: [150, 810, 210, 862], plataforma_hielo: [10, 860, 222, 928],
  feliz_navidad: [1195, 915, 1522, 1022],
  // caras (diálogo final y marcador)
  cara_he: [6, 928, 94, 1023], cara_ella_guino: [92, 928, 192, 1023], cara_he2: [198, 928, 290, 1023], cara_ella: [288, 928, 386, 1023],
  cara_he_guino: [484, 926, 574, 1023], cara_ella_feliz: [572, 926, 674, 1023], cara_ella2: [672, 926, 770, 1023],
  // globos
  globo_corazon: [771, 940, 845, 1018], globo_nota: [849, 942, 923, 1019], globo_estrella: [1097, 943, 1183, 1018],
};

(async () => {
  const { data, info } = await sharp(HOJA).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  // máscara, dilatación y etiquetas: cada dibujo conectado recibe un número
  const m = new Uint8Array(W * H), t = new Uint8Array(W * H), d = new Uint8Array(W * H);
  for (let p = 0; p < W * H; p++) m[p] = data[p * 4 + 3] >= UMBRAL;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let k = -DILATA; k <= DILATA && !v; k++) { const xx = x + k; if (xx >= 0 && xx < W && m[y * W + xx]) v = 1; } t[y * W + x] = v; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let k = -DILATA; k <= DILATA && !v; k++) { const yy = y + k; if (yy >= 0 && yy < H && t[yy * W + x]) v = 1; } d[y * W + x] = v; }
  const lab = new Int32Array(W * H).fill(-1), total = [];
  for (let p = 0; p < W * H; p++) {
    if (lab[p] >= 0 || !d[p]) continue;
    const id = total.length, st = [p]; lab[p] = id; let n = 0;
    while (st.length) {
      const q = st.pop(), x = q % W, y = (q / W) | 0; if (m[q]) n++;
      if (x > 0 && lab[q - 1] < 0 && d[q - 1]) { lab[q - 1] = id; st.push(q - 1); }
      if (x < W - 1 && lab[q + 1] < 0 && d[q + 1]) { lab[q + 1] = id; st.push(q + 1); }
      if (y > 0 && lab[q - W] < 0 && d[q - W]) { lab[q - W] = id; st.push(q - W); }
      if (y < H - 1 && lab[q + W] < 0 && d[q + W]) { lab[q + W] = id; st.push(q + W); }
    }
    total.push(n);
  }

  // recorta cada rectángulo: conserva los dibujos que están mayormente dentro o que dominan el recuadro
  const piezas = [];
  for (const [nombre, [x0, y0, x1, y1]] of Object.entries(RECORTES)) {
    const dentro = new Map(); let suma = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const p = y * W + x; if (!m[p]) continue; const l = lab[p]; dentro.set(l, (dentro.get(l) || 0) + 1); suma++; }
    const vale = new Set([...dentro].filter(([l, n]) => n >= total[l] * 0.5 || n >= suma * 0.2).map(([l]) => l));
    let a0 = W, b0 = H, a1 = -1, b1 = -1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const p = y * W + x; if (data[p * 4 + 3] && lab[p] >= 0 && vale.has(lab[p])) { if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y; } }
    if (a1 < 0) { console.warn('vacío:', nombre); continue; }
    const w = a1 - a0 + 1, h = b1 - b0 + 1, buf = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = (b0 + y) * W + (a0 + x);
      if (lab[p] < 0 || !vale.has(lab[p])) continue;
      data.copy(buf, (y * w + x) * 4, p * 4, p * 4 + 4);
    }
    piezas.push({ nombre, w, h, buf });
  }

  // Yerly con el regalo está pegada al árbol en la hoja: se borran las ramas verdes y las luces
  // que quedan en su borde izquierdo (y luego cualquier resto suelto en esa franja)
  for (const p of piezas.filter(q => LIMPIAR_IZQ[q.nombre])) {
    const franja = LIMPIAR_IZQ[p.nombre], b = p.buf, w = p.w;
    const op = (x, y) => b[(y * w + x) * 4 + 3] > 0;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < franja; x++) {
      const i = (y * w + x) * 4, r = b[i], g = b[i + 1], bl = b[i + 2];
      if (g >= r * 0.8 && g > bl) b[i + 3] = 0; // verde o amarillo (pelo, bufanda y piel son rojizos)
    }
    // lo que quede en la franja sin tocar el dibujo principal (luces sueltas) también se borra
    const visto = new Uint8Array(w * p.h), pila = [];
    for (let y = 0; y < p.h; y++) for (let x = franja; x < w; x++) if (op(x, y)) { visto[y * w + x] = 1; if (x === franja) pila.push(y * w + x); }
    while (pila.length) {
      const q = pila.pop(), x = q % w, y = (q / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || yy >= p.h || xx >= franja) continue;
        const r = yy * w + xx; if (!visto[r] && op(xx, yy)) { visto[r] = 1; pila.push(r); }
      }
    }
    for (let y = 0; y < p.h; y++) for (let x = 0; x < franja; x++) if (!visto[y * w + x]) b[(y * w + x) * 4 + 3] = 0;
  }

  // empaquetado por estantes (de más alto a más bajo)
  const ANCHO = 1400, SEP = 3;
  piezas.sort((a, b) => b.h - a.h);
  let x = SEP, y = SEP, alto = 0;
  for (const p of piezas) {
    if (x + p.w + SEP > ANCHO) { x = SEP; y += alto + SEP; alto = 0; }
    p.x = x; p.y = y; x += p.w + SEP; alto = Math.max(alto, p.h);
  }
  const AH = y + alto + SEP;
  const frames = {};
  for (const p of piezas) frames[p.nombre] = { x: p.x, y: p.y, w: p.w, h: p.h };
  const png = await sharp({ create: { width: ANCHO, height: AH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(piezas.map(p => ({ input: p.buf, raw: { width: p.w, height: p.h, channels: 4 }, left: p.x, top: p.y })))
    .png({ compressionLevel: 9, palette: true, quality: 95, effort: 10, dither: 0.4 }).toBuffer();
  fs.writeFileSync('sprites/atlas_navidad.png', png);
  fs.writeFileSync('sprites/atlas_navidad.json', JSON.stringify({ frames }, null, 0));
  fs.writeFileSync('sprites/atlas_navidad_data.js',
    '// Generado por cortar_navidad.js — atlas del modo Navidad embebido (funciona sin servidor)\n' +
    `window.NAV_FRAMES = ${JSON.stringify(frames)};\nwindow.NAV_B64 = 'data:image/png;base64,${png.toString('base64')}';\n`);
  console.log(`OK ${ANCHO}x${AH} | ${piezas.length} sprites | ${(png.length / 1048576).toFixed(2)} MB`);
})();
