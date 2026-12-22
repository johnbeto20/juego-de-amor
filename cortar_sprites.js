// Recorte de sprites para "Juntos es mejor".
// Lee las tres hojas originales (con transparencia), recorta cada sprite con su
// nombre correcto, limpia restos de sprites vecinos, normaliza la escala de los
// personajes y genera:
//   sprites/atlas.png       atlas empaquetado
//   sprites/atlas.json      coordenadas
//   sprites/atlas_data.js   atlas embebido en base64 (funciona con doble clic / file://)
//
// Uso: node cortar_sprites.js
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, 'sprites');
const S1 = 'Musical Couple Pixel Art Sprite Sheet-1.png';
const S2 = 'Chibi Music Adventure Sprite Sheet-2.png';
const S3 = 'sprites/Musical Pixel Art Sprite Atlas.png'; // monstruos, obstáculos y bloques nuevos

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
// Umbral de transparencia por hoja: la hoja 3 tiene un resplandor semitransparente alrededor de cada dibujo
const ALFA_HOJA = { [S3]: 110 };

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

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const cargar = async f => sharp(path.join(__dirname, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const sheets = { [S1]: await cargar(S1), [S2]: await cargar(S2), [S3]: await cargar(S3) };

  const regiones = {};
  for (const [name, file, x, y, w, h, op = {}] of CUTS) {
    let buf = extraer(sheets[file], x, y, w, h);
    if (op.clave === 'casa') claveCasa(buf);
    limpiarAlfa(buf, op.alfaMin || ALFA_HOJA[file]);
    if (op.grisFuera) quitarGrisExterior(buf, w, h);
    if (op.solo || op.clave) soloMayor(buf, w, h);
    const t = recortarVacio(buf, w, h);
    const esPersonaje = !!op.g;
    const ax = (esPersonaje && op.anc !== 'c') ? anclaCabeza(t.buf, t.w, t.h) : 0.5;
    // tamaño lógico en el juego
    let gh;
    if (op.g) gh = t.h * K[op.g];
    else if (op.gh) gh = op.gh;
    else if (op.k) gh = t.h * op.k;
    else gh = t.h / ATLAS_X;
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
    .then(b => sharp(b).png({ palette: true, colors: 256, quality: 100, dither: 0.6, effort: 10 }).toFile(path.join(OUT, 'atlas.png')));

  const b64 = 'data:image/png;base64,' + fs.readFileSync(path.join(OUT, 'atlas.png')).toString('base64');
  fs.writeFileSync(path.join(OUT, 'atlas_data.js'),
    'window.ATLAS_B64 = "' + b64 + '";\nwindow.ATLAS_FRAMES = ' + JSON.stringify(frames) + ';\n');
  fs.writeFileSync(path.join(OUT, 'atlas.json'), JSON.stringify({ width: totalW, height: totalH, frames }, null, 1));
  console.log('OK', totalW + 'x' + totalH, '|', names.length, 'sprites |',
    (fs.statSync(path.join(OUT, 'atlas_data.js')).size / 1048576).toFixed(2), 'MB embebido');
}
main().catch(e => { console.error(e); process.exit(1); });
