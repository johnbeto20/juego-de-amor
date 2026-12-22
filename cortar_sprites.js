// Recorte de sprites para "Juntos es mejor".
// Lee las tres hojas originales (con transparencia), recorta cada sprite con su
// nombre correcto, limpia restos de sprites vecinos, normaliza la escala de los
// personajes y genera:
//   sprites/atlas.png       atlas empaquetado
//   sprites/atlas.json      coordenadas
//   sprites/atlas_data.js   atlas embebido en base64 (funciona con doble clic / file://)
//
// Uso: node cortar_sprites.js            (hojas 1-3 → sprites/atlas.*)
//      node cortar_sprites.js carrera    (hoja del modo carrera → sprites/atlas_carrera.*)
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, 'sprites');
const S1 = 'Musical Couple Pixel Art Sprite Sheet-1.png';
const S2 = 'Chibi Music Adventure Sprite Sheet-2.png';
const S3 = 'sprites/Musical Pixel Art Sprite Atlas.png'; // monstruos, obstáculos y bloques nuevos
const S4 = 'sprites/sprint-cards.png'; // modo carrera: karts, objetos, obstáculos y HUD

// Factor de escala (px de juego por px de la hoja) por grupo de dibujo.
// Cada fila de las hojas se dibujó a un tamaño distinto; estos factores dejan a
// Él con ~100 px de alto y a Ella con ~94 px en el juego, en todos los fotogramas.
const K = {
  he1: 0.431,   // hoja 1, fila 1 (Él grande)
  he1s: 0.545,  // hoja 1, fila 2 (Él pequeño)
  he2: 0.505,   // hoja 2, filas 1-2 (Él chibi)
  ella1a: 0.49, // hoja 1, fila 2 (Ella)
  ella1b: 0.45, // hoja 1, fila 3 (Ella)
  ella1s: 0.53, // hoja 1, fila 2 (Ella pequeña)
  ella2: 0.455, // hoja 2, filas 3-4 (Ella chibi)
};
const ATLAS_X = 2; // el atlas guarda los personajes al doble de su tamaño de juego (pantallas HiDPI)

