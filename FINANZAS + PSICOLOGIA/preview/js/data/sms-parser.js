/**
 * Colombian Bank & Digital Wallet SMS / Notification Text Parser
 * Supported entities: Bancolombia, Nequi, Daviplata, Dale!
 * Extracts: Amount (COP), payment method, merchant/description, category hint
 */

/**
 * Normalizes Colombian monetary string to integer COP amount
 * Handles formats: "$14.500", "$14,500", "14500", "$ 20.000 COP"
 *
 * @param {string} rawAmount
 * @returns {number}
 */
export function normalizeCopAmount(rawAmount) {
  if (!rawAmount || typeof rawAmount !== 'string') return 0;
  // Remove currency symbols, letters, spaces
  const clean = rawAmount.replace(/[^0-9]/g, '');
  const parsed = parseInt(clean, 10);
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Heuristic category inference from merchant name
 *
 * @param {string} text
 * @returns {string}
 */
export function inferCategory(text) {
  if (!text) return 'Otro';
  const lower = text.toLowerCase();

  if (/tostao|caf[eé]|cafeter[ií]a|tinto|juan valdez|starbucks|dunkin/i.test(lower)) {
    return 'Cafetería / Tinto';
  }
  if (/empanada|panader[ií]a|refrigerio|pastel|croissant/i.test(lower)) {
    return 'Empanadas / Refrigerio';
  }
  if (/fotocopia|impresi[oó]n|papeler[ií]a|librer[ií]a|plotter/i.test(lower)) {
    return 'Fotocopias / Impresiones';
  }
  if (/almuerzo|restaurante|corrientazo|hamburgues|crepes|frisby|kfc|pizza/i.test(lower)) {
    return 'Almuerzo / Corrientazo';
  }
  if (/sitp|transmilenio|tullave|uber|didi|cabify|taxi|peaje/i.test(lower)) {
    return 'Transporte';
  }
  if (/oxxo|d1|ara|[eé]xito|tienda|snack|golosina/i.test(lower)) {
    return 'Snacks / Tienda Oxxo';
  }

  return 'Otro';
}

/**
 * Parses raw Colombian bank SMS or push notification text
 *
 * @param {string} text
 * @returns {Object | null}
 */
export function parseColombianSMS(text) {
  if (!text || typeof text !== 'string') {
    return null;
  }

  const trimmed = text.trim();
  if (trimmed.length < 5) return null;

  // Immediate rejection of non-transaction messages or verification codes without currency
  if (!/\$\s*[0-9]/.test(trimmed)) {
    return null;
  }

  // Negative guard: 2FA / OTP codes
  if (/clave din[aá]mica|c[oó]digo (?:de )?(?:seguridad|confirmaci[oó]n|verificaci[oó]n)|autorizar|token|valida (?:por )?\d+/i.test(trimmed)) {
    return null;
  }

  // Negative guard: Credit, loan, and referral advertisements
  if (/cr[eé]dito preaprobado|te presta|gana hasta|bono de|desembolsa|solic[ií]talo/i.test(trimmed)) {
    return null;
  }

  // Negative guard: Inflows, incoming transfers, and deposits (income, not expenses)
  if (/te transfirieron|recibiste|abono por|te enviaron|consignaci[oó]n|un giro/i.test(trimmed)) {
    return null;
  }

  // Negative guard: Declined, failed, or reversed transactions
  if (/rechazada|fallida|fondos insuficientes|devoluci[oó]n/i.test(trimmed)) {
    return null;
  }

  // Negative guard: Foreign currencies (USD/EUR) to prevent unit distortion
  if (/\b(?:USD|EUR|CAD|GBP)\b|US\$/i.test(trimmed)) {
    return null;
  }

  // Negative guard: Balance inquiries (saldo) without actual purchase
  const hasPurchaseVerb = /(?:compra|pago|pagaste|compraste|realizaste una compra|pago exitoso)/i.test(trimmed);
  if (!hasPurchaseVerb && /saldo (?:disponible|actual|es)/i.test(trimmed)) {
    return null;
  }

  // Extract COP amount: prioritize amount preceded by purchase verbs if present
  let amtMatch = trimmed.match(/(?:compra(?: por)?|pagaste|pago(?: exitoso)?(?: de)?(?: por)?|por)\s+\$\s*([0-9.,]+)/i);
  if (!amtMatch) {
    amtMatch = trimmed.match(/\$\s*([0-9.,]+)/);
  }
  if (!amtMatch) return null;

  const rawClean = amtMatch[1].replace(/[^0-9]/g, '');

  // Negative guard: Reject 10-digit mobile phone numbers starting with 3
  if (/^3\d{9}$/.test(rawClean)) {
    return null;
  }

  const amount = normalizeCopAmount(amtMatch[1]);
  if (amount <= 0) return null;

  let paymentMethod = 'Otro';
  let description = '';

  // 1. NEQUI PATTERNS
  if (/nequi/i.test(trimmed)) {
    paymentMethod = 'Nequi';
    const m = trimmed.match(/\$\s*[0-9.,]+\s+(?:en|a)\s+(.+?)(?:\s+con\s+tu|\s+con\s+Nequi|\s+Ref:|\s*\.|\s+el\s+\d{2}\/|\s+Tu\s+nuevo|$)/i);
    if (m && m[1]) {
      description = m[1].trim();
    } else {
      description = 'Transacción Nequi';
    }
  }

  // 2. BANCOLOMBIA PATTERNS
  else if (/bancolombia/i.test(trimmed)) {
    paymentMethod = 'Bancolombia';
    const m = trimmed.match(/\$\s*[0-9.,]+\s+(?:en|a)\s+(.+?)(?:\s+el\s+\d{2}\/|\s+\d{2}\/\d{2}|\s+Tarj|\.|\s+desde|$)/i);
    if (m && m[1]) {
      description = m[1].trim();
    } else {
      description = 'Transacción Bancolombia';
    }
  }

  // 3. DAVIPLATA PATTERNS
  else if (/daviplata/i.test(trimmed)) {
    paymentMethod = 'Daviplata';
    const m = trimmed.match(/\$\s*[0-9.,]+\s+(?:en|a)\s+(.+?)(?:\.|\s+Tu\s+nuevo|$)/i);
    if (m && m[1]) {
      description = m[1].trim();
    } else {
      description = 'Transacción Daviplata';
    }
  }

  // 4. DALE! PATTERNS
  else if (/dale!?/i.test(trimmed)) {
    paymentMethod = 'Dale';
    const m = trimmed.match(/\$\s*[0-9.,]+\s+(?:en|a)\s+(.+?)(?:\.|\s+Tu\s+nuevo|$)/i);
    if (m && m[1]) {
      description = m[1].trim();
    } else {
      description = 'Transacción Dale';
    }
  }

  // 5. GENERIC PATTERN (Requires explicit financial keyword)
  else if (/(?:compra|pago|pagaste|compraste|gasto|transferencia)/i.test(trimmed)) {
    paymentMethod = 'Efectivo';
    const m = trimmed.match(/\$\s*[0-9.,]+\s+(?:en|a)\s+(.+?)(?:\.|$)/i);
    description = m ? m[1].trim() : 'Compra registrada';
  } else {
    return null;
  }

  const categoryHint = inferCategory(description || trimmed);

  return {
    success: true,
    amount,
    paymentMethod,
    category: categoryHint,
    categoryHint,
    description: description || 'Compra rápida',
    planned: false,
    timestamp: new Date().toISOString(),
    rawText: trimmed
  };
}
