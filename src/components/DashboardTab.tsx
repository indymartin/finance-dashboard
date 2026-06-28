import { useMemo, useState } from 'react';
import type { Transaction, CategoryMappings, ForecastState, ExpenseSettings } from '../types';
import { ALL_EXPENSE_CATEGORIES } from '../types';
import { computeMonths, computeExpenseMonths, MONTH_NAMES, formatCurrency, formatPct } from '../utils/forecast';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import { ChevronDown, ChevronRight, TrendingUp, TrendingDown } from 'lucide-react';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Props {
  transactions: Transaction[];
  mappings: CategoryMappings;
  forecast: ForecastState;
  expenseSettings: ExpenseSettings;
}

const EXCLUDE = 'EXCLUDE';

const INCOME_ACCTS = ['Personal Income', 'Work Income', 'Interest Income', 'Income Deductions'] as const;

const EXPENSE_GROUP_DEFS = [
  { key: 'housing',   label: 'Mortgage/Rent Expenses', cats: ['Home', 'Utilities'] },
  { key: 'planned',   label: 'Planned Expenses',        cats: ['Auto & Transportation', 'Dining & Drinks', 'Groceries', 'Fitness'] },
  { key: 'unplanned', label: 'Unplanned Expenses',      cats: ['Entertainment', 'Shopping', 'Other', 'Personal Care'] },
  { key: 'onetime',   label: 'One-Time Expenses',       cats: ['Education', 'Health', 'Taxes', 'Travel'] },
] as const;

// ── Aggregation helpers ───────────────────────────────────────────────────────

function buildActualsMap(
  transactions: Transaction[],
  mappings: CategoryMappings,
  year: number,
  months: number[],
): Record<string, number> {
  const monthSet = new Set(months);
  const result: Record<string, number> = {};
  for (const t of transactions) {
    if (t.state !== 'CLEARED') continue;
    const mapped = mappings[t.category];
    if (!mapped || mapped === EXCLUDE) continue;
    const d = new Date(t.postedOn);
    if (isNaN(d.getTime()) || d.getFullYear() !== year || !monthSet.has(d.getMonth() + 1)) continue;
    result[mapped] = (result[mapped] ?? 0) + t.amount;
  }
  return result;
}

interface ForecastSummary {
  workIncome: number; incomeDeductions: number; taxes: number; netIncome: number;
  byCategory: Record<string, number>; totalExpenses: number; netSavings: number; savingsRate: number;
}

function buildForecastSummary(
  fMonths: ReturnType<typeof computeMonths>,
  eMonths: ReturnType<typeof computeExpenseMonths>,
  months: number[],
): ForecastSummary {
  const monthSet = new Set(months);
  let workIncome = 0, incomeDeductions = 0, taxes = 0, netIncome = 0, totalExpenses = 0, netSavings = 0;
  let savingsRateSum = 0, count = 0;
  const byCategory: Record<string, number> = {};

  for (let i = 0; i < fMonths.length; i++) {
    const fm = fMonths[i], em = eMonths[i];
    if (!monthSet.has(fm.month)) continue;
    workIncome += fm.monthlyIncome;
    incomeDeductions += fm.hsa + fm.k401;
    taxes += fm.taxes;
    netIncome += fm.netIncome;
    totalExpenses += em.totalExpenses;
    netSavings += em.netSavings;
    savingsRateSum += em.savingsRate;
    count++;
    for (const cat of ALL_EXPENSE_CATEGORIES) byCategory[cat] = (byCategory[cat] ?? 0) + em.byCategory[cat];
  }
  return { workIncome, incomeDeductions, taxes, netIncome, byCategory, totalExpenses, netSavings, savingsRate: count > 0 ? savingsRateSum / count : 0 };
}

function sumAccts(map: Record<string, number>, accts: readonly string[]) {
  return accts.reduce((s, a) => s + (map[a] ?? 0), 0);
}

// ── Shared small components ───────────────────────────────────────────────────

