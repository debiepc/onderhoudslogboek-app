import { StyleSheet, Text, View } from 'react-native';

export default function ItemsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Mijn Items</Text>
      <Text style={styles.subtitle}>Beheer hier je apparaten, woningonderdelen en voertuigen.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: '#f8fafc' },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 8, color: '#0f172a' },
  subtitle: { fontSize: 15, textAlign: 'center', color: '#64748b' },
});