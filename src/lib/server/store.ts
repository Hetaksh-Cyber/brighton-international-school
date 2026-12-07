/**
 * Where admission enquiries go. Default: one JSON object per line in a file the school
 * can export as CSV from /api/enquiries. Optional: also POST each enquiry to a webhook
 * (Google Apps Script, Zapier, a CRM) set in ENQUIRY_WEBHOOK_URL.
 */
import { mkdir, appendFile, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Enquiry } from '~/lib/enquiry';

export interface StoredEnquiry extends Enquiry {
  id: string;
  receivedAt: string;
}

export function storePath(): string {
  return resolve(process.env['ENQUIRY_STORE_PATH'] ?? './data/enquiries.jsonl');
}

export async function saveEnquiry(data: Enquiry): Promise<StoredEnquiry> {
  const record: StoredEnquiry = { id: randomUUID(), receivedAt: new Date().toISOString(), ...data };
  const file = storePath();
  await mkdir(dirname(file), { recursive: true });
  await appendFile(file, `${JSON.stringify(record)}\n`, { encoding: 'utf8', mode: 0o600 });

  const webhook = process.env['ENQUIRY_WEBHOOK_URL'];
  if (webhook) {
    // The enquiry is already saved, so a webhook failure is logged (without personal data), not thrown.
    try {
      const res = await fetch(webhook, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(record),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) console.warn(`[enquiry] webhook answered ${res.status} for ${record.id}`);
    } catch (err) {
      console.warn(`[enquiry] webhook failed for ${record.id}: ${(err as Error).name}`);
    }
  }
  return record;
}

export async function readEnquiries(): Promise<StoredEnquiry[]> {
  let text: string;
  try {
    text = await readFile(storePath(), 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw err;
  }
  const rows: StoredEnquiry[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try {
      rows.push(JSON.parse(line) as StoredEnquiry);
    } catch {
      // Skip a half-written line rather than failing the whole export.
    }
  }
  return rows;
}

const CSV_COLUMNS: (keyof StoredEnquiry)[] = [
  'receivedAt',
  'parentName',
  'phone',
  'email',
  'classSought',
  'session',
  'message',
  'source',
  'id',
];

/** RFC 4180 CSV, with formula-injection protection for spreadsheet apps. */
export function toCsv(rows: StoredEnquiry[]): string {
  const cell = (value: unknown): string => {
    let s = value === undefined || value === null ? '' : String(value);
    // Neutralise cells a spreadsheet would run as a formula; a plain +91 phone number is safe.
    if (/^[=+\-@\t\r]/.test(s) && !/^\+\d{6,15}$/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [CSV_COLUMNS.join(',')];
  for (const row of rows) lines.push(CSV_COLUMNS.map((c) => cell(row[c])).join(','));
  // The byte-order mark makes Excel read the file as UTF-8 (Hindi names display correctly).
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
