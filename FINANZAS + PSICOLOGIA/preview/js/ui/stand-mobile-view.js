import { evaluateNeurofinanzasSubmission } from '../engine/neurofinanzas.js';
import { escapeHtml, formatCOP } from './charts.js';

/**
 * Cuestionario QR del stand — versión 2 del instrumento
 * "Neurofinanzas del gasto hormiga" · Contaduría Pública + Psicología del Consumidor · USB Bogotá
 *
 * Cambios de medición respecto a la versión 1 (se guarda version_instrumento = 2):
 * - Gasto hormiga TOTAL de la semana (todas las categorías), no solo la categoría principal.
 * - Ítems con una sola idea, sin el nombre del constructo a la vista y con escala de acuerdo
 *   de 5 puntos rotulada (ítem de gratificación en sentido inverso, recodificado en el motor).
 * - Ingreso por rangos, meta con monto editable, chequeo de manipulación del microexperimento.
 * - Menores de 18 años: se agradece y no se guarda ningún dato (Ley 1581 de 2012).
 */

const INSTRUMENT_VERSION = 2;

const AGREE_LABELS = [
  'Totalmente en desacuerdo',
  'En desacuerdo',
  'Ni de acuerdo ni en desacuerdo',
  'De acuerdo',
  'Totalmente de acuerdo'
];

const ICONS = {
  snacks: '<path d="M6 10h12l-1.5 9a2 2 0 0 1-2 1.7H9.5a2 2 0 0 1-2-1.7z"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  cafe: '<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3c0 1.5 1 1.5 1 3M12 3c0 1.5 1 1.5 1 3"/>',
  transporte: '<rect x="4" y="4" width="16" height="12" rx="3"/><path d="M4 11h16M8 20l-1-4M16 20l1-4"/><circle cx="8" cy="13.5" r=".8"/><circle cx="16" cy="13.5" r=".8"/>',
  suscripciones: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M10 9l4 2-4 2z"/><path d="M8 21h8"/>',
  online: '<path d="M4 5h2l2.2 10h9.6L20 8H7"/><circle cx="9.5" cy="19" r="1.3"/><circle cx="16.5" cy="19" r="1.3"/>',
  papeleria: '<path d="M14 3l7 7-11 11H3v-7z"/><path d="M12 5l7 7"/>'
};

const HORMIGA_CATEGORIES = [
  { v: 'Snacks / Comida rápida', label: 'Snacks y comida rápida', icon: 'snacks' },
  { v: 'Café / Bebidas', label: 'Café y bebidas', icon: 'cafe' },
  { v: 'Transporte / Apps movilidad', label: 'Transporte y apps de movilidad', icon: 'transporte' },
  { v: 'Suscripciones digitales', label: 'Suscripciones digitales', icon: 'suscripciones' },
  { v: 'Compras online / Microcompras', label: 'Compras online pequeñas', icon: 'online' },
  { v: 'Papelería / Campus', label: 'Papelería y campus', icon: 'papeleria' }
];

// Los valores (id) se mantienen iguales a la versión 1 para no romper el mapeo afectivo ni el panel
const EMOTION_TRIGGERS = [
  { v: 'Recompensa / Disfrute', label: 'Ganas de darme un gusto' },
  { v: 'Estrés / Cortisol académico', label: 'Estrés por la carga académica' },
  { v: 'Ansiedad / Preocupación', label: 'Ansiedad o preocupación' },
  { v: 'Tristeza / Bajón', label: 'Tristeza o bajón' },
  { v: 'Aburrimiento / Rutina', label: 'Aburrimiento entre clases' },
  { v: 'Presión / Parche social', label: 'Estar con amigos o en un plan' }
];

// Rangos de ingreso: se muestran todos por igual (sin anclas) y el cálculo usa el punto medio
const INCOME_RANGES = [
  { v: 'menos_400k', label: 'Menos de $400.000', mid: 300000 },
  { v: '400k_700k', label: '$400.000 a $700.000', mid: 550000 },
  { v: '700k_1m', label: '$700.000 a $1.000.000', mid: 850000 },
  { v: '1m_1_5m', label: '$1.000.000 a $1.500.000', mid: 1250000 },
  { v: 'mas_1_5m', label: 'Más de $1.500.000', mid: 1800000 }
];

const PERSONAL_GOALS = [
  { v: 'Fondo de tranquilidad / Ahorro', label: 'Ahorro para imprevistos', suggested: 1400000 },
  { v: 'Viaje académico / Vacaciones', label: 'Viaje o vacaciones', suggested: 1500000 },
  { v: 'Tecnología / Laptop', label: 'Computador o equipo de estudio', suggested: 2200000 },
  { v: 'Matrícula / Semestre', label: 'Matrícula o semestre', suggested: 2500000 },
  { v: 'Ropa / Bienestar personal', label: 'Ropa o bienestar personal', suggested: 800000 }
];

const AUTOCONTROL_STRATEGIES = [
  { v: 'Ninguna / Evito mirar el saldo', label: 'Ninguna, prefiero no mirar el saldo' },
  { v: 'Presupuesto mental aproximado', label: 'Llevo la cuenta más o menos en la cabeza' },
  { v: 'Bolsillos separados por ingreso', label: 'Separo el dinero en bolsillos o cuentas' },
  { v: 'Fricción / Pausa antes de comprar', label: 'Me doy una pausa antes de comprar' },
  { v: 'Efectivo / Tope semanal fijo', label: 'Uso efectivo o un tope fijo por semana' }
];

