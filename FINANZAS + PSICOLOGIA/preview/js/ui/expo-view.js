import { store } from '../data/store.js';
import { calculateFullMetrics, isAntExpense } from '../engine/calculator.js';
import { renderCircumplexScatterSVG, renderSharesBarHTML, renderCategoryBarsSVG, formatCOP, escapeHtml } from './charts.js';
import { renderQrSvg } from './qr-generator.js';

/**
 * Controlador del Dashboard de Gráficos en Tiempo Real y Laboratorio SQL — Expo San Buenaventura 2026
 * Contaduría Pública — Universidad de San Buenaventura, Sede Bogotá
 * Proyecto Integrador: "Neurofinanzas del gasto hormiga: cómo las compras impulsivas
 * influyen en el bienestar de las finanzas personales"
 *
 * Incluye:
 * - Acceso Docente / Administrativo protegido con X-Admin-Key
 * - Monitoreo en vivo de las 2 tablas SQL:
 *   1. public.participantes_neurofinanzas (Cuestionario QR)
 *   2. public.gastos_app_no_punitiva (App de Seguimiento No Punitivo)
 * - Código QR escaneable en vivo + Avance Fase Cuantitativa (N = 250–300) y Fase Cualitativa (n = 12–15)
 * - KPIs Neurofinancieros, Gráficos SVG en Tiempo Real, Correlaciones Pearson (r) y Regresión Múltiple (R², β)
 * - Laboratorio SQL Interactivo + Conector PostgreSQL (Supabase) + Exportación .sql / .csv
 */

function getAdminKey() {
  try {
    return sessionStorage.getItem('nf_admin_key') || sessionStorage.getItem('usb_neuro_admin_key') || '';
  } catch (_) {
    return '';
  }
}

function getAdminHeaders(extra = {}) {
  return {
    'X-Admin-Key': getAdminKey(),
    ...extra
  };
}

export const SQL_PRESET_QUERIES = [
  {
    id: 'q1_obj1_categorias',
    label: '1. Obj.1 · Categorías y % Presupuesto',
    sql: `SELECT
  categoria_gasto_hormiga AS tipo_gasto_hormiga,
  COUNT(*) AS estudiantes,
  ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM public.participantes_neurofinanzas), 1) AS pct_muestra,
  ROUND(AVG(frecuencia_semanal), 1) AS frec_semanal_media,
  ROUND(AVG(gasto_unitario_cop), 0) AS ticket_promedio_cop,
  ROUND(AVG(fuga_mensual_estimada_cop), 0) AS gasto_mensual_prom_cop,
  ROUND(AVG(proporcion_presupuesto_pct), 1) AS pct_presupuesto_mensual
FROM public.participantes_neurofinanzas
GROUP BY categoria_gasto_hormiga
ORDER BY estudiantes DESC;`
  },
  {
    id: 'q2_obj1_brecha',
    label: '2. Obj.1 · Brecha Percepción vs. Realidad',
    sql: `SELECT
  tramo_presupuesto,
  COUNT(*) AS estudiantes,
  ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM public.participantes_neurofinanzas), 1) AS porcentaje_muestra,
  SUM(CASE WHEN percepcion_impacto IN ('leve_moderado', 'nulo') THEN 1 ELSE 0 END) AS perciben_impacto_leve,
  SUM(CASE WHEN brecha_percepcion_realidad = TRUE THEN 1 ELSE 0 END) AS casos_con_brecha_subestimacion
FROM public.participantes_neurofinanzas
GROUP BY tramo_presupuesto
ORDER BY estudiantes DESC;`
  },
  {
    id: 'q3_obj2_emocion_categoria',
    label: '3. Obj.2 · Gatillo Emocional × Categoría',
    sql: `SELECT
  emocion_detonante AS gatillo_emocional,
  categoria_gasto_hormiga AS producto_o_canal,
  COUNT(*) AS casos,
  ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM public.participantes_neurofinanzas), 1) AS porcentaje_muestra,
  ROUND(AVG(fuga_mensual_estimada_cop), 0) AS fuga_mensual_media_cop
FROM public.participantes_neurofinanzas
GROUP BY emocion_detonante, categoria_gasto_hormiga
ORDER BY casos DESC;`
  },
  {
    id: 'q4_obj2_sesgos_bienestar',
    label: '4. Obj.2 · Sesgos, Emociones y Bienestar',
    sql: `SELECT
  nivel_gasto_hormiga,
  COUNT(*) AS n,
  ROUND(AVG(sesgo_gratificacion_inmediata), 2) AS gratificacion_inmediata_1a5,
  ROUND(AVG(sesgo_presente), 2) AS sesgo_presente_1a5,
  ROUND(AVG(sesgo_aprobacion_social), 2) AS aprobacion_social_1a5,
  ROUND(AVG(gatillo_estres), 2) AS estres_1a5,
  ROUND(AVG(gatillo_ansiedad), 2) AS ansiedad_1a5,
  ROUND(AVG(gatillo_recompensa), 2) AS recompensa_1a5,
  ROUND(AVG(indice_bienestar_financiero), 1) AS bienestar_financiero_0a100
FROM public.participantes_neurofinanzas
GROUP BY nivel_gasto_hormiga
ORDER BY bienestar_financiero_0a100 ASC;`
  },
  {
    id: 'q5_obj2_fuente_ingreso',
    label: '5. Fuentes de Ingreso (Becas/Apoyo/Trabajo)',
    sql: `SELECT
  fuente_ingreso,
  COUNT(*) AS estudiantes,
  ROUND(AVG(ingreso_mensual_cop), 0) AS ingreso_prom_cop,
  ROUND(AVG(proporcion_presupuesto_pct), 1) AS pct_gasto_hormiga,
  ROUND(AVG(bf_estres_financiero), 2) AS estres_financiero_1a5,
  ROUND(AVG(bf_tranquilidad), 2) AS tranquilidad_1a5,
  ROUND(AVG(bf_capacidad_ahorro), 2) AS capacidad_ahorro_1a5,
  ROUND(AVG(indice_bienestar_financiero), 1) AS indice_bienestar_0a100
FROM public.participantes_neurofinanzas
GROUP BY fuente_ingreso
ORDER BY estudiantes DESC;`
  },
  {
    id: 'q6_obj3_autocontrol',
    label: '6. Obj.3 · Autocontrol (Límbico vs. Prefrontal)',
    sql: `SELECT
  estrategia_autocontrol,
  COUNT(*) AS estudiantes,
  ROUND(AVG(impulso_limbico_score), 1) AS impulso_limbico_0a100,
  ROUND(AVG(regulacion_prefrontal_score), 1) AS regulacion_prefrontal_0a100,
  ROUND(AVG(proporcion_presupuesto_pct), 1) AS pct_fuga_presupuesto,
  ROUND(AVG(indice_bienestar_financiero), 1) AS bienestar_percibido_0a100
FROM public.participantes_neurofinanzas
GROUP BY estrategia_autocontrol
ORDER BY bienestar_percibido_0a100 DESC;`
  },
  {
    id: 'q7_fase_cualitativa',
    label: '7. Submuestra Cualitativa (n = 12–15)',
    sql: `SELECT
  id,
  nivel_gasto_hormiga AS estrato_variacion,
  facultad,
  rango_edad,
  proporcion_presupuesto_pct AS pct_presupuesto,
  indice_bienestar_financiero AS bienestar_0a100,
  categoria_tematica,
  reflexion_posgasto
FROM public.participantes_neurofinanzas
WHERE candidato_fase_cualitativa = TRUE
ORDER BY nivel_gasto_hormiga ASC, proporcion_presupuesto_pct DESC
LIMIT 15;`
  },
  {
    id: 'q8_analisis_tematico',
    label: '8. Análisis Temático Emergente',
    sql: `SELECT
  categoria_tematica AS categoria_emergente,
  COUNT(*) AS menciones,
  ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM public.participantes_neurofinanzas), 1) AS porcentaje,
  ROUND(AVG(indice_bienestar_financiero), 1) AS bienestar_asociado_0a100
FROM public.participantes_neurofinanzas
GROUP BY categoria_tematica
ORDER BY menciones DESC;`
  },
  {
    id: 'q9_app_gastos_resumen',
    label: '9. Tabla 2 · Resumen App No Punitiva',
    sql: `SELECT
  categoria,
  cuadrante_russell,
  metodo_pago,
  total_transacciones,
  monto_total_cop,
  total_hormiga_cop,
  ticket_promedio_cop,
  arrepentimiento_medio_1a5
FROM public.vw_resumen_gastos_app
ORDER BY monto_total_cop DESC;`
  },
  {
    id: 'q10_app_transacciones',
    label: '10. Tabla 2 · Transacciones App No Punitiva',
    sql: `SELECT
  id,
  categoria,
  monto_cop,
  es_gasto_hormiga,
  emocion_label,
  cuadrante_russell,
  disparador_contexto,
  metodo_pago,
  arrepentimiento_24h,
  descripcion
FROM public.gastos_app_no_punitiva
ORDER BY creado_en DESC
LIMIT 20;`
  },
  {
    id: 'q11_experimento_escasez',
    label: '11. Microexperimento · Control vs. Escasez',
    sql: `SELECT
  experimento_condicion AS condicion_experimental,
  COUNT(*) AS n_muestra,
  SUM(CASE WHEN incluir_en_analisis = TRUE THEN 1 ELSE 0 END) AS n_reales_validos,
  ROUND(AVG(experimento_intencion_compra), 2) AS intencion_compra_media_1a7,
  SUM(CASE WHEN experimento_intencion_compra >= 5 THEN 1 ELSE 0 END) AS intencion_alta_5a7,
  ROUND(AVG(score_sesgos_cognitivos), 1) AS sesgos_cognitivos_0a100,
  ROUND(AVG(indice_bienestar_financiero), 1) AS bienestar_financiero_0a100
FROM public.participantes_neurofinanzas
WHERE (incluir_en_analisis = TRUE OR es_semilla = TRUE)
  AND experimento_condicion IN ('control', 'escasez')
GROUP BY experimento_condicion
ORDER BY intencion_compra_media_1a7 DESC;`
  },
  {
    id: 'q12_calidad_muestral',
    label: '12. Calidad Muestral (incluir_en_analisis)',
    sql: `SELECT
  incluir_en_analisis,
  cumple_criterios_inclusion,
  paso_control_atencion,
  sugerir_orientacion_bienestar,
  COUNT(*) AS participantes,
  ROUND(AVG(proporcion_presupuesto_pct), 1) AS pct_hormiga_medio,
  ROUND(AVG(indice_bienestar_financiero), 1) AS bienestar_medio_0a100
FROM public.participantes_neurofinanzas
GROUP BY
  incluir_en_analisis,
  cumple_criterios_inclusion,
  paso_control_atencion,
  sugerir_orientacion_bienestar
ORDER BY incluir_en_analisis DESC, participantes DESC;`
  }
];

