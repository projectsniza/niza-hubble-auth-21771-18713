// Display only: whole and half hours keep one decimal (40.0, 35.5); quarter hours keep
// both (42.25 instead of a rounded 42.3, which read as the wrong number of minutes).
export function formatHours(value: number | null | undefined): string {
  const n = Math.round((Number(value) || 0) * 100) / 100;
  return Number.isInteger(Math.round(n * 100) / 10) ? n.toFixed(1) : n.toFixed(2);
}
