import React, { useCallback, useMemo, useState, useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Platform,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getAllTasksWithItem, TaskWithItem } from '../../src/db/taskRepository';
import {
  getRequirementsForTask,
  TaskRequirementWithStock,
} from '../../src/db/taskStockRepository';
import { syncLocalNotifications } from '../../src/services/notifications';
import { theme } from '../../src/theme/theme';
import { Card, StatusBadge, type StatusVariant } from '../../src/components/ui';

type FilterMode = 'all' | 'overdue' | 'upcoming';

interface TaskStatusInfo {
  diffDays: number;
  label: string;
  variant: StatusVariant;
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
      variant: 'danger',
      bucket: 'overdue',
    };
  }
  if (diffDays === 0) {
    return {
      diffDays,
      label: 'Vandaag',
      variant: 'warning',
      bucket: 'upcoming',
    };
  }
  if (diffDays <= task.warningDaysBefore) {
    return {
      diffDays,
      label: `Over ${diffDays}d`,
      variant: 'warning',
      bucket: 'upcoming',
    };
  }
  return {
    diffDays,
    label: `Over ${diffDays}d`,
    variant: 'ok',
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

  // Gecombineerde voorraadcheck over alle aankomende & vervallen taken (Story 4.2.1 & 4.2.2)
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
          <Text style={[styles.summaryValue, { color: theme.colors.statusDanger }]}>
            {counts.overdue}
          </Text>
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
          <Text style={[styles.summaryValue, { color: theme.colors.statusWarning }]}>
            {counts.upcoming}
          </Text>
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
          <Text style={[styles.summaryValue, { color: theme.colors.statusOk }]}>
            {counts.planned}
          </Text>
          <Text style={styles.summaryLabel}>Gepland</Text>
        </TouchableOpacity>
      </View>

      {/* Gecombineerde pre-onderhoud voorraadcheck waarschuwingskaart (Story 4.2.1 & 4.2.2) */}
      {combinedShortages.length > 0 && (
        <View style={styles.warningCard}>
          <TouchableOpacity
            style={styles.warningHeader}
            activeOpacity={0.75}
            onPress={() => router.push('/(tabs)/stock')}
          >
            <Ionicons name="warning" size={20} color={theme.colors.statusDanger} />
            <Text style={styles.warningTitle}>
              {combinedShortages.length === 1
                ? '1 materiaal komt tekort voor aankomend onderhoud'
                : `${combinedShortages.length} materialen komen tekort voor aankomend onderhoud`}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={theme.colors.statusDanger} />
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

      {/* Chronologische takenlijst */}
      <FlatList
        data={filtered}
        keyExtractor={(entry) => String(entry.task.id)}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons
              name="checkmark-circle-outline"
              size={38}
              color={theme.colors.textMuted}
            />
            <Text style={styles.emptyText}>
              {tasks.length === 0
                ? "Nog geen onderhoudstaken gepland. Voeg een taak toe onder 'Items'."
                : 'Geen taken in deze filtercategorie.'}
            </Text>
          </View>
        }
        renderItem={({ item: { task, status, shortages } }) => (
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push(`/item/${task.itemId}`)}
          >
            <Card style={styles.card}>
              <View style={styles.cardTopRow}>
                <StatusBadge label={task.itemCategory} variant="primary" />
                <View style={styles.badgeGroup}>
                  {shortages.length > 0 && (
                    <StatusBadge label="Tekort" variant="danger" />
                  )}
                  <StatusBadge label={status.label} variant={status.variant} />
                </View>
              </View>

              <Text style={styles.taskTitle}>{task.title}</Text>
              <Text style={styles.itemName}>
                {task.itemName}
                {task.itemLocation ? ` • ${task.itemLocation}` : ''}
              </Text>

              <View style={styles.cardFooter}>
                <Ionicons
                  name="calendar-outline"
                  size={14}
                  color={theme.colors.textMuted}
                />
                <Text style={styles.metaText}>{task.nextDueDate}</Text>
                <Text style={styles.metaDot}>•</Text>
                <Ionicons
                  name="repeat-outline"
                  size={14}
                  color={theme.colors.textMuted}
                />
                <Text style={styles.metaText}>Elke {task.intervalDays}d</Text>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={theme.colors.textMuted}
                  style={{ marginLeft: 'auto' }}
                />
              </View>
            </Card>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.md,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  summaryOverdue: { borderTopWidth: 3, borderTopColor: theme.colors.statusDanger },
  summaryUpcoming: { borderTopWidth: 3, borderTopColor: theme.colors.statusWarning },
  summaryPlanned: { borderTopWidth: 3, borderTopColor: theme.colors.statusOk },
  summaryActiveOverdue: {
    backgroundColor: theme.colors.statusDangerBg,
    borderColor: theme.colors.statusDanger,
  },
  summaryActiveUpcoming: {
    backgroundColor: theme.colors.statusWarningBg,
    borderColor: theme.colors.statusWarning,
  },
  summaryActivePlanned: {
    backgroundColor: theme.colors.statusOkBg,
    borderColor: theme.colors.statusOk,
  },
  summaryValue: { fontSize: 22, fontWeight: '700' },
  summaryLabel: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 2,
    fontWeight: '500',
  },
  warningCard: {
    backgroundColor: theme.colors.statusDangerBg,
    borderWidth: 1,
    borderColor: theme.colors.statusDanger,
    borderRadius: theme.radius.md,
    marginHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.md,
    padding: theme.spacing.md,
    gap: 6,
  },
  warningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  warningTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.statusDanger,
  },
  warningList: { gap: 3, paddingLeft: 2 },
  warningItemText: {
    fontSize: 12.5,
    color: theme.colors.text,
    lineHeight: 18,
  },
  listContent: {
    padding: theme.spacing.md,
    paddingTop: 2,
    gap: 10,
    paddingBottom: theme.spacing.xxl,
  },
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
    gap: 5,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badgeGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  taskTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.text,
    marginTop: 2,
  },
  itemName: {
    ...theme.typography.caption,
    color: theme.colors.textMuted,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.surfaceMuted,
  },
  metaText: { fontSize: 12, color: theme.colors.textMuted },
  metaDot: { color: theme.colors.border, marginHorizontal: 2 },
});