// [nombre, hoja, x, y, w, h, opciones]
//   g: grupo de escala de personaje   gh: alto en el juego (px) para objetos
//   solo: conservar solo la pieza más grande   anc: 'c' ancla centrada (por defecto: cabeza en personajes)
//   nativo: guardar a tamaño original (retratos)
const CUTS = [
  // ===================== ÉL — hoja 1 fila 1 =====================
  ['he_idle',       S1, 31, 21, 112, 236, { g: 'he1' }],
  ['he_idle2',      S1, 193, 21, 109, 233, { g: 'he1' }],
  ['he_paso',       S1, 360, 23, 104, 227, { g: 'he1' }],
  ['he_camina',     S1, 508, 23, 114, 218, { g: 'he1' }],
  ['he_corre1',     S1, 650, 21, 132, 222, { g: 'he1' }],
  ['he_corre2',     S1, 810, 21, 134, 209, { g: 'he1' }],
  ['he_corre3',     S1, 959, 21, 145, 214, { g: 'he1' }],
  ['he_salto',      S1, 1130, 18, 139, 214, { g: 'he1' }],
  ['he_saxo',       S1, 1276, 23, 136, 227, { g: 'he1', solo: true }],
  // ===================== ÉL — hoja 1 fila 2 (caminata ligera, baile) =====================
  ['he_m_camina1',  S1, 566, 263, 94, 186, { g: 'he1s', solo: true }],
  ['he_m_camina2',  S1, 768, 267, 84, 175, { g: 'he1s', solo: true }],
  ['he_m_salto',    S1, 868, 261, 92, 190, { g: 'he1s', solo: true }],
  ['he_m_camina3',  S1, 1064, 261, 106, 187, { g: 'he1s', solo: true }],
  ['he_rodilla',    S1, 1197, 253, 178, 207, { g: 'he1s', anc: 'c' }],
  ['he_saxo_baile', S1, 1382, 253, 116, 205, { g: 'he1s', solo: true }],
  // ===================== ÉL — hoja 2 =====================
  ['he_grande',     S2, 20, 6, 190, 379, { nativo: true, anc: 'c' }],
  ['he2_paso',      S2, 222, 22, 116, 185, { g: 'he2' }],
  ['he2_corre1',    S2, 365, 17, 130, 191, { g: 'he2' }],
  ['he2_corre2',    S2, 512, 16, 125, 190, { g: 'he2' }],
  ['he2_salto',     S2, 656, 16, 104, 203, { g: 'he2' }],
  ['he2_corre3',    S2, 794, 24, 140, 195, { g: 'he2' }],
  ['he_festejo1',   S2, 935, 17, 154, 214, { g: 'he2' }],
  ['he_festejo2',   S2, 1092, 17, 157, 201, { g: 'he2' }],
  ['he2_parado',    S2, 220, 214, 117, 168, { g: 'he2' }],
  ['he_agachado_b', S2, 371, 218, 123, 165, { g: 'he2', solo: true }],
  ['he_agachado',   S2, 509, 230, 126, 153, { g: 'he2', solo: true }],
  ['he_barrida',    S2, 634, 238, 156, 141, { g: 'he2', solo: true, anc: 'c' }],
  ['he_tendido',    S2, 792, 266, 152, 112, { g: 'he2', solo: true, anc: 'c' }],
  ['he_mareado',    S2, 946, 233, 134, 150, { g: 'he2', anc: 'c' }],
  ['he_deslizando', S2, 1099, 262, 150, 123, { g: 'he2', solo: true, anc: 'c' }],
  // Caras de Él (columna 1: normal, sonriente, alegre, gafas de sol / columna 2: decidido, pícaro, enamorado, llorando)
  ['cara_el_normal',    S2, 1287, 29, 103, 102, { nativo: true, solo: true, anc: 'c' }],
  ['cara_el_sonrie',    S2, 1287, 131, 103, 97, { nativo: true, solo: true, anc: 'c' }],
  ['cara_el_alegre',    S2, 1287, 229, 103, 91, { nativo: true, solo: true, anc: 'c' }],
  ['cara_el_gafas',     S2, 1287, 320, 103, 93, { nativo: true, solo: true, anc: 'c' }],
  ['cara_el_decidido',  S2, 1395, 35, 104, 101, { nativo: true, solo: true, anc: 'c' }],
  ['cara_el_picaro',    S2, 1395, 136, 104, 97, { nativo: true, solo: true, anc: 'c' }],
  ['cara_el_enamorado', S2, 1395, 233, 104, 92, { nativo: true, solo: true, anc: 'c' }],
  ['cara_el_llora',     S2, 1395, 326, 104, 88, { nativo: true, solo: true, anc: 'c' }],

  // ===================== ELLA — hoja 1 fila 2 =====================
  ['ella_idle1',    S1, 22, 274, 130, 191, { g: 'ella1a' }],
  ['ella_idle2',    S1, 166, 270, 129, 194, { g: 'ella1a' }],
  ['ella_idle3',    S1, 306, 269, 134, 195, { g: 'ella1a' }],
  ['ella_parpadeo', S1, 445, 272, 121, 191, { g: 'ella1a', solo: true }],
  ['ella_guino',    S1, 660, 269, 104, 189, { g: 'ella1a', solo: true }],
  ['ella_m_camina', S1, 961, 277, 103, 178, { g: 'ella1s', solo: true }],
  // ===================== ELLA — hoja 1 fila 3 (caminata con vaivén, piano, voz) =====================
  ['ella_camina1',  S1, 15, 483, 146, 215, { g: 'ella1b', solo: true }],
  ['ella_camina2',  S1, 165, 478, 139, 222, { g: 'ella1b', solo: true }],
  ['ella_timida',   S1, 319, 481, 132, 219, { g: 'ella1b', solo: true }],
  ['ella_camina3',  S1, 472, 480, 120, 218, { g: 'ella1b', solo: true }],
  ['ella_camina4',  S1, 613, 483, 133, 214, { g: 'ella1b', solo: true }],
  ['ella_piano',    S1, 892, 496, 132, 198, { g: 'ella1b', solo: true, anc: 'c' }],
  ['ella_canta',    S1, 1019, 480, 113, 207, { g: 'ella1b', solo: true }],
  ['ella_micro',    S1, 1231, 480, 123, 210, { g: 'ella1b', solo: true }],
  ['beso',          S1, 1379, 477, 135, 232, { g: 'he1', anc: 'c' }],
  // ===================== ELLA — hoja 2 =====================
  ['ella_grande',   S2, 8, 393, 203, 373, { nativo: true, anc: 'c' }],
  ['ella2_corre1',  S2, 212, 400, 127, 207, { g: 'ella2' }],
  ['ella2_corre2',  S2, 344, 398, 141, 212, { g: 'ella2' }],
  ['ella2_corre3',  S2, 497, 397, 129, 209, { g: 'ella2' }],
  ['ella2_salto',   S2, 642, 403, 138, 205, { g: 'ella2' }],
  ['ella_festejo1', S2, 807, 406, 144, 209, { g: 'ella2' }],
  ['ella_festejo2', S2, 955, 391, 148, 224, { g: 'ella2' }],
  ['ella_beso',     S2, 1108, 405, 142, 210, { g: 'ella2' }],
  ['ella_sentada1', S2, 213, 623, 138, 146, { g: 'ella2', solo: true, anc: 'c' }],
  ['ella_sentada2', S2, 366, 627, 129, 133, { g: 'ella2', solo: true, anc: 'c' }],
  ['ella_animo',    S2, 506, 618, 118, 146, { g: 'ella2', solo: true, anc: 'c' }],
  ['ella_sentada3', S2, 638, 623, 138, 142, { g: 'ella2', solo: true, anc: 'c' }],
  ['ella_sentada4', S2, 808, 628, 141, 140, { g: 'ella2', solo: true, anc: 'c' }],
  ['ella_cansada',  S2, 964, 626, 132, 137, { g: 'ella2', solo: true, anc: 'c' }],
  ['ella_mareada',  S2, 1102, 638, 138, 128, { g: 'ella2', anc: 'c' }],
  // Caras de Ella (feliz, guiño / sonrojada, enamorada / normal, enojada)
  ['cara_ella_feliz',     S2, 1272, 417, 124, 112, { nativo: true, solo: true, anc: 'c' }],
  ['cara_ella_guino',     S2, 1396, 417, 124, 112, { nativo: true, solo: true, anc: 'c' }],
  ['cara_ella_sonrojada', S2, 1272, 529, 124, 111, { nativo: true, solo: true, anc: 'c' }],
  ['cara_ella_enamorada', S2, 1396, 529, 124, 111, { nativo: true, solo: true, anc: 'c' }],
  ['cara_ella_normal',    S2, 1272, 640, 124, 120, { nativo: true, solo: true, anc: 'c' }],
  ['cara_ella_enojada',   S2, 1396, 640, 124, 120, { nativo: true, solo: true, anc: 'c' }],

  // ===================== OBJETOS — hoja 1 =====================
  ['moneda1',       S1, 25, 714, 66, 76, { gh: 26 }],
  ['moneda2',       S1, 114, 714, 50, 75, { gh: 26 }],
  ['moneda3',       S1, 188, 719, 50, 67, { gh: 24 }],
  ['estrella_cara', S1, 252, 716, 76, 76, { gh: 34 }],
  ['estrella',      S1, 334, 715, 67, 79, { gh: 34 }],
  ['corazon',       S1, 418, 719, 81, 73, { nativo: true }],
  ['globo_corazon', S1, 513, 719, 83, 78, { gh: 34 }],
  ['hongo',         S1, 602, 718, 70, 72, { gh: 36 }],
  ['saxo_mini',     S1, 680, 715, 79, 83, { nativo: true }],
  ['teclado',       S1, 771, 721, 66, 69, { nativo: true }],
  ['nota_morada',   S1, 847, 710, 69, 77, { gh: 30 }],
  ['nota_negra',    S1, 931, 729, 52, 60, { gh: 30 }],
  ['nota_dorada',   S1, 999, 708, 51, 76, { gh: 30 }],
  ['nota_azul',     S1, 1064, 721, 39, 71, { gh: 30 }],
  ['nota_doble',    S1, 1116, 709, 64, 72, { gh: 32 }],
  ['boton_play',    S1, 1204, 721, 66, 69, { nativo: true }],
  ['globo_naranja', S1, 1283, 719, 85, 70, { gh: 32 }],
  ['notita1',       S1, 1424, 61, 43, 45, { gh: 16 }],
  ['notita2',       S1, 1434, 118, 45, 42, { gh: 16 }],
  ['notita3',       S1, 1413, 174, 33, 35, { gh: 14 }],
  ['arbol',         S1, 1395, 717, 141, 143, { gh: 170, solo: true, anc: 'c' }],
  ['margarita',     S1, 1387, 820, 58, 72, { gh: 26, solo: true }],
  ['bandera',       S1, 1424, 858, 112, 139, { gh: 84, solo: true }],
  ['cara_el_icono',   S1, 13, 797, 97, 104, { nativo: true, solo: true }],
  ['cara_ella_icono', S1, 108, 797, 124, 116, { nativo: true, solo: true }],
  ['cara_el_mini',    S1, 20, 908, 94, 97, { nativo: true, solo: true }],
  ['cara_ella_mini',  S1, 120, 927, 90, 79, { nativo: true, solo: true }],
  ['fila_corazones',  S1, 245, 808, 194, 41, { nativo: true }],
  ['barra',         S1, 462, 808, 191, 47, { nativo: true }],
  ['barra2',        S1, 462, 866, 191, 43, { nativo: true }],
  ['notitas',       S1, 667, 863, 56, 50, { gh: 18 }],
  ['ladrillo_pasto', S1, 847, 808, 69, 58, { gh: 30 }],
  ['ladrillos_arbusto', S1, 921, 808, 132, 58, { gh: 30 }],
  ['bloque_pasto',  S1, 938, 881, 118, 119, { gh: 60, solo: true }],
  ['bloque_arbolito', S1, 1061, 821, 101, 179, { gh: 90, solo: true }],
  ['casa',          S1, 804, 930, 66, 66, { gh: 40, clave: 'casa' }],
  ['tubo',          S1, 1159, 808, 105, 193, { gh: 110 }],
  ['bloque_ladrillo_pasto', S1, 1276, 811, 98, 78, { gh: 40 }],
  ['perro',         S1, 1276, 893, 146, 114, { gh: 46, solo: true }],
  ['flecha_izq',    S1, 229, 931, 53, 57, { nativo: true, solo: true, alfaMin: 170, grisFuera: true }],
  ['flecha_der',    S1, 283, 931, 53, 57, { nativo: true, solo: true, alfaMin: 170, grisFuera: true }],
  ['flecha_arr',    S1, 337, 931, 53, 57, { nativo: true, solo: true, alfaMin: 170, grisFuera: true }],
  ['flecha_aba',    S1, 390, 931, 54, 57, { nativo: true, solo: true, alfaMin: 170, grisFuera: true }],
  ['boton_a',       S1, 460, 928, 61, 65, { nativo: true, solo: true }],
  ['boton_b',       S1, 530, 928, 62, 65, { nativo: true, solo: true }],
  ['boton_pausa',   S1, 596, 927, 61, 67, { nativo: true }],
  ['boton_play2',   S1, 666, 927, 68, 67, { nativo: true }],

  // ===================== OBJETOS — hoja 2 =====================
  ['dpad',          S2, 13, 780, 190, 137, { nativo: true, alfaMin: 170 }],
  ['suelo_grande',  S2, 13, 918, 234, 97, { nativo: true, solo: true }],
  ['boton_a2',      S2, 227, 811, 69, 68, { nativo: true }],
  ['boton_b2',      S2, 314, 811, 69, 68, { nativo: true }],
  ['moneda_b',      S2, 427, 784, 56, 65, { gh: 26 }],
  ['corazon_b',     S2, 495, 785, 75, 66, { gh: 30 }],
  ['estrella_b',    S2, 593, 779, 73, 68, { gh: 34 }],
  ['nota_rosa',     S2, 686, 789, 49, 54, { gh: 30 }],
  ['nota_violeta',  S2, 756, 781, 58, 64, { gh: 30 }],
  ['caja_sorpresa', S2, 844, 780, 77, 72, { gh: 40 }],
  ['bloque_ladrillo', S2, 953, 777, 82, 75, { gh: 40 }],
  ['tubo_b',        S2, 1053, 769, 72, 88, { gh: 50 }],
  ['hongo_b',       S2, 1155, 772, 81, 79, { gh: 40 }],
  ['flor_fuego',    S2, 1271, 777, 68, 75, { gh: 34 }],
  ['llave',         S2, 1393, 778, 80, 73, { gh: 30, solo: true }],
  ['armonica',      S2, 1340, 845, 52, 33, { gh: 14, solo: true }],
  ['regalo',        S2, 1436, 844, 87, 82, { gh: 44 }],
  ['saxo',          S2, 416, 852, 76, 102, { nativo: true }],
  ['piano',         S2, 503, 856, 122, 98, { gh: 66 }],
  ['violin',        S2, 634, 858, 85, 105, { gh: 60 }],
  ['atril',         S2, 735, 863, 81, 90, { gh: 66 }],
  ['microfono',     S2, 813, 863, 115, 88, { gh: 64, solo: true }],
  ['arbusto',       S2, 813, 952, 115, 63, { gh: 46, solo: true }],
  ['bafle',         S2, 924, 862, 64, 92, { gh: 56 }],
  ['audifonos',     S2, 1001, 870, 89, 90, { gh: 30 }],
  ['vinilo',        S2, 1100, 870, 78, 79, { gh: 32 }],
  ['claqueta',      S2, 1199, 875, 62, 73, { gh: 36 }],
  ['camara',        S2, 1281, 892, 65, 53, { gh: 26 }],
  ['coctel',        S2, 1362, 870, 52, 76, { gh: 34, solo: true }],
  ['pasto_largo',   S2, 410, 957, 220, 57, { nativo: true }],
  ['pasto_corto',   S2, 634, 959, 107, 55, { nativo: true, solo: true }],
  ['caja',          S2, 743, 958, 62, 57, { gh: 46 }],
  ['cerca_arbustos', S2, 932, 965, 152, 51, { gh: 36 }],
  ['brote',         S2, 1086, 963, 41, 53, { gh: 30 }],
  ['cerca',         S2, 1139, 961, 96, 55, { gh: 36 }],
  ['cafe',          S2, 1262, 961, 41, 55, { gh: 30 }],
  ['maceta',        S2, 1322, 959, 65, 57, { gh: 32 }],
  ['bandera_b',     S2, 1411, 930, 113, 86, { gh: 60 }],
  ['chispa',        S2, 1041, 234, 30, 29, { gh: 14 }],
  ['chispa2',       S2, 984, 391, 24, 22, { gh: 12 }],
  ['humo',          S2, 976, 240, 30, 26, { gh: 14 }],

  // ===================== MONSTRUOS — hoja 3 (atlas musical) =====================
  // k: alto en el juego = alto recortado × k (mismo k en cada familia: los fotogramas no cambian de tamaño)
  ['cangrejo1',   S3, 20, 38, 184, 110, { k: 0.4, solo: true }],
  ['cangrejo2',   S3, 189, 50, 97, 98, { k: 0.4, solo: true }],
  ['cangrejo3',   S3, 288, 40, 90, 110, { k: 0.4, solo: true }],
  ['fantasma1',   S3, 406, 36, 162, 118, { k: 0.48, solo: true }],
  ['fantasma2',   S3, 582, 47, 122, 106, { k: 0.48, solo: true }],
  ['fantasma3',   S3, 723, 40, 94, 117, { k: 0.48, solo: true }],
  ['abeja1',      S3, 842, 45, 79, 99, { k: 0.45, solo: true }],
  ['abeja2',      S3, 927, 62, 102, 95, { k: 0.45, solo: true }],
  ['murcielago1', S3, 1128, 45, 150, 104, { k: 0.45, solo: true }],
  ['murcielago2', S3, 1272, 45, 150, 104, { k: 0.45, solo: true }],
  ['murcielago3', S3, 1429, 88, 69, 52, { gh: 28, solo: true }],
  ['acordeon1',   S3, 13, 176, 129, 126, { k: 0.47, solo: true }],
  ['acordeon2',   S3, 150, 185, 136, 117, { k: 0.47, solo: true }],
  ['acordeon3',   S3, 295, 197, 125, 109, { k: 0.47, solo: true }],
  ['metronomo1',  S3, 473, 187, 101, 115, { k: 0.5, solo: true }],
  ['metronomo2',  S3, 584, 186, 86, 113, { k: 0.5, solo: true }],
  ['metronomo3',  S3, 681, 197, 78, 105, { k: 0.5, solo: true }],
  ['cactus1',     S3, 797, 184, 102, 122, { k: 0.5 }],
  ['cactus2',     S3, 913, 190, 124, 117, { k: 0.5 }],
  ['cactus3',     S3, 1040, 234, 102, 72, { k: 0.5, solo: true }],
  ['arana1',      S3, 1157, 202, 154, 100, { k: 0.45, solo: true }],
  ['arana2',      S3, 1321, 185, 102, 119, { k: 0.45, solo: true }],
  ['arana3',      S3, 1428, 203, 92, 100, { k: 0.45, solo: true }],
  ['tuba1',       S3, 19, 336, 123, 144, { k: 0.46, solo: true }],
  ['tuba2',       S3, 147, 334, 103, 149, { k: 0.46, solo: true }],
  ['tuba3',       S3, 249, 358, 135, 129, { k: 0.46, solo: true }],
  ['golem1',      S3, 437, 339, 141, 155, { k: 0.5, solo: true }],
  ['golem2',      S3, 572, 361, 112, 133, { k: 0.5, solo: true }],
  ['golem3',      S3, 685, 364, 95, 96, { k: 0.5, solo: true }],
  ['sombra1',     S3, 808, 357, 94, 135, { k: 0.42, solo: true }],
  ['sombra2',     S3, 904, 376, 89, 112, { k: 0.42, solo: true }],
  ['director1',   S3, 1093, 328, 201, 167, { k: 0.78, solo: true }],
  ['director2',   S3, 1294, 346, 116, 148, { k: 0.78, solo: true }],
  ['director3',   S3, 1412, 355, 111, 132, { k: 0.78 }],
  ['vinilo1',     S3, 20, 532, 114, 95, { k: 0.5, solo: true }],
  ['vinilo2',     S3, 142, 541, 96, 84, { k: 0.5, solo: true }],
  ['vinilo3',     S3, 242, 536, 112, 89, { k: 0.5, solo: true }],
  // ===================== OBSTÁCULOS Y OBJETOS — hoja 3 =====================
  ['onda',        S3, 446, 536, 229, 100, { gh: 52 }],
  ['teclas',      S3, 687, 546, 236, 77, { gh: 32 }],
  ['tambor1',     S3, 936, 526, 93, 98, { k: 0.45 }],
  ['tambor2',     S3, 1036, 554, 94, 71, { k: 0.45 }],
  ['pentagrama',  S3, 11, 660, 210, 105, { gh: 40 }],
  ['campanas',    S3, 445, 658, 203, 102, { gh: 52 }],
  ['parlante1',   S3, 690, 663, 94, 119, { k: 0.55, solo: true }],
  ['parlante2',   S3, 824, 688, 77, 92, { k: 0.55 }],
  ['reflector',   S3, 1175, 650, 98, 150, { gh: 96, solo: true }],
  ['portal',      S3, 1392, 650, 112, 146, { gh: 96 }],
  ['nota_n1',     S3, 20, 792, 51, 61, { gh: 26 }],
  ['nota_n2',     S3, 88, 792, 54, 62, { gh: 26 }],
  ['nota_n3',     S3, 162, 792, 50, 63, { gh: 26 }],
  ['nota_n4',     S3, 232, 792, 53, 69, { gh: 26 }],
  ['nota_n5',     S3, 304, 792, 53, 66, { gh: 26 }],
  ['clave1',      S3, 384, 796, 44, 81, { gh: 34 }],
  ['clave2',      S3, 430, 796, 44, 80, { gh: 34 }],
  ['clave3',      S3, 476, 796, 42, 78, { gh: 34 }],
  ['clave4',      S3, 520, 796, 44, 80, { gh: 34 }],
  ['gema1',       S3, 578, 805, 53, 67, { gh: 28 }],
  ['gema2',       S3, 643, 805, 58, 66, { gh: 28 }],
  ['gema3',       S3, 713, 806, 50, 65, { gh: 28 }],
  ['gema4',       S3, 775, 806, 49, 65, { gh: 28 }],
  ['gema5',       S3, 835, 806, 47, 65, { gh: 28 }],
  ['diamante',    S3, 1253, 808, 57, 58, { gh: 28 }],
  ['brillo1',     S3, 1387, 805, 58, 55, { gh: 22 }],
  ['brillo2',     S3, 1456, 805, 56, 55, { gh: 22 }],
  ['espiral',     S3, 262, 890, 130, 120, { gh: 64 }],
  ['b_pasto_flor', S3, 942, 907, 125, 89, { gh: 40 }],
  ['b_piedra',    S3, 1164, 910, 87, 86, { gh: 40 }],
  ['b_lava',      S3, 1253, 909, 83, 87, { gh: 40 }],
  ['isla',        S3, 1342, 868, 184, 138, { gh: 100 }],
];

