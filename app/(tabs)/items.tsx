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
import { theme } from '../../src/theme/theme';
import {
  Card,
  FilterChip,
  PrimaryButton,
  StatusBadge,
} from '../../src/components/ui';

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
            <Ionicons
              name="search-outline"
              size={18}
              color={theme.colors.textMuted}
            />
            <TextInput
              style={styles.searchInput}
              placeholder="Zoek item, locatie of notitie..."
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

        {/* Filters alleen tonen wanneer het formulier gesloten is */}
        {!formOpen && (
          <View style={styles.filtersContainer}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterScroll}
            >
              {['Alle', ...CATEGORIES].map((cat) => (
                <FilterChip
                  key={cat}
                  label={cat}
                  active={selectedCategory === cat}
                  onPress={() => setSelectedCategory(cat)}
                />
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
                      color={
                        selectedLocation === loc
                          ? theme.colors.textInverse
                          : theme.colors.textMuted
                      }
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
          <Card style={styles.formCard}>
            <Text style={styles.formTitle}>Nieuw item toevoegen</Text>

            <Text style={styles.label}>Naam *</Text>
            <TextInput
              style={styles.input}
              placeholder="Bijv. Ventilatiesysteem D, Grasmaaier"
              placeholderTextColor={theme.colors.textMuted}
              value={name}
              onChangeText={setName}
            />

            <Text style={styles.label}>Categorie</Text>
            <View style={styles.catRow}>
              {CATEGORIES.map((cat) => (
                <FilterChip
                  key={cat}
                  label={cat}
                  active={category === cat}
                  onPress={() => setCategory(cat)}
                />
              ))}
            </View>

            <Text style={styles.label}>Locatie (optioneel)</Text>
            <TextInput
              style={styles.input}
              placeholder="Bijv. Zolder, Tuinhuis, Garage"
              placeholderTextColor={theme.colors.textMuted}
              value={location}
              onChangeText={setLocation}
            />

            <Text style={styles.label}>Notities (optioneel)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Merk, model, serienummer of bijzonderheden..."
              placeholderTextColor={theme.colors.textMuted}
              value={notes}
              onChangeText={setNotes}
              multiline
            />

            <PrimaryButton
              title="Item opslaan"
              onPress={handleCreateItem}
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
                name="folder-open-outline"
                size={36}
                color={theme.colors.textMuted}
              />
              <Text style={styles.emptyText}>
                {items.length === 0
                  ? "Nog geen items toegevoegd. Klik rechtsboven op '+ Nieuw'."
                  : 'Geen items gevonden voor de huidige zoekopdracht of filters.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => router.push(`/item/${item.id}`)}
            >
              <Card style={styles.card}>
                <View style={styles.cardRow}>
                  {/* Linkerkolom: badge, naam en eventuele notitie */}
                  <View style={styles.cardLeft}>
                    <StatusBadge label={item.category} variant="primary" />
                    <Text style={styles.itemName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    {item.notes ? (
                      <Text style={styles.notesText} numberOfLines={1}>
                        {item.notes}
                      </Text>
                    ) : null}
                  </View>

                  {/* Rechterkolom: kopieer/verwijder-knoppen + locatie eronder */}
                  <View style={styles.cardRight}>
                    <View style={styles.cardActions}>
                      <TouchableOpacity
                        onPress={() => handleDuplicateItem(item)}
                        style={styles.actionIconBtn}
                      >
                        <Ionicons
                          name="copy-outline"
                          size={18}
                          color={theme.colors.primary}
                        />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleDeleteItem(item)}
                        style={styles.actionIconBtn}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={18}
                          color={theme.colors.statusDanger}
                        />
                      </TouchableOpacity>
                    </View>

                    {item.location ? (
                      <View style={styles.metaRow}>
                        <Ionicons
                          name="location-outline"
                          size={13}
                          color={theme.colors.textMuted}
                        />
                        <Text style={styles.metaText} numberOfLines={1}>
                          {item.location}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </Card>
            </TouchableOpacity>
          )}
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
  filtersContainer: { gap: theme.spacing.sm },
  filterScroll: { gap: 6 },
  locChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  locChipActive: {
    backgroundColor: theme.colors.text,
    borderColor: theme.colors.text,
  },
  locChipText: {
    fontSize: 12,
    color: theme.colors.textMuted,
    fontWeight: '500',
  },
  locChipTextActive: { color: theme.colors.textInverse },
  formScrollContent: {
    padding: theme.spacing.md,
    paddingBottom: 120,
  },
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
  textArea: { minHeight: 72, textAlignVertical: 'top' },
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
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
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
  },
  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  cardLeft: {
    flex: 1,
    gap: 4,
  },
  cardRight: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
  },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionIconBtn: { padding: 4 },
  itemName: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.text,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  metaText: {
    fontSize: 12,
    color: theme.colors.textMuted,
  },
  notesText: {
    fontSize: 12,
    color: theme.colors.textMuted,
  },
});