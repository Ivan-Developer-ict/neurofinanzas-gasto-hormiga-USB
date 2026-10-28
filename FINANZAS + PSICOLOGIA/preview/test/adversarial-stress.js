import { parseColombianSMS, normalizeCopAmount, inferCategory } from '../js/data/sms-parser.js';
import { parseCSV, exportToCSV } from '../js/data/csv-parser.js';
import { escapeHtml } from '../js/ui/charts.js';
import {
  detect7DayRecurrence,
  calculateCA,
  calculateMoodRepairDelta,
  lowDataGuardrail,
  calculateFullMetrics
} from '../js/engine/calculator.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log('=== ADVERSARIAL STRESS TEST SUITE ===\n');

// ---------------------------------------------------------------------------
// SUITE 1: SMS PARSER ADVERSARIAL TESTS
// ---------------------------------------------------------------------------
console.log('--- 1. SMS PARSER STRESS TESTS ---');

const smsTestCases = [
  // 1.1 Non-financial texts: OTP & 2FA
  {
    category: 'OTP/2FA',
    name: 'Bancolombia 2FA purchase authorization',
    text: 'Bancolombia: Su clave dinamica es 849201 para su compra de $50.000 en EXITO. Valida 5 min.',
    expected: null // Should NOT count as confirmed expense!
  },
  {
    category: 'OTP/2FA',
    name: 'Nequi OTP transfer authorization',
    text: 'Nequi: Usa el codigo 482910 para autorizar tu transferencia por $15.000 a Juan Perez',
    expected: null
  },
  {
    category: 'OTP/2FA',
    name: 'Daviplata OTP confirmation',
    text: 'DaviPlata: Codigo de confirmacion 192837 para pago de $12.000 a Cafeteria San Buena.',
    expected: null
  },
  {
    category: 'OTP/2FA',
    name: 'Generic OTP authorization with financial keyword',
    text: 'Tu codigo de seguridad es 892012 para confirmar tu compra de $40.000 en Falabella.',
    expected: null
  },

  // 1.2 Advertisements & Pre-approved Loans
  {
    category: 'Advertising',
    name: 'Bancolombia pre-approved loan',
    text: 'Bancolombia: Tienes un credito preaprobado por $5.000.000. Desembolsa ya en la App.',
    expected: null
  },
  {
    category: 'Advertising',
    name: 'Bancolombia promo at merchant',
    text: 'Bancolombia: Disfruta de un bono de $20.000 en tu proxima compra en EXITO este fin de semana.',
    expected: null
  },
  {
    category: 'Advertising',
    name: 'Nequi promo referral',
    text: 'Nequi: Gana hasta $100.000 invitando a tus amigos con el codigo AMIGO2026.',
    expected: null
  },
  {
    category: 'Advertising',
    name: 'Daviplata loan promo',
    text: 'DaviPlata te presta hasta $2.000.000 al instante. Solicitalo en la app.',
    expected: null
  },

  // 1.3 Account Inquiries & Balance Statements
  {
    category: 'Balance/Saldo',
    name: 'Bancolombia balance inquiry',
    text: 'Bancolombia le informa que su saldo disponible es $450.000 en su cuenta de ahorros.',
    expected: null
  },
  {
    category: 'Balance/Saldo',
    name: 'Daviplata balance notification',
    text: 'DaviPlata: Tu saldo disponible es de $85.000 en tu cuenta. Consulta tus movimientos gratis.',
    expected: null
  },
  {
    category: 'Balance/Saldo',
    name: 'Nequi balance inquiry',
    text: 'Nequi: Tu saldo actual es $120.000 a la fecha.',
    expected: null
  },

  // 1.4 Incoming Transfers & Deposits (Income, not expense)
  {
    category: 'Incoming/Deposit',
    name: 'Nequi incoming transfer',
    text: 'Nequi: Te transfirieron $50.000 desde Bancolombia.',
    expected: null
  },
  {
    category: 'Incoming/Deposit',
    name: 'Nequi incoming payment from person',
    text: 'Nequi: Recibiste $30.000 de Carlos Mendoza. Tu nuevo saldo es $85.000.',
    expected: null
  },
  {
    category: 'Incoming/Deposit',
    name: 'Bancolombia incoming abono',
    text: 'Bancolombia le informa abono por $200.000 a su cuenta de ahorros 16/10/2026.',
    expected: null
  },
  {
    category: 'Incoming/Deposit',
    name: 'Daviplata incoming money transfer',
    text: 'DaviPlata: Recibiste un giro por $100.000 a tu nombre de Pedro.',
    expected: null
  },

  // 1.5 Declined / Rejected / Reversed Transactions
  {
    category: 'Declined/Reversed',
    name: 'Bancolombia declined purchase',
    text: 'Bancolombia: Compra rechazada por $45.000 en ZARA por fondos insuficientes.',
    expected: null
  },
  {
    category: 'Declined/Reversed',
    name: 'Nequi failed transfer',
    text: 'Nequi: Tu transaccion por $20.000 a Juan fue rechazada.',
    expected: null
  },
  {
    category: 'Declined/Reversed',
    name: 'Bancolombia refund / devolucion',
    text: 'Bancolombia: Devolucion por $35.000 en EXITO fue procesada con exito.',
    expected: null
  },

  // 1.6 Multi-currency & foreign exchange (reject foreign currencies to prevent COP distortion)
  {
    category: 'Multi-Currency',
    name: 'Bancolombia USD purchase (cents with decimal period)',
    text: 'Bancolombia le informa compra por $15.99 USD en NETFLIX el 16/10/2026. Tarj *1234',
    expected: null
  },
  {
    category: 'Multi-Currency',
    name: 'Bancolombia USD whole amount',
    text: 'Bancolombia le informa compra por $20 USD en SPOTIFY el 16/10/2026. Tarj *1234',
    expected: null
  },
  {
    category: 'Multi-Currency',
    name: 'Nequi USD digital service',
    text: 'Nequi: Pagaste $10.50 USD en STEAM INTERNET con tu tarjeta digital.',
    expected: null
  },
  {
    category: 'Multi-Currency',
    name: 'EUR currency without dollar sign',
    text: 'Bancolombia le informa compra por 45 EUR en HOTEL BERLIN 16/10/2026.',
    expected: null
  },

  // 1.7 Malformed / Dirty / Boundary Inputs
  {
    category: 'Dirty/Malformed',
    name: 'Phone number containing dollar sign and non-financial text',
    text: 'Contacta a soporte de Nequi al $3001234567 para mas informacion sobre tu cuenta',
    expected: null
  },
  {
    category: 'Dirty/Malformed',
    name: 'Multiple amounts: Balance mentioned before transaction',
    text: 'Bancolombia: Tu saldo es $500.000. Compra por $12.000 en D1 16/10/2026 Tarj *1234',
    expectedAmount: 12000
  },
  {
    category: 'Dirty/Malformed',
    name: 'Multiple amounts: Transaction before new balance',
    text: 'Nequi: Pagaste $10.000 en Tostao con tu disponible. Tu nuevo saldo es $2.000.',
    expectedAmount: 10000
  },
  {
    category: 'Dirty/Malformed',
    name: 'Malformed: Only dollar symbol without digits',
    text: 'Bancolombia compra por $ en tienda',
    expected: null
  },
  {
    category: 'Dirty/Malformed',
    name: 'Malformed: Zero amount',
    text: 'Bancolombia le informa compra por $0 en PRUEBA SISTEMA',
    expected: null
  },
  {
    category: 'Dirty/Malformed',
    name: 'Malformed: Negative amount string',
    text: 'Bancolombia compra por $-10.000 en PRUEBA',
    expected: null
  },
  {
    category: 'Dirty/Malformed',
    name: 'Dirty: Weird characters and Unicode symbols',
    text: '💰 Nequi: Pagaste $7.500 en CAFETERÍA \u0000\u001f Central con tu disponible. Ref: 1234.'
  },
  {
    category: 'Dirty/Malformed',
    name: 'HTML/Script injection inside merchant name',
    text: 'Nequi: Pagaste $15.000 en <img src=x onerror=alert(1)> con tu disponible.'
  }
];

