/**
 * Realistic Seed Dataset for Colombian University Students (Bogotá)
 * Currency: Colombian Pesos (COP)
 *
 * Models real daily student life:
 * - Campus coffee ("tinto"), empanadas, fotocopias, SITP, lunches, snacks.
 * - Channels: Nequi, Daviplata, Bancolombia QR, Efectivo.
 * - Emotional states across all 4 circumplex quadrants + neutral.
 * - 24-hour deferred check-in ratings (regret & valence_after).
 */

export const CANONICAL_EXPENSES = [
  {
    id: 'canon-a',
    amount: 8000,
    category: 'Cafetería',
    description: 'Café y pan antes de parcial',
    paymentMethod: 'Nequi',
    timestamp: '2026-10-16T10:00:00.000Z',
    planned: false,
    valence: -2,
    arousal: 5,
    emotion: 'estrés',
    trigger: 'estudio/exámenes',
    regret: 4,
    valence_after: 0
  },
  {
    id: 'canon-b',
    amount: 12000,
    category: 'Refrigerio',
    description: 'Snack relajado con amigos',
    paymentMethod: 'Daviplata',
    timestamp: '2026-10-16T12:30:00.000Z',
    planned: false,
    valence: 1,
    arousal: 2,
    emotion: 'tranquilidad',
    trigger: 'social/amigos',
    regret: 2,
    valence_after: 1
  },
  {
    id: 'canon-c',
    amount: 25000,
    category: 'Almuerzo',
    description: 'Almuerzo gourmet fuera del campus',
    paymentMethod: 'Bancolombia',
    timestamp: '2026-10-16T13:45:00.000Z',
    planned: false,
    valence: -1,
    arousal: 4,
    emotion: 'frustración',
    trigger: 'hambre/sed',
    regret: 3,
    valence_after: 0
  },
  {
    id: 'canon-d',
    amount: 5000,
    category: 'Transporte',
    description: 'Recarga tarjeta TuLlave (planeada)',
    paymentMethod: 'Efectivo',
    timestamp: '2026-10-16T08:00:00.000Z',
    planned: true,
    valence: -2,
    arousal: 4,
    emotion: 'ansiedad',
    trigger: 'hábito/rutina',
    regret: 1,
    valence_after: -1
  }
];

