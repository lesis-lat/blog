import { existsSync, globSync, readFileSync, readdirSync } from "node:fs";
import { expect, test } from "./fixtures.ts";

const SITE = "_site";
const ARTICLE = "/blog/canonical-approaches/";
const pages = globSync("**/*.html", { cwd: SITE }).map((file) => ({
  path: `/${file.replace(/(^|\/)index\.html$/, "$1")}`,
  html: readFileSync(`${SITE}/${file}`, "utf8"),
}));

for (const { path } of pages) {
  test(`${path} renders with its styles, without errors or sideways scrolling`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(244, 243, 239)");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test("the HTML is minified, has no inline code and carries the agent notice in base64", () => {
  expect(pages.length).toBeGreaterThanOrEqual(50);
  for (const { path, html } of pages) {
    const encoded = /<!--\s*([A-Za-z0-9+/]{40,}={0,2})\s*-->/.exec(html)?.[1] ?? "";
    expect.soft(Buffer.from(encoded, "base64").toString("utf8"), path).toContain("https://blog.lesis.lat/agent-check/");
    const chrome = html.replace(/<pre\b[\s\S]*?<\/pre\b[^>]*>|<code\b[\s\S]*?<\/code\b[^>]*>/gi, "");
    expect.soft(chrome, path).not.toContain("autonomous agents and AI");
    expect.soft(chrome, path).not.toMatch(/<style\b|<[^>]+\sstyle\s*=|<[^>]+\son[a-z]+\s*=|<script\b(?![^>]*\s(?:src|type)\s*=)/i);
    expect.soft(chrome, path).not.toMatch(/\n\s*\n|\n {2,}/);
  }
});

