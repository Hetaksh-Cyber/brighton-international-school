/**
 * Prism's knowledge base has two parts:
 *
 * 1. Base documents built here from the school's data files and content collections: the key facts
 *    (contact, timings, fees, results, disclosure), parents' FAQs, the school-written entries in
 *    src/content/knowledge/, current notices and news.
 * 2. Page documents taken from the built website itself by scripts/build-kb.mjs, which reads every page's
 *    <main> after `astro build` and splits it at its headings. That script writes dist/client/prism/kb.json
 *    (base + pages), which both the Node server and the static GitHub Pages build load.
 *
 * So whatever the website says, Prism can say, and there is one source of truth.
 */
import { getCollection } from 'astro:content';
import { boardResults, disclosure, fees, formatINR, fullAddress, leadership, site } from '~/lib/data';
import type { KbDoc } from './bm25';
import { stripMarkdown } from './text';

const MAX_CHUNK = 1600;

/** Split Markdown at headings of the given level, keeping each heading with its text. */
export function splitSections(md: string, level: 2 | 3): { heading: string | null; body: string }[] {
  const marker = new RegExp(`^${'#'.repeat(level)}\\s+(.+)$`, 'gm');
  const out: { heading: string | null; body: string }[] = [];
  let last = 0;
  let heading: string | null = null;
  for (const match of md.matchAll(marker)) {
    const body = md.slice(last, match.index).trim();
    if (body || heading) out.push({ heading, body });
    heading = match[1]!.trim();
    last = match.index + match[0].length;
  }
  out.push({ heading, body: md.slice(last).trim() });
  return out.filter((s) => s.body);
}

/** Break long text into chunks at paragraph boundaries. */
export function chunkText(text: string, max = MAX_CHUNK): string[] {
  if (text.length <= max) return [text];
  const chunks: string[] = [];
  let current = '';
  for (const para of text.split(/\n\n+/)) {
    if (current && current.length + para.length > max) {
      chunks.push(current);
      current = '';
    }
    current = current ? `${current}\n\n${para}` : para;
  }
  if (current) chunks.push(current);
  return chunks;
}

function addChunks(out: KbDoc[], base: Omit<KbDoc, 'text' | 'id'> & { id: string }, text: string): void {
  chunkText(text).forEach((part, i) => out.push({ ...base, id: `${base.id}#${i}`, text: part }));
}

