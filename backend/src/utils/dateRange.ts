/**
 * Builds a Prisma DateTime filter (`gte` / `lte`) when start or end boundaries are provided.
 */
export function buildDateRangeFilter(
  startDate?: string | Date,
  endDate?: string | Date
): { gte?: Date; lte?: Date } | undefined {
  if (!startDate && !endDate) return undefined;

  const range: { gte?: Date; lte?: Date } = {};
  if (startDate) {
    range.gte = startDate instanceof Date ? startDate : new Date(startDate);
  }
  if (endDate) {
    range.lte = endDate instanceof Date ? endDate : new Date(endDate);
  }
  return range;
}
