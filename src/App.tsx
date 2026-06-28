import { useState } from 'react';
import type { Transaction, CategoryMappings, ForecastState, ExpenseSettings, AppTab } from './types';
import { DataTab } from './components/DataTab';
import { SettingsTab } from './components/SettingsTab';
import { ForecastTab } from './components/ForecastTab';
import { DashboardTab } from './components/DashboardTab';
import { ActualsTab } from './components/ActualsTab';
import { useLocalStorage } from './hooks/useLocalStorage';
import { BarChart2, Database, Settings, TrendingUp, ClipboardList } from 'lucide-react';

const DEFAULT_FORECAST: ForecastState = {
  baseSalary: 0,
  salaryGrowthRate: 0.03,
  salaryOverrides: {},
  hsa: {},
  k401: {},
  taxRateOverrides: {},
  defaultTaxRate: 0.22,
};

const DEFAULT_EXPENSE_SETTINGS: ExpenseSettings = {
  savingsRates: {},
  expenseMix: {},
};

const TABS: { id: AppTab; label: string; Icon: React.FC<{ className?: string }> }[] = [
  { id: 'data', label: 'Data', Icon: Database },
  { id: 'settings', label: 'Settings', Icon: Settings },
  { id: 'forecast', label: 'Forecast', Icon: TrendingUp },
  { id: 'actuals', label: 'Actuals', Icon: ClipboardList },
  { id: 'dashboard', label: 'Dashboard', Icon: BarChart2 },
];

export default function App() {
  const [tab, setTab] = useState<AppTab>('data');

  // Transactions are NOT persisted (can be large, re-upload each session)
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  // Everything else persists across sessions
  const [mappings, setMappings] = useLocalStorage<CategoryMappings>('budget.mappings', {});
  const [forecast, setForecast] = useLocalStorage<ForecastState>('budget.forecast', DEFAULT_FORECAST);
  const [expenseSettings, setExpenseSettings] = useLocalStorage<ExpenseSettings>('budget.expenseSettings', DEFAULT_EXPENSE_SETTINGS);

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      <header className="border-b border-gray-800 bg-gray-950/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between h-14">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-5 h-5 text-indigo-400" />
            <span className="font-semibold text-gray-100">Budget Dashboard</span>
          </div>
          <nav className="flex gap-1">
            {TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`
                  flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors
                  ${tab === id ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'}
                `}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-8">
        {tab === 'data' && (
          <DataTab
            transactions={transactions}
            mappings={mappings}
            onTransactions={setTransactions}
            onMappings={setMappings}
          />
        )}
        {tab === 'settings' && (
          <SettingsTab
            forecast={forecast}
            expenseSettings={expenseSettings}
            onForecast={setForecast}
            onExpenseSettings={setExpenseSettings}
          />
        )}
        {tab === 'forecast' && (
          <ForecastTab forecast={forecast} expenseSettings={expenseSettings} />
        )}
        {tab === 'actuals' && (
          <ActualsTab transactions={transactions} mappings={mappings} />
        )}
        {tab === 'dashboard' && (
          <DashboardTab
            transactions={transactions}
            mappings={mappings}
            forecast={forecast}
            expenseSettings={expenseSettings}
          />
        )}
      </main>
    </div>
  );
}
