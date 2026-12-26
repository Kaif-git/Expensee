import React, { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, FadeInUp, FadeOutDown, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { AnimatedPressable } from '@/components/animated-pressable';
import { Category, Expense, categoryMeta, currencySymbol, daysInMonth, formatMoney, useFinance } from '@/lib/finance';

const ink = '#111111';
const muted = '#414141';

const BUDGET_PRESETS = [500, 1000, 1500, 2000, 2500];

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const dayOffset = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

/** One-tap presets for friction-free tracking. */
const QUICK_PRESETS = [
  { emoji: '☕', label: 'Coffee', amount: 4.5, category: 'Food' },
  { emoji: '🍔', label: 'Lunch', amount: 12, category: 'Food' },
  { emoji: '🚕', label: 'Ride', amount: 8, category: 'Transport' },
  { emoji: '🛒', label: 'Groceries', amount: 25, category: 'Shopping' },
  { emoji: '🎬', label: 'Movie', amount: 15, category: 'Entertainment' },
  { emoji: '💊', label: 'Pharmacy', amount: 10, category: 'Health' },
  { emoji: '🧾', label: 'Bill', amount: 40, category: 'Bills' },
] as const;

type Toast = { key: number; message: string; undo?: () => void };

export default function HomeScreen() {
  const { expenses, budget, currency, accent, addExpense, deleteExpense, restoreExpense, ready, setBudget, allCategories } = useFinance();
  const [modal, setModal] = useState<'expense' | 'budget' | null>(null);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<Category>('Food');
  const [date, setDate] = useState(today());
  const [note, setNote] = useState('');
  const [budgetInput, setBudgetInput] = useState('');
  const [period, setPeriod] = useState(new Date());
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);
  const makeId = (tag: string) => `q${++seq.current}-${tag}`;

  const showToast = (message: string, undo?: () => void) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ key: ++seq.current, message, undo });
    toastTimer.current = setTimeout(() => setToast(null), 4600);
  };
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const monthKey = `${period.getFullYear()}-${String(period.getMonth() + 1).padStart(2, '0')}`;
  const monthExpenses = useMemo(() => expenses.filter((item) => item.date.startsWith(monthKey)), [expenses, monthKey]);
  const monthTotal = monthExpenses.reduce((sum, item) => sum + item.amount, 0);
  const weekTotal = useMemo(() => expenses.filter((item) => item.date >= dayOffset(-6)).reduce((sum, item) => sum + item.amount, 0), [expenses]);
  const filtered = useMemo(() => monthExpenses.filter((item) => `${item.title} ${item.category} ${item.note ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => b.date.localeCompare(a.date)), [monthExpenses, query]);
  const monthName = period.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const isCurrentMonth = new Date().getMonth() === period.getMonth() && new Date().getFullYear() === period.getFullYear();
  const avgDays = isCurrentMonth ? new Date().getDate() : daysInMonth(period);
  const progress = budget > 0 ? Math.min(monthTotal / budget, 1) : 0;
  const animatedProgress = useSharedValue(0);
  const progressStyle = useAnimatedStyle(() => ({ width: `${Math.max(1, animatedProgress.value * 100)}%` }));

  useEffect(() => {
    animatedProgress.value = withTiming(progress, { duration: 650 });
  }, [animatedProgress, progress]);

  const startExpense = (expense?: Expense) => {
    setEditing(expense ?? null);
    setTitle(expense?.title ?? ''); setAmount(expense ? String(expense.amount) : '');
    setCategory(expense?.category ?? 'Food'); setDate(expense?.date ?? today()); setNote(expense?.note ?? '');
    setModal('expense');
  };
  const saveExpense = () => {
    const numeric = Number(amount.replace(',', '.'));
    if (!title.trim()) return showToast('Add a description first.');
    if (!Number.isFinite(numeric) || numeric <= 0) return showToast('The amount has to be greater than zero.');
    const [year, month, day] = date.split('-').map(Number);
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(year, month - 1, day).getFullYear() === year && new Date(year, month - 1, day).getMonth() === month - 1 && new Date(year, month - 1, day).getDate() === day;
    if (!validDate) return showToast('Enter a real date in YYYY-MM-DD format.');
    addExpense({ title: title.trim(), amount: numeric, category, date, note: note.trim() || undefined }, editing?.id);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    showToast(editing ? 'Expense updated.' : `Added “${title.trim()}”.`);
    setModal(null);
  };
  /** One-tap tracking: instant save, undo from the toast. */
  const quickAdd = (preset: (typeof QUICK_PRESETS)[number]) => {
    const id = makeId('quick');
    addExpense({ title: preset.label, amount: preset.amount, category: preset.category, date: today() }, id);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    showToast(`${preset.emoji}  ${preset.label} · ${formatMoney(preset.amount, currency)} added`, () => deleteExpense(id));
  };
  const repeatLast = () => {
    const last = expenses[0];
    if (!last) return;
    const id = makeId('repeat');
    addExpense({ title: last.title, amount: last.amount, category: last.category, date: today(), note: last.note }, id);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    showToast(`↻  Repeated “${last.title}” for today`, () => deleteExpense(id));
  };
  const removeExpense = (expense: Expense) => {
    deleteExpense(expense.id);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
    showToast(`Deleted “${expense.title}”`, () => restoreExpense(expense));
  };
  const shiftMonth = (delta: number) => {
    setPeriod((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1));
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: accent.bg }]} edges={['top']}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Animated.View entering={FadeInDown.duration(400)} style={styles.topline}>
          <View><Text style={styles.eyebrow}>YOUR MONEY, IN FOCUS</Text><Text style={styles.heading}>Overview</Text></View>
          <AnimatedPressable accessibilityRole="button" accessibilityLabel="Set monthly budget" onPress={() => { setBudgetInput(String(budget)); setModal('budget'); }} style={[styles.avatar, { backgroundColor: accent.pop }]}><Text style={styles.avatarText}>✦</Text></AnimatedPressable>
        </Animated.View>

        <View style={styles.monthNav}>
          <AnimatedPressable onPress={() => shiftMonth(-1)} style={styles.arrow} haptic="selection"><Text style={styles.arrowText}>‹</Text></AnimatedPressable>
          <Text style={styles.monthLabel}>{monthName}</Text>
          <AnimatedPressable onPress={() => shiftMonth(1)} style={styles.arrow} haptic="selection"><Text style={styles.arrowText}>›</Text></AnimatedPressable>
        </View>

        <Animated.View entering={FadeInDown.delay(70).duration(500)} style={[styles.balanceCard, { backgroundColor: accent.hero }]}>
          <View style={styles.balanceTop}><Text style={styles.cardLabel}>TOTAL SPENT</Text><View style={styles.monthPill}><Text style={styles.monthPillText}>↗  {monthExpenses.length} {monthExpenses.length === 1 ? 'expense' : 'expenses'}</Text></View></View>
          <Text style={styles.total}>{formatMoney(monthTotal, currency)}</Text>
          <View style={styles.divider} />
          <AnimatedPressable accessibilityRole="button" accessibilityLabel="Edit monthly budget" accessibilityHint="Opens the budget editor" onPress={() => { setBudgetInput(String(budget)); setModal('budget'); }} style={styles.budgetRow} haptic="light"><View><Text style={styles.budgetCaption}>Monthly budget · tap to edit ✏️</Text><Text style={styles.budgetAmount}>{formatMoney(budget, currency)}</Text></View><Text style={styles.leftAmount}>{formatMoney(Math.max(0, budget - monthTotal), currency)} left</Text></AnimatedPressable>
          <View style={styles.progressTrack}><Animated.View style={[styles.progressFill, progressStyle, { backgroundColor: monthTotal > budget ? '#FF4D79' : accent.sky }]} /></View>
          <Text style={styles.progressHint}>{monthTotal > budget ? `You’re ${formatMoney(monthTotal - budget, currency)} over budget` : `${Math.round(progress * 100)}% of your monthly budget used`}</Text>
        </Animated.View>

        <View style={styles.quickRow}>
          <Animated.View entering={FadeInDown.delay(130).duration(450)} style={styles.quickCard}><View style={[styles.quickIcon, { backgroundColor: accent.sky }]}><Text>🧾</Text></View><Text style={styles.quickLabel}>Transactions</Text><Text style={styles.quickValue}>{monthExpenses.length}</Text></Animated.View>
          <Animated.View entering={FadeInDown.delay(170).duration(450)} style={styles.quickCard}><View style={[styles.quickIcon, { backgroundColor: accent.pop }]}><Text>📊</Text></View><Text style={styles.quickLabel}>Daily average</Text><Text style={styles.quickValue}>{formatMoney(monthTotal / Math.max(1, avgDays), currency)}</Text></Animated.View>
          <Animated.View entering={FadeInDown.delay(210).duration(450)} style={styles.quickCard}><View style={[styles.quickIcon, { backgroundColor: accent.hero }]}><Text>📅</Text></View><Text style={styles.quickLabel}>Last 7 days</Text><Text style={styles.quickValue}>{formatMoney(weekTotal, currency)}</Text></Animated.View>
        </View>

        <Animated.View entering={FadeInDown.delay(240).duration(450)} style={styles.quickTrackBlock}>
          <View style={styles.quickTrackHeader}><Text style={styles.sectionTitle}>Quick track</Text><Text style={styles.sectionSub}>One tap logs it — undo anytime</Text></View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {QUICK_PRESETS.map((preset) => (
              <AnimatedPressable key={preset.label} accessibilityRole="button" accessibilityLabel={`Quick add ${preset.label}`} haptic="medium" onPress={() => quickAdd(preset)} style={styles.chip}>
                <Text style={styles.chipEmoji}>{preset.emoji}</Text><Text style={styles.chipLabel}>{preset.label}</Text><Text style={styles.chipAmount}>{formatMoney(preset.amount, currency)}</Text>
              </AnimatedPressable>
            ))}
            {expenses.length > 0 && (
              <AnimatedPressable haptic="medium" onPress={repeatLast} style={styles.chip}>
                <Text style={styles.chipEmoji}>↻</Text><Text style={styles.chipLabel}>Repeat last</Text><Text style={styles.chipAmount}>{expenses[0].title.length > 12 ? `${expenses[0].title.slice(0, 12)}…` : expenses[0].title}</Text>
              </AnimatedPressable>
            )}
            <AnimatedPressable haptic="medium" onPress={() => startExpense()} style={[styles.chip, { backgroundColor: accent.hero }]}>
              <Text style={styles.chipEmoji}>✏️</Text><Text style={styles.chipLabel}>Custom</Text><Text style={styles.chipAmount}>full form</Text>
            </AnimatedPressable>
          </ScrollView>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(280).duration(450)} style={styles.sectionHeader}><View><Text style={styles.sectionTitle}>Recent expenses</Text><Text style={styles.sectionSub}>Tap to edit · long-press to delete</Text></View><AnimatedPressable onPress={() => startExpense()} style={[styles.addButton, { backgroundColor: accent.sky }]}><Text style={styles.addPlus}>＋</Text><Text style={styles.addText}>Add</Text></AnimatedPressable></Animated.View>
        {monthExpenses.length > 0 && <TextInput value={query} onChangeText={setQuery} placeholder="Search expenses" placeholderTextColor="#A0AAA5" style={styles.search} />}
        {!ready ? <View style={styles.empty}><Text style={styles.emptyTitle}>Loading your expenses…</Text></View> : filtered.length === 0 ? (
          <View style={styles.empty}><Text style={styles.emptyEmoji}>{monthExpenses.length === 0 ? '🌱' : '🔎'}</Text><Text style={styles.emptyTitle}>{monthExpenses.length === 0 ? 'A fresh start' : 'No matches found'}</Text><Text style={styles.emptyBody}>{monthExpenses.length === 0 ? 'Add your first expense to start seeing where your money goes.' : 'Try a different search or check another month.'}</Text>{monthExpenses.length === 0 && <AnimatedPressable onPress={() => startExpense()} style={[styles.emptyButton, { backgroundColor: accent.pop }]}><Text style={styles.emptyButtonText}>Add your first expense</Text></AnimatedPressable>}</View>
        ) : filtered.slice(0, 30).map((expense, index) => {
          const meta = categoryMeta(expense.category, allCategories);
          return <Animated.View entering={FadeInDown.delay(Math.min(300, 60 * index)).duration(400)} key={expense.id}>
            <AnimatedPressable onPress={() => startExpense(expense)} onLongPress={() => removeExpense(expense)} style={styles.expenseRow}>
            <View style={[styles.categoryIcon, { backgroundColor: `${meta.color}18` }]}><Text style={styles.categoryEmoji}>{meta.icon}</Text></View>
            <View style={styles.expenseInfo}><Text numberOfLines={1} style={styles.expenseTitle}>{expense.title}</Text><Text style={styles.expenseMeta}>{expense.category} · {new Date(`${expense.date}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</Text></View>
            <View style={styles.expenseRight}><Text style={styles.expenseAmount}>−{formatMoney(expense.amount, currency)}</Text><Pressable onPress={() => removeExpense(expense)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Delete ${expense.title}`}><Text style={styles.more}>✕</Text></Pressable></View>
            </AnimatedPressable>
          </Animated.View>;
        })}
        {filtered.length > 30 && <Text style={styles.limitHint}>Showing the 30 most recent matches.</Text>}
        <Text style={styles.privacy}>🔒  Your data stays on this device</Text>
      </ScrollView>

      {toast && (
        <Animated.View entering={FadeInUp.duration(260)} exiting={FadeOutDown.duration(220)} pointerEvents="box-none" style={styles.toastWrap}>
          <View style={styles.toast}>
            <Text numberOfLines={2} style={styles.toastText}>{toast.message}</Text>
            {toast.undo && <Pressable onPress={() => { toast.undo?.(); if (toastTimer.current) clearTimeout(toastTimer.current); setToast(null); }} hitSlop={6} accessibilityRole="button" accessibilityLabel="Undo last action"><Text style={styles.toastUndo}>UNDO</Text></Pressable>}
          </View>
        </Animated.View>
      )}

      <Modal visible={modal !== null} animationType="slide" transparent onRequestClose={() => setModal(null)}>
        <KeyboardAvoidingView style={styles.modalRoot} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={styles.scrim} onPress={() => setModal(null)} />
          <View style={[styles.sheet, { backgroundColor: accent.bg }]}>
            <View style={styles.sheetHandle} />
            {modal === 'expense' ? <>
              <View style={styles.sheetHeader}><View><Text style={styles.sheetTitle}>{editing ? 'Edit expense' : 'New expense'}</Text><Text style={styles.sheetSubtitle}>Keep track of every little thing.</Text></View><Pressable onPress={() => setModal(null)} style={[styles.close, { backgroundColor: accent.pop }]}><Text style={styles.closeText}>×</Text></Pressable></View>
              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <Text style={styles.inputLabel}>DESCRIPTION</Text><TextInput autoFocus value={title} onChangeText={setTitle} placeholder="e.g. Coffee with Alex" placeholderTextColor="#A3ADA7" style={styles.input} maxLength={60} />
                <Text style={styles.inputLabel}>AMOUNT ({currency})</Text><TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor="#A3ADA7" style={styles.input} />
                <Text style={styles.inputLabel}>CATEGORY</Text><View style={styles.categoryGrid}>{allCategories.map((item) => <AnimatedPressable key={item.name} haptic="selection" onPress={() => setCategory(item.name)} style={[styles.categoryChip, category === item.name && { backgroundColor: accent.pop }]}><Text>{item.icon}</Text><Text style={styles.categoryChipText}>{item.name}</Text></AnimatedPressable>)}</View>
                <Text style={styles.inputLabel}>DATE · YYYY-MM-DD</Text>
                <View style={styles.dateChips}>
                  <AnimatedPressable haptic="selection" onPress={() => setDate(today())} style={[styles.dateChip, date === today() && { backgroundColor: accent.sky }]}><Text style={styles.dateChipText}>Today</Text></AnimatedPressable>
                  <AnimatedPressable haptic="selection" onPress={() => setDate(dayOffset(-1))} style={[styles.dateChip, date === dayOffset(-1) && { backgroundColor: accent.sky }]}><Text style={styles.dateChipText}>Yesterday</Text></AnimatedPressable>
                </View>
                <TextInput value={date} onChangeText={setDate} placeholder="2026-01-30" placeholderTextColor="#A3ADA7" style={styles.input} maxLength={10} />
                <Text style={styles.inputLabel}>NOTE · OPTIONAL</Text><TextInput value={note} onChangeText={setNote} placeholder="Add a little detail" placeholderTextColor="#A3ADA7" style={styles.input} maxLength={120} />
              </ScrollView>
              <AnimatedPressable onPress={saveExpense} style={[styles.submit, { backgroundColor: accent.pop }]}><Text style={styles.submitText}>{editing ? 'Save changes' : 'Save expense'}</Text></AnimatedPressable>
            </> : <>
              <View style={styles.sheetHeader}><View><Text style={styles.sheetTitle}>Monthly budget</Text><Text style={styles.sheetSubtitle}>Set a spending goal for each month.</Text></View><Pressable onPress={() => setModal(null)} style={[styles.close, { backgroundColor: accent.pop }]}><Text style={styles.closeText}>×</Text></Pressable></View>
              <Text style={styles.inputLabel}>BUDGET AMOUNT ({currency})</Text>
              <View style={styles.budgetPresetRow}>{BUDGET_PRESETS.map((preset) => (
                <AnimatedPressable key={preset} haptic="selection" onPress={() => setBudgetInput(String(preset))} style={[styles.budgetPresetChip, budgetInput === String(preset) && { backgroundColor: accent.sky }]} accessibilityRole="button" accessibilityLabel={`Set budget ${preset}`}>
                  <Text style={styles.budgetPresetText}>{currencySymbol(currency)}{preset.toLocaleString('en-US')}</Text>
                </AnimatedPressable>
              ))}</View>
              <TextInput autoFocus value={budgetInput} onChangeText={setBudgetInput} keyboardType="decimal-pad" placeholder="1500" placeholderTextColor="#A3ADA7" style={styles.input} />
              <AnimatedPressable onPress={() => { const value = Number(budgetInput.replace(',', '.')); if (!Number.isFinite(value) || value <= 0) return showToast('Enter a budget greater than zero.'); setBudget(value); void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); showToast('Budget updated.'); setModal(null); }} style={[styles.submit, { backgroundColor: accent.pop }]}><Text style={styles.submitText}>Save budget</Text></AnimatedPressable>
            </>}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFF4D2' }, page: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 22, paddingTop: 15, paddingBottom: 36 },
  topline: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 21 }, eyebrow: { fontSize: 10, color: ink, fontWeight: '900', letterSpacing: 1.6 }, heading: { color: ink, fontSize: 32, fontWeight: '900', letterSpacing: -0.7, marginTop: 4 }, avatar: { width: 44, height: 44, borderRadius: 4, borderWidth: 2, borderColor: ink, alignItems: 'center', justifyContent: 'center', shadowColor: ink, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }, avatarText: { fontSize: 20, color: ink },
  monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18, marginBottom: 14 }, arrow: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: ink }, arrowText: { color: ink, fontSize: 26, lineHeight: 28 }, monthLabel: { color: ink, fontSize: 14, fontWeight: '900', minWidth: 130, textAlign: 'center' },
  balanceCard: { borderWidth: 2, borderColor: ink, borderRadius: 4, padding: 22, shadowColor: ink, shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 6 }, balanceTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, cardLabel: { color: ink, fontSize: 10, fontWeight: '900', letterSpacing: 1.4 }, monthPill: { backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: ink, borderRadius: 2, paddingVertical: 6, paddingHorizontal: 9 }, monthPillText: { color: ink, fontSize: 10, fontWeight: '900' }, total: { color: ink, fontWeight: '900', fontSize: 38, letterSpacing: -1.2, marginTop: 12 }, divider: { height: 2, backgroundColor: ink, marginVertical: 17 }, budgetRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }, budgetCaption: { color: ink, fontSize: 11, fontWeight: '700' }, budgetAmount: { color: ink, fontSize: 15, fontWeight: '900', marginTop: 4 }, leftAmount: { color: ink, fontSize: 11, fontWeight: '900' }, progressTrack: { height: 12, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: ink, borderRadius: 0, marginTop: 14, overflow: 'hidden' }, progressFill: { height: 8, borderRadius: 0 }, progressHint: { color: ink, fontSize: 10, fontWeight: '800', marginTop: 8 },
  quickRow: { flexDirection: 'row', gap: 10, marginTop: 17 }, quickCard: { flex: 1, minHeight: 105, borderWidth: 2, borderColor: ink, borderRadius: 3, padding: 12, backgroundColor: '#FFFFFF', shadowColor: ink, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 5 }, quickIcon: { width: 30, height: 30, borderRadius: 2, borderWidth: 1.5, borderColor: ink, alignItems: 'center', justifyContent: 'center' }, quickLabel: { color: muted, fontSize: 10, fontWeight: '700', marginTop: 9 }, quickValue: { color: ink, fontSize: 15, fontWeight: '900', marginTop: 2 },
  quickTrackBlock: { marginTop: 24 }, quickTrackHeader: { marginBottom: 11 }, chipRow: { gap: 9, paddingRight: 14 }, chip: { backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: ink, borderRadius: 3, paddingHorizontal: 12, paddingVertical: 9, alignItems: 'center', gap: 2, shadowColor: ink, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }, chipEmoji: { fontSize: 16 }, chipLabel: { color: ink, fontSize: 11, fontWeight: '900' }, chipAmount: { color: muted, fontSize: 9, fontWeight: '700' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 26, marginBottom: 13 }, sectionTitle: { color: ink, fontSize: 20, fontWeight: '900' }, sectionSub: { color: muted, fontSize: 11, fontWeight: '600', marginTop: 4 }, addButton: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 2, borderColor: ink, borderRadius: 3, paddingHorizontal: 12, paddingVertical: 8, shadowColor: ink, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }, addPlus: { color: ink, fontSize: 17, fontWeight: '900' }, addText: { color: ink, fontWeight: '900', fontSize: 12 }, search: { height: 44, backgroundColor: '#FFF', borderWidth: 2, borderColor: ink, borderRadius: 3, paddingHorizontal: 14, color: ink, marginBottom: 11, fontSize: 13 },
  empty: { backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: ink, borderRadius: 3, paddingVertical: 29, paddingHorizontal: 22, alignItems: 'center', marginTop: 2, shadowColor: ink, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 5 }, emptyEmoji: { fontSize: 30, marginBottom: 10 }, emptyTitle: { color: ink, fontSize: 15, fontWeight: '900', textAlign: 'center' }, emptyBody: { color: muted, fontSize: 12, fontWeight: '600', lineHeight: 18, textAlign: 'center', marginTop: 7, maxWidth: 240 }, emptyButton: { borderWidth: 2, borderColor: ink, borderRadius: 3, paddingVertical: 11, paddingHorizontal: 17, marginTop: 17 }, emptyButtonText: { color: ink, fontSize: 12, fontWeight: '900' },
  expenseRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderWidth: 2, borderColor: ink, paddingHorizontal: 13, paddingVertical: 12, borderRadius: 3, marginBottom: 10, shadowColor: ink, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }, categoryIcon: { width: 43, height: 43, borderWidth: 1.5, borderColor: ink, borderRadius: 3, backgroundColor: '#FFE45C', alignItems: 'center', justifyContent: 'center' }, categoryEmoji: { fontSize: 19 }, expenseInfo: { flex: 1, marginLeft: 11 }, expenseTitle: { color: ink, fontWeight: '900', fontSize: 13 }, expenseMeta: { color: muted, fontSize: 10, fontWeight: '600', marginTop: 4 }, expenseRight: { alignItems: 'flex-end', gap: 6 }, expenseAmount: { color: ink, fontWeight: '900', fontSize: 12 }, more: { color: muted, fontSize: 12, fontWeight: '900' }, limitHint: { textAlign: 'center', color: muted, fontSize: 11, marginTop: 4 }, privacy: { color: muted, fontSize: 10, fontWeight: '700', textAlign: 'center', marginTop: 25 },
  toastWrap: { position: 'absolute', left: 0, right: 0, bottom: 86, alignItems: 'center' }, toast: { flexDirection: 'row', alignItems: 'center', gap: 12, maxWidth: 480, width: '88%', backgroundColor: ink, borderWidth: 2, borderColor: ink, borderRadius: 4, paddingVertical: 12, paddingHorizontal: 16, shadowColor: ink, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 0.25, shadowRadius: 0, elevation: 6 }, toastText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', flex: 1, lineHeight: 17 }, toastUndo: { color: '#FFE45C', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  modalRoot: { flex: 1, justifyContent: 'flex-end' }, scrim: { ...StyleSheet.absoluteFill, backgroundColor: '#111111AA' }, sheet: { borderTopWidth: 3, borderLeftWidth: 3, borderRightWidth: 3, borderColor: ink, borderTopLeftRadius: 0, borderTopRightRadius: 0, paddingHorizontal: 22, paddingTop: 12, paddingBottom: Platform.OS === 'ios' ? 28 : 20, maxHeight: '92%' }, sheetHandle: { alignSelf: 'center', height: 5, width: 42, backgroundColor: ink, marginBottom: 18 }, sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 }, sheetTitle: { fontSize: 22, color: ink, fontWeight: '900' }, sheetSubtitle: { color: muted, fontSize: 11, fontWeight: '600', marginTop: 4 }, close: { width: 36, height: 36, borderWidth: 2, borderColor: ink, borderRadius: 2, alignItems: 'center', justifyContent: 'center' }, closeText: { color: ink, fontSize: 22, lineHeight: 24, fontWeight: '900' }, inputLabel: { color: ink, fontSize: 9, fontWeight: '900', letterSpacing: 1, marginBottom: 7, marginTop: 4 }, input: { height: 48, borderWidth: 2, borderColor: ink, borderRadius: 2, paddingHorizontal: 13, backgroundColor: '#FFF', color: ink, fontSize: 13, marginBottom: 15 }, categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }, categoryChip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 2, borderColor: ink, borderRadius: 2, paddingVertical: 8, paddingHorizontal: 10, backgroundColor: '#FFF' }, categoryChipText: { color: ink, fontSize: 10, fontWeight: '800' }, dateChips: { flexDirection: 'row', gap: 8, marginBottom: 10 }, dateChip: { borderWidth: 2, borderColor: ink, borderRadius: 2, backgroundColor: '#FFF', paddingVertical: 8, paddingHorizontal: 14 }, dateChipText: { color: ink, fontSize: 11, fontWeight: '900' }, budgetPresetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }, budgetPresetChip: { borderWidth: 2, borderColor: ink, borderRadius: 2, backgroundColor: '#FFF', paddingVertical: 8, paddingHorizontal: 11 }, budgetPresetText: { color: ink, fontSize: 11, fontWeight: '900' }, submit: { height: 50, borderWidth: 2, borderColor: ink, borderRadius: 3, alignItems: 'center', justifyContent: 'center', marginTop: 4, shadowColor: ink, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 5 }, submitText: { color: ink, fontSize: 14, fontWeight: '900' },
});