// Modo carrera: hoja 4, todo a tamaño nativo. Se empaqueta aparte (node cortar_sprites.js carrera)
const CUTS_CARRERA = [
  // karts de John (saxo dorado): vistas de frente, de lado y de espalda
  ['k_he_frente',   S4, 129, 36, 81, 83, { nativo: true }],
  ['k_he_3q',       S4, 239, 34, 88, 81, { nativo: true }],
  ['k_he_lado',     S4, 345, 36, 103, 81, { nativo: true }],
  ['k_he_atras3',   S4, 467, 33, 93, 83, { nativo: true }],
  ['k_he_atras',    S4, 581, 33, 82, 82, { nativo: true }],
  ['k_he_perfil1',  S4, 689, 34, 94, 81, { nativo: true }],
  ['k_he_perfil2',  S4, 805, 34, 94, 79, { nativo: true }],
  ['k_he_perfil3',  S4, 924, 36, 94, 78, { nativo: true }],
  ['k_he_perfil4',  S4, 1041, 36, 94, 78, { nativo: true }],
  ['k_he_derrape',  S4, 126, 130, 102, 75, { nativo: true }],
  ['k_he_humo',     S4, 257, 131, 116, 74, { nativo: true }],
  ['k_he_turbo',    S4, 392, 126, 139, 82, { nativo: true }],
  ['k_he_festeja',  S4, 547, 128, 132, 81, { nativo: true }],
  ['k_he_amor',     S4, 710, 130, 125, 80, { nativo: true }],
  ['k_he_nota',     S4, 858, 127, 138, 86, { nativo: true }],
  ['k_he_copa',     S4, 1014, 120, 117, 90, { nativo: true }],
  // karts de Yerly (piano rosa)
  ['k_ella_frente', S4, 130, 244, 79, 83, { nativo: true }],
  ['k_ella_3q',     S4, 241, 243, 86, 83, { nativo: true }],
  ['k_ella_lado',   S4, 348, 244, 95, 82, { nativo: true }],
  ['k_ella_atras3', S4, 469, 244, 89, 80, { nativo: true }],
  ['k_ella_atras',  S4, 581, 243, 82, 80, { nativo: true }],
  ['k_ella_perfil1', S4, 688, 243, 98, 81, { nativo: true }],
  ['k_ella_perfil2', S4, 804, 243, 97, 80, { nativo: true }],
  ['k_ella_perfil3', S4, 920, 245, 99, 78, { nativo: true }],
  ['k_ella_perfil4', S4, 1042, 246, 95, 77, { nativo: true }],
  ['k_ella_derrape', S4, 129, 340, 101, 79, { nativo: true }],
  ['k_ella_humo',   S4, 251, 340, 118, 79, { nativo: true }],
  ['k_ella_turbo',  S4, 386, 334, 145, 87, { nativo: true }],
  ['k_ella_festeja', S4, 546, 336, 135, 84, { nativo: true }],
  ['k_ella_amor',   S4, 709, 339, 130, 83, { nativo: true }],
  ['k_ella_nota',   S4, 861, 339, 132, 83, { nativo: true }],
  ['k_ella_copa',   S4, 1014, 328, 118, 95, { nativo: true }],
  // objetos / premios
  ['k_corazon',     S4, 30, 455, 56, 51, { nativo: true }],
  ['k_corazon_br',  S4, 104, 448, 71, 56, { nativo: true }],
  ['k_escudo_c',    S4, 193, 449, 58, 60, { nativo: true }],
  ['k_nota_r',      S4, 273, 450, 62, 54, { nativo: true }],
  ['k_nota_a',      S4, 354, 449, 60, 55, { nativo: true }],
  ['k_clave',       S4, 434, 443, 41, 75, { nativo: true }],
  ['k_estrella',    S4, 499, 450, 58, 56, { nativo: true }],
  ['k_moneda',      S4, 575, 451, 53, 54, { nativo: true }],
  ['k_turbo',       S4, 640, 455, 64, 49, { nativo: true }],
  ['k_escudo',      S4, 718, 446, 57, 63, { nativo: true }],
  ['k_mic',         S4, 792, 448, 56, 59, { nativo: true }],
  ['k_bomba',       S4, 863, 440, 70, 69, { nativo: true }],
  ['k_metro',       S4, 948, 445, 53, 67, { nativo: true }],
  ['k_disco',       S4, 1017, 450, 60, 59, { nativo: true }],
  ['k_audif',       S4, 1092, 448, 65, 61, { nativo: true }],
  ['k_partitura',   S4, 1168, 449, 75, 62, { nativo: true }],
  ['k_saxo',        S4, 1254, 442, 68, 74, { nativo: true }],
  ['k_piano',       S4, 1335, 457, 102, 47, { nativo: true }],
  // obstáculos de la pista
  ['k_bafles',      S4, 12, 550, 122, 75, { nativo: true, solo: true }],
  ['k_barrera_eq',  S4, 146, 560, 112, 62, { nativo: true, solo: true }],
  ['k_pad',         S4, 283, 595, 53, 29, { nativo: true, solo: true }],
  ['k_tambor',      S4, 370, 556, 84, 69, { nativo: true, solo: true }],
  ['k_focos',       S4, 470, 545, 90, 70, { nativo: true, solo: true }],
  ['k_derrame',     S4, 573, 560, 81, 70, { nativo: true, solo: true }],
  ['k_confeti',     S4, 661, 562, 64, 59, { nativo: true, solo: true }],
  ['k_cono',        S4, 736, 545, 67, 82, { nativo: true, solo: true }],
  ['k_valla',       S4, 812, 559, 113, 64, { nativo: true, solo: true }],
  // monstruos de la pista
  ['k_m_tambor',    S4, 952, 553, 104, 75, { nativo: true, solo: true }],
  ['k_m_fantasma',  S4, 1066, 554, 80, 72, { nativo: true, solo: true }],
  ['k_m_metro',     S4, 1158, 545, 81, 81, { nativo: true, solo: true }],
  ['k_m_bafle',     S4, 1246, 545, 105, 79, { nativo: true, solo: true }],
  ['k_m_vinilo',    S4, 1355, 546, 86, 78, { nativo: true, solo: true }],
  // efectos
  ['k_humo1',       S4, 12, 665, 79, 45, { nativo: true }],
  ['k_humo2',       S4, 99, 669, 43, 36, { nativo: true }],
  ['k_humo3',       S4, 144, 666, 70, 39, { nativo: true }],
  ['k_viento1',     S4, 208, 659, 74, 50, { nativo: true }],
  ['k_viento2',     S4, 276, 663, 58, 46, { nativo: true }],
  ['k_choque',      S4, 342, 655, 63, 54, { nativo: true }],
  ['k_estrellitas', S4, 424, 650, 77, 61, { nativo: true }],
  ['k_corazones',   S4, 516, 655, 71, 51, { nativo: true }],
  ['k_brillos',     S4, 599, 659, 59, 49, { nativo: true }],
  ['k_pentagrama',  S4, 673, 656, 128, 56, { nativo: true }],
  ['k_cometa',      S4, 814, 664, 102, 43, { nativo: true }],
  ['k_llama',       S4, 924, 663, 72, 43, { nativo: true }],
  ['k_notas_vuelo', S4, 1130, 652, 184, 58, { nativo: true }],
  ['k_anillo',      S4, 1337, 650, 81, 64, { nativo: true }],
  // decoración de la ciudad y de la pista
  ['k_farolas',     S4, 500, 745, 95, 106, { nativo: true }],
  ['k_cartel_eq',   S4, 418, 763, 70, 51, { nativo: true, solo: true }],
  ['k_cartel_notas', S4, 601, 761, 77, 78, { nativo: true, solo: true }],
  ['k_banco',       S4, 409, 826, 79, 44, { nativo: true, solo: true }],
  ['k_macetero',    S4, 425, 877, 60, 28, { nativo: true, solo: true }],
  ['k_arbusto',     S4, 499, 857, 94, 48, { nativo: true, solo: true }],
  ['k_muro',        S4, 601, 848, 86, 57, { nativo: true, solo: true }],
  ['k_flechas_der', S4, 10, 838, 99, 21, { nativo: true, solo: true }],
  ['k_flechas_izq', S4, 10, 868, 55, 33, { nativo: true, solo: true }],
  ['k_baranda',     S4, 242, 868, 158, 31, { nativo: true, solo: true }],
  ['k_mundo_ciudad', S4, 708, 774, 246, 62, { nativo: true }],
  // interfaz de la carrera
  ['k_ico_he',      S4, 18, 955, 56, 51, { nativo: true }],
  ['k_ico_ella',    S4, 16, 1012, 69, 58, { nativo: true }],
  ['k_n3',          S4, 972, 958, 34, 45, { nativo: true }],
  ['k_n2',          S4, 1012, 958, 34, 44, { nativo: true }],
  ['k_n1',          S4, 1054, 958, 26, 44, { nativo: true }],
  ['k_bandera',     S4, 1104, 947, 85, 63, { nativo: true }],
  ['k_pos1',        S4, 268, 1017, 50, 41, { nativo: true }],
  ['k_pos2',        S4, 334, 1018, 59, 40, { nativo: true }],
  ['k_pos3',        S4, 411, 1018, 54, 40, { nativo: true }],
  ['k_pos4',        S4, 482, 1024, 45, 33, { nativo: true }],
  ['k_pos5',        S4, 542, 1024, 46, 33, { nativo: true }],
  ['k_pos6',        S4, 603, 1024, 45, 33, { nativo: true }],
  ['k_caja1',       S4, 785, 1021, 50, 44, { nativo: true }],
  ['k_caja2',       S4, 841, 1020, 49, 45, { nativo: true }],
  ['k_caja3',       S4, 899, 1021, 48, 42, { nativo: true }],
  ['k_caja4',       S4, 955, 1021, 43, 41, { nativo: true }],
  ['k_meta_arco',   S4, 1226, 1020, 182, 60, { nativo: true }],
  ['k_meta_pancarta', S4, 1065, 1022, 135, 58, { nativo: true }],
];
// Umbral de transparencia por hoja: la hoja 3 tiene un resplandor semitransparente alrededor de cada dibujo
const ALFA_HOJA = { [S3]: 110, [S4]: 110 };

