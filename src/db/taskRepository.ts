import { getDatabase } from './database';
import { Task, Item } from '../types/models';

export async function getTasksByItemId(itemId: number): Promise<Task[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: number;
    item_id: number;
    title: string;
    description: string | null;
    interval_days: number;
    warning_days_before: number;
    last_completed_at: string | null;
    next_due_date: string;
  }>('SELECT * FROM tasks WHERE item_id = ? ORDER BY next_due_date ASC', [itemId]);

  return rows.map((row) => ({
    id: row.id,
    itemId: row.item_id,
    title: row.title,
    description: row.description,
    intervalDays: row.interval_days,
    warningDaysBefore: row.warning_days_before,
    lastCompletedAt: row.last_completed_at,
    nextDueDate: row.next_due_date,
  }));
}

export async function getAllTasks(): Promise<Task[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: number;
    item_id: number;
    title: string;
    description: string | null;
    interval_days: number;
    warning_days_before: number;
    last_completed_at: string | null;
    next_due_date: string;
  }>('SELECT * FROM tasks ORDER BY next_due_date ASC');

  return rows.map((row) => ({
    id: row.id,
    itemId: row.item_id,
    title: row.title,
    description: row.description,
    intervalDays: row.interval_days,
    warningDaysBefore: row.warning_days_before,
    lastCompletedAt: row.last_completed_at,
    nextDueDate: row.next_due_date,
  }));
}

export async function createTask(
  task: Omit<Task, 'id' | 'lastCompletedAt'>
): Promise<Task> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO tasks (item_id, title, description, interval_days, warning_days_before, next_due_date)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      task.itemId,
      task.title,
      task.description ?? null,
      task.intervalDays,
      task.warningDaysBefore,
      task.nextDueDate,
    ]
  );

  return {
    id: result.lastInsertRowId,
    ...task,
    lastCompletedAt: null,
  };
}

export async function deleteTask(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM tasks WHERE id = ?', [id]);
}

export async function updateTask(
  id: number,
  updates: Omit<Task, 'id' | 'itemId' | 'lastCompletedAt'>
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE tasks
     SET title = ?, description = ?, interval_days = ?, warning_days_before = ?, next_due_date = ?
     WHERE id = ?`,
    [
      updates.title,
      updates.description ?? null,
      updates.intervalDays,
      updates.warningDaysBefore,
      updates.nextDueDate,
      id,
    ]
  );
}

export interface TaskWithItem extends Task {
  itemName: string;
  itemCategory: string;
  itemLocation: string | null;
}

export async function getAllTasksWithItem(): Promise<TaskWithItem[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: number;
    item_id: number;
    title: string;
    description: string | null;
    interval_days: number;
    warning_days_before: number;
    next_due_date: string;
    item_name: string;
    item_category: string;
    item_location: string | null;
  }>(
    `SELECT t.id, t.item_id, t.title, t.description, t.interval_days,
            t.warning_days_before, t.next_due_date,
            i.name AS item_name, i.category AS item_category, i.location AS item_location
     FROM tasks t
     JOIN items i ON i.id = t.item_id
     ORDER BY t.next_due_date ASC`
  );

  return rows.map((row) => ({
    id: row.id,
    itemId: row.item_id,
    title: row.title,
    description: row.description,
    intervalDays: row.interval_days,
    warningDaysBefore: row.warning_days_before,
    nextDueDate: row.next_due_date,
    itemName: row.item_name,
    itemCategory: row.item_category,
    itemLocation: row.item_location,
  }));
}