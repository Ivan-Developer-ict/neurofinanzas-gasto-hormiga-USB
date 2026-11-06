/**
 * Motor Neurofinanciero Determinista — Expo San Buenaventura 2026
 * Proyecto Integrador: "Neurofinanzas del gasto hormiga: cómo las compras impulsivas
 * influyen en el bienestar de las finanzas personales"
 *
 * Modela cuantitativa y cualitativamente:
 * - Objetivo Específico 1: Frecuencia, monto promedio, categorías (café, snacks, transporte,
 *   suscripciones, compras online), proporción del presupuesto mensual y brecha percepción-realidad.
 * - Objetivo Específico 2: Relación entre Sesgos Cognitivos (gratificación inmediata, sesgo de
 *   presente, aprobación social) + Factores Emocionales (estrés, ansiedad, recompensa) sobre
 *   compras impulsivas y Bienestar Financiero Percibido (estrés financiero, tranquilidad,
 *   capacidad de ahorro y planificación futura).
 * - Objetivo Específico 3: Experiencias, significados, estrategias de autocontrol y selección
 *   de casos de máxima variación (bajo, medio y alto gasto hormiga) para la Fase Cualitativa.
 */

export const NEURO_PROFILES = {
  IMPULSIVO_LIMBICO: {
    id: 'Impulsivo-Límbico (Gratificación Inmediata)',
    title: 'Impulsivo-Límbico (Gratificación Inmediata)',
    displayTitle: 'Tendencia a la gratificación inmediata',
    diagnosis: 'Tus respuestas sugieren que los descuentos, la novedad y los pequeños premios del día a día pesan mucho en tus decisiones de compra, y que la suma mensual de estos gastos tiende a pasar desapercibida.',
    prescriptionTitle: 'Fricción Cognitiva No Punitiva + Regla de Espera',
    prescriptionSteps: [
      'Haz una pausa de 10 segundos antes de confirmar pagos QR o compras online no planeadas.',
      'Separa un "Bolsillo de Disfrute sin Culpa" con monto semanal fijo para conservar tu válvula de recompensa sin drenar becas o apoyos.',
      'Desactiva notificaciones promocionales y el pago en un clic con tarjetas guardadas para reducir las compras por impulso digital.'
    ]
  },
  AMBIVALENTE_ESTRESADO: {
    id: 'Ambivalente-Estresado (Tensión Control vs. Disfrute)',
    title: 'Ambivalente-Estresado (Tensión Control vs. Disfrute)',
    displayTitle: 'Tensión entre control y disfrute',
    diagnosis: 'Tus respuestas sugieren un ciclo frecuente entre estrés y gasto: el malestar académico o económico se asocia con pequeñas compras para sentirte mejor, que luego pueden generar culpa y ganas de no revisar tus cuentas.',
    prescriptionTitle: 'Seguimiento Compasivo + Reducción de Carga Cognitiva',
    prescriptionSteps: [
      'Reemplaza presupuestos rígidos o punitivos por una revisión breve semanal en un momento de calma.',
      'Identifica tus 2 gatillos emocionales principales (estrés académico o ansiedad) y ten lista una micro-pausa alternativa gratuita.',
      'Automatiza primero tus gastos esenciales universitarios (transporte, alimentación base) apenas recibas tu ingreso.'
    ]
  },
  AUTORREGULADO_PREFRONTAL: {
    id: 'Autorregulado-Prefrontal (Bienestar Sostenible)',
    title: 'Autorregulado-Prefrontal (Bienestar Sostenible)',
    displayTitle: 'Autorregulación en marcha',
    diagnosis: 'Tus respuestas sugieren hábitos de planificación, una noción clara de cuánto pesan tus gastos pequeños y un disfrute que no te genera culpa.',
    prescriptionTitle: 'Consolidación de Ahorro y Metas de Mediano Plazo',
    prescriptionSteps: [
      'Mantén la separación automática de ahorro al inicio del mes por cada fuente de ingreso (beca, familia o trabajo parcial).',
      'Fortalece tu fondo de tranquilidad universitaria para blindar tu concentración académica frente a imprevistos.',
      'Comparte tus estrategias de autorregulación con pares como referente práctico de bienestar financiero.'
    ]
  }
};

