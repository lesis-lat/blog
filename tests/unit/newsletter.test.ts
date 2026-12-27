import { beforeEach, expect, test, vi } from "vitest";
import { initNewsletter } from "../../src/scripts/modules/newsletter.ts";
import { find } from "./helpers.ts";

beforeEach(() => {
  document.body.innerHTML = `
    <form data-newsletter-form action="https://app.kit.com/forms/1/subscriptions">
      <input name="email_address" value="reader@example.com">
      <button class="post-newsletter-submit" data-sending="Sending">Subscribe</button>
      <p data-newsletter-success hidden></p>
      <p data-newsletter-error hidden></p>
    </form>`;
});

const button = () => find<HTMLButtonElement>("button");
const state = () => [find("[data-newsletter-success]").hidden, find("[data-newsletter-error]").hidden, button().disabled];

function submit(response: () => Promise<unknown>) {
  const request = vi.fn((_url: string, _options: RequestInit) => response());
  vi.stubGlobal("fetch", request);
  initNewsletter();
  const event = new Event("submit", { cancelable: true });
  find("form").dispatchEvent(event);
  return { event, request };
}

test.each([
  ["a success status", async () => ({ status: "success" })],
  ["no status", async () => ({})],
  ["no JSON", () => Promise.reject(new Error("empty"))],
])("confirms the subscription on a response with %s", async (_, json) => {
  const { event, request } = submit(async () => ({ json, ok: true }));
  expect(event.defaultPrevented).toBe(true);
  expect(button().disabled).toBe(true);
  expect(button().textContent).toBe("Sending");
  await vi.waitFor(() => expect(state()).toEqual([false, true, true]));
  expect(find("form").classList.contains("is-success")).toBe(true);
  const [url, options] = request.mock.calls[0] ?? [];
  expect(url).toBe("https://app.kit.com/forms/1/subscriptions");
  expect(options).toMatchObject({ headers: { Accept: "application/json" }, method: "POST" });
  expect((options?.body as FormData).get("email_address")).toBe("reader@example.com");
});

test.each([
  ["the server fails", async () => ({ json: async () => ({ status: "success" }), ok: false, status: 500 })],
  ["the service refuses", async () => ({ json: async () => ({ status: "quarantined" }), ok: true })],
  ["the network fails", () => Promise.reject(new Error("offline"))],
])("lets the reader try again when %s", async (_, response) => {
  submit(response);
  await vi.waitFor(() => expect(state()).toEqual([true, false, false]));
  expect(button().textContent).toBe("Subscribe");
  expect(find("form").classList.contains("is-success")).toBe(false);
});

test("hides the previous error on a new attempt", () => {
  find("[data-newsletter-error]").hidden = false;
  submit(() => new Promise(() => {}));
  expect(find("[data-newsletter-error]").hidden).toBe(true);
});

test("does nothing on pages without the form", () => {
  document.body.innerHTML = "";
  expect(initNewsletter).not.toThrow();
});
