interface Result {
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
}
export function fold(value: string) {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// Prefer exact and prefix matches, retaining the provider order inside each tier.
export function rank<T extends Result>(items: T[], query: string): T[] {
  const needle = fold(query);
  if (!needle) return items;
  return items
    .map((item) => {
      const names = [item.title, item.name, item.original_title, item.original_name]
        .filter(Boolean)
        .map((s) => fold(s!));
      const tier = names.includes(needle)
        ? 0
        : names.some((n) => n.startsWith(needle))
          ? 1
          : names.some((n) => n.includes(needle))
            ? 2
            : 3;
      return { item, tier };
    })
    .sort((a, b) => a.tier - b.tier)
    .map((x) => x.item);
}

const recentKey = 'cinetex.recent-searches';
export function recentSearches(): string[] {
  try {
    const items: unknown = JSON.parse(localStorage.getItem(recentKey) || '[]');
    return Array.isArray(items) ? items.filter((x) => typeof x === 'string').slice(0, 5) : [];
  } catch {
    return [];
  }
}
export function rememberSearch(term: string): void {
  const query = term.trim().slice(0, 200);
  try {
    if (!query) localStorage.removeItem(recentKey);
    else
      localStorage.setItem(
        recentKey,
        JSON.stringify([query, ...recentSearches().filter((x) => fold(x) !== fold(query))].slice(0, 5)),
      );
  } catch {
    /* Search also works with device storage disabled. */
  }
}
