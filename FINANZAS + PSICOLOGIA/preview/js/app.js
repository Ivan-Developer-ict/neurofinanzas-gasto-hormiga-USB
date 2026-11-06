import { store } from './data/store.js';
import { parseCSV, exportToCSV } from './data/csv-parser.js';
import { initHeroView } from './ui/hero-view.js';
import { initMobileView, syncExpenseRecordToSql } from './ui/mobile-view.js';
import { initExpoView, refreshStandDashboard } from './ui/expo-view.js';
import { initStandMobileView } from './ui/stand-mobile-view.js';
import { initPitchVideo } from './ui/pitch-video.js';
import { initMenus } from './ui/menus.js';

/**
 * Orquestador Principal — "Neurofinanzas del gasto hormiga: cómo las compras
 * impulsivas influyen en el bienestar de las finanzas personales"
 * Programa de Contaduría Pública — Universidad de San Buenaventura Bogotá (2026)
 *
 * Gestiona el enrutamiento entre:
 * 1) `stand`  (?modo=stand): Instrumento Público 1 — Cuestionario QR
 * 2) `mobile` (?modo=app):   Instrumento Público 2 — App de Seguimiento No Punitivo
 * 3) `expo`   (?modo=expo):  Panel Protegido — Dashboard en Tiempo Real y Laboratorio SQL (Admin / Docente)
 */

const ADMIN_STORAGE_KEY = 'nf_admin_key';
let switchAppMode = () => {};

document.addEventListener('DOMContentLoaded', () => {
  initApp();
});

export function getSavedAdminKey() {
  try {
    return sessionStorage.getItem(ADMIN_STORAGE_KEY) || sessionStorage.getItem('usb_neuro_admin_key') || '';
  } catch (_) {
    return '';
  }
}

export function isAdminUnlocked() {
  return Boolean(getSavedAdminKey());
}

function updateAdminUiState() {
  const unlocked = isAdminUnlocked();
  const adminNavTools = document.getElementById('admin-nav-tools');
  const labelModeExpo = document.getElementById('label-mode-expo');
  if (adminNavTools) {
    adminNavTools.classList.toggle('hidden', !unlocked);
  }
  if (labelModeExpo) {
    labelModeExpo.textContent = unlocked ? 'Dashboard & SQL [Activo]' : 'Acceso Docente / SQL';
  }
}

export function initApp() {
  initHeroView();
  initPitchVideo();
  initMenus();
  setupViewModeSwitcher();
  setupAdminAuthModal();
  setupMindsThemeToggle();
  setupRationaleModal();
  setupDataManagementActions();
  updateAdminUiState();

  // Inicializar controladores de las 3 vistas
  initStandMobileView({
    onSubmissionSaved: () => {
      if (isAdminUnlocked()) {
        refreshStandDashboard();
      }
    },
    onSwitchToApp: () => {
      switchAppMode('mobile', { skipAdminGate: true });
      const workspace = document.getElementById('workspace-anchor');
      if (workspace) workspace.scrollIntoView({ behavior: 'smooth' });
    }
  });
  initMobileView({
    onExpenseSynced: () => {
      if (isAdminUnlocked()) {
        refreshStandDashboard();
      }
    }
  });
  initExpoView({
    onOpenStandWizard: () => {
      switchAppMode('stand', { skipAdminGate: true });
      const workspace = document.getElementById('workspace-anchor');
      if (workspace) workspace.scrollIntoView({ behavior: 'smooth' });
    }
  });

  // Enrutamiento automático por parámetro URL (?modo=stand | ?modo=app | ?modo=expo)
  applyInitialUrlRoute();
}