export const PSYCHOLOGICAL_FACTORS = [
  {
    id: 1,
    name: 'Emoción y gasto',
    type: 'Afecto',
    evidence: 'Alta (Experimental)',
    authors: 'Cryder et al. (2008); Atalay & Meloy (2011); Lerner et al. (2015)',
    summary: 'El estado emocional modifica cuánto y en qué se gasta, incluso cuando la emoción es incidental al producto adquirido.',
    mechanism: 'La tristeza unida a la auto-focalización incrementa la disposición a pagar ("misery is not miserly") para reparar el estado afectivo.',
    manifestation: 'Café para "levantar el ánimo", domicilios nocturnos tras días difíciles, micro-compras por frustración.',
    variables: 'valence (-2..+2), arousal (1..5), emotion, trigger',
    limitations: 'Gran parte de estudios son en laboratorio con tareas artificiales. La extrapolación a montos cotidianos en Colombia es exploratoria.'
  },
  {
    id: 2,
    name: 'Regulación emocional',
    type: 'Afecto',
    evidence: 'Media (Marco Teórico)',
    authors: 'Gross (1998)',
    summary: 'Las personas intentan regular deliberadamente lo que sienten; las compras pequeñas operan como tácticas de regulación afectiva a corto plazo.',
    mechanism: 'Modelo de proceso: despliegue atencional, modificación situacional y reevaluación. El gasto actúa como válvula de recompensa o micro-alivio.',
    manifestation: 'Comprar un snack en el descanso para sobrellevar el estrés de una entrega académica.',
    variables: 'valence inicial, valence_after diferida a 24h, cálculo de delta de reparación del ánimo',
    limitations: 'La motivación reguladora se infiere empíricamente en el check-in, no se observa directamente a nivel intrapsíquico.'
  },
  {
    id: 3,
    name: 'Sesgo de presente y gratificación inmediata',
    type: 'Tiempo',
    evidence: 'Alta',
    authors: 'Laibson (1997); Thaler & Shefrin (1981)',
    summary: 'Sobrevaloración desproporcionada de las recompensas inmediatas (sistema límbico) frente a la planificación futura (corteza prefrontal).',
    mechanism: 'Conflicto neurocognitivo entre la recompensa dopaminérgica inmediata ante descuentos/novedad y el autocontrol previsor.',
    manifestation: 'Racionalización constante: "Hoy me doy el gusto de este antojo, a partir del lunes sí ahorro".',
    variables: 'sesgo_presente, sesgo_gratificacion_inmediata, planned = false',
    limitations: 'El instrumento mide propensión conductual autorreportada, no parámetros formales de descuento intertemporal (beta, delta).'
  },
  {
    id: 4,
    name: 'Brecha caliente–frío (Hot-Cold Empathy Gap)',
    type: 'Tiempo / Estado visceral',
    evidence: 'Alta (Experimental)',
    authors: 'Loewenstein (1996); Ariely & Loewenstein (2006)',
    summary: 'En estado frío (calmado), los estudiantes subestiman cómo actuarán al hallarse en un estado caliente (estrés, ansiedad, hambre, ofertas).',
    mechanism: 'Activación límbica rápida seguida de reflexión cognitiva posterior con aparición de culpa o ambivalencia.',
    manifestation: 'Planificar no gastar en el día, pero ceder ante promociones digitales o antojos al salir agotado de parciales.',
    variables: 'Check-in en caliente (v, a) contrastado con check-in en frío a las 24 horas (regret, valence_after)',
    limitations: 'Originalmente probado en impulsos primarios; se aplica al comportamiento de compras de bajo monto.'
  },
  {
    id: 5,
    name: 'Contabilidad mental y brecha percepción-realidad',
    type: 'Cognición',
    evidence: 'Alta',
    authors: 'Thaler (1985)',
    summary: 'Los desembolsos menores se clasifican subjetivamente como irrelevantes ("leve o moderado"), ocultando su erosión acumulativa del 10% al 35% del ingreso.',
    mechanism: 'Enmarcado de transacción: los montos pequeños se debitan de una cuenta mental "menor", invisibilizando la suma mensual.',
    manifestation: '"Son solo $4.000 pesos de café o snack, no afectan mi capacidad de ahorro", repetido 20 veces al mes.',
    variables: 'proporcion_presupuesto_pct, percepcion_impacto, brecha_percepcion_realidad',
    limitations: 'Depende de la precisión en estimar o registrar todos los micropagos cotidianos.'
  },
  {
    id: 6,
    name: 'Dolor de pagar (Pain of Paying)',
    type: 'Cognición / Método de pago',
    evidence: 'Media–alta',
    authors: 'Prelec & Loewenstein (1998); Rick et al. (2008)',
    summary: 'El acto de desprenderse de dinero genera fricción conductual que disminuye drásticamente en pagos digitales sin contacto.',
    mechanism: 'Desacoplamiento temporal y sensorial: pagar con QR, billeteras digitales o un clic suprime la señal prefrontal de pérdida.',
    manifestation: 'Gastar con mayor ligereza en Nequi, Daviplata o apps de compras online que entregando billetes físicos.',
    variables: 'paymentMethod (Efectivo vs. Nequi, Daviplata, Tarjeta)',
    limitations: 'Las escalas completas tightwad-spendthrift requieren validación psicométrica contextual en universitarios hispanohablantes.'
  },
  {
    id: 7,
    name: 'Encuadre no punitivo (Framing)',
    type: 'Cognición',
    evidence: 'Alta',
    authors: 'Kahneman & Tversky (1979); Tversky & Kahneman (1981)',
    summary: 'Traducir microgastos aislados a proporciones claras del presupuesto mensual visibiliza el impacto real sin inducir vergüenza.',
    mechanism: 'Reencuadre cognitivo: pasar de montos sueltos a equivalencias mensuales/anuales con retroalimentación compasiva.',
    manifestation: 'Visualizar que pequeños gastos suman más del 10% del apoyo familiar o beca activa la autorregulación prefrontal.',
    variables: 'fuga_mensual_estimada_cop, fuga_anual_estimada_cop, proporcion_presupuesto_pct',
    limitations: 'El encuadre debe ser estrictamente educativo y no punitivo para evitar que el estudiante abandone el seguimiento.'
  },
  {
    id: 8,
    name: 'Autocontrol y "Agotamiento del ego"',
    type: 'Rasgo / Estado',
    evidence: 'Mixta (Hipótesis disputada)',
    authors: 'Baumeister et al. (1998); Hagger et al. (2016)',
    summary: 'Capacidad de postergar la gratificación inmediata, tradicionalmente teorizada como un recurso fisiológico agotable.',
    mechanism: 'REPLICACIÓN RELEVANTE: El estudio multilab preregistrado de Hagger et al. (2016, 23 laboratorios) no halló efecto consistente de agotamiento del ego. Se presenta como hipótesis disputada sin algoritmos prescriptivos sobre ella.',
    manifestation: 'Mayor propensión a compras impulsivas al final de jornadas académicas intensas por fatiga general y búsqueda de recompensa.',
    variables: 'timestamp nocturno, gatillo_estres, gatillo_recompensa',
    limitations: 'Transparencia científica total: no se asume el modelo de recurso biológico agotable como un hecho probado.'
  },
  {
    id: 9,
    name: 'Estrés financiero, cortisol y ancho de banda cognitivo',
    type: 'Contexto socioeconómico / Neurobiología',
    evidence: 'Media–alta',
    authors: 'Mani et al. (2013); Mullainathan & Shafir (2013)',
    summary: 'Administrar ingresos limitados (becas, apoyos familiares, trabajos parciales) bajo estrés financiero eleva el cortisol y reduce la claridad decisional.',
    mechanism: 'El estrés crónico afecta memoria de trabajo, concentración académica y control ejecutivo prefrontal, perpetuando el ciclo impulsivo.',
    manifestation: 'Evitar abrir la app bancaria por ansiedad y recurrir a pequeños gastos como alivio emocional inmediato.',
    variables: 'bf_estres_financiero, fuente_ingreso, indice_bienestar_financiero',
    limitations: 'El nivel de estrés se evalúa mediante escala percibida no clínica; no se toman biomarcadores salivales de cortisol.'
  },
  {
    id: 10,
    name: 'Impulsividad y compra impulsiva en Generación Z',
    type: 'Rasgo / Estado',
    evidence: 'Media–alta',
    authors: 'Rook (1987); Verplanken & Herabadi (2001)',
    summary: 'Decisiones financieras rápidas basadas en emoción ante estímulos digitales, seguidas de reflexión cognitiva posterior.',
    mechanism: 'Concurrencia de gatillos promocionales (descuentos, novedad) con activación afectiva antes de evaluar el presupuesto.',
    manifestation: 'Microcompras online nocturnas o antojos no planeados activados por notificaciones y ofertas relámpago.',
    variables: 'planned = false, impulso_limbico_score, categoria_gasto_hormiga',
    limitations: 'La plataforma caracteriza patrones conductuales situacionales, jamás diagnostica trastornos de control de impulsos.'
  },
  {
    id: 11,
    name: 'Aprobación social y FOMO (Fear of Missing Out)',
    type: 'Social / Grupal',
    evidence: 'Media',
    authors: 'Bearden & Etzel (1982); Przybylski et al. (2013)',
    summary: 'Sesgo cognitivo-social donde el consumo busca integración grupal y evita el costo interpersonal de rechazar planes.',
    mechanism: 'Sensibilidad del sistema de recompensa juvenil a la validación de pares en entornos universitarios.',
    manifestation: 'Aceptar cafés, domicilios o salidas fuera de presupuesto para no quedar excluido del grupo de estudio.',
    variables: 'sesgo_aprobacion_social, trigger = social/amigos',
    limitations: 'Se articula con la fase cualitativa para comprender significados relacionales en estudiantes locales.'
  },
  {
    id: 12,
    name: 'Hábito y fricciones cognitivas',
    type: 'Conducta',
    evidence: 'Alta',
    authors: 'Wood & Neal (2007); Fogg (2009); Gollwitzer (1999)',
    summary: 'Introducir micro-pausas deliberadas interrumpe el bucle automático estímulo–impulso–pago y reactiva la corteza prefrontal.',
    mechanism: 'Las intenciones de implementación y pausas de 10 segundos reducen la velocidad impulsiva sin prohibir el disfrute.',
    manifestation: 'Pausa consciente antes de confirmar una compra no planeada o separar bolsillos específicos.',
    variables: 'estrategia_autocontrol, regulacion_prefrontal_score, recurrencia 7d',
    limitations: 'Requiere acompañamiento educativo no punitivo para sostenerse en el tiempo.'
  },
  {
    id: 13,
    name: 'Continuidad con el Yo futuro y planificación',
    type: 'Tiempo / Identidad',
    evidence: 'Media',
    authors: 'Hershfield et al. (2011)',
    summary: 'Una mayor conexión con el yo futuro fortalece la planificación financiera y amortigua el sesgo de presente.',
    mechanism: 'Representar metas académicas o personales concretas activa redes prefrontales de prospección episódica.',
    manifestation: 'Conectar la reducción gradual del gasto hormiga con un fondo de tranquilidad o proyecto semestral.',
    variables: 'bf_planificacion_futura, meta_personal_tipo, meses_retraso_meta',
    limitations: 'Los efectos de largo plazo requieren diseños longitudinales más allá de una medición transversal.'
  },
  {
    id: 14,
    name: 'Entorno de consumo digital hiperestimulado',
    type: 'Entorno digital',
    evidence: 'Media (Fuerte en medios de pago)',
    authors: 'Soman (2001); Raghubir & Srivastava (2008)',
    summary: 'Suscripciones automáticas, compras en un clic y algoritmos promocionales explotan sesgos de gratificación inmediata.',
    mechanism: 'Reducción extrema de fricción transaccional combinada con estímulos de urgencia y escasez artificial.',
    manifestation: 'Micro-suscripciones olvidadas, apps de movilidad y pedidos por impulso desde el celular.',
    variables: 'Suscripciones digitales, Compras online / Microcompras, interfaz 0% saturación',
    limitations: 'La investigación hispanohablante sobre neurofinanzas digitales en universitarios aún está en consolidación.'
  },
  {
    id: 15,
    name: 'Transición a la autonomía financiera universitaria',
    type: 'Contexto educativo',
    evidence: 'Alta relevancia aplicada',
    authors: 'Lusardi & Mitchell (2014); Literatura Neurofinanciera Universitaria',
    summary: 'Etapa crítica (18–25 años) donde se administran primeros ingresos limitados y se consolidan hábitos financieros adultos.',
    mechanism: 'Tensión constante entre mantener el control presupuestal y preservar espacios legítimos de disfrute personal.',
    manifestation: 'Culpa posgasto y rechazo hacia hojas de presupuesto rígidas o moralizantes ("deberías ahorrar").',
    variables: 'rango_edad (18-25), fuente_ingreso, indice_bienestar_financiero, reflexion_posgasto',
    limitations: 'Muestreo por conveniencia (N = 250–300); hallazgos orientados a diseño de intervenciones universitarias.'
  }
];

let standIncludeSeed = true;
let standOnlyValidSample = false;
let standAutoRefreshTimer = null;
let lastConclText = '';
let expoCallbacks = {};

export function initExpoView(options = {}) {
  expoCallbacks = options || {};
  const container = document.getElementById('expo-view-mount');
  if (!container) return;

  renderExpoShell(container);
  setupExpoInteractivity(container);

  initQrAndNetworkUrl(container);
  refreshStandDashboard();
  executeSqlQueryInConsole(SQL_PRESET_QUERIES[0].sql);

  store.subscribe((expenses) => {
    updateExpoContent(expenses);
  });
}

/** Muestra la etiqueta de "datos de demostración" mientras el panel incluya la muestra piloto. */
function updateDemoBadge(container) {
  const badge = container.querySelector('#expo-demo-badge');
  if (badge) badge.hidden = !standIncludeSeed;
}

