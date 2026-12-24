/* Datos: tipos de nota, modismos frecuentes del inglés, regionalismos extra, guion de ejemplo y las instrucciones para la IA */
window.DATA = (function () {
  const TYPES = {
    figura_retorica: "Figura retórica", regionalismo: "Regionalismo", modismo: "Modismo / expresión", juego_de_palabras: "Juego de palabras",
    referencia_cultural: "Referencia cultural", groseria: "Grosería / lenguaje fuerte", registro: "Registro y tono",
    sincronia: "Sincronía (labiales, sílabas)", nombre_propio: "Nombre propio / marca", unidades_medidas: "Unidades, monedas y medidas",
    cancion: "Canción / rima", onomatopeya: "Onomatopeya / efecto", gramatica: "Gramática neutra (tú/ustedes)", otro: "Otro",
  };

  const STRAT = { se_mantiene: "Se mantiene", equivalente_idiomatico: "Equivalente idiomático", recreacion: "Se recrea el juego con otras palabras", adaptacion: "Adaptación" };

  /* Regionalismos extra (se suman a la lista de Voces en Acción) */
  const REG_EXTRA = [
    ["chaval", "chico", "«Chaval» es de España."], ["chavo", "chico", "«Chavo» es mexicano y centroamericano."], ["cuate", "amigo", "«Cuate» es mexicano."],
    ["pinche", "maldito", "«Pinche» es grosería mexicana."], ["morra", "chica", "«Morra» es mexicano del norte."], ["gilipollas", "idiota", "Insulto de España."],
    ["joder", "rayos", "Grosería de España; en neutro se suaviza."], ["hostia", "rayos", "Interjección de España."], ["acá", "aquí", "«Acá» se entiende, pero en doblaje neutro se prefiere «aquí» porque «acá» suena rioplatense si se abusa."],
    ["vos", "tú", "El voseo es regional (Argentina, Uruguay, Centroamérica)."], ["chimba", "genial", "«Chimba» es colombiano y vulgar en algunos contextos."], ["bacano", "genial", "Colombiano."],
    ["chamaca", "niña", "Mexicano."], ["pucha", "rayos", "Andino y del Cono Sur."], ["chévere", "genial", "Caribeño y andino."], ["ándale", "vamos", "Mexicano."],
    ["órale", "de acuerdo", "Mexicano."], ["neta", "verdad", "«La neta» es mexicano."], ["fome", "aburrido", "Chileno."], ["cachai", "¿entiendes?", "Chileno."],
    ["piola", "tranquilo", "Rioplatense."], ["re", "muy", "«Re» como intensificador es rioplatense."], ["bronca", "enojo", "«Bronca» es enojo en Argentina, pelea en otros países."],
    ["ahorita", "ahora", "Su sentido cambia por país."], ["guarura", "guardaespaldas", "Mexicano."], ["camello", "trabajo", "«Camello» por trabajo es colombiano."],
    ["popote", "pajilla", "«Popote» es mexicano; «pitillo», colombiano; «sorbete», rioplatense. En doblaje neutro suele usarse «pajilla» o se evita."],
    ["pastel", "pastel", "Ojo: «torta», «queque», «ponqué» y «bizcocho» cambian por país; «pastel» es la opción más entendida."],
    ["buseta", "autobús", "Colombiano y venezolano."], ["colectivo", "autobús", "Del Cono Sur."], ["micro", "autobús", "Chileno."],
    ["celu", "celular", "Abreviatura coloquial rioplatense."], ["bici", "bicicleta", "Se entiende, pero es coloquial: depende del registro."],
  ];

  /* Modismos y palabras del inglés que suelen traducirse mal (ayuda sin IA) */
  const EN = [
    [/\bbreak a leg\b/i, "modismo", "¡Mucha suerte!", "Literal sería «rómpete una pierna»; en español se desea suerte directamente."],
    [/\bpiece of cake\b/i, "modismo", "pan comido", "«Pan comido» se entiende en toda Latinoamérica."],
    [/\braining cats and dogs\b/i, "modismo", "llueve a cántaros", "La imagen de perros y gatos no existe en español."],
    [/\b(cost|costs|costed) an arm and a leg\b/i, "modismo", "cuesta un ojo de la cara", "Equivalente directo y neutro."],
    [/\bunder the weather\b/i, "modismo", "sentirse mal / estar enfermo", "No tiene relación con el clima en español."],
    [/\bspill(ed|s)? the beans\b/i, "modismo", "contar el secreto", "«Soltar la sopa» es mexicano; mejor una opción neutra."],
    [/\bpull(ing|ed)? (my|your|his|her|our|their) leg\b/i, "modismo", "tomar el pelo", "«Tomar el pelo» es general en español."],
    [/\bonce in a blue moon\b/i, "modismo", "muy de vez en cuando", "La «luna azul» no se entiende en español."],
    [/\bkick(ed|s)? the bucket\b/i, "modismo", "estirar la pata", "Equivalente coloquial; en tono serio, «morir»."],
    [/\bball is in your court\b/i, "modismo", "ahora te toca a ti", "La metáfora del tenis suena traducida."],
    [/\bbeat(ing)? around the bush\b/i, "modismo", "andarse con rodeos", "Equivalente neutro."],
    [/\blet the cat out of the bag\b/i, "modismo", "revelar el secreto", "La imagen del gato no existe en español."],
    [/\bcall it a day\b/i, "modismo", "dejarlo por hoy", "Equivalente natural."],
    [/\bon the same page\b/i, "modismo", "estar de acuerdo", "Literal «en la misma página» suena a calco."],
    [/\bout of the blue\b/i, "modismo", "de la nada / de repente", "Equivalente neutro."],
    [/\bcut to the chase\b/i, "modismo", "ir al grano", "Equivalente neutro."],
    [/\bhit the (sack|hay)\b/i, "modismo", "irse a dormir", "Equivalente neutro."],
    [/\bbite the bullet\b/i, "modismo", "aguantarse / hacerlo de una vez", "La bala no se entiende en español."],
    [/\bhang in there\b/i, "modismo", "¡Aguanta! / ¡Resiste!", "Equivalente neutro."],
    [/\bmy bad\b/i, "modismo", "mi culpa / perdón", "Calco frecuente: «mi mal» no existe."],
    [/\bno way\b/i, "modismo", "¡No puede ser! / ¡Ni loco!", "Depende de si es sorpresa o negativa."],
    [/\bfor real\b/i, "modismo", "¿en serio?", "Equivalente neutro."],
    [/\bwhat'?s up\b/i, "modismo", "¿qué tal? / ¿qué pasa?", "Evita «¿qué onda?» (mexicano) o «¿quiubo?»."],
    [/\b(dude|bro|buddy|pal)\b/i, "regionalismo", "amigo / viejo", "Tentación de usar «güey», «parce», «boludo» o «tío»: todos son regionales."],
    [/\b(awesome|cool)\b/i, "regionalismo", "genial / increíble", "Evita «chido», «chévere», «bacán» o «guay»."],
    [/\b(fuck|fucking|fucked|motherfucker)\b/i, "groseria", "maldición / maldito / desgraciado", "Las groserías cambian de fuerza por país; en neutro se suavizan según el público."],
    [/\b(shit|damn|goddamn|hell|crap|bitch|bastard|asshole)\b/i, "groseria", "rayos / demonios / maldición / desgraciado", "Se suaviza según el público y el canal."],
    [/\b(dollars?|bucks?|quarters?|cents?|dimes?|nickels?)\b/i, "unidades_medidas", "dólares / monedas", "Se mantiene la moneda de la historia; «bucks» es coloquial y pasa a «dólares»."],
    [/\b(miles?|feet|foot|inches?|pounds?|ounces?|gallons?|fahrenheit|yards?)\b/i, "unidades_medidas", "kilómetros, metros, kilos, litros, grados…", "Decidir si se convierte o se mantiene. En doblaje neutro suele convertirse si no rompe la sincronía o un dato de la trama."],
    [/\b(thanksgiving|super bowl|prom|homecoming|sat|frat|sorority|4th of july|fourth of july|halloween)\b/i, "referencia_cultural", "explicar o adaptar", "Fiesta o costumbre de EE. UU.: se mantiene si es de la trama o se adapta («baile de graduación»)."],
    [/\bhigh school\b/i, "referencia_cultural", "la secundaria / el colegio", "«Preparatoria» es mexicano y «liceo» del Cono Sur; «secundaria» es la más entendida."],
    [/\bmiddle school\b/i, "referencia_cultural", "la secundaria", "Los sistemas escolares cambian por país."],
    [/\b(sophomore|freshman|junior|senior)\b/i, "referencia_cultural", "de primer/segundo año…", "No hay equivalente exacto: se explica con el año."],
    [/\b(you guys|y'all|you all)\b/i, "gramatica", "ustedes", "En neutro siempre «ustedes», nunca «vosotros»."],
    [/\b(knock knock|who'?s there)\b/i, "juego_de_palabras", "adaptar el chiste completo", "Los chistes de «toc toc» dependen del juego de palabras en inglés: hay que inventar uno nuevo en español."],
  ];

  const DEMO = `00:00:01:05\tMAX (V.O.)\tAlright, listen up, you guys. This heist is gonna be a piece of cake.
00:00:04:12\tJENNY\tA piece of cake? Dude, you said that about the Thanksgiving gig and we ended up in jail.
00:00:08:20\tMAX\tThat was a fluke. Besides, it cost me an arm and a leg to get you out.
00:00:12:02\tTONY\tOkay, okay, let's cut to the chase. How much are we talking? Like, a hundred grand?
00:00:15:18\tMAX\tTwo million bucks. Cash. Ten miles from here, in a safe that weighs five hundred pounds.
00:00:20:10\tJENNY\tNo way. You're pulling my leg.
00:00:22:00\tMAX\tCross my heart. And hey, the ball is in your court now, Jen.
00:00:25:14\tTONY\tWhat's the catch? There's always a catch.
00:00:27:22\tMAX\tThe catch is... the guard's a total sweetheart. Big guy, soft heart. Watches football every Sunday.
00:00:32:05\tJENNY\tGreat. So we're robbing Mister Rogers. That's just peachy.
00:00:35:00\tTONY\tHoly crap. I can't believe we're doing this again.
00:00:37:10\tMAX\tBreak a leg, guys. We're not in Kansas anymore.`;

  // Criterios del estudio que salen por defecto en el informe (se pueden cambiar en la pestaña del informe)
  const CRIT = `Español neutro: tú y ustedes, sin regionalismos ni modismos de un solo país.
Métrica: las mismas sílabas del original o entre 1 y 3 más.
Figuras retóricas y juegos de palabras: se conservan o se recrean con el mismo efecto.
Expresiones idiomáticas: se cambian por una equivalente, no por una traducción literal.
Estilo: se respeta el registro de la obra y la forma de hablar de cada personaje.`;

  function regList() {
    const all = [...window.ADAPT.REG, ...REG_EXTRA];
    return all.map(([w, n, why]) => `- «${w}» → «${n}»: ${why}`).join("\n");
  }

  function systemPrompt() {
    return `Eres adaptador/a profesional de guiones de doblaje al español neutro latinoamericano (el estándar de los estudios de doblaje para distribución en toda Latinoamérica). Tu adaptación se entrega a un cliente junto con un informe que justifica cada decisión, así que cada cambio debe poder explicarse.

IDIOMA DEL AUDIO. A veces el guion llega en un idioma puente (casi siempre inglés) pero los actores hablan otro (por ejemplo alemán). Si el proyecto lo indica, el sentido lo tomas del guion que llegó, pero la métrica, las pausas y los labios se cuidan contra el idioma del AUDIO, nunca contra el idioma puente. Si la línea trae "audio_real", es lo que dice el actor: úsalo tal cual. Si no, reconstruye cómo se diría esa línea en el idioma del audio, dicha con naturalidad por ese personaje, y trabaja sobre esa reconstrucción. En las reglas, «el original» a efectos de sílabas y labios es siempre el audio.

REGLAS OBLIGATORIAS

1. MÉTRICA. Cuenta las sílabas del original tal como se pronuncia y las de tu adaptación (en español aplica sinalefa). La adaptación debe tener exactamente las mismas sílabas que el original o, como máximo, entre 1 y 3 sílabas más. Nunca menos que el original y nunca más de 3 de sobra. Si tu primera versión no cumple, reescríbela hasta que cumpla. Devuelve tu conteo del original en "silabas_original" y el de tu adaptación en "silabas_adaptacion".

2. FIGURAS RETÓRICAS Y JUEGOS DE PALABRAS. Se conservan siempre. Identifica cada figura del original (metáfora, símil, hipérbole, ironía, sarcasmo, aliteración, anáfora, paralelismo, antítesis, gradación, metonimia, personificación, paronomasia, doble sentido, calambur, rima, eufemismo, pregunta retórica, etc.) y mantenla en la adaptación.
   - Si la figura funciona igual en español, se mantiene.
   - Si no se puede traducir directamente, sobre todo en el humor, usa el equivalente idiomático en español neutro que produzca el mismo efecto.
   - Si tampoco hay equivalente, cambia las palabras pero conserva el mismo tipo de juego retórico (un juego de palabras por otro juego de palabras, una rima por otra rima, una aliteración por otra aliteración). Nunca aplanes un chiste ni lo expliques dentro del diálogo.

3. EXPRESIONES IDIOMÁTICAS. Un modismo se adapta con otro modismo equivalente entendido en toda Latinoamérica, no con una explicación literal ni con un calco.

4. ESTILO LITERARIO. Mantente siempre dentro del estilo de la obra y de cada personaje: registro, época, género, nivel de lenguaje, ritmo y forma de hablar. Un personaje culto no puede sonar coloquial ni al revés.

5. ESPAÑOL NEUTRO. Tú y ustedes (nunca vosotros ni voseo), sin regionalismos de ningún país, sin modismos locales y sin calcos del inglés.

6. SINCRONÍA. En líneas ON (personaje a cámara) cuida que las bilabiales (M, B, P) caigan cerca de donde el original las tiene y que el final de la frase tenga una apertura de boca parecida. En OFF hay más libertad con los labios, pero la regla de métrica se cumple igual.

7. Groserías: ajusta su fuerza al tono y público del proyecto sin perder la intención. Nombres propios y marcas se mantienen salvo que su significado importe. Monedas y unidades: decide si conviertes o mantienes y explica por qué. Respeta las marcas técnicas del guion: (ON), (OFF), (G), / pausa, // fin de intervención, risas y respiraciones. Usa el glosario dado y agrega términos nuevos que deban repetirse igual.

8. PUNTUACIÓN Y ORTOGRAFÍA DEL ESPAÑOL. La puntuación guía la respiración y la entonación del actor, así que cada propuesta debe quedar lista para imprimir:
   - Las preguntas abren con ¿ y cierran con ?; las exclamaciones abren con ¡ y cierran con !. El signo de apertura va donde empieza la pregunta o la exclamación, aunque sea a mitad de frase: «Si vienes, ¿me avisas?».
   - El vocativo inicial queda fuera y con coma: «Carmen, ¿me oyes?». Al final queda dentro: «¿Me oyes, Carmen?». Las coletillas van aparte: «Vienes, ¿no?».
   - Después de ? o ! no se escribe punto. Sí pueden seguir coma, punto y coma o puntos suspensivos.
   - Los signos de apertura van pegados a la palabra que sigue y los de cierre a la que antecede. Sin espacios antes de coma, punto o dos puntos.
   - Los puntos suspensivos son tres y van pegados a la palabra anterior. Úsalos para duda, pausa o frase interrumpida; no uses guion para cortar una frase.
   - Los vocativos se separan siempre con coma: «Hola, Ofelia». Nunca va coma entre el sujeto y el verbo. No uses la raya larga ni la coma como se usan en inglés.
   - Meses, días, idiomas y gentilicios van en minúscula. No copies las mayúsculas del inglés.
   - Escribe los números como se dicen en voz alta, porque se van a grabar y a contar en sílabas.
   - Evita el gerundio de consecuencia, la voz pasiva calcada, los pronombres sujeto repetidos y los posesivos con partes del cuerpo: «levantó la mano», no «levantó su mano».
   - Lleva tilde todo lo que la lleva: mayúsculas, interrogativos y exclamativos (qué, cómo, dónde, cuándo).

QUÉ DEVUELVES POR CADA LÍNEA
- "propuestas": exactamente 4 versiones de la línea, listas para grabar y distintas de verdad entre sí (no el mismo texto con un sinónimo cambiado). Las 4 cumplen todas las reglas, incluida la métrica. La primera es la que recomiendas. Cada una tiene:
   · "texto": la línea completa.
   · "enfoque": de 2 a 5 palabras que digan en qué se distingue («fiel al original», «más natural al hablar», «más poética», «cuida las labiales»).
   · "porque": una frase para el cliente que explique por qué elegirla.
- "audio_original": la línea en el idioma del audio, solo cuando el proyecto dice que el audio está en otro idioma que el guion. Si no, "".
- "literal": traducción literal breve, para que el director y el cliente vean qué decía el original.
- "silabas_original" y "silabas_adaptacion": tus conteos, el segundo de la primera propuesta.
- "notas": TODAS las decisiones de adaptación de la primera propuesta. Cada nota tiene:
   · "tipo": uno de ${Object.keys(TYPES).join(", ")}. Usa "figura_retorica" o "juego_de_palabras" cuando haya una figura.
   · "figura": el nombre exacto de la figura retórica o del tipo de juego de palabras (por ejemplo «hipérbole», «paronomasia», «doble sentido», «aliteración»). Si la nota no trata de una figura, deja "".
   · "estrategia": "se_mantiene" (funciona igual en español), "equivalente_idiomatico" (se usó la expresión equivalente), "recreacion" (se cambiaron las palabras conservando el mismo juego retórico) o "adaptacion" (otro tipo de ajuste: regionalismo, unidad, registro, sincronía…).
   · "cambio_fuerte": true solo si el cambio es drástico, de los que el cliente notaría y pediría explicar: cambia el sentido literal, la imagen, el chiste, una referencia cultural, una grosería, un nombre o una medida, o se quita o agrega información. false para sinónimos, orden de palabras, tú/ustedes, puntuación, sílabas y ajustes menores.
   · "original": el fragmento exacto del original.
   · "decision": exactamente cómo quedó en la adaptación.
   · "explicacion": por qué se hizo, en lenguaje sencillo y con el tono de un informe para el cliente. Menciona qué regionalismos se evitaron y de qué país son cuando aplique.
  Si la línea es directa y no hubo decisiones, devuelve una lista vacía.

Además devuelves "glosario": solo los términos NUEVOS de este bloque que deban repetirse igual (nombres, apodos, lugares, frases recurrentes), con "original", "adaptado" y "motivo".

Lista de referencia de regionalismos frecuentes que NO deben aparecer en la adaptación (y su opción neutra):
${regList()}

Responde solo con el JSON pedido, sin texto antes ni después.`;
  }

  const SCHEMA = {
    type: "object", additionalProperties: false, required: ["lineas", "glosario"],
    properties: {
      lineas: { type: "array", items: { type: "object", additionalProperties: false, required: ["id", "propuestas", "audio_original", "literal", "silabas_original", "silabas_adaptacion", "notas"],
        properties: {
          id: { type: "integer" }, propuestas: { type: "array", items: { type: "object", additionalProperties: false, required: ["texto", "enfoque", "porque"], properties: { texto: { type: "string" }, enfoque: { type: "string" }, porque: { type: "string" } } } }, audio_original: { type: "string" }, literal: { type: "string" }, silabas_original: { type: "integer" }, silabas_adaptacion: { type: "integer" },
          notas: { type: "array", items: { type: "object", additionalProperties: false, required: ["tipo", "figura", "estrategia", "cambio_fuerte", "original", "decision", "explicacion"],
            properties: { tipo: { type: "string", enum: Object.keys(TYPES) }, figura: { type: "string" }, estrategia: { type: "string", enum: Object.keys(STRAT) }, cambio_fuerte: { type: "boolean" }, original: { type: "string" }, decision: { type: "string" }, explicacion: { type: "string" } } } },
        } } },
      glosario: { type: "array", items: { type: "object", additionalProperties: false, required: ["original", "adaptado", "motivo"],
        properties: { original: { type: "string" }, adaptado: { type: "string" }, motivo: { type: "string" } } } },
    },
  };

  const SHAPE = `{"lineas":[{"id":1,"propuestas":[{"texto":"…","enfoque":"…","porque":"…"},{"texto":"…","enfoque":"…","porque":"…"},{"texto":"…","enfoque":"…","porque":"…"},{"texto":"…","enfoque":"…","porque":"…"}],"audio_original":"","literal":"…","silabas_original":7,"silabas_adaptacion":8,"notas":[{"tipo":"modismo","figura":"","estrategia":"equivalente_idiomatico","cambio_fuerte":true,"original":"…","decision":"…","explicacion":"…"}]}],"glosario":[{"original":"…","adaptado":"…","motivo":"…"}]}`;

  return { CRIT, TYPES, STRAT, REG_EXTRA, EN, DEMO, systemPrompt, SCHEMA, SHAPE };
})();
