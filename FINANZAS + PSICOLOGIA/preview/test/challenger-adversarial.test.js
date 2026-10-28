import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isAntExpense,
  calculateH,
  calculateIGE,
  calculateQuadrantShares,
  calculateCA,
  detect7DayRecurrence,
  calculateMoodRepairDelta,
  lowDataGuardrail,
  calculateFullMetrics
} from '../js/engine/calculator.js';
import { getQuadrant } from '../js/engine/circumplex.js';
import { parseColombianSMS, normalizeCopAmount, inferCategory } from '../js/data/sms-parser.js';
import { parseCSV, exportToCSV } from '../js/data/csv-parser.js';
import { auditCssContent, auditHexColor, auditRgbColor, auditHslColor } from './css-saturation-audit.test.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PREVIEW_ROOT = path.resolve(__dirname, '..');

describe('Challenger Independent Adversarial Stress Suite', () => {

  describe('1. 7-Day Sliding Window Recurrence Rejection', () => {
    it('rejects Day 0, Day 5, Day 10 (span: 10 days, middle within 5 days of both)', () => {
      const expenses = [
        { id: 'e1', amount: 5000, category: 'Cafetería', planned: false, timestamp: '2026-10-01T12:00:00Z' },
        { id: 'e2', amount: 6000, category: 'Cafetería', planned: false, timestamp: '2026-10-06T12:00:00Z' },
        { id: 'e3', amount: 7000, category: 'Cafetería', planned: false, timestamp: '2026-10-11T12:00:00Z' }
      ];
      const res = detect7DayRecurrence(expenses, 20000);
      assert.equal(res.recurrentCount, 0, 'Must NOT be recurrent because total span is 10 days (> 7 days)');
      assert.equal(res.recurrentIds.length, 0);
      assert.equal(res.recurrentCategories.length, 0);
    });

    it('rejects Day 0, Day 4, Day 8 (span: 8 days, adjacent delta 4 days)', () => {
      const expenses = [
        { id: 'e1', amount: 4000, category: 'Snacks', planned: false, timestamp: '2026-10-01T08:00:00Z' },
        { id: 'e2', amount: 4000, category: 'Snacks', planned: false, timestamp: '2026-10-05T08:00:00Z' },
        { id: 'e3', amount: 4000, category: 'Snacks', planned: false, timestamp: '2026-10-09T08:00:00Z' }
      ];
      const res = detect7DayRecurrence(expenses, 20000);
      assert.equal(res.recurrentCount, 0, 'Must NOT be recurrent for 8 days span');
    });

    it('accepts Day 0, Day 3, Day 6 (span: 6 days, strictly <= 7 days)', () => {
      const expenses = [
        { id: 'e1', amount: 5000, category: 'Cafetería', planned: false, timestamp: '2026-10-01T12:00:00Z' },
        { id: 'e2', amount: 6000, category: 'Cafetería', planned: false, timestamp: '2026-10-04T12:00:00Z' },
        { id: 'e3', amount: 7000, category: 'Cafetería', planned: false, timestamp: '2026-10-07T12:00:00Z' }
      ];
      const res = detect7DayRecurrence(expenses, 20000);
      assert.equal(res.recurrentCount, 3, 'Must be recurrent because span is 6 days');
      assert.ok(res.isRecurrent('e1'));
      assert.ok(res.isRecurrent('e2'));
      assert.ok(res.isRecurrent('e3'));
    });

    it('boundary test: exactly 7 days (604,800,000 ms) inclusive', () => {
      const expenses = [
        { id: 'e1', amount: 5000, category: 'Transporte', planned: false, timestamp: '2026-10-01T00:00:00.000Z' },
        { id: 'e2', amount: 5000, category: 'Transporte', planned: false, timestamp: '2026-10-04T00:00:00.000Z' },
        { id: 'e3', amount: 5000, category: 'Transporte', planned: false, timestamp: '2026-10-08T00:00:00.000Z' }
      ];
      const res = detect7DayRecurrence(expenses, 20000);
      assert.equal(res.recurrentCount, 3, 'Exactly 7 days inclusive must be accepted');
    });

    it('boundary test: 7 days + 1 millisecond exclusive', () => {
      const expenses = [
        { id: 'e1', amount: 5000, category: 'Transporte', planned: false, timestamp: '2026-10-01T00:00:00.000Z' },
        { id: 'e2', amount: 5000, category: 'Transporte', planned: false, timestamp: '2026-10-04T00:00:00.000Z' },
        { id: 'e3', amount: 5000, category: 'Transporte', planned: false, timestamp: '2026-10-08T00:00:00.001Z' }
      ];
      const res = detect7DayRecurrence(expenses, 20000);
      assert.equal(res.recurrentCount, 0, '7 days + 1 ms must be rejected');
    });

    it('unsorted chronological input: Day 10, Day 0, Day 5 correctly sorted and rejected', () => {
      const expenses = [
        { id: 'e3', amount: 7000, category: 'Cafetería', planned: false, timestamp: '2026-10-11T12:00:00Z' },
        { id: 'e1', amount: 5000, category: 'Cafetería', planned: false, timestamp: '2026-10-01T12:00:00Z' },
        { id: 'e2', amount: 6000, category: 'Cafetería', planned: false, timestamp: '2026-10-06T12:00:00Z' }
      ];
      const res = detect7DayRecurrence(expenses, 20000);
      assert.equal(res.recurrentCount, 0, 'Unsorted input spanning 10 days must still yield 0 recurrent');
    });
  });

  describe('2. Array Corruption & Defensive Guardrail Tests', () => {
    it('calculateCA handles arrays with null, undefined, and malformed items without crashing', () => {
      const corrupt = [
        null,
        undefined,
        {},
        { amount: 'not-a-number', regret: 4 },
        { amount: NaN, regret: 5 },
        { amount: -5000, regret: 5 },
        { amount: 0, regret: 4 },
        { amount: 15000, regret: 3 },
        { amount: 12000, regret: 4 },
        { amount: 8000, regret: 5 },
        null
      ];
      const ca = calculateCA(corrupt, 20000);
      assert.equal(ca, 20000, 'Must only sum valid positive numeric amounts with regret >= 4');
    });

    it('calculateCA handles null and undefined root argument', () => {
      assert.equal(calculateCA(null), 0);
      assert.equal(calculateCA(undefined), 0);
      assert.equal(calculateCA('invalid'), 0);
    });

    it('calculateMoodRepairDelta handles corrupt arrays without throwing or NaN poisoning', () => {
      const corrupt = [
        null,
        undefined,
        {},
        { valence: NaN, valence_after: 2 },
        { valence: -2, valence_after: NaN },
        { valence: 0, valence_after: 2 },
        { valence: 1, valence_after: 2 },
        { valence: -2, valence_after: 1 },
        { valence: -1, valence_after: -2 },
        null
      ];
      const res = calculateMoodRepairDelta(corrupt);
      assert.equal(res.count, 2);
      assert.equal(res.averageDelta, 1.0);
      assert.equal(res.hypothesisCompatible, true);
    });

    it('calculateMoodRepairDelta handles null and undefined root argument', () => {
      const resNull = calculateMoodRepairDelta(null);
      assert.equal(resNull.averageDelta, null);
      assert.equal(resNull.count, 0);
      assert.equal(resNull.hypothesisCompatible, false);

      const resUndef = calculateMoodRepairDelta(undefined);
      assert.equal(resUndef.averageDelta, null);
      assert.equal(resUndef.count, 0);
    });

    it('lowDataGuardrail handles corrupt arrays and non-array arguments', () => {
      const corrupt = [null, undefined, {}, { valence: -1 }, { arousal: 2 }, { valence: -1, arousal: 3 }];
      const res = lowDataGuardrail(corrupt, 10);
      assert.equal(res.count, 1);
      assert.equal(res.isLowData, true);

      assert.equal(lowDataGuardrail(null, 10).isLowData, true);
      assert.equal(lowDataGuardrail(undefined, 10).isLowData, true);
    });

    it('calculateFullMetrics handles corrupt arrays and non-array inputs without throwing', () => {
      const corrupt = [
        null,
        undefined,
        { id: '1', amount: 8000, category: 'Cafetería', planned: false, valence: -2, arousal: 4, regret: 4, valence_after: 1, timestamp: '2026-10-01T10:00:00Z' },
        null
      ];
      const metrics = calculateFullMetrics(corrupt, 20000);
      assert.equal(metrics.totalExpenses, 1);
      assert.equal(metrics.totalExpenseSum, 8000);
      assert.equal(metrics.antCount, 1);
      assert.equal(metrics.H, 8000);
      assert.equal(metrics.CA, 8000);
      assert.equal(metrics.shares.tension, 1.0);

      const emptyMetrics = calculateFullMetrics(null);
      assert.equal(emptyMetrics.totalExpenses, 0);
      assert.equal(emptyMetrics.H, 0);
    });
  });

  describe('3. Simultaneous Expenses Without ID', () => {
    it('3 identical simultaneous expenses without ID yield recurrentCount = 3', () => {
      const sim = [
        { amount: 5000, category: 'Cafetería', planned: false, timestamp: '2026-10-10T12:00:00.000Z' },
        { amount: 5000, category: 'Cafetería', planned: false, timestamp: '2026-10-10T12:00:00.000Z' },
        { amount: 5000, category: 'Cafetería', planned: false, timestamp: '2026-10-10T12:00:00.000Z' }
      ];
      const res = detect7DayRecurrence(sim, 20000);
      assert.equal(res.recurrentCount, 3);
      assert.equal(res.recurrentIds.length, 3);
      assert.equal(new Set(res.recurrentIds).size, 3);
    });

    it('5 identical simultaneous expenses without ID yield recurrentCount = 5', () => {
      const sim5 = Array.from({ length: 5 }, () => ({
        amount: 3500,
        category: 'Snacks',
        planned: false,
        timestamp: '2026-10-15T15:30:00.000Z'
      }));
      const res = detect7DayRecurrence(sim5, 20000);
      assert.equal(res.recurrentCount, 5);
      assert.equal(res.recurrentIds.length, 5);
    });

    it('2 simultaneous expenses without ID (less than 3) yield recurrentCount = 0', () => {
      const sim2 = [
        { amount: 5000, category: 'Cafetería', planned: false, timestamp: '2026-10-10T12:00:00.000Z' },
        { amount: 5000, category: 'Cafetería', planned: false, timestamp: '2026-10-10T12:00:00.000Z' }
      ];
      const res = detect7DayRecurrence(sim2, 20000);
      assert.equal(res.recurrentCount, 0);
    });
  });

  describe('4. Colombian SMS Parser Rejection Matrix', () => {
    const falsePositives = [
      { name: 'OTP Bancolombia', text: 'Bancolombia: Su clave dinamica es 849201 para su compra de $50.000 en EXITO. Valida 5 min.' },
      { name: 'OTP Nequi', text: 'Nequi: Usa el codigo 482910 para autorizar tu transferencia por $15.000 a Juan Perez' },
      { name: 'OTP Daviplata', text: 'DaviPlata: Codigo de confirmacion 192837 para pago de $12.000 a Cafeteria San Buena.' },
      { name: 'Pre-approved loan', text: 'Bancolombia: Tienes un credito preaprobado por $5.000.000. Desembolsa ya en la App.' },
      { name: 'Promo bonus', text: 'Bancolombia: Disfruta de un bono de $20.000 en tu proxima compra en EXITO este fin de semana.' },
      { name: 'Referral promo', text: 'Nequi: Gana hasta $100.000 invitando a tus amigos con el codigo AMIGO2026.' },
      { name: 'Loan promo Daviplata', text: 'DaviPlata te presta hasta $2.000.000 al instante. Solicitalo en la app.' },
      { name: 'Bancolombia saldo', text: 'Bancolombia le informa que su saldo disponible es $450.000 en su cuenta de ahorros.' },
      { name: 'Daviplata saldo', text: 'DaviPlata: Tu saldo disponible es de $85.000 en tu cuenta. Consulta tus movimientos gratis.' },
      { name: 'Nequi saldo', text: 'Nequi: Tu saldo actual es $120.000 a la fecha.' },
      { name: 'Nequi te transfirieron', text: 'Nequi: Te transfirieron $50.000 desde Bancolombia.' },
      { name: 'Nequi recibiste', text: 'Nequi: Recibiste $30.000 de Carlos Mendoza. Tu nuevo saldo es $85.000.' },
      { name: 'Bancolombia abono', text: 'Bancolombia le informa abono por $200.000 a su cuenta de ahorros 16/10/2026.' },
      { name: 'Daviplata giro', text: 'DaviPlata: Recibiste un giro por $100.000 a tu nombre de Pedro.' },
      { name: 'Compra rechazada', text: 'Bancolombia: Compra rechazada por $45.000 en ZARA por fondos insuficientes.' },
      { name: 'Transferencia rechazada', text: 'Nequi: Tu transaccion por $20.000 a Juan fue rechazada.' },
      { name: 'Devolucion procesada', text: 'Bancolombia: Devolucion por $35.000 en EXITO fue procesada con exito.' },
      { name: 'USD with cents', text: 'Bancolombia le informa compra por $15.99 USD en NETFLIX el 16/10/2026. Tarj *1234' },
      { name: 'USD integer', text: 'Bancolombia le informa compra por $20 USD en SPOTIFY el 16/10/2026. Tarj *1234' },
      { name: 'USD Nequi digital', text: 'Nequi: Pagaste $10.50 USD en STEAM INTERNET con tu tarjeta digital.' },
      { name: 'EUR currency', text: 'Bancolombia le informa compra por 45 EUR en HOTEL BERLIN 16/10/2026.' },
      { name: 'US$ prefix', text: 'Bancolombia compra por US$ 25 en AMAZON.' },
      { name: 'Phone number non-financial', text: 'Contacta a soporte de Nequi al $3001234567 para mas informacion sobre tu cuenta' }
    ];

    for (const tc of falsePositives) {
      it(`rejects false positive SMS: ${tc.name}`, () => {
        assert.equal(parseColombianSMS(tc.text), null);
      });
    }

    it('accepts valid Bancolombia purchase', () => {
      const res = parseColombianSMS('Bancolombia le informa compra por $15.000 en JUAN VALDEZ 16/10/2026 Tarj *1234');
      assert.notEqual(res, null);
      assert.equal(res.amount, 15000);
      assert.equal(res.paymentMethod, 'Bancolombia');
      assert.equal(res.category, 'Cafetería / Tinto');
    });

    it('accepts valid Nequi purchase with new balance mentioned', () => {
      const res = parseColombianSMS('Nequi: Pagaste $10.000 en Tostao con tu disponible. Tu nuevo saldo es $2.000.');
      assert.notEqual(res, null);
      assert.equal(res.amount, 10000);
      assert.equal(res.paymentMethod, 'Nequi');
      assert.equal(res.category, 'Cafetería / Tinto');
    });
  });

  describe('5. CSV Parser Multiline & Formula Escaping', () => {
    it('parses multiline quoted cells into single record', () => {
      const csv = `fecha,monto,categoria,descripcion\n2026-10-16,10000,Fotocopias,"Impresion de tesis\nCapitulo 1 y 2\nTotal 50 hojas"\n2026-10-16,5000,Cafeteria,Cafe regular`;
      const parsed = parseCSV(csv);
      assert.equal(parsed.length, 2);
      assert.equal(parsed[0].amount, 10000);
      assert.equal(parsed[0].description, 'Impresion de tesis\nCapitulo 1 y 2\nTotal 50 hojas');
      assert.equal(parsed[1].amount, 5000);
    });

    it('handles escaped quotes inside multiline cells', () => {
      const csv = `fecha,monto,categoria,descripcion\n2026-10-16,12000,Cafeteria,"Café ""San Buena""\nLinea 2 con ""comillas""\nLinea 3 final"`;
      const parsed = parseCSV(csv);
      assert.equal(parsed.length, 1);
      assert.equal(parsed[0].description, 'Café "San Buena"\nLinea 2 con "comillas"\nLinea 3 final');
    });

    it('sanitizes formula injection (=, +, -, @) in exportToCSV', () => {
      const dangerous = [
        {
          timestamp: '2026-10-16T12:00:00Z',
          amount: 15000,
          category: '=cmd|\' /C calc\'!A0',
          description: '+1234567890',
          planned: false
        },
        {
          timestamp: '2026-10-16T13:00:00Z',
          amount: 20000,
          category: '@SUM(1+1)',
          description: '-2+5',
          planned: false
        }
      ];
      const exported = exportToCSV(dangerous);
      assert.ok(exported.includes("'=cmd"));
      assert.ok(exported.includes("'+1234567890"));
      assert.ok(exported.includes("'@SUM"));
      assert.ok(exported.includes("'-2+5"));

      const reParsed = parseCSV(exported);
      assert.equal(reParsed.length, 2);
      assert.equal(reParsed[0].amount, 15000);
      assert.equal(reParsed[1].amount, 20000);
    });
  });

  describe('6. 0% Saturation Design System Compliance', () => {
    it('verifies 0% saturation across all default CSS stylesheets', () => {
      const cssDir = path.resolve(PREVIEW_ROOT, 'css');
      const files = fs.readdirSync(cssDir).filter(f => f.endsWith('.css') && f !== 'theme-minds-official.css');
      const violations = [];
      for (const f of files) {
        const content = fs.readFileSync(path.join(cssDir, f), 'utf8');
        violations.push(...auditCssContent(content, `css/${f}`));
      }
      assert.equal(violations.length, 0);
    });

    it('verifies 0% saturation in index.html', () => {
      const htmlPath = path.resolve(PREVIEW_ROOT, 'index.html');
      const content = fs.readFileSync(htmlPath, 'utf8');
      const violations = auditCssContent(content, 'index.html');
      assert.equal(violations.length, 0);
    });
  });

  describe('7. Expo Presentation View & Guardrails', () => {
    it('renders factor limitations in expo-view.js', () => {
      const expoViewPath = path.resolve(PREVIEW_ROOT, 'js/ui/expo-view.js');
      const code = fs.readFileSync(expoViewPath, 'utf8');
      assert.ok(code.includes('f.limitations'));
      assert.ok(code.includes('Límites y Advertencias'));
    });

    it('renders Colombian mental health helplines in expo-view.js', () => {
      const expoViewPath = path.resolve(PREVIEW_ROOT, 'js/ui/expo-view.js');
      const code = fs.readFileSync(expoViewPath, 'utf8');
      assert.ok(code.includes('106'));
      assert.ok(code.includes('192'));
      assert.ok(code.includes('123'));
    });
  });
});
