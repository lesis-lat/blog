import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { initCopyButton } from "../../src/scripts/modules/share.ts";
import { find } from "./helpers.ts";

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = `
    <div>
      <button data-share-copy data-share-url="https://blog.lesis.lat/x/" data-share-copied="Copied" data-share-failed="Failed"><span data-share-copy-text>Copy</span></button>
    </div>`;
});
afterEach(() => vi.useRealTimers());

const button = () => find("[data-share-copy]");
const label = () => find("[data-share-copy-text]").textContent;

test("copies the address and confirms it for two seconds", async () => {
  const writeText = vi.fn(async () => {});
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  initCopyButton();
  button().click();
  await vi.advanceTimersByTimeAsync(0);
  expect(writeText).toHaveBeenCalledWith("https://blog.lesis.lat/x/");
  expect(label()).toBe("Copied");
  expect(button().classList.contains("is-copied")).toBe(true);

  await vi.advanceTimersByTimeAsync(1500);
  button().click();
  await vi.advanceTimersByTimeAsync(1500);
  expect(label()).toBe("Copied");
  await vi.advanceTimersByTimeAsync(500);
  expect(label()).toBe("Copy");
  expect(button().classList.contains("is-copied")).toBe(false);
});

test("says when the address could not be copied", async () => {
  vi.stubGlobal("navigator", { clipboard: { writeText: () => Promise.reject(new Error("denied")) } });
  initCopyButton();
  button().click();
  await vi.advanceTimersByTimeAsync(0);
  expect(label()).toBe("Failed");
  expect(button().classList.contains("is-copied")).toBe(false);
  await vi.advanceTimersByTimeAsync(2000);
  expect(label()).toBe("Copy");
});

test("does nothing on pages without the share bar", () => {
  document.body.innerHTML = "";
  expect(initCopyButton).not.toThrow();
});
