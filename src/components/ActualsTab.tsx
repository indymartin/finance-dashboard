import { useMemo, useState } from 'react';
import type { Transaction, CategoryMappings } from '../types';
import { ALL_EXPENSE_CATEGORIES } from '../types';
import { MONTH_NAMES, formatCurrency } from '../utils/forecast';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface Props {
  transactions: Transaction[];
  mappings: CategoryMappings;
}

const EXCLUDE = 'EXCLUDE';

function parseMonth(s: string): { year: number; month: number } | null {
  const d = new Date(s);
  if (isNaN(d.getTime())) return null;
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

export function ActualsTab({ transactions, mappings }: Props) {
  const currentYear = new Date().getFullYear();
  const [viewYear, setViewYear] = useState(currentYear);
  const [showPending, setShowPending] = useState(false);

  // Sum amounts by model account by month for the selected year
  const byAccountByMonth = useMemo(() => {
    const result: Record<string, Record<number, number>> = {};

    for (const t of transactions) {
      if (!showPending && t.state !== 'CLEARED') continue;
      const mapped = mappings[t.category];
      if (!mapped || mapped === EXCLUDE) continue;

      const parsed = parseMonth(t.postedOn);
      if (!parsed || parsed.year !== viewYear) continue;

      if (!result[mapped]) result[mapped] = {};
      result[mapped][parsed.month] = (result[mapped][parsed.month] ?? 0) + t.amount;
    }

    return result;
  }, [transactions, mappings, viewYear, showPending]);

  function get(account: string, month: number): number {
    return byAccountByMonth[account]?.[month] ?? 0;
  }

  function getTotal(account: string): number {
    return Object.values(byAccountByMonth[account] ?? {}).reduce((s, v) => s + v, 0);
  }

  function sumAccounts(accounts: string[], month: number): number {
    return accounts.reduce((s, a) => s + get(a, month), 0);
  }

  function sumAccountsTotal(accounts: string[]): number {
    return accounts.reduce((s, a) => s + getTotal(a), 0);
  }

  // Income totals (Income Deductions should be subtracted)
  function incomeNetMonth(month: number): number {
    return get('Personal Income', month)
      + get('Work Income', month)
      + get('Interest Income', month)
      + get('Income Deductions', month); // deductions come in as negative from actuals
  }
  function incomeNetTotal(): number {
    return ['Personal Income', 'Work Income', 'Interest Income', 'Income Deductions']
      .reduce((s, a) => s + getTotal(a), 0);
  }

  // Expense subtotals by group
  const groupSubtotalAccounts = {
    housing: ['Home', 'Utilities'],
    planned: ['Auto & Transportation', 'Dining & Drinks', 'Groceries', 'Fitness'],
    unplanned: ['Entertainment', 'Shopping', 'Other', 'Personal Care'],
    onetime: ['Education', 'Health', 'Taxes', 'Travel'],
  };

  function totalExpensesMonth(month: number): number {
    return ALL_EXPENSE_CATEGORIES.reduce((s, a) => s + get(a, month), 0);
  }
  function totalExpensesTotal(): number {
    return ALL_EXPENSE_CATEGORIES.reduce((s, a) => s + getTotal(a), 0);
  }

  function netIncomeMonth(month: number): number {
    return incomeNetMonth(month) + totalExpensesMonth(month);
  }
  function netIncomeTotal(): number {
    return incomeNetTotal() + totalExpensesTotal();
  }

  // Row structure mirrors ForecastTab
  type DataRow = { label: string; isSubheader?: boolean; isSpacer?: boolean; bold?: boolean; indent?: boolean; highlight?: boolean; separator?: boolean; getMonth: (m: number) => number; getAnnual: () => number };

  const rows: DataRow[] = [
    // ── Income ──
    { label: 'Income', isSubheader: true, getMonth: () => 0, getAnnual: () => 0 },
    { label: 'Personal Income', indent: true, getMonth: (m) => get('Personal Income', m), getAnnual: () => getTotal('Personal Income') },
    { label: 'Work Income', indent: true, getMonth: (m) => get('Work Income', m), getAnnual: () => getTotal('Work Income') },
    { label: 'Interest Income', indent: true, getMonth: (m) => get('Interest Income', m), getAnnual: () => getTotal('Interest Income') },
    { label: 'Income Deductions', indent: true, getMonth: (m) => get('Income Deductions', m), getAnnual: () => getTotal('Income Deductions') },
    { label: 'Total Income', bold: true, separator: true, getMonth: incomeNetMonth, getAnnual: incomeNetTotal },
    { label: '', isSpacer: true, getMonth: () => 0, getAnnual: () => 0 },

    // ── Expenses ──
    { label: 'Expenses', isSubheader: true, getMonth: () => 0, getAnnual: () => 0 },

    // Housing
    { label: 'Housing', isSubheader: true, getMonth: () => 0, getAnnual: () => 0 },
    { label: 'Home', indent: true, getMonth: (m) => get('Home', m), getAnnual: () => getTotal('Home') },
    { label: 'Utilities', indent: true, getMonth: (m) => get('Utilities', m), getAnnual: () => getTotal('Utilities') },
    { label: 'Mortgage/Rent Expenses', bold: true, separator: true, getMonth: (m) => sumAccounts(groupSubtotalAccounts.housing, m), getAnnual: () => sumAccountsTotal(groupSubtotalAccounts.housing) },
    { label: '', isSpacer: true, getMonth: () => 0, getAnnual: () => 0 },

    // Planned
    { label: 'Planned Expenses', isSubheader: true, getMonth: () => 0, getAnnual: () => 0 },
    { label: 'Auto & Transportation', indent: true, getMonth: (m) => get('Auto & Transportation', m), getAnnual: () => getTotal('Auto & Transportation') },
    { label: 'Dining & Drinks', indent: true, getMonth: (m) => get('Dining & Drinks', m), getAnnual: () => getTotal('Dining & Drinks') },
    { label: 'Groceries', indent: true, getMonth: (m) => get('Groceries', m), getAnnual: () => getTotal('Groceries') },
    { label: 'Fitness', indent: true, getMonth: (m) => get('Fitness', m), getAnnual: () => getTotal('Fitness') },
    { label: 'Planned Expenses', bold: true, separator: true, getMonth: (m) => sumAccounts(groupSubtotalAccounts.planned, m), getAnnual: () => sumAccountsTotal(groupSubtotalAccounts.planned) },
    { label: '', isSpacer: true, getMonth: () => 0, getAnnual: () => 0 },

    // Unplanned
    { label: 'Unplanned Expenses', isSubheader: true, getMonth: () => 0, getAnnual: () => 0 },
    { label: 'Entertainment', indent: true, getMonth: (m) => get('Entertainment', m), getAnnual: () => getTotal('Entertainment') },
    { label: 'Shopping', indent: true, getMonth: (m) => get('Shopping', m), getAnnual: () => getTotal('Shopping') },
    { label: 'Other', indent: true, getMonth: (m) => get('Other', m), getAnnual: () => getTotal('Other') },
    { label: 'Personal Care', indent: true, getMonth: (m) => get('Personal Care', m), getAnnual: () => getTotal('Personal Care') },
    { label: 'Unplanned Expenses', bold: true, separator: true, getMonth: (m) => sumAccounts(groupSubtotalAccounts.unplanned, m), getAnnual: () => sumAccountsTotal(groupSubtotalAccounts.unplanned) },
    { label: '', isSpacer: true, getMonth: () => 0, getAnnual: () => 0 },

    // One-Time
    { label: 'One-Time Expenses', isSubheader: true, getMonth: () => 0, getAnnual: () => 0 },
    { label: 'Education', indent: true, getMonth: (m) => get('Education', m), getAnnual: () => getTotal('Education') },
    { label: 'Health', indent: true, getMonth: (m) => get('Health', m), getAnnual: () => getTotal('Health') },
    { label: 'Taxes', indent: true, getMonth: (m) => get('Taxes', m), getAnnual: () => getTotal('Taxes') },
    { label: 'Travel', indent: true, getMonth: (m) => get('Travel', m), getAnnual: () => getTotal('Travel') },
    { label: 'One-Time Expenses', bold: true, separator: true, getMonth: (m) => sumAccounts(groupSubtotalAccounts.onetime, m), getAnnual: () => sumAccountsTotal(groupSubtotalAccounts.onetime) },
    { label: '', isSpacer: true, getMonth: () => 0, getAnnual: () => 0 },

    { label: 'Total Expenses', bold: true, separator: true, getMonth: totalExpensesMonth, getAnnual: totalExpensesTotal },
    { label: '', isSpacer: true, getMonth: () => 0, getAnnual: () => 0 },

    // Summary
    { label: 'Summary', isSubheader: true, getMonth: () => 0, getAnnual: () => 0 },
    { label: 'Net Income', bold: true, highlight: true, getMonth: netIncomeMonth, getAnnual: netIncomeTotal },
  ];

  const hasData = transactions.length > 0;
  const clearedCount = transactions.filter(t => t.state === 'CLEARED').length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-semibold text-gray-100 mb-1">Actuals P&amp;L</h2>
          <p className="text-sm text-gray-400">
            {hasData
              ? `${clearedCount.toLocaleString()} cleared transactions · mapped categories only`
              : 'Upload actuals in the Data tab to see results.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showPending}
              onChange={(e) => setShowPending(e.target.checked)}
              className="rounded border-gray-600 bg-gray-800 text-indigo-500"
            />
            Include pending
          </label>
          <div className="flex items-center gap-2">
            <button onClick={() => setViewYear(y => y - 1)} className="p-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white transition-colors">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-base font-semibold text-white w-14 text-center">{viewYear}</span>
            <button onClick={() => setViewYear(y => y + 1)} className="p-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white transition-colors">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {!hasData ? (
        <div className="border-2 border-dashed border-gray-800 rounded-xl p-16 text-center">
          <p className="text-gray-500">No actuals loaded. Go to the Data tab to upload your transactions file.</p>
        </div>
      ) : (
        <>
          {/* KPI strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: `${viewYear} Total Income`, value: incomeNetTotal(), color: 'text-emerald-300' },
              { label: `${viewYear} Total Expenses`, value: totalExpensesTotal(), color: 'text-red-400' },
              { label: `${viewYear} Net Income`, value: netIncomeTotal(), highlight: true },
            ].map((k) => (
              <div key={k.label} className={`rounded-xl p-4 border ${k.highlight ? 'bg-indigo-900/20 border-indigo-800/50' : 'bg-gray-900 border-gray-800'}`}>
                <p className="text-xs text-gray-500 uppercase tracking-wide">{k.label}</p>
                <p className={`text-lg font-bold mt-1 ${k.highlight ? (netIncomeTotal() >= 0 ? 'text-emerald-300' : 'text-red-400') : k.color}`}>
                  {formatCurrency(k.value)}
                </p>
              </div>
            ))}
          </div>

          {/* P&L table */}
          <div className="overflow-x-auto rounded-xl border border-gray-800">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-gray-900 border-b border-gray-800">
                  <th className="px-4 py-3 text-left text-gray-500 uppercase tracking-wide font-medium sticky left-0 bg-gray-900 min-w-[200px]">
                    Account
                  </th>
                  {MONTH_NAMES.map((m) => (
                    <th key={m} className="px-3 py-3 text-right text-gray-500 uppercase tracking-wide font-medium min-w-[80px]">{m}</th>
                  ))}
                  <th className="px-3 py-3 text-right text-gray-400 uppercase tracking-wide font-medium min-w-[90px] border-l border-gray-700">Total</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => {
                  if (row.isSpacer) return <tr key={i}><td colSpan={15} className="h-2" /></tr>;
                  if (row.isSubheader) return (
                    <tr key={i} className="bg-gray-900/60">
                      <td colSpan={15} className="px-4 py-2 text-xs font-semibold text-gray-400 uppercase tracking-widest sticky left-0 bg-gray-900/60">
                        {row.label}
                      </td>
                    </tr>
                  );

                  const annual = row.getAnnual();

                  return (
                    <tr
                      key={i}
                      className={`border-b transition-colors
                        ${row.separator ? 'border-gray-700' : 'border-gray-800/40'}
                        ${row.highlight ? 'bg-indigo-900/15' : 'hover:bg-gray-900/30'}
                      `}
                    >
                      <td className={`px-4 py-2 text-xs sticky left-0
                        ${row.highlight ? 'bg-indigo-900/20 text-indigo-200 font-semibold' : 'bg-gray-950 text-gray-400'}
                        ${row.indent ? 'pl-8' : ''}
                        ${row.bold ? 'font-semibold text-gray-300' : ''}
                      `}>
                        {row.label}
                      </td>
                      {Array.from({ length: 12 }, (_, mi) => {
                        const val = row.getMonth(mi + 1);
                        const isEmpty = val === 0;
                        const isNeg = val < 0;
                        return (
                          <td key={mi} className={`px-3 py-2 text-right font-mono text-xs whitespace-nowrap
                            ${row.highlight ? 'text-indigo-200 font-bold' : ''}
                            ${!row.highlight && isEmpty ? 'text-gray-700' : ''}
                            ${!row.highlight && !isEmpty && isNeg ? 'text-red-400' : ''}
                            ${!row.highlight && !isEmpty && !isNeg ? 'text-gray-300' : ''}
                            ${row.bold ? 'font-semibold' : ''}
                          `}>
                            {isEmpty ? '—' : formatCurrency(val)}
                          </td>
                        );
                      })}
                      <td className={`px-3 py-2 text-right font-mono text-xs font-bold border-l border-gray-700 whitespace-nowrap
                        ${row.highlight ? 'text-indigo-200' : annual < 0 ? 'text-red-400' : annual === 0 ? 'text-gray-700' : 'text-gray-200'}
                      `}>
                        {annual === 0 ? '—' : formatCurrency(annual)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
