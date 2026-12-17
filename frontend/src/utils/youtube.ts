export interface YouTubeDetails {
  title?: string;
  channel?: string;
  channelUrl?: string;
  /** Cover image, the biggest one YouTube has */
  cover: string;
  /** Smaller versions of the cover, for small screens */
  coverSrcSet?: string;
}

const cache = new Map<string, YouTubeDetails>();
const get = (url: string, method = "GET") => fetch(url, { method, signal: AbortSignal.timeout(2000) });

/** The title, channel and cover of a video. Asked once per video; without an answer the cover still shows */
export async function getYouTubeDetails(id: string): Promise<YouTubeDetails> {
  const cached = cache.get(id);
  if (cached) return cached;

  const image = (name: string) => `https://i.ytimg.com/vi/${id}/${name}.jpg`;
  const [info, bigCover] = await Promise.allSettled([
    get(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${id}`).then((r) =>
      r.ok ? (r.json() as Promise<{ title?: string; author_name?: string; author_url?: string }>) : undefined,
    ),
    get(image("maxresdefault"), "HEAD").then((r) => r.ok),
  ]);

  const data = info.status === "fulfilled" ? info.value : undefined;
  const hasBigCover = bigCover.status === "fulfilled" && bigCover.value;
  const details: YouTubeDetails = {
    title: data?.title,
    channel: data?.author_name,
    channelUrl: data?.author_url,
    cover: image(hasBigCover ? "maxresdefault" : "hqdefault"),
    // The middle one is really 640 wide. Rounding up lets phones that need 651 use it instead of the biggest
    coverSrcSet: hasBigCover
      ? `${image("hqdefault")} 480w, ${image("sddefault")} 660w, ${image("maxresdefault")} 1280w`
      : undefined,
  };
  if (data) cache.set(id, details);
  return details;
}
