import { evaluateNeurofinanzasSubmission } from '../engine/neurofinanzas.js';
import { escapeHtml, formatCOP } from './charts.js';

/**
 * Controlador Móvil QR — "Neurofinanzas del gasto hormiga: cómo las compras
 * impulsivas influyen en el bienestar de las finanzas personales"
 * Programa de Contaduría Pública — Universidad de San Buenaventura Bogotá
 *
 * Aplica desde el celular (~2 min) los 3 instrumentos de la Metodología Mixta
 * Explicativa Secuencial + exploración cualitativa, guarda en SQL / PostgreSQL
 * y entrega retroalimentación neurofinanciera no punitiva.
 */

const HORMIGA_CATEGORIES = [
  'Snacks / Comida rápida',
  'Café / Bebidas',
  'Transporte / Apps movilidad',
  'Suscripciones digitales',
  'Compras online / Microcompras',
  'Papelería / Campus'
];

const EMOTION_TRIGGERS = [
  { id: 'Recompensa / Disfrute', label: 'Recompensa / Válvula de disfrute' },
  { id: 'Estrés / Cortisol académico', label: 'Estrés / Carga académica' },
  { id: 'Ansiedad / Preocupación', label: 'Ansiedad / Preocupación' },
  { id: 'Tristeza / Bajón', label: 'Tristeza / Bajón anímico' },
  { id: 'Aburrimiento / Rutina', label: 'Aburrimiento / Huecos de clase' },
  { id: 'Presión / Parche social', label: 'Aprobación / Parche social' }
];

const PERSONAL_GOALS = [
  { id: 'Fondo de tranquilidad / Ahorro', label: 'Fondo de tranquilidad / Ahorro', defaultAmount: 1400000 },
  { id: 'Viaje académico / Vacaciones', label: 'Viaje académico / Vacaciones', defaultAmount: 1500000 },
  { id: 'Tecnología / Laptop', label: 'Laptop / Equipo de estudio', defaultAmount: 2200000 },
  { id: 'Matrícula / Semestre', label: 'Matrícula / Semestre', defaultAmount: 2500000 },
  { id: 'Ropa / Bienestar personal', label: 'Ropa / Bienestar personal', defaultAmount: 800000 }
];

const AUTOCONTROL_STRATEGIES = [
  'Ninguna / Evito mirar el saldo',
  'Presupuesto mental aproximado',
  'Bolsillos separados por ingreso',
  'Fricción / Pausa antes de comprar',
  'Efectivo / Tope semanal fijo'
];

const BRAND_LOGO_SVG = `
  <svg class="brand-logo-svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="3"/>
    <path d="M6 16V10M10 16V8M14 16V12M18 16V7"/>
    <circle cx="18" cy="7" r="1.5" fill="currentColor"/>
  </svg>
`;

/**
 * Todas las respuestas arrancan vacías (null / ''): un valor marcado de antemano
 * ancla la respuesta y contamina la medición. El consentimiento también debe ser
 * una acción activa del participante.
 */
function createInitialDraft() {
  return {
    step: 0,
    consentimiento_aceptado: false,
    es_estudiante_pregrado: null,
    facultad: '',
    semestre: '',
    rango_edad: '',
    fuente_ingreso: '',
    ingreso_mensual_cop: null,

    // Microexperimento entre sujetos: asignación aleatoria 50/50 al crear cada participante
    experimento_condicion: Math.random() < 0.5 ? 'control' : 'escasez',
    experimento_intencion_compra: null,

    // Instrumento 1: Hábitos de Gasto Hormiga
    categoria_gasto_hormiga: null,
    gasto_unitario_cop: null,
    frecuencia_semanal: null,
    percepcion_impacto: null,

    // Instrumento 2: Sesgos Cognitivos + Factores Emocionales (Likert 1..5)
    sesgo_gratificacion_inmediata: null,
    sesgo_presente: null,
    sesgo_aprobacion_social: null,
    item_atencion_1: null,
    gatillo_estres: null,
    gatillo_ansiedad: null,
    gatillo_recompensa: null,
    emocion_detonante: null,

    // Instrumento 3: Bienestar Financiero Percibido (Likert 1..5) + Cualitativo
    bf_estres_financiero: null,
    bf_tranquilidad: null,
    bf_capacidad_ahorro: null,
    bf_planificacion_futura: null,
    item_atencion_2: null,
    estrategia_autocontrol: '',
    meta_personal_tipo: '',
    meta_personal_monto_cop: null,
    reflexion_posgasto: '',

    lastResult: null,
    dbStatusText: ''
  };
}

function isAnswered(val) {
  return val !== null && val !== undefined && val !== '';
}

/** Devuelve true si todo está respondido; si no, avisa qué falta. */
function requireAnswers(checks) {
  const missing = checks.filter(([val]) => !isAnswered(val)).map(([, label]) => label);
  if (missing.length === 0) return true;
  alert(`Para continuar, responde: \n\n- ${missing.join('\n- ')}`);
  return false;
}