// ---------- utilidades sobre RGBA crudo ----------
function extraer(sheet, x, y, w, h) {
  const { data, info } = sheet;
  const out = Buffer.alloc(w * h * 4);
  for (let j = 0; j < h; j++) {
    const sy = y + j; if (sy < 0 || sy >= info.height) continue;
    for (let i = 0; i < w; i++) {
      const sx = x + i; if (sx < 0 || sx >= info.width) continue;
      const si = (sy * info.width + sx) * 4, di = (j * w + i) * 4;
      data.copy(out, di, si, si + 4);
    }
  }
  return out;
}

// Elimina el halo casi transparente que dejó la generación de la hoja.
function limpiarAlfa(buf, min = 28) {
  for (let i = 3; i < buf.length; i += 4) if (buf[i] < min) { buf[i] = 0; buf[i - 1] = buf[i - 2] = buf[i - 3] = 0; }
}

// Conserva solo la pieza conectada más grande (borra restos de sprites vecinos).
function soloMayor(buf, w, h) {
  const lab = new Int32Array(w * h).fill(-1);
  const sizes = [];
  for (let s = 0; s < w * h; s++) {
    if (buf[s * 4 + 3] === 0 || lab[s] >= 0) continue;
    const id = sizes.length; let n = 0; const st = [s]; lab[s] = id;
    while (st.length) {
      const p = st.pop(); n++;
      const px = p % w, py = (p / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const qx = px + dx, qy = py + dy;
        if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue;
        const q = qy * w + qx;
        if (lab[q] < 0 && buf[q * 4 + 3] > 0) { lab[q] = id; st.push(q); }
      }
    }
    sizes.push(n);
  }
  if (!sizes.length) return;
  const keep = sizes.indexOf(Math.max(...sizes));
  for (let s = 0; s < w * h; s++) if (lab[s] !== keep) buf[s * 4 + 3] = 0;
}

