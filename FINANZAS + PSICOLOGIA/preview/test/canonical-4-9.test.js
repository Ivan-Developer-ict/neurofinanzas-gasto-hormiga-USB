import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getQuadrant, QUADRANTS } from '../js/engine/circumplex.js';
import {
  isAntExpense,
  calculateH,
  calculateIGE,
  calculateQuadrantShares,
  calculateShares,
  calculateCA,
  calculateFullMetrics
} from '../js/engine/calculator.js';

describe('Tier 1: Section 4.9 Canonical Verification Case (03-modelo-emocional-financiero.md)', () => {
  const CANONICAL_THRESHOLD = 20000;

  // The 4 canonical transactions from Section 4.9
  const expenseA = {
    id: 'A',
    amount: 8000,
    planned: false,
    valence: -2,
    arousal: 5,
    regret: 4
  };

  const expenseB = {
    id: 'B',
    amount: 12000,
    planned: false,
    valence: 1,
    arousal: 2,
    regret: 2
  };

  const expenseC = {
    id: 'C',
    amount: 25000,
    planned: false,
    valence: -1,
    arousal: 4,
    regret: null
  };

  const expenseD = {
    id: 'D',
    amount: 5000,
    planned: true,
    valence: -2,
    arousal: 4,
    regret: null
  };

  const canonicalDataset = [expenseA, expenseB, expenseC, expenseD];

  describe('4.1 Gasto Hormiga Classification (hormiga(e))', () => {
    it('correctly classifies canonical expenses A, B, C, D', () => {
      // Expense A: 8000 <= 20000, unplanned -> ant expense
      assert.equal(isAntExpense(expenseA, CANONICAL_THRESHOLD), true, 'Expense A must be an ant expense');

      // Expense B: 12000 <= 20000, unplanned -> ant expense
      assert.equal(isAntExpense(expenseB, CANONICAL_THRESHOLD), true, 'Expense B must be an ant expense');

      // Expense C: 25000 > 20000 -> exceeds threshold T
      assert.equal(isAntExpense(expenseC, CANONICAL_THRESHOLD), false, 'Expense C exceeds T, not an ant expense');

      // Expense D: 5000 <= 20000 but planned = true -> not an ant expense
      assert.equal(isAntExpense(expenseD, CANONICAL_THRESHOLD), false, 'Expense D is planned, not an ant expense');
    });

    it('enforces exact boundary conditions on threshold T', () => {
      // Exactly at threshold T
      assert.equal(isAntExpense({ amount: 20000, planned: false }, 20000), true, 'Amount equal to T is an ant expense');

      // 1 COP above threshold T
      assert.equal(isAntExpense({ amount: 20001, planned: false }, 20000), false, 'Amount T + 1 is not an ant expense');

      // 1 COP below threshold T
      assert.equal(isAntExpense({ amount: 19999, planned: false }, 20000), true, 'Amount T - 1 is an ant expense');
    });

    it('handles invalid or non-positive amounts defensively', () => {
      assert.equal(isAntExpense({ amount: 0, planned: false }, 20000), false, 'Zero amount is invalid');
      assert.equal(isAntExpense({ amount: -500, planned: false }, 20000), false, 'Negative amount is invalid');
      assert.equal(isAntExpense(null, 20000), false, 'Null expense returns false');
      assert.equal(isAntExpense({}, 20000), false, 'Missing amount returns false');
      assert.equal(isAntExpense({ amount: '5000', planned: false }, 20000), false, 'Non-number amount returns false');
    });
  });

  describe('4.2 Russell Circumplex Quadrant Mapping (cuadrante(e))', () => {
    it('correctly maps canonical expenses A, B, C, D to circumplex quadrants', () => {
      // Expense A: v = -2 (< 0), a = 5 -> a_c = 5 - 3 = +2 (> 0) -> tension
      assert.equal(getQuadrant(expenseA.valence, expenseA.arousal), 'tension', 'Expense A must map to tension');

      // Expense B: v = +1 (> 0), a = 2 -> a_c = 2 - 3 = -1 (< 0) -> calma
      assert.equal(getQuadrant(expenseB.valence, expenseB.arousal), 'calma', 'Expense B must map to calma');

      // Expense C: v = -1 (< 0), a = 4 -> a_c = 4 - 3 = +1 (> 0) -> tension
      assert.equal(getQuadrant(expenseC.valence, expenseC.arousal), 'tension', 'Expense C must map to tension');

      // Expense D: v = -2 (< 0), a = 4 -> a_c = 4 - 3 = +1 (> 0) -> tension
      assert.equal(getQuadrant(expenseD.valence, expenseD.arousal), 'tension', 'Expense D must map to tension');
    });

    it('maps all four oblique quadrants and neutral axis partitions accurately', () => {
      // Neutral when valence is 0
      assert.equal(getQuadrant(0, 5), 'neutral', 'v=0, a=5 must be neutral');
      assert.equal(getQuadrant(0, 1), 'neutral', 'v=0, a=1 must be neutral');
      assert.equal(getQuadrant(0, 3), 'neutral', 'Origin (v=0, a=3) must be neutral');

      // Neutral when centered arousal a_c is 0 (a = 3)
      assert.equal(getQuadrant(-2, 3), 'neutral', 'v=-2, a=3 (a_c=0) must be neutral');
      assert.equal(getQuadrant(-1, 3), 'neutral', 'v=-1, a=3 (a_c=0) must be neutral');
      assert.equal(getQuadrant(1, 3), 'neutral', 'v=1, a=3 (a_c=0) must be neutral');
      assert.equal(getQuadrant(2, 3), 'neutral', 'v=2, a=3 (a_c=0) must be neutral');

      // Entusiasmo: v > 0 and a_c > 0 (a in 4, 5)
      assert.equal(getQuadrant(1, 4), 'entusiasmo', 'v=1, a=4 must be entusiasmo');
      assert.equal(getQuadrant(2, 5), 'entusiasmo', 'v=2, a=5 must be entusiasmo');

      // Calma: v > 0 and a_c < 0 (a in 1, 2)
      assert.equal(getQuadrant(1, 1), 'calma', 'v=1, a=1 must be calma');
      assert.equal(getQuadrant(2, 2), 'calma', 'v=2, a=2 must be calma');

      // Tensión: v < 0 and a_c > 0 (a in 4, 5)
      assert.equal(getQuadrant(-1, 4), 'tension', 'v=-1, a=4 must be tension');
      assert.equal(getQuadrant(-2, 5), 'tension', 'v=-2, a=5 must be tension');

      // Bajón: v < 0 and a_c < 0 (a in 1, 2)
      assert.equal(getQuadrant(-1, 2), 'bajon', 'v=-1, a=2 must be bajon');
      assert.equal(getQuadrant(-2, 1), 'bajon', 'v=-2, a=1 must be bajon');
    });

    it('handles non-numeric or out-of-range inputs gracefully', () => {
      assert.equal(getQuadrant(undefined, 4), 'neutral');
      assert.equal(getQuadrant(null, null), 'neutral');
      assert.equal(getQuadrant(NaN, 2), 'neutral');
    });
  });

  describe('4.3 Total Ant Spending (H)', () => {
    it('yields exactly H = 20000 COP for canonical dataset', () => {
      const H = calculateH(canonicalDataset, CANONICAL_THRESHOLD);
      assert.equal(H, 20000, 'H must equal exactly 20000 COP (amount(A) + amount(B))');
    });

    it('returns 0 for empty or non-ant datasets', () => {
      assert.equal(calculateH([]), 0, 'Empty list must yield H = 0');
      assert.equal(calculateH([expenseC, expenseD]), 0, 'No ant expenses must yield H = 0');
      assert.equal(calculateH(null), 0, 'Null input must yield H = 0');
    });

    it('respects custom threshold T', () => {
      // If T raised to 30000, Expense C (25000, unplanned) is included
      const customH = calculateH(canonicalDataset, 30000);
      assert.equal(customH, 45000, 'H with T=30000 should include C (8000 + 12000 + 25000)');
    });
  });

  describe('4.4 Emotional Spending Index (IGE)', () => {
    it('yields exactly IGE = 0.40 for canonical dataset', () => {
      const IGE = calculateIGE(canonicalDataset, CANONICAL_THRESHOLD);
      assert.equal(IGE, 0.40, 'IGE must equal exactly 0.40 (8000 / 20000)');
    });

    it('handles zero ant spending without division by zero', () => {
      assert.equal(calculateIGE([]), 0, 'IGE on empty array must be 0');
      assert.equal(calculateIGE([expenseC, expenseD]), 0, 'IGE when H = 0 must be 0');
    });

    it('yields 1.0 when all ant expenses have negative valence', () => {
      const onlyNegative = [expenseA];
      assert.equal(calculateIGE(onlyNegative, CANONICAL_THRESHOLD), 1.0);
    });

    it('yields 0.0 when no ant expenses have negative valence', () => {
      const onlyPositive = [expenseB];
      assert.equal(calculateIGE(onlyPositive, CANONICAL_THRESHOLD), 0.0);
    });
  });

  describe('4.5 Affective Quadrant Shares (share(q))', () => {
    it('yields exact shares matching Section 4.9', () => {
      const shares = calculateQuadrantShares(canonicalDataset, CANONICAL_THRESHOLD);

      assert.equal(shares.tension, 0.40, 'share(tension) must be 0.40 (8000 / 20000)');
      assert.equal(shares.calma, 0.60, 'share(calma) must be 0.60 (12000 / 20000)');
      assert.equal(shares.bajon, 0.0, 'share(bajon) must be 0.0');
      assert.equal(shares.entusiasmo, 0.0, 'share(entusiasmo) must be 0.0');
      assert.equal(shares.neutral, 0.0, 'share(neutral) must be 0.0');

      // Also verify calculateShares alias
      const aliasShares = calculateShares(canonicalDataset, CANONICAL_THRESHOLD);
      assert.deepEqual(aliasShares, shares);
    });

    it('verifies that the sum of shares equals 1.0 when H > 0', () => {
      const shares = calculateQuadrantShares(canonicalDataset, CANONICAL_THRESHOLD);
      const sum = Number((shares.tension + shares.calma + shares.bajon + shares.entusiasmo + shares.neutral).toFixed(4));
      assert.equal(sum, 1.0, 'Sum of all quadrant shares must equal 1.0');
    });

    it('returns 0 for all quadrants when H = 0', () => {
      const shares = calculateQuadrantShares([], CANONICAL_THRESHOLD);
      for (const q of QUADRANTS) {
        assert.equal(shares[q], 0, `share(${q}) must be 0 when H=0`);
      }
    });
  });

  describe('4.6 Cost of Regret (CA)', () => {
    it('yields exactly CA = 8000 COP for canonical dataset', () => {
      const CA = calculateCA(canonicalDataset, CANONICAL_THRESHOLD);
      assert.equal(CA, 8000, 'CA must equal 8000 COP (only Expense A has regret >= 4)');
    });

    it('excludes expenses with regret < 4', () => {
      // Expense B has regret = 2 (not >= 4)
      assert.equal(calculateCA([expenseB]), 0, 'Regret 2 must not count towards CA');
    });

    it('includes all expenses with severe regret (regret >= 4)', () => {
      const multiRegret = [
        { id: '1', amount: 5000, regret: 4 },
        { id: '2', amount: 15000, regret: 5 },
        { id: '3', amount: 9000, regret: 3 }
      ];
      assert.equal(calculateCA(multiRegret), 20000, 'CA must sum amounts for regret 4 and 5 (5000 + 15000)');
    });

    it('returns 0 when no expenses have regret >= 4 or list is empty', () => {
      assert.equal(calculateCA([]), 0);
      assert.equal(calculateCA([{ amount: 10000, regret: null }]), 0);
    });
  });

  describe('Full Metrics Integration (calculateFullMetrics)', () => {
    it('computes coherent analytics package for Section 4.9', () => {
      const metrics = calculateFullMetrics(canonicalDataset, CANONICAL_THRESHOLD);

      assert.equal(metrics.threshold, CANONICAL_THRESHOLD);
      assert.equal(metrics.totalExpenses, 4);
      assert.equal(metrics.totalExpenseSum, 50000); // 8000 + 12000 + 25000 + 5000
      assert.equal(metrics.antCount, 2);
      assert.equal(metrics.plannedCount, 1);
      assert.equal(metrics.H, 20000);
      assert.equal(metrics.IGE, 0.40);
      assert.equal(metrics.shares.tension, 0.40);
      assert.equal(metrics.shares.calma, 0.60);
      assert.equal(metrics.CA, 8000);
      assert.ok(metrics.recurrence, 'Recurrence result must be included');
      assert.ok(metrics.guardrail, 'Guardrail result must be included');
    });
  });
});
