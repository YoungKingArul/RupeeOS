import React, {useEffect, useMemo, useState} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CreditCard,
  FileText,
  FolderArchive,
  Landmark,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  FinanceState,
  IngestionSource,
  ParsedTransaction,
  SpendCategory,
} from '../types/finance';
import {
  BUDGETABLE_CATEGORIES,
  buildMonthlySpendingSeries,
} from '../data/initialFinanceState';
import {
  formatINR,
  formatINRCompact,
  formatRelativeTime,
  formatShortDate,
  sourceLabel,
} from '../lib/formatters';

interface DashboardViewProps {
  state: FinanceState;
  onNavigateToImport: () => void;
  onUpdateBudget: (category: SpendCategory, limit: number | null) => void;
  onClearAllData: () => Promise<void>;
  onLoadSampleData: () => Promise<void>;
}

const SOURCE_FILTERS: Array<{id: 'all' | IngestionSource; label: string}> = [
  {id: 'all', label: 'All'},
  {id: 'pdf_statement', label: 'PDF / CSV'},
  {id: 'sms', label: 'SMS'},
  {id: 'whatsapp', label: 'WhatsApp'},
  {id: 'gpay', label: 'Google Pay'},
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  onNavigateToImport,
  onUpdateBudget,
  onClearAllData,
  onLoadSampleData,
}) => {
  const [selectedAccountMask, setSelectedAccountMask] = useState<string | null>(
    null,
  );
  const [sourceFilter, setSourceFilter] = useState<'all' | IngestionSource>(
    'all',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [chartMode, setChartMode] = useState<'spending' | 'comparison'>(
    'spending',
  );

  const monthlySeries = useMemo(
    () => buildMonthlySpendingSeries(state.transactions),
    [state.transactions],
  );

  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(
    monthlySeries[monthlySeries.length - 1]?.monthKey || '',
  );

  // Keep selected month synced when new transactions from a different month are imported
  useEffect(() => {
    const exists = monthlySeries.some((m) => m.monthKey === selectedMonthKey);
    if (!exists && monthlySeries.length > 0) {
      setSelectedMonthKey(monthlySeries[monthlySeries.length - 1].monthKey);
    }
  }, [monthlySeries, selectedMonthKey]);

  const [editingCategory, setEditingCategory] = useState<SpendCategory | null>(
    null,
  );
  const [editLimitValue, setEditLimitValue] = useState<string>('');
  const [showAddBudget, setShowAddBudget] = useState(false);
  const [newBudgetCategory, setNewBudgetCategory] =
    useState<SpendCategory>('Food & Dining');
  const [newBudgetLimit, setNewBudgetLimit] = useState<string>('5000');

  const isCompletelyEmpty =
    state.bankAccounts.length === 0 &&
    state.creditCards.length === 0 &&
    state.transactions.length === 0;

  const totalBankAssets = useMemo(
    () => state.bankAccounts.reduce((sum, acc) => sum + acc.balance, 0),
    [state.bankAccounts],
  );

  const totalCardOutstanding = useMemo(
    () =>
      state.creditCards.reduce((sum, cc) => sum + cc.currentOutstanding, 0),
    [state.creditCards],
  );

  const totalCreditLimit = useMemo(
    () => state.creditCards.reduce((sum, cc) => sum + cc.creditLimit, 0),
    [state.creditCards],
  );

  const netLiquidWorth = totalBankAssets - totalCardOutstanding;
  const creditUtilizationPct =
    totalCreditLimit > 0 ? (totalCardOutstanding / totalCreditLimit) * 100 : 0;

  const selectedMonthPoint =
    monthlySeries.find((m) => m.monthKey === selectedMonthKey) ||
    monthlySeries[monthlySeries.length - 1];

  const categoryBreakdown = useMemo(() => {
    const totals = new Map<string, number>();
    let monthTotal = 0;

    for (const txn of state.transactions) {
      if (txn.direction !== 'debit') continue;
      const d = new Date(txn.timestampIso);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (key !== selectedMonthPoint?.monthKey) continue;
      totals.set(txn.category, (totals.get(txn.category) || 0) + txn.amount);
      monthTotal += txn.amount;
    }

    return {
      total: monthTotal,
      byCategory: totals,
      items: Array.from(totals.entries())
        .map(([category, amount]) => ({
          category,
          amount,
          pct: monthTotal > 0 ? (amount / monthTotal) * 100 : 0,
        }))
        .sort((a, b) => b.amount - a.amount),
    };
  }, [state.transactions, selectedMonthPoint]);

  const activeBudgets = useMemo(
    () => state.categoryBudgets ?? {},
    [state.categoryBudgets],
  );

  const budgetRows = useMemo(() => {
    return BUDGETABLE_CATEGORIES.filter(
      (cat) =>
        typeof activeBudgets[cat] === 'number' && (activeBudgets[cat] ?? 0) > 0,
    ).map((category) => {
      const limit = activeBudgets[category] as number;
      const spent = categoryBreakdown.byCategory.get(category) || 0;
      const pct = limit > 0 ? (spent / limit) * 100 : 0;
      const remaining = limit - spent;
      const status: 'over' | 'warning' | 'healthy' =
        spent > limit ? 'over' : pct >= 80 ? 'warning' : 'healthy';
      return {category, limit, spent, pct, remaining, status};
    });
  }, [activeBudgets, categoryBreakdown.byCategory]);

  const unbudgetedCategories = useMemo(
    () =>
      BUDGETABLE_CATEGORIES.filter(
        (cat) => !activeBudgets[cat] || (activeBudgets[cat] ?? 0) <= 0,
      ),
    [activeBudgets],
  );

  const totalBudgetLimit = useMemo(
    () => budgetRows.reduce((sum, r) => sum + r.limit, 0),
    [budgetRows],
  );

  const totalBudgetSpent = useMemo(
    () => budgetRows.reduce((sum, r) => sum + r.spent, 0),
    [budgetRows],
  );

  const upiVolumeSelectedMonth = selectedMonthPoint?.upiVolume || 0;

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.transactions.filter((txn) => {
      if (selectedAccountMask && txn.accountMask !== selectedAccountMask) {
        return false;
      }
      if (sourceFilter !== 'all' && txn.source !== sourceFilter) {
        return false;
      }
      if (q) {
        const hay =
          `${txn.merchant} ${txn.bankName} ${txn.accountMask} ${txn.category} ${txn.rail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.transactions, selectedAccountMask, sourceFilter, searchQuery]);

  const handleToggleAccount = (mask: string) => {
    setSelectedAccountMask((prev) => (prev === mask ? null : mask));
  };

  const handleStartEditBudget = (
    category: SpendCategory,
    currentLimit: number,
  ) => {
    setEditingCategory(category);
    setEditLimitValue(String(Math.round(currentLimit)));
  };

  const handleSaveEditBudget = (category: SpendCategory) => {
    const parsed = Number.parseFloat(editLimitValue.replace(/[^0-9.]/g, ''));
    if (Number.isFinite(parsed) && parsed > 0) {
      onUpdateBudget(category, Math.round(parsed));
    }
    setEditingCategory(null);
  };

  const handleAddBudgetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseFloat(newBudgetLimit.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    onUpdateBudget(newBudgetCategory, Math.round(parsed));
    setShowAddBudget(false);
    setNewBudgetLimit('5000');
  };

  // Clean Empty State when user starts fresh or clears all data
  if (isCompletelyEmpty) {
    return (
      <div className="max-w-2xl mx-auto py-10 space-y-6">
        <div className="rounded-2xl bg-white border border-slate-200 p-8 sm:p-10 text-center space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
            <Landmark className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-xl font-bold text-slate-900">
              Your dashboard is clean and ready
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              Import a bank PDF statement (password-protected supported) or an
              Android SMS / WhatsApp backup file to populate your real balances,
              charts, and budgets.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onNavigateToImport}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-medium text-white hover:bg-emerald-500 transition-colors min-h-[46px]"
            >
              <FileText className="w-4 h-4" />
              <span>Upload Bank PDF Statement</span>
            </button>
            <button
              type="button"
              onClick={onNavigateToImport}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors min-h-[46px]"
            >
              <FolderArchive className="w-4 h-4 text-slate-600" />
              <span>Import SMS / WhatsApp Backup</span>
            </button>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => void onLoadSampleData()}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 underline"
            >
              Or load example Indian bank data to preview the layout
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Clear banner when viewing sample data */}
      {state.isSampleData && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
          <span>
            You are viewing <strong>sample demo data</strong>. Clear it to start
            fresh with your own bank statements or backups.
          </span>
          <button
            type="button"
            onClick={() => void onClearAllData()}
            className="rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800 transition-colors whitespace-nowrap shrink-0"
          >
            Clear Sample Data
          </button>
        </div>
      )}

      {/* 1. Total Money Summary */}
      <section aria-label="Total Money Summary">
        <div className="rounded-2xl bg-[#0F172A] text-white p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div>
              <p className="text-sm text-slate-400">
                Net Balance · {state.bankAccounts.length}{' '}
                {state.bankAccounts.length === 1 ? 'Bank' : 'Banks'} &amp;{' '}
                {state.creditCards.length}{' '}
                {state.creditCards.length === 1 ? 'Card' : 'Cards'}
              </p>
              <p className="mt-2 font-mono tabular-nums text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white">
                {formatINR(netLiquidWorth)}
              </p>
              <p className="mt-2 text-xs text-slate-400">
                Last updated {formatRelativeTime(state.lastSyncedIso)} · Saved
                privately on this device
              </p>
            </div>

            <button
              type="button"
              onClick={onNavigateToImport}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0 min-h-[44px] self-start lg:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Import Statement or Backup</span>
            </button>
          </div>

          <div className="mt-7 pt-6 border-t border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-xs text-slate-400">Total in Banks</p>
              <p className="mt-1 font-mono tabular-nums text-lg sm:text-xl font-semibold text-emerald-400">
                {formatINR(totalBankAssets)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Credit Card Dues</p>
              <p className="mt-1 font-mono tabular-nums text-lg sm:text-xl font-semibold text-rose-300">
                {formatINR(totalCardOutstanding)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">
                UPI Spend ({selectedMonthPoint?.label})
              </p>
              <p className="mt-1 font-mono tabular-nums text-lg sm:text-xl font-semibold text-white">
                {formatINR(upiVolumeSelectedMonth, false)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Card Credit Used</p>
              <p className="mt-1 font-mono tabular-nums text-lg sm:text-xl font-semibold text-white">
                {creditUtilizationPct.toFixed(1)}%
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Bank Account Cards */}
      {state.bankAccounts.length > 0 && (
        <section aria-label="Bank Accounts">
          <div className="flex items-baseline justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Bank Accounts
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tap an account to filter recent transactions
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {state.bankAccounts.map((acc) => {
              const isSelected = selectedAccountMask === acc.accountMask;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => handleToggleAccount(acc.accountMask)}
                  className={`text-left rounded-2xl p-5 transition-all bg-white border ${
                    isSelected
                      ? 'border-emerald-600 ring-2 ring-emerald-600/15'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-semibold shrink-0"
                        style={{backgroundColor: acc.accentHex}}
                      >
                        {acc.shortCode.slice(0, 2)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {acc.bankName}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {acc.accountLabel}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-xs text-slate-500 shrink-0">
                      {acc.accountMask}
                    </span>
                  </div>

                  <p className="mt-5 font-mono tabular-nums text-2xl font-bold text-slate-900">
                    {formatINR(acc.balance)}
                  </p>

                  <p className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500 truncate">
                    From {sourceLabel(acc.lastSource)} ·{' '}
                    {formatRelativeTime(acc.lastUpdatedIso)}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Monthly Spending Bar Graph + Category Breakdown */}
      <section
        aria-label="Monthly Spending Patterns"
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
      >
        <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Monthly Spending
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tap a month to see where your money went ·{' '}
                <span className="font-mono tabular-nums text-slate-700 font-medium">
                  {selectedMonthPoint?.label} {selectedMonthPoint?.year}:{' '}
                  {formatINR(selectedMonthPoint?.spending || 0, false)}
                </span>
              </p>
            </div>

            <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setChartMode('spending')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartMode === 'spending'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Spending
              </button>
              <button
                type="button"
                onClick={() => setChartMode('comparison')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartMode === 'comparison'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Income vs Spend
              </button>
            </div>
          </div>

          <div className="w-full h-[260px] mt-auto">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlySeries}
                margin={{top: 8, right: 8, left: -10, bottom: 0}}
                barCategoryGap="26%"
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E8F0"
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{fill: '#64748B', fontSize: 12}}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val: number) => formatINRCompact(val)}
                  tick={{
                    fill: '#64748B',
                    fontSize: 11,
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                />
                <Tooltip
                  cursor={{fill: '#F1F5F9'}}
                  content={({active, payload}) => {
                    if (!active || !payload?.length) return null;
                    const data = payload[0].payload;
                    return (
                      <div className="rounded-lg bg-slate-900 text-white px-3.5 py-2.5 text-xs shadow-lg">
                        <p className="font-semibold text-slate-200 mb-1">
                          {data.label} {data.year}
                        </p>
                        <p className="font-mono tabular-nums text-emerald-300">
                          Income: {formatINR(data.income, false)}
                        </p>
                        <p className="font-mono tabular-nums text-white mt-0.5">
                          Spent: {formatINR(data.spending, false)}
                        </p>
                      </div>
                    );
                  }}
                />
                {chartMode === 'comparison' && (
                  <Bar
                    dataKey="income"
                    name="Income"
                    fill="#CBD5E1"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                    onClick={(entry) => {
                      const payload = (entry as {payload?: {monthKey?: string}})
                        ?.payload;
                      if (payload?.monthKey) {
                        setSelectedMonthKey(payload.monthKey);
                      }
                    }}
                    className="cursor-pointer"
                  />
                )}
                <Bar
                  dataKey="spending"
                  name="Spending"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={chartMode === 'comparison' ? 28 : 42}
                  onClick={(entry) => {
                    const payload = (entry as {payload?: {monthKey?: string}})
                      ?.payload;
                    if (payload?.monthKey) {
                      setSelectedMonthKey(payload.monthKey);
                    }
                  }}
                  className="cursor-pointer"
                >
                  {monthlySeries.map((entry) => (
                    <Cell
                      key={entry.monthKey}
                      fill={
                        entry.monthKey === selectedMonthPoint?.monthKey
                          ? '#059669'
                          : '#94A3B8'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 flex flex-col">
          <div className="flex items-baseline justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900">
              {selectedMonthPoint?.label} Categories
            </h3>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              {formatINR(categoryBreakdown.total, false)}
            </span>
          </div>

          {categoryBreakdown.items.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-center py-8">
              <p className="text-xs text-slate-500">
                No spending recorded in {selectedMonthPoint?.label}.
              </p>
            </div>
          ) : (
            <div className="space-y-4 flex-1">
              {categoryBreakdown.items.slice(0, 6).map((row) => (
                <div key={row.category}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-800 truncate pr-2">
                      {row.category}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 shrink-0">
                      {formatINR(row.amount, false)} · {row.pct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                      style={{width: `${Math.max(4, row.pct)}%`}}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Category Spending Limits (Budgets) */}
      <section
        aria-label="Category Budgets"
        className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Monthly Budgets ({selectedMonthPoint?.label}{' '}
              {selectedMonthPoint?.year})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {budgetRows.length > 0 ? (
                <>
                  <span className="font-mono tabular-nums text-slate-700 font-medium">
                    {formatINR(totalBudgetSpent, false)}
                  </span>{' '}
                  spent of{' '}
                  <span className="font-mono tabular-nums text-slate-700 font-medium">
                    {formatINR(totalBudgetLimit, false)}
                  </span>{' '}
                  budgeted
                </>
              ) : (
                'Set monthly spending limits for categories you want to track'
              )}
            </p>
          </div>

          {unbudgetedCategories.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setNewBudgetCategory(unbudgetedCategories[0]);
                setShowAddBudget((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[40px] self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-600" />
              <span>{showAddBudget ? 'Cancel' : 'Add Budget'}</span>
            </button>
          )}
        </div>

        {showAddBudget && unbudgetedCategories.length > 0 && (
          <form
            onSubmit={handleAddBudgetSubmit}
            className="mt-5 pb-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-end gap-3"
          >
            <div className="flex-1 min-w-0">
              <label
                htmlFor="new-budget-category"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Category
              </label>
              <select
                id="new-budget-category"
                value={newBudgetCategory}
                onChange={(e) =>
                  setNewBudgetCategory(e.target.value as SpendCategory)
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-emerald-600 focus:outline-none min-h-[42px]"
              >
                {unbudgetedCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:w-48">
              <label
                htmlFor="new-budget-limit"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Monthly Limit (₹)
              </label>
              <input
                id="new-budget-limit"
                type="number"
                min="100"
                step="100"
                value={newBudgetLimit}
                onChange={(e) => setNewBudgetLimit(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono tabular-nums text-sm text-slate-900 focus:bg-white focus:border-emerald-600 focus:outline-none min-h-[42px]"
              />
            </div>

            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
            >
              Save Budget
            </button>
          </form>
        )}

        {budgetRows.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No monthly budgets set yet. Tap <strong>Add Budget</strong> to set a
            spending limit for Food, Groceries, Shopping, or Bills.
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-6">
            {budgetRows.map((row) => {
              const isEditing = editingCategory === row.category;
              const barColor =
                row.status === 'over'
                  ? 'bg-rose-600'
                  : row.status === 'warning'
                    ? 'bg-amber-500'
                    : 'bg-emerald-600';
              const statusText =
                row.status === 'over'
                  ? `Over by ${formatINR(Math.abs(row.remaining), false)}`
                  : row.status === 'warning'
                    ? `${formatINR(row.remaining, false)} left · Near limit`
                    : `${formatINR(row.remaining, false)} left`;
              const statusColor =
                row.status === 'over'
                  ? 'text-rose-700'
                  : row.status === 'warning'
                    ? 'text-amber-700'
                    : 'text-emerald-700';

              return (
                <div key={row.category} className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {row.category}
                      </p>
                      <p className={`text-xs mt-0.5 ${statusColor}`}>
                        {statusText}
                      </p>
                    </div>

                    {!isEditing && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleStartEditBudget(row.category, row.limit)
                          }
                          aria-label={`Edit ${row.category} limit`}
                          className="p-1.5 text-slate-400 hover:text-slate-900 rounded-md transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateBudget(row.category, null)}
                          aria-label={`Remove ${row.category} limit`}
                          className="p-1.5 text-slate-400 hover:text-rose-700 rounded-md transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="100"
                        step="100"
                        autoFocus
                        value={editLimitValue}
                        onChange={(e) => setEditLimitValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveEditBudget(row.category);
                          } else if (e.key === 'Escape') {
                            setEditingCategory(null);
                          }
                        }}
                        className="w-full rounded-lg border border-emerald-600 bg-white px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 focus:outline-none min-h-[36px]"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveEditBudget(row.category)}
                        aria-label="Save budget limit"
                        className="p-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCategory(null)}
                        aria-label="Cancel edit"
                        className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-baseline justify-between gap-2 text-xs font-mono tabular-nums">
                      <span className="font-semibold text-slate-900">
                        {formatINR(row.spent, false)}{' '}
                        <span className="font-normal text-slate-400">
                          / {formatINR(row.limit, false)}
                        </span>
                      </span>
                      <span className="text-slate-500">
                        {row.pct.toFixed(0)}%
                      </span>
                    </div>
                  )}

                  <div
                    role="progressbar"
                    aria-label={`${row.category} budget progress`}
                    aria-valuenow={Math.round(row.spent)}
                    aria-valuemin={0}
                    aria-valuemax={Math.round(row.limit)}
                    className="h-2 w-full rounded-full bg-slate-100 overflow-hidden"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{
                        width: `${Math.min(100, Math.max(row.spent > 0 ? 3 : 0, row.pct))}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Credit Cards */}
      {state.creditCards.length > 0 && (
        <section aria-label="Credit Cards">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-900">
              Credit Cards
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              Limit {formatINR(totalCreditLimit, false)}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {state.creditCards.map((card) => {
              const util =
                card.creditLimit > 0
                  ? (card.currentOutstanding / card.creditLimit) * 100
                  : 0;
              const isHighUtil = util >= 30;
              const isSelected = selectedAccountMask === card.cardMask;

              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleToggleAccount(card.cardMask)}
                  className={`text-left rounded-2xl bg-white border p-5 transition-all ${
                    isSelected
                      ? 'border-emerald-600 ring-2 ring-emerald-600/15'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CreditCard className="w-5 h-5 text-slate-700 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {card.issuer} {card.cardName}
                        </p>
                        <p className="text-xs text-slate-500">
                          Due {formatShortDate(card.dueDateIso)}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-xs text-slate-500 shrink-0">
                      {card.cardMask}
                    </span>
                  </div>

                  <div className="mt-5 flex items-baseline justify-between gap-2">
                    <p className="font-mono tabular-nums text-xl font-bold text-slate-900">
                      {formatINR(card.currentOutstanding)}
                    </p>
                    <p className="font-mono tabular-nums text-xs text-slate-500">
                      of {formatINRCompact(card.creditLimit)}
                    </p>
                  </div>

                  <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isHighUtil ? 'bg-amber-600' : 'bg-slate-900'
                      }`}
                      style={{width: `${Math.min(100, Math.max(2, util))}%`}}
                    />
                  </div>

                  <p className="mt-2.5 text-xs font-mono tabular-nums text-slate-500">
                    {util.toFixed(1)}% used · Min due{' '}
                    {formatINR(card.minimumDue, false)}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 6. Recent Transactions */}
      <section
        aria-label="Recent Transactions"
        className="rounded-2xl bg-white border border-slate-200 overflow-hidden"
      >
        <div className="p-5 sm:p-6 border-b border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Recent Transactions
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {filteredTransactions.length} entries shown
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search merchant, bank, category..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-600 focus:outline-none min-h-[40px]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {SOURCE_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSourceFilter(f.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    sourceFilter === f.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {selectedAccountMask && (
              <button
                type="button"
                onClick={() => setSelectedAccountMask(null)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:text-emerald-900"
              >
                <span>Account {selectedAccountMask}</span>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No transactions match this filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredTransactions.slice(0, 30).map((txn: ParsedTransaction) => {
              const isCredit = txn.direction === 'credit';
              const isBill = txn.direction === 'bill_due';

              return (
                <div
                  key={txn.id}
                  className="px-5 sm:px-6 py-4 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        isCredit
                          ? 'bg-emerald-50 text-emerald-700'
                          : isBill
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {isCredit ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {txn.merchant}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        <span>{txn.bankName}</span>{' '}
                        <span className="font-mono">{txn.accountMask}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{txn.category}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{sourceLabel(txn.source)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className={`font-mono tabular-nums text-sm font-semibold ${
                        isCredit
                          ? 'text-emerald-700'
                          : isBill
                            ? 'text-amber-700'
                            : 'text-slate-900'
                      }`}
                    >
                      {isCredit ? '+' : isBill ? 'Due ' : '-'}
                      {formatINR(txn.amount)}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-slate-400 mt-0.5">
                      {formatShortDate(txn.timestampIso)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
