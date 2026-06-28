import { useState } from 'react';
import type { ForecastState, ExpenseSettings, ExpenseCategory } from '../types';
import { EXPENSE_GROUPS } from '../types';
import { monthKey, MONTH_NAMES, formatPct } from '../utils/forecast';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';

interface Props {
  forecast: ForecastState;
  expenseSettings: ExpenseSettings;
  onForecast: (f: ForecastState) => void;
  onExpenseSettings: (e: ExpenseSettings) => void;
}

function NumInput({
  value, placeholder, onChange, prefix, suffix, className = '',
}: {
  value: string; placeholder?: string; onChange: (v: string) => void;
  prefix?: string; suffix?: string; className?: string;
}) {
  return (
    <div className={`flex items-center bg-gray-800 border border-gray-700 rounded focus-within:border-indigo-500 ${className}`}>
      {prefix && <span className="pl-2 text-gray-500 text-xs select-none">{prefix}</span>}
      <input
        type="number"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-transparent px-2 py-1.5 text-xs text-right text-gray-200 focus:outline-none"
      />
      {suffix && <span className="pr-2 text-gray-500 text-xs select-none">{suffix}</span>}
    </div>
  );
}

function SectionHeader({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-4">
      <h3 className="text-base font-semibold text-gray-100">{title}</h3>
      {sub && <p className="text-xs text-gray-500 mt-0.5">{sub}</p>}
    </div>
  );
}

// ── Income Settings ───────────────────────────────────────────────────────────

