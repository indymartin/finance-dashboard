import { useMemo, useState } from 'react';
import type { ForecastState, ExpenseSettings, ComputedMonth, ComputedExpenseMonth, ExpenseCategory } from '../types';
import { EXPENSE_GROUPS } from '../types';
import { computeMonths, computeExpenseMonths, MONTH_NAMES, formatCurrency, formatPct } from '../utils/forecast';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface Props {
  forecast: ForecastState;
  expenseSettings: ExpenseSettings;
}

function Cell({ value, bold, muted, highlight, negative }: {
  value: string; bold?: boolean; muted?: boolean; highlight?: boolean; negative?: boolean;
}) {
  return (
    <td className={`px-3 py-2 text-right font-mono text-xs whitespace-nowrap
      ${bold ? 'font-bold' : ''}
      ${highlight ? 'text-indigo-200 font-bold' : muted ? 'text-gray-500' : negative ? 'text-red-400' : 'text-gray-300'}
    `}>
      {value}
    </td>
  );
}

type RowDef =
  | { type: 'data'; label: string; group?: string; getValue: (im: ComputedMonth, em: ComputedExpenseMonth) => number; bold?: boolean; indent?: boolean; highlight?: boolean; separator?: boolean }
  | { type: 'spacer' }
  | { type: 'subheader'; label: string };

