// Writes output/MISSING.md: what the migration could not move, or moved in another form, to read
// before publishing.
const list = (items, limit = 40) => [...items.slice(0, limit).map((item) => `- ${item}`), ...(items.length > limit ? [`- …and ${items.length - limit} more (see report.json)`] : [])];
const short = (text, length = 160) => (text.length > length ? `${text.slice(0, length)}…` : text);
/** "detail: page, page" lines, one per different detail */
function byDetail(entries) {
  const groups = Map.groupBy(entries, (entry) => entry.detail || "");
  return [...groups].map(([detail, group]) => {
    const pages = [...new Set(group.map((entry) => entry.page))];
    return `${short(detail, 220)}${detail ? ": " : ""}${pages.slice(0, 12).join(", ")}${pages.length > 12 ? ` and ${pages.length - 12} more` : ""}`;
  });
}

export function writeMissing(report) {
  const out = [];
  const section = (title, intro, lines) => {
    if (!lines.length) return;
    out.push(`## ${title}`, "", ...(intro ? [intro, ""] : []), ...lines, "");
  };
  const { checked, missing, widgets, notMigrated } = report;
  const total = checked.texts + checked.images + checked.videos + checked.links;
  const pages = missing.filter((page) => !page.kept);
  const kept = missing.filter((page) => page.kept);
  const sum = (group) => group.reduce((all, page) => all + page.texts.length + page.images.length + page.videos.length + page.links.length, 0);

  out.push(
    "# What the migration left out",
    "",
    `Dataset "${report.dataset}", ${report.date.slice(0, 10)}${report.dryRun ? ", dry run (nothing was written)" : ""}.`,
    "",
    `Checked ${checked.posts} WordPress posts: ${checked.texts} texts, ${checked.images} images, ${checked.videos} videos and ${checked.links} links (${total} in all). ${sum(pages)} are missing from the migrated content, and ${sum(kept)} from pages edited in the Studio, which were not changed.`,
    "",
  );
  const lines = (page) => [
    `### ${page.page} (${page.type})`,
    "",
    ...list([
      ...page.texts.map((text) => `Text: ${short(text)}`),
      ...page.images.map((url) => `Image: ${url}`),
      ...page.videos.map((url) => `Video: ${url}`),
      ...page.links.map((href) => `Link: ${href}`),
    ], 25),
    "",
  ];
  section("Missing from the migrated content", "On WordPress, and in no field of the Sanity document.", pages.flatMap(lines));
  section("Different on pages edited in the Studio", "These pages were built or edited in the Studio, so the migration didn't touch them. This is what the WordPress page says and the Studio page doesn't. Use --rebuild <url> to replace one with the WordPress version.", kept.flatMap(lines));
  section("Header and footer links that differ", "Links of the old header and footer that aren't in the Settings. A link an editor removed after the migration added it is listed here too.", list(report.menus.missing));
  section("Links added to the header and footer", "", list(report.menus.added, 80));
  section("Moved, but not in the same form", "The Studio has no widget or field for these. Their content is kept as described.", Object.entries(widgets.partial).flatMap(([what, entries]) => [`### ${what} (${entries.length})`, "", ...list(byDetail(entries), 15), ""]));
  section("Links to pages that don't exist", "Already broken on the old site, or to something that wasn't migrated.", list(Object.entries(report.brokenLinks).map(([path, from]) => `${path}: linked from ${from.slice(0, 5).join(", ")}${from.length > 5 ? ` and ${from.length - 5} more` : ""}`), 80));
  section("Structured data (JSON-LD) to check", "Copied to SEO → Custom schema. These had a problem on WordPress already.", list(byDetail(report.schemaProblems), 60));
  section("Values the Studio doesn't accept", "Mistakes of the migration: the Studio will show an error or \"unknown field\".", list(report.invalid, 60));
  section("Drafts, private pages and trash", "Only published posts are migrated.", list(notMigrated.drafts.map((post) => `${post.type} (${post.status}${post.language ? `, ${post.language}` : ""}): ${post.title}, ${post.characters} characters`), 60));
  section("Code snippets", "Tracking and other scripts of the old site. They are not content: add the ones still in use to the new site's code.", list(notMigrated.snippets));
  section("Images nobody uses", "In the WordPress media library, but in no published content. --all-media uploads them too.", list(notMigrated.media, 200));
  section("Images that could not be downloaded", "", list(Object.entries(report.imagesNotUploaded).map(([url, error]) => `${url}: ${error}`)));
  section("Other WordPress records", "Settings, templates and styles of WordPress. The new site has these in its code and Settings.", list(notMigrated.otherTypes.map(({ type, count, titles }) => `${type} (${count}): ${short(titles.filter(Boolean).join(", "), 400)}`)));
  section("Skipped on purpose", "", list(Object.entries(widgets.skipped).map(([what, entries]) => `${what} (${entries.length}): ${short(entries[0].detail ?? "")}`)));
  section("Widgets found on WordPress, and what they became", "", ["| WordPress → Studio | Times |", "| --- | --- |", ...Object.entries(widgets.used).map(([what, times]) => `| ${what} | ${times} |`)]);
  return `${out.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd()}\n`;
}
