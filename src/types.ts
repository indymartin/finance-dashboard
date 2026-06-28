export interface Transaction {
  account: string;
  state: 'PENDING' | 'CLEARED' | string;
  postedOn: string;
  payee: string;
  usage: string;
  category: string;
  tags: string;
  notes: string;
  amount: number;
}

// category -> model account name, or 'EXCLUDE' to omit from all calculations
export type CategoryMappings = Record<string, string>;

// ── Income forecast ──────────────────────────────────────────────────────────

export interface ForecastState {
  baseSalary: number;
  salaryGrowthRate: number;
  salaryOverrides: Record<string, number>; // "YYYY-M" -> annual salary for that month onward
  hsa: Record<string, number>;             // "YYYY-M" -> monthly deduction
  k401: Record<string, number>;
  taxRateOverrides: Record<string, number>;
  defaultTaxRate: number;
}

export interface ComputedMonth {
  key: string; // "YYYY-M"
  year: number;
  month: number;
  annualSalary: number;
  monthlyIncome: number;
  hsa: number;
  k401: number;
  totalDeductions: number;
  taxableIncome: number;
  taxRate: number;
  taxes: number;
  netIncome: number;
}

// ── Expense model accounts ───────────────────────────────────────────────────
//
// Each group has inputable leaf categories and one computed subtotal label.
// "Mortgage/Rent Expenses" = Home + Utilities (subtotal, not an input).

export const EXPENSE_GROUPS = [
  {
    key: 'housing',
    groupLabel: 'Housing',
    subtotalLabel: 'Mortgage/Rent Expenses',
    categories: ['Home', 'Utilities'] as const,
  },
  {
    key: 'planned',
    groupLabel: 'Planned Expenses',
    subtotalLabel: 'Planned Expenses',
    categories: ['Auto & Transportation', 'Dining & Drinks', 'Groceries', 'Fitness'] as const,
  },
  {
    key: 'unplanned',
    groupLabel: 'Unplanned Expenses',
    subtotalLabel: 'Unplanned Expenses',
    categories: ['Entertainment', 'Shopping', 'Other', 'Personal Care'] as const,
  },
  {
    key: 'onetime',
    groupLabel: 'One-Time Expenses',
    subtotalLabel: 'One-Time Expenses',
    categories: ['Education', 'Health', 'Taxes', 'Travel'] as const,
  },
] as const;

export type ExpenseCategory =
  | 'Home' | 'Utilities'
  | 'Auto & Transportation' | 'Dining & Drinks' | 'Groceries' | 'Fitness'
  | 'Entertainment' | 'Shopping' | 'Other' | 'Personal Care'
  | 'Education' | 'Health' | 'Taxes' | 'Travel';

export const ALL_EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Home', 'Utilities',
  'Auto & Transportation', 'Dining & Drinks', 'Groceries', 'Fitness',
  'Entertainment', 'Shopping', 'Other', 'Personal Care',
  'Education', 'Health', 'Taxes', 'Travel',
];

// ── Expense forecast ─────────────────────────────────────────────────────────

export interface ExpenseSettings {
  savingsRates: Record<number, number>;                              // year -> rate (0–1)
  expenseMix: Record<number, Partial<Record<ExpenseCategory, number>>>; // year -> category -> %
}

export interface ComputedExpenseMonth {
  key: string;
  year: number;
  month: number;
  savingsRate: number;
  availableSpend: number;
  byCategory: Record<ExpenseCategory, number>;
  // subtotals
  mortgageRentTotal: number;   // Home + Utilities
  plannedTotal: number;        // Auto + Dining + Groceries + Fitness
  unplannedTotal: number;      // Entertainment + Shopping + Other + Personal Care
  onetimeTotal: number;        // Education + Health + Taxes + Travel
  totalExpenses: number;
  netSavings: number;
  adjustedSavingsRate: number;
}

export const INCOME_ACCOUNTS = ['Personal Income', 'Work Income', 'Interest Income', 'Income Deductions'] as const;
export type IncomeAccount = typeof INCOME_ACCOUNTS[number];

export type AppTab = 'data' | 'settings' | 'forecast' | 'actuals' | 'dashboard';
