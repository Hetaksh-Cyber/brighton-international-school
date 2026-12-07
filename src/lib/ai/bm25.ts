/**
 * BM25 retrieval over the knowledge-base chunks. Small, dependency-free and fast enough
 * for a school website (a few hundred chunks searched in well under a millisecond).
 */
import { tokenize } from './text';

export interface KbDoc {
  id: string;
  /** Page or section title shown as the source. */
  title: string;
  /** Site path the answer links to. */
  url: string;
  /** Plain text of the chunk. */
  text: string;
  /** Multiplier for this chunk's score, e.g. to favour school-written knowledge entries. */
  boost?: number;
}

export interface Hit {
  doc: KbDoc;
  score: number;
}

export interface Bm25Options {
  k1?: number;
  b?: number;
  /** How many times title words count compared with body words. */
  titleWeight?: number;
}

export class Bm25Index {
  private readonly docs: KbDoc[];
  private readonly tf: Map<string, number>[] = [];
  private readonly lengths: number[] = [];
  private readonly df = new Map<string, number>();
  private readonly avgLength: number;
  private readonly k1: number;
  private readonly b: number;

  constructor(docs: KbDoc[], { k1 = 1.2, b = 0.75, titleWeight = 3 }: Bm25Options = {}) {
    this.docs = docs;
    this.k1 = k1;
    this.b = b;
    let total = 0;
    for (const doc of docs) {
      const counts = new Map<string, number>();
      const titleTokens = tokenize(doc.title);
      const tokens = [...tokenize(doc.text)];
      for (let i = 0; i < titleWeight; i += 1) tokens.push(...titleTokens);
      for (const t of tokens) counts.set(t, (counts.get(t) ?? 0) + 1);
      for (const t of counts.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1);
      this.tf.push(counts);
      this.lengths.push(tokens.length);
      total += tokens.length;
    }
    this.avgLength = docs.length ? total / docs.length : 0;
  }

  get size(): number {
    return this.docs.length;
  }

  private idf(term: string): number {
    const n = this.df.get(term) ?? 0;
    return Math.log(1 + (this.docs.length - n + 0.5) / (n + 0.5));
  }

  /** Best matches for the given query tokens, highest score first. */
  search(queryTokens: string[], limit = 5): Hit[] {
    const terms = [...new Set(queryTokens)].filter((t) => this.df.has(t));
    if (!terms.length) return [];
    const hits: Hit[] = [];
    this.docs.forEach((doc, i) => {
      const counts = this.tf[i]!;
      const norm = this.k1 * (1 - this.b + (this.b * this.lengths[i]!) / (this.avgLength || 1));
      let score = 0;
      for (const term of terms) {
        const f = counts.get(term);
        if (!f) continue;
        score += this.idf(term) * ((f * (this.k1 + 1)) / (f + norm));
      }
      if (score > 0) hits.push({ doc, score: score * (doc.boost ?? 1) });
    });
    return hits.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  /** Whether the index has seen this token at all. */
  has(token: string): boolean {
    return this.df.has(token);
  }

  /** How many distinct query terms the index knows about. Used to judge whether a question is answerable. */
  knownTerms(queryTokens: string[]): number {
    return new Set(queryTokens.filter((t) => this.df.has(t))).size;
  }
}