function applyInitialUrlRoute() {
  const params = new URLSearchParams(window.location.search);
  const rawMode = (params.get('modo') || params.get('mode') || '').toLowerCase();
  const urlAdminKey = (params.get('adminKey') || params.get('key') || '').trim();
  const heroWrapper = document.getElementById('hero-stage-wrapper');
  const heroBtn = document.getElementById('btn-toggle-hero-banner');

  if (urlAdminKey) {
    try {
      sessionStorage.setItem(ADMIN_STORAGE_KEY, urlAdminKey);
      sessionStorage.setItem('usb_neuro_admin_key', urlAdminKey);
      updateAdminUiState();
    } catch (_) {}
  }

  // En pantallas móviles (<= 900px) colapsar cabecera Hero por defecto para mostrar de inmediato los instrumentos
  if (window.innerWidth <= 900 && heroWrapper) {
    heroWrapper.classList.add('hero-collapsed');
    if (heroBtn) heroBtn.textContent = 'Mostrar Cabecera Hero';
  }

  if (rawMode === 'stand' || rawMode === 'qr') {
    const isPhoneScreen = window.innerWidth <= 820 || params.get('kiosk') === '1';
    if (isPhoneScreen && params.get('kiosk') !== '0') {
      document.body.classList.add('kiosk-stand-only');
    } else if (heroWrapper) {
      heroWrapper.classList.add('hero-collapsed');
      if (heroBtn) heroBtn.textContent = 'Mostrar Cabecera Hero';
    }
    switchAppMode('stand', { skipAdminGate: true });
  } else if (rawMode === 'app' || rawMode === 'mobile') {
    if (heroWrapper) {
      heroWrapper.classList.add('hero-collapsed');
      if (heroBtn) heroBtn.textContent = 'Mostrar Cabecera Hero';
    }
    switchAppMode('mobile', { skipAdminGate: true });
  } else if (rawMode === 'expo' || rawMode === 'sql' || params.get('admin') === '1') {
    if (heroWrapper) {
      heroWrapper.classList.add('hero-collapsed');
      if (heroBtn) heroBtn.textContent = 'Mostrar Cabecera Hero';
    }
    switchAppMode('expo');
  } else {
    switchAppMode('stand', { skipAdminGate: true });
  }
}

/**
 * Conmutador de las 3 vistas principales con compuerta de seguridad para el Dashboard Admin
 */
function setupViewModeSwitcher() {
  const modeStandBtn = document.getElementById('mode-btn-stand');
  const modeMobileBtn = document.getElementById('mode-btn-mobile');
  const modeExpoBtn = document.getElementById('mode-btn-expo');

  const standPanel = document.getElementById('view-panel-stand');
  const mobilePanel = document.getElementById('view-panel-mobile');
  const expoPanel = document.getElementById('view-panel-expo');

  switchAppMode = function switchView(mode, { skipAdminGate = false } = {}) {
    if (mode === 'expo' && !skipAdminGate && !isAdminUnlocked()) {
      openAdminAuthModal();
      return;
    }

    const pairs = [
      { key: 'stand', btn: modeStandBtn, panel: standPanel },
      { key: 'mobile', btn: modeMobileBtn, panel: mobilePanel },
      { key: 'expo', btn: modeExpoBtn, panel: expoPanel }
    ];

    pairs.forEach(({ key, btn, panel }) => {
      const isActive = key === mode;
      if (btn) btn.classList.toggle('active', isActive);
      if (panel) panel.classList.toggle('active', isActive);
    });

    if (mode === 'expo') {
      refreshStandDashboard();
    }
  };

  if (modeStandBtn) modeStandBtn.addEventListener('click', () => switchAppMode('stand', { skipAdminGate: true }));
  if (modeMobileBtn) modeMobileBtn.addEventListener('click', () => switchAppMode('mobile', { skipAdminGate: true }));
  if (modeExpoBtn) modeExpoBtn.addEventListener('click', () => switchAppMode('expo'));
}

function openAdminAuthModal() {
  const modal = document.getElementById('modal-admin-auth');
  const input = document.getElementById('input-admin-key');
  const feedback = document.getElementById('admin-auth-feedback');
  if (!modal) return;
  if (feedback) {
    feedback.textContent = '';
    feedback.classList.add('hidden');
  }
  modal.classList.remove('hidden');
  if (input) {
    input.value = '';
    setTimeout(() => input.focus(), 40);
  }
}

