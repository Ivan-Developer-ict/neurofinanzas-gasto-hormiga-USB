import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateNeurofinanzasSubmission, NEURO_PROFILES } from '../js/engine/neurofinanzas.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_DB_PATH = path.resolve(__dirname, 'neurofinanzas_expo.sqlite');
const SUPABASE_CONFIG_PATH = path.resolve(__dirname, 'supabase-config.json');

/**
 * Semilla piloto realista de 20 estudiantes universitarios de pregrado (18 a 25 años)
 * Calibrada sobre el marco de "Neurofinanzas del gasto hormiga" (Objetivos 1, 2 y 3)
 * con estratos Bajo, Medio y Alto gasto hormiga para probar regresión múltiple,
 * correlaciones, brecha percepción-realidad y selección cualitativa de máxima variación.
 */
export const PILOT_SUBMISSIONS = [
  {
    session_uuid: 'seed-nf-001', es_semilla: true, facultad: 'Psicología', semestre: '3-4', rango_edad: '20-21', fuente_ingreso: 'Apoyo familiar', ingreso_mensual_cop: 480000,
    categoria_gasto_hormiga: 'Snacks / Comida rápida', gasto_unitario_cop: 8500, frecuencia_semanal: 5, percepcion_impacto: 'leve_moderado',
    sesgo_gratificacion_inmediata: 5, sesgo_presente: 4, sesgo_aprobacion_social: 3,
    gatillo_estres: 5, gatillo_ansiedad: 4, gatillo_recompensa: 5, emocion_detonante: 'Tristeza / Bajón',
    bf_estres_financiero: 4, bf_tranquilidad: 2, bf_capacidad_ahorro: 1, bf_planificacion_futura: 2,
    estrategia_autocontrol: 'Ninguna / Evito mirar el saldo', meta_personal_tipo: 'Viaje académico / Vacaciones', meta_personal_monto_cop: 1400000,
    reflexion_posgasto: 'Cuando tengo un día pesado o me siento triste compro paquetes y dulces como premio inmediato, pero en la noche siento culpa y prefiero ni abrir Nequi.'
  },
  {
    session_uuid: 'seed-nf-002', es_semilla: true, facultad: 'Contaduría Pública', semestre: '5-6', rango_edad: '20-21', fuente_ingreso: 'Trabajo parcial', ingreso_mensual_cop: 950000,
    categoria_gasto_hormiga: 'Café / Bebidas', gasto_unitario_cop: 4500, frecuencia_semanal: 3, percepcion_impacto: 'leve_moderado',
    sesgo_gratificacion_inmediata: 2, sesgo_presente: 2, sesgo_aprobacion_social: 2,
    gatillo_estres: 2, gatillo_ansiedad: 2, gatillo_recompensa: 3, emocion_detonante: 'Recompensa / Disfrute',
    bf_estres_financiero: 2, bf_tranquilidad: 4, bf_capacidad_ahorro: 5, bf_planificacion_futura: 5,
    estrategia_autocontrol: 'Bolsillos separados por ingreso', meta_personal_tipo: 'Fondo de tranquilidad / Ahorro', meta_personal_monto_cop: 1800000,
    reflexion_posgasto: 'Separar mi ingreso apenas me pagan en bolsillos fijos me deja tomarme un café tranquilo sin sentir que descuadro el mes.'
  },
  {
    session_uuid: 'seed-nf-003', es_semilla: true, facultad: 'Ingeniería', semestre: '3-4', rango_edad: '18-19', fuente_ingreso: 'Beca / Subsidio', ingreso_mensual_cop: 420000,
    categoria_gasto_hormiga: 'Compras online / Microcompras', gasto_unitario_cop: 16000, frecuencia_semanal: 2, percepcion_impacto: 'leve_moderado',
    sesgo_gratificacion_inmediata: 5, sesgo_presente: 5, sesgo_aprobacion_social: 3,
    gatillo_estres: 4, gatillo_ansiedad: 5, gatillo_recompensa: 4, emocion_detonante: 'Ansiedad / Preocupación',
    bf_estres_financiero: 5, bf_tranquilidad: 1, bf_capacidad_ahorro: 1, bf_planificacion_futura: 2,
    estrategia_autocontrol: 'Ninguna / Evito mirar el saldo', meta_personal_tipo: 'Tecnología / Laptop', meta_personal_monto_cop: 2200000,
    reflexion_posgasto: 'Las ofertas relámpago en el celular me atrapan en semanas de parciales; compro pensando que es poquito y a fin de mes el estrés no me deja concentrar.'
  },
  {
    session_uuid: 'seed-nf-004', es_semilla: true, facultad: 'Contaduría Pública', semestre: '3-4', rango_edad: '20-21', fuente_ingreso: 'Apoyo familiar', ingreso_mensual_cop: 550000,
    categoria_gasto_hormiga: 'Café / Bebidas', gasto_unitario_cop: 6500, frecuencia_semanal: 5, percepcion_impacto: 'leve_moderado',
    sesgo_gratificacion_inmediata: 4, sesgo_presente: 4, sesgo_aprobacion_social: 3,
    gatillo_estres: 5, gatillo_ansiedad: 4, gatillo_recompensa: 4, emocion_detonante: 'Estrés / Cortisol académico',
    bf_estres_financiero: 4, bf_tranquilidad: 2, bf_capacidad_ahorro: 2, bf_planificacion_futura: 3,
    estrategia_autocontrol: 'Presupuesto mental aproximado', meta_personal_tipo: 'Matrícula / Semestre', meta_personal_monto_cop: 2400000,
    reflexion_posgasto: 'Conozco la teoría contable, pero bajo estrés de entregas mi cerebro solo busca cafeína y algo dulce para aguantar la jornada.'
  },
  {
    session_uuid: 'seed-nf-005', es_semilla: true, facultad: 'Psicología', semestre: '5-6', rango_edad: '22-23', fuente_ingreso: 'Mixto (Familia + Trabajo/Beca)', ingreso_mensual_cop: 820000,
    categoria_gasto_hormiga: 'Snacks / Comida rápida', gasto_unitario_cop: 9000, frecuencia_semanal: 4, percepcion_impacto: 'leve_moderado',
    sesgo_gratificacion_inmediata: 4, sesgo_presente: 4, sesgo_aprobacion_social: 4,
    gatillo_estres: 4, gatillo_ansiedad: 3, gatillo_recompensa: 5, emocion_detonante: 'Tristeza / Bajón',
    bf_estres_financiero: 3, bf_tranquilidad: 3, bf_capacidad_ahorro: 2, bf_planificacion_futura: 2,
    estrategia_autocontrol: 'Presupuesto mental aproximado', meta_personal_tipo: 'Viaje académico / Vacaciones', meta_personal_monto_cop: 1300000,
    reflexion_posgasto: 'Siento que esos antojos son mi única válvula de recompensa en días largos; llevar un Excel rígido me hace sentir culpable.'
  },
  {
    session_uuid: 'seed-nf-006', es_semilla: true, facultad: 'Administración / Economía', semestre: '7-8', rango_edad: '22-23', fuente_ingreso: 'Trabajo parcial', ingreso_mensual_cop: 1100000,
    categoria_gasto_hormiga: 'Transporte / Apps movilidad', gasto_unitario_cop: 15000, frecuencia_semanal: 4, percepcion_impacto: 'alto',
    sesgo_gratificacion_inmediata: 4, sesgo_presente: 4, sesgo_aprobacion_social: 5,
    gatillo_estres: 4, gatillo_ansiedad: 4, gatillo_recompensa: 4, emocion_detonante: 'Presión / Parche social',
    bf_estres_financiero: 4, bf_tranquilidad: 2, bf_capacidad_ahorro: 2, bf_planificacion_futura: 2,
    estrategia_autocontrol: 'Ninguna / Evito mirar el saldo', meta_personal_tipo: 'Matrícula / Semestre', meta_personal_monto_cop: 2500000,
    reflexion_posgasto: 'Por salir con amigos y pedir carro por aplicación cuando salgo cansado termino gastando más del 20% de lo que gano.'
  },
  {
    session_uuid: 'seed-nf-007', es_semilla: true, facultad: 'Arquitectura / Diseño', semestre: '3-4', rango_edad: '18-19', fuente_ingreso: 'Apoyo familiar', ingreso_mensual_cop: 650000,
    categoria_gasto_hormiga: 'Suscripciones digitales', gasto_unitario_cop: 7500, frecuencia_semanal: 2, percepcion_impacto: 'nulo',
    sesgo_gratificacion_inmediata: 4, sesgo_presente: 5, sesgo_aprobacion_social: 3,
    gatillo_estres: 3, gatillo_ansiedad: 3, gatillo_recompensa: 4, emocion_detonante: 'Aburrimiento / Rutina',
    bf_estres_financiero: 3, bf_tranquilidad: 2, bf_capacidad_ahorro: 2, bf_planificacion_futura: 2,
    estrategia_autocontrol: 'Presupuesto mental aproximado', meta_personal_tipo: 'Tecnología / Laptop', meta_personal_monto_cop: 2600000,
    reflexion_posgasto: 'Uno no siente los débitos automáticos de apps y plataformas hasta que intenta comprar materiales y no alcanza.'
  },
  {
    session_uuid: 'seed-nf-008', es_semilla: true, facultad: 'Derecho / Ciencias Políticas', semestre: '5-6', rango_edad: '20-21', fuente_ingreso: 'Beca / Subsidio', ingreso_mensual_cop: 620000,
    categoria_gasto_hormiga: 'Café / Bebidas', gasto_unitario_cop: 4000, frecuencia_semanal: 2, percepcion_impacto: 'leve_moderado',
    sesgo_gratificacion_inmediata: 2, sesgo_presente: 1, sesgo_aprobacion_social: 2,
    gatillo_estres: 2, gatillo_ansiedad: 2, gatillo_recompensa: 2, emocion_detonante: 'Recompensa / Disfrute',
    bf_estres_financiero: 2, bf_tranquilidad: 4, bf_capacidad_ahorro: 4, bf_planificacion_futura: 5,
    estrategia_autocontrol: 'Fricción / Pausa antes de comprar', meta_personal_tipo: 'Fondo de tranquilidad / Ahorro', meta_personal_monto_cop: 1500000,
    reflexion_posgasto: 'Esperar unos segundos y preguntarme si es hambre real o ansiedad antes de pagar con QR me redujo a la mitad los gastos hormiga.'
  },
  {
    session_uuid: 'seed-nf-009', es_semilla: true, facultad: 'Psicología', semestre: '1-2', rango_edad: '18-19', fuente_ingreso: 'Apoyo familiar', ingreso_mensual_cop: 360000,
    categoria_gasto_hormiga: 'Snacks / Comida rápida', gasto_unitario_cop: 7500, frecuencia_semanal: 5, percepcion_impacto: 'leve_moderado',
    sesgo_gratificacion_inmediata: 5, sesgo_presente: 5, sesgo_aprobacion_social: 4,
    gatillo_estres: 5, gatillo_ansiedad: 5, gatillo_recompensa: 5, emocion_detonante: 'Tristeza / Bajón',
    bf_estres_financiero: 5, bf_tranquilidad: 1, bf_capacidad_ahorro: 1, bf_planificacion_futura: 1,
    estrategia_autocontrol: 'Ninguna / Evito mirar el saldo', meta_personal_tipo: 'Ropa / Bienestar personal', meta_personal_monto_cop: 700000,
    reflexion_posgasto: 'En los huecos largos entre clases cuando estoy bajoneada compro comida chatarra sin pensar; me calma 10 minutos y luego me estresa.'
  },
  {
    session_uuid: 'seed-nf-010', es_semilla: true, facultad: 'Ingeniería', semestre: '7-8', rango_edad: '22-23', fuente_ingreso: 'Trabajo parcial', ingreso_mensual_cop: 1050000,
    categoria_gasto_hormiga: 'Transporte / Apps movilidad', gasto_unitario_cop: 11000, frecuencia_semanal: 2, percepcion_impacto: 'leve_moderado',
    sesgo_gratificacion_inmediata: 2, sesgo_presente: 2, sesgo_aprobacion_social: 2,
    gatillo_estres: 3, gatillo_ansiedad: 2, gatillo_recompensa: 3, emocion_detonante: 'Estrés / Cortisol académico',
    bf_estres_financiero: 2, bf_tranquilidad: 4, bf_capacidad_ahorro: 4, bf_planificacion_futura: 4,
    estrategia_autocontrol: 'Bolsillos separados por ingreso', meta_personal_tipo: 'Tecnología / Laptop', meta_personal_monto_cop: 2500000,
    reflexion_posgasto: 'Dejo un tope fijo semanal para transporte de emergencia y el resto va directo al ahorro del computador.'
  },
  {
    session_uuid: 'seed-nf-011', es_semilla: true, facultad: 'Contaduría Pública', semestre: '1-2', rango_edad: '18-19', fuente_ingreso: 'Apoyo familiar', ingreso_mensual_cop: 400000,
    categoria_gasto_hormiga: 'Snacks / Comida rápida', gasto_unitario_cop: 7000, frecuencia_semanal: 4, percepcion_impacto: 'leve_moderado',
    sesgo_gratificacion_inmediata: 4, sesgo_presente: 4, sesgo_aprobacion_social: 4,
    gatillo_estres: 4, gatillo_ansiedad: 4, gatillo_recompensa: 5, emocion_detonante: 'Tristeza / Bajón',
    bf_estres_financiero: 4, bf_tranquilidad: 2, bf_capacidad_ahorro: 2, bf_planificacion_futura: 2,
    estrategia_autocontrol: 'Presupuesto mental aproximado', meta_personal_tipo: 'Viaje académico / Vacaciones', meta_personal_monto_cop: 1100000,
    reflexion_posgasto: 'Creía que gastar siete mil pesos no afectaba nada, pero sumado al mes se lleva casi el 30% de mi mesada.'
  },
  {
    session_uuid: 'seed-nf-012', es_semilla: true, facultad: 'Comunicación / Humanidades', semestre: '3-4', rango_edad: '20-21', fuente_ingreso: 'Mixto (Familia + Trabajo/Beca)', ingreso_mensual_cop: 680000,
    categoria_gasto_hormiga: 'Compras online / Microcompras', gasto_unitario_cop: 18000, frecuencia_semanal: 2, percepcion_impacto: 'leve_moderado',
    sesgo_gratificacion_inmediata: 5, sesgo_presente: 4, sesgo_aprobacion_social: 4,
    gatillo_estres: 3, gatillo_ansiedad: 4, gatillo_recompensa: 5, emocion_detonante: 'Recompensa / Disfrute',
    bf_estres_financiero: 4, bf_tranquilidad: 2, bf_capacidad_ahorro: 2, bf_planificacion_futura: 2,
    estrategia_autocontrol: 'Presupuesto mental aproximado', meta_personal_tipo: 'Ropa / Bienestar personal', meta_personal_monto_cop: 900000,
    reflexion_posgasto: 'Ver descuentos en redes en la noche activa un impulso inmediato de recompensa después de estudiar todo el día.'
  },
  {
    session_uuid: 'seed-nf-013', es_semilla: true, facultad: 'Psicología', semestre: '7-8', rango_edad: '22-23', fuente_ingreso: 'Trabajo parcial', ingreso_mensual_cop: 920000,
    categoria_gasto_hormiga: 'Café / Bebidas', gasto_unitario_cop: 5000, frecuencia_semanal: 2, percepcion_impacto: 'nulo',
    sesgo_gratificacion_inmediata: 2, sesgo_presente: 2, sesgo_aprobacion_social: 1,
    gatillo_estres: 2, gatillo_ansiedad: 2, gatillo_recompensa: 3, emocion_detonante: 'Recompensa / Disfrute',
    bf_estres_financiero: 1, bf_tranquilidad: 5, bf_capacidad_ahorro: 4, bf_planificacion_futura: 5,
    estrategia_autocontrol: 'Fricción / Pausa antes de comprar', meta_personal_tipo: 'Fondo de tranquilidad / Ahorro', meta_personal_monto_cop: 2000000,
    reflexion_posgasto: 'Entender mis gatillos emocionales me permitió disfrutar dos cafés por semana sin culpa y manteniendo mi ahorro.'
  },
  {
    session_uuid: 'seed-nf-014', es_semilla: true, facultad: 'Ingeniería', semestre: '5-6', rango_edad: '20-21', fuente_ingreso: 'Apoyo familiar', ingreso_mensual_cop: 520000,
    categoria_gasto_hormiga: 'Snacks / Comida rápida', gasto_unitario_cop: 8000, frecuencia_semanal: 5, percepcion_impacto: 'leve_moderado',
    sesgo_gratificacion_inmediata: 4, sesgo_presente: 5, sesgo_aprobacion_social: 3,
    gatillo_estres: 5, gatillo_ansiedad: 4, gatillo_recompensa: 4, emocion_detonante: 'Estrés / Cortisol académico',
    bf_estres_financiero: 4, bf_tranquilidad: 2, bf_capacidad_ahorro: 1, bf_planificacion_futura: 2,
    estrategia_autocontrol: 'Ninguna / Evito mirar el saldo', meta_personal_tipo: 'Tecnología / Laptop', meta_personal_monto_cop: 2300000,
    reflexion_posgasto: 'En laboratorios largos pido snacks y bebidas energizantes por puro agotamiento; siempre digo que el próximo lunes ahorro.'
  },
  {
    session_uuid: 'seed-nf-015', es_semilla: true, facultad: 'Contaduría Pública', semestre: '7-8', rango_edad: '24-25', fuente_ingreso: 'Trabajo parcial', ingreso_mensual_cop: 1250000,
    categoria_gasto_hormiga: 'Suscripciones digitales', gasto_unitario_cop: 10000, frecuencia_semanal: 2, percepcion_impacto: 'leve_moderado',
    sesgo_gratificacion_inmediata: 2, sesgo_presente: 2, sesgo_aprobacion_social: 2,
    gatillo_estres: 2, gatillo_ansiedad: 2, gatillo_recompensa: 3, emocion_detonante: 'Aburrimiento / Rutina',
    bf_estres_financiero: 2, bf_tranquilidad: 4, bf_capacidad_ahorro: 5, bf_planificacion_futura: 4,
    estrategia_autocontrol: 'Bolsillos separados por ingreso', meta_personal_tipo: 'Matrícula / Semestre', meta_personal_monto_cop: 2800000,
    reflexion_posgasto: 'Audito mis suscripciones cada trimestre y uso efectivo o tope semanal para gastos menores en la universidad.'
  },
  {
    session_uuid: 'seed-nf-016', es_semilla: true, facultad: 'Administración / Economía', semestre: '3-4', rango_edad: '18-19', fuente_ingreso: 'Apoyo familiar', ingreso_mensual_cop: 620000,
    categoria_gasto_hormiga: 'Café / Bebidas', gasto_unitario_cop: 5000, frecuencia_semanal: 3, percepcion_impacto: 'leve_moderado',
    sesgo_gratificacion_inmediata: 4, sesgo_presente: 3, sesgo_aprobacion_social: 4,
    gatillo_estres: 3, gatillo_ansiedad: 3, gatillo_recompensa: 4, emocion_detonante: 'Presión / Parche social',
    bf_estres_financiero: 3, bf_tranquilidad: 3, bf_capacidad_ahorro: 2, bf_planificacion_futura: 3,
    estrategia_autocontrol: 'Efectivo / Tope semanal fijo', meta_personal_tipo: 'Viaje académico / Vacaciones', meta_personal_monto_cop: 1400000,
    reflexion_posgasto: 'Ir a tomar café con el grupo entre bloques es social, cuesta decir que no aunque uno esté corto de presupuesto.'
  },
  {
    session_uuid: 'seed-nf-017', es_semilla: true, facultad: 'Psicología', semestre: '3-4', rango_edad: '20-21', fuente_ingreso: 'Beca / Subsidio', ingreso_mensual_cop: 440000,
    categoria_gasto_hormiga: 'Snacks / Comida rápida', gasto_unitario_cop: 7500, frecuencia_semanal: 4, percepcion_impacto: 'leve_moderado',
    sesgo_gratificacion_inmediata: 4, sesgo_presente: 4, sesgo_aprobacion_social: 3,
    gatillo_estres: 5, gatillo_ansiedad: 5, gatillo_recompensa: 4, emocion_detonante: 'Ansiedad / Preocupación',
    bf_estres_financiero: 5, bf_tranquilidad: 2, bf_capacidad_ahorro: 1, bf_planificacion_futura: 2,
    estrategia_autocontrol: 'Ninguna / Evito mirar el saldo', meta_personal_tipo: 'Fondo de tranquilidad / Ahorro', meta_personal_monto_cop: 1000000,
    reflexion_posgasto: 'La ansiedad por las notas y por la plata se mezclan; compro algo pequeño para calmarme y termina siendo un círculo vicioso.'
  },
  {
    session_uuid: 'seed-nf-018', es_semilla: true, facultad: 'Arquitectura / Diseño', semestre: '5-6', rango_edad: '22-23', fuente_ingreso: 'Mixto (Familia + Trabajo/Beca)', ingreso_mensual_cop: 780000,
    categoria_gasto_hormiga: 'Papelería / Campus', gasto_unitario_cop: 5500, frecuencia_semanal: 3, percepcion_impacto: 'leve_moderado',
    sesgo_gratificacion_inmediata: 3, sesgo_presente: 4, sesgo_aprobacion_social: 2,
    gatillo_estres: 4, gatillo_ansiedad: 3, gatillo_recompensa: 3, emocion_detonante: 'Estrés / Cortisol académico',
    bf_estres_financiero: 3, bf_tranquilidad: 3, bf_capacidad_ahorro: 3, bf_planificacion_futura: 3,
    estrategia_autocontrol: 'Efectivo / Tope semanal fijo', meta_personal_tipo: 'Tecnología / Laptop', meta_personal_monto_cop: 2400000,
    reflexion_posgasto: 'Cuando planeo las entregas compro lo justo, pero si me coge la tarde gasto el doble en impresiones y domicilios.'
  },
  {
    session_uuid: 'seed-nf-019', es_semilla: true, facultad: 'Derecho / Ciencias Políticas', semestre: '3-4', rango_edad: '20-21', fuente_ingreso: 'Apoyo familiar', ingreso_mensual_cop: 680000,
    categoria_gasto_hormiga: 'Compras online / Microcompras', gasto_unitario_cop: 9500, frecuencia_semanal: 2, percepcion_impacto: 'alto',
    sesgo_gratificacion_inmediata: 5, sesgo_presente: 4, sesgo_aprobacion_social: 4,
    gatillo_estres: 4, gatillo_ansiedad: 4, gatillo_recompensa: 5, emocion_detonante: 'Recompensa / Disfrute',
    bf_estres_financiero: 4, bf_tranquilidad: 2, bf_capacidad_ahorro: 2, bf_planificacion_futura: 2,
    estrategia_autocontrol: 'Presupuesto mental aproximado', meta_personal_tipo: 'Viaje académico / Vacaciones', meta_personal_monto_cop: 1500000,
    reflexion_posgasto: 'El pago en un clic elimina el dolor de pagar; solo siento el impacto real cuando reviso el extracto a fin de mes.'
  },
  {
    session_uuid: 'seed-nf-020', es_semilla: true, facultad: 'Contaduría Pública', semestre: '5-6', rango_edad: '24-25', fuente_ingreso: 'Trabajo parcial', ingreso_mensual_cop: 1150000,
    categoria_gasto_hormiga: 'Café / Bebidas', gasto_unitario_cop: 5000, frecuencia_semanal: 2, percepcion_impacto: 'leve_moderado',
    sesgo_gratificacion_inmediata: 1, sesgo_presente: 2, sesgo_aprobacion_social: 2,
    gatillo_estres: 2, gatillo_ansiedad: 1, gatillo_recompensa: 2, emocion_detonante: 'Recompensa / Disfrute',
    bf_estres_financiero: 1, bf_tranquilidad: 5, bf_capacidad_ahorro: 5, bf_planificacion_futura: 5,
    estrategia_autocontrol: 'Bolsillos separados por ingreso', meta_personal_tipo: 'Fondo de tranquilidad / Ahorro', meta_personal_monto_cop: 2200000,
    reflexion_posgasto: 'Asignar un presupuesto realista que incluye disfrute sin culpa me dio mucha tranquilidad mental durante el semestre.'
  }
];