function IncomeSettings({ forecast, onChange }: { forecast: ForecastState; onChange: (f: ForecastState) => void }) {
  const [viewYear, setViewYear] = useState(new Date().getFullYear());
  const months = Array.from({ length: 12 }, (_, i) => {
    const key = monthKey(viewYear, i + 1);
    return { key, label: MONTH_NAMES[i], month: i + 1 };
  });

  function setSalaryOverride(key: string, val: string) {
    const next = { ...forecast.salaryOverrides };
    const num = parseFloat(val);
    if (!val || isNaN(num)) delete next[key]; else next[key] = num;
    onChange({ ...forecast, salaryOverrides: next });
  }
  function setHsa(key: string, val: string) {
    const next = { ...forecast.hsa };
    const num = parseFloat(val);
    if (!val || isNaN(num)) delete next[key]; else next[key] = num;
    onChange({ ...forecast, hsa: next });
  }
  function setK401(key: string, val: string) {
    const next = { ...forecast.k401 };
    const num = parseFloat(val);
    if (!val || isNaN(num)) delete next[key]; else next[key] = num;
    onChange({ ...forecast, k401: next });
  }
  function setTaxOverride(key: string, val: string) {
    const next = { ...forecast.taxRateOverrides };
    const num = parseFloat(val);
    if (!val || isNaN(num)) delete next[key]; else next[key] = num / 100;
    onChange({ ...forecast, taxRateOverrides: next });
  }

  return (
    <div className="space-y-5">
      <SectionHeader title="Income & Deductions" sub="Global defaults apply every month unless overridden. Overrides persist from that month forward." />

      {/* Global defaults */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Base Annual Salary', value: forecast.baseSalary > 0 ? String(forecast.baseSalary) : '', prefix: '$', onChange: (v: string) => onChange({ ...forecast, baseSalary: parseFloat(v) || 0 }) },
          { label: 'Annual Growth Rate', value: String((forecast.salaryGrowthRate * 100).toFixed(1)), suffix: '%', onChange: (v: string) => onChange({ ...forecast, salaryGrowthRate: (parseFloat(v) || 0) / 100 }) },
          { label: 'Default Tax Rate', value: String((forecast.defaultTaxRate * 100).toFixed(1)), suffix: '%', onChange: (v: string) => onChange({ ...forecast, defaultTaxRate: (parseFloat(v) || 0) / 100 }) },
        ].map((f) => (
          <div key={f.label}>
            <label className="block text-xs text-gray-500 mb-1">{f.label}</label>
            <NumInput value={f.value} prefix={f.prefix} suffix={f.suffix} onChange={f.onChange} />
          </div>
        ))}
      </div>

      {/* Monthly overrides */}
      <div className="flex items-center gap-2 mb-2">
        <button onClick={() => setViewYear(y => y - 1)} className="p-1 rounded bg-gray-800 hover:bg-gray-700 text-gray-400"><ChevronLeft className="w-3.5 h-3.5" /></button>
        <span className="text-sm font-medium text-gray-300 w-12 text-center">{viewYear}</span>
        <button onClick={() => setViewYear(y => y + 1)} className="p-1 rounded bg-gray-800 hover:bg-gray-700 text-gray-400"><ChevronRight className="w-3.5 h-3.5" /></button>
        <span className="text-xs text-gray-600 ml-1">Monthly overrides — blank inherits from prior period</span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-800">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-gray-900 border-b border-gray-800">
              <th className="px-3 py-2.5 text-left text-gray-500 uppercase tracking-wide sticky left-0 bg-gray-900 min-w-[150px]">Override</th>
              {months.map(m => (
                <th key={m.key} className="px-2 py-2.5 text-center text-gray-500 uppercase tracking-wide min-w-[90px]">{m.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              {
                label: 'Annual Salary ($)',
                render: (m: typeof months[0]) => (
                  <NumInput
                    value={forecast.salaryOverrides[m.key] != null ? String(forecast.salaryOverrides[m.key]) : ''}
                    placeholder="—" prefix="$"
                    onChange={(v) => setSalaryOverride(m.key, v)}
                  />
                ),
              },
              {
                label: 'HSA ($/mo)',
                render: (m: typeof months[0]) => (
                  <NumInput
                    value={forecast.hsa[m.key] != null ? String(forecast.hsa[m.key]) : ''}
                    placeholder="0" prefix="$"
                    onChange={(v) => setHsa(m.key, v)}
                  />
                ),
              },
              {
                label: '401k ($/mo)',
                render: (m: typeof months[0]) => (
                  <NumInput
                    value={forecast.k401[m.key] != null ? String(forecast.k401[m.key]) : ''}
                    placeholder="0" prefix="$"
                    onChange={(v) => setK401(m.key, v)}
                  />
                ),
              },
              {
                label: 'Tax Rate (%)',
                render: (m: typeof months[0]) => (
                  <NumInput
                    value={forecast.taxRateOverrides[m.key] != null ? String((forecast.taxRateOverrides[m.key] * 100).toFixed(1)) : ''}
                    placeholder={formatPct(forecast.defaultTaxRate)} suffix="%"
                    onChange={(v) => setTaxOverride(m.key, v)}
                  />
                ),
              },
            ].map((row) => (
              <tr key={row.label} className="border-b border-gray-800/50 hover:bg-gray-900/30">
                <td className="px-3 py-1.5 text-gray-400 font-medium sticky left-0 bg-gray-950">{row.label}</td>
                {months.map(m => (
                  <td key={m.key} className="px-1.5 py-1.5">{row.render(m)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Expense Mix Settings ──────────────────────────────────────────────────────

function ExpenseMixSettings({ settings, onChange }: { settings: ExpenseSettings; onChange: (e: ExpenseSettings) => void }) {
  const currentYear = new Date().getFullYear();
  const mixYears = Object.keys(settings.expenseMix).map(Number).sort((a, b) => a - b);

  function addYear() {
    const nextYear = mixYears.length > 0 ? Math.max(...mixYears) + 1 : currentYear;
    const priorMix = mixYears.length > 0 ? { ...settings.expenseMix[Math.max(...mixYears)] } : {};
    const priorRate = mixYears.length > 0 ? (settings.savingsRates[Math.max(...mixYears)] ?? 0.10) : 0.10;
    onChange({
      ...settings,
      expenseMix: { ...settings.expenseMix, [nextYear]: priorMix },
      savingsRates: { ...settings.savingsRates, [nextYear]: priorRate },
    });
  }

  function removeYear(year: number) {
    const nextMix = { ...settings.expenseMix };
    const nextRates = { ...settings.savingsRates };
    delete nextMix[year];
    delete nextRates[year];
    onChange({ ...settings, expenseMix: nextMix, savingsRates: nextRates });
  }

  function setMix(year: number, cat: ExpenseCategory, val: string) {
    const num = parseFloat(val);
    const yearMix = { ...settings.expenseMix[year] };
    if (!val || isNaN(num)) delete yearMix[cat]; else yearMix[cat] = num;
    onChange({ ...settings, expenseMix: { ...settings.expenseMix, [year]: yearMix } });
  }

  function setSavingsRate(year: number, val: string) {
    const num = parseFloat(val);
    const next = { ...settings.savingsRates };
    if (!val || isNaN(num)) delete next[year]; else next[year] = num / 100;
    onChange({ ...settings, savingsRates: next });
  }

  function mixTotal(year: number): number {
    return Object.values(settings.expenseMix[year] ?? {}).reduce((s, v) => s + (v ?? 0), 0);
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <SectionHeader
          title="Expense Mix & Savings Rate"
          sub="Enter mix % per category for each year. Months flat-line the annual mix. Future years fall back to the most recent prior year."
        />
        <button
          onClick={addYear}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg transition-colors"
        >
          <Plus className="w-3.5 h-3.5" /> Add Year
        </button>
      </div>

      {mixYears.length === 0 && (
        <div className="border-2 border-dashed border-gray-800 rounded-xl p-8 text-center">
          <p className="text-gray-500 text-sm">No years configured. Click "Add Year" to start.</p>
        </div>
      )}

      {mixYears.map((year) => {
        const total = mixTotal(year);
        const isOver = total > 100.05;
        const isUnder = total < 99.95 && total > 0;

        return (
          <div key={year} className="rounded-xl border border-gray-800 overflow-hidden">
            {/* Year header */}
            <div className="flex items-center justify-between px-4 py-3 bg-gray-900 border-b border-gray-800">
              <div className="flex items-center gap-4">
                <span className="text-sm font-semibold text-white">{year}</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500">Savings Rate</span>
                  <NumInput
                    value={settings.savingsRates[year] != null ? String((settings.savingsRates[year] * 100).toFixed(1)) : ''}
                    placeholder="10.0" suffix="%" className="w-24"
                    onChange={(v) => setSavingsRate(year, v)}
                  />
                </div>
                <span className={`text-xs font-mono ${isOver ? 'text-red-400' : isUnder ? 'text-amber-400' : total > 0 ? 'text-emerald-400' : 'text-gray-600'}`}>
                  Mix total: {total.toFixed(1)}%
                  {isOver && ' ⚠ over 100%'}
                  {isUnder && ' ⚠ under 100%'}
                  {!isOver && !isUnder && total > 0 && ' ✓'}
                </span>
              </div>
              <button onClick={() => removeYear(year)} className="p-1 rounded hover:bg-gray-800 text-gray-600 hover:text-red-400 transition-colors">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Category mix — only leaf categories, no subtotal rows */}
            <div className="divide-y divide-gray-800/50">
              {EXPENSE_GROUPS.map((group) => {
                const groupTotal = group.categories.reduce(
                  (s, cat) => s + (settings.expenseMix[year]?.[cat as ExpenseCategory] ?? 0), 0
                );
                return (
                  <div key={group.key}>
                    <div className="px-4 py-2 bg-gray-900/40 flex items-center justify-between">
                      <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                        {group.groupLabel}
                      </span>
                      <span className="text-xs font-mono text-gray-600">
                        subtotal: {groupTotal.toFixed(1)}%
                      </span>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-0 divide-x divide-gray-800/30">
                      {group.categories.map((cat) => (
                        <div key={cat} className="px-3 py-2.5 flex items-center justify-between gap-2">
                          <span className="text-xs text-gray-400 truncate flex-1">{cat}</span>
                          <NumInput
                            value={settings.expenseMix[year]?.[cat as ExpenseCategory] != null
                              ? String(settings.expenseMix[year][cat as ExpenseCategory])
                              : ''}
                            placeholder="0" suffix="%" className="w-20 shrink-0"
                            onChange={(v) => setMix(year, cat as ExpenseCategory, v)}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Main Settings Tab ─────────────────────────────────────────────────────────

export function SettingsTab({ forecast, expenseSettings, onForecast, onExpenseSettings }: Props) {
  const [section, setSection] = useState<'income' | 'expenses'>('income');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-100 mb-1">Settings</h2>
          <p className="text-sm text-gray-400">Configure income parameters and expense mix. Changes reflect immediately in Forecast.</p>
        </div>
        <div className="flex gap-1 bg-gray-900 rounded-lg p-1 border border-gray-800">
          {([['income', 'Income & Deductions'], ['expenses', 'Expense Mix']] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setSection(id)}
              className={`px-4 py-1.5 rounded text-sm font-medium transition-colors ${section === id ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-gray-200'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {section === 'income' && (
        <IncomeSettings forecast={forecast} onChange={onForecast} />
      )}
      {section === 'expenses' && (
        <ExpenseMixSettings settings={expenseSettings} onChange={onExpenseSettings} />
      )}
    </div>
  );
}
