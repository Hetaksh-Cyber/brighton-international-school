/// <reference types="astro/client" />
declare module '*.yaml?raw' {
  const content: string;
  export default content;
}
declare module '~/lib/legacy-docs.mjs' {
  export function docHref(href: string): string;
  export function rehypeLegacyDocs(): (tree: unknown) => void;
}