const smsFindings = [];

for (const tc of smsTestCases) {
  const parsed = parseColombianSMS(tc.text);
  console.log(`[${tc.category}] "${tc.name}":`);
  if (!parsed) {
    console.log('  -> Rejected (null)');
  } else {
    console.log(`  -> Accepted: Amount=${parsed.amount}, Method=${parsed.paymentMethod}, Desc="${parsed.description}", Cat="${parsed.category}"`);
  }

  if (tc.expected === null && parsed !== null) {
    smsFindings.push({
      test: tc.name,
      category: tc.category,
      text: tc.text,
      vulnerability: `Non-expense or invalid SMS was falsely parsed as a confirmed expense of COP ${parsed.amount}`,
      parsed
    });
  }

  if (tc.expectedAmount !== undefined && parsed?.amount !== tc.expectedAmount) {
    smsFindings.push({
      test: tc.name,
      category: tc.category,
      text: tc.text,
      vulnerability: `Expected amount COP ${tc.expectedAmount}, but parsed COP ${parsed?.amount}`,
      parsed
    });
  }
}

// ---------------------------------------------------------------------------
// SUITE 2: CSV PARSER ADVERSARIAL TESTS
// ---------------------------------------------------------------------------
console.log('\n--- 2. CSV PARSER STRESS TESTS ---');