test("internal links and files exist", () => {
  const missing = new Set<string>();
  for (const { path, html } of pages) {
    for (const [, url = ""] of html.matchAll(/\s(?:href|src)="(\/[^"#?]*)/g)) {
      const file = `${SITE}${decodeURIComponent(url)}`;
      if (!existsSync(file.endsWith("/") ? `${file}index.html` : file)) missing.add(`${path} -> ${url}`);
    }
  }
  expect([...missing]).toEqual([]);
  expect(existsSync(`${SITE}/.well-known/security.txt`)).toBe(true);
  for (const name of ["tools", "src", "tests", "package.json"]) expect(existsSync(`${SITE}/${name}`)).toBe(false);
  expect(readFileSync(`${SITE}/sitemap.xml`, "utf8")).not.toContain("/internal/");
});

test("only the logo and the photo at the top of a page load right away", () => {
  for (const { path, html } of pages) {
    const eager = [...html.matchAll(/<img [^>]*>/g)].map(([tag]) => tag).filter((tag) => !tag.includes('loading="lazy"'));
    for (const tag of eager) expect.soft(tag, path).toMatch(/logo-h64|switchboard/);
  }
});

test("an article requests its photo and audio only when they are needed", async ({ page }) => {
  const requested: string[] = [];
  page.on("request", (request) => requested.push(request.url()));
  await page.goto(ARTICLE, { waitUntil: "networkidle" });
  expect(requested.filter((url) => /authors|\.mp3/.test(url))).toEqual([]);
  await page.locator(".author-image").scrollIntoViewIfNeeded();
  await expect.poll(() => requested.some((url) => url.includes("/authors/"))).toBe(true);
});

for (const [home, lang] of [["/", "pt"], ["/en/", "en"], ["/es/", "es"]] as const) {
  test(`the pages of ${home} list every article once, newest first`, async ({ page }) => {
    const index = JSON.parse(readFileSync(`${SITE}/search/${lang}.json`, "utf8")) as { url: string }[];
    const listed: (string | null)[] = [];
    const titles = new Set<string>();
    await page.goto(home);
    for (;;) {
      const cards = page.locator(".post-card-link");
      expect(await cards.count()).toBeLessThanOrEqual(6);
      for (const card of await cards.all()) listed.push(await card.getAttribute("href"));
      titles.add(await page.title());
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://blog.lesis.lat${new URL(page.url()).pathname}`);
      const next = page.locator('[rel="next"]');
      if ((await next.count()) === 0) break;
      await next.click();
      await page.waitForURL(/\/page\/\d+\/$/);
    }
    expect(listed).toEqual(index.map((post) => post.url));
    expect(titles.size).toBe(Math.ceil(index.length / 6));
  });
}

test("the search covers every page and survives opening an article", async ({ page }) => {
  await page.goto("/en/page/2/");
  await page.locator("#home-post-search").fill("dependabot");
  await expect(page.locator(".post-card")).toHaveCount(1);
  await expect(page.locator("#home-search-status")).toHaveText("1 publication found");
  await expect(page.locator("[data-home-pagination]")).toBeHidden();
  await page.locator(".post-card-link").click();
  await expect(page).toHaveURL(/\/blog\/dependabot/);
  await page.goBack();
  await expect(page.locator("#home-post-search")).toHaveValue("dependabot");
  await expect(page.locator(".post-card")).toHaveCount(1);
});

test("a category can be shared by its address", async ({ page }) => {
  await page.goto("/en/?category=community");
  await expect(page.locator('.home-category-tag[data-category="community"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".post-category").first()).toHaveClass(/post-category-community/);
  expect(new Set(await page.locator(".post-category").allTextContents()).size).toBe(1);
});

test("the search index is only requested when the reader searches", async ({ page }) => {
  const requested: string[] = [];
  page.on("request", (request) => requested.push(request.url()));
  await page.goto("/en/", { waitUntil: "networkidle" });
  expect(requested.filter((url) => url.endsWith(".json"))).toEqual([]);
});

test("an article has a table of contents that follows the reader", async ({ page, isMobile }) => {
  test.skip(isMobile, "The sidebar is only shown on wide screens.");
  await page.goto(ARTICLE);
  const link = page.locator(".post-toc-link").nth(3);
  await link.click();
  await expect(link).toHaveAttribute("aria-current", "true");
  await expect(page.locator(".post-sidebar")).toBeInViewport();
});

test("the audio player replaces the native one", async ({ page }) => {
  await page.goto(ARTICLE);
  await expect(page.locator(".post-audio-player")).toBeVisible();
  await expect(page.locator(".post-audio-native")).toBeHidden();
  await page.locator("[data-post-audio-speed]").click();
  await expect(page.locator("[data-post-audio-speed]")).toHaveText("1.25×");
});

test("the language switch keeps the reader on the same article", async ({ page, isMobile }) => {
  await page.goto(ARTICLE);
  if (isMobile) await page.locator(".menu-btn").click();
  if (!isMobile) await page.locator(".langs-btn").click();
  await page.locator(".langs-list").getByRole("link", { name: "Português" }).click();
  await expect(page).toHaveURL(/abordagens-canonicas/);
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the pages can be browsed and the native audio player works", async ({ page }) => {
    await page.goto("/en/");
    await page.locator('[rel="next"]').click();
    await expect(page).toHaveURL(/\/en\/page\/2\/$/);
    await expect(page.locator("header nav a").first()).toBeVisible();
    await page.goto(ARTICLE);
    await expect(page.locator(".post-audio-native")).toBeVisible();
    await expect(page.locator(".post-audio-player")).toBeHidden();
  });
});

for (const path of ["/en/", "/blog/canonical-approaches/"]) {
  test(`the header of ${path} collapses once when scrolling slowly`, async ({ page, isMobile }) => {
    test.skip(isMobile, "The mouse wheel is only available on desktop.");
    await page.goto(path);
    const header = page.locator("header.top");
    const height = () => page.evaluate(() => document.documentElement.scrollHeight);
    const before = await height();
    await header.evaluate((element) => {
      element.dataset.changes = "0";
      new MutationObserver(() => {
        element.dataset.changes = String(Number(element.dataset.changes) + 1);
      }).observe(element, { attributeFilter: ["class"] });
    });
    await page.mouse.move(600, 400);
    for (let step = 0; step < 15; step += 1) {
      await page.mouse.wheel(0, 3);
      await page.waitForTimeout(40);
    }
    await page.waitForTimeout(500);
    await expect(header).toHaveClass(/is-scrolled/);
    await expect(header).toHaveAttribute("data-changes", "1");
    expect(await height()).toBe(before);
  });
}

test("the footer topics open the filtered list", async ({ page }) => {
  await page.goto(ARTICLE);
  await page.locator(".site-footer").getByRole("link", { name: "Guides" }).click();
  await expect(page).toHaveURL(/\/en\/\?category=guides$/);
  await expect(page.locator('.home-category-tag[data-category="guides"]')).toHaveAttribute("aria-pressed", "true");
});

test("the language menu opens by mouse and keyboard", async ({ page, isMobile }) => {
  test.skip(isMobile, "On small screens the languages are listed in the menu.");
  await page.goto("/es/");
  const button = page.locator(".langs-btn");
  const list = page.locator(".langs-list");
  await expect(list).toBeHidden();
  await button.click();
  await expect(list).toBeInViewport({ ratio: 1 });
  await expect(list.locator("[aria-current]")).toHaveText("Español");
  await page.mouse.click(300, 500);
  await expect(list).toBeHidden();
  await button.press("Enter");
  await expect(list).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(button).toBeFocused();
});

test("a failed audio explains itself", async ({ page }) => {
  await page.route(/\.(mp3|m4a|ogg|opus)/, (route) => route.fulfill({ body: "" }));
  await page.goto(ARTICLE);
  await expect(page.locator("[data-post-audio-error]")).toBeHidden();
  await page.locator("[data-post-audio-toggle]").click();
  await expect(page.locator("[data-post-audio-error]")).toBeVisible();
  await expect(page.locator(".post-audio-player")).toBeVisible();
});

test("the menus open with a transition, unless the visitor prefers less motion", async ({ page, isMobile }) => {
  const panel = page.locator(isMobile ? "#nav-main" : ".langs-list");
  const duration = () => panel.evaluate((element) => Number.parseFloat(getComputedStyle(element).transitionDuration));
  await page.goto("/en/");
  await page.locator(isMobile ? ".menu-btn" : ".langs-btn").click();
  expect(await duration()).toBeGreaterThan(0.1);
  await expect(panel).toHaveCSS("clip-path", "inset(0px)");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await duration()).toBeLessThan(0.001);
});

