import { Item } from '../types/models';

const STORAGE_KEY = 'onderhoudslogboek_items';

function readStorage(): Item[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Item[]) : [];
  } catch {
    return [];
  }
}

function writeStorage(items: Item[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export async function getAllItems(): Promise<Item[]> {
  return readStorage().sort((a, b) => a.name.localeCompare(b.name));
}

export async function createItem(
  item: Omit<Item, 'id' | 'createdAt'>
): Promise<Item> {
  const items = readStorage();
  const newItem: Item = {
    id: Date.now(),
    ...item,
    createdAt: new Date().toISOString(),
  };
  writeStorage([...items, newItem]);
  return newItem;
}

export async function deleteItem(id: number): Promise<void> {
  const items = readStorage().filter((i) => i.id !== id);
  writeStorage(items);
}

export async function getItemById(id: number): Promise<Item | null> {
  const items = readStorage();
  return items.find((item) => item.id === id) ?? null;
}

export async function updateItem(
  id: number,
  updates: Omit<Item, 'id' | 'createdAt'>
): Promise<void> {
  const items = readStorage().map((item) =>
    item.id === id ? { ...item, ...updates } : item
  );
  writeStorage(items);
}