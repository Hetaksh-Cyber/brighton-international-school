/** Splits a parents' FAQ Markdown file ("### Question" then the answer) into question and answer pairs. */
export function faqPairs(body: string | undefined): [question: string, answer: string][] {
  return [...(body ?? '').matchAll(/^### (.+)\n([\s\S]*?)(?=^### |(?![\s\S]))/gm)].map((m) => [
    m[1]!.trim(),
    m[2]!
      .trim()
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/\s*\n\s*/g, ' '),
  ]);
}
