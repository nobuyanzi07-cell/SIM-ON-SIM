import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { Sora_600SemiBold } from '@expo-google-fonts/sora/600SemiBold';
import { Sora_700Bold } from '@expo-google-fonts/sora/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Notice } from '@/components/Notice.tsx';
import { Button } from '@/components/ui.tsx';
import { useGame } from '@/store/gameStore.ts';
import { color, type } from '@/theme/index.ts';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Sora_600SemiBold, Sora_700Bold, Manrope_500Medium, Manrope_700Bold });
  const status = useGame((g) => g.status);
  const start = useGame((g) => g.start);

  useEffect(() => {
    void start();
  }, [start]);

  const ready = (fontsLoaded || fontError !== null) && status !== 'loading';
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  if (status === 'error') {
    return (
      <View style={styles.error}>
        <Text style={type.heading}>Your saves could not be opened</Text>
        <Text style={type.body}>Nothing has been deleted. Try again, or restart the app.</Text>
        <Button label="Try again" onPress={() => void start()} />
      </View>
    );
  }
  return (
    <View style={styles.root}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.page } }} />
      <Notice />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.page },
  error: { flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: color.page },
});
