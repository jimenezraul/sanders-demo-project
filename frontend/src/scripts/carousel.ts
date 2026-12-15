// Shared carousel behaviour for [data-carousel] elements (case results, lawyers, testimonials).
// Markup: a [data-carousel-track] list of <li> slides and an empty [data-carousel-dots] element.
// Every carousel plays on its own, moving one page every AUTOPLAY_MS.
// Imported from each carousel component's <script>; Astro bundles it once per page.
// Dots: one per page of cards (cards per page comes from the slide width).
// Clicking a dot scrolls to that page; the dot for the visible page is highlighted.
const AUTOPLAY_MS = 5000;
const DOT_CLASS = "size-4 cursor-pointer rounded-full border-0 p-0 transition-colors";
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

  const cardWidth = () => track.querySelector("li")?.getBoundingClientRect().width || track.clientWidth;
  const perPage = () => Math.max(1, Math.round(track.clientWidth / cardWidth()));
  const pageCount = () => Math.ceil(track.children.length / perPage());

  const currentPage = () => {
    const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 1;
    return atEnd ? pageCount() - 1 : Math.round(track.scrollLeft / (cardWidth() * perPage()));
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
    const overflows = track.scrollWidth > track.clientWidth + 1;
    dots.classList.toggle("hidden", !overflows);
    dots.classList.toggle("flex", overflows);
    if (dots.children.length !== pages) {
      dots.replaceChildren(
        ...Array.from({ length: pages }, (_, index) => {
          const dot = document.createElement("button");
          dot.type = "button";
          dot.className = DOT_CLASS;
          dot.setAttribute("aria-label", `Page ${index + 1} of ${pages}`);
          dot.addEventListener("click", () =>
            track.scrollTo({ left: index * perPage() * cardWidth() }),
          );
          return dot;
        }),
      );
    }
    highlight();
  };

  track.addEventListener("scroll", highlight, { passive: true });
  new ResizeObserver(build).observe(track);
  build();

  setUpAutoplay(carousel, track, () => {
    const pages = pageCount();
    const next = (currentPage() + 1) % pages;
    track.scrollTo({ left: next * perPage() * cardWidth() });
  });
}

// Autoplay: moves one page every 5 seconds and loops back to the start.
// Pauses while the visitor hovers, touches or has keyboard focus inside, and while
// the tab is hidden. Never runs for visitors who ask for reduced motion.
function setUpAutoplay(carousel: HTMLElement, track: HTMLElement, advance: () => void) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let timer: number | undefined;
  let hovered = false;
  let focused = false;
  let touched = false;

  const stop = () => {
    window.clearInterval(timer);
    timer = undefined;
  };
  const start = () => {
    stop();
    const overflows = track.scrollWidth > track.clientWidth + 1;
    // Keep an opened review ("Show More") in place while it is being read
    const isReading = carousel.querySelector('[aria-expanded="true"]') !== null;
    if (!overflows || isReading || hovered || focused || touched || document.hidden) return;
    timer = window.setInterval(advance, AUTOPLAY_MS);
  };

  carousel.addEventListener("mouseenter", () => { hovered = true; stop(); });
  carousel.addEventListener("mouseleave", () => { hovered = false; start(); });
  carousel.addEventListener("focusin", () => { focused = true; stop(); });
  carousel.addEventListener("focusout", () => { focused = false; start(); });
  // After a swipe, wait a full interval before moving again
  carousel.addEventListener("touchstart", () => { touched = true; stop(); }, { passive: true });
  carousel.addEventListener("touchend", () => {
    window.setTimeout(() => { touched = false; start(); }, AUTOPLAY_MS);
  });
  document.addEventListener("visibilitychange", start);
  new ResizeObserver(start).observe(track);
  start();
}

document.querySelectorAll<HTMLElement>("[data-carousel]").forEach(setUp);
