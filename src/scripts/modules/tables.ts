export function wrapTables(content: HTMLElement): void {
  for (const table of content.querySelectorAll("table:not(.chart-table)")) {
    const wrapper = document.createElement("div");
    wrapper.className = "table-scroll";
    table.replaceWith(wrapper);
    wrapper.append(table);
  }
}

export function makeCodeFocusable(content: HTMLElement): void {
  for (const block of content.querySelectorAll("pre")) block.tabIndex = 0;
}
