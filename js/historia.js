'use strict';
/* =====================================================================
   HISTORIA — "Juntos es mejor"
   Aquí vive todo el texto del juego. Puedes editarlo sin tocar el código.

   Formato de cada línea:  [quién, emoción, texto, condición?]
     quién:     'he' | 'ella' | 'narr' (narrador)
     emoción:   normal | feliz | sonrie | picaro | amor | timido | decidido | enojo | triste | cool
     texto:     admite {el}, {ella}, {perro}, {n} (coleccionables obtenidos) y {N} (total)
     condición: 'todos' | 'algunos' | 'ninguno' (según los coleccionables) | 'recuerdo' | 'sinRecuerdo'
===================================================================== */

// ✏️ Cambia aquí los nombres de la pareja y de su perrito
const NOMBRES = { he: 'John', ella: 'Yerly' };
const PERRO = 'Compás';

// Emoción → sprite de cara de cada personaje
const CARAS = {
  he: {
    normal: 'cara_el_normal', feliz: 'cara_el_alegre', sonrie: 'cara_el_sonrie', picaro: 'cara_el_picaro',
    amor: 'cara_el_enamorado', timido: 'cara_el_sonrie', decidido: 'cara_el_decidido', enojo: 'cara_el_decidido',
    triste: 'cara_el_llora', cool: 'cara_el_gafas',
  },
  ella: {
    normal: 'cara_ella_normal', feliz: 'cara_ella_feliz', sonrie: 'cara_ella_feliz', picaro: 'cara_ella_guino',
    amor: 'cara_ella_enamorada', timido: 'cara_ella_sonrojada', decidido: 'cara_ella_normal', enojo: 'cara_ella_enojada',
    triste: 'cara_ella_normal', cool: 'cara_ella_guino',
  },
};

// Descripción de cada personaje en la pantalla de selección
const PERFILES = {
  he: {
    poder: 'Saxofón',
    detalle: 'Su onda dorada empuja cajas, armoniza notas, apaga trampas, activa tubos de viento y lo impulsa en el aire.',
    estilo: 'Paso firme y con rebote. Corre más rápido y se barre bajo obstáculos (↓ mientras corre).',
  },
  ella: {
    poder: 'Piano y voz',
    detalle: 'Crea una escalera de teclas que suenan al pisarlas, y su canto armoniza las notas a su alrededor.',
    estilo: 'Camina con vaivén y arranca suave. Salta más alto y planea manteniendo el salto.',
  },
};

// ---------- PRÓLOGO (narración con ilustraciones) ----------
const PROLOGO = [
  { imgs: ['he_grande'], txt: '{el} toca el saxofón en las esquinas de la ciudad. Dice que cada canción es una carta que aún no sabe a quién enviar.' },
  { imgs: ['ella_grande'], txt: '{ella} canta y toca el piano en la cafetería Bohemios. Su voz hace que hasta la lluvia baje el volumen.' },
  { imgs: ['he_saxo', 'ella_micro', 'perro'], txt: 'Una tarde, el saxo de {el} y la voz de {ella} se encontraron en la misma melodía. Desde entonces, {perro} —su perrito— no se separa de ellos.' },
  { imgs: ['nota_negra', 'nota_doble', 'nota_negra'], oscuro: true, txt: 'Pero en la ciudad viven las Notas Desafinadas: el ruido, las prisas y los malentendidos que separan a las personas.' },
  { imgs: ['cangrejo1', 'director1', 'tuba1'], oscuro: true, txt: 'Y las dirige el Director Desafinado, que sueña con una ciudad donde nadie vuelva a cantar a dúo.' },
  { imgs: ['corazon'], txt: 'Esta es la historia de cinco reencuentros… y de por qué, juntos, todo suena mejor.' },
];

