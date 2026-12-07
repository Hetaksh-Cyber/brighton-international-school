import { describe, expect, it } from 'vitest';
import { Bm25Index, type KbDoc } from '~/lib/ai/bm25';
import { queryTokens } from '~/lib/ai/text';

const docs: KbDoc[] = [
  {
    id: 'fees',
    title: 'Fee structure',
    url: '/admissions/fees/',
    text: 'Annual school fee. Class V: ₹82,000 per year.',
  },
  {
    id: 'bus',
    title: 'Bus fee and transport',
    url: '/admissions/fees/',
    text: 'School bus conveyance by distance. AC and non-AC buses.',
  },
  {
    id: 'library',
    title: 'Library',
    url: '/academics/library/',
    text: 'The library has thousands of books and magazines.',
  },
];

describe('Bm25Index', () => {
  const index = new Bm25Index(docs);

  it('ranks the most relevant document first', () => {
    expect(index.search(queryTokens('Is there a school bus?'))[0]?.doc.id).toBe('bus');
    expect(index.search(queryTokens('library books'))[0]?.doc.id).toBe('library');
  });

  it('finds English pages from a Hindi question', () => {
    expect(index.search(queryTokens('पुस्तकालय'))[0]?.doc.id).toBe('library');
    expect(index.search(queryTokens('बस की सुविधा'))[0]?.doc.id).toBe('bus');
  });

  it('returns nothing for unrelated questions', () => {
    expect(index.search(queryTokens('capital of France'))).toEqual([]);
  });

  it('applies per-document boosts', () => {
    const boosted = new Bm25Index([
      { ...docs[0]!, boost: 1 },
      { ...docs[0]!, id: 'copy', boost: 2 },
    ]);
    expect(boosted.search(queryTokens('fee'))[0]?.doc.id).toBe('copy');
  });
});
