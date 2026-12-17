// The UI kit: filters, grid or list, screen sizes, and the large view.
// The address keeps what is open: #hero is a group and #hero/centered is one example

const devices = {
  desktop: { width: 1440, thumbnail: 0 },
  tablet: { width: 820, thumbnail: 760 },
  phone: { width: 390, thumbnail: 560 },
};
type Device = keyof typeof devices;
type View = "grid" | "list";

const find = <T extends HTMLElement>(selector: string, from: ParentNode = document) => from.querySelector<T>(selector)!;
const findAll = <T extends HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];

const kit = find("[data-kit]");
const search = find<HTMLInputElement>("[data-search]");
const dialog = find<HTMLDialogElement>("[data-dialog]");
const dialogFrame = find("[data-dialog-frame]");
const cards = findAll("[data-example]");

// The browser remembers the view and the screen size. Storage can be blocked, so it's optional
const recall = (key: string) => {
  try { return localStorage.getItem(`ui-kit-${key}`); } catch { return null; }
};
const remember = (key: string, value: string) => {
  try { localStorage.setItem(`ui-kit-${key}`, value); } catch { /* Not saved */ }
};

const savedDevice = recall("device");
let device: Device = savedDevice && savedDevice in devices ? (savedDevice as Device) : innerWidth < 768 ? "phone" : "desktop";
let view: View = recall("view") === "list" ? "list" : "grid";
let group = "";

// --- Frames ---

// Draws a frame at the real device width, then shrinks it to fit its box
function fit(box: HTMLElement) {
  const frame = box.querySelector("iframe");
  if (!frame || !box.clientWidth) return;
  const { width, thumbnail } = devices[device];
  const isThumbnail = view === "grid" && box !== dialogFrame;

  frame.style.width = `${width}px`;
  const height = frame.contentDocument?.documentElement?.offsetHeight || Number(frame.dataset.height) || 600;
  frame.dataset.height = String(height);
  frame.style.height = `${height}px`;

  // Thumbnails have a fixed height. Everywhere else the box is as tall as the example
  if (isThumbnail) box.style.height = "";
  let scale = Math.min(1, box.clientWidth / width);
  if (isThumbnail && thumbnail) scale = Math.min(scale, box.clientHeight / thumbnail);
  if (!isThumbnail) box.style.height = `${Math.ceil(height * scale)}px`;

  const left = (box.clientWidth - width * scale) / 2;
  const top = isThumbnail ? Math.max(0, (box.clientHeight - height * scale) / 2) : 0;
  frame.style.transform = `translate(${left}px, ${top}px) scale(${scale})`;
  // Thumbnails are pictures: no clicking or tabbing into them
  frame.inert = isThumbnail;
}

const boxSizes = new ResizeObserver((entries) => entries.forEach(({ target }) => fit(target as HTMLElement)));

function addFrame(box: HTMLElement, path: string, title: string) {
  const frame = document.createElement("iframe");
  frame.title = title;
  frame.className = "absolute top-0 left-0 origin-top-left border-0 bg-white opacity-0 transition-opacity";
  frame.addEventListener("load", () => {
    const page = frame.contentDocument?.documentElement;
    if (!page) return;
    page.style.overflow = "hidden";
    // Fonts, images and opened menus change the height after loading
    new ResizeObserver(() => fit(box)).observe(page);
    frame.classList.remove("opacity-0");
  });
  frame.src = `/ui-kit/${path}`;
  box.replaceChildren(frame);
  boxSizes.observe(box);
  fit(box);
}

// Examples load when they are about to be seen
const nearby = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      nearby.unobserve(target);
      const card = target.closest<HTMLElement>("[data-example]")!;
      addFrame(target as HTMLElement, card.dataset.example!, card.dataset.title!);
    }
  },
  { rootMargin: "400px" },
);

// --- Filters, view and screen size ---

const visibleCards = () => cards.filter((card) => !card.hidden && !card.closest<HTMLElement>("[data-group]")!.hidden);

