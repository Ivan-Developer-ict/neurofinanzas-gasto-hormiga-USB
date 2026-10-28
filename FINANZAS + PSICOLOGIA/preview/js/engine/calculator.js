import { getQuadrant } from './circumplex.js';

/**
 * Deterministic Financial & Behavioral Psychology Calculation Engine
 * Implements Section 4 of 03-modelo-emocional-financiero.md
 */

const DEFAULT_THRESHOLD = 20000; // COP 20.000
const MS_IN_7_DAYS = 7 * 24 * 60 * 60 * 1000;

/**
 * 4.1 Gasto Hormiga Predicate
 * hormiga(e) = (amount <= T) && (!planned)
 *
 * @param {Object} expense
 * @param {number} [threshold=20000]
 * @returns {boolean}
 */
export function isAntExpense(expense, threshold = DEFAULT_THRESHOLD) {
  if (!expense || typeof expense.amount !== 'number' || isNaN(expense.amount)) {
    return false;
  }
  if (expense.amount <= 0) {
    return false;
  }
  const isPlanned = Boolean(expense.planned);
  return expense.amount <= threshold && !isPlanned;
}

/**
 * 4.3 Total Ant Spending (H)
 * H = Sum(amount(e)) for e where hormiga(e)
 *
 * @param {Array<Object>} expenses
 * @param {number} [threshold=20000]
 * @returns {number}
 */
export function calculateH(expenses = [], threshold = DEFAULT_THRESHOLD) {
  if (!Array.isArray(expenses)) return 0;
  return expenses
    .filter(e => isAntExpense(e, threshold))
    .reduce((sum, e) => sum + e.amount, 0);
}

/**
 * 4.4 Emotional Spending Index (IGE)
 * Proportion of ant spending executed under negative valence (v <= -1).
 * If H === 0, IGE = 0.
 *
 * @param {Array<Object>} expenses
 * @param {number} [threshold=20000]
 * @returns {number} Float in [0.0, 1.0]
 */
export function calculateIGE(expenses = [], threshold = DEFAULT_THRESHOLD) {
  if (!Array.isArray(expenses)) return 0;
  const H = calculateH(expenses, threshold);
  if (H === 0) return 0;

  const negativeAntSum = expenses
    .filter(e => Boolean(e) && isAntExpense(e, threshold) && typeof e.valence === 'number' && e.valence <= -1)
    .reduce((sum, e) => sum + e.amount, 0);

  return Number((negativeAntSum / H).toFixed(4));
}

/**
 * 4.5 Affective Quadrant Shares: share(q)
 * share(q) = Sum(amount(e) | hormiga(e) && cuadrante(e) == q) / H
 *
 * @param {Array<Object>} expenses
 * @param {number} [threshold=20000]
 * @returns {{ tension: number, bajon: number, entusiasmo: number, calma: number, neutral: number }}
 */
export function calculateQuadrantShares(expenses = [], threshold = DEFAULT_THRESHOLD) {
  const result = {
    tension: 0,
    bajon: 0,
    entusiasmo: 0,
    calma: 0,
    neutral: 0
  };

  if (!Array.isArray(expenses)) return result;

  const H = calculateH(expenses, threshold);
  if (H === 0) return result;

  const quadrants = ['tension', 'bajon', 'entusiasmo', 'calma', 'neutral'];
  for (const q of quadrants) {
    const qSum = expenses
      .filter(e => Boolean(e) && isAntExpense(e, threshold) && getQuadrant(e.valence, e.arousal) === q)
      .reduce((sum, e) => sum + e.amount, 0);
    result[q] = Number((qSum / H).toFixed(4));
  }

  return result;
}

// Alias for flexibility
export const calculateShares = calculateQuadrantShares;

/**
 * 4.6 Cost of Regret (CA)
 * CA = Sum(amount(e) | regret(e) >= 4)
 *
 * @param {Array<Object>} expenses
 * @param {number} [threshold] - Unused in strict definition, preserved for signature consistency
 * @returns {number} Sum in COP
 */
