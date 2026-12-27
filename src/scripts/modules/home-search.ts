import { normalizeText } from "./text.ts";

export interface IndexedPost {
  category: string;
  date: string;
  excerpt: string;
  label: string;
  title: string;
  url: string;
}

function setText(card: HTMLElement, selector: string, text: string): void {
  const element = card.querySelector(selector);
  if (element) element.textContent = text;
}

function fillCard(template: HTMLElement, post: IndexedPost): HTMLElement {
  const card = template.cloneNode(true) as HTMLElement;
  card.querySelector("a")?.setAttribute("href", post.url);
  setText(card, ".post-date", post.date);
  setText(card, ".post-title", post.title);
  setText(card, ".post-excerpt", post.excerpt);
  setText(card, ".post-category", post.label);
  const label = card.querySelector(".post-category");
  if (label) label.className = `post-category post-category-${post.category}`;
  return card;
}

async function fetchIndex(url: string): Promise<IndexedPost[]> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(String(response.status));
  return (await response.json()) as IndexedPost[];
}

export function initHomeSearch(): void {
  const container = document.querySelector<HTMLElement>("[data-home-search]");
  const input = document.querySelector<HTMLInputElement>("#home-post-search");
  const list = document.querySelector<HTMLElement>(".post-list");
  const status = document.querySelector<HTMLElement>("#home-search-status");
  const template = list?.querySelector<HTMLElement>(".post-card");
  if (!container?.dataset.index || !input || !list || !status || !template) return;

  const indexUrl = container.dataset.index;
  const pagination = document.querySelector<HTMLElement>("[data-home-pagination]");
  const tags = [...document.querySelectorAll<HTMLButtonElement>(".home-category-tag")];
  const pageCards = [...list.children];
  let index: Promise<IndexedPost[]> | undefined;
  let category = "";

  const describe = (count: number): string => {
    const { many = "", none = "", one = "" } = status.dataset;
    if (count === 0) return none;
    return count === 1 ? one : many.replace("%{count}", String(count));
  };

  const addresses = (cards: Iterable<Element>): string =>
    Array.from(cards, (card) => card.querySelector("a")?.getAttribute("href")).join();

  const show = (cards: Element[], searching: boolean): void => {
    list.removeAttribute("aria-busy");
    status.textContent = searching ? describe(cards.length) : "";
    if (addresses(cards) !== addresses(list.children)) {
      list.classList.add("is-updated");
      list.replaceChildren(...cards);
    }
    if (pagination) pagination.hidden = searching;
  };

  const update = async (): Promise<void> => {
    if (!normalizeText(input.value) && !category) {
      show(pageCards, false);
      return;
    }
    try {
      index ??= fetchIndex(indexUrl);
      list.setAttribute("aria-busy", "true");
      const posts = await index;
      const query = normalizeText(input.value);
      if (!query && !category) return;
      const matches = posts.filter(
        (post) =>
          (!category || post.category === category) &&
          normalizeText(`${post.title} ${post.excerpt} ${post.label} ${post.date}`).includes(query),
      );
      show(
        matches.map((post) => fillCard(template, post)),
        true,
      );
    } catch {
      index = undefined;
      list.removeAttribute("aria-busy");
      status.textContent = status.dataset.error ?? "";
    }
  };

  const saveAddress = (): void => {
    const url = new URL(window.location.href);
    for (const [name, value] of [["q", input.value.trim()], ["category", category]] as const) {
      url.searchParams.delete(name);
      if (value) url.searchParams.append(name, value);
    }
    window.history.replaceState(window.history.state, "", url);
  };

  const select = (tag: HTMLButtonElement): void => {
    category = tag.dataset.category ?? "";
    for (const other of tags) {
      other.classList.toggle("is-active", other === tag);
      other.setAttribute("aria-pressed", String(other === tag));
    }
  };

  input.addEventListener("input", () => {
    saveAddress();
    void update();
  });
  for (const tag of tags) {
    tag.addEventListener("click", () => {
      select(tag);
      saveAddress();
      void update();
    });
  }

  const params = new URLSearchParams(window.location.search);
  input.value = params.get("q") ?? "";
  const saved = tags.find((tag) => tag.dataset.category === (params.get("category") ?? ""));
  if (saved) select(saved);
  void update();
}
