/** What every effect module exports. The loader (src/scripts/fx.ts) calls `mount` once the element is near the viewport. */
export interface FxContext {
  /** Coarse pointer or a small screen: use fewer particles and a lower resolution. */
  lite: boolean;
}
export type Cleanup = () => void;
export type Mount = (el: HTMLElement, ctx: FxContext) => Cleanup | void | Promise<Cleanup | void>;
