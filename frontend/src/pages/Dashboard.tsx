import React, { useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PieChart as PieIcon,
  Sparkles,
  LogOut,
  Plus,
  ShieldAlert,
  Trash2,
  Pencil,
  Check,
  Key,
  Download,
  Upload,
  Target,
  Search,
  Landmark,
  Bot,
  Settings,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  ReceiptText,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { WealthDashboard } from '../components/WealthDashboard';
import { HybridRagChat } from '../components/HybridRagChat';
import { ProfileTaxSettings } from '../components/ProfileTaxSettings';
import { FinoraLogo } from '../components/FinoraLogo';
import {
  SNAPPY_EASE,
  TabPanelTransition,
  NavPillIndicator,
  BentoStagger,
  BentoCard,
  StatsCard,
  FeedbackBanner,
  QuickPopover,
} from '../components/MotionPrimitives';

interface Transaction {
  id: number;
  amount: number;
  title: string;
  category: string;
  type: string;
  date: string;
}
interface Budget {
  id: number;
  category: string;
  monthly_limit: number;
}
type CashFlowRange = '7D' | '1M' | '3M' | '1Y' | '5Y' | '10Y';

const RANGE_OPTIONS: { id: CashFlowRange; label: string; title: string }[] = [
  { id: '7D', label: '1/4 Mo', title: '7 Days (1/4 Month)' },
  { id: '1M', label: '1M', title: '1 Month' },
  { id: '3M', label: '1Q', title: '3 Months (1 Quarter)' },
  { id: '1Y', label: '1Y', title: '1 Year' },
  { id: '5Y', label: '5Y', title: '5 Years' },
  { id: '10Y', label: '10Y', title: '10 Years' },
];

const EXPENSE_CATEGORIES = ['Food', 'Transport', 'Housing', 'Subscriptions', 'Debt', 'Tax', 'General'];
const INCOME_CATEGORIES = ['Salary', 'Investment', 'Other'];
const CURRENCIES = ['BDT', 'USD', 'EUR', 'GBP'];
const CHART_COLORS = ['#0D9488', '#0284C7', '#10B981', '#F59E0B', '#6366F1'];

export default function Dashboard() {
  const { logout } = useAuth();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<'overview' | 'wealth' | 'rag' | 'settings'>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [cashFlowRange, setCashFlowRange] = useState<CashFlowRange>('1M');
  const [form, setForm] = useState({
    title: '',
    amount: '',
    category: 'Food',
    type: 'EXPENSE',
    date: new Date().toISOString().split('T')[0],
  });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [filter, setFilter] = useState({
    type: 'ALL',
    search: '',
    month: new Date().toISOString().slice(0, 7),
  });
  const [budgetForm, setBudgetForm] = useState({ category: 'Food', limit: '' });
  const [banner, setBanner] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const [aiInsight, setAiInsight] = useState<string>('');
  const [aiProviderUsed, setAiProviderUsed] = useState<string>('');
  const [loadingAi, setLoadingAi] = useState<boolean>(false);
  const [showKeySettings, setShowKeySettings] = useState<boolean>(false);
  const [savedAiKey, setSavedAiKey] = useState<string>(() => localStorage.getItem('finora_ai_key') || '');
  const [savedAiProvider, setSavedAiProvider] = useState<'groq' | 'gemini'>(
    () => (localStorage.getItem('finora_ai_provider') as 'groq' | 'gemini') || 'groq'
  );
  const [keyInput, setKeyInput] = useState<string>(savedAiKey);
  const [providerInput, setProviderInput] = useState<'groq' | 'gemini'>(savedAiProvider);

  const flashBanner = (type: 'error' | 'success', text: string) => {
    setBanner({ type, text });
    window.setTimeout(() => {
      setBanner((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  const { data: userProfile } = useQuery({
    queryKey: ['me'],
    queryFn: async () => (await api.get('/me')).data,
    retry: 1,
  });
  const {
    data: transactions = [],
    isLoading,
    isError: isTxError,
    error: txError,
    refetch: refetchTransactions,
  } = useQuery<Transaction[]>({
    queryKey: ['transactions'],
    queryFn: async () => (await api.get('/transactions')).data,
    retry: 1,
  });
  const { data: budgets = [] } = useQuery<Budget[]>({
    queryKey: ['budgets'],
    queryFn: async () => (await api.get('/budgets')).data,
    retry: 1,
  });

  const resetForm = () => {
    setForm({
      title: '',
      amount: '',
      category: 'Food',
      type: 'EXPENSE',
      date: new Date().toISOString().split('T')[0],
    });
    setEditingId(null);
  };

  const mutTx = useMutation({
    mutationFn: async (data: any) =>
      editingId ? api.put(`/transactions/${editingId}`, data) : api.post('/transactions', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      flashBanner('success', editingId ? 'Transaction updated.' : 'Transaction added.');
      resetForm();
    },
    onError: (err: any) => {
      flashBanner('error', err?.response?.data?.detail || 'Failed to save transaction.');
    },
  });

  const delTx = useMutation({
    mutationFn: async (id: number) => api.delete(`/transactions/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      flashBanner('success', 'Transaction removed.');
    },
    onError: (err: any) => {
      flashBanner('error', err?.response?.data?.detail || 'Could not delete transaction.');
    },
  });

  const mutCurrency = useMutation({
    mutationFn: async (c: string) => api.put('/me/currency', { currency: c }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  });

  const mutBudget = useMutation({
    mutationFn: async (data: any) => api.put('/budgets', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      setBudgetForm({ ...budgetForm, limit: '' });
      flashBanner('success', 'Monthly budget saved.');
    },
    onError: (err: any) => {
      flashBanner('error', err?.response?.data?.detail || 'Failed to update budget.');
    },
  });

  const mutBulk = useMutation({
    mutationFn: async (data: any) => api.post('/transactions/bulk', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      flashBanner('success', 'CSV transactions imported.');
    },
    onError: () => flashBanner('error', 'CSV import failed. Check column format.'),
  });

  const handleTypeChange = (newType: string) => {
    const valid = newType === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    setForm({
      ...form,
      type: newType,
      category: valid.includes(form.category) ? form.category : valid[0],
    });
  };

  const quickPresetForm = (presetType: 'INCOME' | 'EXPENSE') => {
    setActiveTab('overview');
    handleTypeChange(presetType);
    window.setTimeout(() => {
      titleInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      titleInputRef.current?.focus();
    }, 90);
  };

  const handleEditClick = (tx: Transaction) => {
    const isInc = tx.type?.toUpperCase().includes('INCOME');
    setForm({
      title: tx.title,
      amount: tx.amount.toString(),
      category: tx.category,
      type: isInc ? 'INCOME' : 'EXPENSE',
      date: tx.date.split('T')[0],
    });
    setEditingId(tx.id);
    window.setTimeout(() => {
      titleInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      titleInputRef.current?.focus();
    }, 70);
  };

  const handleCsvImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const lines = (evt.target?.result as string).split('\n').filter((l) => l.trim());
      const newTxs = lines
        .slice(1)
        .map((l) => {
          const [date, title, amount, category, type] = l.split(',');
          return {
            date: date ? new Date(date).toISOString() : new Date().toISOString(),
            title,
            amount: parseFloat(amount),
            category,
            type: type?.trim(),
          };
        })
        .filter((t) => !isNaN(t.amount) && t.title);
      if (newTxs.length) mutBulk.mutate({ transactions: newTxs });
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCsvExport = () => {
    const csv = ['Date,Title,Amount,Category,Type\n']
      .concat(
        filteredTransactions.map(
          (t) => `${t.date.split('T')[0]},${t.title},${t.amount},${t.category},${t.type}`
        )
      )
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `finora_ai_${cashFlowRange.toLowerCase()}_export.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const fetchAiInsight = React.useCallback(async () => {
    setLoadingAi(true);
    try {
      const headers: Record<string, string> = {};
      if (savedAiKey) {
        headers['X-AI-Key'] = savedAiKey;
        headers['X-AI-Provider'] = savedAiProvider;
      }
      const res = await api.get(`/insights?month=${filter.month}`, { headers });
      setAiInsight(res.data.insight);
      setAiProviderUsed(res.data.provider || '');
    } catch (error: any) {
      const errMsg = error.response?.data?.detail || 'Network error connecting to AI.';
      setAiInsight(errMsg);
      setAiProviderUsed('');
    }
    setLoadingAi(false);
  }, [filter.month, savedAiKey, savedAiProvider]);

  React.useEffect(() => {
    const monthCount = transactions.filter((t) => t.date.startsWith(filter.month)).length;
    if (monthCount >= 3) {
      fetchAiInsight();
    } else {
      setAiInsight('');
      setAiProviderUsed('');
    }
  }, [filter.month, transactions.length, fetchAiInsight]);

  const activeCurrency = userProfile?.currency || 'BDT';
  const fmt = (amt: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: activeCurrency }).format(amt);
  const fmtCompact = (amt: number) =>
    new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(amt);
  const isIncome = (type: string) => type?.toUpperCase().includes('INCOME');

  const [anchorYearStr, anchorMonthStr] = filter.month.split('-');
  const anchorYear = parseInt(anchorYearStr, 10) || new Date().getUTCFullYear();
  const anchorMonthIdx = (parseInt(anchorMonthStr, 10) || new Date().getUTCMonth() + 1) - 1;

  const endDate = new Date(Date.UTC(anchorYear, anchorMonthIdx + 1, 0, 23, 59, 59, 999));
  let startDate = new Date(Date.UTC(anchorYear, anchorMonthIdx, 1, 0, 0, 0, 0));

  if (cashFlowRange === '7D') {
    startDate = new Date(Date.UTC(anchorYear, anchorMonthIdx + 1, 0 - 6, 0, 0, 0, 0));
  } else if (cashFlowRange === '3M') {
    startDate = new Date(Date.UTC(anchorYear, anchorMonthIdx - 2, 1, 0, 0, 0, 0));
  } else if (cashFlowRange === '1Y') {
    startDate = new Date(Date.UTC(anchorYear, anchorMonthIdx - 11, 1, 0, 0, 0, 0));
  } else if (cashFlowRange === '5Y') {
    startDate = new Date(Date.UTC(anchorYear - 4, 0, 1, 0, 0, 0, 0));
  } else if (cashFlowRange === '10Y') {
    startDate = new Date(Date.UTC(anchorYear - 9, 0, 1, 0, 0, 0, 0));
  }

  const rangeTxs = transactions.filter((t) => {
    const d = new Date(t.date);
    return d >= startDate && d <= endDate;
  });

  const currentMonthTxs = transactions.filter((t) => t.date.startsWith(filter.month));
  const income = rangeTxs.filter((t) => isIncome(t.type)).reduce((acc, t) => acc + Number(t.amount), 0);
  const expense = rangeTxs.filter((t) => !isIncome(t.type)).reduce((acc, t) => acc + Number(t.amount), 0);
  const netFlow = income - expense;
  const savingsRate = income > 0 ? Math.round(((income - expense) / income) * 1000) / 10 : 0;

  const filteredTransactions = rangeTxs.filter((t) => {
    if (filter.type !== 'ALL' && (filter.type === 'INCOME') !== isIncome(t.type)) return false;
    if (filter.search && !t.title.toLowerCase().includes(filter.search.toLowerCase())) return false;
    return true;
  });

  const monthlySpentByCategory = currentMonthTxs
    .filter((t) => !isIncome(t.type))
    .reduce((acc: any, t) => {
      acc[t.category] = (acc[t.category] || 0) + Number(t.amount);
      return acc;
    }, {});

  const rangeSpentByCategory = rangeTxs
    .filter((t) => !isIncome(t.type))
    .reduce((acc: Record<string, number>, t) => {
      acc[t.category] = (acc[t.category] || 0) + Number(t.amount);
      return acc;
    }, {});

  const sortedCategories = Object.entries(rangeSpentByCategory).sort((a, b) => b[1] - a[1]);
  const topCategories = sortedCategories.slice(0, 4);
  const otherTotal = sortedCategories.slice(4).reduce((sum, [, val]) => sum + val, 0);
  const groupedCategories =
    otherTotal > 0 ? [...topCategories, ['Other', otherTotal] as [string, number]] : topCategories;

  const breakdownData = groupedCategories.map(([name, value], i) => ({
    name,
    value,
    color: CHART_COLORS[i % CHART_COLORS.length],
  }));

  const flowBuckets: Record<string, { sortKey: string; date: string; INCOME: number; EXPENSE: number }> = {};
  rangeTxs.forEach((t) => {
    const d = new Date(t.date);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const day = d.getUTCDate();

    let sortKey = '';
    let label = '';

    if (cashFlowRange === '7D' || cashFlowRange === '1M') {
      sortKey = `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    } else if (cashFlowRange === '3M' || cashFlowRange === '1Y') {
      sortKey = `${y}-${String(m + 1).padStart(2, '0')}`;
      label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
    } else if (cashFlowRange === '5Y') {
      const q = Math.floor(m / 3) + 1;
      sortKey = `${y}-Q${q}`;
      label = `${y} Q${q}`;
    } else {
      sortKey = `${y}`;
      label = `${y}`;
    }

    if (!flowBuckets[sortKey]) {
      flowBuckets[sortKey] = { sortKey, date: label, INCOME: 0, EXPENSE: 0 };
    }
    flowBuckets[sortKey][isIncome(t.type) ? 'INCOME' : 'EXPENSE'] += Number(t.amount);
  });

  const cashFlowData = Object.values(flowBuckets).sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  const rangeBadgeLabel =
    cashFlowRange === '1M'
      ? filter.month
      : `${RANGE_OPTIONS.find((r) => r.id === cashFlowRange)?.title} ending ${filter.month}`;

  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const displayName = userProfile?.name?.split(' ')[0] || 'Faiyaz';

  const navItems = [
    { id: 'overview', label: 'Overview', icon: Wallet },
    { id: 'wealth', label: 'Wealth & Loans', icon: Landmark },
    { id: 'rag', label: 'Hybrid AI Analyst', icon: Bot },
    { id: 'settings', label: 'Profile & Tax', icon: Settings },
  ] as const;

  React.useEffect(() => {
    if ((txError as any)?.response?.status === 401) {
      queryClient.clear();
      logout();
    }
  }, [txError, queryClient, logout]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-cyan-50 font-medium">
        <span className="inline-block w-2.5 h-2.5 rounded-full bg-cyan-300 animate-ping mr-3" />
        Syncing Financial Ledger...
      </div>
    );
  }

  if (isTxError) {
    const detail =
      (txError as any)?.response?.data?.detail ||
      'Cannot reach FastAPI server. Check your backend connection.';
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="glass-card rounded-3xl p-7 max-w-md w-full text-center space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900">Ledger Sync Interrupted</h2>
          <p className="text-xs font-medium text-slate-700 leading-relaxed">{detail}</p>
          <div className="flex items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => refetchTransactions()}
              className="px-4 py-2 rounded-full bg-[#1e242b] !text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
            >
              Retry Sync
            </button>
            <button
              type="button"
              onClick={() => {
                queryClient.clear();
                logout();
              }}
              className="ios-liquid-glass-bar px-4 py-2 rounded-full text-xs font-bold text-slate-900 cursor-pointer"
            >
              Back to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Global Toast / Error Feedback Banner */}
      <div className="fixed top-4 right-4 z-50 w-full max-w-sm pointer-events-none">
        <FeedbackBanner
          message={banner?.text}
          type={banner?.type || 'info'}
          className={`pointer-events-auto px-4 py-3 rounded-2xl text-xs font-bold backdrop-blur-xl border shadow-xl ${
            banner?.type === 'error'
              ? 'bg-rose-50/95 border-rose-200 text-rose-800'
              : 'bg-emerald-50/95 border-emerald-200 text-emerald-800'
          }`}
        />
      </div>

      {/* Mobile Top Bar */}
      <div className="lg:hidden flex items-center justify-between px-4 py-3.5 oceanic-sidebar border-b border-white/15 sticky top-0 z-30">
        <FinoraLogo variant="lockup" theme="dark" size="sm" />
        <button
          type="button"
          onClick={() => setMobileNavOpen(!mobileNavOpen)}
          className="p-2 rounded-xl bg-white/15 text-white"
          aria-label="Toggle Menu"
        >
          {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Deep Oceanic-Teal Left Sidebar */}
      <aside
        className={`${
          mobileNavOpen
            ? 'fixed inset-0 z-50 flex oceanic-sidebar-mobile-open overflow-y-auto'
            : 'hidden lg:flex'
        } lg:w-60 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen flex-col justify-between oceanic-sidebar p-4 text-white`}
      >
        <div>
          {/* Workspace Brand */}
          <div className="flex items-center justify-between px-2 py-2 mb-6">
            <FinoraLogo
              variant="lockup"
              theme="dark"
              size="md"
              subtitle="Wealth & Hybrid RAG"
            />
            {mobileNavOpen && (
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="lg:hidden p-1.5 rounded-lg bg-white/15 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Primary Navigation */}
          <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-cyan-100/45 mb-2">
            Navigation
          </p>
          <nav aria-label="Sidebar Workspace" className="space-y-1">
            {navItems.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    setMobileNavOpen(false);
                  }}
                  className={`relative isolate w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs transition-colors cursor-pointer ${
                    active
                      ? '!text-white font-bold'
                      : '!text-cyan-50/85 font-semibold hover:!text-white hover:bg-white/10'
                  }`}
                >
                  {active && (
                    <NavPillIndicator
                      layoutId="activeSidebarNavPill"
                      className="ios-liquid-glass-pill rounded-xl"
                    />
                  )}
                  <Icon
                    className={`relative z-10 w-4 h-4 shrink-0 ${
                      active ? 'text-cyan-300' : 'text-cyan-200/75'
                    }`}
                  />
                  <span className="relative z-10 truncate">{label}</span>
                </button>
              );
            })}
          </nav>

          {/* System / Admin Section */}
          {userProfile?.is_admin && (
            <div className="mt-6">
              <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-cyan-100/45 mb-2">
                Administration
              </p>
              <Link
                to="/admin"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-teal-100 bg-white/10 hover:bg-white/15 border border-white/15 transition-colors"
              >
                <ShieldAlert className="w-4 h-4 text-teal-300 shrink-0" />
                <span>Admin Moderation</span>
              </Link>
            </div>
          )}
        </div>

        {/* Bottom Sidebar Controls: Currency + Profile + Logout */}
        <div className="space-y-3 pt-4 border-t border-white/15">
          <div className="flex items-center justify-between px-2">
            <span className="text-[11px] font-medium text-cyan-100/75">Currency</span>
            <select
              aria-label="Currency"
              value={activeCurrency}
              onChange={(e) => mutCurrency.mutate(e.target.value)}
              className="bg-white/15 border border-white/25 text-white text-xs font-bold rounded-lg px-2.5 py-1 cursor-pointer focus:outline-none"
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c} className="bg-slate-900 text-white">
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="p-2.5 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('settings');
                setMobileNavOpen(false);
              }}
              title="Open Profile & Tax Settings"
              className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-85 transition-opacity cursor-pointer"
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-teal-200 to-cyan-300 flex items-center justify-center text-xs font-extrabold text-slate-900 shrink-0">
                {displayName.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  {userProfile?.name || 'Finora AI User'}
                </p>
                <p className="text-[10px] text-cyan-100/75 truncate">
                  {userProfile?.is_master_admin
                    ? 'Master Admin'
                    : userProfile?.is_admin
                    ? 'Admin'
                    : 'Personal Ledger'}
                </p>
              </div>
            </button>

            <motion.button
              whileTap={{ scale: 0.94 }}
              onClick={() => {
                queryClient.clear();
                logout();
              }}
              title="Logout"
              className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/80 text-white transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
            </motion.button>
          </div>
        </div>
      </aside>

      {/* Main Light Frosted Glass Workspace Canvas */}
      <main className="flex-1 min-w-0 p-3 sm:p-5 lg:p-5">
        <div className="liquid-light-workspace rounded-3xl p-4 sm:p-6 min-h-[calc(100vh-2.5rem)]">
          {/* Compact Unified Header: Greeting on Left | Month Switcher + Add Income/Expense on Right */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 mb-5 border-b border-slate-900/10">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                  {timeGreeting}, {displayName}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-600/12 text-teal-800 border border-teal-600/20">
                  {rangeBadgeLabel}
                </span>
              </div>
              <p className="text-xs font-medium text-slate-600 mt-0.5">
                Cash flow intelligence, wealth tracking, and Hybrid RAG document analytics.
              </p>
            </div>

            {/* Right Quick Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="ios-liquid-glass-bar inline-flex items-center gap-1 rounded-full px-2 py-1">
                <button
                  type="button"
                  aria-label="Previous Month"
                  onClick={() => {
                    const d = new Date(filter.month + '-01');
                    d.setMonth(d.getMonth() - 1);
                    setFilter({ ...filter, month: d.toISOString().slice(0, 7) });
                  }}
                  className="p-1 text-slate-700 hover:text-slate-950 rounded-full hover:bg-white/60 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <input
                  type="month"
                  value={filter.month}
                  onChange={(e) => setFilter({ ...filter, month: e.target.value })}
                  className="!bg-transparent !border-0 text-xs font-bold !text-slate-900 px-1 w-32 text-center focus:outline-none cursor-pointer"
                />
                <button
                  type="button"
                  aria-label="Next Month"
                  onClick={() => {
                    const d = new Date(filter.month + '-01');
                    d.setMonth(d.getMonth() + 1);
                    setFilter({ ...filter, month: d.toISOString().slice(0, 7) });
                  }}
                  className="p-1 text-slate-700 hover:text-slate-950 rounded-full hover:bg-white/60 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                transition={{ duration: 0.09 }}
                type="button"
                onClick={() => quickPresetForm('INCOME')}
                className="ios-liquid-glass-bar flex items-center gap-1.5 px-3.5 py-2 rounded-full text-slate-900 text-xs font-bold hover:bg-white/90 transition-colors cursor-pointer"
              >
                <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
                <span>Add Income</span>
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                transition={{ duration: 0.09 }}
                type="button"
                onClick={() => quickPresetForm('EXPENSE')}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1e242b] hover:bg-slate-800 !text-white text-xs font-bold shadow-md transition-colors cursor-pointer"
              >
                <ArrowUpRight className="w-3.5 h-3.5 text-cyan-300" />
                <span>Add Expense</span>
              </motion.button>
            </div>
          </div>

          {/* iPhone-Style Liquid Glass Upper Tab Bar */}
          <div className="mb-5">
            <nav
              aria-label="Upper Liquid Glass Navigation"
              className="ios-liquid-glass-bar p-1.5 rounded-full inline-flex flex-wrap items-center gap-1"
            >
              {navItems.map(({ id, label, icon: Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`relative isolate flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                      active ? '!text-white' : '!text-slate-700 hover:!text-slate-950'
                    }`}
                  >
                    {active && (
                      <NavPillIndicator
                        layoutId="upperLiquidGlassTabPill"
                        className="ios-liquid-glass-pill rounded-full"
                      />
                    )}
                    <Icon
                      className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                        active ? 'text-cyan-300' : 'text-slate-600'
                      }`}
                    />
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* 4-Card Light Frosted StatsCard KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
            <StatsCard
              title={`Net Cash Flow (${cashFlowRange})`}
              value={fmt(netFlow)}
              subtitle={netFlow >= 0 ? 'Positive cash surplus' : 'Net cash deficit'}
              icon={Wallet}
              trend={netFlow >= 0 ? 'up' : 'down'}
              accentClass="bg-teal-500/12 text-teal-700 border-teal-500/20"
            />
            <StatsCard
              title={`Total Income (${cashFlowRange})`}
              value={fmt(income)}
              subtitle={`${rangeTxs.filter((t) => isIncome(t.type)).length} inflows recorded`}
              icon={TrendingDown}
              trend="up"
              accentClass="bg-emerald-500/12 text-emerald-700 border-emerald-500/20"
            />
            <StatsCard
              title={`Total Expense (${cashFlowRange})`}
              value={fmt(expense)}
              subtitle={`${rangeTxs.filter((t) => !isIncome(t.type)).length} outflows recorded`}
              icon={TrendingUp}
              trend="down"
              accentClass="bg-rose-500/12 text-rose-700 border-rose-500/20"
            />
            <StatsCard
              title="Savings Margin"
              value={savingsRate >= 0 ? `+${savingsRate}%` : `${savingsRate}%`}
              subtitle={`${rangeTxs.length} total ledger entries`}
              icon={ReceiptText}
              trend={savingsRate >= 0 ? 'up' : 'down'}
              accentClass="bg-sky-500/12 text-sky-700 border-sky-500/20"
            />
          </div>

          {/* Active Tab Content */}
          <TabPanelTransition activeKey={activeTab}>
            {activeTab === 'wealth' && <WealthDashboard currency={activeCurrency} />}
            {activeTab === 'rag' && <HybridRagChat />}
            {activeTab === 'settings' && (
              <ProfileTaxSettings onCurrencyChange={(c) => mutCurrency.mutate(c)} />
            )}

            {activeTab === 'overview' && (
              <BentoStagger className="space-y-5">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Left 8 Cols: Cash Flow AreaChart + Quick Add Transaction */}
                  <BentoCard className="lg:col-span-8 glass-card rounded-2xl p-5 flex flex-col justify-between min-w-0">
                    <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
                      <div>
                        <div className="flex items-center gap-3">
                          <h2 className="text-base font-bold text-slate-900">Cash Flow Overview</h2>
                          <div className="flex items-center gap-2.5 text-[11px] font-semibold text-slate-600">
                            <span className="inline-flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-emerald-500" /> Income
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-sky-600" /> Expense
                            </span>
                          </div>
                        </div>
                        <p className="text-xs text-slate-500">{rangeBadgeLabel}</p>
                      </div>

                      {/* Liquid Glass Timeframe Selector */}
                      <div className="ios-liquid-glass-bar flex items-center gap-1 p-1 rounded-full">
                        {RANGE_OPTIONS.map((opt) => {
                          const active = cashFlowRange === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              title={opt.title}
                              onClick={() => setCashFlowRange(opt.id)}
                              className={`relative isolate px-2.5 py-1 text-xs font-bold rounded-full transition-colors cursor-pointer ${
                                active ? '!text-white' : '!text-slate-700 hover:!text-slate-950'
                              }`}
                            >
                              {active && (
                                <NavPillIndicator
                                  layoutId="cashFlowRangePill"
                                  className="ios-liquid-glass-pill rounded-full"
                                />
                              )}
                              <span className="relative z-10">{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="h-60 mb-5">
                      {cashFlowData.length ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={cashFlowData}>
                            <defs>
                              <linearGradient id="cIncLight" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#10B981" stopOpacity={0.22} />
                                <stop offset="95%" stopColor="#10B981" stopOpacity={0.01} />
                              </linearGradient>
                              <linearGradient id="cExpLight" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#0284C7" stopOpacity={0.22} />
                                <stop offset="95%" stopColor="#0284C7" stopOpacity={0.01} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(15, 23, 42, 0.08)" vertical={false} />
                            <XAxis
                              dataKey="date"
                              axisLine={false}
                              tickLine={false}
                              tick={{ fontSize: 11, fill: '#475569' }}
                            />
                            <YAxis
                              axisLine={false}
                              tickLine={false}
                              tick={{ fontSize: 11, fill: '#64748B' }}
                              width={56}
                            />
                            <Tooltip
                              cursor={{ stroke: 'rgba(13, 148, 136, 0.35)', strokeDasharray: '4 4' }}
                              contentStyle={{
                                backgroundColor: 'rgba(255, 255, 255, 0.96)',
                                border: '1px solid rgba(255, 255, 255, 1)',
                                borderRadius: '14px',
                                color: '#0F172A',
                                boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.14)',
                                fontSize: '12px',
                              }}
                            />
                            <Area
                              type="monotone"
                              name="Income"
                              dataKey="INCOME"
                              stroke="#059669"
                              strokeWidth={2.4}
                              fillOpacity={1}
                              fill="url(#cIncLight)"
                            />
                            <Area
                              type="monotone"
                              name="Expense"
                              dataKey="EXPENSE"
                              stroke="#0284C7"
                              strokeWidth={2.4}
                              fillOpacity={1}
                              fill="url(#cExpLight)"
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="h-full flex items-center justify-center text-sm text-slate-500">
                          No cash flow entries for {rangeBadgeLabel}
                        </div>
                      )}
                    </div>

                    {/* Quick Add / Edit Transaction Bar */}
                    <div
                      className={`border-t border-slate-900/10 pt-4 transition-colors ${
                        editingId ? 'bg-amber-500/10 -mx-5 px-5 pb-3 rounded-b-2xl' : ''
                      }`}
                    >
                      <div className="flex justify-between items-center mb-2.5">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-teal-800">
                          {editingId ? 'Editing Transaction' : 'Quick Add Transaction'}
                        </h3>
                        {editingId && (
                          <button
                            type="button"
                            onClick={resetForm}
                            className="text-xs font-semibold text-amber-700 hover:text-amber-900 cursor-pointer"
                          >
                            Cancel Edit
                          </button>
                        )}
                      </div>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          mutTx.mutate({
                            ...form,
                            amount: parseFloat(form.amount),
                            date: new Date(form.date).toISOString(),
                          });
                        }}
                        className="flex gap-2 flex-wrap"
                      >
                        <input
                          type="date"
                          required
                          value={form.date}
                          onChange={(e) => setForm({ ...form, date: e.target.value })}
                          className="px-3 py-2 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-teal-500/40"
                        />
                        <input
                          ref={titleInputRef}
                          type="text"
                          required
                          placeholder="Title (e.g., Salary, Grocery)"
                          value={form.title}
                          onChange={(e) => setForm({ ...form, title: e.target.value })}
                          className="flex-1 min-w-[140px] px-3 py-2 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-teal-500/40"
                        />
                        <input
                          type="number"
                          step="0.01"
                          required
                          placeholder="Amount"
                          value={form.amount}
                          onChange={(e) => setForm({ ...form, amount: e.target.value })}
                          className="w-28 px-3 py-2 rounded-xl text-xs font-medium tabular-nums outline-none focus:ring-2 focus:ring-teal-500/40"
                        />
                        <select
                          value={form.category}
                          onChange={(e) => setForm({ ...form, category: e.target.value })}
                          className="px-3 py-2 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-teal-500/40"
                        >
                          {(form.type === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <select
                          value={form.type}
                          onChange={(e) => handleTypeChange(e.target.value)}
                          className="px-3 py-2 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-teal-500/40"
                        >
                          <option value="EXPENSE">Expense</option>
                          <option value="INCOME">Income</option>
                        </select>
                        <motion.button
                          whileTap={{ scale: 0.95 }}
                          type="submit"
                          disabled={mutTx.isPending}
                          className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1 cursor-pointer shadow-sm ${
                            editingId
                              ? 'bg-amber-500 !text-white hover:bg-amber-600'
                              : 'bg-[#1e242b] !text-white hover:bg-slate-800'
                          }`}
                        >
                          {editingId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                          <span>{editingId ? 'Save' : 'Add'}</span>
                        </motion.button>
                      </form>
                    </div>
                  </BentoCard>

                  {/* Right 4 Cols: Category Donut + AI Snapshot + Monthly Budgets */}
                  <div className="lg:col-span-4 space-y-5 min-w-0">
                    <BentoCard className="glass-card rounded-2xl p-5 min-w-0">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                          <PieIcon className="w-4 h-4 text-teal-700" />
                          <span>Spending Breakdown ({cashFlowRange})</span>
                        </h3>
                      </div>
                      {breakdownData.length ? (
                        <div className="grid grid-cols-2 items-center gap-2">
                          <div className="relative h-32">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie
                                  data={breakdownData}
                                  innerRadius={34}
                                  outerRadius={52}
                                  paddingAngle={3}
                                  dataKey="value"
                                  stroke="none"
                                >
                                  {breakdownData.map((e, i) => (
                                    <Cell key={i} fill={e.color} />
                                  ))}
                                </Pie>
                                <Tooltip
                                  contentStyle={{
                                    backgroundColor: 'rgba(255, 255, 255, 0.96)',
                                    border: '1px solid rgba(148, 163, 184, 0.25)',
                                    borderRadius: '10px',
                                    color: '#0f172a',
                                    fontSize: '11px',
                                  }}
                                />
                              </PieChart>
                            </ResponsiveContainer>
                            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                              <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                                {fmtCompact(expense)}
                              </span>
                              <span className="text-[9px] font-semibold uppercase text-slate-500">
                                spent
                              </span>
                            </div>
                          </div>
                          <div className="space-y-1.5 min-w-0">
                            {breakdownData.map((item) => (
                              <div key={item.name} className="flex items-center justify-between text-xs gap-2">
                                <div className="flex items-center gap-1.5 truncate">
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: item.color }}
                                  />
                                  <span className="text-slate-700 font-medium truncate">{item.name}</span>
                                </div>
                                <span className="text-slate-600 font-bold tabular-nums shrink-0">
                                  {expense > 0 ? `${Math.round((item.value / expense) * 100)}%` : '0%'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 py-6 text-center">
                          No expenses in selected timeframe.
                        </p>
                      )}
                    </BentoCard>

                    {/* Oceanic-Teal AI Snapshot Card */}
                    <BentoCard className="oceanic-accent-card keep-dark rounded-2xl p-5 text-white min-w-0">
                      <div className="flex justify-between items-center mb-3">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-teal-300" />
                          <span className="font-bold text-sm text-white">Monthly AI Snapshot</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowKeySettings(!showKeySettings)}
                          className="flex items-center text-[11px] font-semibold bg-white/15 hover:bg-white/25 text-white px-2.5 py-1 rounded-full border border-white/25 transition-colors cursor-pointer"
                        >
                          <Key className="w-3 h-3 mr-1" />
                          {savedAiKey ? 'Custom Key' : 'Use Your Key'}
                        </button>
                      </div>

                      <QuickPopover open={showKeySettings} className="mb-3">
                        <div className="p-3 rounded-xl bg-slate-950/75 border border-white/20 text-xs space-y-2 backdrop-blur-xl">
                          <p className="text-cyan-100/90">
                            Add a free Groq or Gemini key for instant analysis.
                          </p>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const t = keyInput.trim();
                              localStorage.setItem('finora_ai_key', t);
                              localStorage.setItem('finora_ai_provider', providerInput);
                              setSavedAiKey(t);
                              setSavedAiProvider(providerInput);
                              setShowKeySettings(false);
                              flashBanner('success', 'AI key saved locally.');
                            }}
                            className="flex gap-1.5"
                          >
                            <select
                              value={providerInput}
                              onChange={(e) => setProviderInput(e.target.value as 'groq')}
                              className="!bg-slate-900 !text-white !border-white/20 px-2 py-1 rounded-lg text-xs"
                            >
                              <option value="groq">Groq</option>
                              <option value="gemini">Gemini</option>
                            </select>
                            <input
                              type="password"
                              placeholder="Paste API key..."
                              value={keyInput}
                              onChange={(e) => setKeyInput(e.target.value)}
                              className="!bg-slate-900 !text-white !border-white/20 flex-1 min-w-0 px-2 py-1 rounded-lg text-xs"
                            />
                            <button
                              type="submit"
                              className="px-3 py-1 rounded-lg bg-white text-slate-950 font-bold cursor-pointer"
                            >
                              Save
                            </button>
                          </form>
                        </div>
                      </QuickPopover>

                      {loadingAi ? (
                        <div className="py-2">
                          <p className="text-xs text-cyan-100 animate-pulse">
                            Analyzing {currentMonthTxs.length} entries in {filter.month}...
                          </p>
                        </div>
                      ) : aiInsight ? (
                        <div>
                          <p className="text-xs sm:text-sm leading-relaxed text-cyan-50 mb-3">
                            {aiInsight}
                          </p>
                          <div className="flex justify-between items-center text-[11px] text-cyan-100/80 pt-2.5 border-t border-white/15">
                            <span>{aiProviderUsed && `Powered by ${aiProviderUsed}`}</span>
                            <button
                              type="button"
                              onClick={fetchAiInsight}
                              disabled={loadingAi}
                              className="font-semibold text-white hover:underline cursor-pointer"
                            >
                              Regenerate
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <p className="text-xs text-cyan-100/85 mb-3">
                            {currentMonthTxs.length >= 3
                              ? `Ready to analyze ${currentMonthTxs.length} transactions in ${filter.month}.`
                              : `Requires at least 3 transactions in ${filter.month}.`}
                          </p>
                          <button
                            type="button"
                            onClick={fetchAiInsight}
                            disabled={loadingAi}
                            className="bg-white text-slate-950 px-4 py-1.5 rounded-full text-xs font-bold hover:bg-cyan-50 disabled:opacity-70 cursor-pointer"
                          >
                            Generate Insight
                          </button>
                        </div>
                      )}
                    </BentoCard>

                    {/* Monthly Budgets Light Frosted Card */}
                    <BentoCard className="glass-card rounded-2xl p-5 min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                        <Target className="w-4 h-4 text-teal-700" />
                        <span>Monthly Budgets ({filter.month})</span>
                      </h3>
                      <div className="space-y-3 mb-3.5">
                        {budgets.map((b) => {
                          const spent = monthlySpentByCategory[b.category] || 0;
                          const rawPct = b.monthly_limit > 0 ? Math.round((spent / b.monthly_limit) * 100) : 0;
                          const pct = Math.min(100, rawPct);
                          const color =
                            rawPct >= 100
                              ? 'bg-rose-500'
                              : rawPct >= 80
                              ? 'bg-amber-500'
                              : 'bg-teal-600';
                          return (
                            <div key={b.id}>
                              <div className="flex justify-between items-center text-xs font-semibold mb-1 gap-2">
                                <span className="text-slate-800">{b.category}</span>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-slate-500 tabular-nums">
                                    {fmt(spent)} / {fmt(b.monthly_limit)}
                                  </span>
                                  <span
                                    className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                                      rawPct >= 100
                                        ? 'bg-rose-500/15 text-rose-700'
                                        : 'bg-teal-500/15 text-teal-800'
                                    }`}
                                  >
                                    {rawPct}%
                                  </span>
                                </div>
                              </div>
                              <div className="w-full bg-slate-900/10 rounded-full h-1.5 overflow-hidden">
                                <motion.div
                                  initial={{ scaleX: 0 }}
                                  animate={{ scaleX: pct / 100 }}
                                  transition={{ duration: 0.2, ease: SNAPPY_EASE }}
                                  style={{ transformOrigin: 'left' }}
                                  className={`${color} h-1.5 w-full rounded-full`}
                                />
                              </div>
                            </div>
                          );
                        })}
                        {!budgets.length && (
                          <p className="text-xs text-slate-500 text-center py-2">No budgets set.</p>
                        )}
                      </div>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          mutBudget.mutate({
                            category: budgetForm.category,
                            monthly_limit: parseFloat(budgetForm.limit),
                          });
                        }}
                        className="flex gap-2 border-t border-slate-900/10 pt-3"
                      >
                        <select
                          value={budgetForm.category}
                          onChange={(e) => setBudgetForm({ ...budgetForm, category: e.target.value })}
                          className="px-2.5 py-1.5 rounded-xl text-xs font-medium outline-none"
                        >
                          {EXPENSE_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          required
                          placeholder="Limit"
                          value={budgetForm.limit}
                          onChange={(e) => setBudgetForm({ ...budgetForm, limit: e.target.value })}
                          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl text-xs font-medium outline-none"
                        />
                        <button
                          type="submit"
                          disabled={mutBudget.isPending}
                          className="bg-[#1e242b] hover:bg-slate-800 !text-white px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                        >
                          Set
                        </button>
                      </form>
                    </BentoCard>
                  </div>
                </div>

                {/* Bottom Full-Width Light Frosted Transactions Ledger */}
                <BentoCard className="glass-card rounded-2xl p-5">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-base font-bold text-slate-900">Transactions Ledger</h3>
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-teal-600/12 text-teal-800 border border-teal-600/20 tabular-nums">
                        {filteredTransactions.length} in {cashFlowRange}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search title..."
                          value={filter.search}
                          onChange={(e) => setFilter({ ...filter, search: e.target.value })}
                          className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full outline-none focus:ring-2 focus:ring-teal-500/40"
                        />
                      </div>

                      {/* Liquid Glass Type Filter Pill */}
                      <div className="ios-liquid-glass-bar flex p-1 rounded-full">
                        {[
                          { id: 'ALL', label: 'All' },
                          { id: 'INCOME', label: 'In' },
                          { id: 'EXPENSE', label: 'Out' },
                        ].map((seg) => {
                          const active = filter.type === seg.id;
                          return (
                            <button
                              key={seg.id}
                              type="button"
                              onClick={() => setFilter({ ...filter, type: seg.id })}
                              className={`relative isolate px-3 py-1 text-xs font-bold rounded-full transition-colors cursor-pointer ${
                                active ? '!text-white' : '!text-slate-700 hover:!text-slate-950'
                              }`}
                            >
                              {active && (
                                <NavPillIndicator
                                  layoutId="txTypeFilterPill"
                                  className="ios-liquid-glass-pill rounded-full"
                                />
                              )}
                              <span className="relative z-10">{seg.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleCsvExport}
                          className="ios-liquid-glass-bar flex items-center text-xs font-semibold px-3 py-1.5 rounded-full text-slate-800 hover:bg-white/90 transition-colors cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 mr-1.5 text-teal-700" /> Export CSV
                        </button>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="ios-liquid-glass-bar flex items-center text-xs font-semibold px-3 py-1.5 rounded-full text-slate-800 hover:bg-white/90 transition-colors cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 mr-1.5 text-teal-700" /> Import CSV
                        </button>
                        <input
                          type="file"
                          accept=".csv"
                          ref={fileInputRef}
                          onChange={handleCsvImport}
                          className="hidden"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1 custom-scrollbar">
                    <AnimatePresence initial={false}>
                      {!filteredTransactions.length && (
                        <p className="text-sm text-slate-500 text-center py-8">
                          No matching transactions.
                        </p>
                      )}
                      {filteredTransactions.map((tx) => {
                        const inc = isIncome(tx.type);
                        return (
                          <motion.div
                            key={tx.id}
                            layout="position"
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.1, ease: SNAPPY_EASE }}
                            className="flex justify-between items-center text-sm border border-white/80 bg-white/65 hover:bg-white/95 px-4 py-3 rounded-xl group transition-colors shadow-sm"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-extrabold shrink-0 ${
                                  inc
                                    ? 'bg-emerald-500/15 text-emerald-700 border border-emerald-500/20'
                                    : 'bg-teal-500/15 text-teal-700 border border-teal-500/20'
                                }`}
                              >
                                {tx.category.slice(0, 2).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 truncate">{tx.title}</p>
                                <p className="text-xs font-medium text-slate-500">
                                  {tx.category} •{' '}
                                  {new Date(tx.date).toLocaleDateString('en-US', { timeZone: 'UTC' })}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-4 shrink-0">
                              <span
                                className={`font-extrabold tabular-nums ${
                                  inc ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {inc ? '+' : '-'}
                                {fmt(tx.amount)}
                              </span>
                              <div className="flex items-center gap-1.5 opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                                <button
                                  type="button"
                                  onClick={() => handleEditClick(tx)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-teal-700 hover:bg-teal-500/10 cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => delTx.mutate(tx.id)}
                                  disabled={delTx.isPending}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                </BentoCard>
              </BentoStagger>
            )}
          </TabPanelTransition>
        </div>
      </main>
    </div>
  );
}
