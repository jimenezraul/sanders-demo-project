export interface YouTubeDetails {
  title?: string;
  channel?: string;
  channelUrl?: string;
  /** Cover image, the biggest one YouTube has */
  cover: { src: string; width: number; height: number };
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
    cover: hasBigCover
      ? { src: image("maxresdefault"), width: 1280, height: 720 }
      : { src: image("hqdefault"), width: 480, height: 360 },
  };
  if (data) cache.set(id, details);
  return details;
}

/** The ID of a YouTube link: youtu.be/<id>, youtube.com/watch?v=<id>, /embed/<id>, /shorts/<id> */
export function youtubeIdFrom(url: string | null | undefined): string | undefined {
  return url?.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/)?.[1];
}