const csvTestCases = [
  {
    name: 'Empty and whitespace lines interspersed',
    csv: `
      fecha,monto,categoria,planeado

      2026-10-16,8000,Cafeteria,no


      2026-10-16,12000,Almuerzo,si
      
    `
  },
  {
    name: 'Rows with only commas and empty cells',
    csv: `fecha,monto,categoria,planeado\n,,,,\n2026-10-16,5000,Snacks,no\n,,,,\n`
  },
  {
    name: 'Missing headers (data starts on row 1)',
    csv: `2026-10-16,8000,Cafeteria,no\n2026-10-16,12000,Almuerzo,si`
  },
  {
    name: 'Missing amount column entirely',
    csv: `fecha,categoria,planeado,descripcion\n2026-10-16,Cafeteria,no,Solo cafe\n2026-10-16,Transporte,si,Bus`
  },
  {
    name: 'Multiline quoted cells (CRLF inside cell)',
    csv: `fecha,monto,categoria,descripcion\n2026-10-16,10000,Fotocopias,"Impresion de tesis\nCapitulo 1 y 2\nTotal 50 hojas"`
  },
  {
    name: 'Escaped quotes inside quotes',
    csv: `fecha,monto,categoria,descripcion\n2026-10-16,6000,Cafeteria,"Café ""Especial"" San Buena"`
  },
  {
    name: 'Unmatched single quote in cell',
    csv: `fecha,monto,categoria,descripcion\n2026-10-16,14000,Almuerzo,"Restaurante El Buen Sabor\n2026-10-16,9000,Transporte,Taxi`
  },
  {
    name: 'CSV Formula / DDE injection',
    csv: `fecha,monto,categoria,descripcion\n2026-10-16,15000,Cafeteria,"=cmd|' /C calc'!A0"\n2026-10-16,20000,Almuerzo,"@SUM(1+1)"\n2026-10-16,5000,Transporte,"-2+5"`
  },
  {
    name: 'Stored XSS / HTML injection in description and category',
    csv: `fecha,monto,categoria,descripcion\n2026-10-16,8500,"<script>alert('XSS')</script>","<img src=x onerror=alert(1)>"`
  },
  {
    name: 'Prototype pollution payload in header or cells',
    csv: `__proto__,constructor,prototype,monto\n1,2,3,15000`
  },
  {
    name: 'Out-of-range affect coordinates (valence=99, arousal=-5, regret=10)',
    csv: `fecha,monto,valencia,activacion,arrepentimiento\n2026-10-16,12000,99,-5,10`
  },
  {
    name: 'Huge numeric overflow amounts',
    csv: `fecha,monto,categoria\n2026-10-16,9999999999999999999999999999,Lujos\n2026-10-16,-5000,Reembolso`
  },
  {
    name: 'Special characters and emojis in fields',
    csv: `fecha,monto,categoria,descripcion\n2026-10-16,12500,☕ Cafetería 🥐,"Empanada con ají & gaseosa (¡delicioso!)"`
  }
];

const csvFindings = [];

