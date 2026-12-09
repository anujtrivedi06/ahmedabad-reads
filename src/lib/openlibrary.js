// Open Library — free, no API key, CORS-enabled, so the browser can call it
// directly. Used so members pick a book from a canonical list rather than
// typing titles by hand; everyone who adds a title converges on the same
// work id, which is what keeps the catalogue from filling with near-duplicates.

const SEARCH = 'https://openlibrary.org/search.json';
const COVER = (id, size = 'M') => `https://covers.openlibrary.org/b/id/${id}-${size}.jpg`;

/** Open Library's `key` looks like "/works/OL20893680W"; we store the bare id. */
function toBook(doc) {
  return {
    id: String(doc.key || '').replace('/works/', ''),
    title: doc.title || 'Untitled',
    author: (doc.author_name || []).slice(0, 2).join(', '),
    cover_url: doc.cover_i ? COVER(doc.cover_i) : null,
    first_published: doc.first_publish_year ?? null,
  };
}

export async function searchBooks(query, { limit = 8, signal } = {}) {
  const q = query.trim();
  if (q.length < 3) return [];

  const url = new URL(SEARCH);
  url.searchParams.set('q', q);
  url.searchParams.set('limit', String(limit));
  // Asking for only the fields we use keeps the response small — the default
  // response for a common title is well over a megabyte.
  url.searchParams.set('fields', 'key,title,author_name,first_publish_year,cover_i');

  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Open Library returned ${res.status}`);

  const data = await res.json();
  return (data.docs || []).map(toBook).filter((b) => b.id && b.title);
}

export const SHELVES = [
  { key: 'reading',   label: 'Reading now' },
  { key: 'want',      label: 'Want to read' },
  { key: 'read',      label: 'Read' },
  { key: 'abandoned', label: 'Gave up on' },
];

export const shelfLabel = (key) =>
  SHELVES.find((s) => s.key === key)?.label ?? key;