function DeltaBadge({ value, invert = false }: { value: number; invert?: boolean }) {
  const good = invert ? value < 0 : value >= 0;
  if (Math.abs(value) < 0.005) return <span className="text-gray-600 text-xs">—</span>;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${good ? 'text-emerald-400' : 'text-red-400'}`}>
      {good ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {value >= 0 ? '+' : ''}{formatCurrency(value)}
    </span>
  );
}

function VarCell({ value }: { value: number | null }) {
  if (value === null) return <td className="px-3 py-2 text-right text-gray-700 text-xs">—</td>;
  const good = value >= 0;
  return (
    <td className={`px-3 py-2 text-right font-mono text-xs font-medium ${good ? 'text-emerald-400' : 'text-red-400'}`}>
      {value >= 0 ? '+' : ''}{formatCurrency(value)}
    </td>
  );
}

// ── Budget Variance Table ─────────────────────────────────────────────────────

interface VarTableProps {
  actualsMap: Record<string, number>;
  forecastSummary: ForecastSummary;
  splitMonths?: { month: number; actualsMap: Record<string, number>; forecastSummary: ForecastSummary }[];
  expandedGroups: Set<string>;
  onToggle: (key: string) => void;
}

function VarianceTable({ actualsMap, forecastSummary: fs, splitMonths, expandedGroups, onToggle }: VarTableProps) {
  const isSplit = !!splitMonths?.length;
  const cols = isSplit ? splitMonths! : [{ month: 0, actualsMap, forecastSummary: fs }];

  function act(map: Record<string, number>, accts: readonly string[]) { return sumAccts(map, accts); }
  function expBud(summary: ForecastSummary, cats: readonly string[]) {
    return -cats.reduce((s, cat) => s + (summary.byCategory[cat] ?? 0), 0);
  }

  // Income totals
  const actIncomeTotal = (m: Record<string, number>) => sumAccts(m, INCOME_ACCTS);
  const budIncomeTotal = (s: ForecastSummary) => s.netIncome;

  // Expense group subtotals
  const actGroupTotal = (m: Record<string, number>, g: typeof EXPENSE_GROUP_DEFS[number]) => sumAccts(m, g.cats);
  const budGroupTotal = (s: ForecastSummary, g: typeof EXPENSE_GROUP_DEFS[number]) => expBud(s, g.cats);

  const actExpTotal = (m: Record<string, number>) => sumAccts(m, ALL_EXPENSE_CATEGORIES);
  const budExpTotal = (s: ForecastSummary) => -s.totalExpenses;

  const actNetIncome = (m: Record<string, number>) => actIncomeTotal(m) + actExpTotal(m);
  const budNetIncome = (s: ForecastSummary) => s.netSavings;

  const thCls = 'px-3 py-2.5 text-right text-xs text-gray-500 uppercase tracking-wide font-medium';

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-800">
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="bg-gray-900 border-b border-gray-800">
            <th className="px-4 py-2.5 text-left text-xs text-gray-500 uppercase tracking-wide font-medium sticky left-0 bg-gray-900 min-w-[200px]">Account</th>
            {isSplit ? cols.map(c => (
              <th key={c.month} colSpan={3} className="px-3 py-2.5 text-center text-xs text-gray-400 border-l border-gray-800">
                {MONTH_NAMES[c.month - 1]}
              </th>
            )) : (
              <>
                <th className={thCls}>Actuals</th>
                <th className={thCls}>Budget</th>
                <th className={thCls}>Variance</th>
              </>
            )}
            {isSplit && <th colSpan={3} className="px-3 py-2.5 text-center text-xs text-gray-400 border-l border-gray-800 font-bold">Total</th>}
          </tr>
          {isSplit && (
            <tr className="bg-gray-900/50 border-b border-gray-700">
              <th className="sticky left-0 bg-gray-900/50" />
              {[...cols, { month: -1, actualsMap, forecastSummary: fs }].map((_c, ci) => (
                <>
                  <th key={`a${ci}`} className={`${thCls} border-l border-gray-800`}>Act</th>
                  <th key={`b${ci}`} className={thCls}>Bud</th>
                  <th key={`v${ci}`} className={thCls}>Var</th>
                </>
              ))}
            </tr>
          )}
        </thead>
        <tbody>
          {/* ── Income ── */}
          <tr className="bg-gray-900/60"><td colSpan={99} className="px-4 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-widest sticky left-0 bg-gray-900/60">Income</td></tr>
          {INCOME_ACCTS.map(acct => (
            <tr key={acct} className="border-b border-gray-800/40 hover:bg-gray-900/30">
              <td className="px-4 py-2 pl-8 text-gray-400 sticky left-0 bg-gray-950">{acct}</td>
              {cols.map((c, ci) => {
                const a = act(c.actualsMap, [acct]);
                const b = acct === 'Work Income' ? c.forecastSummary.workIncome
                  : acct === 'Income Deductions' ? -c.forecastSummary.incomeDeductions : 0;
                return renderDataCols(a, b, ci, isSplit);
              })}
              {isSplit && renderDataCols(act(actualsMap, [acct]), acct === 'Work Income' ? fs.workIncome : acct === 'Income Deductions' ? -fs.incomeDeductions : 0, 99, false)}
            </tr>
          ))}
          <tr className="border-b border-gray-700 bg-gray-900/20">
            <td className="px-4 py-2 text-gray-200 font-semibold sticky left-0 bg-gray-900/20">Total Income</td>
            {cols.map((c, ci) => renderDataCols(actIncomeTotal(c.actualsMap), budIncomeTotal(c.forecastSummary), ci, isSplit))}
            {isSplit && renderDataCols(actIncomeTotal(actualsMap), budIncomeTotal(fs), 99, false)}
          </tr>

          <tr><td colSpan={99} className="h-2" /></tr>

          {/* ── Expense groups ── */}
          <tr className="bg-gray-900/60"><td colSpan={99} className="px-4 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-widest sticky left-0 bg-gray-900/60">Expenses</td></tr>

          {EXPENSE_GROUP_DEFS.map(group => (
            <>
              {/* Group header (clickable) */}
              <tr key={group.key} className="border-b border-gray-800/40 bg-gray-900/30 cursor-pointer hover:bg-gray-900/50" onClick={() => onToggle(group.key)}>
                <td className="px-4 py-2 text-gray-300 font-semibold sticky left-0 bg-gray-900/30 flex items-center gap-1.5">
                  {expandedGroups.has(group.key) ? <ChevronDown className="w-3.5 h-3.5 text-gray-500 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-gray-500 shrink-0" />}
                  {group.label}
                </td>
                {cols.map((c, ci) => renderDataCols(actGroupTotal(c.actualsMap, group), budGroupTotal(c.forecastSummary, group), ci, isSplit))}
                {isSplit && renderDataCols(actGroupTotal(actualsMap, group), budGroupTotal(fs, group), 99, false)}
              </tr>

              {/* Category detail rows */}
              {expandedGroups.has(group.key) && group.cats.map(cat => (
                <tr key={cat} className="border-b border-gray-800/30 hover:bg-gray-900/20">
                  <td className="px-4 py-1.5 pl-10 text-gray-500 sticky left-0 bg-gray-950">{cat}</td>
                  {cols.map((c, ci) => {
                    const a = act(c.actualsMap, [cat]);
                    const b = expBud(c.forecastSummary, [cat]);
                    return renderDataCols(a, b, ci, isSplit);
                  })}
                  {isSplit && renderDataCols(act(actualsMap, [cat]), expBud(fs, [cat]), 99, false)}
                </tr>
              ))}
            </>
          ))}

          {/* Total Expenses */}
          <tr className="border-b border-gray-700 bg-gray-900/20">
            <td className="px-4 py-2 text-gray-200 font-semibold sticky left-0 bg-gray-900/20">Total Expenses</td>
            {cols.map((c, ci) => renderDataCols(actExpTotal(c.actualsMap), budExpTotal(c.forecastSummary), ci, isSplit))}
            {isSplit && renderDataCols(actExpTotal(actualsMap), budExpTotal(fs), 99, false)}
          </tr>

          <tr><td colSpan={99} className="h-2" /></tr>

          {/* ── Summary ── */}
          <tr className="bg-gray-900/60"><td colSpan={99} className="px-4 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-widest sticky left-0 bg-gray-900/60">Summary</td></tr>

          <tr className="border-b border-gray-800/40 bg-indigo-900/10">
            <td className="px-4 py-2.5 text-indigo-200 font-bold sticky left-0 bg-indigo-900/20">Net Income</td>
            {cols.map((c, ci) => renderDataCols(actNetIncome(c.actualsMap), budNetIncome(c.forecastSummary), ci, isSplit, true))}
            {isSplit && renderDataCols(actNetIncome(actualsMap), budNetIncome(fs), 99, false, true)}
          </tr>
          <tr className="border-b border-gray-800/40">
            <td className="px-4 py-2 text-gray-400 sticky left-0 bg-gray-950">Savings Rate</td>
            {cols.map((c) => {
              const net = actNetIncome(c.actualsMap);
              const incTotal = actIncomeTotal(c.actualsMap);
              const aRate = incTotal !== 0 ? net / incTotal : 0;
              const bRate = c.forecastSummary.savingsRate;
              return renderPctCols(aRate, bRate);
            })}
            {isSplit && renderPctCols(actNetIncome(actualsMap) / (actIncomeTotal(actualsMap) || 1), fs.savingsRate)}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function renderDataCols(a: number, b: number, idx: number, isSplit: boolean, highlight = false) {
  const variance = a !== 0 || b !== 0 ? a - b : null;
  const aEmpty = a === 0, bEmpty = b === 0;
  const cls = `px-3 py-2 text-right font-mono text-xs whitespace-nowrap ${highlight ? 'text-indigo-200 font-bold' : ''}`;
  return (
    <>
      <td key={`a${idx}`} className={`${cls} ${isSplit ? 'border-l border-gray-800' : ''} ${aEmpty ? 'text-gray-700' : a < 0 ? 'text-red-400' : 'text-gray-300'}`}>
        {aEmpty ? '—' : formatCurrency(a)}
      </td>
      <td key={`b${idx}`} className={`${cls} ${bEmpty ? 'text-gray-700' : 'text-gray-500'}`}>
        {bEmpty ? '—' : formatCurrency(b)}
      </td>
      <VarCell key={`v${idx}`} value={variance} />
    </>
  );
}

function renderPctCols(a: number, b: number) {
  const variance = a - b;
  const good = variance >= 0;
  return (
    <>
      <td className="px-3 py-2 text-right font-mono text-xs text-gray-300">{formatPct(a)}</td>
      <td className="px-3 py-2 text-right font-mono text-xs text-gray-500">{formatPct(b)}</td>
      <td className={`px-3 py-2 text-right font-mono text-xs font-medium ${good ? 'text-emerald-400' : 'text-red-400'}`}>
        {variance >= 0 ? '+' : ''}{formatPct(variance)}
      </td>
    </>
  );
}

// ── Waterfall Chart ───────────────────────────────────────────────────────────

function WaterfallChart({ actualsMap, forecastSummary }: { actualsMap: Record<string, number>; forecastSummary: ForecastSummary }) {
  const aIncome = sumAccts(actualsMap, INCOME_ACCTS);
  const groups = EXPENSE_GROUP_DEFS.map(g => ({
    name: g.label.replace(' Expenses', '').replace('Mortgage/Rent ', ''),
    actuals: Math.abs(sumAccts(actualsMap, g.cats)),
    budget: g.cats.reduce((s, c) => s + (forecastSummary.byCategory[c] ?? 0), 0),
  }));
  const aNet = aIncome + sumAccts(actualsMap, ALL_EXPENSE_CATEGORIES);
  const bIncome = forecastSummary.netIncome;
  const bNet = forecastSummary.netSavings;

  // Build waterfall: invisible offset + visible bar
  let aRunning = aIncome;
  let bRunning = bIncome;

  const data = [
    { name: 'Income', aOff: 0, aVal: aIncome, bOff: 0, bVal: bIncome, type: 'income' },
    ...groups.map(g => {
      const entry = { name: g.name, aOff: aRunning - g.actuals, aVal: g.actuals, bOff: bRunning - g.budget, bVal: g.budget, type: 'expense' };
      aRunning -= g.actuals;
      bRunning -= g.budget;
      return entry;
    }),
    { name: 'Net', aOff: 0, aVal: aNet, bOff: 0, bVal: bNet, type: aNet >= 0 ? 'net-pos' : 'net-neg' },
  ];

  const typeColor: Record<string, string> = {
    income: '#10b981',
    expense: '#f87171',
    'net-pos': '#6366f1',
    'net-neg': '#f43f5e',
  };

  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-gray-300">Cash Flow Waterfall (Actuals)</h3>
        <div className="flex gap-4 text-xs text-gray-500">
          <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-emerald-500 inline-block" /> Income</span>
          <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-red-400 inline-block" /> Expense</span>
          <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-indigo-400 inline-block" /> Net</span>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
          <XAxis dataKey="name" tick={{ fill: '#6b7280', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} />
          <Tooltip
            contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 8, fontSize: 12 }}
            formatter={(val, name) => [formatCurrency(Number(val)), String(name)]}
            labelStyle={{ color: '#e5e7eb' }}
          />
          {/* Actuals waterfall */}
          <Bar dataKey="aOff" stackId="a" fill="transparent" legendType="none" />
          <Bar dataKey="aVal" stackId="a" name="Actuals" radius={[3, 3, 0, 0]}>
            {data.map((entry, i) => <Cell key={i} fill={typeColor[entry.type]} />)}
          </Bar>
          {/* Budget waterfall (lighter) */}
          <Bar dataKey="bOff" stackId="b" fill="transparent" legendType="none" />
          <Bar dataKey="bVal" stackId="b" name="Budget" radius={[3, 3, 0, 0]} opacity={0.4}>
            {data.map((entry, i) => <Cell key={i} fill={typeColor[entry.type]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <p className="text-xs text-gray-600 text-center mt-1">Solid = Actuals · Faded = Budget</p>
    </div>
  );
}

// ── Budget Variance View ──────────────────────────────────────────────────────

function BudgetVarianceView({ transactions, mappings, fMonths, eMonths }: {
  transactions: Transaction[];
  mappings: CategoryMappings;
  fMonths: ReturnType<typeof computeMonths>;
  eMonths: ReturnType<typeof computeExpenseMonths>;
}) {
  const now = new Date();
  const currentYear = fMonths[0]?.year ?? now.getFullYear();
  const [selectedMonths, setSelectedMonths] = useState<Set<number>>(() => new Set([now.getMonth() + 1]));
  const [splitByMonth, setSplitByMonth] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

  function toggleMonth(m: number) {
    setSelectedMonths(prev => {
      const next = new Set(prev);
      if (next.has(m)) { if (next.size > 1) next.delete(m); } else next.add(m);
      return next;
    });
  }

  const months = useMemo(() => [...selectedMonths].sort((a, b) => a - b), [selectedMonths]);

  const actualsMap = useMemo(() => buildActualsMap(transactions, mappings, currentYear, months), [transactions, mappings, currentYear, months]);
  const forecastSummary = useMemo(() => buildForecastSummary(fMonths, eMonths, months), [fMonths, eMonths, months]);

  const splitData = useMemo(() => {
    if (!splitByMonth || months.length <= 1) return undefined;
    return months.map(m => ({
      month: m,
      actualsMap: buildActualsMap(transactions, mappings, currentYear, [m]),
      forecastSummary: buildForecastSummary(fMonths, eMonths, [m]),
    }));
  }, [splitByMonth, months, transactions, mappings, currentYear, fMonths, eMonths]);

  function toggleGroup(key: string) {
    setExpandedGroups(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });
  }

  return (
    <div className="space-y-5">
      {/* Month selector */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex gap-1 flex-wrap">
          {MONTH_NAMES.map((name, i) => {
            const m = i + 1;
            const sel = selectedMonths.has(m);
            return (
              <button key={m} onClick={() => toggleMonth(m)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${sel ? 'bg-indigo-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-gray-200'}`}>
                {name}
              </button>
            );
          })}
        </div>
        <div className="flex gap-2 ml-auto">
          <button onClick={() => setSelectedMonths(new Set(Array.from({ length: 12 }, (_, i) => i + 1)))}
            className="px-2 py-1 text-xs text-gray-500 hover:text-gray-300">All</button>
          <button onClick={() => setSelectedMonths(new Set([now.getMonth() + 1]))}
            className="px-2 py-1 text-xs text-gray-500 hover:text-gray-300">Reset</button>
          {months.length > 1 && (
            <label className="flex items-center gap-1.5 text-xs text-gray-400 cursor-pointer ml-2">
              <input type="checkbox" checked={splitByMonth} onChange={e => setSplitByMonth(e.target.checked)}
                className="rounded border-gray-600 bg-gray-800 text-indigo-500" />
              Split by month
            </label>
          )}
        </div>
      </div>

      <VarianceTable
        actualsMap={actualsMap}
        forecastSummary={forecastSummary}
        splitMonths={splitData}
        expandedGroups={expandedGroups}
        onToggle={toggleGroup}
      />

      <WaterfallChart actualsMap={actualsMap} forecastSummary={forecastSummary} />
    </div>
  );
}

