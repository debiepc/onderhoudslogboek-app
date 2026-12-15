import { getDatabase } from './database';
import { Item } from '../types/models';

export async function getAllItems(): Promise<Item[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: number;
    name: string;
    category: string;
    location: string | null;
    notes: string | null;
    created_at: string;
  }>('SELECT * FROM items ORDER BY name ASC');

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    category: row.category,
    location: row.location,
    notes: row.notes,
    createdAt: row.created_at,
  }));
}

export async function createItem(
  item: Omit<Item, 'id' | 'createdAt'>
): Promise<Item> {
  const db = await getDatabase();
  const createdAt = new Date().toISOString();

  const result = await db.runAsync(
    'INSERT INTO items (name, category, location, notes, created_at) VALUES (?, ?, ?, ?, ?)',
    [item.name, item.category, item.location ?? null, item.notes ?? null, createdAt]
  );

  return {
    id: result.lastInsertRowId,
    ...item,
    createdAt,
  };
}

export async function deleteItem(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM items WHERE id = ?', [id]);
}

export async function getItemById(id: number): Promise<Item | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{
    id: number;
    name: string;
    category: string;
    location: string | null;
    notes: string | null;
    created_at: string;
  }>('SELECT * FROM items WHERE id = ?', [id]);

  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    location: row.location,
    notes: row.notes,
    createdAt: row.created_at,
  };
}

export async function updateItem(
  id: number,
  updates: Omit<Item, 'id' | 'createdAt'>
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE items SET name = ?, category = ?, location = ?, notes = ? WHERE id = ?',
    [updates.name, updates.category, updates.location ?? null, updates.notes ?? null, id]
  );
}