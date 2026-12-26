import React, { useMemo, useState } from 'react';
import { Alert, Platform, ScrollView, Share, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { AnimatedPressable } from '@/components/animated-pressable';
import { ACCENTS, CATEGORY_COLORS, CURRENCIES, categoryMeta, currencySymbol, expensesToCSV, formatMoney, useFinance } from '@/lib/finance';

const ink = '#111111';
const muted = '#414141';

const BUDGET_PRESETS = [500, 1000, 1500, 2000, 2500];

export default function SettingsScreen() {
  const { expenses, budget, currency, accent, customCategories, allCategories, setBudget, setCurrency, setAccent, addCustomCategory, removeCustomCategory, clearExpenses } = useFinance();
  const [budgetInput, setBudgetInput] = useState(String(budget));
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('');
  const [newColor, setNewColor] = useState<string>(CATEGORY_COLORS[0]);
  const [formError, setFormError] = useState('');

  const spentThisMonth = useMemo(() => {
    const key = new Date().toISOString().slice(0, 7);
    return expenses.filter((item) => item.date.startsWith(key)).reduce((sum, item) => sum + item.amount, 0);
  }, [expenses]);

  const saveBudget = () => {
    const value = Number(budgetInput.replace(',', '.'));
    if (!Number.isFinite(value) || value <= 0) return setFormError('Budget has to be a number greater than zero.');
    setBudget(value);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    setFormError('');
  };

  const submitCategory = () => {
    if (!newName.trim()) return setFormError('Give your category a name.');
    const ok = addCustomCategory(newName, newIcon, newColor);
    if (!ok) return setFormError('That name is taken, too long (max 18), or invalid.');
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    setNewName(''); setNewIcon(''); setNewColor(CATEGORY_COLORS[0]); setFormError('');
  };

  const exportCSV = () => {
    if (expenses.length === 0) return setFormError('Nothing to export yet — add some expenses first.');
    const csv = expensesToCSV(expenses);
    if (Platform.OS === 'web') {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `expenses-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } else {
      void Share.share({ message: csv });
    }
  };

  const clearAll = () => {
    const confirm = () => {
      clearExpenses();
      setFormError('');
    };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(`Delete all ${expenses.length} expenses? This cannot be undone.`)) confirm();
    } else {
      Alert.alert('Clear all expenses?', `This removes all ${expenses.length} expenses from this device. Categories, budget and settings stay.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear', style: 'destructive', onPress: confirm },
      ]);
    }
  };

  const deletable = customCategories.length > 0;

  return <SafeAreaView style={[styles.safe, { backgroundColor: accent.bg }]} edges={['top']}>
    <StatusBar barStyle="dark-content" />
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.eyebrow}>MAKE IT YOURS</Text><Text style={styles.heading}>Settings</Text>

      <Animated.View entering={FadeInDown.duration(400)} style={styles.section}>
        <Text style={styles.sectionTitle}>Display currency</Text>
        <Text style={styles.sectionSub}>Changes the symbol on every screen — amounts are saved as entered. {CURRENCIES.length} currencies supported.</Text>
        <View style={styles.currencyGrid}>{CURRENCIES.map((code) => (
          <AnimatedPressable key={code} haptic="selection" onPress={() => setCurrency(code)} style={[styles.currencyChip, currency === code && styles.currencyChipSelected]}>
            <Text style={styles.currencySymbol}>{currencySymbol(code)}</Text>
            <Text style={[styles.currencyCode, currency === code && styles.selectedStrong]}>{code}</Text>
          </AnimatedPressable>
        ))}</View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(60).duration(450)} style={styles.section}>
        <Text style={styles.sectionTitle}>Accent theme</Text>
        <Text style={styles.sectionSub}>Recolors cards, buttons and highlights across the app.</Text>
        <View style={styles.themeRow}>{ACCENTS.map((theme) => (
          <AnimatedPressable key={theme.id} haptic="selection" onPress={() => setAccent(theme.id)} style={[styles.themeCard, accent.id === theme.id && styles.themeCardActive]}>
            <View style={styles.themeSwatches} pointerEvents="none">
              <View style={[styles.swatch, { backgroundColor: theme.hero }]} />
              <View style={[styles.swatch, { backgroundColor: theme.pop }]} />
              <View style={[styles.swatch, { backgroundColor: theme.sky }]} />
            </View>
            <Text style={styles.themeName}>{theme.name}</Text>
            {accent.id === theme.id && <Text style={styles.themeCheck}>✓ active</Text>}
          </AnimatedPressable>
        ))}</View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(120).duration(450)} style={styles.section}>
        <Text style={styles.sectionTitle}>Monthly budget</Text>
        <Text style={styles.sectionSub}>Currently {formatMoney(budget, currency)} — you’ve spent {formatMoney(spentThisMonth, currency)} this month.</Text>
        <View style={styles.inlineRow}>
          <TextInput value={budgetInput} onChangeText={setBudgetInput} keyboardType="decimal-pad" placeholder="1500" placeholderTextColor="#A3ADA7" style={styles.input} />
          <AnimatedPressable onPress={saveBudget} style={[styles.smallButton, { backgroundColor: accent.pop }]}><Text style={styles.smallButtonText}>Save</Text></AnimatedPressable>
        </View>
        <View style={styles.budgetPresetRow}>{BUDGET_PRESETS.map((preset) => (
          <AnimatedPressable key={preset} haptic="selection" onPress={() => setBudgetInput(String(preset))} style={[styles.budgetPresetChip, budgetInput === String(preset) && { backgroundColor: accent.sky }]} accessibilityRole="button" accessibilityLabel={`Set budget ${preset}`}>
            <Text style={styles.budgetPresetText}>{currencySymbol(currency)}{preset.toLocaleString('en-US')}</Text>
          </AnimatedPressable>
        ))}</View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(180).duration(450)} style={styles.section}>
        <Text style={styles.sectionTitle}>Categories</Text>
        <Text style={styles.sectionSub}>{allCategories.length} total · {customCategories.length} custom. Tap ✕ to remove a custom one.</Text>
        <View style={styles.catList}>
          {allCategories.map((item) => {
            const isCustom = customCategories.some((custom) => custom.name === item.name);
            const meta = categoryMeta(item.name, allCategories);
            return (
              <View key={item.name} style={styles.catRow}>
                <View style={[styles.catIcon, { backgroundColor: `${meta.color}20` }]}><Text style={styles.catEmoji}>{meta.icon}</Text></View>
                <Text style={styles.catName}>{item.name}</Text>
                {isCustom ? (
                  <AnimatedPressable haptic="medium" onPress={() => removeCustomCategory(item.name)} style={styles.catDelete} accessibilityRole="button" accessibilityLabel={`Remove ${item.name}`}>
                    <Text style={styles.catDeleteText}>✕</Text>
                  </AnimatedPressable>
                ) : <Text style={styles.catTag}>built-in</Text>}
              </View>
            );
          })}
        </View>
        <View style={[styles.addCatCard, { backgroundColor: accent.hero }]}>
          <Text style={styles.addCatTitle}>New category</Text>
          <View style={styles.inlineRow}>
            <TextInput value={newIcon} onChangeText={(text) => setNewIcon([...text.trim()][0] ?? '')} placeholder="🍜" placeholderTextColor="#A3ADA7" style={[styles.input, styles.iconInput]} maxLength={4} />
            <TextInput value={newName} onChangeText={(text) => { setNewName(text); setFormError(''); }} placeholder="Name, e.g. Pets" placeholderTextColor="#A3ADA7" style={[styles.input, styles.nameInput]} maxLength={18} />
          </View>
          <View style={styles.colorRow}>{CATEGORY_COLORS.map((color) => (
            <AnimatedPressable key={color} haptic="selection" onPress={() => setNewColor(color)} style={[styles.colorDot, { backgroundColor: color }, newColor === color && styles.colorDotActive]} accessibilityRole="button" accessibilityLabel={`Pick color ${color}`} />
          ))}</View>
          <AnimatedPressable onPress={submitCategory} style={[styles.smallButton, styles.wideButton, { backgroundColor: accent.pop }]}><Text style={styles.smallButtonText}>＋ Add category</Text></AnimatedPressable>
        </View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(240).duration(450)} style={styles.section}>
        <Text style={styles.sectionTitle}>Your data</Text>
        <Text style={styles.sectionSub}>{expenses.length} expenses stored locally on this device.</Text>
        <View style={styles.dataButtons}>
          <AnimatedPressable onPress={exportCSV} style={[styles.dataButton, { backgroundColor: accent.sky }]}><Text style={styles.dataButtonText}>⬇  Export as CSV</Text></AnimatedPressable>
          <AnimatedPressable haptic={deletable ? 'medium' : false} onPress={clearAll} style={[styles.dataButton, styles.dangerButton]} disabled={expenses.length === 0}><Text style={[styles.dataButtonText, expenses.length === 0 && styles.disabledText]}>🗑  Clear all expenses</Text></AnimatedPressable>
        </View>
      </Animated.View>

      {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
      <Text style={styles.privacy}>🔒  Your data stays on this device — no accounts, no cloud.</Text>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFF4D2' }, page: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 22, paddingTop: 20, paddingBottom: 36 },
  eyebrow: { color: ink, fontSize: 10, fontWeight: '900', letterSpacing: 1.5 }, heading: { color: ink, fontSize: 32, fontWeight: '900', letterSpacing: -0.7, marginTop: 4 },
  section: { marginTop: 26 }, sectionTitle: { color: ink, fontSize: 19, fontWeight: '900' }, sectionSub: { color: muted, fontSize: 11, fontWeight: '600', lineHeight: 17, marginTop: 5 },
  currencyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }, currencyChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 2, backgroundColor: '#FFF', borderWidth: 2, borderColor: ink }, currencyChipSelected: { backgroundColor: '#FF4D79' }, currencySymbol: { color: ink, fontWeight: '900', fontSize: 13 }, currencyCode: { color: muted, fontWeight: '800', fontSize: 10 }, selectedStrong: { color: ink },
  themeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 }, themeCard: { width: 106, backgroundColor: '#FFF', borderWidth: 2, borderColor: ink, borderRadius: 3, padding: 12, alignItems: 'flex-start', shadowColor: ink, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }, themeCardActive: { shadowOffset: { width: 5, height: 5 }, backgroundColor: '#FFFDF2' }, themeSwatches: { flexDirection: 'row', gap: 5 }, swatch: { width: 22, height: 22, borderWidth: 2, borderColor: ink, borderRadius: 2 }, themeName: { color: ink, fontSize: 11, fontWeight: '900', marginTop: 10 }, themeCheck: { color: muted, fontSize: 9, fontWeight: '800', marginTop: 3 },
  inlineRow: { flexDirection: 'row', gap: 9, marginTop: 13 }, input: { height: 46, borderWidth: 2, borderColor: ink, borderRadius: 2, paddingHorizontal: 13, backgroundColor: '#FFF', color: ink, fontSize: 13 }, iconInput: { width: 66, textAlign: 'center', fontSize: 18 }, nameInput: { flex: 1 }, smallButton: { borderWidth: 2, borderColor: ink, borderRadius: 3, paddingHorizontal: 18, justifyContent: 'center', shadowColor: ink, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }, smallButtonText: { color: ink, fontSize: 12, fontWeight: '900' }, wideButton: { height: 44, alignItems: 'center', marginTop: 12 },
  catList: { backgroundColor: '#FFF', borderWidth: 2, borderColor: ink, borderRadius: 3, paddingHorizontal: 14, marginTop: 14, shadowColor: ink, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 5 }, catRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1.5, borderBottomColor: '#E8E3D2' }, catIcon: { width: 34, height: 34, borderWidth: 1.5, borderColor: ink, borderRadius: 3, alignItems: 'center', justifyContent: 'center' }, catEmoji: { fontSize: 15 }, catName: { color: ink, fontSize: 12, fontWeight: '900', flex: 1, marginLeft: 10 }, catTag: { color: muted, fontSize: 9, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8 }, catDelete: { width: 28, height: 28, borderWidth: 2, borderColor: ink, borderRadius: 2, backgroundColor: '#FF4D79', alignItems: 'center', justifyContent: 'center' }, catDeleteText: { color: ink, fontSize: 12, fontWeight: '900' },
  addCatCard: { borderWidth: 2, borderColor: ink, borderRadius: 3, padding: 14, marginTop: 14, shadowColor: ink, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 5 }, addCatTitle: { color: ink, fontSize: 13, fontWeight: '900' }, colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }, colorDot: { width: 26, height: 26, borderWidth: 2, borderColor: ink, borderRadius: 2 }, colorDotActive: { shadowColor: ink, shadowOffset: { width: 2, height: 2 }, shadowOpacity: 1, shadowRadius: 0, elevation: 3 },
  dataButtons: { gap: 10, marginTop: 14 }, budgetPresetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }, budgetPresetChip: { borderWidth: 2, borderColor: ink, borderRadius: 2, backgroundColor: '#FFF', paddingVertical: 8, paddingHorizontal: 11 }, budgetPresetText: { color: ink, fontSize: 11, fontWeight: '900' }, dataButton: { borderWidth: 2, borderColor: ink, borderRadius: 3, height: 48, alignItems: 'center', justifyContent: 'center', shadowColor: ink, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }, dataButtonText: { color: ink, fontSize: 12, fontWeight: '900' }, dangerButton: { backgroundColor: '#FFB3C1' }, disabledText: { color: '#8290A3' },
  errorText: { color: '#B3123F', fontSize: 11, fontWeight: '800', marginTop: 18, textAlign: 'center' }, privacy: { color: muted, fontSize: 10, fontWeight: '700', textAlign: 'center', marginTop: 25 },
});
