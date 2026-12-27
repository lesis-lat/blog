import { beforeEach, expect, test, vi } from "vitest";
import { initNotes } from "../../src/scripts/modules/notes.ts";
import { makeCodeFocusable, wrapTables } from "../../src/scripts/modules/tables.ts";
import { ensureHeadingIds, initToc } from "../../src/scripts/modules/toc.ts";
import { find } from "./helpers.ts";

beforeEach(() => {
  document.body.innerHTML = `
    <div class="post-content">
      <p class="section-footer-note">Orphan</p>
      <h2>Início</h2><p>Text</p>
      <div><p class="section-footer-note">See <a href="/x">this</a></p></div>
      <h3 id="kept">Second</h3><table><tr><td>1</td></tr></table>
      <p class="section-footer-note">Other</p>
      <h2> </h2>
    </div>
    <div class="post-toc is-hidden"><ul id="post-toc-list"></ul></div>
    <aside class="post-side-notes is-hidden"><div id="post-side-notes-list"></div></aside>
    <section class="post-footer-notes is-hidden" data-note-label="Note" data-back-label="Back"><ol id="post-footer-notes-list"></ol></section>`;
});

const content = () => find(".post-content");

test("tables get a scrolling wrapper in the same place", () => {
  wrapTables(content());
  expect(find("table").parentElement?.className).toBe("table-scroll");
  expect(find(".table-scroll").previousElementSibling?.id).toBe("kept");
});

test("chart tables keep their own layout", () => {
  content().insertAdjacentHTML("beforeend", '<table class="chart-table"></table>');
  wrapTables(content());
  expect(find(".chart-table").parentElement).toBe(content());
});

test("code blocks can be scrolled with the keyboard", () => {
  content().insertAdjacentHTML("beforeend", "<pre>code</pre>");
  makeCodeFocusable(content());
  expect(find("pre").getAttribute("tabindex")).toBe("0");
});

test("headings get unique, readable ids", () => {
  document.body.innerHTML = "<h2>Olá</h2><h2>Olá</h2><h2>Olá</h2><h2>?</h2><h2 id='x'></h2><h2 id='x'></h2>";
  const headings = [...document.querySelectorAll<HTMLElement>("h2")];
  ensureHeadingIds(headings);
  expect(headings.map((heading) => heading.id)).toEqual(["ola", "ola-1", "ola-2", "section", "x", "x-1"]);
});

test("the table of contents lists the headings and follows the scroll", () => {
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  const tops = new Map([["inicio", 200], ["kept", 900]]);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return { top: tops.get(this.id) ?? 0 } as DOMRect;
  });
  initToc(content());
  const links = [...document.querySelectorAll<HTMLAnchorElement>(".post-toc-link")];
  expect(links.map((link) => [link.getAttribute("href"), link.textContent])).toEqual([["#inicio", "Início"], ["#kept", "Second"]]);
  expect([...document.querySelectorAll(".post-toc-item")].map((item) => item.className)).toEqual([
    "post-toc-item level-h2",
    "post-toc-item level-h3",
  ]);
  expect(find(".post-toc").classList.contains("is-hidden")).toBe(false);
  const active = () => links.map((link) => [link.classList.contains("is-active"), link.getAttribute("aria-current")]);
  expect(active()).toEqual([[true, "true"], [false, null]]);

  tops.set("inicio", -500).set("kept", 145);
  window.dispatchEvent(new Event("scroll"));
  window.dispatchEvent(new Event("resize"));
  expect(frames).toHaveLength(1);
  frames[0]?.(0);
  expect(active()).toEqual([[false, null], [true, "true"]]);
  window.dispatchEvent(new Event("scroll"));
  expect(frames).toHaveLength(2);
});

test("the table of contents stays hidden without headings", () => {
  content().innerHTML = "<p>Text</p>";
  initToc(content());
  expect(find(".post-toc").classList.contains("is-hidden")).toBe(true);
});

test("headings get ids even on pages without a table of contents", () => {
  find(".post-toc").remove();
  initToc(content());
  expect(find("h2").id).toBe("inicio");
});

test("notes move to the side and to the end, linked both ways", () => {
  initNotes(content());
  const marker = find<HTMLAnchorElement>("h2 .post-note-marker .post-note-marker-link");
  expect([marker.id, marker.getAttribute("href"), marker.textContent, marker.getAttribute("aria-label")]).toEqual([
    "post-note-marker-1",
    "#post-note-1",
    "[1]",
    "Note 1",
  ]);
  expect(find("h3 .post-note-marker-link").textContent).toBe("[2]");
  expect(find(".post-side-note-item").innerHTML).toBe(
    '<p class="post-side-note-title">Note 1</p><div class="post-side-note-content">See <a href="/x">this</a></div>',
  );
  expect(find("#post-note-1 .post-footer-note-content").innerHTML).toBe('See <a href="/x">this</a>');
  const back = find("#post-note-1 .post-footer-note-backlink");
  expect([back.getAttribute("href"), back.textContent]).toEqual(["#post-note-marker-1", "Back"]);
  expect(document.querySelectorAll(".post-footer-note-item")).toHaveLength(2);
  expect([...document.querySelectorAll(".section-footer-note")].map((note) => note.textContent)).toEqual(["Orphan"]);
  expect(find(".post-side-notes").classList.contains("is-hidden")).toBe(false);
  expect(find(".post-footer-notes").classList.contains("is-hidden")).toBe(false);
});

test("the notes blocks stay hidden when an article has none", () => {
  content().innerHTML = "<h2>Title</h2>";
  initNotes(content());
  expect(find(".post-side-notes").classList.contains("is-hidden")).toBe(true);
  expect(find(".post-footer-notes").classList.contains("is-hidden")).toBe(true);
});

test("notes stay in the text when there is nowhere to move them", () => {
  find(".post-footer-notes").remove();
  initNotes(content());
  expect(document.querySelectorAll(".section-footer-note")).toHaveLength(3);
});
