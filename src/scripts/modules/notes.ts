function headingBefore(note: Element, content: HTMLElement): HTMLElement | undefined {
  return [...content.querySelectorAll<HTMLElement>("h2, h3")].findLast(
    (heading) => heading.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
}

function element<K extends keyof HTMLElementTagNameMap>(
  name: K,
  className: string,
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(name);
  node.className = className;
  node.append(...children);
  return node;
}

function copyOf(note: Element): Node[] {
  return [...note.cloneNode(true).childNodes];
}

export function initNotes(content: HTMLElement): void {
  const side = document.querySelector<HTMLElement>(".post-side-notes");
  const sideList = document.querySelector<HTMLElement>("#post-side-notes-list");
  const footer = document.querySelector<HTMLElement>(".post-footer-notes");
  const footerList = document.querySelector<HTMLElement>("#post-footer-notes-list");
  if (!side || !sideList || !footer || !footerList) return;

  const { backLabel = "", noteLabel = "" } = footer.dataset;
  let index = 0;
  for (const note of content.querySelectorAll(".section-footer-note")) {
    const heading = headingBefore(note, content);
    if (!heading) continue;
    index += 1;

    const marker = element("a", "post-note-marker-link", `[${index}]`);
    marker.id = `post-note-marker-${index}`;
    marker.href = `#post-note-${index}`;
    marker.setAttribute("aria-label", `${noteLabel} ${index}`);
    heading.append(element("sup", "post-note-marker", marker));

    sideList.append(
      element(
        "article",
        "post-side-note-item",
        element("p", "post-side-note-title", `${noteLabel} ${index}`),
        element("div", "post-side-note-content", ...copyOf(note)),
      ),
    );

    const back = element("a", "post-footer-note-backlink", backLabel);
    back.href = `#${marker.id}`;
    const item = element("li", "post-footer-note-item", element("div", "post-footer-note-content", ...copyOf(note)), back);
    item.id = `post-note-${index}`;
    footerList.append(item);
    note.remove();
  }

  side.classList.toggle("is-hidden", index === 0);
  footer.classList.toggle("is-hidden", index === 0);
}
