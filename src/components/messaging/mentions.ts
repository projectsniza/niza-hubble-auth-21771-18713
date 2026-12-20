/**
 * Ids of the people written as "@Name" in a message. The longest name wins, so "@Anna Smith" does not also
 * alert "Ann" or "Anna".
 */
export function findMentions(text: string, people: { id: string; name: string }[]): string[] {
  const names = [...new Set(people.map(p => p.name).filter(name => name?.trim()))].sort((a, b) => b.length - a.length);
  const found = new Set<string>();
  let rest = text.toLowerCase();
  for (const name of names) {
    const needle = `@${name.toLowerCase()}`;
    let at = rest.indexOf(needle);
    while (at !== -1) {
      const next = rest[at + needle.length];
      if (!next || !/[\p{L}\p{N}]/u.test(next)) {
        found.add(name);
        rest = rest.slice(0, at) + ' '.repeat(needle.length) + rest.slice(at + needle.length);
      }
      at = rest.indexOf(needle, at + needle.length);
    }
  }
  return people.filter(p => found.has(p.name)).map(p => p.id);
}
