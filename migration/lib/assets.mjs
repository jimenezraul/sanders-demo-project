// Uploads the images of the old site to Sanity, once each. Every upload remembers its WordPress
// URL (source.url), so running the migration again finds it instead of uploading it again.

/** "photo-300x200.webp" is a smaller copy of "photo.webp" that WordPress made */
const SIZE_SUFFIX = /-\d+x\d+(\.[a-z0-9]+)$/i;

const isFile = (url) => !/\.(webp|png|jpe?g|gif|svg|avif)$/i.test(url);

export function createImageStore({ client, dryRun, attachmentUrls, log }) {
  const known = new Set(attachmentUrls);
  /** WordPress URL to Sanity asset ID */
  const assets = new Map();
  const failed = new Map();
  /** The web address of uploaded files that aren't images, like a PDF */
  const fileUrls = new Map();
  /** The addresses the content asked for */
  const requested = new Set();

  /** The full-size image, when the page used a smaller copy */
  const original = (url) => {
    const clean = url.split(/[?#]/)[0].replace(/^http:/, "https:");
    const full = clean.replace(SIZE_SUFFIX, "$1");
    return known.has(full) ? full : clean;
  };

  async function loadUploaded() {
    if (!client) return;
    const rows = await client.fetch(
      `*[_type in ["sanity.imageAsset", "sanity.fileAsset"] && source.name == "wordpress"]{ _id, "url": source.url, "file": url }`,
    );
    for (const row of rows) {
      if (row.url) assets.set(row.url, row._id);
      if (row.url && row._id.startsWith("file-")) fileUrls.set(row.url, row.file);
    }
  }

  async function uploadOne(url) {
    if (assets.has(url) || failed.has(url)) return;
    if (dryRun) {
      assets.set(url, `image-dryrun-${assets.size}`);
      return;
    }
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const buffer = Buffer.from(await response.arrayBuffer());
        const filename = decodeURIComponent(url.split("/").pop() ?? "image");
        const asset = await client.assets.upload(isFile(url) ? "file" : "image", buffer, {
          filename,
          source: { name: "wordpress", id: url, url },
        });
        assets.set(url, asset._id);
        if (isFile(url)) fileUrls.set(url, asset.url);
        return;
      } catch (error) {
        if (attempt === 3) {
          failed.set(url, String(error?.message ?? error));
          log.warn(`Image not uploaded: ${url} (${error?.message ?? error})`);
        } else {
          await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
        }
      }
    }
  }

  /** Uploads the images that aren't in Sanity yet, a few at a time */
  async function uploadAll(urls, { concurrency = 4 } = {}) {
    await loadUploaded();
    const queue = [...new Set(urls.filter(Boolean).map(original))].filter((url) => !assets.has(url));
    log.info(`Images: ${assets.size} already in Sanity, ${queue.length} to upload`);
    let done = 0;
    const worker = async () => {
      while (queue.length) {
        const url = queue.shift();
        await uploadOne(url);
        done++;
        if (done % 25 === 0) log.info(`  ${done} images uploaded…`);
      }
    };
    await Promise.all(Array.from({ length: concurrency }, worker));
  }

  return {
    uploadAll,
    original,
    used: () => requested,
    fileUrl: (url) => {
      requested.add(original(url));
      return fileUrls.get(original(url));
    },
    /** The Sanity asset ID of an image, if it was uploaded */
    assetId: (url) => {
      if (url) requested.add(original(url));
      return url ? assets.get(original(url)) : undefined;
    },
    /** An image field value, like a lawyer's photo */
    image: (url) => {
      if (url) requested.add(original(url));
      const id = url ? assets.get(original(url)) : undefined;
      return id ? { _type: "image", asset: { _type: "reference", _ref: id } } : undefined;
    },
    failed,
  };
}
