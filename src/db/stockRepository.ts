import { getDatabase } from './database';
import { StockItem } from '../types/models';

export async function getAllStockItems(): Promise<StockItem[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: number;
    name: string;
    unit: string;
    current_quantity: number;
    minimum_quantity: number;
    notes: string | null;
  }>('SELECT * FROM stock_items ORDER BY name ASC');

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    unit: row.unit,
    currentQuantity: row.current_quantity,
    minimumQuantity: row.minimum_quantity,
    notes: row.notes,
  }));
}

export async function getStockItemById(id: number): Promise<StockItem | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{
    id: number;
    name: string;
    unit: string;
    current_quantity: number;
    minimum_quantity: number;
    notes: string | null;
  }>('SELECT * FROM stock_items WHERE id = ?', [id]);

  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    currentQuantity: row.current_quantity,
    minimumQuantity: row.minimum_quantity,
    notes: row.notes,
  };
}

export async function createStockItem(
  item: Omit<StockItem, 'id'>
): Promise<StockItem> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO stock_items (name, unit, current_quantity, minimum_quantity, notes)
     VALUES (?, ?, ?, ?, ?)`,
    [
      item.name,
      item.unit,
      item.currentQuantity,
      item.minimumQuantity,
      item.notes ?? null,
    ]
  );

  return {
    id: result.lastInsertRowId,
    ...item,
  };
}

export async function updateStockQuantity(
  id: number,
  newQuantity: number
): Promise<void> {
  const db = await getDatabase();
  const safeQuantity = Math.max(0, newQuantity);
  await db.runAsync('UPDATE stock_items SET current_quantity = ? WHERE id = ?', [
    safeQuantity,
    id,
  ]);
}

export async function updateStockItem(
  id: number,
  updates: Omit<StockItem, 'id'>
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE stock_items
     SET name = ?, unit = ?, current_quantity = ?, minimum_quantity = ?, notes = ?
     WHERE id = ?`,
    [
      updates.name,
      updates.unit,
      Math.max(0, updates.currentQuantity),
      Math.max(0, updates.minimumQuantity),
      updates.notes ?? null,
      id,
    ]
  );
}

export async function deleteStockItem(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM stock_items WHERE id = ?', [id]);
}