function selectOptions(values, current, placeholder = 'Selecciona…') {
  return `<option value="" ${isAnswered(current) ? '' : 'selected'} disabled>${placeholder}</option>` +
    values.map(v => `<option value="${escapeHtml(v)}" ${current === v ? 'selected' : ''}>${escapeHtml(v)}</option>`).join('');
}

let draft = createInitialDraft();

export function initStandMobileView(options = {}) {
  const mount = document.getElementById('stand-mobile-mount');
  if (!mount) return;
  renderStandStep(mount, options);
}

function renderStepper(currentStep) {
  const labels = ['Perfil', 'Hábitos', 'Sesgos', 'Bienestar'];
  return `
    <div class="stand-stepper">
      ${labels.map((lbl, idx) => {
        const cls = idx < currentStep ? 'done' : (idx === currentStep ? 'active' : '');
        return `<div class="stand-step-pill ${cls}">${idx + 1}. ${lbl}</div>`;
      }).join('')}
    </div>
  `;
}

function renderLikertRow(field, title, subtitle, currentVal, points = 5, minLabel = 'Nada / Nunca', maxLabel = 'Totalmente / Siempre') {
  const values = Array.from({ length: points }, (_, i) => i + 1);
  return `
    <div class="stand-q-block" style="padding: 11px 12px;">
      <div class="stand-q-title" style="margin-bottom: 2px;">${escapeHtml(title)}</div>
      <div style="font-size: 0.73rem; color: var(--text-muted); margin-bottom: 8px;">${escapeHtml(subtitle)}</div>
      <div style="display: grid; grid-template-columns: repeat(${points}, 1fr); gap: 6px;" data-likert-field="${escapeHtml(field)}">
        ${values.map(num => `
          <button type="button" class="stand-choice-btn ${Number(currentVal) === num ? 'selected' : ''}" data-likert-val="${num}" style="text-align: center; padding: 8px 4px; font-family: var(--font-mono); font-weight: 700;">
            ${num}
          </button>
        `).join('')}
      </div>
      <div style="display: flex; justify-content: space-between; font-size: 0.66rem; color: var(--text-muted); margin-top: 4px;">
        <span>1 · ${escapeHtml(minLabel)}</span>
        <span>${points} · ${escapeHtml(maxLabel)}</span>
      </div>
    </div>
  `;
}

/** Escenario de compra del microexperimento: idéntico salvo el mensaje de escasez/urgencia. */
function renderExperimentScenario(condition) {
  const scarcityBadge = condition === 'escasez'
    ? `<div class="badge mono" style="display: inline-block; margin-top: 8px;">SOLO HOY · QUEDAN 3 UNIDADES</div>`
    : '';
  return `
    <div class="stand-q-block">
      <div class="stand-q-title">Imagina que estás entre clases y pasas por la cafetería. Ves esto:</div>
      <div style="border: 1px solid var(--border-subtle); border-radius: 10px; padding: 14px; text-align: center; margin-top: 6px;">
        <div style="font-size: 0.95rem; font-weight: 700;">Café + croissant</div>
        <div class="mono" style="font-size: 1.1rem; font-weight: 800; margin-top: 4px;">${formatCOP(9500)}</div>
        ${scarcityBadge}
      </div>
    </div>
  `;
}

function bindLikertControls(mount) {
  mount.querySelectorAll('[data-likert-field]').forEach(group => {
    const field = group.getAttribute('data-likert-field');
    group.querySelectorAll('[data-likert-val]').forEach(btn => {
      btn.addEventListener('click', () => {
        group.querySelectorAll('[data-likert-val]').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        draft[field] = parseInt(btn.getAttribute('data-likert-val'), 10) || null;
      });
    });
  });
}

