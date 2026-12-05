export type RecordKind = 'account' | 'contact';
export type RecordLocation = { kind: RecordKind; id: string };

/** Stable, shareable frontend hash routes. No backend/router required. */
export function recordHref(kind: RecordKind, id: string): string {
  return `#/${kind === 'account' ? 'accounts' : 'contacts'}/${encodeURIComponent(id)}`;
}

export function parseRecordHref(hash: string): RecordLocation | null {
  const match = /^#\/(accounts|contacts)\/([^/?#]+)$/.exec(hash);
  if (!match) return null;
  try {
    const id = decodeURIComponent(match[2]);
    return id ? { kind: match[1] === 'accounts' ? 'account' : 'contact', id } : null;
  } catch { return null; }
}

export function siblingRecordIds<T extends { id: string; company: string }>(items: T[], kind: RecordKind): string[] {
  if (kind === 'contact') return items.map(item => item.id);
  return Array.from(new Set(items.map(item => item.company)));
}

export function adjacentRecordId(ids: string[], id: string, direction: -1 | 1): string | null {
  const index = ids.indexOf(id);
  if (index < 0 || index + direction < 0 || index + direction >= ids.length) return null;
  return ids[index + direction];
}
