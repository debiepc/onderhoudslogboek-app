import React, { useCallback, useState } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { deleteItem, getItemById, updateItem } from '../../src/db/itemRepository';
import { Item } from '../../src/types/models';

const CATEGORIES = ['Woning', 'Tuin', 'Voertuig', 'Overig'] as const;

export default function ItemDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const itemId = Number(id);

  const [item, setItem] = useState<Item | null>(null);
  const [editing, setEditing] = useState(false);

  // Bewerk-velden
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('Woning');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');

  const loadItem = useCallback(async () => {
    if (Number.isNaN(itemId)) return;
    const found = await getItemById(itemId);
    setItem(found);
    if (found) {
      setName(found.name);
      setCategory(found.category);
      setLocation(found.location ?? '');
      setNotes(found.notes ?? '');
    }
  }, [itemId]);

  useFocusEffect(
    useCallback(() => {
      loadItem();
    }, [loadItem])
  );

  const handleSave = async () => {
    if (!item || !name.trim()) return;
    await updateItem(item.id, {
      name: name.trim(),
      category,
      location: location.trim() || null,
      notes: notes.trim() || null,
    });
    setEditing(false);
    await loadItem();
  };

  const handleDelete = () => {
    if (!item) return;
    const performDelete = async () => {
      await deleteItem(item.id);
      router.back();
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Weet je zeker dat je "${item.name}" wilt verwijderen?`)) {
        performDelete();
      }
    } else {
      Alert.alert('Item verwijderen', `Weet je zeker dat je "${item.name}" wilt verwijderen?`, [
        { text: 'Annuleren', style: 'cancel' },
        { text: 'Verwijderen', style: 'destructive', onPress: performDelete },
      ]);
    }
  };

  if (!item) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: 'Item details' }} />
        <Text style={styles.emptyText}>Item niet gevonden...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: item.name }} />

      {/* Item Eigenschappen Kaart */}
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{item.category}</Text>
          </View>
          <View style={styles.iconActions}>
            <TouchableOpacity onPress={() => setEditing((prev) => !prev)} style={styles.iconBtn}>
              <Ionicons name={editing ? 'close' : 'create-outline'} size={22} color="#2563eb" />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleDelete} style={styles.iconBtn}>
              <Ionicons name="trash-outline" size={22} color="#ef4444" />
            </TouchableOpacity>
          </View>
        </View>

        {editing ? (
          <View style={styles.editForm}>
            <Text style={styles.label}>Naam *</Text>
            <TextInput style={styles.input} value={name} onChangeText={setName} />

            <Text style={styles.label}>Categorie</Text>
            <View style={styles.catRow}>
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  onPress={() => setCategory(cat)}
                  style={[styles.catChip, category === cat && styles.catChipActive]}
                >
                  <Text style={[styles.catText, category === cat && styles.catTextActive]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Locatie</Text>
            <TextInput style={styles.input} value={location} onChangeText={setLocation} />

            <Text style={styles.label}>Notities</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={notes}
              onChangeText={setNotes}
              multiline
            />

            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
              <Text style={styles.saveBtnText}>Wijzigingen opslaan</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <Text style={styles.title}>{item.name}</Text>
            {item.location ? (
              <View style={styles.metaRow}>
                <Ionicons name="location-outline" size={16} color="#64748b" />
                <Text style={styles.metaText}>{item.location}</Text>
              </View>
            ) : null}
            {item.notes ? <Text style={styles.notes}>{item.notes}</Text> : null}
          </>
        )}
      </View>

      {/* Sectie voor gekoppelde onderhoudstaken (Epic 3) */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Onderhoudstaken</Text>
      </View>
      <View style={styles.placeholderBox}>
        <Ionicons name="calendar-outline" size={32} color="#94a3b8" />
        <Text style={styles.placeholderText}>
          Hier komen in Epic 3 alle periodieke taken voor {item.name}.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 14, gap: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { color: '#64748b', fontSize: 15 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  badge: { backgroundColor: '#eff6ff', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  badgeText: { color: '#1d4ed8', fontSize: 12, fontWeight: '600' },
  iconActions: { flexDirection: 'row', gap: 12 },
  iconBtn: { padding: 4 },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a', marginBottom: 6 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 8 },
  metaText: { fontSize: 14, color: '#64748b' },
  notes: { fontSize: 14, color: '#334155', marginTop: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  editForm: { gap: 8, marginTop: 6 },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginTop: 4 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, fontSize: 15, color: '#0f172a' },
  textArea: { minHeight: 70, textAlignVertical: 'top' },
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  catChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1' },
  catChipActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  catText: { fontSize: 13, color: '#334155' },
  catTextActive: { color: '#ffffff', fontWeight: '600' },
  saveBtn: { backgroundColor: '#2563eb', padding: 12, borderRadius: 8, alignItems: 'center', marginTop: 8 },
  saveBtnText: { color: '#ffffff', fontWeight: '600', fontSize: 15 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  placeholderBox: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderStyle: 'dashed',
    gap: 8,
  },
  placeholderText: { color: '#64748b', textAlign: 'center', fontSize: 14 },
});