function setupAdminAuthModal() {
  const modal = document.getElementById('modal-admin-auth');
  const form = document.getElementById('form-admin-auth');
  const input = document.getElementById('input-admin-key');
  const feedback = document.getElementById('admin-auth-feedback');
  const closeBtn = document.getElementById('btn-admin-modal-close');
  const cancelBtn = document.getElementById('btn-admin-cancel');

  if (!modal || !form) return;

  const closeModal = () => {
    modal.classList.add('hidden');
  };

  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const rawKey = String(input?.value || '').trim();
    if (!rawKey) return;

    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Key': rawKey
        },
        body: JSON.stringify({ adminKey: rawKey })
      });
      const data = await res.json();
      if (!res.ok || !data.adminAuthorized) {
        if (feedback) {
          feedback.textContent = data.error || 'Clave de acceso incorrecta. Verifica con el administrador.';
          feedback.classList.remove('hidden');
        }
        return;
      }
    } catch (_) {
      // Fallback local cuando no hay servidor HTTP activo
      if (rawKey !== 'USB2026') {
        if (feedback) {
          feedback.textContent = 'Clave de administrador inválida.';
          feedback.classList.remove('hidden');
        }
        return;
      }
    }

    try {
      sessionStorage.setItem(ADMIN_STORAGE_KEY, rawKey);
      sessionStorage.setItem('usb_neuro_admin_key', rawKey);
    } catch (_) {}

    updateAdminUiState();
    closeModal();
    switchAppMode('expo', { skipAdminGate: true });
    const workspace = document.getElementById('workspace-anchor');
    if (workspace) workspace.scrollIntoView({ behavior: 'smooth' });
  });
}

/**
 * Paleta institucional USB (por defecto) vs. modo 100% acromático (0% saturación).
 * La elección de cada visitante se recuerda en este navegador.
 */
const THEME_STORAGE_KEY = 'nf_tema';

function setupMindsThemeToggle() {
  const themeBtn = document.getElementById('btn-toggle-minds-theme');

  const apply = (institutional) => {
    document.body.classList.toggle('theme-minds-official', institutional);
    if (themeBtn) {
      themeBtn.textContent = institutional ? 'Ver en blanco y negro (0% color)' : 'Volver a la paleta institucional';
    }
  };

  let saved = null;
  try {
    saved = localStorage.getItem(THEME_STORAGE_KEY);
  } catch (_) {}
  apply(saved !== 'gris');

  if (!themeBtn) return;
  themeBtn.addEventListener('click', () => {
    const institutional = !document.body.classList.contains('theme-minds-official');
    apply(institutional);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, institutional ? 'usb' : 'gris');
    } catch (_) {}
  });
}

/**
 * Modal de Fundamentación en Psicología del Color
 */
function setupRationaleModal() {
  const badgeBtn = document.getElementById('btn-rationale-badge');
  const modal = document.getElementById('modal-rationale');
  if (!badgeBtn || !modal) return;

  badgeBtn.addEventListener('click', () => {
    modal.classList.remove('hidden');
  });

  const closeBtns = modal.querySelectorAll('.modal-close, #btn-rationale-close');
  closeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      modal.classList.add('hidden');
    });
  });

  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.classList.add('hidden');
    }
  });
}

/**
 * Gestión de Datos Locales (CSV, JSON Backup, Wipe Habeas Data)
 */
function setupDataManagementActions() {
  const resetBtn = document.getElementById('btn-header-reset');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (confirm('¿Restablecer el dataset del simulador personal al conjunto semilla de estudiantes de Contaduría Pública USB?')) {
        store.resetToSeed();
        alert('Datos restaurados con éxito.');
      }
    });
  }

  const exportJsonBtn = document.getElementById('btn-export-json');
  if (exportJsonBtn) {
    exportJsonBtn.addEventListener('click', () => {
      const dataStr = store.exportJSON();
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `neurofinanzas-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  const exportCsvBtn = document.getElementById('btn-export-csv');
  if (exportCsvBtn) {
    exportCsvBtn.addEventListener('click', () => {
      const expenses = store.getExpenses();
      const csvStr = exportToCSV(expenses);
      const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `neurofinanzas-gastos-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  const importCsvFile = document.getElementById('input-import-csv');
  if (importCsvFile) {
    importCsvFile.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target.result;
        const imported = parseCSV(text);
        if (imported.length > 0) {
          imported.forEach(item => {
            const added = store.addExpense(item);
            syncExpenseRecordToSql(added);
          });
          alert(`Se importaron y sincronizaron exitosamente ${imported.length} transacciones desde el archivo CSV.`);
        } else {
          alert('No se pudieron extraer registros válidos del archivo CSV.');
        }
        importCsvFile.value = '';
      };
      reader.readAsText(file);
    });
  }

  const wipeBtn = document.getElementById('btn-header-wipe');
  if (wipeBtn) {
    wipeBtn.addEventListener('click', () => {
      if (confirm('ADVERTENCIA: ¿Deseas eliminar permanentemente todos tus registros locales del simulador personal? Esta acción es irreversible conforme al derecho de supresión (Ley 1581 de 2012).')) {
        store.wipe();
        alert('Todos los datos locales han sido borrados de este navegador.');
      }
    });
  }
}