const STEPS = ['Perfil', 'Hábitos', 'Hábitos y emociones', 'Bienestar'];

function createInitialDraft() {
  return {
    step: 0,
    version_instrumento: INSTRUMENT_VERSION,
    consentimiento_aceptado: false,
    es_estudiante_pregrado: null,
    facultad: '',
    semestre: '',
    rango_edad: '',
    fuente_ingreso: '',
    rango_ingreso: null,
    ingreso_mensual_cop: null,

    // Microexperimento entre sujetos: asignación aleatoria 50/50 al crear cada participante
    experimento_condicion: Math.random() < 0.5 ? 'control' : 'escasez',
    experimento_intencion_compra: null,
    experimento_chequeo: null,

    categoria_gasto_hormiga: null,
    percepcion_impacto: null,
    frecuencia_semanal: null,
    gasto_unitario_cop: null,

    item_gratificacion_inverso: null,
    sesgo_presente: null,
    sesgo_aprobacion_social: null,
    item_atencion_1: null,
    emocion_detonante: null,
    gatillo_estres: null,
    gatillo_ansiedad: null,
    gatillo_recompensa: null,

    bf_estres_financiero: null,
    bf_tranquilidad: null,
    bf_capacidad_ahorro: null,
    bf_planificacion_futura: null,
    item_atencion_2: null,
    estrategia_autocontrol: null,
    meta_personal_tipo: null,
    meta_personal_monto_cop: null,
    reflexion_posgasto: '',

    lastResult: null,
    dbStatusText: ''
  };
}

let draft = createInitialDraft();

export function initStandMobileView(options = {}) {
  const mount = document.getElementById('stand-mobile-mount');
  if (!mount) return;
  renderStandStep(mount, options);
}

// ─────────────────────────────────────────────────────────── Piezas de interfaz

const isAnswered = (val) => val !== null && val !== undefined && val !== '';

const icon = (name, size = 20) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

const ANT_SVG = `
  <svg class="nfq-ant" viewBox="0 -26 200 156" width="58" height="45" aria-hidden="true">
    <g class="ant-legs ant-legs-a"><line x1="48" y1="62" x2="36" y2="96"/><line x1="92" y1="62" x2="104" y2="96"/><line x1="70" y1="62" x2="70" y2="98"/></g>
    <g class="ant-legs ant-legs-b"><line x1="48" y1="62" x2="60" y2="96"/><line x1="92" y1="62" x2="80" y2="96"/><line x1="70" y1="62" x2="58" y2="98"/></g>
    <ellipse class="ant-body" cx="42" cy="58" rx="30" ry="22"/>
    <ellipse class="ant-body" cx="92" cy="58" rx="20" ry="16"/>
    <circle class="ant-body" cx="132" cy="52" r="18"/>
    <path class="ant-antenna" d="M140 38 Q 156 14 170 18"/>
    <path class="ant-antenna" d="M134 36 Q 146 8 158 6"/>
    <g class="ant-coin" transform="translate(70 6)"><circle r="28"/><text text-anchor="middle" dy="12">$</text></g>
  </svg>`;

function shell(stepIndex, heading, lead, body, nav) {
  const pct = Math.round(((stepIndex + 1) / STEPS.length) * 100);
  return `
    <div class="nfq-card nfq-enter">
      <header class="nfq-head">
        <div class="nfq-brand">
          <span class="nfq-brand-name">Neurofinanzas · Gasto hormiga</span>
          <span class="nfq-brand-sub">Contaduría Pública + Psicología del Consumidor · USB</span>
        </div>
        <span class="nfq-time">≈ 4 min</span>
      </header>

      <div class="nfq-progress" role="progressbar" aria-valuemin="1" aria-valuemax="${STEPS.length}" aria-valuenow="${stepIndex + 1}" aria-label="Paso ${stepIndex + 1} de ${STEPS.length}">
        <div class="nfq-progress-track"><div class="nfq-progress-fill" style="width: ${pct}%"></div></div>
        <div class="nfq-progress-labels">
          ${STEPS.map((s, i) => `<span class="${i < stepIndex ? 'done' : i === stepIndex ? 'active' : ''}">${i + 1}. ${s}</span>`).join('')}
        </div>
      </div>

      <div class="nfq-intro">
        <h2 class="nfq-title">${heading}</h2>
        ${lead ? `<p class="nfq-lead">${lead}</p>` : ''}
      </div>

      <div class="nfq-body">${body}</div>

      <div class="nfq-error" role="alert" hidden></div>
      <div class="nfq-nav">${nav}</div>
    </div>`;
}

function question(field, num, text, inner, hint = '') {
  return `
    <section class="nfq-q" data-q="${field}">
      <div class="nfq-q-head">
        ${num ? `<span class="nfq-q-num">${String(num).padStart(2, '0')}</span>` : ''}
        <div>
          <h3 class="nfq-q-text">${text}</h3>
          ${hint ? `<p class="nfq-q-hint">${hint}</p>` : ''}
        </div>
      </div>
      ${inner}
    </section>`;
}

