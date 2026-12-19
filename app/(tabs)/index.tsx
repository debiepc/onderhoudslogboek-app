import React, { useCallback, useMemo, useState, useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Alert,
  Platform
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getAllTasksWithItem, TaskWithItem } from '../../src/db/taskRepository';
import {
  getRequirementsForTask,
  TaskRequirementWithStock,
} from '../../src/db/taskStockRepository';

import {
  sendTestNotification,
  syncLocalNotifications,
} from '../../src/services/notifications';

type FilterMode = 'all' | 'overdue' | 'upcoming';

interface TaskStatusInfo {
  diffDays: number;
  label: string;
  color: string;
  bg: string;
  bucket: 'overdue' | 'upcoming' | 'planned';
}

function getTaskStatusInfo(task: TaskWithItem): TaskStatusInfo {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(task.nextDueDate + 'T00:00:00');
  const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      diffDays,
      label: `${Math.abs(diffDays)}d te laat`,
      color: '#dc2626',
      bg: '#fef2f2',
      bucket: 'overdue',
    };
  }
  if (diffDays === 0) {
    return {
      diffDays,
      label: 'Vandaag',
      color: '#d97706',
      bg: '#fffbeb',
      bucket: 'upcoming',
    };
  }
  if (diffDays <= task.warningDaysBefore) {
    return {
      diffDays,
      label: `Over ${diffDays}d`,
      color: '#d97706',
      bg: '#fffbeb',
      bucket: 'upcoming',
    };
  }
  return {
    diffDays,
    label: `Over ${diffDays}d`,
    color: '#15803d',
    bg: '#f0fdf4',
    bucket: 'planned',
  };
}

