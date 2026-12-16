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
import {
  createTask,
  deleteTask,
  getTasksByItemId,
  updateTask,
} from '../../src/db/taskRepository';
import { Item, Task } from '../../src/types/models';
import { DatePickerField } from '../../src/components/DatePickerField';

const CATEGORIES = ['Woning', 'Tuin', 'Voertuig', 'Overig'] as const;
const INTERVAL_PRESETS = [
  { label: 'Maandelijks (30d)', days: 30 },
  { label: 'Kwartaal (90d)', days: 90 },
  { label: 'Halfjaar (180d)', days: 180 },
  { label: 'Jaarlijks (365d)', days: 365 },
];

function getDefaultDueDate(daysFromNow: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  return date.toISOString().split('T')[0];
}

function getTaskStatus(task: Task): { label: string; color: string; bg: string } {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(task.nextDueDate + 'T00:00:00');
  const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return { label: `${Math.abs(diffDays)}d te laat`, color: '#dc2626', bg: '#fef2f2' };
  }
  if (diffDays === 0) {
    return { label: 'Vandaag gepland', color: '#d97706', bg: '#fffbeb' };
  }
  if (diffDays <= task.warningDaysBefore) {
    return { label: `Over ${diffDays} dagen`, color: '#d97706', bg: '#fffbeb' };
  }
  return { label: `Over ${diffDays} dagen`, color: '#15803d', bg: '#f0fdf4' };
}

