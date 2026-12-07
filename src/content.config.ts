import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** Long-form pages migrated from the old site (one Markdown file per page). */
const pages = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
    section: z.string(),
    description: z.string().max(200),
    tagline: z.string().optional(),
    source: z.url().optional(),
    order: z.number().int().default(0),
  }),
});

/** Parents' FAQ topics ("Beginnings" on the old site). */
const faq = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/faq' }),
  schema: z.object({
    title: z.string(),
    order: z.number().int(),
    source: z.url().optional(),
  }),
});

const post = z.object({
  title: z.string().min(3).max(120),
  date: z.coerce.date(),
  summary: z.string().max(240),
  image: z.string().optional(),
  imageAlt: z.string().optional(),
  draft: z.boolean().default(false),
});

/** News and achievements. Staff add these from /admin/ (Decap CMS). */
const news = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/news' }),
  schema: post,
});

/** Short notices for parents. Staff add these from /admin/. */
const notices = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/notices' }),
  schema: post.extend({
    audience: z.enum(['All', 'Parents', 'Students', 'Staff', 'Admissions']).default('All'),
    pinned: z.boolean().default(false),
    expires: z.coerce.date().optional(),
    attachment: z.string().optional(),
  }),
});

/**
 * Extra facts for the school AI assistant. Anything the school writes here is searchable by
 * the assistant alongside every page of the site. Edit from /admin/ or in Git.
 */
const knowledge = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/knowledge' }),
  schema: z.object({
    title: z.string(),
    url: z.string().optional(),
    updated: z.coerce.date().optional(),
  }),
});

export const collections = { pages, faq, news, notices, knowledge };