export function calculateCA(expenses = [], threshold = DEFAULT_THRESHOLD) {
  if (!Array.isArray(expenses)) return 0;
  return expenses
    .filter(e => Boolean(e) && typeof e.amount === 'number' && !isNaN(e.amount) && e.amount > 0 && typeof e.regret === 'number' && e.regret >= 4)
    .reduce((sum, e) => sum + e.amount, 0);
}

/**
 * 4.7 7-Day Rolling Window Category Recurrence
 * A transaction e is recurrent if >= 3 ant expenses in the same category occur
 * within a 7-day sliding window (t_other >= t_current && t_other <= t_current + 7 days).
 *
 * @param {Array<Object>} expenses
 * @param {number} [threshold=20000]
 * @returns {{ recurrentCount: number, recurrentIds: string[], recurrentCategories: string[], isRecurrent: (id: string) => boolean }}
 */
export function detect7DayRecurrence(expenses = [], threshold = DEFAULT_THRESHOLD) {
  if (!Array.isArray(expenses)) {
    return {
      recurrentCount: 0,
      recurrentIds: [],
      recurrentCategories: [],
      isRecurrent: () => false
    };
  }

  const antExpenses = expenses
    .filter(e => isAntExpense(e, threshold))
    .map((e, idx) => ({
      ...e,
      id: e.id || `${e.timestamp}-${e.amount}-${idx}`,
      timeMs: e.timestamp ? new Date(e.timestamp).getTime() : 0,
      normCat: (e.category || 'otro').trim().toLowerCase()
    }))
    .filter(e => !isNaN(e.timeMs) && e.timeMs > 0);

  const recurrentIdSet = new Set();
  const recurrentCategorySet = new Set();

  // Group by normalized category
  const byCategory = new Map();
  for (const exp of antExpenses) {
    if (!byCategory.has(exp.normCat)) {
      byCategory.set(exp.normCat, []);
    }
    byCategory.get(exp.normCat).push(exp);
  }

  for (const [normCat, catExpenses] of byCategory.entries()) {
    catExpenses.sort((a, b) => a.timeMs - b.timeMs);

    // Evaluate sliding window across sorted items starting at each item
    for (let i = 0; i < catExpenses.length; i++) {
      const current = catExpenses[i];
      const windowMatches = catExpenses.filter(other => 
        other.timeMs >= current.timeMs &&
        other.timeMs <= current.timeMs + MS_IN_7_DAYS
      );

      if (windowMatches.length >= 3) {
        windowMatches.forEach(item => {
          recurrentIdSet.add(item.id);
          recurrentCategorySet.add(item.category || item.normCat);
        });
      }
    }
  }

  const recurrentIds = Array.from(recurrentIdSet);
  const recurrentCategories = Array.from(recurrentCategorySet);

  return {
    recurrentCount: recurrentIds.length,
    recurrentIds,
    recurrentCategories,
    isRecurrent: (id) => recurrentIdSet.has(id)
  };
}

export const calculate7DayRecurrence = detect7DayRecurrence;

/**
 * 4.8 Mood Repair Delta (Delta = valence_after - valence)
 * Evaluated for expenses with initial valence < 0 and valid valence_after
 *
 * @param {Array<Object>} expenses
 * @returns {{ averageDelta: number | null, count: number, hypothesisCompatible: boolean }}
 */
export function calculateMoodRepairDelta(expenses = []) {
  if (!Array.isArray(expenses)) {
    return { averageDelta: null, count: 0, hypothesisCompatible: false };
  }

  const eligible = expenses.filter(e => 
    Boolean(e) &&
    typeof e.valence === 'number' &&
    !isNaN(e.valence) &&
    e.valence < 0 &&
    typeof e.valence_after === 'number' &&
    !isNaN(e.valence_after)
  );

  if (eligible.length === 0) {
    return { averageDelta: null, count: 0, hypothesisCompatible: false };
  }

  const sumDelta = eligible.reduce((sum, e) => sum + (e.valence_after - e.valence), 0);
  const averageDelta = Number((sumDelta / eligible.length).toFixed(2));

  return {
    averageDelta,
    count: eligible.length,
    hypothesisCompatible: averageDelta > 0
  };
}

