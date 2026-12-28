/**
 * A file name that file storage accepts. Storage refuses keys containing characters such as
 * # [ ] % or accented letters, so an upload of "Reçu #4.pdf" failed. Keep the original name for display
 * and use this one only in the storage path.
 */
export function safeFileName(name: string): string {
  const cleaned = (name || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/_+/g, '_');
  const dot = cleaned.lastIndexOf('.');
  const ext = dot > 0 ? cleaned.slice(dot).slice(0, 12) : '';
  const base = (dot > 0 ? cleaned.slice(0, dot) : cleaned).replace(/^[._]+|[._]+$/g, '').slice(0, 100);
  return (base || 'file') + (ext === '.' ? '' : ext);
}
