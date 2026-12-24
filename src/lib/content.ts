import { getCollection, type CollectionEntry } from 'astro:content';

export type Entry = CollectionEntry<'projects' | 'writing'>;

/** Newest first. Drafts appear in `npm run dev` only. */
export async function getEntries(name: 'projects' | 'writing'): Promise<Entry[]> {
  const entries: Entry[] = await getCollection(name);
  return entries
    .filter((entry) => import.meta.env.DEV || !entry.data.draft)
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}
