import { Task } from '../types/models';

const STORAGE_KEY = 'onderhoudslogboek_tasks';

function readStorage(): Task[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Task[]) : [];
  } catch {
    return [];
  }
}

function writeStorage(tasks: Task[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

export async function getTasksByItemId(itemId: number): Promise<Task[]> {
  return readStorage()
    .filter((t) => t.itemId === itemId)
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
}

export async function getAllTasks(): Promise<Task[]> {
  return readStorage().sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
}

export async function createTask(
  task: Omit<Task, 'id' | 'lastCompletedAt'>
): Promise<Task> {
  const tasks = readStorage();
  const newTask: Task = {
    id: Date.now(),
    ...task,
    lastCompletedAt: null,
  };
  writeStorage([...tasks, newTask]);
  return newTask;
}

export async function deleteTask(id: number): Promise<void> {
  writeStorage(readStorage().filter((t) => t.id !== id));
}

export async function updateTask(
  id: number,
  updates: Omit<Task, 'id' | 'itemId' | 'lastCompletedAt'>
): Promise<void> {
  const tasks = readStorage().map((t) =>
    t.id === id ? { ...t, ...updates } : t
  );
  writeStorage(tasks);
}