export interface Redirect {
  legacy: string[];
  target: string;
}

function isRedirect(value: unknown): value is Redirect {
  if (!value || typeof value !== "object") return false;
  const candidate = value as { legacy?: unknown; target?: unknown };
  return (
    Array.isArray(candidate.legacy) &&
    candidate.legacy.every((entry) => typeof entry === "string") &&
    typeof candidate.target === "string" &&
    candidate.target.startsWith("/")
  );
}

export function parseRedirects(json: string | null | undefined): Redirect[] {
  try {
    const parsed: unknown = JSON.parse(json ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRedirect);
  } catch {
    return [];
  }
}

function trimSlashes(path: string): string {
  return path.replace(/\/+$/, "") || "/";
}

function decode(path: string): string {
  try {
    return decodeURI(path);
  } catch {
    return path;
  }
}

export function findRedirect(pathname: string, entries: readonly Redirect[]): string | undefined {
  const path = trimSlashes(decode(pathname));
  return entries.find(({ legacy, target }) =>
    legacy.map((old) => trimSlashes(decode(old))).some((old) => old !== trimSlashes(target) && (path === old || path === `${old}.html`)),
  )?.target;
}

export function showLanguage(pathname: string, browserLanguage: string): void {
  const lang = /^\/(en|es)(?:\/|$)/.exec(pathname)?.[1] ?? browserLanguage.slice(0, 2).toLowerCase();
  const messages = [...document.querySelectorAll<HTMLElement>("[data-not-found-lang]")];
  const chosen = messages.find((message) => message.dataset.notFoundLang === lang);
  if (!chosen) return;
  for (const message of messages) message.hidden = message !== chosen;
  document.documentElement.lang = chosen.lang;
}
