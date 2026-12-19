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
  createItem,
  deleteItem,
  getAllItems,
} from '../../src/db/itemRepository';
import { Item } from '../../src/types/models';

const CATEGORIES = ['Woning', 'Tuin', 'Voertuig', 'Overig'] as const;

export default function ItemsScreen() {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Alle');
  const [selectedLocation, setSelectedLocation] = useState<string>('Alle');
  const [formOpen, setFormOpen] = useState(false);

  // Nieuw item formuliervelden
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('Woning');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');

  const loadItems = useCallback(async () => {
    const data = await getAllItems();
    setItems(data);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadItems();
    }, [loadItems])
  );

  // Dynamische lijst van unieke locaties uit opgeslagen items
  const availableLocations = useMemo(() => {
    const locs = new Set<string>();
    items.forEach((item) => {
      if (item.location && item.location.trim().length > 0) {
        locs.add(item.location.trim());
      }
    });
    return ['Alle', ...Array.from(locs).sort((a, b) => a.localeCompare(b))];
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== 'Alle' && item.category !== selectedCategory) {
        return false;
      }
      if (
        selectedLocation !== 'Alle' &&
        (item.location ?? '').trim() !== selectedLocation
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.location && item.location.toLowerCase().includes(q)) ||
        (item.notes && item.notes.toLowerCase().includes(q))
      );
    });
  }, [items, searchQuery, selectedCategory, selectedLocation]);

  const resetForm = () => {
    setName('');
    setCategory('Woning');
    setLocation('');
    setNotes('');
    setFormOpen(false);
  };

  const handleCreateItem = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      const msg = 'Vul een naam in voor het item.';
      Platform.OS === 'web'
        ? window.alert(msg)
        : Alert.alert('Ongeldige invoer', msg);
      return;
    }

    await createItem({
      name: trimmedName,
      category,
      location: location.trim() || null,
      notes: notes.trim() || null,
    });

    resetForm();
    await loadItems();
  };

  const handleDuplicateItem = async (item: Item) => {
    await createItem({
      name: `${item.name} (kopie)`,
      category: item.category,
      location: item.location ?? null,
      notes: item.notes ?? null,
    });
    await loadItems();
  };

  const handleDeleteItem = (item: Item) => {
    const performDelete = async () => {
      await deleteItem(item.id);
      await loadItems();
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Item "${item.name}" verwijderen?`)) {
        performDelete();
      }
    } else {
      Alert.alert(
        'Item verwijderen',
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
              placeholder="Zoek item, locatie of notitie..."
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

        {/* Filters alleen tonen wanneer het formulier gesloten is */}
        {!formOpen && (
          <View style={styles.filtersContainer}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterScroll}
            >
              {['Alle', ...CATEGORIES].map((cat) => (
                <TouchableOpacity
                  key={cat}
                  onPress={() => setSelectedCategory(cat)}
                  style={[
                    styles.filterChip,
                    selectedCategory === cat && styles.filterChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      selectedCategory === cat && styles.filterChipTextActive,
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {availableLocations.length > 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterScroll}
              >
                {availableLocations.map((loc) => (
                  <TouchableOpacity
                    key={loc}
                    onPress={() => setSelectedLocation(loc)}
                    style={[
                      styles.locChip,
                      selectedLocation === loc && styles.locChipActive,
                    ]}
                  >
                    <Ionicons
                      name="location-outline"
                      size={12}
                      color={selectedLocation === loc ? '#ffffff' : '#475569'}
                    />
                    <Text
                      style={[
                        styles.locChipText,
                        selectedLocation === loc && styles.locChipTextActive,
                      ]}
                    >
                      {loc}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        )}
      </View>

      {/* Scrollbaar formulier voor nieuw item */}
      {formOpen ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.formScrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Nieuw item toevoegen</Text>

            <Text style={styles.label}>Naam *</Text>
            <TextInput
              style={styles.input}
              placeholder="Bijv. Ventilatiesysteem D, Grasmaaier"
              value={name}
              onChangeText={setName}
            />

            <Text style={styles.label}>Categorie</Text>
            <View style={styles.catRow}>
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  onPress={() => setCategory(cat)}
                  style={[
                    styles.catChip,
                    category === cat && styles.catChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.catText,
                      category === cat && styles.catTextActive,
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Locatie (optioneel)</Text>
            <TextInput
              style={styles.input}
              placeholder="Bijv. Zolder, Tuinhuis, Garage"
              value={location}
              onChangeText={setLocation}
            />

            <Text style={styles.label}>Notities (optioneel)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Merk, model, serienummer of bijzonderheden..."
              value={notes}
              onChangeText={setNotes}
              multiline
            />

            <TouchableOpacity style={styles.saveBtn} onPress={handleCreateItem}>
              <Text style={styles.saveBtnText}>Item opslaan</Text>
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
              <Ionicons name="folder-open-outline" size={36} color="#94a3b8" />
              <Text style={styles.emptyText}>
                {items.length === 0
                  ? "Nog geen items toegevoegd. Klik rechtsboven op '+ Nieuw'."
                  : 'Geen items gevonden voor de huidige zoekopdracht of filters.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.75}
              onPress={() => router.push(`/item/${item.id}`)}
            >
              <View style={styles.cardHeader}>
                <View style={styles.catBadge}>
                  <Text style={styles.catBadgeText}>{item.category}</Text>
                </View>

                <View style={styles.cardActions}>
                  <TouchableOpacity
                    onPress={() => handleDuplicateItem(item)}
                    style={styles.actionIconBtn}
                  >
                    <Ionicons name="copy-outline" size={18} color="#2563eb" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleDeleteItem(item)}
                    style={styles.actionIconBtn}
                  >
                    <Ionicons name="trash-outline" size={18} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={styles.itemName}>{item.name}</Text>

              {item.location ? (
                <View style={styles.metaRow}>
                  <Ionicons name="location-outline" size={14} color="#64748b" />
                  <Text style={styles.metaText}>{item.location}</Text>
                </View>
              ) : null}

              {item.notes ? (
                <Text style={styles.notesText} numberOfLines={2}>
                  {item.notes}
                </Text>
              ) : null}
            </TouchableOpacity>
          )}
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
  filtersContainer: { gap: 8 },
  filterScroll: { gap: 6 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
  },
  filterChipActive: { backgroundColor: '#2563eb' },
  filterChipText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  filterChipTextActive: { color: '#ffffff' },
  locChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
  },
  locChipActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  locChipText: { fontSize: 12, color: '#475569', fontWeight: '500' },
  locChipTextActive: { color: '#ffffff' },
  formScrollContent: {
    padding: 12,
    paddingBottom: 120,
  },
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
  textArea: { minHeight: 72, textAlignVertical: 'top' },
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
  },
  catChipActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  catText: { fontSize: 13, color: '#334155' },
  catTextActive: { color: '#ffffff', fontWeight: '600' },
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
    gap: 6,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  catBadge: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  catBadgeText: { color: '#1d4ed8', fontSize: 11, fontWeight: '600' },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  actionIconBtn: { padding: 4 },
  itemName: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 13, color: '#64748b' },
  notesText: { fontSize: 13, color: '#475569' },
});