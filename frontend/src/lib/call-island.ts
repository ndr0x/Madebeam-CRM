/** Presentation-only formatting. Elapsed seconds come from the call session, not this component. */
export function formatCallDuration(elapsedSeconds: number): string {
 const safe = Number.isFinite(elapsedSeconds) ? Math.max(0, Math.floor(elapsedSeconds)) : 0;
 const hours = Math.floor(safe / 3600);
 const minutes = Math.floor((safe % 3600) / 60);
 const seconds = safe % 60;
 return hours > 0
  ? `${hours.toString().padStart(2,'0')}:${minutes.toString().padStart(2,'0')}:${seconds.toString().padStart(2,'0')}`
  : `${minutes.toString().padStart(2,'0')}:${seconds.toString().padStart(2,'0')}`;
}
