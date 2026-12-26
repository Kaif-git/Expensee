import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

export const CATEGORIES = [
  { name: 'Food', icon: '🍜', color: '#F59E0B' },
  { name: 'Transport', icon: '🚕', color: '#4F7DF3' },
  { name: 'Shopping', icon: '🛍️', color: '#E879A9' },
  { name: 'Bills', icon: '🧾', color: '#8B6DE9' },
  { name: 'Health', icon: '💊', color: '#36A889' },
  { name: 'Entertainment', icon: '🎬', color: '#F07855' },
  { name: 'Other', icon: '✨', color: '#8290A3' },
] as const;

/** Palette offered when creating a custom category. */
export const CATEGORY_COLORS = [
  '#F59E0B', '#4F7DF3', '#E879A9', '#8B6DE9', '#36A889', '#F07855',
  '#FF4D79', '#89D7FF', '#FFE45C', '#2F9E6E', '#C25DE7', '#8290A3',
] as const;

export type Category = string;
export type CategoryMeta = { name: string; icon: string; color: string };
export type Expense = { id: string; title: string; amount: number; category: Category; date: string; note?: string };

/** Accent themes — recolor the whole UI while keeping the ink-on-brutalist look. */
export type AccentTheme = { id: string; name: string; bg: string; hero: string; pop: string; sky: string };

export const ACCENTS: AccentTheme[] = [
  { id: 'sunshine', name: 'Sunshine', bg: '#FFF4D2', hero: '#FFE45C', pop: '#FF4D79', sky: '#89D7FF' },
  { id: 'bubblegum', name: 'Bubblegum', bg: '#FFE1EE', hero: '#FFA9CB', pop: '#7C5CE0', sky: '#BFF0E6' },
  { id: 'mint', name: 'Mint', bg: '#E1F6EA', hero: '#A9EDCB', pop: '#FF8A5C', sky: '#FFE45C' },
  { id: 'sky', name: 'Sky', bg: '#E0EEFF', hero: '#A8D4FF', pop: '#FF6B6B', sky: '#FFE45C' },
  { id: 'grape', name: 'Grape', bg: '#ECE3FF', hero: '#D2BCFF', pop: '#F65D8C', sky: '#9BE8E0' },
  { id: 'tangerine', name: 'Tangerine', bg: '#FFECDB', hero: '#FFC38A', pop: '#4F7DF3', sky: '#A9EDCB' },
];

export const CURRENCIES = [
  'USD', 'EUR', 'GBP', 'BDT', 'INR', 'CAD', 'AUD', 'NZD',
  'JPY', 'CNY', 'KRW', 'SGD', 'HKD', 'TWD', 'THB', 'MYR',
  'IDR', 'PHP', 'VND', 'PKR', 'LKR', 'NPR', 'AED', 'SAR',
  'TRY', 'BRL', 'MXN', 'ZAR', 'NGN', 'KES', 'EGP', 'CHF',
  'SEK', 'NOK', 'DKK', 'PLN',
] as const;

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$', EUR: '€', GBP: '£', BDT: '৳', INR: '₹', CAD: 'CA$', AUD: 'A$', NZD: 'NZ$',
  JPY: '¥', CNY: '¥', KRW: '₩', SGD: 'S$', HKD: 'HK$', TWD: 'NT$', THB: '฿', MYR: 'RM',
  IDR: 'Rp', PHP: '₱', VND: '₫', PKR: '₨', LKR: '₨', NPR: '₨', AED: 'د.إ', SAR: '﷼',
  TRY: '₺', BRL: 'R$', MXN: 'Mex$', ZAR: 'R', NGN: '₦', KES: 'KSh', EGP: 'E£', CHF: 'Fr',
  SEK: 'kr', NOK: 'kr', DKK: 'kr', PLN: 'zł',
};

/** Currencies that are conventionally written without decimal places. */
const ZERO_DECIMAL: Record<string, boolean> = { JPY: true, KRW: true, VND: true, IDR: true };

export const currencySymbol = (currency: string) => CURRENCY_SYMBOLS[currency] ?? '$';

