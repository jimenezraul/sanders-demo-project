/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />
/// <reference types="@sanity/astro/module" />

declare namespace App {
  interface Locals {
    /** Show drafts instead of published content, set by the middleware */
    preview: boolean;
    /** Title of the current page, set by PageBuilder */
    pageTitle?: string;
    /** The video category of the page, which a Filter Dropdown for videos starts on. Set by VideoCategoryTemplate */
    videoCategory?: string;
    /** Language of the page, from its URL: /es/... is Spanish. Set by the middleware */
    lang: import("./utils/i18n").Lang;
    /** The page in other languages, for the language switcher. Set by the page routes */
    translations?: import("./utils/i18n").Translation[];
  }
}