export function ForecastTab({ forecast, expenseSettings }: Props) {
  const currentYear = new Date().getFullYear();
  const [viewYear, setViewYear] = useState(currentYear);

  const incomeMonths = useMemo(
    () => computeMonths(forecast, viewYear, 1, 12),
    [forecast, viewYear]
  );

  const expenseMonths = useMemo(
    () => computeExpenseMonths(incomeMonths, expenseSettings),
    [incomeMonths, expenseSettings]
  );

  // Build row definitions — subtotals are computed, not entered
  const subtotalGetters: Record<string, (_im: ComputedMonth, em: ComputedExpenseMonth) => number> = {
    housing: (_im, em) => em.mortgageRentTotal,
    planned: (_im, em) => em.plannedTotal,
    unplanned: (_im, em) => em.unplannedTotal,
    onetime: (_im, em) => em.onetimeTotal,
  };

  const rows: RowDef[] = [
    // ── Income ──
    { type: 'subheader', label: 'Income' },
    { type: 'data', label: 'Personal Income', indent: true, getValue: () => 0 },
    { type: 'data', label: 'Work Income', indent: true, getValue: (im) => im.monthlyIncome },
    { type: 'data', label: 'Interest Income', indent: true, getValue: () => 0 },
    { type: 'data', label: 'Income Deductions', indent: true, getValue: (im) => im.totalDeductions },
    { type: 'data', label: 'Total Income', bold: true, separator: true, getValue: (im) => im.monthlyIncome + im.totalDeductions },
    { type: 'spacer' },

    // ── Expenses by group ──
    { type: 'subheader', label: 'Expenses' },
    ...EXPENSE_GROUPS.flatMap((group): RowDef[] => [
      { type: 'subheader', label: group.groupLabel },
      ...group.categories.map((cat): RowDef => ({
        type: 'data',
        label: cat,
        indent: true,
        getValue: (_im, em) => em.byCategory[cat as ExpenseCategory],
      })),
      {
        type: 'data',
        label: group.subtotalLabel,
        bold: true,
        separator: true,
        getValue: subtotalGetters[group.key],
      },
      { type: 'spacer' },
    ]),

    { type: 'data', label: 'Total Expenses', bold: true, separator: true, getValue: (_im, em) => em.totalExpenses },
    { type: 'spacer' },

    // ── Summary ──
    { type: 'subheader', label: 'Summary' },
    { type: 'data', label: 'Net Income (after expenses)', highlight: true, bold: true, getValue: (_im, em) => em.netSavings },
    { type: 'data', label: 'Savings Rate (target)', getValue: (_im, em) => em.savingsRate },
    { type: 'data', label: 'Adjusted Savings Rate', getValue: (_im, em) => em.adjustedSavingsRate, bold: true },
  ];

  const isPctRow = (label: string) => label.includes('Savings Rate');

  // Annual totals column
  function annualValue(row: RowDef & { type: 'data' }): number {
    return incomeMonths.reduce((s, im, i) => s + row.getValue(im, expenseMonths[i]), 0);
  }
  function annualAvgPct(row: RowDef & { type: 'data' }): number {
    const vals = incomeMonths.map((im, i) => row.getValue(im, expenseMonths[i]));
    return vals.reduce((s, v) => s + v, 0) / vals.length;
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-100 mb-1">Forecast</h2>
          <p className="text-sm text-gray-400">Full P&amp;L view — income section and expense section by model account.</p>
        </div>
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
              if (row.type === 'spacer') {
                return <tr key={i}><td colSpan={15} className="h-2" /></tr>;
              }
              if (row.type === 'subheader') {
                return (
                  <tr key={i} className="bg-gray-900/60">
                    <td colSpan={15} className="px-4 py-2 text-xs font-semibold text-gray-400 uppercase tracking-widest sticky left-0 bg-gray-900/60">
                      {row.label}
                    </td>
                  </tr>
                );
              }

              const isPct = isPctRow(row.label);

              return (
                <tr
                  key={i}
                  className={`border-b transition-colors
                    ${row.separator ? 'border-gray-700' : 'border-gray-800/40'}
                    ${row.highlight ? 'bg-indigo-900/15' : 'hover:bg-gray-900/30'}
                  `}
                >
                  <td className={`px-4 py-2 text-xs sticky left-0 ${row.highlight ? 'bg-indigo-900/20 text-indigo-200 font-semibold' : 'bg-gray-950 text-gray-400'} ${row.indent ? 'pl-8' : ''} ${row.bold ? 'font-semibold text-gray-300' : ''}`}>
                    {row.label}
                  </td>
                  {incomeMonths.map((im, mi) => {
                    const val = row.getValue(im, expenseMonths[mi]);
                    const display = isPct ? formatPct(val) : formatCurrency(val);
                    const isNeg = !isPct && val < 0;
                    const isEmpty = !isPct && val === 0;
                    return (
                      <Cell
                        key={im.key}
                        value={isEmpty ? '—' : display}
                        bold={row.bold}
                        highlight={row.highlight}
                        negative={isNeg}
                        muted={isEmpty}
                      />
                    );
                  })}
                  {/* Annual total */}
                  {(() => {
                    const av = isPct ? null : annualValue(row);
                    const display = isPct
                      ? formatPct(annualAvgPct(row))
                      : av === 0 ? '—' : formatCurrency(av!);
                    return (
                      <td className={`px-3 py-2 text-right font-mono text-xs font-bold border-l border-gray-700 whitespace-nowrap
                        ${row.highlight ? 'text-indigo-200' : av === 0 ? 'text-gray-700' : 'text-gray-200'}
                      `}>
                        {display}
                      </td>
                    );
                  })()}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: `${viewYear} Work Income`, value: formatCurrency(incomeMonths.reduce((s, m) => s + m.monthlyIncome, 0)) },
          { label: `${viewYear} Total Income`, value: formatCurrency(incomeMonths.reduce((s, m) => s + m.monthlyIncome + m.totalDeductions, 0)) },
          { label: `${viewYear} Total Expenses`, value: formatCurrency(expenseMonths.reduce((s, m) => s + m.totalExpenses, 0)) },
          { label: `${viewYear} Net Savings`, value: formatCurrency(expenseMonths.reduce((s, m) => s + m.netSavings, 0)), highlight: true },
        ].map((k) => (
          <div key={k.label} className={`rounded-xl p-4 border ${k.highlight ? 'bg-indigo-900/20 border-indigo-800/50' : 'bg-gray-900 border-gray-800'}`}>
            <p className="text-xs text-gray-500 uppercase tracking-wide">{k.label}</p>
            <p className={`text-lg font-bold mt-1 ${k.highlight ? 'text-indigo-200' : 'text-white'}`}>{k.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
