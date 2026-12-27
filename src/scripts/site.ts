import { initCookieNotice } from "./modules/cookie-notice.ts";
import { initMenu, initStickyHeader } from "./modules/header.ts";
import { initLanguageMenu } from "./modules/language-menu.ts";
import { loadOnFirstPointerMove } from "./modules/pointer-effect.ts";

const header = document.querySelector<HTMLElement>("header.top");
if (header) {
  initStickyHeader(header);
  initMenu(header);
  const languages = header.querySelector<HTMLElement>(".langs");
  if (languages) initLanguageMenu(languages);
}
loadOnFirstPointerMove(async () => (await import("./modules/scan.ts")).initScan());
initCookieNotice();
