import { expect, test } from "vitest";
import { findRedirect, parseRedirects, showLanguage } from "../../src/scripts/modules/not-found.ts";

const entries = [
  { legacy: ["/2026/01/02/a/"], target: "/blog/a/" },
  { legacy: ["/blog/b/"], target: "/blog/b/" },
];

test.each(["/2026/01/02/a", "/2026/01/02/a/", "/2026/01/02/a//", "/2026/01/02/a.html"])("%s goes to the new address", (path) => {
  expect(findRedirect(path, entries)).toBe("/blog/a/");
});

test.each(["/", "/other/", "/2026/01/02/ab/", "/blog/b/", "/blog/b.html"])("%s is not redirected", (path) => {
  expect(findRedirect(path, entries)).toBeUndefined();
});

test.each(["/2026/01/02/ação/", "/2026/01/02/a%C3%A7%C3%A3o/"])("%s matches an old address with accents", (path) => {
  const accented = [{ legacy: ["/2026/01/02/ação/"], target: "/blog/a%C3%A7%C3%A3o/" }];
  expect(findRedirect(path, accented)).toBe("/blog/a%C3%A7%C3%A3o/");
  expect(findRedirect(path, [{ legacy: ["/2026/01/02/a%C3%A7%C3%A3o/"], target: "/blog/x/" }])).toBe("/blog/x/");
});

test("a broken escape in the address is compared as it is", () => {
  expect(findRedirect("/%E0%A4%A/", entries)).toBeUndefined();
  expect(findRedirect("/%E0%A4%A/", [{ legacy: ["/%E0%A4%A/"], target: "/blog/x/" }])).toBe("/blog/x/");
});

test("parseRedirects survives missing or broken data", () => {
  expect(parseRedirects(JSON.stringify(entries))).toEqual(entries);
  expect(parseRedirects(null)).toEqual([]);
  expect(parseRedirects("{")).toEqual([]);
});

test("parseRedirects drops anything that is not a redirect to this site", () => {
  const good = { legacy: ["/old/"], target: "/new/" };
  const bad = [null, "text", 1, {}, { legacy: "/old/", target: "/new/" }, { legacy: [1], target: "/new/" }, { legacy: ["/old/"], target: 1 }, { legacy: ["/old/"], target: "https://example.com/" }];
  expect(parseRedirects(JSON.stringify([...bad, good]))).toEqual([good]);
  expect(parseRedirects(JSON.stringify({ legacy: ["/old/"], target: "/new/" }))).toEqual([]);
});

test.each([
  ["/en/x", "pt-BR", "en"],
  ["/es", "en-US", "es"],
  ["/x", "es-AR", "es"],
  ["/england", "EN-us", "en"],
  ["/x", "fr", "pt-BR"],
])("%s with a %s browser is shown in %s", (path, browser, expected) => {
  document.documentElement.lang = "pt-BR";
  document.body.innerHTML = `
    <div data-not-found-lang="en" lang="en" hidden></div>
    <div data-not-found-lang="pt" lang="pt-BR"></div>
    <div data-not-found-lang="es" lang="es" hidden></div>`;
  showLanguage(path, browser);
  expect(document.documentElement.lang).toBe(expected);
  const shown = [...document.querySelectorAll<HTMLElement>("div")].filter((item) => !item.hidden);
  expect(shown.map((item) => item.lang)).toEqual([expected]);
});
