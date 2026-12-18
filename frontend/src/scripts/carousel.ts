// Shared carousel behaviour for [data-carousel] elements (case results, lawyers, testimonials).
// Markup: a [data-carousel-track] list of <li> slides and an empty [data-carousel-dots] element.
// Every carousel plays on its own, moving one page every AUTOPLAY_MS.
// Imported from each carousel component's <script>; Astro bundles it once per page.
// Dots: one per page of cards (cards per page comes from the slide width).
// Clicking a dot scrolls to that page; the dot for the visible page is highlighted.
// Looping: copies of the first cards sit after the last one. Moving on from the last page
// slides forward onto the copies, then jumps to the real first page, which looks identical.
import { pageText } from "../utils/ui";
const AUTOPLAY_MS = 5000;
const MAX_PER_PAGE = 4;
// A 16px dot inside a 24px button, so it's easy to tap
const DOT_CLASS = "size-6 shrink-0 cursor-pointer rounded-full border-0 bg-clip-content p-1 transition-colors";
const ACTIVE = ["bg-royal", "in-data-dark:bg-white"];
const INACTIVE = [
  "bg-royal/25",
  "hover:bg-royal/50",
  "in-data-dark:bg-white/30",
  "in-data-dark:hover:bg-white/60",
];

function setUp(carousel: HTMLElement) {
  const track = carousel.querySelector<HTMLElement>("[data-carousel-track]");
  const dots = carousel.querySelector<HTMLElement>("[data-carousel-dots]");
  if (!track || !dots) return;

  const cards = Array.from(track.children) as HTMLElement[];
  const copies = cards.slice(0, MAX_PER_PAGE).map((card) => {
    const copy = card.cloneNode(true) as HTMLElement;
    copy.inert = true;
    copy.ariaHidden = "true";
    copy.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
    return copy;
  });
  track.append(...copies);

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const cardWidth = () => cards[0]?.getBoundingClientRect().width || track.clientWidth;
  const perPage = () => Math.max(1, Math.round(track.clientWidth / cardWidth()));
  const pageCount = () => Math.ceil(cards.length / perPage());
  const overflows = () => cards.length > perPage();
  /** Scroll position of the last page, which is always filled with real cards */
  const lastLeft = () => Math.max(0, cards.length - perPage()) * cardWidth();

  const scrollTo = (left: number) =>
    track.scrollTo({ left, behavior: reducedMotion.matches ? "instant" : "smooth" });
  const goTo = (page: number) => scrollTo(Math.min(page * perPage() * cardWidth(), lastLeft()));

  const currentPage = () => {
    // Over halfway onto the copies counts as the first page again
    if (track.scrollLeft > (cards.length - 0.5) * cardWidth()) return 0;
    if (track.scrollLeft >= lastLeft() - 1) return pageCount() - 1;
    return Math.round(track.scrollLeft / (cardWidth() * perPage()));
  };

  const highlight = () => {
    const current = currentPage();
    dots.querySelectorAll("button").forEach((dot, index) => {
      const active = index === current;
      dot.setAttribute("aria-current", String(active));
      ACTIVE.forEach((name) => dot.classList.toggle(name, active));
      INACTIVE.forEach((name) => dot.classList.toggle(name, !active));
    });
  };

  // Rebuilds the dots, since the number of pages changes with the screen size
  const build = () => {
    const pages = pageCount();
    const loops = overflows();
    dots.classList.toggle("hidden", !loops);
    dots.classList.toggle("flex", loops);
    // One page of copies is enough. Scrolling can rest on the pages of real cards or on the
    // first copy, never on a mix of the two
    copies.forEach((copy, index) => {
      copy.hidden = !loops || index >= perPage();
      copy.style.scrollSnapAlign = index === 0 ? "" : "none";
    });
    cards.forEach((card, index) => {
      card.style.scrollSnapAlign = index <= cards.length - perPage() ? "" : "none";
    });
    if (dots.children.length !== pages) {
      dots.replaceChildren(
        ...Array.from({ length: pages }, (_, index) => {
          const dot = document.createElement("button");
          dot.type = "button";
          dot.className = DOT_CLASS;
          dot.setAttribute("aria-label", pageText().slideOf(index + 1, pages));
          dot.addEventListener("click", () => goTo(index));
          return dot;
        }),
      );
    }
    highlight();
  };

  // Once scrolling rests on the copies, swap to the real first page. Waits for a pause in
  // scroll events, since older Safari versions have no "scrollend" event
  let settle: number | undefined;
  let touching = false;
  const onSettled = () => {
    window.clearTimeout(settle);
    settle = window.setTimeout(() => {
      if (!touching && overflows() && track.scrollLeft >= cards.length * cardWidth() - 2) {
        track.scrollTo({ left: 0, behavior: "instant" });
      }
    }, 120);
  };
  track.addEventListener("scroll", () => { highlight(); onSettled(); }, { passive: true });
  track.addEventListener("touchstart", () => { touching = true; }, { passive: true });
  ["touchend", "touchcancel"].forEach((type) =>
    track.addEventListener(type, () => { touching = false; onSettled(); }),
  );

  new ResizeObserver(build).observe(track);
  build();

  if (!reducedMotion.matches) {
    setUpAutoplay(carousel, track, overflows, () => {
      if (currentPage() === pageCount() - 1) scrollTo(cards.length * cardWidth());
      else goTo(currentPage() + 1);
    });
  }
}

// Autoplay: moves one page every 5 seconds and loops.
// Pauses while the visitor hovers with a mouse, touches or has keyboard focus inside, and
// while the tab is hidden. Never runs for visitors who ask for reduced motion.
function setUpAutoplay(
  carousel: HTMLElement,
  track: HTMLElement,
  overflows: () => boolean,
  advance: () => void,
) {
  let timer: number | undefined;
  let hovered = false;
  let focused = false;
  let touched = false;

  const stop = () => {
    window.clearInterval(timer);
    timer = undefined;
  };
  // Always waits a full interval before moving again
  const start = () => {
    stop();
    // Keep an opened review ("Show More") in place while it is being read
    const isReading = carousel.querySelector('[aria-expanded="true"]') !== null;
    if (!overflows() || isReading || hovered || focused || touched || document.hidden) return;
    timer = window.setInterval(advance, AUTOPLAY_MS);
  };

  // Phones also report a tap as hover and focus, and never report the end of it. Only a
  // real mouse and keyboard focus count, so a tap doesn't stop autoplay for good
  carousel.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") { hovered = true; stop(); }
  });
  carousel.addEventListener("pointerleave", () => { hovered = false; start(); });
  carousel.addEventListener("focusin", (event) => {
    focused = (event.target as HTMLElement).matches(":focus-visible");
    start();
  });
  carousel.addEventListener("focusout", () => { focused = false; start(); });
  carousel.addEventListener("click", start);
  carousel.addEventListener("touchstart", () => { touched = true; stop(); }, { passive: true });
  ["touchend", "touchcancel"].forEach((type) =>
    carousel.addEventListener(type, () => { touched = false; start(); }),
  );
  document.addEventListener("visibilitychange", start);
  new ResizeObserver(start).observe(track);
  start();
}

document.querySelectorAll<HTMLElement>("[data-carousel]").forEach(setUp);
