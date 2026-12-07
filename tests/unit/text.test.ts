import { describe, expect, it } from 'vitest';
import { analyseQuery, detectLang, stripMarkdown, tokenize } from '~/lib/ai/text';

describe('detectLang', () => {
  it('detects English', () => expect(detectLang('What are the school timings?')).toBe('en'));
  it('detects Hindi in Devanagari', () => expect(detectLang('फीस कितनी है?')).toBe('hi'));
  it('detects romanised Hindi', () => expect(detectLang('admission process kya hai')).toBe('hi'));
  it('does not treat a lone Hindi-looking word as Hindi', () =>
    expect(detectLang('Is there a bus to Ka Nagar?')).toBe('en'));
});

describe('tokenize', () => {
  it('drops stop words and stems plurals', () => {
    expect(tokenize('What are the fees for classes?')).toEqual(['fee', 'class']);
  });
  it('keeps Devanagari words whole, including vowel signs', () => {
    expect(tokenize('बस की फीस')).toEqual(['बस', 'फीस']);
  });
});

describe('analyseQuery', () => {
  it('maps class numbers to Roman numerals used on the site', () => {
    expect(analyseQuery('fees for class 5').tokens).toContain('v');
    expect(analyseQuery('5th class fees').tokens).toContain('v');
    expect(analyseQuery('पांचवीं कक्षा').tokens).toContain('v');
  });
  it('adds English words for Hindi terms', () => {
    const { tokens } = analyseQuery('प्रवेश की प्रक्रिया');
    expect(tokens).toContain('admission');
  });
  it('lists Latin content words for the unknown-word check', () => {
    expect(analyseQuery('hostel facility?').checkWords).toEqual(['hostel', 'facility']);
  });
});

describe('stripMarkdown', () => {
  it('removes links, emphasis, headings and comments', () => {
    expect(stripMarkdown('## Fees\n**Pay** at [the portal](https://x.y). <!-- note -->')).toBe(
      'Fees\nPay at the portal.',
    );
  });
});