function filter() {
  const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
  for (const card of cards) card.hidden = !words.every((word) => card.dataset.searchText!.includes(word));
  for (const section of findAll("[data-group]")) {
    // A search looks in every group
    section.hidden =
      (!words.length && Boolean(group) && section.dataset.group !== group) || !section.querySelector("[data-example]:not([hidden])");
  }
  for (const link of findAll("[data-nav]")) {
    if (!words.length && link.dataset.nav === group) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
  find("[data-empty]").hidden = visibleCards().length > 0;
}

function refresh() {
  kit.dataset.view = view;
  for (const button of findAll("[data-set-view]")) button.ariaPressed = String(button.dataset.setView === view);
  for (const button of findAll("[data-set-device]")) button.ariaPressed = String(button.dataset.setDevice === device);
  findAll("[data-frame]").forEach(fit);
  fit(dialogFrame);
}

// --- Large view ---

let current: HTMLElement | undefined;

function openExample(card: HTMLElement) {
  if (card === current && dialog.open) return;
  current = card;
  const section = card.closest<HTMLElement>("[data-group]")!;
  const path = card.dataset.example!;
  find("[data-dialog-group]").textContent = find("h2", section).textContent;
  find("#kit-dialog-title").textContent = card.dataset.title!;
  find("[data-dialog-settings]").replaceChildren(...[...find("[data-settings]", card).children].map((tag) => tag.cloneNode(true)));
  find<HTMLAnchorElement>("[data-dialog-open]").href = `/ui-kit/${path}`;

  const list = visibleCards();
  const index = list.indexOf(card);
  find<HTMLButtonElement>('[data-step="-1"]').disabled = index <= 0;
  find<HTMLButtonElement>('[data-step="1"]').disabled = index < 0 || index === list.length - 1;

  if (!dialog.open) dialog.showModal();
  document.documentElement.style.overflow = "hidden";
  find("[data-dialog-scroll]").scrollTop = 0;
  dialogFrame.style.height = "";
  addFrame(dialogFrame, path, card.dataset.title!);
}

function step(by: number) {
  const list = visibleCards();
  const next = current && list[list.indexOf(current) + by];
  // Replaces the address, so Back closes the large view instead of replaying every step
  if (next) location.replace(`#${next.dataset.example}`);
}

// --- Address ---

function route() {
  const path = decodeURIComponent(location.hash.slice(1));
  const card = cards.find((item) => item.dataset.example === path);
  if (card) {
    openExample(card);
    return;
  }
  if (dialog.open) dialog.close();
  const next = find(`[data-group="${CSS.escape(path)}"]`) ? path : "";
  if (next !== group) scrollTo({ top: 0, behavior: "instant" });
  group = next;
  filter();
}

// --- Events ---

for (const button of findAll("[data-set-view]")) {
  button.addEventListener("click", () => {
    view = button.dataset.setView as View;
    remember("view", view);
    refresh();
  });
}
for (const button of findAll("[data-set-device]")) {
  button.addEventListener("click", () => {
    device = button.dataset.setDevice as Device;
    remember("device", device);
    refresh();
  });
}
for (const button of findAll("[data-step]")) {
  button.addEventListener("click", () => step(Number(button.dataset.step)));
}
for (const link of findAll("[data-nav]")) {
  link.addEventListener("click", () => {
    search.value = "";
    filter();
  });
}
search.addEventListener("input", filter);
find("[data-dialog-close]").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") step(-1);
  if (event.key === "ArrowRight") step(1);
});
dialog.addEventListener("close", () => {
  current = undefined;
  dialogFrame.replaceChildren();
  document.documentElement.style.overflow = "";
  if (location.hash.includes("/")) history.replaceState(null, "", `#${group || "all"}`);
});
addEventListener("hashchange", route);

refresh();
filter();
route();
findAll("[data-frame]").forEach((box) => nearby.observe(box));
