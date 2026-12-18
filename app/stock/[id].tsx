import React, { useCallback, useState } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  KeyboardAvoidingView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  deleteStockItem,
  getStockItemById,
  updateStockItem,
  updateStockQuantity,
} from '../../src/db/stockRepository';
import {
  getLinkedTasksForStockItem,
  LinkedTaskForStock,
} from '../../src/db/taskStockRepository';
import { StockItem } from '../../src/types/models';

const UNIT_PRESETS = ['stuks', 'liter', 'ml', 'gram', 'set'] as const;

export default function StockDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const stockId = Number(id);

  const [stockItem, setStockItem] = useState<StockItem | null>(null);
  const [linkedTasks, setLinkedTasks] = useState<LinkedTaskForStock[]>([]);
  const [editing, setEditing] = useState(false);

  // Bewerk-velden
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('stuks');
  const [currentQty, setCurrentQty] = useState('0');
  const [minQty, setMinQty] = useState('1');
  const [notes, setNotes] = useState('');

  const loadData = useCallback(async () => {
    if (Number.isNaN(stockId)) return;
    const [found, links] = await Promise.all([
      getStockItemById(stockId),
      getLinkedTasksForStockItem(stockId),
    ]);
    setStockItem(found);
    setLinkedTasks(links);

    if (found) {
      setName(found.name);
      setUnit(found.unit);
      setCurrentQty(String(found.currentQuantity));
      setMinQty(String(found.minimumQuantity));
      setNotes(found.notes ?? '');
    }
  }, [stockId]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleAdjust = async (delta: number) => {
    if (!stockItem) return;
    const next = Math.max(0, Number((stockItem.currentQuantity + delta).toFixed(2)));
    await updateStockQuantity(stockItem.id, next);
    await loadData();
  };

  const handleSave = async () => {
    if (!stockItem || !name.trim()) return;
    const parsedCur = parseFloat(currentQty.replace(',', '.'));
    const parsedMin = parseFloat(minQty.replace(',', '.'));
    if (Number.isNaN(parsedCur) || Number.isNaN(parsedMin)) return;

    await updateStockItem(stockItem.id, {
      name: name.trim(),
      unit: unit.trim() || 'stuks',
      currentQuantity: parsedCur,
      minimumQuantity: parsedMin,
      notes: notes.trim() || null,
    });
    setEditing(false);
    await loadData();
  };

  const handleDelete = () => {
    if (!stockItem) return;
    const performDelete = async () => {
      await deleteStockItem(stockItem.id);
      router.back();
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Voorraadartikel "${stockItem.name}" verwijderen?`)) {
        performDelete();
      }
    } else {
      Alert.alert('Verwijderen', `Voorraadartikel "${stockItem.name}" verwijderen?`, [
        { text: 'Annuleren', style: 'cancel' },
        { text: 'Verwijderen', style: 'destructive', onPress: performDelete },
      ]);
    }
  };

  if (!stockItem) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: 'Voorraad details' }} />
        <Text style={styles.emptyText}>Voorraadartikel niet gevonden...</Text>
      </View>
    );
  }

  const isOut = stockItem.currentQuantity <= 0;
  const isLow = stockItem.currentQuantity <= stockItem.minimumQuantity;
  const totalNeededPerCycle = linkedTasks.reduce(
    (sum, t) => sum + t.requiredQuantity,
    0
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Stack.Screen options={{ title: stockItem.name }} />

        {/* Hoofdkaart voorraadartikel */}
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View
              style={[
                styles.statusBadge,
                isOut ? styles.badgeDanger : isLow ? styles.badgeWarning : styles.badgeOk,
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  isOut ? styles.textDanger : isLow ? styles.textWarning : styles.textOk,
                ]}
              >
                {isOut
                  ? 'Op (0)'
                  : isLow
                  ? `Bijbestellen (min. ${stockItem.minimumQuantity})`
                  : `Op voorraad (min. ${stockItem.minimumQuantity})`}
              </Text>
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
                  <Text style={styles.label}>Huidige voorraad</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={currentQty}
                    onChangeText={setCurrentQty}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Minimumvoorraad</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={minQty}
                    onChangeText={setMinQty}
                  />
                </View>
              </View>

              <Text style={styles.label}>Notities</Text>
              <TextInput style={styles.input} value={notes} onChangeText={setNotes} />

              <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveBtnText}>Wijzigingen opslaan</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <Text style={styles.title}>{stockItem.name}</Text>
              {stockItem.notes ? <Text style={styles.notes}>{stockItem.notes}</Text> : null}

              <View style={styles.qtyControlRow}>
                <Text style={styles.qtyLabel}>Huidige voorraad:</Text>
                <View style={styles.stepper}>
                  <TouchableOpacity
                    style={[styles.stepBtn, stockItem.currentQuantity <= 0 && { opacity: 0.4 }]}
                    disabled={stockItem.currentQuantity <= 0}
                    onPress={() => handleAdjust(-1)}
                  >
                    <Ionicons name="remove" size={18} color="#0f172a" />
                  </TouchableOpacity>
                  <View style={styles.qtyBox}>
                    <Text style={styles.qtyValue}>{stockItem.currentQuantity}</Text>
                    <Text style={styles.qtyUnit}>{stockItem.unit}</Text>
                  </View>
                  <TouchableOpacity style={styles.stepBtn} onPress={() => handleAdjust(1)}>
                    <Ionicons name="add" size={18} color="#0f172a" />
                  </TouchableOpacity>
                </View>
              </View>
            </>
          )}
        </View>

        {/* Sectie: Gekoppelde items en onderhoudstaken (Story 3.1.3) */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Gebruikt bij onderhoud ({linkedTasks.length})
          </Text>
          {linkedTasks.length > 0 && (
            <Text style={styles.totalHint}>
              Totaal: {totalNeededPerCycle} {stockItem.unit}
            </Text>
          )}
        </View>

        {linkedTasks.length === 0 ? (
          <View style={styles.placeholderBox}>
            <Ionicons name="link-outline" size={32} color="#94a3b8" />
            <Text style={styles.placeholderText}>
              Dit artikel is nog niet gekoppeld aan een onderhoudstaak. Open een item onder 'Items' om een taak te koppelen.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {linkedTasks.map((link) => (
              <TouchableOpacity
                key={link.requirementId}
                style={styles.linkCard}
                activeOpacity={0.7}
                onPress={() => router.push(`/item/${link.itemId}`)}
              >
                <View style={styles.linkTopRow}>
                  <View style={styles.catBadge}>
                    <Text style={styles.catBadgeText}>{link.itemCategory}</Text>
                  </View>
                  <View style={styles.reqBadge}>
                    <Text style={styles.reqBadgeText}>
                      Nodig: {link.requiredQuantity} {stockItem.unit}
                    </Text>
                  </View>
                </View>

                <Text style={styles.linkItemName}>{link.itemName}</Text>
                <Text style={styles.linkTaskTitle}>Taak: {link.taskTitle}</Text>

                <View style={styles.linkFooter}>
                  <Ionicons name="calendar-outline" size={14} color="#64748b" />
                  <Text style={styles.metaText}>Gepland: {link.nextDueDate}</Text>
                  <Text style={styles.metaDot}>•</Text>
                  <Text style={styles.metaText}>Elke {link.intervalDays}d</Text>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color="#94a3b8"
                    style={{ marginLeft: 'auto' }}
                  />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 14, gap: 14, paddingBottom: 32 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { color: '#64748b', fontSize: 15 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeOk: { backgroundColor: '#f0fdf4' },
  badgeWarning: { backgroundColor: '#fffbeb' },
  badgeDanger: { backgroundColor: '#fef2f2' },
  statusText: { fontSize: 12, fontWeight: '700' },
  textOk: { color: '#15803d' },
  textWarning: { color: '#d97706' },
  textDanger: { color: '#dc2626' },
  iconActions: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  iconBtn: { padding: 4 },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  notes: { fontSize: 14, color: '#475569' },
  qtyControlRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  qtyLabel: { fontSize: 15, fontWeight: '600', color: '#334155' },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 4,
    gap: 8,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBox: { alignItems: 'center', minWidth: 50 },
  qtyValue: { fontSize: 17, fontWeight: '700', color: '#0f172a' },
  qtyUnit: { fontSize: 11, color: '#64748b' },
  editForm: { gap: 8, marginTop: 4 },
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
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  totalHint: { fontSize: 13, fontWeight: '600', color: '#2563eb' },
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
  linkCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 5,
  },
  linkTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  catBadge: { backgroundColor: '#eff6ff', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  catBadgeText: { color: '#1d4ed8', fontSize: 11, fontWeight: '600' },
  reqBadge: { backgroundColor: '#f1f5f9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  reqBadgeText: { color: '#0f172a', fontSize: 12, fontWeight: '700' },
  linkItemName: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginTop: 2 },
  linkTaskTitle: { fontSize: 14, color: '#334155', fontWeight: '500' },
  linkFooter: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  metaText: { fontSize: 12, color: '#64748b' },
  metaDot: { color: '#cbd5e1', marginHorizontal: 2 },
});