// Las flechas de la hoja están unidas por una barra gris: se borra el gris neutro
// conectado al borde del recorte (relleno desde fuera), sin tocar el interior de la tecla.
function quitarGrisExterior(buf, w, h) {
  const gris = q => { const r = buf[q * 4], g = buf[q * 4 + 1], b = buf[q * 4 + 2], a = buf[q * 4 + 3];
    if (a === 0) return true;
    const l = (r + g + b) / 3;
    return l > 55 && l < 215 && Math.max(r, g, b) - Math.min(r, g, b) <= 18 && b >= r - 4; }; // gris neutro o azulado
  const vis = new Uint8Array(w * h), st = [];
  for (let x = 0; x < w; x++) st.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) st.push(y * w, y * w + w - 1);
  while (st.length) {
    const q = st.pop(); if (vis[q] || !gris(q)) continue;
    vis[q] = 1; buf[q * 4 + 3] = 0;
    const x = q % w, y = (q / w) | 0;
    if (x > 0) st.push(q - 1); if (x < w - 1) st.push(q + 1); if (y > 0) st.push(q - w); if (y < h - 1) st.push(q + w);
  }
}

// El ícono de la casa está dibujado encima de un bloque de tierra: separarlo por color.
function claveCasa(buf) {
  for (let i = 0; i < buf.length; i += 4) {
    const r = buf[i], g = buf[i + 1], b = buf[i + 2];
    const amarillo = r > 170 && g > 110 && b < 120 && (r - g) < 95;
    const oscuro = r + g + b < 170;
    if (!amarillo && !oscuro) buf[i + 3] = 0;
  }
}