function agreeScale(field, value, labels = AGREE_LABELS) {
  const selected = isAnswered(value) ? labels[value - 1] : '';
  return `
    <div class="nfq-scale" role="radiogroup" data-likert-field="${field}" aria-label="Escala de acuerdo de 1 a 5">
      ${labels.map((lbl, i) => `
        <button type="button" class="nfq-scale-btn ${Number(value) === i + 1 ? 'selected' : ''}" data-likert-val="${i + 1}" role="radio" aria-checked="${Number(value) === i + 1}" aria-label="${i + 1}: ${lbl}">
          <span class="nfq-scale-num">${i + 1}</span>
        </button>`).join('')}
    </div>
    <div class="nfq-scale-ends"><span>${labels[0]}</span><span>${labels[labels.length - 1]}</span></div>
    <div class="nfq-scale-picked" data-likert-label="${field}" aria-live="polite">${selected ? `Elegiste: <b>${escapeHtml(selected)}</b>` : ''}</div>`;
}

function numberScale(field, value, points, minLabel, maxLabel) {
  return `
    <div class="nfq-scale nfq-scale-${points}" role="radiogroup" data-likert-field="${field}" aria-label="Escala de 1 a ${points}">
      ${Array.from({ length: points }, (_, i) => `
        <button type="button" class="nfq-scale-btn ${Number(value) === i + 1 ? 'selected' : ''}" data-likert-val="${i + 1}" role="radio" aria-checked="${Number(value) === i + 1}" aria-label="${i + 1} de ${points}">
          <span class="nfq-scale-num">${i + 1}</span>
        </button>`).join('')}
    </div>
    <div class="nfq-scale-ends"><span>${minLabel}</span><span>${maxLabel}</span></div>`;
}

function choices(field, opts, value, { cols = 1, withIcons = false } = {}) {
  return `
    <div class="nfq-choices nfq-cols-${cols}" role="radiogroup" data-choice-field="${field}">
      ${opts.map(o => `
        <button type="button" class="nfq-choice ${value === o.v ? 'selected' : ''}" data-choice-val="${escapeHtml(o.v)}" role="radio" aria-checked="${value === o.v}">
          ${withIcons && o.icon ? `<span class="nfq-choice-icon">${icon(o.icon)}</span>` : '<span class="nfq-choice-dot" aria-hidden="true"></span>'}
          <span class="nfq-choice-label">${escapeHtml(o.label)}${o.sub ? `<small>${escapeHtml(o.sub)}</small>` : ''}</span>
        </button>`).join('')}
    </div>`;
}

function selectField(id, field, opts, value, placeholder = 'Selecciona una opción') {
  return `
    <div class="nfq-select-wrap">
      <select id="${id}" class="nfq-select" data-select-field="${field}">
        <option value="" ${isAnswered(value) ? '' : 'selected'} disabled>${placeholder}</option>
        ${opts.map(o => {
          const v = typeof o === 'string' ? o : o.v;
          const l = typeof o === 'string' ? o : o.label;
          return `<option value="${escapeHtml(v)}" ${value === v ? 'selected' : ''}>${escapeHtml(l)}</option>`;
        }).join('')}
      </select>
    </div>`;
}

function navButtons(prevLabel, nextLabel, nextId = 'nfq-next') {
  return `
    ${prevLabel ? `<button type="button" id="nfq-prev" class="nfq-btn nfq-btn-ghost">${prevLabel}</button>` : '<span></span>'}
    <button type="button" id="${nextId}" class="nfq-btn nfq-btn-primary">
      ${nextLabel}
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
    </button>`;
}

/** Escenario del microexperimento: idéntico salvo el mensaje de escasez/urgencia. */
function experimentCard(condition) {
  return `
    <figure class="nfq-product">
      <div class="nfq-product-art" aria-hidden="true">
        <svg viewBox="0 0 160 110" width="160" height="110">
          <ellipse cx="80" cy="96" rx="70" ry="9" class="nfq-art-shadow"/>
          <path d="M18 70 q30 -34 64 -8 q-8 22 -32 24 q-26 2 -32 -16z" class="nfq-art-croissant"/>
          <path d="M34 64 l10 16 M50 58 l6 22 M66 60 l2 20" class="nfq-art-line"/>
          <path d="M92 40 h46 v26 a20 20 0 0 1 -20 20 h-6 a20 20 0 0 1 -20 -20z" class="nfq-art-cup"/>
          <path d="M138 48 h6 a9 9 0 0 1 0 18 h-6" class="nfq-art-line"/>
          <path d="M104 30 q-4 -8 2 -14 M118 30 q-4 -8 2 -14" class="nfq-art-steam"/>
        </svg>
      </div>
      <figcaption>
        <span class="nfq-product-name">Café + croissant</span>
        <span class="nfq-product-price">${formatCOP(9500)}</span>
      </figcaption>
      ${condition === 'escasez' ? `
        <div class="nfq-scarcity" role="note">
          <span class="nfq-scarcity-dot" aria-hidden="true"></span>
          <span><b>SOLO HOY</b> · quedan 3 unidades</span>
        </div>` : ''}
    </figure>`;
}

// ─────────────────────────────────────────────────────────── Comportamiento común