export default function ItemDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const itemId = Number(id);

  const [item, setItem] = useState<Item | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [editing, setEditing] = useState(false);

  // Taak formulier state (voor zowel nieuw als bewerken)
  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [intervalDays, setIntervalDays] = useState('180');
  const [warningDays, setWarningDays] = useState('14');
  const [nextDueDate, setNextDueDate] = useState(() => getDefaultDueDate(180));

  // Item bewerk-velden
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('Woning');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');

  const loadData = useCallback(async () => {
    if (Number.isNaN(itemId)) return;
    const [foundItem, itemTasks] = await Promise.all([
      getItemById(itemId),
      getTasksByItemId(itemId),
    ]);
    setItem(foundItem);
    setTasks(itemTasks);

    if (foundItem) {
      setName(foundItem.name);
      setCategory(foundItem.category);
      setLocation(foundItem.location ?? '');
      setNotes(foundItem.notes ?? '');
    }
  }, [itemId]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleSaveItem = async () => {
    if (!item || !name.trim()) return;
    await updateItem(item.id, {
      name: name.trim(),
      category,
      location: location.trim() || null,
      notes: notes.trim() || null,
    });
    setEditing(false);
    await loadData();
  };

  const handleDeleteItem = () => {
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

  const resetTaskForm = () => {
    setEditingTaskId(null);
    setTaskTitle('');
    setTaskDescription('');
    setIntervalDays('180');
    setWarningDays('14');
    setNextDueDate(getDefaultDueDate(180));
    setTaskFormOpen(false);
  };

  const openNewTaskForm = () => {
    if (taskFormOpen && editingTaskId === null) {
      resetTaskForm();
    } else {
      resetTaskForm();
      setTaskFormOpen(true);
    }
  };

  const openEditTaskForm = (task: Task) => {
    setEditingTaskId(task.id);
    setTaskTitle(task.title);
    setTaskDescription(task.description ?? '');
    setIntervalDays(String(task.intervalDays));
    setWarningDays(String(task.warningDaysBefore));
    setNextDueDate(task.nextDueDate);
    setTaskFormOpen(true);
  };

  const handleSelectPreset = (days: number) => {
    setIntervalDays(String(days));
    if (editingTaskId === null) {
      setNextDueDate(getDefaultDueDate(days));
    }
  };

  const handleSaveTask = async () => {
    if (!item) return;
    const trimmedTitle = taskTitle.trim();
    const parsedInterval = parseInt(intervalDays, 10);
    const parsedWarning = parseInt(warningDays, 10) || 14;

    if (!trimmedTitle || Number.isNaN(parsedInterval) || parsedInterval <= 0) {
      const msg = 'Vul een taaknaam en een geldig interval (aantal dagen) in.';
      Platform.OS === 'web' ? window.alert(msg) : Alert.alert('Ongeldige invoer', msg);
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDueDate.trim())) {
      const msg = 'Gebruik het datumformaat JJJJ-MM-DD (bijv. 2027-06-15).';
      Platform.OS === 'web' ? window.alert(msg) : Alert.alert('Ongeldige datum', msg);
      return;
    }

    const payload = {
      title: trimmedTitle,
      description: taskDescription.trim() || null,
      intervalDays: parsedInterval,
      warningDaysBefore: parsedWarning,
      nextDueDate: nextDueDate.trim(),
    };

    if (editingTaskId !== null) {
      await updateTask(editingTaskId, payload);
    } else {
      await createTask({ itemId: item.id, ...payload });
    }

    resetTaskForm();
    await loadData();
  };

  const handleDeleteTask = (task: Task) => {
    const performDelete = async () => {
      if (editingTaskId === task.id) resetTaskForm();
      await deleteTask(task.id);
      await loadData();
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Taak "${task.title}" verwijderen?`)) performDelete();
    } else {
      Alert.alert('Taak verwijderen', `Taak "${task.title}" verwijderen?`, [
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
            <TouchableOpacity onPress={handleDeleteItem} style={styles.iconBtn}>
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

            <TouchableOpacity style={styles.saveBtn} onPress={handleSaveItem}>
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

      {/* Onderhoudstaken Sectie */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Onderhoudstaken ({tasks.length})</Text>
        <TouchableOpacity style={styles.smallAddBtn} onPress={openNewTaskForm}>
          <Ionicons
            name={taskFormOpen && editingTaskId === null ? 'close' : 'add'}
            size={18}
            color="#ffffff"
          />
          <Text style={styles.smallAddBtnText}>
            {taskFormOpen && editingTaskId === null ? 'Sluiten' : 'Nieuwe taak'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Formulier nieuwe of te bewerken taak */}
      {taskFormOpen && (
        <View style={styles.formCard}>
          <View style={styles.formHeaderRow}>
            <Text style={styles.formTitle}>
              {editingTaskId !== null ? 'Taak bewerken' : 'Periodieke taak toevoegen'}
            </Text>
            {editingTaskId !== null && (
              <TouchableOpacity onPress={resetTaskForm}>
                <Ionicons name="close" size={20} color="#64748b" />
              </TouchableOpacity>
            )}
          </View>

          <Text style={styles.label}>Taaknaam *</Text>
          <TextInput
            style={styles.input}
            placeholder="Bijv. Filters vervangen, Olie verversen"
            value={taskTitle}
            onChangeText={setTaskTitle}
          />

          <Text style={styles.label}>Snelkeuze interval</Text>
          <View style={styles.catRow}>
            {INTERVAL_PRESETS.map((preset) => (
              <TouchableOpacity
                key={preset.days}
                onPress={() => handleSelectPreset(preset.days)}
                style={[
                  styles.catChip,
                  Number(intervalDays) === preset.days && styles.catChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.catText,
                    Number(intervalDays) === preset.days && styles.catTextActive,
                  ]}
                >
                  {preset.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.twoColRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Interval (dagen) *</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={intervalDays}
                onChangeText={setIntervalDays}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Waarschuwing vooraf (d)</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={warningDays}
                onChangeText={setWarningDays}
              />
            </View>
          </View>

          <Text style={styles.label}>Eerstvolgende vervaldatum *</Text>
          <DatePickerField value={nextDueDate} onChange={setNextDueDate} />

          <Text style={styles.label}>Instructies / Toelichting (optioneel)</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Bijv. Eerst stroom uitschakelen, stofzuigen..."
            value={taskDescription}
            onChangeText={setTaskDescription}
            multiline
          />

          <TouchableOpacity style={styles.saveBtn} onPress={handleSaveTask}>
            <Text style={styles.saveBtnText}>
              {editingTaskId !== null ? 'Wijzigingen opslaan' : 'Taak opslaan'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Lijst van gekoppelde taken */}
      {tasks.length === 0 ? (
        <View style={styles.placeholderBox}>
          <Ionicons name="calendar-outline" size={32} color="#94a3b8" />
          <Text style={styles.placeholderText}>
            Nog geen onderhoudstaken gekoppeld aan {item.name}. Klik op '+ Nieuwe taak'.
          </Text>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {tasks.map((task) => {
            const status = getTaskStatus(task);
            return (
              <View key={task.id} style={styles.taskCard}>
                <View style={styles.taskTopRow}>
                  <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
                    <Text style={[styles.statusText, { color: status.color }]}>
                      {status.label}
                    </Text>
                  </View>
                  <View style={styles.iconActions}>
                    <TouchableOpacity onPress={() => openEditTaskForm(task)}>
                      <Ionicons name="create-outline" size={19} color="#2563eb" />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDeleteTask(task)}>
                      <Ionicons name="trash-outline" size={19} color="#ef4444" />
                    </TouchableOpacity>
                  </View>
                </View>

                <Text style={styles.taskTitle}>{task.title}</Text>

                <View style={styles.taskMetaRow}>
                  <Ionicons name="calendar-outline" size={14} color="#64748b" />
                  <Text style={styles.metaText}>Gepland: {task.nextDueDate}</Text>
                  <Text style={styles.metaDot}>•</Text>
                  <Ionicons name="repeat-outline" size={14} color="#64748b" />
                  <Text style={styles.metaText}>Elke {task.intervalDays}d</Text>
                </View>

                {task.description ? (
                  <Text style={styles.taskDesc}>{task.description}</Text>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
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
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  badge: { backgroundColor: '#eff6ff', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  badgeText: { color: '#1d4ed8', fontSize: 12, fontWeight: '600' },
  iconActions: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  iconBtn: { padding: 4 },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a', marginBottom: 6 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 },
  metaText: { fontSize: 13, color: '#64748b' },
  metaDot: { color: '#cbd5e1', marginHorizontal: 2 },
  notes: { fontSize: 14, color: '#334155', marginTop: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  editForm: { gap: 8, marginTop: 6 },
  formCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    gap: 8,
  },
  formHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  formTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginTop: 4 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, fontSize: 15, color: '#0f172a' },
  textArea: { minHeight: 64, textAlignVertical: 'top' },
  twoColRow: { flexDirection: 'row', gap: 10 },
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  catChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1' },
  catChipActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  catText: { fontSize: 12, color: '#334155' },
  catTextActive: { color: '#ffffff', fontWeight: '600' },
  saveBtn: { backgroundColor: '#2563eb', padding: 12, borderRadius: 8, alignItems: 'center', marginTop: 8 },
  saveBtnText: { color: '#ffffff', fontWeight: '600', fontSize: 15 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  smallAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2563eb',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    gap: 4,
  },
  smallAddBtnText: { color: '#ffffff', fontWeight: '600', fontSize: 13 },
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
  taskCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 6,
  },
  taskTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusText: { fontSize: 12, fontWeight: '700' },
  taskTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  taskMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  taskDesc: { fontSize: 13, color: '#475569', marginTop: 4, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
});