for (const tc of csvTestCases) {
  try {
    const results = parseCSV(tc.csv);
    console.log(`[CSV] "${tc.name}": Parsed ${results.length} rows`);
    if (results.length > 0) {
      console.log(`  Sample: amount=${results[0].amount}, cat="${results[0].category}", desc="${results[0].description}", v=${results[0].valence}, a=${results[0].arousal}`);
    }

    // Check specific edge cases
    if (tc.name === 'Multiline quoted cells (CRLF inside cell)') {
      if (results.length === 1 && results[0].description.includes('\n')) {
        console.log('  -> Multiline cell supported properly');
      } else {
        csvFindings.push({
          test: tc.name,
          issue: 'Multiline quoted cells broken by splitRow/split(\\r?\\n). Expected 1 row with full multiline description.',
          actualCount: results.length,
          actualDesc: results[0]?.description
        });
      }
    }

    if (tc.name === 'CSV Formula / DDE injection') {
      const exported = exportToCSV(results);
      if (exported.includes('="=cmd') || exported.includes("'=cmd") || !exported.includes('=cmd')) {
        console.log('  -> Formula injection handled');
      } else {
        csvFindings.push({
          test: tc.name,
          issue: 'Exported CSV retains unescaped formula prefixes (=, @, +, -) which execute in Excel/LibreOffice.',
          exportedSample: exported
        });
      }
    }

    if (tc.name === 'Stored XSS / HTML injection in description and category') {
      const escapedDesc = escapeHtml(results[0]?.description);
      const escapedCat = escapeHtml(results[0]?.category);
      if (!escapedDesc.includes('<') && !escapedDesc.includes('>') && !escapedCat.includes('<') && !escapedCat.includes('>')) {
        console.log('  -> HTML entity escaping properly neutralizes tags for UI rendering');
      } else {
        csvFindings.push({
          test: tc.name,
          issue: 'HTML entity escaping failed to neutralize tags',
          desc: escapedDesc,
          cat: escapedCat
        });
      }
    }

    if (tc.name === 'Out-of-range affect coordinates (valence=99, arousal=-5, regret=10)') {
      if (results[0].valence === undefined && results[0].arousal === undefined && results[0].regret === undefined) {
        console.log('  -> Out of range coordinates safely ignored');
      } else {
        csvFindings.push({
          test: tc.name,
          issue: 'Out of range coordinates were accepted despite being outside boundaries',
          actual: { v: results[0].valence, a: results[0].arousal, r: results[0].regret }
        });
      }
    }

  } catch (err) {
    console.log(`[CSV] "${tc.name}": Threw exception: ${err.message}`);
    csvFindings.push({
      test: tc.name,
      issue: `Threw unexpected exception: ${err.message}`
    });
  }
}

// ---------------------------------------------------------------------------
// SUITE 3: ACHROMATIC SATURATION AUDIT (CSS, HTML, SVG, JS)
// ---------------------------------------------------------------------------
console.log('\n--- 3. ACHROMATIC AUDIT OF CSS, HTML, SVG, JS ---');

import { auditCssContent, auditHexColor, auditRgbColor, auditHslColor } from './css-saturation-audit.test.js';

const PREVIEW_DIR = path.resolve(__dirname, '..');
const CSS_DIR = path.resolve(PREVIEW_DIR, 'css');
const JS_DIR = path.resolve(PREVIEW_DIR, 'js');
const HTML_FILE = path.resolve(PREVIEW_DIR, 'index.html');

const chromaticViolations = [];

// Audit all default CSS files (theme-minds-official.css is opt-in under body.theme-minds-official)
const cssFiles = fs.readdirSync(CSS_DIR).filter(f => f.endsWith('.css') && f !== 'theme-minds-official.css');
for (const file of cssFiles) {
  const content = fs.readFileSync(path.join(CSS_DIR, file), 'utf8');
  const violations = auditCssContent(content, `css/${file}`);
  chromaticViolations.push(...violations);
}

// Audit HTML file
if (fs.existsSync(HTML_FILE)) {
  const content = fs.readFileSync(HTML_FILE, 'utf8');
  const violations = auditCssContent(content, 'index.html');
  chromaticViolations.push(...violations);
}

// Audit JS files for inline SVG/colors
function scanDirRecursive(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      scanDirRecursive(fullPath);
    } else if (entry.name.endsWith('.js')) {
      const content = fs.readFileSync(fullPath, 'utf8');
      const relPath = path.relative(PREVIEW_DIR, fullPath);
      const violations = auditCssContent(content, relPath);
      chromaticViolations.push(...violations);
    }
  }
}

scanDirRecursive(JS_DIR);

console.log(`Total Chromatic Violations Found: ${chromaticViolations.length}`);
for (const v of chromaticViolations) {
  console.log(`  [${v.source}:${v.line}] Token: "${v.token}" -> ${v.reason}`);
}

// ---------------------------------------------------------------------------
// SUITE 4: CALCULATOR ADVERSARIAL & DEFENSIVE INTEGRITY TESTS
// ---------------------------------------------------------------------------
console.log('\n--- 4. CALCULATOR ADVERSARIAL STRESS TESTS ---');

const calculatorFindings = [];

