import { store } from '../data/store.js';
import { isAntExpense, calculateFullMetrics } from '../engine/calculator.js';
import { getQuadrant, QUADRANT_LABELS, EMOTIONS_BY_QUADRANT, TRIGGER_CATALOG } from '../engine/circumplex.js';
import { parseColombianSMS } from '../data/sms-parser.js';
import { formatCOP, renderSharesBarHTML, escapeHtml } from './charts.js';

/**
 * Mobile Simulator UI Controller
 * Manages phone screen tabs, fast expense capture, 10s mindful pause,
 * 5s emotional check-in, SMS paste, and 24h deferred review.
 */

let pauseInterval = null;
let currentDraftExpense = null;
let pendingCheckInExpense = null;
let activeMobileTab = 'log'; // 'log' | 'accounts' | 'history' | 'analytics'
let editingAccountId = null;
let mobileViewOptions = {};

/**
 * Sincroniza una transacción de la App No Punitiva con la tabla SQL `gastos_app_no_punitiva`
 * (SQLite local + PostgreSQL en Supabase) sin bloquear la interfaz.
 */
export async function syncExpenseRecordToSql(expense) {
  if (!expense || typeof fetch !== 'function') return null;
  try {
    const threshold = store.getThreshold();
    const isAnt = isAntExpense(expense, threshold);
    const val = typeof expense.valence === 'number' ? expense.valence : 0;
    const ar = typeof expense.arousal === 'number' ? expense.arousal : 3;
    const qKey = getQuadrant(val, ar);
    const cuadranteLabel = QUADRANT_LABELS[qKey] || 'Neutro / Sin registro';
    let eval24h = 'pendiente';
    if (typeof expense.regret === 'number') {
      eval24h = expense.regret >= 3 ? 'arrepentido' : 'necesario';
    }

    const payload = {
      expense_uuid: String(expense.id || `exp-${Date.now()}`),
      fecha_gasto: String(expense.timestamp || new Date().toISOString()).slice(0, 10),
      monto_cop: Number(expense.amount || 0),
      categoria: String(expense.category || 'Alimentación / Cafetería'),
      subcategoria: String(expense.emotion || 'General'),
      comercio: String(expense.description || expense.category || ''),
      medio_pago: String(expense.paymentMethod || 'Nequi'),
      es_gasto_hormiga: isAnt ? 1 : 0,
      checkin_completado: typeof expense.valence === 'number' ? 1 : 0,
      valencia_russell: val,
      activacion_russell: ar,
      cuadrante_afectivo: cuadranteLabel,
      contexto_social: String(expense.trigger || 'Solo'),
      impulso_1a5: typeof expense.regret === 'number' ? expense.regret : (isAnt ? 4 : 2),
      eval_24h: eval24h,
      nota_personal: String(expense.description || '')
    };

    const res = await fetch('/api/app/expense', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok && typeof mobileViewOptions.onExpenseSynced === 'function') {
      mobileViewOptions.onExpenseSynced();
    }
    return res.ok;
  } catch (_) {
    return null;
  }
}

export function initMobileView(options = {}) {
  mobileViewOptions = options || {};
  const container = document.getElementById('mobile-screen-mount');
  if (!container) return;

  renderMobileShell(container);
  setupMobileEventListeners(container);

  // Subscribe to store updates
  store.subscribe((expenses) => {
    updateMobileContent(expenses);
  });
}

