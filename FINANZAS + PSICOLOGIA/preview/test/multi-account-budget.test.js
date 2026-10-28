import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { calculateBudgetBreakdown, calculateFullMetrics } from '../js/engine/calculator.js';
import { store } from '../js/data/store.js';

describe('Tier 5: Multi-Account & Income Source Budget System', () => {
  const sampleAccounts = [
    {
      id: 'acc-1',
      name: 'Nequi · Mesada',
      channel: 'Nequi',
      incomeSource: 'Mesada Familiar',
      monthlyIncome: 200000,
      antLimit: 20000,
      purpose: 'Gastos diarios'
    },
    {
      id: 'acc-2',
      name: 'Bancolombia · Monitoría',
      channel: 'Bancolombia',
      incomeSource: 'Trabajo / Monitoría',
      monthlyIncome: 300000,
      antLimit: 30000,
      purpose: 'Materiales y ahorro'
    }
  ];

  const sampleExpenses = [
    { id: 'e1', amount: 10000, planned: false, accountId: 'acc-1', paymentMethod: 'Nequi' }, // Ant on acc-1
    { id: 'e2', amount: 7000, planned: false, paymentMethod: 'Nequi' }, // Ant on acc-1 via channel fallback
    { id: 'e3', amount: 50000, planned: true, accountId: 'acc-2', paymentMethod: 'Bancolombia' }, // Planned on acc-2
    { id: 'e4', amount: 15000, planned: false, paymentMethod: 'Efectivo' } // Unassigned channel
  ];

  it('computes per-account balances, ant spending, and income-source aggregations accurately', () => {
    const breakdown = calculateBudgetBreakdown(sampleExpenses, sampleAccounts, 20000);

    assert.equal(breakdown.totalIncome, 500000);
    assert.equal(breakdown.totalAntLimit, 50000);
    assert.equal(breakdown.totalSpent, 82000);
    assert.equal(breakdown.totalAntSpent, 32000); // 10000 + 7000 + 15000
    assert.equal(breakdown.totalRemaining, 418000);
    assert.equal(breakdown.unassignedSpent, 15000);

    const acc1 = breakdown.accounts.find(a => a.id === 'acc-1');
    assert.equal(acc1.spentTotal, 17000);
    assert.equal(acc1.spentAnt, 17000);
    assert.equal(acc1.remainingBalance, 183000);
    assert.equal(acc1.antLimitRatio, 0.85); // 17000 / 20000 >= 0.80 -> alerta
    assert.equal(acc1.status, 'alerta');

    const acc2 = breakdown.accounts.find(a => a.id === 'acc-2');
    assert.equal(acc2.spentTotal, 50000);
    assert.equal(acc2.spentPlanned, 50000);
    assert.equal(acc2.spentAnt, 0);
    assert.equal(acc2.remainingBalance, 250000);
    assert.equal(acc2.status, 'saludable');

    assert.equal(breakdown.byIncomeSource.length, 2);
  });

  it('flags account as excedido when ant spending or total spending exceeds limit', () => {
    const overExpenses = [
      { id: 'x1', amount: 15000, planned: false, accountId: 'acc-1' },
      { id: 'x2', amount: 10000, planned: false, accountId: 'acc-1' } // 25000 > 20000 antLimit
    ];
    const breakdown = calculateBudgetBreakdown(overExpenses, sampleAccounts, 20000);
    const acc1 = breakdown.accounts.find(a => a.id === 'acc-1');
    assert.equal(acc1.spentAnt, 25000);
    assert.equal(acc1.status, 'excedido');
  });

  it('supports CRUD operations on accounts in ReactiveStore', () => {
    store.resetToSeed();
    const initialAccounts = store.getAccounts();
    assert.ok(initialAccounts.length >= 4, 'Seed accounts must be loaded');

    const created = store.addAccount({
      name: 'Bolsillo Freelance Diseño',
      channel: 'Nequi',
      incomeSource: 'Freelance / Ventas',
      monthlyIncome: 150000,
      antLimit: 15000,
      purpose: 'Equipos y salidas'
    });
    assert.ok(created && created.id);
    assert.equal(store.getAccounts().length, initialAccounts.length + 1);

    const updated = store.updateAccount(created.id, { monthlyIncome: 200000, antLimit: 20000 });
    assert.equal(updated.monthlyIncome, 200000);
    assert.equal(updated.antLimit, 20000);

    store.deleteAccount(created.id);
    assert.equal(store.getAccounts().length, initialAccounts.length);

    const metrics = calculateFullMetrics(store.getExpenses(), store.getThreshold(), store.getAccounts());
    assert.ok(metrics.budget && metrics.budget.totalIncome > 0);
  });
});
