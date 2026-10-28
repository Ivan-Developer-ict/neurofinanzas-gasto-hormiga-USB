import { normalizeCopAmount } from './sms-parser.js';

/**
 * Deterministic CSV Parser and Exporter for Colombian Personal Finance Records
 * Supports standard comma and semicolon delimiters, and RFC 4180 multiline quoted fields.
 */

/**
 * Parses raw CSV string into Expense objects adhering to RFC 4180
 *
 * @param {string} csvContent
 * @returns {Array<Object>}
 */
export function parseCSV(csvContent) {
  if (!csvContent || typeof csvContent !== 'string') {
    return [];
  }

  // 1. Detect delimiter by checking unquoted characters in the first line
  let firstLine = '';
  let inQ = false;
  for (let i = 0; i < csvContent.length; i++) {
    const c = csvContent[i];
    if (c === '"') {
      inQ = !inQ;
    } else if ((c === '\n' || c === '\r') && !inQ) {
      firstLine = csvContent.slice(0, i);
      break;
    }
  }
  if (!firstLine) firstLine = csvContent;

  const semicolonCount = (firstLine.match(/;/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const delimiter = semicolonCount > commaCount ? ';' : ',';

  // 2. State-machine parser respecting RFC 4180 multiline quoted cells
  const records = [];
  let currentRecord = [];
  let currentField = '';
  let insideQuotes = false;
  let quoteField = false;

  for (let i = 0; i < csvContent.length; i++) {
    const char = csvContent[i];

    if (insideQuotes) {
      if (char === '"') {
        if (i + 1 < csvContent.length && csvContent[i + 1] === '"') {
          // Escaped quote: "" -> "
          currentField += '"';
          i++;
        } else {
          // Closing quote
          insideQuotes = false;
        }
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        insideQuotes = true;
        quoteField = true;
      } else if (char === delimiter) {
        currentRecord.push(quoteField ? currentField : currentField.trim());
        currentField = '';
        quoteField = false;
      } else if (char === '\r') {
        if (i + 1 < csvContent.length && csvContent[i + 1] === '\n') {
          i++; // Skip \n in \r\n
        }
        currentRecord.push(quoteField ? currentField : currentField.trim());
        records.push(currentRecord);
        currentRecord = [];
        currentField = '';
        quoteField = false;
      } else if (char === '\n') {
        currentRecord.push(quoteField ? currentField : currentField.trim());
        records.push(currentRecord);
        currentRecord = [];
        currentField = '';
        quoteField = false;
      } else {
        currentField += char;
      }
    }
  }

  // EOF handling
  if (currentField.length > 0 || currentRecord.length > 0) {
    currentRecord.push(quoteField ? currentField : currentField.trim());
    records.push(currentRecord);
  }

  // Filter out empty rows
  const cleanRecords = records.filter(rec => rec.some(f => f.trim().length > 0));
  if (cleanRecords.length < 2) {
    return [];
  }

  const rawHeaders = cleanRecords[0].map(h => h.toLowerCase().trim());
  
  // Column index mapper
  const colMap = {
    amount: rawHeaders.findIndex(h => /monto|valor|amount|precio/i.test(h)),
    date: rawHeaders.findIndex(h => /fecha|date|timestamp/i.test(h)),
    category: rawHeaders.findIndex(h => /categor[ií]a|category/i.test(h)),
    channel: rawHeaders.findIndex(h => /metodo|payment_method|canal|medio/i.test(h)),
    planned: rawHeaders.findIndex(h => /planeado|planned/i.test(h)),
    valence: rawHeaders.findIndex(h => /valencia|valence/i.test(h)),
    arousal: rawHeaders.findIndex(h => /activaci[oó]n|arousal/i.test(h)),
    emotion: rawHeaders.findIndex(h => /emoci[oó]n|emotion/i.test(h)),
    trigger: rawHeaders.findIndex(h => /disparador|trigger/i.test(h)),
    regret: rawHeaders.findIndex(h => /arrepentimiento|regret/i.test(h)),
    valenceAfter: rawHeaders.findIndex(h => /valencia_despues|valence_after/i.test(h)),
    description: rawHeaders.findIndex(h => /descripci[oó]n|detalle|nota|comercio/i.test(h))
  };

  const results = [];

  for (let i = 1; i < cleanRecords.length; i++) {
    const cells = cleanRecords[i];
    if (cells.length === 0 || (cells.length === 1 && cells[0].trim() === '')) continue;

    const rawAmt = colMap.amount >= 0 ? cells[colMap.amount] : '';
    const amount = normalizeCopAmount(rawAmt);
    if (amount <= 0) continue;

    // Date
    const rawDate = colMap.date >= 0 ? cells[colMap.date] : '';
    let timestamp = new Date().toISOString();
    if (rawDate) {
      const parsedDate = new Date(rawDate.trim());
      if (!isNaN(parsedDate.getTime())) {
        timestamp = parsedDate.toISOString();
      }
    }

    // Planned
    const rawPlanned = colMap.planned >= 0 ? cells[colMap.planned] : '';
    const planned = /^(si|sí|true|1|s)$/i.test(rawPlanned.trim());

    // Valence (strip formula prefix ' if present)
    let valence;
    if (colMap.valence >= 0 && cells[colMap.valence] !== undefined && cells[colMap.valence] !== '') {
      const cleanV = String(cells[colMap.valence]).replace(/^'/, '').trim();
      const v = parseInt(cleanV, 10);
      if (!isNaN(v) && v >= -2 && v <= 2) valence = v;
    }

    // Arousal
    let arousal;
    if (colMap.arousal >= 0 && cells[colMap.arousal] !== undefined && cells[colMap.arousal] !== '') {
      const cleanA = String(cells[colMap.arousal]).replace(/^'/, '').trim();
      const a = parseInt(cleanA, 10);
      if (!isNaN(a) && a >= 1 && a <= 5) arousal = a;
    }

    // Regret
    let regret;
    if (colMap.regret >= 0 && cells[colMap.regret] !== undefined && cells[colMap.regret] !== '') {
      const cleanR = String(cells[colMap.regret]).replace(/^'/, '').trim();
      const r = parseInt(cleanR, 10);
      if (!isNaN(r) && r >= 1 && r <= 5) regret = r;
    }

    // Valence After
    let valence_after;
    if (colMap.valenceAfter >= 0 && cells[colMap.valenceAfter] !== undefined && cells[colMap.valenceAfter] !== '') {
      const cleanVa = String(cells[colMap.valenceAfter]).replace(/^'/, '').trim();
      const va = parseInt(cleanVa, 10);
      if (!isNaN(va) && va >= -2 && va <= 2) valence_after = va;
    }

    const expense = {
      id: `csv-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      amount,
      category: (colMap.category >= 0 && cells[colMap.category]) ? cells[colMap.category] : 'Otro',
      paymentMethod: (colMap.channel >= 0 && cells[colMap.channel]) ? cells[colMap.channel] : 'Efectivo',
      description: (colMap.description >= 0 && cells[colMap.description]) ? cells[colMap.description] : 'Importado por CSV',
      timestamp,
      planned,
      valence,
      arousal,
      emotion: (colMap.emotion >= 0 && cells[colMap.emotion]) ? cells[colMap.emotion] : undefined,
      trigger: (colMap.trigger >= 0 && cells[colMap.trigger]) ? cells[colMap.trigger] : undefined,
      regret,
      valence_after
    };

    results.push(expense);
  }

  return results;
}

/**
 * Exports expenses to standard CSV string
 * Sanitizes formula injection (DDE) by prepending ' to cells starting with =, +, -, @
 *
 * @param {Array<Object>} expenses
 * @returns {string}
 */
export function exportToCSV(expenses = []) {
  const headers = [
    'fecha',
    'monto',
    'categoria',
    'metodo_pago',
    'planeado',
    'valencia',
    'activacion',
    'emocion',
    'disparador',
    'arrepentimiento',
    'valencia_despues',
    'descripcion'
  ];

  function escapeCell(val) {
    if (val === undefined || val === null) return '';
    let str = String(val);

    // Sanitize formula injection in export: if cell starts with =, +, -, @, prefix with '
    if (/^[=+\-@]/.test(str)) {
      str = `'${str}`;
    }

    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  const rows = expenses.map(e => [
    escapeCell(e.timestamp),
    escapeCell(e.amount),
    escapeCell(e.category),
    escapeCell(e.paymentMethod || e.channel),
    escapeCell(e.planned ? 'si' : 'no'),
    escapeCell(e.valence),
    escapeCell(e.arousal),
    escapeCell(e.emotion),
    escapeCell(e.trigger),
    escapeCell(e.regret),
    escapeCell(e.valence_after),
    escapeCell(e.description)
  ].join(','));

  return [headers.join(','), ...rows].join('\n');
}
