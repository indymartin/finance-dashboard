import type { ForecastState, ComputedMonth, ExpenseSettings, ComputedExpenseMonth, ExpenseCategory } from '../types';
import { ALL_EXPENSE_CATEGORIES } from '../types';

export function monthKey(year: number, month: number): string {
  return `${year}-${month}`;
}

export function computeMonths(
  state: ForecastState,
  startYear: number,
  startMonth: number,
  count: number
): ComputedMonth[] {
  const results: ComputedMonth[] = [];
  let currentAnnualSalary = state.baseSalary;

  for (let i = 0; i < count; i++) {
    const month = ((startMonth - 1 + i) % 12) + 1;
    const year = startYear + Math.floor((startMonth - 1 + i) / 12);
    const key = monthKey(year, month);

    if (month === 1 && i > 0 && state.salaryOverrides[key] === undefined) {
      currentAnnualSalary = currentAnnualSalary * (1 + state.salaryGrowthRate);
    }
    if (state.salaryOverrides[key] !== undefined) {
      currentAnnualSalary = state.salaryOverrides[key];
    }

    const monthlyIncome = currentAnnualSalary / 12;
    const hsa = state.hsa[key] ?? 0;
    const k401 = state.k401[key] ?? 0;
    const totalDeductions = hsa + k401;
    const taxableIncome = monthlyIncome - totalDeductions;
    const taxRate = state.taxRateOverrides[key] ?? state.defaultTaxRate;
    const taxes = taxableIncome * taxRate;
    const netIncome = taxableIncome - taxes;

    results.push({ key, year, month, annualSalary: currentAnnualSalary, monthlyIncome, hsa, k401, totalDeductions, taxableIncome, taxRate, taxes, netIncome });
  }

  return results;
}

function resolveMixYear(expenseSettings: ExpenseSettings, year: number): number | null {
  const years = Object.keys(expenseSettings.expenseMix).map(Number).sort((a, b) => a - b);
  if (years.length === 0) return null;
  let resolved = years[0];
  for (const y of years) {
    if (y <= year) resolved = y;
  }
  return resolved;
}

function resolveSavingsRate(expenseSettings: ExpenseSettings, year: number): number {
  const years = Object.keys(expenseSettings.savingsRates).map(Number).sort((a, b) => a - b);
  if (years.length === 0) return 0;
  let resolved = years[0];
  for (const y of years) {
    if (y <= year) resolved = y;
  }
  return expenseSettings.savingsRates[resolved] ?? 0;
}

export function computeExpenseMonths(
  incomeMonths: ComputedMonth[],
  expenseSettings: ExpenseSettings,
): ComputedExpenseMonth[] {
  return incomeMonths.map((im) => {
    const savingsRate = resolveSavingsRate(expenseSettings, im.year);
    const availableSpend = im.netIncome * (1 - savingsRate);

    const mixYear = resolveMixYear(expenseSettings, im.year);
    const mix = mixYear !== null ? expenseSettings.expenseMix[mixYear] : {};

    const byCategory = {} as Record<ExpenseCategory, number>;
    for (const cat of ALL_EXPENSE_CATEGORIES) {
      byCategory[cat] = availableSpend * ((mix?.[cat] ?? 0) / 100);
    }

    const mortgageRentTotal = byCategory['Home'] + byCategory['Utilities'];
    const plannedTotal = byCategory['Auto & Transportation'] + byCategory['Dining & Drinks'] + byCategory['Groceries'] + byCategory['Fitness'];
    const unplannedTotal = byCategory['Entertainment'] + byCategory['Shopping'] + byCategory['Other'] + byCategory['Personal Care'];
    const onetimeTotal = byCategory['Education'] + byCategory['Health'] + byCategory['Taxes'] + byCategory['Travel'];
    const totalExpenses = mortgageRentTotal + plannedTotal + unplannedTotal + onetimeTotal;

    const netSavings = im.netIncome - totalExpenses;
    const adjustedSavingsRate = im.netIncome > 0 ? netSavings / im.netIncome : 0;

    return { key: im.key, year: im.year, month: im.month, savingsRate, availableSpend, byCategory, mortgageRentTotal, plannedTotal, unplannedTotal, onetimeTotal, totalExpenses, netSavings, adjustedSavingsRate };
  });
}

export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatCurrency(val: number): string {
  return val.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
}

export function formatPct(val: number): string {
  return (val * 100).toFixed(1) + '%';
}
