/** Pure data helpers for the frontend-only Madebeam component library. */
export type SortDirection = 'asc' | 'desc';
export type DataValue = string | number | boolean | null | undefined;

/** A stable, null-safe comparator shared by all sortable catalogue tables. */
export function sortRecords<T>(rows: readonly T[], accessor: (row: T) => DataValue, direction: SortDirection = 'asc'): T[] {
 const factor = direction === 'asc' ? 1 : -1;
 return rows.map((row, index) => ({ row, index })).sort((a, b) => {
  const av = accessor(a.row), bv = accessor(b.row);
  // Empty values always stay last, regardless of sort direction.
  if (av == null || av === '') return bv == null || bv === '' ? a.index - b.index : 1;
  if (bv == null || bv === '') return -1;
  const result = typeof av === 'number' && typeof bv === 'number'
   ? av - bv
   : String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: 'base' });
  return result === 0 ? a.index - b.index : factor * result;
 }).map(({ row }) => row);
}

export function paginationRange(total: number, page: number, pageSize: number) {
 const safeTotal = Math.max(0, Math.floor(total));
 const safeSize = Math.max(1, Math.floor(pageSize));
 const pages = Math.max(1, Math.ceil(safeTotal / safeSize));
 const current = Math.min(pages, Math.max(1, Math.floor(page)));
 return { page: current, pages, from: safeTotal ? (current - 1) * safeSize + 1 : 0,
  to: Math.min(safeTotal, current * safeSize), total: safeTotal, startIndex: (current - 1) * safeSize };
}

export function addUniqueTag(tags: readonly string[], input: string, max = 8): string[] {
 const tag = input.replace(/\s+/g, ' ').trim();
 if (!tag || tags.length >= max || tags.some(item => item.toLowerCase() === tag.toLowerCase())) return [...tags];
 return [...tags, tag];
}

export type ReadinessItem = { id: string; label: string; complete: boolean; detail?: string };
/** Display-only progress; it is deliberately not a real-world calling compliance check. */
export function readinessSummary(items: readonly ReadinessItem[]) {
 const completed = items.filter(item => item.complete).length;
 return { completed, total: items.length, complete: items.length > 0 && completed === items.length };
}
