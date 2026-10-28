import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PREVIEW_ROOT = path.resolve(__dirname, '..');
const CSS_DIR = path.resolve(PREVIEW_ROOT, 'css');
const HTML_FILE = path.resolve(PREVIEW_ROOT, 'index.html');

/**
 * Permitted achromatic named colors in CSS (0% saturation)
 */
const ACHROMATIC_NAMED_COLORS = new Set([
  'black',
  'white',
  'gray',
  'grey',
  'lightgray',
  'lightgrey',
  'darkgray',
  'darkgrey',
  'dimgray',
  'dimgrey',
  'silver',
  'gainsboro',
  'whitesmoke',
  'transparent',
  'currentcolor',
  'inherit',
  'initial',
  'unset',
  'none'
]);

/**
 * Common chromatic named colors that MUST NOT appear
 */
const CHROMATIC_NAMED_COLORS = [
  'red', 'blue', 'green', 'yellow', 'orange', 'purple', 'violet',
  'indigo', 'cyan', 'magenta', 'pink', 'teal', 'lime', 'amber',
  'emerald', 'sky', 'rose', 'fuchsia', 'coral', 'crimson', 'gold',
  'khaki', 'lavender', 'maroon', 'navy', 'olive', 'plum', 'salmon',
  'sienna', 'tan', 'turquoise', 'aqua', 'chartreuse', 'brown'
];

/**
 * Checks if a hex color string (#rgb, #rgba, #rrggbb, #rrggbbaa) is strictly achromatic (R === G === B)
 * @param {string} hex
 * @returns {{ isAchromatic: boolean, r: number, g: number, b: number }}
 */
export function auditHexColor(hex) {
  const clean = hex.replace(/^#/, '').trim();
  let r, g, b;

  if (clean.length === 3 || clean.length === 4) {
    r = parseInt(clean[0] + clean[0], 16);
    g = parseInt(clean[1] + clean[1], 16);
    b = parseInt(clean[2] + clean[2], 16);
  } else if (clean.length === 6 || clean.length === 8) {
    r = parseInt(clean.substring(0, 2), 16);
    g = parseInt(clean.substring(2, 4), 16);
    b = parseInt(clean.substring(4, 6), 16);
  } else {
    return { isAchromatic: false, r: NaN, g: NaN, b: NaN };
  }

  const isAchromatic = r === g && g === b;
  return { isAchromatic, r, g, b };
}

/**
 * Checks if an rgb/rgba function call is strictly achromatic (r === g === b)
 * @param {string} rgbStr
 * @returns {boolean}
 */
export function auditRgbColor(rgbStr) {
  const match = rgbStr.match(/rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)/i);
  if (!match) return false;
  const r = parseFloat(match[1]);
  const g = parseFloat(match[2]);
  const b = parseFloat(match[3]);
  return r === g && g === b;
}

/**
 * Checks if an hsl/hsla function call has strictly 0% saturation
 * @param {string} hslStr
 * @returns {boolean}
 */
