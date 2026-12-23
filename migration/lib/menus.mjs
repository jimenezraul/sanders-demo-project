// Adds the links of a WordPress menu to a menu of the Settings. What an editor made stays: links are
// only added where they are missing, next to the same neighbor they had on WordPress.
import { squash } from "./audit.mjs";

/** Every item of a menu, with the ones in dropdowns */
export const flatten = (items) => (items ?? []).flatMap((item) => [item, ...(item.children ?? [])]);

/**
 * `pathOf(item)` is where an item goes ("/about"), or undefined for an item that only opens its
 * dropdown. `wasAdded(path)` is true for a link an earlier run added: if it isn't there now, an
 * editor removed it. Returns the new menu and the items it added
 */
export function mergeMenu(current, wanted, { pathOf, wasAdded = () => false }) {
  const items = structuredClone(current ?? []);
  const added = [];
  const isSame = (a, b) => (pathOf(a) && pathOf(a) === pathOf(b)) || squash(a.title) === squash(b.title);
  /** The item in a list, by where it goes first: titles can repeat */
  const find = (list, item) => list.find((other) => pathOf(item) && pathOf(other) === pathOf(item)) ?? list.find((other) => isSame(other, item));
  const insertAfter = (list, previous, item) => list.splice(previous ? list.indexOf(previous) + 1 : 0, 0, item);

  let previousTop;
  for (const { children = [], ...top } of wanted) {
    // An editor can have moved it into the dropdown of another item
    let host = find(items, top) ?? items.find((item) => find(item.children ?? [], top));
    if (!host) {
      const news = children.filter((child) => !find(flatten(items), child) && !wasAdded(pathOf(child)));
      if (pathOf(top) ? wasAdded(pathOf(top)) : !news.length) continue;
      host = { ...top };
      insertAfter(items, previousTop, host);
      added.push(host);
    }
    previousTop = host;
    let previous;
    for (const child of children) {
      const there = find(host.children ?? [], child);
      if (there) previous = there;
      if (there || find(flatten(items), child) || wasAdded(pathOf(child))) continue;
      const item = { ...child };
      host.children ??= [];
      insertAfter(host.children, previous, item);
      previous = item;
      added.push(item);
    }
  }
  return { items, added };
}
