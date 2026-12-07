/**
 * Typed access to the YAML files in src/data/. Each file is validated when the site builds,
 * so a typo made while editing shows up as a clear build error instead of a broken page.
 */
import { parse } from 'yaml';
import { z } from 'astro/zod';
import siteRaw from '~/data/site.yaml?raw';
import homeRaw from '~/data/home.yaml?raw';
import feesRaw from '~/data/fees.yaml?raw';
import disclosureRaw from '~/data/disclosure.yaml?raw';
import resultsRaw from '~/data/board-results.yaml?raw';
import leadershipRaw from '~/data/leadership.yaml?raw';
import advisorsRaw from '~/data/advisors.yaml?raw';
import bookListRaw from '~/data/book-list.yaml?raw';
import smcRaw from '~/data/smc.yaml?raw';
import skedRaw from '~/data/sked.yaml?raw';
import lecturesRaw from '~/data/lecture-series.yaml?raw';
import galleryRaw from '~/data/gallery.yaml?raw';
import mediaRaw from '~/data/media.yaml?raw';
import roboticsRaw from '~/data/robotics.yaml?raw';
import libraryRaw from '~/data/library.yaml?raw';
import bestRaw from '~/data/best-syllabus.yaml?raw';
import raysRaw from '~/data/rays.yaml?raw';

