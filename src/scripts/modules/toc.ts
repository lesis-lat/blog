import { slugify } from "./text.ts";

const ACTIVE_OFFSET = 145;

export function ensureHeadingIds(headings: readonly HTMLElement[]): void {
  const used = new Set<string>();
  for (const heading of headings) {
    const base = heading.id || slugify(heading.textContent ?? "") || "section";
    let id = base;
    for (let index = 1; used.has(id); index += 1) id = `${base}-${index}`;
    used.add(id);
    heading.id = id;
  }
}

export function initToc(content: HTMLElement): void {
  const headings = [...content.querySelectorAll<HTMLElement>("h2, h3")].filter((heading) => heading.textContent?.trim());
  ensureHeadingIds(headings);
  const toc = document.querySelector<HTMLElement>(".post-toc");
  const list = document.querySelector<HTMLElement>("#post-toc-list");
  if (!toc || !list || headings.length === 0) return;

  const links = headings.map((heading) => {
    const link = document.createElement("a");
    link.className = "post-toc-link";
    link.href = `#${heading.id}`;
    link.textContent = heading.textContent?.trim() ?? "";
    const item = document.createElement("li");
    item.className = `post-toc-item level-${heading.localName}`;
    item.append(link);
    list.append(item);
    return link;
  });

  const update = (): void => {
    const passed = headings.filter((heading) => heading.getBoundingClientRect().top <= ACTIVE_OFFSET).length;
    const active = links[Math.max(0, passed - 1)];
    for (const link of links) {
      link.classList.toggle("is-active", link === active);
      if (link === active) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
  };

  let pending = false;
  const schedule = (): void => {
    if (pending) return;
    pending = true;
    window.requestAnimationFrame(() => {
      pending = false;
      update();
    });
  };

  toc.classList.remove("is-hidden");
  update();
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
}