test.describe("old addresses", () => {
  for (const { old, current } of [
    { old: "/en/2026/10/11/never-the-same-ip-twice-cloudflare-workers/", current: "/blog/cf-proxy-ip-rotation-with-cloudflare-workers/" },
    { old: "/2026/06/29/nossa-primeira-observação-de-um-grupo-malicioso-assistido-por-IA/", current: "/blog/nossa-primeira-observa%C3%A7%C3%A3o-de-um-grupo-malicioso-assistido-por-ia/" },
  ]) {
    test(`${old} goes to the article`, async ({ page, problems }) => {
      await page.goto(old);
      await page.waitForURL(`**${current}`);
      await expect(page.locator("h1")).toBeVisible();
      expect(problems).toEqual(["Failed to load resource: the server responded with a status of 404 (Not Found)"]);
      problems.length = 0;
    });
  }
});

test("every page only loads its files from this site", ({ isMobile }) => {
  test.skip(isMobile, "The files are the same on every screen.");
  const external = readdirSync("_site", { recursive: true, encoding: "utf8" })
    .filter((file) => /\.(html|css)$/.test(file))
    .flatMap((file) => {
      const text = readFileSync(`_site/${file}`, "utf8");
      const tags = text.match(/<(?:script|img|source|video|audio|iframe|embed|object)\b[^>]*>|<link\b[^>]*rel="?(?:stylesheet|preload|modulepreload|icon|preconnect)[^>]*>/gi) ?? [];
      const loads = [...tags.map((tag) => tag.match(/\s(?:src|srcset|poster|href|data)="?(?:https?:)?\/\/[^\s">]+/)?.[0]), ...(text.match(/url\(["']?(?:https?:)?\/\/[^)]+/g) ?? [])];
      return loads.filter(Boolean).map((load) => `${file}: ${load}`);
    });
  expect(external).toEqual([]);
});

test.describe("cookie notice", () => {
  test.use({ consent: null });

  test("Google is only contacted after the visitor accepts, and the choice can be withdrawn", async ({ page, context }) => {
    const google: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("google")) google.push(request.url());
    });
    const notice = page.locator(".cookie-notice");
    const [deny, grant] = [notice.getByRole("button").first(), notice.getByRole("button").last()];
    await page.goto("/en/");
    await expect(notice).toBeVisible();
    await expect(notice).toBeInViewport({ ratio: 1 });
    await page.mouse.move(20, 20);
    await page.keyboard.press("Tab");
    await page.waitForTimeout(3500);
    expect(google).toEqual([]);

    await deny.click();
    await expect(notice).toBeHidden();
    await page.reload();
    await expect(page.locator(".cookie-settings")).toBeAttached();
    await expect(notice).toBeHidden();

    await page.locator(".cookie-settings").click();
    await expect(notice).toBeVisible();
    await grant.click();
    await expect.poll(() => google.length).toBe(1);

    await context.addCookies([{ name: "_ga", value: "1", domain: new URL(page.url()).hostname, path: "/" }]);
    await page.locator(".cookie-settings").click();
    await deny.click();
    expect((await context.cookies()).map((cookie) => `${cookie.name}=${cookie.value}`)).toEqual(["lesis_consent=denied"]);
  });
});