// 4.1 12-day recurrence leak check
const exps12 = [
  { id: '1', amount: 5000, category: 'Cafetería', planned: false, timestamp: '2026-10-01T12:00:00Z' },
  { id: '2', amount: 5000, category: 'Cafetería', planned: false, timestamp: '2026-10-07T12:00:00Z' }, // +6 days
  { id: '3', amount: 5000, category: 'Cafetería', planned: false, timestamp: '2026-10-13T12:00:00Z' }  // +12 days
];
const res12 = detect7DayRecurrence(exps12, 20000);
if (res12.recurrentCount === 0) {
  console.log('  -> 12-day span (Day 0, Day 6, Day 12) correctly rejected (0 recurrent)');
} else {
  calculatorFindings.push({
    test: '12-day recurrence leak',
    issue: `Expected recurrentCount = 0 for 12-day span, got ${res12.recurrentCount}`
  });
}

// 4.2 Array corruption: null/undefined elements in arrays
try {
  const corruptArray = [{ id: '1', amount: 5000, planned: false, valence: -1, arousal: 3, regret: 4, valence_after: 1 }, null, undefined];
  calculateCA(corruptArray);
  calculateMoodRepairDelta(corruptArray);
  lowDataGuardrail(corruptArray);
  calculateFullMetrics(corruptArray);
  console.log('  -> Array corruption (null/undefined elements) safely handled without unhandled exceptions');
} catch (err) {
  calculatorFindings.push({
    test: 'Array corruption defense',
    issue: `Threw unexpected exception: ${err.message}`
  });
}

// 4.3 calculateCA sanitization: negative amount, NaN amount, string amount
const caTestArray = [
  { amount: 10000, regret: 5 },
  { amount: -3000, regret: 4 }, // Should be excluded (negative amount)
  { amount: NaN, regret: 4 },   // Should be excluded (NaN)
  { amount: "5000", regret: 4 } // Should be excluded or handled as non-numeric
];
const caResult = calculateCA(caTestArray);
if (caResult === 10000) {
  console.log('  -> calculateCA safely excludes negative, NaN, and string amounts (CA = 10000)');
} else {
  calculatorFindings.push({
    test: 'calculateCA sanitization',
    issue: `Expected CA = 10000, got ${caResult}`
  });
}

// 4.4 Simultaneous identical expenses without ID
const simultaneousExps = [
  { amount: 5000, category: 'Cafetería', planned: false, timestamp: '2026-10-10T10:00:00.000Z' },
  { amount: 5000, category: 'Cafetería', planned: false, timestamp: '2026-10-10T10:00:00.000Z' },
  { amount: 5000, category: 'Cafetería', planned: false, timestamp: '2026-10-10T10:00:00.000Z' }
];
const simRes = detect7DayRecurrence(simultaneousExps, 20000);
if (simRes.recurrentCount === 3) {
  console.log('  -> Simultaneous identical expenses without ID correctly report recurrentCount = 3 (no ID collision)');
} else {
  calculatorFindings.push({
    test: 'Simultaneous expense ID collision',
    issue: `Expected recurrentCount = 3, got ${simRes.recurrentCount}`
  });
}

// 4.5 NaN poisoning in calculateMoodRepairDelta
const nanMoodDelta = calculateMoodRepairDelta([{ valence: -2, valence_after: NaN }]);
if (nanMoodDelta.averageDelta === null && !isNaN(nanMoodDelta.averageDelta)) {
  console.log('  -> calculateMoodRepairDelta handles NaN valence_after safely without NaN poisoning');
} else {
  calculatorFindings.push({
    test: 'calculateMoodRepairDelta NaN defense',
    issue: `Expected averageDelta = null, got ${nanMoodDelta.averageDelta}`
  });
}

// ---------------------------------------------------------------------------
// SUMMARY
// ---------------------------------------------------------------------------
const totalFailures = smsFindings.length + csvFindings.length + chromaticViolations.length + calculatorFindings.length;
console.log('\n=== ADVERSARIAL STRESS TEST SUMMARY ===');
console.log(`SMS Vulnerabilities/Findings: ${smsFindings.length}`);
console.log(`CSV Vulnerabilities/Findings: ${csvFindings.length}`);
console.log(`Chromatic Violations: ${chromaticViolations.length}`);
console.log(`Calculator Vulnerabilities/Findings: ${calculatorFindings.length}`);
console.log(`TOTAL FAILURES: ${totalFailures}`);

if (totalFailures > 0) {
  process.exitCode = 1;
  console.error('\n>>> ADVERSARIAL STRESS TESTS FAILED WITH VULNERABILITIES! <<<');
} else {
  console.log('\n>>> ALL ADVERSARIAL STRESS TESTS PASSED WITH 0 DEFECTS! <<<');
}