function renderMobileShell(container) {
  container.innerHTML = `
    <div class="screen-header">
      <div>
        <div class="screen-app-title">App Neurofinanzas</div>
        <div class="screen-subtext">Seguimiento no punitivo · Fricción prefrontal · Sincronización SQL</div>
      </div>
      <div class="mobile-tabs">
        <button class="mobile-tab-btn active" data-tab="log">Registrar</button>
        <button class="mobile-tab-btn" data-tab="accounts">Cuentas</button>
        <button class="mobile-tab-btn" data-tab="history">Historial</button>
        <button class="mobile-tab-btn" data-tab="analytics">Métricas</button>
      </div>
    </div>

    <!-- TAB 1: FAST EXPENSE LOGGING -->
    <div id="tab-content-log" class="mobile-tab-pane">
      <!-- Live Budget Quick Pill -->
      <div class="budget-overview-card" style="margin-bottom: 10px;">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <span style="font-size: 0.72rem; font-weight: 700; text-transform: uppercase; color: var(--text-muted);">Saldo Disponible (Becas / Apoyo / Trabajo)</span>
          <span id="log-budget-remaining" class="mono" style="font-size: 0.9rem; font-weight: 800; color: var(--text-primary);">$ 0 COP</span>
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.72rem; color: var(--text-secondary);">
          <span>Gasto Hormiga vs. Tope sin Culpa:</span>
          <span id="log-ant-budget-status" class="mono">$ 0 / $ 0</span>
        </div>
      </div>

      <!-- RETROALIMENTACIÓN NEUROFINANCIERA NO PUNITIVA -->
      <div id="nf-preventive-alert" style="margin-bottom: 12px; padding: 9px 11px; border: 1px dashed var(--border-strong); border-radius: var(--radius-xs); background-color: var(--bg-secondary); font-size: 0.74rem; line-height: 1.4; color: var(--text-secondary);">
        <strong>Fricción Cognitiva No Punitiva:</strong> Analizando tus gatillos emocionales y proporción presupuestal...
      </div>

      <!-- Quick SMS Paste Box -->
      <div class="sms-paste-box">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <span style="font-size: 0.8rem; font-weight: 600; color: var(--text-secondary);">Pegar SMS / Notificación Bancaria</span>
          <span style="font-size: 0.7rem; color: var(--text-muted);">Nequi · Bancolombia · Daviplata</span>
        </div>
        <textarea id="mobile-sms-input" placeholder="Ej: Nequi: Pagaste $14.500 en Tostao Cafe con tu disponible..."></textarea>
        <button type="button" id="btn-parse-sms" class="btn btn-secondary btn-sm">Extraer Datos de SMS</button>
      </div>

      <!-- Expense Form -->
      <form id="mobile-expense-form" style="margin-top: 14px;">
        <div class="form-group">
          <label class="form-label" for="exp-amount">Monto en Pesos Colombianos (COP)</label>
          <input type="number" id="exp-amount" class="form-input mono" placeholder="Ej: 8000" min="100" step="100" required>
          <div style="display: flex; gap: 6px; margin-top: 4px;">
            <button type="button" class="btn btn-outline btn-sm quick-amt-btn" data-amt="2000">+$2.000</button>
            <button type="button" class="btn btn-outline btn-sm quick-amt-btn" data-amt="5000">+$5.000</button>
            <button type="button" class="btn btn-outline btn-sm quick-amt-btn" data-amt="10000">+$10.000</button>
            <button type="button" class="btn btn-outline btn-sm quick-amt-btn" data-amt="20000">+$20.000</button>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="exp-account">Cuenta / Presupuesto de Origen</label>
          <select id="exp-account" class="form-select"></select>
        </div>

        <div class="form-group">
          <label class="form-label" for="exp-category">Categoría de Gasto Hormiga</label>
          <select id="exp-category" class="form-select">
            <option value="Cafetería / Tinto">Café / Cafetería</option>
            <option value="Snacks / Tienda Oxxo">Snacks / Comida rápida</option>
            <option value="Transporte">Transporte / Movilidad</option>
            <option value="Suscripciones digitales">Suscripciones digitales</option>
            <option value="Compras online">Compras online / Microcompras</option>
            <option value="Empanadas / Refrigerio">Empanadas / Refrigerio</option>
            <option value="Fotocopias / Impresiones">Fotocopias / Materiales</option>
            <option value="Almuerzo / Corrientazo">Almuerzo / Corrientazo</option>
            <option value="Ocio / Salida">Ocio / Aprobación social</option>
            <option value="Otro">Otro</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="exp-method">Canal de Pago</label>
          <select id="exp-method" class="form-select">
            <option value="Nequi">Nequi</option>
            <option value="Daviplata">Daviplata</option>
            <option value="Bancolombia">Bancolombia a la Mano / QR</option>
            <option value="Efectivo">Efectivo</option>
            <option value="Tarjeta Débito">Tarjeta Débito</option>
            <option value="Otro">Otro</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="exp-description">Detalle o Comercio (Opcional)</label>
          <input type="text" id="exp-description" class="form-input" placeholder="Ej: Tinto antes de clase de 10am">
        </div>

        <div class="toggle-wrapper" style="border-top: 1px solid var(--border-subtle); border-bottom: 1px solid var(--border-subtle); margin: 12px 0;">
          <div>
            <div class="toggle-label">¿Gasto Planificado?</div>
            <div class="toggle-desc">Si estaba presupuestado con anticipación, desactiva la alerta de gasto hormiga</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="exp-planned">
            <span class="slider"></span>
          </label>
        </div>

        <div class="toggle-wrapper" style="margin-bottom: 14px;">
          <div>
            <div class="toggle-label">Pausa Consciente (10s)</div>
            <div class="toggle-desc">Activación de reflexión mindful ante compras no planificadas</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="toggle-enable-pause" checked>
          <span class="slider"></span>
          </label>
        </div>

        <button type="submit" class="btn btn-primary btn-block" style="padding: 12px; font-size: 1rem;">
          Registrar y Check-in Emocional (&le;5s)
        </button>
      </form>
    </div>

    <!-- TAB 2: MULTI-ACCOUNT & INCOME BUDGETING -->
    <div id="tab-content-accounts" class="mobile-tab-pane hidden">
      <div class="budget-overview-card">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <span style="font-size: 0.75rem; font-weight: 700; text-transform: uppercase; color: var(--text-muted);">Presupuesto Consolidado</span>
          <span id="accounts-total-count" style="font-size: 0.72rem; color: var(--text-secondary);">0 cuentas</span>
        </div>
        <div class="account-numbers-grid">
          <div class="account-num-cell">
            <span class="account-num-label">Ingresos</span>
            <span id="accounts-total-income" class="account-num-val">$ 0</span>
          </div>
          <div class="account-num-cell">
            <span class="account-num-label">Gastado</span>
            <span id="accounts-total-spent" class="account-num-val">$ 0</span>
          </div>
          <div class="account-num-cell">
            <span class="account-num-label">Disponible</span>
            <span id="accounts-total-remaining" class="account-num-val">$ 0</span>
          </div>
        </div>
        <div style="margin-top: 4px;">
          <div style="display: flex; justify-content: space-between; font-size: 0.72rem; margin-bottom: 3px;">
            <span style="color: var(--text-secondary);">Tope Global Hormiga (H / Tope):</span>
            <span id="accounts-global-ant-ratio" class="mono" style="font-weight: 700;">$ 0 / $ 0 (0%)</span>
          </div>
          <div class="budget-progress-track">
            <div id="accounts-global-ant-bar" class="budget-progress-fill fill-ant" style="width: 0%;"></div>
          </div>
        </div>
      </div>

      <!-- Breakdown by Income Source -->
      <div style="margin-top: 12px;">
        <div style="font-size: 0.78rem; font-weight: 700; text-transform: uppercase; color: var(--text-muted); margin-bottom: 6px;">
          Organización por Fuente de Ingreso
        </div>
        <div id="mobile-income-sources-list"></div>
      </div>

      <!-- Accounts List -->
      <div style="margin-top: 12px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
          <span style="font-size: 0.85rem; font-weight: 700; color: var(--text-primary);">Cuentas y Bolsillos</span>
          <span style="font-size: 0.7rem; color: var(--text-muted);">Contabilidad Mental (Thaler, 1985)</span>
        </div>
        <div id="mobile-accounts-list"></div>
      </div>

      <!-- Add / Edit Account Form -->
      <div class="card" style="margin-top: 12px;">
        <div class="card-header" style="margin-bottom: 8px;">
          <span id="account-form-title" class="card-title" style="font-size: 0.88rem;">Agregar Cuenta / Fuente de Ingreso</span>
          <button type="button" id="btn-account-cancel-edit" class="btn btn-outline btn-sm hidden">Cancelar</button>
        </div>
        <form id="mobile-account-form">
          <div class="form-group">
            <label class="form-label" for="acct-name">Nombre de la Cuenta o Bolsillo</label>
            <input type="text" id="acct-name" class="form-input" placeholder="Ej: Nequi · Mesada o Bolsillo Freelance" required>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
            <div class="form-group">
              <label class="form-label" for="acct-source">Fuente de Ingreso</label>
              <select id="acct-source" class="form-select">
                <option value="Mesada Familiar">Apoyo Familiar / Mesada</option>
                <option value="Beca / Subsidio">Beca / Subsidio</option>
                <option value="Trabajo / Monitoría">Trabajo Parcial / Monitoría</option>
                <option value="Freelance / Ventas">Freelance / Ventas</option>
                <option value="Ahorro Propio">Ahorro Propio</option>
                <option value="Otro">Otro</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="acct-channel">Canal Vinculado</label>
              <select id="acct-channel" class="form-select">
                <option value="Nequi">Nequi</option>
                <option value="Daviplata">Daviplata</option>
                <option value="Bancolombia">Bancolombia</option>
                <option value="Efectivo">Efectivo</option>
                <option value="Tarjeta Débito">Tarjeta Débito</option>
                <option value="Otro">Otro</option>
              </select>
            </div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
            <div class="form-group">
              <label class="form-label" for="acct-income">Ingreso Percibido (COP)</label>
              <input type="number" id="acct-income" class="form-input mono" placeholder="Ej: 300000" min="0" step="1000" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="acct-ant-limit" style="display: flex; justify-content: space-between;">
                <span>Tope Hormiga</span>
                <button type="button" id="btn-suggest-ant-10" style="background: none; border: none; color: var(--text-primary); font-size: 0.7rem; text-decoration: underline; cursor: pointer; padding: 0;">10%</button>
              </label>
              <input type="number" id="acct-ant-limit" class="form-input mono" placeholder="Ej: 30000" min="0" step="1000" required>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="acct-purpose">Organización / Destino del Presupuesto</label>
            <input type="text" id="acct-purpose" class="form-input" placeholder="Ej: Transporte, fotocopias y almuerzos">
          </div>
          <button type="submit" id="btn-account-submit" class="btn btn-primary btn-block btn-sm" style="padding: 10px;">
            Guardar Cuenta y Presupuesto
          </button>
        </form>
      </div>
    </div>

    <!-- TAB 3: HISTORY & DEFERRED CHECK-IN -->
    <div id="tab-content-history" class="mobile-tab-pane hidden">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
        <span style="font-size: 0.85rem; font-weight: 600; color: var(--text-primary);">Transacciones Recientes</span>
        <span id="history-count" style="font-size: 0.75rem; color: var(--text-muted);">0 registros</span>
      </div>
      <div id="mobile-expense-list"></div>
    </div>

    <!-- TAB 4: QUICK ANALYTICS STRIP -->
    <div id="tab-content-analytics" class="mobile-tab-pane hidden">
      <div class="metrics-strip">
        <div class="metric-box">
          <span class="metric-label">Gasto Hormiga (H)</span>
          <span id="mobile-stat-h" class="metric-value">$ 0</span>
          <span class="metric-footnote">&le; $ 20.000 no planeado</span>
        </div>
        <div class="metric-box">
          <span class="metric-label">Índice Emocional (IGE)</span>
          <span id="mobile-stat-ige" class="metric-value">0%</span>
          <span class="metric-footnote">Bajo valencia negativa</span>
        </div>
      </div>

      <div id="mobile-guardrail-slot" style="margin-top: 14px;"></div>
      <div id="mobile-recurrence-slot"></div>

      <div class="card" style="margin-top: 14px;">
        <div class="card-header">
          <span class="card-title" style="font-size: 0.9rem;">Distribución por Cuadrante</span>
        </div>
        <div id="mobile-shares-container"></div>
      </div>
    </div>
  `;
}

