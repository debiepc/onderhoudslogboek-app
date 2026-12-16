import { StockItem } from '../types/models';

const STORAGE_KEY = 'onderhoudslogboek_stock';

function readStorage(): StockItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StockItem[]) : [];
  } catch {
    return [];
  }
}

function writeStorage(items: StockItem[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export async function getAllStockItems(): Promise<StockItem[]> {
  return readStorage().sort((a, b) => a.name.localeCompare(b.name));
}

export async function getStockItemById(id: number): Promise<StockItem | null> {
  return readStorage().find((item) => item.id === id) ?? null;
}

export async function createStockItem(
  item: Omit<StockItem, 'id'>
): Promise<StockItem> {
  const items = readStorage();
  const newItem: StockItem = {
    id: Date.now(),
    ...item,
  };
  writeStorage([...items, newItem]);
  return newItem;
}

export async function updateStockQuantity(
  id: number,
  newQuantity: number
): Promise<void> {
  const safeQuantity = Math.max(0, newQuantity);
  const items = readStorage().map((item) =>
    item.id === id ? { ...item, currentQuantity: safeQuantity } : item
  );
  writeStorage(items);
}

export async function updateStockItem(
  id: number,
  updates: Omit<StockItem, 'id'>
): Promise<void> {
  const items = readStorage().map((item) =>
    item.id === id
      ? {
          ...item,
          ...updates,
          currentQuantity: Math.max(0, updates.currentQuantity),
          minimumQuantity: Math.max(0, updates.minimumQuantity),
        }
      : item
  );
  writeStorage(items);
}

export async function deleteStockItem(id: number): Promise<void> {
  writeStorage(readStorage().filter((item) => item.id !== id));
}