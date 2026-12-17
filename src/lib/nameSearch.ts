// Name search for staff lists. Every word typed must appear in the name, in any order and
// ignoring case and extra spaces, so "smith john", "John  Smith " and "jo sm" all find John Smith.
export function matchesNameSearch(name: string | null | undefined, query: string | null | undefined): boolean {
  const words = (query || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = (name || '').toLowerCase().replace(/\s+/g, ' ');
  return words.every(w => hay.includes(w));
}
