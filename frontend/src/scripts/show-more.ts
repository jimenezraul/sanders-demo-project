// Show More / Show Less for card text longer than 5 lines (testimonials, case results).
// Markup: a [data-show-more] element with the text in [data-show-more-text], which has the class
// line-clamp-5, and a hidden [data-show-more-toggle] button.
import { pageText } from "../utils/ui";
// First, since a carousel copies its cards: the copies get their button too
import "./carousel";

function setUp(element: HTMLElement) {
  const text = element.querySelector<HTMLElement>("[data-show-more-text]");
  const toggle = element.querySelector<HTMLButtonElement>("[data-show-more-toggle]");
  if (!text || !toggle || element.dataset.ready) return;
  element.dataset.ready = "";

  const isOpen = () => toggle.getAttribute("aria-expanded") === "true";

  // Only offer the button when text is cut off, which changes with the screen size
  const update = () => {
    if (!isOpen()) toggle.hidden = text.scrollHeight <= text.clientHeight + 1;
  };

  toggle.addEventListener("click", () => {
    const open = !isOpen();
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? pageText().showLess : pageText().showMore;
    text.classList.toggle("line-clamp-5", !open);
    update();
  });

  new ResizeObserver(update).observe(text);
  document.fonts.ready.then(update);
}

/** Sets up every card in `root`, for cards added after the page loads */
export function setUpShowMore(root: ParentNode) {
  root.querySelectorAll<HTMLElement>("[data-show-more]").forEach(setUp);
}

setUpShowMore(document);