/**
 * 5. Low-Data Guardrail
 * If fewer than 10 expenses have check-ins (valence and arousal recorded),
 * displays non-diagnostic educational warning.
 *
 * @param {Array<Object>} expenses
 * @param {number} [minCount=10]
 * @returns {{ isLowData: boolean, count: number, minCount: number, message: string | null }}
 */
export function lowDataGuardrail(expenses = [], minCount = 10) {
  if (!Array.isArray(expenses)) {
    return {
      isLowData: true,
      count: 0,
      minCount,
      message: `Aún hay pocos datos (0/${minCount} registros con check-in). Registra tus gastos cotidianos para desbloquear patrones confiables.`
    };
  }

  const count = expenses.filter(e => 
    Boolean(e) &&
    typeof e.valence === 'number' && 
    typeof e.arousal === 'number' &&
    !isNaN(e.valence) && 
    !isNaN(e.arousal)
  ).length;

  const isLowData = count < minCount;
  return {
    isLowData,
    count,
    minCount,
    message: isLowData
      ? `Aún hay pocos datos (${count}/${minCount} registros con check-in en este periodo). Continúa registrando tus gastos cotidianos para desbloquear el análisis confiable.`
      : null
  };
}

export const checkLowDataGuardrail = lowDataGuardrail;

/**
 * 6. Multi-Account & Income Source Budget Breakdown
 * Operationalizes Factor 5 (Mental Accounting - Thaler, 1985) and Factor 9 (Scarcity - Mullainathan & Shafir, 2013)
 * by organizing multiple income streams into explicit accounts with dedicated ant-expense caps.
 *
 * @param {Array<Object>} expenses
 * @param {Array<Object>} accounts
 * @param {number} [threshold=20000]
 * @returns {Object} Full multi-account and income-source budget breakdown
 */
