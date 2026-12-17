/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />
/// <reference types="@sanity/astro/module" />

declare namespace App {
  interface Locals {
    /** Show drafts instead of published content, set by the middleware */
    preview: boolean;
    /** Title of the current page, set by PageBuilder */
    pageTitle?: string;
  }
}