export function factDocs(): KbDoc[] {
  const docs: KbDoc[] = [];
  const add = (id: string, title: string, url: string, lines: string[], boost = 1.2) =>
    docs.push({ id: `fact:${id}`, title, url, text: lines.join('\n'), boost });

  add('contact', 'Contact the school · phone, email and address', '/contact/', [
    `${site.name}, ${site.city}. Address: ${fullAddress}.`,
    ...site.phones.map((p) => `${p.label} phone number: ${p.number}.`),
    `WhatsApp: +${site.whatsapp}.`,
    ...site.emails.map((e) => `${e.label} email: ${e.address}.`),
    ...site.officeHours.map((h) => `${h.days}: ${h.hours}.`),
    `Location, map and directions: ${site.mapUrl}`,
  ]);
  add('timings', 'School timings · class hours by stage', '/curriculum/', [
    'School timings, Monday to Saturday (from the school curriculum pages):',
    ...site.schoolHours.map((h) => `${h.group}: ${h.hours}.`),
    'Primary to Class XII have seven periods of 40 minutes a day.',
    ...site.officeHours.map((h) => `${h.days}: ${h.hours}.`),
  ]);
  add('about', 'About the school · key facts', '/about/', [
    `${site.name} is a ${site.board} school in ${site.city}, ${site.address.state}, established in ${site.established}. ${site.tagline}.`,
    `CBSE affiliation number ${site.affiliationNo}, school code ${site.schoolCode}, UDISE code ${site.udise}. Affiliation period: ${site.affiliationPeriod}.`,
    `Run by ${site.society}. Principal: ${site.principal}.`,
    ...site.stats.map((s) => `${s.label}: ${s.value}.`),
    ...site.awards,
  ]);
  add(
    'leadership',
    'School leadership · Principal and management',
    '/about/management/',
    leadership.map((p) => `${p.role}: ${p.name}. ${p.bio ?? ''}`.trim()),
  );
  add(
    'disclosure',
    'Mandatory public disclosure',
    '/about/disclosure/',
    [
      ...disclosure.general.map(([k, v]) => `${k}: ${v}.`),
      ...disclosure.staff.map(([k, v]) => `${k}: ${v}.`),
      ...disclosure.infrastructure.map(([k, v]) => `${k}: ${v}.`),
      `Internal Complaints Committee (PoSH): ${disclosure.icc.map(([role, name]) => `${role} ${name}`).join('; ')}.`,
    ],
    1,
  );

  add(
    'fees',
    `Fee structure ${fees.session} · annual school fee by class`,
    '/admissions/fee/',
    [
      `Annual school fees for session ${fees.session}, per year:`,
      ...fees.schoolFee.map(([c, a]) => `${c}: ${formatINR(a)} per year.`),
      ...fees.notes,
      `The year has four fee terms: ${fees.terms.map(([t, m]) => `${t} ${m}`).join('; ')}.`,
    ],
    1.4,
  );
  add(
    'fees-onetime',
    `Fee structure ${fees.session} · one-time admission charges and refunds`,
    '/admissions/fee/',
    [
      `One-time charges at admission, session ${fees.session}:`,
      ...fees.oneTime.map((f) => `${f.head}: ${formatINR(f.amount)}${f.note ? ` (${f.note})` : ''}.`),
      'Refunds and withdrawal:',
      fees.withdrawal,
      ...fees.refunds.map(([k, v]) => `${k}: ${v}`),
      ...fees.refundTerms,
    ],
    1.3,
  );
  add(
    'fees-bus',
    `Bus fee and transport ${fees.session}`,
    '/admissions/fee/',
    [
      'School bus conveyance (optional), annual fee by distance from school, same for all classes:',
      ...fees.bus.map(([d, n, ac]) => `${d}: non-AC bus ${formatINR(n)} per year, AC bus ${formatINR(ac)} per year.`),
      fees.busNote,
    ],
    1.4,
  );

  const x = boardResults.classX[0];
  const xii = boardResults.classXII[0];
  if (x && xii) {
    add('results', 'CBSE board results', '/curriculum/board-results/', [
      `Class X board results ${x.year}: ${x.appeared} students appeared, pass ${x.pass}${x.above90 ? `, ${x.above90} scored above 90%` : ''}${x.top ? `, highest score ${x.top}%` : ''}.`,
      `Class XII board results ${xii.year}: ${xii.appeared} students appeared, pass ${xii.pass}.${
        xii.top
          ? ` Highest score by stream: ${Object.entries(xii.top)
              .map(([stream, score]) => `${stream} ${score}%`)
              .join(', ')}.`
          : ''
      }`,
      'HSBA means Higher Secondary Business Administration.',
      ...boardResults.classX.slice(1).map((r) => `Class X ${r.year}: pass ${r.pass}, ${r.appeared} appeared.`),
      ...boardResults.classXII.slice(1).map((r) => `Class XII ${r.year}: pass ${r.pass}, ${r.appeared} appeared.`),
    ]);
  }
  return docs;
}

/** The base documents: facts, FAQs, school-written knowledge, current notices and news. */
export async function buildBaseKnowledge(now = new Date()): Promise<KbDoc[]> {
  const docs: KbDoc[] = factDocs();

  for (const entry of await getCollection('faq')) {
    const url = `/parents/faq/${entry.id}/`;
    for (const [i, section] of splitSections(entry.body ?? '', 3).entries()) {
      const title = section.heading ? `${stripMarkdown(section.heading)} · ${entry.data.title}` : entry.data.title;
      addChunks(docs, { id: `faq:${entry.id}:${i}`, title, url }, stripMarkdown(section.body));
    }
  }

  for (const entry of await getCollection('knowledge')) {
    addChunks(
      docs,
      { id: `kb:${entry.id}`, title: entry.data.title, url: entry.data.url ?? '/contact/', boost: 1.3 },
      stripMarkdown(entry.body ?? ''),
    );
  }

  for (const entry of await getCollection(
    'notices',
    (n) => !n.data.draft && (!n.data.expires || n.data.expires >= now),
  )) {
    const when = entry.data.date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    });
    addChunks(
      docs,
      { id: `notice:${entry.id}`, title: `Notice: ${entry.data.title}`, url: `/notices/${entry.id}/`, boost: 1.1 },
      `Notice dated ${when}. ${entry.data.summary}\n\n${stripMarkdown(entry.body ?? '')}`,
    );
  }

  for (const entry of await getCollection('news', (n) => !n.data.draft)) {
    addChunks(
      docs,
      { id: `news:${entry.id}`, title: entry.data.title, url: `/news/${entry.id}/` },
      `${entry.data.summary}\n\n${stripMarkdown(entry.body ?? '')}`,
    );
  }

  return docs;
}
