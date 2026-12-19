import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Platform,
  ScrollView,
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

type StockFilter = 'all' | 'low';

export default function StockScreen() {
  const router = useRouter();
  const [items, setItems] = useState<StockItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<StockFilter>('all');
  const [formOpen, setFormOpen] = useState(false);

  // Formuliervelden
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('stuks');
  const [currentQty, setCurrentQty] = useState('0');
  const [minQty, setMinQty] = useState('1');
  const [notes, setNotes] = useState('');

  const loadStock = useCallback(async () => {
    const data = await getAllStockItems();
    setItems(data);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStock();
    }, [loadStock])
  );

  const lowStockCount = useMemo(
    () => items.filter((item) => item.currentQuantity <= item.minimumQuantity).length,
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === 'low' && item.currentQuantity > item.minimumQuantity) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.unit.toLowerCase().includes(q) ||
        (item.notes && item.notes.toLowerCase().includes(q))
      );
    });
  }, [items, searchQuery, filter]);

  const resetForm = () => {
    setName('');
    setUnit('stuks');
    setCurrentQty('0');
    setMinQty('1');
    setNotes('');
    setFormOpen(false);
  };

  const handleCreate = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      const msg = 'Vul een naam in voor het voorraadartikel.';
      Platform.OS === 'web'
        ? window.alert(msg)
        : Alert.alert('Ongeldige invoer', msg);
      return;
    }

    const parsedCurrent = Number(currentQty.replace(',', '.'));
    const parsedMin = Number(minQty.replace(',', '.'));

    await createStockItem({
      name: trimmedName,
      unit: unit.trim() || 'stuks',
      currentQuantity: Number.isFinite(parsedCurrent) ? Math.max(0, parsedCurrent) : 0,
      minimumQuantity: Number.isFinite(parsedMin) ? Math.max(0, parsedMin) : 0,
      notes: notes.trim() || null,
    });

    resetForm();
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
      if (window.confirm(`Artikel "${item.name}" verwijderen?`)) {
        performDelete();
      }
    } else {
      Alert.alert(
        'Artikel verwijderen',
        `Weet je zeker dat je "${item.name}" wilt verwijderen?`,
        [
          { text: 'Annuleren', style: 'cancel' },
          { text: 'Verwijderen', style: 'destructive', onPress: performDelete },
        ]
      );
    }
  };

  return (
    <View style={styles.container}>
      {/* Bovenbalk met zoekveld en toevoegknop */}
      <View style={styles.topBar}>
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={18} color="#64748b" />
            <TextInput
              style={styles.searchInput}
              placeholder="Zoek artikel of notitie..."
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
            <Ionicons
              name={formOpen ? 'close' : 'add'}
              size={20}
              color="#ffffff"
            />
            <Text style={styles.addBtnText}>
              {formOpen ? 'Sluiten' : 'Nieuw'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Filterknoppen: Alle / Actie nodig (Story 4.2.3) */}
        {!formOpen && (
          <View style={styles.filterRow}>
            <TouchableOpacity
              style={[
                styles.filterChip,
                filter === 'all' && styles.filterChipActive,
              ]}
              onPress={() => setFilter('all')}
            >
              <Text
                style={[
                  styles.filterChipText,
                  filter === 'all' && styles.filterChipTextActive,
                ]}
              >
                Alle ({items.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.filterChip,
                lowStockCount > 0 && styles.filterChipWarning,
                filter === 'low' && styles.filterChipLowActive,
              ]}
              onPress={() => setFilter(filter === 'low' ? 'all' : 'low')}
            >
              <Ionicons
                name={lowStockCount > 0 ? 'warning' : 'checkmark-circle-outline'}
                size={14}
                color={
                  filter === 'low'
                    ? '#ffffff'
                    : lowStockCount > 0
                    ? '#dc2626'
                    : '#15803d'
                }
              />
              <Text
                style={[
                  styles.filterChipText,
                  lowStockCount > 0 && { color: '#dc2626' },
                  filter === 'low' && styles.filterChipTextActive,
                ]}
              >
                Actie nodig ({lowStockCount})
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Scrollbaar formulier voor nieuw artikel (Android fix) */}
      {formOpen ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.formScrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Nieuw voorraadartikel</Text>

            <Text style={styles.label}>Naam *</Text>
            <TextInput
              style={styles.input}
              placeholder="Bijv. F7 filterset, Motorolie 5W30"
              value={name}
              onChangeText={setName}
            />

            <Text style={styles.label}>Eenheid</Text>
            <TextInput
              style={styles.input}
              placeholder="Bijv. stuks, liter, fles"
              value={unit}
              onChangeText={setUnit}
            />

            <View style={styles.qtyInputRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Huidige voorraad</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="decimal-pad"
                  value={currentQty}
                  onChangeText={setCurrentQty}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Minimum voorraad</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="decimal-pad"
                  value={minQty}
                  onChangeText={setMinQty}
                />
              </View>
            </View>

            <Text style={styles.label}>Notities (optioneel)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Merk, typenummer of webshop..."
              value={notes}
              onChangeText={setNotes}
              multiline
            />

            <TouchableOpacity style={styles.saveBtn} onPress={handleCreate}>
              <Text style={styles.saveBtnText}>Artikel opslaan</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons
                name={filter === 'low' ? 'checkmark-circle-outline' : 'cube-outline'}
                size={36}
                color={filter === 'low' ? '#16a34a' : '#94a3b8'}
              />
              <Text style={styles.emptyText}>
                {items.length === 0
                  ? "Nog geen voorraadartikelen. Klik rechtsboven op '+ Nieuw'."
                  : filter === 'low'
                  ? 'Geen tekorten — alle voorraad is op peil!'
                  : 'Geen artikelen gevonden voor deze zoekopdracht.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isLow = item.currentQuantity <= item.minimumQuantity;
            return (
              <TouchableOpacity
                style={[styles.card, isLow && styles.cardLow]}
                activeOpacity={0.75}
                onPress={() => router.push(`/stock/${item.id}`)}
              >
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <Text style={styles.minText}>
                      Minimum: {item.minimumQuantity} {item.unit}
                    </Text>
                  </View>

                  {isLow && (
                    <View style={styles.lowBadge}>
                      <Ionicons name="alert-circle" size={12} color="#dc2626" />
                      <Text style={styles.lowBadgeText}>
                        {item.currentQuantity === 0 ? 'Op' : 'Bijbestellen'}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.cardFooter}>
                  <View style={styles.stepperRow}>
                    <TouchableOpacity
                      style={styles.stepBtn}
                      onPress={() => handleAdjustQuantity(item, -1)}
                    >
                      <Ionicons name="remove" size={18} color="#0f172a" />
                    </TouchableOpacity>
                    <Text
                      style={[
                        styles.qtyText,
                        isLow && { color: '#dc2626' },
                      ]}
                    >
                      {item.currentQuantity} {item.unit}
                    </Text>
                    <TouchableOpacity
                      style={styles.stepBtn}
                      onPress={() => handleAdjustQuantity(item, 1)}
                    >
                      <Ionicons name="add" size={18} color="#0f172a" />
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    onPress={() => handleDelete(item)}
                    style={styles.deleteBtn}
                  >
                    <Ionicons name="trash-outline" size={18} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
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
    gap: 10,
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
  filterRow: { flexDirection: 'row', gap: 8 },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  filterChipActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  filterChipWarning: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
  filterChipLowActive: { backgroundColor: '#dc2626', borderColor: '#dc2626' },
  filterChipText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  filterChipTextActive: { color: '#ffffff' },
  formScrollContent: { padding: 12, paddingBottom: 120 },
  formCard: {
    backgroundColor: '#ffffff',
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
    backgroundColor: '#ffffff',
  },
  qtyInputRow: { flexDirection: 'row', gap: 10 },
  textArea: { minHeight: 72, textAlignVertical: 'top' },
  saveBtn: {
    backgroundColor: '#2563eb',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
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
  cardLow: {
    borderColor: '#fca5a5',
    backgroundColor: '#fffafa',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  itemName: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  minText: { fontSize: 12, color: '#64748b', marginTop: 2 },
  lowBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  lowBadgeText: { fontSize: 11, fontWeight: '700', color: '#dc2626' },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyText: { fontSize: 15, fontWeight: '700', color: '#0f172a', minWidth: 64, textAlign: 'center' },
  deleteBtn: { padding: 6 },
});