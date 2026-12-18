import { Task, Item } from '../types/models';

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

export interface TaskWithItem extends Task {
  itemName: string;
  itemCategory: string;
  itemLocation: string | null;
}

export async function getAllTasksWithItem(): Promise<TaskWithItem[]> {
  const tasks = readStorage();
  let items: Item[] = [];
  try {
    const rawItems = localStorage.getItem('onderhoudslogboek_items');
    items = rawItems ? (JSON.parse(rawItems) as Item[]) : [];
  } catch {
    items = [];
  }

  return tasks
    .map((task) => {
      const item = items.find((i) => i.id === task.itemId);
      if (!item) return null;
      return {
        ...task,
        itemName: item.name,
        itemCategory: item.category,
        itemLocation: item.location ?? null,
      };
    })
    .filter((x): x is TaskWithItem => x !== null)
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
}