export function calculateBudgetBreakdown(expenses = [], accounts = [], threshold = DEFAULT_THRESHOLD) {
  const validExpenses = Array.isArray(expenses)
    ? expenses.filter(e => Boolean(e) && typeof e.amount === 'number' && !isNaN(e.amount) && e.amount > 0)
    : [];
  const validAccounts = Array.isArray(accounts)
    ? accounts.filter(a => Boolean(a) && typeof a === 'object')
    : [];

  const accountStatsMap = new Map();
  for (const acc of validAccounts) {
    const id = String(acc.id || acc.name || Math.random());
    accountStatsMap.set(id, {
      id,
      name: acc.name || 'Cuenta',
      channel: acc.channel || 'Otro',
      incomeSource: acc.incomeSource || 'Otro',
      purpose: acc.purpose || '',
      monthlyIncome: Math.max(0, Number(acc.monthlyIncome) || 0),
      antLimit: Math.max(0, Number(acc.antLimit) || 0),
      spentTotal: 0,
      spentPlanned: 0,
      spentAnt: 0,
      spentOtherUnplanned: 0,
      txCount: 0
    });
  }

  let unassignedSpent = 0;

  for (const exp of validExpenses) {
    let matchedStat = null;

    // 1. Match by explicit accountId
    if (exp.accountId && accountStatsMap.has(String(exp.accountId))) {
      matchedStat = accountStatsMap.get(String(exp.accountId));
    } else {
      // 2. Fallback match by paymentMethod / channel
      const expMethod = String(exp.paymentMethod || exp.channel || '').trim().toLowerCase();
      if (expMethod) {
        for (const stat of accountStatsMap.values()) {
          if (String(stat.channel || '').trim().toLowerCase() === expMethod) {
            matchedStat = stat;
            break;
          }
        }
      }
    }

    if (matchedStat) {
      matchedStat.spentTotal += exp.amount;
      matchedStat.txCount += 1;
      if (exp.planned) {
        matchedStat.spentPlanned += exp.amount;
      } else if (isAntExpense(exp, threshold)) {
        matchedStat.spentAnt += exp.amount;
      } else {
        matchedStat.spentOtherUnplanned += exp.amount;
      }
    } else {
      unassignedSpent += exp.amount;
    }
  }

  const accountBreakdowns = Array.from(accountStatsMap.values()).map(stat => {
    const remainingBalance = stat.monthlyIncome - stat.spentTotal;
    const utilizationRatio = stat.monthlyIncome > 0
      ? Number((stat.spentTotal / stat.monthlyIncome).toFixed(4))
      : 0;
    const antLimitRatio = stat.antLimit > 0
      ? Number((stat.spentAnt / stat.antLimit).toFixed(4))
      : 0;

    let status = 'saludable';
    if ((stat.monthlyIncome > 0 && stat.spentTotal > stat.monthlyIncome) || (stat.antLimit > 0 && stat.spentAnt > stat.antLimit)) {
      status = 'excedido';
    } else if (utilizationRatio >= 0.8 || antLimitRatio >= 0.8) {
      status = 'alerta';
    }

    return {
      ...stat,
      remainingBalance,
      utilizationRatio,
      antLimitRatio,
      status
    };
  });

  // Group by incomeSource
  const sourceMap = new Map();
  for (const acc of accountBreakdowns) {
    const src = acc.incomeSource || 'Otro';
    if (!sourceMap.has(src)) {
      sourceMap.set(src, {
        source: src,
        totalIncome: 0,
        spentTotal: 0,
        spentAnt: 0,
        remainingBalance: 0,
        accountCount: 0
      });
    }
    const entry = sourceMap.get(src);
    entry.totalIncome += acc.monthlyIncome;
    entry.spentTotal += acc.spentTotal;
    entry.spentAnt += acc.spentAnt;
    entry.remainingBalance += acc.remainingBalance;
    entry.accountCount += 1;
  }

  const totalIncome = accountBreakdowns.reduce((s, a) => s + a.monthlyIncome, 0);
  const totalAntLimit = accountBreakdowns.reduce((s, a) => s + a.antLimit, 0);
  const totalSpent = validExpenses.reduce((s, e) => s + e.amount, 0);
  const totalAntSpent = calculateH(validExpenses, threshold);
  const totalRemaining = totalIncome - totalSpent;

  return {
    accounts: accountBreakdowns,
    byIncomeSource: Array.from(sourceMap.values()),
    totalIncome,
    totalAntLimit,
    totalSpent,
    totalAntSpent,
    totalRemaining,
    unassignedSpent,
    globalUtilizationRatio: totalIncome > 0 ? Number((totalSpent / totalIncome).toFixed(4)) : 0,
    globalAntLimitRatio: totalAntLimit > 0 ? Number((totalAntSpent / totalAntLimit).toFixed(4)) : 0
  };
}

/**
 * Calculates all metrics simultaneously for display in mobile and expo views
 *
 * @param {Array<Object>} expenses
 * @param {number} [threshold=20000]
 * @param {Array<Object>} [accounts=[]]
 * @returns {Object} Full analytics package
 */
export function calculateFullMetrics(expenses = [], threshold = DEFAULT_THRESHOLD, accounts = []) {
  if (!Array.isArray(expenses)) expenses = [];
  const validExpenses = expenses.filter(e => Boolean(e));

  const H = calculateH(validExpenses, threshold);
  const IGE = calculateIGE(validExpenses, threshold);
  const shares = calculateQuadrantShares(validExpenses, threshold);
  const CA = calculateCA(validExpenses, threshold);
  const recurrence = detect7DayRecurrence(validExpenses, threshold);
  const moodRepair = calculateMoodRepairDelta(validExpenses);
  const guardrail = lowDataGuardrail(validExpenses, 10);
  const budget = calculateBudgetBreakdown(validExpenses, accounts, threshold);

  const totalExpenseSum = validExpenses.reduce((sum, e) => sum + (typeof e.amount === 'number' && !isNaN(e.amount) ? e.amount : 0), 0);
  const antCount = validExpenses.filter(e => isAntExpense(e, threshold)).length;
  const plannedCount = validExpenses.filter(e => Boolean(e.planned)).length;

  return {
    threshold,
    totalExpenses: validExpenses.length,
    totalExpenseSum,
    antCount,
    plannedCount,
    H,
    IGE,
    shares,
    CA,
    recurrence,
    moodRepair,
    guardrail,
    budget
  };
}
