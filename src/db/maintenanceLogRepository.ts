import { getDatabase } from './database';
import { MaintenanceLog } from '../types/models';

export async function createMaintenanceLog(
  log: Omit<MaintenanceLog, 'id'>
): Promise<MaintenanceLog> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO maintenance_logs (task_id, completed_at, notes)
     VALUES (?, ?, ?)`,
    [log.taskId, log.completedAt, log.notes ?? null]
  );

  return {
    id: result.lastInsertRowId,
    ...log,
  };
}

export async function getLogsByTaskId(taskId: number): Promise<MaintenanceLog[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: number;
    task_id: number;
    completed_at: string;
    notes: string | null;
  }>(
    'SELECT * FROM maintenance_logs WHERE task_id = ? ORDER BY completed_at DESC, id DESC',
    [taskId]
  );

  return rows.map((row) => ({
    id: row.id,
    taskId: row.task_id,
    completedAt: row.completed_at,
    notes: row.notes,
  }));
}