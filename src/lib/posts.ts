import { getCollection, type CollectionEntry } from 'astro:content';

export type Notice = CollectionEntry<'notices'>;
export type NewsItem = CollectionEntry<'news'>;

const byDateDesc = (a: { data: { date: Date } }, b: { data: { date: Date } }) =>
  b.data.date.getTime() - a.data.date.getTime();

/** Published notices: pinned first, then newest. Expired notices stay in the archive only. */
export async function getNotices(opts: { includeExpired?: boolean } = {}): Promise<Notice[]> {
  const now = new Date();
  const all = await getCollection('notices', (n) => !n.data.draft);
  return all
    .filter((n) => opts.includeExpired || !n.data.expires || n.data.expires >= now)
    .sort((a, b) => Number(b.data.pinned) - Number(a.data.pinned) || byDateDesc(a, b));
}

export async function getNews(): Promise<NewsItem[]> {
  return (await getCollection('news', (n) => !n.data.draft)).sort(byDateDesc);
}

export const formatDate = (d: Date) =>
  new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(
    d,
  );