/**
 * Utilidades estadísticas deterministas para Objetivo Específico 2 y Metodología:
 * Correlación de Pearson (r) y Regresión Lineal Múltiple por Mínimos Cuadrados Ordinarios (OLS)
 */
function pearsonR(xs, ys) {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return 0;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const denom = Math.sqrt(denX * denY);
  return denom === 0 ? 0 : Number((num / denom).toFixed(2));
}

function stdDev(arr) {
  if (arr.length < 2) return 1;
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  const variance = arr.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (arr.length - 1);
  return Math.sqrt(variance) || 1;
}

function solveLinearSystem(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(M[row][col]) > Math.abs(M[pivot][col])) pivot = row;
    }
    if (Math.abs(M[pivot][col]) < 1e-10) return null;
    [M[col], M[pivot]] = [M[pivot], M[col]];
    const div = M[col][col];
    for (let j = col; j <= n; j++) M[col][j] /= div;
    for (let row = 0; row < n; row++) {
      if (row !== col) {
        const factor = M[row][col];
        for (let j = col; j <= n; j++) M[row][j] -= factor * M[col][j];
      }
    }
  }
  return M.map(row => row[n]);
}

export function computeNeurofinanzasInferentialStats(rows = []) {
  if (!Array.isArray(rows) || rows.length < 5) {
    return {
      sufficientSample: false,
      n: rows.length || 0,
      correlations: {
        sesgosVsBienestar: 0,
        emocionVsBienestar: 0,
        proporcionVsBienestar: 0,
        sesgosVsProporcion: 0
      },
      regression: {
        rSquared: 0,
        intercept: 0,
        betaSesgosStd: 0,
        betaEmocionesStd: 0,
        betaProporcionStd: 0
      }
    };
  }

  const y = rows.map(r => Number(r.indice_bienestar_financiero));
  const x1 = rows.map(r => Number(r.score_sesgos_cognitivos));
  const x2 = rows.map(r => Number(r.score_factores_emocionales));
  const x3 = rows.map(r => Number(r.proporcion_presupuesto_pct));

  const correlations = {
    sesgosVsBienestar: pearsonR(x1, y),
    emocionVsBienestar: pearsonR(x2, y),
    proporcionVsBienestar: pearsonR(x3, y),
    sesgosVsProporcion: pearsonR(x1, x3)
  };

  // Matriz de diseño X = [1, x1, x2, x3]
  const X = rows.map((_, i) => [1, x1[i], x2[i], x3[i]]);
  const p = 4;
  const XtX = Array.from({ length: p }, () => Array(p).fill(0));
  const Xty = Array(p).fill(0);

  for (let i = 0; i < rows.length; i++) {
    for (let j = 0; j < p; j++) {
      Xty[j] += X[i][j] * y[i];
      for (let k = 0; k < p; k++) {
        XtX[j][k] += X[i][j] * X[i][k];
      }
    }
  }
  // Regularización infinitesimal de cresta (1e-6) para estabilidad si hay colinealidad en muestras pequeñas
  for (let j = 1; j < p; j++) XtX[j][j] += 1e-6;

  const betas = solveLinearSystem(XtX, Xty) || [50, 0, 0, 0];
  const meanY = y.reduce((a, b) => a + b, 0) / y.length;
  let ssTot = 0;
  let ssRes = 0;
  for (let i = 0; i < y.length; i++) {
    const yHat = betas[0] + betas[1] * x1[i] + betas[2] * x2[i] + betas[3] * x3[i];
    ssTot += (y[i] - meanY) ** 2;
    ssRes += (y[i] - yHat) ** 2;
  }
  const rSquared = ssTot > 0 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 0;

  const sdY = stdDev(y);
  const betaSesgosStd = Number(((betas[1] * stdDev(x1)) / sdY).toFixed(2));
  const betaEmocionesStd = Number(((betas[2] * stdDev(x2)) / sdY).toFixed(2));
  const betaProporcionStd = Number(((betas[3] * stdDev(x3)) / sdY).toFixed(2));

  return {
    sufficientSample: true,
    n: rows.length,
    correlations,
    regression: {
      rSquared: Number(rSquared.toFixed(2)),
      intercept: Number(betas[0].toFixed(1)),
      betaSesgosRaw: Number(betas[1].toFixed(2)),
      betaEmocionesRaw: Number(betas[2].toFixed(2)),
      betaProporcionRaw: Number(betas[3].toFixed(2)),
      betaSesgosStd,
      betaEmocionesStd,
      betaProporcionStd
    }
  };
}

