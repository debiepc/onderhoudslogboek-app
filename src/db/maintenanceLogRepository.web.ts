import { MaintenanceLog } from '../types/models';

const STORAGE_KEY = 'onderhoudslogboek_logs';

function readStorage(): MaintenanceLog[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as MaintenanceLog[]) : [];
  } catch {
    return [];
  }
}

function writeStorage(logs: MaintenanceLog[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
}

export async function createMaintenanceLog(
  log: Omit<MaintenanceLog, 'id'>
): Promise<MaintenanceLog> {
  const logs = readStorage();
  const newLog: MaintenanceLog = {
    id: Date.now(),
    ...log,
  };
  writeStorage([...logs, newLog]);
  return newLog;
}

export async function getLogsByTaskId(taskId: number): Promise<MaintenanceLog[]> {
  return readStorage()
    .filter((l) => l.taskId === taskId)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
}