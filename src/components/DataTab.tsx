import { useState, useMemo } from 'react';
import { FileUpload } from './FileUpload';
import { parseActuals } from '../utils/parseXlsx';
import type { Transaction, CategoryMappings } from '../types';
import { ALL_EXPENSE_CATEGORIES, EXPENSE_GROUPS } from '../types';
import { ChevronDown } from 'lucide-react';

interface Props {
  transactions: Transaction[];
  mappings: CategoryMappings;
  onTransactions: (t: Transaction[]) => void;
  onMappings: (m: CategoryMappings) => void;
}

const EXCLUDE = 'EXCLUDE';

// All selectable model accounts, grouped for the dropdown
const MODEL_ACCOUNT_OPTIONS: { group: string; accounts: string[] }[] = [
  { group: 'Income', accounts: ['Personal Income', 'Work Income', 'Interest Income', 'Income Deductions'] },
  ...EXPENSE_GROUPS.map((g) => ({ group: g.groupLabel, accounts: [...g.categories] })),
];

function MappingDropdown({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const isExcluded = value === EXCLUDE;
  const isMapped = value && value !== EXCLUDE;

  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`
          w-full appearance-none pl-3 pr-8 py-1.5 text-xs rounded-lg border cursor-pointer
          bg-gray-900 focus:outline-none focus:border-indigo-500 transition-colors
          ${isExcluded ? 'border-gray-700 text-gray-600 italic' : isMapped ? 'border-indigo-700 text-indigo-300' : 'border-gray-700 text-gray-500'}
        `}
      >
        <option value="">— unmapped —</option>
        <option value={EXCLUDE}>⊘ Exclude</option>
        {MODEL_ACCOUNT_OPTIONS.map((group) => (
          <optgroup key={group.group} label={group.group}>
            {group.accounts.map((acct) => (
              <option key={acct} value={acct}>{acct}</option>
            ))}
          </optgroup>
        ))}
      </select>
      <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-500 pointer-events-none" />
    </div>
  );
}