// ---------- CAPÍTULOS ----------
// intro: chat por celular antes del nivel (quien juega es "he" o "ella")
// reencuentro: diálogo al llegar a la meta
const GUION = [
  { // ===================== CAPÍTULO 1 =====================
    titulo: 'Capítulo 1', subtitulo: 'El Parque al Atardecer', lema: 'Primera cita', hora: '18:42',
    colec: { nombre: 'flores', sprites: ['margarita', 'flor_fuego', 'margarita', 'flor_fuego', 'margarita'] },
    recuerdo: { icono: 'camara', hallazgo: '📷 ¡Encontraste un recuerdo: la cámara de la primera cita!' },
    intro: {
      he: [
        ['ella', 'feliz', '¿Sigue en pie lo del parque? Te espero en el kiosco al atardecer 🌅'],
        ['he', 'feliz', '¡Claro! Ya salgo con {perro}. Creo que él también quiere verte.'],
        ['ella', 'picaro', 'Entonces no tardes. El atardecer no espera a nadie 😉'],
        ['he', 'decidido', 'Llevo el saxo… y voy a recoger unas flores en el camino 🌼'],
      ],
      ella: [
        ['he', 'sonrie', '¿Sigue en pie lo del parque? Te espero en el kiosco con mi saxo 🎷'],
        ['ella', 'feliz', '¡Voy en camino con {perro}! Va jalando la correa, no puede esperar.'],
        ['he', 'picaro', 'Entonces no tarden. El atardecer no espera a nadie 😉'],
        ['ella', 'timido', 'Guárdame el mejor lugar para verlo 💕 Y quizá te lleve flores 🌼'],
      ],
    },
    reencuentro: {
      he: [
        ['ella', 'amor', '¡Llegaste! Y justo cuando el cielo se pone rosado.'],
        ['he', 'timido', '¡Te traje las {N} flores! Un ramo completo… y una canción.', 'todos'],
        ['he', 'timido', 'Te traje {n} flores para un ramo… y una canción.', 'algunos'],
        ['he', 'timido', 'No encontré flores… pero te traje una canción.', 'ninguno'],
        ['ella', 'timido', 'Nadie me había regalado una canción antes.'],
        ['he', 'amor', 'Entonces esta será la primera de muchas.'],
      ],
      ella: [
        ['he', 'amor', '¡Llegaste! El atardecer se ve mejor contigo aquí.'],
        ['ella', 'feliz', '¡Recogí las {N} flores del camino! Son para ti 🌼', 'todos'],
        ['ella', 'feliz', 'Recogí {n} flores en el camino. Son para ti 🌼', 'algunos'],
        ['ella', 'picaro', 'Quería traerte flores, pero {perro} me hizo correr todo el camino 😅', 'ninguno'],
        ['he', 'timido', 'Entonces déjame tocarte algo. Es la primera cita más bonita de mi vida.'],
        ['ella', 'amor', 'Toca, que yo te acompaño cantando.'],
      ],
    },
    despues: [
      ['narr', '', 'Caminaron hasta que se encendieron los faroles. Fue la primera de muchas tardes juntos.'],
      ['narr', '', '📷 Recuerdo guardado: «Nuestra primera foto».', 'recuerdo'],
    ],
  },
  { // ===================== CAPÍTULO 2 =====================
    titulo: 'Capítulo 2', subtitulo: 'La Cafetería Bohemios', lema: 'Tarde de lluvia', hora: '17:15',
    colec: { nombre: 'notas de la canción', sprites: ['nota_rosa', 'nota_morada', 'nota_dorada', 'nota_azul', 'nota_violeta'] },
    recuerdo: { icono: 'vinilo', hallazgo: '💿 ¡Encontraste un recuerdo: el vinilo de su primera canción!' },
    intro: {
      he: [
        ['ella', 'enojo', '¡Desastre! Las Notas Desafinadas se colaron al Bohemios y regaron nuestra partitura 😣'],
        ['he', 'decidido', '¿Las cinco notas de nuestra canción? Voy por ellas.'],
        ['ella', 'normal', 'Llueve fuerte ☔ y el show empieza en una hora. Te espero en el escenario.'],
        ['he', 'picaro', 'Ve calentando la voz. Yo llevo el saxo… y me tomo un café ☕'],
      ],
      ella: [
        ['he', 'triste', 'Malas noticias: las Notas Desafinadas se colaron al Bohemios y regaron nuestra partitura 😢'],
        ['ella', 'enojo', '¿Nuestra canción? Ni lo pienses. Yo recupero las cinco notas.'],
        ['he', 'sonrie', 'Llueve fuerte ☔ y el show empieza en una hora. Te espero en el escenario.'],
        ['ella', 'picaro', 'Afina ese saxo. Hoy cantamos juntos 🎤'],
      ],
    },
    reencuentro: {
      he: [
        ['ella', 'feliz', '¡Lo lograste! Estás empapado… ¿trajiste las notas?'],
        ['he', 'feliz', '¡Las cinco! Nuestra canción está completa.', 'todos'],
        ['he', 'sonrie', 'Traje {n} de {N}… el resto lo improvisamos, ¿te parece?', 'algunos'],
        ['he', 'triste', 'No pude recuperar ninguna… pero me la sé de memoria.', 'ninguno'],
        ['ella', 'amor', 'Contigo al lado, hasta improvisar suena bonito.'],
        ['ella', 'picaro', 'A la cuenta de tres. Uno, dos… ¡tres!'],
      ],
      ella: [
        ['he', 'amor', '¡Llegaste! Con el cabello lleno de lluvia… te ves preciosa.'],
        ['ella', 'feliz', '¡Traje las cinco notas! Nuestra canción está completa.', 'todos'],
        ['ella', 'sonrie', 'Recuperé {n} de {N}. El resto, ¿lo improvisamos?', 'algunos'],
        ['ella', 'picaro', 'No encontré las notas… pero me la sé de memoria.', 'ninguno'],
        ['he', 'sonrie', 'Contigo al lado, hasta improvisar suena bonito.'],
        ['he', 'picaro', 'A la cuenta de tres. Uno, dos… ¡tres!'],
      ],
    },
    despues: [
      ['narr', '', 'El Bohemios aplaudió de pie. Afuera seguía lloviendo, pero nadie quería irse.'],
      ['narr', '', '💿 Recuerdo guardado: «Nuestra primera canción».', 'recuerdo'],
    ],
  },
  { // ===================== CAPÍTULO 3 =====================
    titulo: 'Capítulo 3', subtitulo: 'El Festival de la Ciudad', lema: 'Nuestro primer gran escenario', hora: '16:30',
    colec: { nombre: 'claves de sol', sprites: ['clave1', 'clave2', 'clave3', 'clave4', 'clave1'] },
    recuerdo: { icono: 'claqueta', hallazgo: '🎬 ¡Encontraste un recuerdo: la claqueta del video del festival!' },
    intro: {
      he: [
        ['ella', 'feliz', '¡Nos eligieron para cerrar el Festival de la Ciudad! 🎉 Después de lo del Bohemios, nos quieren a los dos.'],
        ['he', 'feliz', '¡No lo puedo creer! Nuestro primer gran escenario 🎷'],
        ['ella', 'enojo', 'Pero las Notas Desafinadas trajeron refuerzos: cangrejos, tubas, metrónomos… ¡y escondieron las cinco claves de sol del escenario!'],
        ['he', 'decidido', 'Sin claves no hay concierto. Voy por ellas; tú ve preparando la tarima.'],
        ['ella', 'picaro', 'Te espero en la tarima principal. No me dejes cantando sola 😉'],
      ],
      ella: [
        ['he', 'feliz', '¡Nos eligieron para cerrar el Festival de la Ciudad! 🎉 Después de lo del Bohemios, nos quieren a los dos.'],
        ['ella', 'feliz', '¡Nuestro primer gran escenario! Ya estoy temblando de la emoción 🎤'],
        ['he', 'triste', 'Pero las Notas Desafinadas trajeron refuerzos: cangrejos, tubas, metrónomos… ¡y escondieron las cinco claves de sol!'],
        ['ella', 'decidido', 'Sin claves no hay concierto. Yo las encuentro; tú afina ese saxo.'],
        ['he', 'picaro', 'Te espero en la tarima principal. No me dejes tocando solo 😉'],
      ],
    },
    reencuentro: {
      he: [
        ['ella', 'amor', '¡Llegaste! Escucha… la gente está coreando nuestros nombres.'],
        ['he', 'feliz', '¡Traje las {N} claves de sol! El escenario está afinado.', 'todos'],
        ['he', 'sonrie', 'Traje {n} claves… las demás las ponemos con el corazón.', 'algunos'],
        ['he', 'timido', 'No encontré las claves… ¿cantamos a capela?', 'ninguno'],
        ['ella', 'picaro', 'Contigo, hasta a capela suena a festival.'],
        ['he', 'amor', 'Entonces que empiece el show. ¡Y después bailamos!'],
      ],
      ella: [
        ['he', 'amor', '¡Llegaste! Escucha… la gente está coreando nuestros nombres.'],
        ['ella', 'feliz', '¡Traje las {N} claves de sol! El escenario está afinado.', 'todos'],
        ['ella', 'sonrie', 'Traje {n} claves… las demás las ponemos con el corazón.', 'algunos'],
        ['ella', 'picaro', 'No encontré las claves… ¿improvisamos como en el Bohemios?', 'ninguno'],
        ['he', 'sonrie', 'Contigo, hasta improvisar suena a festival.'],
        ['ella', 'amor', 'Entonces que empiece el show. ¡Y después bailamos!'],
      ],
    },
    despues: [
      ['narr', '', 'Esa noche toda la plaza bailó con su canción. Alguien lo grabó todo… y el video dio vueltas por la ciudad.'],
      ['narr', '', '🎬 Recuerdo guardado: «El video del festival».', 'recuerdo'],
    ],
  },
  { // ===================== CAPÍTULO 4 =====================
    titulo: 'Capítulo 4', subtitulo: 'La Cueva del Eco', lema: 'Noche de tormenta', hora: '23:51',
    colec: { nombre: 'cristales del eco', sprites: ['gema1', 'gema2', 'gema3', 'gema4', 'gema5'] },
    recuerdo: { icono: 'audifonos', hallazgo: '🎧 ¡Encontraste un recuerdo: los audífonos que compartían en el bus!' },
    intro: {
      he: [
        ['ella', 'triste', '¡{el}! El Director Desafinado se llevó a {perro} a la Cueva del Eco 😢'],
        ['he', 'enojo', '¿A {perro}? Eso sí que no. ¿Dónde estás?'],
        ['ella', 'decidido', 'Entré por el otro lado de la cueva. Dicen que el Director lo tiene en su anfiteatro, en el centro.'],
        ['he', 'decidido', 'Voy en camino. Juntos lo vamos a rescatar 🎷'],
      ],
      ella: [
        ['he', 'triste', '¡{ella}! El Director Desafinado se llevó a {perro} a la Cueva del Eco 😢'],
        ['ella', 'enojo', '¿A nuestro {perro}? Ese Director no sabe con quién se metió.'],
        ['he', 'decidido', 'Entré por el otro lado de la cueva. Dicen que lo tiene en su anfiteatro, en el centro.'],
        ['ella', 'decidido', 'Voy para allá. Que vaya guardando la batuta 🎤'],
      ],
    },
    reencuentro: {
      he: [
        ['ella', 'amor', '¡Lo lograste! {perro} está a salvo… ¡y tú también!'],
        ['he', 'feliz', 'Y traje los {N} cristales del eco. Ahora la cueva solo repite canciones bonitas.', 'todos'],
        ['he', 'sonrie', 'Traje {n} cristales del eco. Ahora la cueva repite canciones bonitas.', 'algunos'],
        ['he', 'sonrie', 'No traje cristales, pero el eco ya repite nuestra canción.', 'ninguno'],
        ['ella', 'timido', 'Cuando te vi enfrentar al Director… supe que contigo no le tengo miedo a nada.'],
        ['he', 'amor', 'Somos un buen equipo. Los tres.'],
      ],
      ella: [
        ['he', 'amor', '¡Lo lograste! {perro} está a salvo… ¡y tú también!'],
        ['ella', 'feliz', 'Y traje los {N} cristales del eco. Ahora la cueva solo repite canciones bonitas.', 'todos'],
        ['ella', 'sonrie', 'Traje {n} cristales del eco. Ahora la cueva repite canciones bonitas.', 'algunos'],
        ['ella', 'sonrie', 'No traje cristales, pero el eco ya repite nuestra canción.', 'ninguno'],
        ['he', 'timido', 'Cuando te vi enfrentar al Director… supe que contigo no le tengo miedo a nada.'],
        ['ella', 'amor', 'Somos un buen equipo. Los tres.'],
      ],
    },
    despues: [
      ['narr', '', '{perro} no dejó de mover la cola en todo el camino de regreso.'],
      ['narr', '', 'Afuera la tormenta se fue, y el cielo quedó limpio… listo para una noche de estrellas.'],
      ['narr', '', '🎧 Recuerdo guardado: «Los audífonos compartidos».', 'recuerdo'],
    ],
  },
  { // ===================== CAPÍTULO 5 =====================
    titulo: 'Capítulo 5', subtitulo: 'Mirador Estrellado', lema: 'Noche romántica', hora: '21:08',
    colec: { nombre: 'estrellas fugaces', sprites: ['estrella', 'estrella', 'estrella', 'estrella', 'estrella'] },
    recuerdo: null,
    intro: {
      he: [
        ['ella', 'feliz', 'Esta noche hay lluvia de estrellas ✨ ¿Nos vemos en la cima del mirador?'],
        ['he', 'sonrie', 'Allí estaré. Pide deseos por mí mientras subo.'],
        ['ella', 'timido', 'Ya tengo uno… pero te lo digo arriba 🙈'],
        ['he', 'decidido', 'Nada me va a detener. Ni las Desafinadas, ni la reja con candado 🔑'],
      ],
      ella: [
        ['he', 'sonrie', 'Esta noche hay lluvia de estrellas ✨ Te espero en la cima del mirador.'],
        ['ella', 'picaro', '¿Y por qué tanto misterio?'],
        ['he', 'timido', 'Tengo algo que preguntarte… pero solo arriba 🙈'],
        ['ella', 'decidido', 'Pues voy subiendo. Nada me va a detener, ni la reja con candado 🔑'],
      ],
    },
    // El reencuentro final tiene dos partes: antes y después de abrir el regalo
    reencuentro: {
      he: [
        ['ella', 'amor', 'Llegaste… mira cuántas estrellas.'],
        ['he', 'timido', 'Atrapé las {N} estrellas fugaces. Todos mis deseos eran contigo.', 'todos'],
        ['he', 'timido', 'Atrapé {n} estrellas fugaces. Todos mis deseos eran contigo.', 'algunos'],
        ['he', 'timido', 'No atrapé ninguna estrella… pero mi deseo ya está frente a mí.', 'ninguno'],
        ['ella', 'timido', 'Yo también tengo algo para ti. Ábrelo 🎁'],
      ],
      ella: [
        ['he', 'amor', 'Llegaste… mira cuántas estrellas.'],
        ['ella', 'timido', 'Atrapé las {N} estrellas fugaces. Todos mis deseos eran contigo.', 'todos'],
        ['ella', 'timido', 'Atrapé {n} estrellas fugaces. Todos mis deseos eran contigo.', 'algunos'],
        ['ella', 'timido', 'No atrapé ninguna estrella… pero mi deseo ya está frente a mí.', 'ninguno'],
        ['he', 'timido', 'Yo también tengo algo para ti. Ábrelo 🎁'],
      ],
    },
    propuesta: {
      he: [
        ['ella', 'amor', 'Es la llave de una casita con patio para {perro}. ¿Vivimos juntos?'],
        ['he', 'amor', '¡Sí! Mil veces sí. Que cada día suene a nuestra canción.'],
      ],
      ella: [
        ['he', 'amor', 'Es la llave de una casita con patio para {perro}. ¿Quieres vivir conmigo?'],
        ['ella', 'amor', '¡Sí! Mil veces sí. Que cada día suene a nuestra canción.'],
      ],
    },
    despues: [
      ['narr', '', 'Y así, entre un saxofón, un piano y un perrito llamado {perro}, aprendieron lo más importante:'],
      ['narr', '', 'la vida tiene notas desafinadas… pero juntos, todo suena mejor. 💞'],
    ],
  },
];

// Mensajes de "Game Over" (se elige uno al azar)
const FRASES_GAMEOVER = [
  'Hasta las mejores canciones tienen silencios. {otro} te sigue esperando.',
  'Respira, afina y vuelve a intentarlo. {otro} no se va a ir a ningún lado.',
  'Un tropiezo no cambia la melodía. ¡{otro} cree en ti!',
];