function bindControls(mount) {
  mount.querySelectorAll('[data-choice-field]').forEach(group => {
    const field = group.getAttribute('data-choice-field');
    group.querySelectorAll('[data-choice-val]').forEach(btn => {
      btn.addEventListener('click', () => {
        group.querySelectorAll('[data-choice-val]').forEach(b => {
          b.classList.remove('selected');
          b.setAttribute('aria-checked', 'false');
        });
        btn.classList.add('selected');
        btn.setAttribute('aria-checked', 'true');
        draft[field] = btn.getAttribute('data-choice-val');
        clearMissing(mount, field);
        group.dispatchEvent(new CustomEvent('nfq-change', { bubbles: true }));
      });
    });
  });

  mount.querySelectorAll('[data-likert-field]').forEach(group => {
    const field = group.getAttribute('data-likert-field');
    group.querySelectorAll('[data-likert-val]').forEach(btn => {
      btn.addEventListener('click', () => {
        group.querySelectorAll('[data-likert-val]').forEach(b => {
          b.classList.remove('selected');
          b.setAttribute('aria-checked', 'false');
        });
        btn.classList.add('selected');
        btn.setAttribute('aria-checked', 'true');
        const val = parseInt(btn.getAttribute('data-likert-val'), 10) || null;
        draft[field] = val;
        const out = mount.querySelector(`[data-likert-label="${field}"]`);
        if (out && val) out.innerHTML = `Elegiste: <b>${escapeHtml(AGREE_LABELS[val - 1])}</b>`;
        clearMissing(mount, field);
      });
    });
  });

  mount.querySelectorAll('[data-select-field]').forEach(sel => {
    sel.addEventListener('change', () => {
      draft[sel.getAttribute('data-select-field')] = sel.value;
      clearMissing(mount, sel.getAttribute('data-select-field'));
    });
  });
}

function clearMissing(mount, field) {
  const block = mount.querySelector(`[data-q="${field}"]`);
  if (block) block.classList.remove('is-missing');
  if (!mount.querySelector('.nfq-q.is-missing')) {
    const err = mount.querySelector('.nfq-error');
    if (err) err.hidden = true;
  }
}

