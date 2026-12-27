import { findRedirect, parseRedirects, showLanguage } from "./modules/not-found.ts";

showLanguage(window.location.pathname, navigator.language);
const entries = parseRedirects(document.getElementById("not-found-redirects")?.textContent);
const target = findRedirect(window.location.pathname, entries);
if (target) window.location.replace(target);