function recortarVacio(buf, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (buf[(y * w + x) * 4 + 3] > 0) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) return { buf, w, h };
  const nw = x1 - x0 + 1, nh = y1 - y0 + 1, out = Buffer.alloc(nw * nh * 4);
  for (let y = 0; y < nh; y++) buf.copy(out, y * nw * 4, ((y + y0) * w + x0) * 4, ((y + y0) * w + x0 + nw) * 4);
  return { buf: out, w: nw, h: nh };
}

// Ancla horizontal: centro de la cabeza (filas superiores) para que los ciclos de
// caminata/carrera no "salten" de un fotograma a otro aunque las piernas cambien.
function anclaCabeza(buf, w, h) {
  const lim = Math.max(4, Math.round(h * 0.3));
  let sx = 0, n = 0;
  for (let y = 0; y < lim; y++) for (let x = 0; x < w; x++) if (buf[(y * w + x) * 4 + 3] > 128) { sx += x; n++; }
  return n ? (sx / n + 0.5) / w : 0.5;
}

/* =====================================================================
   MODO CARRERA — pilotos con la cara de los personajes de la historia
   Los karts de la hoja 4 traen otros rostros (John rapado y con perilla). Aquí se les
   pone la cabeza pixel-art del atlas principal (sprites/atlas.png), se limpia el halo de
   los bordes, se reduce la paleta y todo se guarda ampliado ×ESC_KART con píxeles nítidos.
===================================================================== */
const ESC_KART = 3;  // pilotos e insignias (llevan las cabezas del atlas principal)
const ESC_RESTO = 2; // objetos, obstáculos, monstruos y HUD
const COL_CONTORNO = [26, 14, 32];
// esc: tamaño de la cabeza del atlas respecto a su original · ancla: centro de la piel en esa cabeza
// arriba: píxeles de pelo sobre la frente en el kart · pelo: zona de la nuca en las vistas de espaldas
const PILOTO = {
  he: {
    pre: 'cara_el_', esc: 0.42, ancla: [55, 47], arriba: 8, borrar: true,
    cara: { frente: 'normal', '3q': 'normal', lado: 'normal', perfil1: 'normal', perfil2: 'normal', perfil3: 'normal', perfil4: 'normal',
      derrape: 'decidido', humo: 'normal', turbo: 'decidido', festeja: 'alegre', amor: 'enamorado', nota: 'sonrie', copa: 'alegre' },
    pelo: { atras: [20, 0, 64, 34], atras3: [24, 0, 74, 36] }, ganancia: [4, 1.2],
  },
  ella: {
    pre: 'cara_ella_', esc: 0.45, ancla: [65, 49], arriba: 8, borrar: false,
    cara: { frente: 'normal', '3q': 'normal', lado: 'normal', perfil1: 'normal', perfil2: 'normal', perfil3: 'normal', perfil4: 'normal',
      derrape: 'normal', humo: 'normal', turbo: 'guino', festeja: 'feliz', amor: 'enamorada', nota: 'feliz', copa: 'feliz' },
    pelo: { atras: [10, 0, 72, 47], atras3: [20, 0, 82, 50] }, ganancia: [0, 1],
  },
};
// Escala de marrones del pelo en el atlas principal (de oscuro a claro)
const PELO_RAMPA = [[40, 24, 24], [56, 40, 24], [72, 40, 40], [88, 56, 40], [108, 74, 48], [132, 92, 56]];

const lumDe = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
function hsvDe(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0;
  if (d) { if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return [h, mx ? d / mx : 0, mx / 255];
}
function esPiel(r, g, b) { const [h, s, v] = hsvDe(r, g, b); return h >= 10 && h <= 42 && s >= 0.22 && s <= 0.8 && v >= 0.6 && r > g && g > b; }
const VECINOS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function esBorde(buf, w, h, x, y) {
  for (const [dx, dy] of VECINOS4) { const qx = x + dx, qy = y + dy; if (qx < 0 || qy < 0 || qx >= w || qy >= h || buf[(qy * w + qx) * 4 + 3] < 20) return true; }
  return false;
}

// Rostro = grupo de piezas de piel cercanas a la pieza más grande de la mitad superior (las manos quedan fuera)
function cajaCara(buf, w, h) {
  const piel = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (buf[i + 3] > 128 && esPiel(buf[i], buf[i + 1], buf[i + 2])) piel[y * w + x] = 1; }
  const lab = new Int32Array(w * h).fill(-1), comps = [];
  for (let s = 0; s < w * h; s++) {
    if (!piel[s] || lab[s] >= 0) continue;
    const id = comps.length, st = [s]; lab[s] = id; let n = 0, sx = 0, sy = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
    while (st.length) {
      const p = st.pop(), px = p % w, py = (p / w) | 0; n++; sx += px; sy += py;
      if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const qx = px + dx, qy = py + dy; if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue;
        const q = qy * w + qx; if (piel[q] && lab[q] < 0) { lab[q] = id; st.push(q); }
      }
    }
    comps.push({ n, cx: sx / n, cy: sy / n, x0, y0, x1, y1 });
  }
  const grandes = comps.filter(c => c.n >= 12 && c.cy < h * 0.5);
  if (!grandes.length) return null;
  const semilla = grandes.reduce((a, b) => (b.n > a.n ? b : a));
  const grupo = comps.filter(c => c.n >= 4 && Math.hypot(c.cx - semilla.cx, c.cy - semilla.cy) < 20 && c.cy < semilla.cy + 16);
  return { x0: Math.min(...grupo.map(c => c.x0)), y0: Math.min(...grupo.map(c => c.y0)), x1: Math.max(...grupo.map(c => c.x1)), y1: Math.max(...grupo.map(c => c.y1)), piel };
}

