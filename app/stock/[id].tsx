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
import { theme } from '../../src/theme/theme';
import { Card, PrimaryButton, StatusBadge } from '../../src/components/ui';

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
        <Card style={styles.card}>
          <View style={styles.headerRow}>
            <StatusBadge
              label={
                isOut
                  ? 'Op (0)'
                  : isLow
                  ? `Bijbestellen (min. ${stockItem.minimumQuantity})`
                  : `Op voorraad (min. ${stockItem.minimumQuantity})`
              }
              variant={isOut ? 'danger' : isLow ? 'warning' : 'ok'}
            />

            <View style={styles.iconActions}>
              <TouchableOpacity
                onPress={() => setEditing((prev) => !prev)}
                style={styles.iconBtn}
              >
                <Ionicons
                  name={editing ? 'close' : 'create-outline'}
                  size={22}
                  color={theme.colors.primary}
                />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleDelete} style={styles.iconBtn}>
                <Ionicons
                  name="trash-outline"
                  size={22}
                  color={theme.colors.statusDanger}
                />
              </TouchableOpacity>
            </View>
          </View>

          {editing ? (
            <View style={styles.editForm}>
              <Text style={styles.label}>Naam *</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholderTextColor={theme.colors.textMuted}
              />

              <Text style={styles.label}>Eenheid</Text>
              <View style={styles.unitRow}>
                {UNIT_PRESETS.map((u) => (
                  <TouchableOpacity
                    key={u}
                    onPress={() => setUnit(u)}
                    style={[styles.unitChip, unit === u && styles.unitChipActive]}
                  >
                    <Text
                      style={[
                        styles.unitText,
                        unit === u && styles.unitTextActive,
                      ]}
                    >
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
              <TextInput
                style={styles.input}
                value={notes}
                onChangeText={setNotes}
                placeholderTextColor={theme.colors.textMuted}
              />

              <PrimaryButton
                title="Wijzigingen opslaan"
                onPress={handleSave}
                style={{ marginTop: theme.spacing.xs }}
              />
            </View>
          ) : (
            <>
              <Text style={styles.title}>{stockItem.name}</Text>
              {stockItem.notes ? (
                <Text style={styles.notes}>{stockItem.notes}</Text>
              ) : null}

              <View style={styles.qtyControlRow}>
                <Text style={styles.qtyLabel}>Huidige voorraad:</Text>
                <View style={styles.stepper}>
                  <TouchableOpacity
                    style={[
                      styles.stepBtn,
                      stockItem.currentQuantity <= 0 && { opacity: 0.4 },
                    ]}
                    disabled={stockItem.currentQuantity <= 0}
                    onPress={() => handleAdjust(-1)}
                  >
                    <Ionicons name="remove" size={18} color={theme.colors.text} />
                  </TouchableOpacity>
                  <View style={styles.qtyBox}>
                    <Text style={styles.qtyValue}>{stockItem.currentQuantity}</Text>
                    <Text style={styles.qtyUnit}>{stockItem.unit}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => handleAdjust(1)}
                  >
                    <Ionicons name="add" size={18} color={theme.colors.text} />
                  </TouchableOpacity>
                </View>
              </View>
            </>
          )}
        </Card>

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
            <Ionicons
              name="link-outline"
              size={32}
              color={theme.colors.textMuted}
            />
            <Text style={styles.placeholderText}>
              Dit artikel is nog niet gekoppeld aan een onderhoudstaak. Open een item onder 'Items' om een taak te koppelen.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {linkedTasks.map((link) => (
              <TouchableOpacity
                key={link.requirementId}
                activeOpacity={0.7}
                onPress={() => router.push(`/item/${link.itemId}`)}
              >
                <Card style={styles.linkCard}>
                  <View style={styles.linkTopRow}>
                    <StatusBadge label={link.itemCategory} variant="primary" />
                    <View style={styles.reqBadge}>
                      <Text style={styles.reqBadgeText}>
                        Nodig: {link.requiredQuantity} {stockItem.unit}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.linkItemName}>{link.itemName}</Text>
                  <Text style={styles.linkTaskTitle}>Taak: {link.taskTitle}</Text>

                  <View style={styles.linkFooter}>
                    <Ionicons
                      name="calendar-outline"
                      size={14}
                      color={theme.colors.textMuted}
                    />
                    <Text style={styles.metaText}>
                      Gepland: {link.nextDueDate}
                    </Text>
                    <Text style={styles.metaDot}>•</Text>
                    <Text style={styles.metaText}>Elke {link.intervalDays}d</Text>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={theme.colors.textMuted}
                      style={{ marginLeft: 'auto' }}
                    />
                  </View>
                </Card>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  content: { padding: theme.spacing.md, gap: 14, paddingBottom: 32 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
  },
  emptyText: { color: theme.colors.textMuted, fontSize: 15 },
  card: {
    gap: theme.spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  iconActions: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  iconBtn: { padding: 4 },
  title: { fontSize: 22, fontWeight: '700', color: theme.colors.text },
  notes: { fontSize: 14, color: theme.colors.textMuted },
  qtyControlRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: theme.spacing.sm,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.surfaceMuted,
  },
  qtyLabel: { fontSize: 15, fontWeight: '600', color: theme.colors.text },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 4,
    gap: theme.spacing.sm,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBox: { alignItems: 'center', minWidth: 50 },
  qtyValue: { fontSize: 17, fontWeight: '700', color: theme.colors.text },
  qtyUnit: { fontSize: 11, color: theme.colors.textMuted },
  editForm: { gap: theme.spacing.sm, marginTop: 4 },
  label: {
    fontSize: 13,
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
  unitRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  unitChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  unitChipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  unitText: { fontSize: 13, color: theme.colors.text },
  unitTextActive: { color: theme.colors.textInverse, fontWeight: '600' },
  twoColRow: { flexDirection: 'row', gap: 10 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.text },
  totalHint: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.primary,
  },
  placeholderBox: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderStyle: 'dashed',
    gap: theme.spacing.sm,
  },
  placeholderText: {
    color: theme.colors.textMuted,
    textAlign: 'center',
    fontSize: 14,
  },
  linkCard: {
    gap: 5,
  },
  linkTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reqBadge: {
    backgroundColor: theme.colors.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  reqBadgeText: {
    color: theme.colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  linkItemName: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.text,
    marginTop: 2,
  },
  linkTaskTitle: {
    fontSize: 14,
    color: theme.colors.textMuted,
    fontWeight: '500',
  },
  linkFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  metaText: { fontSize: 12, color: theme.colors.textMuted },
  metaDot: { color: theme.colors.border, marginHorizontal: 2 },
});