function renderExpoShell(container) {
  const adminKeyParam = encodeURIComponent(getAdminKey());
  container.innerHTML = `
    <!-- HERO INSTITUCIONAL DEL DASHBOARD ADMINISTRATIVO -->
    <div class="expo-hero">
      <div class="hero-content">
        <span class="hero-tag">Panel docente y laboratorio SQL · Contaduría Pública + Psicología del Consumidor</span>
        <h1 class="expo-hero-title">Neurofinanzas del gasto hormiga</h1>
        <p class="hero-desc">
          Monitoreo en tiempo real del <strong>Cuestionario QR</strong> (<code>public.participantes_neurofinanzas</code>) y de la <strong>App de Seguimiento No Punitivo</strong> (<code>public.gastos_app_no_punitiva</code>), con regresión múltiple y conexión a PostgreSQL. Estudiantes de pregrado de 18 a 25 años.
        </p>
        <div class="minds-equation-pill">
          <span>SESGOS COGNITIVOS + EMOCIONES</span>
          <span>→</span>
          <span>COMPRA IMPULSIVA (GASTO HORMIGA)</span>
          <span>→</span>
          <span>BIENESTAR FINANCIERO PERCIBIDO</span>
        </div>
      </div>
      <div class="hero-meta">
        <span class="badge-institution">Universidad de San Buenaventura</span>
        <span class="badge-faculty">Contaduría Pública · Psicología del Consumidor · Sede Bogotá 2026</span>
        <span id="expo-demo-badge" class="expo-demo-badge">Incluye datos de demostración (muestra piloto)</span>
        <button id="stnd-btn-open-wizard" class="btn btn-primary btn-sm" type="button" style="margin-top: 6px;">
          Abrir Cuestionario QR
        </button>
        <button id="btn-expo-reset-seed" class="expo-reset-link" type="button" title="Solo afecta los datos del simulador guardados en este navegador">
          Restablecer simulador (solo este navegador)
        </button>
      </div>
      <svg class="expo-hero-ant" viewBox="0 -26 200 156" width="96" height="75" aria-hidden="true">
        <g class="ant-legs ant-legs-a">
          <line x1="48" y1="62" x2="36" y2="96"/><line x1="92" y1="62" x2="104" y2="96"/><line x1="70" y1="62" x2="70" y2="98"/>
        </g>
        <g class="ant-legs ant-legs-b">
          <line x1="48" y1="62" x2="60" y2="96"/><line x1="92" y1="62" x2="80" y2="96"/><line x1="70" y1="62" x2="58" y2="98"/>
        </g>
        <ellipse class="ant-body" cx="42" cy="58" rx="30" ry="22"/>
        <ellipse class="ant-body" cx="92" cy="58" rx="20" ry="16"/>
        <circle class="ant-body" cx="132" cy="52" r="18"/>
        <path class="ant-antenna" d="M140 38 Q 156 14 170 18"/>
        <path class="ant-antenna" d="M134 36 Q 146 8 158 6"/>
        <g class="ant-coin" transform="translate(70 6)">
          <circle r="28"/>
          <text text-anchor="middle" dy="12">$</text>
        </g>
      </svg>
    </div>

    <!-- 1. ESTACIÓN DE CAPTURA EN VIVO: CÓDIGO QR + AVANCE MUESTRAL -->
    <section>
      <div class="section-header">
        <div>
          <h2 class="section-title">1. Captura Móvil QR en Vivo y Progreso Muestral (SQL / PostgreSQL)</h2>
          <p class="section-subtitle">Los estudiantes (18–25 años) escanean el QR desde su celular, responden las 3 escalas (~2 min) y alimentan la base de datos en tiempo real</p>
        </div>
        <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
          <span id="pg-status-badge" class="hypothesis-status-badge">SQL Local Activo</span>
          <button id="stnd-btn-refresh-now" class="btn btn-outline btn-sm" type="button">Actualizar Panel</button>
        </div>
      </div>

      <div class="stand-live-banner">
        <div class="stand-qr-card">
          <div id="qr-svg-container" class="stand-qr-svg-mount" aria-label="Código QR del instrumento Neurofinanzas del gasto hormiga"></div>
          <span class="stand-qr-caption">Escanea con tu celular</span>
          <span style="font-size: 0.68rem; color: #404040;">Instrumento Neurofinanzas (2 min)</span>
        </div>

        <div class="stand-live-controls">
          <div class="stand-sample-progress-box">
            <div style="display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px;">
              <div>
                <span style="font-size: 0.76rem; font-weight: 700; text-transform: uppercase; color: var(--text-muted);">Avance Fase Cuantitativa (Meta N = 250–300) y Submuestra Cualitativa (n = 12–15)</span>
                <div id="stnd-sample-headline" class="mono" style="font-size: 1.45rem; font-weight: 800; color: var(--text-primary); margin-top: 2px;">N = 0 / 250–300</div>
              </div>
              <div id="stnd-sample-breakdown" class="mono" style="font-size: 0.75rem; color: var(--text-secondary);">
                Reales: 0 · Piloto: 0 · Cualitativos (Máx. Variación): 0/15 · PostgreSQL: 0
              </div>
            </div>
            <div class="stand-progress-track">
              <div id="stnd-sample-bar" class="stand-progress-fill" style="width: 0%;"></div>
            </div>
          </div>

          <div>
            <label class="form-label" for="qr-target-url-input" style="font-size: 0.76rem; color: var(--text-secondary);">
              URL codificada en el QR (Red Wi-Fi local automática o dominio HTTPS público para datos móviles 4G/5G):
            </label>
            <div class="stand-url-bar" style="margin-top: 4px;">
              <input id="qr-target-url-input" type="text" class="stand-url-input" value="http://localhost:3000/?modo=stand">
              <button id="qr-btn-regenerate" class="btn btn-secondary btn-sm" type="button">Generar QR</button>
              <button id="qr-btn-copy-url" class="btn btn-outline btn-sm" type="button">Copiar Link</button>
            </div>
            <div id="qr-lan-hint" style="font-size: 0.74rem; color: var(--text-muted); margin-top: 6px; line-height: 1.4;">
              Detectando dirección IP de red local para celulares...
            </div>
          </div>

          <div style="display: flex; gap: 18px; flex-wrap: wrap; align-items: center; padding-top: 4px;">
            <label style="display: inline-flex; align-items: center; gap: 8px; font-size: 0.82rem; color: var(--text-primary); cursor: pointer;">
              <input type="checkbox" id="stnd-include-seed-toggle" checked>
              <span>Incluir muestra piloto universitaria (20 casos calibrados) en gráficos y regresión</span>
            </label>
            <label style="display: inline-flex; align-items: center; gap: 8px; font-size: 0.82rem; color: var(--text-primary); cursor: pointer;">
              <input type="checkbox" id="stnd-only-valid-toggle">
              <span>Filtrar solo muestra válida (<code>incluir_en_analisis = true</code>: pregrado 18–25 + control de atención)</span>
            </label>
            <label style="display: inline-flex; align-items: center; gap: 8px; font-size: 0.82rem; color: var(--text-secondary); cursor: pointer;">
              <input type="checkbox" id="stnd-auto-refresh-toggle" checked>
              <span>Modo pantalla en vivo (refrescar cada 5 s)</span>
            </label>
          </div>
        </div>
      </div>
    </section>

    <!-- 2. KPIs NEUROFINANCIEROS + CONCLUSIONES AUTOMÁTICAS POR OBJETIVO -->
    <section>
      <div class="section-header">
        <div>
          <h2 class="section-title">2. Indicadores Neurofinancieros y Hallazgos Ejecutivos (Objetivos 1, 2 y 3)</h2>
          <p class="section-subtitle">Contraste directo de la muestra recolectada en <code>public.participantes_neurofinanzas</code> frente a los referentes empíricos</p>
        </div>
        <button id="stnd-btn-copy-conclusions" class="btn btn-outline btn-sm" type="button">Copiar Conclusiones</button>
      </div>

      <div class="expo-analytics-grid">
        <div class="expo-stat-card">
          <span class="expo-stat-title">Bienestar Financiero Percibido</span>
          <span id="kpi-bienestar-fin" class="expo-stat-value">0 / 100</span>
          <span id="kpi-bienestar-sub" class="expo-stat-desc">Estrés fin., tranquilidad, ahorro y planificación</span>
        </div>
        <div class="expo-stat-card">
          <span class="expo-stat-title">Obj. 1 · % Presupuesto en Hormiga</span>
          <span id="kpi-prop-presup" class="expo-stat-value">0%</span>
          <span id="kpi-tramo-sub" class="expo-stat-desc">Ref. literatura: 71,7% gasta entre 5% y 9%</span>
        </div>
        <div class="expo-stat-card">
          <span class="expo-stat-title">Obj. 1 · Superan Umbral &gt; 10%</span>
          <span id="kpi-supera-diez" class="expo-stat-value">0%</span>
          <span class="expo-stat-desc">Ref. literatura: 28,2% supera el 10% del ingreso</span>
        </div>
        <div class="expo-stat-card">
          <span class="expo-stat-title">Brecha Percepción–Realidad</span>
          <span id="kpi-brecha-perc" class="expo-stat-value">0%</span>
          <span id="kpi-brecha-sub" class="expo-stat-desc">Ref. literatura: 64,5% percibe impacto leve/moderado</span>
        </div>
        <div class="expo-stat-card">
          <span class="expo-stat-title">Balance Límbico vs. Prefrontal</span>
          <span id="kpi-balance-neuro" class="expo-stat-value">0 vs 0</span>
          <span class="expo-stat-desc">Impulso emocional/sesgos vs. Autorregulación</span>
        </div>
        <div class="expo-stat-card">
          <span class="expo-stat-title">Erosión Anual Promedio</span>
          <span id="kpi-fuga-anual" class="expo-stat-value">$ 0</span>
          <span id="kpi-fuga-total-sub" class="expo-stat-desc">Proyección anualizada por estudiante</span>
        </div>
      </div>

      <div id="stnd-conclusions-mount" class="stand-conclusions-list"></div>
    </section>

    <!-- 2B. CONTROL DE CALIDAD MUESTRAL Y MICROEXPERIMENTO DE ESCASEZ -->
    <section>
      <div class="section-header">
        <div>
          <h2 class="section-title">2B. Calidad de Datos (<code>incluir_en_analisis</code>) y Microexperimento Entre Sujetos (Control vs. Escasez)</h2>
          <p class="section-subtitle">Criterios de inclusión (pregrado 18–25 años), 2 ítems de atención verificados, remisión preventiva a Bienestar Universitario y prueba experimental de urgencia ("Solo hoy · quedan 3 unidades")</p>
        </div>
      </div>

      <div class="expo-analytics-grid" style="margin-bottom: 16px;">
        <div class="expo-stat-card">
          <span class="expo-stat-title">Muestra Válida (<code>incluir_en_analisis</code>)</span>
          <span id="qc-valid-count" class="expo-stat-value">0 / 0</span>
          <span id="qc-valid-pct" class="expo-stat-desc">0% cumple criterios + control de atención</span>
        </div>
        <div class="expo-stat-card">
          <span class="expo-stat-title">Criterio Inclusión (Pregrado 18–25)</span>
          <span id="qc-inclusion-count" class="expo-stat-value">0</span>
          <span id="qc-excluded-sub" class="expo-stat-desc">Excluidos del análisis formal: 0</span>
        </div>
        <div class="expo-stat-card">
          <span class="expo-stat-title">Control Atención (2 Ítems Verificados)</span>
          <span id="qc-attention-count" class="expo-stat-value">0</span>
          <span class="expo-stat-desc">Ítem 1 = 2 ("Rara vez") · Ítem 2 = 4 ("Con frecuencia")</span>
        </div>
        <div class="expo-stat-card">
          <span class="expo-stat-title">Orientación Bienestar Universitario</span>
          <span id="qc-wellbeing-count" class="expo-stat-value">0</span>
          <span class="expo-stat-desc">Activada por estrés financiero alto (≥ 4/5 o índice ≤ 35)</span>
        </div>
      </div>

      <div class="stand-two-col">
        <div class="stand-panel-box">
          <div>
            <h3 class="stand-panel-title">Microexperimento Entre Sujetos: Condición Control vs. Condición Escasez/Urgencia</h3>
            <p class="stand-panel-sub">Comparación de intención de compra (escala 1 a 7) ante un mismo producto (café + croissant, $ 9.500 COP) sin aviso vs. con aviso "Solo hoy · quedan 3 unidades"</p>
          </div>
          <div id="stnd-experiment-svg-mount"></div>
        </div>

        <div class="stand-panel-box">
          <div>
            <h3 class="stand-panel-title">Desglose Experimental y Auditoría Metodológica</h3>
            <p class="stand-panel-sub">Efecto de escasez/urgencia sobre la intención de compra y trazabilidad de criterios de calidad</p>
          </div>
          <div id="stnd-experiment-summary-mount"></div>
        </div>
      </div>
    </section>

    <!-- 3. MONITOREO SQL DE LA TABLA 2: GASTOS APP NO PUNITIVA (5 KPIS CONSOLIDADOS) -->
    <section>
      <div class="section-header">
        <div>
          <h2 class="section-title">3. Monitoreo en Vivo — Tabla 2: App de Seguimiento No Punitivo (<code>public.gastos_app_no_punitiva</code>)</h2>
          <p class="section-subtitle">Métricas empíricas en tiempo real sincronizadas con SQLite y PostgreSQL: Fricción cognitiva, pausa prefrontal y regulación afectiva</p>
        </div>
      </div>

      <div class="expo-analytics-grid" style="margin-bottom: 16px;">
        <div class="expo-stat-card">
          <span class="expo-stat-title">Total Transacciones en SQL</span>
          <span id="sql-app-total-count" class="expo-stat-value">0</span>
          <span id="sql-app-count-sub" class="expo-stat-desc">0 hormiga · 0 planificados</span>
        </div>
        <div class="expo-stat-card">
          <span class="expo-stat-title">Gasto Hormiga (H)</span>
          <span id="sql-app-ant-cop" class="expo-stat-value">$ 0</span>
          <span id="sql-app-total-cop-sub" class="expo-stat-desc">Suma de compras ≤ $ 20.000 no planificadas</span>
        </div>
        <div class="expo-stat-card">
          <span class="expo-stat-title">Índice Gasto Emocional (IGE)</span>
          <span id="sql-app-ige-pct" class="expo-stat-value">0%</span>
          <span class="expo-stat-desc">Proporción de H ejecutado bajo malestar afectivo</span>
        </div>
        <div class="expo-stat-card">
          <span class="expo-stat-title">Costo Arrepentimiento (CA)</span>
          <span id="sql-app-regret-cop" class="expo-stat-value">$ 0</span>
          <span id="sql-app-regret-sub" class="expo-stat-desc">Reflexión cognitiva posgasto ≥ 4/5 a las 24h</span>
        </div>
        <div class="expo-stat-card">
          <span class="expo-stat-title">Regulación Emocional (Δ̄)</span>
          <span id="expo-stat-delta" class="expo-stat-value">--</span>
          <span class="expo-stat-desc">Cambio afectivo medio (valence_after - valence)</span>
        </div>
      </div>

      <div class="stand-two-col">
        <div class="stand-panel-box">
          <div>
            <h3 class="stand-panel-title">Gráfico SVG en Tiempo Real: Monto por Categoría (<code>gastos_app_no_punitiva</code>)</h3>
            <p class="stand-panel-sub">Distribución acumulada de transacciones enviadas desde la App No Punitiva</p>
          </div>
          <div id="sql-app-category-svg-mount"></div>
        </div>

        <div class="stand-panel-box">
          <div>
            <h3 class="stand-panel-title">Últimas Transacciones Sincronizadas en SQL (<code>gastos_app_no_punitiva</code>)</h3>
            <p class="stand-panel-sub">Registros recientes persistidos en el motor relacional</p>
          </div>
          <div id="sql-app-recent-mount" style="max-height: 250px; overflow-y: auto;"></div>
        </div>
      </div>
    </section>

    <!-- 4. MODELO CORRELACIONAL Y REGRESIÓN MÚLTIPLE + CRUCES ANALÍTICOS -->
    <section>
      <div class="section-header">
        <div>
          <h2 class="section-title">4. Análisis Cuantitativo (Regresión Múltiple) y Fase Cualitativa Secuencial</h2>
          <p class="section-subtitle">Peso predictivo de sesgos cognitivos y emociones sobre el bienestar financiero + submuestra cualitativa de máxima variación</p>
        </div>
      </div>

      <div class="stand-two-col">
        <div class="stand-panel-box">
          <div>
            <h3 class="stand-panel-title">Modelo Predictivo (Objetivo 2): Correlación y Regresión Múltiple</h3>
            <p class="stand-panel-sub">Variable dependiente Y: Índice de Bienestar Financiero Percibido (0–100)</p>
          </div>
          <div id="stnd-regression-mount"></div>
        </div>

        <div class="stand-panel-box">
          <div>
            <h3 class="stand-panel-title">Escalas Psicométricas Promedio (Likert 1 a 5)</h3>
            <p class="stand-panel-sub">Sesgos cognitivos financieros, gatillos emocionales y dimensiones de bienestar</p>
          </div>
          <div id="stnd-scales-mount"></div>
        </div>
      </div>

      <div class="stand-two-col" style="margin-top: 20px;">
        <div class="stand-panel-box">
          <div>
            <h3 class="stand-panel-title">Objetivo 1: Patrones por Categoría de Gasto Hormiga</h3>
            <p class="stand-panel-sub">Café, snacks, transporte, suscripciones y compras online (frecuencia, ticket y % ingreso)</p>
          </div>
          <div id="stnd-categories-sql-mount"></div>
        </div>

        <div class="stand-panel-box">
          <div>
            <h3 class="stand-panel-title">Objetivo 2: Gatillo Emocional × Categoría de Gasto</h3>
            <p class="stand-panel-sub">¿Qué consumen los universitarios cuando experimentan estrés, tristeza, ansiedad o búsqueda de recompensa?</p>
          </div>
          <div id="stnd-emotion-product-mount"></div>
        </div>
      </div>

      <div class="stand-two-col" style="margin-top: 20px;">
        <div class="stand-panel-box">
          <div>
            <h3 class="stand-panel-title">Perfiles Neurofinancieros y Estrategias de Autocontrol (Obj. 3)</h3>
            <p class="stand-panel-sub">Distribución conductual y relación de cada estrategia con el bienestar financiero</p>
          </div>
          <div id="stnd-profiles-mount"></div>
          <div style="margin-top: 10px; padding-top: 12px; border-top: 1px solid var(--border-subtle);">
            <h4 class="stand-panel-title" style="font-size: 0.9rem;">Bienestar según Estrategia de Autocontrol</h4>
            <div id="stnd-strategies-mount" style="margin-top: 8px;"></div>
          </div>
        </div>

        <div class="stand-panel-box">
          <div>
            <h3 class="stand-panel-title">Fuentes de Ingreso Universitario y Categorías Temáticas Emergentes</h3>
            <p class="stand-panel-sub">Becas, apoyo familiar y trabajo parcial + codificación abierta para fase cualitativa</p>
          </div>
          <div id="stnd-income-sources-mount"></div>
          <div style="margin-top: 10px; padding-top: 12px; border-top: 1px solid var(--border-subtle);">
            <h4 class="stand-panel-title" style="font-size: 0.9rem;">Categorías Emergentes (Análisis Temático Preliminar)</h4>
            <div id="stnd-themes-mount" style="margin-top: 8px;"></div>
          </div>
        </div>
      </div>

      <div style="margin-top: 20px;">
        <div style="display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px; margin-bottom: 10px;">
          <h3 class="stand-panel-title">Fase 2 Cualitativa: Submuestra de Máxima Variación (12–15 casos: Bajo, Medio y Alto Gasto Hormiga)</h3>
          <span class="stand-panel-sub">Insumo directo para entrevistas semiestructuradas sobre función emocional del gasto y barreras de autocontrol</span>
        </div>
        <div id="stnd-voices-mount" class="stand-voices-grid"></div>
      </div>
    </section>

    <!-- 5. CONSOLA SQL INTERACTIVA + CONECTOR POSTGRESQL (SUPABASE) -->
    <section>
      <div class="section-header">
        <div>
          <h2 class="section-title">5. Laboratorio de Consultas SQL y Conexión PostgreSQL (Supabase)</h2>
          <p class="section-subtitle">Ejecuta consultas SQL sobre <code>public.participantes_neurofinanzas</code> y <code>public.gastos_app_no_punitiva</code></p>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <a id="sql-export-dump-link" href="/api/sql/export.sql?adminKey=${adminKeyParam}" class="btn btn-primary btn-sm" style="text-decoration: none;">Descargar Dump .SQL (PostgreSQL)</a>
          <a id="sql-export-csv-link" href="/api/sql/export.csv?adminKey=${adminKeyParam}" class="btn btn-outline btn-sm" style="text-decoration: none;">Exportar Dataset .CSV</a>
        </div>
      </div>

      <div class="sql-lab-card">
        <div>
          <span style="font-size: 0.78rem; font-weight: 700; text-transform: uppercase; color: var(--text-muted); display: block; margin-bottom: 8px;">
            10 Consultas SQL oficiales (Cuestionario QR + App No Punitiva):
          </span>
          <div id="sql-presets-mount" class="sql-presets-bar"></div>
        </div>

        <textarea id="sql-editor-input" class="sql-editor-textarea" spellcheck="false"></textarea>

        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;">
          <div style="display: flex; gap: 10px; align-items: center;">
            <button id="sql-btn-execute" class="btn btn-primary sql-run-btn" type="button">Ejecutar Consulta SQL</button>
            <span id="sql-query-meta" class="mono" style="font-size: 0.78rem; color: var(--text-secondary);">Listo para consultar</span>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button id="stnd-btn-clear-seed" class="btn btn-outline btn-sm" type="button" title="Deja en 0 los datos semilla para iniciar recolección real desde cero">
              Limpiar Piloto (Iniciar Recolección en 0)
            </button>
            <button id="stnd-btn-restore-seed" class="btn btn-outline btn-sm" type="button">
              Restaurar Muestra Piloto
            </button>
          </div>
        </div>

        <div id="sql-error-banner" class="hidden" style="padding: 10px 14px; border: 1px solid var(--border-strong); background-color: var(--bg-primary); font-family: var(--font-mono); font-size: 0.8rem; color: var(--text-primary);"></div>

        <div class="sql-results-scroll">
          <table id="sql-results-table" class="sql-results-table">
            <thead><tr><th>Ejecuta una consulta SQL para visualizar resultados</th></tr></thead>
            <tbody></tbody>
          </table>
        </div>

        <!-- CONFIGURADOR POSTGRESQL SUPABASE -->
        <details class="pg-config-box">
          <summary style="cursor: pointer; font-weight: 700; font-size: 0.92rem; color: var(--text-primary);">
            Configurar Base de Datos PostgreSQL en la Nube Gratuita (Supabase) — Guía Rápida
          </summary>
          <div style="margin-top: 12px; display: flex; flex-direction: column; gap: 12px; font-size: 0.84rem; color: var(--text-secondary); line-height: 1.5;">
            <p>
              La aplicación guarda cada respuesta y cada gasto automáticamente en su motor SQL local y permite exportar el archivo <code>.sql</code> estándar para PostgreSQL.
              Si además deseas sincronización en vivo con <strong>PostgreSQL en la nube (Supabase Free Tier)</strong> para consultar desde <strong>Supabase SQL Editor, pgAdmin o DBeaver</strong>:
            </p>
            <ol style="padding-left: 20px; display: flex; flex-direction: column; gap: 4px;">
              <li>Crea un proyecto gratis en <code>supabase.com</code> → abre <strong>SQL Editor</strong> → pega <code>sql/postgresql_supabase_setup.sql</code> (botón abajo) y pulsa <strong>Run</strong>.</li>
              <li>En Supabase ve a <strong>Project Settings → API</strong> y copia tu <code>Project URL</code> y tu clave <code>anon public</code>.</li>
              <li>Pégalas abajo y pulsa <strong>Guardar y Probar Conexión PostgreSQL</strong>.</li>
            </ol>

            <div class="pg-inputs-grid">
              <div>
                <label class="form-label" for="pg-url-input">SUPABASE_URL (Project URL)</label>
                <input id="pg-url-input" type="url" class="form-input mono" placeholder="https://tu-proyecto.supabase.co">
              </div>
              <div>
                <label class="form-label" for="pg-key-input">SUPABASE_ANON_KEY (anon public key)</label>
                <input id="pg-key-input" type="password" class="form-input mono" placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6...">
              </div>
            </div>

            <div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: center;">
              <button id="pg-btn-save-test" class="btn btn-primary btn-sm" type="button">Guardar y Probar Conexión PostgreSQL</button>
              <button id="pg-btn-sync-pending" class="btn btn-secondary btn-sm" type="button">Sincronizar Registros Pendientes</button>
              <button id="pg-btn-copy-ddl" class="btn btn-outline btn-sm" type="button">Copiar Script SQL de Creación (DDL)</button>
            </div>
            <div id="pg-feedback-msg" class="mono" style="font-size: 0.78rem; color: var(--text-primary);"></div>
          </div>
        </details>
      </div>
    </section>

    <!-- 6. EQUIPO DE INVESTIGACIÓN CONTADURÍA PÚBLICA -->
    <section>
      <div class="section-header">
        <div>
          <h2 class="section-title">6. Equipo de Investigación — Contaduría Pública (USB Bogotá)</h2>
          <p class="section-subtitle">Analítica contable, neurofinanzas del comportamiento e ingeniería de datos SQL</p>
        </div>
      </div>

      <div class="team-credits-grid">
        <div class="hypothesis-card">
          <span class="hypothesis-id">DIRECCIÓN DE PROYECTO, PROGRAMA E INVESTIGACIÓN</span>
          <h4 class="hypothesis-title">Dirección Académica y de Proyecto</h4>
          <p class="hypothesis-statement">
            <strong>Prof. José Harvey Sanabria Muñoz</strong> (Dirección de Proyecto) y <strong>Prof. Julio César Chamorro</strong> (Dirección del Programa de Contaduría Pública) · Universidad de San Buenaventura, Sede Bogotá
          </p>
        </div>
        <div class="hypothesis-card">
          <span class="hypothesis-id">CONSTRUCCIÓN DE APP Y PLATAFORMA WEB</span>
          <h4 class="hypothesis-title">Desarrollo de Software &amp; Base de Datos</h4>
          <p class="hypothesis-statement">
            <strong>Iván Peña</strong> y <strong>Prof. José Harvey Sanabria Muñoz</strong> — Arquitectura de software, desarrollo full-stack e ingeniería de datos SQL · Contaduría Pública USB Bogotá
          </p>
          <ul style="list-style: none; margin: 8px 0 0 4px; padding-left: 10px; border-left: 1px solid var(--border-subtle); font-size: 0.78rem; color: var(--text-secondary); line-height: 1.55;">
            <li>├─ Psicología del Consumidor</li>
            <li>├─ Pensamiento Contable</li>
            <li>└─ Contabilidad para Pymes</li>
          </ul>
        </div>
        <div class="hypothesis-card">
          <span class="hypothesis-id">EXPOSITORES E INVESTIGACIÓN EN EL STAND</span>
          <h4 class="hypothesis-title">Investigación en el Stand · Contaduría Pública</h4>
          <p class="hypothesis-statement">
            <strong>Iván Peña</strong>, <strong>Luisa Fernanda Rubiano Maldonado</strong> y <strong>Andrés Felipe Joya Vargas</strong> — Expositores e investigación en el stand · USB Bogotá
          </p>
        </div>
      </div>
    </section>

    <!-- 8. MULTI-ACCOUNT & INCOME SOURCE BUDGETING -->
    <section>
      <div class="section-header">
        <div>
          <h2 class="section-title">8. Administración de Ingresos Limitados (Becas, Apoyo Familiar y Trabajo Parcial)</h2>
          <p class="section-subtitle">Contabilidad mental consciente (Thaler, 1985) para equilibrar control financiero y espacios de disfrute sin culpa</p>
        </div>
      </div>

      <div id="expo-budget-overview-mount" class="expo-analytics-grid" style="margin-bottom: 16px;"></div>
      <div id="expo-accounts-grid-mount" class="hypotheses-grid"></div>
    </section>

    <!-- 9. RUSSELL CIRCUMPLEX & VISUALIZATIONS -->
    <section>
      <div class="section-header">
        <div>
          <h2 class="section-title">9. Modelo Circumplejo del Afecto (Russell, 1980)</h2>
          <p class="section-subtitle">Mapeo bidimensional de transacciones: Valencia afectiva × Activación fisiológica</p>
        </div>
      </div>

      <div class="circumplex-dashboard-card">
        <div>
          <h3 style="font-size: 1rem; margin-bottom: 12px; color: var(--text-primary);">Plano de Dispersión Afectiva</h3>
          <div id="expo-scatter-container" class="chart-wrapper"></div>
          <div style="font-size: 0.78rem; color: var(--text-muted); margin-top: 8px; text-align: center;">
            Puntos blancos: Gastos Hormiga (≤ $ 20.000 no planeados) · Puntos grises: Gastos planeados o mayores a T
          </div>
        </div>
        <div>
          <h3 style="font-size: 1rem; margin-bottom: 12px; color: var(--text-primary);">Distribución de H por Cuadrante (share(q))</h3>
          <div id="expo-shares-container" style="background-color: var(--bg-primary); padding: 16px; border-radius: var(--radius-md); border: 1px solid var(--border-subtle); margin-bottom: 16px;"></div>
          
          <h3 style="font-size: 1rem; margin-bottom: 12px; color: var(--text-primary);">Top Categorías Universitarias</h3>
          <div id="expo-categories-container" style="background-color: var(--bg-primary); padding: 12px; border-radius: var(--radius-md); border: 1px solid var(--border-subtle);"></div>
        </div>
      </div>
    </section>

    <!-- 10. 15 NEUROFINANCE FACTORS EXPLORER -->
    <section>
      <details class="dashboard-accordion">
        <summary style="cursor: pointer; padding: 14px 18px; background-color: var(--bg-card); border: 1px solid var(--border-default); border-radius: var(--radius-md); font-weight: 700; font-size: 1.05rem; color: var(--text-primary); display: flex; align-items: center; justify-content: space-between;">
          <span>10. Catálogo Teórico: 15 Factores Neurocognitivos, Afectivos y Conductuales</span>
          <span style="font-size: 0.78rem; font-weight: 500; color: var(--text-muted); border: 1px solid var(--border-subtle); padding: 2px 8px; border-radius: var(--radius-sm);">Desplegar catálogo</span>
        </summary>
        <div style="margin-top: 16px;">
          <div class="section-header">
            <div>
              <p class="section-subtitle">Articulación entre neurociencia de la decisión, sesgos cognitivos y economía del comportamiento</p>
            </div>
          </div>

          <div class="factors-controls">
            <input type="text" id="factors-search" class="factors-search-input" placeholder="Buscar por factor, autor (ej. Thaler, Loewenstein, Gross), sesgo o mecanismo...">
            <select id="factors-category-select" class="factors-category-filter">
              <option value="all">Todas las categorías</option>
              <option value="Afecto">Afecto</option>
              <option value="Tiempo">Tiempo / Sesgo de presente</option>
              <option value="Cognición">Cognición / Contabilidad mental</option>
              <option value="Rasgo">Rasgo / Impulsividad</option>
              <option value="Conducta">Conducta / Fricciones</option>
              <option value="Social">Social / Aprobación</option>
              <option value="Entorno">Entorno digital / Contexto</option>
            </select>
          </div>

          <div id="factors-grid-mount" class="factors-grid"></div>
        </div>
      </details>
    </section>

    <!-- 11. 6 HYPOTHESES LIVE EVALUATOR -->
    <section>
      <details class="dashboard-accordion">
        <summary style="cursor: pointer; padding: 14px 18px; background-color: var(--bg-card); border: 1px solid var(--border-default); border-radius: var(--radius-md); font-weight: 700; font-size: 1.05rem; color: var(--text-primary); display: flex; align-items: center; justify-content: space-between;">
          <span>11. Evaluador de 6 Hipótesis Exploratorias (H1–H6)</span>
          <span style="font-size: 0.78rem; font-weight: 500; color: var(--text-muted); border: 1px solid var(--border-subtle); padding: 2px 8px; border-radius: var(--radius-sm);">Desplegar hipótesis</span>
        </summary>
        <div style="margin-top: 16px;">
          <div class="section-header">
            <div>
              <p class="section-subtitle">Contraste descriptivo en tiempo real sobre las transacciones registradas</p>
            </div>
          </div>

          <div id="hypotheses-grid-mount" class="hypotheses-grid"></div>
        </div>
      </details>
    </section>

    <!-- 12. ETHICAL GUARDRAILS & COLOMBIAN HELPLINES -->
    <section>
      <div class="ethics-card">
        <div class="ethics-header">
          <span class="mono" style="font-size: 0.9rem; font-weight: 800; border: 1px solid var(--border-strong); padding: 4px 8px;">ÉTICA</span>
          <h2 class="ethics-title">Consideraciones Éticas, Retroalimentación No Punitiva y Líneas de Apoyo</h2>
        </div>
        <p class="ethics-statement">
          <strong>Investigación Educativa No Clínica (Ley 1090 de 2006):</strong> Este ecosistema constituye una herramienta académica de educación financiera con enfoque neurocognitivo y retroalimentación no punitiva. No realiza diagnósticos clínicos ni reemplaza acompañamiento profesional.
        </p>
        <p class="ethics-statement">
          <strong>Consentimiento Informado y Confidencialidad (Ley 1581 de 2012):</strong> La participación es voluntaria, anónima y confidencial, con uso exclusivamente académico para el Proyecto Integrador en la Universidad de San Buenaventura.
        </p>

        <div>
          <span style="font-size: 0.85rem; font-weight: 700; text-transform: uppercase; color: var(--text-muted);">
            Líneas Oficiales de Apoyo y Salud Mental en Colombia:
          </span>
          <div class="helplines-grid">
            <div class="helpline-box">
              <span class="helpline-phone">Línea 106</span>
              <span class="helpline-service">"El poder de ser escuchado"</span>
              <span class="helpline-entity">Secretaría Distrital de Salud de Bogotá · Gratuita 24/7</span>
            </div>
            <div class="helpline-box">
              <span class="helpline-phone">Línea 192 (Opción 4)</span>
              <span class="helpline-service">Apoyo en Salud Mental Nacional</span>
              <span class="helpline-entity">Ministerio de Salud y Protección Social de Colombia</span>
            </div>
            <div class="helpline-box">
              <span class="helpline-phone">Línea 123</span>
              <span class="helpline-service">Emergencias Generales</span>
              <span class="helpline-entity">Atención inmediata a crisis en todo el territorio nacional</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  `;
}