function setupMobileEventListeners(container) {
  // Mobile Tab Switching
  const tabBtns = container.querySelectorAll('.mobile-tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeMobileTab = btn.getAttribute('data-tab');

      container.querySelectorAll('.mobile-tab-pane').forEach(p => p.classList.add('hidden'));
      const activePane = container.querySelector(`#tab-content-${activeMobileTab}`);
      if (activePane) activePane.classList.remove('hidden');
    });
  });

  // Sync Account Selector -> Payment Method in Expense Form
  const expAccountSelect = container.querySelector('#exp-account');
  const expMethodSelect = container.querySelector('#exp-method');
  if (expAccountSelect && expMethodSelect) {
    expAccountSelect.addEventListener('change', () => {
      const selectedAccId = expAccountSelect.value;
      const accounts = store.getAccounts();
      const matched = accounts.find(a => a.id === selectedAccId);
      if (matched && matched.channel) {
        expMethodSelect.value = matched.channel;
      }
    });
  }

  // Quick Amount Buttons
  container.querySelectorAll('.quick-amt-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const amtInput = container.querySelector('#exp-amount');
      const addVal = parseInt(btn.getAttribute('data-amt'), 10);
      const currentVal = parseInt(amtInput.value, 10) || 0;
      amtInput.value = currentVal + addVal;
    });
  });

  // Parse SMS Button
  const smsBtn = container.querySelector('#btn-parse-sms');
  if (smsBtn) {
    smsBtn.addEventListener('click', () => {
      const smsInput = container.querySelector('#mobile-sms-input');
      const text = smsInput.value;
      const parsed = parseColombianSMS(text);

      if (parsed) {
        container.querySelector('#exp-amount').value = parsed.amount;
        container.querySelector('#exp-method').value = parsed.paymentMethod;
        container.querySelector('#exp-category').value = parsed.categoryHint;
        container.querySelector('#exp-description').value = parsed.description;
        container.querySelector('#exp-planned').checked = false;

        // Auto-select matching account if available
        const accounts = store.getAccounts();
        const matchedAcc = accounts.find(
          a => String(a.channel || '').toLowerCase() === String(parsed.paymentMethod || '').toLowerCase()
        );
        if (matchedAcc && expAccountSelect) {
          expAccountSelect.value = matchedAcc.id;
        }

        alert(`SMS Detectado exitosamente:\n${parsed.paymentMethod} · ${formatCOP(parsed.amount)}\nComercio: ${parsed.description}`);
      } else {
        alert('No se detectaron patrones bancarios colombianos conocidos en el texto. Verifica el formato e intenta de nuevo.');
      }
    });
  }

  // Expense Form Submit
  const form = container.querySelector('#mobile-expense-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const amount = parseInt(container.querySelector('#exp-amount').value, 10);
      const category = container.querySelector('#exp-category').value;
      const paymentMethod = container.querySelector('#exp-method').value;
      const accountId = container.querySelector('#exp-account') ? container.querySelector('#exp-account').value : undefined;
      const description = container.querySelector('#exp-description').value.trim();
      const planned = container.querySelector('#exp-planned').checked;
      const enablePause = container.querySelector('#toggle-enable-pause').checked;

      currentDraftExpense = {
        amount,
        category,
        paymentMethod,
        accountId: accountId || undefined,
        description: description || category,
        planned,
        timestamp: new Date().toISOString()
      };

      const threshold = store.getThreshold();
      const isAnt = isAntExpense(currentDraftExpense, threshold);

      // Trigger 10-second mindful reflection pause if unplanned ant expense and enabled
      if (isAnt && enablePause) {
        openMindfulPauseModal(currentDraftExpense);
      } else {
        openCheckInModal(currentDraftExpense);
      }
    });
  }

  // Suggest 10% Ant Limit Button in Account Form
  const suggest10Btn = container.querySelector('#btn-suggest-ant-10');
  if (suggest10Btn) {
    suggest10Btn.addEventListener('click', () => {
      const incomeVal = parseInt(container.querySelector('#acct-income').value, 10) || 0;
      container.querySelector('#acct-ant-limit').value = Math.round(incomeVal * 0.1);
    });
  }

  // Cancel Account Edit Button
  const cancelEditBtn = container.querySelector('#btn-account-cancel-edit');
  if (cancelEditBtn) {
    cancelEditBtn.addEventListener('click', () => {
      resetAccountForm(container);
    });
  }

  // Account Form Submit (Create or Update Account)
  const accountForm = container.querySelector('#mobile-account-form');
  if (accountForm) {
    accountForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = container.querySelector('#acct-name').value.trim();
      const incomeSource = container.querySelector('#acct-source').value;
      const channel = container.querySelector('#acct-channel').value;
      const monthlyIncome = parseInt(container.querySelector('#acct-income').value, 10) || 0;
      const antLimit = parseInt(container.querySelector('#acct-ant-limit').value, 10) || 0;
      const purpose = container.querySelector('#acct-purpose').value.trim();

      if (editingAccountId) {
        store.updateAccount(editingAccountId, {
          name,
          incomeSource,
          channel,
          monthlyIncome,
          antLimit,
          purpose
        });
        alert(`Cuenta "${name}" actualizada.`);
      } else {
        store.addAccount({
          name,
          incomeSource,
          channel,
          monthlyIncome,
          antLimit,
          purpose
        });
        alert(`Cuenta "${name}" agregada al presupuesto.`);
      }

      resetAccountForm(container);
    });
  }
}