function load<T extends z.ZodType>(name: string, raw: string, schema: T): z.infer<T> {
  const result = schema.safeParse(parse(raw));
  if (!result.success) {
    throw new Error(`src/data/${name}.yaml is not valid:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

const pair = z.tuple([z.string(), z.string()]);

export const site = load(
  'site',
  siteRaw,
  z.object({
    name: z.string(),
    shortName: z.string(),
    city: z.string(),
    tagline: z.string(),
    established: z.number(),
    board: z.string(),
    affiliationNo: z.string(),
    schoolCode: z.string(),
    udise: z.string(),
    atlCode: z.string(),
    affiliationPeriod: z.string(),
    society: z.string(),
    principal: z.string(),
    assistant: z.object({ name: z.string(), nameHi: z.string(), role: z.string(), roleHi: z.string() }),
    address: z.object({
      line1: z.string(),
      line2: z.string(),
      city: z.string(),
      state: z.string(),
      pin: z.string(),
      country: z.string(),
    }),
    mapUrl: z.url(),
    geo: z.object({ lat: z.number().nullable(), lng: z.number().nullable() }),
    phones: z.array(z.object({ label: z.string(), number: z.string(), tel: z.string() })),
    whatsapp: z.string(),
    emails: z.array(z.object({ label: z.string(), address: z.email() })),
    officeHours: z.array(z.object({ days: z.string(), hours: z.string() })),
    schoolHours: z.array(z.object({ group: z.string(), hours: z.string() })),
    social: z.object({ facebook: z.url(), x: z.url(), youtube: z.url(), instagram: z.url() }),
    googleReview: z.url(),
    videos: z.object({ tour: z.string(), parents: z.string() }),
    links: z.object({
      feePortal: z.url(),
      admissionEnquiryForm: z.url(),
      withdrawalForm: z.url(),
      bestPayment: z.url(),
      preschool: z.url(),
      franchise: z.url(),
      alumni: z.url(),
      atlProjects: z.url(),
      brochure: z.url(),
    }),
    stats: z.array(z.object({ value: z.string(), label: z.string() })),
    awards: z.array(z.string()),
  }),
);

const img = z.object({ image: z.string(), alt: z.string() });
export const home = load(
  'home',
  homeRaw,
  z.object({
    hero: img.extend({ tagline: z.string(), facts: z.array(z.string()) }),
    programmes: z
      .array(img.extend({ name: z.string(), classes: z.string(), href: z.string(), text: z.string() }))
      .length(5),
    difference: img.extend({ items: z.array(z.object({ title: z.string(), text: z.string() })) }),
    story: z.array(
      z.object({
        title: z.string(),
        text: z.string(),
        skill: z.string(),
        visual: z.enum(['answers', 'type', 'craft', 'syllabus', 'attendance', 'week']),
      }),
    ),
    tour: z.array(img.extend({ title: z.string() })),
    videos: z.array(z.object({ id: z.string(), title: z.string() })),
    behindTheScenes: z.array(img.extend({ title: z.string(), text: z.string(), href: z.string(), cta: z.string() })),
    follow: z.array(img.extend({ title: z.string(), href: z.string(), text: z.string() })),
    faq: z.array(z.object({ q: z.string(), a: z.string() })),
  }),
);

export const fees = load(
  'fees',
  feesRaw,
  z.object({
    session: z.string(),
    oneTime: z.array(z.object({ head: z.string(), amount: z.number(), note: z.string() })),
    schoolFee: z.array(z.tuple([z.string(), z.number()])),
    bus: z.array(z.tuple([z.string(), z.number(), z.number()])),
    busNote: z.string(),
    terms: z.array(pair),
    withdrawal: z.string(),
    notes: z.array(z.string()),
    refunds: z.array(pair),
    refundTerms: z.array(z.string()),
  }),
);

export const disclosure = load(
  'disclosure',
  disclosureRaw,
  z.object({
    general: z.array(pair),
    documents: z.array(
      z.tuple([z.string(), z.enum(['Recognition', 'Safety', 'School']), z.enum(['PDF', 'JPG', 'Page']), z.string()]),
    ),
    pta: z.string(),
    staff: z.array(pair),
    infrastructure: z.array(pair),
    icc: z.array(z.tuple([z.string(), z.string(), z.string(), z.string()])),
  }),
);

const classXRow = z.object({
  year: z.string(),
  appeared: z.number(),
  pass: z.string(),
  above90: z.number().optional(),
  /** Highest percentage. Students' names are left out of the website on purpose (they are minors). */
  top: z.number().optional(),
});
const classXIIRow = z.object({
  year: z.string(),
  appeared: z.number(),
  pass: z.string(),
  /** Highest percentage in each stream, without names. */
  top: z.record(z.string(), z.number()).optional(),
});
export const boardResults = load(
  'board-results',
  resultsRaw,
  z.object({ classX: z.array(classXRow), classXII: z.array(classXIIRow) }),
);

export const leadership = load(
  'leadership',
  leadershipRaw,
  z.array(
    z.object({
      name: z.string(),
      role: z.string(),
      photo: z.string().optional(),
      bio: z.string().optional(),
      messageTitle: z.string().optional(),
      message: z.array(z.string()).optional(),
    }),
  ),
);

export const advisors = load(
  'advisors',
  advisorsRaw,
  z.array(z.object({ name: z.string(), field: z.string(), bio: z.string() })),
);

export const bookList = load(
  'book-list',
  bookListRaw,
  z.array(
    z.object({
      class: z.string(),
      stream: z.string().optional(),
      books: z.array(z.tuple([z.string(), z.string(), z.string()])),
    }),
  ),
);

export const smc = load('smc', smcRaw, z.array(pair));

export const sked = load(
  'sked',
  skedRaw,
  z.object({
    session: z.string(),
    legacyBase: z.url(),
    stages: z.array(
      z.object({ name: z.string(), classes: z.array(z.object({ class: z.string(), file: z.string() })).min(1) }),
    ),
  }),
);

export const lectureSeries = load('lecture-series', lecturesRaw, z.array(pair));

export const gallery = load(
  'gallery',
  galleryRaw,
  z.array(z.object({ title: z.string(), legacy: z.string(), tag: z.string() })),
);

export const media = load(
  'media',
  mediaRaw,
  z.array(
    z.object({
      title: z.string(),
      caption: z.string(),
      images: z.array(z.object({ src: z.string(), alt: z.string() })).min(1),
    }),
  ),
);

export const robotics = load(
  'robotics',
  roboticsRaw,
  z.object({
    projectSubmitUrl: z.url(),
    images: z.array(z.string()),
    highlights: z.array(z.object({ year: z.string(), items: z.array(z.string()) })),
  }),
);

export const library = load('library', libraryRaw, z.object({ images: z.array(z.string()) }));

export const rays = load(
  'rays',
  raysRaw,
  z.object({
    years: z.array(
      z.object({ year: z.number(), issues: z.array(z.object({ title: z.string(), file: z.url() })).min(1) }),
    ),
  }),
);

/** One-line postal address. */
export const fullAddress = [
  site.address.line1,
  site.address.line2,
  `${site.address.city} ${site.address.pin}`,
  site.address.state,
].join(', ');

export const formatINR = (n: number): string =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

const topic = z.union([z.string(), z.object({ group: z.string(), items: z.array(z.string()).min(1) })]);
/** BEST entrance test syllabus, class by class (admissions page). */
export const bestSyllabus = load(
  'best-syllabus',
  bestRaw,
  z
    .array(
      z.object({
        class: z.string(),
        subjects: z.array(z.object({ name: z.string(), topics: z.array(topic).min(1) })).min(1),
      }),
    )
    .length(9),
);
