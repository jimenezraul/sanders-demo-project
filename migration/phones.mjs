// Links every phone number in the pages of a dataset to the phone in Settings, drafts included:
//   npm run phones -- --dataset staging --dry-run
// Changes nothing else, and running it again changes nothing.
import { parseArgs } from "node:util";
import { mkdirSync, writeFileSync } from "node:fs";
import { createClient } from "@sanity/client";
import { PHONE, phonesToSettings } from "./lib/phones.mjs";

const { values: args } = parseArgs({ options: { dataset: { type: "string" }, "dry-run": { type: "boolean", default: false } } });
const dryRun = args["dry-run"];
const token = process.env.SANITY_WRITE_TOKEN ?? (dryRun ? process.env.SANITY_API_READ_TOKEN : undefined);
if (!args.dataset || !token) {
  console.error(!args.dataset ? "Add --dataset staging or --dataset production" : "Add SANITY_WRITE_TOKEN to migration/.env, or use --dry-run");
  process.exit(1);
}
const client = createClient({
  projectId: process.env.SANITY_STUDIO_PROJECT_ID,
  dataset: args.dataset,
  apiVersion: "2025-02-19",
  useCdn: false,
  perspective: "raw",
  token,
});

const documents = await client.fetch(`*[_type in ["homePage", "page", "practiceArea", "news", "video", "lawyer", "settings", "office"] && !(_id in path("versions.**"))]`);
const settings = documents.filter((doc) => doc._type === "settings" && !doc._id.startsWith("drafts."));
const labelOf = (lang) => {
  const own = settings.find((doc) => (doc.language ?? "en") === lang) ?? settings.find((doc) => doc._id === "settings");
  return own?.phoneLabel || own?.phone?.replace(/^(\d{3})(\d{3})(\d{4})$/, "$1-$2-$3");
};
const zips = documents.filter((doc) => doc._type === "office" && doc.zip).map((doc) => doc.zip);

const changes = [];
const texts = new Map();
const left = [];
for (const doc of documents) {
  if (["settings", "office"].includes(doc._type)) continue;
  const label = labelOf(doc.language ?? "en");
  if (!label) throw new Error("Settings have no phone");
  const set = {};
  for (const [field, value] of Object.entries(doc)) {
    if (field.startsWith("_") || !value || typeof value !== "object") continue;
    const next = phonesToSettings(value, { label, zips });
    if (JSON.stringify(next) !== JSON.stringify(value)) set[field] = next;
    JSON.stringify(value, (_, item) => {
      if (item?._type === "block") for (const [phone] of (item.children ?? []).map((child) => child.text ?? "").join("").matchAll(PHONE)) texts.set(phone, (texts.get(phone) ?? 0) + 1);
      return item;
    });
    JSON.stringify(next, (_, item) => {
      if (item?._type !== "block") return item;
      const phoneLinks = new Set((item.markDefs ?? []).filter((def) => def.linkType === "phone").map((def) => def._key));
      const rest = (item.children ?? []).map((child) => (child.marks?.some((mark) => phoneLinks.has(mark)) ? "\u0000" : (child.text ?? ""))).join("");
      for (const [phone] of rest.matchAll(PHONE)) left.push(`${doc._type} ${doc.slug?.current ?? doc._id}: ${phone}`);
      return item;
    });
  }
  if (Object.keys(set).length) changes.push({ doc, set });
}

console.log(`${args.dataset}: ${changes.length} documents to change`);
console.log("Numbers found:", Object.fromEntries(texts));
if (left.length) console.log("Kept, next to the address of an office:", left);
if (!dryRun && changes.length) {
  const output = new URL("./output/", import.meta.url);
  mkdirSync(output, { recursive: true });
  const backup = new URL(`phones-before-${args.dataset}-${Date.now()}.json`, output);
  writeFileSync(backup, JSON.stringify(changes.map(({ doc }) => doc), null, 1));
  for (let index = 0; index < changes.length; index += 50) {
    const transaction = client.transaction();
    // Stops when someone edits a document in the meantime
    for (const { doc, set } of changes.slice(index, index + 50)) transaction.patch(doc._id, { set, ifRevisionID: doc._rev });
    await transaction.commit();
  }
  console.log(`Written. The documents as they were: ${decodeURIComponent(backup.pathname)}`);
}
