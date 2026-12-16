import { getDatabase } from './database';
import { StockItem, TaskStockRequirement } from '../types/models';

export interface TaskRequirementWithStock extends TaskStockRequirement {
  stockName: string;
  stockUnit: string;
  currentQuantity: number;
}

export interface LinkedTaskForStock {
  requirementId: number;
  requiredQuantity: number;
  taskId: number;
  taskTitle: string;
  nextDueDate: string;
  intervalDays: number;
  itemId: number;
  itemName: string;
  itemCategory: string;
}

export async function getRequirementsForTask(
  taskId: number
): Promise<TaskRequirementWithStock[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: number;
    task_id: number;
    stock_item_id: number;
    required_quantity: number;
    stock_name: string;
    stock_unit: string;
    current_quantity: number;
  }>(
    `SELECT r.id, r.task_id, r.stock_item_id, r.required_quantity,
            s.name AS stock_name, s.unit AS stock_unit, s.current_quantity
     FROM task_stock_requirements r
     JOIN stock_items s ON s.id = r.stock_item_id
     WHERE r.task_id = ?
     ORDER BY s.name ASC`,
    [taskId]
  );

  return rows.map((row) => ({
    id: row.id,
    taskId: row.task_id,
    stockItemId: row.stock_item_id,
    requiredQuantity: row.required_quantity,
    stockName: row.stock_name,
    stockUnit: row.stock_unit,
    currentQuantity: row.current_quantity,
  }));
}

export async function getLinkedTasksForStockItem(
  stockItemId: number
): Promise<LinkedTaskForStock[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    requirement_id: number;
    required_quantity: number;
    task_id: number;
    task_title: string;
    next_due_date: string;
    interval_days: number;
    item_id: number;
    item_name: string;
    item_category: string;
  }>(
    `SELECT r.id AS requirement_id, r.required_quantity,
            t.id AS task_id, t.title AS task_title, t.next_due_date, t.interval_days,
            i.id AS item_id, i.name AS item_name, i.category AS item_category
     FROM task_stock_requirements r
     JOIN tasks t ON t.id = r.task_id
     JOIN items i ON i.id = t.item_id
     WHERE r.stock_item_id = ?
     ORDER BY t.next_due_date ASC`,
    [stockItemId]
  );

  return rows.map((row) => ({
    requirementId: row.requirement_id,
    requiredQuantity: row.required_quantity,
    taskId: row.task_id,
    taskTitle: row.task_title,
    nextDueDate: row.next_due_date,
    intervalDays: row.interval_days,
    itemId: row.item_id,
    itemName: row.item_name,
    itemCategory: row.item_category,
  }));
}

export async function setTaskStockRequirement(
  taskId: number,
  stockItemId: number,
  requiredQuantity: number
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO task_stock_requirements (task_id, stock_item_id, required_quantity)
     VALUES (?, ?, ?)
     ON CONFLICT(task_id, stock_item_id)
     DO UPDATE SET required_quantity = excluded.required_quantity`,
    [taskId, stockItemId, requiredQuantity]
  );
}

export async function removeTaskStockRequirement(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM task_stock_requirements WHERE id = ?', [id]);
}