function updateQrDisplay(urlText) {
  const qrMount = document.getElementById('qr-svg-container');
  if (!qrMount) return;
  const clean = (urlText || '').trim() || `${window.location.origin}/?modo=stand`;
  qrMount.innerHTML = renderQrSvg(clean, 210);
}

async function initQrAndNetworkUrl(container) {
  const urlInput = container.querySelector('#qr-target-url-input');
  const lanHint = container.querySelector('#qr-lan-hint');
  const fallbackUrl = `${window.location.origin}/?modo=stand`;

  if (urlInput) {
    urlInput.value = fallbackUrl;
    updateQrDisplay(fallbackUrl);
  }

  try {
    const res = await fetch('/api/network-info', { headers: getAdminHeaders() });
    if (res.ok) {
      const info = await res.json();
      if (info.recommendedQrUrl && urlInput) {
        urlInput.value = info.recommendedQrUrl;
        updateQrDisplay(info.recommendedQrUrl);
      }
      if (lanHint) {
        if (info.isCloudDomain) {
          lanHint.innerHTML = `<strong>Modo Nube Público Blindado (Render + Supabase PostgreSQL):</strong> QR listo para datos móviles 4G/5G y Wi-Fi. Solo se permite registrar nuevas respuestas; la modificación o borrado de datos y el acceso a credenciales están bloqueados.`;
        } else {
          const ipList = (info.lanIps || []).map(i => `${i.address} (${i.interface})`).join(' · ');
          lanHint.innerHTML = ipList
            ? `<strong>Wi-Fi Local detectado:</strong> ${escapeHtml(ipList)}. Si los participantes usan datos móviles 4G/5G, abre el enlace en la nube o usa un túnel HTTPS.`
            : `Modo local activo en este equipo.`;
        }
      }
      if (info.publicReadOnly) {
        const clearBtn = container.querySelector('#stnd-btn-clear-seed');
        const restoreBtn = container.querySelector('#stnd-btn-restore-seed');
        const pgDetails = container.querySelector('.pg-config-box');
        if (clearBtn) clearBtn.style.display = 'none';
        if (restoreBtn) restoreBtn.style.display = 'none';
        if (pgDetails) pgDetails.style.display = 'none';
      }
    }

    const pgRes = await fetch('/api/supabase/config', { headers: getAdminHeaders() });
    if (pgRes.ok) {
      const pgCfg = await pgRes.json();
      const pgFeedback = container.querySelector('#pg-feedback-msg');
      if (pgCfg.publicReadOnly) {
        const clearBtn = container.querySelector('#stnd-btn-clear-seed');
        const restoreBtn = container.querySelector('#stnd-btn-restore-seed');
        const pgDetails = container.querySelector('.pg-config-box');
        if (clearBtn) clearBtn.style.display = 'none';
        if (restoreBtn) restoreBtn.style.display = 'none';
        if (pgDetails) pgDetails.style.display = 'none';
      } else if (pgFeedback && pgCfg.enabled) {
        pgFeedback.textContent = 'Credenciales PostgreSQL configuradas y protegidas en el servidor (ocultas en el navegador).';
      }
    }
  } catch (_) {
    if (lanHint) {
      lanHint.textContent = 'Modo sin servidor API detectado; mostrando QR con URL actual del navegador.';
    }
  }
}

