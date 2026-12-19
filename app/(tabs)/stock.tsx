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
import { theme } from '../../src/theme/theme';
import {
  Card,
  FilterChip,
  PrimaryButton,
  StatusBadge,
} from '../../src/components/ui';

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
            <Ionicons
              name="search-outline"
              size={18}
              color={theme.colors.textMuted}
            />
            <TextInput
              style={styles.searchInput}
              placeholder="Zoek artikel of notitie..."
              placeholderTextColor={theme.colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons
                  name="close-circle"
                  size={18}
                  color={theme.colors.textMuted}
                />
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
              color={theme.colors.textInverse}
            />
            <Text style={styles.addBtnText}>
              {formOpen ? 'Sluiten' : 'Nieuw'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Filterknoppen: Alle / Actie nodig (Story 4.2.3) */}
        {!formOpen && (
          <View style={styles.filterRow}>
            <FilterChip
              label={`Alle (${items.length})`}
              active={filter === 'all'}
              onPress={() => setFilter('all')}
            />

            <TouchableOpacity
              style={[
                styles.lowFilterChip,
                lowStockCount > 0 && styles.lowFilterChipWarning,
                filter === 'low' && styles.lowFilterChipActive,
              ]}
              onPress={() => setFilter(filter === 'low' ? 'all' : 'low')}
            >
              <Ionicons
                name={lowStockCount > 0 ? 'warning' : 'checkmark-circle-outline'}
                size={14}
                color={
                  filter === 'low'
                    ? theme.colors.textInverse
                    : lowStockCount > 0
                    ? theme.colors.statusDanger
                    : theme.colors.statusOk
                }
              />
              <Text
                style={[
                  styles.lowFilterChipText,
                  lowStockCount > 0 && { color: theme.colors.statusDanger },
                  filter === 'low' && { color: theme.colors.textInverse },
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
          <Card style={styles.formCard}>
            <Text style={styles.formTitle}>Nieuw voorraadartikel</Text>

            <Text style={styles.label}>Naam *</Text>
            <TextInput
              style={styles.input}
              placeholder="Bijv. F7 filterset, Motorolie 5W30"
              placeholderTextColor={theme.colors.textMuted}
              value={name}
              onChangeText={setName}
            />

            <Text style={styles.label}>Eenheid</Text>
            <TextInput
              style={styles.input}
              placeholder="Bijv. stuks, liter, fles"
              placeholderTextColor={theme.colors.textMuted}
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
              placeholderTextColor={theme.colors.textMuted}
              value={notes}
              onChangeText={setNotes}
              multiline
            />

            <PrimaryButton
              title="Artikel opslaan"
              onPress={handleCreate}
              style={{ marginTop: theme.spacing.sm }}
            />
          </Card>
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
                color={
                  filter === 'low'
                    ? theme.colors.statusOk
                    : theme.colors.textMuted
                }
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
                activeOpacity={0.75}
                onPress={() => router.push(`/stock/${item.id}`)}
              >
                <Card style={[styles.card, isLow && styles.cardLow]}>
                  <View style={styles.cardHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemName}>{item.name}</Text>
                      <Text style={styles.minText}>
                        Minimum: {item.minimumQuantity} {item.unit}
                      </Text>
                    </View>

                    {isLow && (
                      <StatusBadge
                        label={item.currentQuantity === 0 ? 'Op' : 'Bijbestellen'}
                        variant="danger"
                      />
                    )}
                  </View>

                  <View style={styles.cardFooter}>
                    <View style={styles.stepperRow}>
                      <TouchableOpacity
                        style={styles.stepBtn}
                        onPress={() => handleAdjustQuantity(item, -1)}
                      >
                        <Ionicons
                          name="remove"
                          size={18}
                          color={theme.colors.text}
                        />
                      </TouchableOpacity>
                      <Text
                        style={[
                          styles.qtyText,
                          isLow && { color: theme.colors.statusDanger },
                        ]}
                      >
                        {item.currentQuantity} {item.unit}
                      </Text>
                      <TouchableOpacity
                        style={styles.stepBtn}
                        onPress={() => handleAdjustQuantity(item, 1)}
                      >
                        <Ionicons
                          name="add"
                          size={18}
                          color={theme.colors.text}
                        />
                      </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                      onPress={() => handleDelete(item)}
                      style={styles.deleteBtn}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={18}
                        color={theme.colors.statusDanger}
                      />
                    </TouchableOpacity>
                  </View>
                </Card>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  topBar: {
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    gap: 10,
  },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 10,
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  searchInput: { flex: 1, fontSize: 14, color: theme.colors.text },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 9,
    borderRadius: theme.radius.sm,
    gap: theme.spacing.xs,
  },
  addBtnText: {
    color: theme.colors.textInverse,
    fontWeight: '600',
    fontSize: 14,
  },
  filterRow: { flexDirection: 'row', gap: theme.spacing.sm },
  lowFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  lowFilterChipWarning: {
    backgroundColor: theme.colors.statusDangerBg,
    borderColor: theme.colors.statusDanger,
  },
  lowFilterChipActive: {
    backgroundColor: theme.colors.statusDanger,
    borderColor: theme.colors.statusDanger,
  },
  lowFilterChipText: {
    ...theme.typography.caption,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  formScrollContent: { padding: theme.spacing.md, paddingBottom: 120 },
  formCard: {
    gap: theme.spacing.sm,
  },
  formTitle: {
    ...theme.typography.subtitle,
    color: theme.colors.text,
  },
  label: {
    ...theme.typography.caption,
    fontWeight: '600',
    color: theme.colors.text,
    marginTop: 2,
  },
  input: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    padding: 10,
    fontSize: 15,
    color: theme.colors.text,
    backgroundColor: theme.colors.surface,
  },
  qtyInputRow: { flexDirection: 'row', gap: 10 },
  textArea: { minHeight: 72, textAlignVertical: 'top' },
  listContent: { padding: theme.spacing.md, gap: 10, paddingBottom: 32 },
  emptyBox: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderStyle: 'dashed',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  emptyText: {
    color: theme.colors.textMuted,
    textAlign: 'center',
    fontSize: 14,
  },
  card: {
    gap: 10,
  },
  cardLow: {
    borderColor: theme.colors.statusDanger,
    backgroundColor: theme.colors.statusDangerBg,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
  },
  itemName: { fontSize: 16, fontWeight: '700', color: theme.colors.text },
  minText: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.surfaceMuted,
  },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyText: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.text,
    minWidth: 64,
    textAlign: 'center',
  },
  deleteBtn: { padding: 6 },
});