import { describe, expect, it } from 'vitest';
import { admissionSessions, looksLikeSpam, parseEnquiry } from '~/lib/enquiry';
import { toCsv } from '~/lib/server/store';

const valid = {
  parentName: 'Ravi Kumar',
  phone: '098765 43210',
  email: '',
  classSought: 'Class V',
  session: '2027-28',
  consent: 'on',
};

describe('parseEnquiry', () => {
  it('accepts a valid enquiry and normalises the phone number', () => {
    const result = parseEnquiry(valid);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.phone).toBe('+919876543210');
      expect(result.data.email).toBeUndefined();
      expect(result.data.source).toBe('website');
    }
  });

  it('reports each invalid field', () => {
    const result = parseEnquiry({ parentName: 'R', phone: '12345', classSought: 'Class XIII', session: 'soon' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors).sort()).toEqual(['classSought', 'consent', 'parentName', 'phone', 'session']);
    }
  });

  it('requires consent', () => {
    expect(parseEnquiry({ ...valid, consent: undefined }).ok).toBe(false);
  });
});

describe('looksLikeSpam', () => {
  it('catches the honeypot field', () => expect(looksLikeSpam({ website_url: 'http://spam' })).toBe(true));
  it('catches forms filled too fast', () => expect(looksLikeSpam({ startedAt: String(Date.now() - 500) })).toBe(true));
  it('lets normal submissions through', () =>
    expect(looksLikeSpam({ startedAt: String(Date.now() - 30_000) })).toBe(false));
});

describe('admissionSessions', () => {
  it('offers next session from October', () => {
    expect(admissionSessions(new Date('2026-12-04'))).toEqual(['2027-28', '2028-29']);
    expect(admissionSessions(new Date('2027-03-01'))).toEqual(['2027-28', '2028-29']);
  });
});

describe('toCsv', () => {
  it('quotes and neutralises formula-like cells but keeps phone numbers', () => {
    const csv = toCsv([
      {
        id: '1',
        receivedAt: 'now',
        email: undefined,
        parentName: '=HYPERLINK("x")',
        phone: '+919876543210',
        classSought: 'Class V',
        session: '2027-28',
        consent: 'on',
        source: 'website',
        message: 'a, b',
      },
    ]);
    const row = csv.trim().split('\r\n')[1];
    expect(row).toContain(`"'=HYPERLINK(""x"")"`);
    expect(row).toContain('+919876543210');
    expect(row).toContain('"a, b"');
  });
});
