async function subscribe(form: HTMLFormElement): Promise<void> {
  const response = await fetch(form.action, {
    body: new FormData(form),
    headers: { Accept: "application/json" },
    method: "POST",
  });
  if (!response.ok) throw new Error(String(response.status));
  const data = (await response.json().catch(() => ({}))) as { status?: string };
  if (data.status && data.status !== "success") throw new Error(data.status);
}

export function initNewsletter(): void {
  const form = document.querySelector<HTMLFormElement>("[data-newsletter-form]");
  const button = form?.querySelector<HTMLButtonElement>(".post-newsletter-submit");
  const success = form?.querySelector<HTMLElement>("[data-newsletter-success]");
  const error = form?.querySelector<HTMLElement>("[data-newsletter-error]");
  if (!form || !button || !success || !error) return;

  const label = button.textContent;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    error.hidden = true;
    button.disabled = true;
    button.textContent = button.dataset.sending ?? label;
    try {
      await subscribe(form);
      form.classList.add("is-success");
      success.hidden = false;
    } catch {
      button.disabled = false;
      button.textContent = label;
      error.hidden = false;
    }
  });
}