export const SEED_EXPENSES = [
  {
    id: 'exp-01',
    amount: 2500,
    category: 'Fotocopias / Impresiones',
    description: 'Copias taller de cálculo diferencial',
    paymentMethod: 'Efectivo',
    timestamp: '2026-10-10T09:15:00.000Z',
    planned: true,
    valence: 0,
    arousal: 3,
    emotion: 'neutral',
    trigger: 'estudio/exámenes',
    regret: 1,
    valence_after: 0
  },
  {
    id: 'exp-02',
    amount: 1800,
    category: 'Cafetería / Tinto',
    description: 'Tinto campesino en quiosco central',
    paymentMethod: 'Efectivo',
    timestamp: '2026-10-11T10:05:00.000Z',
    planned: false,
    valence: -1,
    arousal: 4,
    emotion: 'estrés',
    trigger: 'estudio/exámenes',
    regret: 2,
    valence_after: 1
  },
  {
    id: 'exp-03',
    amount: 4000,
    category: 'Empanadas / Refrigerio',
    description: 'Empanada de carne y jugo',
    paymentMethod: 'Nequi',
    timestamp: '2026-10-11T16:20:00.000Z',
    planned: false,
    valence: 1,
    arousal: 2,
    emotion: 'tranquilidad',
    trigger: 'hambre/sed',
    regret: 1,
    valence_after: 1
  },
  {
    id: 'exp-04',
    amount: 2950,
    category: 'Transporte',
    description: 'Pasaje SITP ruta calle 170',
    paymentMethod: 'Efectivo',
    timestamp: '2026-10-12T07:30:00.000Z',
    planned: true,
    valence: -1,
    arousal: 2,
    emotion: 'desánimo',
    trigger: 'hábito/rutina',
    regret: 1,
    valence_after: 0
  },
  {
    id: 'exp-05',
    amount: 2200,
    category: 'Cafetería / Tinto',
    description: 'Café con leche antes de clase magistral',
    paymentMethod: 'Nequi',
    timestamp: '2026-10-12T10:15:00.000Z',
    planned: false,
    valence: -2,
    arousal: 5,
    emotion: 'ansiedad',
    trigger: 'estudio/exámenes',
    regret: 4,
    valence_after: -1
  },
  {
    id: 'exp-06',
    amount: 14000,
    category: 'Almuerzo / Corrientazo',
    description: 'Corrientazo frente a la portería norte',
    paymentMethod: 'Daviplata',
    timestamp: '2026-10-12T13:00:00.000Z',
    planned: true,
    valence: 1,
    arousal: 2,
    emotion: 'satisfacción',
    trigger: 'hambre/sed',
    regret: 1,
    valence_after: 1
  },
  {
    id: 'exp-07',
    amount: 8500,
    category: 'Snacks / Tienda Oxxo',
    description: 'Papas y bebida energética por trasnocho',
    paymentMethod: 'Nequi',
    timestamp: '2026-10-13T15:45:00.000Z',
    planned: false,
    valence: -2,
    arousal: 4,
    emotion: 'frustración',
    trigger: 'cansancio',
    regret: 5,
    valence_after: -1
  },
  {
    id: 'exp-08',
    amount: 2000,
    category: 'Cafetería / Tinto',
    description: 'Tinto en vaso mediano',
    paymentMethod: 'Efectivo',
    timestamp: '2026-10-13T17:10:00.000Z',
    planned: false,
    valence: -1,
    arousal: 4,
    emotion: 'estrés',
    trigger: 'hábito/rutina',
    regret: 2,
    valence_after: 0
  },
  {
    id: 'exp-09',
    amount: 12000,
    category: 'Ocio / Salida',
    description: 'Polas con compañeros tras sustentar proyecto',
    paymentMethod: 'Nequi',
    timestamp: '2026-10-14T18:30:00.000Z',
    planned: false,
    valence: 2,
    arousal: 4,
    emotion: 'euforia',
    trigger: 'social/amigos',
    regret: 2,
    valence_after: 2
  },
  {
    id: 'exp-10',
    amount: 3500,
    category: 'Empanadas / Refrigerio',
    description: 'Pastel de pollo en descanso de biblioteca',
    paymentMethod: 'Daviplata',
    timestamp: '2026-10-15T11:20:00.000Z',
    planned: false,
    valence: -1,
    arousal: 1,
    emotion: 'aburrimiento',
    trigger: 'aburrimiento',
    regret: 4,
    valence_after: 0
  },
  {
    id: 'exp-11',
    amount: 7200,
    category: 'Materiales de estudio',
    description: 'Marcadores borrables y pliego cartulina',
    paymentMethod: 'Bancolombia',
    timestamp: '2026-10-15T14:10:00.000Z',
    planned: true,
    valence: 0,
    arousal: 3,
    emotion: 'neutral',
    trigger: 'estudio/exámenes',
    regret: 1,
    valence_after: 0
  },
  {
    id: 'exp-12',
    amount: 4500,
    category: 'Snacks / Tienda Oxxo',
    description: 'Chocolatina y chicles para concentrarse',
    paymentMethod: 'Nequi',
    timestamp: '2026-10-15T16:40:00.000Z',
    planned: false,
    valence: 1,
    arousal: 4,
    emotion: 'alegría',
    trigger: 'recompensa/premio',
    regret: 2,
    valence_after: 1
  },
  {
    id: 'exp-13',
    amount: 18000,
    category: 'Almuerzo / Corrientazo',
    description: 'Almuerzo especial con postre',
    paymentMethod: 'Bancolombia',
    timestamp: '2026-10-16T13:15:00.000Z',
    planned: false,
    valence: 1,
    arousal: 2,
    emotion: 'calma',
    trigger: 'recompensa/premio',
    regret: 2,
    valence_after: 1
  },
  {
    id: 'exp-14',
    amount: 5500,
    category: 'Empanadas / Refrigerio',
    description: 'Dedo de queso y gaseosa en cafetería',
    paymentMethod: 'Daviplata',
    timestamp: '2026-10-16T16:00:00.000Z',
    planned: false,
    valence: -1,
    arousal: 4,
    emotion: 'ansiedad',
    trigger: 'hambre/sed',
    regret: 4,
    valence_after: 0
  },
  {
    id: 'exp-15',
    amount: 32000,
    category: 'Materiales de estudio',
    description: 'Libro guía de psicología experimental (compra grande)',
    paymentMethod: 'Bancolombia',
    timestamp: '2026-10-16T17:00:00.000Z',
    planned: true,
    valence: 2,
    arousal: 4,
    emotion: 'orgullo',
    trigger: 'estudio/exámenes',
    regret: 1,
    valence_after: 2
  },
  {
    id: 'exp-16',
    amount: 3000,
    category: 'Cafetería / Tinto',
    description: 'Capuchino de máquina en facultad',
    paymentMethod: 'Nequi',
    timestamp: '2026-10-16T18:20:00.000Z',
    planned: false,
    valence: -2,
    arousal: 4,
    emotion: 'estrés',
    trigger: 'cansancio',
    regret: 4,
    valence_after: -1
  }
];

export const SEED_ACCOUNTS = [
  {
    id: 'acc-nequi',
    name: 'Nequi · Mesada Familiar',
    channel: 'Nequi',
    incomeSource: 'Mesada Familiar',
    monthlyIncome: 350000,
    antLimit: 35000,
    purpose: 'Gastos diarios, copias y cafetería'
  },
  {
    id: 'acc-bancolombia',
    name: 'Bancolombia · Monitoría Académica',
    channel: 'Bancolombia',
    incomeSource: 'Trabajo / Monitoría',
    monthlyIncome: 280000,
    antLimit: 25000,
    purpose: 'Materiales de estudio, libros y ahorro'
  },
  {
    id: 'acc-daviplata',
    name: 'Daviplata · Apoyo Alimentación',
    channel: 'Daviplata',
    incomeSource: 'Beca / Subsidio',
    monthlyIncome: 180000,
    antLimit: 15000,
    purpose: 'Almuerzos y refrigerios del campus'
  },
  {
    id: 'acc-efectivo',
    name: 'Efectivo · Bolsillo Transporte',
    channel: 'Efectivo',
    incomeSource: 'Mesada Familiar',
    monthlyIncome: 90000,
    antLimit: 10000,
    purpose: 'Pasajes SITP/TransMilenio e imprevistos'
  }
];

export function getSeedData() {
  return JSON.parse(JSON.stringify(SEED_EXPENSES));
}

export function getSeedAccounts() {
  return JSON.parse(JSON.stringify(SEED_ACCOUNTS));
}
