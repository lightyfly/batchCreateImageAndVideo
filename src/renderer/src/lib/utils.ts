export function formatStatus(status: string): string {
  return status.replace(/_/g, ' ').replace(/\b\w/g, s => s.toUpperCase());
}

export function clampProgress(p?: number): number {
  if (typeof p !== 'number' || Number.isNaN(p)) return 0;
  return Math.max(0, Math.min(100, p));
}
