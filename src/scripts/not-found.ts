import { findRedirect, parseRedirects, showLanguage } from "./modules/not-found.ts";

showLanguage(window.location.pathname, navigator.language);
const entries = parseRedirects(document.getElementById("not-found-redirects")?.textContent);
const target = findRedirect(window.location.pathname, entries);
if (target && target.startsWith("/")) {
  const url = new URL(target, window.location.origin);
  const safePathPattern = /^\/[A-Za-z0-9%._~!$&'()*+,;=:@/-]*$/;
  if (url.origin === window.location.origin && safePathPattern.test(url.pathname)) {
    window.location.replace(url.pathname);
  }
}
