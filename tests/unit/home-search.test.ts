import { beforeEach, expect, test, vi } from "vitest";
import { type IndexedPost, initHomeSearch } from "../../src/scripts/modules/home-search.ts";
import { find } from "./helpers.ts";

const post = (title: string, category: string): IndexedPost => ({
  category,
  date: "May 4, 2026",
  excerpt: `About ${title}`,
  label: category.toUpperCase(),
  title,
  url: `/blog/${title}/`,
});
const posts = [post("Ofuscação", "guides"), post("Phishing", "research"), post("Dependabot", "guides")];
let request: ReturnType<typeof vi.fn>;

beforeEach(() => {
  window.history.replaceState(null, "", "/en/");
  request = vi.fn(async () => ({ json: async () => posts, ok: true }));
  vi.stubGlobal("fetch", request);
  document.body.innerHTML = `
    <div data-home-search data-index="/search/en.json"></div>
    <input id="home-post-search">
    <button class="home-category-tag is-active" data-category="" aria-pressed="true"></button>
    <button class="home-category-tag" data-category="guides" aria-pressed="false"></button>
    <ul class="post-list"><li class="post-card"><a href="/blog/first/">
      <span class="post-date">Date</span><h2 class="post-title">First</h2>
      <span class="post-category post-category-community">Community</span><p class="post-excerpt">Text</p>
    </a></li></ul>
    <nav data-home-pagination></nav>
    <p id="home-search-status" data-none="None" data-one="One" data-many="%{count} found" data-error="Failed"></p>`;
});

const titles = () => [...document.querySelectorAll(".post-title")].map((item) => item.textContent);
const tag = (category: string) => find<HTMLButtonElement>(`[data-category="${category}"]`);
const input = () => find<HTMLInputElement>("#home-post-search");
const status = () => find("#home-search-status").textContent;
const search = (value: string) => {
  input().value = value;
  input().dispatchEvent(new Event("input"));
};

test("leaves the page as it was built until the reader searches", () => {
  initHomeSearch();
  expect(titles()).toEqual(["First"]);
  expect(request).not.toHaveBeenCalled();
  expect(find("[data-home-pagination]").hidden).toBe(false);
  expect(status()).toBe("");
  expect(find(".post-list").classList.contains("is-updated")).toBe(false);
});

test("searches the whole index without accents and fills the cards", async () => {
  initHomeSearch();
  search(" OFUSCACAO ");
  await vi.waitFor(() => expect(titles()).toEqual(["Ofuscação"]));
  expect(request).toHaveBeenCalledWith("/search/en.json");
  const card = find(".post-card");
  expect(card.querySelector("a")?.getAttribute("href")).toBe("/blog/Ofuscação/");
  expect(card.querySelector(".post-date")?.textContent).toBe("May 4, 2026");
  expect(card.querySelector(".post-excerpt")?.textContent).toBe("About Ofuscação");
  expect(card.querySelector(".post-category")?.textContent).toBe("GUIDES");
  expect(card.querySelector(".post-category")?.className).toBe("post-category post-category-guides");
  expect(find("[data-home-pagination]").hidden).toBe(true);
  expect(window.location.search).toBe("?q=OFUSCACAO");
});

test("combines category and search, loading the index once", async () => {
  initHomeSearch();
  tag("guides").click();
  await vi.waitFor(() => expect(titles()).toEqual(["Ofuscação", "Dependabot"]));
  expect(status()).toBe("2 found");
  expect(tag("guides").getAttribute("aria-pressed")).toBe("true");
  expect(tag("guides").classList.contains("is-active")).toBe(true);
  expect(tag("").getAttribute("aria-pressed")).toBe("false");
  expect(tag("").classList.contains("is-active")).toBe(false);
  search("phishing");
  await vi.waitFor(() => expect(titles()).toEqual([]));
  expect(status()).toBe("None");
  expect(window.location.search).toBe("?q=phishing&category=guides");
  tag("").click();
  await vi.waitFor(() => expect(titles()).toEqual(["Phishing"]));
  expect(request).toHaveBeenCalledOnce();
});

test("restores the original page when the search is cleared", async () => {
  initHomeSearch();
  search("phishing");
  await vi.waitFor(() => expect(titles()).toEqual(["Phishing"]));
  expect(status()).toBe("One");
  search("  ");
  expect(titles()).toEqual(["First"]);
  expect(status()).toBe("");
  expect(find("[data-home-pagination]").hidden).toBe(false);
  expect(window.location.href).toBe("https://blog.lesis.lat/en/");
});

test("ignores an index that arrives after the search was cleared", async () => {
  initHomeSearch();
  search("phishing");
  search("");
  await new Promise((resolve) => setTimeout(resolve));
  expect(titles()).toEqual(["First"]);
});

test("starts from the search and category in the address", async () => {
  window.history.replaceState(null, "", "/en/?q=depend&category=guides");
  initHomeSearch();
  expect(input().value).toBe("depend");
  expect(tag("guides").getAttribute("aria-pressed")).toBe("true");
  await vi.waitFor(() => expect(titles()).toEqual(["Dependabot"]));
});

test("ignores an unknown category in the address", () => {
  window.history.replaceState(null, "", "/en/?category=nope");
  initHomeSearch();
  expect(titles()).toEqual(["First"]);
  expect(tag("").getAttribute("aria-pressed")).toBe("true");
});

test.each([
  ["the network fails", () => Promise.reject(new Error("offline"))],
  ["the index is missing", async () => ({ json: async () => posts, ok: false, status: 404 })],
])("keeps the page and tries again when %s", async (_, response) => {
  request.mockImplementationOnce(response);
  initHomeSearch();
  search("phishing");
  expect(find(".post-list").getAttribute("aria-busy")).toBe("true");
  await new Promise((resolve) => setTimeout(resolve));
  expect(titles()).toEqual(["First"]);
  expect(status()).toBe("Failed");
  expect(find(".post-list").hasAttribute("aria-busy")).toBe(false);
  search("phishin");
  await vi.waitFor(() => expect(titles()).toEqual(["Phishing"]));
});

test("animates the list only when the results change", async () => {
  initHomeSearch();
  search("phish");
  await vi.waitFor(() => expect(titles()).toEqual(["Phishing"]));
  expect(find(".post-list").classList.contains("is-updated")).toBe(true);
  expect(find(".post-list").hasAttribute("aria-busy")).toBe(false);
  const card = find(".post-card");
  search("phishi");
  await new Promise((resolve) => setTimeout(resolve));
  expect(find(".post-card")).toBe(card);
});

test("does nothing on pages without a post list", () => {
  document.body.innerHTML = "";
  expect(initHomeSearch).not.toThrow();
});