function resetAccountForm(container) {
  editingAccountId = null;
  const accountForm = container.querySelector('#mobile-account-form');
  if (accountForm) accountForm.reset();
  const titleEl = container.querySelector('#account-form-title');
  if (titleEl) titleEl.textContent = 'Agregar Cuenta / Fuente de Ingreso';
  const submitBtn = container.querySelector('#btn-account-submit');
  if (submitBtn) submitBtn.textContent = 'Guardar Cuenta y Presupuesto';
  const cancelBtn = container.querySelector('#btn-account-cancel-edit');
  if (cancelBtn) cancelBtn.classList.add('hidden');
}

/**
 * 10-Second Mindful Reflection Pause Modal
 */
function openMindfulPauseModal(draft) {
  let secondsLeft = 10;
  const modal = document.getElementById('modal-mindful-pause');
  const timerNum = document.getElementById('pause-timer-number');
  if (!modal || !timerNum) return;

  timerNum.textContent = secondsLeft;
  modal.classList.remove('hidden');

  if (pauseInterval) clearInterval(pauseInterval);

  pauseInterval = setInterval(() => {
    secondsLeft--;
    if (secondsLeft <= 0) {
      clearInterval(pauseInterval);
      modal.classList.add('hidden');
      openCheckInModal(draft);
    } else {
      timerNum.textContent = secondsLeft;
    }
  }, 1000);

  // Modal Cancel Button (Cancel impulsive expense)
  const cancelBtn = document.getElementById('btn-pause-cancel');
  cancelBtn.onclick = () => {
    clearInterval(pauseInterval);
    modal.classList.add('hidden');
    alert('Excelente decisión: te tomaste un momento para reflexionar y decidiste no ejecutar este gasto.');
    currentDraftExpense = null;
  };

  // Modal Skip Button (Proceed immediately to check-in)
  const skipBtn = document.getElementById('btn-pause-skip');
  skipBtn.onclick = () => {
    clearInterval(pauseInterval);
    modal.classList.add('hidden');
    openCheckInModal(draft);
  };
}