export default function DashboardScreen() {
  const router = useRouter();
  const [tasks, setTasks] = useState<TaskWithItem[]>([]);
  const [requirementsMap, setRequirementsMap] = useState<
    Record<number, TaskRequirementWithStock[]>
  >({});
  const [filter, setFilter] = useState<FilterMode>('all');

  const loadDashboard = useCallback(async () => {
    const data = await getAllTasksWithItem();
    setTasks(data);

    const reqPairs = await Promise.all(
      data.map(async (t) => [t.id, await getRequirementsForTask(t.id)] as const)
    );
    setRequirementsMap(Object.fromEntries(reqPairs));
    const reqMap = Object.fromEntries(reqPairs);
    setRequirementsMap(reqMap);
    syncLocalNotifications(data, reqMap).catch(() => {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const itemId = response.notification.request.content.data?.itemId;
        if (itemId) {
          router.push(`/item/${itemId}`);
        }
      }
    );

    return () => subscription.remove();
  }, [router]);

  const enriched = useMemo(
    () =>
      tasks.map((task) => {
        const reqs = requirementsMap[task.id] ?? [];
        const shortages = reqs.filter((r) => r.currentQuantity < r.requiredQuantity);
        return {
          task,
          status: getTaskStatusInfo(task),
          shortages,
        };
      }),
    [tasks, requirementsMap]
  );

  const counts = useMemo(() => {
    let overdue = 0;
    let upcoming = 0;
    let planned = 0;
    for (const entry of enriched) {
      if (entry.status.bucket === 'overdue') overdue++;
      else if (entry.status.bucket === 'upcoming') upcoming++;
      else planned++;
    }
    return { overdue, upcoming, planned };
  }, [enriched]);

  // Pre-onderhoud voorraadcheck voor taken die te laat of binnenkort zijn (Story 4.2.1)
// Gecombineerde voorraadcheck over alle aankomende & vervallen taken (Story 4.2.2)
  const combinedShortages = useMemo(() => {
    const totals = new Map<
      number,
      {
        stockItemId: number;
        stockName: string;
        stockUnit: string;
        currentQuantity: number;
        totalRequired: number;
        taskCount: number;
        taskLabels: string[];
      }
    >();

    for (const entry of enriched) {
      if (entry.status.bucket !== 'overdue' && entry.status.bucket !== 'upcoming') {
        continue;
      }
      const reqs = requirementsMap[entry.task.id] ?? [];
      for (const req of reqs) {
        const existing = totals.get(req.stockItemId);
        const label = `${entry.task.itemName} (${entry.task.title})`;
        if (existing) {
          existing.totalRequired = Number(
            (existing.totalRequired + req.requiredQuantity).toFixed(2)
          );
          existing.taskCount += 1;
          existing.taskLabels.push(label);
        } else {
          totals.set(req.stockItemId, {
            stockItemId: req.stockItemId,
            stockName: req.stockName,
            stockUnit: req.stockUnit,
            currentQuantity: req.currentQuantity,
            totalRequired: req.requiredQuantity,
            taskCount: 1,
            taskLabels: [label],
          });
        }
      }
    }

    return Array.from(totals.values())
      .filter((item) => item.currentQuantity < item.totalRequired)
      .map((item) => ({
        ...item,
        missing: Number((item.totalRequired - item.currentQuantity).toFixed(2)),
      }));
  }, [enriched, requirementsMap]);

  const filtered = useMemo(() => {
    if (filter === 'all') return enriched;
    return enriched.filter((entry) => entry.status.bucket === filter);
  }, [enriched, filter]);

  return (
    <View style={styles.container}>
      {/* Samenvatting tellers (tevens filterknoppen) */}
      <View style={styles.summaryRow}>
        <TouchableOpacity
          style={[
            styles.summaryCard,
            styles.summaryOverdue,
            filter === 'overdue' && styles.summaryActiveOverdue,
          ]}
          activeOpacity={0.75}
          onPress={() => setFilter(filter === 'overdue' ? 'all' : 'overdue')}
        >
          <Text style={[styles.summaryValue, { color: '#dc2626' }]}>{counts.overdue}</Text>
          <Text style={styles.summaryLabel}>Te laat</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.summaryCard,
            styles.summaryUpcoming,
            filter === 'upcoming' && styles.summaryActiveUpcoming,
          ]}
          activeOpacity={0.75}
          onPress={() => setFilter(filter === 'upcoming' ? 'all' : 'upcoming')}
        >
          <Text style={[styles.summaryValue, { color: '#d97706' }]}>{counts.upcoming}</Text>
          <Text style={styles.summaryLabel}>Binnenkort</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.summaryCard,
            styles.summaryPlanned,
            filter === 'all' && styles.summaryActivePlanned,
          ]}
          activeOpacity={0.75}
          onPress={() => setFilter('all')}
        >
          <Text style={[styles.summaryValue, { color: '#15803d' }]}>{counts.planned}</Text>
          <Text style={styles.summaryLabel}>Gepland</Text>
        </TouchableOpacity>
      </View>

      {/* Pre-onderhoud voorraadcheck waarschuwingskaart (Story 4.2.1) */}
      {/* Gecombineerde pre-onderhoud voorraadcheck waarschuwingskaart (Story 4.2.1 & 4.2.2) */}
      {combinedShortages.length > 0 && (
        <View style={styles.warningCard}>
          <TouchableOpacity
            style={styles.warningHeader}
            activeOpacity={0.75}
            onPress={() => router.push('/(tabs)/stock')}
          >
            <Ionicons name="warning" size={20} color="#dc2626" />
            <Text style={styles.warningTitle}>
              {combinedShortages.length === 1
                ? '1 materiaal komt tekort voor aankomend onderhoud'
                : `${combinedShortages.length} materialen komen tekort voor aankomend onderhoud`}
            </Text>
            <Ionicons name="chevron-forward" size={18} color="#991b1b" />
          </TouchableOpacity>
          <View style={styles.warningList}>
            {combinedShortages.map((item) => (
              <TouchableOpacity
                key={item.stockItemId}
                activeOpacity={0.7}
                onPress={() => router.push(`/stock/${item.stockItemId}`)}
              >
                <Text style={styles.warningItemText}>
                  • <Text style={{ fontWeight: '700' }}>{item.stockName}</Text>:{' '}
                  {item.currentQuantity}/{item.totalRequired} {item.stockUnit} (
                  <Text style={{ fontWeight: '700' }}>
                    {item.missing} {item.stockUnit} tekort
                  </Text>{' '}
                  over {item.taskCount} {item.taskCount === 1 ? 'taak' : 'taken'})
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Testmelding knop (alleen op Android/iOS) */}
      {Platform.OS !== 'web' && (
        <TouchableOpacity
          style={styles.testNotifBtn}
          onPress={async () => {
            const ok = await sendTestNotification();
            if (!ok) {
              Alert.alert(
                'Geen toestemming',
                'Geef de app toestemming voor meldingen in de Android-instellingen.'
              );
            }
          }}
        >
          <Ionicons name="notifications-outline" size={16} color="#2563eb" />
          <Text style={styles.testNotifText}>Testmelding sturen (2s)</Text>
        </TouchableOpacity>
      )}

      {/* Chronologische takenlijst */}
      <FlatList
        data={filtered}
        keyExtractor={(entry) => String(entry.task.id)}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="checkmark-circle-outline" size={38} color="#94a3b8" />
            <Text style={styles.emptyText}>
              {tasks.length === 0
                ? "Nog geen onderhoudstaken gepland. Voeg een taak toe onder 'Items'."
                : 'Geen taken in deze filtercategorie.'}
            </Text>
          </View>
        }
        renderItem={({ item: { task, status, shortages } }) => (
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.75}
            onPress={() => router.push(`/item/${task.itemId}`)}
          >
            <View style={styles.cardTopRow}>
              <View style={styles.catBadge}>
                <Text style={styles.catBadgeText}>{task.itemCategory}</Text>
              </View>
              <View style={styles.badgeGroup}>
                {shortages.length > 0 && (
                  <View style={styles.shortageBadge}>
                    <Ionicons name="alert-circle" size={12} color="#dc2626" />
                    <Text style={styles.shortageBadgeText}>Tekort</Text>
                  </View>
                )}
                <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
                  <Text style={[styles.statusText, { color: status.color }]}>
                    {status.label}
                  </Text>
                </View>
              </View>
            </View>

            <Text style={styles.taskTitle}>{task.title}</Text>
            <Text style={styles.itemName}>
              {task.itemName}
              {task.itemLocation ? ` • ${task.itemLocation}` : ''}
            </Text>

            <View style={styles.cardFooter}>
              <Ionicons name="calendar-outline" size={14} color="#64748b" />
              <Text style={styles.metaText}>{task.nextDueDate}</Text>
              <Text style={styles.metaDot}>•</Text>
              <Ionicons name="repeat-outline" size={14} color="#64748b" />
              <Text style={styles.metaText}>Elke {task.intervalDays}d</Text>
              <Ionicons
                name="chevron-forward"
                size={16}
                color="#94a3b8"
                style={{ marginLeft: 'auto' }}
              />
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 12,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  summaryOverdue: { borderTopWidth: 3, borderTopColor: '#dc2626' },
  summaryUpcoming: { borderTopWidth: 3, borderTopColor: '#d97706' },
  summaryPlanned: { borderTopWidth: 3, borderTopColor: '#16a34a' },
  summaryActiveOverdue: { backgroundColor: '#fef2f2', borderColor: '#dc2626' },
  summaryActiveUpcoming: { backgroundColor: '#fffbeb', borderColor: '#d97706' },
  summaryActivePlanned: { backgroundColor: '#f0fdf4', borderColor: '#16a34a' },
  summaryValue: { fontSize: 22, fontWeight: '700' },
  summaryLabel: { fontSize: 12, color: '#64748b', marginTop: 2, fontWeight: '500' },
  warningCard: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: 12,
    marginHorizontal: 12,
    marginBottom: 12,
    padding: 12,
    gap: 6,
  },
  warningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  warningTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#991b1b',
  },
  warningList: { gap: 3, paddingLeft: 2 },
  warningItemText: { fontSize: 12.5, color: '#7f1d1d', lineHeight: 18 },
  listContent: { padding: 12, paddingTop: 2, gap: 10, paddingBottom: 32 },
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
    gap: 5,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badgeGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  catBadge: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  catBadgeText: { color: '#1d4ed8', fontSize: 11, fontWeight: '600' },
  shortageBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  shortageBadgeText: { fontSize: 11, fontWeight: '700', color: '#dc2626' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusText: { fontSize: 12, fontWeight: '700' },
  taskTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginTop: 2 },
  itemName: { fontSize: 13, color: '#475569' },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  metaText: { fontSize: 12, color: '#64748b' },
  metaDot: { color: '#cbd5e1', marginHorizontal: 2 },

  testNotifBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: 12,
    marginBottom: 10,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  testNotifText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2563eb',
  },
});