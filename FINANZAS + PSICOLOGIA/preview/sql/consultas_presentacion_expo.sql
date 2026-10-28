-- ============================================================================
-- 8 CONSULTAS SQL OFICIALES PARA ANÁLISIS Y SUSTENTACIÓN ACADÉMICA
-- Proyecto Integrador: "Neurofinanzas del gasto hormiga: cómo las compras
-- impulsivas influyen en el bienestar de las finanzas personales"
-- ============================================================================

-- 1. OBJETIVO ESPECÍFICO 1: Frecuencia, monto promedio y % del presupuesto por categoría
SELECT
  categoria_gasto_hormiga AS tipo_gasto_hormiga,
  COUNT(*) AS estudiantes,
  ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM public.participantes_neurofinanzas), 1) AS pct_muestra,
  ROUND(AVG(frecuencia_semanal), 1) AS frec_semanal_media,
  ROUND(AVG(gasto_unitario_cop), 0) AS ticket_promedio_cop,
  ROUND(AVG(fuga_mensual_estimada_cop), 0) AS gasto_mensual_prom_cop,
  ROUND(AVG(proporcion_presupuesto_pct), 1) AS pct_presupuesto_mensual
FROM public.participantes_neurofinanzas
GROUP BY categoria_gasto_hormiga
ORDER BY estudiantes DESC;

-- 2. OBJETIVO ESPECÍFICO 1: Tramos presupuestales (5-9%, >=10%) y Brecha Percepción vs. Realidad
SELECT
  tramo_presupuesto,
  COUNT(*) AS estudiantes,
  ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM public.participantes_neurofinanzas), 1) AS porcentaje_muestra,
  SUM(CASE WHEN percepcion_impacto IN ('leve_moderado', 'nulo') THEN 1 ELSE 0 END) AS perciben_impacto_leve,
  SUM(CASE WHEN brecha_percepcion_realidad = TRUE THEN 1 ELSE 0 END) AS casos_con_brecha_subestimacion
FROM public.participantes_neurofinanzas
GROUP BY tramo_presupuesto
ORDER BY estudiantes DESC;

-- 3. OBJETIVO ESPECÍFICO 2: Cruce Gatillo Emocional × Categoría de Gasto Hormiga
SELECT
  emocion_detonante AS gatillo_emocional,
  categoria_gasto_hormiga AS producto_o_canal,
  COUNT(*) AS casos,
  ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM public.participantes_neurofinanzas), 1) AS porcentaje_muestra,
  ROUND(AVG(fuga_mensual_estimada_cop), 0) AS fuga_mensual_media_cop
FROM public.participantes_neurofinanzas
GROUP BY emocion_detonante, categoria_gasto_hormiga
ORDER BY casos DESC;

-- 4. OBJETIVO ESPECÍFICO 2: Sesgos Cognitivos y Factores Emocionales según Nivel de Gasto Hormiga
SELECT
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
ORDER BY bienestar_financiero_0a100 ASC;

-- 5. OBJETIVO ESPECÍFICO 2: Bienestar Financiero según Fuente de Ingreso Universitario
SELECT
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
ORDER BY estudiantes DESC;

-- 6. OBJETIVO ESPECÍFICO 3: Efectividad de Estrategias de Autocontrol (Sistema Límbico vs. Prefrontal)
SELECT
  estrategia_autocontrol,
  COUNT(*) AS estudiantes,
  ROUND(AVG(impulso_limbico_score), 1) AS impulso_limbico_0a100,
  ROUND(AVG(regulacion_prefrontal_score), 1) AS regulacion_prefrontal_0a100,
  ROUND(AVG(proporcion_presupuesto_pct), 1) AS pct_fuga_presupuesto,
  ROUND(AVG(indice_bienestar_financiero), 1) AS bienestar_percibido_0a100
FROM public.participantes_neurofinanzas
GROUP BY estrategia_autocontrol
ORDER BY bienestar_percibido_0a100 DESC;

-- 7. METODOLOGÍA MIXTA (FASE 2): Selección de Submuestra Cualitativa de Máxima Variación (12-15 casos)
SELECT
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
LIMIT 15;

-- 8. ANÁLISIS TEMÁTICO CUALITATIVO: Categorías Emergentes sobre Función Emocional y Autocontrol
SELECT
  categoria_tematica AS categoria_emergente,
  COUNT(*) AS menciones,
  ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM public.participantes_neurofinanzas), 1) AS porcentaje,
  ROUND(AVG(indice_bienestar_financiero), 1) AS bienestar_asociado_0a100
FROM public.participantes_neurofinanzas
GROUP BY categoria_tematica
ORDER BY menciones DESC;
