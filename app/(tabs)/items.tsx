import React, { useCallback, useMemo, useState } from 'react';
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
import { useFocusEffect,useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { createItem, deleteItem, getAllItems } from '../../src/db/itemRepository';
import { Item } from '../../src/types/models';

const CATEGORIES = ['Woning', 'Tuin', 'Voertuig', 'Overig'] as const;

export default function ItemsScreen() {
  const [items, setItems] = useState<Item[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('Alles');
  const [selectedLocation, setSelectedLocation] = useState<string>('Alles');
  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const router = useRouter();
  
  // Formuliervelden
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('Woning');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');

  const loadItems = useCallback(async () => {
    try {
      const data = await getAllItems();
      setItems(data);
    } catch (err) {
      console.error('Fout bij ophalen items:', err);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadItems();
    }, [loadItems])
  );

  // Verzamel alle unieke, niet-lege locaties uit de bestaande items
  const availableLocations = useMemo(() => {
    const unique = new Set<string>();
    items.forEach((item) => {
      if (item.location && item.location.trim().length > 0) {
        unique.add(item.location.trim());
      }
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const resetForm = () => {
    setName('');
    setCategory('Woning');
    setLocation('');
    setNotes('');
  };

  const handleSaveItem = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      if (Platform.OS === 'web') {
        window.alert('Vul een naam in voor het item.');
      } else {
        Alert.alert('Verplicht veld', 'Vul een naam in voor het item.');
      }
      return;
    }

    await createItem({
      name: trimmedName,
      category,
      location: location.trim() || null,
      notes: notes.trim() || null,
    });

    resetForm();
    setFormOpen(false);
    await loadItems();
  };

  const handleDeleteItem = (item: Item) => {
    const confirmDelete = async () => {
      await deleteItem(item.id);
      if (selectedLocation !== 'Alles' && item.location === selectedLocation) {
        setSelectedLocation('Alles');
      }
      await loadItems();
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Weet je zeker dat je "${item.name}" wilt verwijderen?`)) {
        confirmDelete();
      }
    } else {
      Alert.alert(
        'Item verwijderen',
        `Weet je zeker dat je "${item.name}" en alle gekoppelde taken wilt verwijderen?`,
        [
          { text: 'Annuleren', style: 'cancel' },
          { text: 'Verwijderen', style: 'destructive', onPress: confirmDelete },
        ]
      );
    }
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

  const filteredItems = items.filter((item) => {
      const matchesCategory =
        selectedCategory === 'Alles' || item.category === selectedCategory;
      const itemLoc = typeof item?.location === 'string' ? item.location.trim() : '';
      const matchesLocation =
        selectedLocation === 'Alles' || itemLoc === selectedLocation;

      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        q.length === 0 ||
        item.name.toLowerCase().includes(q) ||
        itemLoc.toLowerCase().includes(q) ||
        (typeof item?.notes === 'string' && item.notes.toLowerCase().includes(q));

      return matchesCategory && matchesLocation && matchesSearch;
    });

  return (
    <View style={styles.container}>
      {/* Bovenste balk met filters en toevoegknop */}
      <View style={styles.topBar}>
        {/* Categorie-filter */}
        <View style={styles.searchBox}>
       <Ionicons name="search-outline" size={18} color="#64748b" />
       <TextInput
         style={styles.searchInput}
         placeholder="Zoek op naam, locatie of notities..."
         value={searchQuery}
         onChangeText={setSearchQuery}
       />
       {searchQuery.length > 0 && (
         <TouchableOpacity onPress={() => setSearchQuery('')}>
           <Ionicons name="close-circle" size={18} color="#94a3b8" />
         </TouchableOpacity>
       )}
     </View>
        <View style={styles.filterSection}>
          <Text style={styles.filterLabel}>Categorie</Text>
          <View style={styles.filterRow}>
            {['Alles', ...CATEGORIES].map((cat) => {
              const active = selectedCategory === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  onPress={() => setSelectedCategory(cat)}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                >
                  <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Dynamische locatie-filter (alleen zichtbaar zodra er locaties zijn ingevuld) */}
        {availableLocations.length > 0 && (
          <View style={styles.filterSection}>
            <Text style={styles.filterLabel}>Locatie</Text>
            <View style={styles.filterRow}>
              {['Alles', ...availableLocations].map((loc) => {
                const active = selectedLocation === loc;
                return (
                  <TouchableOpacity
                    key={loc}
                    onPress={() => setSelectedLocation(loc)}
                    style={[
                      styles.filterChip,
                      active && styles.locationChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {loc}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setFormOpen((prev) => !prev)}
        >
          <Ionicons name={formOpen ? 'close' : 'add'} size={20} color="#ffffff" />
          <Text style={styles.addButtonText}>
            {formOpen ? 'Sluit formulier' : 'Nieuw item'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Inline formulier */}
      {formOpen && (
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Nieuw item toevoegen</Text>

          <Text style={styles.label}>Naam *</Text>
          <TextInput
            style={styles.input}
            placeholder="Bijv. Ventilatie-unit D, Grasmaaier, Caravan"
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.label}>Categorie</Text>
          <View style={styles.categoryPicker}>
            {CATEGORIES.map((cat) => {
              const selected = category === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  onPress={() => setCategory(cat)}
                  style={[styles.catOption, selected && styles.catOptionSelected]}
                >
                  <Text
                    style={[
                      styles.catOptionText,
                      selected && styles.catOptionTextSelected,
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Locatie (optioneel)</Text>
          <TextInput
            style={styles.input}
            placeholder="Bijv. Technische ruimte, Tuinhuis, Garage"
            value={location}
            onChangeText={setLocation}
          />

          <Text style={styles.label}>Notities / Specificaties (optioneel)</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Bijv. Typenummer, filtermaat, bouwjaar..."
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
          />

          <View style={styles.formActions}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => {
                resetForm();
                setFormOpen(false);
              }}
            >
              <Text style={styles.cancelButtonText}>Annuleren</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveButton} onPress={handleSaveItem}>
              <Text style={styles.saveButtonText}>Opslaan</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Lijst met items */}
      {filteredItems.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="construct-outline" size={48} color="#94a3b8" />
          <Text style={styles.emptyTitle}>Nog geen items gevonden</Text>
          <Text style={styles.emptySubtitle}>
            {items.length > 0
              ? 'Geen items gevonden voor deze combinatie van categorie en locatie.'
              : 'Voeg je eerste toestel, voertuig of installatie toe om onderhoud bij te houden.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
         <TouchableOpacity
           style={styles.card}
           activeOpacity={0.7}
           onPress={() => router.push(`/item/${item.id}`)}
         >
           <View style={styles.cardHeader}>
            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
               <TouchableOpacity onPress={() => handleDuplicateItem(item)}>
                 <Ionicons name="copy-outline" size={19} color="#64748b" />
               </TouchableOpacity>
               <TouchableOpacity onPress={() => handleDeleteItem(item)}>
                 <Ionicons name="trash-outline" size={20} color="#ef4444" />
               </TouchableOpacity>
             </View>
             <View style={styles.badge}>
               <Text style={styles.badgeText}>{item.category}</Text>
             </View>
             <TouchableOpacity onPress={() => handleDeleteItem(item)}>
               <Ionicons name="trash-outline" size={20} color="#ef4444" />
             </TouchableOpacity>
           </View>

           <Text style={styles.itemName}>{item.name}</Text>

           {item.location ? (
             <View style={styles.metaRow}>
               <Ionicons name="location-outline" size={14} color="#64748b" />
               <Text style={styles.metaText}>{item.location}</Text>
             </View>
           ) : null}

           {item.notes ? <Text style={styles.notesText}>{item.notes}</Text> : null}
         </TouchableOpacity>
       )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  topBar: {
    padding: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 10,
  },
  filterSection: {
    gap: 4,
  },
  filterLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: '#64748b',
    letterSpacing: 0.5,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
  },
  filterChipActive: {
    backgroundColor: '#2563eb',
  },
  locationChipActive: {
    backgroundColor: '#0d9488',
  },
  filterChipText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
  },
  filterChipTextActive: {
    color: '#ffffff',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563eb',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    gap: 6,
  },
  addButtonText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 15,
  },
  formCard: {
    backgroundColor: '#ffffff',
    margin: 12,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  formTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 15,
    color: '#0f172a',
    backgroundColor: '#ffffff',
  },
  textArea: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  categoryPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catOption: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  catOptionSelected: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  catOptionText: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '500',
  },
  catOptionTextSelected: {
    color: '#ffffff',
  },
  formActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 16,
  },
  cancelButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  cancelButtonText: {
    color: '#475569',
    fontWeight: '600',
  },
  saveButton: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 8,
    backgroundColor: '#2563eb',
  },
  saveButtonText: {
    color: '#ffffff',
    fontWeight: '600',
  },
  listContent: {
    padding: 12,
    gap: 10,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  badge: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    color: '#1d4ed8',
    fontSize: 12,
    fontWeight: '600',
  },
  itemName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  metaText: {
    fontSize: 13,
    color: '#64748b',
  },
  notesText: {
    fontSize: 13,
    color: '#475569',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#334155',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 6,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 8,
  },
    searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    },
});