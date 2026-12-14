/// <reference path="../.astro/types.d.ts" />

declare module "beercss/dist/cdn/beer.min.js" {
  export function ui(selector?: string | Element, options?: string | number): unknown;
}
