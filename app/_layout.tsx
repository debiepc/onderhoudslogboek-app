import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { initDatabase } from '../src/db/database';
import { theme } from '../src/theme/theme';

export default function RootLayout() {
  const [isReady, setIsReady] = useState(Platform.OS === 'web');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Op web slaan we de SQLite-wachttijd direct over
    if (Platform.OS === 'web') {
      initDatabase().catch(console.warn);
      return;
    }

    initDatabase()
      .then(() => setIsReady(true))
      .catch((err) => {
        console.error('Database initialisatie mislukt:', err);
        setError(err?.message ?? 'Onbekende databasefout');
      });
  }, []);

  if (error) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          padding: 20,
          backgroundColor: theme.colors.background,
        }}
      >
        <StatusBar style="dark" />
        <Text
          style={{
            color: theme.colors.statusDanger,
            fontWeight: 'bold',
            marginBottom: 8,
          }}
        >
          Database fout
        </Text>
        <Text style={{ color: theme.colors.text, textAlign: 'center' }}>
          {error}
        </Text>
      </View>
    );
  }

  if (!isReady) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: theme.colors.background,
        }}
      >
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.colors.primary },
          headerTintColor: theme.colors.textInverse,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}