export const EMOTION_RUSSELL_MAP = {
  'Estrés / Cortisol académico': { valence: -2, arousal: 5 },
  'Ansiedad / Preocupación': { valence: -2, arousal: 4 },
  'Recompensa / Disfrute': { valence: 1, arousal: 4 },
  'Tristeza / Bajón': { valence: -2, arousal: 2 },
  'Aburrimiento / Rutina': { valence: -1, arousal: 2 },
  'Presión / Parche social': { valence: 1, arousal: 4 }
};

function clampInt(val, min, max, fallback) {
  const parsed = parseInt(val, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

/**
 * Clasificación temática preliminar (Codificación abierta asistida — Objetivo Específico 3)
 */
export function inferQualitativeTheme(text = '', emotion = '') {
  const t = String(text || '').toLowerCase();
  if (/culpa|arrepent|ansied|estres|estrés|miedo|no mirar|evit/.test(t)) {
    return 'Tensión control vs. disfrute y culpa posgasto';
  }
  if (/merezco|premio|recompensa|alivio|disfrut|gusto|feliz|ánimo|animo|triste/.test(t)) {
    return 'Función emocional: válvula de recompensa y alivio';
  }
  if (/promo|descuento|online|nequi|qr|rappi|publicidad|tiktok|redes/.test(t)) {
    return 'Gatillos digitales y fricción cero de pago';
  }
  if (/amig|parche|grupo|salid|pena decir|social/.test(t)) {
    return 'Aprobación social y consumo compartido';
  }
  if (/bolsillo|planeo|presupuesto|lista|ahorro|control|tope/.test(t)) {
    return 'Estrategia activa de autorregulación prefrontal';
  }
  if (emotion.includes('Recompensa')) return 'Función emocional: válvula de recompensa y alivio';
  if (emotion.includes('Estrés') || emotion.includes('Ansiedad')) return 'Tensión control vs. disfrute y culpa posgasto';
  return 'Subestimación cotidiana del microgasto';
}

function sanitizeText(val, fallback = '', maxLen = 120) {
  const s = String(val || fallback)
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim();
  return (s || fallback).slice(0, maxLen);
}

/**
 * Evalúa la respuesta integral del participante según los 3 Objetivos Específicos
 * y la Metodología Mixta Explicativa Secuencial.
 */
export function evaluateNeurofinanzasSubmission(raw = {}) {
  const rawUuid = sanitizeText(raw.session_uuid, '', 80).replace(/[^a-zA-Z0-9_-]/g, '');
  const sessionUuid = rawUuid || `nf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const ingresoMensual = Math.min(50000000, Math.max(50000, parseInt(raw.ingreso_mensual_cop, 10) || 500000));

  // --- Sociodemográficos (18 a 25 años, Pregrado) ---
  const facultad = sanitizeText(raw.facultad, 'Contaduría Pública', 80);
  const semestre = sanitizeText(raw.semestre, '3-4', 30);
  const rangoEdad = sanitizeText(raw.rango_edad, '20-21', 30);
  const fuenteIngreso = sanitizeText(raw.fuente_ingreso || raw.ocupacion, 'Apoyo familiar', 80);

  // --- Objetivo 1: Cuestionario de Hábitos de Gasto Hormiga ---
  const categoriaHormiga = sanitizeText(
    raw.categoria_gasto_hormiga || raw.producto_campus_principal,
    'Snacks / Comida rápida',
    80
  );
  const gastoUnitario = Math.min(2000000, Math.max(500, parseInt(raw.gasto_unitario_cop, 10) || 7500));
  // Versión del instrumento: 1 = expo original; 2 = gasto total semanal, ítems reescritos y chequeo del experimento
  const versionInstrumento = clampInt(raw.version_instrumento, 1, 9, 1);
  // En la versión 2 la frecuencia es el total de compras pequeñas de la semana (todas las categorías)
  const frecuenciaSemanal = clampInt(raw.frecuencia_semanal, 1, versionInstrumento >= 2 ? 60 : 25, 4);
  const rangoIngreso = sanitizeText(raw.rango_ingreso, '', 40) || null;

  const fugaMensual = Math.round(gastoUnitario * frecuenciaSemanal * 4.33);
  const fugaAnual = Math.round(gastoUnitario * frecuenciaSemanal * 52);
  const proporcionPresupuestoPct = Number(
    Math.min(100, (fugaMensual / Math.max(1, ingresoMensual)) * 100).toFixed(1)
  );

  let tramoPresupuesto = '< 5%';
  if (proporcionPresupuestoPct >= 5 && proporcionPresupuestoPct < 10) {
    tramoPresupuesto = '5% a 9%';
  } else if (proporcionPresupuestoPct >= 10 && proporcionPresupuestoPct <= 35) {
    tramoPresupuesto = '10% a 35%';
  } else if (proporcionPresupuestoPct > 35) {
    tramoPresupuesto = '> 35%';
  }

  let nivelGastoHormiga = 'Medio';
  if (proporcionPresupuestoPct < 7) {
    nivelGastoHormiga = 'Bajo';
  } else if (proporcionPresupuestoPct >= 14) {
    nivelGastoHormiga = 'Alto';
  }

  const rawPercepcion = sanitizeText(raw.percepcion_impacto, 'leve_moderado', 30);
  const percepcionImpacto = ['nulo', 'leve_moderado', 'alto'].includes(rawPercepcion) ? rawPercepcion : 'leve_moderado';
  // Nota: el cuestionario pregunta la percepción ANTES de mostrar el cálculo, para no sesgarla.
  // Brecha percepción-realidad (64.5% percibe impacto leve/moderado pese a peso >= 10%)
  const brechaPercepcionRealidad =
    (percepcionImpacto === 'leve_moderado' || percepcionImpacto === 'nulo') &&
    proporcionPresupuestoPct >= 10;

  // --- Objetivo 2A: Escala de Sesgos Cognitivos Financieros (Likert 1..5) ---
  // En la versión 2 este ítem está redactado en sentido inverso ("prefiero guardar...") y se recodifica 6 - x,
  // para que en todas las columnas de sesgo un valor alto signifique más sesgo.
  const itemGratificacionInverso = clampInt(raw.item_gratificacion_inverso, 1, 5, null);
  const sesgoGratificacion = versionInstrumento >= 2 && itemGratificacionInverso !== null
    ? 6 - itemGratificacionInverso
    : clampInt(raw.sesgo_gratificacion_inmediata, 1, 5, 3);
  const sesgoPresente = clampInt(raw.sesgo_presente, 1, 5, 3);
  const sesgoSocial = clampInt(raw.sesgo_aprobacion_social, 1, 5, 3);
  const mediaSesgos = (sesgoGratificacion + sesgoPresente + sesgoSocial) / 3;
  const scoreSesgosCognitivos = Math.round(((mediaSesgos - 1) / 4) * 100);

  // --- Objetivo 2B: Factores Emocionales (Estrés, Ansiedad, Recompensa — Likert 1..5) ---
  const gatilloEstres = clampInt(raw.gatillo_estres, 1, 5, 3);
  const gatilloAnsiedad = clampInt(raw.gatillo_ansiedad, 1, 5, 3);
  const gatilloRecompensa = clampInt(raw.gatillo_recompensa, 1, 5, 4);
  const mediaEmocional = (gatilloEstres + gatilloAnsiedad + gatilloRecompensa) / 3;
  const scoreFactoresEmocionales = Math.round(((mediaEmocional - 1) / 4) * 100);

  const emocionDetonante = sanitizeText(raw.emocion_detonante, 'Recompensa / Disfrute', 60);
  const russell = EMOTION_RUSSELL_MAP[emocionDetonante] || { valence: -1, arousal: 3 };

  // --- Objetivo 2C: Escala de Bienestar Financiero Percibido (4 dimensiones Likert 1..5) ---
  const bfEstresFinanciero = clampInt(raw.bf_estres_financiero, 1, 5, 3); // mayor = más estrés
  const bfTranquilidad = clampInt(raw.bf_tranquilidad, 1, 5, 3);
  const bfCapacidadAhorro = clampInt(raw.bf_capacidad_ahorro, 1, 5, 2);
  const bfPlanificacionFutura = clampInt(raw.bf_planificacion_futura, 1, 5, 3);

  const estresInvertido = 6 - bfEstresFinanciero; // 1..5 en dirección positiva de bienestar
  const mediaBienestar = (estresInvertido + bfTranquilidad + bfCapacidadAhorro + bfPlanificacionFutura) / 4;
  const indiceBienestarFinanciero = Math.round(((mediaBienestar - 1) / 4) * 100);

  // Índices neurocognitivos: Impulso Límbico vs. Regulación Prefrontal (0..100)
  const impulsoLimbicoScore = Math.min(
    100,
    Math.round(scoreSesgosCognitivos * 0.50 + scoreFactoresEmocionales * 0.35 + Math.min(100, proporcionPresupuestoPct * 3) * 0.15)
  );
  const regulacionPrefrontalScore = Math.min(
    100,
    Math.round(((bfCapacidadAhorro + bfPlanificacionFutura + bfTranquilidad - 3) / 12) * 100)
  );

  // --- Objetivo 3: Autocontrol, Meta Personal y Fase Cualitativa ---
  const estrategiaAutocontrol = sanitizeText(raw.estrategia_autocontrol, 'Presupuesto mental aproximado', 80);
  const metaTipo = sanitizeText(raw.meta_personal_tipo, 'Fondo de tranquilidad / Ahorro', 80);
  const metaMonto = Math.min(100000000, Math.max(100000, parseInt(raw.meta_personal_monto_cop, 10) || 1200000));
  const mesesRetrasoMeta = Number((fugaAnual / Math.max(1, metaMonto / 12)).toFixed(1));
  // Lectura más clara para el participante: cuántas veces cabe la meta en el gasto hormiga de un año
  const vecesMetaAnual = Number((fugaAnual / Math.max(1, metaMonto)).toFixed(2));
  const reflexionPosgasto = sanitizeText(raw.reflexion_posgasto, '', 500);
  const categoriaTematica = inferQualitativeTheme(reflexionPosgasto, emocionDetonante);

  // Clasificación en Perfil Neurofinanciero
  let profileObj = NEURO_PROFILES.IMPULSIVO_LIMBICO;
  if (indiceBienestarFinanciero >= 62 && impulsoLimbicoScore <= 52 && proporcionPresupuestoPct < 12) {
    profileObj = NEURO_PROFILES.AUTORREGULADO_PREFRONTAL;
  } else if (bfEstresFinanciero >= 4 || (gatilloEstres >= 4 && gatilloAnsiedad >= 4)) {
    profileObj = NEURO_PROFILES.AMBIVALENTE_ESTRESADO;
  } else {
    profileObj = NEURO_PROFILES.IMPULSIVO_LIMBICO;
  }

  // Elegibilidad para Submuestra Cualitativa de Máxima Variación (12–15 casos con reflexión rica)
  const candidatoFaseCualitativa =
    reflexionPosgasto.length >= 20 &&
    (nivelGastoHormiga === 'Bajo' || nivelGastoHormiga === 'Medio' || nivelGastoHormiga === 'Alto');

  // --- Control de calidad de datos (Psicología del Consumidor) ---
  // Criterios de inclusión: estudiante de pregrado entre 18 y 25 años.
  const esSemilla = Boolean(raw.es_semilla);
  const esEstudiantePregrado = raw.es_estudiante_pregrado === undefined && esSemilla
    ? true
    : raw.es_estudiante_pregrado === true || raw.es_estudiante_pregrado === 'si';
  const cumpleCriteriosInclusion =
    esEstudiantePregrado && ['18-19', '20-21', '22-23', '24-25'].includes(rangoEdad);

  // Ítems de atención: el primero pide marcar 2 y el segundo pide marcar 4.
  const itemAtencion1 = clampInt(raw.item_atencion_1, 1, 5, null);
  const itemAtencion2 = clampInt(raw.item_atencion_2, 1, 5, null);
  const pasoControlAtencion = esSemilla || (itemAtencion1 === 2 && itemAtencion2 === 4);

  // Microexperimento entre sujetos: encuadre de escasez/urgencia vs. control (intención 1..7).
  const experimentoCondicion = ['control', 'escasez'].includes(raw.experimento_condicion)
    ? raw.experimento_condicion
    : null;
  const experimentoIntencionCompra = experimentoCondicion
    ? clampInt(raw.experimento_intencion_compra, 1, 7, null)
    : null;
  // Chequeo de manipulación (al final del cuestionario): ¿la persona notó el mensaje de escasez?
  const experimentoChequeo = ['vio_mensaje', 'sin_mensaje', 'no_recuerda'].includes(raw.experimento_chequeo)
    ? raw.experimento_chequeo
    : null;
  const experimentoChequeoCorrecto = experimentoCondicion && experimentoChequeo
    ? (experimentoCondicion === 'escasez' && experimentoChequeo === 'vio_mensaje') ||
      (experimentoCondicion === 'control' && experimentoChequeo === 'sin_mensaje')
    : null;

  // Orientación (no diagnóstico): alto estrés financiero junto con ansiedad o estrés al comprar.
  const sugerirOrientacionBienestar =
    bfEstresFinanciero >= 4 && (gatilloAnsiedad >= 4 || gatilloEstres >= 5);

  return {
    session_uuid: sessionUuid,
    es_semilla: esSemilla,
    consentimiento_aceptado: raw.consentimiento_aceptado === true || esSemilla,

    es_estudiante_pregrado: esEstudiantePregrado,
    cumple_criterios_inclusion: cumpleCriteriosInclusion,
    item_atencion_1: itemAtencion1,
    item_atencion_2: itemAtencion2,
    paso_control_atencion: pasoControlAtencion,
    incluir_en_analisis: !esSemilla && cumpleCriteriosInclusion && pasoControlAtencion,
    experimento_condicion: experimentoCondicion,
    experimento_intencion_compra: experimentoIntencionCompra,
    sugerir_orientacion_bienestar: sugerirOrientacionBienestar,
    version_instrumento: versionInstrumento,
    rango_ingreso: rangoIngreso,
    experimento_chequeo: experimentoChequeo,
    experimento_chequeo_correcto: experimentoChequeoCorrecto,
    veces_meta_anual: vecesMetaAnual,
    es_menor_de_edad: rangoEdad === 'Menos de 18',

    facultad,
    semestre,
    rango_edad: rangoEdad,
    fuente_ingreso: fuenteIngreso,
    ingreso_mensual_cop: ingresoMensual,

    categoria_gasto_hormiga: categoriaHormiga,
    gasto_unitario_cop: gastoUnitario,
    frecuencia_semanal: frecuenciaSemanal,
    fuga_mensual_estimada_cop: fugaMensual,
    fuga_anual_estimada_cop: fugaAnual,
    proporcion_presupuesto_pct: proporcionPresupuestoPct,
    tramo_presupuesto: tramoPresupuesto,
    nivel_gasto_hormiga: nivelGastoHormiga,
    percepcion_impacto: percepcionImpacto,
    brecha_percepcion_realidad: brechaPercepcionRealidad,

    sesgo_gratificacion_inmediata: sesgoGratificacion,
    sesgo_presente: sesgoPresente,
    sesgo_aprobacion_social: sesgoSocial,
    score_sesgos_cognitivos: scoreSesgosCognitivos,

    gatillo_estres: gatilloEstres,
    gatillo_ansiedad: gatilloAnsiedad,
    gatillo_recompensa: gatilloRecompensa,
    score_factores_emocionales: scoreFactoresEmocionales,
    emocion_detonante: emocionDetonante,
    valencia_afectiva: russell.valence,
    activacion_afectiva: russell.arousal,

    bf_estres_financiero: bfEstresFinanciero,
    bf_tranquilidad: bfTranquilidad,
    bf_capacidad_ahorro: bfCapacidadAhorro,
    bf_planificacion_futura: bfPlanificacionFutura,
    indice_bienestar_financiero: indiceBienestarFinanciero,

    impulso_limbico_score: impulsoLimbicoScore,
    regulacion_prefrontal_score: regulacionPrefrontalScore,

    estrategia_autocontrol: estrategiaAutocontrol,
    meta_personal_tipo: metaTipo,
    meta_personal_monto_cop: metaMonto,
    meses_retraso_meta: mesesRetrasoMeta,
    reflexion_posgasto: reflexionPosgasto,
    categoria_tematica: categoriaTematica,
    candidato_fase_cualitativa: candidatoFaseCualitativa,

    perfil_neurofinanciero: profileObj.id,
    perfil_detalle: profileObj
  };
}