// ── KPI Cards ─────────────────────────────────────────────────────────────────

type KpiCardProps = { label: string; value: string; sub: string; delta?: number; invertDelta?: boolean; extra?: string };

function KpiCard({ label, value, sub, delta, invertDelta, extra }: KpiCardProps) {
  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-4 space-y-1">
      <p className="text-xs text-gray-500 uppercase tracking-wide">{label}</p>
      <p className="text-xl font-bold text-white">{value}</p>
      <p className="text-xs text-gray-500">{sub}</p>
      {delta !== undefined && <DeltaBadge value={delta} invert={invertDelta} />}
      {extra && <p className="text-xs text-gray-600 mt-1">{extra}</p>}
    </div>
  );
}

// ── Trends View ───────────────────────────────────────────────────────────────

type KpiKey = 'income' | 'expenses' | 'savings' | 'net';

const KPI_OPTIONS: { key: KpiKey; label: string; color: string }[] = [
  { key: 'income',   label: 'Total Income',   color: '#10b981' },
  { key: 'expenses', label: 'Total Expenses', color: '#f87171' },
  { key: 'net',      label: 'Net Income',     color: '#6366f1' },
  { key: 'savings',  label: 'Savings Rate',   color: '#f59e0b' },
];

function TrendsView({ transactions, mappings, fMonths, eMonths }: {
  transactions: Transaction[];
  mappings: CategoryMappings;
  fMonths: ReturnType<typeof computeMonths>;
  eMonths: ReturnType<typeof computeExpenseMonths>;
}) {
  const year = fMonths[0]?.year ?? new Date().getFullYear();
  const [selectedKpis, setSelectedKpis] = useState<Set<KpiKey>>(new Set(['income', 'expenses', 'net']));

  function toggleKpi(k: KpiKey) {
    setSelectedKpis(prev => { const n = new Set(prev); n.has(k) ? (n.size > 1 && n.delete(k)) : n.add(k); return n; });
  }

  // Per-month actuals
  const monthlyActuals = useMemo(() => {
    const maps: Record<number, Record<string, number>> = {};
    for (let m = 1; m <= 12; m++) {
      const map = buildActualsMap(transactions, mappings, year, [m]);
      if (Object.keys(map).length > 0) maps[m] = map;
    }
    return maps;
  }, [transactions, mappings, year]);

  const isSavings = (k: KpiKey) => k === 'savings';

  // Chart data
  const chartData = MONTH_NAMES.map((name, i) => {
    const m = i + 1;
    const fm = fMonths[i];
    const em = eMonths[i];
    const aMap = monthlyActuals[m];
    const hasActuals = !!aMap;

    const aIncome = hasActuals ? sumAccts(aMap, INCOME_ACCTS) : null;
    const aExpenses = hasActuals ? sumAccts(aMap, ALL_EXPENSE_CATEGORIES) : null;
    const aNet = (aIncome !== null && aExpenses !== null) ? aIncome + aExpenses : null;
    const aNetIncome = aIncome ?? 0;
    const aSavings = hasActuals && aNetIncome !== 0 ? (aNet! / aNetIncome) : null;

    return {
      name,
      actualsIncome: aIncome,
      forecastIncome: fm.netIncome,
      actualsExpenses: aExpenses !== null ? Math.abs(aExpenses) : null,
      forecastExpenses: em.totalExpenses,
      actualsNet: aNet,
      forecastNet: em.netSavings,
      actualsSavings: aSavings,
      forecastSavings: em.savingsRate,
    };
  });

  // YTD aggregates (months with actuals)
  const ytdMonths = Object.keys(monthlyActuals).map(Number);
  const ytdActuals = useMemo(() => buildActualsMap(transactions, mappings, year, ytdMonths.length ? ytdMonths : [0]), [transactions, mappings, year, ytdMonths]);
  const ytdForecast = useMemo(() => buildForecastSummary(fMonths, eMonths, ytdMonths.length ? ytdMonths : [1]), [fMonths, eMonths, ytdMonths]);

  const ytdIncome = sumAccts(ytdActuals, INCOME_ACCTS);
  const ytdExpenses = sumAccts(ytdActuals, ALL_EXPENSE_CATEGORIES);
  const ytdNet = ytdIncome + ytdExpenses;
  const ytdSavingsRate = ytdIncome !== 0 ? ytdNet / ytdIncome : 0;

  // Largest variance category
  const categoryVariances = ALL_EXPENSE_CATEGORIES.map(cat => {
    const a = ytdActuals[cat] ?? 0;
    const b = -(ytdForecast.byCategory[cat] ?? 0);
    return { cat, variance: a - b };
  }).sort((a, b) => Math.abs(b.variance) - Math.abs(a.variance));
  const largestCatVar = categoryVariances[0];

  // Largest month variance
  const monthVariances = Object.entries(monthlyActuals).map(([mStr, aMap]) => {
    const m = Number(mStr);
    const fs = buildForecastSummary(fMonths, eMonths, [m]);
    const aNet = sumAccts(aMap, INCOME_ACCTS) + sumAccts(aMap, ALL_EXPENSE_CATEGORIES);
    return { month: m, variance: aNet - fs.netSavings };
  }).sort((a, b) => Math.abs(b.variance) - Math.abs(a.variance));
  const largestMonthVar = monthVariances[0];

  const kpiData: Record<KpiKey, { actuals: (d: typeof chartData[0]) => number | null; forecast: (d: typeof chartData[0]) => number }> = {
    income: { actuals: d => d.actualsIncome, forecast: d => d.forecastIncome },
    expenses: { actuals: d => d.actualsExpenses, forecast: d => d.forecastExpenses },
    net: { actuals: d => d.actualsNet, forecast: d => d.forecastNet },
    savings: { actuals: d => d.actualsSavings, forecast: d => d.forecastSavings },
  };

  const fmtKpi = (k: KpiKey, v: number) => isSavings(k) ? formatPct(v) : formatCurrency(v);

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard
          label="YTD Savings Rate"
          value={formatPct(ytdSavingsRate)}
          sub={`Forecast: ${formatPct(ytdForecast.savingsRate)}`}
          delta={(ytdSavingsRate - ytdForecast.savingsRate) * 100}
        />
        <KpiCard
          label="YTD Total Income"
          value={formatCurrency(ytdIncome)}
          sub={`Forecast: ${formatCurrency(ytdForecast.netIncome)}`}
          delta={ytdIncome - ytdForecast.netIncome}
        />
        <KpiCard
          label="YTD Total Expenses"
          value={formatCurrency(Math.abs(ytdExpenses))}
          sub={`Forecast: ${formatCurrency(ytdForecast.totalExpenses)}`}
          delta={-(Math.abs(ytdExpenses) - ytdForecast.totalExpenses)}
          invertDelta
          extra={largestCatVar ? `Largest: ${largestCatVar.cat} (${formatCurrency(largestCatVar.variance)})` : undefined}
        />
        <KpiCard
          label="Net Income Variance"
          value={(ytdNet - ytdForecast.netSavings >= 0 ? '+' : '') + formatCurrency(ytdNet - ytdForecast.netSavings)}
          sub={`Actuals: ${formatCurrency(ytdNet)} · Forecast: ${formatCurrency(ytdForecast.netSavings)}`}
          delta={ytdNet - ytdForecast.netSavings}
          extra={largestMonthVar ? `Biggest month: ${MONTH_NAMES[largestMonthVar.month - 1]} (${formatCurrency(largestMonthVar.variance)})` : undefined}
        />
      </div>

      {/* KPI toggles */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs text-gray-500">Show:</span>
        {KPI_OPTIONS.map(({ key, label, color }) => (
          <button key={key} onClick={() => toggleKpi(key)}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${selectedKpis.has(key) ? 'text-white border-transparent' : 'border-gray-700 text-gray-500 hover:text-gray-300'}`}
            style={selectedKpis.has(key) ? { backgroundColor: color } : {}}
          >
            {label}
          </button>
        ))}
        <span className="text-xs text-gray-600 ml-2">Solid = Actuals · Dashed = Forecast</span>
      </div>

      {/* Line chart */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-4">
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
            <XAxis dataKey="name" tick={{ fill: '#6b7280', fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis
              tick={{ fill: '#6b7280', fontSize: 11 }} axisLine={false} tickLine={false}
              tickFormatter={v => {
                const k = [...selectedKpis][0];
                return k === 'savings' ? `${(v * 100).toFixed(0)}%` : `$${(v / 1000).toFixed(0)}k`;
              }}
            />
            <Tooltip
              contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 8, fontSize: 12 }}
              formatter={(val, name) => {
                const k = KPI_OPTIONS.find(o => String(name).toLowerCase().includes(o.label.toLowerCase().split(' ')[1] ?? ''))?.key ?? 'income';
                return [fmtKpi(k, Number(val)), String(name)];
              }}
              labelStyle={{ color: '#e5e7eb' }}
            />
            {KPI_OPTIONS.filter(o => selectedKpis.has(o.key)).map(({ key, label, color }) => {
              const kd = kpiData[key];
              return [
                <Line key={`a_${key}`} type="monotone" dataKey={(d) => kd.actuals(d)} name={`${label} (Actual)`}
                  stroke={color} strokeWidth={2} dot={{ r: 3, fill: color }} connectNulls={false} />,
                <Line key={`f_${key}`} type="monotone" dataKey={(d) => kd.forecast(d)} name={`${label} (Forecast)`}
                  stroke={color} strokeWidth={1.5} strokeDasharray="5 3" dot={false} />,
              ];
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ── Main DashboardTab ─────────────────────────────────────────────────────────

export function DashboardTab({ transactions, mappings, forecast, expenseSettings }: Props) {
  const [view, setView] = useState<'variance' | 'trends'>('variance');
  const currentYear = new Date().getFullYear();
  const [viewYear, setViewYear] = useState(currentYear);

  const fMonths = useMemo(() => computeMonths(forecast, viewYear, 1, 12), [forecast, viewYear]);
  const eMonths = useMemo(() => computeExpenseMonths(fMonths, expenseSettings), [fMonths, expenseSettings]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-semibold text-gray-100 mb-1">Dashboard</h2>
          <p className="text-sm text-gray-400">
            {transactions.length > 0
              ? `${transactions.filter(t => t.state === 'CLEARED').length.toLocaleString()} cleared transactions loaded`
              : 'Upload actuals in the Data tab for full comparison.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* View toggle */}
          <div className="flex gap-1 bg-gray-900 rounded-lg p-1 border border-gray-800">
            {([['variance', 'Budget Variance'], ['trends', 'Trends']] as const).map(([id, label]) => (
              <button key={id} onClick={() => setView(id)}
                className={`px-4 py-1.5 rounded text-sm font-medium transition-colors ${view === id ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-gray-200'}`}>
                {label}
              </button>
            ))}
          </div>
          {/* Year nav */}
          <div className="flex items-center gap-1">
            <button onClick={() => setViewYear(y => y - 1)} className="p-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white transition-colors">
              <ChevronDown className="w-4 h-4 rotate-90" />
            </button>
            <span className="text-sm font-semibold text-white w-14 text-center">{viewYear}</span>
            <button onClick={() => setViewYear(y => y + 1)} className="p-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white transition-colors">
              <ChevronDown className="w-4 h-4 -rotate-90" />
            </button>
          </div>
        </div>
      </div>

      {view === 'variance' && (
        <BudgetVarianceView transactions={transactions} mappings={mappings} fMonths={fMonths} eMonths={eMonths} />
      )}
      {view === 'trends' && (
        <TrendsView transactions={transactions} mappings={mappings} fMonths={fMonths} eMonths={eMonths} />
      )}
    </div>
  );
}
