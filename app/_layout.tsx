import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { initDatabase } from '../src/db/database';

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
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
        <Text style={{ color: '#dc2626', fontWeight: 'bold', marginBottom: 8 }}>
          Database fout
        </Text>
        <Text>{error}</Text>
      </View>
    );
  }

  if (!isReady) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );
}