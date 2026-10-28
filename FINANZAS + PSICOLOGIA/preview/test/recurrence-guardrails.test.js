import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  detect7DayRecurrence,
  calculate7DayRecurrence,
  lowDataGuardrail,
  checkLowDataGuardrail,
  calculateMoodRepairDelta
} from '../js/engine/calculator.js';

describe('Tier 2: Recurrence Detection, Low-Data Guardrail & Mood Repair Delta', () => {
  describe('4.7 7-Day Rolling Recurrence Detection (detect7DayRecurrence)', () => {
    const baseDate = new Date('2026-10-10T12:00:00Z').getTime();
    const dayMs = 24 * 60 * 60 * 1000;

    it('flags >= 3 unplanned ant expenses in same category within 7 days as recurring', () => {
      const expenses = [
        {
          id: 'ant-1',
          amount: 5000,
          category: 'Cafetería',
          planned: false,
          timestamp: new Date(baseDate).toISOString() // Day 0
        },
        {
          id: 'ant-2',
          amount: 6000,
          category: 'Cafetería',
          planned: false,
          timestamp: new Date(baseDate + 2 * dayMs).toISOString() // Day 2
        },
        {
          id: 'ant-3',
          amount: 4500,
          category: 'Cafetería',
          planned: false,
          timestamp: new Date(baseDate + 5 * dayMs).toISOString() // Day 5
        }
      ];

      const result = detect7DayRecurrence(expenses, 20000);

      assert.equal(result.recurrentCount, 3, 'All 3 expenses should be flagged as recurring');
      assert.ok(result.isRecurrent('ant-1'), 'ant-1 must be recurring');
      assert.ok(result.isRecurrent('ant-2'), 'ant-2 must be recurring');
      assert.ok(result.isRecurrent('ant-3'), 'ant-3 must be recurring');
      assert.ok(result.recurrentCategories.some(c => c.toLowerCase() === 'cafetería'), 'Category must be in recurrentCategories');

      // Check calculate7DayRecurrence alias
      const aliasResult = calculate7DayRecurrence(expenses, 20000);
      assert.equal(aliasResult.recurrentCount, 3);
    });

    it('does NOT flag expenses spaced over 8+ days apart', () => {
      const expenses = [
        {
          id: 'e1',
          amount: 5000,
          category: 'Cafetería',
          planned: false,
          timestamp: new Date(baseDate).toISOString() // Day 0
        },
        {
          id: 'e2',
          amount: 5000,
          category: 'Cafetería',
          planned: false,
          timestamp: new Date(baseDate + 9 * dayMs).toISOString() // Day 9 (9 days > 7 days)
        },
        {
          id: 'e3',
          amount: 5000,
          category: 'Cafetería',
          planned: false,
          timestamp: new Date(baseDate + 20 * dayMs).toISOString() // Day 20
        }
      ];

      const result = detect7DayRecurrence(expenses, 20000);

      assert.equal(result.recurrentCount, 0, 'No cluster of >= 3 exists in any 7-day window');
      assert.equal(result.recurrentIds.length, 0);
      assert.equal(result.isRecurrent('e1'), false);
    });

    it('does NOT flag expenses spanning 10 or 12 days even if middle expense is within 5-6 days of both', () => {
      // 10-day span (Day 0, Day 5, Day 10)
      const expenses10 = [
        { id: '1', amount: 5000, category: 'Cafetería', planned: false, timestamp: new Date(baseDate).toISOString() },
        { id: '2', amount: 5000, category: 'Cafetería', planned: false, timestamp: new Date(baseDate + 5 * dayMs).toISOString() },
        { id: '3', amount: 5000, category: 'Cafetería', planned: false, timestamp: new Date(baseDate + 10 * dayMs).toISOString() }
      ];
      const res10 = detect7DayRecurrence(expenses10, 20000);
      assert.equal(res10.recurrentCount, 0, 'Span of 10 days cannot fit in any 7-day sliding window');

      // 12-day span (Day 0, Day 6, Day 12)
      const expenses12 = [
        { id: 'leak-1', amount: 5000, category: 'Cafetería', planned: false, timestamp: new Date(baseDate).toISOString() },
        { id: 'leak-2', amount: 5000, category: 'Cafetería', planned: false, timestamp: new Date(baseDate + 6 * dayMs).toISOString() },
        { id: 'leak-3', amount: 5000, category: 'Cafetería', planned: false, timestamp: new Date(baseDate + 12 * dayMs).toISOString() }
      ];
      const res12 = detect7DayRecurrence(expenses12, 20000);
      assert.equal(res12.recurrentCount, 0, 'Span of 12 days cannot fit in any 7-day sliding window');
    });

    it('handles simultaneous identical expenses without ID without ID collision', () => {
      const expenses = [
        { amount: 5000, category: 'Cafetería', planned: false, timestamp: new Date(baseDate).toISOString() },
        { amount: 5000, category: 'Cafetería', planned: false, timestamp: new Date(baseDate).toISOString() },
        { amount: 5000, category: 'Cafetería', planned: false, timestamp: new Date(baseDate).toISOString() }
      ];
      const res = detect7DayRecurrence(expenses, 20000);
      assert.equal(res.recurrentCount, 3, 'Must report 3 distinct simultaneous expenses');
    });

    it('does NOT count planned expenses towards the 3 ant-expense threshold', () => {
      const expenses = [
        {
          id: 'e1',
          amount: 5000,
          category: 'Snacks',
          planned: false,
          timestamp: new Date(baseDate).toISOString()
        },
        {
          id: 'e2',
          amount: 4000,
          category: 'Snacks',
          planned: true, // PLANNED! Not an ant expense
          timestamp: new Date(baseDate + 1 * dayMs).toISOString()
        },
        {
          id: 'e3',
          amount: 6000,
          category: 'Snacks',
          planned: false,
          timestamp: new Date(baseDate + 2 * dayMs).toISOString()
        }
      ];

      const result = detect7DayRecurrence(expenses, 20000);
      assert.equal(result.recurrentCount, 0, 'Only 2 ant expenses present; planned expense cannot trigger recurrence');
    });

    it('does NOT count expenses exceeding threshold T towards recurrence', () => {
      const expenses = [
        {
          id: 'e1',
          amount: 8000,
          category: 'Almuerzo',
          planned: false,
          timestamp: new Date(baseDate).toISOString()
        },
        {
          id: 'e2',
          amount: 25000, // Exceeds T=20000
          category: 'Almuerzo',
          planned: false,
          timestamp: new Date(baseDate + 1 * dayMs).toISOString()
        },
        {
          id: 'e3',
          amount: 10000,
          category: 'Almuerzo',
          planned: false,
          timestamp: new Date(baseDate + 3 * dayMs).toISOString()
        }
      ];

      const result = detect7DayRecurrence(expenses, 20000);
      assert.equal(result.recurrentCount, 0, 'Expense exceeding threshold T must not count towards ant recurrence');
    });

    it('does NOT trigger recurrence if 3 ant expenses are in DIFFERENT categories', () => {
      const expenses = [
        {
          id: 'e1',
          amount: 4000,
          category: 'Cafetería',
          planned: false,
          timestamp: new Date(baseDate).toISOString()
        },
        {
          id: 'e2',
          amount: 3500,
          category: 'Transporte',
          planned: false,
          timestamp: new Date(baseDate + 1 * dayMs).toISOString()
        },
        {
          id: 'e3',
          amount: 5000,
          category: 'Papelería',
          planned: false,
          timestamp: new Date(baseDate + 2 * dayMs).toISOString()
        }
      ];

      const result = detect7DayRecurrence(expenses, 20000);
      assert.equal(result.recurrentCount, 0, 'Different categories must not trigger recurrence');
    });

    it('handles exact 7-day boundary condition (7 days inclusive vs 7 days + 1 minute)', () => {
      // Exactly 7 days: two events at Day 0, third event at Day 7 (exactly 7 days apart from both)
      const exact7DaysExpenses = [
        { id: 'b1', amount: 5000, category: 'Tinto', planned: false, timestamp: new Date(baseDate).toISOString() },
        { id: 'b2', amount: 5000, category: 'Tinto', planned: false, timestamp: new Date(baseDate).toISOString() },
        { id: 'b3', amount: 5000, category: 'Tinto', planned: false, timestamp: new Date(baseDate + 7 * dayMs).toISOString() }
      ];
      const resExact = detect7DayRecurrence(exact7DaysExpenses, 20000);
      assert.equal(resExact.recurrentCount, 3, 'Exactly 7 days interval should be included');

      // More than 7 days: two events at Day 0, third event at Day 7 + 1 minute (distance > 7 days to both earlier events)
      const over7DaysExpenses = [
        { id: 'o1', amount: 5000, category: 'Tinto', planned: false, timestamp: new Date(baseDate).toISOString() },
        { id: 'o2', amount: 5000, category: 'Tinto', planned: false, timestamp: new Date(baseDate).toISOString() },
        { id: 'o3', amount: 5000, category: 'Tinto', planned: false, timestamp: new Date(baseDate + 7 * dayMs + 60000).toISOString() }
      ];
      const resOver = detect7DayRecurrence(over7DaysExpenses, 20000);
      assert.equal(resOver.recurrentCount, 0, 'Span greater than 7 days must not form a 3-item window');
    });

    it('handles empty or malformed expense arrays safely', () => {
      const resEmpty = detect7DayRecurrence([], 20000);
      assert.equal(resEmpty.recurrentCount, 0);
      assert.deepEqual(resEmpty.recurrentIds, []);

      const resNull = detect7DayRecurrence(null, 20000);
      assert.equal(resNull.recurrentCount, 0);
    });
  });

  describe('5. Low-Data Guardrail (<10 Check-in Expenses)', () => {
    it('activates low-data warning when check-ins are strictly fewer than 10', () => {
      // 9 expenses with complete check-in
      const nineExpenses = Array.from({ length: 9 }, (_, i) => ({
        id: `chk-${i}`,
        amount: 5000,
        planned: false,
        valence: -1,
        arousal: 4
      }));

      const guardrail = lowDataGuardrail(nineExpenses, 10);

      assert.equal(guardrail.isLowData, true, 'isLowData must be true when count < 10');
      assert.equal(guardrail.count, 9);
      assert.equal(guardrail.minCount, 10);
      assert.ok(guardrail.message, 'Message must be present');
      assert.match(guardrail.message.toLowerCase(), /pocos datos/, 'Message must cite few data ("pocos datos")');

      // Verify checkLowDataGuardrail alias
      const aliasGuardrail = checkLowDataGuardrail(nineExpenses, 10);
      assert.equal(aliasGuardrail.isLowData, true);
    });

    it('clears low-data warning when check-ins reach exactly 10', () => {
      // 10 expenses with complete check-in
      const tenExpenses = Array.from({ length: 10 }, (_, i) => ({
        id: `chk-${i}`,
        amount: 5000,
        planned: false,
        valence: 1,
        arousal: 2
      }));

      const guardrail = lowDataGuardrail(tenExpenses, 10);

      assert.equal(guardrail.isLowData, false, 'isLowData must be false when count >= 10');
      assert.equal(guardrail.count, 10);
      assert.equal(guardrail.message, null, 'Message should be null when threshold met');
    });

    it('does NOT count expenses that lack valence or arousal check-in', () => {
      // 8 expenses WITH check-in + 6 expenses WITHOUT check-in (total 14 expenses)
      const mixedExpenses = [
        ...Array.from({ length: 8 }, (_, i) => ({
          id: `checked-${i}`,
          amount: 4000,
          planned: false,
          valence: -1,
          arousal: 4
        })),
        ...Array.from({ length: 6 }, (_, i) => ({
          id: `unchecked-${i}`,
          amount: 7000,
          planned: false,
          valence: null, // No check-in
          arousal: undefined
        }))
      ];

      const guardrail = lowDataGuardrail(mixedExpenses, 10);

      assert.equal(guardrail.count, 8, 'Only the 8 checked-in expenses must be counted');
      assert.equal(guardrail.isLowData, true, 'Must still trigger low-data warning (8 < 10)');
    });

    it('handles empty dataset', () => {
      const guardrail = lowDataGuardrail([], 10);
      assert.equal(guardrail.isLowData, true);
      assert.equal(guardrail.count, 0);
      assert.match(guardrail.message.toLowerCase(), /pocos datos/);
    });
  });

  describe('4.8 Mood Repair Delta (calculateMoodRepairDelta)', () => {
    it('computes positive average delta when mood improves after purchase', () => {
      const expenses = [
        // Delta 1 = 1 - (-2) = +3
        { id: '1', valence: -2, valence_after: 1 },
        // Delta 2 = 0 - (-1) = +1
        { id: '2', valence: -1, valence_after: 0 }
      ];

      const result = calculateMoodRepairDelta(expenses);

      // Average Delta = (3 + 1) / 2 = 2.0
      assert.equal(result.count, 2);
      assert.equal(result.averageDelta, 2.0);
      assert.equal(result.hypothesisCompatible, true, 'Positive average delta is compatible with mood repair hypothesis');
    });

    it('computes negative average delta when mood worsens', () => {
      const expenses = [
        // Delta = -2 - (-1) = -1
        { id: '1', valence: -1, valence_after: -2 }
      ];

      const result = calculateMoodRepairDelta(expenses);

      assert.equal(result.count, 1);
      assert.equal(result.averageDelta, -1.0);
      assert.equal(result.hypothesisCompatible, false);
    });

    it('excludes expenses that started with non-negative valence (valence >= 0)', () => {
      const expenses = [
        // Eligible: initial negative valence (v = -1) -> Delta = 1 - (-1) = 2
        { id: '1', valence: -1, valence_after: 1 },
        // INELIGIBLE: started positive (v = 2)
        { id: '2', valence: 2, valence_after: 2 },
        // INELIGIBLE: started neutral (v = 0)
        { id: '3', valence: 0, valence_after: 1 }
      ];

      const result = calculateMoodRepairDelta(expenses);

      assert.equal(result.count, 1, 'Only expense with initial negative valence must be counted');
      assert.equal(result.averageDelta, 2.0);
    });

    it('excludes expenses without deferred 24h evaluation (valence_after is null/undefined)', () => {
      const expenses = [
        { id: '1', valence: -2, valence_after: 0 }, // Delta = 2
        { id: '2', valence: -2, valence_after: null } // Ignored
      ];

      const result = calculateMoodRepairDelta(expenses);
      assert.equal(result.count, 1);
      assert.equal(result.averageDelta, 2.0);
    });

    it('handles empty or ineligible dataset gracefully', () => {
      const emptyResult = calculateMoodRepairDelta([]);
      assert.equal(emptyResult.averageDelta, null);
      assert.equal(emptyResult.count, 0);
      assert.equal(emptyResult.hypothesisCompatible, false);
    });
  });
});