export class NeurofinanzasDatabase {
  constructor(dbFilePath = DEFAULT_DB_PATH) {
    this.dbFilePath = dbFilePath;
    if (dbFilePath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbFilePath), { recursive: true });
    }
    this.db = new DatabaseSync(dbFilePath);
    this.initSchema();
    this.ensureSeedIfEmpty();
  }

  initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS participantes_neurofinanzas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_uuid TEXT UNIQUE NOT NULL,
        creado_en TEXT NOT NULL DEFAULT (datetime('now')),
        es_semilla INTEGER NOT NULL DEFAULT 0,
        sincronizado_pg INTEGER NOT NULL DEFAULT 0,
        consentimiento_aceptado INTEGER NOT NULL DEFAULT 1,

        facultad TEXT NOT NULL,
        semestre TEXT NOT NULL,
        rango_edad TEXT NOT NULL,
        fuente_ingreso TEXT NOT NULL,
        ingreso_mensual_cop INTEGER NOT NULL DEFAULT 0,

        categoria_gasto_hormiga TEXT NOT NULL,
        gasto_unitario_cop INTEGER NOT NULL DEFAULT 0,
        frecuencia_semanal INTEGER NOT NULL DEFAULT 0,
        fuga_mensual_estimada_cop INTEGER NOT NULL DEFAULT 0,
        fuga_anual_estimada_cop INTEGER NOT NULL DEFAULT 0,
        proporcion_presupuesto_pct REAL NOT NULL DEFAULT 0,
        tramo_presupuesto TEXT NOT NULL,
        nivel_gasto_hormiga TEXT NOT NULL,
        percepcion_impacto TEXT NOT NULL,
        brecha_percepcion_realidad INTEGER NOT NULL DEFAULT 0,

        sesgo_gratificacion_inmediata INTEGER NOT NULL DEFAULT 3,
        sesgo_presente INTEGER NOT NULL DEFAULT 3,
        sesgo_aprobacion_social INTEGER NOT NULL DEFAULT 3,
        score_sesgos_cognitivos INTEGER NOT NULL DEFAULT 50,

        gatillo_estres INTEGER NOT NULL DEFAULT 3,
        gatillo_ansiedad INTEGER NOT NULL DEFAULT 3,
        gatillo_recompensa INTEGER NOT NULL DEFAULT 3,
        score_factores_emocionales INTEGER NOT NULL DEFAULT 50,
        emocion_detonante TEXT NOT NULL,
        valencia_afectiva INTEGER NOT NULL DEFAULT 0,
        activacion_afectiva INTEGER NOT NULL DEFAULT 3,

        bf_estres_financiero INTEGER NOT NULL DEFAULT 3,
        bf_tranquilidad INTEGER NOT NULL DEFAULT 3,
        bf_capacidad_ahorro INTEGER NOT NULL DEFAULT 3,
        bf_planificacion_futura INTEGER NOT NULL DEFAULT 3,
        indice_bienestar_financiero INTEGER NOT NULL DEFAULT 50,

        impulso_limbico_score INTEGER NOT NULL DEFAULT 50,
        regulacion_prefrontal_score INTEGER NOT NULL DEFAULT 50,

        estrategia_autocontrol TEXT NOT NULL,
        meta_personal_tipo TEXT NOT NULL,
        meta_personal_monto_cop INTEGER NOT NULL DEFAULT 0,
        meses_retraso_meta REAL NOT NULL DEFAULT 0,
        reflexion_posgasto TEXT DEFAULT '',
        categoria_tematica TEXT NOT NULL,
        candidato_fase_cualitativa INTEGER NOT NULL DEFAULT 0,
        perfil_neurofinanciero TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_local_nf_cat ON participantes_neurofinanzas (categoria_gasto_hormiga);
      CREATE INDEX IF NOT EXISTS idx_local_nf_emo ON participantes_neurofinanzas (emocion_detonante);
      CREATE INDEX IF NOT EXISTS idx_local_nf_niv ON participantes_neurofinanzas (nivel_gasto_hormiga);
      CREATE INDEX IF NOT EXISTS idx_local_nf_seed ON participantes_neurofinanzas (es_semilla);

      CREATE VIEW IF NOT EXISTS vw_emocion_por_categoria AS
      SELECT
        emocion_detonante,
        categoria_gasto_hormiga,
        COUNT(*) AS total_estudiantes,
        ROUND(COUNT(*) * 100.0 / (SELECT CASE WHEN COUNT(*)=0 THEN 1 ELSE COUNT(*) END FROM participantes_neurofinanzas), 1) AS porcentaje_muestra,
        ROUND(AVG(fuga_mensual_estimada_cop), 0) AS fuga_mensual_prom_cop,
        ROUND(AVG(proporcion_presupuesto_pct), 1) AS proporcion_presupuesto_prom_pct
      FROM participantes_neurofinanzas
      GROUP BY emocion_detonante, categoria_gasto_hormiga
      ORDER BY total_estudiantes DESC;

      CREATE VIEW IF NOT EXISTS vw_kpis_neurofinanzas AS
      SELECT
        COUNT(*) AS muestra_cuantitativa_n,
        ROUND(AVG(proporcion_presupuesto_pct), 1) AS proporcion_presupuesto_media_pct,
        ROUND(AVG(CASE WHEN proporcion_presupuesto_pct >= 10 THEN 100.0 ELSE 0.0 END), 1) AS supera_10pct_ingreso_pct,
        ROUND(AVG(brecha_percepcion_realidad * 100.0), 1) AS brecha_percepcion_pct,
        ROUND(AVG(score_sesgos_cognitivos), 1) AS sesgos_cognitivos_media,
        ROUND(AVG(indice_bienestar_financiero), 1) AS bienestar_financiero_medio,
        ROUND(AVG(impulso_limbico_score), 1) AS impulso_limbico_medio,
        ROUND(AVG(regulacion_prefrontal_score), 1) AS regulacion_prefrontal_media,
        SUM(fuga_anual_estimada_cop) AS fuga_anual_acumulada_cop
      FROM participantes_neurofinanzas;
    `);
  }

  ensureSeedIfEmpty() {
    const row = this.db.prepare('SELECT COUNT(*) AS cnt FROM participantes_neurofinanzas').get();
    if (!row || Number(row.cnt) === 0) {
      this.seedPilotData();
    }
  }

  seedPilotData() {
    for (const item of PILOT_SUBMISSIONS) {
      this.insertSubmission(item, { skipRemoteSync: true, internalSeed: true });
    }
    return PILOT_SUBMISSIONS.length;
  }

  clearSeedData() {
    const res = this.db.prepare('DELETE FROM participantes_neurofinanzas WHERE es_semilla = 1').run();
    return Number(res.changes || 0);
  }

  wipeAllData() {
    const res = this.db.prepare('DELETE FROM participantes_neurofinanzas').run();
    return Number(res.changes || 0);
  }

  async insertSubmission(rawInput, options = {}) {
    const isInternal = Boolean(options.internalSeed || options.skipRemoteSync);
    const safeInput = isInternal
      ? { ...(rawInput || {}) }
      : { ...(rawInput || {}), es_semilla: false };

    const ev = evaluateNeurofinanzasSubmission(safeInput);

    // Blindaje Append-Only: una petición externa jamás puede sobrescribir un registro existente ni un seed-*
    if (!isInternal) {
      const existing = this.db
        .prepare('SELECT 1 FROM participantes_neurofinanzas WHERE session_uuid = ? LIMIT 1')
        .get(ev.session_uuid);
      if (existing || ev.session_uuid.startsWith('seed-')) {
        ev.session_uuid = `nf-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      }
    }

    const stmt = this.db.prepare(`
      INSERT INTO participantes_neurofinanzas (
        session_uuid, es_semilla, sincronizado_pg, consentimiento_aceptado,
        facultad, semestre, rango_edad, fuente_ingreso, ingreso_mensual_cop,
        categoria_gasto_hormiga, gasto_unitario_cop, frecuencia_semanal,
        fuga_mensual_estimada_cop, fuga_anual_estimada_cop, proporcion_presupuesto_pct,
        tramo_presupuesto, nivel_gasto_hormiga, percepcion_impacto, brecha_percepcion_realidad,
        sesgo_gratificacion_inmediata, sesgo_presente, sesgo_aprobacion_social, score_sesgos_cognitivos,
        gatillo_estres, gatillo_ansiedad, gatillo_recompensa, score_factores_emocionales,
        emocion_detonante, valencia_afectiva, activacion_afectiva,
        bf_estres_financiero, bf_tranquilidad, bf_capacidad_ahorro, bf_planificacion_futura, indice_bienestar_financiero,
        impulso_limbico_score, regulacion_prefrontal_score,
        estrategia_autocontrol, meta_personal_tipo, meta_personal_monto_cop, meses_retraso_meta,
        reflexion_posgasto, categoria_tematica, candidato_fase_cualitativa, perfil_neurofinanciero
      ) VALUES (
        ?, ?, 0, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?
      )
      ON CONFLICT(session_uuid) DO NOTHING
    `);

    stmt.run(
      ev.session_uuid,
      ev.es_semilla ? 1 : 0,
      ev.consentimiento_aceptado ? 1 : 0,
      ev.facultad,
      ev.semestre,
      ev.rango_edad,
      ev.fuente_ingreso,
      ev.ingreso_mensual_cop,
      ev.categoria_gasto_hormiga,
      ev.gasto_unitario_cop,
      ev.frecuencia_semanal,
      ev.fuga_mensual_estimada_cop,
      ev.fuga_anual_estimada_cop,
      ev.proporcion_presupuesto_pct,
      ev.tramo_presupuesto,
      ev.nivel_gasto_hormiga,
      ev.percepcion_impacto,
      ev.brecha_percepcion_realidad ? 1 : 0,
      ev.sesgo_gratificacion_inmediata,
      ev.sesgo_presente,
      ev.sesgo_aprobacion_social,
      ev.score_sesgos_cognitivos,
      ev.gatillo_estres,
      ev.gatillo_ansiedad,
      ev.gatillo_recompensa,
      ev.score_factores_emocionales,
      ev.emocion_detonante,
      ev.valencia_afectiva,
      ev.activacion_afectiva,
      ev.bf_estres_financiero,
      ev.bf_tranquilidad,
      ev.bf_capacidad_ahorro,
      ev.bf_planificacion_futura,
      ev.indice_bienestar_financiero,
      ev.impulso_limbico_score,
      ev.regulacion_prefrontal_score,
      ev.estrategia_autocontrol,
      ev.meta_personal_tipo,
      ev.meta_personal_monto_cop,
      ev.meses_retraso_meta,
      ev.reflexion_posgasto,
      ev.categoria_tematica,
      ev.candidato_fase_cualitativa ? 1 : 0,
      ev.perfil_neurofinanciero
    );

    let pgSyncResult = { synced: false, reason: 'local_only' };
    if (!options.skipRemoteSync) {
      pgSyncResult = await this.syncRecordToSupabase(ev);
    }

    return {
      record: ev,
      postgresSync: pgSyncResult
    };
  }

  runSelectQuery(sqlText) {
    if (typeof sqlText !== 'string' || !sqlText.trim()) {
      throw new Error('La consulta SQL no puede estar vacía.');
    }

    const stripped = sqlText
      .replace(/--.*$/gm, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .trim()
      .replace(/;+\s*$/, '');

    if (!stripped) {
      throw new Error('La consulta SQL no contiene ninguna instrucción ejecutable.');
    }
    if (stripped.includes(';')) {
      throw new Error('Por seguridad, ejecuta una sola sentencia SELECT a la vez (sin múltiples ";" intermedios).');
    }
    if (!/^(SELECT|WITH)\b/i.test(stripped)) {
      throw new Error('Modo seguro activo: la consola interactiva solo permite consultas de lectura (SELECT o WITH).');
    }

    const forbidden = /\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|TRUNCATE|ATTACH|DETACH|PRAGMA|VACUUM|REINDEX|sqlite_master|sqlite_schema|sqlite_temp_master|sqlite_sequence|load_extension|randomblob|zeroblob)\b/i;
    if (forbidden.test(stripped)) {
      throw new Error('Se detectó una palabra clave o tabla interna restringida no permitida en la consola de análisis.');
    }

    const normalizedSql = stripped
      .replace(/\bpublic\.participantes_neurofinanzas\b/gi, 'participantes_neurofinanzas')
      .replace(/\bpublic\.vw_emocion_por_categoria\b/gi, 'vw_emocion_por_categoria')
      .replace(/\bpublic\.vw_kpis_neurofinanzas\b/gi, 'vw_kpis_neurofinanzas')
      .replace(/\bTRUE\b/gi, '1')
      .replace(/\bFALSE\b/gi, '0');

    const t0 = performance.now();
    const rows = this.db.prepare(normalizedSql).all().map(r => {
      const copy = { ...r };
      delete copy.sincronizado_pg;
      return copy;
    });
    const durationMs = Number((performance.now() - t0).toFixed(2));
    const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

    return {
      columns,
      rows,
      rowCount: rows.length,
      durationMs
    };
  }

  getStandDashboardStats({ includeSeed = true } = {}) {
    const whereClause = includeSeed ? '' : 'WHERE es_semilla = 0';
    const counts = this.db.prepare(`
      SELECT
        COUNT(*) AS total_all,
        SUM(CASE WHEN es_semilla = 0 THEN 1 ELSE 0 END) AS total_real,
        SUM(CASE WHEN es_semilla = 1 THEN 1 ELSE 0 END) AS total_seed,
        SUM(CASE WHEN sincronizado_pg = 1 THEN 1 ELSE 0 END) AS total_synced_pg
      FROM participantes_neurofinanzas
    `).get();

    const kpiRow = this.db.prepare(`
      SELECT
        COUNT(*) AS n,
        ROUND(COALESCE(AVG(proporcion_presupuesto_pct), 0), 1) AS proporcion_presupuesto_media_pct,
        ROUND(COALESCE(AVG(CASE WHEN proporcion_presupuesto_pct >= 5 AND proporcion_presupuesto_pct < 10 THEN 100.0 ELSE 0.0 END), 0), 1) AS tramo_5a9_pct,
        ROUND(COALESCE(AVG(CASE WHEN proporcion_presupuesto_pct >= 10 THEN 100.0 ELSE 0.0 END), 0), 1) AS supera_10pct_ingreso_pct,
        ROUND(COALESCE(AVG(CASE WHEN percepcion_impacto IN ('leve_moderado', 'nulo') THEN 100.0 ELSE 0.0 END), 0), 1) AS percibe_leve_moderado_pct,
        ROUND(COALESCE(AVG(brecha_percepcion_realidad * 100.0), 0), 1) AS brecha_percepcion_pct,
        ROUND(COALESCE(AVG(score_sesgos_cognitivos), 0), 1) AS sesgos_cognitivos_media,
        ROUND(COALESCE(AVG(score_factores_emocionales), 0), 1) AS factores_emocionales_media,
        ROUND(COALESCE(AVG(indice_bienestar_financiero), 0), 1) AS bienestar_financiero_medio,
        ROUND(COALESCE(AVG(impulso_limbico_score), 0), 1) AS impulso_limbico_medio,
        ROUND(COALESCE(AVG(regulacion_prefrontal_score), 0), 1) AS regulacion_prefrontal_media,
        COALESCE(SUM(fuga_mensual_estimada_cop), 0) AS fuga_mensual_total_cop,
        COALESCE(SUM(fuga_anual_estimada_cop), 0) AS fuga_anual_total_cop,
        ROUND(COALESCE(AVG(fuga_mensual_estimada_cop), 0), 0) AS fuga_mensual_promedio_cop,
        ROUND(COALESCE(AVG(fuga_anual_estimada_cop), 0), 0) AS fuga_anual_promedio_cop,
        ROUND(COALESCE(AVG(meses_retraso_meta), 0), 1) AS meses_retraso_promedio
      FROM participantes_neurofinanzas
      ${whereClause}
    `).get();

    const n = Number(kpiRow?.n || 0);
    const safeDenom = n > 0 ? n : 1;

    const allFilteredRows = this.db.prepare(`
      SELECT * FROM participantes_neurofinanzas ${whereClause}
    `).all().map(r => ({ ...r }));

    const inferential = computeNeurofinanzasInferentialStats(allFilteredRows);

    const profiles = this.db.prepare(`
      SELECT
        perfil_neurofinanciero,
        COUNT(*) AS count,
        ROUND(COUNT(*) * 100.0 / ${safeDenom}, 1) AS pct,
        ROUND(AVG(indice_bienestar_financiero), 1) AS avg_bienestar,
        ROUND(AVG(proporcion_presupuesto_pct), 1) AS avg_proporcion_pct,
        ROUND(AVG(fuga_mensual_estimada_cop), 0) AS avg_fuga_mensual
      FROM participantes_neurofinanzas
      ${whereClause}
      GROUP BY perfil_neurofinanciero
      ORDER BY count DESC
    `).all().map(r => ({ ...r }));

    const emotionCategoryMatrix = this.db.prepare(`
      SELECT
        emocion_detonante,
        categoria_gasto_hormiga,
        COUNT(*) AS count,
        ROUND(COUNT(*) * 100.0 / ${safeDenom}, 1) AS pct_global,
        ROUND(AVG(fuga_mensual_estimada_cop), 0) AS avg_fuga_mensual,
        ROUND(AVG(proporcion_presupuesto_pct), 1) AS avg_prop_pct
      FROM participantes_neurofinanzas
      ${whereClause}
      GROUP BY emocion_detonante, categoria_gasto_hormiga
      ORDER BY count DESC
    `).all().map(r => ({ ...r }));

    const byCategory = this.db.prepare(`
      SELECT
        categoria_gasto_hormiga AS categoria,
        COUNT(*) AS count,
        ROUND(COUNT(*) * 100.0 / ${safeDenom}, 1) AS pct,
        ROUND(AVG(frecuencia_semanal), 1) AS avg_frec_sem,
        ROUND(AVG(gasto_unitario_cop), 0) AS avg_unitario_cop,
        ROUND(AVG(fuga_mensual_estimada_cop), 0) AS avg_fuga_mensual,
        ROUND(AVG(proporcion_presupuesto_pct), 1) AS avg_prop_pct
      FROM participantes_neurofinanzas
      ${whereClause}
      GROUP BY categoria_gasto_hormiga
      ORDER BY count DESC
    `).all().map(r => ({ ...r }));

    const biasesBreakdown = this.db.prepare(`
      SELECT
        ROUND(COALESCE(AVG(sesgo_gratificacion_inmediata), 0), 2) AS gratificacion_inmediata,
        ROUND(COALESCE(AVG(sesgo_presente), 0), 2) AS sesgo_presente,
        ROUND(COALESCE(AVG(sesgo_aprobacion_social), 0), 2) AS aprobacion_social,
        ROUND(COALESCE(AVG(gatillo_estres), 0), 2) AS gatillo_estres,
        ROUND(COALESCE(AVG(gatillo_ansiedad), 0), 2) AS gatillo_ansiedad,
        ROUND(COALESCE(AVG(gatillo_recompensa), 0), 2) AS gatillo_recompensa,
        ROUND(COALESCE(AVG(bf_estres_financiero), 0), 2) AS bf_estres_financiero,
        ROUND(COALESCE(AVG(bf_tranquilidad), 0), 2) AS bf_tranquilidad,
        ROUND(COALESCE(AVG(bf_capacidad_ahorro), 0), 2) AS bf_capacidad_ahorro,
        ROUND(COALESCE(AVG(bf_planificacion_futura), 0), 2) AS bf_planificacion_futura
      FROM participantes_neurofinanzas
      ${whereClause}
    `).get();

    const byStrategy = this.db.prepare(`
      SELECT
        estrategia_autocontrol AS estrategia,
        COUNT(*) AS count,
        ROUND(AVG(indice_bienestar_financiero), 1) AS avg_bienestar,
        ROUND(AVG(proporcion_presupuesto_pct), 1) AS avg_prop_pct
      FROM participantes_neurofinanzas
      ${whereClause}
      GROUP BY estrategia_autocontrol
      ORDER BY avg_bienestar DESC
    `).all().map(r => ({ ...r }));

    const byIncomeSource = this.db.prepare(`
      SELECT
        fuente_ingreso,
        COUNT(*) AS count,
        ROUND(AVG(ingreso_mensual_cop), 0) AS avg_ingreso_cop,
        ROUND(AVG(proporcion_presupuesto_pct), 1) AS avg_prop_pct,
        ROUND(AVG(indice_bienestar_financiero), 1) AS avg_bienestar
      FROM participantes_neurofinanzas
      ${whereClause}
      GROUP BY fuente_ingreso
      ORDER BY count DESC
    `).all().map(r => ({ ...r }));

    // Selección de Submuestra Cualitativa de Máxima Variación (12–15 participantes: Bajo, Medio y Alto)
    const qualitativeSubsample = [];
    for (const level of ['Alto', 'Medio', 'Bajo']) {
      const candidates = this.db.prepare(`
        SELECT id, facultad, semestre, rango_edad, fuente_ingreso, nivel_gasto_hormiga,
               proporcion_presupuesto_pct, indice_bienestar_financiero, categoria_gasto_hormiga,
               emocion_detonante, categoria_tematica, reflexion_posgasto
        FROM participantes_neurofinanzas
        ${whereClause ? `${whereClause} AND` : 'WHERE'}
        nivel_gasto_hormiga = ? AND TRIM(reflexion_posgasto) <> ''
        ORDER BY id DESC
        LIMIT 5
      `).all(level).map(r => ({ ...r }));
      qualitativeSubsample.push(...candidates);
    }

    const thematicSummary = this.db.prepare(`
      SELECT
        categoria_tematica,
        COUNT(*) AS count,
        ROUND(COUNT(*) * 100.0 / ${safeDenom}, 1) AS pct
      FROM participantes_neurofinanzas
      ${whereClause}
      GROUP BY categoria_tematica
      ORDER BY count DESC
    `).all().map(r => ({ ...r }));

    const snackSadRow = this.db.prepare(`
      SELECT
        COUNT(*) AS cnt,
        ROUND(COUNT(*) * 100.0 / ${safeDenom}, 1) AS pct_global
      FROM participantes_neurofinanzas
      ${whereClause ? `${whereClause} AND` : 'WHERE'}
      categoria_gasto_hormiga = 'Snacks / Comida rápida'
      AND emocion_detonante IN ('Tristeza / Bajón', 'Estrés / Cortisol académico', 'Ansiedad / Preocupación')
    `).get();

    // Generación dinámica de conclusiones alineadas con los 3 Objetivos Específicos
    const conclusions = [];
    if (n > 0) {
      conclusions.push(
        `[Objetivo 1 · Magnitud y Brecha Percepción-Realidad] En los ${n} universitarios evaluados, el gasto hormiga representa en promedio el ${kpiRow.proporcion_presupuesto_media_pct}% de su ingreso mensual ($ ${Number(kpiRow.fuga_mensual_promedio_cop).toLocaleString('es-CO')} COP/mes); el ${kpiRow.supera_10pct_ingreso_pct}% supera el umbral crítico del 10% del presupuesto, pero el ${kpiRow.percibe_leve_moderado_pct}% percibe su impacto como "leve o moderado" (${kpiRow.brecha_percepcion_pct}% presenta brecha de subestimación acumulativa).`
      );
      const snackDistressPct = Number(snackSadRow?.pct_global || 0);
      const topPair = emotionCategoryMatrix[0];
      if (snackDistressPct > 0) {
        conclusions.push(
          `[Objetivo 2 · Gatillos Neuroemocionales] El ${snackDistressPct}% de la muestra recurre específicamente a "Snacks / Comida rápida" bajo estados de tristeza, estrés académico o ansiedad (válvula límbica de regulación emocional).` +
          (topPair ? ` El cruce individual más frecuente es "${topPair.categoria_gasto_hormiga}" detonado por "${topPair.emocion_detonante}" (${topPair.pct_global}%).` : '')
        );
      }
      if (inferential.sufficientSample) {
        conclusions.push(
          `[Objetivo 2 · Modelo Correlacional y Regresión Múltiple] Los sesgos cognitivos (r = ${inferential.correlations.sesgosVsBienestar}), los factores emocionales (r = ${inferential.correlations.emocionVsBienestar}) y la proporción de gasto hormiga (r = ${inferential.correlations.proporcionVsBienestar}) explican el ${Math.round(inferential.regression.rSquared * 100)}% de la varianza del Bienestar Financiero Percibido (R² = ${inferential.regression.rSquared}; pesos estandarizados β_sesgos = ${inferential.regression.betaSesgosStd}, β_emoción = ${inferential.regression.betaEmocionesStd}, β_proporción = ${inferential.regression.betaProporcionStd}).`
        );
      }
      const topTheme = thematicSummary[0];
      if (topTheme) {
        conclusions.push(
          `[Objetivo 3 · Fase Cualitativa y Autocontrol] El análisis temático preliminar destaca "${topTheme.categoria_tematica}" (${topTheme.pct}%), seleccionando automáticamente ${qualitativeSubsample.length} casos de máxima variación (bajo, medio y alto gasto hormiga) para entrevista semiestructurada.`
        );
      }
    }

    return {
      counts: {
        activeSampleN: n,
        targetSampleN: 250,
        targetSampleRange: '250–300',
        qualitativeTargetRange: '12–15',
        qualitativeSelectedCount: qualitativeSubsample.length,
        totalAll: Number(counts?.total_all || 0),
        totalReal: Number(counts?.total_real || 0),
        totalSeed: Number(counts?.total_seed || 0),
        totalSyncedPg: Number(counts?.total_synced_pg || 0),
        includeSeed
      },
      kpis: {
        proporcionPresupuestoMediaPct: Number(kpiRow?.proporcion_presupuesto_media_pct || 0),
        tramo5a9Pct: Number(kpiRow?.tramo_5a9_pct || 0),
        supera10PctIngresoPct: Number(kpiRow?.supera_10pct_ingreso_pct || 0),
        percibeLeveModeradoPct: Number(kpiRow?.percibe_leve_moderado_pct || 0),
        brechaPercepcionPct: Number(kpiRow?.brecha_percepcion_pct || 0),
        sesgosCognitivosMedia: Number(kpiRow?.sesgos_cognitivos_media || 0),
        factoresEmocionalesMedia: Number(kpiRow?.factores_emocionales_media || 0),
        bienestarFinancieroMedio: Number(kpiRow?.bienestar_financiero_medio || 0),
        impulsoLimbicoMedio: Number(kpiRow?.impulso_limbico_medio || 0),
        regulacionPrefrontalMedia: Number(kpiRow?.regulacion_prefrontal_media || 0),
        fugaMensualTotalCop: Number(kpiRow?.fuga_mensual_total_cop || 0),
        fugaAnualTotalCop: Number(kpiRow?.fuga_anual_total_cop || 0),
        fugaMensualPromedioCop: Number(kpiRow?.fuga_mensual_promedio_cop || 0),
        fugaAnualPromedioCop: Number(kpiRow?.fuga_anual_promedio_cop || 0),
        mesesRetrasoPromedio: Number(kpiRow?.meses_retraso_promedio || 0)
      },
      inferential,
      biasesBreakdown: biasesBreakdown || {},
      profiles,
      emotionCategoryMatrix,
      byCategory,
      byStrategy,
      byIncomeSource,
      qualitativeSubsample,
      thematicSummary,
      conclusions,
      profileCatalog: NEURO_PROFILES
    };
  }

  // =========================================================================
  // CONECTOR POSTGRESQL EN LA NUBE (SUPABASE REST / POSTGREST)
  // =========================================================================
  getSupabaseConfig() {
    if (this.dbFilePath === ':memory:') {
      return { supabaseUrl: '', supabaseAnonKey: '', enabled: false, source: 'memory_test' };
    }
    const envUrl = process.env.SUPABASE_URL || '';
    const envKey = process.env.SUPABASE_ANON_KEY || '';
    if (envUrl && envKey) {
      return { supabaseUrl: envUrl.replace(/\/+$/, ''), supabaseAnonKey: envKey, enabled: true, source: 'env' };
    }
    try {
      if (fs.existsSync(SUPABASE_CONFIG_PATH)) {
        const parsed = JSON.parse(fs.readFileSync(SUPABASE_CONFIG_PATH, 'utf8'));
        return {
          supabaseUrl: String(parsed.supabaseUrl || '').trim().replace(/\/+$/, ''),
          supabaseAnonKey: String(parsed.supabaseAnonKey || '').trim(),
          enabled: Boolean(parsed.supabaseUrl && parsed.supabaseAnonKey)
        };
      }
    } catch (_) {}
    return { supabaseUrl: '', supabaseAnonKey: '', enabled: false };
  }

  saveSupabaseConfig({ supabaseUrl = '', supabaseAnonKey = '' } = {}) {
    const cleanUrl = String(supabaseUrl || '').trim().replace(/\/+$/, '');
    const cleanKey = String(supabaseAnonKey || '').trim();
    fs.writeFileSync(
      SUPABASE_CONFIG_PATH,
      JSON.stringify({ supabaseUrl: cleanUrl, supabaseAnonKey: cleanKey, updatedAt: new Date().toISOString() }, null, 2),
      'utf8'
    );
    return { supabaseUrl: cleanUrl, enabled: Boolean(cleanUrl && cleanKey) };
  }

  async testSupabaseConnection(customUrl, customKey) {
    const cfg = (customUrl && customKey)
      ? { supabaseUrl: customUrl.trim().replace(/\/+$/, ''), supabaseAnonKey: customKey.trim() }
      : this.getSupabaseConfig();

    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) {
      return { ok: false, message: 'Falta configurar SUPABASE_URL o SUPABASE_ANON_KEY.' };
    }

    try {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/participantes_neurofinanzas?select=id&limit=1`, {
        method: 'GET',
        headers: {
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${cfg.supabaseAnonKey}`
        }
      });

      if (res.ok) {
        return { ok: true, message: 'Conexión exitosa con PostgreSQL en Supabase (tabla public.participantes_neurofinanzas activa).' };
      }
      const errText = await res.text();
      if (res.status === 404 || errText.includes('participantes_neurofinanzas')) {
        return {
          ok: false,
          message: 'Conectó a Supabase, pero aún falta ejecutar el script sql/postgresql_supabase_setup.sql en el SQL Editor de Supabase.'
        };
      }
      return { ok: false, message: `Respuesta HTTP ${res.status} desde Supabase: ${errText.slice(0, 180)}` };
    } catch (err) {
      return { ok: false, message: `No fue posible contactar Supabase (${err.message}). El respaldo SQL local sigue guardando todo.` };
    }
  }

  formatRowForPostgres(row) {
    return {
      session_uuid: row.session_uuid,
      es_semilla: Boolean(row.es_semilla),
      consentimiento_aceptado: Boolean(row.consentimiento_aceptado),
      facultad: row.facultad,
      semestre: row.semestre,
      rango_edad: row.rango_edad,
      fuente_ingreso: row.fuente_ingreso,
      ingreso_mensual_cop: Number(row.ingreso_mensual_cop),
      categoria_gasto_hormiga: row.categoria_gasto_hormiga,
      gasto_unitario_cop: Number(row.gasto_unitario_cop),
      frecuencia_semanal: Number(row.frecuencia_semanal),
      fuga_mensual_estimada_cop: Number(row.fuga_mensual_estimada_cop),
      fuga_anual_estimada_cop: Number(row.fuga_anual_estimada_cop),
      proporcion_presupuesto_pct: Number(row.proporcion_presupuesto_pct),
      tramo_presupuesto: row.tramo_presupuesto,
      nivel_gasto_hormiga: row.nivel_gasto_hormiga,
      percepcion_impacto: row.percepcion_impacto,
      brecha_percepcion_realidad: Boolean(row.brecha_percepcion_realidad),
      sesgo_gratificacion_inmediata: Number(row.sesgo_gratificacion_inmediata),
      sesgo_presente: Number(row.sesgo_presente),
      sesgo_aprobacion_social: Number(row.sesgo_aprobacion_social),
      score_sesgos_cognitivos: Number(row.score_sesgos_cognitivos),
      gatillo_estres: Number(row.gatillo_estres),
      gatillo_ansiedad: Number(row.gatillo_ansiedad),
      gatillo_recompensa: Number(row.gatillo_recompensa),
      score_factores_emocionales: Number(row.score_factores_emocionales),
      emocion_detonante: row.emocion_detonante,
      valencia_afectiva: Number(row.valencia_afectiva),
      activacion_afectiva: Number(row.activacion_afectiva),
      bf_estres_financiero: Number(row.bf_estres_financiero),
      bf_tranquilidad: Number(row.bf_tranquilidad),
      bf_capacidad_ahorro: Number(row.bf_capacidad_ahorro),
      bf_planificacion_futura: Number(row.bf_planificacion_futura),
      indice_bienestar_financiero: Number(row.indice_bienestar_financiero),
      impulso_limbico_score: Number(row.impulso_limbico_score),
      regulacion_prefrontal_score: Number(row.regulacion_prefrontal_score),
      estrategia_autocontrol: row.estrategia_autocontrol,
      meta_personal_tipo: row.meta_personal_tipo,
      meta_personal_monto_cop: Number(row.meta_personal_monto_cop),
      meses_retraso_meta: Number(row.meses_retraso_meta),
      reflexion_posgasto: row.reflexion_posgasto || '',
      categoria_tematica: row.categoria_tematica,
      candidato_fase_cualitativa: Boolean(row.candidato_fase_cualitativa),
      perfil_neurofinanciero: row.perfil_neurofinanciero
    };
  }

  async syncRecordToSupabase(row) {
    const cfg = this.getSupabaseConfig();
    if (!cfg.enabled) {
      return { synced: false, reason: 'supabase_not_configured' };
    }
    try {
      const payload = [this.formatRowForPostgres(row)];
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/participantes_neurofinanzas?on_conflict=session_uuid`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${cfg.supabaseAnonKey}`,
          Prefer: 'resolution=ignore-duplicates,return=minimal'
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        this.db.prepare('UPDATE participantes_neurofinanzas SET sincronizado_pg = 1 WHERE session_uuid = ?').run(row.session_uuid);
        return { synced: true };
      }
      return { synced: false, reason: `HTTP ${res.status}` };
    } catch (_) {
      return { synced: false, reason: 'network_error' };
    }
  }

  async syncAllPendingToSupabase({ includeSeed = false } = {}) {
    const cfg = this.getSupabaseConfig();
    if (!cfg.enabled) {
      return { ok: false, syncedCount: 0, message: 'Configura primero SUPABASE_URL y SUPABASE_ANON_KEY.' };
    }
    const filterSeed = includeSeed ? '' : 'AND es_semilla = 0';
    const pending = this.db.prepare(`SELECT * FROM participantes_neurofinanzas WHERE sincronizado_pg = 0 ${filterSeed}`).all();
    if (pending.length === 0) {
      return { ok: true, syncedCount: 0, message: 'No hay registros pendientes por sincronizar.' };
    }
    try {
      const payload = pending.map(r => this.formatRowForPostgres(r));
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/participantes_neurofinanzas?on_conflict=session_uuid`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${cfg.supabaseAnonKey}`,
          Prefer: 'resolution=ignore-duplicates,return=minimal'
        },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        return { ok: false, syncedCount: 0, message: `Error Supabase HTTP ${res.status}` };
      }
      const markStmt = this.db.prepare('UPDATE participantes_neurofinanzas SET sincronizado_pg = 1 WHERE session_uuid = ?');
      for (const r of pending) markStmt.run(r.session_uuid);
      return { ok: true, syncedCount: pending.length, message: `Se sincronizaron ${pending.length} registros con PostgreSQL en Supabase.` };
    } catch (err) {
      return { ok: false, syncedCount: 0, message: `Error de red: ${err.message}` };
    }
  }

  async pullFromSupabaseToLocal() {
    const cfg = this.getSupabaseConfig();
    if (!cfg.enabled) {
      return { ok: false, importedCount: 0, message: 'Configura primero SUPABASE_URL y SUPABASE_ANON_KEY.' };
    }
    try {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/participantes_neurofinanzas?select=*&order=id.asc`, {
        method: 'GET',
        headers: {
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${cfg.supabaseAnonKey}`
        }
      });
      if (!res.ok) {
        const errBody = await res.text();
        return { ok: false, importedCount: 0, message: `Error al descargar desde Supabase HTTP ${res.status}: ${errBody.slice(0, 160)}` };
      }
      const rows = await res.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        return { ok: true, importedCount: 0, message: 'La tabla en Supabase está activa pero aún no tiene registros remotos.' };
      }
      let imported = 0;
      for (const r of rows) {
        if (!r || !r.session_uuid) continue;
        await this.insertSubmission(r, { skipRemoteSync: true });
        this.db.prepare('UPDATE participantes_neurofinanzas SET sincronizado_pg = 1 WHERE session_uuid = ?').run(r.session_uuid);
        imported++;
      }
      return { ok: true, importedCount: imported, message: `Se hidrataron ${imported} registros desde PostgreSQL (Supabase) hacia el motor SQL.` };
    } catch (err) {
      return { ok: false, importedCount: 0, message: `Error de red al hidratar desde Supabase: ${err.message}` };
    }
  }

  exportPostgresSqlDump({ includeSeed = true } = {}) {
    const whereClause = includeSeed ? '' : 'WHERE es_semilla = 0';
    const rows = this.db.prepare(`SELECT * FROM participantes_neurofinanzas ${whereClause} ORDER BY id ASC`).all();
    const esc = (val) => `'${String(val ?? '').replace(/'/g, "''")}'`;
    const boolPg = (val) => (val ? 'TRUE' : 'FALSE');

    const setupPath = path.resolve(__dirname, '..', 'sql', 'postgresql_supabase_setup.sql');
    const ddlHeader = fs.existsSync(setupPath)
      ? fs.readFileSync(setupPath, 'utf8')
      : '-- Esquema PostgreSQL Neurofinanzas del Gasto Hormiga\n';

    const insertLines = rows.map(r => (
      `INSERT INTO public.participantes_neurofinanzas (` +
      `session_uuid, es_semilla, consentimiento_aceptado, facultad, semestre, rango_edad, fuente_ingreso, ingreso_mensual_cop, ` +
      `categoria_gasto_hormiga, gasto_unitario_cop, frecuencia_semanal, fuga_mensual_estimada_cop, fuga_anual_estimada_cop, ` +
      `proporcion_presupuesto_pct, tramo_presupuesto, nivel_gasto_hormiga, percepcion_impacto, brecha_percepcion_realidad, ` +
      `sesgo_gratificacion_inmediata, sesgo_presente, sesgo_aprobacion_social, score_sesgos_cognitivos, ` +
      `gatillo_estres, gatillo_ansiedad, gatillo_recompensa, score_factores_emocionales, emocion_detonante, valencia_afectiva, activacion_afectiva, ` +
      `bf_estres_financiero, bf_tranquilidad, bf_capacidad_ahorro, bf_planificacion_futura, indice_bienestar_financiero, ` +
      `impulso_limbico_score, regulacion_prefrontal_score, estrategia_autocontrol, meta_personal_tipo, meta_personal_monto_cop, meses_retraso_meta, ` +
      `reflexion_posgasto, categoria_tematica, candidato_fase_cualitativa, perfil_neurofinanciero` +
      `) VALUES (` +
      `${esc(r.session_uuid)}, ${boolPg(r.es_semilla)}, ${boolPg(r.consentimiento_aceptado)}, ${esc(r.facultad)}, ${esc(r.semestre)}, ${esc(r.rango_edad)}, ${esc(r.fuente_ingreso)}, ${Number(r.ingreso_mensual_cop)}, ` +
      `${esc(r.categoria_gasto_hormiga)}, ${Number(r.gasto_unitario_cop)}, ${Number(r.frecuencia_semanal)}, ${Number(r.fuga_mensual_estimada_cop)}, ${Number(r.fuga_anual_estimada_cop)}, ` +
      `${Number(r.proporcion_presupuesto_pct)}, ${esc(r.tramo_presupuesto)}, ${esc(r.nivel_gasto_hormiga)}, ${esc(r.percepcion_impacto)}, ${boolPg(r.brecha_percepcion_realidad)}, ` +
      `${Number(r.sesgo_gratificacion_inmediata)}, ${Number(r.sesgo_presente)}, ${Number(r.sesgo_aprobacion_social)}, ${Number(r.score_sesgos_cognitivos)}, ` +
      `${Number(r.gatillo_estres)}, ${Number(r.gatillo_ansiedad)}, ${Number(r.gatillo_recompensa)}, ${Number(r.score_factores_emocionales)}, ${esc(r.emocion_detonante)}, ${Number(r.valencia_afectiva)}, ${Number(r.activacion_afectiva)}, ` +
      `${Number(r.bf_estres_financiero)}, ${Number(r.bf_tranquilidad)}, ${Number(r.bf_capacidad_ahorro)}, ${Number(r.bf_planificacion_futura)}, ${Number(r.indice_bienestar_financiero)}, ` +
      `${Number(r.impulso_limbico_score)}, ${Number(r.regulacion_prefrontal_score)}, ${esc(r.estrategia_autocontrol)}, ${esc(r.meta_personal_tipo)}, ${Number(r.meta_personal_monto_cop)}, ${Number(r.meses_retraso_meta)}, ` +
      `${esc(r.reflexion_posgasto)}, ${esc(r.categoria_tematica)}, ${boolPg(r.candidato_fase_cualitativa)}, ${esc(r.perfil_neurofinanciero)}` +
      `) ON CONFLICT (session_uuid) DO NOTHING;`
    ));

    return `${ddlHeader}\n\n-- ============================================================================\n-- VOLCADO DE DATOS RECOLECTADOS (${rows.length} REGISTROS)\n-- ============================================================================\n${insertLines.join('\n')}\n`;
  }

  exportCsvDump({ includeSeed = true } = {}) {
    const whereClause = includeSeed ? '' : 'WHERE es_semilla = 0';
    const rows = this.db.prepare(`SELECT * FROM participantes_neurofinanzas ${whereClause} ORDER BY id ASC`).all().map(r => ({ ...r }));
    if (rows.length === 0) {
      return 'id,session_uuid,facultad,semestre,rango_edad,fuente_ingreso,categoria_gasto_hormiga,proporcion_presupuesto_pct,indice_bienestar_financiero,perfil_neurofinanciero\n';
    }
    const cols = Object.keys(rows[0]);
    const csvCell = (val) => {
      let s = String(val ?? '');
      if (/^[=+\-@]/.test(s)) s = `'${s}`;
      if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };
    return [cols.join(','), ...rows.map(r => cols.map(c => csvCell(r[c])).join(','))].join('\n');
  }
}

export { NeurofinanzasDatabase as MindsDatabase };

let sharedInstance = null;
export function getSharedDatabase() {
  if (!sharedInstance) {
    sharedInstance = new NeurofinanzasDatabase();
  }
  return sharedInstance;
}
