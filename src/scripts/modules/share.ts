const COPIED_DURATION = 2000;

export function initCopyButton(): void {
  const button = document.querySelector<HTMLButtonElement>("[data-share-copy]");
  const label = button?.querySelector<HTMLElement>("[data-share-copy-text]");
  if (!button || !label) return;
  const { shareCopied = "", shareFailed = "", shareUrl = "" } = button.dataset;
  const original = label.textContent;
  let timer = 0;

  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      label.textContent = shareCopied;
      button.classList.add("is-copied");
    } catch {
      label.textContent = shareFailed;
      button.classList.remove("is-copied");
    }
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      label.textContent = original;
      button.classList.remove("is-copied");
    }, COPIED_DURATION);
  });
}