export function auditHslColor(hslStr) {
  const match = hslStr.match(/hsla?\(\s*([0-9.]+)(?:deg)?\s*,\s*([0-9.]+)%\s*,\s*([0-9.]+)%/i);
  if (!match) return false;
  const s = parseFloat(match[2]);
  return s === 0;
}

/**
 * Audits a raw CSS text snippet for any chromatic (saturation > 0%) color definitions.
 * Ignores comments and non-color numbers.
 * @param {string} content
 * @param {string} sourceName
 * @returns {Array<{ source: string, line: number, token: string, reason: string }>}
 */
export function auditCssContent(content, sourceName = 'inline') {
  const violations = [];

  // Strip multi-line comments: /* ... */
  // Replace comment text with whitespace to preserve line numbers
  const noComments = content.replace(/\/\*[\s\S]*?\*\//g, (match) => {
    return '\n'.repeat((match.match(/\n/g) || []).length);
  });

  const lines = noComments.split('\n');

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const line = lines[lineIndex];
    const lineNum = lineIndex + 1;

    // 1. Audit Hex colors: #[0-9a-fA-F]{3,8}
    const hexMatches = line.matchAll(/#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})\b/g);
    for (const match of hexMatches) {
      const hex = match[0];
      const audit = auditHexColor(hex);
      if (!audit.isAchromatic) {
        violations.push({
          source: sourceName,
          line: lineNum,
          token: hex,
          reason: `Hex color has saturation > 0% (R=${audit.r}, G=${audit.g}, B=${audit.b} not all equal)`
        });
      }
    }

    // 2. Audit RGB / RGBA: rgba?(...)
    const rgbMatches = line.matchAll(/rgba?\(\s*[0-9.]+\s*,\s*[0-9.]+\s*,\s*[0-9.]+(?:\s*,\s*[0-9.]+)?\s*\)/gi);
    for (const match of rgbMatches) {
      const rgbToken = match[0];
      if (!auditRgbColor(rgbToken)) {
        violations.push({
          source: sourceName,
          line: lineNum,
          token: rgbToken,
          reason: 'RGB/RGBA color components are not equal (R !== G !== B)'
        });
      }
    }

    // 3. Audit HSL / HSLA: hsla?(...)
    const hslMatches = line.matchAll(/hsla?\(\s*[0-9.]+(?:deg)?\s*,\s*[0-9.]+(?:%)?\s*,\s*[0-9.]+(?:%)?(?:\s*,\s*[0-9.]+)?\s*\)/gi);
    for (const match of hslMatches) {
      const hslToken = match[0];
      if (!auditHslColor(hslToken)) {
        violations.push({
          source: sourceName,
          line: lineNum,
          token: hslToken,
          reason: 'HSL/HSLA saturation is greater than 0%'
        });
      }
    }

    // 4. Audit Chromatic Named Colors
    // Check property values (after ':' and before ';')
    const declMatch = line.match(/:\s*([^;]+);?/);
    if (declMatch) {
      const valuePart = declMatch[1].toLowerCase();
      // Look for individual words in the value part
      for (const chromaticName of CHROMATIC_NAMED_COLORS) {
        const wordRegex = new RegExp(`\\b${chromaticName}\\b`, 'i');
        if (wordRegex.test(valuePart)) {
          // Verify it's not part of a URL, font name, or property name
          if (!valuePart.includes('url(') && !valuePart.includes('font-family')) {
            violations.push({
              source: sourceName,
              line: lineNum,
              token: chromaticName,
              reason: `Chromatic named color "${chromaticName}" violates 100% achromatic requirement`
            });
          }
        }
      }
    }
  }

  return violations;
}

