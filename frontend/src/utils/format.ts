const UNIT_ALIASES: Record<string, { family: string; factor: number }> = {
  mg: { family: 'mass', factor: 0.001 },
  g: { family: 'mass', factor: 1 },
  gram: { family: 'mass', factor: 1 },
  grams: { family: 'mass', factor: 1 },
  kg: { family: 'mass', factor: 1000 },
  kilogram: { family: 'mass', factor: 1000 },
  kilograms: { family: 'mass', factor: 1000 },
  ml: { family: 'volume', factor: 1 },
  milliliter: { family: 'volume', factor: 1 },
  milliliters: { family: 'volume', factor: 1 },
  l: { family: 'volume', factor: 1000 },
  liter: { family: 'volume', factor: 1000 },
  liters: { family: 'volume', factor: 1000 },
  litre: { family: 'volume', factor: 1000 },
  litres: { family: 'volume', factor: 1000 },
  pc: { family: 'count', factor: 1 },
  pcs: { family: 'count', factor: 1 },
  piece: { family: 'count', factor: 1 },
  pieces: { family: 'count', factor: 1 },
  bottle: { family: 'count', factor: 1 },
  can: { family: 'count', factor: 1 },
  dozen: { family: 'count', factor: 12 },
  doz: { family: 'count', factor: 12 },
};

export const round2 = (value: number): number => Math.round(value * 100) / 100;
export const round4 = (value: number): number => Math.round(value * 10000) / 10000;

export function formatCurrency(amount: number | null | undefined, decimals = 2): string {
  const safeAmount = Number(amount || 0);
  return `Br ${safeAmount.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function convertUnitQuantity(
  quantity: number,
  fromUnit?: string,
  toUnit?: string
): number {
  const fromKey = String(fromUnit || '').trim().toLowerCase();
  const toKey = String(toUnit || '').trim().toLowerCase();
  if (!fromKey || !toKey || fromKey === toKey) return quantity;

  const from = UNIT_ALIASES[fromKey];
  const to = UNIT_ALIASES[toKey];
  if (!from || !to || from.family !== to.family) return quantity;

  return (quantity * from.factor) / to.factor;
}

export function downloadCsv(
  filename: string,
  rows: Array<Array<string | number | null | undefined>>
): void {
  const escapeCell = (val: string | number | null | undefined) =>
    `"${String(val ?? '').replace(/"/g, '""')}"`;
  const csv = '\uFEFF' + rows.map((row) => row.map(escapeCell).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