// El borde de cada dibujo trae un halo gris-lila semitransparente: se pela y se repone un contorno oscuro
function quitarHalo(buf, w, h) {
  for (let pasada = 0; pasada < 2; pasada++) {
    const borrar = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4; if (buf[i + 3] < 20 || !esBorde(buf, w, h, x, y)) continue;
      const L = lumDe(buf[i], buf[i + 1], buf[i + 2]), mx = Math.max(buf[i], buf[i + 1], buf[i + 2]), mn = Math.min(buf[i], buf[i + 1], buf[i + 2]);
      if (L > 55 && L < 170 && (mx ? (mx - mn) / mx : 0) < 0.32) borrar.push(i);
    }
    for (const i of borrar) buf[i + 3] = 0;
  }
}
function contornoOscuro(buf, w, h) {
  const agregar = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; if (buf[i + 3] >= 20) continue;
    for (const [dx, dy] of VECINOS4) {
      const qx = x + dx, qy = y + dy; if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue;
      const j = (qy * w + qx) * 4; if (buf[j + 3] >= 20 && lumDe(buf[j], buf[j + 1], buf[j + 2]) > 70) { agregar.push(i); break; }
    }
  }
  for (const i of agregar) { buf[i] = COL_CONTORNO[0]; buf[i + 1] = COL_CONTORNO[1]; buf[i + 2] = COL_CONTORNO[2]; buf[i + 3] = 255; }
}
async function cuantizar(buf, w, h, colores) {
  const png = await sharp(buf, { raw: { width: w, height: h, channels: 4 } }).png({ palette: true, colours: colores, dither: 0 }).toBuffer();
  return sharp(png).ensureAlpha().raw().toBuffer();
}
function ampliarNN(buf, w, h, k) {
  const W = w * k, H = h * k, out = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) buf.copy(out, (y * W + x) * 4, (((y / k) | 0) * w + ((x / k) | 0)) * 4, (((y / k) | 0) * w + ((x / k) | 0)) * 4 + 4);
  return { buf: out, w: W, h: H };
}
function redimensionarNN(buf, w, h, nw, nh) {
  const out = Buffer.alloc(nw * nh * 4);
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const sx = Math.min(w - 1, Math.floor((x + 0.5) * w / nw)), sy = Math.min(h - 1, Math.floor((y + 0.5) * h / nh)); buf.copy(out, (y * nw + x) * 4, (sy * w + sx) * 4, (sy * w + sx) * 4 + 4); }
  return { buf: out, w: nw, h: nh };
}
// Pega "src" sobre "dst" (alfa sobre alfa) con la esquina superior izquierda en (ox, oy)
function pegar(dst, dw, dh, src, sw, sh, ox, oy) {
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const dx = ox + x, dy = oy + y; if (dx < 0 || dy < 0 || dx >= dw || dy >= dh) continue;
    const si = (y * sw + x) * 4, di = (dy * dw + dx) * 4, sa = src[si + 3] / 255; if (!sa) continue;
    const da = dst[di + 3] / 255, oa = sa + da * (1 - sa);
    for (let c = 0; c < 3; c++) dst[di + c] = Math.round((src[si + c] * sa + dst[di + c] * da * (1 - sa)) / oa);
    dst[di + 3] = Math.round(oa * 255);
  }
}
function recortarAtlas(ATL, nombre) {
  const f = ATL.frames[nombre]; if (!f) throw new Error('El atlas principal no tiene ' + nombre);
  const out = Buffer.alloc(f.w * f.h * 4);
  for (let y = 0; y < f.h; y++) ATL.data.copy(out, y * f.w * 4, ((f.y + y) * ATL.info.width + f.x) * 4, ((f.y + y) * ATL.info.width + f.x + f.w) * 4);
  return { buf: out, w: f.w, h: f.h };
}
// Borra la cabeza vieja (piel y pelo oscuro conectados al rostro) para que no asome detrás de la nueva
function borrarCabezaVieja(buf, w, h, cara, soloPiel) {
  const x0 = Math.max(0, cara.x0 - 10), x1 = Math.min(w - 1, cara.x1 + 10), y0 = Math.max(0, cara.y0 - 10), y1 = Math.min(h - 1, cara.y1 + 3, cara.y0 + 27); // el mentón queda ~27 px bajo la frente: más abajo está el torso
  const vis = new Uint8Array(w * h), st = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (cara.piel[y * w + x]) { vis[y * w + x] = 1; st.push(y * w + x); }
  const cabeza = i => { const r = buf[i], g = buf[i + 1], b = buf[i + 2]; if (buf[i + 3] < 20) return false; if (esPiel(r, g, b)) return true; const [, s] = hsvDe(r, g, b); return !soloPiel && lumDe(r, g, b) < 95 && s < 0.6; };
  while (st.length) {
    const p = st.pop(), px = p % w, py = (p / w) | 0;
    for (const [dx, dy] of VECINOS4) {
      const qx = px + dx, qy = py + dy; if (qx < x0 || qx > x1 || qy < y0 || qy > y1) continue;
      const q = qy * w + qx; if (!vis[q] && cabeza(q * 4)) { vis[q] = 1; st.push(q); }
    }
  }
  for (let p = 0; p < w * h; p++) if (vis[p]) buf[p * 4 + 3] = 0;
  // motas sueltas que quedaron junto a la cabeza (restos del contorno viejo): piezas diminutas y poco saturadas
  const lab = new Uint8Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (lab[s] || buf[s * 4 + 3] < 20) continue;
    const pieza = [s]; lab[s] = 1; let sat = 0;
    for (let k = 0; k < pieza.length && pieza.length < 60; k++) {
      const p = pieza[k], px = p % w, py = (p / w) | 0, i = p * 4; sat += hsvDe(buf[i], buf[i + 1], buf[i + 2])[1];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const qx = px + dx, qy = py + dy; if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue; const q = qy * w + qx; if (!lab[q] && buf[q * 4 + 3] >= 20) { lab[q] = 1; pieza.push(q); } }
    }
    if (pieza.length >= 40) continue; // pieza grande (el kart): se conserva
    const mx = pieza.reduce((a, p) => a + (p % w), 0) / pieza.length, my = pieza.reduce((a, p) => a + ((p / w) | 0), 0) / pieza.length;
    if (mx >= x0 && mx <= x1 && my >= y0 && my <= y1 && sat / pieza.length < 0.6) for (const p of pieza) buf[p * 4 + 3] = 0;
  }
}
// Vista de espaldas: el pelo toma la paleta del atlas principal (marrón cálido en vez de negro azulado)
function repintarPelo(buf, w, h, caja, cfg, esJohn) {
  const [x0, y0, x1, y1] = caja, [suma, mult] = cfg.ganancia;
  for (let y = y0; y <= Math.min(h - 1, y1); y++) for (let x = x0; x <= Math.min(w - 1, x1); x++) {
    const i = (y * w + x) * 4; if (buf[i + 3] < 20) continue;
    const r = buf[i], g = buf[i + 1], b = buf[i + 2], L = lumDe(r, g, b), [, s] = hsvDe(r, g, b);
    if (s > 0.55 || L < 16 || L > 120) continue; // dorado, rosa, contorno negro y brillos se dejan
    if (!esJohn && r - b < 10) continue; // en Yerly solo el pelo (marrón), no la ropa negra
    let L2 = suma + L * mult;
    if (esJohn && ((x * 7 + y * 13) % 11 === 0) && y < y0 + (y1 - y0) * 0.5) L2 += 18; // mechones claros arriba
    const k = L2 < 30 ? 0 : L2 < 44 ? 1 : L2 < 58 ? 2 : L2 < 72 ? 3 : L2 < 92 ? 4 : 5;
    buf[i] = PELO_RAMPA[k][0]; buf[i + 1] = PELO_RAMPA[k][1]; buf[i + 2] = PELO_RAMPA[k][2];
  }
}