describe('Tier 4: Automated CSS Saturation & Achromatic Design System Audit', () => {
  describe('Color Token Parser Unit & Adversarial Tests', () => {
    it('correctly accepts pure achromatic hex values (0% saturation)', () => {
      assert.equal(auditHexColor('#000').isAchromatic, true);
      assert.equal(auditHexColor('#fff').isAchromatic, true);
      assert.equal(auditHexColor('#ffffff').isAchromatic, true);
      assert.equal(auditHexColor('#000000').isAchromatic, true);
      assert.equal(auditHexColor('#171717').isAchromatic, true);
      assert.equal(auditHexColor('#262626').isAchromatic, true);
      assert.equal(auditHexColor('#404040').isAchromatic, true);
      assert.equal(auditHexColor('#737373').isAchromatic, true);
      assert.equal(auditHexColor('#a3a3a3').isAchromatic, true);
      assert.equal(auditHexColor('#d4d4d4').isAchromatic, true);
      assert.equal(auditHexColor('#fafafa').isAchromatic, true);
    });

    it('adversarially rejects chromatic hex values (saturation > 0%)', () => {
      assert.equal(auditHexColor('#f00').isAchromatic, false);
      assert.equal(auditHexColor('#ff0000').isAchromatic, false);
      assert.equal(auditHexColor('#00ff00').isAchromatic, false);
      assert.equal(auditHexColor('#0000ff').isAchromatic, false);
      assert.equal(auditHexColor('#1a2b3c').isAchromatic, false);
      assert.equal(auditHexColor('#ffff00').isAchromatic, false);
      assert.equal(auditHexColor('#feffff').isAchromatic, false);
    });

    it('correctly audits rgb and rgba color tokens', () => {
      assert.equal(auditRgbColor('rgb(0, 0, 0)'), true);
      assert.equal(auditRgbColor('rgb(255, 255, 255)'), true);
      assert.equal(auditRgbColor('rgba(10, 10, 10, 0.88)'), true);
      assert.equal(auditRgbColor('rgba(255, 255, 255, 0.5)'), true);

      // Rejects unequal RGB components
      assert.equal(auditRgbColor('rgb(255, 0, 0)'), false);
      assert.equal(auditRgbColor('rgba(10, 20, 10, 0.8)'), false);
      assert.equal(auditRgbColor('rgb(100, 100, 101)'), false);
    });

    it('correctly audits hsl and hsla color tokens', () => {
      assert.equal(auditHslColor('hsl(0, 0%, 50%)'), true);
      assert.equal(auditHslColor('hsla(210, 0%, 20%, 0.5)'), true);

      // Rejects non-zero saturation
      assert.equal(auditHslColor('hsl(0, 10%, 50%)'), false);
      assert.equal(auditHslColor('hsl(210, 50%, 50%)'), false);
      assert.equal(auditHslColor('hsla(120, 100%, 50%, 0.8)'), false);
    });

    it('detects violations in synthetic adversarial CSS text', () => {
      const badCss = `
        .bad-card {
          color: #ff0000;
          background: rgba(255, 200, 200, 0.5);
          border: 1px solid coral;
        }
      `;
      const violations = auditCssContent(badCss, 'bad.css');
      assert.equal(violations.length, 3, 'Must catch all 3 chromatic violations in badCss');
    });

    it('passes clean synthetic achromatic CSS text', () => {
      const cleanCss = `
        /* Clean achromatic card */
        .card {
          background-color: var(--gray-900);
          color: #fafafa;
          border: 1px solid #404040;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6);
        }
      `;
      const violations = auditCssContent(cleanCss, 'clean.css');
      assert.equal(violations.length, 0);
    });
  });

  describe('Live Stylesheet Audit of preview/css/ Directory', () => {
    it('verifies all default CSS files in preview/css/ have strictly 0% saturation', () => {
      assert.ok(fs.existsSync(CSS_DIR), 'CSS directory must exist');
      const cssFiles = fs.readdirSync(CSS_DIR).filter(
        file => file.endsWith('.css') && file !== 'theme-minds-official.css'
      );
      assert.ok(cssFiles.length >= 4, 'Must find at least variables, base, components, mobile CSS files');

      const allViolations = [];

      for (const fileName of cssFiles) {
        const filePath = path.join(CSS_DIR, fileName);
        const content = fs.readFileSync(filePath, 'utf8');
        const fileViolations = auditCssContent(content, fileName);
        allViolations.push(...fileViolations);
      }

      if (allViolations.length > 0) {
        const errorReport = allViolations
          .map(v => `  [${v.source}:${v.line}] Token: "${v.token}" -> ${v.reason}`)
          .join('\n');
        assert.fail(`Found ${allViolations.length} chromatic color violations (saturation > 0%):\n${errorReport}`);
      }

      assert.equal(allViolations.length, 0, 'No chromatic color violations allowed in default preview/css/ files');
    });

    it('verifies opt-in theme-minds-official.css is strictly scoped under body.theme-minds-official', () => {
      const optInFile = path.join(CSS_DIR, 'theme-minds-official.css');
      if (fs.existsSync(optInFile)) {
        const raw = fs.readFileSync(optInFile, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
        const ruleBlocks = raw.split('}').map(b => b.trim()).filter(Boolean);
        for (const block of ruleBlocks) {
          const selectorPart = block.split('{')[0].trim();
          const selectors = selectorPart.split(',').map(s => s.trim()).filter(Boolean);
          for (const sel of selectors) {
            assert.ok(
              sel.startsWith('body.theme-minds-official'),
              `Selector "${sel}" in theme-minds-official.css must be scoped to body.theme-minds-official`
            );
          }
        }
      }
    });

    it('verifies inline styles in preview/index.html have 0% saturation if file exists', () => {
      if (fs.existsSync(HTML_FILE)) {
        const htmlContent = fs.readFileSync(HTML_FILE, 'utf8');
        const violations = auditCssContent(htmlContent, 'index.html');
        assert.equal(violations.length, 0, 'Inline styles in index.html must be 100% achromatic');
      }
    });
  });
});
