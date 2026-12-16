import { Item, StockItem, Task, TaskStockRequirement } from '../types/models';

const REQ_KEY = 'onderhoudslogboek_task_stock';
const STOCK_KEY = 'onderhoudslogboek_stock';
const TASKS_KEY = 'onderhoudslogboek_tasks';
const ITEMS_KEY = 'onderhoudslogboek_items';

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

function readJson<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function writeReqs(reqs: TaskStockRequirement[]): void {
  localStorage.setItem(REQ_KEY, JSON.stringify(reqs));
}

export async function getRequirementsForTask(
  taskId: number
): Promise<TaskRequirementWithStock[]> {
  const reqs = readJson<TaskStockRequirement>(REQ_KEY).filter((r) => r.taskId === taskId);
  const stockList = readJson<StockItem>(STOCK_KEY);

  return reqs
    .map((r) => {
      const stock = stockList.find((s) => s.id === r.stockItemId);
      if (!stock) return null;
      return {
        ...r,
        stockName: stock.name,
        stockUnit: stock.unit,
        currentQuantity: stock.currentQuantity,
      };
    })
    .filter((x): x is TaskRequirementWithStock => x !== null)
    .sort((a, b) => a.stockName.localeCompare(b.stockName));
}

export async function getLinkedTasksForStockItem(
  stockItemId: number
): Promise<LinkedTaskForStock[]> {
  const reqs = readJson<TaskStockRequirement>(REQ_KEY).filter(
    (r) => r.stockItemId === stockItemId
  );
  const tasks = readJson<Task>(TASKS_KEY);
  const items = readJson<Item>(ITEMS_KEY);

  return reqs
    .map((r) => {
      const task = tasks.find((t) => t.id === r.taskId);
      if (!task) return null;
      const item = items.find((i) => i.id === task.itemId);
      if (!item) return null;
      return {
        requirementId: r.id,
        requiredQuantity: r.requiredQuantity,
        taskId: task.id,
        taskTitle: task.title,
        nextDueDate: task.nextDueDate,
        intervalDays: task.intervalDays,
        itemId: item.id,
        itemName: item.name,
        itemCategory: item.category,
      };
    })
    .filter((x): x is LinkedTaskForStock => x !== null)
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
}

export async function setTaskStockRequirement(
  taskId: number,
  stockItemId: number,
  requiredQuantity: number
): Promise<void> {
  const reqs = readJson<TaskStockRequirement>(REQ_KEY);
  const existing = reqs.find(
    (r) => r.taskId === taskId && r.stockItemId === stockItemId
  );

  if (existing) {
    writeReqs(
      reqs.map((r) =>
        r.id === existing.id ? { ...r, requiredQuantity } : r
      )
    );
  } else {
    writeReqs([
      ...reqs,
      { id: Date.now(), taskId, stockItemId, requiredQuantity },
    ]);
  }
}

export async function removeTaskStockRequirement(id: number): Promise<void> {
  writeReqs(readJson<TaskStockRequirement>(REQ_KEY).filter((r) => r.id !== id));
}