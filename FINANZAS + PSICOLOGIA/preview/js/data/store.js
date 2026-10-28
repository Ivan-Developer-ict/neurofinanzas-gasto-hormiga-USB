import { getSeedData, getSeedAccounts } from './seed.js';

/**
 * Reactive Local-First State Store
 * Persists in browser localStorage with in-memory fallback for headless/Node environments.
 */

const STORAGE_KEY = 'hormiga_emocional_v1';
const DEFAULT_THRESHOLD = 20000;

class ReactiveStore {
  constructor() {
    this.subscribers = new Set();
    this.threshold = DEFAULT_THRESHOLD;
    this.expenses = [];
    this.accounts = [];
    this.init();
  }

  isBrowser() {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  }

  init() {
    if (this.isBrowser()) {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.expenses)) {
            this.expenses = parsed.expenses;
          } else {
            this.expenses = getSeedData();
          }
          if (Array.isArray(parsed.accounts) && parsed.accounts.length > 0) {
            this.accounts = parsed.accounts;
          } else {
            this.accounts = getSeedAccounts();
          }
          if (typeof parsed.threshold === 'number' && parsed.threshold > 0) {
            this.threshold = parsed.threshold;
          }
        } else {
          this.expenses = getSeedData();
          this.accounts = getSeedAccounts();
          this.save();
        }
      } catch (err) {
        console.warn('Error reading from localStorage, using seed data:', err);
        this.expenses = getSeedData();
        this.accounts = getSeedAccounts();
      }
    } else {
      // In-memory fallback (Node/SSR/Tests)
      this.expenses = getSeedData();
      this.accounts = getSeedAccounts();
    }
  }

  save() {
    if (this.isBrowser()) {
      try {
        const payload = JSON.stringify({
          version: 1,
          threshold: this.threshold,
          accounts: this.accounts,
          expenses: this.expenses
        });
        window.localStorage.setItem(STORAGE_KEY, payload);
      } catch (err) {
        console.error('Error saving to localStorage:', err);
      }
    }
  }

  notify() {
    const list = this.getExpenses();
    for (const callback of this.subscribers) {
      try {
        callback(list);
      } catch (err) {
        console.error('Error in store subscriber:', err);
      }
    }
  }

  subscribe(callback) {
    if (typeof callback === 'function') {
      this.subscribers.add(callback);
      // Immediately notify current state
      callback(this.getExpenses());
      return () => this.subscribers.delete(callback);
    }
    return () => {};
  }

  getExpenses() {
    return JSON.parse(JSON.stringify(this.expenses));
  }

  getAccounts() {
    return JSON.parse(JSON.stringify(this.accounts));
  }

  addAccount(account) {
    if (!account || typeof account !== 'object') return null;
    const monthlyIncome = Math.max(0, Number(account.monthlyIncome) || 0);
    const defaultAntLimit = Math.round(monthlyIncome * 0.1);
    const newAccount = {
      id: account.id || `acc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: (account.name || 'Nueva Cuenta').trim(),
      channel: account.channel || 'Otro',
      incomeSource: account.incomeSource || 'Otro',
      monthlyIncome,
      antLimit: typeof account.antLimit === 'number' && !isNaN(account.antLimit)
        ? Math.max(0, Number(account.antLimit))
        : defaultAntLimit,
      purpose: (account.purpose || '').trim()
    };

    this.accounts.push(newAccount);
    this.save();
    this.notify();
    return newAccount;
  }

  updateAccount(id, updates = {}) {
    const idx = this.accounts.findIndex(a => a.id === id);
    if (idx === -1) return null;

    const current = this.accounts[idx];
    this.accounts[idx] = {
      ...current,
      ...updates,
      monthlyIncome: updates.monthlyIncome !== undefined ? Math.max(0, Number(updates.monthlyIncome) || 0) : current.monthlyIncome,
      antLimit: updates.antLimit !== undefined ? Math.max(0, Number(updates.antLimit) || 0) : current.antLimit
    };

    this.save();
    this.notify();
    return this.accounts[idx];
  }

  deleteAccount(id) {
    this.accounts = this.accounts.filter(a => a.id !== id);
    this.save();
    this.notify();
  }

  getThreshold() {
    return this.threshold;
  }

  setThreshold(val) {
    if (typeof val === 'number' && val > 0) {
      this.threshold = val;
      this.save();
      this.notify();
    }
  }

  addExpense(expense) {
    if (!expense || typeof expense !== 'object') return null;

    const newExpense = {
      id: expense.id || `exp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      amount: Number(expense.amount) || 0,
      category: expense.category || 'Otro',
      description: expense.description || '',
      paymentMethod: expense.paymentMethod || expense.channel || 'Efectivo',
      accountId: expense.accountId || undefined,
      timestamp: expense.timestamp || new Date().toISOString(),
      planned: Boolean(expense.planned),
      valence: typeof expense.valence === 'number' ? expense.valence : undefined,
      arousal: typeof expense.arousal === 'number' ? expense.arousal : undefined,
      emotion: expense.emotion || undefined,
      trigger: expense.trigger || undefined,
      regret: typeof expense.regret === 'number' ? expense.regret : undefined,
      valence_after: typeof expense.valence_after === 'number' ? expense.valence_after : undefined
    };

    this.expenses.unshift(newExpense);
    this.save();
    this.notify();
    return newExpense;
  }

  updateExpense(id, updates = {}) {
    const idx = this.expenses.findIndex(e => e.id === id);
    if (idx === -1) return null;

    this.expenses[idx] = {
      ...this.expenses[idx],
      ...updates
    };

    this.save();
    this.notify();
    return this.expenses[idx];
  }

  deleteExpense(id) {
    this.expenses = this.expenses.filter(e => e.id !== id);
    this.save();
    this.notify();
  }

  resetToSeed() {
    this.expenses = getSeedData();
    this.accounts = getSeedAccounts();
    this.threshold = DEFAULT_THRESHOLD;
    this.save();
    this.notify();
  }

  wipe() {
    this.expenses = [];
    this.accounts = [];
    this.save();
    this.notify();
  }

  clearAll() {
    this.wipe();
  }

  exportJSON() {
    return JSON.stringify({
      appName: 'Hormiga Emocional',
      exportDate: new Date().toISOString(),
      threshold: this.threshold,
      accounts: this.accounts,
      expenses: this.expenses
    }, null, 2);
  }

  importJSON(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      if (Array.isArray(parsed.expenses)) {
        this.expenses = parsed.expenses;
        if (Array.isArray(parsed.accounts)) {
          this.accounts = parsed.accounts;
        }
        if (typeof parsed.threshold === 'number' && parsed.threshold > 0) {
          this.threshold = parsed.threshold;
        }
        this.save();
        this.notify();
        return true;
      }
    } catch (err) {
      console.error('Invalid JSON file:', err);
    }
    return false;
  }
}

export const store = new ReactiveStore();
