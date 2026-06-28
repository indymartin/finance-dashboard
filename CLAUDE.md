# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Dev Commands

```bash
# Install dependencies
npm install

# Start dev server (kills stale node processes first if ports are occupied)
Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force
npm run dev

# Type check
npx tsc -b --noEmit

# Build for production
npm run build
```

Dev server runs at http://localhost:5173 (or next available port).

## Stack

- **React 18 + Vite + TypeScript** (strict mode via `tsc -b`)
- **Tailwind CSS v3** — dark theme, `bg-gray-950` base; use `node_modules/.bin/tailwindcss init -p` if re-initializing (npx fails in this environment)
- **Recharts** — BarChart (waterfall), LineChart (trends), ResponsiveContainer
- **SheetJS (xlsx)** — Excel parsing for actuals upload
- **lucide-react** — icons
- **localStorage** — settings persistence via `useLocalStorage` hook

## Architecture

### Data Flow

```
Excel upload → parseActuals() → Transaction[]
                                     ↓
                            CategoryMappings (user-defined)
                                     ↓
                    ActualsTab / DashboardTab aggregate by mapped model account

ForecastState ──→ computeMonths() → ComputedMonth[]
                                          ↓
ExpenseSettings ──→ computeExpenseMonths() → ComputedExpenseMonth[]
                                                   ↓
                                    ForecastTab / DashboardTab
```

### State Ownership (App.tsx)

| State | Persisted | Notes |
|-------|-----------|-------|
| `transactions` | No (`useState`) | Re-uploaded each session; too large for localStorage |
| `mappings` | Yes (`budget.mappings`) | `CategoryMappings` — actuals category → model account |
| `forecast` | Yes (`budget.forecast`) | `ForecastState` — salary/deductions/tax inputs |
| `expenseSettings` | Yes (`budget.expenseSettings`) | `ExpenseSettings` — savings rates + expense mix by year |

### Month Key Convention

All override records use `"YYYY-M"` string keys (e.g. `"2025-6"`), produced by `monthKey(year, month)` in `forecast.ts`. Never use zero-padded months.

### Two-Phase Forecast Computation

1. `computeMonths(state, startYear, startMonth, count)` → `ComputedMonth[]` (income side)
2. `computeExpenseMonths(incomeMonths, expenseSettings)` → `ComputedExpenseMonth[]` (expense side)

Available spend formula: `netIncome × (1 - savingsRate)` where `netIncome = taxableIncome - taxes` and `taxableIncome = monthlyIncome - (hsa + k401)`.

### Expense Group Structure

`EXPENSE_GROUPS` in `types.ts` is an **array of objects** (not a plain record). Each entry has `{ key, groupLabel, subtotalLabel, categories[] }`. The subtotals (`mortgageRentTotal`, `plannedTotal`, `unplannedTotal`, `onetimeTotal`) are **computed fields on `ComputedExpenseMonth`**, not user inputs — only leaf categories appear as mix inputs in SettingsTab.

### Fallback Behavior for Future Years

Both `resolveSavingsRate` and `resolveMixYear` use the most recently configured year ≤ the requested year. If no year is configured at all, savings rate defaults to 0 and mix is empty.

### Salary Growth

3% auto-applied each January unless a `salaryOverrides["YYYY-1"]` entry exists for that month. An override at any month sets the annual salary forward from that month.

### Category Mappings

`CategoryMappings = Record<string, string>` maps actuals category names → model account names. The sentinel value `'EXCLUDE'` removes a category from all calculations. Available model accounts: 4 income accounts + 14 expense leaf categories (see `MODEL_ACCOUNT_OPTIONS` in DataTab).

## Key Files

| File | Purpose |
|------|---------|
| `src/types.ts` | All interfaces, `EXPENSE_GROUPS`, `ALL_EXPENSE_CATEGORIES`, `INCOME_ACCOUNTS` |
| `src/utils/forecast.ts` | `computeMonths`, `computeExpenseMonths`, `monthKey`, `formatCurrency`, `formatPct` |
| `src/hooks/useLocalStorage.ts` | Generic localStorage persistence hook |
| `src/App.tsx` | Root; all persisted state lives here |
| `src/components/DataTab.tsx` | Actuals upload + dynamic category→model account mapping UI |
| `src/components/SettingsTab.tsx` | Income/deductions overrides + expense mix % inputs per year |
| `src/components/ForecastTab.tsx` | P&L output table (income + 4 expense groups + summary) |
| `src/components/ActualsTab.tsx` | Same P&L structure but computed from uploaded transactions |
| `src/components/DashboardTab.tsx` | Budget Variance (waterfall chart, expandable table) + Trends (line chart, KPI cards) |
| `src/utils/parseXlsx.ts` | `parseActuals(file)` — case-insensitive header normalization |

## Sign Convention

Actuals transactions follow standard personal finance export format: income = positive, expenses = negative. The P&L tables display these raw signs; net income = income + expenses (expenses reduce the total naturally).
