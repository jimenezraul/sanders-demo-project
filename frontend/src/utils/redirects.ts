import { sanityClient } from "sanity:client";

// Redirects made in the Studio (Redirect documents), like the URLs of the old WordPress site.
// Read once a minute, so a new redirect works within a minute without slowing down every page

interface Redirect {
  destination: string;
  permanent: boolean;
}

const TTL_MS = 60_000;
let cache: { at: number; redirects: Map<string, Redirect> } | undefined;

/** "/About/" and "/about" are the same path */
function normalize(path: string): string {
  let clean = path.trim();
  try {
    clean = decodeURI(clean);
  } catch {
    // Leave paths with broken escapes as they are
  }
  clean = clean.replace(/^https?:\/\/[^/]+/i, "").split(/[?#]/)[0] || "/";
  if (!clean.startsWith("/")) clean = `/${clean}`;
  return clean.length > 1 ? clean.replace(/\/+$/, "").toLowerCase() : "/";
}

async function load(): Promise<Map<string, Redirect>> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.redirects;
  try {
    const rows = await sanityClient.fetch<{ source?: string; destination?: string; permanent?: boolean }[]>(
      `*[_type == "redirect" && defined(source) && defined(destination)]{ source, destination, permanent }`,
      {},
      { perspective: "published", useCdn: true, stega: false },
    );
    const redirects = new Map<string, Redirect>();
    for (const row of rows) {
      redirects.set(normalize(row.source!), { destination: row.destination!, permanent: row.permanent !== false });
    }
    cache = { at: Date.now(), redirects };
  } catch (error) {
    // Keep the last list when Sanity can't be reached, so pages still load
    console.error("Could not load redirects", error);
    cache = { at: Date.now(), redirects: cache?.redirects ?? new Map() };
  }
  return cache.redirects;
}

/** The redirect for a path, unless it points to the same path */
export async function findRedirect(pathname: string): Promise<Redirect | undefined> {
  const path = normalize(pathname);
  const redirect = (await load()).get(path);
  if (!redirect || normalize(redirect.destination) === path) return undefined;
  return redirect;
}
