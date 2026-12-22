// Load More buttons of card lists (testimonial grids, the Video Library). The page shows the first
// cards; the button holds the ids of the rest, in order, and asks a route for the next ones:
//
//   <ul id="list-id">…first cards…</ul>
//   <button data-load-more data-list="list-id" data-endpoint="/api/videos"
//     data-ids="a,b,c" data-page-size="8" data-param-lang="es">
//
// The route answers with the cards as <li> elements (an Astro page with `partial = true`). It gets
// `ids`, `start` (the index of the first new card in the list) and every data-param-* value.
// The list then fires "load-more:added" with the new cards, for scripts that set them up.
// Since the ids are fixed when the page is made, the order can't change between clicks.

export type LoadMoreAddedEvent = CustomEvent<{ cards: HTMLElement[] }>;

function setUp(button: HTMLButtonElement) {
  const list = document.getElementById(button.dataset.list ?? "");
  const endpoint = button.dataset.endpoint;
  if (!list || !endpoint || button.dataset.ready) return;
  button.dataset.ready = "";

  const pageSize = Number(button.dataset.pageSize) || 8;
  let ids = (button.dataset.ids ?? "").split(",").filter(Boolean);
  let start = list.querySelectorAll(":scope > li").length;

  // The next cards, as <li> elements rendered by the endpoint
  async function fetchCards(batch: string[]): Promise<HTMLElement[]> {
    const params = new URLSearchParams({ ids: batch.join(","), start: String(start) });
    for (const [key, value] of Object.entries(button.dataset)) {
      // data-param-lang becomes dataset.paramLang
      if (key.startsWith("param") && key.length > 5 && value !== undefined) {
        params.set(key.charAt(5).toLowerCase() + key.slice(6), value);
      }
    }
    const response = await fetch(`${endpoint}?${params}`);
    if (!response.ok) throw new Error(`Load More failed: ${response.status}`);
    const template = document.createElement("template");
    template.innerHTML = await response.text();
    // The cards are the <li> at the top of the response. Not querySelectorAll(":scope > li"): on the
    // content of a <template>, which is not an element, :scope matches nothing in Chrome
    return [...template.content.children].filter((child): child is HTMLLIElement => child instanceof HTMLLIElement);
  }

  button.addEventListener("click", async () => {
    if (!ids.length || button.disabled) return;

    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    try {
      // A batch can come back empty when its cards were unpublished after the page was made:
      // then the next batch is asked for, so a click never adds nothing while more are left
      let cards: HTMLElement[] = [];
      while (!cards.length && ids.length) {
        const batch = ids.slice(0, pageSize);
        cards = await fetchCards(batch);
        ids = ids.slice(batch.length);
      }
      list.append(...cards);
      list.dispatchEvent(new CustomEvent("load-more:added", { detail: { cards } }) as LoadMoreAddedEvent);

      // Keyboard and screen reader users carry on from the first new card
      const first = cards[0];
      if (first) {
        first.setAttribute("tabindex", "-1");
        first.focus({ preventScroll: true });
      }

      start += cards.length;
      if (!ids.length) button.parentElement?.remove();
    } catch (error) {
      // Leave the button to try again
      console.error(error);
    } finally {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  });
}

document.querySelectorAll<HTMLButtonElement>("[data-load-more]").forEach(setUp);