export async function refreshStandDashboard() {
  try {
    const res = await fetch(
      `/api/stand/stats?includeSeed=${standIncludeSeed ? 'true' : 'false'}&onlyValid=${standOnlyValidSample ? 'true' : 'false'}`,
      { headers: getAdminHeaders() }
    );
    if (!res.ok) return;
    const data = await res.json();
    if (!data.ok) return;
    renderStandStatsIntoDom(data);
  } catch (_) {
    // En pruebas sin backend activo se omite silenciosamente
  }
}

function renderScarcityExperimentSvgChart(scarcityExperiment = {}) {
  const ctrl = scarcityExperiment.control || { n: 0, meanIntention: 0, highIntentionPct: 0 };
  const esc = scarcityExperiment.escasez || { n: 0, meanIntention: 0, highIntentionPct: 0 };
  if (ctrl.n === 0 && esc.n === 0) {
    return `<div class="stand-panel-sub">Sin datos del microexperimento aún.</div>`;
  }
  const width = 440;
  const height = 128;
  const barMaxW = 205;
  const ctrlW = Math.max(6, Math.round(((ctrl.meanIntention || 0) / 7) * barMaxW));
  const escW = Math.max(6, Math.round(((esc.meanIntention || 0) / 7) * barMaxW));
  return `
    <svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" role="img" aria-label="Gráfico SVG comparativo del microexperimento entre sujetos Control vs Escasez" style="display: block; background: #0a0a0a; border: 1px solid #262626; border-radius: 4px;">
      <g transform="translate(0, 20)">
        <text x="8" y="16" fill="#e5e5e5" font-family="IBM Plex Mono, monospace" font-size="11">Control (sin aviso)</text>
        <rect x="145" y="3" width="${barMaxW}" height="18" fill="#141414" stroke="#262626" stroke-width="1" rx="2" />
        <rect x="145" y="3" width="${ctrlW}" height="18" fill="#8c8c8c" rx="2" />
        <text x="358" y="16" fill="#d4d4d4" font-family="IBM Plex Mono, monospace" font-size="10.5">${ctrl.meanIntention.toFixed(2)} / 7 (n=${ctrl.n})</text>
      </g>
      <g transform="translate(0, 64)">
        <text x="8" y="16" fill="#ffffff" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="700">Escasez ("Quedan 3")</text>
        <rect x="145" y="3" width="${barMaxW}" height="18" fill="#141414" stroke="#262626" stroke-width="1" rx="2" />
        <rect x="145" y="3" width="${escW}" height="18" fill="#e5e5e5" rx="2" />
        <text x="358" y="16" fill="#ffffff" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700">${esc.meanIntention.toFixed(2)} / 7 (n=${esc.n})</text>
      </g>
      <text x="8" y="114" fill="#a3a3a3" font-family="IBM Plex Mono, monospace" font-size="10">Escala Likert 1 (Nada probable) a 7 (Muy probable) · Alta intención (5–7): Control ${ctrl.highIntentionPct}% vs. Escasez ${esc.highIntentionPct}%</text>
    </svg>
  `;
}

