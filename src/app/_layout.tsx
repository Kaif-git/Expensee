import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { useColorScheme, View } from 'react-native';

import AppTabs from '@/components/app-tabs';
import Onboarding from '@/components/onboarding';
import { FinanceProvider, useFinance } from '@/lib/finance';

function Root() {
  const { ready, onboarded, accent } = useFinance();
  if (!ready) {
    // Brief splash while the saved state loads.
    return <View style={{ flex: 1, backgroundColor: accent.bg }} />;
  }
  return onboarded ? <AppTabs /> : <Onboarding />;
}

export default function TabLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <FinanceProvider>
        <Root />
      </FinanceProvider>
    </ThemeProvider>
  );
}
