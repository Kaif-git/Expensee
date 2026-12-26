import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, FadeInRight, FadeInUp } from 'react-native-reanimated';
import { AnimatedPressable } from '@/components/animated-pressable';
import { ACCENTS, CURRENCIES, currencySymbol, useFinance } from '@/lib/finance';

const ink = '#111111';
const muted = '#414141';

const STEPS = ['welcome', 'currency', 'budget', 'theme'] as const;

const BUDGET_PRESETS = [500, 1000, 1500, 2000, 2500];

/** First-launch welcome flow: currency, budget and theme setup. */
export default function Onboarding() {
  const { completeOnboarding, setCurrency, setBudget, setAccent } = useFinance();
  const [step, setStep] = useState(0);
  const [currency, setLocalCurrency] = useState('USD');
  const [budgetInput, setBudgetInput] = useState('1500');
  const [accentId, setLocalAccent] = useState('sunshine');

  const finish = () => {
    const value = Number(budgetInput.replace(',', '.'));
    setCurrency(currency);
    setBudget(Number.isFinite(value) && value > 0 ? value : 1500);
    setAccent(accentId);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    completeOnboarding();
  };

  const next = () => {
    void Haptics.selectionAsync().catch(() => undefined);
    if (step === STEPS.length - 1) return finish();
    setStep((current) => Math.min(current + 1, STEPS.length - 1));
  };
  const back = () => setStep((current) => Math.max(current - 1, 0));

  const theme = ACCENTS.find((item) => item.id === accentId) ?? ACCENTS[0];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.topline}>
          <View style={styles.dots}>
            {STEPS.map((name, index) => (
              <View key={name} style={[styles.dot, index === step && { backgroundColor: theme.pop, width: 22 }]} />
            ))}
          </View>
          <AnimatedPressable haptic="light" onPress={finish} style={styles.skip}><Text style={styles.skipText}>Skip</Text></AnimatedPressable>
        </View>

        {step === 0 && (
          <Animated.View key="s0" entering={FadeInRight.duration(320)} style={styles.center}>
            <Animated.View entering={FadeInDown.delay(60).duration(420)} style={[styles.heroCard, { backgroundColor: theme.hero }]}>
              <Text style={styles.heroEmoji}>💸</Text>
            </Animated.View>
            <Text style={styles.heading}>Welcome to{'\n'}Expensee</Text>
            <Text style={styles.body}>Track every expense, stay inside your budget and see where your money actually goes.</Text>
            <Text style={styles.bodyMuted}>🔒  Everything stays on this device.</Text>
          </Animated.View>
        )}

        {step === 1 && (
          <Animated.View key="s1" entering={FadeInRight.duration(320)} style={styles.center}>
            <Text style={styles.heading}>Pick your currency</Text>
            <Text style={styles.body}>You can change this anytime in Settings.</Text>
            <ScrollView style={styles.currencyScroll} contentContainerStyle={styles.currencyGrid} showsVerticalScrollIndicator={false}>
              {CURRENCIES.map((code) => (
                <AnimatedPressable key={code} haptic="selection" onPress={() => setLocalCurrency(code)} style={[styles.currencyChip, currency === code && { backgroundColor: theme.pop }]}>
                  <Text style={styles.currencySymbol}>{currencySymbol(code)}</Text>
                  <Text style={[styles.currencyCode, currency === code && styles.selectedStrong]}>{code}</Text>
                </AnimatedPressable>
              ))}
            </ScrollView>
            <Text style={styles.pickCount}>{currencySymbol(currency)}  {currency} selected</Text>
          </Animated.View>
        )}

        {step === 2 && (
          <Animated.View key="s2" entering={FadeInRight.duration(320)} style={styles.center}>
            <Text style={styles.heading}>Set your monthly budget</Text>
            <Text style={styles.body}>A soft spending goal — Expensee warns you when you get close.</Text>
            <Animated.View entering={FadeInUp.delay(80).duration(420)} style={[styles.budgetCard, { backgroundColor: theme.hero }]}>
              <Text style={styles.budgetLabel}>MONTHLY BUDGET ({currency})</Text>
              <View style={styles.budgetInputRow}>
                <Text style={styles.budgetPrefix}>{currencySymbol(currency)}</Text>
                <TextInput value={budgetInput} onChangeText={setBudgetInput} keyboardType="decimal-pad" placeholder="1500" placeholderTextColor="#A3ADA7" style={styles.budgetInput} />
              </View>
              <View style={styles.presetRow}>
                {BUDGET_PRESETS.map((preset) => (
                  <AnimatedPressable key={preset} haptic="selection" onPress={() => setBudgetInput(String(preset))} style={[styles.presetChip, String(preset) === budgetInput && { backgroundColor: '#FFFFFF' }]}>
                    <Text style={styles.presetText}>{currencySymbol(currency)}{preset.toLocaleString('en-US')}</Text>
                  </AnimatedPressable>
                ))}
              </View>
            </Animated.View>
          </Animated.View>
        )}

        {step === 3 && (
          <Animated.View key="s3" entering={FadeInRight.duration(320)} style={styles.center}>
            <Text style={styles.heading}>Pick your look</Text>
            <Text style={styles.body}>One tap recolors the whole app. Change it anytime in Settings.</Text>
            <View style={styles.themeRow}>
              {ACCENTS.map((item) => (
                <AnimatedPressable key={item.id} haptic="selection" onPress={() => setLocalAccent(item.id)} style={[styles.themeCard, accentId === item.id && styles.themeCardActive, { backgroundColor: item.bg }]}>
                  <View style={styles.themeSwatches}>
                    <View style={[styles.swatch, { backgroundColor: item.hero }]} />
                    <View style={[styles.swatch, { backgroundColor: item.pop }]} />
                    <View style={[styles.swatch, { backgroundColor: item.sky }]} />
                  </View>
                  <Text style={styles.themeName}>{item.name}</Text>
                  {accentId === item.id && <Text style={styles.themeCheck}>✓ picked</Text>}
                </AnimatedPressable>
              ))}
            </View>
          </Animated.View>
        )}

        <View style={styles.footer}>
          {step > 0 ? (
            <AnimatedPressable haptic="light" onPress={back} style={styles.back}><Text style={styles.backText}>‹  Back</Text></AnimatedPressable>
          ) : <View style={styles.backPlaceholder} />}
          <AnimatedPressable onPress={next} style={[styles.cta, { backgroundColor: theme.pop }]}>
            <Text style={styles.ctaText}>{step === 0 ? 'Get started' : step === 3 ? 'Start tracking →' : 'Next  ›'}</Text>
          </AnimatedPressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFF4D2' }, flex: { flex: 1 },
  topline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, paddingTop: 14 },
  dots: { flexDirection: 'row', gap: 7 }, dot: { width: 9, height: 9, borderRadius: 2, borderWidth: 2, borderColor: ink, backgroundColor: '#FFFFFF' },
  skip: { borderWidth: 2, borderColor: ink, borderRadius: 3, backgroundColor: '#FFFFFF', paddingVertical: 7, paddingHorizontal: 14, shadowColor: ink, shadowOffset: { width: 2, height: 2 }, shadowOpacity: 1, shadowRadius: 0, elevation: 3 }, skipText: { color: ink, fontSize: 11, fontWeight: '900' },
  center: { flex: 1, paddingHorizontal: 26, justifyContent: 'center', gap: 14, paddingBottom: 8 },
  heroCard: { alignSelf: 'center', width: 128, height: 128, borderWidth: 2, borderColor: ink, borderRadius: 6, alignItems: 'center', justifyContent: 'center', shadowColor: ink, shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 6 }, heroEmoji: { fontSize: 54 },
  heading: { color: ink, fontSize: 30, fontWeight: '900', letterSpacing: -0.6, textAlign: 'center', lineHeight: 36 }, body: { color: ink, fontSize: 13, fontWeight: '700', textAlign: 'center', lineHeight: 19 }, bodyMuted: { color: muted, fontSize: 11, fontWeight: '700', textAlign: 'center' },
  currencyScroll: { maxHeight: 330, alignSelf: 'stretch' }, currencyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 4 }, currencyChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 2, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: ink }, currencySymbol: { color: ink, fontWeight: '900', fontSize: 13 }, currencyCode: { color: muted, fontWeight: '800', fontSize: 10 }, selectedStrong: { color: ink }, pickCount: { color: ink, fontSize: 11, fontWeight: '900', textAlign: 'center' },
  budgetCard: { alignSelf: 'stretch', borderWidth: 2, borderColor: ink, borderRadius: 4, padding: 20, shadowColor: ink, shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 6 }, budgetLabel: { color: ink, fontSize: 10, fontWeight: '900', letterSpacing: 1.3 }, budgetInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }, budgetPrefix: { color: ink, fontSize: 30, fontWeight: '900' }, budgetInput: { flex: 1, minWidth: 0, height: 56, borderWidth: 2, borderColor: ink, borderRadius: 3, backgroundColor: '#FFFFFF', color: ink, fontSize: 24, fontWeight: '900', paddingHorizontal: 14 }, presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }, presetChip: { borderWidth: 2, borderColor: ink, borderRadius: 2, backgroundColor: '#FFFFFF', paddingVertical: 7, paddingHorizontal: 11 }, presetText: { color: ink, fontSize: 11, fontWeight: '900' },
  themeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }, themeCard: { width: 106, borderWidth: 2, borderColor: ink, borderRadius: 3, padding: 12, alignItems: 'flex-start', shadowColor: ink, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }, themeCardActive: { shadowOffset: { width: 5, height: 5 } }, themeSwatches: { flexDirection: 'row', gap: 5 }, swatch: { width: 22, height: 22, borderWidth: 2, borderColor: ink, borderRadius: 2 }, themeName: { color: ink, fontSize: 11, fontWeight: '900', marginTop: 10 }, themeCheck: { color: muted, fontSize: 9, fontWeight: '800', marginTop: 3 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 22, paddingBottom: 18 }, backPlaceholder: { width: 74 }, back: { paddingVertical: 10, paddingHorizontal: 8 }, backText: { color: ink, fontSize: 13, fontWeight: '900' }, cta: { flex: 1, maxWidth: 320, height: 52, borderWidth: 2, borderColor: ink, borderRadius: 4, alignItems: 'center', justifyContent: 'center', shadowColor: ink, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 5 }, ctaText: { color: ink, fontSize: 14, fontWeight: '900' },
});
