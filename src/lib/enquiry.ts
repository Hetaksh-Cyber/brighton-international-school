/**
 * Admission enquiry: one schema shared by the form, the API route and the tests.
 * Data minimisation: we ask for the parent's contact details and the class sought,
 * never the child's name, date of birth or any document.
 */
import { z } from 'astro/zod';

export const CLASSES = [
  'Nursery',
  'KG I',
  'KG II',
  'Class I',
  'Class II',
  'Class III',
  'Class IV',
  'Class V',
  'Class VI',
  'Class VII',
  'Class VIII',
  'Class IX',
  'Class X',
  'Class XI (Science)',
  'Class XI (Commerce)',
  'Class XI (Humanities)',
] as const;

/** Sessions offered in the form: the current admission session and the next one. */
export function admissionSessions(now = new Date()): string[] {
  // Admissions for session Y-(Y+1) open around October of Y-1.
  const start = now.getMonth() >= 9 ? now.getFullYear() + 1 : now.getFullYear();
  return [start, start + 1].map((y) => `${y}-${String((y + 1) % 100).padStart(2, '0')}`);
}

const trimmed = (max: number) => z.string().trim().max(max);

/** Indian mobile: optional +91 / 0 prefix, then 10 digits starting 6-9. Spaces and dashes allowed. */
export const indianMobile = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ''))
  .pipe(z.string().regex(/^(?:\+?91|0)?[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number'))
  .transform((v) => `+91${v.slice(-10)}`);

export const enquirySchema = z.object({
  parentName: trimmed(80).min(2, 'Enter your name'),
  phone: indianMobile,
  email: z
    .union([z.literal(''), z.email('Enter a valid email address')])
    .optional()
    .transform((v) => v || undefined),
  classSought: z.enum(CLASSES, { error: 'Choose a class' }),
  session: z.string().regex(/^\d{4}-\d{2}$/, 'Choose a session'),
  message: trimmed(1000)
    .optional()
    .transform((v) => v || undefined),
  consent: z.union([z.literal('on'), z.literal('true'), z.literal(true)], {
    error: 'Please agree so the school can contact you',
  }),
  source: z.enum(['website', 'assistant']).default('website'),
});

export type Enquiry = z.output<typeof enquirySchema>;

/** Spam checks that sit outside the schema: honeypot field and a minimum fill time. */
export const HONEYPOT_FIELD = 'website_url';
export const MIN_FILL_MS = 2500;

export function looksLikeSpam(input: Record<string, unknown>, now = Date.now()): boolean {
  const honeypot = input[HONEYPOT_FIELD];
  if (typeof honeypot === 'string' && honeypot.trim() !== '') return true;
  const started = Number(input['startedAt']);
  if (Number.isFinite(started) && started > 0 && now - started < MIN_FILL_MS) return true;
  return false;
}

export type FieldErrors = Partial<Record<keyof Enquiry, string>>;

export function parseEnquiry(
  input: Record<string, unknown>,
): { ok: true; data: Enquiry } | { ok: false; errors: FieldErrors } {
  const result = enquirySchema.safeParse(input);
  if (result.success) return { ok: true, data: result.data };
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof Enquiry | undefined;
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return { ok: false, errors };
}