export function DataTab({ transactions, mappings, onTransactions, onMappings }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  async function handleActuals(file: File) {
    try {
      setError(null);
      const data = await parseActuals(file);
      onTransactions(data);
    } catch (e) {
      setError(`Failed to parse actuals: ${e}`);
    }
  }

  // Unique categories from transactions, sorted
  const allCategories = useMemo(() => {
    const cats = [...new Set(transactions.map((t) => t.category).filter(Boolean))].sort();
    return cats;
  }, [transactions]);

  const filteredCategories = useMemo(() =>
    allCategories.filter((c) => c.toLowerCase().includes(search.toLowerCase())),
    [allCategories, search]
  );

  // Auto-map: if a category exactly matches a model account name, pre-fill
  function autoMap() {
    const next = { ...mappings };
    for (const cat of allCategories) {
      if (!next[cat]) {
        const match = ALL_EXPENSE_CATEGORIES.find((a) => a.toLowerCase() === cat.toLowerCase());
        if (match) next[cat] = match;
      }
    }
    onMappings(next);
  }

  function clearAll() {
    const next: CategoryMappings = {};
    for (const cat of allCategories) next[cat] = '';
    onMappings(next);
  }

  // Stats
  const mappedCount = allCategories.filter((c) => mappings[c] && mappings[c] !== EXCLUDE).length;
  const excludedCount = allCategories.filter((c) => mappings[c] === EXCLUDE).length;
  const unmappedCount = allCategories.filter((c) => !mappings[c]).length;

  const cleared = transactions.filter((t) => t.state === 'CLEARED');

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-semibold text-gray-100 mb-1">Data</h2>
        <p className="text-sm text-gray-400">Upload your actuals export, then map categories to model accounts.</p>
      </div>

      {error && (
        <div className="bg-red-900/40 border border-red-700 rounded-lg px-4 py-3 text-red-300 text-sm">{error}</div>
      )}

      {/* Upload */}
      <FileUpload
        label="Actuals (Excel)"
        hint="Columns: account, state, postedOn, payee, usage, category, tags, notes, amount"
        loaded={transactions.length > 0}
        onFile={handleActuals}
      />

      {transactions.length > 0 && (
        <>
          {/* Summary stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Total Transactions', value: transactions.length },
              { label: 'Cleared', value: cleared.length },
              { label: 'Unique Categories', value: allCategories.length },
              { label: 'Unmapped', value: unmappedCount, warn: unmappedCount > 0 },
            ].map((s) => (
              <div key={s.label} className="bg-gray-900 rounded-xl p-4 border border-gray-800">
                <p className="text-xs text-gray-500 uppercase tracking-wide">{s.label}</p>
                <p className={`text-2xl font-bold mt-1 ${s.warn ? 'text-amber-400' : 'text-white'}`}>{s.value}</p>
              </div>
            ))}
          </div>

          {/* Category mapping */}
          <div>
            <div className="flex items-center justify-between mb-3 gap-3 flex-wrap">
              <div>
                <h3 className="text-sm font-semibold text-gray-200">Category Mapping</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  <span className="text-indigo-400">{mappedCount} mapped</span>
                  {' · '}
                  <span className="text-gray-500">{excludedCount} excluded</span>
                  {' · '}
                  <span className={unmappedCount > 0 ? 'text-amber-400' : 'text-gray-500'}>{unmappedCount} unmapped</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Search categories…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-1.5 text-xs text-gray-200 focus:outline-none focus:border-indigo-500 w-44"
                />
                <button
                  onClick={autoMap}
                  className="px-3 py-1.5 text-xs font-medium bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg border border-gray-700 transition-colors"
                >
                  Auto-map
                </button>
                <button
                  onClick={clearAll}
                  className="px-3 py-1.5 text-xs font-medium bg-gray-800 hover:bg-gray-700 text-gray-400 rounded-lg border border-gray-700 transition-colors"
                >
                  Clear all
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-gray-800 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-900 border-b border-gray-800">
                    <th className="px-4 py-2.5 text-left text-xs text-gray-500 uppercase tracking-wide font-medium w-1/2">Category (from actuals)</th>
                    <th className="px-4 py-2.5 text-left text-xs text-gray-500 uppercase tracking-wide font-medium">Model Account</th>
                    <th className="px-4 py-2.5 text-right text-xs text-gray-500 uppercase tracking-wide font-medium">Txns</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCategories.map((cat) => {
                    const txnCount = transactions.filter((t) => t.category === cat).length;
                    const val = mappings[cat] ?? '';
                    return (
                      <tr key={cat} className={`border-b border-gray-800/50 hover:bg-gray-900/40 ${val === EXCLUDE ? 'opacity-50' : ''}`}>
                        <td className="px-4 py-2 text-xs text-gray-300 font-medium">{cat}</td>
                        <td className="px-4 py-2">
                          <MappingDropdown
                            value={val}
                            onChange={(v) => onMappings({ ...mappings, [cat]: v })}
                          />
                        </td>
                        <td className="px-4 py-2 text-right text-xs text-gray-500 tabular-nums">{txnCount}</td>
                      </tr>
                    );
                  })}
                  {filteredCategories.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-4 py-6 text-center text-xs text-gray-600">No categories match "{search}"</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent transactions preview */}
          <div>
            <h3 className="text-sm font-medium text-gray-400 mb-3">Recent Transactions</h3>
            <div className="overflow-x-auto rounded-xl border border-gray-800">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-800 bg-gray-900">
                    {['Date', 'Payee', 'Category', 'Model Account', 'Amount', 'State'].map((h) => (
                      <th key={h} className="px-4 py-3 text-left text-xs text-gray-500 uppercase tracking-wide font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {transactions.slice(0, 50).map((t, i) => {
                    const mapped = mappings[t.category];
                    const isExcluded = mapped === EXCLUDE;
                    return (
                      <tr key={i} className={`border-b border-gray-800/50 hover:bg-gray-900/50 ${isExcluded ? 'opacity-40' : ''}`}>
                        <td className="px-4 py-2.5 text-gray-400 whitespace-nowrap">{t.postedOn}</td>
                        <td className="px-4 py-2.5 text-gray-200 max-w-[180px] truncate">{t.payee}</td>
                        <td className="px-4 py-2.5 text-gray-400">{t.category}</td>
                        <td className="px-4 py-2.5">
                          {isExcluded ? (
                            <span className="text-gray-600 italic text-xs">excluded</span>
                          ) : mapped ? (
                            <span className="text-indigo-300 text-xs">{mapped}</span>
                          ) : (
                            <span className="text-amber-600 italic text-xs">unmapped</span>
                          )}
                        </td>
                        <td className={`px-4 py-2.5 font-mono font-medium text-xs ${t.amount < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                          {t.amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={`text-xs px-2 py-0.5 rounded-full ${t.state === 'CLEARED' ? 'bg-emerald-900/50 text-emerald-300' : 'bg-yellow-900/50 text-yellow-300'}`}>
                            {t.state}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {transactions.length > 50 && (
                <p className="text-center text-xs text-gray-600 py-3">Showing 50 of {transactions.length} transactions</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