/** Marca en pantalla lo que falta y lleva a la primera pregunta sin responder. */
function requireAnswers(mount, fields) {
  const missing = fields.filter(f => !isAnswered(draft[f]));
  mount.querySelectorAll('.nfq-q.is-missing').forEach(el => el.classList.remove('is-missing'));
  if (missing.length === 0) return true;
  missing.forEach(f => mount.querySelector(`[data-q="${f}"]`)?.classList.add('is-missing'));
  const err = mount.querySelector('.nfq-error');
  if (err) {
    err.textContent = missing.length === 1
      ? 'Falta responder 1 pregunta (está marcada).'
      : `Faltan ${missing.length} preguntas por responder (están marcadas).`;
    err.hidden = false;
  }
  mount.querySelector(`[data-q="${missing[0]}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  return false;
}

function goTo(mount, options, step) {
  draft.step = step;
  renderStandStep(mount, options);
  mount.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ─────────────────────────────────────────────────────────── Pasos

function renderStandStep(mount, options = {}) {
  if (draft.step === 'menor') return renderMinor(mount, options);
  if (draft.step === 0) return renderProfile(mount, options);
  if (draft.step === 1) return renderHabits(mount, options);
  if (draft.step === 2) return renderBiases(mount, options);
  if (draft.step === 3) return renderWellbeing(mount, options);
  return renderResult(mount, options);
}

function renderProfile(mount, options) {
  const body = `
    <div class="nfq-welcome">
      <picture class="nfq-welcome-art">
        <source srcset="assets/mascota-usb.webp" type="image/webp">
        <img class="usb-mascot" src="assets/mascota-usb.png" width="438" height="520" alt="Mascota de la Universidad de San Buenaventura" loading="eager" decoding="async">
      </picture>
      <div class="nfq-welcome-text">
        <span class="nfq-eyebrow">Universidad de San Buenaventura · Bogotá</span>
        <p>Responde según tu experiencia real: no hay respuestas buenas ni malas. Al final verás una <b>retroalimentación educativa</b> sobre tus hábitos de gasto. No es un diagnóstico psicológico.</p>
      </div>
    </div>

    ${question('es_estudiante_pregrado', 1, '¿Eres estudiante de pregrado actualmente?',
      choices('es_estudiante_pregrado', [{ v: 'si', label: 'Sí' }, { v: 'no', label: 'No' }], draft.es_estudiante_pregrado, { cols: 2 }))}

    ${question('rango_edad', 2, '¿Cuántos años tienes?',
      choices('rango_edad', ['Menos de 18', '18-19', '20-21', '22-23', '24-25', 'Más de 25'].map(v => ({ v, label: `${v} años` })), draft.rango_edad, { cols: 3 }))}

    <div class="nfq-row">
      ${question('facultad', 3, 'Facultad o programa', selectField('nfq-facultad', 'facultad', [
        'Contaduría Pública', 'Psicología', 'Administración / Economía', 'Ingeniería',
        'Derecho / Ciencias Políticas', 'Arquitectura / Diseño', 'Ciencias Humanas y Sociales', 'Externo / Visitante Expo'
      ], draft.facultad))}
      ${question('semestre', 4, 'Semestre', selectField('nfq-semestre', 'semestre', ['1-2', '3-4', '5-6', '7-8', '9-10', 'Egresado / Docente'], draft.semestre))}
    </div>

    ${question('fuente_ingreso', 5, '¿De dónde sale principalmente tu dinero del mes?',
      choices('fuente_ingreso', [
        { v: 'Apoyo familiar', label: 'Apoyo familiar' },
        { v: 'Beca / Subsidio', label: 'Beca o subsidio' },
        { v: 'Trabajo parcial', label: 'Trabajo de medio tiempo' },
        { v: 'Mixto (Familia + Trabajo/Beca)', label: 'Una mezcla de varias' }
      ], draft.fuente_ingreso, { cols: 2 }))}

    ${question('rango_ingreso', 6, '¿Cuánto dinero tienes disponible al mes, más o menos?',
      choices('rango_ingreso', INCOME_RANGES, draft.rango_ingreso, { cols: 1 }), 'Incluye todo lo que recibes para tus gastos del mes.')}

    <label class="nfq-consent" data-q="consentimiento_aceptado">
      <input type="checkbox" id="nfq-consent" ${draft.consentimiento_aceptado ? 'checked' : ''}>
      <span><b>Consentimiento informado.</b> Participo de forma voluntaria y anónima (sin nombre ni documento). Autorizo el uso exclusivamente académico y estadístico de mis respuestas (Ley 1581 de 2012 y Ley 1090 de 2006).</span>
    </label>`;

  mount.innerHTML = shell(0, 'Empecemos por ti', 'Seis preguntas cortas sobre tu perfil.', body, navButtons(null, 'Continuar'));
  bindControls(mount);

  mount.querySelector('#nfq-consent').addEventListener('change', (e) => {
    draft.consentimiento_aceptado = e.target.checked;
    clearMissing(mount, 'consentimiento_aceptado');
  });

  mount.querySelector('#nfq-next').addEventListener('click', () => {
    if (!requireAnswers(mount, ['es_estudiante_pregrado', 'rango_edad', 'facultad', 'semestre', 'fuente_ingreso', 'rango_ingreso'])) return;
    if (!draft.consentimiento_aceptado) {
      requireAnswers(mount, ['consentimiento_aceptado']);
      draft.consentimiento_aceptado = false;
      return;
    }
    if (draft.rango_edad === 'Menos de 18') {
      goTo(mount, options, 'menor');
      return;
    }
    draft.ingreso_mensual_cop = INCOME_RANGES.find(r => r.v === draft.rango_ingreso)?.mid ?? null;
    goTo(mount, options, 1);
  });
}

function renderMinor(mount, options) {
  mount.innerHTML = `
    <div class="nfq-card nfq-enter nfq-center">
      ${ANT_SVG}
      <h2 class="nfq-title">¡Gracias por tu interés!</h2>
      <p class="nfq-lead">Este cuestionario es para personas de 18 años o más. Por eso <b>no guardamos ninguna de tus respuestas</b>.</p>
      <p class="nfq-lead">Puedes ver el video del proyecto o pasar por el stand para conocer cómo funciona.</p>
      <div class="nfq-nav nfq-nav-center">
        <button type="button" id="nfq-restart" class="nfq-btn nfq-btn-ghost">Volver al inicio</button>
      </div>
    </div>`;
  mount.querySelector('#nfq-restart').addEventListener('click', () => {
    draft = createInitialDraft();
    renderStandStep(mount, options);
  });
}

function renderHabits(mount, options) {
  const preview = () => {
    if (!draft.gasto_unitario_cop || !draft.frecuencia_semanal) return null;
    const mensual = Math.round(draft.gasto_unitario_cop * draft.frecuencia_semanal * 4.33);
    const anual = Math.round(draft.gasto_unitario_cop * draft.frecuencia_semanal * 52);
    const pct = ((mensual / Math.max(1, draft.ingreso_mensual_cop)) * 100).toFixed(1);
    return { mensual, anual, pct };
  };
  const p = preview();

  const body = `
    ${question('experimento_intencion_compra', 1, 'Imagina que estás entre clases y pasas por la cafetería. Ves esto:',
      `${experimentCard(draft.experimento_condicion)}
       <p class="nfq-sub-q">¿Qué tan probable es que lo compraras en este momento?</p>
       ${numberScale('experimento_intencion_compra', draft.experimento_intencion_compra, 7, 'Nada probable', 'Muy probable')}`,
      'Responde con lo primero que sientas.')}

    ${question('categoria_gasto_hormiga', 2, '¿En qué haces compras pequeñas con más frecuencia?',
      choices('categoria_gasto_hormiga', HORMIGA_CATEGORIES, draft.categoria_gasto_hormiga, { cols: 2, withIcons: true }))}

    ${question('percepcion_impacto', 3, '¿Cómo crees que afectan tus compras pequeñas a tu ahorro?',
      choices('percepcion_impacto', [
        { v: 'nulo', label: 'Casi nada', sub: 'Son montos bajos, no afectan mi mes.' },
        { v: 'leve_moderado', label: 'Un poco', sub: 'Sé que suman algo, pero no mucho.' },
        { v: 'alto', label: 'Bastante', sub: 'Se llevan una buena parte de mi dinero.' }
      ], draft.percepcion_impacto), 'Responde antes de ver el cálculo de abajo.')}

    ${question('frecuencia_semanal', 4, 'En una semana normal, ¿cuántas compras pequeñas haces en total?',
      `<div class="nfq-input-row">
         <input type="number" inputmode="numeric" id="nfq-frecuencia" class="nfq-input" min="1" max="60" step="1" value="${draft.frecuencia_semanal ?? ''}" aria-label="Compras pequeñas por semana">
         <span class="nfq-input-unit">compras por semana</span>
       </div>`,
      'Cuenta todas: café, snacks, transporte, apps, suscripciones, antojos…')}

    ${question('gasto_unitario_cop', 5, '¿Cuánto cuesta en promedio cada una?',
      `<div class="nfq-input-row">
         <span class="nfq-input-unit">$</span>
         <input type="number" inputmode="numeric" id="nfq-unitario" class="nfq-input" min="500" step="500" value="${draft.gasto_unitario_cop ?? ''}" aria-label="Valor promedio por compra en pesos">
         <span class="nfq-input-unit">COP</span>
       </div>`)}

    <div class="nfq-leak" aria-live="polite">
      <div><span class="nfq-leak-k">Al mes</span><span class="nfq-leak-v" id="nfq-leak-mes">${p ? formatCOP(p.mensual) : '—'}</span><span class="nfq-leak-pct" id="nfq-leak-pct">${p ? `${p.pct}% de tu dinero del mes` : 'Escribe tus dos respuestas'}</span></div>
      <div><span class="nfq-leak-k">Al año</span><span class="nfq-leak-v nfq-leak-big" id="nfq-leak-anio">${p ? formatCOP(p.anual) : '—'}</span></div>
    </div>`;

  mount.innerHTML = shell(1, 'Tus compras pequeñas', 'El café, el snack, el pasaje, la app: lo que pagas casi sin pensar.', body, navButtons('Atrás', 'Continuar'));
  bindControls(mount);

  const inFreq = mount.querySelector('#nfq-frecuencia');
  const inUnit = mount.querySelector('#nfq-unitario');
  const refresh = () => {
    const f = parseInt(inFreq.value, 10);
    const u = parseInt(inUnit.value, 10);
    draft.frecuencia_semanal = f > 0 ? Math.min(60, f) : null;
    draft.gasto_unitario_cop = u > 0 ? Math.max(500, u) : null;
    if (draft.frecuencia_semanal) clearMissing(mount, 'frecuencia_semanal');
    if (draft.gasto_unitario_cop) clearMissing(mount, 'gasto_unitario_cop');
    const q = preview();
    mount.querySelector('#nfq-leak-mes').textContent = q ? formatCOP(q.mensual) : '—';
    mount.querySelector('#nfq-leak-anio').textContent = q ? formatCOP(q.anual) : '—';
    mount.querySelector('#nfq-leak-pct').textContent = q ? `${q.pct}% de tu dinero del mes` : 'Escribe tus dos respuestas';
  };
  inFreq.addEventListener('input', refresh);
  inUnit.addEventListener('input', refresh);

  mount.querySelector('#nfq-prev').addEventListener('click', () => goTo(mount, options, 0));
  mount.querySelector('#nfq-next').addEventListener('click', () => {
    refresh();
    if (!requireAnswers(mount, ['experimento_intencion_compra', 'categoria_gasto_hormiga', 'percepcion_impacto', 'frecuencia_semanal', 'gasto_unitario_cop'])) return;
    goTo(mount, options, 2);
  });
}

function renderBiases(mount, options) {
  const body = `
    <p class="nfq-scale-help">Indica qué tan de acuerdo estás con cada frase.</p>
    ${question('item_gratificacion_inverso', 1, 'Prefiero guardar el dinero para después que darme un gusto hoy.', agreeScale('item_gratificacion_inverso', draft.item_gratificacion_inverso))}
    ${question('sesgo_presente', 2, 'Tiendo a dejar para más adelante el control de mis gastos.', agreeScale('sesgo_presente', draft.sesgo_presente))}
    ${question('sesgo_aprobacion_social', 3, 'Hago gastos que no tenía planeados para no quedarme por fuera de los planes con mis amigos.', agreeScale('sesgo_aprobacion_social', draft.sesgo_aprobacion_social))}
    ${question('item_atencion_1', 4, 'Para confirmar que estás leyendo, elige la opción 2 («En desacuerdo»).', agreeScale('item_atencion_1', draft.item_atencion_1))}
    ${question('emocion_detonante', 5, 'Cuando haces estas compras, ¿qué sueles sentir justo antes?',
      choices('emocion_detonante', EMOTION_TRIGGERS, draft.emocion_detonante, { cols: 2 }), 'Elige la más común.')}
    ${question('gatillo_estres', 6, 'En semanas de parciales o entregas hago más compras pequeñas.', agreeScale('gatillo_estres', draft.gatillo_estres))}
    ${question('gatillo_ansiedad', 7, 'Cuando me siento inquieto o tenso, compro algo pequeño para calmarme.', agreeScale('gatillo_ansiedad', draft.gatillo_ansiedad))}
    ${question('gatillo_recompensa', 8, 'Siento que estos pequeños gastos son una recompensa que me merezco.', agreeScale('gatillo_recompensa', draft.gatillo_recompensa))}`;

  mount.innerHTML = shell(2, 'Cómo decides', 'Ocho frases sobre cómo y por qué compras.', body, navButtons('Atrás', 'Continuar'));
  bindControls(mount);

  mount.querySelector('#nfq-prev').addEventListener('click', () => goTo(mount, options, 1));
  mount.querySelector('#nfq-next').addEventListener('click', () => {
    if (!requireAnswers(mount, ['item_gratificacion_inverso', 'sesgo_presente', 'sesgo_aprobacion_social', 'item_atencion_1', 'emocion_detonante', 'gatillo_estres', 'gatillo_ansiedad', 'gatillo_recompensa'])) return;
    goTo(mount, options, 3);
  });
}

function renderWellbeing(mount, options) {
  const goal = PERSONAL_GOALS.find(g => g.v === draft.meta_personal_tipo);
  const body = `
    <p class="nfq-scale-help">Indica qué tan de acuerdo estás con cada frase.</p>
    ${question('bf_estres_financiero', 1, 'Me preocupa el dinero cuando se acerca el fin de mes.', agreeScale('bf_estres_financiero', draft.bf_estres_financiero))}
    ${question('bf_tranquilidad', 2, 'Me siento tranquilo con la forma en que manejo mi dinero este semestre.', agreeScale('bf_tranquilidad', draft.bf_tranquilidad))}
    ${question('bf_capacidad_ahorro', 3, 'Logro guardar algo de dinero cada mes para imprevistos o metas.', agreeScale('bf_capacidad_ahorro', draft.bf_capacidad_ahorro))}
    ${question('item_atencion_2', 4, 'Para confirmar que sigues leyendo, elige la opción 4 («De acuerdo»).', agreeScale('item_atencion_2', draft.item_atencion_2))}
    ${question('bf_planificacion_futura', 5, 'Planeo con anticipación cómo usar mi dinero pensando en metas a futuro.', agreeScale('bf_planificacion_futura', draft.bf_planificacion_futura))}

    ${question('estrategia_autocontrol', 6, '¿Qué haces hoy para controlar tus gastos pequeños?',
      choices('estrategia_autocontrol', AUTOCONTROL_STRATEGIES, draft.estrategia_autocontrol))}

    ${question('meta_personal_tipo', 7, '¿Cuál es tu meta de dinero más importante ahora?',
      `${choices('meta_personal_tipo', PERSONAL_GOALS, draft.meta_personal_tipo, { cols: 2 })}
       <div class="nfq-input-row nfq-goal-amount">
         <span class="nfq-input-unit">¿Cuánto cuesta?</span>
         <span class="nfq-input-unit">$</span>
         <input type="number" inputmode="numeric" id="nfq-meta-monto" class="nfq-input" min="100000" step="50000" value="${draft.meta_personal_monto_cop ?? ''}" placeholder="${goal ? goal.suggested : ''}" aria-label="Valor de tu meta en pesos (opcional)">
       </div>
       <p class="nfq-q-hint">Opcional. Si lo dejas vacío usamos un valor de referencia.</p>`)}

    ${question('experimento_chequeo', 8, 'Al inicio viste un café con croissant. ¿Tenía algún mensaje junto al precio?',
      choices('experimento_chequeo', [
        { v: 'vio_mensaje', label: 'Sí, decía que era solo por hoy o que quedaban pocas' },
        { v: 'sin_mensaje', label: 'No, solo el producto y el precio' },
        { v: 'no_recuerda', label: 'No lo recuerdo' }
      ], draft.experimento_chequeo))}

    ${question('reflexion_posgasto', 9, '¿Qué significa para ti darte esos gustos frente a controlar tu dinero?',
      `<textarea id="nfq-reflexion" class="nfq-input nfq-textarea" rows="3" maxlength="500">${escapeHtml(draft.reflexion_posgasto)}</textarea>`,
      'Opcional. Tu respuesta nos ayuda a entender mejor el tema.')}`;

  mount.innerHTML = shell(3, 'Tu dinero y tus metas', 'Lo último: cómo te sientes con tus finanzas.', body, navButtons('Atrás', 'Ver mi resultado', 'nfq-submit'));
  bindControls(mount);

  const montoInput = mount.querySelector('#nfq-meta-monto');
  mount.querySelector('[data-choice-field="meta_personal_tipo"]').addEventListener('nfq-change', () => {
    const g = PERSONAL_GOALS.find(x => x.v === draft.meta_personal_tipo);
    montoInput.placeholder = g ? String(g.suggested) : '';
  });

  mount.querySelector('#nfq-prev').addEventListener('click', () => goTo(mount, options, 2));
  mount.querySelector('#nfq-submit').addEventListener('click', async (e) => {
    draft.reflexion_posgasto = mount.querySelector('#nfq-reflexion').value.trim();
    const monto = parseInt(montoInput.value, 10);
    const g = PERSONAL_GOALS.find(x => x.v === draft.meta_personal_tipo);
    draft.meta_personal_monto_cop = monto >= 100000 ? monto : (g ? g.suggested : null);

    if (!requireAnswers(mount, ['bf_estres_financiero', 'bf_tranquilidad', 'bf_capacidad_ahorro', 'item_atencion_2', 'bf_planificacion_futura', 'estrategia_autocontrol', 'meta_personal_tipo', 'experimento_chequeo'])) return;

    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = 'Guardando tus respuestas…';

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
          ? 'Respuestas guardadas'
          : 'Respuestas guardadas en el estudio';
      } else {
        draft.lastResult = evaluateNeurofinanzasSubmission(draft);
        draft.dbStatusText = 'Calculado en este dispositivo';
      }
    } catch (_) {
      draft.lastResult = evaluateNeurofinanzasSubmission(draft);
      draft.dbStatusText = 'Calculado sin conexión';
    }

    if (typeof options.onSubmissionSaved === 'function') options.onSubmissionSaved(draft.lastResult);
    goTo(mount, options, 4);
  });
}

function goalSentence(r) {
  const meta = PERSONAL_GOALS.find(g => g.v === r.meta_personal_tipo)?.label?.toLowerCase() || 'tu meta';
  const veces = Number(r.veces_meta_anual);
  if (!Number.isFinite(veces) || veces <= 0) return '';
  if (veces >= 1) {
    const txt = veces.toFixed(1).replace('.', ',');
    return `Con lo que suman en un año podrías pagar <b>${txt} ${txt === '1,0' ? 'vez' : 'veces'}</b> tu meta (${escapeHtml(meta)}).`;
  }
  return `Lo que suman en un año cubre el <b>${Math.round(veces * 100)}%</b> de tu meta (${escapeHtml(meta)}).`;
}

function renderResult(mount, options) {
  const r = draft.lastResult || evaluateNeurofinanzasSubmission(draft);
  const perfil = r.perfil_detalle;

  mount.innerHTML = `
    <div class="nfq-card nfq-enter">
      <header class="nfq-head">
        <div class="nfq-brand">
          <span class="nfq-brand-name">Tu retroalimentación</span>
          <span class="nfq-brand-sub">${escapeHtml(draft.dbStatusText)}</span>
        </div>
        <span class="nfq-time">Listo</span>
      </header>

      <section class="nfq-result-hero">
        <span class="nfq-eyebrow">Perfil orientativo</span>
        <h2 class="nfq-result-title">${escapeHtml(perfil.displayTitle || r.perfil_neurofinanciero)}</h2>
        <p class="nfq-lead">${escapeHtml(perfil.diagnosis)}</p>
        <p class="nfq-disclaimer">Resultado educativo calculado a partir de tus respuestas. No es un diagnóstico psicológico ni clínico.</p>
      </section>

      <section class="nfq-figures">
        <div class="nfq-figure"><span class="nfq-leak-k">Gasto hormiga al año</span><span class="nfq-figure-v">${formatCOP(r.fuga_anual_estimada_cop)}</span></div>
        <div class="nfq-figure"><span class="nfq-leak-k">De tu dinero del mes</span><span class="nfq-figure-v">${r.proporcion_presupuesto_pct}%</span></div>
        <div class="nfq-figure"><span class="nfq-leak-k">Bienestar financiero</span><span class="nfq-figure-v">${r.indice_bienestar_financiero}<small>/100</small></span></div>
      </section>

      <section class="nfq-q">
        <p class="nfq-result-text">
          ${r.brecha_percepcion_realidad
            ? `<b>Ojo con la brecha:</b> creías que estos gastos afectaban poco tu ahorro, pero según tus propias cifras representan el <b>${r.proporcion_presupuesto_pct}%</b> de tu dinero del mes.`
            : `Tus compras pequeñas representan el <b>${r.proporcion_presupuesto_pct}%</b> de tu dinero del mes (nivel <b>${escapeHtml(r.nivel_gasto_hormiga.toLowerCase())}</b>).`}
          ${goalSentence(r)}
        </p>
      </section>

      ${r.sugerir_orientacion_bienestar ? `
      <section class="nfq-q nfq-q-accent">
        <h3 class="nfq-q-text">Si el dinero te está generando mucho estrés</h3>
        <p class="nfq-result-text">No estás solo. Bienestar Universitario de la Universidad de San Buenaventura ofrece acompañamiento psicológico gratuito para estudiantes.</p>
      </section>` : ''}

      <section class="nfq-q">
        <div class="nfq-balance">
          <div class="nfq-balance-row"><span>Tendencia al impulso</span><b>${r.impulso_limbico_score}%</b></div>
          <div class="nfq-bar"><div style="width: ${r.impulso_limbico_score}%"></div></div>
          <div class="nfq-balance-row"><span>Autorregulación</span><b>${r.regulacion_prefrontal_score}%</b></div>
          <div class="nfq-bar"><div style="width: ${r.regulacion_prefrontal_score}%"></div></div>
        </div>
      </section>

      <section class="nfq-q">
        <h3 class="nfq-q-text">Sugerencias prácticas</h3>
        <ul class="nfq-tips">${perfil.prescriptionSteps.map(step => `<li>${escapeHtml(step)}</li>`).join('')}</ul>
      </section>

      <section class="nfq-q nfq-debrief">
        ${ANT_SVG}
        <div>
          <h3 class="nfq-q-text">Sobre la pregunta del café</h3>
          <p class="nfq-result-text">A la mitad de los participantes, elegidos al azar, les mostramos el producto con el mensaje «Solo hoy · quedan 3 unidades», y a la otra mitad sin él. Así estudiamos si la escasez aumenta las ganas de comprar. ${draft.experimento_condicion === 'escasez' ? 'A ti te tocó la versión <b>con</b> el mensaje.' : 'A ti te tocó la versión <b>sin</b> el mensaje.'}</p>
        </div>
      </section>

      <div class="nfq-nav nfq-nav-stack">
        <button type="button" id="stnd-open-app-proto" class="nfq-btn nfq-btn-primary">Probar la app de seguimiento sin culpa</button>
        <button type="button" id="stnd-restart" class="nfq-btn nfq-btn-ghost">Registrar otro participante</button>
      </div>
    </div>`;

  mount.querySelector('#stnd-open-app-proto').addEventListener('click', () => {
    document.body.classList.remove('kiosk-stand-only');
    if (typeof options.onSwitchToApp === 'function') {
      options.onSwitchToApp();
    } else {
      document.getElementById('mode-btn-mobile')?.click();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  mount.querySelector('#stnd-restart').addEventListener('click', () => {
    draft = createInitialDraft();
    renderStandStep(mount, options);
    mount.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}
