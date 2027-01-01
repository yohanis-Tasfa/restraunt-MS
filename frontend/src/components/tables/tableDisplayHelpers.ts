import { TableStatus } from '../../api/tables';

export type TableFilter = 'all' | 'my' | 'available' | 'occupied' | 'unassigned';

export function formatTableLabel(number: string): string {
  const trimmed = number.trim();
  return /^t\d/i.test(trimmed) ? trimmed : `Table ${trimmed}`;
}

export function getTableStatusMeta(status: TableStatus) {
  switch (status) {
    case TableStatus.AVAILABLE:
      return {
        label: 'Available',
        accent: 'border-l-emerald-500',
        pill: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400',
      };
    case TableStatus.OCCUPIED:
      return {
        label: 'Occupied',
        accent: 'border-l-rose-500',
        pill: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400',
      };
    case TableStatus.RESERVED:
      return {
        label: 'Reserved',
        accent: 'border-l-blue-500',
        pill: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400',
      };
    case TableStatus.CLEANING:
      return {
        label: 'Cleaning',
        accent: 'border-l-amber-500',
        pill: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400',
      };
    default:
      return {
        label: status.replace('_', ' '),
        accent: 'border-l-gray-400',
        pill: 'bg-gray-100 text-gray-700 dark:bg-surface-hover dark:text-gray-300',
      };
  }
}
