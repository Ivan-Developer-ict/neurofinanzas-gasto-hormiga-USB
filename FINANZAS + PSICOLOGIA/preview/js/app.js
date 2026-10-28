import { store } from './data/store.js';
import { parseCSV, exportToCSV } from './data/csv-parser.js';
import { initHeroView } from './ui/hero-view.js';
import { initMobileView } from './ui/mobile-view.js';
import { initExpoView, refreshStandDashboard } from './ui/expo-view.js';
import { initStandMobileView } from './ui/stand-mobile-view.js';

/**
 * Orquestador Principal — "Neurofinanzas del gasto hormiga: cómo las compras
 * impulsivas influyen en el bienestar de las finanzas personales" (Expo USB 2026)
 * Gestiona el enrutamiento entre:
 * 1) `stand`  (?modo=stand): Instrumento móvil QR (Hábitos + Sesgos + Bienestar + Voz Cualitativa)
 * 2) `mobile` (?modo=app):   Prototipo de seguimiento no punitivo (Fricción prefrontal 10s + Multi-cuenta)
 * 3) `expo`   (?modo=expo):  Dashboard Analítico en Vivo (Regresión Múltiple + Consola SQL / PostgreSQL)
 */

let switchAppMode = () => {};

document.addEventListener('DOMContentLoaded', () => {
  initApp();
});

export function initApp() {
  initHeroView();
  setupViewModeSwitcher();
  setupMindsThemeToggle();
  setupRationaleModal();
  setupDataManagementActions();

  // Inicializar controladores de las 3 vistas
  initStandMobileView({
    onSubmissionSaved: () => {
      refreshStandDashboard();
    }
  });
  initMobileView();
  initExpoView({
    onOpenStandWizard: () => {
      switchAppMode('stand');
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

  if (rawMode === 'stand' || rawMode === 'qr') {
    // En celulares o cuando se abre desde el QR del stand, activar vista limpia sin distracciones
    const isPhoneScreen = window.innerWidth <= 820 || params.get('kiosk') === '1';
    if (isPhoneScreen && params.get('kiosk') !== '0') {
      document.body.classList.add('kiosk-stand-only');
    } else {
      const heroWrapper = document.getElementById('hero-stage-wrapper');
      if (heroWrapper) heroWrapper.classList.add('hero-collapsed');
    }
    switchAppMode('stand');
  } else if (rawMode === 'app' || rawMode === 'mobile') {
    const heroWrapper = document.getElementById('hero-stage-wrapper');
    if (heroWrapper) heroWrapper.classList.add('hero-collapsed');
    switchAppMode('mobile');
  } else if (rawMode === 'expo' || rawMode === 'sql') {
    const heroWrapper = document.getElementById('hero-stage-wrapper');
    if (heroWrapper) heroWrapper.classList.add('hero-collapsed');
    switchAppMode('expo');
  }
}

/**
 * Conmutador de las 3 vistas principales
 */
function setupViewModeSwitcher() {
  const modeStandBtn = document.getElementById('mode-btn-stand');
  const modeMobileBtn = document.getElementById('mode-btn-mobile');
  const modeExpoBtn = document.getElementById('mode-btn-expo');

  const standPanel = document.getElementById('view-panel-stand');
  const mobilePanel = document.getElementById('view-panel-mobile');
  const expoPanel = document.getElementById('view-panel-expo');

  switchAppMode = function switchView(mode) {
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

  if (modeStandBtn) modeStandBtn.addEventListener('click', () => switchAppMode('stand'));
  if (modeMobileBtn) modeMobileBtn.addEventListener('click', () => switchAppMode('mobile'));
  if (modeExpoBtn) modeExpoBtn.addEventListener('click', () => switchAppMode('expo'));
}

/**
 * Alternador Opt-In de Paleta Institucional Académica vs. 0% Saturación Acromática
 */
function setupMindsThemeToggle() {
  const themeBtn = document.getElementById('btn-toggle-minds-theme');
  if (!themeBtn) return;

  themeBtn.addEventListener('click', () => {
    const enabled = document.body.classList.toggle('theme-minds-official');
    themeBtn.textContent = enabled ? '⚫ Volver a 0% Color' : '🎨 Paleta Institucional';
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
      if (confirm('¿Restablecer el dataset del simulador personal al conjunto semilla de estudiantes de la USB?')) {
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
          imported.forEach(item => store.addExpense(item));
          alert(`Se importaron exitosamente ${imported.length} transacciones desde el archivo CSV.`);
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