/**
 * 5-Second Emotional Check-in Modal (Russell Circumplex)
 */
function openCheckInModal(draft) {
  const modal = document.getElementById('modal-checkin');
  if (!modal) return;

  let selectedValence = 0;
  let selectedArousal = 3;
  let selectedEmotion = 'neutral';
  let selectedTrigger = 'hábito/rutina';

  const previewAmount = modal.querySelector('#checkin-preview-amount');
  if (previewAmount) previewAmount.textContent = formatCOP(draft.amount);

  modal.classList.remove('hidden');

  function updateQuadrantDisplay() {
    const q = getQuadrant(selectedValence, selectedArousal);
    const badge = modal.querySelector('#checkin-quadrant-badge');
    if (badge) {
      badge.className = `quadrant-badge quadrant-${q}`;
      badge.textContent = QUADRANT_LABELS[q] || q;
    }

    // Update dynamic emotion options
    const emotionTagsContainer = modal.querySelector('#checkin-emotion-tags');
    if (emotionTagsContainer) {
      const emotions = EMOTIONS_BY_QUADRANT[q] || ['neutral'];
      emotionTagsContainer.innerHTML = emotions.map(em => `
        <button type="button" class="tag-btn ${em === selectedEmotion ? 'active' : ''}" data-emotion="${em}">${em}</button>
      `).join('');

      emotionTagsContainer.querySelectorAll('.tag-btn').forEach(btn => {
        btn.onclick = () => {
          emotionTagsContainer.querySelectorAll('.tag-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          selectedEmotion = btn.getAttribute('data-emotion');
        };
      });
    }
  }

  // Valence buttons
  modal.querySelectorAll('.valence-btn').forEach(btn => {
    btn.onclick = () => {
      modal.querySelectorAll('.valence-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedValence = parseInt(btn.getAttribute('data-val'), 10);
      updateQuadrantDisplay();
    };
  });

  // Arousal buttons
  modal.querySelectorAll('.arousal-btn').forEach(btn => {
    btn.onclick = () => {
      modal.querySelectorAll('.arousal-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedArousal = parseInt(btn.getAttribute('data-arousal'), 10);
      updateQuadrantDisplay();
    };
  });

  // Trigger catalog buttons
  const triggerContainer = modal.querySelector('#checkin-trigger-tags');
  if (triggerContainer) {
    triggerContainer.innerHTML = TRIGGER_CATALOG.map(tr => `
      <button type="button" class="tag-btn ${tr === selectedTrigger ? 'active' : ''}" data-trigger="${tr}">${tr}</button>
    `).join('');

    triggerContainer.querySelectorAll('.tag-btn').forEach(btn => {
      btn.onclick = () => {
        triggerContainer.querySelectorAll('.tag-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedTrigger = btn.getAttribute('data-trigger');
      };
    });
  }

  updateQuadrantDisplay();

  // Save Check-in Button
  const saveBtn = modal.querySelector('#btn-checkin-save');
  saveBtn.onclick = () => {
    const finalExpense = {
      ...draft,
      valence: selectedValence,
      arousal: selectedArousal,
      emotion: selectedEmotion,
      trigger: selectedTrigger
    };

    const savedRecord = store.addExpense(finalExpense);
    syncExpenseRecordToSql(savedRecord);
    modal.classList.add('hidden');
    currentDraftExpense = null;

    // Reset Form
    const form = document.querySelector('#mobile-expense-form');
    if (form) form.reset();

    alert(`Gasto registrado y sincronizado en SQL:\n${formatCOP(finalExpense.amount)} · ${finalExpense.category}\nEstado: ${QUADRANT_LABELS[getQuadrant(selectedValence, selectedArousal)]}`);
  };

  // Close / Skip checkin
  const closeBtn = modal.querySelector('.modal-close');
  if (closeBtn) {
    closeBtn.onclick = () => {
      const savedRecord = store.addExpense(draft);
      syncExpenseRecordToSql(savedRecord);
      modal.classList.add('hidden');
      currentDraftExpense = null;
    };
  }
}

/**
 * 24-Hour Deferred Check-in Modal
 */
export function openDeferredCheckInModal(expense) {
  pendingCheckInExpense = expense;
  const modal = document.getElementById('modal-deferred-checkin');
  if (!modal) return;

  const desc = modal.querySelector('#deferred-expense-desc');
  if (desc) {
    desc.textContent = `${expense.category} · ${formatCOP(expense.amount)} (${new Date(expense.timestamp).toLocaleDateString('es-CO')})`;
  }

  let selectedRegret = 1;
  let selectedValenceAfter = 0;

  modal.querySelectorAll('.regret-btn').forEach(btn => {
    btn.onclick = () => {
      modal.querySelectorAll('.regret-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedRegret = parseInt(btn.getAttribute('data-regret'), 10);
    };
  });

  modal.querySelectorAll('.valence-after-btn').forEach(btn => {
    btn.onclick = () => {
      modal.querySelectorAll('.valence-after-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedValenceAfter = parseInt(btn.getAttribute('data-val'), 10);
    };
  });

  modal.classList.remove('hidden');

  const saveBtn = modal.querySelector('#btn-deferred-save');
  saveBtn.onclick = () => {
    store.updateExpense(expense.id, {
      regret: selectedRegret,
      valence_after: selectedValenceAfter
    });
    const updated = store.getExpenses().find(e => e.id === expense.id);
    if (updated) syncExpenseRecordToSql(updated);
    modal.classList.add('hidden');
    pendingCheckInExpense = null;
    alert('Evaluación diferida a 24h registrada y sincronizada con éxito.');
  };

  const closeBtn = modal.querySelector('.modal-close');
  if (closeBtn) {
    closeBtn.onclick = () => {
      modal.classList.add('hidden');
      pendingCheckInExpense = null;
    };
  }
}

/**
 * Updates Mobile View elements when data changes in store
 */
function updateMobileContent(expenses = []) {
  const threshold = store.getThreshold();
  const accounts = store.getAccounts();
  const metrics = calculateFullMetrics(expenses, threshold, accounts);
  const budget = metrics.budget;

  // Update Quick Budget Strip in Registrar Tab
  const logRemaining = document.getElementById('log-budget-remaining');
  if (logRemaining) {
    logRemaining.textContent = formatCOP(budget.totalRemaining);
  }
  const logAntStatus = document.getElementById('log-ant-budget-status');
  if (logAntStatus) {
    const antPct = Math.round(budget.globalAntLimitRatio * 100);
    logAntStatus.textContent = `${formatCOP(budget.totalAntSpent)} / ${formatCOP(budget.totalAntLimit)} (${antPct}%)`;
  }

  // Retroalimentación Neurofinanciera No Punitiva (Sistema Límbico vs. Corteza Prefrontal)
  const prevAlertEl = document.getElementById('nf-preventive-alert');
  if (prevAlertEl) {
    const igePct = Math.round(metrics.IGE * 100);
    const negTx = expenses.filter(e => !e.planned && typeof e.valence === 'number' && e.valence < 0);
    const calmTx = expenses.filter(e => !e.planned && typeof e.valence === 'number' && e.valence >= 0);
    const avgNeg = negTx.length ? (negTx.reduce((s, e) => s + e.amount, 0) / negTx.length) : 0;
    const avgCalm = calmTx.length ? (calmTx.reduce((s, e) => s + e.amount, 0) / calmTx.length) : 0;
    const deltaPct = (avgCalm > 0 && avgNeg > avgCalm) ? Math.round(((avgNeg - avgCalm) / avgCalm) * 100) : null;

    if (deltaPct !== null) {
      prevAlertEl.innerHTML = `<strong>Fricción Prefrontal No Punitiva:</strong> Bajo estrés o tristeza tu gasto impulsivo sube un <strong>+${deltaPct}%</strong> (${igePct}% ocurre como válvula emocional). Usa la pausa de 10 s sin culpa antes de confirmar.`;
    } else {
      prevAlertEl.innerHTML = `<strong>Autorregulación Neurofinanciera:</strong> El <strong>${igePct}%</strong> de tu gasto hormiga responde a gatillos emocionales. Identificarlos protege tu tranquilidad y ahorro.`;
    }
  }

  // Populate Account Selector in Expense Form
  const expAccountSelect = document.getElementById('exp-account');
  if (expAccountSelect) {
    const prevValue = expAccountSelect.value;
    if (budget.accounts.length === 0) {
      expAccountSelect.innerHTML = `<option value="">Sin cuenta asignada (crear en pestaña Cuentas)</option>`;
    } else {
      expAccountSelect.innerHTML = budget.accounts.map(acc => `
        <option value="${escapeHtml(acc.id)}">${escapeHtml(acc.name)} · Disp: ${formatCOP(acc.remainingBalance)}</option>
      `).join('');
      if (prevValue && budget.accounts.some(a => a.id === prevValue)) {
        expAccountSelect.value = prevValue;
      }
      // Sync channel select with active account
      const activeAcc = budget.accounts.find(a => a.id === expAccountSelect.value);
      const expMethodSelect = document.getElementById('exp-method');
      if (activeAcc && expMethodSelect) {
        expMethodSelect.value = activeAcc.channel;
      }
    }
  }

  // Update Consolidated Multi-Account Budget Tab
  const accCountEl = document.getElementById('accounts-total-count');
  if (accCountEl) accCountEl.textContent = `${budget.accounts.length} cuentas activas`;
  const accIncomeEl = document.getElementById('accounts-total-income');
  if (accIncomeEl) accIncomeEl.textContent = formatCOP(budget.totalIncome);
  const accSpentEl = document.getElementById('accounts-total-spent');
  if (accSpentEl) accSpentEl.textContent = formatCOP(budget.totalSpent);
  const accRemEl = document.getElementById('accounts-total-remaining');
  if (accRemEl) accRemEl.textContent = formatCOP(budget.totalRemaining);

  const globalAntRatioEl = document.getElementById('accounts-global-ant-ratio');
  const globalAntPct = Math.round(budget.globalAntLimitRatio * 100);
  if (globalAntRatioEl) {
    globalAntRatioEl.textContent = `${formatCOP(budget.totalAntSpent)} / ${formatCOP(budget.totalAntLimit)} (${globalAntPct}%)`;
  }
  const globalAntBar = document.getElementById('accounts-global-ant-bar');
  if (globalAntBar) {
    globalAntBar.style.width = `${Math.min(100, Math.max(0, globalAntPct))}%`;
  }

  // Render Breakdown by Income Source
  const sourcesListEl = document.getElementById('mobile-income-sources-list');
  if (sourcesListEl) {
    if (budget.byIncomeSource.length === 0) {
      sourcesListEl.innerHTML = `<div class="text-muted" style="font-size: 0.75rem;">Sin fuentes de ingreso registradas.</div>`;
    } else {
      sourcesListEl.innerHTML = budget.byIncomeSource.map(src => `
        <div class="income-source-pill">
          <div>
            <strong style="color: var(--text-primary);">${escapeHtml(src.source)}</strong>
            <span style="color: var(--text-muted); margin-left: 4px;">(${src.accountCount} ${src.accountCount === 1 ? 'cuenta' : 'cuentas'})</span>
          </div>
          <div class="mono" style="text-align: right;">
            <span style="color: var(--text-secondary);">Ing: ${formatCOP(src.totalIncome)}</span> ·
            <strong style="color: var(--text-primary);">Disp: ${formatCOP(src.remainingBalance)}</strong>
          </div>
        </div>
      `).join('');
    }
  }

  // Render Accounts List Cards
  const accountsListEl = document.getElementById('mobile-accounts-list');
  if (accountsListEl) {
    if (budget.accounts.length === 0) {
      accountsListEl.innerHTML = `<div class="text-muted" style="text-align: center; padding: 18px; font-size: 0.8rem;">No hay cuentas configuradas. Agrega tus fuentes de ingreso abajo.</div>`;
    } else {
      const statusLabels = {
        saludable: 'SALUDABLE',
        alerta: 'ALERTA >=80%',
        excedido: 'TOPE EXCEDIDO'
      };

      accountsListEl.innerHTML = budget.accounts.map(acc => {
        const utilPct = Math.round(acc.utilizationRatio * 100);
        const antPct = Math.round(acc.antLimitRatio * 100);
        return `
          <div class="account-card status-${acc.status}" data-acc-id="${escapeHtml(acc.id)}">
            <div class="account-header">
              <div>
                <div class="account-title">${escapeHtml(acc.name)}</div>
                <div class="account-subtitle">
                  Fuente: <strong>${escapeHtml(acc.incomeSource)}</strong> · Canal: ${escapeHtml(acc.channel)}
                  ${acc.purpose ? `<br>Destino: ${escapeHtml(acc.purpose)}` : ''}
                </div>
              </div>
              <span class="account-status-badge status-${acc.status}">${statusLabels[acc.status] || acc.status}</span>
            </div>

            <div class="account-numbers-grid">
              <div class="account-num-cell">
                <span class="account-num-label">Ingreso</span>
                <span class="account-num-val">${formatCOP(acc.monthlyIncome)}</span>
              </div>
              <div class="account-num-cell">
                <span class="account-num-label">Gastado (${acc.txCount})</span>
                <span class="account-num-val">${formatCOP(acc.spentTotal)}</span>
              </div>
              <div class="account-num-cell">
                <span class="account-num-label">Disponible</span>
                <span class="account-num-val">${formatCOP(acc.remainingBalance)}</span>
              </div>
            </div>

            <div>
              <div style="display: flex; justify-content: space-between; font-size: 0.7rem; margin-bottom: 2px;">
                <span style="color: var(--text-secondary);">Ejecución Total (Planeado: ${formatCOP(acc.spentPlanned)})</span>
                <span class="mono" style="font-weight: 700;">${utilPct}%</span>
              </div>
              <div class="budget-progress-track">
                <div class="budget-progress-fill" style="width: ${Math.min(100, Math.max(0, utilPct))}%;"></div>
              </div>
            </div>

            <div>
              <div style="display: flex; justify-content: space-between; font-size: 0.7rem; margin-bottom: 2px;">
                <span style="color: var(--text-secondary);">Gasto Hormiga vs. Tope Cuenta</span>
                <span class="mono" style="font-weight: 700;">${formatCOP(acc.spentAnt)} / ${formatCOP(acc.antLimit)} (${antPct}%)</span>
              </div>
              <div class="budget-progress-track">
                <div class="budget-progress-fill fill-ant" style="width: ${Math.min(100, Math.max(0, antPct))}%;"></div>
              </div>
            </div>

            <div style="display: flex; justify-content: flex-end; gap: 6px; margin-top: 2px;">
              <button type="button" class="btn btn-outline btn-sm btn-edit-account" data-id="${escapeHtml(acc.id)}">Editar</button>
              <button type="button" class="btn btn-outline btn-sm btn-delete-account" data-id="${escapeHtml(acc.id)}">Eliminar</button>
            </div>
          </div>
        `;
      }).join('');

      // Attach Edit / Delete listeners
      const container = document.getElementById('mobile-screen-mount');
      accountsListEl.querySelectorAll('.btn-edit-account').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-id');
          const target = accounts.find(a => a.id === id);
          if (!target || !container) return;

          editingAccountId = target.id;
          container.querySelector('#acct-name').value = target.name || '';
          container.querySelector('#acct-source').value = target.incomeSource || 'Otro';
          container.querySelector('#acct-channel').value = target.channel || 'Otro';
          container.querySelector('#acct-income').value = target.monthlyIncome || 0;
          container.querySelector('#acct-ant-limit').value = target.antLimit || 0;
          container.querySelector('#acct-purpose').value = target.purpose || '';

          const titleEl = container.querySelector('#account-form-title');
          if (titleEl) titleEl.textContent = `Editando: ${target.name}`;
          const submitBtn = container.querySelector('#btn-account-submit');
          if (submitBtn) submitBtn.textContent = 'Actualizar Cuenta';
          const cancelBtn = container.querySelector('#btn-account-cancel-edit');
          if (cancelBtn) cancelBtn.classList.remove('hidden');
        });
      });

      accountsListEl.querySelectorAll('.btn-delete-account').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-id');
          const target = accounts.find(a => a.id === id);
          if (!target) return;
          if (confirm(`¿Eliminar la cuenta "${target.name}" de tu organización presupuestal?`)) {
            store.deleteAccount(id);
            if (editingAccountId === id && container) {
              resetAccountForm(container);
            }
          }
        });
      });
    }
  }

  // Update Mini Metrics
  const statH = document.getElementById('mobile-stat-h');
  if (statH) statH.textContent = formatCOP(metrics.H);

  const statIGE = document.getElementById('mobile-stat-ige');
  if (statIGE) statIGE.textContent = `${Math.round(metrics.IGE * 100)}%`;

  // Guardrail Warning
  const guardrailSlot = document.getElementById('mobile-guardrail-slot');
  if (guardrailSlot) {
    if (metrics.guardrail.isLowData) {
      guardrailSlot.innerHTML = `
        <div class="guardrail-banner">
          <div class="guardrail-icon">[i]</div>
          <div>
            <div class="guardrail-title">Muestra Reducida (&lt; 10 check-ins)</div>
            <div class="guardrail-desc">${metrics.guardrail.message}</div>
          </div>
        </div>
      `;
    } else {
      guardrailSlot.innerHTML = '';
    }
  }

  // Recurrence Alert
  const recurrenceSlot = document.getElementById('mobile-recurrence-slot');
  if (recurrenceSlot) {
    if (metrics.recurrence.recurrentCount > 0) {
      recurrenceSlot.innerHTML = `
        <div class="recurrence-alert">
          <div class="recurrence-title">Patrón Recurrente Detectado</div>
          <div class="recurrence-body">
            Detectamos 3 o más gastos hormiga en 7 días para: <strong>${metrics.recurrence.recurrentCategories.map(escapeHtml).join(', ')}</strong>. Considera programar un presupuesto semanal.
          </div>
        </div>
      `;
    } else {
      recurrenceSlot.innerHTML = '';
    }
  }

  // Quadrant Distribution Shares Bar
  const mobileSharesContainer = document.getElementById('mobile-shares-container');
  if (mobileSharesContainer) {
    mobileSharesContainer.innerHTML = renderSharesBarHTML(metrics.shares);
  }

  // Render History List
  const historyList = document.getElementById('mobile-expense-list');
  const historyCount = document.getElementById('history-count');
  if (historyCount) historyCount.textContent = `${expenses.length} registros`;

  if (historyList) {
    if (expenses.length === 0) {
      historyList.innerHTML = `<div class="text-muted" style="text-align: center; padding: 30px;">No hay gastos registrados. Registra uno para comenzar.</div>`;
    } else {
      historyList.innerHTML = expenses.map(e => {
        const isAnt = isAntExpense(e, threshold);
        const q = getQuadrant(e.valence, e.arousal);
        const dateStr = new Date(e.timestamp).toLocaleDateString('es-CO', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        const hasDeferred = typeof e.regret === 'number';
        const matchedAccount = accounts.find(a => a.id === e.accountId) ||
          accounts.find(a => String(a.channel || '').toLowerCase() === String(e.paymentMethod || '').toLowerCase());
        const accountLabel = matchedAccount ? matchedAccount.name : (e.paymentMethod || 'Efectivo');

        return `
          <div class="mobile-expense-item" data-id="${e.id}">
            <div class="expense-item-left">
              <div class="expense-item-title">${escapeHtml(e.description || e.category)}</div>
              <div class="expense-item-meta">${escapeHtml(e.category)} · ${escapeHtml(accountLabel)} · ${dateStr}</div>
              <div style="margin-top: 4px;">
                <span class="quadrant-badge quadrant-${q}">${QUADRANT_LABELS[q]}</span>
                ${isAnt ? `<span style="font-size: 0.7rem; border: 1px solid var(--border-default); padding: 1px 6px; border-radius: 4px;">HORMIGA</span>` : ''}
              </div>
            </div>
            <div class="expense-item-right">
              <div class="expense-item-amount">${formatCOP(e.amount)}</div>
              <button type="button" class="btn btn-outline btn-sm btn-deferred-trigger" data-id="${e.id}">
                ${hasDeferred ? `Arrepentimiento: ${e.regret}/5` : 'Check-in 24h'}
              </button>
            </div>
          </div>
        `;
      }).join('');

      historyList.querySelectorAll('.btn-deferred-trigger').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-id');
          const target = expenses.find(e => e.id === id);
          if (target) openDeferredCheckInModal(target);
        });
      });
    }
  }
}
