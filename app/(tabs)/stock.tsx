import { StyleSheet, Text, View } from 'react-native';

export default function StockScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Voorraad</Text>
      <Text style={styles.subtitle}>Houd hier je filters, olie en verbruiksartikelen op stock bij.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: '#f8fafc' },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 8, color: '#0f172a' },
  subtitle: { fontSize: 15, textAlign: 'center', color: '#64748b' },
});