function renderAppExpensesSvgChart(byCategory = []) {
  if (!byCategory || byCategory.length === 0) {
    return `<div class="stand-panel-sub">Sin transacciones registradas en <code>gastos_app_no_punitiva</code>.</div>`;
  }
  const width = 440;
  const rowH = 34;
  const height = Math.max(120, byCategory.length * rowH + 24);
  const maxCop = Math.max(...byCategory.map(c => Number(c.total_cop) || 1), 1);

  const barsSvg = byCategory.map((c, idx) => {
    const y = 14 + idx * rowH;
    const barMaxW = 210;
    const w = Math.max(6, Math.round(((Number(c.total_cop) || 0) / maxCop) * barMaxW));
    const label = String(c.categoria || 'Otros').slice(0, 22);
    return `
      <g transform="translate(0, ${y})">
        <text x="4" y="15" fill="#e5e5e5" font-family="IBM Plex Mono, monospace" font-size="11">${escapeHtml(label)}</text>
        <rect x="145" y="3" width="${barMaxW}" height="16" fill="#141414" stroke="#262626" stroke-width="1" rx="2" />
        <rect x="145" y="3" width="${w}" height="16" fill="#d4d4d4" rx="2" />
        <text x="364" y="15" fill="#a3a3a3" font-family="IBM Plex Mono, monospace" font-size="10">${formatCOP(c.total_cop)} (${c.pct_monto}%)</text>
      </g>
    `;
  }).join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" role="img" aria-label="Gráfico SVG de gastos por categoría en App No Punitiva" style="display: block; background: #0a0a0a; border: 1px solid #262626; border-radius: 4px;">
      ${barsSvg}
    </svg>
  `;
}

function renderStandStatsIntoDom(data) {
  const {
    counts,
    qualityControl,
    scarcityExperiment,
    kpis,
    inferential,
    biasesBreakdown,
    profiles,
    emotionCategoryMatrix,
    byCategory,
    byStrategy,
    byIncomeSource,
    qualitativeSubsample,
    thematicSummary,
    conclusions,
    appExpenses
  } = data;

  if (qualityControl) {
    const qcValidEl = document.getElementById('qc-valid-count');
    if (qcValidEl) qcValidEl.textContent = `${qualityControl.validForAnalysisCount} / ${qualityControl.totalEvaluated}`;
    const qcValidPctEl = document.getElementById('qc-valid-pct');
    if (qcValidPctEl) qcValidPctEl.textContent = `${qualityControl.validForAnalysisPct}% cumple inclusión + control de atención`;
    const qcIncEl = document.getElementById('qc-inclusion-count');
    if (qcIncEl) qcIncEl.textContent = `${qualityControl.meetsInclusionCount} / ${qualityControl.totalEvaluated}`;
    const qcExclSub = document.getElementById('qc-excluded-sub');
    if (qcExclSub) qcExclSub.textContent = `Excluidos del análisis formal: ${qualityControl.excludedCount}`;
    const qcAttEl = document.getElementById('qc-attention-count');
    if (qcAttEl) qcAttEl.textContent = `${qualityControl.passedAttentionCount} / ${qualityControl.totalEvaluated}`;
    const qcWbEl = document.getElementById('qc-wellbeing-count');
    if (qcWbEl) qcWbEl.textContent = `${qualityControl.wellbeingReferralCount}`;
  }

  if (scarcityExperiment) {
    const expSvgMount = document.getElementById('stnd-experiment-svg-mount');
    if (expSvgMount) {
      expSvgMount.innerHTML = renderScarcityExperimentSvgChart(scarcityExperiment);
    }
    const expSumMount = document.getElementById('stnd-experiment-summary-mount');
    if (expSumMount) {
      const ctrl = scarcityExperiment.control || { n: 0, meanIntention: 0, highIntentionPct: 0 };
      const esc = scarcityExperiment.escasez || { n: 0, meanIntention: 0, highIntentionPct: 0 };
      const delta = Number(scarcityExperiment.deltaMean || 0);
      const sign = delta >= 0 ? '+' : '';
      expSumMount.innerHTML = `
        <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; font-size: 0.78rem; margin-bottom: 10px;">
          <div style="padding: 10px; background: var(--bg-primary); border: 1px solid var(--border-subtle); border-radius: var(--radius-xs);">
            <div style="color: var(--text-muted);">Grupo Control (n=${ctrl.n})</div>
            <div class="mono" style="font-size: 1.1rem; font-weight: 800;">${ctrl.meanIntention.toFixed(2)} / 7</div>
            <div style="font-size: 0.7rem; color: var(--text-secondary);">Intención alta (≥5): ${ctrl.highIntentionPct}%</div>
          </div>
          <div style="padding: 10px; background: var(--bg-primary); border: 1px solid var(--border-subtle); border-radius: var(--radius-xs);">
            <div style="color: var(--text-muted);">Grupo Escasez (n=${esc.n})</div>
            <div class="mono" style="font-size: 1.1rem; font-weight: 800;">${esc.meanIntention.toFixed(2)} / 7</div>
            <div style="font-size: 0.7rem; color: var(--text-secondary);">Intención alta (≥5): ${esc.highIntentionPct}%</div>
          </div>
          <div style="padding: 10px; background: var(--bg-primary); border: 1px solid var(--border-subtle); border-radius: var(--radius-xs);">
            <div style="color: var(--text-muted);">Efecto Escasez (Δ)</div>
            <div class="mono" style="font-size: 1.1rem; font-weight: 800;">${sign}${delta.toFixed(2)} pts</div>
            <div style="font-size: 0.7rem; color: var(--text-secondary);">Escasez − Control</div>
          </div>
        </div>
        <div class="stand-bar-row" style="font-size: 0.76rem; color: var(--text-secondary); line-height: 1.45;">
          <strong>Interpretación metodológica:</strong> Los participantes asignados aleatoriamente al aviso de urgencia/escasez (<em>"Solo hoy · quedan 3 unidades"</em>) reportan una intención de compra promedio de <strong>${esc.meanIntention.toFixed(2)}/7</strong> frente a <strong>${ctrl.meanIntention.toFixed(2)}/7</strong> en la condición control (diferencia <strong>${sign}${delta.toFixed(2)}</strong> puntos en la escala 1–7).
        </div>
      `;
    }
  }

  const pgBadge = document.getElementById('pg-status-badge');
  if (pgBadge) {
    pgBadge.textContent = data.postgresConfigured
      ? `PostgreSQL Supabase Conectado (${counts.totalSyncedPg} sinc.)`
      : 'Motor SQL Local Activo (Listo para PostgreSQL)';
  }

  const sampleHeadline = document.getElementById('stnd-sample-headline');
  if (sampleHeadline) {
    sampleHeadline.textContent = `N = ${counts.activeSampleN} / ${counts.targetSampleRange || '250–300'} estudiantes`;
  }

  const sampleBreakdown = document.getElementById('stnd-sample-breakdown');
  if (sampleBreakdown) {
    sampleBreakdown.textContent = `Reales: ${counts.totalReal} · Piloto: ${counts.totalSeed} · Cualitativos (Máx. Variación): ${counts.qualitativeSelectedCount}/${counts.qualitativeTargetRange || '12–15'} · PG: ${counts.totalSyncedPg}`;
  }

  const sampleBar = document.getElementById('stnd-sample-bar');
  if (sampleBar) {
    const pct = Math.min(100, Math.round((counts.activeSampleN / (counts.targetSampleN || 250)) * 100));
    sampleBar.style.width = `${pct}%`;
  }

  // 6 KPIs Neurofinancieros
  const elBienestar = document.getElementById('kpi-bienestar-fin');
  if (elBienestar) elBienestar.textContent = `${kpis.bienestarFinancieroMedio} / 100`;

  const elBienestarSub = document.getElementById('kpi-bienestar-sub');
  if (elBienestarSub) {
    elBienestarSub.textContent = `Sesgos cognitivos: ${kpis.sesgosCognitivosMedia}/100 · Emoción: ${kpis.factoresEmocionalesMedia}/100`;
  }

  const elProp = document.getElementById('kpi-prop-presup');
  if (elProp) elProp.textContent = `${kpis.proporcionPresupuestoMediaPct}%`;

  const elTramoSub = document.getElementById('kpi-tramo-sub');
  if (elTramoSub) {
    elTramoSub.textContent = `En tramo 5%–9%: ${kpis.tramo5a9Pct}% (Ref. problema: 71,7%)`;
  }

  const elSupera10 = document.getElementById('kpi-supera-diez');
  if (elSupera10) elSupera10.textContent = `${kpis.supera10PctIngresoPct}%`;

  const elBrecha = document.getElementById('kpi-brecha-perc');
  if (elBrecha) elBrecha.textContent = `${kpis.brechaPercepcionPct}%`;

  const elBrechaSub = document.getElementById('kpi-brecha-sub');
  if (elBrechaSub) {
    elBrechaSub.textContent = `${kpis.percibeLeveModeradoPct}% percibe impacto leve/moderado (Ref.: 64,5%)`;
  }

  const elBalance = document.getElementById('kpi-balance-neuro');
  if (elBalance) {
    elBalance.textContent = `${kpis.impulsoLimbicoMedio} vs ${kpis.regulacionPrefrontalMedia}`;
  }

  const elFuga = document.getElementById('kpi-fuga-anual');
  if (elFuga) elFuga.textContent = formatCOP(kpis.fugaAnualPromedioCop);

  const elFugaSub = document.getElementById('kpi-fuga-total-sub');
  if (elFugaSub) {
    elFugaSub.textContent = `Mensual media: ${formatCOP(kpis.fugaMensualPromedioCop)} · Acumulado muestra: ${formatCOP(kpis.fugaAnualTotalCop)}/año`;
  }

  // Tabla 2: gastos_app_no_punitiva
  if (appExpenses) {
    const elAppCount = document.getElementById('sql-app-total-count');
    if (elAppCount) elAppCount.textContent = String(appExpenses.totalCount || 0);

    const elAppCountSub = document.getElementById('sql-app-count-sub');
    if (elAppCountSub) {
      elAppCountSub.textContent = `${appExpenses.antCount || 0} hormiga · ${appExpenses.plannedCount || 0} planificados`;
    }

    const elAppAntCop = document.getElementById('sql-app-ant-cop');
    if (elAppAntCop) elAppAntCop.textContent = formatCOP(appExpenses.totalAntCop || 0);

    const elAppTotalSub = document.getElementById('sql-app-total-cop-sub');
    if (elAppTotalSub) {
      elAppTotalSub.textContent = `Total registrado: ${formatCOP(appExpenses.totalAmountCop || 0)}`;
    }

    const elAppIge = document.getElementById('sql-app-ige-pct');
    if (elAppIge) elAppIge.textContent = `${appExpenses.igePct || 0}%`;

    const elAppRegretCop = document.getElementById('sql-app-regret-cop');
    if (elAppRegretCop) elAppRegretCop.textContent = formatCOP(appExpenses.regretCostCop || 0);

    const elAppRegretSub = document.getElementById('sql-app-regret-sub');
    if (elAppRegretSub) {
      elAppRegretSub.textContent = `Arrepentimiento medio a 24h: ${appExpenses.avgRegret !== null && appExpenses.avgRegret !== undefined ? `${appExpenses.avgRegret} / 5` : '-- / 5'}`;
    }

    const svgMount = document.getElementById('sql-app-category-svg-mount');
    if (svgMount) {
      svgMount.innerHTML = renderAppExpensesSvgChart(appExpenses.byCategory || []);
    }

    const recentMount = document.getElementById('sql-app-recent-mount');
    if (recentMount) {
      const recentList = (appExpenses.recent || []).slice(0, 8);
      if (recentList.length === 0) {
        recentMount.innerHTML = `<div class="stand-panel-sub">Sin transacciones registradas aún.</div>`;
      } else {
        recentMount.innerHTML = recentList.map(tx => `
          <div class="stand-bar-row" style="padding: 6px 0; border-bottom: 1px solid var(--border-subtle);">
            <div class="stand-bar-top" style="font-size: 0.76rem;">
              <span><strong>${escapeHtml(tx.categoria)}</strong> · ${escapeHtml(tx.descripcion || tx.metodo_pago)}</span>
              <span class="mono"><strong>${formatCOP(tx.monto_cop)}</strong></span>
            </div>
            <div style="font-size: 0.7rem; color: var(--text-muted); display: flex; justify-content: space-between; margin-top: 2px;">
              <span>Emoción: ${escapeHtml(tx.emocion_label)} (${escapeHtml(tx.cuadrante_russell)}) · Disparador: ${escapeHtml(tx.disparador_contexto)}</span>
              <span class="mono">${tx.es_gasto_hormiga ? 'HORMIGA' : 'PLANEADO'}</span>
            </div>
          </div>
        `).join('');
      }
    }
  }

  // Conclusiones ejecutivas automáticas
  const conclMount = document.getElementById('stnd-conclusions-mount');
  if (conclMount) {
    lastConclText = (conclusions || []).join('\n• ');
    if (!conclusions || conclusions.length === 0) {
      conclMount.innerHTML = `<div class="stand-conclusion-item">Aún no hay registros activos en el filtro actual. Escanea el código QR o activa los datos piloto para calcular regresiones y hallazgos.</div>`;
    } else {
      conclMount.innerHTML = conclusions.map((c, idx) => `
        <div class="stand-conclusion-item">
          <strong>Hallazgo ${idx + 1}:</strong> ${escapeHtml(c)}
        </div>
      `).join('');
    }
  }

  // Panel de Correlaciones de Pearson y Regresión Lineal Múltiple (Objetivo 2)
  const regMount = document.getElementById('stnd-regression-mount');
  if (regMount) {
    if (!inferential || !inferential.sufficientSample) {
      regMount.innerHTML = `<div class="stand-panel-sub">Se requieren al menos 5 participantes activos para estimar correlaciones de Pearson (r) y regresión lineal múltiple (OLS).</div>`;
    } else {
      const { correlations, regression } = inferential;
      const r2Pct = Math.round(regression.rSquared * 100);
      regMount.innerHTML = `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 0.78rem; margin-bottom: 10px;">
          <div style="padding: 10px; background: var(--bg-primary); border: 1px solid var(--border-subtle); border-radius: var(--radius-xs);">
            <div style="color: var(--text-muted);">Varianza Explicada (R²)</div>
            <div class="mono" style="font-size: 1.15rem; font-weight: 800;">R² = ${regression.rSquared} (${r2Pct}%)</div>
            <div style="font-size: 0.7rem; color: var(--text-secondary);">Modelo OLS sobre N = ${inferential.n}</div>
          </div>
          <div style="padding: 10px; background: var(--bg-primary); border: 1px solid var(--border-subtle); border-radius: var(--radius-xs);">
            <div style="color: var(--text-muted);">Pesos Estandarizados (β*)</div>
            <div class="mono" style="font-size: 0.78rem; font-weight: 700; line-height: 1.45;">
              β_sesgos: ${regression.betaSesgosStd}<br>
              β_emoción: ${regression.betaEmocionesStd}<br>
              β_%hormiga: ${regression.betaProporcionStd}
            </div>
          </div>
        </div>
        <div class="stand-bar-row">
          <div class="stand-bar-top">
            <span><strong>r(Sesgos Cognitivos, Bienestar Financiero)</strong></span>
            <span class="mono"><strong>r = ${correlations.sesgosVsBienestar}</strong></span>
          </div>
        </div>
        <div class="stand-bar-row">
          <div class="stand-bar-top">
            <span><strong>r(Factores Emocionales, Bienestar Financiero)</strong></span>
            <span class="mono"><strong>r = ${correlations.emocionVsBienestar}</strong></span>
          </div>
        </div>
        <div class="stand-bar-row">
          <div class="stand-bar-top">
            <span><strong>r(% Presupuesto Hormiga, Bienestar Financiero)</strong></span>
            <span class="mono"><strong>r = ${correlations.proporcionVsBienestar}</strong></span>
          </div>
        </div>
        <div class="stand-bar-row">
          <div class="stand-bar-top">
            <span><strong>r(Sesgos Cognitivos, % Presupuesto Hormiga)</strong></span>
            <span class="mono"><strong>r = ${correlations.sesgosVsProporcion}</strong></span>
          </div>
        </div>
      `;
    }
  }

  // Escalas Likert Promedio (1 a 5)
  const scalesMount = document.getElementById('stnd-scales-mount');
  if (scalesMount && biasesBreakdown) {
    const items = [
      { label: 'Sesgo: Gratificación inmediata', val: biasesBreakdown.gratificacion_inmediata },
      { label: 'Sesgo: Sesgo de presente', val: biasesBreakdown.sesgo_presente },
      { label: 'Sesgo: Aprobación social', val: biasesBreakdown.aprobacion_social },
      { label: 'Factor emocional: Estrés académico', val: biasesBreakdown.gatillo_estres },
      { label: 'Factor emocional: Ansiedad', val: biasesBreakdown.gatillo_ansiedad },
      { label: 'Factor emocional: Válvula de recompensa', val: biasesBreakdown.gatillo_recompensa },
      { label: 'Bienestar: Estrés financiero (inverso)', val: biasesBreakdown.bf_estres_financiero },
      { label: 'Bienestar: Tranquilidad financiera', val: biasesBreakdown.bf_tranquilidad },
      { label: 'Bienestar: Capacidad de ahorro', val: biasesBreakdown.bf_capacidad_ahorro },
      { label: 'Bienestar: Planificación futura', val: biasesBreakdown.bf_planificacion_futura }
    ];
    scalesMount.innerHTML = items.map(it => {
      const v = Number(it.val || 0);
      const w = Math.min(100, Math.max(4, Math.round((v / 5) * 100)));
      return `
        <div class="stand-bar-row" style="padding: 5px 0;">
          <div class="stand-bar-top" style="font-size: 0.78rem;">
            <span>${escapeHtml(it.label)}</span>
            <span class="mono"><strong>${v.toFixed(2)}</strong> / 5.00</span>
          </div>
          <div class="stand-bar-track" style="height: 6px;">
            <div class="stand-bar-fill" style="width: ${w}%;"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  // Objetivo 1: Categorías de gasto hormiga
  const catSqlMount = document.getElementById('stnd-categories-sql-mount');
  if (catSqlMount) {
    if (!byCategory || byCategory.length === 0) {
      catSqlMount.innerHTML = `<div class="stand-panel-sub">Sin categorías registradas aún.</div>`;
    } else {
      const maxPct = Math.max(...byCategory.map(c => Number(c.pct) || 1), 1);
      catSqlMount.innerHTML = byCategory.map(c => {
        const w = Math.max(6, Math.round((Number(c.pct) / maxPct) * 100));
        return `
          <div class="stand-bar-row">
            <div class="stand-bar-top">
              <span><strong>${escapeHtml(c.categoria)}</strong> (${c.avg_frec_sem} veces/sem · Ticket ${formatCOP(c.avg_unitario_cop)})</span>
              <span class="mono"><strong>${c.pct}%</strong> (${c.avg_prop_pct}% presup.)</span>
            </div>
            <div class="stand-bar-track">
              <div class="stand-bar-fill" style="width: ${w}%;"></div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  // Objetivo 2: Matriz Gatillo Emocional × Categoría
  const epMount = document.getElementById('stnd-emotion-product-mount');
  if (epMount) {
    const topRows = (emotionCategoryMatrix || []).slice(0, 7);
    if (topRows.length === 0) {
      epMount.innerHTML = `<div class="stand-panel-sub">Sin registros para mostrar.</div>`;
    } else {
      const maxPct = Math.max(...topRows.map(r => Number(r.pct_global) || 1), 1);
      epMount.innerHTML = topRows.map(r => {
        const w = Math.max(6, Math.round((Number(r.pct_global) / maxPct) * 100));
        return `
          <div class="stand-bar-row">
            <div class="stand-bar-top">
              <span><strong>${escapeHtml(r.emocion_detonante)}</strong> → ${escapeHtml(r.categoria_gasto_hormiga)}</span>
              <span class="mono"><strong>${r.pct_global}%</strong> (n=${r.count} · ${formatCOP(r.avg_fuga_mensual)}/mes)</span>
            </div>
            <div class="stand-bar-track">
              <div class="stand-bar-fill" style="width: ${w}%;"></div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  // Perfiles Neurofinancieros
  const profMount = document.getElementById('stnd-profiles-mount');
  if (profMount) {
    if (!profiles || profiles.length === 0) {
      profMount.innerHTML = `<div class="stand-panel-sub">Sin perfiles evaluados aún.</div>`;
    } else {
      profMount.innerHTML = profiles.map(p => `
        <div class="stand-bar-row">
          <div class="stand-bar-top">
            <span><strong>${escapeHtml(p.perfil_neurofinanciero)}</strong></span>
            <span class="mono"><strong>${p.pct}%</strong> (n=${p.count} · Bienestar ${p.avg_bienestar}/100)</span>
          </div>
          <div class="stand-bar-track">
            <div class="stand-bar-fill" style="width: ${Math.max(4, Number(p.pct))}%;"></div>
          </div>
        </div>
      `).join('');
    }
  }

  // Estrategias de Autocontrol (Objetivo 3)
  const stratMount = document.getElementById('stnd-strategies-mount');
  if (stratMount) {
    if (!byStrategy || byStrategy.length === 0) {
      stratMount.innerHTML = `<div class="stand-panel-sub">Sin estrategias registradas.</div>`;
    } else {
      stratMount.innerHTML = byStrategy.map(s => `
        <div class="stand-bar-row" style="padding: 5px 0;">
          <div class="stand-bar-top" style="font-size: 0.78rem;">
            <span><strong>${escapeHtml(s.estrategia)}</strong> (n=${s.count})</span>
            <span class="mono">Bienestar: <strong>${s.avg_bienestar}/100</strong> · Hormiga: ${s.avg_prop_pct}%</span>
          </div>
        </div>
      `).join('');
    }
  }

  // Fuentes de Ingreso Universitario (Becas, Apoyo familiar, Trabajo parcial)
  const incMount = document.getElementById('stnd-income-sources-mount');
  if (incMount) {
    if (!byIncomeSource || byIncomeSource.length === 0) {
      incMount.innerHTML = `<div class="stand-panel-sub">Sin fuentes registradas.</div>`;
    } else {
      incMount.innerHTML = byIncomeSource.map(inc => `
        <div class="stand-bar-row">
          <div class="stand-bar-top">
            <span><strong>${escapeHtml(inc.fuente_ingreso)}</strong> (n=${inc.count} · Prom. ${formatCOP(inc.avg_ingreso_cop)})</span>
            <span class="mono">Hormiga: <strong>${inc.avg_prop_pct}%</strong> · Bienestar: ${inc.avg_bienestar}</span>
          </div>
        </div>
      `).join('');
    }
  }

  // Categorías Temáticas Emergentes
  const themesMount = document.getElementById('stnd-themes-mount');
  if (themesMount) {
    if (!thematicSummary || thematicSummary.length === 0) {
      themesMount.innerHTML = `<div class="stand-panel-sub">Sin categorías emergentes aún.</div>`;
    } else {
      themesMount.innerHTML = thematicSummary.map(t => `
        <div class="stand-bar-row" style="padding: 5px 0;">
          <div class="stand-bar-top" style="font-size: 0.78rem;">
            <span>${escapeHtml(t.categoria_tematica)}</span>
            <span class="mono"><strong>${t.pct}%</strong> (n=${t.count})</span>
          </div>
        </div>
      `).join('');
    }
  }

  // Submuestra Cualitativa de Máxima Variación (12–15 casos)
  const voicesMount = document.getElementById('stnd-voices-mount');
  if (voicesMount) {
    if (!qualitativeSubsample || qualitativeSubsample.length === 0) {
      voicesMount.innerHTML = `<div class="stand-voice-card"><span class="stand-panel-sub">Aún no hay narrativas registradas para seleccionar la submuestra cualitativa.</span></div>`;
    } else {
      voicesMount.innerHTML = qualitativeSubsample.slice(0, 12).map(v => `
        <div class="stand-voice-card">
          <div style="display: flex; justify-content: space-between; font-size: 0.7rem; font-family: var(--font-mono); color: var(--text-muted);">
            <span>ESTRATO: <strong>${escapeHtml(v.nivel_gasto_hormiga.toUpperCase())}</strong> (${v.proporcion_presupuesto_pct}% ing.)</span>
            <span>Bienestar: ${v.indice_bienestar_financiero}/100</span>
          </div>
          <div class="stand-voice-quote">“${escapeHtml(v.reflexion_posgasto)}”</div>
          <div class="stand-voice-meta">
            ${escapeHtml(v.facultad)} (${escapeHtml(v.rango_edad)} años · ${escapeHtml(v.fuente_ingreso)}) · Tema: ${escapeHtml(v.categoria_tematica)}
          </div>
        </div>
      `).join('');
    }
  }
}

async function executeSqlQueryInConsole(sqlText) {
  const metaEl = document.getElementById('sql-query-meta');
  const errEl = document.getElementById('sql-error-banner');
  const tableEl = document.getElementById('sql-results-table');
  if (!tableEl) return;

  if (errEl) errEl.classList.add('hidden');
  if (metaEl) metaEl.textContent = 'Ejecutando SQL...';

  try {
    const res = await fetch('/api/sql/query', {
      method: 'POST',
      headers: getAdminHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ sql: sqlText })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      if (errEl) {
        errEl.textContent = `Error SQL: ${data.error || 'Consulta rechazada'}`;
        errEl.classList.remove('hidden');
      }
      if (metaEl) metaEl.textContent = 'Error en consulta';
      return;
    }

    if (metaEl) {
      metaEl.textContent = `${data.rowCount} fila(s) · ${data.durationMs} ms`;
    }

    const cols = data.columns || [];
    const rows = data.rows || [];
    if (cols.length === 0 || rows.length === 0) {
      tableEl.innerHTML = `<thead><tr><th>Resultado</th></tr></thead><tbody><tr><td>0 filas devueltas por la consulta.</td></tr></tbody>`;
      return;
    }

    const thead = `<thead><tr>${cols.map(c => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>`;
    const tbody = `<tbody>${rows.map(r => (
      `<tr>${cols.map(c => `<td>${escapeHtml(r[c] === null || r[c] === undefined ? 'NULL' : String(r[c]))}</td>`).join('')}</tr>`
    )).join('')}</tbody>`;
    tableEl.innerHTML = thead + tbody;
  } catch (_) {
    if (metaEl) metaEl.textContent = 'Servidor SQL desconectado';
  }
}

function setupExpoInteractivity(container) {
  const openWizardBtn = container.querySelector('#stnd-btn-open-wizard');
  if (openWizardBtn) {
    openWizardBtn.addEventListener('click', () => {
      if (typeof expoCallbacks.onOpenStandWizard === 'function') {
        expoCallbacks.onOpenStandWizard();
      }
    });
  }

  const qrInput = container.querySelector('#qr-target-url-input');
  const qrRegenBtn = container.querySelector('#qr-btn-regenerate');
  const qrCopyBtn = container.querySelector('#qr-btn-copy-url');

  if (qrRegenBtn && qrInput) {
    qrRegenBtn.addEventListener('click', () => updateQrDisplay(qrInput.value));
    qrInput.addEventListener('change', () => updateQrDisplay(qrInput.value));
  }
  if (qrCopyBtn && qrInput) {
    qrCopyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(qrInput.value);
        qrCopyBtn.textContent = 'Link Copiado';
        setTimeout(() => { qrCopyBtn.textContent = 'Copiar Link'; }, 2000);
      } catch (_) {
        qrInput.select();
      }
    });
  }

  const seedToggle = container.querySelector('#stnd-include-seed-toggle');
  if (seedToggle) {
    seedToggle.addEventListener('change', () => {
      standIncludeSeed = seedToggle.checked;
      updateDemoBadge(container);
      refreshStandDashboard();
    });
  }
  updateDemoBadge(container);

  const validToggle = container.querySelector('#stnd-only-valid-toggle');
  if (validToggle) {
    validToggle.addEventListener('change', () => {
      standOnlyValidSample = validToggle.checked;
      refreshStandDashboard();
    });
  }

  const refreshBtn = container.querySelector('#stnd-btn-refresh-now');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => refreshStandDashboard());
  }

  const autoToggle = container.querySelector('#stnd-auto-refresh-toggle');
  function applyAutoRefresh(enabled) {
    if (standAutoRefreshTimer) {
      clearInterval(standAutoRefreshTimer);
      standAutoRefreshTimer = null;
    }
    if (enabled) {
      standAutoRefreshTimer = setInterval(() => {
        const expoPanel = document.getElementById('view-panel-expo');
        if (expoPanel && expoPanel.classList.contains('active')) {
          refreshStandDashboard();
        }
      }, 5000);
    }
  }
  if (autoToggle) {
    applyAutoRefresh(autoToggle.checked);
    autoToggle.addEventListener('change', () => applyAutoRefresh(autoToggle.checked));
  }

  const copyConclBtn = container.querySelector('#stnd-btn-copy-conclusions');
  if (copyConclBtn) {
    copyConclBtn.addEventListener('click', async () => {
      if (!lastConclText) return;
      try {
        await navigator.clipboard.writeText(`• ${lastConclText}`);
        copyConclBtn.textContent = 'Conclusiones Copiadas';
        setTimeout(() => { copyConclBtn.textContent = 'Copiar Conclusiones'; }, 2000);
      } catch (_) {}
    });
  }

  const presetsMount = container.querySelector('#sql-presets-mount');
  const sqlEditor = container.querySelector('#sql-editor-input');
  const sqlRunBtn = container.querySelector('#sql-btn-execute');

  if (presetsMount && sqlEditor) {
    sqlEditor.value = SQL_PRESET_QUERIES[0].sql;
    presetsMount.innerHTML = SQL_PRESET_QUERIES.map((q, idx) => `
      <button type="button" class="sql-preset-btn ${idx === 0 ? 'active' : ''}" data-preset-idx="${idx}">
        ${escapeHtml(q.label)}
      </button>
    `).join('');

    presetsMount.querySelectorAll('.sql-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        presetsMount.querySelectorAll('.sql-preset-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const idx = Number(btn.getAttribute('data-preset-idx') || 0);
        const preset = SQL_PRESET_QUERIES[idx];
        if (preset) {
          sqlEditor.value = preset.sql;
          executeSqlQueryInConsole(preset.sql);
        }
      });
    });
  }

  if (sqlRunBtn && sqlEditor) {
    sqlRunBtn.addEventListener('click', () => executeSqlQueryInConsole(sqlEditor.value));
  }

  const clearSeedBtn = container.querySelector('#stnd-btn-clear-seed');
  if (clearSeedBtn) {
    clearSeedBtn.addEventListener('click', async () => {
      if (!confirm('¿Eliminar los registros piloto de demostración para dejar únicamente participantes reales escaneados?')) return;
      const res = await fetch('/api/stand/clear-seed', {
        method: 'POST',
        headers: getAdminHeaders()
      });
      const data = await res.json();
      alert(data.message || 'Registros piloto limpiados.');
      refreshStandDashboard();
      if (sqlEditor) executeSqlQueryInConsole(sqlEditor.value);
    });
  }

  const restoreSeedBtn = container.querySelector('#stnd-btn-restore-seed');
  if (restoreSeedBtn) {
    restoreSeedBtn.addEventListener('click', async () => {
      const res = await fetch('/api/stand/seed', {
        method: 'POST',
        headers: getAdminHeaders()
      });
      const data = await res.json();
      if (seedToggle) {
        seedToggle.checked = true;
        standIncludeSeed = true;
        updateDemoBadge(container);
      }
      alert(data.message || 'Muestra piloto restaurada.');
      refreshStandDashboard();
      if (sqlEditor) executeSqlQueryInConsole(sqlEditor.value);
    });
  }

  const pgSaveBtn = container.querySelector('#pg-btn-save-test');
  const pgSyncBtn = container.querySelector('#pg-btn-sync-pending');
  const pgCopyDdlBtn = container.querySelector('#pg-btn-copy-ddl');
  const pgFeedback = container.querySelector('#pg-feedback-msg');

  if (pgSaveBtn) {
    pgSaveBtn.addEventListener('click', async () => {
      const supabaseUrl = container.querySelector('#pg-url-input')?.value || '';
      const supabaseAnonKey = container.querySelector('#pg-key-input')?.value || '';
      if (pgFeedback) pgFeedback.textContent = 'Probando conexión con PostgreSQL en Supabase...';
      try {
        const res = await fetch('/api/supabase/config', {
          method: 'POST',
          headers: getAdminHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ supabaseUrl, supabaseAnonKey })
        });
        const data = await res.json();
        const msg = data.connectionTest?.message || 'Configuración guardada.';
        if (pgFeedback) {
          pgFeedback.textContent = `${data.connectionTest?.ok ? '[OK]' : '[AVISO]'} ${msg}`;
        }
        refreshStandDashboard();
      } catch (err) {
        if (pgFeedback) pgFeedback.textContent = `Error: ${err.message}`;
      }
    });
  }

  if (pgSyncBtn) {
    pgSyncBtn.addEventListener('click', async () => {
      if (pgFeedback) pgFeedback.textContent = 'Sincronizando registros pendientes hacia Supabase PostgreSQL...';
      try {
        const res = await fetch('/api/supabase/sync', {
          method: 'POST',
          headers: getAdminHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ includeSeed: standIncludeSeed })
        });
        const data = await res.json();
        if (pgFeedback) pgFeedback.textContent = `${data.ok ? '[OK]' : '[AVISO]'} ${data.message}`;
        refreshStandDashboard();
      } catch (err) {
        if (pgFeedback) pgFeedback.textContent = `Error: ${err.message}`;
      }
    });
  }

  if (pgCopyDdlBtn) {
    pgCopyDdlBtn.addEventListener('click', async () => {
      try {
        const res = await fetch('/sql/postgresql_supabase_setup.sql');
        const ddl = await res.text();
        await navigator.clipboard.writeText(ddl);
        if (pgFeedback) pgFeedback.textContent = 'Script sql/postgresql_supabase_setup.sql copiado al portapapeles. Pégalo en Supabase → SQL Editor → Run.';
      } catch (_) {
        if (pgFeedback) pgFeedback.textContent = 'Abre el archivo preview/sql/postgresql_supabase_setup.sql para copiar el esquema.';
      }
    });
  }

  const resetBtn = container.querySelector('#btn-expo-reset-seed');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (confirm('¿Deseas restablecer las transacciones del simulador de seguimiento al dataset semilla universitario?')) {
        store.resetToSeed();
        alert('Datos del simulador restablecidos.');
      }
    });
  }

  const searchInput = container.querySelector('#factors-search');
  const catSelect = container.querySelector('#factors-category-select');

  function filterFactors() {
    const query = (searchInput.value || '').toLowerCase().trim();
    const cat = catSelect.value;

    const filtered = PSYCHOLOGICAL_FACTORS.filter(f => {
      const matchCat = cat === 'all' || f.type.toLowerCase().includes(cat.toLowerCase());
      const matchQuery = !query ||
        f.name.toLowerCase().includes(query) ||
        f.authors.toLowerCase().includes(query) ||
        f.mechanism.toLowerCase().includes(query) ||
        f.variables.toLowerCase().includes(query) ||
        f.summary.toLowerCase().includes(query) ||
        (f.limitations && f.limitations.toLowerCase().includes(query));
      return matchCat && matchQuery;
    });

    renderFactorsList(filtered);
  }

  if (searchInput) searchInput.addEventListener('input', filterFactors);
  if (catSelect) catSelect.addEventListener('change', filterFactors);

  renderFactorsList(PSYCHOLOGICAL_FACTORS);
}

