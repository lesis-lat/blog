import { initAudioPlayer } from "./modules/audio-player.ts";
import { initNewsletter } from "./modules/newsletter.ts";
import { initNotes } from "./modules/notes.ts";
import { initCopyButton } from "./modules/share.ts";
import { makeCodeFocusable, wrapTables } from "./modules/tables.ts";
import { initToc } from "./modules/toc.ts";

const content = document.querySelector<HTMLElement>(".post-content");
if (content) {
  wrapTables(content);
  makeCodeFocusable(content);
  initToc(content);
  initNotes(content);
}
for (const player of document.querySelectorAll<HTMLElement>("[data-post-audio]")) initAudioPlayer(player);
initNewsletter();
initCopyButton();