function renderStandStep(mount, options = {}) {
  // =========================================================================
  // PASO 0: CONSENTIMIENTO Y PERFIL UNIVERSITARIO (18 A 25 AÑOS)
  // =========================================================================
  if (draft.step === 0) {
    mount.innerHTML = `
      <div class="stand-shell-card">
        <div class="stand-brand-bar">
          <div style="display: flex; align-items: center; gap: 10px;">
            ${BRAND_LOGO_SVG}
            <div>
              <span class="stand-logo-title">Neurofinanzas · Gasto Hormiga</span>
              <span class="stand-logo-sub">Contaduría Pública · Universidad de San Buenaventura Bogotá</span>
            </div>
          </div>
          <span class="badge mono">QR · 4 MIN</span>
        </div>

        ${renderStepper(0)}

        <div class="stand-q-block">
          <div class="stand-q-title">Autoevaluación de hábitos de gasto hormiga</div>
          <p style="font-size: 0.8rem; color: var(--text-secondary); line-height: 1.45;">
            Responde según tu experiencia real: no hay respuestas buenas ni malas. Al final recibirás una <strong>retroalimentación educativa</strong> sobre tus hábitos de gasto (no es un diagnóstico psicológico).
          </p>
        </div>

        <div class="stand-q-block">
          <div class="stand-q-title">¿Eres estudiante de pregrado actualmente?</div>
          <div class="stand-choices" data-choice-field="es_estudiante_pregrado" style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px;">
            <button type="button" class="stand-choice-btn ${draft.es_estudiante_pregrado === 'si' ? 'selected' : ''}" data-choice-val="si">Sí</button>
            <button type="button" class="stand-choice-btn ${draft.es_estudiante_pregrado === 'no' ? 'selected' : ''}" data-choice-val="no">No</button>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
          <div class="form-group">
            <label class="form-label" for="stnd-facultad">Facultad / Programa</label>
            <select id="stnd-facultad" class="form-select">
              ${selectOptions([
                'Contaduría Pública',
                'Administración / Economía',
                'Ingeniería',
                'Derecho / Ciencias Políticas',
                'Arquitectura / Diseño',
                'Ciencias Humanas y Sociales',
                'Externo / Visitante Expo'
              ], draft.facultad)}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="stnd-semestre">Semestre actual</label>
            <select id="stnd-semestre" class="form-select">
              ${selectOptions(['1-2', '3-4', '5-6', '7-8', '9-10', 'Egresado / Docente'], draft.semestre)}
            </select>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
          <div class="form-group">
            <label class="form-label" for="stnd-edad">Edad</label>
            <select id="stnd-edad" class="form-select">
              <option value="" ${draft.rango_edad ? '' : 'selected'} disabled>Selecciona…</option>
              ${['Menos de 18', '18-19', '20-21', '22-23', '24-25', 'Más de 25'].map(r => `<option value="${r}" ${draft.rango_edad === r ? 'selected' : ''}>${r} años</option>`).join('')}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="stnd-fuente">Fuente principal de ingreso</label>
            <select id="stnd-fuente" class="form-select">
              ${selectOptions([
                'Apoyo familiar',
                'Beca / Subsidio',
                'Trabajo parcial',
                'Mixto (Familia + Trabajo/Beca)'
              ], draft.fuente_ingreso)}
            </select>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="stnd-ingreso">Presupuesto / Ingreso mensual disponible (COP)</label>
          <input type="number" id="stnd-ingreso" class="form-input mono" min="50000" step="50000" placeholder="Ej: 600000" value="${draft.ingreso_mensual_cop ?? ''}">
          <div style="display: flex; gap: 6px; margin-top: 6px; flex-wrap: wrap;">
            ${[350000, 500000, 800000, 1200000].map(v => `<button type="button" class="btn btn-outline btn-sm stnd-inc-btn" data-val="${v}">$${(v / 1000)}k</button>`).join('')}
          </div>
        </div>

        <div class="stand-q-block" style="margin-top: 10px;">
          <label style="display: flex; gap: 10px; align-items: flex-start; cursor: pointer; font-size: 0.76rem; color: var(--text-secondary); line-height: 1.4;">
            <input type="checkbox" id="stnd-consent" ${draft.consentimiento_aceptado ? 'checked' : ''} style="margin-top: 3px;">
            <span>
              <strong>Consentimiento Informado Académico:</strong> Participo de forma voluntaria y confidencial (sin nombre ni documento). Autorizo el uso exclusivamente académico y estadístico de mis respuestas (Ley 1581 de 2012 y Ley 1090 de 2006).
            </span>
          </label>
        </div>

        <button type="button" id="stnd-next-0" class="btn btn-primary btn-block" style="padding: 13px; font-size: 0.95rem; margin-top: 8px;">
          Continuar a Instrumento 1: Hábitos
        </button>
      </div>
    `;

    bindChoiceGroups(mount);

    mount.querySelectorAll('.stnd-inc-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = parseInt(btn.getAttribute('data-val'), 10);
        mount.querySelector('#stnd-ingreso').value = val;
      });
    });

    mount.querySelector('#stnd-next-0').addEventListener('click', () => {
      draft.facultad = mount.querySelector('#stnd-facultad').value;
      draft.semestre = mount.querySelector('#stnd-semestre').value;
      draft.rango_edad = mount.querySelector('#stnd-edad').value;
      draft.fuente_ingreso = mount.querySelector('#stnd-fuente').value;
      const ingreso = parseInt(mount.querySelector('#stnd-ingreso').value, 10);
      draft.ingreso_mensual_cop = ingreso > 0 ? Math.max(50000, ingreso) : null;

      const consent = mount.querySelector('#stnd-consent').checked;
      if (!consent) {
        alert('Para participar debes leer y marcar el consentimiento informado.');
        return;
      }
      draft.consentimiento_aceptado = true;
      if (!requireAnswers([
        [draft.es_estudiante_pregrado, '¿Eres estudiante de pregrado?'],
        [draft.facultad, 'Facultad / Programa'],
        [draft.semestre, 'Semestre actual'],
        [draft.rango_edad, 'Edad'],
        [draft.fuente_ingreso, 'Fuente principal de ingreso'],
        [draft.ingreso_mensual_cop, 'Ingreso mensual disponible']
      ])) {
        return;
      }
      draft.step = 1;
      renderStandStep(mount, options);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    return;
  }

  // =========================================================================
  // PASO 1: CUESTIONARIO DE HÁBITOS DE GASTO HORMIGA (OBJETIVO ESPECÍFICO 1)
  // =========================================================================
  if (draft.step === 1) {
    const calcPreview = () => {
      if (!draft.gasto_unitario_cop || !draft.frecuencia_semanal) return null;
      const mensual = Math.round(draft.gasto_unitario_cop * draft.frecuencia_semanal * 4.33);
      const anual = Math.round(draft.gasto_unitario_cop * draft.frecuencia_semanal * 52);
      const pct = ((mensual / Math.max(1, draft.ingreso_mensual_cop)) * 100).toFixed(1);
      return { mensual, anual, pct };
    };
    const prev = calcPreview();

    mount.innerHTML = `
      <div class="stand-shell-card">
        <div class="stand-brand-bar">
          <div style="display: flex; align-items: center; gap: 10px;">
            ${BRAND_LOGO_SVG}
            <div>
              <span class="stand-logo-title">1. Hábitos de Gasto Hormiga</span>
              <span class="stand-logo-sub">Objetivo 1 · Frecuencia, monto y proporción del presupuesto</span>
            </div>
          </div>
          <span class="badge mono">1 / 3</span>
        </div>

        ${renderStepper(1)}

        ${renderExperimentScenario(draft.experimento_condicion)}

        ${renderLikertRow(
          'experimento_intencion_compra',
          '1. ¿Qué tan probable es que lo compraras en este momento?',
          'Responde con lo primero que sientas.',
          draft.experimento_intencion_compra,
          7,
          'Nada probable',
          'Muy probable'
        )}

        <div class="stand-q-block">
          <div class="stand-q-title">2. ¿En qué categoría realizas más compras pequeñas o impulsivas?</div>
          <div class="stand-choices" data-choice-field="categoria_gasto_hormiga">
            ${HORMIGA_CATEGORIES.map(cat => `
              <button type="button" class="stand-choice-btn ${draft.categoria_gasto_hormiga === cat ? 'selected' : ''}" data-choice-val="${escapeHtml(cat)}">
                ${escapeHtml(cat)}
              </button>
            `).join('')}
          </div>
        </div>

        <!-- La percepción se pregunta ANTES de mostrar el cálculo, para no sesgarla -->
        <div class="stand-q-block">
          <div class="stand-q-title">3. ¿Cómo percibes el impacto de estos gastos pequeños en tu ahorro?</div>
          <div class="stand-choices" data-choice-field="percepcion_impacto">
            <button type="button" class="stand-choice-btn ${draft.percepcion_impacto === 'nulo' ? 'selected' : ''}" data-choice-val="nulo">
              <strong>Nulo o casi imperceptible:</strong> por ser montos bajos no afectan mi mes.
            </button>
            <button type="button" class="stand-choice-btn ${draft.percepcion_impacto === 'leve_moderado' ? 'selected' : ''}" data-choice-val="leve_moderado">
              <strong>Leve o moderado:</strong> sé que suman algo, pero no mucho.
            </button>
            <button type="button" class="stand-choice-btn ${draft.percepcion_impacto === 'alto' ? 'selected' : ''}" data-choice-val="alto">
              <strong>Alto o preocupante:</strong> noto que se llevan buena parte de mi presupuesto.
            </button>
          </div>
        </div>

        <div class="stand-q-block">
          <div class="stand-q-title">4. Monto promedio por compra y frecuencia semanal</div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
            <div>
              <label class="form-label" for="stnd-unitario">Valor promedio (COP)</label>
              <input type="number" id="stnd-unitario" class="form-input mono" min="1000" step="500" placeholder="Ej: 6000" value="${draft.gasto_unitario_cop ?? ''}">
            </div>
            <div>
              <label class="form-label" for="stnd-frecuencia">Veces por semana</label>
              <input type="number" id="stnd-frecuencia" class="form-input mono" min="1" max="25" step="1" placeholder="Ej: 3" value="${draft.frecuencia_semanal ?? ''}">
            </div>
          </div>

          <div class="stand-wallet-strip" style="margin-top: 12px; margin-bottom: 0;">
            <div>
              <span style="font-size: 0.7rem; color: var(--text-muted); text-transform: uppercase;">Acumulado Mensual / % Ingreso</span>
              <div id="stnd-fuga-mes" class="stand-wallet-amount" style="font-size: 1rem;">${prev ? `${formatCOP(prev.mensual)} (${prev.pct}%)` : '—'}</div>
            </div>
            <div style="text-align: right;">
              <span style="font-size: 0.7rem; color: var(--text-muted); text-transform: uppercase;">Proyección Anual</span>
              <div id="stnd-fuga-anio" class="mono" style="font-size: 0.95rem; font-weight: 800; color: var(--gray-0);">${prev ? formatCOP(prev.anual) : '—'}</div>
            </div>
          </div>
        </div>

        <div style="display: flex; gap: 10px; margin-top: 14px;">
          <button type="button" id="stnd-prev-1" class="btn btn-outline" style="flex: 1;">Atrás</button>
          <button type="button" id="stnd-next-1" class="btn btn-primary" style="flex: 2;">2. Sesgos y Emociones</button>
        </div>
      </div>
    `;

    bindChoiceGroups(mount);
    bindLikertControls(mount);

    const inUnit = mount.querySelector('#stnd-unitario');
    const inFreq = mount.querySelector('#stnd-frecuencia');
    const refreshLiveLeak = () => {
      const unit = parseInt(inUnit.value, 10);
      const freq = parseInt(inFreq.value, 10);
      draft.gasto_unitario_cop = unit > 0 ? Math.max(500, unit) : null;
      draft.frecuencia_semanal = freq > 0 ? Math.min(25, freq) : null;
      const p = calcPreview();
      mount.querySelector('#stnd-fuga-mes').textContent = p ? `${formatCOP(p.mensual)} (${p.pct}%)` : '—';
      mount.querySelector('#stnd-fuga-anio').textContent = p ? formatCOP(p.anual) : '—';
    };
    inUnit.addEventListener('input', refreshLiveLeak);
    inFreq.addEventListener('input', refreshLiveLeak);

    mount.querySelector('#stnd-prev-1').addEventListener('click', () => {
      draft.step = 0;
      renderStandStep(mount, options);
    });
    mount.querySelector('#stnd-next-1').addEventListener('click', () => {
      refreshLiveLeak();
      if (!requireAnswers([
        [draft.experimento_intencion_compra, 'Pregunta 1 (probabilidad de compra)'],
        [draft.categoria_gasto_hormiga, 'Pregunta 2 (categoría)'],
        [draft.percepcion_impacto, 'Pregunta 3 (percepción del impacto)'],
        [draft.gasto_unitario_cop, 'Valor promedio por compra'],
        [draft.frecuencia_semanal, 'Veces por semana']
      ])) {
        return;
      }
      draft.step = 2;
      renderStandStep(mount, options);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    return;
  }

  // =========================================================================
  // PASO 2: SESGOS COGNITIVOS Y GATILLOS EMOCIONALES (OBJETIVO ESPECÍFICO 2)
  // =========================================================================
  if (draft.step === 2) {
    mount.innerHTML = `
      <div class="stand-shell-card">
        <div class="stand-brand-bar">
          <div style="display: flex; align-items: center; gap: 10px;">
            ${BRAND_LOGO_SVG}
            <div>
              <span class="stand-logo-title">2. Sesgos y Gatillos Emocionales</span>
              <span class="stand-logo-sub">Objetivo 2 · Sesgos cognitivos y factores emocionales</span>
            </div>
          </div>
          <span class="badge mono">2 / 3</span>
        </div>

        ${renderStepper(2)}

        ${renderLikertRow(
          'sesgo_gratificacion_inmediata',
          'Sesgo 1 · Gratificación inmediata',
          'Prefiero darme un gusto o aprovechar un descuento hoy aunque reduzca mi ahorro del mes.',
          draft.sesgo_gratificacion_inmediata
        )}

        ${renderLikertRow(
          'sesgo_presente',
          'Sesgo 2 · Sesgo de presente',
          'Suelo postergar el control de mis gastos pensando "la próxima semana o el otro mes sí empiezo a ahorrar".',
          draft.sesgo_presente
        )}

        ${renderLikertRow(
          'sesgo_aprobacion_social',
          'Sesgo 3 · Aprobación e influencia social',
          'Hago gastos no planeados para compartir con mi grupo de amigos o no quedarme por fuera de planes.',
          draft.sesgo_aprobacion_social
        )}

        ${renderLikertRow(
          'item_atencion_1',
          'Verificación de lectura',
          'Para confirmar que estás leyendo las preguntas, marca la opción 2 en esta fila.',
          draft.item_atencion_1
        )}

        <div class="stand-q-block">
          <div class="stand-q-title">¿Cuál es el principal gatillo emocional cuando haces estas compras?</div>
          <div class="stand-choices" data-choice-field="emocion_detonante" style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px;">
            ${EMOTION_TRIGGERS.map(em => `
              <button type="button" class="stand-choice-btn ${draft.emocion_detonante === em.id ? 'selected' : ''}" data-choice-val="${escapeHtml(em.id)}" style="padding: 9px 10px; font-size: 0.76rem;">
                ${escapeHtml(em.label)}
              </button>
            `).join('')}
          </div>
        </div>

        ${renderLikertRow(
          'gatillo_estres',
          'Factor Emocional · Estrés académico',
          'En semanas de parciales o entregas aumenta mi frecuencia de compras pequeñas o impulsivas.',
          draft.gatillo_estres
        )}

        ${renderLikertRow(
          'gatillo_ansiedad',
          'Factor Emocional · Ansiedad',
          'Compro pequeños antojos o navego tiendas online para calmar estados de inquietud o tensión.',
          draft.gatillo_ansiedad
        )}

        ${renderLikertRow(
          'gatillo_recompensa',
          'Factor Emocional · Válvula de recompensa ("Me lo merezco")',
          'Siento que estos pequeños gastos son mi premio necesario para sobrellevar la rutina universitaria.',
          draft.gatillo_recompensa
        )}

        <div style="display: flex; gap: 10px; margin-top: 14px;">
          <button type="button" id="stnd-prev-2" class="btn btn-outline" style="flex: 1;">Atrás</button>
          <button type="button" id="stnd-next-2" class="btn btn-primary" style="flex: 2;">3. Bienestar y Autocontrol</button>
        </div>
      </div>
    `;

    bindChoiceGroups(mount);
    bindLikertControls(mount);

    mount.querySelector('#stnd-prev-2').addEventListener('click', () => {
      draft.step = 1;
      renderStandStep(mount, options);
    });
    mount.querySelector('#stnd-next-2').addEventListener('click', () => {
      if (!requireAnswers([
        [draft.sesgo_gratificacion_inmediata, 'Sesgo 1 · Gratificación inmediata'],
        [draft.sesgo_presente, 'Sesgo 2 · Sesgo de presente'],
        [draft.sesgo_aprobacion_social, 'Sesgo 3 · Aprobación social'],
        [draft.item_atencion_1, 'Verificación de lectura'],
        [draft.emocion_detonante, 'Gatillo emocional principal'],
        [draft.gatillo_estres, 'Factor Emocional · Estrés académico'],
        [draft.gatillo_ansiedad, 'Factor Emocional · Ansiedad'],
        [draft.gatillo_recompensa, 'Factor Emocional · Recompensa']
      ])) {
        return;
      }
      draft.step = 3;
      renderStandStep(mount, options);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    return;
  }

  // =========================================================================
  // PASO 3: BIENESTAR FINANCIERO PERCIBIDO Y SIGNIFICADOS CUALITATIVOS
  // =========================================================================
  if (draft.step === 3) {
    mount.innerHTML = `
      <div class="stand-shell-card">
        <div class="stand-brand-bar">
          <div style="display: flex; align-items: center; gap: 10px;">
            ${BRAND_LOGO_SVG}
            <div>
              <span class="stand-logo-title">3. Bienestar y Autocontrol</span>
              <span class="stand-logo-sub">Objetivos 2 y 3 · Escala de Bienestar + Fase Cualitativa</span>
            </div>
          </div>
          <span class="badge mono">3 / 3</span>
        </div>

        ${renderStepper(3)}

        ${renderLikertRow(
          'bf_estres_financiero',
          'Bienestar 1 · Estrés financiero y culpa',
          'Siento tensión, culpa o evito mirar mis cuentas bancarias al acercarse el fin de mes.',
          draft.bf_estres_financiero
        )}

        ${renderLikertRow(
          'bf_tranquilidad',
          'Bienestar 2 · Tranquilidad financiera',
          'Me siento tranquilo/a con la forma en que administro mis recursos durante el semestre.',
          draft.bf_tranquilidad
        )}

        ${renderLikertRow(
          'bf_capacidad_ahorro',
          'Bienestar 3 · Capacidad de ahorro',
          'Logro conservar un margen de ahorro mensual para imprevistos o metas personales.',
          draft.bf_capacidad_ahorro
        )}

        ${renderLikertRow(
          'bf_planificacion_futura',
          'Bienestar 4 · Planificación futura',
          'Organizo anticipadamente mis ingresos pensando en metas de mediano y largo plazo.',
          draft.bf_planificacion_futura
        )}

        ${renderLikertRow(
          'item_atencion_2',
          'Verificación de lectura',
          'Para confirmar que sigues leyendo, marca la opción 4 en esta fila.',
          draft.item_atencion_2
        )}

        <div class="stand-q-block">
          <div class="stand-q-title">¿Qué estrategia de autocontrol utilizas actualmente?</div>
          <select id="stnd-estrategia" class="form-select">
            ${selectOptions(AUTOCONTROL_STRATEGIES, draft.estrategia_autocontrol)}
          </select>

          <div style="margin-top: 10px;">
            <label class="form-label" for="stnd-meta">Meta financiera principal hoy</label>
            <select id="stnd-meta" class="form-select">
              <option value="" ${draft.meta_personal_tipo ? '' : 'selected'} disabled>Selecciona…</option>
              ${PERSONAL_GOALS.map(g => `<option value="${escapeHtml(g.id)}" data-def="${g.defaultAmount}" ${draft.meta_personal_tipo === g.id ? 'selected' : ''}>${escapeHtml(g.label)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="stand-q-block">
          <div class="stand-q-title">Voz Cualitativa (Opcional · Fase Explicativa): ¿Qué significa para ti darte esos gustos vs. controlar tu dinero?</div>
          <textarea id="stnd-reflexion" class="form-input" rows="2" placeholder="Ej: Siento que un café o snack me ayuda a llevar el estrés de parciales, pero a fin de mes me preocupa...">${escapeHtml(draft.reflexion_posgasto)}</textarea>
        </div>

        <div style="display: flex; gap: 10px; margin-top: 14px;">
          <button type="button" id="stnd-prev-3" class="btn btn-outline" style="flex: 1;">Atrás</button>
          <button type="button" id="stnd-submit-all" class="btn btn-primary" style="flex: 2; padding: 12px;">
            Ver mi retroalimentación
          </button>
        </div>
      </div>
    `;

    bindLikertControls(mount);

    const selMeta = mount.querySelector('#stnd-meta');
    selMeta.addEventListener('change', () => {
      const opt = selMeta.options[selMeta.selectedIndex];
      draft.meta_personal_tipo = selMeta.value;
      draft.meta_personal_monto_cop = parseInt(opt.getAttribute('data-def'), 10) || 1400000;
    });

    mount.querySelector('#stnd-prev-3').addEventListener('click', () => {
      draft.step = 2;
      renderStandStep(mount, options);
    });

    mount.querySelector('#stnd-submit-all').addEventListener('click', async (e) => {
      const btn = e.currentTarget;

      draft.estrategia_autocontrol = mount.querySelector('#stnd-estrategia').value;
      draft.meta_personal_tipo = selMeta.value;
      draft.reflexion_posgasto = mount.querySelector('#stnd-reflexion').value.trim();
      if (!requireAnswers([
        [draft.bf_estres_financiero, 'Bienestar 1 · Estrés financiero'],
        [draft.bf_tranquilidad, 'Bienestar 2 · Tranquilidad financiera'],
        [draft.bf_capacidad_ahorro, 'Bienestar 3 · Capacidad de ahorro'],
        [draft.bf_planificacion_futura, 'Bienestar 4 · Planificación futura'],
        [draft.item_atencion_2, 'Verificación de lectura'],
        [draft.estrategia_autocontrol, 'Estrategia de autocontrol'],
        [draft.meta_personal_tipo, 'Meta financiera principal']
      ])) {
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Guardando tus respuestas...';

      try {
        const res = await fetch('/api/stand/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(draft)
        });
        const json = await res.json();
        if (json.ok && json.record) {
          draft.lastResult = json.record;
          draft.dbStatusText = json.postgresSync && json.postgresSync.synced
            ? 'Sincronizado en SQL Local + PostgreSQL (Supabase)'
            : 'Registrado en Base de Datos SQL del Estudio';
        } else {
          draft.lastResult = evaluateNeurofinanzasSubmission(draft);
          draft.dbStatusText = 'Calculado localmente';
        }
      } catch (_) {
        draft.lastResult = evaluateNeurofinanzasSubmission(draft);
        draft.dbStatusText = 'Calculado en modo autónomo offline';
      }

      if (typeof options.onSubmissionSaved === 'function') {
        options.onSubmissionSaved(draft.lastResult);
      }

      draft.step = 4;
      renderStandStep(mount, options);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    return;
  }

  // =========================================================================
  // PASO 4: RETROALIMENTACIÓN NEUROFINANCIERA PERSONALIZADA (NO PUNITIVA)
  // =========================================================================
  const r = draft.lastResult || evaluateNeurofinanzasSubmission(draft);
  const perfil = r.perfil_detalle;

  mount.innerHTML = `
    <div class="stand-shell-card">
      <div class="stand-brand-bar">
        <div style="display: flex; align-items: center; gap: 10px;">
          ${BRAND_LOGO_SVG}
          <div>
            <span class="stand-logo-title">Tu retroalimentación</span>
            <span class="stand-logo-sub">${escapeHtml(draft.dbStatusText)}</span>
          </div>
        </div>
        <span class="badge mono" style="font-size: 0.82rem;">BIENESTAR: ${r.indice_bienestar_financiero}/100</span>
      </div>

      <div class="stand-result-hero">
        <div style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-muted);">Perfil orientativo</div>
        <div class="stand-profile-badge">${escapeHtml(perfil.displayTitle || r.perfil_neurofinanciero)}</div>
        <p style="font-size: 0.82rem; color: var(--text-secondary); line-height: 1.45;">
          ${escapeHtml(perfil.diagnosis)}
        </p>
        <p style="font-size: 0.7rem; color: var(--text-muted); line-height: 1.4; margin-top: 6px;">
          Este resultado es educativo y orientativo, calculado a partir de tus respuestas. No es un diagnóstico psicológico ni clínico.
        </p>
      </div>

      ${r.sugerir_orientacion_bienestar ? `
      <div class="stand-q-block">
        <div class="stand-q-title">Si el dinero te está generando mucho estrés</div>
        <p style="font-size: 0.78rem; color: var(--text-secondary); line-height: 1.45;">
          Tus respuestas muestran un nivel alto de estrés financiero. No estás solo/a: Bienestar Universitario de la Universidad de San Buenaventura ofrece acompañamiento psicológico gratuito para estudiantes.
        </p>
      </div>` : ''}

      <!-- Balance impulso vs. autorregulación -->
      <div class="stand-q-block">
        <div class="stand-q-title">Balance entre impulso y autorregulación</div>

        <div class="stand-thermo-row">
          <div style="display: flex; justify-content: space-between; font-size: 0.75rem;">
            <span>Tendencia al impulso (sesgos + gatillos emocionales)</span>
            <strong class="mono">${r.impulso_limbico_score}%</strong>
          </div>
          <div class="stand-thermo-track">
            <div class="stand-thermo-fill" style="width: ${r.impulso_limbico_score}%;"></div>
          </div>
        </div>

        <div class="stand-thermo-row" style="margin-top: 8px;">
          <div style="display: flex; justify-content: space-between; font-size: 0.75rem;">
            <span>Autorregulación (planificación + ahorro)</span>
            <strong class="mono">${r.regulacion_prefrontal_score}%</strong>
          </div>
          <div class="stand-thermo-track">
            <div class="stand-thermo-fill" style="width: ${r.regulacion_prefrontal_score}%;"></div>
          </div>
        </div>
      </div>

      <!-- Proporción del Presupuesto y Brecha Percepción-Realidad -->
      <div class="stand-q-block">
        <div class="stand-q-title">Proporción Real sobre tu Presupuesto (${escapeHtml(r.categoria_gasto_hormiga)})</div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 8px 0;">
          <div style="background: rgba(255,255,255,0.03); padding: 10px; border-radius: 8px; border: 1px solid var(--border-subtle);">
            <div style="font-size: 0.68rem; color: var(--text-muted);">PESO EN TU PRESUPUESTO</div>
            <div class="mono" style="font-size: 1rem; font-weight: 800;">${r.proporcion_presupuesto_pct}% (${formatCOP(r.fuga_mensual_estimada_cop)}/mes)</div>
          </div>
          <div style="background: rgba(255,255,255,0.03); padding: 10px; border-radius: 8px; border: 1px solid var(--border-subtle);">
            <div style="font-size: 0.68rem; color: var(--text-muted);">ACUMULADO ANUAL</div>
            <div class="mono" style="font-size: 1rem; font-weight: 800;">${formatCOP(r.fuga_anual_estimada_cop)}</div>
          </div>
        </div>
        <p style="font-size: 0.78rem; color: var(--text-secondary); line-height: 1.4;">
          ${r.brecha_percepcion_realidad
            ? `<strong>Brecha entre percepción y cálculo:</strong> Percibías un impacto bajo, pero según tus propias cifras este gasto representa el <strong>${r.proporcion_presupuesto_pct}%</strong> de tu ingreso mensual. Equivale a <strong>${r.meses_retraso_meta} meses</strong> de tu meta (<em>${escapeHtml(r.meta_personal_tipo)}</em>).`
            : `Representa el <strong>${r.proporcion_presupuesto_pct}%</strong> de tu ingreso mensual (estrato <strong>${escapeHtml(r.nivel_gasto_hormiga)}</strong>) y equivale a <strong>${r.meses_retraso_meta} meses</strong> de tu meta (<em>${escapeHtml(r.meta_personal_tipo)}</em>).`}
        </p>
      </div>

      <!-- Sugerencias prácticas no punitivas -->
      <div class="stand-q-block">
        <div class="stand-q-title">Sugerencias prácticas: ${escapeHtml(perfil.prescriptionTitle)}</div>
        <ul style="padding-left: 18px; display: flex; flex-direction: column; gap: 6px; font-size: 0.81rem; color: var(--text-secondary);">
          ${perfil.prescriptionSteps.map(step => `<li>${escapeHtml(step)}</li>`).join('')}
        </ul>
      </div>

      <!-- Debriefing del microexperimento -->
      <div class="stand-q-block">
        <div class="stand-q-title">Sobre la pregunta del café</div>
        <p style="font-size: 0.76rem; color: var(--text-secondary); line-height: 1.45;">
          A la mitad de los participantes, elegidos al azar, se les mostró el producto con el mensaje "Solo hoy · quedan 3 unidades", y a la otra mitad sin él. Así estudiamos si la escasez y la urgencia aumentan las ganas de comprar.
          ${draft.experimento_condicion === 'escasez' ? 'A ti te tocó la versión con el mensaje.' : 'A ti te tocó la versión sin el mensaje.'}
        </p>
      </div>

      <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 16px;">
        <button type="button" id="stnd-open-app-proto" class="btn btn-primary btn-block" style="padding: 13px;">
          Ir al Paso 2: Probar App de Seguimiento No Punitivo (Pausa 10s + Cuentas)
        </button>
        <button type="button" id="stnd-restart" class="btn btn-outline btn-block" style="padding: 11px;">
          Registrar Nuevo Participante
        </button>
      </div>
    </div>
  `;

  mount.querySelector('#stnd-open-app-proto').addEventListener('click', () => {
    document.body.classList.remove('kiosk-stand-only');
    if (typeof options.onSwitchToApp === 'function') {
      options.onSwitchToApp();
    } else {
      const modeMobileBtn = document.getElementById('mode-btn-mobile');
      if (modeMobileBtn) modeMobileBtn.click();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  mount.querySelector('#stnd-restart').addEventListener('click', () => {
    draft = createInitialDraft();
    renderStandStep(mount, options);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

function bindChoiceGroups(mount) {
  mount.querySelectorAll('[data-choice-field]').forEach(group => {
    const field = group.getAttribute('data-choice-field');
    group.querySelectorAll('.stand-choice-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        group.querySelectorAll('.stand-choice-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        draft[field] = btn.getAttribute('data-choice-val');
      });
    });
  });
}