function renderFactorsList(factors) {
  const mount = document.getElementById('factors-grid-mount');
  if (!mount) return;

  if (factors.length === 0) {
    mount.innerHTML = `<div class="text-muted" style="grid-column: 1 / -1; padding: 20px; text-align: center;">No se encontraron factores con los criterios de búsqueda.</div>`;
    return;
  }

  mount.innerHTML = factors.map(f => {
    const isEgoDepletion = f.id === 8;

    return `
      <div class="factor-card" data-id="${f.id}">
        <div class="factor-card-top">
          <div>
            <span class="factor-num">FACTOR ${String(f.id).padStart(2, '0')}</span>
            <h3 class="factor-name">${f.name}</h3>
          </div>
          <span class="factor-type-badge">${f.type}</span>
        </div>

        <div class="factor-evidence-badge">
          <strong>Evidencia:</strong> ${f.evidence} · ${f.authors}
        </div>

        <div class="factor-body">
          ${f.summary}
        </div>

        <div class="factor-detail-row">
          <span class="factor-detail-label">Mecanismo Neurocognitivo / Conductual</span>
          <span class="factor-detail-val">${f.mechanism}</span>
        </div>

        <div class="factor-detail-row">
          <span class="factor-detail-label">Manifestación en Gasto Hormiga</span>
          <span class="factor-detail-val">${f.manifestation}</span>
        </div>

        <div class="factor-detail-row">
          <span class="factor-detail-label">Variables Operacionalizadas</span>
          <span class="factor-detail-val mono" style="font-size: 0.78rem;">${f.variables}</span>
        </div>

        <div class="factor-detail-row factor-field">
          <span class="factor-detail-label factor-field-label">Límites y Advertencias:</span>
          <span class="factor-detail-val">${escapeHtml(f.limitations || 'No reportados')}</span>
        </div>

        ${isEgoDepletion ? `
          <div class="factor-note-controversial">
            <strong>Nota de Replicación Crítica:</strong> Hagger et al. (2016, 23 laboratorios multilab preregistrado) no encontraron efecto consistente de agotamiento del ego. En esta investigación neurofinanciera se maneja con transparencia como hipótesis disputada.
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}

/**
 * Live Evaluator for Hypotheses H1–H6
 */
function evaluateHypotheses(expenses = []) {
  const threshold = store.getThreshold();
  const accounts = store.getAccounts();
  const metrics = calculateFullMetrics(expenses, threshold, accounts);
  const antExpenses = expenses.filter(e => isAntExpense(e, threshold));

  const h1Status = metrics.IGE > 0.50 ? 'Patrón Presente' : (metrics.IGE > 0.30 ? 'Parcialmente Presente' : 'No Evidente');
  const h1Details = `IGE actual: ${(metrics.IGE * 100).toFixed(1)}% del gasto hormiga ocurrió bajo valencia negativa (v ≤ -1).`;

  const highArousalRegret = expenses
    .filter(e => typeof e.arousal === 'number' && e.arousal >= 4 && typeof e.regret === 'number')
    .map(e => e.regret);
  const lowArousalRegret = expenses
    .filter(e => typeof e.arousal === 'number' && e.arousal <= 2 && typeof e.regret === 'number')
    .map(e => e.regret);

  const avgHigh = highArousalRegret.length ? (highArousalRegret.reduce((a, b) => a + b, 0) / highArousalRegret.length).toFixed(1) : null;
  const avgLow = lowArousalRegret.length ? (lowArousalRegret.reduce((a, b) => a + b, 0) / lowArousalRegret.length).toFixed(1) : null;
  const h2Status = (avgHigh && avgLow && avgHigh > avgLow) ? 'Patrón Presente' : (avgHigh ? 'Exploratorio' : 'Datos Insuficientes');
  const h2Details = avgHigh ? `Arrepentimiento posgasto con alta activación: ${avgHigh}/5 vs. baja activación: ${avgLow || 'N/A'}/5.` : 'Se requieren más registros con reflexión cognitiva a 24h.';

  const antCapPct = (metrics.budget.globalAntLimitRatio * 100).toFixed(1);
  const h3Status = metrics.budget.totalIncome > 0 ? 'Monitoreo Multi-Cuenta' : 'En Exploración Longitudinal';
  const h3Details = metrics.budget.totalIncome > 0
    ? `Ingresos: ${formatCOP(metrics.budget.totalIncome)} (${metrics.budget.accounts.length} cuentas) · Disponible: ${formatCOP(metrics.budget.totalRemaining)} · Tope hormiga consumido: ${antCapPct}%.`
    : 'Analiza cómo se distribuyen becas, apoyos familiares y trabajos parciales a lo largo del mes.';

  const recShare = antExpenses.length > 0 ? ((metrics.recurrence.recurrentCount / antExpenses.length) * 100).toFixed(1) : '0';
  const h4Status = metrics.recurrence.recurrentCount > 0 ? 'Patrón Presente' : 'No Evidente';
  const h4Details = `${metrics.recurrence.recurrentCount} gastos hormiga (${recShare}%) pertenecen a hábitos recurrentes (≥ 3 eventos/7d). Categorías: ${metrics.recurrence.recurrentCategories.join(', ') || 'Ninguna'}.`;

  const h5Status = 'Activo en Simulador';
  const h5Details = `Brecha percepción-realidad: microgastos cotidianos acumulan $ ${metrics.H.toLocaleString('es-CO')} COP en H durante el periodo.`;

  const tensionAnts = antExpenses.filter(e => e.valence < 0 && (e.arousal - 3) > 0);
  const bajonAnts = antExpenses.filter(e => e.valence < 0 && (e.arousal - 3) < 0);
  const avgTension = tensionAnts.length ? (tensionAnts.reduce((s, e) => s + e.amount, 0) / tensionAnts.length) : 0;
  const avgBajon = bajonAnts.length ? (bajonAnts.reduce((s, e) => s + e.amount, 0) / bajonAnts.length) : 0;
  const h6Status = (avgTension > 0 && avgBajon > 0) ? 'Patrón Diferenciado' : 'Muestra en Desarrollo';
  const h6Details = `Gasto medio en Tensión/Estrés: ${formatCOP(Math.round(avgTension))} (${tensionAnts.length} reg.) vs. Bajón/Tristeza: ${formatCOP(Math.round(avgBajon))} (${bajonAnts.length} reg.).`;

  return [
    { id: 'H1', title: 'Regulación Emocional vía Gasto Hormiga', statement: 'El gasto hormiga no planificado actúa como válvula de alivio ante estados de malestar afectivo (v ≤ -1).', status: h1Status, metric: h1Details },
    { id: 'H2', title: 'Impulso Límbico y Reflexión Posgasto', statement: 'Las compras rápidas bajo alta activación emocional (a ≥ 4) generan mayor culpa o arrepentimiento en la reflexión cognitiva a 24h.', status: h2Status, metric: h2Details },
    { id: 'H3', title: 'Presión sobre Ingresos Universitarios Limitados', statement: 'Becas, apoyos familiares y trabajos parciales sufren erosión silenciosa cuando no existen bolsillos diferenciados.', status: h3Status, metric: h3Details },
    { id: 'H4', title: 'Automatismo de Gatillos Contextuales y Digitales', statement: 'Una proporción sustancial del gasto hormiga responde a bucles repetitivos activados por rutina académica o notificaciones.', status: h4Status, metric: h4Details },
    { id: 'H5', title: 'Reducción de la Brecha Percepción–Realidad', statement: 'Visibilizar el acumulado mensual sin lenguaje punitivo corrige la subestimación del impacto en el ahorro.', status: h5Status, metric: h5Details },
    { id: 'H6', title: 'Especificidad de Gatillos Emocionales', statement: 'Estados de estrés/ansiedad frente a tristeza/recompensa activan categorías y montos de consumo diferenciados.', status: h6Status, metric: h6Details }
  ];
}

function updateExpoContent(expenses = []) {
  const threshold = store.getThreshold();
  const accounts = store.getAccounts();
  const metrics = calculateFullMetrics(expenses, threshold, accounts);
  const budget = metrics.budget;

  const statH = document.getElementById('expo-stat-h') || document.getElementById('sql-app-ant-cop');
  if (statH) statH.textContent = formatCOP(metrics.H);

  const statIGE = document.getElementById('expo-stat-ige') || document.getElementById('sql-app-ige-pct');
  if (statIGE) statIGE.textContent = `${Math.round(metrics.IGE * 100)}%`;

  const statCA = document.getElementById('expo-stat-ca') || document.getElementById('sql-app-regret-cop');
  if (statCA) statCA.textContent = formatCOP(metrics.CA);

  const statDelta = document.getElementById('expo-stat-delta');
  if (statDelta) {
    statDelta.textContent = metrics.moodRepair.averageDelta !== null
      ? `${metrics.moodRepair.averageDelta > 0 ? '+' : ''}${metrics.moodRepair.averageDelta} (N=${metrics.moodRepair.count})`
      : 'Sin datos';
  }

  const expoBudgetOverview = document.getElementById('expo-budget-overview-mount');
  if (expoBudgetOverview) {
    const antCapPct = Math.round(budget.globalAntLimitRatio * 100);
    expoBudgetOverview.innerHTML = `
      <div class="expo-stat-card">
        <span class="expo-stat-title">Ingresos Totales (${budget.accounts.length} Cuentas)</span>
        <span class="expo-stat-value">${formatCOP(budget.totalIncome)}</span>
        <span class="expo-stat-desc">Fuentes: ${budget.byIncomeSource.map(s => escapeHtml(s.source)).join(', ') || 'Ninguna'}</span>
      </div>
      <div class="expo-stat-card">
        <span class="expo-stat-title">Gasto Total Ejecutado</span>
        <span class="expo-stat-value">${formatCOP(budget.totalSpent)}</span>
        <span class="expo-stat-desc">${Math.round(budget.globalUtilizationRatio * 100)}% del presupuesto consolidado</span>
      </div>
      <div class="expo-stat-card">
        <span class="expo-stat-title">Saldo Disponible Total</span>
        <span class="expo-stat-value">${formatCOP(budget.totalRemaining)}</span>
        <span class="expo-stat-desc">Remanente sumando todas las cuentas</span>
      </div>
      <div class="expo-stat-card">
        <span class="expo-stat-title">Uso del Tope Hormiga Global</span>
        <span class="expo-stat-value">${antCapPct}%</span>
        <span class="expo-stat-desc">${formatCOP(budget.totalAntSpent)} de ${formatCOP(budget.totalAntLimit)} asignados</span>
      </div>
    `;
  }

  const expoAccountsGrid = document.getElementById('expo-accounts-grid-mount');
  if (expoAccountsGrid) {
    const statusLabels = {
      saludable: 'SALUDABLE',
      alerta: 'ALERTA ≥80%',
      excedido: 'TOPE EXCEDIDO'
    };
    expoAccountsGrid.innerHTML = budget.accounts.map(acc => {
      const utilPct = Math.round(acc.utilizationRatio * 100);
      const antPct = Math.round(acc.antLimitRatio * 100);
      return `
        <div class="hypothesis-card">
          <div class="hypothesis-header">
            <span class="hypothesis-id">${escapeHtml(acc.channel)}</span>
            <span class="hypothesis-status-badge">${statusLabels[acc.status] || acc.status}</span>
          </div>
          <h4 class="hypothesis-title">${escapeHtml(acc.name)}</h4>
          <p class="hypothesis-statement">
            <strong>Fuente de ingreso:</strong> ${escapeHtml(acc.incomeSource)}<br>
            ${acc.purpose ? `<strong>Organización:</strong> ${escapeHtml(acc.purpose)}` : ''}
          </p>
          <div class="hypothesis-metrics-box">
            <span class="hypothesis-metrics-label">Ejecución Presupuestal (${acc.txCount} registros)</span>
            <span class="hypothesis-metrics-value">
              Ingreso: ${formatCOP(acc.monthlyIncome)} · Gastado: ${formatCOP(acc.spentTotal)} (${utilPct}%) · <strong>Disponible: ${formatCOP(acc.remainingBalance)}</strong><br>
              Gasto Hormiga: ${formatCOP(acc.spentAnt)} / Tope: ${formatCOP(acc.antLimit)} (${antPct}%)
            </span>
          </div>
        </div>
      `;
    }).join('');
  }

  const scatterContainer = document.getElementById('expo-scatter-container');
  if (scatterContainer) {
    scatterContainer.innerHTML = renderCircumplexScatterSVG(expenses, threshold, 420, 360);
  }

  const sharesContainer = document.getElementById('expo-shares-container');
  if (sharesContainer) {
    sharesContainer.innerHTML = renderSharesBarHTML(metrics.shares);
  }

  const categoriesContainer = document.getElementById('expo-categories-container');
  if (categoriesContainer) {
    categoriesContainer.innerHTML = renderCategoryBarsSVG(expenses, threshold);
  }

  const hypothesesMount = document.getElementById('hypotheses-grid-mount');
  if (hypothesesMount) {
    const list = evaluateHypotheses(expenses);
    hypothesesMount.innerHTML = list.map(h => `
      <div class="hypothesis-card">
        <div class="hypothesis-header">
          <span class="hypothesis-id">${h.id}</span>
          <span class="hypothesis-status-badge">${h.status}</span>
        </div>
        <h4 class="hypothesis-title">${h.title}</h4>
        <p class="hypothesis-statement">${h.statement}</p>
        <div class="hypothesis-metrics-box">
          <span class="hypothesis-metrics-label">Evidencia Empírica en Sesión</span>
          <span class="hypothesis-metrics-value">${h.metric}</span>
        </div>
      </div>
    `).join('');
  }
}
