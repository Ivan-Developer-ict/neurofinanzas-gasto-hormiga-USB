import { getQuadrant, QUADRANT_LABELS } from '../engine/circumplex.js';
import { isAntExpense } from '../engine/calculator.js';

/**
 * Achromatic SVG Data Visualizations (0% Saturation)
 * Grounded in Color Psychology: Pure Black, White, Grays, and Hatching.
 */

/**
 * Escapes special HTML characters to prevent XSS and malformed SVG
 * @param {string} str
 * @returns {string}
 */
export function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Formats integer amount to Colombian Pesos string
 * e.g. 15000 -> "$ 15.000 COP"
 */
export function formatCOP(val) {
  if (typeof val !== 'number' || isNaN(val)) return '$ 0 COP';
  return `$ ${val.toLocaleString('es-CO')} COP`;
}

/**
 * Renders the Russell Circumplex Affective Plane (Valence x Arousal) in SVG
 *
 * @param {Array<Object>} expenses
 * @param {number} threshold
 * @param {number} [width=420]
 * @param {number} [height=360]
 * @returns {string} SVG HTML string
 */
export function renderCircumplexScatterSVG(expenses = [], threshold = 20000, width = 420, height = 360) {
  const padding = 45;
  const plotWidth = width - padding * 2;
  const plotHeight = height - padding * 2;
  const centerX = padding + plotWidth / 2;
  const centerY = padding + plotHeight / 2;

  // Pattern definitions for achromatic textures
  const defs = `
    <defs>
      <pattern id="hatch-tension" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="0" y2="8" stroke="#404040" stroke-width="2" />
      </pattern>
      <pattern id="hatch-entusiasmo" width="8" height="8" patternTransform="rotate(-45 0 0)" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="0" y2="8" stroke="#525252" stroke-width="2" />
      </pattern>
      <pattern id="dots-bajon" width="8" height="8" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1.5" fill="#262626" />
      </pattern>
    </defs>
  `;

  // Quadrant background rectangles
  // Top-Left: Tensión (v < 0, a_c > 0)
  const qTension = `<rect x="${padding}" y="${padding}" width="${plotWidth / 2}" height="${plotHeight / 2}" fill="url(#hatch-tension)" opacity="0.45" />`;
  // Top-Right: Entusiasmo (v > 0, a_c > 0)
  const qEntusiasmo = `<rect x="${centerX}" y="${padding}" width="${plotWidth / 2}" height="${plotHeight / 2}" fill="url(#hatch-entusiasmo)" opacity="0.45" />`;
  // Bottom-Left: Bajón (v < 0, a_c < 0)
  const qBajon = `<rect x="${padding}" y="${centerY}" width="${plotWidth / 2}" height="${plotHeight / 2}" fill="url(#dots-bajon)" opacity="0.5" />`;
  // Bottom-Right: Calma (v > 0, a_c < 0)
  const qCalma = `<rect x="${centerX}" y="${centerY}" width="${plotWidth / 2}" height="${plotHeight / 2}" fill="#262626" opacity="0.25" />`;

  // Axes lines
  const axes = `
    <!-- Main Center Axes -->
    <line x1="${padding}" y1="${centerY}" x2="${width - padding}" y2="${centerY}" stroke="#737373" stroke-width="1.5" />
    <line x1="${centerX}" y1="${padding}" x2="${centerX}" y2="${height - padding}" stroke="#737373" stroke-width="1.5" />
    
    <!-- Outer Border -->
    <rect x="${padding}" y="${padding}" width="${plotWidth}" height="${plotHeight}" fill="none" stroke="#404040" stroke-width="1" />
  `;

  // Quadrant text labels
  const labels = `
    <text x="${padding + 10}" y="${padding + 18}" fill="#a3a3a3" font-size="11" font-weight="700">TENSIÓN (Estrés)</text>
    <text x="${width - padding - 10}" y="${padding + 18}" text-anchor="end" fill="#fafafa" font-size="11" font-weight="700">ENTUSIASMO (Euforia)</text>
    <text x="${padding + 10}" y="${height - padding - 10}" fill="#737373" font-size="11" font-weight="700">BAJÓN (Tristeza)</text>
    <text x="${width - padding - 10}" y="${height - padding - 10}" text-anchor="end" fill="#d4d4d4" font-size="11" font-weight="700">CALMA (Serenidad)</text>

    <!-- Axis Titles -->
    <text x="${centerX}" y="${height - 12}" text-anchor="middle" fill="#737373" font-size="11" font-weight="600">Valencia afectiva (-2 a +2)</text>
    <text x="16" y="${centerY}" text-anchor="middle" transform="rotate(-90 16 ${centerY})" fill="#737373" font-size="11" font-weight="600">Activación / Arousal (1 a 5)</text>
  `;

  // Filter valid transactions with check-in coordinates
  const validExpenses = expenses.filter(e => 
    typeof e.valence === 'number' &&
    typeof e.arousal === 'number' &&
    !isNaN(e.valence) &&
    !isNaN(e.arousal)
  );

  // Map data points
  // v in [-2, 2]: x = centerX + (v / 2) * (plotWidth / 2)
  // a in [1, 5] -> ac in [-2, 2]: y = centerY - (ac / 2) * (plotHeight / 2)
  const dots = validExpenses.map((e, idx) => {
    const ac = e.arousal - 3;
    const x = centerX + (e.valence / 2.2) * (plotWidth / 2);
    const y = centerY - (ac / 2.2) * (plotHeight / 2);
    const isAnt = isAntExpense(e, threshold);
    const radius = isAnt ? 6 : 4;
    const fill = isAnt ? '#ffffff' : '#737373';
    const stroke = isAnt ? '#000000' : '#404040';

    return `
      <g class="chart-point" data-id="${e.id || idx}">
        <circle cx="${x}" cy="${y}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="1.5">
          <title>${escapeHtml(e.description || e.category)}: ${formatCOP(e.amount)} (v=${e.valence}, a=${e.arousal})</title>
        </circle>
      </g>
    `;
  }).join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" class="achromatic-scatter-svg" style="width: 100%; height: auto; max-width: ${width}px;">
      ${defs}
      ${qTension}
      ${qEntusiasmo}
      ${qBajon}
      ${qCalma}
      ${axes}
      ${labels}
      ${dots}
    </svg>
  `;
}

/**
 * Renders Quadrant Distribution Shares in Achromatic Horizontal Bars
 *
 * @param {Object} shares - { tension, bajon, entusiasmo, calma, neutral }
 * @returns {string} HTML string
 */
export function renderSharesBarHTML(shares = {}) {
  const order = ['tension', 'bajon', 'entusiasmo', 'calma', 'neutral'];
  const bars = order.map(q => {
    const shareVal = shares[q] || 0;
    const percent = Math.round(shareVal * 100);
    const label = QUADRANT_LABELS[q] || q;

    return `
      <div style="margin-bottom: 10px;">
        <div style="display: flex; justify-content: space-between; font-size: 0.8rem; margin-bottom: 4px;">
          <span style="font-weight: 600; color: var(--text-secondary);">${label}</span>
          <span class="mono" style="font-weight: 700; color: var(--text-primary);">${percent}%</span>
        </div>
        <div style="width: 100%; height: 14px; background-color: var(--bg-input); border: 1px solid var(--border-default); border-radius: 4px; overflow: hidden;">
          <div class="quadrant-${q}" style="width: ${percent}%; height: 100%; transition: width 0.3s ease;"></div>
        </div>
      </div>
    `;
  }).join('');

  return `<div class="shares-bar-container">${bars}</div>`;
}

/**
 * Renders Category Distribution Bar Chart in Achromatic SVG
 *
 * @param {Array<Object>} expenses
 * @param {number} threshold
 * @returns {string} SVG HTML
 */
export function renderCategoryBarsSVG(expenses = [], threshold = 20000) {
  const catSums = {};
  for (const e of expenses) {
    const cat = e.category || 'Otro';
    catSums[cat] = (catSums[cat] || 0) + (e.amount || 0);
  }

  const sortedCats = Object.entries(catSums).sort((a, b) => b[1] - a[1]).slice(0, 6);
  if (sortedCats.length === 0) {
    return `<div class="text-muted" style="text-align: center; padding: 20px;">Sin transacciones registradas</div>`;
  }

  const maxVal = sortedCats[0][1] || 1;
  const barHeight = 24;
  const gap = 12;
  const svgHeight = sortedCats.length * (barHeight + gap) + 20;

  const rows = sortedCats.map(([cat, amount], idx) => {
    const y = 10 + idx * (barHeight + gap);
    const barWidth = Math.max(8, Math.round((amount / maxVal) * 200));

    return `
      <g>
        <text x="10" y="${y + 16}" fill="#d4d4d4" font-size="11" font-weight="500">${escapeHtml(cat)}</text>
        <rect x="180" y="${y}" width="${barWidth}" height="${barHeight}" fill="#525252" stroke="#737373" stroke-width="1" rx="3" />
        <text x="${180 + barWidth + 8}" y="${y + 16}" fill="#fafafa" font-size="11" font-weight="700" font-family="SF Mono, monospace">
          ${formatCOP(amount)}
        </text>
      </g>
    `;
  }).join('');

  return `
    <svg viewBox="0 0 460 ${svgHeight}" style="width: 100%; height: auto;">
      ${rows}
    </svg>
  `;
}
