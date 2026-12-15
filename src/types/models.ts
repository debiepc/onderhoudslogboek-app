export interface Item {
  id: number;
  name: string;
  category: string; // bijv. 'Woning', 'Tuin', 'Voertuig'
  location?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface Task {
  id: number;
  itemId: number;
  title: string;
  description?: string | null;
  intervalDays: number;
  warningDaysBefore: number;
  lastCompletedAt?: string | null;
  nextDueDate: string; // ISO-datumstring YYYY-MM-DD
}

export interface StockItem {
  id: number;
  name: string;
  unit: string; // bijv. 'stuks', 'liter', 'gram'
  currentQuantity: number;
  minimumQuantity: number;
  notes?: string | null;
}

export interface TaskStockRequirement {
  id: number;
  taskId: number;
  stockItemId: number;
  requiredQuantity: number;
}

export interface MaintenanceLog {
  id: number;
  taskId: number;
  completedAt: string;
  notes?: string | null;
}