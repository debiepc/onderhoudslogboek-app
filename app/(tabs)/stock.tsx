import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  createStockItem,
  deleteStockItem,
  getAllStockItems,
  updateStockQuantity,
} from '../../src/db/stockRepository';
import { StockItem } from '../../src/types/models';

const UNIT_PRESETS = ['stuks', 'liter', 'ml', 'gram', 'set'] as const;

export default function StockScreen() {
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const router = useRouter();

  // Nieuw voorraadartikel velden
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('stuks');
  const [currentQty, setCurrentQty] = useState('1');
  const [minQty, setMinQty] = useState('1');
  const [notes, setNotes] = useState('');

  const loadStock = useCallback(async () => {
    const data = await getAllStockItems();
    setStockItems(data);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStock();
    }, [loadStock])
  );

  const handleCreate = async () => {
    const trimmedName = name.trim();
    const parsedCurrent = parseFloat(currentQty.replace(',', '.'));
    const parsedMin = parseFloat(minQty.replace(',', '.'));

    if (!trimmedName || Number.isNaN(parsedCurrent) || Number.isNaN(parsedMin)) {
      const msg = 'Vul een artikelnaam en geldige aantallen in.';
      Platform.OS === 'web' ? window.alert(msg) : Alert.alert('Ongeldige invoer', msg);
      return;
    }

    await createStockItem({
      name: trimmedName,
      unit: unit.trim() || 'stuks',
      currentQuantity: Math.max(0, parsedCurrent),
      minimumQuantity: Math.max(0, parsedMin),
      notes: notes.trim() || null,
    });

    setName('');
    setUnit('stuks');
    setCurrentQty('1');
    setMinQty('1');
    setNotes('');
    setFormOpen(false);
    await loadStock();
  };

  const handleAdjustQuantity = async (item: StockItem, delta: number) => {
    const nextQty = Math.max(0, Number((item.currentQuantity + delta).toFixed(2)));
    await updateStockQuantity(item.id, nextQty);
    await loadStock();
  };

  const handleDelete = (item: StockItem) => {
    const performDelete = async () => {
      await deleteStockItem(item.id);
      await loadStock();
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Voorraadartikel "${item.name}" verwijderen?`)) {
        performDelete();
      }
    } else {
      Alert.alert('Verwijderen', `Voorraadartikel "${item.name}" verwijderen?`, [
        { text: 'Annuleren', style: 'cancel' },
        { text: 'Verwijderen', style: 'destructive', onPress: performDelete },
      ]);
    }
  };

  const filteredStock = stockItems.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      (item.notes && item.notes.toLowerCase().includes(q))
    );
  });

  return (
    <View style={styles.container}>
      {/* Bovenbalk met zoekveld en toevoegknop */}
      <View style={styles.topBar}>
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={18} color="#64748b" />
            <TextInput
              style={styles.searchInput}
              placeholder="Zoek voorraadartikel..."
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color="#94a3b8" />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => setFormOpen((prev) => !prev)}
          >
            <Ionicons name={formOpen ? 'close' : 'add'} size={20} color="#ffffff" />
            <Text style={styles.addBtnText}>{formOpen ? 'Sluiten' : 'Nieuw'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Inline formulier nieuw voorraadartikel */}
      {formOpen && (
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Nieuw voorraadartikel</Text>

          <Text style={styles.label}>Naam *</Text>
          <TextInput
            style={styles.input}
            placeholder="Bijv. G4/F7 Filterset, Motorolie 5W-30"
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.label}>Eenheid</Text>
          <View style={styles.unitRow}>
            {UNIT_PRESETS.map((u) => (
              <TouchableOpacity
                key={u}
                onPress={() => setUnit(u)}
                style={[styles.unitChip, unit === u && styles.unitChipActive]}
              >
                <Text style={[styles.unitText, unit === u && styles.unitTextActive]}>
                  {u}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.twoColRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Huidige voorraad *</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={currentQty}
                onChangeText={setCurrentQty}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Minimumvoorraad *</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={minQty}
                onChangeText={setMinQty}
              />
            </View>
          </View>

          <Text style={styles.label}>Notities / Artikelnummer (optioneel)</Text>
          <TextInput
            style={styles.input}
            placeholder="Bijv. Leverancier, afmetingen of OEM-code"
            value={notes}
            onChangeText={setNotes}
          />

          <TouchableOpacity style={styles.saveBtn} onPress={handleCreate}>
            <Text style={styles.saveBtnText}>Artikel opslaan</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Lijst van voorraadartikelen */}
      <FlatList
        data={filteredStock}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="cube-outline" size={36} color="#94a3b8" />
            <Text style={styles.emptyText}>
              Nog geen voorraadartikelen toegevoegd. Klik rechtsboven op '+ Nieuw'.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isOut = item.currentQuantity <= 0;
          const isLow = item.currentQuantity <= item.minimumQuantity;

          return (
         <TouchableOpacity
           style={styles.card}
           activeOpacity={0.75}
           onPress={() => router.push(`/stock/${item.id}`)}
         >
              <View style={styles.cardHeader}>
                <View
                  style={[
                    styles.statusBadge,
                    isOut
                      ? styles.badgeDanger
                      : isLow
                      ? styles.badgeWarning
                      : styles.badgeOk,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      isOut
                        ? styles.textDanger
                        : isLow
                        ? styles.textWarning
                        : styles.textOk,
                    ]}
                  >
                    {isOut
                      ? 'Op (0)'
                      : isLow
                      ? `Bijbestellen (min. ${item.minimumQuantity})`
                      : `Op voorraad (min. ${item.minimumQuantity})`}
                  </Text>
                </View>

                <TouchableOpacity onPress={() => handleDelete(item)}>
                  <Ionicons name="trash-outline" size={19} color="#ef4444" />
                </TouchableOpacity>
              </View>

              <View style={styles.cardBody}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  {item.notes ? <Text style={styles.notesText}>{item.notes}</Text> : null}
                </View>

                {/* Snelle + en - knoppen (Story 3.1.2) */}
                <View style={styles.stepper}>
                  <TouchableOpacity
                    style={[
                      styles.stepBtn,
                      item.currentQuantity <= 0 && styles.stepBtnDisabled,
                    ]}
                    disabled={item.currentQuantity <= 0}
                    onPress={() => handleAdjustQuantity(item, -1)}
                  >
                    <Ionicons name="remove" size={18} color="#0f172a" />
                  </TouchableOpacity>

                  <View style={styles.qtyBox}>
                    <Text style={styles.qtyValue}>{item.currentQuantity}</Text>
                    <Text style={styles.qtyUnit}>{item.unit}</Text>
                  </View>

                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => handleAdjustQuantity(item, 1)}
                  >
                    <Ionicons name="add" size={18} color="#0f172a" />
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  topBar: {
    backgroundColor: '#ffffff',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14, color: '#0f172a' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2563eb',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
    gap: 4,
  },
  addBtnText: { color: '#ffffff', fontWeight: '600', fontSize: 14 },
  formCard: {
    backgroundColor: '#ffffff',
    margin: 12,
    marginBottom: 0,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    gap: 8,
  },
  formTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginTop: 2 },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 10,
    fontSize: 15,
    color: '#0f172a',
  },
  unitRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  unitChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  unitChipActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  unitText: { fontSize: 13, color: '#334155' },
  unitTextActive: { color: '#ffffff', fontWeight: '600' },
  twoColRow: { flexDirection: 'row', gap: 10 },
  saveBtn: {
    backgroundColor: '#2563eb',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 6,
  },
  saveBtnText: { color: '#ffffff', fontWeight: '600', fontSize: 15 },
  listContent: { padding: 12, gap: 10, paddingBottom: 32 },
  emptyBox: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderStyle: 'dashed',
    gap: 8,
    marginTop: 8,
  },
  emptyText: { color: '#64748b', textAlign: 'center', fontSize: 14 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeOk: { backgroundColor: '#f0fdf4' },
  badgeWarning: { backgroundColor: '#fffbeb' },
  badgeDanger: { backgroundColor: '#fef2f2' },
  statusText: { fontSize: 12, fontWeight: '700' },
  textOk: { color: '#15803d' },
  textWarning: { color: '#d97706' },
  textDanger: { color: '#dc2626' },
  cardBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  itemName: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  notesText: { fontSize: 13, color: '#64748b', marginTop: 2 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 4,
    gap: 6,
  },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnDisabled: { opacity: 0.4 },
  qtyBox: { alignItems: 'center', minWidth: 46 },
  qtyValue: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  qtyUnit: { fontSize: 11, color: '#64748b' },
});