export const formatMoney = (amount: number, currency: string) => {
  const decimals = ZERO_DECIMAL[currency] ? 0 : 2;
  return `${currencySymbol(currency)}${amount.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
};

type FinanceContextValue = {
  expenses: Expense[]; budget: number; currency: string; accent: AccentTheme; customCategories: CategoryMeta[]; ready: boolean; onboarded: boolean;
  allCategories: CategoryMeta[];
  addExpense: (expense: Omit<Expense, 'id'>, id?: string) => void;
  deleteExpense: (id: string) => void;
  restoreExpense: (expense: Expense) => void;
  setBudget: (budget: number) => void;
  setCurrency: (currency: string) => void;
  setAccent: (id: string) => void;
  addCustomCategory: (name: string, icon: string, color: string) => boolean;
  removeCustomCategory: (name: string) => void;
  clearExpenses: () => void;
  completeOnboarding: () => void;
};

const STORAGE_KEY = 'expenss-tracker-v2';
const LEGACY_KEY = 'expenss-tracker-v1';
const FinanceContext = createContext<FinanceContextValue | null>(null);

const isoDay = (offsetDays = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const DEMO_EXPENSES: ([number, string, number, string, string | undefined])[] = [
  [0, 'Morning coffee', 4.5, 'Food', 'Latte at the corner café'],
  [0, 'Lunch with Alex', 14.8, 'Food', undefined],
  [0, 'Metro card top-up', 12, 'Transport', undefined],
  [1, 'Groceries', 38.25, 'Shopping', 'Weekly haul'],
  [1, 'Movie night', 16, 'Entertainment', undefined],
  [2, 'Pharmacy', 9.4, 'Health', undefined],
  [2, 'Ride home', 8.5, 'Transport', undefined],
  [3, 'Electricity bill', 64, 'Bills', 'October usage'],
  [4, 'Book store', 22.9, 'Shopping', 'Two novels'],
  [5, 'Team dinner', 45.6, 'Food', undefined],
  [6, 'Streaming subscription', 11.99, 'Entertainment', 'Monthly plan'],
  [7, 'Coffee beans', 18.5, 'Shopping', undefined],
  [9, 'Bus pass', 25, 'Transport', undefined],
  [11, 'Gym membership', 35, 'Health', undefined],
  [14, 'Concert tickets', 58, 'Entertainment', undefined],
  [18, 'Internet bill', 32, 'Bills', undefined],
  [24, 'Weekend brunch', 27.4, 'Food', undefined],
  [32, 'Last month groceries', 41.2, 'Shopping', undefined],
  [33, 'Taxi to airport', 34, 'Transport', undefined],
  [35, 'Dentist visit', 55, 'Health', undefined],
  [40, 'Concert — last month', 48, 'Entertainment', undefined],
];

const buildDemoExpenses = (): Expense[] =>
  DEMO_EXPENSES.map(([offset, title, amount, category, note], index) => ({
    id: `demo-${index}`,
    title,
    amount,
    category,
    date: isoDay(-offset),
    note,
  }));

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [budget, setBudgetState] = useState(1500);
  const [currency, setCurrencyState] = useState('USD');
  const [accentId, setAccentId] = useState('sunshine');
  const [customCategories, setCustomCategories] = useState<CategoryMeta[]>([]);
  const [onboarded, setOnboarded] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((value) => {
      if (value) {
        try {
          const saved = JSON.parse(value) as {
            expenses?: Expense[]; budget?: number; currency?: string; accentId?: string; customCategories?: CategoryMeta[]; onboarded?: boolean;
          };
          setExpenses(Array.isArray(saved.expenses) ? saved.expenses : []);
          if (typeof saved.budget === 'number') setBudgetState(saved.budget);
          if (saved.currency) setCurrencyState(saved.currency);
          if (saved.accentId && ACCENTS.some((theme) => theme.id === saved.accentId)) setAccentId(saved.accentId);
          if (Array.isArray(saved.customCategories)) setCustomCategories(saved.customCategories.filter((item) => item && typeof item.name === 'string'));
          // Existing users (pre-onboarding versions) skip the welcome flow.
          setOnboarded(typeof saved.onboarded === 'boolean' ? saved.onboarded : true);
        } catch { /* Ignore an invalid local save and start fresh. */ }
      } else if (Platform.OS === 'web' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('demo')) {
        // Demo seeding for previews: /?demo=1 fills a fresh install with sample data.
        setExpenses(buildDemoExpenses());
        setOnboarded(true);
      } else {
        // One-time migration from the v1 storage layout.
        AsyncStorage.getItem(LEGACY_KEY).then((legacy) => {
          if (!legacy) return;
          try {
            const saved = JSON.parse(legacy) as { expenses?: Expense[]; budget?: number; currency?: string };
            setExpenses(Array.isArray(saved.expenses) ? saved.expenses : []);
            if (typeof saved.budget === 'number') setBudgetState(saved.budget);
            if (saved.currency) setCurrencyState(saved.currency);
            setOnboarded(true); // Migrating users skip the welcome flow.
          } catch { /* Ignore corrupt legacy data. */ }
        }).catch(() => undefined);
      }
      setReady(true);
    }).catch(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ expenses, budget, currency, accentId, customCategories, onboarded })).catch(() => {});
  }, [expenses, budget, currency, accentId, customCategories, onboarded, ready]);

  const allCategories = useMemo<CategoryMeta[]>(() => [...CATEGORIES, ...customCategories], [customCategories]);
  const accent = useMemo<AccentTheme>(() => ACCENTS.find((theme) => theme.id === accentId) ?? ACCENTS[0], [accentId]);

  const value = useMemo<FinanceContextValue>(() => ({
    expenses,
    budget,
    currency,
    accent,
    customCategories,
    ready,
    onboarded,
    allCategories,
    addExpense: (expense, id) => setExpenses((current) => {
      const item = { ...expense, id: id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}` };
      const existingIndex = current.findIndex((entry) => entry.id === item.id);
      if (existingIndex < 0) return [item, ...current];
      return current.map((entry) => entry.id === item.id ? item : entry);
    }),
    deleteExpense: (id) => setExpenses((current) => current.filter((expense) => expense.id !== id)),
    restoreExpense: (expense) => setExpenses((current) => (current.some((entry) => entry.id === expense.id) ? current : [expense, ...current])),
    setBudget: (next) => setBudgetState(next),
    setCurrency: (next) => setCurrencyState(next),
    setAccent: (next) => setAccentId(next),
    addCustomCategory: (name, icon, color) => {
      const clean = name.trim();
      if (!clean || clean.length > 18) return false;
      if ([...CATEGORIES, ...customCategories].some((item) => item.name.toLowerCase() === clean.toLowerCase())) return false;
      const emoji = [...icon.trim()][0] ?? '✨';
      setCustomCategories((current) => [...current, { name: clean, icon: emoji, color }]);
      return true;
    },
    removeCustomCategory: (name) => setCustomCategories((current) => current.filter((item) => item.name !== name)),
    clearExpenses: () => setExpenses([]),
    completeOnboarding: () => setOnboarded(true),
  }), [expenses, budget, currency, accent, customCategories, ready, onboarded, allCategories]);

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance() {
  const value = useContext(FinanceContext);
  if (!value) throw new Error('useFinance must be used within FinanceProvider');
  return value;
}

/** Look up a category's icon/color, falling back to "Other" for unknown names. */
export const categoryMeta = (name: string, all: CategoryMeta[]): CategoryMeta =>
  all.find((item) => item.name === name) ?? all.find((item) => item.name === 'Other') ?? { name, icon: '✨', color: '#8290A3' };

/** Days in the month the given date-like period object belongs to. */
export const daysInMonth = (period: Date) => new Date(period.getFullYear(), period.getMonth() + 1, 0).getDate();

/** CSV export: one row per expense, Excel-friendly quoting. */
export const expensesToCSV = (expenses: Expense[]) => {
  const escape = (field: string) => `"${field.replace(/"/g, '""')}"`;
  const rows = expenses
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((expense) => [expense.date, expense.title, expense.category, String(expense.amount), expense.note ?? ''].map(escape).join(','));
  return ['Date,Title,Category,Amount,Note', ...rows].join('\n');
};