async function pilotoKart(nombre, t, ATL) {
  const [, pj, vista] = nombre.match(/^k_(he|ella)_(.+)$/), cfg = PILOTO[pj];
  let { w, h } = t, buf = Buffer.from(t.buf);
  quitarHalo(buf, w, h); contornoOscuro(buf, w, h);
  buf = await cuantizar(buf, w, h, 48);
  let cara = null;
  if (/^atras/.test(vista)) repintarPelo(buf, w, h, cfg.pelo[vista], cfg, pj === 'he');
  else {
    cara = cajaCara(buf, w, h); if (!cara) throw new Error('No se encontró el rostro en ' + nombre);
    if (cfg.borrar) borrarCabezaVieja(buf, w, h, cara, /^(festeja|copa)$/.test(vista)); // con el brazo en alto, solo se borra la piel (el pelo oscuro queda pegado al brazo)
  }
  const base = ampliarNN(buf, w, h, ESC_KART);
  if (!cara) return base;
  const cab = recortarAtlas(ATL, cfg.pre + (cfg.cara[vista] || 'normal')), s = cfg.esc * ESC_KART;
  const nueva = redimensionarNN(cab.buf, cab.w, cab.h, Math.round(cab.w * s), Math.round(cab.h * s));
  const left = Math.round((cara.x0 + cara.x1 + 1) / 2 * ESC_KART - cfg.ancla[0] * s), top = Math.max(0, Math.round((cara.y0 - cfg.arriba) * ESC_KART));
  const ox = Math.max(0, -left), W = Math.max(base.w + ox, left + ox + nueva.w), H = Math.max(base.h, top + nueva.h);
  const lienzo = Buffer.alloc(W * H * 4);
  pegar(lienzo, W, H, base.buf, base.w, base.h, ox, 0);
  pegar(lienzo, W, H, nueva.buf, nueva.w, nueva.h, left + ox, top);
  return { buf: lienzo, w: W, h: H };
}

// Insignia de la carrera (minimapa y tabla de resultados): la cara del personaje sobre un cuadro morado
function iconoPiloto(nombre, ATL) {
  const cab = recortarAtlas(ATL, nombre === 'k_ico_he' ? 'cara_el_icono' : 'cara_ella_icono');
  const N = 144, R = 28, buf = Buffer.alloc(N * N * 4);
  const dentro = (x, y, m) => { const cx = Math.min(Math.max(x, R), N - 1 - R), cy = Math.min(Math.max(y, R), N - 1 - R); return x >= m && y >= m && x < N - m && y < N - m && Math.hypot(x - cx, y - cy) <= R - m * 0.6; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (!dentro(x, y, 0)) continue;
    const i = (y * N + x) * 4, borde = !dentro(x, y, 6), k = y / N;
    const c = borde ? [226, 200, 255] : [Math.round(124 - 40 * k), Math.round(76 - 30 * k), Math.round(200 - 50 * k)];
    buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; buf[i + 3] = 255;
  }
  const esc = Math.min(116 / cab.w, 116 / cab.h), nw = Math.round(cab.w * esc), nh = Math.round(cab.h * esc);
  const c2 = redimensionarNN(cab.buf, cab.w, cab.h, nw, nh);
  pegar(buf, N, N, c2.buf, nw, nh, Math.round((N - nw) / 2), N - 8 - nh);
  return { buf, w: N, h: N };
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const cargar = async f => sharp(path.join(__dirname, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const carrera = process.argv[2] === 'carrera';
  const cortes = carrera ? CUTS_CARRERA : CUTS;
  const sheets = {};
  for (const f of new Set(cortes.map(c => c[1]))) sheets[f] = await cargar(f);

  // las cabezas de los pilotos salen del atlas principal ya generado
  const ATL = carrera ? await (async () => {
    const { data, info } = await sharp(path.join(OUT, 'atlas.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data, info, frames: JSON.parse(fs.readFileSync(path.join(OUT, 'atlas.json'), 'utf8')).frames };
  })() : null;

  const regiones = {};
  for (const [name, file, x, y, w, h, op = {}] of cortes) {
    let buf = extraer(sheets[file], x, y, w, h);
    if (op.clave === 'casa') claveCasa(buf);
    limpiarAlfa(buf, op.alfaMin || ALFA_HOJA[file]);
    if (op.grisFuera) quitarGrisExterior(buf, w, h);
    if (op.solo || op.clave) soloMayor(buf, w, h);
    let t = recortarVacio(buf, w, h);
    if (carrera) { // todo el atlas de carrera se guarda ampliado con píxeles nítidos; pilotos e insignias llevan la cara del atlas principal
      if (/^k_(he|ella)_(?!ico)/.test(name)) t = await pilotoKart(name, t, ATL);
      else if (name === 'k_ico_he' || name === 'k_ico_ella') t = iconoPiloto(name, ATL);
      else t = ampliarNN(t.buf, t.w, t.h, ESC_RESTO);
    }
    const esPersonaje = !!op.g;
    const ax = (esPersonaje && op.anc !== 'c') ? anclaCabeza(t.buf, t.w, t.h) : 0.5;
    // tamaño lógico en el juego
    let gh;
    if (op.g) gh = t.h * K[op.g];
    else if (op.gh) gh = op.gh;
    else if (op.k) gh = t.h * op.k;
    else gh = t.h / (ATLAS_X * (carrera ? (/^k_(he|ella)_|^k_ico_/.test(name) ? ESC_KART : ESC_RESTO) : 1));
    const gw = gh * t.w / t.h;
    // tamaño guardado en el atlas: 2x el tamaño de juego (sin ampliar nunca el original)
    let aw = t.w, ah = t.h;
    if (!op.nativo) {
      const f = Math.min(1, (gh * ATLAS_X) / t.h);
      aw = Math.max(1, Math.round(t.w * f)); ah = Math.max(1, Math.round(t.h * f));
    }
    let png = await sharp(t.buf, { raw: { width: t.w, height: t.h, channels: 4 } }).png().toBuffer();
    if (aw !== t.w || ah !== t.h) png = await sharp(png).resize(aw, ah, { kernel: 'lanczos3' }).png().toBuffer();
    regiones[name] = { buf: png, w: aw, h: ah, gw: +gw.toFixed(1), gh: +gh.toFixed(1), ax: +ax.toFixed(3) };
  }

  const base = carrera ? 'atlas_carrera' : 'atlas', pref = carrera ? 'ATLAS2' : 'ATLAS';
  // Empaquetado por estantes (más alto primero)
  const names = Object.keys(regiones).sort((a, b) => regiones[b].h - regiones[a].h);
  const PAD = 2, MAXW = 1600;
  let cx = PAD, cy = PAD, shelfH = 0, totalW = 0;
  const frames = {}, placed = [];
  for (const n of names) {
    const r = regiones[n];
    if (cx + r.w + PAD > MAXW) { cx = PAD; cy += shelfH + PAD; shelfH = 0; }
    frames[n] = { x: cx, y: cy, w: r.w, h: r.h, gw: r.gw, gh: r.gh, ax: r.ax };
    placed.push({ input: r.buf, left: cx, top: cy });
    cx += r.w + PAD; shelfH = Math.max(shelfH, r.h); totalW = Math.max(totalW, cx);
  }
  const totalH = cy + shelfH + PAD;
  await sharp({ create: { width: totalW, height: totalH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(placed).png().toBuffer()
    // paleta de 256 colores: ~5 veces más liviano y visualmente igual para pixel art
    .then(b => sharp(b).png({ palette: true, colors: 256, quality: 100, dither: carrera ? 0 : 0.6, effort: 10 }).toFile(path.join(OUT, base + '.png')));

  const b64 = 'data:image/png;base64,' + fs.readFileSync(path.join(OUT, base + '.png')).toString('base64');
  fs.writeFileSync(path.join(OUT, base + '_data.js'),
    'window.' + pref + '_B64 = "' + b64 + '";\nwindow.' + pref + '_FRAMES = ' + JSON.stringify(frames) + ';\n');
  fs.writeFileSync(path.join(OUT, base + '.json'), JSON.stringify({ width: totalW, height: totalH, frames }, null, 1));
  console.log('OK', totalW + 'x' + totalH, '|', names.length, 'sprites |',
    (fs.statSync(path.join(OUT, base + '_data.js')).size / 1048576).toFixed(2), 'MB embebido');
}
main().catch(e => { console.error(e); process.exit(1); });
